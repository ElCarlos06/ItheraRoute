import { buildGraphContext, GraphContext, heuristicBase, heuristicPirate } from './heuristics';
import { MinHeap } from './priorityQueue';
import {
  AlgorithmId,
  Scenario,
  SearchMetrics,
  SearchOptions,
  SearchResult,
  TraceEvent,
} from './types';

interface SearchNode {
  nodeIdx: number;
  visitedMask: number;
  elapsedTime: number;
  chests: number;
  g: number;
  h: number;
  f: number;
  depth: number;
  isGoal: boolean;
  parent: SearchNode | null;
}

function reconstructPath(node: SearchNode, ctx: GraphContext): string[] {
  const path: string[] = [];
  let cur: SearchNode | null = node;
  while (cur !== null) {
    if (!cur.isGoal) {
      path.push(ctx.nodes[cur.nodeIdx].id);
    }
    cur = cur.parent;
  }
  path.reverse();
  return path;
}

/**
 * Computes Russell & Norvig's effective branching factor b* by solving:
 *   N + 1 = 1 + b* + (b*)^2 + ... + (b*)^d
 * via binary search.
 */
export function computeEffectiveBranchingFactor(nodesExpanded: number, depth: number): number {
  if (depth <= 0 || nodesExpanded <= 0) return 0;
  if (depth === 1) return nodesExpanded;

  const target = nodesExpanded + 1;
  let lo = 1.0;
  let hi = Math.max(2.0, Math.pow(target, 1 / depth) + 1.0);

  for (let iter = 0; iter < 50; iter++) {
    const mid = (lo + hi) / 2;
    let sum = 1;
    let p = 1;
    for (let i = 1; i <= depth; i++) {
      p *= mid;
      sum += p;
    }
    if (sum < target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return Math.round(((lo + hi) / 2) * 1000) / 1000;
}

function stateKey(nodeIdx: number, visitedMask: number): number {
  return visitedMask * 32 + nodeIdx;
}

export function runSearch(
  scenario: Scenario,
  algorithm: AlgorithmId,
  options: SearchOptions = {}
): SearchResult {
  const maxExpansions = options.maxExpansions ?? 60000;
  const recordTrace = options.recordTrace ?? true;
  const maxTraceEvents = options.maxTraceEvents ?? 4500;

  const tStart = performance.now();
  const ctx = buildGraphContext(scenario);
  const startNode = ctx.nodeById.get(scenario.startNodeId);

  const trace: TraceEvent[] = [];
  let traceStep = 0;

  const pushTrace = (
    type: TraceEvent['type'],
    node: SearchNode,
    frontierSize: number,
    expandedCount: number,
    prunedCount: number,
    reason?: string
  ) => {
    // El evento 'goal' siempre se registra, aunque se alcance el tope de traza
    if (!recordTrace || (trace.length >= maxTraceEvents && type !== 'goal')) return;
    trace.push({
      step: traceStep++,
      type,
      nodeId: ctx.nodes[node.nodeIdx].id,
      fromNodeId: node.parent && !node.parent.isGoal ? ctx.nodes[node.parent.nodeIdx].id : null,
      path: reconstructPath(node, ctx),
      chests: node.chests,
      elapsedTime: Math.round(node.elapsedTime * 10) / 10,
      g: Math.round(node.g * 100) / 100,
      h: Math.round(node.h * 100) / 100,
      f: Math.round(node.f * 100) / 100,
      reason,
      frontierSize,
      expandedCount,
      prunedCount,
    });
  };

  if (!startNode || startNode.lootTime > scenario.maxTime) {
    const searchTimeMs = performance.now() - tStart;
    return {
      algorithm,
      scenarioId: scenario.id,
      found: false,
      optimalPath: [],
      failureReason: !startNode
        ? 'Nodo inicial no encontrado en el escenario.'
        : `El tiempo de saqueo inicial (${startNode.lootTime}s) excede el límite de tormenta T_max (${scenario.maxTime}s).`,
      metrics: {
        searchTimeMs,
        totalChests: 0,
        totalTimeUsed: 0,
        opportunityCost: ctx.rhoMax * scenario.maxTime,
        pathLength: 0,
        nodesExpanded: 0,
        nodesGenerated: 0,
        nodesPruned: 1,
        maxFrontierSize: 0,
        effectiveBranchingFactor: 0,
        avgBranchingFactor: 0,
        hitExpansionLimit: false,
        rhoMax: ctx.rhoMax,
      },
      trace,
    };
  }

  const startMask = 1 << startNode.index;
  const startTime = startNode.lootTime;
  const startChests = startNode.chests;
  const startG = ctx.rhoMax * startTime - startChests + ctx.epsilon * startTime;

  const evalH = (nodeIdx: number, visitedMask: number, elapsedTime: number) => {
    const rem = scenario.maxTime - elapsedTime;
    if (algorithm === 'astar') {
      return heuristicBase(ctx, nodeIdx, visitedMask, rem);
    }
    if (algorithm === 'pirate_astar' || algorithm === 'greedy') {
      return heuristicPirate(ctx, nodeIdx, visitedMask, rem);
    }
    return { h: 0, upperBoundChests: Infinity };
  };

  const startEval = evalH(startNode.index, startMask, startTime);
  const root: SearchNode = {
    nodeIdx: startNode.index,
    visitedMask: startMask,
    elapsedTime: startTime,
    chests: startChests,
    g: startG,
    h: startEval.h,
    f: algorithm === 'greedy' ? startEval.h : startG + startEval.h,
    depth: 0,
    isGoal: false,
    parent: null,
  };

  let nodesExpanded = 0;
  let nodesGenerated = 1;
  let nodesPruned = 0;
  let maxFrontierSize = 1;
  let hitExpansionLimit = false;

  let bestSolution: SearchNode | null = null;
  let bestFeasibleChests = -1;

  // Quick infeasibility check for Pirate-A* at root
  if (
    algorithm === 'pirate_astar' &&
    startChests + startEval.upperBoundChests < scenario.minTokensRequired
  ) {
    nodesPruned++;
    pushTrace('prune', root, 0, 0, nodesPruned, 'Cota superior h_pirate < cuota mínima K_min');
    const searchTimeMs = performance.now() - tStart;
    return buildResult(
      algorithm,
      scenario,
      ctx,
      null,
      searchTimeMs,
      nodesExpanded,
      nodesGenerated,
      nodesPruned,
      maxFrontierSize,
      false,
      trace
    );
  }

  // Dominance table: for (nodeIdx, visitedMask) -> minimum elapsedTime seen
  const bestTimeForState = new Map<number, number>();
  bestTimeForState.set(stateKey(root.nodeIdx, root.visitedMask), root.elapsedTime);

  const isBetterFeasible = (cand: SearchNode, incumbent: SearchNode | null): boolean => {
    if (cand.chests < scenario.minTokensRequired) return false;
    if (!incumbent) return true;
    if (cand.chests !== incumbent.chests) return cand.chests > incumbent.chests;
    return cand.elapsedTime < incumbent.elapsedTime;
  };

  if (algorithm === 'bfs' || algorithm === 'dfs') {
    // Uninformed search: FIFO queue (BFS) or LIFO stack (DFS)
    const frontier: SearchNode[] = [root];
    let head = 0; // O(1) dequeue pointer for BFS

    pushTrace('enqueue', root, 1, 0, 0, 'Estado inicial');

    while (algorithm === 'bfs' ? head < frontier.length : frontier.length > 0) {
      const currentSize = algorithm === 'bfs' ? frontier.length - head : frontier.length;
      if (currentSize > maxFrontierSize) maxFrontierSize = currentSize;

      const current = algorithm === 'bfs' ? frontier[head++] : frontier.pop()!;

      if (nodesExpanded >= maxExpansions) {
        hitExpansionLimit = true;
        break;
      }

      nodesExpanded++;
      pushTrace('expand', current, currentSize - 1, nodesExpanded, nodesPruned);

      if (isBetterFeasible(current, bestSolution)) {
        bestSolution = current;
        bestFeasibleChests = current.chests;
      }

      // Generate neighbors along direct edges
      const neighbors = ctx.adj[current.nodeIdx];
      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        const nextNode = ctx.nodes[edge.to];
        const alreadyVisited = (current.visitedMask & (1 << edge.to)) !== 0;

        // Prevent immediate 2-cycle ping-pong without collecting chests
        if (alreadyVisited && current.parent && current.parent.nodeIdx === edge.to) {
          continue;
        }

        const dt = edge.travelTime + (alreadyVisited ? 0 : nextNode.lootTime);
        const nextTime = current.elapsedTime + dt;

        if (nextTime > scenario.maxTime + 1e-9) {
          nodesPruned++;
          pushTrace(
            'prune',
            {
              ...current,
              nodeIdx: edge.to,
              elapsedTime: nextTime,
              parent: current,
            },
            algorithm === 'bfs' ? frontier.length - head : frontier.length,
            nodesExpanded,
            nodesPruned,
            'Excede límite de tormenta T_max'
          );
          continue;
        }

        const nextMask = current.visitedMask | (1 << edge.to);
        const key = stateKey(edge.to, nextMask);
        const prevBest = bestTimeForState.get(key);
        if (prevBest !== undefined && prevBest <= nextTime + 1e-9) {
          nodesPruned++;
          continue;
        }
        bestTimeForState.set(key, nextTime);

        const nextChests = current.chests + (alreadyVisited ? 0 : nextNode.chests);
        const nextG = ctx.rhoMax * nextTime - nextChests + ctx.epsilon * nextTime;
        const child: SearchNode = {
          nodeIdx: edge.to,
          visitedMask: nextMask,
          elapsedTime: nextTime,
          chests: nextChests,
          g: nextG,
          h: 0,
          f: nextG,
          depth: current.depth + 1,
          isGoal: false,
          parent: current,
        };
        nodesGenerated++;
        frontier.push(child);
        pushTrace(
          'enqueue',
          child,
          algorithm === 'bfs' ? frontier.length - head : frontier.length,
          nodesExpanded,
          nodesPruned
        );
      }
    }

    if (bestSolution) {
      pushTrace('goal', bestSolution, 0, nodesExpanded, nodesPruned, 'Mejor ruta encontrada');
    }
  } else if (algorithm === 'greedy') {
    // Greedy Best-First Search: expands solely by lowest h_pirate(n), stops when a maximal route is extracted
    const pq = new MinHeap<SearchNode>((a, b) => {
      if (a.f !== b.f) return a.f - b.f;
      return b.chests - a.chests;
    });
    pq.push(root);
    pushTrace('enqueue', root, pq.size, 0, 0, 'Estado inicial');

    while (!pq.isEmpty()) {
      if (pq.size > maxFrontierSize) maxFrontierSize = pq.size;
      const current = pq.pop()!;

      if (nodesExpanded >= maxExpansions) {
        hitExpansionLimit = true;
        break;
      }

      if (current.isGoal) {
        bestSolution = current;
        pushTrace('goal', current, pq.size, nodesExpanded, nodesPruned, 'Extracción Greedy completada');
        break;
      }

      nodesExpanded++;
      pushTrace('expand', current, pq.size, nodesExpanded, nodesPruned);

      if (isBetterFeasible(current, bestSolution)) {
        bestSolution = current;
        bestFeasibleChests = current.chests;
      }

      let expandedAnyUnvisited = false;
      const neighbors = ctx.adj[current.nodeIdx];

      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        const nextNode = ctx.nodes[edge.to];
        const alreadyVisited = (current.visitedMask & (1 << edge.to)) !== 0;

        if (alreadyVisited && current.parent && current.parent.nodeIdx === edge.to) {
          continue;
        }

        const dt = edge.travelTime + (alreadyVisited ? 0 : nextNode.lootTime);
        const nextTime = current.elapsedTime + dt;

        if (nextTime > scenario.maxTime + 1e-9) {
          nodesPruned++;
          pushTrace(
            'prune',
            { ...current, nodeIdx: edge.to, elapsedTime: nextTime, parent: current },
            pq.size,
            nodesExpanded,
            nodesPruned,
            'Excede límite de tormenta T_max'
          );
          continue;
        }

        const nextMask = current.visitedMask | (1 << edge.to);
        const key = stateKey(edge.to, nextMask);
        const prevBest = bestTimeForState.get(key);
        if (prevBest !== undefined && prevBest <= nextTime + 1e-9) {
          nodesPruned++;
          continue;
        }
        bestTimeForState.set(key, nextTime);

        const nextChests = current.chests + (alreadyVisited ? 0 : nextNode.chests);
        const nextG = ctx.rhoMax * nextTime - nextChests + ctx.epsilon * nextTime;
        const { h } = evalH(edge.to, nextMask, nextTime);

        // Greedy prioritizes highest immediate chest + remaining potential (lowest h + negative chests)
        const greedyPriority = h - nextChests * 0.5;
        const child: SearchNode = {
          nodeIdx: edge.to,
          visitedMask: nextMask,
          elapsedTime: nextTime,
          chests: nextChests,
          g: nextG,
          h,
          f: greedyPriority,
          depth: current.depth + 1,
          isGoal: false,
          parent: current,
        };
        if (!alreadyVisited) expandedAnyUnvisited = true;
        nodesGenerated++;
        pq.push(child);
        pushTrace('enqueue', child, pq.size, nodesExpanded, nodesPruned);
      }

      // If no unvisited neighbor can be reached and quota is satisfied, offer EXTRACT goal
      if (!expandedAnyUnvisited && current.chests >= scenario.minTokensRequired) {
        const goalG = ctx.rhoMax * scenario.maxTime - current.chests + ctx.epsilon * current.elapsedTime;
        const goalNode: SearchNode = {
          nodeIdx: current.nodeIdx,
          visitedMask: current.visitedMask,
          elapsedTime: current.elapsedTime,
          chests: current.chests,
          g: goalG,
          h: 0,
          f: -current.chests, // Extract once maximal greedy path is reached
          depth: current.depth + 1,
          isGoal: true,
          parent: current,
        };
        pq.push(goalNode);
      }
    }
  } else {
    // Optimal Best-First Search: UCS (h=0), A* Base (h_base), and Pirate-A* (h_pirate + Pathmax + Dominance/Bound Pruning)
    const isPirate = algorithm === 'pirate_astar';
    const pq = new MinHeap<SearchNode>((a, b) => {
      if (Math.abs(a.f - b.f) > 1e-9) return a.f - b.f;
      // Tie-break: prefer GOAL states first, then higher chests, then lower h
      if (a.isGoal !== b.isGoal) return a.isGoal ? -1 : 1;
      if (a.chests !== b.chests) return b.chests - a.chests;
      return a.h - b.h;
    });

    pq.push(root);
    pushTrace('enqueue', root, pq.size, 0, 0, 'Estado inicial');

    // Track closed set for exact (nodeIdx, visitedMask) dominance in UCS/A*/Pirate-A*
    const closedBestTime = new Map<number, number>();

    while (!pq.isEmpty()) {
      if (pq.size > maxFrontierSize) maxFrontierSize = pq.size;
      const current = pq.pop()!;

      if (current.isGoal) {
        bestSolution = current;
        pushTrace('goal', current, pq.size, nodesExpanded, nodesPruned, 'Óptimo global confirmado');
        break;
      }

      if (nodesExpanded >= maxExpansions) {
        hitExpansionLimit = true;
        break;
      }

      const curKey = stateKey(current.nodeIdx, current.visitedMask);
      const closedTime = closedBestTime.get(curKey);
      if (closedTime !== undefined && closedTime <= current.elapsedTime + 1e-9) {
        nodesPruned++;
        pushTrace('prune', current, pq.size, nodesExpanded, nodesPruned, 'Podado por dominancia de tiempo');
        continue;
      }
      closedBestTime.set(curKey, current.elapsedTime);

      nodesExpanded++;
      pushTrace('expand', current, pq.size, nodesExpanded, nodesPruned);

      // Action 1: EXTRACT (finish route before storm) if minimum token quota is met
      if (current.chests >= scenario.minTokensRequired) {
        if (current.chests > bestFeasibleChests) {
          bestFeasibleChests = current.chests;
        }
        if (isBetterFeasible(current, bestSolution)) {
          bestSolution = current;
        }

        const goalG =
          ctx.rhoMax * scenario.maxTime - current.chests + ctx.epsilon * current.elapsedTime;
        const goalNode: SearchNode = {
          nodeIdx: current.nodeIdx,
          visitedMask: current.visitedMask,
          elapsedTime: current.elapsedTime,
          chests: current.chests,
          g: goalG,
          h: 0,
          f: goalG,
          depth: current.depth + 1,
          isGoal: true,
          parent: current,
        };
        nodesGenerated++;
        pq.push(goalNode);
      }

      // Action 2: Traverse adjacent edges
      const neighbors = ctx.adj[current.nodeIdx];
      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        const nextNode = ctx.nodes[edge.to];
        const alreadyVisited = (current.visitedMask & (1 << edge.to)) !== 0;

        // Avoid immediate trivial backtracking
        if (alreadyVisited && current.parent && current.parent.nodeIdx === edge.to) {
          continue;
        }

        const dt = edge.travelTime + (alreadyVisited ? 0 : nextNode.lootTime);
        const nextTime = current.elapsedTime + dt;

        if (nextTime > scenario.maxTime + 1e-9) {
          nodesPruned++;
          pushTrace(
            'prune',
            { ...current, nodeIdx: edge.to, elapsedTime: nextTime, parent: current },
            pq.size,
            nodesExpanded,
            nodesPruned,
            'Excede límite de tormenta T_max'
          );
          continue;
        }

        const nextMask = current.visitedMask | (1 << edge.to);
        const nextKey = stateKey(edge.to, nextMask);

        // Dominance check: if we already reached exact same (node, visitedMask) in <= time, discard!
        const prevBest = bestTimeForState.get(nextKey);
        if (prevBest !== undefined && prevBest <= nextTime + 1e-9) {
          nodesPruned++;
          if (isPirate) {
            pushTrace(
              'prune',
              { ...current, nodeIdx: edge.to, elapsedTime: nextTime, parent: current },
              pq.size,
              nodesExpanded,
              nodesPruned,
              'Dominado por estado previo más rápido'
            );
          }
          continue;
        }
        bestTimeForState.set(nextKey, nextTime);

        const nextChests = current.chests + (alreadyVisited ? 0 : nextNode.chests);
        const nextG = ctx.rhoMax * nextTime - nextChests + ctx.epsilon * nextTime;
        const { h, upperBoundChests } = evalH(edge.to, nextMask, nextTime);

        // Pirate-A* Feasibility & Incumbent Upper-Bound Pruning
        if (isPirate) {
          if (nextChests + upperBoundChests < scenario.minTokensRequired) {
            nodesPruned++;
            pushTrace(
              'prune',
              { ...current, nodeIdx: edge.to, elapsedTime: nextTime, chests: nextChests, parent: current },
              pq.size,
              nodesExpanded,
              nodesPruned,
              'Cota U_pirate insuficiente para cuota K_min'
            );
            continue;
          }
          if (bestFeasibleChests >= 0 && nextChests + upperBoundChests < bestFeasibleChests) {
            nodesPruned++;
            pushTrace(
              'prune',
              { ...current, nodeIdx: edge.to, elapsedTime: nextTime, chests: nextChests, parent: current },
              pq.size,
              nodesExpanded,
              nodesPruned,
              'Podado por cota superior U_pirate < mejor incumbente'
            );
            continue;
          }
        }

        // Apply Pathmax in Pirate-A* to enforce monotonicity along every path
        const rawF = nextG + h;
        const finalF = isPirate ? Math.max(current.f, rawF) : rawF;

        const child: SearchNode = {
          nodeIdx: edge.to,
          visitedMask: nextMask,
          elapsedTime: nextTime,
          chests: nextChests,
          g: nextG,
          h,
          f: finalF,
          depth: current.depth + 1,
          isGoal: false,
          parent: current,
        };
        nodesGenerated++;
        pq.push(child);
        pushTrace('enqueue', child, pq.size, nodesExpanded, nodesPruned);
      }
    }
  }

  const searchTimeMs = performance.now() - tStart;
  return buildResult(
    algorithm,
    scenario,
    ctx,
    bestSolution,
    searchTimeMs,
    nodesExpanded,
    nodesGenerated,
    nodesPruned,
    maxFrontierSize,
    hitExpansionLimit,
    trace
  );
}

