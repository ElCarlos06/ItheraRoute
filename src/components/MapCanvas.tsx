import React, { useEffect, useRef, useState } from 'react';
import { POINode, Scenario, SearchResult, TraceEvent } from '../engine/types';

interface MapCanvasProps {
  scenario: Scenario;
  result: SearchResult | null;
  currentStepIdx: number;
  showChestsOverlay: boolean;
  showEdgeWeights: boolean;
  onSelectStartNode: (nodeId: string) => void;
}

const CANVAS_W = 1470;
const CANVAS_H = 821;

export const MapCanvas: React.FC<MapCanvasProps> = ({
  scenario,
  result,
  currentStepIdx,
  showChestsOverlay,
  showEdgeWeights,
  onSelectStartNode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cleanImg, setCleanImg] = useState<HTMLImageElement | null>(null);
  const [chestsImg, setChestsImg] = useState<HTMLImageElement | null>(null);
  const [hoveredNode, setHoveredNode] = useState<POINode | null>(null);

  useEffect(() => {
    const img1 = new Image();
    img1.src = '/fortnite-map-clean.png';
    img1.onload = () => setCleanImg(img1);

    const img2 = new Image();
    img2.src = '/fortnite-map-chests.png';
    img2.onload = () => setChestsImg(img2);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Draw Fortnite Map background
    const bg = showChestsOverlay && chestsImg ? chestsImg : cleanImg;
    if (bg) {
      ctx.drawImage(bg, 0, 0, CANVAS_W, CANVAS_H);
      // Slight dark tactical vignette so graph edges & states pop cleanly
      ctx.fillStyle = 'rgba(8, 13, 25, 0.34)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    const nodeById = new Map(scenario.nodes.map((n) => [n.id, n]));

    // 2. Compute exploration states up to currentStepIdx
    const frontierNodes = new Set<string>();
    const expandedNodes = new Set<string>();
    const prunedNodes = new Set<string>();
    const expandedEdges = new Set<string>();
    const prunedEdges = new Set<string>();
    let activeEvent: TraceEvent | null = null;
    let isFinished = false;

    if (result && result.trace.length > 0 && currentStepIdx >= 0) {
      const limit = Math.min(currentStepIdx, result.trace.length - 1);
      isFinished = limit === result.trace.length - 1;
      for (let i = 0; i <= limit; i++) {
        const ev = result.trace[i];
        activeEvent = ev;
        const edgeKey = ev.fromNodeId
          ? [ev.fromNodeId, ev.nodeId].sort().join('--')
          : null;

        if (ev.type === 'enqueue') {
          frontierNodes.add(ev.nodeId);
        } else if (ev.type === 'expand') {
          frontierNodes.delete(ev.nodeId);
          expandedNodes.add(ev.nodeId);
          if (edgeKey) expandedEdges.add(edgeKey);
        } else if (ev.type === 'prune') {
          prunedNodes.add(ev.nodeId);
          if (edgeKey) prunedEdges.add(edgeKey);
        } else if (ev.type === 'goal') {
          expandedNodes.add(ev.nodeId);
        }
      }
    } else if (result && result.trace.length === 0) {
      isFinished = true;
    }

    // 3. Draw base graph edges (road, land, water)
    for (const edge of scenario.edges) {
      const u = nodeById.get(edge.from);
      const v = nodeById.get(edge.to);
      if (!u || !v) continue;

      const x1 = u.x * CANVAS_W;
      const y1 = u.y * CANVAS_H;
      const x2 = v.x * CANVAS_W;
      const y2 = v.y * CANVAS_H;
      const key = [edge.from, edge.to].sort().join('--');

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);

      if (edge.terrain === 'water') {
        ctx.setLineDash([8, 7]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 2.5;
      } else if (edge.terrain === 'road') {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = 2.2;
      }

      if (expandedEdges.has(key)) {
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
        ctx.lineWidth = 4;
      } else if (prunedEdges.has(key)) {
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
        ctx.lineWidth = 2.8;
      }

      ctx.stroke();
      ctx.restore();

      // Travel time weight pill
      if (showEdgeWeights) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle =
          edge.terrain === 'water'
            ? 'rgba(56, 189, 248, 0.6)'
            : 'rgba(148, 163, 184, 0.4)';
        ctx.lineWidth = 1;
        const label = `${edge.travelTime}s`;
        ctx.font = '600 11px Inter, sans-serif';
        const tw = ctx.measureText(label).width;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2 - 5, my - 9, tw + 10, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = edge.terrain === 'water' ? '#7dd3fc' : '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my);
        ctx.restore();
      }
    }

    // 4. Draw current explored candidate path (during animation)
    if (activeEvent && !isFinished && activeEvent.path.length > 1) {
      drawPathOverlay(
        ctx,
        activeEvent.path,
        nodeById,
        activeEvent.type === 'prune' ? '#f43f5e' : '#38bdf8',
        4.5,
        activeEvent.type === 'prune'
      );
    }

    // 5. Draw final optimal/best route clearly when animation finishes
    if (result && result.found && isFinished && result.optimalPath.length > 0) {
      drawPathOverlay(ctx, result.optimalPath, nodeById, '#facc15', 7, false, true);
    }

    // 6. Draw POI Nodes with distinct state styling
    const finalPathSet = new Set(isFinished && result?.found ? result.optimalPath : []);

    for (const node of scenario.nodes) {
      const x = node.x * CANVAS_W;
      const y = node.y * CANVAS_H;
      const isStart = node.id === scenario.startNodeId;
      const isActive = activeEvent?.nodeId === node.id && !isFinished;
      const isOnFinal = finalPathSet.has(node.id);
      const isExpanded = expandedNodes.has(node.id);
      const isFrontier = frontierNodes.has(node.id);
      const isPrunedOnly = prunedNodes.has(node.id) && !isExpanded && !isFrontier;
      const isHovered = hoveredNode?.id === node.id;

      // Outer state halo
      if (isActive) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.fillStyle =
          activeEvent?.type === 'prune'
            ? 'rgba(244, 63, 94, 0.35)'
            : 'rgba(56, 189, 248, 0.38)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = activeEvent?.type === 'prune' ? '#fb7185' : '#38bdf8';
        ctx.stroke();
        ctx.restore();
      } else if (isOnFinal) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fill();
        ctx.restore();
      } else if (isFrontier) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 23, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.restore();
      }

      // Aro rojo persistente si alguna rama hacia este POI fue podada (aunque ya esté expandido)
      if (prunedNodes.has(node.id) && !isActive && !isOnFinal) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 21, 0, Math.PI * 2);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.restore();
      }

      // Main POI circle
      const radius = isStart || isOnFinal ? 18 : 15;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);

      if (isOnFinal) {
        ctx.fillStyle = '#facc15';
      } else if (isStart) {
        ctx.fillStyle = '#22c55e';
      } else if (isExpanded) {
        ctx.fillStyle = '#f59e0b';
      } else if (isFrontier) {
        ctx.fillStyle = '#0284c7';
      } else if (isPrunedOnly) {
        ctx.fillStyle = '#be123c';
      } else {
        ctx.fillStyle = '#1e293b';
      }

      ctx.fill();
      ctx.lineWidth = isHovered ? 3.5 : 2.5;
      ctx.strokeStyle = isStart ? '#dcfce7' : isOnFinal ? '#fef9c3' : '#f8fafc';
      ctx.stroke();

      // Chest count inside circle
      ctx.fillStyle = isOnFinal || isStart || isExpanded ? '#0b1120' : '#f8fafc';
      ctx.font = '800 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(node.chests), x, y + 0.5);
      ctx.restore();

      // POI Name label
      ctx.save();
      ctx.font = '700 12px Inter, sans-serif';
      const nameText = isStart ? `★ ${node.name}` : node.name;
      const tw = ctx.measureText(nameText).width;
      const lx = x;
      const ly = y + radius + 14;
      ctx.fillStyle = 'rgba(11, 17, 32, 0.86)';
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2 - 6, ly - 9, tw + 12, 18, 5);
      ctx.fill();
      ctx.fillStyle = isOnFinal ? '#fef08a' : isStart ? '#86efac' : '#f1f5f9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nameText, lx, ly);
      ctx.restore();
    }

    // 7. Numbered sequence badges on final optimal route
    if (result && result.found && isFinished && result.optimalPath.length > 0) {
      result.optimalPath.forEach((id, idx) => {
        const node = nodeById.get(id);
        if (!node) return;
        const x = node.x * CANVAS_W + 16;
        const y = node.y * CANVAS_H - 16;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#facc15';
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.font = '800 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), x, y + 0.5);
        ctx.restore();
      });
    }
  }, [scenario, result, currentStepIdx, cleanImg, chestsImg, showChestsOverlay, showEdgeWeights, hoveredNode]);

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    return { x, y };
  };

  const findNodeAt = (x: number, y: number): POINode | null => {
    for (const node of scenario.nodes) {
      const dx = node.x * CANVAS_W - x;
      const dy = node.y * CANVAS_H - y;
      if (dx * dx + dy * dy <= 24 * 24) return node;
    }
    return null;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    setHoveredNode(findNodeAt(pt.x, pt.y));
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const hit = findNodeAt(pt.x, pt.y);
    if (hit) {
      onSelectStartNode(hit.id);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredNode(null)}
      onClick={handleClick}
      title={
        hoveredNode
          ? `${hoveredNode.name}: ${hoveredNode.chests} cofres (${hoveredNode.lootTime}s saqueo) — Clic para fijar como inicio`
          : 'Haz clic en cualquier POI para cambiar el punto de caída inicial'
      }
    />
  );
};

