import { graph, index } from '@/graph/graph';
import { computeVisualState, type ViewState } from '@/graph/visualState';
import { GraphEngine } from '@/engine/GraphEngine';
import { tour } from '@/state/tour';
import { useBrain } from '@/state/store';

type S = ReturnType<typeof useBrain.getState>;
const at = (id: string | null) => (id ? index.nodeAt.get(id) ?? -1 : -1);

export const viewState = (s: S): ViewState => ({
  mode: s.mode, filters: s.filters, collapsed: s.collapsed, depth: s.depth, path: s.path,
  hoverNode: at(s.hover), selectedNode: at(s.selected),
  hoverEdge: s.hoverEdge ? index.edgeAt.get(s.hoverEdge) ?? -1 : -1,
  selectedEdge: s.selectedEdge ? index.edgeAt.get(s.selectedEdge) ?? -1 : -1,
  spotlight: s.tourStep >= 0 ? tour[s.tourStep].nodes.map(at) : [],
});

/** With ?debug in the address, tests can ask where things are on screen. */
export function exposeForTests() {
  if (!new URLSearchParams(location.search).has('debug')) return;
  Object.assign(window, {
    __brain: {
      node: (id: string) => engine.screen[at(id)],
      edge: (id: string, t = 0.5) => engine.curveOnScreen(index.edgeAt.get(id)!, t),
      level: (id: string) => engine.levels[at(id)],
      pick: (x: number, y: number) => engine.pick(x, y, innerWidth, innerHeight, false),
      state: useBrain.getState,
    },
  });
}

/** One engine for the whole page. */
export const engine = new GraphEngine(graph, index, computeVisualState(graph, index, viewState(useBrain.getState())));
