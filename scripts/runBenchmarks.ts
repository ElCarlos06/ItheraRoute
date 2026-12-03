import * as fs from 'fs';
import * as path from 'path';
import { BUILTIN_SCENARIOS, perturbScenario } from '../src/engine/scenarios';
import { runSearch as rawRunSearch } from '../src/engine/searchAlgorithms';
import { ALGORITHMS, AlgorithmId, Scenario, SearchOptions, SearchResult } from '../src/engine/types';

const ALGO_IDS: AlgorithmId[] = ALGORITHMS.map((a) => a.id);
const SEEDS = Array.from({ length: 15 }, (_, i) => 101 + i);
const MAX_EXPANSIONS = 60000;
const TIMED_REPS = 5;

/**
 * Ejecuta la búsqueda TIMED_REPS veces y devuelve el resultado con la MEDIANA del
 * tiempo (las métricas estructurales son deterministas). Reduce ruido de JIT/GC.
 */
function runSearch(sc: Scenario, algo: AlgorithmId, opts: SearchOptions): SearchResult {
  const runs: SearchResult[] = [];
  for (let i = 0; i < TIMED_REPS; i++) runs.push(rawRunSearch(sc, algo, opts));
  runs.sort((a, b) => a.metrics.searchTimeMs - b.metrics.searchTimeMs);
  return runs[Math.floor(runs.length / 2)];
}

// Calentamiento JIT de V8: todos los escenarios x algoritmos antes de medir
for (let w = 0; w < 3; w++) {
  for (const sc of BUILTIN_SCENARIOS) {
    for (const algo of ALGO_IDS) rawRunSearch(sc, algo, { recordTrace: false, maxExpansions: MAX_EXPANSIONS });
  }
}

interface StatSummary {
  mean: number;
  std: number;
}

function meanStd(values: number[]): StatSummary {
  if (values.length === 0) return { mean: 0, std: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) /
    Math.max(1, values.length - 1);
  return {
    mean: Math.round(mean * 1000) / 1000,
    std: Math.round(Math.sqrt(variance) * 1000) / 1000,
  };
}

console.log('=== 1. Verificación en Escenarios Base (Determinísticos) ===');
const baselineResults: Record<string, any[]> = {};

for (const sc of BUILTIN_SCENARIOS) {
  console.log(`\n[${sc.name}] (N=${sc.nodes.length}, T_max=${sc.maxTime}s, K_min=${sc.minTokensRequired})`);
  baselineResults[sc.id] = [];

  for (const algo of ALGO_IDS) {
    // Warmup + timed run
    const r = runSearch(sc, algo, { recordTrace: false, maxExpansions: MAX_EXPANSIONS });
    baselineResults[sc.id].push({
      algorithm: algo,
      found: r.found,
      optimalPath: r.optimalPath,
      ...r.metrics,
    });
    console.log(
      `  ${algo.padEnd(13)} | found=${String(r.found).padEnd(5)} | cofres=${String(r.metrics.totalChests).padStart(3)} | ` +
        `t=${String(r.metrics.totalTimeUsed).padStart(5)}s | exp=${String(r.metrics.nodesExpanded).padStart(6)} | ` +
        `pod=${String(r.metrics.nodesPruned).padStart(6)} | b*=${r.metrics.effectiveBranchingFactor.toFixed(2).padStart(5)} | ` +
        `ms=${r.metrics.searchTimeMs.toFixed(3).padStart(8)}${r.metrics.hitExpansionLimit ? ' [CAP]' : ''}`
    );
  }
}

console.log('\n=== 2. Experimentos Multi-Semilla (15 semillas fijas: 101..115) ===');
const difficultyScenarios = BUILTIN_SCENARIOS.filter((s) => s.difficulty !== 'impossible');
const multiSeedStats: any[] = [];

