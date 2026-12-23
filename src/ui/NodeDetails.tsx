'use client';
import { ArrowUpRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { formatPeriod } from '@/graph/dates';
import { graph, relationsOf, similarProjects, TYPE_LABEL } from '@/graph/graph';
import type { GraphNode, NodeType } from '@/graph/types';
import { useBrain } from '@/state/store';
import { ChipGroup, NodeChip, tint } from './bits';
import { PathFinder } from './PathFinder';
import { Source } from './Source';

const GROUPS: [NodeType, string][] = [
  ['project', 'Projects'], ['skill', 'Skills'], ['technology', 'Technologies'], ['tool', 'Tools'], ['concept', 'Concepts'], ['milestone', 'Milestones'],
];
const REACH = ['Direct', '2 steps', '3 steps'];

function Reach() {
  const depth = useBrain((s) => s.depth);
  return (
    <div role="group" aria-label="How far to light up connections" className="flex items-center gap-1 text-[0.8125rem]">
      <span className="mr-1.5 text-quiet">Light up</span>
      {REACH.map((name, i) => (
        <button key={name} type="button" aria-pressed={depth === i + 1} onClick={() => useBrain.getState().setDepth(i + 1)}
          className={`h-8 rounded-lg px-2.5 font-medium ${depth === i + 1 ? 'bg-ice/16 text-ink' : 'text-quiet hover:text-ink'}`}>{name}</button>
      ))}
    </div>
  );
}

export function NodeDetails({ node }: { node: GraphNode }) {
  const area = node.type === 'cluster';
  const collapsed = useBrain((s) => s.collapsed.has(node.cluster));
  const relations = relationsOf(node.id, area);
  const { meta } = node, period = formatPeriod(node);
  const cluster = graph.clusters.find((c) => c.id === node.cluster)!;
  const similar = node.type === 'project' ? similarProjects(node.id) : [];

  return (
    <div className="flex flex-col gap-5" style={tint(node.color)}>
      <div>
        <p className="flex items-center gap-2 pr-10 text-sm text-quiet">
          <span className="dot" aria-hidden="true" />
          {area ? 'Knowledge area' : [node.kind === TYPE_LABEL[node.type] ? null : node.kind, node.type === 'project' ? null : cluster.name].filter(Boolean).join(', ') || TYPE_LABEL[node.type]}
        </p>
        <h2 className="mt-1 pr-8 text-2xl font-bold leading-tight">{node.name}</h2>
        {(period || meta?.status) && <p className="mt-1.5 text-sm text-soft">{period ?? meta?.status}</p>}
      </div>
      <div className="flex flex-col gap-2.5 leading-relaxed text-soft">
        <p>{node.description}</p>
        {meta?.purpose && <p>{meta.purpose}</p>}
      </div>
      {node.urls && (
        <div className="flex flex-wrap gap-2">
          {node.urls.map((u) => (
            <a key={u.url} href={u.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ice px-4 text-sm font-semibold text-void hover:bg-white">
              {u.label}<ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
      {area && (
        <button type="button" className="chip self-start" onClick={() => useBrain.getState().toggleCollapse(node.cluster)}>
          {collapsed ? <ChevronsUpDown size={15} /> : <ChevronsDownUp size={15} />}{collapsed ? 'Expand this area' : 'Collapse this area'}
        </button>
      )}
      {meta?.highlights && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">In detail</h3>
          <ul className="flex flex-col gap-2 text-sm leading-relaxed text-soft">
            {meta.highlights.map((h) => <li key={h} className="border-l-2 border-[color-mix(in_srgb,var(--c)_55%,transparent)] pl-3">{h}</li>)}
          </ul>
        </section>
      )}
      {!area && relations.length > 0 && <Reach />}
      {GROUPS.map(([type, title]) => (
        <ChipGroup key={type} title={title} items={relations.filter((r) => r.node.type === type).map((r) => ({ node: r.node, note: r.edge.description }))} />
      ))}
      {!area && !relations.length && <p className="text-sm text-quiet">Listed on the website without a link to a specific project.</p>}
      {similar.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Projects with the most in common</h3>
          <ul className="flex flex-col gap-2.5">
            {similar.map((s) => (
              <li key={s.node.id}><NodeChip node={s.node} /><p className="mt-1 pl-1 text-[0.8125rem] text-quiet">Shares {s.shared.slice(0, 3).map((n) => n.name).join(', ')}{s.shared.length > 3 ? ` and ${s.shared.length - 3} more` : ''}</p></li>
            ))}
          </ul>
        </section>
      )}
      <PathFinder node={node} />
      <Source evidence={node.evidence} />
    </div>
  );
}
