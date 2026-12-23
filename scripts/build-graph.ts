import fs from 'node:fs';
import path from 'node:path';
import { buildGraph, visibleOnly } from '../src/graph/build';
import { readDataset } from './dataset';

const { clusters, ...all } = readDataset();
const { nodes, connections } = visibleOnly(all.nodes, all.connections);
const graph = buildGraph(clusters, nodes, connections);
const out = path.resolve(import.meta.dirname, '../src/generated/graph.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(graph));
console.log('Graph built:', JSON.stringify(graph.stats));
