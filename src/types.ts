export type VizMode = 'dots' | 'heatmap' | 'hexbin';

/** Compact JSON written by scripts/fetch_crime.py */
export interface CrimeDataFile {
  source: string;
  license: string;
  generatedAt: string;
  /** [lat, lng] of the area centre */
  center: [number, number];
  /** "YYYY-MM", ascending */
  months: string[];
  categories: string[];
  streets: string[];
  /** [lat, lng, categoryIndex, monthIndex, streetIndex] */
  records: [number, number, number, number, number][];
}

export interface CrimeMeta {
  source: string;
  license: string;
  generatedAt: string;
  center: [number, number];
  months: string[];
  categories: string[];
}

export interface CrimePoint {
  /** [lng, lat] — deck.gl position order */
  pos: [number, number];
  /** index into meta.categories */
  cat: number;
  /** index into meta.months */
  mon: number;
  street: string;
}

export interface CrimeDataset {
  meta: CrimeMeta;
  points: CrimePoint[];
}
