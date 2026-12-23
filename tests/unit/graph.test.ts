import { describe, expect, it } from 'vitest';
import { buildGraph } from '@/graph/build';
import { cerebellumDepth, cerebrumDepth, sampleBrainSurface } from '@/graph/brainShape';
import { formatPeriod } from '@/graph/dates';
import { graph, index, nodeById, relationsOf, similarProjects } from '@/graph/graph';
import { nodeRadius, timelineX, toYear } from '@/graph/layout';
import { reach, shortestPath } from '@/graph/paths';
import { searchNodes } from '@/graph/search';
import type { ClusterId, Mode, Vec3 } from '@/graph/types';
import { computeVisualState, DIM, FOCUS, LIT, NORMAL, type ViewState } from '@/graph/visualState';
import { GraphEngine } from '@/engine/GraphEngine';
import { tour } from '@/state/tour';
import { useBrain } from '@/state/store';

const at = (id: string) => index.nodeAt.get(id)!;
const edgeAt = (id: string) => index.edgeAt.get(id)!;
const base: ViewState = { mode: 'brain', filters: new Set(), collapsed: new Set(), hoverNode: -1, hoverEdge: -1, selectedNode: -1, selectedEdge: -1, depth: 1, path: null, spotlight: [] };
const look = (v: Partial<ViewState>) => computeVisualState(graph, index, { ...base, ...v });

describe('building', () => {
  const area = { id: 'web' as const, name: 'Web', color: '#112233', description: 'x' };
  const node = (id: string) => ({ id, name: id, type: 'skill' as const, kind: 'Skill', cluster: 'web' as const, importance: 0.5, description: 'd', evidence: { section: 's', quote: 'q' } });
  const link = { source: 'a', target: 'b', type: 'uses' as const, description: 'd', strength: 1 as const, evidence: { section: 's', quote: 'q' } };
  it('rejects mistakes in the dataset', () => {
    expect(() => buildGraph([area], [node('a'), node('a')], [])).toThrow(/Duplicate/);
    expect(() => buildGraph([area], [node('a')], [link])).toThrow(/unknown node/);
    expect(() => buildGraph([area], [node('a'), node('b')], [link, { ...link, source: 'b', target: 'a' }])).toThrow(/Repeated/);
  });
});

describe('layouts', () => {
  it.each(['brain', 'projects', 'skills', 'timeline'] as Mode[])('%s has a valid place for every node', (mode) => {
    expect(graph.layouts[mode]).toHaveLength(graph.nodes.length);
    for (const p of graph.layouts[mode]) for (const v of p) expect(Number.isFinite(v)).toBe(true);
  });
  it('keeps every neuron inside the brain and apart from the others', () => {
    const l = graph.layouts.brain;
    l.forEach((p, i) => {
      const q = p.slice(0, 3) as Vec3;
      expect(Math.min(cerebrumDepth(q), cerebellumDepth(q))).toBeLessThan(0.9);
      for (let j = i + 1; j < l.length; j++) expect(Math.hypot(p[0] - l[j][0], p[1] - l[j][1], p[2] - l[j][2])).toBeGreaterThan((nodeRadius(graph.nodes[i]) + nodeRadius(graph.nodes[j])) * 0.9);
    });
  });
  it('shows every project in project mode and every milestone on the timeline', () => {
    graph.nodes.forEach((n, i) => {
      if (n.type === 'project') expect(graph.layouts.projects[i][3]).toBeGreaterThan(0);
      if (n.type === 'milestone') expect(graph.layouts.timeline[i][3]).toBeGreaterThan(0);
      if (n.type === 'skill') expect(graph.layouts.skills[i][3]).toBeGreaterThan(0);
    });
  });
  it('places dated milestones at their date', () => {
    expect(toYear('2023-07')).toBeCloseTo(2023.5);
    expect(graph.layouts.timeline[at('daikin-role')][0]).toBeCloseTo(timelineX(2023 + 5 / 12), 2);
    expect(formatPeriod(nodeById('daikin-role')!)).toBe('Jun 2023 to Dec 2026');
    expect(formatPeriod(nodeById('cert-aws-ai')!)).toBeUndefined();
  });
  it('draws a brain surface without invalid points', () => {
    const s = sampleBrainSurface(3000);
    expect(s.positions.every(Number.isFinite) && s.normals.every(Number.isFinite) && s.weights.every((w) => w > 0)).toBe(true);
  });
});

describe('search', () => {
  it.each([
    ['react native', 'react-native'], ['Fintel', 'fintellium'], ['threejs', 'threejs'], ['three.js', 'threejs'], ['mcp', 'mcp'], ['llm', 'llms'],
    ['bluetooth', 'ble'], ['typescript', 'typescript'], ['haven', 'haven'], ['postgresql', 'postgres'], ['ci/cd', 'ci-cd'],
  ])('finds %s', (q, id) => { expect(searchNodes(graph.nodes, q)[0]?.id).toBe(id); });
  it('finds every node by its own name', () => {
    expect(graph.nodes.filter((n) => searchNodes(graph.nodes, n.name)[0]?.name !== n.name).map((n) => n.name)).toEqual([]);
  });
  it('returns nothing for blanks and nonsense', () => {
    expect(searchNodes(graph.nodes, '  ')).toEqual([]);
    expect(searchNodes(graph.nodes, 'zzqx')).toEqual([]);
  });
});

