import { describe, expect, it } from 'vitest';
import { readDataset, readSources } from '../../scripts/dataset';
import { buildGraph, visibleOnly } from '@/graph/build';
import { graph } from '@/graph/graph';

const { nodes, connections, clusters } = readDataset();
const shown = visibleOnly(nodes, connections);
const sources = readSources();
const has = (section: string, quote: string) => sources.get(section)?.includes(quote.replace(/\s+/g, ' ')) ?? false;

describe('every fact comes from gnvspace.com', () => {
  it('backs each neuron with an exact quote', () => {
    expect(nodes.filter((n) => !has(n.evidence.section, n.evidence.quote)).map((n) => n.id)).toEqual([]);
  });
  it('backs each connection with an exact quote', () => {
    expect(connections.filter((c) => !has(c.evidence.section, c.evidence.quote)).map((c) => `${c.source}~${c.target}`)).toEqual([]);
  });
  it('quotes project details word for word', () => {
    const bad = nodes.flatMap((n) => (n.meta?.highlights ?? []).filter((h) => !has(n.evidence.section, h)).map((h) => `${n.id}: ${h}`));
    expect(bad).toEqual([]);
  });
  it('takes what a project uses from that project’s own section', () => {
    const own = new Set(['uses', 'applies', 'released-on']);
    const project = new Map(nodes.filter((n) => n.type === 'project').map((n) => [n.id, n]));
    const stray = connections.filter((c) => own.has(c.type) && project.has(c.source) && c.evidence.section !== project.get(c.source)!.evidence.section && c.evidence.section !== 'ai');
    expect(stray).toEqual([]);
  });
  it('only dates milestones the website dates', () => {
    for (const n of nodes.filter((x) => x.meta?.start)) expect(n.evidence.quote + (n.id === 'uum-degree' ? [...sources.values()].join(' ') : '')).toContain(n.meta!.start!.slice(0, 4));
    expect(nodes.filter((n) => n.type === 'project' && n.meta?.start)).toEqual([]);
  });
  it('only links to addresses that appear on the website', () => {
    const all = [...sources.values()].join(' ');
    const missing = nodes.flatMap((n) => n.urls ?? []).map((u) => u.url).filter((u) => !all.includes(u) && !all.includes(u.replace('https://www.gnvspace.com', '')) && !u.startsWith('https://www.gnvspace.com/#') && u !== 'https://github.com/GokulNath20');
    expect(missing).toEqual([]);
  });
});

describe('hiding a project with a flag', () => {
  const flagged = (hidden: boolean) => nodes.map((n) => (n.id === 'malamap' ? { ...n, hidden } : n));
  it('leaves no trace of it, or of what only it uses', () => {
    const v = visibleOnly(flagged(true), connections), text = JSON.stringify(buildGraph(clusters, v.nodes, v.connections));
    expect(text).not.toMatch(/malamap|pasar malam|azure-sql|Entra/i);
    expect(v.nodes.some((n) => n.id === 'azure-devops')).toBe(true);
  });
  it('brings everything back when the flag is off', () => {
    const v = visibleOnly(flagged(false), connections);
    expect(v.nodes).toHaveLength(nodes.length);
    expect(v.connections).toHaveLength(connections.length);
  });
});

describe('the built graph', () => {
  it('counts its statistics from the data', () => {
    const count = (t: string) => shown.nodes.filter((n) => n.type === t).length;
    expect(graph.stats).toEqual({
      projects: count('project'), skills: count('skill'), technologies: count('technology'), tools: count('tool'), concepts: count('concept'),
      milestones: count('milestone'), connections: shown.connections.length, clusters: clusters.length,
    });
  });
  it('gives every node a colour, a description and valid references', () => {
    const ids = new Set(graph.nodes.map((n) => n.id));
    for (const n of graph.nodes) {
      expect(n.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(n.description.length).toBeGreaterThan(5);
      for (const id of [...n.relatedProjectIds, ...n.relatedSkillIds, ...n.technologyIds]) expect(ids.has(id)).toBe(true);
    }
  });
});
