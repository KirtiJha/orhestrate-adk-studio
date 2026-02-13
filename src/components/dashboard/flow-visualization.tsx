'use client';

/**
 * Flow Visualization Component
 * 
 * Renders an agentic workflow (flow) as a directed acyclic graph (DAG).
 * Nodes are arranged in layers using topological sorting, and edges
 * are drawn between them. Fully SVG-based, no external dependencies.
 */

import { useMemo, useState, useRef, useCallback, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { FlowModel, FlowNode, FlowEdge } from '@/types/orchestrate';

// Visual config
const NODE_WIDTH = 200;
const NODE_HEIGHT = 56;
const HORIZONTAL_GAP = 60;
const VERTICAL_GAP = 36;
const PADDING = 40;

// Distinct node styling by kind — colors chosen for dark mode visibility
const nodeStyles: Record<string, { bg: string; bgHover: string; border: string; icon: string; label: string; textColor: string }> = {
  start:      { bg: 'rgba(34,197,94,0.15)',  bgHover: 'rgba(34,197,94,0.25)',  border: '#4ade80', icon: '▶', label: 'Start',     textColor: '#86efac' },
  end:        { bg: 'rgba(239,68,68,0.15)',  bgHover: 'rgba(239,68,68,0.25)',  border: '#f87171', icon: '■', label: 'End',       textColor: '#fca5a5' },
  tool:       { bg: 'rgba(59,130,246,0.15)', bgHover: 'rgba(59,130,246,0.25)', border: '#60a5fa', icon: '🔧', label: 'Tool',    textColor: '#93c5fd' },
  agent:      { bg: 'rgba(139,92,246,0.15)', bgHover: 'rgba(139,92,246,0.25)', border: '#a78bfa', icon: '🤖', label: 'Agent',   textColor: '#c4b5fd' },
  branch:     { bg: 'rgba(245,158,11,0.15)', bgHover: 'rgba(245,158,11,0.25)', border: '#fbbf24', icon: '◇', label: 'Branch',   textColor: '#fde68a' },
  foreach:    { bg: 'rgba(6,182,212,0.15)',  bgHover: 'rgba(6,182,212,0.25)',  border: '#22d3ee', icon: '↻', label: 'ForEach',  textColor: '#67e8f9' },
  loop:       { bg: 'rgba(6,182,212,0.15)',  bgHover: 'rgba(6,182,212,0.25)',  border: '#22d3ee', icon: '↺', label: 'Loop',     textColor: '#67e8f9' },
  prompt:     { bg: 'rgba(236,72,153,0.15)', bgHover: 'rgba(236,72,153,0.25)', border: '#f472b6', icon: '💬', label: 'Prompt',  textColor: '#f9a8d4' },
  script:     { bg: 'rgba(100,116,139,0.15)',bgHover: 'rgba(100,116,139,0.25)',border: '#94a3b8', icon: '📜', label: 'Script',  textColor: '#cbd5e1' },
  docproc:    { bg: 'rgba(132,204,22,0.15)', bgHover: 'rgba(132,204,22,0.25)', border: '#a3e635', icon: '📄', label: 'Doc Proc',textColor: '#bef264' },
  decisions:  { bg: 'rgba(245,158,11,0.15)', bgHover: 'rgba(245,158,11,0.25)', border: '#fbbf24', icon: '🔀', label: 'Decision',textColor: '#fde68a' },
  user:       { bg: 'rgba(20,184,166,0.15)', bgHover: 'rgba(20,184,166,0.25)', border: '#2dd4bf', icon: '👤', label: 'User',    textColor: '#5eead4' },
  userflow:   { bg: 'rgba(20,184,166,0.15)', bgHover: 'rgba(20,184,166,0.25)', border: '#2dd4bf', icon: '👤', label: 'User Flow',textColor: '#5eead4' },
  user_flow:  { bg: 'rgba(20,184,166,0.15)', bgHover: 'rgba(20,184,166,0.25)', border: '#2dd4bf', icon: '👤', label: 'User Flow',textColor: '#5eead4' },
  timer:      { bg: 'rgba(168,85,247,0.15)', bgHover: 'rgba(168,85,247,0.25)', border: '#c084fc', icon: '⏱', label: 'Timer',   textColor: '#d8b4fe' },
};

const defaultStyle = { bg: 'rgba(100,116,139,0.15)', bgHover: 'rgba(100,116,139,0.25)', border: '#94a3b8', icon: '●', label: 'Node', textColor: '#cbd5e1' };

interface LayoutNode {
  id: string;
  node: FlowNode;
  x: number;
  y: number;
  layer: number;
}

/**
 * Topological sort to assign layers
 */
function assignLayers(
  nodeIds: string[],
  edges: FlowEdge[]
): Map<string, number> {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adj.set(id, []);
  }

  for (const edge of edges) {
    if (adj.has(edge.start) && inDegree.has(edge.end)) {
      adj.get(edge.start)!.push(edge.end);
      inDegree.set(edge.end, (inDegree.get(edge.end) || 0) + 1);
    }
  }

  // BFS-based layer assignment
  const layers = new Map<string, number>();
  const queue: string[] = [];

  for (const [id, deg] of inDegree) {
    if (deg === 0) {
      queue.push(id);
      layers.set(id, 0);
    }
  }

  let idx = 0;
  while (idx < queue.length) {
    const current = queue[idx++];
    const currentLayer = layers.get(current) || 0;

    for (const next of adj.get(current) || []) {
      const newLayer = currentLayer + 1;
      const existingLayer = layers.get(next);
      if (existingLayer === undefined || newLayer > existingLayer) {
        layers.set(next, newLayer);
      }

      inDegree.set(next, (inDegree.get(next) || 0) - 1);
      if (inDegree.get(next) === 0) {
        queue.push(next);
      }
    }
  }

  // Handle any nodes not reached (cycles or disconnected)
  for (const id of nodeIds) {
    if (!layers.has(id)) {
      layers.set(id, 0);
    }
  }

  return layers;
}

