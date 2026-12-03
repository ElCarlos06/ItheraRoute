import { POINode, Scenario } from './types';

export interface GraphContext {
  nodes: POINode[];
  nodeById: Map<string, POINode>;
  /** Direct adjacency list: adj[u] = [{ toIndex, travelTime, terrain }] */
  adj: Array<Array<{ to: number; travelTime: number; terrain: string }>>;
  /** All-pairs shortest travel time matrix (seconds) via Floyd-Warshall */
  shortestTravel: number[][];
  /** Maximum possible chest collection rate rho_max (chests / second) across all transitions */
  rhoMax: number;
  /** Global minimum incoming travel time for each node (precomputed for speed) */
  minIncomingTravel: number[];
  /** Tie-breaker epsilon so faster routes win ties while keeping cost strictly positive */
  epsilon: number;
}

export function buildGraphContext(scenario: Scenario): GraphContext {
  const n = scenario.nodes.length;
  const nodes: POINode[] = scenario.nodes.map((node, i) => ({ ...node, index: i }));
  const nodeById = new Map<string, POINode>();
  nodes.forEach((nd) => nodeById.set(nd.id, nd));

  const adj: GraphContext['adj'] = Array.from({ length: n }, () => []);
  const dist: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity))
  );

  for (const edge of scenario.edges) {
    const u = nodeById.get(edge.from);
    const v = nodeById.get(edge.to);
    if (!u || !v) continue;
    adj[u.index].push({ to: v.index, travelTime: edge.travelTime, terrain: edge.terrain });
    adj[v.index].push({ to: u.index, travelTime: edge.travelTime, terrain: edge.terrain });
    if (edge.travelTime < dist[u.index][v.index]) {
      dist[u.index][v.index] = edge.travelTime;
      dist[v.index][u.index] = edge.travelTime;
    }
  }

  // Floyd-Warshall for exact shortest-path travel times between any pair of POIs
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      if (dist[i][k] === Infinity) continue;
      for (let j = 0; j < n; j++) {
        const throughK = dist[i][k] + dist[k][j];
        if (throughK < dist[i][j]) {
          dist[i][j] = throughK;
        }
      }
    }
  }

  // Compute rho_max: upper bound on chests/sec across all possible transitions (u -> v)
  let rhoMax = 0.01;
  const minIncomingTravel = Array(n).fill(Infinity);
  for (let v = 0; v < n; v++) {
    let minIn = Infinity;
    for (let u = 0; u < n; u++) {
      if (u === v) continue;
      if (dist[u][v] < minIn) minIn = dist[u][v];
      if (dist[u][v] < Infinity) {
        const dt = dist[u][v] + nodes[v].lootTime;
        if (dt > 0) {
          const rate = nodes[v].chests / dt;
          if (rate > rhoMax) rhoMax = rate;
        }
      }
    }
    minIncomingTravel[v] = minIn;
    // Also consider starting node loot rate
    if (nodes[v].lootTime > 0) {
      const selfRate = nodes[v].chests / nodes[v].lootTime;
      if (selfRate > rhoMax) rhoMax = selfRate;
    }
  }
  // Small safety margin above max rate to avoid floating-point negative step costs
  rhoMax = Math.ceil(rhoMax * 1000) / 1000 + 0.001;

  return {
    nodes,
    nodeById,
    adj,
    shortestTravel: dist,
    rhoMax,
    minIncomingTravel,
    epsilon: 1e-4,
  };
}

/**
 * Base Admissible Heuristic h_base(s):
 * Computes upper bound U_base(s) = sum of chests of all unvisited nodes individually
 * reachable within remaining storm time T_rem, capped by rho_max * T_rem.
 * Returns h_base(s) = max(0, rho_max * T_rem - U_base(s)).
 */
