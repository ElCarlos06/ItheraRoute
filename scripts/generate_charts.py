import json
import os
import numpy as np
import matplotlib.pyplot as plt

plt.rcParams.update({
    'figure.facecolor': '#0f172a',
    'axes.facecolor': '#1e293b',
    'axes.edgecolor': '#475569',
    'axes.labelcolor': '#f1f5f9',
    'text.color': '#f1f5f9',
    'xtick.color': '#cbd5e1',
    'ytick.color': '#cbd5e1',
    'grid.color': '#334155',
    'grid.linestyle': '--',
    'grid.alpha': 0.5,
    'legend.facecolor': '#0f172a',
    'legend.edgecolor': '#475569',
    'font.size': 10,
})

ALGO_ORDER = ['bfs', 'dfs', 'ucs', 'greedy', 'astar', 'pirate_astar']
ALGO_LABELS = {
    'bfs': 'BFS',
    'dfs': 'DFS',
    'ucs': 'UCS',
    'greedy': 'Greedy',
    'astar': 'A* Base',
    'pirate_astar': 'Pirate-A* (Propuesta)',
}
ALGO_COLORS = {
    'bfs': '#38bdf8',
    'dfs': '#a78bfa',
    'ucs': '#f59e0b',
    'greedy': '#fb7185',
    'astar': '#34d399',
    'pirate_astar': '#facc15',
}
DIFF_ORDER = ['easy_north', 'medium_coast', 'hard_full_island', 'extreme_long_storm']
DIFF_LABELS = {
    'easy_north': 'Fácil\n(8 POIs, 95s)',
    'medium_coast': 'Medio\n(12 POIs, 135s)',
    'hard_full_island': 'Difícil\n(18 POIs, 165s)',
    'extreme_long_storm': 'Extremo\n(18 POIs, 280s)',
}

with open('benchmarks/results.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

os.makedirs('docs/figures', exist_ok=True)
stats = data['multiSeedStats']

def lookup(sc_id, algo, field):
    for row in stats:
        if row['scenarioId'] == sc_id and row['algorithm'] == algo:
            return row[field]
    return {'mean': 0, 'std': 0}

# ---------------------------------------------------------
# Chart 1: Nodes Expanded by Difficulty (Log scale + Error Bars)
# ---------------------------------------------------------
fig, ax = plt.subplots(figsize=(11, 5.5), dpi=180)
x = np.arange(len(DIFF_ORDER))
width = 0.13

for i, algo in enumerate(ALGO_ORDER):
    means = [max(1, lookup(sc, algo, 'nodesExpanded')['mean']) for sc in DIFF_ORDER]
    stds = [lookup(sc, algo, 'nodesExpanded')['std'] for sc in DIFF_ORDER]
    offset = (i - (len(ALGO_ORDER) - 1) / 2) * width
    ax.bar(
        x + offset,
        means,
        width,
        yerr=stds,
        capsize=3,
        label=ALGO_LABELS[algo],
        color=ALGO_COLORS[algo],
        edgecolor='#0f172a',
        linewidth=0.7,
        error_kw={'ecolor': '#e2e8f0', 'elinewidth': 1},
    )

ax.set_yscale('log')
ax.set_xticks(x)
ax.set_xticklabels([DIFF_LABELS[sc] for sc in DIFF_ORDER])
ax.set_ylabel('Nodos Expandidos (escala logarítmica)')
ax.set_title('Comparativa de Nodos Expandidos por Nivel de Dificultad (Promedio ± DE, 15 semillas)', pad=14, fontweight='bold')
ax.grid(True, axis='y')
ax.legend(ncol=3, loc='upper left')
plt.tight_layout()
plt.savefig('docs/figures/01_nodes_expanded_by_difficulty.png')
plt.close()

# ---------------------------------------------------------
# Chart 2: Pure Search Time (ms) by Difficulty (Log scale + Error Bars)
# ---------------------------------------------------------
fig, ax = plt.subplots(figsize=(11, 5.5), dpi=180)
for i, algo in enumerate(ALGO_ORDER):
    means = [max(0.01, lookup(sc, algo, 'searchTimeMs')['mean']) for sc in DIFF_ORDER]
    stds = [lookup(sc, algo, 'searchTimeMs')['std'] for sc in DIFF_ORDER]
    offset = (i - (len(ALGO_ORDER) - 1) / 2) * width
    ax.bar(
        x + offset,
        means,
        width,
        yerr=stds,
        capsize=3,
        label=ALGO_LABELS[algo],
        color=ALGO_COLORS[algo],
        edgecolor='#0f172a',
        linewidth=0.7,
        error_kw={'ecolor': '#e2e8f0', 'elinewidth': 1},
    )

ax.set_yscale('log')
ax.set_xticks(x)
ax.set_xticklabels([DIFF_LABELS[sc] for sc in DIFF_ORDER])
ax.set_ylabel('Tiempo de Búsqueda Puro (ms, escala logarítmica)')
ax.set_title('Tiempo de Ejecución del Algoritmo por Dificultad (Promedio ± DE, 15 semillas)', pad=14, fontweight='bold')
ax.grid(True, axis='y')
ax.legend(ncol=3, loc='upper left')
plt.tight_layout()
plt.savefig('docs/figures/02_search_time_by_difficulty.png')
plt.close()

# ---------------------------------------------------------
# Chart 3: Solution Quality (Chests Collected & Optimality Rate)
# ---------------------------------------------------------
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.5, 5.0), dpi=180)
for i, algo in enumerate(ALGO_ORDER):
    means = [lookup(sc, algo, 'totalChests')['mean'] for sc in DIFF_ORDER]
    stds = [lookup(sc, algo, 'totalChests')['std'] for sc in DIFF_ORDER]
    offset = (i - (len(ALGO_ORDER) - 1) / 2) * width
    ax1.bar(
        x + offset,
        means,
        width,
        yerr=stds,
        capsize=2.5,
        label=ALGO_LABELS[algo],
        color=ALGO_COLORS[algo],
        edgecolor='#0f172a',
        linewidth=0.6,
        error_kw={'ecolor': '#e2e8f0', 'elinewidth': 0.9},
    )