/**
 * Layout nodes in layers
 */
function layoutNodes(model: FlowModel): { nodes: LayoutNode[]; width: number; height: number } {
  const nodeIds = Object.keys(model.nodes);
  if (nodeIds.length === 0) return { nodes: [], width: 0, height: 0 };

  const layers = assignLayers(nodeIds, model.edges);

  // Group by layer
  const layerGroups = new Map<number, string[]>();
  for (const [id, layer] of layers) {
    if (!layerGroups.has(layer)) layerGroups.set(layer, []);
    layerGroups.get(layer)!.push(id);
  }

  const maxLayer = Math.max(...layers.values());
  const layoutNodes: LayoutNode[] = [];

  // Calculate max nodes per layer for height
  let maxNodesInLayer = 0;
  for (const [, group] of layerGroups) {
    maxNodesInLayer = Math.max(maxNodesInLayer, group.length);
  }

  for (let layer = 0; layer <= maxLayer; layer++) {
    const group = layerGroups.get(layer) || [];
    const totalHeight = group.length * NODE_HEIGHT + (group.length - 1) * VERTICAL_GAP;
    const startY = (maxNodesInLayer * (NODE_HEIGHT + VERTICAL_GAP) - VERTICAL_GAP - totalHeight) / 2;

    group.forEach((id, index) => {
      layoutNodes.push({
        id,
        node: model.nodes[id],
        x: PADDING + layer * (NODE_WIDTH + HORIZONTAL_GAP),
        y: PADDING + startY + index * (NODE_HEIGHT + VERTICAL_GAP),
        layer,
      });
    });
  }

  const width = PADDING * 2 + (maxLayer + 1) * NODE_WIDTH + maxLayer * HORIZONTAL_GAP;
  const height = PADDING * 2 + maxNodesInLayer * NODE_HEIGHT + (maxNodesInLayer - 1) * VERTICAL_GAP;

  return { nodes: layoutNodes, width: Math.max(width, 400), height: Math.max(height, 200) };
}

/**
 * Get node display name
 */
function getNodeLabel(id: string, node: FlowNode): string {
  if (node.spec?.display_name) return node.spec.display_name;
  if (node.spec?.name && node.spec.name !== '__start__' && node.spec.name !== '__end__') {
    return node.spec.name;
  }
  if (id === '__start__') return 'Start';
  if (id === '__end__') return 'End';
  return id.replace(/_/g, ' ');
}

