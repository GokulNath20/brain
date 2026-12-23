import fs from 'node:fs';
import path from 'node:path';
import type { ClusterInput, ConnectionInput, NodeInput } from '../src/graph/types';

const root = path.resolve(import.meta.dirname, '../data');
const json = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')) as T;

/** Reads every hand-written file in data/. New files in data/nodes are picked up on their own. */
export function readDataset() {
  return {
    clusters: json<ClusterInput[]>('clusters.json'),
    nodes: fs.readdirSync(path.join(root, 'nodes')).sort().flatMap((f) => json<NodeInput[]>(`nodes/${f}`)),
    connections: json<ConnectionInput[]>('connections.json'),
  };
}

/** The website text each quote is checked against, one entry per file in data/source. */
export function readSources() {
  const dir = path.join(root, 'source');
  return new Map(fs.readdirSync(dir).map((f) => [path.basename(f, '.txt'), fs.readFileSync(path.join(dir, f), 'utf8').replace(/\s+/g, ' ')]));
}
