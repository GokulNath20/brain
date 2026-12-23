'use client';
import { LocateFixed, Minus, Plus, RotateCcw } from 'lucide-react';
import { useBrain } from '@/state/store';

export function ViewControls() {
  const selected = useBrain((s) => s.selected), open = useBrain((s) => Boolean(s.selected || s.selectedEdge));
  const { order } = useBrain.getState();
  return (
    <div role="group" aria-label="View controls" className={`glass absolute bottom-20 right-3 flex-row p-0.5 transition-[right] duration-300 min-[900px]:bottom-5 min-[900px]:right-5 min-[900px]:flex-col min-[900px]:p-1 ${open ? 'hidden min-[900px]:flex min-[900px]:right-[27rem]' : 'flex'}`}>
      <button type="button" className="icon-button" aria-label="Zoom in" title="Zoom in" onClick={() => order('in')}><Plus size={18} /></button>
      <button type="button" className="icon-button" aria-label="Zoom out" title="Zoom out" onClick={() => order('out')}><Minus size={18} /></button>
      {selected && <button type="button" className="icon-button" aria-label="Focus on the selected neuron" title="Focus on the selected neuron" onClick={() => order('focus', [selected])}><LocateFixed size={17} /></button>}
      <button type="button" className="icon-button" aria-label="Reset the view" title="Reset the view" onClick={() => { useBrain.getState().clearSelection(); order('reset'); }}><RotateCcw size={16} /></button>
    </div>
  );
}