/**
 * Get connection points accounting for node shape.
 * Start/End nodes have pill (capsule) shapes, so we offset connection points.
 */
function getNodeRightAnchor(x: number, y: number, kind: string): { x: number; y: number } {
  const cy = y + NODE_HEIGHT / 2;
  if (kind === 'start' || kind === 'end') {
    // Pill shape — right anchor is slightly inset from the curve
    return { x: x + NODE_WIDTH - 4, y: cy };
  }
  return { x: x + NODE_WIDTH, y: cy };
}

function getNodeLeftAnchor(x: number, y: number, kind: string): { x: number; y: number } {
  const cy = y + NODE_HEIGHT / 2;
  if (kind === 'start' || kind === 'end') {
    return { x: x + 4, y: cy };
  }
  return { x: x, y: cy };
}

interface FlowVisualizationProps {
  model: FlowModel;
  className?: string;
}

const ZOOM_STEP = 0.15;
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2.0;

// Light/dark theme color palettes for SVG rendering
const themeColors = {
  dark: {
    gridStroke: 'rgba(255,255,255,0.03)',
    arrowFill: '#6b7280',
    arrowActiveFill: '#93c5fd',
    edgeStroke: '#4b5563',
    edgeActiveStroke: '#93c5fd',
    edgeLabelBg: '#1f2937',
    edgeLabelBorder: '#374151',
    edgeLabelText: '#d1d5db',
    nodeText: '#f3f4f6',
  },
  light: {
    gridStroke: 'rgba(0,0,0,0.05)',
    arrowFill: '#6b7280',
    arrowActiveFill: '#3b82f6',
    edgeStroke: '#9ca3af',
    edgeActiveStroke: '#3b82f6',
    edgeLabelBg: '#f3f4f6',
    edgeLabelBorder: '#d1d5db',
    edgeLabelText: '#374151',
    nodeText: '#1f2937',
  },
};

