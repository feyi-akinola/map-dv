import { useAppStore } from '../store';
import type { VizMode } from '../types';

const MODES: { id: VizMode; label: string }[] = [
  { id: 'dots', label: 'Dots' },
  { id: 'heatmap', label: 'Heatmap' },
  { id: 'hexbin', label: '3D Hexbins' },
];

export function ModeSwitcher() {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);

  return (
    <div className="absolute top-4 left-4 z-10 flex gap-1 rounded-xl border border-white/10 bg-slate-950/80 p-1 shadow-lg shadow-black/30 backdrop-blur">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => setMode(m.id)}
          aria-pressed={mode === m.id}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            mode === m.id ? 'bg-orange-500 text-slate-950 shadow' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
