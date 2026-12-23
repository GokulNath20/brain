'use client';
import { useState } from 'react';
import { ChevronsDownUp, ChevronsUpDown, Layers, X } from 'lucide-react';
import { graph } from '@/graph/graph';
import type { ClusterId } from '@/graph/types';
import { useBrain } from '@/state/store';
import { useIsWide } from './hooks';
import { tint } from './bits';
import { ModeList } from './ModeList';
import { Stats } from './Stats';

const size = (id: ClusterId) => graph.nodes.filter((n) => n.cluster === id && n.type !== 'cluster').length;

/** The colour legend, which doubles as the category filter and folds areas in and out. */
function Areas() {
  const filters = useBrain((s) => s.filters), collapsed = useBrain((s) => s.collapsed);
  const { toggleFilter, clearFilters, toggleCollapse, collapseAll } = useBrain.getState();
  const folded = collapsed.size === graph.clusters.length;
  return (
    <>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Knowledge areas</h2>
        {filters.size > 0
          ? <button type="button" className="text-button" onClick={clearFilters}>Show all</button>
          : <button type="button" className="text-button" onClick={() => collapseAll(!folded)}>{folded ? 'Expand all' : 'Collapse all'}</button>}
      </div>
      <ul className="-mx-2">
        {graph.clusters.map((c) => {
          const on = filters.has(c.id), closed = collapsed.has(c.id);
          return (
            <li key={c.id} className="flex items-center" style={tint(c.color)}>
              <button type="button" aria-pressed={on} onClick={() => toggleFilter(c.id)} title={`Highlight ${c.name}`}
                className={`flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 text-left text-sm transition hover:bg-ice/10 ${filters.size && !on ? 'opacity-45' : ''}`}>
                <span className="dot" aria-hidden="true" /><span className="truncate">{c.name}</span><span className="ml-auto font-mono text-xs text-quiet">{size(c.id)}</span>
              </button>
              <button type="button" className="icon-button !h-9 !w-9" aria-label={`${closed ? 'Expand' : 'Collapse'} ${c.name}`} title={closed ? 'Expand' : 'Collapse'} onClick={() => toggleCollapse(c.id)}>
                {closed ? <ChevronsUpDown size={15} /> : <ChevronsDownUp size={15} />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 border-t border-line pt-3"><Stats /></div>
      <p className="mt-3 text-xs leading-relaxed text-quiet">Bigger neurons matter more. Every fact comes from gnvspace.com.</p>
    </>
  );
}

/** Small colour buttons that filter by area in the other modes. */
function AreaDots() {
  const filters = useBrain((s) => s.filters);
  return (
    <div role="group" aria-label="Filter by area" className="mb-3 flex flex-wrap gap-0.5 border-b border-line pb-3">
      {graph.clusters.map((c) => (
        <button key={c.id} type="button" aria-label={c.name} title={c.name} aria-pressed={filters.has(c.id)} style={tint(c.color)} onClick={() => useBrain.getState().toggleFilter(c.id)}
          className={`grid h-7 w-7 place-items-center rounded-lg hover:bg-ice/10 ${filters.has(c.id) ? 'bg-ice/16' : filters.size ? 'opacity-40' : ''}`}><span className="dot" /></button>
      ))}
    </div>
  );
}

export function LeftPanel() {
  const mode = useBrain((s) => s.mode), busy = useBrain((s) => Boolean(s.selected || s.selectedEdge)), touring = useBrain((s) => s.tourStep >= 0);
  const wide = useIsWide();
  const [open, setOpen] = useState(false);
  if (touring || (busy && !wide)) return null;
  const body = mode === 'brain' ? <Areas /> : <><AreaDots /><ModeList mode={mode} onPick={() => setOpen(false)} /></>;

  if (wide) return <aside aria-label="Browse" className="glass scroll absolute left-5 top-24 max-h-[calc(100dvh-7.5rem)] w-64 p-4">{body}</aside>;
  return open ? (
    <aside aria-label="Browse" className="glass scroll absolute inset-x-3 bottom-20 z-20 max-h-[60dvh] p-4 !bg-[rgb(11_16_31/0.93)]">
      <button type="button" className="icon-button absolute right-2 top-2 z-10" aria-label="Close" onClick={() => setOpen(false)}><X size={18} /></button>
      <div className="pr-9">{body}</div>
    </aside>
  ) : (
    <button type="button" className="glass absolute bottom-20 left-3 flex h-11 items-center gap-2 px-3.5 text-sm font-semibold" onClick={() => setOpen(true)}>
      <Layers size={16} aria-hidden="true" />{mode === 'brain' ? 'Areas' : 'Browse'}
    </button>
  );
}