describe('paths and reach', () => {
  it('finds the shortest real route', () => {
    const p = shortestPath(graph, index, at('fintellium'), at('mobile-maths'))!;
    expect(p.nodes).toHaveLength(3);
    expect(p.edges.every((e) => graph.edges[e].type !== 'member')).toBe(true);
  });
  it('joins any two neurons with an unbroken chain', () => {
    for (const n of graph.nodes) {
      const p = shortestPath(graph, index, at('haven'), at(n.id))!;
      p.edges.forEach((e, i) => expect(new Set([graph.edges[e].source, graph.edges[e].target])).toEqual(new Set([graph.nodes[p.nodes[i]].id, graph.nodes[p.nodes[i + 1]].id])));
    }
  });
  it('reaches further with more steps', () => {
    const [a, b, c] = [1, 2, 3].map((s) => reach(graph, index, at('haven'), s).nodes.size);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });
});

describe('highlighting', () => {
  it('focuses a selection, lights its connections and dims the rest', () => {
    const v = look({ selectedNode: at('fintellium') });
    expect(v.nodeLevel[at('fintellium')]).toBeCloseTo(FOCUS);
    expect(v.nodeLevel[at('supabase')]).toBeCloseTo(LIT);
    expect(v.nodeLevel[at('blender')]).toBeCloseTo(DIM);
    expect(v.edgeLevel[edgeAt('fintellium~supabase')]).toBeCloseTo(LIT);
    expect(v.edgeLevel[edgeAt('kapcai-rush~blender')]).toBeLessThan(DIM);
  });
  it('lights a hovered neuron the same way', () => {
    const v = look({ hoverNode: at('threejs') });
    for (const id of ['haven', 'kapcai-rush', 'ultimate-3d-racing']) expect(v.nodeLevel[at(id)]).toBeCloseTo(LIT);
    expect(v.nodeLevel[at('firebase')]).toBeCloseTo(DIM);
  });
  it('filters by area', () => {
    const v = look({ filters: new Set<ClusterId>(['ai']) });
    expect(v.nodeLevel[at('mcp')]).toBeCloseTo(NORMAL);
    expect(v.nodeLevel[at('react')]).toBeLessThan(DIM);
  });
  it('folds a collapsed area into its hub', () => {
    const v = look({ collapsed: new Set<ClusterId>(['ai']) });
    expect(v.nodeScale[at('mcp')]).toBe(0);
    expect(v.edgeLevel[edgeAt('mcp~github')]).toBe(0);
    expect(v.nodeScale[at('cluster:ai')]).toBeGreaterThan(1);
  });
});

describe('store', () => {
  const s = () => useBrain.getState();
  it('opens the brain view for a neuron the current mode does not show', () => {
    s().setMode('timeline');
    s().select('blender');
    expect(s().mode).toBe('brain');
    s().setMode('projects');
    s().select('fintellium');
    expect(s().mode).toBe('projects');
  });
  it('unfolds an area when something inside it is selected', () => {
    s().collapseAll(true);
    s().select('mcp');
    expect(s().collapsed.has('ai')).toBe(false);
    s().collapseAll(false);
  });
  it('ignores ids that do not exist', () => {
    s().clearSelection();
    s().select('nope');
    expect(s().selected).toBeNull();
  });
});

describe('tour', () => {
  it('only visits neurons that exist, and only makes claims the data supports', () => {
    for (const step of tour) for (const id of step.nodes) expect(nodeById(id), id).toBeDefined();
    expect(relationsOf('react-native').filter((r) => r.node.type === 'project')).toHaveLength(nodeById('malamap') ? 7 : 6);
    for (const [a, b] of [['mobile-maths', 'firebase'], ['fintellium', 'supabase'], ...(nodeById('malamap') ? [['malamap', 'azure']] : []), ['fintellium', 'zustand'], ['mobile-maths', 'zustand'], ['newrll-internship', 'mongodb'], ['glucose-dashboard', 'mongodb'], ['haven', 'custom-physics'], ['ultimate-3d-racing', 'rapier']])
      expect(index.edgeAt.has(`${a}~${b}`), `${a} ${b}`).toBe(true);
    const busiest = graph.nodes.filter((n) => n.type !== 'cluster').sort((a, b) => relationsOf(b.id).length - relationsOf(a.id).length)[0];
    expect(busiest.id).toBe('mcp');
    expect(graph.stats.clusters).toBe(9);
  });
  it('compares projects by what they share', () => { expect(similarProjects('haven')[0].shared.map((n) => n.id)).toContain('threejs'); });
});

describe('engine', () => {
  it('settles every neuron on its goal and never produces an invalid number', () => {
    const e = new GraphEngine(graph, index, look({}));
    e.setMode('skills', false);
    e.setVisual(look({ mode: 'skills' }));
    for (let i = 0; i < 400; i++) e.update(0.033, i * 0.033, 0);
    expect(e.nodes.every(Number.isFinite)).toBe(true);
    expect(e.nodes[at('mcp') * 4]).toBeCloseTo(graph.layouts.skills[at('mcp')][0], 2);
    expect(e.nodes[at('jira') * 4 + 3]).toBe(0);
  });
});
