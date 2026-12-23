import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Map as MapLibreMap, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl';
import type { IControl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { ScatterplotLayer } from '@deck.gl/layers';
import { HeatmapLayer, HexagonLayer } from '@deck.gl/aggregation-layers';
import type { PickingInfo } from '@deck.gl/core';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useAppStore } from '../store';
import { categoryStyle } from '../lib/categories';
import { HEAT_RAMP } from '../lib/colors';
import { binPoints, type WeightedPoint } from '../lib/bins';
import { escapeHtml, monthLabel } from '../lib/format';
import type { CrimeMeta, CrimePoint } from '../types';

// MapLibre GL JS v6 module URL
setWorkerUrl(workerUrl);

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
// [lng, lat]
const LONDON: [number, number] = [-0.1278, 51.5074];

/** Same shape as deck.gl's internal TooltipContent (not exported from @deck.gl/core). */
type TooltipContent =
  | null
  | string
  | { text?: string; html?: string; className?: string; style?: Partial<CSSStyleDeclaration> };

interface MapViewProps {
  meta: CrimeMeta;
  points: CrimePoint[];
}

export function MapView({ meta, points }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const metaRef = useRef(meta);
  metaRef.current = meta;

  const mode = useAppStore((s) => s.mode);

  const getTooltip = useCallback((info: PickingInfo): TooltipContent | null => {
    const point = info.object as CrimePoint | undefined;
    if (!point || info.layer?.id !== 'crime-dots') return null;
    const { categories, months } = metaRef.current;
    const cat = categoryStyle(categories[point.cat] ?? 'other-crime');
    return {
      html: [
        '<div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">',
        `<span style="width:8px;height:8px;border-radius:9999px;background:${cat.hex};flex:none"></span>`,
        `<b>${escapeHtml(cat.label)}</b>`,
        '</div>',
        `<div style="opacity:.85">${escapeHtml(point.street)}</div>`,
        `<div style="opacity:.55;margin-top:2px">${escapeHtml(monthLabel(months[point.mon] ?? ''))} &middot; location anonymised</div>`,
      ].join(''),
      style: {
        backgroundColor: 'rgba(8, 12, 24, 0.92)',
        color: '#e2e8f0',
        fontSize: '12px',
        lineHeight: '1.4',
        padding: '8px 10px',
        borderRadius: '10px',
        border: '1px solid rgba(148, 163, 184, 0.25)',
        fontFamily: 'inherit',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
        maxWidth: '280px',
      },
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = new MapLibreMap({
      container,
      style: STYLE_URL,
      center: LONDON,
      zoom: 14,
      pitch: 55,
      bearing: -17.6,
      maxPitch: 85,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new ScaleControl({ unit: 'metric', maxWidth: 120 }), 'bottom-right');

    const overlay = new MapboxOverlay({ interleaved: false, layers: [], getTooltip });
    map.addControl(overlay as unknown as IControl);
    overlayRef.current = overlay;

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      try {
        overlay.finalize();
      } catch {
        /* overlay already finalized */
      }
      map.remove();
      overlayRef.current = null;
    };
  }, [getTooltip]);

  // The heatmap only shows density: incidents pre-binned into weighted cells,
  // for far less GPU/CPU work.
  const heatPoints = useMemo(() => (mode === 'heatmap' ? binPoints(points) : []), [mode, points]);

  const layers = useMemo(() => {
    if (mode === 'heatmap') {
      return [
        new HeatmapLayer<WeightedPoint>({
          id: 'crime-heatmap',
          data: heatPoints,
          getPosition: (d) => d.pos,
          getWeight: (d) => d.weight,
          aggregation: 'SUM',
          radiusPixels: 44,
          intensity: 1.3,
          threshold: 0.03,
          weightsTextureSize: 1024,
          debounceTimeout: 800,
          colorRange: HEAT_RAMP,
        }),
      ];
    }
    if (mode === 'hexbin') {
      return [
        new HexagonLayer<CrimePoint>({
          id: 'crime-hexbins',
          data: points,
          getPosition: (d) => d.pos,
          radius: 190,
          coverage: 0.9,
          extruded: true,
          elevationRange: [0, 420],
          elevationScale: 1,
          upperPercentile: 99,
          colorRange: HEAT_RAMP,
          material: { ambient: 0.5, diffuse: 0.8, shininess: 24, specularColor: [80, 90, 120] },
        }),
      ];
    }
    return [
      new ScatterplotLayer<CrimePoint>({
        id: 'crime-dots',
        data: points,
        getPosition: (d) => d.pos,
        getFillColor: (d) => categoryStyle(meta.categories[d.cat] ?? 'other-crime').rgba,
        getRadius: 18,
        radiusUnits: 'meters',
        radiusMinPixels: 2.5,
        radiusMaxPixels: 16,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 255, 170],
      }),
    ];
  }, [mode, heatPoints, points, meta.categories]);

  useEffect(() => {
    overlayRef.current?.setProps({ layers, getTooltip });
  }, [layers, getTooltip]);
  
  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
