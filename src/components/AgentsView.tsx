import React, { useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, Network, Crown, ShieldCheck, Send, GitFork } from 'lucide-react';
import { Agent, Relationship, Team, TEAM_COLOR_PALETTE } from '../types';
import { PixelSprite } from './PixelSprite';

interface AgentsViewProps {
  teams: Team[];
  agents: Agent[];
  relationships: Relationship[];
  onAddAgent: () => void;
  onEditAgent: (agent: Agent) => void;
  onDeleteAgent: (agentId: string) => void;
  onOpenInSchema: (agentId: string) => void;
  onOpenManagerCommand: (targetAgentId?: string) => void;
  onOpenLeaderDelegate: (teamId: string) => void;
}

export const AgentsView: React.FC<AgentsViewProps> = ({
  teams,
  agents,
  relationships,
  onAddAgent,
  onEditAgent,
  onDeleteAgent,
  onOpenInSchema,
  onOpenManagerCommand,
  onOpenLeaderDelegate,
}) => {
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('all');

  const getTeam = (id: string) => teams.find((t) => t.id === id);

  const filteredAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agents.filter((agent) => {
      const teamOk = teamFilter === 'all' || agent.teamId === teamFilter;
      const qOk =
        !q ||
        agent.name.toLowerCase().includes(q) ||
        agent.role.toLowerCase().includes(q) ||
        agent.task.toLowerCase().includes(q) ||
        agent.agentCode.toLowerCase().includes(q) ||
        agent.modulePath.toLowerCase().includes(q);
      return teamOk && qOk;
    });
  }, [agents, search, teamFilter]);

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl px-4 sm:px-5 py-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#575049] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="İsim, ünvan, angarya veya kod ara..."
              className="pl-9 pr-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder:text-[#575049]/70 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B6CB0]/20 focus:border-[#2B6CB0] w-full"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            aria-label="Oda / Birim Filtresi"
            className="w-full sm:w-auto px-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
          >
            <option value="all">Tüm Birimler ({agents.length})</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({agents.filter((a) => a.teamId === t.id).length})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onAddAgent}
          className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Yeni PikselYaka İşe Al (Sıfır Yan Hak)
        </button>
      </div>

      {/* High-Density Agents Table */}
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/60 dark:bg-[#212634] text-xs font-semibold text-[#575049] dark:text-slate-300">
                <th className="py-3 px-4">PikselYakalı</th>
                <th className="py-3 px-4">Birim / Oda</th>
                <th className="py-3 px-4">Kademe & Ünvan</th>
                <th className="py-3 px-4">Atanan Görev</th>
                <th className="py-3 px-4">Kod Bağlantısı</th>
                <th className="py-3 px-4 text-right">Bağlantı</th>
                <th className="py-3 px-4 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 text-sm">
              {filteredAgents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#575049] dark:text-slate-400">
                    Arama kriterine uyan PikselYakalı bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredAgents.map((agent) => {
                  const team = getTeam(agent.teamId);
                  const palette = team
                    ? TEAM_COLOR_PALETTE[team.color]
                    : TEAM_COLOR_PALETTE.indigo;
                  const connCount = relationships.filter(
                    (r) => r.sourceId === agent.id || r.targetId === agent.id
                  ).length;

                  const isManager = agent.hierarchyTier === 'manager';
                  const isLead = agent.hierarchyTier === 'lead';

                  return (
                    <tr
                      key={agent.id}
                      className="hover:bg-[#E6DEC8]/40 dark:hover:bg-[#212634]/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-[#161922] border border-transparent dark:border-slate-700/60 flex items-center justify-center shrink-0">
                            <PixelSprite pixel={agent.pixel} size={28} />
                          </div>
                          <div>
                            <div className="font-semibold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-1.5">
                              {isManager && (
                                <Crown className="w-3.5 h-3.5 text-[#D99B26] dark:text-[#F0BA52] shrink-0" />
                              )}
                              {isLead && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#2B6CB0] dark:text-[#6DB3F2] shrink-0" />
                              )}
                              <span>{agent.name}</span>
                            </div>
                            <div className="text-xs font-mono text-[#2B6CB0] dark:text-[#6DB3F2]">
                              {agent.agentCode}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6]">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: palette.primary }}
                          />
                          {team?.name ?? 'Odasız'}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <div className="font-semibold text-[#262320] dark:text-[#F4EFE6]">
                          {isManager
                            ? 'Ofis Yöneticisi'
                            : isLead
                              ? 'Takım Lideri'
                              : 'Ekip Üyesi'}
                        </div>
                        <div className="text-[11px] text-[#575049] dark:text-slate-400">{agent.role}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <p className="text-xs text-[#575049] dark:text-slate-300 line-clamp-2">
                          {agent.task}
                        </p>
                        {agent.lastDirective && (
                          <p className="text-[11px] text-[#6B5CA5] dark:text-[#B4A7E8] mt-0.5 line-clamp-1">
                            Talimat: {agent.lastDirective}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-mono text-[#575049] dark:text-slate-400">
                          {agent.modulePath || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                        {connCount}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {isLead && (
                            <button
                              type="button"
                              onClick={() => onOpenLeaderDelegate(agent.teamId)}
                              className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#2B6CB0] dark:hover:text-[#6DB3F2] hover:bg-[#2B6CB0]/10 dark:hover:bg-[#2B6CB0]/20 rounded-lg transition-colors"
                              title="Alt Üyelere Görev Dağıt"
                            >
                              <GitFork className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenManagerCommand(isManager ? undefined : agent.id)
                            }
                            className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#6B5CA5] dark:hover:text-[#B4A7E8] hover:bg-[#6B5CA5]/10 dark:hover:bg-[#6B5CA5]/20 rounded-lg transition-colors"
                            title={
                              isManager
                                ? 'Ekip Üyeleriyle Konuş'
                                : 'Yönetici Talimatı Gönder'
                            }
                          >
                            <Send className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInSchema(agent.id)}
                            className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#2B6CB0] dark:hover:text-[#6DB3F2] hover:bg-[#2B6CB0]/10 dark:hover:bg-[#2B6CB0]/20 rounded-lg transition-colors"
                            title="Ağ Şemasında Göster"
                          >
                            <Network className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditAgent(agent)}
                            className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-lg transition-colors"
                            title="Düzenle"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAgent(agent.id)}
                            className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#D64545] dark:hover:text-[#F07878] hover:bg-[#D64545]/10 dark:hover:bg-[#D64545]/20 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
