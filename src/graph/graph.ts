import data from '@/generated/graph.json';
import type { GraphData, GraphEdge, GraphNode } from './types';

export const graph = data as unknown as GraphData;

export interface GraphIndex {
  nodeAt: Map<string, number>;
  edgeAt: Map<string, number>;
  /** For each node: the edges touching it and the node at the other end. */
  neighbours: { edge: number; node: number }[][];
}

export function indexGraph(g: Pick<GraphData, 'nodes' | 'edges'>): GraphIndex {
  const nodeAt = new Map(g.nodes.map((n, i) => [n.id, i]));
  const edgeAt = new Map(g.edges.map((e, i) => [e.id, i]));
  const neighbours: GraphIndex['neighbours'] = g.nodes.map(() => []);
  g.edges.forEach((e, i) => {
    const a = nodeAt.get(e.source)!, b = nodeAt.get(e.target)!;
    neighbours[a].push({ edge: i, node: b });
    neighbours[b].push({ edge: i, node: a });
  });
  return { nodeAt, edgeAt, neighbours };
}

export const index = indexGraph(graph);

export const nodeById = (id: string | null | undefined): GraphNode | undefined => (id ? graph.nodes[index.nodeAt.get(id) ?? -1] : undefined);
export const edgeById = (id: string | null | undefined): GraphEdge | undefined => (id ? graph.edges[index.edgeAt.get(id) ?? -1] : undefined);

export interface Relation { node: GraphNode; edge: GraphEdge }

/** Everything directly connected to a node, most important first. Knowledge areas are left out unless asked for. */
export function relationsOf(id: string, withAreas = false): Relation[] {
  const at = index.nodeAt.get(id);
  if (at === undefined) return [];
  return index.neighbours[at]
    .map(({ edge, node }) => ({ node: graph.nodes[node], edge: graph.edges[edge] }))
    .filter((r) => withAreas || r.edge.type !== 'member')
    .sort((a, b) => b.node.importance - a.node.importance);
}

/** Other projects that use the same things, with what they share. */
export function similarProjects(id: string, limit = 4) {
  const own = new Set(relationsOf(id).filter((r) => r.node.type !== 'milestone').map((r) => r.node.id));
  return graph.nodes
    .filter((n) => n.type === 'project' && n.id !== id)
    .map((node) => ({ node, shared: relationsOf(node.id).map((r) => r.node).filter((n) => own.has(n.id)) }))
    .filter((s) => s.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, limit);
}

export const TYPE_LABEL: Record<GraphNode['type'], string> = {
  cluster: 'Knowledge area', project: 'Project', skill: 'Skill', technology: 'Technology', tool: 'Tool', concept: 'Concept', milestone: 'Milestone',
};

export const SOURCE_URL = 'https://www.gnvspace.com';
const ANCHORS: Record<string, string> = { home: '#hero', about: '#about', journey: '#journey', skills: '#skills', ai: '#ai', experience: '#experience' };
/** The part of gnvspace.com that a quote came from. */
export const sourceLink = (section: string) => `${SOURCE_URL}/${ANCHORS[section] ?? '#work'}`;
