'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useBrain } from '@/state/store';
import { useUrlSync } from '@/state/useUrlSync';
import { Header } from './Header';
import { InfoPanel } from './InfoPanel';
import { LeftPanel } from './LeftPanel';
import { ListView } from './ListView';
import { ModeSwitcher } from './ModeSwitcher';
import { TourCard } from './TourCard';
import { ViewControls } from './ViewControls';
import { Loader } from './Loader';

const BrainCanvas = dynamic(() => import('@/scene/BrainCanvas'), { ssr: false });

/** Checks for WebGL 2 and makes a first guess at how much this device can draw. */
function probe(): 'high' | 'medium' | 'low' | null {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low';
  return matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'medium' : 'high';
}

export function App() {
  const ready = useBrain((s) => s.ready);
  const listView = useBrain((s) => s.listView);
  const [started, setStarted] = useState(false);
  useUrlSync();

  useEffect(() => {
    const quality = probe(), s = useBrain.getState();
    if (quality) s.setQuality(quality);
    else s.setListView(true, false);
    setStarted(true); // eslint-disable-line react-hooks/set-state-in-effect -- the GPU can only be checked in the browser
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement, s = useBrain.getState();
      if (e.key === 'Escape' && !typing) {
        if (s.path) s.clearPath();
        else if (s.tourStep >= 0) s.endTour();
        else s.clearSelection();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        document.getElementById('search')?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <main className="fixed inset-0">
        {started && !listView && <BrainCanvas />}
        {listView && <ListView />}
        <AnimatePresence>{!ready && <Loader />}</AnimatePresence>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 0.8, delay: 0.3 }} className="pointer-events-none fixed inset-0 z-10 [&>*]:pointer-events-auto">
          <Header />
          {!listView && <LeftPanel />}
          {!listView && <ViewControls />}
          {!listView && <ModeSwitcher />}
          <TourCard />
          <InfoPanel />
        </motion.div>
      </main>
    </MotionConfig>
  );
}
