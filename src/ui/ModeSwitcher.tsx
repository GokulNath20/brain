'use client';
import { motion } from 'framer-motion';
import { Boxes, Brain, CalendarRange, Sparkles } from 'lucide-react';
import type { Mode } from '@/graph/types';
import { useBrain } from '@/state/store';

const MODES: { id: Mode; name: string; Icon: typeof Brain }[] = [
  { id: 'brain', name: 'Brain', Icon: Brain }, { id: 'projects', name: 'Projects', Icon: Boxes },
  { id: 'skills', name: 'Skills', Icon: Sparkles }, { id: 'timeline', name: 'Timeline', Icon: CalendarRange },
];

export function ModeSwitcher() {
  const mode = useBrain((s) => s.mode), hidden = useBrain((s) => s.tourStep >= 0);
  if (hidden) return null;
  return (
    <nav aria-label="Ways to explore" className="glass absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 gap-0.5 p-1 sm:bottom-5">
      {MODES.map(({ id, name, Icon }) => (
        <button key={id} type="button" aria-pressed={mode === id} onClick={() => useBrain.getState().setMode(id)}
          className={`relative flex h-11 items-center gap-2 rounded-xl px-3 text-[0.8125rem] font-semibold transition-colors sm:px-4 sm:text-sm ${mode === id ? 'text-ink' : 'text-quiet hover:text-ink'}`}>
          {mode === id && <motion.span layoutId="mode" className="absolute inset-0 rounded-xl bg-ice/16" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
          <Icon size={16} className="relative hidden min-[430px]:block" aria-hidden="true" /><span className="relative">{name}</span>
        </button>
      ))}
    </nav>
  );
}
