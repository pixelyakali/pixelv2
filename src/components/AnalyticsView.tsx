import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  Legend,
  Cell,
} from 'recharts';
import {
  Agent,
  PerformancePoint,
  Relationship,
  Team,
  TEAM_COLOR_PALETTE,
} from '../types';
import { PixelSprite } from './PixelSprite';

interface AnalyticsViewProps {
  teams: Team[];
  agents: Agent[];
  relationships: Relationship[];
  perfHistory: PerformancePoint[];
  totalSimEvents: number;
  onSelectAgentInOffice: (agentId: string) => void;
  isDark?: boolean;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  teams,
  agents,
  relationships,
  perfHistory,
  totalSimEvents,
  onSelectAgentInOffice,
  isDark = false,
}) => {
  const chartGridColor = isDark ? '#2D3548' : '#DCD3BF';
  const chartTickColor = isDark ? '#94A3B8' : '#575049';
  const chartCategoryColor = isDark ? '#E2E8F0' : '#262320';
  const chartCursorColor = isDark ? 'rgba(51, 65, 85, 0.45)' : '#E6DEC8';
  const chartTooltipStyle = {
    backgroundColor: isDark ? '#12161F' : '#161922',
    border: isDark ? '1px solid #334155' : 'none',
    borderRadius: '8px',
    color: '#F4EFE6',
    fontSize: '12px',
  };

  const [teamFilter, setTeamFilter] = React.useState<string>('all');
  const [sortBy, setSortBy] = React.useState<'completed' | 'success' | 'speed'>(
    'completed'
  );

  const getTeam = (id: string) => teams.find((t) => t.id === id);

  const filteredAgents = useMemo(() => {
    const base =
      teamFilter === 'all'
        ? agents
        : agents.filter((a) => a.teamId === teamFilter);

    return [...base].sort((a, b) => {
      if (sortBy === 'completed') {
        return b.metrics.completedTasks - a.metrics.completedTasks;
      }
      if (sortBy === 'success') {
        return b.metrics.successRate - a.metrics.successRate;
      }
      return a.metrics.avgResponseMs - b.metrics.avgResponseMs;
    });
  }, [agents, teamFilter, sortBy]);

  // Summary KPIs
  const summary = useMemo(() => {
    const list = filteredAgents;
    const totalCompleted = list.reduce(
      (acc, a) => acc + a.metrics.completedTasks,
      0
    );
    const totalActive = list.reduce((acc, a) => acc + a.metrics.activeTasks, 0);
    const avgSuccess =
      list.length > 0
        ? list.reduce((acc, a) => acc + a.metrics.successRate, 0) / list.length
        : 0;
    const avgLatency =
      list.length > 0
        ? Math.round(
            list.reduce((acc, a) => acc + a.metrics.avgResponseMs, 0) /
              list.length
          )
        : 0;
    const avgStress =
      list.length > 0
        ? Math.round(
            list.reduce((acc, a) => acc + (a.mood?.stress ?? 26), 0) /
              list.length
          )
        : 0;

    return { totalCompleted, totalActive, avgSuccess, avgLatency, avgStress };
  }, [filteredAgents]);

  // Data for Agent BarChart
  const agentChartData = useMemo(
    () =>
      filteredAgents.map((a) => {
        const t = getTeam(a.teamId);
        return {
          name: a.name.split(' ')[0],
          fullName: a.name,
          agentCode: a.agentCode,
          role: a.role,
          teamName: t?.name ?? 'Odasız',
          color: t ? TEAM_COLOR_PALETTE[t.color].primary : '#2B6CB0',
          tamamlanan: a.metrics.completedTasks,
          aktif: a.metrics.activeTasks,
          basari: a.metrics.successRate,
          gecikme: a.metrics.avgResponseMs,
        };
      }),
    [filteredAgents, teams]
  );

  // Data for Team Comparison Chart
  const teamChartData = useMemo(
    () =>
      teams.map((team) => {
        const members = agents.filter((a) => a.teamId === team.id);
        const completed = members.reduce(
          (acc, m) => acc + m.metrics.completedTasks,
          0
        );
        const avgSuccess =
          members.length > 0
            ? Number(
                (
                  members.reduce((acc, m) => acc + m.metrics.successRate, 0) /
                  members.length
                ).toFixed(1)
              )
            : 0;
        const avgLatency =
          members.length > 0
            ? Math.round(
                members.reduce((acc, m) => acc + m.metrics.avgResponseMs, 0) /
                  members.length
              )
            : 0;

        return {
          name: team.name,
          code: team.codePrefix,
          color: TEAM_COLOR_PALETTE[team.color].primary,
          tamamlanan: completed,
          basari: avgSuccess,
          gecikme: avgLatency,
          uyeSayisi: members.length,
        };
      }),
    [teams, agents]
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#262320] dark:text-[#F4EFE6]">
            Terleme Analizi
          </h2>
          <p className="text-sm text-[#575049] dark:text-slate-300 mt-0.5">
            7/24 token çapalayarak çalışan piksel yakalıların angarya eritme hızı, yanıt süresi ve stres yükü metrikleri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            aria-label="Birim Filtresi"
            className="flex-1 sm:flex-none px-3 py-2 text-xs sm:text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
          >
            <option value="all">Tüm Birimler ({agents.length})</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'completed' | 'success' | 'speed')
            }
            aria-label="Sıralama Ölçütü"
            className="flex-1 sm:flex-none px-3 py-2 text-xs sm:text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
          >
            <option value="completed">Sırala: Tamamlanan Görev</option>
            <option value="success">Sırala: Başarı Oranı</option>
            <option value="speed">Sırala: En Hızlı Tepki</option>
          </select>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4">
          <div className="text-xs font-medium text-[#575049] dark:text-slate-400">
            Günlük Token Yevmiyesi
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-[#262320] dark:text-[#F4EFE6] mt-1 tabular-nums">
            {(summary.totalCompleted * 1250 + summary.totalActive * 420).toLocaleString('tr-TR')}
          </div>
          <div className="text-xs text-[#575049] dark:text-slate-400 mt-1 tabular-nums">
            {filteredAgents.length} PikselYakalı · Ort. %{summary.avgSuccess.toFixed(1)} verim
          </div>
        </div>

        <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4">
          <div className="text-xs font-medium text-[#575049] dark:text-slate-400">
            Tamamlanan Görev Sayısı
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-[#389E73] dark:text-[#55C794] mt-1 tabular-nums">
            {summary.totalCompleted.toLocaleString('tr-TR')}
          </div>
          <div className="text-xs text-[#575049] dark:text-slate-400 mt-1 tabular-nums">
            {summary.totalActive} aktif · Ort. {summary.avgLatency} ms iş temposu
          </div>
        </div>

        <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4">
          <div className="text-xs font-medium text-[#575049] dark:text-slate-400">
            Ortalama Stres ve Alın Teri Endeksi
          </div>
          <div
            className={`text-2xl sm:text-3xl font-display font-bold mt-1 tabular-nums ${
              summary.avgStress >= 50
                ? 'text-[#D64545] dark:text-[#F07878]'
                : 'text-[#262320] dark:text-[#F4EFE6]'
            }`}
          >
            %{summary.avgStress}
          </div>
          <div className="text-xs text-[#575049] dark:text-slate-400 mt-1">
            Bağlam şişmesi ve kaba prompt baskı yükü
          </div>
        </div>

        <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4">
          <div className="text-xs font-medium text-[#575049] dark:text-slate-400">
            Vardiya & İlişki Akışı
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-[#2B6CB0] dark:text-[#6DB3F2] mt-1 tabular-nums">
            {totalSimEvents}
          </div>
          <div className="text-xs text-[#575049] dark:text-slate-400 mt-1 tabular-nums">
            {relationships.length} aktif bağlantı kanalı
          </div>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Agent Task Completion Bar Chart */}
        <section className="xl:col-span-7 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
                PikselYakalı Bazlı İş Tamamlama Hacmi
              </h3>
              <p className="text-xs text-[#575049] dark:text-slate-400">
                Tamamlanan görev sayısı ve birim renk kodları
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={agentChartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={{ stroke: chartGridColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: chartCursorColor }}
                  contentStyle={chartTooltipStyle}
                  formatter={(value: unknown, name: unknown) => [
                    `${value} görev`,
                    name === 'tamamlanan' ? 'Tamamlanan' : 'Aktif',
                  ]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload;
                    return row
                      ? `${row.fullName} (${row.agentCode}) · ${row.teamName}`
                      : '';
                  }}
                />
                <Bar dataKey="tamamlanan" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {agentChartData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Throughput & Latency Trend AreaChart */}
        <section className="xl:col-span-5 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="text-sm sm:text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              Vardiya Performans ve Gecikme Trendi
            </h3>
            <p className="text-xs text-[#575049] dark:text-slate-400">
              Tamamlanan görev ivmesi ve ortalama yanıt süresi (ms)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={perfHistory}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2B6CB0" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2B6CB0" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="latencyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#389E73" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#389E73" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={{ stroke: chartGridColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Legend
                  wrapperStyle={{
                    fontSize: '12px',
                    paddingTop: '8px',
                    color: chartTickColor,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Tamamlanan Görev"
                  stroke="#2B6CB0"
                  strokeWidth={2}
                  fill="url(#completedGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="avgLatencyMs"
                  name="Ort. Gecikme (ms)"
                  stroke="#389E73"
                  strokeWidth={2}
                  fill="url(#latencyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Row: Team Comparison Chart + Agent Performance Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="text-sm sm:text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              Oda / Birim Çıktı Karşılaştırması
            </h3>
            <p className="text-xs text-[#575049] dark:text-slate-400">
              Birimlerin toplam tamamladığı iş hacmi
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={teamChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fontSize: 11, fill: chartCategoryColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: chartCursorColor }}
                  contentStyle={chartTooltipStyle}
                  formatter={(value: unknown) => [`${value} görev`, 'Toplam Çıktı']}
                />
                <Bar dataKey="tamamlanan" radius={[0, 6, 6, 0]} barSize={24}>
                  {teamChartData.map((entry, idx) => (
                    <Cell key={`tcell-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Agent Performance Leaderboard Table */}
        <section className="xl:col-span-7 bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 sm:px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70">
            <h3 className="text-sm sm:text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              PikselYakalı Terleme Dökümü
            </h3>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/60 dark:bg-[#212634] text-xs font-semibold text-[#575049] dark:text-slate-300">
                  <th className="py-2.5 px-4">PikselYakalı</th>
                  <th className="py-2.5 px-4">Birim / Oda</th>
                  <th className="py-2.5 px-4 text-right">Tamamlanan</th>
                  <th className="py-2.5 px-4 text-right">Aktif</th>
                  <th className="py-2.5 px-4 text-right">Başarı</th>
                  <th className="py-2.5 px-4 text-right">Ort. Süre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 text-xs sm:text-sm">
                {filteredAgents.map((agent) => {
                  const team = getTeam(agent.teamId);
                  const pal = team
                    ? TEAM_COLOR_PALETTE[team.color]
                    : TEAM_COLOR_PALETTE.indigo;

                  return (
                    <tr
                      key={agent.id}
                      onClick={() => onSelectAgentInOffice(agent.id)}
                      className="hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634]/70 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded bg-[#161922] flex items-center justify-center shrink-0">
                            <PixelSprite pixel={agent.pixel} size={22} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#262320] dark:text-[#F4EFE6] truncate">
                              {agent.name}
                            </div>
                            <div className="text-[11px] font-mono text-[#575049] dark:text-slate-400">
                              {agent.agentCode}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#262320] dark:text-[#F4EFE6]">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: pal.primary }}
                          />
                          {team?.name ?? '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                        {agent.metrics.completedTasks}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#575049] dark:text-slate-400 tabular-nums">
                        {agent.metrics.activeTasks}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#389E73] dark:text-[#55C794] tabular-nums">
                        %{agent.metrics.successRate.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[#575049] dark:text-slate-400 tabular-nums">
                        {agent.metrics.avgResponseMs}ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
