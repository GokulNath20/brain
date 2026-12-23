'use client';
import { ArrowUpRight, List, Orbit, Route } from 'lucide-react';
import { SOURCE_URL } from '@/graph/graph';
import { useBrain } from '@/state/store';
import { SearchBox } from './SearchBox';

export function Header() {
  const listView = useBrain((s) => s.listView), webgl = useBrain((s) => s.webgl), touring = useBrain((s) => s.tourStep >= 0);
  const { select, startTour, setListView } = useBrain.getState();
  return (
    <header className="!pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-3 sm:p-5 md:flex-nowrap [&>*]:pointer-events-auto">
      <div className="md:flex-1">
        <h1 className="text-lg font-bold leading-tight sm:text-xl">Gokul’s brain</h1>
        <a href={SOURCE_URL} className="text-button inline-flex items-center gap-1">gnvspace.com<ArrowUpRight size={13} aria-hidden="true" /></a>
      </div>
      <div className="order-last w-full md:order-none md:w-[min(26rem,36vw)]">
        <SearchBox id="search" label="Search the brain" placeholder="Explore my brain..." onPick={select} />
      </div>
      <div className="flex flex-none justify-end gap-1.5 md:flex-1">
        {webgl && (
          <button type="button" className="glass flex h-11 items-center gap-2 px-4 text-sm font-semibold hover:border-ice/50 disabled:opacity-50" onClick={startTour} disabled={touring}>
            <Route size={16} aria-hidden="true" />Take the tour
          </button>
        )}
        {webgl && (
          <button type="button" className="glass icon-button !h-11 !w-11" onClick={() => setListView(!listView)} aria-label={listView ? 'Show the 3D brain' : 'Show as a list'} title={listView ? 'Show the 3D brain' : 'Show as a list'}>
            {listView ? <Orbit size={18} /> : <List size={18} />}
          </button>
        )}
      </div>
    </header>
  );
}
