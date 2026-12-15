import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Search,
  MessageSquare,
  AlertTriangle,
  Sparkles,
  Check,
  X,
  ArrowRight,
  Clock,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Agent,
  AgentMemoryRecord,
  HistoryEntry,
  MemoryOutcome,
  MemoryTone,
  MemoryType,
  Relationship,
  Team,
  TEAM_COLOR_PALETTE,
} from '../types';
import { formatFullSimTime } from '../engine/clock';
import {
  MEMORY_OUTCOME_LABELS,
  MEMORY_TONE_LABELS,
  MEMORY_TYPE_LABELS,
  filterMemories,
} from '../engine/memory';
import { DEFAULT_MOOD_METRICS, MOOD_META } from '../engine/mood';
import {
  getRelationshipScore,
  getRelationshipThermalCategory,
  THERMAL_META,
} from '../engine/relationships';
import { PixelSprite } from './PixelSprite';

interface MemoryMoodViewProps {
  teams: Team[];
  agents: Agent[];
  relationships: Relationship[];
  historyLogs: HistoryEntry[];
  simMinutes: number;
  initialAgentId?: string | null;
  initialPeerId?: string | null;
  onSelectAgentInOffice: (agentId: string) => void;
  onOpenHistoryEntry: (entry: HistoryEntry) => void;
  onApproveSuggestedRel: (relId: string) => void;
  onDismissSuggestedRel: (relId: string) => void;
  isDark?: boolean;
}

