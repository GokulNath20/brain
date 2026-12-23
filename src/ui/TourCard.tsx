'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useBrain } from '@/state/store';
import { tour } from '@/state/tour';

export function TourCard() {
  const step = useBrain((s) => s.tourStep), { goToStep, endTour } = useBrain.getState();
  const at = tour[step], last = step === tour.length - 1;
  return (
    <AnimatePresence>
      {at && (
        <motion.section key="tour" aria-label="Guided tour" data-testid="tour" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }}
          className="glass absolute inset-x-3 bottom-3 z-20 mx-auto max-w-lg p-5 sm:bottom-5">
          <button type="button" className="icon-button absolute right-2.5 top-2.5" aria-label="End the tour" onClick={endTour}><X size={18} /></button>
          <motion.div key={step} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} aria-live="polite">
            <h2 className="pr-10 text-lg font-bold leading-snug">{at.title}</h2>
            <p className="mt-1.5 leading-relaxed text-soft">{at.text}</p>
          </motion.div>
          <div className="mt-4 flex items-center justify-between">
            <span className="font-mono text-sm text-quiet">{step + 1} of {tour.length}</span>
            <div className="flex gap-1.5">
              <button type="button" className="icon-button disabled:opacity-30" aria-label="Previous stop" disabled={step === 0} onClick={() => goToStep(step - 1)}><ArrowLeft size={18} /></button>
              <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ice px-4 text-sm font-semibold text-void hover:bg-white" onClick={() => (last ? endTour() : goToStep(step + 1))}>
                {last ? 'Start exploring' : 'Next'}{!last && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
