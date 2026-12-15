import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  LayoutGrid,
  Plus,
  Pencil,
  Trash2,
  Link2,
  SlidersHorizontal,
  X,
  ArrowRight,
  Eye,
  MessageSquareText,
  Crown,
  ShieldCheck,
  Send,
  GitFork,
  Check,
  Sparkles,
  Brain,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
} from 'recharts';
import {
  Agent,
  HistoryEntry,
  Relationship,
  RelationshipThermalCategory,
  RELATIONSHIP_TYPES,
  Team,
  TEAM_COLOR_PALETTE,
} from '../types';
import {
  THERMAL_META,
  getRelationshipScore,
  getRelationshipThermalCategory,
} from '../engine/relationships';
import { MOOD_META } from '../engine/mood';
import { PixelSprite } from './PixelSprite';

interface NetworkSchemaViewProps {
  teams: Team[];
  agents: Agent[];
  relationships: Relationship[];
  historyLogs: HistoryEntry[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string | null) => void;
  onUpdateAgentPos: (agentId: string, pos: { x: number; y: number }) => void;
  onAutoLayout: () => void;
  onEditAgent: (agent: Agent) => void;
  onAddRelationship: (sourceId?: string, targetId?: string) => void;
  onEditRelationship: (rel: Relationship) => void;
  onDeleteRelationship: (relId: string) => void;
  onQuickUpdateStrength: (relId: string, strength: 1 | 2 | 3 | 4 | 5) => void;
  onApproveSuggestedRel: (relId: string) => void;
  onDismissSuggestedRel: (relId: string) => void;
  onOpenManagerCommand: (targetAgentId?: string) => void;
  onOpenLeaderDelegate: (teamId: string) => void;
  onOpenMemoryExplore?: (agentAId: string, agentBId?: string) => void;
  isDark?: boolean;
}

function getScoreStrokeWidth(score: number): number {
  return Number((1.4 + (Math.max(0, Math.min(100, score)) / 100) * 7.2).toFixed(1));
}

const NODE_WIDTH = 172;
const NODE_HEIGHT = 78;

