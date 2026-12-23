'use client';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import * as THREE from 'three';
import { graph, index } from '@/graph/graph';
import type { Mode, Vec3 } from '@/graph/types';
import { useBrain } from '@/state/store';
import { useReducedMotion } from '@/ui/hooks';
import { engine } from './engine';

/** What each mode looks at by default: a direction, a centre and half of the width and height to fit. */
const VIEWS: Record<Mode, { dir: Vec3; at: Vec3; half: [number, number] }> = {
  brain: { dir: [0.86, 0.24, 0.52], at: [0, -1.1, -0.2], half: [9.9, 9.3] },
  projects: { dir: [0, 0, 1], at: [0, -0.3, 0], half: [13, 9.4] },
  skills: { dir: [0, 0, 1], at: [0, 0, 0], half: [13.4, 9] },
  timeline: { dir: [0, 0, 1], at: [0, -1.2, 0], half: [17.4, 9.8] },
};
const IDLE_AFTER = 4;

export function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const calm = useReducedMotion();
  const size = useThree((s) => s.size);
  const canvas = useThree((s) => s.gl.domElement);
  const idle = useRef(0);
  const shape = `${size.width < size.height}:${Math.round(size.width / 160)}`;

  // Carry out camera orders from the interface: reset, focus on a neuron, fit a group, zoom.
  useEffect(() => {
    const c = ref.current!, camera = c.camera as THREE.PerspectiveCamera;
    const v = new THREE.Vector3(), box = new THREE.Box3();

    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), wide = size.width >= 900;
    /** Space taken by the interface on each side, in pixels. */
    const inset = { left: wide ? 285 : 8, top: wide ? 84 : 124, bottom: wide ? 84 : 132, right: wide ? 20 : 8 };
    const distanceFor = (w: number, h: number) =>
      Math.max((h / t) * (size.height / (size.height - inset.top - inset.bottom)), (w / (t * (size.width / size.height))) * (size.width / (size.width - inset.left - inset.right)));
    /** Shifts the picture so an open panel does not cover what the camera is looking at. */
    const makeRoom = (distance: number, open: boolean) => {
      const unit = (2 * t * distance) / size.height;
      const right = open && wide ? 420 : inset.right, bottom = open && !wide ? size.height * 0.52 : inset.bottom;
      void c.setFocalOffset(((right - inset.left) / 2) * unit, ((inset.top - bottom) / 2) * -unit, 0, !calm);
    };
    const run = () => {
      const { camera: order, mode, tourStep } = useBrain.getState(), view = VIEWS[mode], portrait = size.width < size.height;
      const go = !calm && order.tick > 1;
      idle.current = order.kind === 'reset' ? IDLE_AFTER - 1 : 0;
      if (order.kind === 'in' || order.kind === 'out') return void c.dolly(c.distance * (order.kind === 'in' ? 0.28 : -0.4), go);
      if (order.kind === 'reset') {
        const [w, h] = portrait && mode !== 'brain' ? [view.half[1], view.half[0]] : view.half;
        const d = distanceFor(w, h) * 1.0;
        const at = portrait && mode !== 'brain' ? [view.at[1], 0, 0] : view.at;
        v.fromArray(view.dir).normalize().multiplyScalar(d);
        makeRoom(d, false);
        return void c.setLookAt(at[0] + v.x, at[1] + v.y, at[2] + v.z, at[0], at[1], at[2], go);
      }
      const at = (order.ids ?? []).map((id) => index.nodeAt.get(id)!);
      if (!at.length) return;
      box.makeEmpty();
      at.forEach((i) => box.expandByPoint(engine.position(i, v.clone())));
      const target = box.getCenter(new THREE.Vector3());
      const hub = graph.nodes[at[0]].type === 'cluster';
      const spread = box.getSize(new THREE.Vector3()).length() / 2;
      const d = order.kind === 'focus' ? (hub ? 19 : mode === 'brain' ? 15 : 21) * (portrait ? 1.35 : 1) : Math.max(13, distanceFor(spread, spread) * 1.12);
      // Keep the current viewing angle, but in the brain lean outwards so the neuron faces the viewer.
      const dir = c.getPosition(new THREE.Vector3()).sub(c.getTarget(new THREE.Vector3())).normalize();
      if (mode === 'brain') dir.lerp(target.clone().normalize(), 0.35).normalize();
      dir.multiplyScalar(d).add(target);
      makeRoom(d, tourStep < 0);
      void c.setLookAt(dir.x, dir.y, dir.z, target.x, target.y, target.z, go);
    };
    // Wait for the scene to apply a mode change first, so the goals are the new ones.
    const frame = requestAnimationFrame(run);
    const stop = useBrain.subscribe((s, p) => {
      if (s.camera !== p.camera) requestAnimationFrame(run);
      else if (!s.selected && !s.selectedEdge && (p.selected || p.selectedEdge)) makeRoom(c.distance, false);
    });
    return () => { cancelAnimationFrame(frame); stop(); };
    // `shape` changes when the window is resized enough to need a new fit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, calm]);

  // Hovering, clicking and tapping. Picking happens on the CPU, at most once per frame.
  useEffect(() => {
    let down: { x: number; y: number; moved: boolean } | null = null, frame = 0;
    const local = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const pick = (e: PointerEvent) => {
      const h = engine.pick(...local(e), canvas.clientWidth, canvas.clientHeight, e.pointerType === 'touch');
      return { node: h.node >= 0 ? graph.nodes[h.node].id : null, edge: h.edge >= 0 ? graph.edges[h.edge].id : null };
    };
    const move = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
      if (e.pointerType === 'touch' || e.buttons) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const h = pick(e);
        canvas.style.cursor = h.node || h.edge ? 'pointer' : 'grab';
        useBrain.getState().setHover(h.node, h.edge);
      });
    };
    const press = (e: PointerEvent) => { idle.current = 0; down = down && e.isPrimary === false ? { ...down, moved: true } : { x: e.clientX, y: e.clientY, moved: false }; };
    const release = (e: PointerEvent) => {
      const tap = down && !down.moved;
      down = null;
      if (!tap || e.button > 0) return;
      const h = pick(e), s = useBrain.getState();
      if (h.node) s.select(h.node);
      else if (h.edge) s.selectEdge(h.edge);
      else if (s.selected || s.selectedEdge) s.clearSelection();
    };
    const leave = () => { cancelAnimationFrame(frame); useBrain.getState().setHover(null); };
    const wheel = () => { idle.current = 0; };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', press);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('wheel', wheel, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', press);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
    };
  }, [canvas]);

  // Left alone, the brain turns slowly.
  useFrame((_, dt) => {
    const s = useBrain.getState();
    const still = !s.selected && !s.selectedEdge && !s.hover && !s.path && s.tourStep <= 0;
    idle.current = still ? idle.current + dt : Math.min(idle.current, 1);
    if (!calm && s.mode === 'brain' && still && idle.current > IDLE_AFTER) void ref.current?.rotate(Math.min(dt, 0.05) * 0.055 * Math.min(1, (idle.current - IDLE_AFTER) / 2), 0, false);
  });

  return <CameraControls ref={ref} makeDefault smoothTime={calm ? 0.01 : 0.42} draggingSmoothTime={0.12} minDistance={3.5} maxDistance={95} dollyToCursor dollySpeed={0.7} />;
}
