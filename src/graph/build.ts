import type { ClusterInput, ConnectionInput, GraphData, GraphEdge, GraphNode, NodeInput } from './types';
import { buildLayouts } from './layout';

export const hubId = (cluster: string) => `cluster:${cluster}`;
export const isTechnology = (t: string) => t === 'technology' || t === 'tool';

/**
 * Leaves out nodes marked `hidden`. Hiding a project also hides everything the website only mentions in
 * that project's section, such as the services it alone uses, and every connection that touches them.
 */
export function visibleOnly(nodes: NodeInput[], connections: ConnectionInput[]) {
  const sections = new Set(nodes.filter((n) => n.hidden && n.type === 'project').map((n) => n.evidence.section));
  const shown = nodes.filter((n) => !n.hidden && !sections.has(n.evidence.section));
  const ids = new Set(shown.map((n) => n.id)), known = new Set(nodes.map((n) => n.id));
  return {
    nodes: shown,
    // A connection to an id that never existed is a mistake, so it is kept for buildGraph to report.
    connections: connections.filter((c) => !sections.has(c.evidence.section) && [c.source, c.target].every((id) => ids.has(id) || !known.has(id))),
  };
}

/** Turns the hand-written dataset into the graph the app renders. Throws on anything inconsistent. */
export function buildGraph(clusters: ClusterInput[], inputs: NodeInput[], connections: ConnectionInput[]): GraphData {
  const color = new Map<string, string>(clusters.map((c) => [c.id, c.color]));
  const byId = new Map<string, NodeInput>();
  for (const n of inputs) {
    if (byId.has(n.id)) throw new Error(`Duplicate node id: ${n.id}`);
    if (!color.has(n.cluster)) throw new Error(`${n.id} belongs to an unknown cluster: ${n.cluster}`);
    byId.set(n.id, n);
  }

  const pairs = new Set<string>();
  const edges: GraphEdge[] = connections.map((c) => {
    for (const end of [c.source, c.target]) if (!byId.has(end)) throw new Error(`Connection to an unknown node: ${end}`);
    const id = `${c.source}~${c.target}`;
    const key = [c.source, c.target].sort().join('~');
    if (c.source === c.target || pairs.has(key)) throw new Error(`Repeated or circular connection: ${id}`);
    pairs.add(key);
    return { ...c, id };
  });

  const linked = new Map<string, string[]>(inputs.map((n) => [n.id, []]));
  for (const e of edges) {
    linked.get(e.source)!.push(e.target);
    linked.get(e.target)!.push(e.source);
  }
  const related = (id: string, keep: (t: string) => boolean) => (linked.get(id) ?? []).filter((x) => keep(byId.get(x)!.type));

  const nodes: GraphNode[] = [
    ...clusters.map((c): GraphNode => ({
      id: hubId(c.id), name: c.name, type: 'cluster', kind: 'Knowledge area', cluster: c.id, importance: 1,
      description: c.description, color: c.color, relatedProjectIds: [], relatedSkillIds: [], technologyIds: [],
    })),
    ...inputs.map((n): GraphNode => ({
      ...n,
      color: color.get(n.cluster)!,
      relatedProjectIds: related(n.id, (t) => t === 'project'),
      relatedSkillIds: related(n.id, (t) => t === 'skill' || t === 'concept'),
      technologyIds: related(n.id, isTechnology),
    })),
  ];

  for (const n of inputs) {
    const area = clusters.find((c) => c.id === n.cluster)!.name;
    edges.push({
      id: `${hubId(n.cluster)}~${n.id}`, source: hubId(n.cluster), target: n.id, type: 'member', strength: 1,
      description: `${n.name} is grouped under ${area}.`,
    });
  }

  const count = (t: string) => inputs.filter((n) => n.type === t).length;
  return {
    nodes, edges, clusters,
    stats: {
      projects: count('project'), skills: count('skill'), technologies: count('technology'), tools: count('tool'),
      concepts: count('concept'), milestones: count('milestone'), connections: connections.length, clusters: clusters.length,
    },
    layouts: buildLayouts(nodes, edges),
  };
}
