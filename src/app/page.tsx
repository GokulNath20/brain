import { graph } from '@/graph/graph';
import { App } from '@/ui/App';

export default function Page() {
  return (
    <>
      <App />
      <noscript>
        <div style={{ position: 'fixed', inset: 0, overflow: 'auto', padding: 24 }}>
          <h1>Projects, skills and tools of Gokul Nath Vina</h1>
          {graph.clusters.map((c) => (
            <section key={c.id}>
              <h2>{c.name}</h2>
              <ul>{graph.nodes.filter((n) => n.cluster === c.id && n.type !== 'cluster').map((n) => <li key={n.id}><strong>{n.name}</strong>: {n.description}</li>)}</ul>
            </section>
          ))}
        </div>
      </noscript>
    </>
  );
}
