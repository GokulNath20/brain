import type { Evidence } from '@/graph/types';
import { sourceLink } from '@/graph/graph';

export function Source({ evidence }: { evidence?: Evidence }) {
  if (!evidence) return null;
  return (
    <section className="border-t border-line pt-4 text-[0.8125rem] leading-relaxed text-quiet">
      <p>The website says: “{evidence.quote}”</p>
      <a className="text-button mt-1 inline-block" href={sourceLink(evidence.section)} target="_blank" rel="noopener noreferrer">See it on gnvspace.com</a>
    </section>
  );
}
