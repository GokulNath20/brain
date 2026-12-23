'use client';
import { graph } from '@/graph/graph';
import { useBrain } from '@/state/store';
import { NodeChip, tint } from './bits';
import { Stats } from './Stats';

/** The whole brain as text: the fallback without WebGL, and an option for anyone who prefers it. */
export function ListView() {
  const webgl = useBrain((s) => s.webgl);
  return (
    <div className="scroll fixed inset-0 px-4 pb-[55dvh] pt-40 sm:px-8 md:pt-28" data-testid="list-view">
      <div className="mx-auto max-w-4xl">
        {!webgl && <p className="mb-6 text-soft">This browser can’t draw the 3D brain right now, so here is everything in it as a list. Reloading the page may bring the 3D view back.</p>}
        <div className="mb-10 max-w-sm"><Stats /></div>
        {graph.clusters.map((c) => (
          <section key={c.id} className="mb-9" style={tint(c.color)}>
            <h2 className="flex items-center gap-2.5 text-xl font-bold"><span className="dot" aria-hidden="true" />{c.name}</h2>
            <p className="mb-3 mt-1 text-soft">{c.description}</p>
            <div className="flex flex-wrap gap-2">
              {graph.nodes.filter((n) => n.cluster === c.id && n.type !== 'cluster').sort((a, b) => b.importance - a.importance).map((n) => <NodeChip key={n.id} node={n} note={n.description} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