export function FlowVisualization({ model, className }: FlowVisualizationProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const colors = isDark ? themeColors.dark : themeColors.light;
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  const { nodes: layoutData, width, height } = useMemo(
    () => layoutNodes(model),
    [model]
  );

  // Build a position lookup for edges (includes kind for anchor calculations)
  const positionMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number; kind: string }>();
    for (const ln of layoutData) {
      map.set(ln.id, { x: ln.x, y: ln.y, kind: ln.node.spec?.kind || 'tool' });
    }
    return map;
  }, [layoutData]);

  // Drag-to-pan handlers (pointer events are more reliable in nested scroll containers)
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    isDragging.current = true;
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
    };
    container.setPointerCapture(e.pointerId);
    container.style.cursor = 'grabbing';
    e.preventDefault();
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current) return;
    const container = containerRef.current;
    if (!container) return;

    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    container.scrollLeft = dragStart.current.scrollLeft - dx;
    container.scrollTop = dragStart.current.scrollTop - dy;
    e.preventDefault();
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = false;
    const container = containerRef.current;
    if (!container) return;

    if (container.hasPointerCapture(e.pointerId)) {
      container.releasePointerCapture(e.pointerId);
    }
    container.style.cursor = 'grab';
  }, []);

  // Wheel handler: allow natural scroll on both axes; only map deltaY→X when Y doesn't overflow
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    const canScrollX = container.scrollWidth > container.clientWidth;
    const canScrollY = container.scrollHeight > container.clientHeight;

    if (canScrollY) {
      // Both axes may overflow — let native scroll handle it; also apply deltaX
      if (Math.abs(e.deltaX) > 0 && canScrollX) {
        container.scrollLeft += e.deltaX;
      }
      // Don't preventDefault — let vertical scroll work naturally
      return;
    }

    // Only horizontal overflow — map deltaY to horizontal pan
    if (canScrollX) {
      const delta = Math.abs(e.deltaX) > 0 ? e.deltaX : e.deltaY;
      if (delta !== 0) {
        container.scrollLeft += delta;
        e.preventDefault();
      }
    }
  }, []);

  const panBy = useCallback((dx: number, dy: number) => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollBy({
      left: dx,
      top: dy,
      behavior: 'smooth',
    });
  }, []);

  const zoomIn = useCallback(() => setZoom(z => Math.min(z + ZOOM_STEP, ZOOM_MAX)), []);
  const zoomOut = useCallback(() => setZoom(z => Math.max(z - ZOOM_STEP, ZOOM_MIN)), []);
  const zoomFit = useCallback(() => {
    const container = containerRef.current;
    if (!container) { setZoom(1); return; }
    const fitX = container.clientWidth / width;
    const fitY = container.clientHeight / height;
    const fit = Math.min(fitX, fitY, 1); // don't exceed 1x
    setZoom(Math.max(Math.round(fit * 100) / 100, ZOOM_MIN));
  }, [width, height]);

  // Auto-fit on first render when diagram overflows
  const hasAutoFit = useRef(false);
  useEffect(() => {
    if (hasAutoFit.current) return;
    hasAutoFit.current = true;
    // Small delay to let the container mount & size
    const timer = setTimeout(() => {
      const container = containerRef.current;
      if (!container) return;
      if (width > container.clientWidth || height > container.clientHeight) {
        zoomFit();
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [width, height, zoomFit]);

  if (!model || !model.nodes || Object.keys(model.nodes).length === 0) {
    return (
      <div className={cn('flex items-center justify-center p-8 text-muted-foreground', className)}>
        <p>No flow model available</p>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className={cn('flex flex-col', className)}>
        {/* Controls toolbar — pan + zoom */}
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground shrink-0">
          <span>Scroll, drag, or use controls to pan</span>
          <div className="flex items-center gap-1">
            {/* Zoom controls */}
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= ZOOM_MIN}
              className="h-6 w-6 rounded border border-border bg-background/70 text-xs text-foreground hover:bg-background disabled:opacity-30"
              aria-label="Zoom out"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              onClick={zoomFit}
              className="h-auto px-1.5 py-0.5 rounded border border-border bg-background/70 text-[10px] font-medium text-foreground hover:bg-background tabular-nums"
              aria-label="Reset zoom"
              title="Fit to view"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= ZOOM_MAX}
              className="h-6 w-6 rounded border border-border bg-background/70 text-xs text-foreground hover:bg-background disabled:opacity-30"
              aria-label="Zoom in"
              title="Zoom in"
            >
              +
            </button>

            <span className="w-px h-4 bg-border mx-0.5" />

            {/* Pan controls */}
            <button
              type="button"
              onClick={() => panBy(0, -120)}
              className="h-6 w-6 rounded border border-border bg-background/70 text-xs text-foreground hover:bg-background"
              aria-label="Pan up"
              title="Pan up"
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => panBy(-180, 0)}
              className="h-6 w-6 rounded border border-border bg-background/70 text-xs text-foreground hover:bg-background"
              aria-label="Pan left"
              title="Pan left"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => panBy(180, 0)}
              className="h-6 w-6 rounded border border-border bg-background/70 text-xs text-foreground hover:bg-background"
              aria-label="Pan right"
              title="Pan right"
            >
              →
            </button>
            <button
              type="button"
              onClick={() => panBy(0, 120)}
              className="h-6 w-6 rounded border border-border bg-background/70 text-xs text-foreground hover:bg-background"
              aria-label="Pan down"
              title="Pan down"
            >
              ↓
            </button>
          </div>
        </div>
        <div
          ref={containerRef}
          className="flex-1 min-h-0 rounded-lg border border-border bg-[#f8f9fa] dark:bg-[#0d1117] overflow-auto select-none cursor-grab"
          style={{ touchAction: 'none' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
        >
        {/* Centering wrapper — at least as large as the container so SVG sits in the middle */}
        <div className="min-w-full min-h-full flex items-center justify-center">
        <svg
          width={width * zoom}
          height={height * zoom}
          viewBox={`0 0 ${width} ${height}`}
          style={{ minWidth: width * zoom, minHeight: height * zoom, flexShrink: 0 }}
        >
          <defs>
            {/* Subtle grid pattern for background */}
            <pattern id="flow-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke={colors.gridStroke} strokeWidth="0.5" />
            </pattern>
            {/* Edge arrowhead — normal */}
            <marker
              id="arrowhead"
              markerWidth="12"
              markerHeight="8"
              refX="10"
              refY="4"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M 0 0 L 12 4 L 0 8 L 3 4 Z" fill={colors.arrowFill} />
            </marker>
            {/* Edge arrowhead — hover */}
            <marker
              id="arrowhead-active"
              markerWidth="12"
              markerHeight="8"
              refX="10"
              refY="4"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M 0 0 L 12 4 L 0 8 L 3 4 Z" fill={colors.arrowActiveFill} />
            </marker>
            {/* Glow filter for hovered nodes */}
            <filter id="node-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Background grid */}
          <rect width={width} height={height} fill="url(#flow-grid)" />

          {/* Edges */}
          {model.edges.map((edge, i) => {
            const fromData = positionMap.get(edge.start);
            const toData = positionMap.get(edge.end);
            if (!fromData || !toData) return null;

            const src = getNodeRightAnchor(fromData.x, fromData.y, fromData.kind);
            const dst = getNodeLeftAnchor(toData.x, toData.y, toData.kind);

            const isActive = hoveredNode === edge.start || hoveredNode === edge.end;
            const dx = dst.x - src.x;

            let path: string;
            if (dx > 20) {
              // Forward edge — smooth cubic bezier
              const cpX = Math.min(dx * 0.45, HORIZONTAL_GAP * 0.7);
              path = `M ${src.x} ${src.y} C ${src.x + cpX} ${src.y}, ${dst.x - cpX} ${dst.y}, ${dst.x} ${dst.y}`;
            } else {
              // Back edge — loop around
              const loopH = 40;
              path = `M ${src.x} ${src.y} C ${src.x + 40} ${src.y - loopH}, ${dst.x - 40} ${dst.y - loopH}, ${dst.x} ${dst.y}`;
            }

            // Edge label
            const midX = (src.x + dst.x) / 2;
            const midY = (src.y + dst.y) / 2 - 8;
            const edgeLabel = edge.condition;

            return (
              <g key={`edge-${i}`}>
                {/* Wider invisible hit area for hover */}
                <path
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="12"
                />
                {/* Visible edge line */}
                <path
                  d={path}
                  fill="none"
                  stroke={isActive ? colors.edgeActiveStroke : colors.edgeStroke}
                  strokeWidth={isActive ? 2.5 : 1.8}
                  strokeLinecap="round"
                  markerEnd={isActive ? 'url(#arrowhead-active)' : 'url(#arrowhead)'}
                  style={{ transition: 'stroke 0.2s, stroke-width 0.2s' }}
                />
                {/* Edge label */}
                {edgeLabel && (
                  <>
                    <rect
                      x={midX - Math.min(edgeLabel.length * 3.5, 50)}
                      y={midY - 8}
                      width={Math.min(edgeLabel.length * 7, 100)}
                      height={16}
                      rx={4}
                      fill={colors.edgeLabelBg}
                      stroke={colors.edgeLabelBorder}
                      strokeWidth="0.5"
                    />
                    <text
                      x={midX}
                      y={midY + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={colors.edgeLabelText}
                      fontSize="10"
                      fontFamily="'Inter', system-ui, sans-serif"
                    >
                      {edgeLabel.length > 14 ? edgeLabel.substring(0, 13) + '…' : edgeLabel}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {layoutData.map((ln) => {
            const kind = ln.node.spec?.kind || 'tool';
            const style = nodeStyles[kind] || defaultStyle;
            const label = getNodeLabel(ln.id, ln.node);
            const isHovered = hoveredNode === ln.id;
            const isStartEnd = kind === 'start' || kind === 'end';
            const rx = isStartEnd ? NODE_HEIGHT / 2 : 8;

            return (
              <Tooltip key={ln.id}>
                <TooltipTrigger asChild>
                  <g
                    onMouseEnter={() => setHoveredNode(ln.id)}
                    onMouseLeave={() => setHoveredNode(null)}
                    className="cursor-pointer"
                    filter={isHovered ? 'url(#node-glow)' : undefined}
                  >
                    {/* Node shape */}
                    <rect
                      x={ln.x}
                      y={ln.y}
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={rx}
                      ry={rx}
                      fill={isHovered ? style.bgHover : style.bg}
                      stroke={style.border}
                      strokeWidth={isHovered ? 2 : 1.2}
                      style={{ transition: 'fill 0.2s, stroke-width 0.2s' }}
                    />

                    {/* Left accent bar for non-pill nodes */}
                    {!isStartEnd && (
                      <rect
                        x={ln.x}
                        y={ln.y}
                        width={4}
                        height={NODE_HEIGHT}
                        rx={2}
                        fill={style.border}
                        opacity={0.8}
                      />
                    )}

                    {/* Icon */}
                    <text
                      x={isStartEnd ? ln.x + NODE_WIDTH / 2 - (label.length > 10 ? 52 : 40) : ln.x + 18}
                      y={ln.y + NODE_HEIGHT / 2 + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="15"
                      fill={style.textColor}
                    >
                      {style.icon}
                    </text>

                    {/* Primary label */}
                    <text
                      x={isStartEnd ? ln.x + NODE_WIDTH / 2 : ln.x + 34}
                      y={ln.y + NODE_HEIGHT / 2 - 7}
                      textAnchor={isStartEnd ? 'middle' : 'start'}
                      dominantBaseline="middle"
                      fill={colors.nodeText}
                      fontSize="13"
                      fontWeight="600"
                      fontFamily="'Inter', system-ui, sans-serif"
                    >
                      {label.length > 22 ? label.substring(0, 21) + '…' : label}
                    </text>

                    {/* Kind sublabel */}
                    <text
                      x={isStartEnd ? ln.x + NODE_WIDTH / 2 : ln.x + 34}
                      y={ln.y + NODE_HEIGHT / 2 + 10}
                      textAnchor={isStartEnd ? 'middle' : 'start'}
                      dominantBaseline="middle"
                      fill={style.textColor}
                      fontSize="10"
                      fontWeight="400"
                      fontFamily="'Inter', system-ui, sans-serif"
                      opacity={0.8}
                    >
                      {style.label}
                    </text>
                  </g>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs">
                  <div className="space-y-1">
                    <p className="font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">Kind: {kind}</p>
                    {ln.node.spec?.tool && (
                      <p className="text-xs text-muted-foreground">Tool: {ln.node.spec.tool}</p>
                    )}
                    {ln.node.spec?.agent && (
                      <p className="text-xs text-muted-foreground">Agent: {ln.node.spec.agent}</p>
                    )}
                    {ln.node.spec?.description && (
                      <p className="text-xs text-muted-foreground">{ln.node.spec.description}</p>
                    )}
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </svg>
      </div>
      </div>
      </div>
    </TooltipProvider>
  );
}

/**
 * Flow Stats Summary Bar
 */
export function FlowStatsSummary({ model }: { model: FlowModel }) {
  const stats = useMemo(() => {
    const kinds = new Map<string, number>();
    for (const node of Object.values(model.nodes)) {
      const kind = node.spec?.kind || 'unknown';
      kinds.set(kind, (kinds.get(kind) || 0) + 1);
    }
    return {
      totalNodes: Object.keys(model.nodes).length,
      totalEdges: model.edges.length,
      kinds,
    };
  }, [model]);

  return (
    <div className="flex flex-wrap gap-2">
      <Badge variant="outline" className="text-xs">
        {stats.totalNodes} nodes
      </Badge>
      <Badge variant="outline" className="text-xs">
        {stats.totalEdges} edges
      </Badge>
      {Array.from(stats.kinds.entries())
        .filter(([kind]) => kind !== 'start' && kind !== 'end')
        .map(([kind, count]) => {
          const style = nodeStyles[kind] || defaultStyle;
          return (
            <Badge
              key={kind}
              variant="secondary"
              className="text-xs"
              style={{ borderColor: style.border, borderWidth: 1 }}
            >
              {style.icon} {count} {style.label}
            </Badge>
          );
        })}
    </div>
  );
}