for (const base of difficultyScenarios) {
  console.log(`\nProcesando ${base.name} (${SEEDS.length} corridas)...`);

  // First find exact optimal chests per seed using Pirate-A* (guaranteed optimal)
  const optimalChestsBySeed = new Map<number, number>();
  const perAlgoRuns: Record<AlgorithmId, any[]> = {
    bfs: [],
    dfs: [],
    ucs: [],
    greedy: [],
    astar: [],
    pirate_astar: [],
  };

  for (const seed of SEEDS) {
    const sc = perturbScenario(base, seed);
    const optRun = runSearch(sc, 'pirate_astar', { recordTrace: false, maxExpansions: MAX_EXPANSIONS });
    optimalChestsBySeed.set(seed, optRun.metrics.totalChests);
    perAlgoRuns.pirate_astar.push(optRun);

    for (const algo of ALGO_IDS) {
      if (algo === 'pirate_astar') continue;
      const r = runSearch(sc, algo, { recordTrace: false, maxExpansions: MAX_EXPANSIONS });
      perAlgoRuns[algo].push(r);
    }
  }

  for (const algo of ALGO_IDS) {
    const runs = perAlgoRuns[algo];
    const optCount = runs.filter(
      (r, idx) => r.found && r.metrics.totalChests === optimalChestsBySeed.get(SEEDS[idx])
    ).length;
    const capCount = runs.filter((r) => r.metrics.hitExpansionLimit).length;

    const row = {
      scenarioId: base.id,
      scenarioName: base.name,
      difficulty: base.difficulty,
      numNodes: base.nodes.length,
      maxTime: base.maxTime,
      algorithm: algo,
      runs: SEEDS.length,
      optimalRatePct: Math.round((optCount / SEEDS.length) * 1000) / 10,
      hitCapRatePct: Math.round((capCount / SEEDS.length) * 1000) / 10,
      searchTimeMs: meanStd(runs.map((r) => r.metrics.searchTimeMs)),
      nodesExpanded: meanStd(runs.map((r) => r.metrics.nodesExpanded)),
      nodesPruned: meanStd(runs.map((r) => r.metrics.nodesPruned)),
      maxFrontierSize: meanStd(runs.map((r) => r.metrics.maxFrontierSize)),
      totalChests: meanStd(runs.map((r) => r.metrics.totalChests)),
      opportunityCost: meanStd(runs.map((r) => r.metrics.opportunityCost)),
      effectiveBranchingFactor: meanStd(runs.map((r) => r.metrics.effectiveBranchingFactor)),
    };
    multiSeedStats.push(row);
    console.log(
      `  ${algo.padEnd(13)} | cofres=${row.totalChests.mean.toFixed(1)}±${row.totalChests.std.toFixed(1)} | ` +
        `exp=${row.nodesExpanded.mean.toFixed(0)}±${row.nodesExpanded.std.toFixed(0)} | ` +
        `ms=${row.searchTimeMs.mean.toFixed(2)}±${row.searchTimeMs.std.toFixed(2)} | opt=${row.optimalRatePct}%`
    );
  }
}

console.log('\n=== 3. Barrido de Escalabilidad (Isla Completa 18 POIs, T_max = 90..300s) ===');
const fullMapBase = BUILTIN_SCENARIOS.find((s) => s.id === 'hard_full_island')!;
const timeBudgets = [90, 120, 150, 180, 210, 240, 270, 300];
const scalabilityData: any[] = [];

for (const tMax of timeBudgets) {
  const sc = { ...fullMapBase, maxTime: tMax };
  for (const algo of ALGO_IDS) {
    const r = runSearch(sc, algo, { recordTrace: false, maxExpansions: MAX_EXPANSIONS });
    scalabilityData.push({
      maxTime: tMax,
      algorithm: algo,
      totalChests: r.metrics.totalChests,
      nodesExpanded: r.metrics.nodesExpanded,
      nodesPruned: r.metrics.nodesPruned,
      searchTimeMs: r.metrics.searchTimeMs,
      effectiveBranchingFactor: r.metrics.effectiveBranchingFactor,
      hitExpansionLimit: r.metrics.hitExpansionLimit,
    });
  }
  const ucsExp = scalabilityData.find((d) => d.maxTime === tMax && d.algorithm === 'ucs')?.nodesExpanded;
  const astarExp = scalabilityData.find((d) => d.maxTime === tMax && d.algorithm === 'astar')?.nodesExpanded;
  const pirateExp = scalabilityData.find((d) => d.maxTime === tMax && d.algorithm === 'pirate_astar')?.nodesExpanded;
  console.log(`  T_max=${String(tMax).padStart(3)}s | UCS=${String(ucsExp).padStart(6)} | A* Base=${String(astarExp).padStart(6)} | Pirate-A*=${String(pirateExp).padStart(5)}`);
}

const outDir = path.join(process.cwd(), 'benchmarks');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(outDir, 'results.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      seeds: SEEDS,
      maxExpansions: MAX_EXPANSIONS,
      baselineResults,
      multiSeedStats,
      scalabilityData,
    },
    null,
    2
  ),
  'utf-8'
);

// Also write CSV summary for easy inspection
const csvHeader = [
  'scenarioId',
  'difficulty',
  'algorithm',
  'chests_mean',
  'chests_std',
  'expanded_mean',
  'expanded_std',
  'pruned_mean',
  'time_ms_mean',
  'time_ms_std',
  'b_star_mean',
  'optimal_pct',
].join(',');
const csvRows = multiSeedStats.map((r) =>
  [
    r.scenarioId,
    r.difficulty,
    r.algorithm,
    r.totalChests.mean,
    r.totalChests.std,
    r.nodesExpanded.mean,
    r.nodesExpanded.std,
    r.nodesPruned.mean,
    r.searchTimeMs.mean,
    r.searchTimeMs.std,
    r.effectiveBranchingFactor.mean,
    r.optimalRatePct,
  ].join(',')
);
fs.writeFileSync(path.join(outDir, 'summary.csv'), [csvHeader, ...csvRows].join('\n'), 'utf-8');
console.log('\nResultados guardados en benchmarks/results.json y benchmarks/summary.csv');
