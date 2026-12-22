import { useAppStore } from '../store';
import { HEAT_RAMP } from '../lib/colors';

export function Legend() {
  const mode = useAppStore((s) => s.mode);

  if (mode === 'dots') {
    return (
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 rounded-full border border-white/10 bg-slate-950/75 px-4 py-1.5 text-[11px] text-slate-300 backdrop-blur md:block">
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-orange-400 align-middle" />
        Each dot is one reported incident · coloured by crime type · hover for details
      </div>
    );
  }

  const gradient = `linear-gradient(90deg, ${HEAT_RAMP.map(([r, g, b]) => `rgb(${r}, ${g}, ${b})`).join(', ')})`;

  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden w-64 -translate-x-1/2 rounded-xl border border-white/10 bg-slate-950/75 p-3 text-[11px] text-slate-300 backdrop-blur md:block">
      <div className="mb-1.5 font-semibold tracking-wider text-slate-400 uppercase">
        {mode === 'heatmap' ? 'Incident density' : '3D density (height & colour)'}
      </div>
      <div className="h-2 rounded-full" style={{ background: gradient }} />
      <div className="mt-1 flex justify-between text-slate-500">
        <span>Fewer</span>
        <span>More</span>
      </div>
    </div>
  );
}
