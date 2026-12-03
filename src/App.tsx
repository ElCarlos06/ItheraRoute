import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  FastForward,
  RotateCcw,
  BarChart3,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Coins,
  GitBranch,
} from 'lucide-react';
import { BUILTIN_SCENARIOS } from './engine/scenarios';
import { runSearch } from './engine/searchAlgorithms';
import { ALGORITHMS, AlgorithmId, Scenario, SearchResult } from './engine/types';
import { MapCanvas } from './components/MapCanvas';

export default function App() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(BUILTIN_SCENARIOS[0].id);
  const [customMaxTime, setCustomMaxTime] = useState<number>(BUILTIN_SCENARIOS[0].maxTime);
  const [customMinTokens, setCustomMinTokens] = useState<number>(BUILTIN_SCENARIOS[0].minTokensRequired);
  const [customStartId, setCustomStartId] = useState<string>(BUILTIN_SCENARIOS[0].startNodeId);
  const [selectedAlgo, setSelectedAlgo] = useState<AlgorithmId>('pirate_astar');

  const [showChestsOverlay, setShowChestsOverlay] = useState<boolean>(false);
  const [showEdgeWeights, setShowEdgeWeights] = useState<boolean>(true);

  const [result, setResult] = useState<SearchResult | null>(null);
  const [comparison, setComparison] = useState<SearchResult[] | null>(null);

  // Animation playback state (timed strictly separately from algorithm search time)
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedStepsPerSec, setSpeedStepsPerSec] = useState<number>(18);
  const [animationElapsedMs, setAnimationElapsedMs] = useState<number>(0);

  const animStartRef = useRef<number>(0);
  const animAccumRef = useRef<number>(0);

  const baseScenario = useMemo(
    () => BUILTIN_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? BUILTIN_SCENARIOS[0],
    [selectedScenarioId]
  );

  const activeScenario: Scenario = useMemo(
    () => ({
      ...baseScenario,
      maxTime: customMaxTime,
      minTokensRequired: customMinTokens,
      startNodeId: baseScenario.nodes.some((n) => n.id === customStartId)
        ? customStartId
        : baseScenario.startNodeId,
    }),
    [baseScenario, customMaxTime, customMinTokens, customStartId]
  );

  const handleScenarioChange = (id: string) => {
    const sc = BUILTIN_SCENARIOS.find((s) => s.id === id) ?? BUILTIN_SCENARIOS[0];
    setSelectedScenarioId(sc.id);
    setCustomMaxTime(sc.maxTime);
    setCustomMinTokens(sc.minTokensRequired);
    setCustomStartId(sc.startNodeId);
    setResult(null);
    setComparison(null);
    setCurrentStepIdx(-1);
    setIsPlaying(false);
    setAnimationElapsedMs(0);
  };

  const handleSelectStartNode = useCallback((nodeId: string) => {
    setCustomStartId(nodeId);
    setResult(null);
    setComparison(null);
    setCurrentStepIdx(-1);
    setIsPlaying(false);
    setAnimationElapsedMs(0);
  }, []);

  const executeSearch = (autoPlay = true) => {
    // Run pure search timing separately first (no trace overhead)
    const pureRes = runSearch(activeScenario, selectedAlgo, {
      recordTrace: false,
      maxExpansions: 60000,
    });
    // Run with trace for step-by-step visualization, preserving exact pure searchTimeMs
    const traceRes = runSearch(activeScenario, selectedAlgo, {
      recordTrace: true,
      maxExpansions: 60000,
      maxTraceEvents: 20000,
    });
    traceRes.metrics.searchTimeMs = pureRes.metrics.searchTimeMs;

    setResult(traceRes);
    setAnimationElapsedMs(0);
    animAccumRef.current = 0;

    if (traceRes.trace.length === 0) {
      setCurrentStepIdx(0);
      setIsPlaying(false);
    } else if (autoPlay) {
      setCurrentStepIdx(0);
      animStartRef.current = performance.now();
      setIsPlaying(true);
    } else {
      setCurrentStepIdx(traceRes.trace.length - 1);
      setIsPlaying(false);
    }
  };

  const executeComparison = () => {
    const results: SearchResult[] = ALGORITHMS.map((algo) =>
      runSearch(activeScenario, algo.id, {
        recordTrace: false,
        maxExpansions: 60000,
      })
    );
    setComparison(results);
  };

  // Playback loop measuring animation time independently from searchTimeMs
  useEffect(() => {
    if (!isPlaying || !result || result.trace.length === 0) return;

    const totalSteps = result.trace.length;
    const intervalMs = Math.max(16, Math.round(1000 / speedStepsPerSec));
    const stepStride = speedStepsPerSec > 60 ? Math.ceil(speedStepsPerSec / 60) : 1;

    animStartRef.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      setAnimationElapsedMs(animAccumRef.current + (now - animStartRef.current));
      setCurrentStepIdx((prev) => Math.min(totalSteps - 1, prev + stepStride));
    }, intervalMs);

    // El tiempo de animación se acumula UNA sola vez, en el cleanup del efecto.
    return () => {
      animAccumRef.current += performance.now() - animStartRef.current;
      setAnimationElapsedMs(animAccumRef.current);
      window.clearInterval(timer);
    };
  }, [isPlaying, result, speedStepsPerSec]);

  // Detiene la reproducción al llegar al último paso (fuera del updater de estado)
  useEffect(() => {
    if (isPlaying && result && currentStepIdx >= result.trace.length - 1) {
      setIsPlaying(false);
    }
  }, [isPlaying, result, currentStepIdx]);

  const togglePlay = () => {
    if (!result || result.trace.length === 0) {
      executeSearch(true);
      return;
    }
    if (currentStepIdx >= result.trace.length - 1) {
      setCurrentStepIdx(0);
      animAccumRef.current = 0;
      setAnimationElapsedMs(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const jumpToEnd = () => {
    if (!result) return;
    setIsPlaying(false);
    setCurrentStepIdx(Math.max(0, result.trace.length - 1));
  };

  const resetPlayback = () => {
    setIsPlaying(false);
    setCurrentStepIdx(-1);
    setAnimationElapsedMs(0);
    animAccumRef.current = 0;
  };

  const activeTraceEvent =
    result && currentStepIdx >= 0 && result.trace[currentStepIdx]
      ? result.trace[currentStepIdx]
      : null;

  const isAnimationDone =
    result !== null &&
    (result.trace.length === 0 || currentStepIdx >= result.trace.length - 1);

  const selectedAlgoMeta = ALGORITHMS.find((a) => a.id === selectedAlgo)!;
  const nodeNameById = useMemo(
    () => new Map(activeScenario.nodes.map((n) => [n.id, n.name])),
    [activeScenario]
  );

  const bestChestsInComparison = useMemo(() => {
    if (!comparison) return 0;
    return Math.max(...comparison.map((r) => (r.found ? r.metrics.totalChests : 0)));
  }, [comparison]);

  return (
    <div className="app-shell">
      {/* Top Navigation Bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <Compass size={22} />
          </div>
          <div>
            <h1>ItheraRoute — Ruta Óptima de Cofres Pirata (Fortnite)</h1>
            <p>
              Comparativa interactiva de BFS, DFS, UCS, Greedy, A* Base y Pirate-A* (Heurística h_pirate)
            </p>
          </div>
        </div>
        <div className="topbar-actions">
          <button
            className="btn"
            onClick={() => setShowChestsOverlay((v) => !v)}
            title="Alternar mapa limpio vs mapa con cofres originales de Fortnite.gg"
          >
            <Layers size={15} />
            {showChestsOverlay ? 'Mapa con Cofres' : 'Mapa Limpio'}
          </button>
          <button
            className="btn"
            onClick={() => setShowEdgeWeights((v) => !v)}
          >
            {showEdgeWeights ? 'Ocultar Tiempos' : 'Mostrar Tiempos'}
          </button>
          <button className="btn btn-accent" onClick={executeComparison}>
            <BarChart3 size={15} />
            Comparar los 6 Algoritmos
          </button>
        </div>
      </header>

      {/* Main 3-Column Tactical Layout */}
      <main className="main-layout">
        {/* LEFT PANEL: Scenario & Algorithm Controls */}
        <aside className="panel">
          <div className="section-title">
            <Compass size={14} /> Configuración del Escenario
          </div>

          <div className="control-group">
            <label>Escenario de Prueba</label>
            <select
              value={selectedScenarioId}
              onChange={(e) => handleScenarioChange(e.target.value)}
            >
              {BUILTIN_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="info-box">{activeScenario.description}</div>

          <div className="control-group">
            <label>
              <span>Punto de Caída Inicial</span>
              <strong style={{ color: '#86efac' }}>
                {nodeNameById.get(activeScenario.startNodeId)}
              </strong>
            </label>
            <select
              value={activeScenario.startNodeId}
              onChange={(e) => handleSelectStartNode(e.target.value)}
            >
              {activeScenario.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} ({n.chests} cofres, {n.lootTime}s)
                </option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <label>
              <span>Límite de Tormenta (T_max)</span>
              <strong style={{ color: '#facc15' }}>{customMaxTime} s</strong>
            </label>
            <input
              type="range"
              min={25}
              max={320}
              step={5}
              value={customMaxTime}
              onChange={(e) => {
                setCustomMaxTime(Number(e.target.value));
                setResult(null);
                setCurrentStepIdx(-1);
                setIsPlaying(false);
              }}
            />
          </div>

          <div className="control-group">
            <label>
              <span>Cuota Mínima de Tokens (K_min)</span>
              <strong style={{ color: '#38bdf8' }}>
                {customMinTokens === 0 ? 'Sin cuota (Max)' : `${customMinTokens} cofres`}
              </strong>
            </label>
            <input
              type="range"
              min={0}
              max={180}
              step={10}
              value={customMinTokens}
              onChange={(e) => {
                setCustomMinTokens(Number(e.target.value));
                setResult(null);
                setCurrentStepIdx(-1);
                setIsPlaying(false);
              }}
            />
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />

          <div className="section-title">
            <Cpu size={14} /> Algoritmo de Búsqueda
          </div>

          <div className="algo-grid">
            {ALGORITHMS.map((algo) => (
              <button
                key={algo.id}
                className={`algo-btn ${selectedAlgo === algo.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedAlgo(algo.id);
                  setResult(null);
                  setCurrentStepIdx(-1);
                  setIsPlaying(false);
                }}
              >
                <span className="algo-dot" style={{ backgroundColor: algo.color }} />
                <span>{algo.shortName}</span>
              </button>
            ))}
          </div>

          <div className="info-box">
            <strong style={{ color: selectedAlgoMeta.color }}>{selectedAlgoMeta.name}</strong>
            <p style={{ marginTop: '0.25rem' }}>{selectedAlgoMeta.description}</p>
          </div>

          <div className="btn-row">
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => executeSearch(true)}
            >
              <Play size={15} />
              Ejecutar y Animar
            </button>
            <button
              className="btn"
              onClick={() => executeSearch(false)}
              title="Resolver al instante sin animar paso a paso"
            >
              <FastForward size={15} />
              Instantáneo
            </button>
          </div>
        </aside>

        {/* CENTER STAGE: Interactive Fortnite Map + Playback + Comparison */}
        <section className="center-stage">
          <div className="canvas-wrapper">
            <MapCanvas
              scenario={activeScenario}
              result={result}
              currentStepIdx={currentStepIdx}
              showChestsOverlay={showChestsOverlay}
              showEdgeWeights={showEdgeWeights}
              onSelectStartNode={handleSelectStartNode}
            />

            {/* Status Banner */}
            {result && isAnimationDone && (
              <div className={`map-banner ${result.found ? 'success' : 'error'}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {result.found ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                  <span>
                    {result.found
                      ? `${selectedAlgoMeta.shortName}: ${result.metrics.totalChests} cofres en ${result.metrics.totalTimeUsed}s / ${activeScenario.maxTime}s (${result.optimalPath.length} POIs)`
                      : `Sin solución viable — ${result.failureReason}`}
                  </span>
                </div>
                {result.metrics.hitExpansionLimit && (
                  <span className="tag tag-sub">Límite de expansiones alcanzado</span>
                )}
              </div>
            )}

            {result && !isAnimationDone && activeTraceEvent && (
              <div className="map-banner running">
                <span>
                  Paso {currentStepIdx + 1}/{result.trace.length} •{' '}
                  <strong>{activeTraceEvent.type.toUpperCase()}</strong>:{' '}
                  {nodeNameById.get(activeTraceEvent.nodeId)} ({activeTraceEvent.chests} cofres,{' '}
                  {activeTraceEvent.elapsedTime}s)
                </span>
                <span>
                  g={activeTraceEvent.g.toFixed(1)} | h={activeTraceEvent.h.toFixed(1)} | f=
                  {activeTraceEvent.f.toFixed(1)}
                </span>
              </div>
            )}
          </div>

          {/* Visual Legend */}
          <div className="legend-bar">
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#22c55e' }} /> Inicio (Caída)
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#38bdf8' }} /> En frontera (Por revisar)
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#f59e0b' }} /> Expandido (Revisado)
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#f43f5e' }} /> Descartado / Podado
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#facc15' }} /> Ruta Solución Final
            </div>
            <div className="legend-item" style={{ marginLeft: 'auto', color: '#7dd3fc' }}>
              --- Agua (1.48×) • ━ Camino (0.85×)
            </div>
          </div>

          {/* Playback Controls */}
          <div className="playback-bar">
            <div className="playback-controls">
              <div className="btn-row">
                <button className="btn" onClick={togglePlay} disabled={!result}>
                  {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  {isPlaying ? 'Pausar' : 'Reproducir'}
                </button>
                <button
                  className="btn"
                  disabled={!result || currentStepIdx <= 0}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStepIdx((i) => Math.max(0, i - 1));
                  }}
                >
                  <SkipBack size={15} /> -1
                </button>
                <button
                  className="btn"
                  disabled={!result || currentStepIdx >= result.trace.length - 1}
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentStepIdx((i) => Math.min((result?.trace.length ?? 1) - 1, i + 1));
                  }}
                >
                  <SkipForward size={15} /> +1
                </button>
                <button className="btn" disabled={!result} onClick={jumpToEnd}>
                  <FastForward size={15} /> Final
                </button>
                <button className="btn" disabled={!result} onClick={resetPlayback}>
                  <RotateCcw size={15} /> Reiniciar
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: '185px' }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  Velocidad: <strong>{speedStepsPerSec} pasos/s</strong>
                </span>
                <input
                  type="range"
                  min={2}
                  max={180}
                  step={2}
                  value={speedStepsPerSec}
                  onChange={(e) => setSpeedStepsPerSec(Number(e.target.value))}
                />
              </div>
            </div>

            {result && result.trace.length > 0 && (
              <input
                type="range"
                min={0}
                max={result.trace.length - 1}
                value={Math.max(0, currentStepIdx)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentStepIdx(Number(e.target.value));
                }}
              />
            )}
          </div>

          {/* Side-by-Side Comparison Table */}
          {comparison && (
            <div className="comparison-table-wrap">
              <div className="section-title">
                <BarChart3 size={14} /> Comparativa Directa — {activeScenario.name} (T_max ={' '}
                {activeScenario.maxTime}s)
              </div>
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Algoritmo</th>
                    <th>Cofres</th>
                    <th>Tiempo Ruta</th>
                    <th>Costo g(GOAL)</th>
                    <th>Expandidos</th>
                    <th>Podados</th>
                    <th>Frontera Máx</th>
                    <th>b*</th>
                    <th>Búsqueda (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((res) => {
                    const meta = ALGORITHMS.find((a) => a.id === res.algorithm)!;
                    const isBest =
                      res.algorithm === 'pirate_astar' ||
                      (res.found && res.metrics.totalChests === bestChestsInComparison && bestChestsInComparison > 0);
                    return (
                      <tr key={res.algorithm} className={res.algorithm === 'pirate_astar' ? 'best-row' : ''}>
                        <td>
                          <span
                            className="algo-dot"
                            style={{
                              backgroundColor: meta.color,
                              display: 'inline-block',
                              marginRight: 6,
                            }}
                          />
                          <strong>{meta.shortName}</strong>{' '}
                          {res.found ? (
                            isBest ? (
                              <span className="tag tag-opt">Óptimo</span>
                            ) : (
                              <span className="tag tag-sub">Subóptimo</span>
                            )
                          ) : (
                            <span className="tag tag-sub">Sin sol.</span>
                          )}
                        </td>
                        <td>
                          <strong>{res.found ? res.metrics.totalChests : '—'}</strong>
                        </td>
                        <td>{res.found ? `${res.metrics.totalTimeUsed}s` : '—'}</td>
                        <td>{res.metrics.opportunityCost.toFixed(2)}</td>
                        <td>{res.metrics.nodesExpanded.toLocaleString()}</td>
                        <td>{res.metrics.nodesPruned.toLocaleString()}</td>
                        <td>{res.metrics.maxFrontierSize.toLocaleString()}</td>
                        <td>{res.metrics.effectiveBranchingFactor.toFixed(2)}</td>
                        <td>{res.metrics.searchTimeMs.toFixed(3)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* RIGHT PANEL: Real Execution Metrics (Search vs Animation Separated) */}
        <aside className="panel right-panel">
          <div className="section-title">
            <Coins size={14} /> Métricas de Ejecución Real
          </div>

          <div className="metrics-grid">
            <div className="metric-card highlight">
              <div className="metric-label">Tiempo Algoritmo</div>
              <div className="metric-value">
                {result ? `${result.metrics.searchTimeMs.toFixed(3)} ms` : '—'}
              </div>
              <div className="metric-sub">Búsqueda pura (sin UI)</div>
            </div>

            <div className="metric-card">
              <div className="metric-label">Tiempo Animación</div>
              <div className="metric-value">
                {result ? `${(animationElapsedMs / 1000).toFixed(2)} s` : '—'}
              </div>
              <div className="metric-sub">Renderizado en pantalla</div>
            </div>

            <div className="metric-card highlight">
              <div className="metric-label">Cofres / Tokens</div>
              <div className="metric-value">
                {result ? (result.found ? result.metrics.totalChests : '0 (N/A)') : '—'}
              </div>
              <div className="metric-sub">
                {result && result.found
                  ? `En ${result.metrics.pathLength} POIs`
                  : 'Objetivo a maximizar'}
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-label">Tiempo Tormenta</div>
              <div className="metric-value">
                {result && result.found
                  ? `${result.metrics.totalTimeUsed}s / ${activeScenario.maxTime}s`
                  : '—'}
              </div>
              <div className="metric-sub">Viaje + saqueo</div>
            </div>

            <div className="metric-card">
              <div className="metric-label">Nodos Expandidos</div>
              <div className="metric-value">
                {result ? result.metrics.nodesExpanded.toLocaleString() : '—'}
              </div>
              <div className="metric-sub">
                Generados: {result ? result.metrics.nodesGenerated.toLocaleString() : '—'}
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-label">Descartados / Podados</div>
              <div className="metric-value" style={{ color: '#fb7185' }}>
                {result ? result.metrics.nodesPruned.toLocaleString() : '—'}
              </div>
              <div className="metric-sub">
                Frontera máx: {result ? result.metrics.maxFrontierSize.toLocaleString() : '—'}
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-label">Ramificación b*</div>
              <div className="metric-value">
                {result ? result.metrics.effectiveBranchingFactor.toFixed(3) : '—'}
              </div>
              <div className="metric-sub">
                Promedio: {result ? result.metrics.avgBranchingFactor.toFixed(2) : '—'}
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-label">Costo g(GOAL)</div>
              <div className="metric-value">
                {result ? result.metrics.opportunityCost.toFixed(2) : '—'}
              </div>
              <div className="metric-sub">
                ρ_max = {result ? result.metrics.rhoMax.toFixed(3) : '—'} c/s
              </div>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />

          <div className="section-title">
            <GitBranch size={14} /> Inspector de Estado Actual
          </div>
          {activeTraceEvent ? (
            <div className="info-box">
              <div>
                <strong>Evento:</strong>{' '}
                <span style={{ color: '#38bdf8' }}>{activeTraceEvent.type.toUpperCase()}</span> —{' '}
                {nodeNameById.get(activeTraceEvent.nodeId)}
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Valores:</strong> g={activeTraceEvent.g.toFixed(2)} • h=
                {activeTraceEvent.h.toFixed(2)} • f={activeTraceEvent.f.toFixed(2)}
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>Estado:</strong> {activeTraceEvent.chests} cofres en{' '}
                {activeTraceEvent.elapsedTime}s | Frontera: {activeTraceEvent.frontierSize}
              </div>
              {activeTraceEvent.reason && (
                <div style={{ marginTop: 4, color: '#fda4af' }}>
                  <strong>Detalle:</strong> {activeTraceEvent.reason}
                </div>
              )}
            </div>
          ) : (
            <div className="info-box">
              Ejecuta un algoritmo para inspeccionar la frontera, los valores g(n), h(n), f(n) y las podas en tiempo real.
            </div>
          )}

          <div className="section-title">
            <Clock size={14} /> Ruta Solución Encontrada
          </div>
          {result && result.found ? (
            <div className="route-list">
              {result.optimalPath.map((id, idx) => (
                <React.Fragment key={`${id}-${idx}`}>
                  <span className="route-chip">
                    {idx + 1}. {nodeNameById.get(id) ?? id}
                  </span>
                  {idx < result.optimalPath.length - 1 && (
                    <span style={{ color: 'var(--text-muted)' }}>→</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="info-box">
              {result
                ? result.failureReason
                : 'Haz clic en "Ejecutar y Animar" o en cualquier POI del mapa para iniciar.'}
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
