import { MapView } from './components/MapView';
import { ModeSwitcher } from './components/ModeSwitcher';
import { Legend } from './components/Legend';
import { useCrimeData } from './lib/useCrimeData';

export default function App() {
  const dataState = useCrimeData();

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#070b14]">
      {dataState.status === 'ready' ? (
        <>
          <MapView meta={dataState.dataset.meta} points={dataState.dataset.points} />
          <ModeSwitcher />
          <Legend />
          <div className="pointer-events-none absolute bottom-4 left-4 rounded-full border border-white/10 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-200 backdrop-blur">
            {dataState.dataset.points.length.toLocaleString('en-GB')} incidents loaded
          </div>
        </>
      ) : dataState.status === 'error' ? (
        <div className="grid h-full w-full place-items-center p-6">
          <div className="max-w-md rounded-2xl border border-rose-400/30 bg-slate-900/80 p-6 text-center">
            <h1 className="text-lg font-semibold text-rose-300">Couldn't load crime data</h1>
            <p className="mt-2 text-sm text-slate-300">{dataState.error}</p>
            <p className="mt-4 text-sm text-slate-400">
              Generate the dataset first:{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">python3 scripts/fetch_crime.py</code>
            </p>
          </div>
        </div>
      ) : (
        <div className="grid h-full w-full place-items-center">
          <div className="flex items-center gap-3 text-slate-300">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-orange-400" />
            Loading crime data…
          </div>
        </div>
      )}
    </main>
  );
}
