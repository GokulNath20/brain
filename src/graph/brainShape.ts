import type { Vec3 } from './types';

/**
 * The brain's anatomy as plain maths, shared by the layout script (to keep neurons inside it)
 * and the renderer (to draw its surface). x is left to right, y is up, z points to the forehead.
 */
export const CEREBRUM = { x: 7.0, up: 6.4, down: 4.4, z: 9.4 };
const TEMPORAL = { c: [4.3, -2.7, 1.7] as Vec3, r: [2.5, 2.2, 5.0] as Vec3 };
const CEREBELLUM = { c: [0, -4.5, -5.7] as Vec3, r: [4.7, 2.5, 3.2] as Vec3 };

const len = (x: number, y: number, z: number) => Math.hypot(x, y, z);
const inEllipsoid = (p: Vec3, c: Vec3, r: Vec3) => len((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]);

/** Below 1 is inside the cerebrum. */
export function cerebrumDepth([x, y, z]: Vec3) {
  return len(x / CEREBRUM.x, y / (y > 0 ? CEREBRUM.up : CEREBRUM.down), z / CEREBRUM.z);
}

export const cerebellumDepth = (p: Vec3) => inEllipsoid(p, CEREBELLUM.c, CEREBELLUM.r);

/** Small deterministic random generator, so every visit sees the same brain. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Value noise from -1 to 1. */
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const row = (j: number, k: number) => mix(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

/** Zero along the grooves of the cortex. Warping the noise makes the grooves wind like real folds. */
function folds(x: number, y: number, z: number) {
  const s = 0.52;
  const wx = noise(x * 0.35 + 9, y * 0.35, z * 0.35) * 1.5;
  const wy = noise(x * 0.35, y * 0.35 + 31, z * 0.35) * 1.5;
  return noise(x * s + wx, y * s + wy, z * s + wx * 0.6) + 0.35 * noise(x * 1.1 + 40, y * 1.1, z * 1.1);
}

export interface BrainSurface { positions: Float32Array; normals: Float32Array; weights: Float32Array }

/** Points on the cortex, cerebellum and brain stem, crowded along the folds so the grooves read as lines. */
export function sampleBrainSurface(count: number): BrainSurface {
  const rand = seeded(7);
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), weights = new Float32Array(count);
  let i = 0;

  const push = (p: Vec3, n: Vec3, weight: number) => {
    const l = len(...n) || 1;
    positions.set(p, i * 3);
    normals.set([n[0] / l, n[1] / l, n[2] / l], i * 3);
    weights[i++] = weight;
  };

  while (i < count) {
    const t = rand() * Math.PI * 2, u = rand() * 2 - 1, s = Math.sqrt(1 - u * u);
    const d: Vec3 = [s * Math.cos(t), u, s * Math.sin(t)];
    const part = rand();

    if (part < 0.72) {
      const down = d[1] < 0;
      const p: Vec3 = [d[0] * CEREBRUM.x, d[1] * (down ? CEREBRUM.down : CEREBRUM.up), d[2] * CEREBRUM.z];
      if (inEllipsoid([Math.abs(p[0]), p[1], p[2]], TEMPORAL.c, TEMPORAL.r) < 1) continue;
      if (cerebellumDepth(p) < 1) continue;
      const f = folds(...p);
      const groove = Math.exp(-((f / 0.1) ** 2));
      if (rand() > 0.13 + groove) continue;
      // The deep cleft between the two hemispheres.
      const cleft = Math.exp(-((p[0] / 0.75) ** 2)) * Math.max(0, Math.min(1, (d[1] + 0.35) * 1.6));
      const k = 1 - 0.035 * groove - 0.17 * cleft;
      push([p[0] * k, p[1] * k, p[2] * k], [d[0] / CEREBRUM.x, d[1] / CEREBRUM.up, d[2] / CEREBRUM.z], 0.35 + groove * 0.65);
    } else if (part < 0.86) {
      const side = rand() < 0.5 ? -1 : 1;
      const { c, r } = TEMPORAL;
      const p: Vec3 = [side * (c[0] + d[0] * r[0]), c[1] + d[1] * r[1], c[2] + d[2] * r[2]];
      if (cerebrumDepth(p) < 1) continue;
      const groove = Math.exp(-((folds(...p) / 0.11) ** 2));
      if (rand() > 0.13 + groove) continue;
      push(p, [side * d[0] / r[0], d[1] / r[1], d[2] / r[2]], 0.35 + groove * 0.65);
    } else if (part < 0.97) {
      const { c, r } = CEREBELLUM;
      const p: Vec3 = [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]];
      if (cerebrumDepth(p) < 1) continue;
      // The cerebellum is striped, not folded.
      const stripe = Math.pow(Math.abs(Math.sin(p[1] * 5.2 + Math.abs(p[0]) * 0.55 + noise(...p) * 0.7)), 7);
      if (rand() > 0.1 + stripe) continue;
      push(p, [d[0] / r[0], d[1] / r[1], d[2] / r[2]], 0.3 + stripe * 0.5);
    } else {
      const h = rand(), r = mix(1.45, 0.75, h);
      const p: Vec3 = [Math.cos(t) * r, mix(-4.2, -10.4, h), mix(-2.3, -4.3, h) + Math.sin(t) * r];
      push(p, [Math.cos(t), 0, Math.sin(t)], 0.45 * (1 - h * 0.8));
    }
  }
  return { positions, normals, weights };
}
