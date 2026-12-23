import { create } from 'zustand';
import type { ClusterId, Mode } from '@/graph/types';
import { edgeById, graph, index, nodeById } from '@/graph/graph';
import { shortestPath, type Path } from '@/graph/paths';
import { tour } from './tour';

export type Quality = 'high' | 'medium' | 'low';
/** One-off orders for the camera. The counter makes repeating the same order count as new. */
export interface CameraOrder { kind: 'reset' | 'focus' | 'in' | 'out' | 'fit'; ids?: string[]; tick: number }

interface BrainState {
  mode: Mode;
  selected: string | null;
  selectedEdge: string | null;
  hover: string | null;
  hoverEdge: string | null;
  filters: ReadonlySet<ClusterId>;
  collapsed: ReadonlySet<ClusterId>;
  depth: number;
  path: Path | null;
  tourStep: number;
  camera: CameraOrder;
  quality: Quality;
  ready: boolean;
  /** Set when WebGL is missing or crashed, or by choice: shows the plain list instead of the 3D view. */
  listView: boolean;
  webgl: boolean;
  setMode(mode: Mode): void;
  select(id: string | null): void;
  selectEdge(id: string | null): void;
  setHover(id: string | null, edge?: string | null): void;
  toggleFilter(id: ClusterId): void;
  clearFilters(): void;
  toggleCollapse(id: ClusterId): void;
  collapseAll(collapse: boolean): void;
  setDepth(depth: number): void;
  findPath(to: string): void;
  clearPath(): void;
  startTour(): void;
  goToStep(step: number): void;
  endTour(): void;
  order(kind: CameraOrder['kind'], ids?: string[]): void;
  setQuality(q: Quality): void;
  setReady(): void;
  setListView(on: boolean, webgl?: boolean): void;
  clearSelection(): void;
}

const toggled = <T,>(set: ReadonlySet<T>, item: T) => {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
};
let tick = 0;
const order = (kind: CameraOrder['kind'], ids?: string[]): CameraOrder => ({ kind, ids, tick: ++tick });

/** A node can be missing from a mode's layout. Then the brain view, which has everything, takes over. */
const modeShowing = (id: string, mode: Mode): Mode => (graph.layouts[mode][index.nodeAt.get(id)!][3] > 0 ? mode : 'brain');
const without = (set: ReadonlySet<ClusterId>, ids: string[]) => {
  const next = new Set(set);
  ids.forEach((id) => next.delete(nodeById(id)!.cluster));
  return next.size === set.size ? set : next;
};
const NOTHING = { selected: null, selectedEdge: null, hover: null, hoverEdge: null, path: null, depth: 1 } as const;

export const useBrain = create<BrainState>((set, get) => ({
  ...NOTHING,
  mode: 'brain', filters: new Set<ClusterId>(), collapsed: new Set<ClusterId>(), tourStep: -1, camera: order('reset'),
  quality: 'high', ready: false, listView: false, webgl: true,

  setMode: (mode) => set({ mode, ...NOTHING, tourStep: -1, camera: order('reset') }),
  select: (id) => {
    if (!id) return set({ ...NOTHING });
    if (!nodeById(id)) return;
    set((s) => ({
      ...NOTHING, selected: id, depth: s.depth, tourStep: -1, mode: modeShowing(id, s.mode),
      collapsed: nodeById(id)!.type === 'cluster' ? s.collapsed : without(s.collapsed, [id]), camera: order('focus', [id]),
    }));
  },
  selectEdge: (id) => {
    const e = edgeById(id);
    if (!e) return set({ selectedEdge: null });
    set((s) => ({ ...NOTHING, selectedEdge: id, tourStep: -1, collapsed: without(s.collapsed, [e.source, e.target]), camera: order('fit', [e.source, e.target]) }));
  },
  setHover: (hover, hoverEdge = null) => {
    const s = get();
    if (s.hover !== hover || s.hoverEdge !== hoverEdge) set({ hover, hoverEdge });
  },
  toggleFilter: (id) => set((s) => ({ filters: toggled(s.filters, id) })),
  clearFilters: () => set({ filters: new Set() }),
  toggleCollapse: (id) => set((s) => ({ collapsed: toggled(s.collapsed, id), selectedEdge: null, path: null, selected: nodeById(s.selected)?.cluster === id && nodeById(s.selected)?.type !== 'cluster' ? null : s.selected })),
  collapseAll: (on) => set({ ...NOTHING, collapsed: new Set(on ? graph.clusters.map((c) => c.id) : []), camera: order('reset') }),
  setDepth: (depth) => set({ depth }),
  findPath: (to) => {
    const from = get().selected;
    if (!from || from === to) return;
    const path = shortestPath(graph, index, index.nodeAt.get(from)!, index.nodeAt.get(to)!);
    if (!path) return;
    const ids = path.nodes.map((i) => graph.nodes[i].id);
    const s = get();
    const mode = ids.every((id) => modeShowing(id, s.mode) === s.mode) ? s.mode : 'brain';
    set({ path, mode, hover: null, hoverEdge: null, collapsed: without(s.collapsed, ids), camera: order('fit', ids) });
  },
  clearPath: () => set((s) => ({ path: null, camera: s.selected ? order('focus', [s.selected]) : s.camera })),
  startTour: () => get().goToStep(0),
  goToStep: (step) => {
    const at = tour[step];
    if (!at) return get().endTour();
    set({ ...NOTHING, mode: 'brain', filters: new Set(), collapsed: new Set(), listView: false, tourStep: step, camera: at.nodes.length ? order('fit', at.nodes) : order('reset') });
  },
  endTour: () => set({ tourStep: -1, camera: order('reset') }),
  order: (kind, ids) => set({ camera: order(kind, ids) }),
  setQuality: (quality) => set({ quality }),
  setReady: () => set({ ready: true }),
  setListView: (listView, webgl) => set((s) => ({ listView, webgl: webgl ?? s.webgl, ready: true })),
  clearSelection: () => set({ ...NOTHING }),
}));
