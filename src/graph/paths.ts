import type { GraphData } from './types';
import type { GraphIndex } from './graph';

export interface Path { nodes: number[]; edges: number[] }

/**
 * Shortest route between two neurons (Dijkstra). Real relationships are preferred: going through a
 * knowledge area costs more, because "both are in the same category" explains very little.
 */
export function shortestPath(g: Pick<GraphData, 'edges'>, ix: GraphIndex, from: number, to: number): Path | null {
  const cost = ix.neighbours.map(() => Infinity);
  const via: ({ edge: number; node: number } | null)[] = ix.neighbours.map(() => null);
  const open = new Set([from]);
  cost[from] = 0;
  while (open.size) {
    let at = -1;
    for (const i of open) if (at < 0 || cost[i] < cost[at]) at = i;
    if (at === to) break;
    open.delete(at);
    for (const { edge, node } of ix.neighbours[at]) {
      const next = cost[at] + (g.edges[edge].type === 'member' ? 3 : 1);
      if (next < cost[node]) {
        cost[node] = next;
        via[node] = { edge, node: at };
        open.add(node);
      }
    }
  }
  if (cost[to] === Infinity) return null;
  const path: Path = { nodes: [to], edges: [] };
  for (let v = via[to]; v; v = via[v.node]) {
    path.nodes.unshift(v.node);
    path.edges.unshift(v.edge);
  }
  return path;
}

/** Nodes within a number of steps, not counting hops through knowledge areas. */
export function reach(g: Pick<GraphData, 'edges'>, ix: GraphIndex, from: number, steps: number) {
  const nodes = new Set([from]), edges = new Set<number>();
  let edge = [from];
  for (let s = 0; s < steps; s++) {
    const next: number[] = [];
    for (const at of edge)
      for (const n of ix.neighbours[at]) {
        if (g.edges[n.edge].type === 'member' && !(s === 0)) continue;
        edges.add(n.edge);
        if (!nodes.has(n.node)) {
          nodes.add(n.node);
          next.push(n.node);
        }
      }
    edge = next;
  }
  return { nodes, edges };
}
