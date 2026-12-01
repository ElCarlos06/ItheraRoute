import { POINode, RouteEdge, Scenario, TerrainType } from './types';

/**
 * Full 18-POI graph calibrated directly from `fortnite-map-battle-royale no chests.png`
 * and `fortnite-map-battle-royale.png` (1470x821).
 * Chest counts reflect the Pirate Token event clusters visible on the Fortnite.gg map.
 */
export const FULL_MAP_NODES: Omit<POINode, 'index'>[] = [
  { id: 'north_islet', name: 'North Islet', x: 0.376, y: 0.082, chests: 6, lootTime: 6, zone: 'north' },
  { id: 'friendship_villa', name: 'Friendship Villa', x: 0.365, y: 0.168, chests: 35, lootTime: 22, zone: 'north' },
  { id: 'the_chest', name: 'The Chest', x: 0.355, y: 0.275, chests: 26, lootTime: 18, zone: 'north' },
  { id: 'buggys_beachhead', name: "Buggy's Beachhead", x: 0.478, y: 0.275, chests: 34, lootTime: 21, zone: 'north' },
  { id: 'lil_uzis_stronghold', name: "Lil' Uzi's Stronghold", x: 0.598, y: 0.238, chests: 26, lootTime: 18, zone: 'north' },
  { id: 'northeast_cove', name: 'Northeast Cove', x: 0.638, y: 0.132, chests: 10, lootTime: 9, zone: 'north' },
  { id: 'treasure_atoll', name: 'Treasure Atoll', x: 0.720, y: 0.088, chests: 19, lootTime: 14, zone: 'east' },
  { id: 'lantern_landing', name: 'Lantern Landing', x: 0.422, y: 0.425, chests: 40, lootTime: 24, zone: 'central' },
  { id: 'the_tigers_eye', name: "The Tiger's Eye", x: 0.652, y: 0.375, chests: 25, lootTime: 17, zone: 'east' },
  { id: 'arlong_park', name: 'Arlong Park', x: 0.305, y: 0.488, chests: 21, lootTime: 15, zone: 'west' },
  { id: 'purple_oasis', name: 'Purple Oasis', x: 0.445, y: 0.535, chests: 15, lootTime: 11, zone: 'central' },
  { id: 'cursed_cavern', name: 'Cursed Cavern', x: 0.552, y: 0.515, chests: 28, lootTime: 19, zone: 'central' },
  { id: 'the_rocky', name: 'The $.$. Rocky', x: 0.658, y: 0.562, chests: 18, lootTime: 13, zone: 'east' },
  { id: 'windmill_village', name: 'Windmill Village', x: 0.342, y: 0.742, chests: 19, lootTime: 14, zone: 'south' },
  { id: 'loguetown', name: 'Loguetown', x: 0.460, y: 0.695, chests: 16, lootTime: 12, zone: 'south' },
  { id: 'archipelago_keys', name: 'Archipelago Keys', x: 0.540, y: 0.768, chests: 12, lootTime: 10, zone: 'south' },
  { id: 'plunder_port', name: 'Plunder Port', x: 0.532, y: 0.868, chests: 32, lootTime: 20, zone: 'south' },
  { id: 'busy_bay', name: 'Busy Bay', x: 0.648, y: 0.795, chests: 24, lootTime: 16, zone: 'south' },
];

const RAW_CONNECTIONS: Array<[string, string, TerrainType]> = [
  ['north_islet', 'friendship_villa', 'land'],
  ['friendship_villa', 'the_chest', 'water'],
  ['friendship_villa', 'buggys_beachhead', 'road'],
  ['the_chest', 'buggys_beachhead', 'land'],
  ['the_chest', 'lantern_landing', 'land'],
  ['the_chest', 'arlong_park', 'water'],
  ['buggys_beachhead', 'lil_uzis_stronghold', 'road'],
  ['buggys_beachhead', 'lantern_landing', 'road'],
  ['buggys_beachhead', 'cursed_cavern', 'land'],
  ['lil_uzis_stronghold', 'northeast_cove', 'land'],
  ['lil_uzis_stronghold', 'the_tigers_eye', 'land'],
  ['lil_uzis_stronghold', 'cursed_cavern', 'land'],
  ['northeast_cove', 'treasure_atoll', 'water'],
  ['the_tigers_eye', 'cursed_cavern', 'road'],
  ['the_tigers_eye', 'the_rocky', 'water'],
  ['lantern_landing', 'arlong_park', 'road'],
  ['lantern_landing', 'purple_oasis', 'road'],
  ['lantern_landing', 'cursed_cavern', 'road'],
  ['arlong_park', 'windmill_village', 'water'],
  ['arlong_park', 'purple_oasis', 'land'],
  ['purple_oasis', 'cursed_cavern', 'land'],
  ['purple_oasis', 'loguetown', 'road'],
  ['purple_oasis', 'windmill_village', 'road'],
  ['cursed_cavern', 'the_rocky', 'water'],
  ['cursed_cavern', 'loguetown', 'road'],
  ['cursed_cavern', 'busy_bay', 'land'],
  ['the_rocky', 'busy_bay', 'water'],
  ['windmill_village', 'loguetown', 'road'],
  ['windmill_village', 'plunder_port', 'land'],
  ['loguetown', 'archipelago_keys', 'water'],
  ['loguetown', 'plunder_port', 'road'],
  ['archipelago_keys', 'plunder_port', 'water'],
  ['archipelago_keys', 'busy_bay', 'water'],
  ['plunder_port', 'busy_bay', 'water'],
];

