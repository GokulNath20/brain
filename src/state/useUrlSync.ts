'use client';
import { useEffect } from 'react';
import type { Mode } from '@/graph/types';
import { useBrain } from './store';

const MODES: Mode[] = ['brain', 'projects', 'skills', 'timeline'];

/** Keeps the address in step with the view, so any neuron can be shared as a link. */
export function useUrlSync() {
  useEffect(() => {
    const q = new URLSearchParams(location.search), s = useBrain.getState();
    const mode = q.get('mode') as Mode | null, node = q.get('node');
    if (mode && MODES.includes(mode) && mode !== 'brain') s.setMode(mode);
    if (node) s.select(node);
    return useBrain.subscribe((now, before) => {
      if (now.mode === before.mode && now.selected === before.selected) return;
      const next = new URLSearchParams(location.search);
      if (now.mode === 'brain') next.delete('mode'); else next.set('mode', now.mode);
      if (now.selected) next.set('node', now.selected); else next.delete('node');
      history.replaceState(null, '', next.size ? `?${next}` : location.pathname);
    });
  }, []);
}
