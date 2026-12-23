import type { ClusterId, GraphData, GraphEdge, GraphNode, Mode, Vec3 } from './types';
import { cerebellumDepth, cerebrumDepth, seeded } from './brainShape';

/** Where each knowledge area lives in the brain. Workflow tools fill the cerebellum, the journey sits in a temporal lobe. */
export const LOBES: Record<ClusterId, Vec3> = {
  mobile: [-1.2, -0.4, 6.6], web: [2.2, 3.7, 4.2], ai: [-0.4, 4.7, -1.4], cloud: [-2.4, 2.3, -6.0], devops: [3.2, -1.0, -4.6],
  iot: [4.4, -2.7, 2.6], journey: [-4.4, -2.5, -0.2], workflow: [0, -4.5, -5.7], projects: [0, 0.8, 0.5],
};

export const TIMELINE = { from: 2019, to: 2027, left: -14, right: 14 };

export const nodeRadius = (n: Pick<GraphNode, 'type' | 'importance'>) =>
  n.type === 'cluster' ? 0.42 : n.type === 'project' ? 0.15 + 0.2 * n.importance : 0.085 + 0.21 * n.importance ** 1.5;

/** '2023-06' becomes 2023.417. */
export function toYear(date: string) {
  const [y, m] = date.split('-').map(Number);
  return y + (m ? (m - 1) / 12 : 0);
}
export const timelineX = (year: number) =>
  TIMELINE.left + ((year - TIMELINE.from) / (TIMELINE.to - TIMELINE.from)) * (TIMELINE.right - TIMELINE.left);

type P = [number, number, number, number];

/** Pushes overlapping nodes apart. Fixed nodes stay where they are. */
function relax(pos: P[], gap: (i: number) => number, fixed: (i: number) => boolean, rounds: number, axes: Vec3 = [1, 1, 1]) {
  for (let r = 0; r < rounds; r++)
    for (let i = 0; i < pos.length; i++) {
      if (!pos[i][3]) continue;
      for (let j = i + 1; j < pos.length; j++) {
        if (!pos[j][3]) continue;
        const d = [0, 1, 2].map((k) => (pos[j][k] - pos[i][k]) * (axes[k] ? 1 : 0));
        const l = Math.hypot(...d) || 0.001, want = gap(i) + gap(j);
        if (l >= want) continue;
        const push = ((want - l) / l) * 0.5;
        const wi = fixed(i) ? 0 : fixed(j) ? 2 : 1, wj = fixed(j) ? 0 : fixed(i) ? 2 : 1;
        for (let k = 0; k < 3; k++) {
          pos[i][k] -= d[k] * push * wi * axes[k];
          pos[j][k] += d[k] * push * wj * axes[k];
        }
      }
    }
}

function brainLayout(nodes: GraphNode[], edges: GraphEdge[]): P[] {
  const rand = seeded(42);
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const home = nodes.map((n): Vec3 => {
    const own = LOBES[n.cluster];
    const area = n.type === 'project' && n.meta?.area ? LOBES[n.meta.area] : own;
    return own.map((v, k) => v * 0.45 + area[k] * 0.55) as Vec3;
  });
  const spread = nodes.map((n) => (n.type === 'cluster' ? 0 : 2.6));
  const pos = home.map((h, i): P => [...(h.map((v) => v + (rand() - 0.5) * 2 * spread[i]) as Vec3), 1]);
  const links = edges.filter((e) => e.type !== 'member')
    .map((e) => [index.get(e.source)!, index.get(e.target)!, e.strength * 0.0035] as const);

  for (let step = 0; step < 420; step++) {
    const heat = 1 - step / 420;
    for (const [a, b, pull] of links)
      for (let k = 0; k < 3; k++) {
        const d = pos[b][k] - pos[a][k];
        pos[a][k] += d * pull * heat;
        pos[b][k] -= d * pull * heat;
      }
    for (let i = 0; i < pos.length; i++) {
      const hold = nodes[i].type === 'cluster' ? 0.2 : nodes[i].type === 'project' ? 0.012 : 0.016;
      for (let k = 0; k < 3; k++) pos[i][k] += (home[i][k] - pos[i][k]) * hold;
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[j][0] - pos[i][0], dy = pos[j][1] - pos[i][1], dz = pos[j][2] - pos[i][2];
        const d2 = dx * dx + dy * dy + dz * dz + 0.05;
        if (d2 > 20) continue;
        const f = (0.1 * heat) / d2;
        pos[i][0] -= dx * f; pos[i][1] -= dy * f; pos[i][2] -= dz * f;
        pos[j][0] += dx * f; pos[j][1] += dy * f; pos[j][2] += dz * f;
      }
    }
    if (step % 6 === 0) relax(pos, (i) => 0.42 + nodeRadius(nodes[i]), (i) => nodes[i].type === 'cluster', 1);
    keepInside(nodes, pos);
  }
  return pos;
}

