export type RGB = [number, number, number];
export type RGBA = [number, number, number, number];

/** Inferno-like ramp used by the heatmap and 3D hexbins (low → high density). */
export const HEAT_RAMP: RGB[] = [
  [12, 10, 40],
  [45, 18, 105],
  [105, 24, 130],
  [165, 42, 110],
  [215, 70, 70],
  [240, 115, 35],
  [250, 180, 40],
  [252, 230, 110],
  [255, 252, 210],
];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [203, 213, 225];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
