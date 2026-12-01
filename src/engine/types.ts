export type TerrainType = 'road' | 'land' | 'water';

export interface POINode {
  id: string;
  index: number;
  name: string;
  /** Normalized x coordinate [0..1] on the 1470x821 Fortnite map */
  x: number;
  /** Normalized y coordinate [0..1] on the 1470x821 Fortnite map */
  y: number;
  /** Number of chests / Pirate Tokens available at this POI */
  chests: number;
  /** Time in seconds required to loot the chests at this POI */
  lootTime: number;
  /** Visual biome / category tag */
  zone: 'north' | 'central' | 'west' | 'east' | 'south';
}

export interface RouteEdge {
  from: string;
  to: string;
  terrain: TerrainType;
  /** Travel time in seconds */
  travelTime: number;
  /** Euclidean pixel-normalized distance */
  distance: number;
}

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'extreme' | 'impossible';

export interface Scenario {
  id: string;
  name: string;
  difficulty: DifficultyLevel;
  description: string;
  nodes: POINode[];
  edges: RouteEdge[];
  startNodeId: string;
  /** Storm time budget T_max in seconds */
  maxTime: number;
  /** Optional minimum chest/token quota K_min required for a valid solution (0 = pure maximization) */
  minTokensRequired: number;
  /** Seed used if perturbed */
  seed?: number;
}

export type AlgorithmId =
  | 'bfs'
  | 'dfs'
  | 'ucs'
  | 'greedy'
  | 'astar'
  | 'pirate_astar';

export interface AlgorithmMeta {
  id: AlgorithmId;
  name: string;
  shortName: string;
  category: 'uninformed' | 'informed' | 'proposal';
  optimal: boolean;
  description: string;
  color: string;
}

export const ALGORITHMS: AlgorithmMeta[] = [
  {
    id: 'bfs',
    name: 'Breadth-First Search (BFS)',
    shortName: 'BFS',
    category: 'uninformed',
    optimal: false,
    description: 'Explora por niveles (número de POIs) usando cola FIFO dentro del límite de tormenta T_max.',
    color: '#38bdf8',
  },
  {
    id: 'dfs',
    name: 'Depth-First Search (DFS)',
    shortName: 'DFS',
    category: 'uninformed',
    optimal: false,
    description: 'Explora en profundidad usando pila LIFO hasta agotar T_max antes de retroceder.',
    color: '#a78bfa',
  },
  {
    id: 'ucs',
    name: 'Uniform Cost Search (UCS)',
    shortName: 'UCS',
    category: 'uninformed',
    optimal: true,
    description: 'Cola de prioridad por costo de oportunidad g(n) = ρ_max·t - cofres. Garantiza el óptimo global.',
    color: '#f59e0b',
  },
  {
    id: 'greedy',
    name: 'Greedy Best-First Search',
    shortName: 'Greedy',
    category: 'informed',
    optimal: false,
    description: 'Expande el estado con menor h_pirate(n) (mayor potencial restante). Muy rápido, sin garantía de óptimo.',
    color: '#fb7185',
  },
  {
    id: 'astar',
    name: 'A* Base (h_base)',
    shortName: 'A* Base',
    category: 'informed',
    optimal: true,
    description: 'A* con heurística admisible simple h_base basada en la suma de cofres alcanzables.',
    color: '#34d399',
  },
  {
    id: 'pirate_astar',
    name: 'Pirate-A* (Propuesta Propia)',
    shortName: 'Pirate-A*',
    category: 'proposal',
    optimal: true,
    description: 'A* con heurística h_pirate (mochila fraccional + cota de entrada mínima), Pathmax y poda por dominancia de tiempo.',
    color: '#facc15',
  },
];

export type TraceEventType = 'expand' | 'enqueue' | 'prune' | 'goal';

export interface TraceEvent {
  step: number;
  type: TraceEventType;
  nodeId: string;
  fromNodeId: string | null;
  path: string[];
  chests: number;
  elapsedTime: number;
  g: number;
  h: number;
  f: number;
  reason?: string;
  frontierSize: number;
  expandedCount: number;
  prunedCount: number;
}

export interface SearchMetrics {
  /** Pure algorithm execution time in milliseconds (excluding UI animation) */
  searchTimeMs: number;
  /** Total chests / Pirate Tokens collected in final route */
  totalChests: number;
  /** Total time used in seconds (travel + loot) */
  totalTimeUsed: number;
  /** Opportunity cost g(GOAL) = rhoMax * T_max - totalChests */
  opportunityCost: number;
  /** Number of POIs visited in final route */
  pathLength: number;
  /** Number of state expansions */
  nodesExpanded: number;
  /** Total successor states generated */
  nodesGenerated: number;
  /** States discarded/pruned (storm limit, dominance, or quota bound) */
  nodesPruned: number;
  /** Peak open-set / frontier size */
  maxFrontierSize: number;
  /** Effective branching factor b* (Russell & Norvig) */
  effectiveBranchingFactor: number;
  /** Average branching factor (generated / expanded) */
  avgBranchingFactor: number;
  /** Whether the search terminated because it hit the safety expansion limit */
  hitExpansionLimit: boolean;
  /** Maximum chest-per-second rate rho_max of the scenario */
  rhoMax: number;
}

export interface SearchResult {
  algorithm: AlgorithmId;
  scenarioId: string;
  found: boolean;
  optimalPath: string[];
  metrics: SearchMetrics;
  trace: TraceEvent[];
  failureReason?: string;
}

export interface SearchOptions {
  /** Maximum state expansions before safety cutoff (default 60000) */
  maxExpansions?: number;
  /** Whether to record detailed visual trace events (set false for pure timing benchmarks) */
  recordTrace?: boolean;
  /** Max trace events stored for UI animation (prevents memory blowup on huge searches) */
  maxTraceEvents?: number;
}