function keepInside(nodes: GraphNode[], pos: P[]) {
  pos.forEach((p, i) => {
    const q: Vec3 = [p[0], p[1], p[2]];
    const inCerebellum = nodes[i].cluster === 'workflow';
    const depth = inCerebellum ? cerebellumDepth(q) : cerebrumDepth(q);
    if (depth <= 0.88) return;
    const c = inCerebellum ? LOBES.workflow : [0, 0, 0];
    for (let k = 0; k < 3; k++) p[k] = c[k] + (p[k] - c[k]) * (0.88 / depth);
  });
}

/** Projects on a ring. What they share drifts to the middle, what only one uses sits outside next to it. */
function projectLayout(nodes: GraphNode[]): P[] {
  const projects = nodes.filter((n) => n.type === 'project');
  const order = ['mobile', 'cloud', 'iot', 'ai', 'web'];
  projects.sort((a, b) => order.indexOf(a.meta!.area!) - order.indexOf(b.meta!.area!));
  const at = new Map(projects.map((p, i) => {
    const t = Math.PI / 2 + 0.5 - (i / projects.length) * Math.PI * 2;
    return [p.id, [Math.cos(t) * 9.6, Math.sin(t) * 6.6, Math.sin(t * 3) * 0.8] as Vec3];
  }));
  const rand = seeded(5);
  const pos = nodes.map((n): P => {
    const own = at.get(n.id);
    if (own) return [...own, 1.5];
    const users = n.type === 'milestone' ? [] : n.relatedProjectIds;
    if (!users.length) return [0, 0, -4, 0];
    const mean = [0, 1, 2].map((k) => users.reduce((s, u) => s + at.get(u)![k], 0) / users.length);
    const out = users.length === 1 ? 1.32 : 0.86;
    return [mean[0] * out + (rand() - 0.5), mean[1] * out + (rand() - 0.5), (rand() - 0.5) * 3, 1];
  });
  relax(pos, (i) => (nodes[i].type === 'project' ? 1.05 : 0.62), (i) => nodes[i].type === 'project', 260, [1, 1, 0.3]);
  return pos;
}

/** Each knowledge area becomes its own galaxy, with its most important skills nearest the core. */
function skillLayout(nodes: GraphNode[]): P[] {
  const centres: Partial<Record<ClusterId, Vec3>> = {
    mobile: [-9.2, 4.0, 0], ai: [0, 5.0, -1], web: [8.8, 4.4, 0], cloud: [-6.6, -4.6, 0], devops: [2.6, -4.6, 0.5], iot: [9.6, -3.6, 0], projects: [0, 0.2, -3],
  };
  const pos: P[] = nodes.map(() => [0, 0, -6, 0]);
  for (const [id, c] of Object.entries(centres) as [ClusterId, Vec3][]) {
    const members = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.cluster === id && n.type !== 'cluster').sort((a, b) => b.n.importance - a.n.importance);
    pos[nodes.findIndex((n) => n.type === 'cluster' && n.cluster === id)] = [...c, id === 'projects' ? 0 : 1.1];
    members.forEach(({ i }, k) => {
      const t = k * 2.39996, r = 1.0 + 0.56 * Math.sqrt(k + 0.4);
      pos[i] = id === 'projects'
        ? [(k / (members.length - 1) - 0.5) * 21, c[1] + Math.sin(k * 1.9) * 0.55, c[2], 0.62]
        : [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r * 0.86, c[2] + Math.sin(k * 1.7) * 0.9, 1.05];
    });
  }
  relax(pos, (i) => 0.36 + nodeRadius(nodes[i]) * 0.8, (i) => nodes[i].type === 'cluster', 60, [1, 1, 0.2]);
  return pos;
}

