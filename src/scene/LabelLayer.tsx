'use client';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { graph, index } from '@/graph/graph';
import { GraphEngine } from '@/engine/GraphEngine';
import { useBrain } from '@/state/store';
import { AXIS_LABELS } from './TimelineAxis';
import { engine } from './engine';

type Box = { x0: number; y0: number; x1: number; y1: number };
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * Names next to neurons, as real HTML text so they stay sharp. Each frame it ranks the candidates and
 * places the most relevant ones that fit without overlapping.
 */
export function LabelLayer() {
  const canvas = useThree((s) => s.gl.domElement);
  const els = useRef<HTMLDivElement[]>([]);
  const widths = useRef<number[]>([]);
  const axis = useRef<HTMLDivElement[]>([]);

  useEffect(() => {
    const layer = document.createElement('div');
    layer.className = 'labels';
    layer.setAttribute('aria-hidden', 'true');
    const make = (text: string, cls: string, color?: string) => {
      const el = document.createElement('div');
      el.className = cls;
      el.textContent = text;
      if (color) el.style.setProperty('--c', color);
      layer.append(el);
      return el;
    };
    els.current = graph.nodes.map((n) => {
      const el = make(n.name, `label label-${n.type}`, n.color);
      el.dataset.node = n.id;
      return el;
    });
    axis.current = AXIS_LABELS.map((l) => make(l.text, 'label label-axis'));
    canvas.parentElement!.append(layer);
    const measure = () => { widths.current = els.current.map((el) => el.offsetWidth); };
    measure();
    void document.fonts.ready.then(measure);
    return () => layer.remove();
  }, [canvas]);

  const v = useRef(new THREE.Vector3());
  useFrame(({ camera, size }) => {
    const s = useBrain.getState();
    const small = size.width < 700, portrait = size.width < size.height;
    const hover = s.hover ? index.nodeAt.get(s.hover)! : -1, selected = s.selected ? index.nodeAt.get(s.selected)! : -1;
    const focused = hover >= 0 || selected >= 0 || s.selectedEdge !== null || s.path !== null || s.tourStep > 0;
    const ranked: { i: number; rank: number }[] = [];

    engine.screen.forEach((p, i) => {
      if (!p.visible || p.x < -40 || p.y < -20 || p.x > size.width + 40 || p.y > size.height + 20) return;
      const n = graph.nodes[i], level = engine.levels[i];
      if (i === hover) return void ranked.push({ i, rank: 2000 });
      if (i === selected) return void ranked.push({ i, rank: 1900 });
      if (focused) {
        if (level > 0.75) ranked.push({ i, rank: 500 + n.importance * 100 });
        return;
      }
      if (level < 0.3) return;
      const near = p.r > (small ? 8 : 9.5) ? 60 + p.r : 0;
      const lead = s.mode === 'skills' ? (n.type === 'cluster' ? 400 : 100)
        : s.mode === 'projects' ? (n.type === 'project' ? 400 : n.relatedProjectIds.length > 1 ? 150 : 90)
          : s.mode === 'timeline' ? (n.type === 'milestone' ? 400 : 120)
            : n.type === 'cluster' ? 400 : n.type === 'project' ? 200 : n.importance > 0.79 ? 120 : near;
      if (lead) ranked.push({ i, rank: lead + n.importance * 50 - p.depth * 0.4 });
    });
    ranked.sort((a, b) => b.rank - a.rank);

    const placed: (Box & { node: number })[] = [], shown = new Set<number>();
    for (const { i } of ranked) {
      if (placed.length >= (small ? 26 : 70)) break;
      const p = engine.screen[i], type = graph.nodes[i].type;
      const h = type === 'cluster' ? 22 : 18, w = widths.current[i] ?? 80, y = p.y + p.r + 5;
      const box = { x0: p.x - w / 2, x1: p.x + w / 2, y0: y, y1: y + h };
      if (i !== hover && i !== selected && placed.some((b) => overlaps(b, box))) continue;
      placed.push({ ...box, node: i });
      shown.add(i);
      const el = els.current[i];
      el.style.transform = `translate3d(${box.x0.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      const fade = Math.min(1, Math.max(0.68, 1.6 - p.depth / (camera.position.length() * 1.25)));
      el.style.opacity = i === hover || i === selected ? '1' : fade.toFixed(2);
    }
    els.current.forEach((el, i) => {
      if (!shown.has(i) && el.style.opacity !== '0') el.style.opacity = '0';
      el.classList.toggle('is-focus', i === hover || i === selected);
    });
    engine.labelBoxes = placed;

    axis.current.forEach((el, k) => {
      if (s.mode !== 'timeline') return void (el.style.opacity = '0');
      const [x, y, z] = GraphEngine.place(AXIS_LABELS[k].at, 'timeline', portrait);
      v.current.set(x, y, z).project(camera);
      el.style.transform = `translate3d(${((v.current.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((-v.current.y * 0.5 + 0.5) * size.height).toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = '0.65';
    });
  });
  return null;
}
