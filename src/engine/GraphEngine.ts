import * as THREE from 'three';
import type { GraphData, Mode, Vec3 } from '@/graph/types';
import type { GraphIndex } from '@/graph/graph';
import { nodeRadius } from '@/graph/layout';
import { seeded } from '@/graph/brainShape';
import { DIM, type VisualState } from '@/graph/visualState';

export interface Hit { node: number; edge: number }
export interface ScreenPoint { x: number; y: number; depth: number; r: number; visible: boolean }

/** Points checked along each curve when picking a connection. */
const CURVE_STEPS = 14;

/**
 * Holds the live state of the graph: where every neuron is and how bright it is right now.
 * It writes both into small float textures that all shaders read, so moving the whole graph costs two
 * uploads per frame. It knows nothing about React or about how things are drawn.
 */
export class GraphEngine {
  readonly nodeTexture: THREE.DataTexture;
  readonly edgeTexture: THREE.DataTexture;
  /** x, y, z and radius for each node. */
  readonly nodes: Float32Array;
  readonly levels: Float32Array;
  readonly edgeLevels: Float32Array;
  readonly ends: Uint16Array;
  /** Two random bends per edge, which make pathways curve like axons. */
  readonly bends: Float32Array;
  readonly radii: Float32Array;
  readonly screen: ScreenPoint[];
  /** On-screen label boxes, filled in by the label layer so labels can be clicked too. */
  labelBoxes: { node: number; x0: number; y0: number; x1: number; y1: number }[] = [];

  private readonly nodeData: Float32Array;
  private readonly edgeData: Float32Array;
  private readonly goal: Float32Array;
  private readonly rest: Float32Array;
  private readonly phase: Float32Array;
  private target: VisualState;
  private readonly v = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();

  constructor(readonly graph: GraphData, index: GraphIndex, initial: VisualState) {
    const n = graph.nodes.length, e = graph.edges.length;
    this.nodeData = new Float32Array(n * 2 * 4);
    this.edgeData = new Float32Array(e * 4);
    this.nodes = this.nodeData.subarray(0, n * 4);
    this.levels = new Float32Array(n);
    this.edgeLevels = new Float32Array(e);
    this.goal = new Float32Array(n * 3);
    this.rest = new Float32Array(n * 3);
    this.phase = new Float32Array(n);
    this.radii = Float32Array.from(graph.nodes, nodeRadius);
    this.ends = new Uint16Array(graph.edges.flatMap((x) => [index.nodeAt.get(x.source)!, index.nodeAt.get(x.target)!]));
    const rand = seeded(11);
    this.bends = Float32Array.from({ length: e * 6 }, () => (rand() - 0.5) * 0.34);
    for (let i = 0; i < n; i++) this.phase[i] = rand() * 6.28;
    this.screen = graph.nodes.map(() => ({ x: 0, y: 0, depth: 0, r: 0, visible: false }));
    this.nodeTexture = new THREE.DataTexture(this.nodeData, n, 2, THREE.RGBAFormat, THREE.FloatType);
    this.edgeTexture = new THREE.DataTexture(this.edgeData, e, 1, THREE.RGBAFormat, THREE.FloatType);
    this.target = initial;
    this.setMode('brain', false);
    // Neurons grow outwards from the middle of the brain on the first frames.
    for (let i = 0; i < n * 3; i++) this.rest[i] = this.goal[i] * 0.25;
  }

  /** On tall screens the flat layouts are turned a quarter, so they fill the height instead of shrinking. */
  static place(p: readonly number[], mode: Mode, portrait: boolean): Vec3 {
    return portrait && mode !== 'brain' ? [p[1], -p[0], p[2]] : [p[0], p[1], p[2]];
  }

  setMode(mode: Mode, portrait: boolean) {
    this.graph.layouts[mode].forEach((p, i) => {
      // Neurons hidden in this mode shrink where they are instead of flying across the view.
      if (p[3] > 0) this.goal.set(GraphEngine.place(p, mode, portrait), i * 3);
    });
  }

  setVisual(v: VisualState) { this.target = v; }

