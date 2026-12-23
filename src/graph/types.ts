export type ClusterId =
  | 'mobile' | 'ai' | 'cloud' | 'web' | 'devops' | 'iot' | 'workflow' | 'projects' | 'journey';

/** cluster = level 1, project = 2, skill and technology = 3, tool and concept = 4, milestone = the timeline. */
export type NodeType = 'cluster' | 'project' | 'skill' | 'technology' | 'tool' | 'concept' | 'milestone';

export type RelationType =
  | 'member' | 'uses' | 'applies' | 'part-of' | 'supports' | 'connects'
  | 'relates-to' | 'released-on' | 'milestone' | 'leads-to';

/** Where a fact comes from: an exact quote from one of the files in data/source. */
export interface Evidence { section: string; quote: string }
export interface Link { label: string; url: string }

export interface NodeMeta {
  /** Projects and milestones: the knowledge area they lean towards. */
  area?: ClusterId;
  purpose?: string;
  highlights?: string[];
  status?: string;
  /** ISO year, or year and month. Only present when the website gives a date. */
  start?: string;
  end?: string;
  /** Sequence for undated milestones. */
  order?: number;
}

/** What you write in data/nodes/*.json. */
export interface NodeInput {
  id: string;
  /** Set to true to keep a node in the data but leave it out of the site. */
  hidden?: boolean;
  name: string;
  type: Exclude<NodeType, 'cluster'>;
  kind: string;
  cluster: ClusterId;
  importance: number;
  description: string;
  evidence: Evidence;
  urls?: Link[];
  meta?: NodeMeta;
}

/** What you write in data/connections.json. Strength: 1 listed together, 2 in a stack, 3 described in detail. */
export interface ConnectionInput {
  source: string;
  target: string;
  type: RelationType;
  description: string;
  strength: 1 | 2 | 3;
  evidence: Evidence;
}

export interface ClusterInput { id: ClusterId; name: string; color: string; description: string }

/** The built node: the input plus everything derived from the connections. */
export interface GraphNode extends Omit<NodeInput, 'type' | 'evidence' | 'hidden'> {
  type: NodeType;
  evidence?: Evidence;
  color: string;
  relatedProjectIds: string[];
  relatedSkillIds: string[];
  technologyIds: string[];
}

export interface GraphEdge extends Omit<ConnectionInput, 'evidence'> { id: string; evidence?: Evidence }

export type Mode = 'brain' | 'projects' | 'skills' | 'timeline';
export type Vec3 = [number, number, number];

export interface GraphStats {
  projects: number; skills: number; technologies: number; tools: number; concepts: number;
  milestones: number; connections: number; clusters: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: ClusterInput[];
  stats: GraphStats;
  /** Position per node and mode. The fourth number is the visible scale, 0 hides the node in that mode. */
  layouts: Record<Mode, [number, number, number, number][]>;
}
