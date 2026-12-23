'use client';
import { graph } from '@/graph/graph';
import { formatPeriod } from '@/graph/dates';
import type { GraphNode, Mode } from '@/graph/types';
import { useBrain } from '@/state/store';
import { tint } from './bits';

function Row({ node, note, onPick }: { node: GraphNode; note?: string; onPick(): void }) {
  const active = useBrain((s) => s.selected === node.id);
  const { select, setHover } = useBrain.getState();
  return (
    <li>
      <button type="button" style={tint(node.color)} aria-current={active || undefined} onClick={() => { select(node.id); onPick(); }}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(node.id)} onPointerLeave={() => setHover(null)}
        className={`flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-ice/10 ${active ? 'bg-ice/14' : ''}`}>
        <span className="dot mt-1.5" aria-hidden="true" />
        <span className="min-w-0"><span className="block text-sm leading-snug">{node.name}</span>{note && <span className="block text-xs leading-snug text-quiet">{note}</span>}</span>
      </button>
    </li>
  );
}

function Group({ title, nodes, note, onPick }: { title: string; nodes: GraphNode[]; note?: (n: GraphNode) => string | undefined; onPick(): void }) {
  if (!nodes.length) return null;
  return (
    <section className="mb-4 last:mb-0">
      <h2 className="mb-1 text-sm font-semibold">{title}</h2>
      <ul className="-mx-2">{nodes.map((n) => <Row key={n.id} node={n} note={note?.(n)} onPick={onPick} />)}</ul>
    </section>
  );
}

const by = (type: GraphNode['type']) => graph.nodes.filter((n) => n.type === type);
const uses = (n: GraphNode) => (n.relatedProjectIds.length ? `In ${n.relatedProjectIds.length} project${n.relatedProjectIds.length > 1 ? 's' : ''}` : undefined);

export function ModeList({ mode, onPick }: { mode: Mode; onPick(): void }) {
  const filters = useBrain((s) => s.filters);
  const keep = (n: GraphNode) => !filters.size || filters.has(n.cluster) || (n.type === 'project' && filters.has(n.meta!.area!));
  if (mode === 'projects') {
    const list = by('project').filter(keep);
    return <Group title="Projects" nodes={list} note={(n) => n.kind} onPick={onPick} />;
  }
  if (mode === 'timeline') {
    const all = by('milestone');
    return (
      <>
        <p className="mb-4 text-xs leading-relaxed text-quiet">Milestones sit at their date. The neurons around one show what it involved, not when.</p>
        <Group title="Dated" onPick={onPick} note={formatPeriod} nodes={all.filter((n) => n.meta?.start).sort((a, b) => a.meta!.start!.localeCompare(b.meta!.start!))} />
        <Group title="No date on the website" onPick={onPick} note={(n) => n.kind} nodes={all.filter((n) => !n.meta?.start).sort((a, b) => (a.meta?.order ?? 9) - (b.meta?.order ?? 9))} />
      </>
    );
  }
  return (
    <>
      {graph.clusters.filter((c) => c.id !== 'projects' && c.id !== 'journey').map((c) => (
        <Group key={c.id} title={c.name} note={uses} onPick={onPick} nodes={by('skill').filter((n) => n.cluster === c.id && keep(n)).sort((a, b) => b.importance - a.importance)} />
      ))}
    </>
  );
}
