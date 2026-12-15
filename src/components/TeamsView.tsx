import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Users,
  Crown,
  ShieldCheck,
  Send,
  GitFork,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Agent, HistoryEntry, Team, TEAM_COLOR_PALETTE } from '../types';
import { PixelSprite } from './PixelSprite';

interface TeamsViewProps {
  teams: Team[];
  agents: Agent[];
  historyLogs: HistoryEntry[];
  onAddTeam: () => void;
  onEditTeam: (team: Team) => void;
  onDeleteTeam: (teamId: string) => void;
  onAddAgentToTeam: (teamId: string) => void;
  onSelectAgent: (agentId: string) => void;
  onOpenManagerCommand: (targetAgentId?: string) => void;
  onOpenLeaderDelegate: (teamId: string) => void;
  onPromoteTeamLead: (teamId: string, agentId: string) => void;
}

export const TeamsView: React.FC<TeamsViewProps> = ({
  teams,
  agents,
  historyLogs,
  onAddTeam,
  onEditTeam,
  onDeleteTeam,
  onAddAgentToTeam,
  onSelectAgent,
  onOpenManagerCommand,
  onOpenLeaderDelegate,
  onPromoteTeamLead,
}) => {
  const [statsExpanded, setStatsExpanded] = useState(true);
  const managerAgent = agents.find((a) => a.hierarchyTier === 'manager');
  const operationalTeams = teams.filter(
    (t) => !t.isExecutive && t.id !== managerAgent?.teamId
  );
  const executiveTeam = teams.find(
    (t) => t.isExecutive || t.id === managerAgent?.teamId
  );

  const leaderStats = useMemo(() => {
    const rows = operationalTeams.map((team) => {
      const teamAgents = agents.filter((a) => a.teamId === team.id);
      const leader =
        teamAgents.find((a) => a.hierarchyTier === 'lead') ??
        teamAgents.find((a) => {
          const r = a.role.toLowerCase();
          return r.includes('şef') || r.includes('lider');
        }) ??
        null;
      const subordinates = teamAgents.filter((a) => a.id !== leader?.id);
      const teamAgentIds = new Set(teamAgents.map((a) => a.id));

      const activeTasksTotal = teamAgents.reduce(
        (sum, a) => sum + (a.metrics?.activeTasks ?? 0),
        0
      );
      const subordinateActiveTasks = subordinates.reduce(
        (sum, a) => sum + (a.metrics?.activeTasks ?? 0),
        0
      );
      const completedTasksTotal = teamAgents.reduce(
        (sum, a) => sum + (a.metrics?.completedTasks ?? 0),
        0
      );
      const avgSuccessRate =
        teamAgents.length > 0
          ? teamAgents.reduce((sum, a) => sum + (a.metrics?.successRate ?? 96), 0) /
            teamAgents.length
          : 0;

      const delegationLogs = historyLogs.filter((entry) => {
        if (entry.category !== 'visit') return false;
        const isDelegationAction =
          entry.action.includes('Görev Dağıtımı') ||
          entry.action.includes('Görev Takibi') ||
          entry.action.includes('Takım Lideri') ||
          entry.action.includes('Vardiya Şefi');
        if (!isDelegationAction) return false;
        if (leader && entry.participantIds?.[0] === leader.id) return true;
        return entry.entityCode === team.codePrefix;
      });

      const managerDirectiveCount = historyLogs.filter((entry) => {
        if (
          entry.action !== 'Kahya Talimatı' &&
          entry.action !== 'Yönetici Talimatı'
        ) {
          return false;
        }
        return (entry.participantIds ?? []).some((pid) => teamAgentIds.has(pid));
      }).length;

      const lastDelegation = delegationLogs[0] ?? null;

      return {
        team,
        leader,
        subordinates,
        teamAgentCount: teamAgents.length,
        activeTasksTotal,
        subordinateActiveTasks,
        completedTasksTotal,
        avgSuccessRate,
        delegationCount: delegationLogs.length,
        managerDirectiveCount,
        lastDelegation,
      };
    });

    const maxActiveLoad = Math.max(
      1,
      ...rows.map((r) => r.activeTasksTotal)
    );
    const totalActiveTasks = rows.reduce((s, r) => s + r.activeTasksTotal, 0);
    const totalSubordinates = rows.reduce((s, r) => s + r.subordinates.length, 0);
    const totalDelegations = rows.reduce((s, r) => s + r.delegationCount, 0);
    const overallSuccess =
      rows.length > 0
        ? rows.reduce((s, r) => s + r.avgSuccessRate, 0) / rows.length
        : 0;

    return {
      rows,
      maxActiveLoad,
      totalActiveTasks,
      totalSubordinates,
      totalDelegations,
      overallSuccess,
    };
  }, [operationalTeams, agents, historyLogs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl px-5 py-4">
        <div>
          <h2 className="text-lg font-bold text-[#262320] dark:text-[#F4EFE6]">
            Odalar, Takım Liderleri ve Hiyerarşi
          </h2>
          <p className="text-sm text-[#575049] dark:text-slate-300 mt-0.5">
            Ofis Yöneticisi her ajanla konuşup talimat verir; Takım Liderleri ise kendi odalarındaki ekip üyelerine görevleri dağıtır.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {managerAgent && (
            <button
              type="button"
              onClick={() => onOpenManagerCommand()}
              className="px-3.5 py-2 text-sm font-medium text-[#6B5CA5] dark:text-[#B4A7E8] bg-[#6B5CA5]/10 hover:bg-[#6B5CA5]/20 border border-[#6B5CA5]/30 dark:border-[#6B5CA5]/45 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Yönetici Talimatı Ver
            </button>
          )}
          <button
            type="button"
            onClick={onAddTeam}
            className="px-4 py-2 text-sm font-medium text-white bg-[#262320] hover:bg-[#3A3530] dark:bg-[#2B6CB0] dark:hover:bg-[#357AC5] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Yeni Oda Oluştur
          </button>
        </div>
      </div>

      {/* Office Manager Command Card */}
      {managerAgent && (
        <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-[#161922] border border-transparent dark:border-slate-700/60 flex items-center justify-center shrink-0">
              <PixelSprite pixel={managerAgent.pixel} size={40} animate />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Crown className="w-4 h-4 text-[#D99B26] dark:text-[#F0BA52] shrink-0" />
                <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
                  {managerAgent.name}
                </h3>
                <span aria-hidden="true" className="text-[#262320]/30 dark:text-slate-600">·</span>
                <span className="text-xs font-semibold text-[#6B5CA5] dark:text-[#B4A7E8]">
                  {managerAgent.role}
                </span>
                <span aria-hidden="true" className="text-[#262320]/30 dark:text-slate-600">·</span>
                <span className="text-xs font-mono text-[#575049] dark:text-slate-400">
                  {managerAgent.agentCode}
                </span>
              </div>
              <p className="text-sm text-[#575049] dark:text-slate-300 mt-1">
                {managerAgent.task}
              </p>
              <div className="text-xs text-[#575049] dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                <span>{executiveTeam?.name ?? 'Yönetim Ofisi'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {operationalTeams.length} oda ve {Math.max(0, agents.length - 1)} PikselYakalıya doğrudan erişim
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelectAgent(managerAgent.id)}
              className="px-3 py-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8] dark:bg-[#212634] hover:bg-[#DBD0B4] dark:hover:bg-[#2B3244] rounded-lg transition-colors"
            >
              Ofiste Odakla
            </button>
            <button
              type="button"
              onClick={() => onOpenManagerCommand()}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              PikselYakalı ile Konuş / Talimat Ver
            </button>
          </div>
        </div>
      )}

      {/* Dedicated Sub-Panel: Task Distribution & Delegation Stats Per Team Leader */}
      {operationalTeams.length > 0 && (
        <section className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#262320]/15 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BarChart3 className="w-4 h-4 text-[#2B6CB0] dark:text-[#6DB3F2] shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-[#262320] dark:text-[#F4EFE6]">
                  Takım Lideri Görev Dağıtımı ve İstatistik Özeti
                </h3>
                <div className="text-xs text-[#575049] dark:text-slate-300 flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                  <span>{leaderStats.rows.length} aktif oda</span>
                  <span aria-hidden="true">·</span>
                  <span>{leaderStats.totalSubordinates} ekip üyesi</span>
                  <span aria-hidden="true">·</span>
                  <span>{leaderStats.totalActiveTasks} aktif görev</span>
                  <span aria-hidden="true">·</span>
                  <span>{leaderStats.totalDelegations} kayıtlı dağıtım</span>
                  <span aria-hidden="true">·</span>
                  <span>Ortalama başarı %{leaderStats.overallSuccess.toFixed(1)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStatsExpanded((prev) => !prev)}
              className="px-2.5 py-1.5 text-xs font-medium text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg transition-colors flex items-center gap-1 shrink-0"
            >
              {statsExpanded ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  Gizle
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  Göster
                </>
              )}
            </button>
          </div>

          {statsExpanded && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/60 dark:bg-[#212634] text-[11px] font-semibold text-[#575049] dark:text-slate-300">
                    <th className="py-2.5 px-4">Oda & Takım Lideri</th>
                    <th className="py-2.5 px-4">Üye & Aktif İş Yükü</th>
                    <th className="py-2.5 px-4 text-right">Tamamlanan · Başarı</th>
                    <th className="py-2.5 px-4 text-right">Dağıtım · Yönetici</th>
                    <th className="py-2.5 px-4">Son Görev Dağıtımı</th>
                    <th className="py-2.5 px-4 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 text-xs">
                  {leaderStats.rows.map((row) => {
                    const palette = TEAM_COLOR_PALETTE[row.team.color];
                    const loadPercent = Math.round(
                      (row.activeTasksTotal / leaderStats.maxActiveLoad) * 100
                    );

                    return (
                      <tr
                        key={`stat-${row.team.id}`}
                        className="hover:bg-[#E6DEC8]/35 dark:hover:bg-[#212634]/70 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 min-w-[190px]">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: palette.primary }}
                            />
                            {row.leader ? (
                              <button
                                type="button"
                                onClick={() => onSelectAgent(row.leader!.id)}
                                className="flex items-center gap-2 text-left group min-w-0"
                              >
                                <div className="w-7 h-7 rounded bg-[#161922] border border-transparent dark:border-slate-700/60 flex items-center justify-center shrink-0">
                                  <PixelSprite pixel={row.leader.pixel} size={20} />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#262320] dark:text-[#F4EFE6] group-hover:text-[#2B6CB0] dark:group-hover:text-[#6DB3F2] truncate">
                                    {row.leader.name}
                                  </div>
                                  <div className="text-[11px] text-[#575049] dark:text-slate-400 truncate">
                                    {row.team.name} ·{' '}
                                    <span className="font-mono">{row.team.codePrefix}</span>
                                  </div>
                                </div>
                              </button>
                            ) : (
                              <div>
                                <div className="font-semibold text-[#D99B26] dark:text-[#F0BA52]">
                                  Lider atanmamış
                                </div>
                                <div className="text-[11px] text-[#575049] dark:text-slate-400">
                                  {row.team.name}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 min-w-[180px]">
                          <div className="flex items-center justify-between gap-2 text-[#575049] dark:text-slate-300 tabular-nums mb-1">
                            <span>
                              <strong className="text-[#262320] dark:text-[#F4EFE6]">{row.subordinates.length}</strong> üye
                            </span>
                            <span className="font-mono text-[11px] text-[#575049] dark:text-slate-400">
                              {row.activeTasksTotal} aktif ({row.subordinateActiveTasks} ekip)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-[#E6DEC8] dark:bg-slate-700/70 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.max(8, loadPercent)}%`,
                                backgroundColor: palette.primary,
                              }}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                          <span className="font-mono font-semibold text-[#262320] dark:text-[#F4EFE6]">
                            {row.completedTasksTotal}
                          </span>
                          <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600 mx-1.5">·</span>
                          <span className="font-mono font-semibold text-[#389E73] dark:text-[#55C794]">
                            %{row.avgSuccessRate.toFixed(1)}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                          <span className="font-mono font-semibold text-[#2B6CB0] dark:text-[#6DB3F2]">
                            {row.delegationCount}
                          </span>
                          <span className="text-[#575049] dark:text-slate-400"> dağıtım</span>
                          <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600 mx-1.5">·</span>
                          <span className="font-mono font-semibold text-[#6B5CA5] dark:text-[#B4A7E8]">
                            {row.managerDirectiveCount}
                          </span>
                          <span className="text-[#575049] dark:text-slate-400"> talimat</span>
                        </td>

                        <td className="py-3 px-4 max-w-[260px]">
                          {row.lastDelegation ? (
                            <div className="min-w-0">
                              <div className="text-[11px] font-medium text-[#262320] dark:text-[#F4EFE6] truncate">
                                {row.lastDelegation.topic ?? row.lastDelegation.action}
                              </div>
                              <div className="text-[11px] text-[#575049] dark:text-slate-400 truncate tabular-nums">
                                {row.lastDelegation.displayTime.split(' ')[1] ??
                                  row.lastDelegation.displayTime}{' '}
                                · {row.lastDelegation.entityName}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#575049]/70 dark:text-slate-500">
                              Henüz dağıtım kaydı yok
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {row.leader && row.subordinates.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => onOpenLeaderDelegate(row.team.id)}
                              className="px-2.5 py-1 text-[11px] font-medium text-[#2B6CB0] dark:text-[#6DB3F2] bg-[#2B6CB0]/10 dark:bg-[#2B6CB0]/15 hover:bg-[#2B6CB0]/20 border border-[#2B6CB0]/30 dark:border-[#2B6CB0]/40 rounded-md transition-colors inline-flex items-center gap-1"
                            >
                              <GitFork className="w-3 h-3" />
                              Görev Dağıt
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#575049]/60 dark:text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {operationalTeams.length === 0 ? (
        <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl py-16 px-6 text-center">
          <Users className="w-10 h-10 text-[#575049] dark:text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
            Henüz operasyon odası oluşturulmadı
          </h3>
          <p className="text-sm text-[#575049] dark:text-slate-300 mb-4 max-w-md mx-auto">
            PikselYakalıları gruplamak, takım lideri atamak ve ofis katında yeni oda açmak için ilk odayı oluşturun.
          </p>
          <button
            type="button"
            onClick={onAddTeam}
            className="px-4 py-2 text-sm font-medium text-white bg-[#262320] hover:bg-[#3A3530] dark:bg-[#2B6CB0] dark:hover:bg-[#357AC5] rounded-lg transition-colors"
          >
            Oda Oluştur
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {operationalTeams.map((team) => {
            const palette = TEAM_COLOR_PALETTE[team.color];
            const teamAgents = agents.filter((a) => a.teamId === team.id);
            const leader =
              teamAgents.find((a) => a.hierarchyTier === 'lead') ??
              teamAgents.find((a) => {
                const r = a.role.toLowerCase();
                return r.includes('şef') || r.includes('lider');
              });
            const subordinates = teamAgents.filter((a) => a.id !== leader?.id);

            return (
              <div
                key={team.id}
                className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl flex flex-col overflow-hidden"
              >
                <div className="p-5 flex-1 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        />
                        <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                          {team.name}
                        </h3>
                      </div>
                      <div className="text-xs text-[#575049] dark:text-slate-400 mt-1 flex items-center gap-2">
                        <span className="font-mono text-[#262320] dark:text-slate-200">{team.codePrefix}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{teamAgents.length} PikselYakalı</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditTeam(team)}
                        className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg transition-colors"
                        title="Odayı Düzenle"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTeam(team.id)}
                        className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#D64545] dark:hover:text-[#F07878] hover:bg-[#D64545]/10 rounded-lg transition-colors"
                        title="Odayı Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[#575049] dark:text-slate-300 leading-relaxed">
                    {team.description || 'Oda açıklaması eklenmemiş.'}
                  </p>

                  {/* Team Leader Slot */}
                  <div className="pt-3 border-t border-[#262320]/10 dark:border-slate-700/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#575049] dark:text-slate-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#2B6CB0] dark:text-[#6DB3F2]" />
                        Takım Lideri
                      </span>
                      {leader && subordinates.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenLeaderDelegate(team.id)}
                          className="text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:underline flex items-center gap-1"
                        >
                          <GitFork className="w-3.5 h-3.5" />
                          Alt Üyelere Görev Dağıt
                        </button>
                      )}
                    </div>

                    {leader ? (
                      <div className="p-2.5 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectAgent(leader.id)}
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                        >
                          <div className="w-8 h-8 rounded bg-[#161922] flex items-center justify-center shrink-0">
                            <PixelSprite pixel={leader.pixel} size={22} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                              {leader.name}
                            </div>
                            <div className="text-[11px] text-[#575049] dark:text-slate-300 truncate">
                              {leader.task}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenManagerCommand(leader.id)}
                          className="px-2 py-1 text-[11px] font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-md shrink-0"
                          title="Ofis Yöneticisinden Takım Liderine talimat gönder"
                        >
                          Talimat Ver
                        </button>
                      </div>
                    ) : teamAgents.length > 0 ? (
                      <div className="p-2.5 bg-[#D99B26]/12 border border-[#D99B26]/35 rounded-lg flex items-center justify-between gap-2">
                        <span className="text-xs text-[#7B5208] dark:text-[#F0BA52]">
                          Takım lideri atanmamış.
                        </span>
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) {
                              onPromoteTeamLead(team.id, e.target.value);
                            }
                          }}
                          className="px-2 py-1 text-xs bg-[#FAF7F0] dark:bg-[#181C26] border border-[#D99B26]/40 rounded text-[#262320] dark:text-[#F4EFE6]"
                        >
                          <option value="" disabled>
                            Lider Seç...
                          </option>
                          {teamAgents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <p className="text-xs text-[#575049]/70 dark:text-slate-400">
                        Önce bu odaya bir Takım Lideri ekleyin.
                      </p>
                    )}
                  </div>

                  {/* Subordinate Team Members */}
                  <div className="pt-2 border-t border-[#262320]/10 dark:border-slate-700/60">
                    <div className="text-xs font-semibold text-[#575049] dark:text-slate-300 mb-2">
                      Ekip Üyeleri ({subordinates.length})
                    </div>
                    {subordinates.length === 0 ? (
                      <p className="text-xs text-[#575049]/70 dark:text-slate-400">
                        Lider altında henüz başka ekip üyesi bulunmuyor.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {subordinates.map((agent) => (
                          <div
                            key={agent.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[#262320]/12 dark:border-slate-700/70 hover:bg-[#E6DEC8]/35 dark:hover:bg-[#212634] transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectAgent(agent.id)}
                              className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                            >
                              <div className="w-7 h-7 rounded bg-[#161922] flex items-center justify-center shrink-0">
                                <PixelSprite pixel={agent.pixel} size={20} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] truncate">
                                  {agent.name}{' '}
                                  <span className="font-normal text-[#575049] dark:text-slate-400">
                                    · {agent.role}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#575049] dark:text-slate-400 truncate">
                                  {agent.task}
                                </div>
                              </div>
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onPromoteTeamLead(team.id, agent.id)}
                                className="px-2 py-1 text-[10px] font-medium text-[#575049] dark:text-slate-300 hover:text-[#2B6CB0] dark:hover:text-[#6DB3F2] hover:bg-[#2B6CB0]/10 dark:hover:bg-[#2B6CB0]/20 rounded"
                                title="Takım Lideri Yap"
                              >
                                Lider Yap
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenManagerCommand(agent.id)}
                                className="px-2 py-1 text-[10px] font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded"
                                title="Yönetici Talimatı Ver"
                              >
                                Talimat
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 bg-[#E6DEC8]/50 dark:bg-[#212634]/80 border-t border-[#262320]/15 dark:border-slate-700/70 flex items-center justify-between">
                  <span className="text-xs text-[#575049] dark:text-slate-300 tabular-nums">
                    Toplam {teamAgents.length} PikselYakalı
                  </span>
                  <div className="flex items-center gap-3">
                    {leader && subordinates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenLeaderDelegate(team.id)}
                        className="text-xs font-medium text-[#262320] dark:text-[#F4EFE6] hover:text-[#2B6CB0] dark:hover:text-[#6DB3F2] flex items-center gap-1"
                      >
                        <GitFork className="w-3.5 h-3.5" />
                        Görev Dağıt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAddAgentToTeam(team.id)}
                      className="text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      İşe Al
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
