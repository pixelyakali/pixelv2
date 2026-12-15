import React, { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  Zap,
  Trash2,
  History,
} from 'lucide-react';
import { SimulationEvent, SimulationLogLevel } from '../types';
import { TokenOcagiCrest } from './PixelSprite';

interface SimulationLogPanelProps {
  logs: SimulationEvent[];
  isRunning: boolean;
  speed: 1 | 2;
  onToggleRunning: () => void;
  onToggleSpeed: () => void;
  onTriggerOnce: () => void;
  onClearLogs: () => void;
  onSelectAgent: (agentId: string) => void;
  onOpenHistory?: () => void;
}

const LEVEL_META: Record<
  SimulationLogLevel,
  { label: string; prefix: string; colorClass: string }
> = {
  task: { label: 'Görev', prefix: 'GÖREV', colorClass: 'text-[#55C794]' },
  link: { label: 'Bağlantı', prefix: 'AKTAR', colorClass: 'text-[#6DB3F2]' },
  check: { label: 'Kontrol', prefix: 'KONTROL', colorClass: 'text-[#D99B26]' },
  warn: { label: 'Uyarı', prefix: 'UYARI', colorClass: 'text-[#E06D3B]' },
};

export const SimulationLogPanel: React.FC<SimulationLogPanelProps> = ({
  logs,
  isRunning,
  speed,
  onToggleRunning,
  onToggleSpeed,
  onTriggerOnce,
  onClearLogs,
  onSelectAgent,
  onOpenHistory,
}) => {
  const [filterLevel, setFilterLevel] = useState<'all' | SimulationLogLevel>('all');

  const filteredLogs = useMemo(() => {
    if (filterLevel === 'all') return logs;
    return logs.filter((l) => l.level === filterLevel);
  }, [logs, filterLevel]);

  return (
    <section className="bg-[#161922] border border-[#262320] dark:border-slate-700/80 rounded-xl overflow-hidden flex flex-col">
      {/* Terminal Header & Simulation Controls */}
      <div className="px-3 sm:px-4 py-2.5 bg-[#212634] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <TokenOcagiCrest size={22} />
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
            <h3 className="text-xs sm:text-sm font-semibold text-[#F4EFE6] whitespace-nowrap">
              Vardiya Defteri
            </h3>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#E06D3B] whitespace-nowrap">
              Token Ocağı Damgası
            </span>
            <span className="text-[11px] font-mono text-slate-300 tabular-nums whitespace-nowrap">
              · {isRunning ? `Vardiya Aktif (${speed}x)` : 'Şalter İnik'} · {filteredLogs.length} kayıt
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Level Filter */}
          <div className="flex items-center gap-0.5 p-0.5 bg-[#161922] border border-slate-700/80 rounded-lg overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: 'Tümü' },
                { id: 'task', label: 'Görev' },
                { id: 'link', label: 'Bağ' },
                { id: 'check', label: 'Kontrol' },
                { id: 'warn', label: 'Uyarı' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterLevel(tab.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterLevel === tab.id
                    ? 'bg-[#2B6CB0] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleRunning}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              isRunning
                ? 'bg-[#E06D3B]/20 text-[#F6A984] border border-[#E06D3B]/45 hover:bg-[#E06D3B]/30'
                : 'bg-[#389E73]/20 text-[#72D6AA] border border-[#389E73]/45 hover:bg-[#389E73]/30'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Duraklat' : 'Vardiyayı Aç'}
          </button>

          <button
            type="button"
            onClick={onToggleSpeed}
            className="px-2 py-1.5 text-xs font-mono font-medium text-slate-200 bg-[#161922] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
            title="Simülasyon Hızı"
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={onTriggerOnce}
            className="px-2.5 py-1.5 text-xs font-medium text-[#F4EFE6] bg-[#161922] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
            title="Anlık Olay Üret"
          >
            <Zap className="w-3.5 h-3.5 text-[#D99B26]" />
            <span className="hidden sm:inline">Olay Tetikle</span>
          </button>

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-2.5 py-1.5 text-xs font-medium text-[#F4EFE6] bg-[#161922] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Tüm Geçmiş Verileri Gör"
            >
              <History className="w-3.5 h-3.5 text-[#6DB3F2]" />
              <span className="hidden sm:inline">Tüm Geçmiş</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClearLogs}
            className="p-1.5 text-slate-400 hover:text-[#D64545] hover:bg-[#161922] rounded-lg transition-colors shrink-0"
            title="Vardiya Defterini Temizle"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Log Stream Body */}
      <div className="h-56 sm:h-64 overflow-y-auto px-3 sm:px-4 py-2.5 font-mono text-xs space-y-1">
        {filteredLogs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-400 text-xs">
            Vardiya defteri boş. Vardiyayı açın veya &ldquo;Olay Tetikle&rdquo; butonuna basın.
          </div>
        ) : (
          filteredLogs.map((log) => {
            const meta = LEVEL_META[log.level];
            return (
              <button
                key={log.id}
                type="button"
                onClick={() => onSelectAgent(log.agentId)}
                className="w-full text-left px-2 py-1 rounded hover:bg-[#212634] transition-colors flex flex-wrap sm:flex-nowrap items-baseline gap-x-2 gap-y-0.5 leading-relaxed"
              >
                <span className="text-slate-400 shrink-0 tabular-nums">
                  [{log.timestamp}]
                </span>
                {log.simTimeLabel && (
                  <span className="text-[#D99B26] shrink-0 tabular-nums">
                    [{log.simTimeLabel}]
                  </span>
                )}
                <span className={`font-semibold shrink-0 ${meta.colorClass}`}>
                  [{meta.prefix}]
                </span>
                <span className="text-[#8AB9EC] shrink-0">{log.agentCode}</span>
                {log.connectionCode && (
                  <span className="text-slate-300 shrink-0">
                    ({log.connectionCode})
                  </span>
                )}
                <span className="text-[#F4EFE6]/90 break-words flex-1 min-w-0">
                  <strong className="font-semibold text-white">{log.agentName}:</strong>{' '}
                  {log.message}
                </span>
                {typeof log.durationMs === 'number' && (
                  <span className="text-slate-400 shrink-0 tabular-nums ml-auto">
                    {log.durationMs}ms
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
