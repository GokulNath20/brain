'use client';
import { useId, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { graph, TYPE_LABEL } from '@/graph/graph';
import { searchNodes } from '@/graph/search';
import type { GraphNode } from '@/graph/types';
import { tint } from './bits';

interface Props { id?: string; placeholder: string; label: string; exclude?: string; compact?: boolean; onPick(id: string): void }

/** Search with keyboard support. Used for the main search and for choosing the end of a path. */
export function SearchBox({ id, placeholder, label, exclude, compact, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useId();
  const results = useMemo(() => searchNodes(graph.nodes, query, compact ? 5 : 8).filter((n) => n.id !== exclude), [query, exclude, compact]);
  const showing = open && query.trim().length > 0;
  const pick = (n: GraphNode) => {
    setQuery('');
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
    onPick(n.id);
  };

  return (
    <div className="relative w-full" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label className={`flex items-center gap-2.5 px-3.5 ${compact ? 'h-10 rounded-xl border border-line bg-white/4' : 'glass h-12'} focus-within:border-ice/60`}>
        <Search size={17} className="flex-none text-quiet" aria-hidden="true" />
        <span className="sr-only">{label}</span>
        <input
          id={id} value={query} placeholder={placeholder} autoComplete="off" spellCheck={false} enterKeyHint="search"
          className="w-full min-w-0 bg-transparent text-base text-ink placeholder:text-quiet focus:outline-none sm:text-[0.9375rem]"
          role="combobox" aria-expanded={showing} aria-controls={list} aria-autocomplete="list" aria-activedescendant={showing && results[active] ? `${list}-${active}` : undefined}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); }
            if (!results.length) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % results.length); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + results.length) % results.length); }
            if (e.key === 'Enter') { e.preventDefault(); pick(results[active] ?? results[0]); }
          }}
        />
        {query && <button type="button" aria-label="Clear search" className="flex-none text-quiet hover:text-ink" onClick={() => setQuery('')}><X size={16} /></button>}
      </label>
      {showing && (
        <ul id={list} role="listbox" aria-label={label} className="glass scroll absolute inset-x-0 top-full z-30 mt-2 max-h-[min(24rem,55dvh)] p-1.5 !bg-[rgb(11_16_31/0.94)]">
          {results.map((n, i) => (
            <li key={n.id} id={`${list}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" tabIndex={-1} style={tint(n.color)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(n)} onPointerMove={() => setActive(i)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${i === active ? 'bg-ice/13' : ''}`}>
                <span className="dot" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{n.name}</span>
                <span className="flex-none text-xs text-quiet">{TYPE_LABEL[n.type]}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-3 text-sm text-soft">Nothing matches “{query.trim()}”. Try a project, a language or a tool.</li>}
        </ul>
      )}
    </div>
  );
}