function drawPathOverlay(
  ctx: CanvasRenderingContext2D,
  path: string[],
  nodeById: Map<string, POINode>,
  color: string,
  lineWidth: number,
  dashed: boolean,
  withArrows = false
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([8, 6]);
  ctx.shadowColor = color;
  ctx.shadowBlur = withArrows ? 14 : 6;

  ctx.beginPath();
  for (let i = 0; i < path.length; i++) {
    const n = nodeById.get(path[i]);
    if (!n) continue;
    const x = n.x * CANVAS_W;
    const y = n.y * CANVAS_H;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  if (withArrows) {
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    for (let i = 0; i < path.length - 1; i++) {
      const u = nodeById.get(path[i]);
      const v = nodeById.get(path[i + 1]);
      if (!u || !v) continue;
      const x1 = u.x * CANVAS_W;
      const y1 = u.y * CANVAS_H;
      const x2 = v.x * CANVAS_W;
      const y2 = v.y * CANVAS_H;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const ax = x2 - Math.cos(angle) * 24;
      const ay = y2 - Math.sin(angle) * 24;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - Math.cos(angle - 0.45) * 14, ay - Math.sin(angle - 0.45) * 14);
      ctx.lineTo(ax - Math.cos(angle + 0.45) * 14, ay - Math.sin(angle + 0.45) * 14);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

