'use client';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { edgeById, nodeById } from '@/graph/graph';
import { useBrain } from '@/state/store';
import { useIsWide } from './hooks';
import { EdgeDetails } from './EdgeDetails';
import { NodeDetails } from './NodeDetails';

/** Slides in from the right on a wide screen, and up from the bottom on a phone. */
export function InfoPanel() {
  const node = nodeById(useBrain((s) => s.selected)), edge = edgeById(useBrain((s) => s.selectedEdge));
  const wide = useIsWide(), scroller = useRef<HTMLDivElement>(null);
  const key = node?.id ?? edge?.id;
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [key]);
  const away = wide ? { opacity: 0, x: 40 } : { opacity: 0, y: 60 };
  return (
    <AnimatePresence>
      {key && (
        <motion.aside key="panel" aria-label={node ? `About ${node.name}` : 'About this connection'} data-testid="panel" initial={away} animate={{ opacity: 1, x: 0, y: 0 }} exit={away} transition={{ type: 'spring', stiffness: 300, damping: 34 }}
          className="glass absolute inset-x-2 bottom-2 z-20 flex max-h-[52dvh] flex-col overflow-hidden min-[900px]:inset-x-auto min-[900px]:bottom-5 min-[900px]:right-5 min-[900px]:top-24 min-[900px]:max-h-none min-[900px]:w-[25rem] max-[899px]:!bg-[rgb(11_16_31/0.9)]">
          <button type="button" className="icon-button absolute right-2.5 top-2.5 z-10" aria-label="Close" onClick={() => useBrain.getState().clearSelection()}><X size={18} /></button>
          <div ref={scroller} className="scroll min-h-0 flex-1 p-5" aria-live="polite">
            {node ? <NodeDetails key={node.id} node={node} /> : edge && <EdgeDetails edge={edge} />}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
