import { create } from 'zustand';
import type { VizMode } from './types';

interface AppState {
  mode: VizMode;
  setMode: (mode: VizMode) => void;
}

export const useAppStore = create<AppState>((set) => ({
  mode: 'dots',
  setMode: (mode) => set({ mode }),
}));
