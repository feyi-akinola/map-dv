#!/usr/bin/env python3
"""Fetch UK street-level crime data from data.police.uk and write a compact
JSON file for the 3D map (default: public/data/crime.json).

The data.police.uk street-level API (Open Government Licence v3.0) returns
police-recorded crime for England, Wales and Northern Ireland: up to 10,000
incidents within a 1-mile radius of a point per month. For dense urban areas
this script queries a small grid of points and de-duplicates incidents by id.

Examples:
    python3 scripts/fetch_crime.py                      # Central London, last 6 months
    python3 scripts/fetch_crime.py --city manchester
    python3 scripts/fetch_crime.py --lat 52.4862 --lng -1.8904 --months 3 --grid 2
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

API_BASE = "https://data.police.uk/api"
MAX_PER_QUERY = 10_000
USER_AGENT = "map-dv-crime-explorer/0.1 (open-data map demo)"

# city -> (lat, lng, default grid, default spacing in degrees of latitude).
# The API returns crimes within a 1-mile (1.61 km) radius of each query point,
# so spacing must stay <= ~0.0205 deg (2.28 km) for neighbouring circles to
# overlap and cover the area without gaps.
CITY_PRESETS: dict[str, tuple[float, float, int, float]] = {
    "london": (51.5074, -0.1278, 5, 0.02),
    "manchester": (53.4808, -2.2426, 3, 0.02),
    "birmingham": (52.4862, -1.8904, 3, 0.02),
    "bristol": (51.4545, -2.5879, 3, 0.02),
    "leeds": (53.8008, -1.5491, 3, 0.02),
    "liverpool": (53.4084, -2.9916, 3, 0.02),
    "newcastle": (54.9783, -1.6178, 3, 0.02),
    "nottingham": (52.9548, -1.1581, 3, 0.02),
}


def http_get_json(url: str, retries: int = 4) -> object:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"}
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as err:
            last_err = err
            wait = 2.0 * (attempt + 1)
            print(f"  ! request failed ({err}); retrying in {wait:.0f}s", file=sys.stderr, flush=True)
            time.sleep(wait)
    raise RuntimeError(f"GET {url} failed after {retries} attempts: {last_err}")


def available_months(count: int) -> list[str]:
    dates = http_get_json(f"{API_BASE}/crimes-street-dates")
    months = sorted({str(d["date"])[:7] for d in dates if isinstance(d, dict) and "date" in d})
    if not months:
        raise RuntimeError("No months returned by /crimes-street-dates")
    return months[-count:]


def grid_points(lat: float, lng: float, grid: int, spacing: float) -> list[tuple[float, float]]:
    """Square grid of query centres. Longitude spacing is widened by 1/cos(lat)
    so the 1-mile query circles overlap evenly on the ground."""
    lng_scale = 1.0 / math.cos(math.radians(lat))
    offset = (grid - 1) / 2.0
    points: list[tuple[float, float]] = []
    for row in range(grid):
        for col in range(grid):
            dlat = (row - offset) * spacing
            dlng = (col - offset) * spacing * lng_scale
            points.append((lat + dlat, lng + dlng))
    return points



def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fetch street-level crime from data.police.uk into a compact JSON file.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--city", choices=sorted(CITY_PRESETS), default=None,
                        help="Use a built-in city preset (default: london)")
    parser.add_argument("--lat", type=float, default=None, help="Latitude of the area centre")
    parser.add_argument("--lng", type=float, default=None, help="Longitude of the area centre")
    parser.add_argument("--months", type=int, default=6,
                        help="Number of most recent available months (default: 6)")
    parser.add_argument("--grid", type=int, default=0,
                        help="NxN grid of query points (default: 1 for custom points, preset value for cities)")
    parser.add_argument("--spacing", type=float, default=0.0,
                        help="Grid spacing in degrees of latitude (~0.02 deg = 2.2 km; keep <= 0.02 so the 1-mile query circles overlap)")
    parser.add_argument("--delay", type=float, default=0.25,
                        help="Pause between API requests per worker in seconds (default: 0.25)")
    parser.add_argument("--workers", type=int, default=3,
                        help="Concurrent API requests (default: 3; the API is slow and asks for <=15 req/min)")
    parser.add_argument("--out", type=Path, default=Path("public/data/crime.json"),
                        help="Output JSON path (default: public/data/crime.json)")
    args = parser.parse_args()

    if args.lat is not None and args.lng is not None:
        lat, lng = args.lat, args.lng
        default_grid, default_spacing = 1, 0.03
    else:
        name = args.city or "london"
        lat, lng, default_grid, default_spacing = CITY_PRESETS[name]
    grid = args.grid if args.grid > 0 else default_grid
    spacing = args.spacing if args.spacing > 0 else default_spacing

    months = available_months(args.months)
    query_points = grid_points(lat, lng, grid, spacing)
    print(f"Centre: {lat:.4f}, {lng:.4f} | grid {grid}x{grid} (spacing {spacing} deg) | "
          f"months: {months[0]} .. {months[-1]}", flush=True)
    tasks = [(mi, m, qlat, qlng) for mi, m in enumerate(months) for (qlat, qlng) in query_points]
    print(f"{len(tasks)} API requests planned ({args.workers} concurrent; the API takes ~10-15s per request)", flush=True)

    def fetch_task(task: tuple[int, str, float, float]) -> tuple[int, str, float, float, list]:
        mi, month, qlat, qlng = task
        query = urllib.parse.urlencode({"lat": f"{qlat:.5f}", "lng": f"{qlng:.5f}", "date": month})
        url = f"{API_BASE}/crimes-street/all-crime?{query}"
        batch = http_get_json(url)
        if not isinstance(batch, list):
            raise RuntimeError(f"Unexpected response from {url}")
        time.sleep(args.delay)
        return mi, month, qlat, qlng, batch

    batches: list[tuple[int, str, float, float, list]] = []
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        for done, result in enumerate(pool.map(fetch_task, tasks), start=1):
            mi, month, qlat, qlng, batch = result
            if len(batch) >= MAX_PER_QUERY:
                print(f"  warning: {month} point ({qlat:.4f}, {qlng:.4f}) hit the {MAX_PER_QUERY} "
                      f"record cap; use a finer grid for full coverage", file=sys.stderr, flush=True)
            batches.append(result)
            print(f"  [{done}/{len(tasks)}] {month}: {len(batch):,} records", flush=True)

    seen_ids: set[int] = set()
    streets: dict[str, int] = {}
    cats: Counter[str] = Counter()
    # (lat, lng, category, monthIndex, streetIndex)
    raw: list[tuple[float, float, str, int, int]] = []

    for mi, month, qlat, qlng, batch in batches:
        for crime in batch:
            if not isinstance(crime, dict):
                continue
            cid = crime.get("id")
            if cid is None or cid in seen_ids:
                continue
            seen_ids.add(cid)
            loc = crime.get("location") or {}
            try:
                clat = float(loc.get("latitude"))
                clng = float(loc.get("longitude"))
            except (TypeError, ValueError):
                continue
            category = crime.get("category") or "other-crime"
            street = ((loc.get("street") or {}).get("name")) or "Unknown location"
            sidx = streets.setdefault(street, len(streets))
            cats[category] += 1
            raw.append((clat, clng, category, mi, sidx))
    print(f"De-duplicated to {len(raw):,} unique incidents", flush=True)

    if not raw:
        print("No incidents returned - nothing written.", file=sys.stderr)
        sys.exit(1)

    category_list = [c for c, _ in cats.most_common()]
    cat_index = {c: i for i, c in enumerate(category_list)}
    street_list = list(streets.keys())
    records = [
        [round(clat, 6), round(clng, 6), cat_index[category], midx, sidx]
        for clat, clng, category, midx, sidx in raw
    ]

    output = {
        "source": "data.police.uk - street-level crime (England, Wales & Northern Ireland)",
        "license": "Open Government Licence v3.0 - "
                   "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "center": [lat, lng],
        "months": months,
        "categories": category_list,
        "streets": street_list,
        "records": records,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", encoding="utf-8") as fh:
        json.dump(output, fh, separators=(",", ":"))
    size_mb = args.out.stat().st_size / (1024 * 1024)
    print(f"\nWrote {len(records):,} incidents to {args.out} ({size_mb:.2f} MB)")
    print("Top categories:")
    for cat in category_list[:6]:
        print(f"  {cat}: {cats[cat]:,}")


if __name__ == "__main__":
    main()
