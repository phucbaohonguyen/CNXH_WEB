import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Compass,
  Layers,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import type { GraphEdge, GraphNode, GraphNodeType } from '../types/study';
import { graphData } from '../utils/data';
import { matchesVietnamese } from '../utils/vietnamese';

interface ConceptMapPageProps {
  params: Record<string, string>;
  onNavigate: (hash: string) => void;
}

const COMMUNITY_PALETTE = [
  '#4f46e5', // indigo
  '#0284c7', // sky
  '#059669', // emerald
  '#d97706', // amber
  '#dc2626', // rose/red
  '#7c3aed', // violet
  '#0d9488', // teal
  '#db2777', // pink
];

const NODE_TYPE_LABELS: Record<GraphNodeType, string> = {
  chapter: 'Chương học',
  pillar: 'Trụ cột kiến thức',
  concept: 'Khái niệm lõi',
  milestone: 'Mốc lịch sử',
  practice: 'Thực tiễn VN',
};

interface PositionedNode {
  node: GraphNode;
  x: number;
  y: number;
  r: number;
  color: string;
}

export function ConceptMapPage({ params, onNavigate }: ConceptMapPageProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const [selectedChapter, setSelectedChapter] = useState<string>(
    params.chapter ?? 'all'
  );
  const [selectedCommunity, setSelectedCommunity] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showInferred, setShowInferred] = useState(true);
  const [highlightCrossChapter, setHighlightCrossChapter] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    params.node ?? null
  );
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    if (params.node) {
      setSelectedNodeId(params.node);
    }
  }, [params.node]);

  const chapterList = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of graphData.nodes) {
      if (!map.has(n.chapterId)) {
        map.set(n.chapterId, n.chapterNumber);
      }
    }
    return Array.from(map.entries())
      .map(([chapterId, chapterNumber]) => ({ chapterId, chapterNumber }))
      .sort((a, b) => a.chapterNumber - b.chapterNumber);
  }, []);

  const visibleNodes = useMemo(() => {
    return graphData.nodes.filter((n) => {
      if (selectedChapter !== 'all' && n.chapterId !== selectedChapter) {
        return false;
      }
      if (
        selectedCommunity !== 'all' &&
        String(n.communityId) !== selectedCommunity
      ) {
        return false;
      }
      return true;
    });
  }, [selectedChapter, selectedCommunity]);

  const visibleNodeIds = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const visibleEdges = useMemo(() => {
    return graphData.edges.filter((e) => {
      if (!visibleNodeIds.has(e.source) || !visibleNodeIds.has(e.target)) {
        return false;
      }
      if (!showInferred && e.confidence === 'INFERRED') {
        return false;
      }
      return true;
    });
  }, [visibleNodeIds, showInferred]);

  // Layout deterministic cluster layout inside 1200x820 SVG viewBox
  const layout = useMemo(() => {
    const clusters = new Map<number, GraphNode[]>();
    for (const node of visibleNodes) {
      const key = node.communityId ?? node.chapterNumber;
      const list = clusters.get(key) ?? [];
      list.push(node);
      clusters.set(key, list);
    }

    const clusterKeys = Array.from(clusters.keys()).sort((a, b) => a - b);
    const totalClusters = Math.max(1, clusterKeys.length);
    const centerX = 600;
    const centerY = 410;
    const clusterOrbitX = totalClusters === 1 ? 0 : Math.min(390, 170 + totalClusters * 26);
    const clusterOrbitY = totalClusters === 1 ? 0 : Math.min(250, 120 + totalClusters * 18);

    const positioned = new Map<string, PositionedNode>();

    clusterKeys.forEach((ck, cIdx) => {
      const nodes = [...(clusters.get(ck) ?? [])].sort(
        (a, b) => b.importance - a.importance
      );
      const angle = (cIdx / totalClusters) * Math.PI * 2 - Math.PI / 2;
      const cx =
        totalClusters === 1 ? centerX : centerX + Math.cos(angle) * clusterOrbitX;
      const cy =
        totalClusters === 1 ? centerY : centerY + Math.sin(angle) * clusterOrbitY;

      const color = COMMUNITY_PALETTE[Math.abs(ck) % COMMUNITY_PALETTE.length];

      nodes.forEach((node, idx) => {
        const radiusBase =
          node.type === 'chapter'
            ? 22
            : node.type === 'pillar'
              ? 16
              : node.type === 'milestone'
                ? 13
                : 11;
        const r = Math.min(26, Math.max(9, radiusBase + (node.importance - 3) * 1.2));

        if (idx === 0) {
          positioned.set(node.id, { node, x: cx, y: cy, r, color });
          return;
        }

        const ring = idx <= 6 ? 1 : idx <= 16 ? 2 : 3;
        const ringCap = ring === 1 ? 6 : ring === 2 ? 10 : Math.max(12, nodes.length - 16);
        const posInRing = ring === 1 ? idx - 1 : ring === 2 ? idx - 7 : idx - 17;
        const dist = ring === 1 ? 82 : ring === 2 ? 145 : 205;
        const nodeAngle = (posInRing / Math.min(ringCap, nodes.length)) * Math.PI * 2 + ring * 0.4;

        positioned.set(node.id, {
          node,
          x: cx + Math.cos(nodeAngle) * dist,
          y: cy + Math.sin(nodeAngle) * dist,
          r,
          color,
        });
      });
    });

    return positioned;
  }, [visibleNodes]);

  const activeNode = useMemo(() => {
    if (selectedNodeId && visibleNodeIds.has(selectedNodeId)) {
      return visibleNodes.find((n) => n.id === selectedNodeId) ?? null;
    }
    return visibleNodes[0] ?? null;
  }, [selectedNodeId, visibleNodeIds, visibleNodes]);

  const activeConnections = useMemo(() => {
    if (!activeNode) return [];
    const conns: { edge: GraphEdge; neighbor: GraphNode; direction: 'out' | 'in' }[] = [];
    for (const edge of visibleEdges) {
      if (edge.source === activeNode.id) {
        const target = layout.get(edge.target)?.node;
        if (target) conns.push({ edge, neighbor: target, direction: 'out' });
      } else if (edge.target === activeNode.id) {
        const src = layout.get(edge.source)?.node;
        if (src) conns.push({ edge, neighbor: src, direction: 'in' });
      }
    }
    return conns;
  }, [activeNode, visibleEdges, layout]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return visibleNodes
      .filter((n) => matchesVietnamese(`${n.label} ${n.summary}`, q))
      .slice(0, 8);
  }, [visibleNodes, searchQuery]);

  const matchedIds = useMemo(() => {
    if (!searchQuery.trim()) return new Set<string>();
    return new Set(
      visibleNodes
        .filter((n) => matchesVietnamese(`${n.label} ${n.summary}`, searchQuery))
        .map((n) => n.id)
    );
  }, [visibleNodes, searchQuery]);

  const focusOnNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    const pos = layout.get(nodeId);
    if (pos) {
      const targetZoom = Math.max(zoom, 1.35);
      setZoom(targetZoom);
      setPan({
        x: (600 - pos.x) * targetZoom,
        y: (410 - pos.y) * targetZoom,
      });
    }
  };

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-node-hit="true"]')) return;
    setDragging({
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setPan({
      x: dragging.originX + (e.clientX - dragging.startX),
      y: dragging.originY + (e.clientY - dragging.startY),
    });
  };

  const handlePointerUp = () => {
    setDragging(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.14 : -0.14;
    setZoom((prev) => Math.min(2.8, Math.max(0.55, Number((prev + delta).toFixed(2)))));
  };

  if (graphData.nodes.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <EmptyState
          icon={Compass}
          title="Chưa có dữ liệu sơ đồ kiến thức"
          description="Hệ thống đang chờ đồ thị kiến thức từ src/data/graph.json."
          actionLabel="Quay về Tổng quan"
          onAction={() => onNavigate('#/')}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Bản đồ tri thức liên chương</span>
            </div>
            <h1 className="mt-1 font-serif text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Sơ đồ kiến thức tổng thể CNXHKH
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              {visibleNodes.length} khái niệm
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              {visibleEdges.length} liên kết
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          {/* Search node */}
          <div className="relative min-w-0 md:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm khái niệm trên sơ đồ (không cần dấu)..."
              aria-label="Tìm khái niệm trên sơ đồ"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
            />
            {searchMatches.length > 0 && (
              <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                {searchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      focusOnNode(m.id);
                      setSearchQuery('');
                    }}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-950/60"
                  >
                    <span className="line-clamp-1">{m.label}</span>
                    <span className="ml-2 shrink-0 text-[10px] text-slate-500">
                      Ch.{m.chapterNumber}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            aria-label="Lọc sơ đồ theo chương"
            className="w-full min-w-0 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả các chương</option>
            {chapterList.map((ch) => (
              <option key={ch.chapterId} value={ch.chapterId}>
                Chương {ch.chapterNumber}
              </option>
            ))}
          </select>

          <select
            value={selectedCommunity}
            onChange={(e) => setSelectedCommunity(e.target.value)}
            aria-label="Lọc theo cụm chủ đề"
            className="w-full min-w-0 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả cụm chủ đề</option>
            {graphData.communities.map((comm) => (
              <option key={comm.id} value={String(comm.id)}>
                {comm.label} ({comm.nodeCount})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showInferred}
                onChange={(e) => setShowInferred(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Hiển thị liên kết suy luận (nét đứt)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={highlightCrossChapter}
                onChange={(e) => setHighlightCrossChapter(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Làm nổi bật liên kết liên chương</span>
            </label>
          </div>
          <span className="text-slate-500 dark:text-slate-400">
            Kéo để di chuyển • Cuộn chuột hoặc dùng nút +/- để thu phóng
          </span>
        </div>
      </section>

      {/* Canvas + Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* SVG Canvas */}
        <div className="relative min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8 dark:border-slate-800 dark:bg-slate-950">
          {/* Zoom controls */}
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/90 p-1 shadow-sm backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/90">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.2).toFixed(2))))}
              aria-label="Thu nhỏ sơ đồ"
              className="cursor-pointer rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-11 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.2).toFixed(2))))}
              aria-label="Phóng to sơ đồ"
              className="cursor-pointer rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={resetViewport}
              aria-label="Đặt lại khung nhìn"
              title="Đặt lại khung nhìn"
              className="cursor-pointer rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <svg
            ref={svgRef}
            viewBox="0 0 1200 820"
            role="img"
            aria-label="Sơ đồ mạng lưới khái niệm Chủ nghĩa xã hội khoa học"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onWheel={handleWheel}
            className={`h-[440px] w-full touch-none select-none sm:h-[560px] ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <defs>
              <pattern
                id="concept-grid"
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.06"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1200" height="820" fill="url(#concept-grid)" />

            <g
              transform={`translate(${600 * (1 - zoom) + pan.x}, ${410 * (1 - zoom) + pan.y}) scale(${zoom})`}
            >
              {/* Edges */}
              {visibleEdges.map((edge) => {
                const src = layout.get(edge.source);
                const tgt = layout.get(edge.target);
                if (!src || !tgt) return null;

                const isConnectedToActive =
                  activeNode &&
                  (edge.source === activeNode.id || edge.target === activeNode.id);
                const isHovered = hoveredEdgeId === edge.id;
                const isCross = highlightCrossChapter && edge.crossChapter;

                const strokeColor = isHovered
                  ? '#4f46e5'
                  : isCross
                    ? '#e11d48'
                    : isConnectedToActive
                      ? '#4f46e5'
                      : '#94a3b8';

                const strokeOpacity = isHovered || isConnectedToActive ? 0.9 : isCross ? 0.65 : 0.35;

                return (
                  <g
                    key={edge.id}
                    onMouseEnter={() => setHoveredEdgeId(edge.id)}
                    onMouseLeave={() => setHoveredEdgeId(null)}
                  >
                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={tgt.x}
                      y2={tgt.y}
                      stroke={strokeColor}
                      strokeOpacity={strokeOpacity}
                      strokeWidth={isConnectedToActive || isHovered ? 2.4 : 1.3}
                      strokeDasharray={edge.confidence === 'INFERRED' ? '5 4' : undefined}
                    />
                    {(isHovered || isConnectedToActive) && (
                      <text
                        x={(src.x + tgt.x) / 2}
                        y={(src.y + tgt.y) / 2 - 4}
                        textAnchor="middle"
                        className="fill-slate-700 text-[10px] font-semibold dark:fill-slate-200"
                      >
                        {edge.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {Array.from(layout.values()).map(({ node, x, y, r, color }) => {
                const isActive = activeNode?.id === node.id;
                const isSearchHit = matchedIds.has(node.id);
                const isNeighbor = activeConnections.some(
                  (c) => c.neighbor.id === node.id
                );
                const dimmed =
                  (matchedIds.size > 0 && !isSearchHit) ||
                  (activeNode && !isActive && !isNeighbor && matchedIds.size === 0);

                return (
                  <g
                    key={node.id}
                    data-node-hit="true"
                    transform={`translate(${x}, ${y})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.38 : 1}
                  >
                    {(isActive || isSearchHit) && (
                      <circle
                        r={r + 6}
                        fill="none"
                        stroke={isSearchHit ? '#f59e0b' : '#4f46e5'}
                        strokeWidth={2.5}
                      />
                    )}
                    <circle
                      r={r}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                    <text
                      y={r + 14}
                      textAnchor="middle"
                      className="pointer-events-none fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
                    >
                      {node.label.length > 26
                        ? `${node.label.slice(0, 24)}…`
                        : node.label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Side Inspector */}
        <aside className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/70">
          {activeNode ? (
            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    Chương {activeNode.chapterNumber}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {NODE_TYPE_LABELS[activeNode.type] ?? activeNode.type}
                  </span>
                  <button
                    type="button"
                    onClick={() => focusOnNode(activeNode.id)}
                    title="Phóng to vào nút này"
                    className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                    <span>Tập trung</span>
                  </button>
                </div>

                <h2 className="mt-2.5 font-serif text-lg font-bold text-slate-900 dark:text-slate-100">
                  {activeNode.label}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {activeNode.summary || 'Chưa có mô tả chi tiết cho khái niệm này.'}
                </p>
              </div>

              {/* Jump links */}
              <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <p className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Đi nhanh tới học liệu
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `#/ly-thuyet/${encodeURIComponent(activeNode.chapterId)}?tab=sys${
                          activeNode.systematizationNodeId
                            ? `&node=${encodeURIComponent(activeNode.systematizationNodeId)}`
                            : ''
                        }`
                      )
                    }
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950"
                  >
                    <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Xem Hệ thống hóa chương {activeNode.chapterNumber}</span>
                  </button>

                  {activeNode.theorySectionId && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `#/ly-thuyet/${encodeURIComponent(activeNode.chapterId)}?tab=detail&section=${encodeURIComponent(activeNode.theorySectionId!)}`
                        )
                      }
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Đọc mục Lý thuyết chi tiết</span>
                    </button>
                  )}

                  {activeNode.relatedQuizIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `#/trac-nghiem?mode=practice&chapter=${encodeURIComponent(activeNode.chapterId)}&qid=${encodeURIComponent(activeNode.relatedQuizIds[0])}`
                        )
                      }
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
                    >
                      <CheckSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Luyện {activeNode.relatedQuizIds.length} câu trắc nghiệm liên quan
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Connected nodes */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Khái niệm liên kết ({activeConnections.length})</span>
                </div>

                {activeConnections.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Chưa có liên kết hiển thị trong bộ lọc hiện tại.
                  </p>
                ) : (
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {activeConnections.map(({ edge, neighbor }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => focusOnNode(neighbor.id)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                            {neighbor.label}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {edge.label}
                            {edge.crossChapter ? ' · Liên chương' : ''}
                            {edge.confidence === 'INFERRED' ? ' · Suy luận' : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                          Ch.{neighbor.chapterNumber}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Chọn một nút trên sơ đồ để xem thông tin chi tiết.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
