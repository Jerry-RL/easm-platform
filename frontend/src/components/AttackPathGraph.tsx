import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AttackPath, AttackPathGraph as GraphData } from "../types";

const RELATION_LABELS: Record<string, string> = {
  same_ip: "同 IP",
  c_segment: "C 段",
  resolves_to: "同域名",
  same_cert: "同证书",
};

const NODE_COLORS: Record<string, string> = {
  entry: "#3b82f6",
  target: "#ef4444",
  middle: "#64748b",
  center: "#8b5cf6",
};

const MIN_SCALE = 0.4;
const MAX_SCALE = 3;
const ZOOM_STEP = 0.15;

type LayoutNode = {
  id: string;
  identifier: string;
  ip?: string;
  port?: number;
  x: number;
  y: number;
  role: string;
  risks?: { assetId: string; severity: string; score?: number; title: string; cveId?: string }[];
};

interface AttackPathGraphProps {
  path: AttackPath;
  graph?: GraphData;
}

const buildInitialLayout = (
  path: AttackPath,
  graph: GraphData | undefined,
): { nodes: LayoutNode[]; edges: AttackPath["pathEdges"]; width: number; height: number } => {
  const rawNodes = graph?.nodes?.length
    ? graph.nodes
    : (path.pathNodes || []).map((n) =>
        typeof n === "string"
          ? { id: n, identifier: n }
          : { id: n.id, identifier: n.identifier || n.id, importance: n.importance },
      );

  const edges = graph?.edges?.length ? graph.edges : path.pathEdges || [];
  const width = Math.max(640, rawNodes.length * 160);
  const height = 320;
  const padding = 60;

  const nodes: LayoutNode[] = rawNodes.map((node, i) => ({
    id: node.id,
    identifier: node.identifier || node.id,
    ip: "ip" in node ? node.ip : undefined,
    port: "port" in node ? node.port : undefined,
    risks: "risks" in node ? node.risks : undefined,
    x: padding + (i * (width - padding * 2)) / Math.max(rawNodes.length - 1, 1),
    y: height / 2,
    role:
      node.id === path.entryAssetId
        ? "entry"
        : node.id === path.targetAssetId
          ? "target"
          : "middle",
  }));

  return { nodes, edges, width, height };
};

