import { graph } from '@/graph/graph';

const { stats } = graph;
const ROWS: [string, number][] = [
  ['Projects', stats.projects], ['Skills', stats.skills], ['Technologies', stats.technologies],
  ['Tools', stats.tools], ['Connections', stats.connections], ['Areas', stats.clusters],
];

/** Counted from the dataset when the graph is built. */
export function Stats() {
  return (
    <dl className="grid grid-cols-3 gap-x-3 gap-y-2.5" data-testid="stats">
      {ROWS.map(([name, n]) => (
        <div key={name} className="flex flex-col-reverse">
          <dt className="text-xs text-quiet">{name}</dt><dd className="font-mono text-lg font-medium leading-tight">{n}</dd>
        </div>
      ))}
    </dl>
  );
}
