import type { GraphNode } from './types';

/** Other names people type for the same thing. */
const ALIASES: Record<string, string> = {
  'react-native': 'rn', typescript: 'ts', javascript: 'js', mcp: 'mcp', a2a: 'a2a agent to agent', llms: 'llm gpt', rag: 'rag', ble: 'ble bluetooth',
  hms: 'hms', i18n: 'localisation localization languages', 'secure-sign-in': 'login auth', postgres: 'postgresql sql', kapcai: 'motorbike',
  threejs: '3d webgl threejs', nodejs: 'nodejs', ieq: 'ieq iaq air quality', 'ci-cd': 'cicd pipeline', aws: 'amazon web services', fcm: 'fcm', 'rn-diagnostics': 'npm library',
  'app-releases': 'play store appstore', 'on-device-inference': 'edge ai',
};

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();
const packed = (s: string) => clean(s).replace(/ /g, '');

function score(node: GraphNode, q: string, typed: string) {
  const name = clean(node.name), tight = packed(q);
  if (node.name.toLowerCase() === typed) return 115;
  if (name === q || packed(node.name) === tight) return 100;
  if (name.startsWith(q) || packed(node.name).startsWith(tight)) return 80;
  const alias = ` ${ALIASES[node.id] ?? ''}`;
  if (alias.includes(` ${q}`)) return 75;
  if (name.split(' ').some((w) => w.startsWith(q))) return 65;
  const words = q.split(' ');
  if (words.length > 1 && words.every((w) => name.includes(w))) return 60;
  if (q.length > 2 && packed(node.name).includes(tight)) return 50;
  if (clean(node.kind).startsWith(q) || node.type.startsWith(q)) return 32;
  if (q.length > 2 && clean(node.description).includes(q)) return 20;
  return 0;
}

export function searchNodes(nodes: GraphNode[], query: string, limit = 8): GraphNode[] {
  const q = clean(query);
  if (!q) return [];
  return nodes
    .map((node) => ({ node, s: score(node, q, query.trim().toLowerCase()) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s + b.node.importance * 8 - (a.s + a.node.importance * 8))
    .slice(0, limit)
    .map((r) => r.node);
}