const AttackPathGraph = ({ path, graph }: AttackPathGraphProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const layoutKey = `${path.id}-${path.calculatedAt}`;
  const initial = useMemo(() => buildInitialLayout(path, graph), [path, graph, layoutKey]);

  const [nodes, setNodes] = useState<LayoutNode[]>(initial.nodes);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const dragRef = useRef<{
    type: "pan" | "node";
    nodeId?: string;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    nodeStartX?: number;
    nodeStartY?: number;
  } | null>(null);

  useEffect(() => {
    setNodes(initial.nodes);
    setTransform({ x: 0, y: 0, scale: 1 });
  }, [layoutKey, initial.nodes]);

  const posMap = useMemo(() => new Map(nodes.map((p) => [p.id, p])), [nodes]);

  const screenToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };

    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const svgPt = pt.matrixTransform(ctm.inverse());
    return { x: svgPt.x, y: svgPt.y };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = container.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;

      setTransform((prev) => {
        const delta = event.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
        const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale + delta));
        const ratio = nextScale / prev.scale;

        return {
          scale: nextScale,
          x: mouseX - (mouseX - prev.x) * ratio,
          y: mouseY - (mouseY - prev.y) * ratio,
        };
      });
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent, type: "pan" | "node", nodeId?: string) => {
      if (type === "node" && nodeId) {
        const node = posMap.get(nodeId);
        if (!node) return;

        dragRef.current = {
          type: "node",
          nodeId,
          startX: event.clientX,
          startY: event.clientY,
          originX: transform.x,
          originY: transform.y,
          nodeStartX: node.x,
          nodeStartY: node.y,
        };
        setDraggingNodeId(nodeId);
      } else {
        dragRef.current = {
          type: "pan",
          startX: event.clientX,
          startY: event.clientY,
          originX: transform.x,
          originY: transform.y,
        };
        setIsPanning(true);
      }

      (event.target as Element).setPointerCapture?.(event.pointerId);
    },
    [posMap, transform.x, transform.y],
  );

  const handlePanBackground = useCallback(
    (event: React.PointerEvent) => {
      handlePointerDown(event, "pan");
    },
    [handlePointerDown],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.type === "pan") {
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        setTransform((prev) => ({
          ...prev,
          x: drag.originX + dx,
          y: drag.originY + dy,
        }));
        return;
      }

      if (drag.type === "node" && drag.nodeId && drag.nodeStartX != null && drag.nodeStartY != null) {
        const startSvg = screenToSvg(drag.startX, drag.startY);
        const currentSvg = screenToSvg(event.clientX, event.clientY);
        const dx = currentSvg.x - startSvg.x;
        const dy = currentSvg.y - startSvg.y;

        setNodes((prev) =>
          prev.map((n) =>
            n.id === drag.nodeId
              ? { ...n, x: drag.nodeStartX! + dx, y: drag.nodeStartY! + dy }
              : n,
          ),
        );
      }
    },
    [screenToSvg],
  );

  const handlePointerUp = useCallback((event: React.PointerEvent) => {
    dragRef.current = null;
    setDraggingNodeId(null);
    setIsPanning(false);
    (event.target as Element).releasePointerCapture?.(event.pointerId);
  }, []);

  const handleZoomIn = () => {
    setTransform((prev) => ({
      ...prev,
      scale: Math.min(MAX_SCALE, prev.scale + ZOOM_STEP),
    }));
  };

  const handleZoomOut = () => {
    setTransform((prev) => ({
      ...prev,
      scale: Math.max(MIN_SCALE, prev.scale - ZOOM_STEP),
    }));
  };

  const handleReset = () => {
    setNodes(initial.nodes);
    setTransform({ x: 0, y: 0, scale: 1 });
  };

  const { edges, width, height } = initial;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <p className="text-xs text-slate-500">
          滚轮缩放 · 拖拽空白处平移 · 拖拽节点调整位置
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-600 hover:bg-slate-100"
            aria-label="缩小"
          >
            −
          </button>
          <span className="min-w-[3rem] text-center text-xs text-slate-500">
            {Math.round(transform.scale * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-600 hover:bg-slate-100"
            aria-label="放大"
          >
            +
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="ml-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
          >
            重置视图
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`relative h-[360px] overflow-hidden ${isPanning ? "cursor-grabbing" : "cursor-grab"}`}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            handlePointerDown(e, "pan");
          }
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        role="application"
        aria-label="攻击路径交互图谱"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="touch-none select-none"
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: "0 0",
          }}
          role="img"
          aria-label={`攻击路径 ${path.name || path.id}`}
        >
          <defs>
            <marker
              id={`arrowhead-${path.id}`}
              markerWidth="8"
              markerHeight="6"
              refX="8"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 8 3, 0 6" fill="#94a3b8" />
            </marker>
          </defs>

          <rect
            x={0}
            y={0}
            width={width}
            height={height}
            fill="transparent"
            onPointerDown={handlePanBackground}
          />

          {edges.map((edge, i) => {
            const source = posMap.get(edge.source);
            const target = posMap.get(edge.target);
            if (!source || !target) return null;

            const midX = (source.x + target.x) / 2;
            const midY = Math.min(source.y, target.y) - 30;

            return (
              <g key={`edge-${i}`}>
                <line
                  x1={source.x}
                  y1={source.y}
                  x2={target.x}
                  y2={target.y}
                  stroke="#94a3b8"
                  strokeWidth="2"
                  markerEnd={`url(#arrowhead-${path.id})`}
                />
                <text
                  x={midX}
                  y={midY}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
                  style={{ pointerEvents: "none" }}
                >
                  {RELATION_LABELS[edge.relationType] || edge.relationType}
                </text>
              </g>
            );
          })}

          {nodes.map((node) => {
              const color = NODE_COLORS[node.role] || NODE_COLORS.middle;
              const label = (node.identifier || node.id).slice(0, 24);
              const riskCount = node.risks?.length || 0;
              const isDragging = draggingNodeId === node.id;

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  style={{ cursor: isDragging ? "grabbing" : "grab" }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handlePointerDown(e, "node", node.id);
                  }}
                >
                  <circle r="22" fill={color} opacity="0.15" />
                  <circle r="14" fill={color} stroke={isDragging ? "#1e293b" : "none"} strokeWidth="2" />
                  <text
                    y={36}
                    textAnchor="middle"
                    className="fill-slate-700 text-[11px] font-medium"
                    style={{ pointerEvents: "none" }}
                  >
                    {label}
                  </text>
                  {node.ip && (
                    <text
                      y={50}
                      textAnchor="middle"
                      className="fill-slate-400 text-[9px]"
                      style={{ pointerEvents: "none" }}
                    >
                      {node.ip}
                      {node.port ? `:${node.port}` : ""}
                    </text>
                  )}
                  {riskCount > 0 && (
                    <g style={{ pointerEvents: "none" }}>
                      <circle cx={18} cy={-14} r="8" fill="#ef4444" />
                      <text
                        x={18}
                        y={-11}
                        textAnchor="middle"
                        className="fill-white text-[9px] font-bold"
                      >
                        {riskCount}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
        </svg>
      </div>

      <div className="flex flex-wrap gap-4 px-4 py-3 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-full bg-blue-500" /> 入口资产
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-full bg-red-500" /> 目标资产
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-full bg-slate-500" /> 中间节点
        </span>
        {path.riskScore != null && (
          <span className="ml-auto font-medium text-red-600">
            路径风险评分: {path.riskScore}
          </span>
        )}
      </div>
    </div>
  );
};

export default AttackPathGraph;