  /** Moves everything a step towards its goal. */
  update(dt: number, time: number, sway: number) {
    const go = 1 - Math.exp(-dt * 3.4), glow = 1 - Math.exp(-dt * 9), n = this.levels.length;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        const j = i * 3 + k;
        this.rest[j] += (this.goal[j] - this.rest[j]) * go;
        this.nodes[i * 4 + k] = this.rest[j] + Math.sin(time * (0.35 + k * 0.07) + this.phase[i] + k * 2.1) * sway;
      }
      const r = i * 4 + 3;
      this.nodes[r] += (this.radii[i] * this.target.nodeScale[i] - this.nodes[r]) * go;
      if (this.target.nodeScale[i] === 0 && this.nodes[r] < 0.004) this.nodes[r] = 0;
      this.levels[i] += (this.target.nodeLevel[i] - this.levels[i]) * glow;
      this.nodeData[(n + i) * 4] = this.levels[i];
      this.nodeData[(n + i) * 4 + 1] = this.phase[i];
    }
    for (let i = 0; i < this.edgeLevels.length; i++) {
      this.edgeLevels[i] += (this.target.edgeLevel[i] - this.edgeLevels[i]) * glow;
      if (this.target.edgeLevel[i] === 0 && this.edgeLevels[i] < 0.004) this.edgeLevels[i] = 0;
      this.edgeData[i * 4] = this.edgeLevels[i];
    }
    this.nodeTexture.needsUpdate = true;
    this.edgeTexture.needsUpdate = true;
  }

  /** Works out where every neuron is on screen, for labels and picking. */
  project(camera: THREE.PerspectiveCamera, width: number, height: number) {
    this.size.w = width;
    this.size.h = height;
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const focal = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    for (let i = 0; i < this.screen.length; i++) {
      const s = this.screen[i], r = this.nodes[i * 4 + 3];
      this.toScreen(this.nodes[i * 4], this.nodes[i * 4 + 1], this.nodes[i * 4 + 2], width, height, s);
      s.r = s.depth > 0 ? (r * focal) / s.depth : 0;
      s.visible = r > 0.02 && s.depth > 0.5;
    }
  }

  private toScreen(x: number, y: number, z: number, width: number, height: number, out: { x: number; y: number; depth: number }) {
    const e = this.m.elements;
    out.depth = e[3] * x + e[7] * y + e[11] * z + e[15];
    this.v.set(x, y, z).applyMatrix4(this.m);
    out.x = (this.v.x * 0.5 + 0.5) * width;
    out.y = (-this.v.y * 0.5 + 0.5) * height;
  }

  private readonly size = { w: 1, h: 1 };
  curveOnScreen(edge: number, t: number) {
    const p = this.curvePoint(edge, t, new THREE.Vector3()), out = { x: 0, y: 0, depth: 0 };
    this.toScreen(p.x, p.y, p.z, this.size.w, this.size.h, out);
    return out;
  }

  /** The same curve the connection shader draws. */
  curvePoint(edge: number, t: number, out: THREE.Vector3) {
    const a = this.ends[edge * 2] * 4, b = this.ends[edge * 2 + 1] * 4, n = this.nodes, u = 1 - t;
    const l = Math.hypot(n[b] - n[a], n[b + 1] - n[a + 1], n[b + 2] - n[a + 2]);
    const at = (k: number) => {
      const p = n[a + k], q = n[b + k];
      const c1 = p + (q - p) * 0.3 + this.bends[edge * 6 + k] * l, c2 = p + (q - p) * 0.7 + this.bends[edge * 6 + 3 + k] * l;
      return u * u * u * p + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * q;
    };
    return out.set(at(0), at(1), at(2));
  }

  /** Finds what is under the pointer. Neurons and their labels win over connections. */
  pick(x: number, y: number, width: number, height: number, touch: boolean): Hit {
    let node = -1, best = Infinity;
    for (let i = 0; i < this.screen.length; i++) {
      const s = this.screen[i];
      if (!s.visible) continue;
      const reachPx = Math.max(s.r * 1.25, touch ? 20 : 10);
      const d = Math.hypot(s.x - x, s.y - y) / reachPx;
      if (d > 1) continue;
      const score = d + s.depth * 0.02 + (this.levels[i] <= DIM * 1.5 ? 1 : 0);
      if (score < best) { best = score; node = i; }
    }
    if (node < 0) node = this.labelBoxes.find((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1)?.node ?? -1;
    if (node >= 0) return { node, edge: -1 };

    let edge = -1, near = touch ? 14 : 7;
    const p = { x: 0, y: 0, depth: 0 }, q = { x: 0, y: 0, depth: 0 }, w = new THREE.Vector3();
    for (let i = 0; i < this.edgeLevels.length; i++) {
      if (this.edgeLevels[i] < 0.08) continue;
      const a = this.screen[this.ends[i * 2]], b = this.screen[this.ends[i * 2 + 1]];
      const slack = 0.35 * Math.hypot(a.x - b.x, a.y - b.y) + near;
      if (x < Math.min(a.x, b.x) - slack || x > Math.max(a.x, b.x) + slack || y < Math.min(a.y, b.y) - slack || y > Math.max(a.y, b.y) + slack) continue;
      for (let s = 0; s <= CURVE_STEPS; s++) {
        this.curvePoint(i, s / CURVE_STEPS, w);
        this.toScreen(w.x, w.y, w.z, width, height, q);
        if (s && p.depth > 0 && q.depth > 0) {
          const dx = q.x - p.x, dy = q.y - p.y, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1)));
          const d = Math.hypot(p.x + dx * t - x, p.y + dy * t - y);
          if (d < near) { near = d; edge = i; }
        }
        p.x = q.x; p.y = q.y; p.depth = q.depth;
      }
    }
    return { node: -1, edge };
  }

  position(i: number, out: THREE.Vector3) { return out.fromArray(this.goal, i * 3); }

  dispose() {
    this.nodeTexture.dispose();
    this.edgeTexture.dispose();
  }
}
