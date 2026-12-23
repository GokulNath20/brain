'use client';
import { useCallback, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useBrain, type Quality } from '@/state/store';
import { BrainScene } from './BrainScene';
import { CameraRig } from './CameraRig';
import { LabelLayer } from './LabelLayer';

const DPR: Record<Quality, [number, number]> = { high: [1, 2], medium: [1, 1.35], low: [0.75, 1] };
const STEP_DOWN: Record<Quality, Quality> = { high: 'medium', medium: 'low', low: 'low' };

export default function BrainCanvas() {
  const quality = useBrain((s) => s.quality);
  const setQuality = useBrain((s) => s.setQuality);
  const slower = useCallback(() => {
    // ?quality=high in the address keeps the setting fixed.
    if (!new URLSearchParams(location.search).has('quality')) setQuality(STEP_DOWN[useBrain.getState().quality]);
  }, [setQuality]);

  useEffect(() => {
    document.documentElement.dataset.quality = quality;
  }, [quality]);

  return (
    <Canvas
      className="!fixed inset-0 touch-none"
      dpr={DPR[quality]}
      camera={{ fov: 40, near: 0.1, far: 220, position: [44, 14, 32] }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }}
      onCreated={({ gl }) => {
        gl.setClearColor('#04060e');
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          useBrain.getState().setListView(true, false);
        });
      }}
    >
      <PerformanceMonitor onDecline={slower} bounds={() => [38, 70]} flipflops={3}>
        <BrainScene quality={quality} />
        <CameraRig />
        <LabelLayer />
        {quality !== 'low' && (
          <EffectComposer multisampling={quality === 'high' ? 4 : 0} enableNormalPass={false}>
            <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.22} luminanceSmoothing={0.35} radius={0.72} />
            <Vignette offset={0.28} darkness={0.72} />
          </EffectComposer>
        )}
      </PerformanceMonitor>
    </Canvas>
  );
}
