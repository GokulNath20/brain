'use client';
import { ArrowDown } from 'lucide-react';
import { nodeById } from '@/graph/graph';
import type { GraphEdge, RelationType } from '@/graph/types';
import { NodeChip } from './bits';
import { Source } from './Source';

export const RELATION: Record<RelationType, string> = {
  member: 'is grouped with', uses: 'uses', applies: 'puts into practice', 'part-of': 'is part of', supports: 'supports', connects: 'connects to',
  'relates-to': 'is related to', 'released-on': 'is released on', milestone: 'involved', 'leads-to': 'led on to',
};
const STRENGTH = ['', 'Listed together', 'Named in the same list or stack', 'Described in detail'];

export function EdgeDetails({ edge }: { edge: GraphEdge }) {
  const a = nodeById(edge.source)!, b = nodeById(edge.target)!, member = edge.type === 'member';
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-quiet">Connection</p>
        <h2 className="mt-0.5 pr-10 text-xl font-bold leading-tight">{member ? `${b.name} belongs to ${a.name}` : `${a.name} ${RELATION[edge.type]} ${b.name}`}</h2>
      </div>
      <p className="leading-relaxed text-soft">{edge.description}</p>
      <div className="flex flex-col items-start gap-2"><NodeChip node={a} /><ArrowDown size={16} className="ml-3 text-quiet" aria-hidden="true" /><NodeChip node={b} /></div>
      {member
        ? <p className="border-t border-line pt-4 text-[0.8125rem] leading-relaxed text-quiet">This grouping organises the brain. It is not a claim made on the website.</p>
        : <><p className="text-sm text-soft">Strength: {STRENGTH[edge.strength].toLowerCase()}</p><Source evidence={edge.evidence} /></>}
    </div>
  );
}
