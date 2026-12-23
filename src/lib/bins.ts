import type { CrimePoint } from '../types';

export interface WeightedPoint {
  /** [lng, lat] */
  pos: [number, number];
  weight: number;
}

/**
 * Aggregate nearby incidents into weighted cells (0.001° ≈ 110 m × 70 m at
 * London's latitude) so the GPU heatmap has ~20× fewer points to draw and
 * aggregate. The heat kernel is much wider than a cell, so the rendered
 * density looks the same.
 */
export function binPoints(points: CrimePoint[], decimals = 3): WeightedPoint[] {
  const factor = 10 ** decimals;
  const cells = new Map<string, { lat: number; lng: number; n: number }>();
  for (const p of points) {
    const [lng, lat] = p.pos;
    const key = `${Math.round(lat * factor)},${Math.round(lng * factor)}`;
    const cell = cells.get(key);
    if (cell) {
      cell.lat += lat;
      cell.lng += lng;
      cell.n += 1;
    } else {
      cells.set(key, { lat, lng, n: 1 });
    }
  }
  const out: WeightedPoint[] = [];
  for (const cell of cells.values()) {
    out.push({ pos: [cell.lng / cell.n, cell.lat / cell.n], weight: cell.n });
  }
  return out;
}
