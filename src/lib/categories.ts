import type { RGB, RGBA } from './colors';
import { hexToRgb } from './colors';

interface CategoryDef {
  label: string;
  hex: string;
}

/** Crime categories used by data.police.uk, with display labels and colours. */
const CATEGORY_DEFS: Record<string, CategoryDef> = {
  'anti-social-behaviour': { label: 'Anti-social behaviour', hex: '#fbbf24' },
  'bicycle-theft': { label: 'Bicycle theft', hex: '#38bdf8' },
  burglary: { label: 'Burglary', hex: '#a78bfa' },
  'criminal-damage-arson': { label: 'Criminal damage & arson', hex: '#fb7185' },
  drugs: { label: 'Drugs', hex: '#34d399' },
  'other-theft': { label: 'Other theft', hex: '#94a3b8' },
  'possession-of-weapons': { label: 'Possession of weapons', hex: '#f43f5e' },
  'public-order': { label: 'Public order', hex: '#fb923c' },
  robbery: { label: 'Robbery', hex: '#e879f9' },
  shoplifting: { label: 'Shoplifting', hex: '#22d3ee' },
  'theft-from-the-person': { label: 'Theft from the person', hex: '#818cf8' },
  'vehicle-crime': { label: 'Vehicle crime', hex: '#4ade80' },
  'violent-crime': { label: 'Violent crime', hex: '#ef4444' },
  'violence-and-sexual-offences': { label: 'Violence & sexual offences', hex: '#ef4444' },
  'other-crime': { label: 'Other crime', hex: '#a8a29e' },
};

const FALLBACK_HEX = '#cbd5e1';

export interface CategoryStyle {
  label: string;
  hex: string;
  rgb: RGB;
  rgba: RGBA;
}

const cache = new Map<string, CategoryStyle>();

export function categoryStyle(id: string): CategoryStyle {
  let style = cache.get(id);
  if (!style) {
    const def = CATEGORY_DEFS[id];
    const label = def?.label ?? id.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
    const hex = def?.hex ?? FALLBACK_HEX;
    const rgb = hexToRgb(hex);
    style = { label, hex, rgb, rgba: [rgb[0], rgb[1], rgb[2], 230] };
    cache.set(id, style);
  }
  return style;
}
