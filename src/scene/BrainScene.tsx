'use client';
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { graph, index } from '@/graph/graph';
import { computeVisualState } from '@/graph/visualState';
import { connectionGeometry, dendriteGeometry, dustGeometry, neuronGeometry, shellGeometry, signalGeometry } from '@/engine/geometry';
import { connectionMaterial, dendriteMaterial, dustMaterial, haloMaterial, neuronMaterial, shellMaterial, signalMaterial, type SharedUniforms } from '@/engine/materials';
import { useBrain, type Quality } from '@/state/store';
import { useReducedMotion } from '@/ui/hooks';
import { engine, exposeForTests, viewState } from './engine';
import { TimelineAxis } from './TimelineAxis';

const SHELL_POINTS = 52000;
const SHELL_SHARE: Record<Quality, number> = { high: 1, medium: 0.65, low: 0.35 };

function useAssets() {
  return useMemo(() => {
    const u: SharedUniforms = {
      uNodes: { value: engine.nodeTexture }, uEdges: { value: engine.edgeTexture },
      uTime: { value: 0 }, uDistance: { value: 40 }, uShell: { value: 0 }, uPixel: { value: 1000 },
    };
    return {
      u,
      cells: neuronGeometry(graph, new THREE.IcosahedronGeometry(1, 5)), cell: neuronMaterial(u),
      halos: neuronGeometry(graph, new THREE.PlaneGeometry(2, 2)), halo: haloMaterial(u),
      paths: connectionGeometry(engine, 22), path: connectionMaterial(u),
      branches: dendriteGeometry(graph), branch: dendriteMaterial(u),
      signals: signalGeometry(engine), signal: signalMaterial(u),
      cortex: shellGeometry(graph, SHELL_POINTS), shell: shellMaterial(u),
      specks: dustGeometry(420), dust: dustMaterial(u),
    };
  }, []);
}

export function BrainScene({ quality }: { quality: Quality }) {
  const a = useAssets();
  const calm = useReducedMotion();
  const portrait = useThree((s) => s.size.width < s.size.height);

  // Any change to the selection, filters or mode is turned into new brightness goals for the engine.
  useEffect(() => {
    const apply = () => {
      const s = useBrain.getState();
      engine.setVisual(computeVisualState(graph, index, viewState(s)));
      engine.setMode(s.mode, portrait);
    };
    apply();
    return useBrain.subscribe(apply);
  }, [portrait]);

  useEffect(() => { a.cortex.setDrawRange(0, Math.round(SHELL_POINTS * SHELL_SHARE[quality])); }, [a, quality]);
  useEffect(() => { exposeForTests(); useBrain.getState().setReady(); }, []);

  useFrame(({ camera, size, gl, clock }, delta) => {
    const dt = Math.min(delta, 0.05), s = useBrain.getState();
    a.u.uTime.value = calm ? clock.elapsedTime * 0.15 : clock.elapsedTime;
    engine.update(calm ? 1 : dt, clock.elapsedTime, calm ? 0 : 0.055);
    engine.project(camera as THREE.PerspectiveCamera, size.width, size.height);
    a.u.uDistance.value = camera.position.length();
    a.u.uPixel.value = (size.height * gl.getPixelRatio()) / 0.728;
    const busy = s.selected || s.selectedEdge || s.path || s.tourStep > 0;
    const goal = s.mode !== 'brain' ? 0 : busy ? 0.4 : 1;
    a.u.uShell.value += (goal - a.u.uShell.value) * (1 - Math.exp(-dt * 2.6));
  });

  return (
    <>
      <points geometry={a.specks} material={a.dust} renderOrder={0} />
      <points geometry={a.cortex} material={a.shell} renderOrder={1} />
      <mesh geometry={a.cells} material={a.cell} renderOrder={2} />
      <mesh geometry={a.paths} material={a.path} renderOrder={3} />
      <mesh geometry={a.branches} material={a.branch} renderOrder={4} />
      <mesh geometry={a.halos} material={a.halo} renderOrder={5} />
      {quality !== 'low' && <points geometry={a.signals} material={a.signal} renderOrder={6} />}
      <TimelineAxis portrait={portrait} />
    </>
  );
}