export const MemoryMoodView: React.FC<MemoryMoodViewProps> = ({
  teams,
  agents,
  relationships,
  historyLogs,
  simMinutes,
  initialAgentId,
  initialPeerId,
  onSelectAgentInOffice,
  onOpenHistoryEntry,
  onApproveSuggestedRel,
  onDismissSuggestedRel,
  isDark = false,
}) => {
  const chartGridColor = isDark ? '#2D3548' : '#DCD3BF';
  const chartTickColor = isDark ? '#94A3B8' : '#575049';
  const chartTooltipStyle = {
    backgroundColor: isDark ? '#12161F' : '#161922',
    color: '#F4EFE6',
    fontSize: 11,
    borderRadius: 8,
    border: isDark ? '1px solid #334155' : 'none',
  };
  const [selectedTimelineAgentId, setSelectedTimelineAgentId] = useState<string>(
    () => initialAgentId || agents[0]?.id || ''
  );
  const [pairAgentAId, setPairAgentAId] = useState<string>(
    () => initialAgentId || agents[0]?.id || ''
  );
  const [pairAgentBId, setPairAgentBId] = useState<string>(
    () =>
      initialPeerId ||
      agents.find((a) => a.id !== (initialAgentId || agents[0]?.id))?.id ||
      ''
  );

  // Sync when navigated from Office or Network Schema
  useEffect(() => {
    if (initialAgentId && agents.some((a) => a.id === initialAgentId)) {
      setSelectedTimelineAgentId(initialAgentId);
      setPairAgentAId(initialAgentId);
      setMemoryAgentFilter(initialAgentId);
    }
    if (initialPeerId && agents.some((a) => a.id === initialPeerId)) {
      setPairAgentBId(initialPeerId);
    }
  }, [initialAgentId, initialPeerId, agents]);

  // Memory browser filters
  const [memorySearch, setMemorySearch] = useState('');
  const [memoryAgentFilter, setMemoryAgentFilter] = useState<string>('all');
  const [memoryTypeFilter, setMemoryTypeFilter] = useState<'all' | MemoryType>('all');
  const [memoryToneFilter, setMemoryToneFilter] = useState<'all' | MemoryTone>('all');
  const [memoryOutcomeFilter, setMemoryOutcomeFilter] = useState<'all' | MemoryOutcome>('all');
  const [memoryRangeFilter, setMemoryRangeFilter] = useState<'all' | 'last60' | 'last240' | 'today'>('all');

  const historyById = useMemo(
    () => new Map(historyLogs.map((h) => [h.id, h])),
    [historyLogs]
  );

  const agentById = useMemo(
    () => new Map(agents.map((a) => [a.id, a])),
    [agents]
  );

  /* 1. Team Mood & Relationship Summary */
  const teamMoodSummaries = useMemo(() => {
    return teams.map((team) => {
      const members = agents.filter((a) => a.teamId === team.id);
      const count = members.length;
      if (count === 0) {
        return {
          team,
          count: 0,
          avgMorale: 0,
          avgStress: 0,
          avgEnergy: 0,
          avgTrust: 0,
        };
      }
      const sum = members.reduce(
        (acc, a) => {
          const m = a.mood ?? DEFAULT_MOOD_METRICS;
          return {
            morale: acc.morale + m.morale,
            stress: acc.stress + m.stress,
            energy: acc.energy + m.energy,
            trust: acc.trust + m.trust,
          };
        },
        { morale: 0, stress: 0, energy: 0, trust: 0 }
      );
      return {
        team,
        count,
        avgMorale: Math.round(sum.morale / count),
        avgStress: Math.round(sum.stress / count),
        avgEnergy: Math.round(sum.energy / count),
        avgTrust: Math.round(sum.trust / count),
      };
    });
  }, [teams, agents]);

  const rankedRelationships = useMemo(() => {
    return relationships
      .map((rel) => ({
        rel,
        score: getRelationshipScore(rel),
        thermal: getRelationshipThermalCategory(getRelationshipScore(rel)),
        src: agentById.get(rel.sourceId),
        tgt: agentById.get(rel.targetId),
      }))
      .filter((item) => item.src && item.tgt);
  }, [relationships, agentById]);

  const strongestPairs = useMemo(
    () =>
      [...rankedRelationships]
        .filter((r) => r.rel.status !== 'suggested')
        .sort((a, b) => b.score - a.score)
        .slice(0, 4),
    [rankedRelationships]
  );

  const atRiskOrTensePairs = useMemo(
    () =>
      [...rankedRelationships]
        .filter(
          (r) =>
            r.thermal === 'gergin' ||
            r.thermal === 'soguk' ||
            r.score < 45
        )
        .sort((a, b) => a.score - b.score)
        .slice(0, 5),
    [rankedRelationships]
  );

  const suggestedPairs = useMemo(
    () => rankedRelationships.filter((r) => r.rel.status === 'suggested'),
    [rankedRelationships]
  );

  /* 2. Selected Agent Mood Timeline */
  const timelineAgent = useMemo(
    () => agentById.get(selectedTimelineAgentId) ?? agents[0] ?? null,
    [agentById, selectedTimelineAgentId, agents]
  );

  const moodChartData = useMemo(() => {
    if (!timelineAgent) return [];
    return (timelineAgent.moodHistory ?? []).map((pt) => ({
      ...pt,
      label: pt.simTimeLabel,
    }));
  }, [timelineAgent]);

  const moodBreakthroughEvents = useMemo(() => {
    if (!timelineAgent) return [];
    return (timelineAgent.moodHistory ?? [])
      .filter((pt) => Boolean(pt.eventSummary))
      .slice(-8)
      .reverse();
  }, [timelineAgent]);

  /* 3. Two-Agent Relationship History Explorer */
  const pairAgentA = agentById.get(pairAgentAId) ?? null;
  const pairAgentB = agentById.get(pairAgentBId) ?? null;

  const pairRelationship = useMemo(() => {
    if (!pairAgentA || !pairAgentB || pairAgentA.id === pairAgentB.id) return null;
    return (
      relationships.find(
        (r) =>
          (r.sourceId === pairAgentA.id && r.targetId === pairAgentB.id) ||
          (r.targetId === pairAgentA.id && r.sourceId === pairAgentB.id)
      ) ?? null
    );
  }, [relationships, pairAgentA, pairAgentB]);

  const pairScoreChartData = useMemo(() => {
    if (!pairRelationship) return [];
    return (pairRelationship.scoreHistory ?? []).map((pt) => ({
      ...pt,
      label: pt.simTimeLabel,
    }));
  }, [pairRelationship]);

  const pairSharedHistory = useMemo(() => {
    if (!pairAgentA || !pairAgentB || pairAgentA.id === pairAgentB.id) return [];
    return historyLogs.filter((entry) => {
      const ids = entry.participantIds ?? [];
      if (ids.includes(pairAgentA.id) && ids.includes(pairAgentB.id)) {
        return true;
      }
      const txt = `${entry.entityName} ${entry.details}`.toLowerCase();
      return (
        txt.includes(pairAgentA.name.toLowerCase()) &&
        txt.includes(pairAgentB.name.toLowerCase())
      );
    });
  }, [historyLogs, pairAgentA, pairAgentB]);

  /* 4. Filterable Memory Browser */
  const allMemoryRows = useMemo(() => {
    const rows: Array<{ agent: Agent; memory: AgentMemoryRecord }> = [];
    for (const agent of agents) {
      for (const mem of agent.memories ?? []) {
        rows.push({ agent, memory: mem });
      }
    }
    rows.sort((a, b) => b.memory.simMinutes - a.memory.simMinutes);
    return rows;
  }, [agents]);

  const filteredMemoryRows = useMemo(
    () =>
      filterMemories(allMemoryRows, {
        search: memorySearch,
        agentId: memoryAgentFilter,
        type: memoryTypeFilter,
        tone: memoryToneFilter,
        outcome: memoryOutcomeFilter,
        simRangeMinutes: memoryRangeFilter,
        currentSimMinutes: simMinutes,
      }),
    [
      allMemoryRows,
      memorySearch,
      memoryAgentFilter,
      memoryTypeFilter,
      memoryToneFilter,
      memoryOutcomeFilter,
      memoryRangeFilter,
      simMinutes,
    ]
  );

  return (
    <div className="space-y-5">
      {/* Section 1: Team Mood & Relationship Health Summary */}
      <section className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              Birim Bazlı Duygu ve İlişki Özeti
            </h2>
            <p className="text-xs text-[#575049] dark:text-slate-300 mt-0.5">
              Oda ortalamaları, uyumlu çalışan ikililer ve bağlam gerginliği yaşayan bağlantılar
            </p>
          </div>
          <div className="text-xs font-mono text-[#575049] dark:text-slate-300 flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#575049] dark:text-slate-400" />
            {formatFullSimTime(simMinutes)}
          </div>
        </div>

        {/* Team Averages Table */}
        <div className="overflow-x-auto border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#E6DEC8]/60 dark:bg-[#212634] border-b border-[#262320]/15 dark:border-slate-700/70 text-[#575049] dark:text-slate-300 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Oda / Birim</th>
                <th className="py-2.5 px-3 text-right">Kişi</th>
                <th className="py-2.5 px-3 text-right">Ort. Moral</th>
                <th className="py-2.5 px-3 text-right">Ort. Stres</th>
                <th className="py-2.5 px-3 text-right">Ort. Enerji</th>
                <th className="py-2.5 px-3 text-right">Ort. Güven</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262320]/10 dark:divide-slate-700/60">
              {teamMoodSummaries.map((row) => (
                <tr key={row.team.id} className="hover:bg-[#E6DEC8]/35 dark:hover:bg-[#212634]/70">
                  <td className="py-2.5 px-3 font-semibold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{
                        backgroundColor: TEAM_COLOR_PALETTE[row.team.color].primary,
                      }}
                    />
                    <span>{row.team.name}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#575049] dark:text-slate-300">
                    {row.count}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#389E73] dark:text-[#55C794]">
                    {row.avgMorale}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                      row.avgStress >= 55
                        ? 'text-[#D64545] dark:text-[#F07878]'
                        : 'text-[#262320] dark:text-[#F4EFE6]'
                    }`}
                  >
                    {row.avgStress}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#D99B26] dark:text-[#F0BA52]">
                    {row.avgEnergy}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#2B6CB0] dark:text-[#6DB3F2]">
                    {row.avgTrust}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Strongest Pairs & Tense/At-Risk Pairs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3.5 space-y-2.5 bg-[#F4EFE6]/60 dark:bg-[#12161F]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#389E73] dark:text-[#55C794]" />
                En Uyumlu İkililer
              </h3>
              <span className="text-[11px] text-[#575049] dark:text-slate-400">Skor 0–100</span>
            </div>
            {strongestPairs.length === 0 ? (
              <p className="text-xs text-[#575049] dark:text-slate-400 py-2">Kayıtlı ilişki bulunmuyor.</p>
            ) : (
              <div className="divide-y divide-[#262320]/10 dark:divide-slate-700/60">
                {strongestPairs.map(({ rel, score, thermal, src, tgt }) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      if (src && tgt) {
                        setPairAgentAId(src.id);
                        setPairAgentBId(tgt.id);
                      }
                    }}
                    className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634] px-1.5 rounded transition-colors"
                  >
                    <div className="text-xs font-medium text-[#262320] dark:text-[#F4EFE6] truncate">
                      {src?.name} <span className="text-[#575049] dark:text-slate-400">↔</span> {tgt?.name}
                      <span className="text-[11px] text-[#575049] dark:text-slate-400 ml-1.5">
                        · {rel.type}
                      </span>
                    </div>
                    <div className="text-xs font-mono font-bold tabular-nums shrink-0 text-[#389E73] dark:text-[#55C794]">
                      {score}/100 · {THERMAL_META[thermal].label}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3.5 space-y-2.5 bg-[#F4EFE6]/60 dark:bg-[#12161F]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#D64545] dark:text-[#F07878]" />
                En Gergin ve Risk Altındaki İlişkiler
              </h3>
              <span className="text-[11px] text-[#575049] dark:text-slate-400">Skor &lt; 45</span>
            </div>
            {atRiskOrTensePairs.length === 0 && suggestedPairs.length === 0 ? (
              <p className="text-xs text-[#575049] dark:text-slate-400 py-2">
                Şu an risk altında veya gergin bağlantı bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-[#262320]/10 dark:divide-slate-700/60">
                {atRiskOrTensePairs.map(({ rel, score, thermal, src, tgt }) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      if (src && tgt) {
                        setPairAgentAId(src.id);
                        setPairAgentBId(tgt.id);
                      }
                    }}
                    className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634] px-1.5 rounded transition-colors"
                  >
                    <div className="text-xs font-medium text-[#262320] dark:text-[#F4EFE6] truncate">
                      {src?.name} <span className="text-[#575049] dark:text-slate-400">↔</span> {tgt?.name}
                      <span className="text-[11px] text-[#575049] dark:text-slate-400 ml-1.5">
                        · {rel.type}
                      </span>
                    </div>
                    <div
                      className={`text-xs font-mono font-bold tabular-nums shrink-0 ${THERMAL_META[thermal].badgeText}`}
                    >
                      {score}/100 · {THERMAL_META[thermal].label}
                    </div>
                  </button>
                ))}

                {suggestedPairs.map(({ rel, score, src, tgt }) => (
                  <div
                    key={rel.id}
                    className="py-2 px-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="text-xs text-[#7B5208] dark:text-[#F0BA52] truncate">
                      <strong>Önerilen Bağ:</strong> {src?.name} ↔ {tgt?.name} ({score}/100)
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onApproveSuggestedRel(rel.id)}
                        className="px-2 py-1 text-[11px] font-medium text-white bg-[#389E73] hover:bg-[#2F8560] rounded flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        Onayla
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissSuggestedRel(rel.id)}
                        className="px-2 py-1 text-[11px] font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8] dark:bg-[#212634] hover:bg-[#DBD0B4] dark:hover:bg-[#2B3244] rounded flex items-center gap-1"
                      >
                        <X className="w-3 h-3" />
                        Reddet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2 & Section 3: Timeline & Two-Agent Pair Explorer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Section 2: Agent Mood Timeline */}
        <section className="xl:col-span-7 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
                PikselYakalı Ruh Hali Zaman Çizgisi
              </h2>
              <p className="text-xs text-[#575049] dark:text-slate-300 mt-0.5">
                Moral, stres, enerji ve güven değişimi ile tetikleyici vardiya olayları
              </p>
            </div>

            <select
              value={timelineAgent?.id ?? ''}
              onChange={(e) => setSelectedTimelineAgentId(e.target.value)}
              aria-label="Ruh hali zaman çizgisi için PikselYakalı seçin"
              className="px-3 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.role})
                </option>
              ))}
            </select>
          </div>

          {timelineAgent && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#161922] flex items-center justify-center shrink-0">
                    <PixelSprite
                      pixel={timelineAgent.pixel}
                      size={26}
                      visibleMood={timelineAgent.visibleMood}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-2">
                      <span>{timelineAgent.name}</span>
                      <span className="text-[#262320]/30 dark:text-slate-600">·</span>
                      <span
                        style={{
                          color: isDark
                            ? MOOD_META[timelineAgent.visibleMood ?? 'odakli'].darkTextColor
                            : MOOD_META[timelineAgent.visibleMood ?? 'odakli'].textColor,
                        }}
                      >
                        {MOOD_META[timelineAgent.visibleMood ?? 'odakli'].label}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#575049] dark:text-slate-300 tabular-nums">
                      Moral {timelineAgent.mood?.morale ?? 70} · Stres{' '}
                      {timelineAgent.mood?.stress ?? 25} · Enerji{' '}
                      {timelineAgent.mood?.energy ?? 75} · Güven{' '}
                      {timelineAgent.mood?.trust ?? 72}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectAgentInOffice(timelineAgent.id)}
                  className="text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:underline flex items-center gap-1 shrink-0"
                >
                  Ofiste Göster
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={moodChartData}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: chartTickColor }}
                      axisLine={{ stroke: chartGridColor }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 10, fill: chartTickColor }}
                      axisLine={{ stroke: chartGridColor }}
                    />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11, color: chartTickColor }} />
                    <Line
                      type="monotone"
                      dataKey="morale"
                      name="Moral"
                      stroke="#389E73"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="stress"
                      name="Stres"
                      stroke="#D64545"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="energy"
                      name="Enerji"
                      stroke="#D99B26"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="trust"
                      name="Güven"
                      stroke="#2B6CB0"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Event Trigger Annotations */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-300">
                  Duygu Kırılma Noktaları
                </h3>
                {moodBreakthroughEvents.length === 0 ? (
                  <p className="text-xs text-[#575049] dark:text-slate-400">Henüz kırılma olayı yok.</p>
                ) : (
                  <div className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 border border-[#262320]/15 dark:border-slate-700/70 rounded-lg max-h-40 overflow-y-auto bg-[#F4EFE6]/45 dark:bg-[#12161F]">
                    {moodBreakthroughEvents.map((pt) => {
                      const matchedMem = pt.memoryId
                        ? timelineAgent.memories?.find((m) => m.id === pt.memoryId)
                        : undefined;
                      const linkedHistory = matchedMem?.historyEntryId
                        ? historyById.get(matchedMem.historyEntryId)
                        : undefined;

                      return (
                        <div
                          key={pt.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] text-[#575049] dark:text-slate-400 mr-2 tabular-nums">
                              {pt.simTimeLabel}
                            </span>
                            <span className="font-medium text-[#262320] dark:text-[#F4EFE6]">
                              {pt.eventSummary}
                            </span>
                            <span className="text-[11px] text-[#575049] dark:text-slate-400 ml-2 tabular-nums">
                              (M:{pt.morale} S:{pt.stress})
                            </span>
                          </div>
                          {linkedHistory && (
                            <button
                              type="button"
                              onClick={() => onOpenHistoryEntry(linkedHistory)}
                              className="text-[11px] font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:underline shrink-0"
                            >
                              Diyalogu Aç
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Section 3: Two-Agent Relationship History Explorer */}
        <section className="xl:col-span-5 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              İki PikselYakalı İlişki Geçmişi Gezgini
            </h2>
            <p className="text-xs text-[#575049] dark:text-slate-300 mt-0.5">
              Seçilen ikili arasındaki skor gelişimi, çay ocağı sohbetleri ve gerilim anları
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={pairAgentAId}
              onChange={(e) => setPairAgentAId(e.target.value)}
              aria-label="Birinci PikselYakalı seçin"
              className="px-3 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              value={pairAgentBId}
              onChange={(e) => setPairAgentBId(e.target.value)}
              aria-label="İkinci PikselYakalı seçin"
              className="px-3 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
            >
              {agents
                .filter((a) => a.id !== pairAgentAId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </div>

          {pairRelationship ? (
            <div className="space-y-3">
              {(() => {
                const score = getRelationshipScore(pairRelationship);
                const thermal = getRelationshipThermalCategory(score);
                const tMeta = THERMAL_META[thermal];
                return (
                  <div className="p-3 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[#262320] dark:text-[#F4EFE6]">
                        {pairRelationship.type}
                      </span>
                      <span className="text-[#262320]/30 dark:text-slate-600 mx-1.5">·</span>
                      <span className="font-mono text-[#2B6CB0] dark:text-[#6DB3F2]">
                        {pairRelationship.connectionCode}
                      </span>
                      {pairRelationship.status === 'suggested' && (
                        <span className="text-[#D99B26] dark:text-[#F0BA52] font-medium ml-1.5">
                          · Önerilen Bağ
                        </span>
                      )}
                    </div>
                    <span className={`font-mono font-bold tabular-nums ${tMeta.badgeText}`}>
                      {score}/100 ({tMeta.label})
                    </span>
                  </div>
                );
              })()}

              {pairScoreChartData.length > 0 && (
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pairScoreChartData}
                      margin={{ top: 6, right: 8, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: chartTickColor }} axisLine={{ stroke: chartGridColor }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: chartTickColor }} axisLine={{ stroke: chartGridColor }} />
                      <Tooltip contentStyle={chartTooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="score"
                        name="İlişki Skoru"
                        stroke="#2B6CB0"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#575049] dark:text-slate-300 py-3 px-3 bg-[#F4EFE6] dark:bg-[#12161F] border border-dashed border-[#262320]/25 dark:border-slate-700/70 rounded-lg">
              Bu iki PikselYakalı arasında henüz tanımlı veya önerilen bir bağ bulunmuyor.
            </p>
          )}

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-300 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" />
              Ortak Diyaloglar ve Çatışma Anları ({pairSharedHistory.length})
            </h3>
            {pairSharedHistory.length === 0 ? (
              <p className="text-xs text-[#575049] dark:text-slate-400 py-4 text-center border border-dashed border-[#262320]/20 dark:border-slate-700/70 rounded-lg">
                Seçili iki PikselYakalı arasında kaydedilmiş ortak görüşme bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 border border-[#262320]/15 dark:border-slate-700/70 rounded-lg max-h-56 overflow-y-auto bg-[#F4EFE6]/45 dark:bg-[#12161F]">
                {pairSharedHistory.slice(0, 15).map((entry) => {
                  const isTense =
                    entry.tone === 'gergin' || entry.outcome === 'olumsuz';
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onOpenHistoryEntry(entry)}
                      className="w-full text-left p-2.5 hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634] transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-semibold truncate ${
                            isTense
                              ? 'text-[#D64545] dark:text-[#F07878]'
                              : 'text-[#262320] dark:text-[#F4EFE6]'
                          }`}
                        >
                          {entry.topic || entry.action}
                        </span>
                        <span className="font-mono text-[#575049] dark:text-slate-400 tabular-nums shrink-0">
                          {entry.simTimeLabel ?? entry.displayTime}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#575049] dark:text-slate-300 line-clamp-2">
                        {entry.decision || entry.details}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Section 4: Searchable & Filterable Agent Memory Browser */}
      <section className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-[#2B6CB0] dark:text-[#6DB3F2]" />
            <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              Araştırılabilir Vardiya Hafızası ({filteredMemoryRows.length})
            </h2>
          </div>
          <span className="text-xs text-[#575049] dark:text-slate-400 tabular-nums">
            Toplam {allMemoryRows.length} hafıza kaydı · PikselYakalı başına en fazla 50 kayıt tutulur
          </span>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#575049] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={memorySearch}
              onChange={(e) => setMemorySearch(e.target.value)}
              placeholder="Özet, isim, kod veya saat ara..."
              aria-label="Hafıza kayıtlarında ara"
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder:text-[#575049]/70 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          <select
            value={memoryAgentFilter}
            onChange={(e) => setMemoryAgentFilter(e.target.value)}
            aria-label="PikselYakalıya göre filtrele"
            className="px-2.5 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
          >
            <option value="all">Tüm PikselYakalılar</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={memoryTypeFilter}
            onChange={(e) =>
              setMemoryTypeFilter(e.target.value as 'all' | MemoryType)
            }
            aria-label="Olay türüne göre filtrele"
            className="px-2.5 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
          >
            <option value="all">Tüm Türler</option>
            {(Object.keys(MEMORY_TYPE_LABELS) as MemoryType[]).map((t) => (
              <option key={t} value={t}>
                {MEMORY_TYPE_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            value={memoryToneFilter}
            onChange={(e) =>
              setMemoryToneFilter(e.target.value as 'all' | MemoryTone)
            }
            aria-label="Tona göre filtrele"
            className="px-2.5 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
          >
            <option value="all">Tüm Tonlar</option>
            {(Object.keys(MEMORY_TONE_LABELS) as MemoryTone[]).map((t) => (
              <option key={t} value={t}>
                {MEMORY_TONE_LABELS[t]}
              </option>
            ))}
          </select>

          <div className="flex gap-1.5">
            <select
              value={memoryOutcomeFilter}
              onChange={(e) =>
                setMemoryOutcomeFilter(e.target.value as 'all' | MemoryOutcome)
              }
              aria-label="Sonuca göre filtrele"
              className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
            >
              <option value="all">Sonuç</option>
              {(Object.keys(MEMORY_OUTCOME_LABELS) as MemoryOutcome[]).map((o) => (
                <option key={o} value={o}>
                  {MEMORY_OUTCOME_LABELS[o]}
                </option>
              ))}
            </select>

            <select
              value={memoryRangeFilter}
              onChange={(e) =>
                setMemoryRangeFilter(
                  e.target.value as 'all' | 'last60' | 'last240' | 'today'
                )
              }
              aria-label="Simülasyon zaman aralığı"
              className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
            >
              <option value="all">Tüm Zamanlar</option>
              <option value="last60">Son 1 Saat</option>
              <option value="last240">Son 4 Saat</option>
              <option value="today">Bugün</option>
            </select>
          </div>
        </div>

        {/* Memory List */}
        {filteredMemoryRows.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#575049] dark:text-slate-400 border border-dashed border-[#262320]/20 dark:border-slate-700/70 rounded-lg">
            Seçili filtrelere uyan hafıza kaydı bulunamadı.
          </div>
        ) : (
          <div className="border border-[#262320]/15 dark:border-slate-700/70 rounded-lg divide-y divide-[#262320]/10 dark:divide-slate-700/60 max-h-[420px] overflow-y-auto bg-[#F4EFE6]/35 dark:bg-[#12161F]">
            {filteredMemoryRows.slice(0, 120).map(({ agent, memory }) => {
              const linkedHistory = memory.historyEntryId
                ? historyById.get(memory.historyEntryId)
                : undefined;
              const relatedNames = memory.relatedAgentIds
                .map((id) => agentById.get(id)?.name)
                .filter(Boolean)
                .join(', ');

              return (
                <div
                  key={`${agent.id}-${memory.id}`}
                  className="p-3 hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-mono text-[11px] text-[#575049] dark:text-slate-400 tabular-nums">
                        {memory.simTimeLabel}
                      </span>
                      <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                      <span className="font-semibold text-[#262320] dark:text-[#F4EFE6]">
                        {agent.name}
                      </span>
                      <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                      <span className="font-medium text-[#2B6CB0] dark:text-[#6DB3F2]">
                        {MEMORY_TYPE_LABELS[memory.type]}
                      </span>
                      <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                      <span
                        className={
                          memory.tone === 'gergin'
                            ? 'text-[#D64545] dark:text-[#F07878] font-medium'
                            : memory.tone === 'is_birlikci'
                              ? 'text-[#389E73] dark:text-[#55C794] font-medium'
                              : 'text-[#575049] dark:text-slate-300'
                        }
                      >
                        {MEMORY_TONE_LABELS[memory.tone]}
                      </span>
                      <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                      <span className="text-[#575049] dark:text-slate-300">
                        {MEMORY_OUTCOME_LABELS[memory.outcome]}
                      </span>
                      {relatedNames && (
                        <>
                          <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                          <span className="text-[#575049] dark:text-slate-400 truncate">
                            İlgili: {relatedNames}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-[#262320]/85 dark:text-slate-200 leading-relaxed">
                      {memory.summary}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-mono font-bold tabular-nums ${
                        memory.impactScore > 0
                          ? 'text-[#389E73] dark:text-[#55C794]'
                          : memory.impactScore < 0
                            ? 'text-[#D64545] dark:text-[#F07878]'
                            : 'text-[#575049] dark:text-slate-400'
                      }`}
                    >
                      {memory.impactScore > 0
                        ? `+${memory.impactScore}`
                        : memory.impactScore}
                    </span>

                    {linkedHistory && (
                      <button
                        type="button"
                        onClick={() => onOpenHistoryEntry(linkedHistory)}
                        className="px-2.5 py-1 text-[11px] font-medium text-[#2B6CB0] dark:text-[#6DB3F2] bg-[#2B6CB0]/10 dark:bg-[#2B6CB0]/20 hover:bg-[#2B6CB0]/20 dark:hover:bg-[#2B6CB0]/30 rounded-md transition-colors whitespace-nowrap"
                      >
                        Diyalogu Aç
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
