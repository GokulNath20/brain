import type { ClusterId, GraphData, Mode } from './types';
import type { GraphIndex } from './graph';
import { reach, type Path } from './paths';

export interface ViewState {
  mode: Mode;
  /** Knowledge areas to show. Empty means all of them. */
  filters: ReadonlySet<ClusterId>;
  collapsed: ReadonlySet<ClusterId>;
  hoverNode: number;
  hoverEdge: number;
  selectedNode: number;
  selectedEdge: number;
  depth: number;
  path: Path | null;
  /** Neurons a guided tour step is talking about. */
  spotlight: readonly number[];
}

/** Emphasis levels: 0 hidden, then dim, normal, lit and focused. */
export const DIM = 0.12, NORMAL = 0.55, LIT = 1, FOCUS = 1.6;

export interface VisualState { nodeLevel: Float32Array; nodeScale: Float32Array; edgeLevel: Float32Array; focused: boolean }

/** Decides how bright every neuron and connection should be. Pure, so it can be tested without a GPU. */
export function computeVisualState(g: GraphData, ix: GraphIndex, v: ViewState): VisualState {
  const layout = g.layouts[v.mode];
  const nodeScale = new Float32Array(g.nodes.length), nodeLevel = new Float32Array(g.nodes.length);
  const edgeLevel = new Float32Array(g.edges.length);

  g.nodes.forEach((n, i) => {
    const folded = v.collapsed.has(n.cluster) && n.type !== 'cluster';
    nodeScale[i] = folded ? 0 : layout[i][3];
    if (v.collapsed.has(n.cluster) && n.type === 'cluster') nodeScale[i] *= 1.5;
  });

  let lit: Set<number> | null = null, litEdges = new Set<number>();
  const focus = new Set<number>();
  if (v.path) {
    lit = new Set(v.path.nodes);
    litEdges = new Set(v.path.edges);
    focus.add(v.path.nodes[0]).add(v.path.nodes.at(-1)!);
  } else if (v.selectedEdge >= 0) {
    const e = g.edges[v.selectedEdge];
    lit = new Set([ix.nodeAt.get(e.source)!, ix.nodeAt.get(e.target)!]);
    litEdges.add(v.selectedEdge);
  } else if (v.selectedNode >= 0) {
    const r = reach(g, ix, v.selectedNode, v.depth);
    lit = r.nodes;
    litEdges = r.edges;
    focus.add(v.selectedNode);
  } else if (v.spotlight.length) {
    lit = new Set(v.spotlight);
    g.edges.forEach((e, i) => { if (lit!.has(ix.nodeAt.get(e.source)!) && lit!.has(ix.nodeAt.get(e.target)!)) litEdges.add(i); });
  }

  // Hovering looks ahead: it lights the hovered neuron's own connections on top of any selection.
  if (v.hoverNode >= 0) {
    if (!lit) { lit = new Set(); }
    lit.add(v.hoverNode);
    focus.add(v.hoverNode);
    if (!v.path && v.selectedEdge < 0)
      for (const n of ix.neighbours[v.hoverNode]) {
        lit.add(n.node);
        litEdges.add(n.edge);
      }
  }

  const passes = (i: number) => !v.filters.size || v.filters.has(g.nodes[i].cluster);
  g.nodes.forEach((_, i) => {
    if (!nodeScale[i]) return;
    nodeLevel[i] = focus.has(i) ? FOCUS : lit ? (lit.has(i) ? LIT : DIM) : passes(i) ? NORMAL : DIM * 0.6;
  });
  g.edges.forEach((e, i) => {
    const a = ix.nodeAt.get(e.source)!, b = ix.nodeAt.get(e.target)!;
    if (!nodeScale[a] || !nodeScale[b]) return;
    if (litEdges.has(i)) edgeLevel[i] = v.selectedEdge === i ? FOCUS : LIT;
    else if (lit) edgeLevel[i] = DIM * 0.35;
    else edgeLevel[i] = passes(a) && passes(b) ? NORMAL * (e.type === 'member' ? 0.55 : 0.6 + e.strength * 0.13) : passes(a) || passes(b) ? DIM * 0.8 : DIM * 0.25;
    if (i === v.hoverEdge) edgeLevel[i] = Math.max(edgeLevel[i], LIT);
  });
  return { nodeLevel, nodeScale, edgeLevel, focused: lit !== null };
}