ax1.set_xticks(x)
ax1.set_xticklabels(['Fácil', 'Medio', 'Difícil', 'Extremo'])
ax1.set_ylabel('Cofres / Tokens Pirata Recolectados')
ax1.set_title('Calidad de Solución (Promedio ± DE)', fontweight='bold')
ax1.grid(True, axis='y')

# Right subplot: Optimality Rate (%)
for i, algo in enumerate(ALGO_ORDER):
    rates = [
        next(r['optimalRatePct'] for r in stats if r['scenarioId'] == sc and r['algorithm'] == algo)
        for sc in DIFF_ORDER
    ]
    offset = (i - (len(ALGO_ORDER) - 1) / 2) * width
    ax2.bar(
        x + offset,
        rates,
        width,
        label=ALGO_LABELS[algo],
        color=ALGO_COLORS[algo],
        edgecolor='#0f172a',
        linewidth=0.6,
    )

ax2.set_xticks(x)
ax2.set_xticklabels(['Fácil', 'Medio', 'Difícil', 'Extremo'])
ax2.set_ylim(0, 115)
ax2.set_ylabel('Tasa de Optimalidad (%)')
ax2.set_title('Porcentaje de Corridas con Óptimo Global', fontweight='bold')
ax2.grid(True, axis='y')

handles, labels = ax1.get_legend_handles_labels()
fig.legend(handles, labels, loc='lower center', ncol=6, bbox_to_anchor=(0.5, -0.02))
plt.tight_layout(rect=[0, 0.06, 1, 1])
plt.savefig('docs/figures/03_solution_quality_optimality.png')
plt.close()

# ---------------------------------------------------------
# Chart 4: Scalability Sweep (Full 18-POI Map as T_max grows)
# ---------------------------------------------------------
scal = data['scalabilityData']
t_vals = sorted(list({d['maxTime'] for d in scal}))

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.5, 5.2), dpi=180)
for algo in ALGO_ORDER:
    exps = [next(d['nodesExpanded'] for d in scal if d['maxTime'] == t and d['algorithm'] == algo) for t in t_vals]
    times = [next(d['searchTimeMs'] for d in scal if d['maxTime'] == t and d['algorithm'] == algo) for t in t_vals]
    lw = 2.8 if algo == 'pirate_astar' else 1.8
    marker = 'D' if algo == 'pirate_astar' else 'o'
    ax1.plot(t_vals, exps, marker=marker, linewidth=lw, label=ALGO_LABELS[algo], color=ALGO_COLORS[algo])
    ax2.plot(t_vals, times, marker=marker, linewidth=lw, label=ALGO_LABELS[algo], color=ALGO_COLORS[algo])

ax1.set_yscale('log')
ax1.set_xlabel('Límite de Tormenta T_max (segundos)')
ax1.set_ylabel('Nodos Expandidos (log)')
ax1.set_title('Escalabilidad: Nodos Expandidos vs T_max (18 POIs)', fontweight='bold')
ax1.grid(True)

ax2.set_yscale('log')
ax2.set_xlabel('Límite de Tormenta T_max (segundos)')
ax2.set_ylabel('Tiempo de Búsqueda (ms, log)')
ax2.set_title('Escalabilidad: Tiempo de Cómputo vs T_max (18 POIs)', fontweight='bold')
ax2.grid(True)

handles, labels = ax1.get_legend_handles_labels()
fig.legend(handles, labels, loc='lower center', ncol=6, bbox_to_anchor=(0.5, -0.02))
plt.tight_layout(rect=[0, 0.06, 1, 1])
plt.savefig('docs/figures/04_scalability_vs_tmax.png')
plt.close()

print('Generated 4 PNG charts in docs/figures/')