export const NetworkSchemaView: React.FC<NetworkSchemaViewProps> = ({
  teams,
  agents,
  relationships,
  historyLogs,
  selectedAgentId,
  onSelectAgent,
  onUpdateAgentPos,
  onAutoLayout,
  onEditAgent,
  onAddRelationship,
  onEditRelationship,
  onDeleteRelationship,
  onQuickUpdateStrength,
  onApproveSuggestedRel,
  onDismissSuggestedRel,
  onOpenManagerCommand,
  onOpenLeaderDelegate,
  onOpenMemoryExplore,
  isDark = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Viewport pan & zoom state
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 30, y: 20 });

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [thermalFilter, setThermalFilter] = useState<'all' | RelationshipThermalCategory>('all');
  const [minStrength, setMinStrength] = useState<number>(1);
  const [hideNonMatching, setHideNonMatching] = useState(false);
  const [showSuggested, setShowSuggested] = useState(true);

  // Selection & link creation mode
  const [selectedRelId, setSelectedRelId] = useState<string | null>(null);
  const [hoveredRelId, setHoveredRelId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [isConnectMode, setIsConnectMode] = useState(false);
  const [historyPeerFilter, setHistoryPeerFilter] = useState<string>('all');

  useEffect(() => {
    setHistoryPeerFilter('all');
  }, [selectedAgentId]);

  // Dragging refs
  const dragState = useRef<{
    type: 'node' | 'pan' | null;
    agentId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    type: null,
    startClientX: 0,
    startClientY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const uniqueRoles = useMemo(
    () => Array.from(new Set(agents.map((a) => a.role))).sort(),
    [agents]
  );

  const getTeam = useCallback(
    (teamId: string) => teams.find((t) => t.id === teamId),
    [teams]
  );

  const query = searchQuery.trim().toLowerCase();

  // Compute node matching filter
  const matchingAgentIds = useMemo(() => {
    const matchedRelAgents = new Set<string>();
    if (query) {
      for (const rel of relationships) {
        if (
          rel.connectionCode.toLowerCase().includes(query) ||
          rel.type.toLowerCase().includes(query)
        ) {
          matchedRelAgents.add(rel.sourceId);
          matchedRelAgents.add(rel.targetId);
        }
      }
    }

    const set = new Set<string>();
    for (const agent of agents) {
      const teamOk = teamFilter === 'all' || agent.teamId === teamFilter;
      const roleOk = roleFilter === 'all' || agent.role === roleFilter;
      const searchOk =
        !query ||
        agent.name.toLowerCase().includes(query) ||
        agent.role.toLowerCase().includes(query) ||
        agent.task.toLowerCase().includes(query) ||
        agent.agentCode.toLowerCase().includes(query) ||
        (getTeam(agent.teamId)?.name.toLowerCase().includes(query) ?? false) ||
        matchedRelAgents.has(agent.id);

      if (teamOk && roleOk && searchOk) {
        set.add(agent.id);
      }
    }
    return set;
  }, [agents, relationships, teamFilter, roleFilter, query, getTeam]);

  const suggestedCount = useMemo(
    () => relationships.filter((r) => r.status === 'suggested').length,
    [relationships]
  );

  // Compute visible relationships based on type, thermal state, minStrength, suggested visibility & search
  const filteredRelationships = useMemo(() => {
    return relationships.filter((rel) => {
      if (!showSuggested && rel.status === 'suggested') return false;
      if (rel.strength < minStrength) return false;
      if (typeFilter !== 'all' && rel.type !== typeFilter) return false;
      if (thermalFilter !== 'all') {
        const cat = getRelationshipThermalCategory(getRelationshipScore(rel));
        if (cat !== thermalFilter) return false;
      }
      if (hideNonMatching) {
        if (
          !matchingAgentIds.has(rel.sourceId) ||
          !matchingAgentIds.has(rel.targetId)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    relationships,
    showSuggested,
    minStrength,
    typeFilter,
    thermalFilter,
    hideNonMatching,
    matchingAgentIds,
  ]);

  const visibleAgents = useMemo(() => {
    if (!hideNonMatching) return agents;
    return agents.filter((a) => matchingAgentIds.has(a.id));
  }, [agents, hideNonMatching, matchingAgentIds]);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? null,
    [agents, selectedAgentId]
  );

  const selectedRel = useMemo(
    () => relationships.find((r) => r.id === selectedRelId) ?? null,
    [relationships, selectedRelId]
  );

  const selectedAgentRelations = useMemo(() => {
    if (!selectedAgent) return [];
    return relationships
      .filter(
        (r) => r.sourceId === selectedAgent.id || r.targetId === selectedAgent.id
      )
      .map((rel) => {
        const isOutgoing = rel.sourceId === selectedAgent.id;
        const peer = agents.find(
          (a) => a.id === (isOutgoing ? rel.targetId : rel.sourceId)
        );
        return { rel, isOutgoing, peer };
      })
      .filter((x) => x.peer);
  }, [selectedAgent, relationships, agents]);

  const selectedAgentAllVisits = useMemo(() => {
    if (!selectedAgent) return [];
    return historyLogs.filter(
      (entry) =>
        entry.category === 'visit' &&
        (entry.participantIds?.includes(selectedAgent.id) ||
          entry.entityName.toLowerCase().includes(selectedAgent.name.toLowerCase()))
    );
  }, [selectedAgent, historyLogs]);

  const selectedAgentVisitPeers = useMemo(() => {
    if (!selectedAgent) return [];
    const ids = new Set<string>();
    for (const v of selectedAgentAllVisits) {
      for (const pid of v.participantIds ?? []) {
        if (pid !== selectedAgent.id) ids.add(pid);
      }
    }
    return agents.filter((a) => ids.has(a.id));
  }, [selectedAgent, selectedAgentAllVisits, agents]);

  const filteredAgentVisits = useMemo(() => {
    if (historyPeerFilter === 'all') return selectedAgentAllVisits;
    return selectedAgentAllVisits.filter((v) =>
      v.participantIds?.includes(historyPeerFilter)
    );
  }, [selectedAgentAllVisits, historyPeerFilter]);

  // Pointer handlers for Pan & Node Drag-and-Drop
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Clicked on empty canvas
    dragState.current = {
      type: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    agent: Agent
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    if (isConnectMode) {
      if (!connectSourceId) {
        setConnectSourceId(agent.id);
      } else if (connectSourceId !== agent.id) {
        onAddRelationship(connectSourceId, agent.id);
        setConnectSourceId(null);
        setIsConnectMode(false);
      } else {
        setConnectSourceId(null);
      }
      return;
    }

    dragState.current = {
      type: 'node',
      agentId: agent.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: agent.graphPos.x,
      origY: agent.graphPos.y,
      moved: false,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragState.current;
    if (!ds.type) return;

    const dx = e.clientX - ds.startClientX;
    const dy = e.clientY - ds.startClientY;

    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      ds.moved = true;
    }

    if (ds.type === 'pan') {
      setPan({
        x: ds.origX + dx,
        y: ds.origY + dy,
      });
    } else if (ds.type === 'node' && ds.agentId) {
      onUpdateAgentPos(ds.agentId, {
        x: Math.round(ds.origX + dx / zoom),
        y: Math.round(ds.origY + dy / zoom),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragState.current;
    if (!ds.type) return;

    if (ds.type === 'node' && ds.agentId && !ds.moved) {
      setSelectedRelId(null);
      onSelectAgent(ds.agentId);
    } else if (ds.type === 'pan' && !ds.moved) {
      setSelectedRelId(null);
      onSelectAgent(null);
    }

    dragState.current.type = null;
    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((prev) => Math.min(2, Math.max(0.4, Number((prev * factor).toFixed(2)))));
  };

  const handleFitView = () => {
    if (agents.length === 0 || !containerRef.current) {
      setZoom(1);
      setPan({ x: 30, y: 20 });
      return;
    }
    const xs = agents.map((a) => a.graphPos.x);
    const ys = agents.map((a) => a.graphPos.y);
    const minX = Math.min(...xs) - 40;
    const maxX = Math.max(...xs) + NODE_WIDTH + 40;
    const minY = Math.min(...ys) - 40;
    const maxY = Math.max(...ys) + NODE_HEIGHT + 40;

    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = rect.width / Math.max(1, maxX - minX);
    const scaleY = rect.height / Math.max(1, maxY - minY);
    const nextZoom = Math.min(1.25, Math.max(0.45, Math.min(scaleX, scaleY) * 0.92));

    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: (rect.width - (maxX - minX) * nextZoom) / 2 - minX * nextZoom,
      y: (rect.height - (maxY - minY) * nextZoom) / 2 - minY * nextZoom,
    });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setTeamFilter('all');
    setRoleFilter('all');
    setTypeFilter('all');
    setThermalFilter('all');
    setMinStrength(1);
    setHideNonMatching(false);
    setShowSuggested(true);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    teamFilter !== 'all' ||
    roleFilter !== 'all' ||
    typeFilter !== 'all' ||
    thermalFilter !== 'all' ||
    minStrength > 1 ||
    hideNonMatching ||
    !showSuggested;

  // Build curved SVG paths for edges
  const edgeGeometries = useMemo(() => {
    // Track parallel edges between same pair so curves don't overlap
    const pairCounts = new Map<string, number>();
    return filteredRelationships
      .map((rel) => {
        const source = agents.find((a) => a.id === rel.sourceId);
        const target = agents.find((a) => a.id === rel.targetId);
        if (!source || !target) return null;

        const pairKey = [rel.sourceId, rel.targetId].sort().join('::');
        const idx = pairCounts.get(pairKey) ?? 0;
        pairCounts.set(pairKey, idx + 1);

        const sx = source.graphPos.x + NODE_WIDTH / 2;
        const sy = source.graphPos.y + NODE_HEIGHT / 2;
        const tx = target.graphPos.x + NODE_WIDTH / 2;
        const ty = target.graphPos.y + NODE_HEIGHT / 2;

        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;

        // Alternate curve offset for readability
        const offsetSign = idx % 2 === 0 ? 1 : -1;
        const curveOffset = (22 + idx * 24) * offsetSign;

        const cx = (sx + tx) / 2 + nx * curveOffset;
        const cy = (sy + ty) / 2 + ny * curveOffset;

        // Label midpoint along quadratic bezier (t=0.5)
        const mx = 0.25 * sx + 0.5 * cx + 0.25 * tx;
        const my = 0.25 * sy + 0.5 * cy + 0.25 * ty;

        const path = `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`;
        return { rel, source, target, path, mx, my };
      })
      .filter(Boolean) as Array<{
      rel: Relationship;
      source: Agent;
      target: Agent;
      path: string;
      mx: number;
      my: number;
    }>;
  }, [filteredRelationships, agents]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 sm:gap-5 min-h-[620px]">
      {/* Main Schema Workspace */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl overflow-hidden">
        {/* Filter & Search Toolbar */}
        <div className="px-4 py-3 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#FAF7F0] dark:bg-[#181C26] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#575049] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Düğüm, ünvan, angarya veya kod ara..."
                  className="pl-9 pr-3 py-1.5 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B6CB0]/20 focus:border-[#2B6CB0] w-60"
                />
              </div>

              {/* Team Select */}
              <select
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                aria-label="Oda / Birim Filtresi"
                className="px-2.5 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
              >
                <option value="all">Tüm Birimler</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>

              {/* Role Select */}
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Ünvan Filtresi"
                className="px-2.5 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
              >
                <option value="all">Tüm Ünvanlar</option>
                {uniqueRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              {/* Relationship Type Select */}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="İlişki Türü Filtresi"
                className="px-2.5 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
              >
                <option value="all">Tüm İlişki Türleri</option>
                {RELATIONSHIP_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              {/* Thermal State Filter */}
              <select
                value={thermalFilter}
                onChange={(e) =>
                  setThermalFilter(
                    e.target.value as 'all' | RelationshipThermalCategory
                  )
                }
                aria-label="İlişki Sıcaklığı Filtresi"
                className="px-2.5 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
              >
                <option value="all">Tüm Skor Tonları</option>
                <option value="sicak">Sıcak (72-100)</option>
                <option value="notr">Nötr (45-71)</option>
                <option value="soguk">Soğuk (25-44)</option>
                <option value="gergin">Gergin (0-24)</option>
              </select>

              {/* Min Strength Filter */}
              <div className="flex items-center gap-2 px-2.5 py-1 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#575049] dark:text-slate-400" />
                <span className="text-xs text-[#575049] dark:text-slate-300 whitespace-nowrap">Min Güç:</span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setMinStrength(lvl)}
                      className={`w-5 h-5 text-[11px] font-mono rounded transition-colors ${
                        minStrength === lvl
                          ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white'
                          : 'text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsConnectMode((prev) => !prev);
                  setConnectSourceId(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                  isConnectMode
                    ? 'bg-[#2B6CB0] text-white border-[#2B6CB0]'
                    : 'bg-[#FAF7F0] dark:bg-[#212634] text-[#262320] dark:text-[#F4EFE6] border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                {isConnectMode ? 'Bağlantı Modu Açık' : 'Bağlantı Çiz'}
              </button>

              <button
                type="button"
                onClick={() => onAddRelationship(selectedAgentId ?? undefined)}
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3530] dark:hover:bg-[#357AC5] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Bağlantı Ekle
              </button>
            </div>
          </div>

          {/* Secondary bar: Suggested bonds toggle, Hide non-matching toggle & reset & live counts */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#575049] dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                Görünen: <strong className="text-[#262320] dark:text-[#F4EFE6]">{matchingAgentIds.size}</strong> / {agents.length} düğüm
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                <strong className="text-[#262320] dark:text-[#F4EFE6]">{filteredRelationships.length}</strong> / {relationships.length} ilişki çizgisi
              </span>

              {suggestedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#D99B26] dark:text-[#F0BA52] font-medium tabular-nums">
                    {suggestedCount} önerilen bağ (onay bekliyor)
                  </span>
                </>
              )}

              {isConnectMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#2B6CB0] dark:text-[#6DB3F2] font-medium">
                    {connectSourceId
                      ? 'Şimdi hedef düğüme tıklayın'
                      : 'Önce kaynak düğüme tıklayın'}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[#575049] dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={showSuggested}
                  onChange={(e) => setShowSuggested(e.target.checked)}
                  className="rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0] focus:ring-[#2B6CB0]"
                />
                <span>Önerilen bağları göster</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[#575049] dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={hideNonMatching}
                  onChange={(e) => setHideNonMatching(e.target.checked)}
                  className="rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0] focus:ring-[#2B6CB0]"
                />
                <Eye className="w-3.5 h-3.5 text-[#575049] dark:text-slate-400" />
                <span>Eşleşmeyenleri gizle</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[#2B6CB0] dark:text-[#6DB3F2] hover:underline font-medium flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  Filtreleri Temizle
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Graph Canvas */}
        <div
          ref={containerRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          className="flex-1 relative overflow-hidden cursor-grab active:cursor-grabbing select-none min-h-[540px]"
          style={{
            backgroundColor: isDark ? '#0D1017' : '#F4EFE6',
            backgroundImage: isDark
              ? 'radial-gradient(#2A3245 1.25px, transparent 1.25px)'
              : 'radial-gradient(#C9BFA5 1.25px, transparent 1.25px)',
            backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          {/* Transformed World Container */}
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {/* SVG Edges Layer */}
            <svg
              className="overflow-visible absolute top-0 left-0 w-full h-full pointer-events-auto"
              style={{ width: 3000, height: 3000 }}
            >
              <defs>
                {(Object.keys(THERMAL_META) as RelationshipThermalCategory[]).map((cat) => (
                  <marker
                    key={cat}
                    id={`arrow-${cat}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={THERMAL_META[cat].strokeColor} />
                  </marker>
                ))}
              </defs>

              {edgeGeometries.map(({ rel, path, mx, my }) => {
                const isEdgeSelected = selectedRelId === rel.id;
                const isEdgeHovered = hoveredRelId === rel.id;
                const connectedToSelectedAgent =
                  selectedAgentId &&
                  (rel.sourceId === selectedAgentId ||
                    rel.targetId === selectedAgentId);

                const nodesMatch =
                  matchingAgentIds.has(rel.sourceId) &&
                  matchingAgentIds.has(rel.targetId);

                const score = getRelationshipScore(rel);
                const thermal = getRelationshipThermalCategory(score);
                const isSuggested = rel.status === 'suggested';
                const strokeColor = isSuggested
                  ? '#D99B26'
                  : THERMAL_META[thermal].strokeColor;
                const strokeWidth = getScoreStrokeWidth(score);

                const opacity =
                  selectedAgentId && !connectedToSelectedAgent && !isEdgeSelected
                    ? 0.22
                    : !nodesMatch && !hideNonMatching
                      ? 0.18
                      : isEdgeSelected || isEdgeHovered
                        ? 1
                        : 0.82;

                return (
                  <g
                    key={rel.id}
                    className="cursor-pointer"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRelId(rel.id);
                      onSelectAgent(null);
                    }}
                    onMouseEnter={() => setHoveredRelId(rel.id)}
                    onMouseLeave={() => setHoveredRelId(null)}
                  >
                    {/* Invisible wider hit target for easy clicking */}
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(16, strokeWidth + 10)}
                    />
                    {/* Visible living score-scaled & thermally colored edge */}
                    <path
                      d={path}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={
                        isEdgeSelected || isEdgeHovered
                          ? strokeWidth + 1.5
                          : strokeWidth
                      }
                      strokeDasharray={
                        isSuggested
                          ? '6 4'
                          : thermal === 'soguk'
                            ? '3 3'
                            : undefined
                      }
                      strokeLinecap="round"
                      opacity={opacity}
                      markerEnd={
                        rel.bidirectional ? undefined : `url(#arrow-${thermal})`
                      }
                    />
                    {/* Midpoint label on hover/select or suggested bond */}
                    {(isEdgeHovered ||
                      isEdgeSelected ||
                      connectedToSelectedAgent ||
                      isSuggested) && (
                      <g transform={`translate(${mx}, ${my})`}>
                        <rect
                          x="-50"
                          y="-11"
                          width="100"
                          height="22"
                          rx="5"
                          fill={isSuggested ? '#7B5208' : '#161922'}
                        />
                        <text
                          x="0"
                          y="4"
                          textAnchor="middle"
                          fill="#F4EFE6"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {isSuggested
                            ? `Önerilen · ${score}`
                            : `${THERMAL_META[thermal].label} · ${score}/100`}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Draggable Agent Nodes Layer */}
            {visibleAgents.map((agent) => {
              const team = getTeam(agent.teamId);
              const palette = team
                ? TEAM_COLOR_PALETTE[team.color]
                : TEAM_COLOR_PALETTE.indigo;
              const isSelected = selectedAgentId === agent.id;
              const isConnectSource = connectSourceId === agent.id;
              const isMatch = matchingAgentIds.has(agent.id);

              const isNeighborOfSelected =
                selectedAgentId &&
                relationships.some(
                  (r) =>
                    (r.sourceId === selectedAgentId && r.targetId === agent.id) ||
                    (r.targetId === selectedAgentId && r.sourceId === agent.id)
                );

              const dimmed =
                (!isMatch && !hideNonMatching) ||
                (Boolean(selectedAgentId) &&
                  !isSelected &&
                  !isNeighborOfSelected);

              return (
                <div
                  key={agent.id}
                  onPointerDown={(e) => handleNodePointerDown(e, agent)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  style={{
                    transform: `translate(${agent.graphPos.x}px, ${agent.graphPos.y}px)`,
                    width: NODE_WIDTH,
                    height: NODE_HEIGHT,
                  }}
                  className={`pointer-events-auto absolute top-0 left-0 rounded-xl bg-[#FAF7F0] dark:bg-[#181C26] border transition-shadow duration-150 cursor-grab active:cursor-grabbing flex items-center gap-2.5 px-2.5 py-2 ${
                    isConnectSource
                      ? 'border-[#2B6CB0] dark:border-[#6DB3F2] ring-4 ring-[#2B6CB0]/25 shadow-md'
                      : isSelected
                        ? 'border-[#262320] dark:border-[#6DB3F2] ring-3 ring-[#262320]/15 dark:ring-[#6DB3F2]/25 shadow-md'
                        : 'border-[#262320]/20 dark:border-slate-700/80 hover:border-[#262320]/50 dark:hover:border-slate-500 shadow-xs'
                  } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
                >
                  {/* Pixel Avatar Box */}
                  <div
                    className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: '#161922',
                      borderColor: palette.primary,
                    }}
                  >
                    <PixelSprite
                      pixel={agent.pixel}
                      size={32}
                      visibleMood={agent.visibleMood}
                    />
                  </div>

                  {/* Node Identity */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {agent.hierarchyTier === 'manager' ? (
                        <Crown className="w-3 h-3 text-[#D99B26] shrink-0" />
                      ) : agent.hierarchyTier === 'lead' ? (
                        <ShieldCheck className="w-3 h-3 text-[#2B6CB0] dark:text-[#6DB3F2] shrink-0" />
                      ) : (
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        />
                      )}
                      <span className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                        {agent.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#575049] dark:text-slate-300 truncate">
                      {agent.role}
                    </div>
                    <div className="text-[10px] text-[#575049] dark:text-slate-400 truncate mt-0.5 flex items-center gap-1">
                      <span
                        className="font-semibold"
                        style={{
                          color: isDark
                            ? MOOD_META[agent.visibleMood ?? 'odakli'].darkTextColor
                            : MOOD_META[agent.visibleMood ?? 'odakli'].textColor,
                        }}
                      >
                        {MOOD_META[agent.visibleMood ?? 'odakli'].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#575049]/80 dark:text-slate-400 truncate">
                        {agent.agentCode}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom-Left Legend: Living Score Thickness & Thermal Tone */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden md:flex absolute bottom-3 left-3 bg-[#FAF7F0]/95 dark:bg-[#181C26]/95 backdrop-blur-xs border border-[#262320]/20 dark:border-slate-700/80 rounded-lg px-3 py-2 text-[11px] text-[#575049] dark:text-slate-300 shadow-xs flex-wrap items-center gap-4 pointer-events-auto max-w-[calc(100%-260px)]"
          >
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#262320] dark:text-[#F4EFE6]">Kalınlık = Skor (0-100):</span>
              {[25, 55, 90].map((sc) => (
                <span key={sc} className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <span
                    className="inline-block w-5 bg-[#262320] dark:bg-[#F4EFE6] rounded-full"
                    style={{ height: getScoreStrokeWidth(sc) }}
                  />
                  {sc}
                </span>
              ))}
            </div>
            <span className="text-[#262320]/20 dark:text-slate-700" aria-hidden="true">|</span>
            <div className="flex items-center gap-2.5 flex-wrap">
              {(Object.keys(THERMAL_META) as RelationshipThermalCategory[]).map((cat) => (
                <span key={cat} className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-xs"
                    style={{ backgroundColor: THERMAL_META[cat].strokeColor }}
                  />
                  {THERMAL_META[cat].label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 text-[#7B5208] dark:text-[#F0BA52]">
                <span className="w-3 border-t-2 border-dashed border-[#D99B26] inline-block" />
                Önerilen Bağ
              </span>
            </div>
          </div>

          {/* Bottom-Right Zoom & Layout Controls */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-3 right-3 bg-[#FAF7F0]/95 dark:bg-[#181C26]/95 backdrop-blur-xs border border-[#262320]/20 dark:border-slate-700/80 rounded-lg p-1 shadow-xs flex items-center gap-1 pointer-events-auto"
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-md transition-colors"
              title="Uzaklaştır"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono text-[#262320] dark:text-[#F4EFE6] tabular-nums min-w-[46px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-md transition-colors"
              title="Yakınlaştır"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-[#262320]/20 dark:bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={handleFitView}
              className="px-2 py-1 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-md transition-colors flex items-center gap-1"
              title="Ekrana Sığdır"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Sığdır
            </button>
            <button
              type="button"
              onClick={onAutoLayout}
              className="px-2 py-1 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-md transition-colors flex items-center gap-1"
              title="Odalara Göre Otomatik Yerleştir"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Otomatik Diz
            </button>
          </div>
        </div>
      </div>

      {/* Right-Hand Schema Detail Drawer */}
      <aside className="w-full lg:w-[340px] shrink-0 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl flex flex-col overflow-hidden">
        {selectedRel ? (
          /* Selected Relationship Inspector */
          <>
            <div className="p-4 border-b border-[#262320]/15 dark:border-slate-700/70 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#262320] dark:text-[#F4EFE6]">İlişki Detayı</h2>
                <p className="text-xs font-mono text-[#2B6CB0] dark:text-[#6DB3F2] mt-0.5">
                  {selectedRel.connectionCode}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEditRelationship(selectedRel)}
                  className="p-1.5 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
                  title="İlişkiyi Düzenle"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteRelationship(selectedRel.id);
                    setSelectedRelId(null);
                  }}
                  className="p-1.5 text-[#575049] dark:text-slate-300 hover:text-[#D64545] dark:hover:text-[#F07878] hover:bg-[#D64545]/10 rounded-lg"
                  title="İlişkiyi Sil"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 flex-1 overflow-y-auto">
              {/* Suggested Bond Banner & Approval Controls */}
              {selectedRel.status === 'suggested' && (
                <div className="p-3 bg-[#D99B26]/12 border border-[#D99B26]/35 rounded-lg space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#7B5208] dark:text-[#F0BA52]">
                    <Sparkles className="w-3.5 h-3.5 text-[#D99B26] dark:text-[#F0BA52]" />
                    Otomatik Önerilen Bağ
                  </div>
                  <p className="text-[11px] text-[#7B5208] dark:text-[#F0BA52]/90 leading-relaxed">
                    Bu iki PikselYakalı doğrudan tanımlı bağları olmadan etkileştiği için önerildi. Kalıcı ilişkiye dönüştürebilir veya kaldırabilirsiniz.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onApproveSuggestedRel(selectedRel.id)}
                      className="flex-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#389E73] hover:bg-[#2F8560] rounded-md flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Onayla
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDismissSuggestedRel(selectedRel.id);
                        setSelectedRelId(null);
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#D64545] dark:text-[#F07878] bg-[#FAF7F0] dark:bg-[#12161F] border border-[#D64545]/30 hover:bg-[#D64545]/10 rounded-md"
                    >
                      Reddet
                    </button>
                  </div>
                </div>
              )}

              {/* Endpoints */}
              <div className="p-3 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg space-y-2">
                {(() => {
                  const src = agents.find((a) => a.id === selectedRel.sourceId);
                  const tgt = agents.find((a) => a.id === selectedRel.targetId);
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (src) {
                            setSelectedRelId(null);
                            onSelectAgent(src.id);
                          }
                        }}
                        className="w-full flex items-center gap-2 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#181C26] p-1.5 rounded transition-colors"
                      >
                        {src && (
                          <PixelSprite
                            pixel={src.pixel}
                            size={26}
                            visibleMood={src.visibleMood}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] truncate">
                            {src?.name ?? 'Bilinmiyor'}
                          </div>
                          <div className="text-[11px] font-mono text-[#575049] dark:text-slate-400">
                            {src?.agentCode}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center justify-center text-xs text-[#575049] dark:text-slate-400">
                        <ArrowRight className="w-4 h-4 rotate-90" />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (tgt) {
                            setSelectedRelId(null);
                            onSelectAgent(tgt.id);
                          }
                        }}
                        className="w-full flex items-center gap-2 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#181C26] p-1.5 rounded transition-colors"
                      >
                        {tgt && (
                          <PixelSprite
                            pixel={tgt.pixel}
                            size={26}
                            visibleMood={tgt.visibleMood}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] truncate">
                            {tgt?.name ?? 'Bilinmiyor'}
                          </div>
                          <div className="text-[11px] font-mono text-[#575049] dark:text-slate-400">
                            {tgt?.agentCode}
                          </div>
                        </div>
                      </button>
                    </>
                  );
                })()}
              </div>

              {/* Living Score Summary & Mini Sparkline Chart */}
              {(() => {
                const score = getRelationshipScore(selectedRel);
                const cat = getRelationshipThermalCategory(score);
                const tMeta = THERMAL_META[cat];
                const hist = selectedRel.scoreHistory ?? [];
                return (
                  <div className="p-3 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-[#575049] dark:text-slate-400">
                          Yaşayan İlişki Skoru
                        </div>
                        <div className="text-lg font-mono font-bold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                          {score}/100{' '}
                          <span className={`text-xs font-sans font-semibold ${tMeta.badgeText}`}>
                            · {tMeta.label}
                          </span>
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-[#575049] dark:text-slate-400 tabular-nums">
                        <div>Başlangıç gücü</div>
                        <div className="font-mono font-semibold text-[#262320] dark:text-[#F4EFE6]">
                          {selectedRel.initialStrength ?? selectedRel.strength}/5
                        </div>
                      </div>
                    </div>

                    {hist.length > 0 && (
                      <div>
                        <div className="text-[11px] text-[#575049] dark:text-slate-400 mb-1">
                          Skor Gelişim Geçmişi
                        </div>
                        <div className="h-28 w-full bg-[#FAF7F0] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded p-1.5">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                              data={hist}
                              margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                            >
                              <XAxis
                                dataKey="simTimeLabel"
                                tick={{ fontSize: 9, fill: isDark ? '#94A3B8' : '#575049' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                domain={[0, 100]}
                                tick={{ fontSize: 9, fill: isDark ? '#94A3B8' : '#575049' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <RechartsTooltip
                                contentStyle={{
                                  backgroundColor: '#161922',
                                  border: isDark ? '1px solid rgba(148,163,184,0.25)' : 'none',
                                  borderRadius: '6px',
                                  color: '#F4EFE6',
                                  fontSize: '11px',
                                }}
                              />
                              <Line
                                type="monotone"
                                dataKey="score"
                                name="Skor"
                                stroke={tMeta.strokeColor}
                                strokeWidth={2}
                                dot={{ r: 2.5 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {onOpenMemoryExplore && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMemoryExplore(selectedRel.sourceId, selectedRel.targetId)
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#2B6CB0]/30 dark:border-[#6DB3F2]/35 hover:bg-[#2B6CB0]/10 dark:hover:bg-[#6DB3F2]/15 rounded-md flex items-center justify-center gap-1.5"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        Ortak Hafıza ve Diyalogları Aç
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Quick Strength Adjuster */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#575049] dark:text-slate-400">
                    Başlangıç / Manuel Güç Ayarı
                  </span>
                  <span className="text-xs font-mono font-bold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                    {selectedRel.strength}/5
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onQuickUpdateStrength(selectedRel.id, lvl)}
                      className={`py-2 text-xs font-mono font-semibold rounded-lg border transition-colors ${
                        selectedRel.strength === lvl
                          ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white border-[#262320] dark:border-[#2B6CB0]'
                          : 'bg-[#F4EFE6] dark:bg-[#212634] text-[#262320] dark:text-[#F4EFE6] border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#575049] dark:text-slate-400 block mb-1">
                  İlişki Türü ve Yön
                </span>
                <p className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                  {selectedRel.type} · {selectedRel.bidirectional ? 'Çift Yönlü' : 'Tek Yönlü'}
                </p>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#575049] dark:text-slate-400 block mb-1">
                  Açıklama
                </span>
                <p className="text-sm text-[#575049] dark:text-slate-300 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3">
                  {selectedRel.description || 'Açıklama girilmemiş.'}
                </p>
              </div>
            </div>
          </>
        ) : selectedAgent ? (
          /* Selected Agent Inspector */
          <>
            <div className="p-4 border-b border-[#262320]/15 dark:border-slate-700/70 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-lg bg-[#161922] flex items-center justify-center shrink-0">
                  <PixelSprite pixel={selectedAgent.pixel} size={40} animate />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                    {selectedAgent.name}
                  </h2>
                  <p className="text-xs text-[#575049] dark:text-slate-300 truncate">
                    {getTeam(selectedAgent.teamId)?.name ?? 'Odasız'} · {selectedAgent.role}
                  </p>
                  <p className="text-xs font-mono text-[#2B6CB0] dark:text-[#6DB3F2] mt-0.5 truncate">
                    {selectedAgent.agentCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEditAgent(selectedAgent)}
                className="p-2 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg transition-colors shrink-0"
                title="PikselYakalıyı Düzenle"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-5">
              {/* Hierarchy Actions */}
              <div className="flex flex-wrap gap-2">
                {selectedAgent.hierarchyTier === 'manager' ? (
                  <button
                    type="button"
                    onClick={() => onOpenManagerCommand()}
                    className="w-full px-3 py-2 text-xs font-medium text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    PikselYakalılarla Konuş / Talimat Ver
                  </button>
                ) : (
                  <>
                    {agents.some((a) => a.hierarchyTier === 'manager') && (
                      <button
                        type="button"
                        onClick={() => onOpenManagerCommand(selectedAgent.id)}
                        className="flex-1 px-2.5 py-1.5 text-xs font-medium text-[#6B5CA5] dark:text-[#B4A7E8] bg-[#6B5CA5]/10 dark:bg-[#6B5CA5]/20 hover:bg-[#6B5CA5]/20 dark:hover:bg-[#6B5CA5]/30 border border-[#6B5CA5]/30 dark:border-[#6B5CA5]/45 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Yönetici Talimatı
                      </button>
                    )}
                    {selectedAgent.hierarchyTier === 'lead' && (
                      <button
                        type="button"
                        onClick={() => onOpenLeaderDelegate(selectedAgent.teamId)}
                        className="flex-1 px-2.5 py-1.5 text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] bg-[#2B6CB0]/10 dark:bg-[#2B6CB0]/20 hover:bg-[#2B6CB0]/20 dark:hover:bg-[#2B6CB0]/30 border border-[#2B6CB0]/30 dark:border-[#2B6CB0]/45 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                      >
                        <GitFork className="w-3.5 h-3.5" />
                        Görev Dağıt
                      </button>
                    )}
                  </>
                )}
              </div>

              {selectedAgent.lastDirective && (
                <div>
                  <h3 className="text-xs font-semibold text-[#6B5CA5] dark:text-[#B4A7E8] mb-1.5">
                    Son Yönetici Talimatı
                  </h3>
                  <p className="text-xs text-[#262320] dark:text-[#F4EFE6] bg-[#6B5CA5]/10 dark:bg-[#6B5CA5]/15 border border-[#6B5CA5]/25 dark:border-[#6B5CA5]/40 rounded-lg p-2.5 leading-relaxed">
                    {selectedAgent.lastDirective}
                  </p>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 mb-1.5">Atanan Görev</h3>
                <p className="text-sm text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3 leading-relaxed">
                  {selectedAgent.task}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 mb-1.5">
                  Modül / Kod Bağlantısı
                </h3>
                <div className="text-xs font-mono text-[#575049] dark:text-slate-300 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg px-3 py-2 break-all">
                  {selectedAgent.modulePath || 'Tanımlı değil'}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400">
                    Ağ Bağlantıları ({selectedAgentRelations.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onAddRelationship(selectedAgent.id)}
                    className="text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Yeni Bağ
                  </button>
                </div>

                {selectedAgentRelations.length === 0 ? (
                  <p className="text-xs text-[#575049] dark:text-slate-400 py-4 text-center border border-dashed border-[#262320]/20 dark:border-slate-700/80 rounded-lg">
                    Henüz bağlantı kurulmamış.
                  </p>
                ) : (
                  <div className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 border border-[#262320]/15 dark:border-slate-700/70 rounded-lg overflow-hidden bg-[#F4EFE6]/45 dark:bg-[#12161F]">
                    {selectedAgentRelations.map(({ rel, isOutgoing, peer }) => {
                      if (!peer) return null;
                      return (
                        <div
                          key={rel.id}
                          className="p-2.5 hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634] transition-colors flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectAgent(peer.id)}
                            className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                          >
                            <div className="w-8 h-8 rounded bg-[#161922] flex items-center justify-center shrink-0">
                              <PixelSprite pixel={peer.pixel} size={24} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] truncate flex items-center gap-1">
                                <span>{peer.name}</span>
                                <ArrowRight
                                  className={`w-3 h-3 text-[#575049] dark:text-slate-400 shrink-0 ${
                                    isOutgoing ? '' : 'rotate-180'
                                  }`}
                                />
                              </div>
                              <div className="text-[11px] text-[#575049] dark:text-slate-400 truncate">
                                {rel.type} · <span className="font-mono">{rel.connectionCode}</span>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRelId(rel.id);
                              onSelectAgent(null);
                            }}
                            className="px-2 py-1 text-xs font-mono font-semibold text-[#262320] dark:text-[#F4EFE6] hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded tabular-nums shrink-0"
                            title="İlişkiyi ve Skor Geçmişini İncele"
                          >
                            {getRelationshipScore(rel)}/100
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Conversation & Decision History for Selected Agent */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 flex items-center gap-1.5">
                    <MessageSquareText className="w-3.5 h-3.5 text-[#2B6CB0] dark:text-[#6DB3F2]" />
                    Görüşme ve Karar Geçmişi ({filteredAgentVisits.length})
                  </h3>
                </div>

                <select
                  value={historyPeerFilter}
                  onChange={(e) => setHistoryPeerFilter(e.target.value)}
                  aria-label="Kişiye göre görüşme filtrele"
                  className="w-full mb-2.5 px-2.5 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
                >
                  <option value="all">
                    Tüm PikselYakalılarla Kayıtlar ({selectedAgentAllVisits.length})
                  </option>
                  {selectedAgentVisitPeers.map((peer) => (
                    <option key={peer.id} value={peer.id}>
                      {peer.name} ({peer.role})
                    </option>
                  ))}
                </select>

                {filteredAgentVisits.length === 0 ? (
                  <p className="text-xs text-[#575049] dark:text-slate-400 py-4 text-center border border-dashed border-[#262320]/20 dark:border-slate-700/80 rounded-lg">
                    Bu PikselYakalı için kayıtlı görüşme veya karar henüz yok.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredAgentVisits.slice(0, 12).map((entry) => (
                      <div
                        key={entry.id}
                        className="p-2.5 bg-[#F4EFE6]/70 dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[#575049] dark:text-slate-400 font-mono">
                          <span className="truncate font-semibold text-[#262320] dark:text-[#F4EFE6]">
                            {entry.entityName}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {entry.displayTime.split(' ')[1] ?? entry.displayTime}
                          </span>
                        </div>
                        {entry.topic && (
                          <div className="text-[11px] font-semibold text-[#2B6CB0] dark:text-[#6DB3F2]">
                            {entry.topic}
                          </div>
                        )}
                        {entry.dialogue && entry.dialogue.length > 0 && (
                          <div className="space-y-1 pt-0.5 text-[11px] text-[#262320]/85 dark:text-slate-200 leading-snug">
                            {entry.dialogue.map((line, i) => (
                              <div key={i} className="rounded bg-[#E6DEC8]/45 dark:bg-[#212634] px-2.5 py-1.5">
                                {line}
                              </div>
                            ))}
                          </div>
                        )}
                        {entry.decision && (
                          <div className="mt-1 pt-1.5 text-[11px] text-[#256D50] dark:text-[#55C794] bg-[#389E73]/12 dark:bg-[#389E73]/15 border border-[#389E73]/30 px-2 py-1 rounded">
                            <span className="font-semibold">Karar:</span>{' '}
                            {entry.decision.replace(/^Karar:\s*/i, '')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Default Empty State */
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#E6DEC8] dark:bg-[#212634] flex items-center justify-center mb-3">
              <Link2 className="w-5 h-5 text-[#575049] dark:text-slate-400" />
            </div>
            <h3 className="text-sm font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Düğüm veya İlişki Seçin
            </h3>
            <p className="text-xs text-[#575049] dark:text-slate-400 leading-relaxed max-w-[240px]">
              Düğümleri sürükleyip bırakarak yerleşimi düzenleyebilir, düğüme veya bağlantı çizgisine tıklayarak detayları ve gücü yönetebilirsiniz.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
};