export function heuristicBase(
  ctx: GraphContext,
  currentIdx: number,
  visitedMask: number,
  remainingTime: number
): { h: number; upperBoundChests: number } {
  if (remainingTime <= 0) {
    return { h: 0, upperBoundChests: 0 };
  }

  let reachableChests = 0;
  const n = ctx.nodes.length;
  for (let u = 0; u < n; u++) {
    if ((visitedMask & (1 << u)) !== 0) continue;
    const minNeeded = ctx.shortestTravel[currentIdx][u] + ctx.nodes[u].lootTime;
    if (minNeeded <= remainingTime + 1e-9) {
      reachableChests += ctx.nodes[u].chests;
    }
  }

  const maxRateBound = ctx.rhoMax * remainingTime;
  const upperBoundChests = Math.min(reachableChests, maxRateBound);
  const h = Math.max(0, maxRateBound - upperBoundChests);
  return { h, upperBoundChests };
}

interface KnapsackItem {
  chests: number;
  minCostTime: number;
  density: number;
}

/**
 * Proposed Admissible Heuristic h_pirate(s):
 * For every unvisited POI u reachable within remainingTime T_rem:
 *   To visit u on ANY valid path from currentIdx, the path must enter u from either
 *   currentIdx or another unvisited reachable POI x, paying at least:
 *     c_min(u | currentIdx, M) = min_{x in {currentIdx} U unvisited} dist(x, u) + lootTime(u).
 *   Since sum_{u in S} c_min(u) <= actual_time(S) <= T_rem for any valid subset S,
 *   the Fractional Knapsack optimum with capacity T_rem is a provably valid upper bound
 *   U_pirate(s) >= R*(s) that strictly dominates U_base(s).
 *
 * Returns h_pirate(s) = max(0, rho_max * T_rem - U_pirate(s)).
 */
export function heuristicPirate(
  ctx: GraphContext,
  currentIdx: number,
  visitedMask: number,
  remainingTime: number
): { h: number; upperBoundChests: number } {
  if (remainingTime <= 0) {
    return { h: 0, upperBoundChests: 0 };
  }

  const n = ctx.nodes.length;
  const candidates: number[] = [];

  // 1. Collect all unvisited POIs individually reachable from currentIdx within remainingTime
  for (let u = 0; u < n; u++) {
    if ((visitedMask & (1 << u)) !== 0) continue;
    const directTime = ctx.shortestTravel[currentIdx][u] + ctx.nodes[u].lootTime;
    if (directTime <= remainingTime + 1e-9) {
      candidates.push(u);
    }
  }

  if (candidates.length === 0) {
    // Cannot reach ANY additional POI -> remaining optimal chests = 0!
    return { h: ctx.rhoMax * remainingTime, upperBoundChests: 0 };
  }

  // 2. For each candidate u, compute tight minimum unavoidable entry + loot time
  const items: KnapsackItem[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const u = candidates[i];
    let minEntry = ctx.shortestTravel[currentIdx][u];
    for (let j = 0; j < candidates.length; j++) {
      if (i === j) continue;
      const x = candidates[j];
      const d = ctx.shortestTravel[x][u];
      if (d < minEntry) minEntry = d;
    }
    const minCostTime = minEntry + ctx.nodes[u].lootTime;
    if (minCostTime <= remainingTime + 1e-9 && minCostTime > 0) {
      items.push({
        chests: ctx.nodes[u].chests,
        minCostTime,
        density: ctx.nodes[u].chests / minCostTime,
      });
    }
  }

  if (items.length === 0) {
    return { h: ctx.rhoMax * remainingTime, upperBoundChests: 0 };
  }

  // 3. Sort by chest-per-second density descending and solve Fractional Knapsack
  items.sort((a, b) => b.density - a.density);

  let cap = remainingTime;
  let upperBoundChests = 0;
  for (let i = 0; i < items.length && cap > 1e-9; i++) {
    const item = items[i];
    if (item.minCostTime <= cap) {
      upperBoundChests += item.chests;
      cap -= item.minCostTime;
    } else {
      upperBoundChests += item.chests * (cap / item.minCostTime);
      cap = 0;
    }
  }

  // Floor to integer since actual chests collected are always integers (keeps admissibility intact!)
  const intUpperBound = Math.floor(upperBoundChests + 1e-9);
  const maxRateBound = ctx.rhoMax * remainingTime;
  const tightenedBound = Math.min(intUpperBound, maxRateBound);
  const h = Math.max(0, maxRateBound - tightenedBound);

  return { h, upperBoundChests: intUpperBound };
}

