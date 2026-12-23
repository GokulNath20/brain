import { graph, nodeById, relationsOf } from '@/graph/graph';

export interface TourStep { title: string; text: string; nodes: string[] }

const projectsUsing = (id: string) => relationsOf(id).filter((r) => r.node.type === 'project').map((r) => r.node.id);
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const say = (n: number) => words[n] ?? String(n);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Every number here is counted from the dataset, so the tour stays right when the data changes. */
function build(): TourStep[] {
  const rn = projectsUsing('react-native'), three = projectsUsing('threejs'), zustand = projectsUsing('zustand'), mongo = projectsUsing('mongodb');
  const tools = relationsOf('mcp').filter((r) => r.edge.type === 'connects').map((r) => r.node.id);
  const { stats } = graph;
  // Malamap can be hidden with a flag in data/nodes/projects.json, so the tour copes with either case.
  const malamap = nodeById('malamap') !== undefined;
  return [
    { title: 'One brain, nine regions', nodes: [], text: `${stats.projects} projects and ${graph.nodes.length - stats.clusters - stats.projects} skills, tools and milestones, joined by ${stats.connections} connections. Each glowing region is one area of work.` },
    { title: 'React Native runs through it', nodes: ['react-native', ...rn], text: `${cap(say(rn.length))} of the ${stats.projects} projects are built with React Native: two production apps, a money assistant,${malamap ? ' a market finder,' : ''} two independent apps and an open-source library.` },
    { title: 'Phones that talk to machines', nodes: ['go-daikin', 'my-acson', 'ble', 'wifi-connectivity', 'device-pairing', 'remote-control', 'geofencing', 'ieq'], text: 'Go Daikin and MY Acson control real air conditioners. Bluetooth and Wi-Fi link the phone to the device.' },
    malamap
      ? { title: 'Three backends, one developer', nodes: ['firebase', 'supabase', 'azure', 'mobile-maths', 'fintellium', 'malamap'], text: 'Mobile Maths runs on Firebase, Fintellium on Supabase and Malamap on Microsoft Azure.' }
      : { title: 'Two apps, two backends', nodes: ['firebase', 'supabase', 'mobile-maths', 'fintellium'], text: 'Both are built with React Native, but Mobile Maths runs on Firebase and Fintellium on Supabase.' },
    { title: 'From apps to worlds', nodes: ['threejs', ...three, 'web-audio', 'browser-games'], text: `${cap(say(three.length))} browser games share three.js and Web Audio. Beyond that they part ways: HAVEN has its own physics, while Ultimate 3D Racing uses Rapier.` },
    { title: 'A quiet link', nodes: ['zustand', ...zustand], text: 'A money assistant and a maths learning app look unrelated. Both list Zustand in their stack.' },
    { title: 'A thread back to the internship', nodes: ['newrll-internship', 'mongodb', ...mongo], text: 'MongoDB was part of the 2022 internship. It now stores the readings behind the glucose monitoring dashboard.' },
    { title: 'Agents with real tools', nodes: ['mcp', 'ai-agents', 'agentic-development', ...tools], text: `The Model Context Protocol connects the AI agents to ${tools.length} tools, which makes it the busiest neuron here.` },
    { title: 'Where it goes next', nodes: ['phase-before-ai', 'phase-now', 'phase-next', 'ai-agents', 'a2a', 'ai-guardrails'], text: 'From writing every line by hand, to directing agents, to agents that ship reliable software end to end with an engineer accountable for quality.' },
  ];
}

export const tour = build();