const TERRAIN_MULTIPLIER: Record<TerrainType, number> = {
  road: 0.85,
  land: 1.0,
  water: 1.48,
};

/**
 * Aspect ratio correction (1470 / 821 = 1.7905) so Euclidean distances
 * match visual pixel distances on the Fortnite island.
 */
const ASPECT = 1470 / 821;
const DISTANCE_TO_SECONDS = 118;

function buildEdgesForSubset(subsetIds: Set<string>, nodes: POINode[]): RouteEdge[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: RouteEdge[] = [];
  for (const [from, to, terrain] of RAW_CONNECTIONS) {
    if (!subsetIds.has(from) || !subsetIds.has(to)) continue;
    const u = byId.get(from)!;
    const v = byId.get(to)!;
    const dx = (u.x - v.x) * ASPECT;
    const dy = u.y - v.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const travelTime = Math.round(distance * DISTANCE_TO_SECONDS * TERRAIN_MULTIPLIER[terrain]);
    edges.push({
      from,
      to,
      terrain,
      travelTime: Math.max(4, travelTime),
      distance,
    });
  }
  return edges;
}

function makeScenario(
  id: string,
  name: string,
  difficulty: Scenario['difficulty'],
  description: string,
  nodeIds: string[],
  startNodeId: string,
  maxTime: number,
  minTokensRequired = 0
): Scenario {
  const idSet = new Set(nodeIds);
  const nodes: POINode[] = FULL_MAP_NODES.filter((n) => idSet.has(n.id)).map((n, i) => ({
    ...n,
    index: i,
  }));
  const edges = buildEdgesForSubset(idSet, nodes);
  return {
    id,
    name,
    difficulty,
    description,
    nodes,
    edges,
    startNodeId,
    maxTime,
    minTokensRequired,
  };
}

export const BUILTIN_SCENARIOS: Scenario[] = [
  makeScenario(
    'easy_north',
    'Nivel 1 — Fácil (Norte Pirata)',
    'easy',
    'Sector norte de la isla (8 POIs). Presupuesto de tormenta T_max = 95 s desde Buggy\'s Beachhead. Ideal para observar la exploración paso a paso.',
    [
      'north_islet',
      'friendship_villa',
      'the_chest',
      'buggys_beachhead',
      'lil_uzis_stronghold',
      'northeast_cove',
      'lantern_landing',
      'cursed_cavern',
    ],
    'buggys_beachhead',
    95,
    0
  ),
  makeScenario(
    'medium_coast',
    'Nivel 2 — Medio (Ruta Costera y Centro)',
    'medium',
    '12 POIs conectando el oeste, centro y norte. T_max = 135 s desde Lantern Landing. Muestra ramificación moderada y ventaja clara de h_pirate.',
    [
      'friendship_villa',
      'the_chest',
      'buggys_beachhead',
      'lil_uzis_stronghold',
      'lantern_landing',
      'the_tigers_eye',
      'arlong_park',
      'purple_oasis',
      'cursed_cavern',
      'windmill_village',
      'loguetown',
      'plunder_port',
    ],
    'lantern_landing',
    135,
    0
  ),
  makeScenario(
    'hard_full_island',
    'Nivel 3 — Difícil (Isla Completa)',
    'hard',
    'Mapa completo de Fortnite (18 POIs, tierra, caminos y agua). T_max = 165 s desde Loguetown. Alta complejidad combinatoria.',
    FULL_MAP_NODES.map((n) => n.id),
    'loguetown',
    165,
    0
  ),
  makeScenario(
    'extreme_long_storm',
    'Nivel 4 — Extremo (Tormenta Extendida)',
    'extreme',
    'Mapa completo (18 POIs) con ventana amplia T_max = 280 s (2 fases de tormenta) desde Plunder Port. Prueba de escalabilidad profunda donde BFS/DFS y UCS crecen exponencialmente.',
    FULL_MAP_NODES.map((n) => n.id),
    'plunder_port',
    280,
    0
  ),
  makeScenario(
    'impossible_storm',
    'Caso Sin Solución (Cuota Inalcanzable)',
    'impossible',
    'Tormenta inminente (T_max = 45 s) con meta obligatoria de 120 Tokens Pirata desde Arlong Park. Verifica detección exacta de infactibilidad.',
    [
      'the_chest',
      'buggys_beachhead',
      'lantern_landing',
      'arlong_park',
      'purple_oasis',
      'cursed_cavern',
      'windmill_village',
      'loguetown',
    ],
    'arlong_park',
    45,
    120
  ),
];

/**
 * Deterministic PRNG (Mulberry32) for reproducible multi-seed experiments.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a reproducible perturbed copy of a scenario (varying chest spawns ±20%
 * and travel times ±10% using a fixed seed) for statistical benchmark runs.
 */
export function perturbScenario(base: Scenario, seed: number): Scenario {
  const rng = mulberry32(seed);
  const nodes = base.nodes.map((node) => {
    const factor = 0.82 + rng() * 0.36; // [0.82, 1.18]
    const chests = Math.max(4, Math.round(node.chests * factor));
    const lootTime = Math.max(5, Math.round(node.lootTime * (0.9 + rng() * 0.2)));
    return { ...node, chests, lootTime };
  });
  const edges = base.edges.map((edge) => {
    const tFactor = 0.9 + rng() * 0.2; // [0.90, 1.10]
    return {
      ...edge,
      travelTime: Math.max(4, Math.round(edge.travelTime * tFactor)),
    };
  });
  return {
    ...base,
    id: `${base.id}_seed${seed}`,
    seed,
    nodes,
    edges,
  };
}