/** Dated milestones along a time axis with what each one involved around it. Undated ones wait in a row below. */
function timelineLayout(nodes: GraphNode[], edges: GraphEdge[]): P[] {
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const pos: P[] = nodes.map(() => [0, 0, -8, 0]);
  const all = nodes.filter((n) => n.type === 'milestone');
  const dated = all.filter((n) => n.meta?.start).sort((a, b) => toYear(a.meta!.start!) - toYear(b.meta!.start!));
  const undated = all.filter((n) => !n.meta?.start).sort((a, b) => (a.meta?.order ?? 9) - (b.meta?.order ?? 9));
  const heights: Record<string, number> = {};
  const seen = new Map<string, number>();

  dated.forEach((n) => {
    const x = timelineX(toYear(n.meta!.start!));
    const stacked = seen.get(n.meta!.start!) ?? 0;
    seen.set(n.meta!.start!, stacked + 1);
    heights[n.id] = n.kind === 'Experience' ? (n.id.includes('daikin') ? 0 : 3.6) : n.kind === 'Education' ? 0 : 3.4 + stacked * 1.7;
    pos[index.get(n.id)!] = [x, heights[n.id], 0, 1.5];
  });
  undated.forEach((n, i) => { pos[index.get(n.id)!] = [-10 + i * 5, -6.6, 0, 1.2]; });

  for (const m of [...dated, ...undated]) {
    const c = pos[index.get(m.id)!];
    const kids = edges.filter((e) => e.type === 'milestone' && e.source === m.id).map((e) => index.get(e.target)!).filter((i) => !pos[i][3]);
    // A close fan, never spread along the years: the website dates the role, not each thing done in it.
    const wide = kids.length > 9;
    kids.forEach((i, k) => {
      if (wide) { const t = (k / (kids.length - 1) - 0.5) * 2.7; pos[i] = [c[0] + Math.cos(t) * 3.4 + 0.4, c[1] + Math.sin(t) * 2.3, 0, 1]; }
      else if (m.meta?.start) {
        const t = kids.length === 1 ? 0 : Math.PI * (0.02 + (k / (kids.length - 1)) * 0.96);
        const r = kids.length === 1 ? 1.5 : 2.5;
        pos[i] = [c[0] + (kids.length === 1 ? -r : Math.cos(t) * r * 1.35), c[1] + Math.sin(t) * r, (k % 3) - 1, 1];
      } else pos[i] = [c[0] + (k - (kids.length - 1) / 2) * 1.7, c[1] - 1.6 - (k % 2) * 0.8, 0, 1];
    });
  }
  relax(pos, (i) => (nodes[i].type === 'milestone' ? 0.8 : 0.55), (i) => nodes[i].type === 'milestone', 80, [1, 1, 0]);
  return pos;
}

export function buildLayouts(nodes: GraphNode[], edges: GraphEdge[]): GraphData['layouts'] {
  const round = (l: P[]) => l.map((p) => p.map((v) => Math.round(v * 1000) / 1000) as P);
  const layouts: Record<Mode, P[]> = {
    brain: brainLayout(nodes, edges), projects: projectLayout(nodes), skills: skillLayout(nodes), timeline: timelineLayout(nodes, edges),
  };
  return { brain: round(layouts.brain), projects: round(layouts.projects), skills: round(layouts.skills), timeline: round(layouts.timeline) };
}
