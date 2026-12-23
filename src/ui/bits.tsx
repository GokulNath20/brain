'use client';
import { useState, type CSSProperties } from 'react';
import type { GraphNode } from '@/graph/types';
import { useBrain } from '@/state/store';

export const tint = (color: string) => ({ '--c': color }) as CSSProperties;

export function NodeChip({ node, note }: { node: GraphNode; note?: string }) {
  const { select, setHover } = useBrain.getState();
  return (
    <button type="button" className="chip" style={tint(node.color)} title={note} onClick={() => select(node.id)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(node.id)} onPointerLeave={() => setHover(null)}>
      <span className="dot" aria-hidden="true" />{node.name}
    </button>
  );
}

const FIRST = 12;
export function ChipGroup({ title, items }: { title: string; items: { node: GraphNode; note?: string }[] }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-ink">{title} <span className="font-normal text-quiet">{items.length}</span></h3>
      <div className="flex flex-wrap gap-1.5">
        {shown.map(({ node, note }) => <NodeChip key={node.id} node={node} note={note} />)}
        {items.length > FIRST && <button type="button" className="text-button px-2" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${items.length}`}</button>}
      </div>
    </section>
  );
}
