'use client';
import { graph } from '@/graph/graph';
import type { GraphNode } from '@/graph/types';
import { useBrain } from '@/state/store';
import { NodeChip } from './bits';
import { SearchBox } from './SearchBox';

/** Finds the shortest chain of relationships between this neuron and another one. */
export function PathFinder({ node }: { node: GraphNode }) {
  const path = useBrain((s) => s.path);
  return (
    <section data-testid="path">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Find a path</h3>
        {path && <button type="button" className="text-button" onClick={() => useBrain.getState().clearPath()}>Clear path</button>}
      </div>
      {path ? (
        <ol className="flex flex-col items-start gap-1.5">
          {path.nodes.map((n, i) => (
            <li key={n}>
              <NodeChip node={graph.nodes[n]} />
              {i < path.edges.length && <p className="my-1 ml-3.5 border-l border-line py-1 pl-3.5 text-[0.8125rem] leading-snug text-quiet">{graph.edges[path.edges[i]].description}</p>}
            </li>
          ))}
        </ol>
      ) : <SearchBox compact label={`Find a path from ${node.name}`} placeholder={`From ${node.name} to...`} exclude={node.id} onPick={(id) => useBrain.getState().findPath(id)} />}
    </section>
  );
}