function buildResult(
  algorithm: AlgorithmId,
  scenario: Scenario,
  ctx: GraphContext,
  bestSolution: SearchNode | null,
  searchTimeMs: number,
  nodesExpanded: number,
  nodesGenerated: number,
  nodesPruned: number,
  maxFrontierSize: number,
  hitExpansionLimit: boolean,
  trace: TraceEvent[]
): SearchResult {
  const found = bestSolution !== null && bestSolution.chests >= scenario.minTokensRequired;
  const optimalPath = found && bestSolution ? reconstructPath(bestSolution, ctx) : [];
  const totalChests = found && bestSolution ? bestSolution.chests : 0;
  const totalTimeUsed = found && bestSolution ? Math.round(bestSolution.elapsedTime * 10) / 10 : 0;
  const opportunityCost =
    found && bestSolution
      ? Math.round((ctx.rhoMax * scenario.maxTime - totalChests) * 100) / 100
      : Math.round(ctx.rhoMax * scenario.maxTime * 100) / 100;

  const solutionDepth = Math.max(1, optimalPath.length - 1);
  const effectiveBranchingFactor = computeEffectiveBranchingFactor(nodesExpanded, solutionDepth);
  const avgBranchingFactor =
    nodesExpanded > 0 ? Math.round((nodesGenerated / nodesExpanded) * 1000) / 1000 : 0;

  return {
    algorithm,
    scenarioId: scenario.id,
    found,
    optimalPath,
    failureReason: found
      ? undefined
      : `No existe ninguna ruta dentro de T_max = ${scenario.maxTime}s que alcance la cuota mínima de ${scenario.minTokensRequired} cofres/tokens.`,
    metrics: {
      searchTimeMs: Math.round(searchTimeMs * 1000) / 1000,
      totalChests,
      totalTimeUsed,
      opportunityCost,
      pathLength: optimalPath.length,
      nodesExpanded,
      nodesGenerated,
      nodesPruned,
      maxFrontierSize,
      effectiveBranchingFactor,
      avgBranchingFactor,
      hitExpansionLimit,
      rhoMax: Math.round(ctx.rhoMax * 1000) / 1000,
    },
    trace,
  };
}

