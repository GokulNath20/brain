# Brain

An interactive 3D brain of my projects, skills and tools, and how they connect.

**Live: https://brain.gnvspace.com**

![The brain, with each knowledge area in its own lobe](docs/brain.jpg)

Every neuron and every connection is backed by an exact quote from [gnvspace.com](https://www.gnvspace.com). A test fails if a quote is not really there.

## What you can do

- **Brain, Projects, Skills and Timeline** are four layouts of the same graph. Neurons travel between them.
- **Hover** a neuron to light its connections. **Click** it to fly there and read about it.
- **Click a connection** to see how two things are related, and the sentence that says so.
- **Search** with `/`, filter by area, and fold areas in and out.
- **Find a path** between any two neurons.
- **Take the tour** of the most interesting links.
- **Share** what you are looking at: the address always points to it, for example `/?node=react-native`.

It works with a mouse, touch or keyboard, respects reduced motion, and shows everything as a list when WebGL is not available.

| Projects | Timeline |
|---|---|
| ![Project mode](docs/projects.jpg) | ![Timeline mode](docs/timeline.jpg) |

## Add something to the brain

You only edit JSON. Layouts, colours, counts, search and links between related items are worked out from it.

1. If the website changed, run `npm run sync -- <path to the website repo>` to refresh `data/source/`. A new project also needs a line in `data/sections.json` with the words its section starts with.
2. Add a neuron to the right file in `data/nodes/`:

   ```json
   {
     "id": "mqtt",
     "name": "MQTT",
     "type": "technology",
     "kind": "Protocol",
     "cluster": "iot",
     "importance": 0.35,
     "description": "A lightweight messaging protocol for connected devices.",
     "evidence": { "section": "skills", "quote": "MQTT · Zigbee · WLAN · IR" }
   }
   ```

   `type` is `project`, `skill`, `technology`, `tool`, `concept` or `milestone`. `importance` goes from 0 to 1 and sets the size. `evidence.section` is a file name in `data/source`.
3. Connect it in `data/connections.json`. `strength` is 1 when two things are listed together, 2 when one names the other in a list or stack, and 3 when the website describes the relationship.
4. Run `npm test`. It checks the quotes, the references and the layouts.

### Hide something for now

Add `"hidden": true` to a node in `data/nodes/`. It stays in the data but not on the site. Hiding a project also hides whatever the website only mentions in that project's section. Remove the line to bring it all back.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # data and logic
npm run build
npx playwright install chromium && npm run test:e2e
```

There are no environment variables and no backend. Add `?quality=high`, `medium` or `low` to the address to fix the graphics level.

## How it is put together

| Folder | What it does |
|---|---|
| `data/` | The knowledge: clusters, neurons, connections and the website text they come from |
| `scripts/` | Reads `data/`, checks it and writes `src/generated/graph.json` before each build |
| `src/graph/` | Models, layouts, search, paths and highlighting. Plain functions, no 3D and no React |
| `src/engine/` | Positions, brightness, picking, geometry and shaders. No React |
| `src/scene/` | React Three Fiber components: scene, camera, labels, timeline axis |
| `src/state/` | The Zustand store, address syncing and the tour |
| `src/ui/` | Panels, search, controls and the list view |

Built with Next.js, React, TypeScript, three.js, React Three Fiber, Drei, Zustand, Tailwind CSS and Framer Motion.

**Performance.** Positions and brightness live in two small float textures that every shader reads. All neurons are one instanced draw call and so are all connections, and particles move entirely on the GPU. Layouts are computed at build time. If the frame rate drops, the app steps down through three quality levels.

**WebGPU.** All GLSL is in `src/engine/materials.ts`. Moving to WebGPU means rewriting that one file in TSL and replacing the bloom pass.

## Deployment

Push to `develop`. GitHub Actions runs every test, and only then moves `main` forward. Vercel publishes `main` to brain.gnvspace.com. Don't push to `main` directly.

## Licence

The code is [MIT](LICENSE). The text in `data/` describes me and my work, so please replace it with your own.
