'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TIMELINE, timelineX } from '@/graph/layout';
import { GraphEngine } from '@/engine/GraphEngine';
import { useBrain } from '@/state/store';

const years = Array.from({ length: TIMELINE.to - TIMELINE.from + 1 }, (_, i) => TIMELINE.from + i);
/** Text drawn by the label layer in timeline mode. */
export const AXIS_LABELS = [
  ...years.map((y) => ({ text: String(y), at: [timelineX(y), -3.3, 0] })),
  { text: 'No date given', at: [-12.4, -5.4, 0] },
];

export function TimelineAxis({ portrait }: { portrait: boolean }) {
  const material = useRef<THREE.LineBasicMaterial>(null);
  const geometry = useMemo(() => {
    const line = [[TIMELINE.left, -2.8, 0], [TIMELINE.right, -2.8, 0], ...years.flatMap((y) => [[timelineX(y), -2.8, 0], [timelineX(y), 6.6, 0]])];
    return new THREE.BufferGeometry().setFromPoints(line.map((p) => new THREE.Vector3(...GraphEngine.place(p, 'timeline', portrait))));
  }, [portrait]);
  useFrame((_, dt) => {
    const m = material.current!;
    m.opacity += ((useBrain.getState().mode === 'timeline' ? 0.13 : 0) - m.opacity) * Math.min(1, dt * 4);
    m.visible = m.opacity > 0.003;
  });
  return <lineSegments geometry={geometry} renderOrder={1}><lineBasicMaterial ref={material} color="#fde9c8" transparent opacity={0} depthWrite={false} /></lineSegments>;
}
