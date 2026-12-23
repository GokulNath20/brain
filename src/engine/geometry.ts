import * as THREE from 'three';
import type { GraphData } from '@/graph/types';
import type { GraphEngine } from './GraphEngine';
import { sampleBrainSurface, seeded } from '@/graph/brainShape';
import { LOBES } from '@/graph/layout';

const linear = (hex: string) => new THREE.Color(hex).toArray() as [number, number, number];
const attr = (data: number[] | Float32Array, size: number) => new THREE.InstancedBufferAttribute(data instanceof Float32Array ? data : new Float32Array(data), size);
const everywhere = (g: THREE.BufferGeometry) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g; };

/** One shape repeated for every neuron. */
export function neuronGeometry(graph: GraphData, base: THREE.BufferGeometry) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('aNode', attr(graph.nodes.map((_, i) => i), 1));
  g.setAttribute('aColor', attr(graph.nodes.flatMap((n) => linear(n.color)), 3));
  g.instanceCount = graph.nodes.length;
  return everywhere(g);
}

function strip(segments: number) {
  const g = new THREE.InstancedBufferGeometry(), p: number[] = [], ix: number[] = [];
  for (let i = 0; i <= segments; i++) p.push(i / segments, -1, 0, i / segments, 1, 0);
  for (let i = 0; i < segments; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
}

/** All connections in a single draw call. */
export function connectionGeometry(engine: GraphEngine, segments: number) {
  const { graph, ends, bends } = engine, g = strip(segments), rand = seeded(3);
  const bend = (from: number) => graph.edges.flatMap((_, i) => [bends[i * 6 + from], bends[i * 6 + from + 1], bends[i * 6 + from + 2]]);
  g.setAttribute('aEdge', attr(graph.edges.flatMap((_, i) => [i, ends[i * 2], ends[i * 2 + 1], rand()]), 4));
  g.setAttribute('aBend1', attr(bend(0), 3));
  g.setAttribute('aBend2', attr(bend(3), 3));
  g.setAttribute('aFrom', attr(graph.edges.flatMap((_, i) => linear(graph.nodes[ends[i * 2]].color)), 3));
  g.setAttribute('aTo', attr(graph.edges.flatMap((_, i) => linear(graph.nodes[ends[i * 2 + 1]].color)), 3));
  g.instanceCount = graph.edges.length;
  return everywhere(g);
}

/** The short branches around each cell body. */
export function dendriteGeometry(graph: GraphData) {
  const g = strip(7), rand = seeded(21), node: number[] = [], dir: number[] = [], bend: number[] = [], color: number[] = [];
  const v = new THREE.Vector3();
  graph.nodes.forEach((n, i) => {
    const count = n.type === 'cluster' ? 16 : n.type === 'project' || n.type === 'milestone' ? 11 : 6;
    for (let k = 0; k < count; k++) {
      const y = 1 - (2 * (k + 0.5)) / count, t = k * 2.4 + rand() * 0.9, s = Math.sqrt(1 - y * y);
      dir.push(...v.set(Math.cos(t) * s, y, Math.sin(t) * s).toArray());
      bend.push((rand() - 0.5) * 1.1, (rand() - 0.5) * 1.1, (rand() - 0.5) * 1.1);
      node.push(i, rand() * 6.28);
      color.push(...linear(n.color));
    }
  });
  g.setAttribute('aNode', attr(node, 2));
  g.setAttribute('aDir', attr(dir, 3));
  g.setAttribute('aBend', attr(bend, 3));
  g.setAttribute('aColor', attr(color, 3));
  g.instanceCount = node.length / 2;
  return everywhere(g);
}

/** Particles that travel along the pathways. The GPU moves them, so they cost nothing per frame here. */
export function signalGeometry(engine: GraphEngine) {
  const { graph, ends, bends } = engine, rand = seeded(17), g = new THREE.BufferGeometry();
  const edge: number[] = [], b1: number[] = [], b2: number[] = [], color: number[] = [], speed: number[] = [];
  graph.edges.forEach((e, i) => {
    for (let k = 0; k < (e.type === 'member' ? 1 : 1 + e.strength); k++) {
      edge.push(i, ends[i * 2], ends[i * 2 + 1], rand());
      b1.push(bends[i * 6], bends[i * 6 + 1], bends[i * 6 + 2]);
      b2.push(bends[i * 6 + 3], bends[i * 6 + 4], bends[i * 6 + 5]);
      color.push(...linear(graph.nodes[ends[i * 2 + (rand() > 0.5 ? 1 : 0)]].color));
      speed.push(0.5 + rand() * 0.9);
    }
  });
  const f = (d: number[], n: number) => new THREE.Float32BufferAttribute(d, n);
  g.setAttribute('position', f(new Array(speed.length * 3).fill(0), 3));
  g.setAttribute('aEdge', f(edge, 4));
  g.setAttribute('aBend1', f(b1, 3));
  g.setAttribute('aBend2', f(b2, 3));
  g.setAttribute('aColor', f(color, 3));
  g.setAttribute('aSpeed', f(speed, 1));
  return everywhere(g);
}

/** The brain surface, tinted by whichever knowledge area lies underneath. */
export function shellGeometry(graph: GraphData, count: number) {
  const { positions, normals, weights } = sampleBrainSurface(count), g = new THREE.BufferGeometry();
  const tint = new Float32Array(count * 3), base = linear('#6f9fe8');
  const lobes = graph.clusters.filter((c) => c.id !== 'projects').map((c) => ({ at: LOBES[c.id], c: linear(c.color) }));
  for (let i = 0; i < count; i++) {
    let sum = 0;
    const mix = [0, 0, 0];
    for (const l of lobes) {
      const w = 1 / (Math.hypot(positions[i * 3] - l.at[0], positions[i * 3 + 1] - l.at[1], positions[i * 3 + 2] - l.at[2]) ** 6 + 0.01);
      sum += w;
      for (let k = 0; k < 3; k++) mix[k] += l.c[k] * w;
    }
    for (let k = 0; k < 3; k++) tint[i * 3 + k] = base[k] * 0.45 + (mix[k] / sum) * 0.55;
  }
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('aWeight', new THREE.BufferAttribute(weights, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(tint, 3));
  return everywhere(g);
}

export function dustGeometry(count: number) {
  const g = new THREE.BufferGeometry(), rand = seeded(99), p: number[] = [], seed: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(16 + rand() * 46);
    p.push(...v.toArray());
    seed.push(rand());
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  return everywhere(g);
}
