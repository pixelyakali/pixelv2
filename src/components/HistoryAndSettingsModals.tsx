import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Search,
  Download,
  Trash2,
  History,
  Settings as SettingsIcon,
  Upload,
  RotateCcw,
  Check,
  Maximize2,
  AlertTriangle,
  Shuffle,
  Sun,
  Moon,
} from 'lucide-react';
import {
  Agent,
  AppSettings,
  DecaySpeed,
  HistoryCategory,
  HistoryEntry,
  MoodIntensity,
  OfficeState,
  TensionFrequency,
} from '../types';
import {
  ImportValidationResult,
  validateAndMigrateBackup,
} from '../engine/validation';

const CATEGORY_LABEL: Record<
  HistoryCategory,
  { label: string; colorClass: string }
> = {
  visit: { label: 'Görüşme / Karar', colorClass: 'text-[#2B6CB0] dark:text-[#6DB3F2]' },
  change: { label: 'Değişiklik', colorClass: 'text-[#6B5CA5] dark:text-[#B4A7E8]' },
  simulation: { label: 'Simülasyon', colorClass: 'text-[#389E73] dark:text-[#55C794]' },
  warning: { label: 'Uyarı', colorClass: 'text-[#D99B26] dark:text-[#F0BA52]' },
};

/* -------------------- SHARED HISTORY LIST WIDGET -------------------- */
interface HistoryBrowserProps {
  history: HistoryEntry[];
  agents: Agent[];
  onClearHistory: () => void;
  compact?: boolean;
}

export const HistoryBrowser: React.FC<HistoryBrowserProps> = ({
  history,
  agents,
  onClearHistory,
  compact = false,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | HistoryCategory>('all');
  const [personFilter, setPersonFilter] = useState<string>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      const catOk = category === 'all' || item.category === category;
      const personOk =
        personFilter === 'all' ||
        (item.participantIds?.includes(personFilter) ?? false) ||
        (() => {
          const ag = agents.find((a) => a.id === personFilter);
          if (!ag) return false;
          return (
            item.entityName.toLowerCase().includes(ag.name.toLowerCase()) ||
            item.details.toLowerCase().includes(ag.name.toLowerCase()) ||
            (item.entityCode?.toLowerCase().includes(ag.agentCode.toLowerCase()) ??
              false)
          );
        })();

      const qOk =
        !q ||
        item.action.toLowerCase().includes(q) ||
        item.entityName.toLowerCase().includes(q) ||
        (item.entityCode?.toLowerCase().includes(q) ?? false) ||
        item.details.toLowerCase().includes(q) ||
        (item.topic?.toLowerCase().includes(q) ?? false) ||
        (item.decision?.toLowerCase().includes(q) ?? false) ||
        (item.dialogue?.some((d) => d.toLowerCase().includes(q)) ?? false) ||
        item.displayTime.toLowerCase().includes(q);
      return catOk && personOk && qOk;
    });
  }, [history, agents, search, category, personFilter]);

  const handleExportCsv = () => {
    const header = 'Tarih,Kategori,İşlem,Varlık,Kod,Konu,Detay,Karar,Süre(ms)\n';
    const rows = filtered
      .map((r) =>
        [
          `"${r.displayTime}"`,
          `"${CATEGORY_LABEL[r.category].label}"`,
          `"${r.action.replace(/"/g, '""')}"`,
          `"${r.entityName.replace(/"/g, '""')}"`,
          `"${r.entityCode ?? ''}"`,
          `"${(r.topic ?? '').replace(/"/g, '""')}"`,
          `"${r.details.replace(/"/g, '""')}"`,
          `"${(r.decision ?? '').replace(/"/g, '""')}"`,
          r.durationMs ?? '',
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pikselyaka-gecmis.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pikselyaka-gecmis.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Filter & Export Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#262320]/15 dark:border-slate-700/70">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-[#575049] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="İsim, konuşma, karar veya kod ara..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder:text-[#575049]/70 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          <select
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
            aria-label="PikselYakalıya Göre Filtrele"
            className="w-full sm:w-auto px-2.5 py-1.5 text-xs font-medium bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
          >
            <option value="all">Tüm PikselYakalılar</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.role})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#E6DEC8] dark:bg-[#212634] rounded-lg overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: `Tümü (${history.length})` },
                { id: 'visit', label: 'Görüşmeler & Kararlar' },
                { id: 'change', label: 'Değişiklikler' },
                { id: 'simulation', label: 'Simülasyon' },
                { id: 'warning', label: 'Uyarılar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === tab.id
                    ? 'bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6] shadow-xs'
                    : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="px-2.5 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] disabled:opacity-40 rounded-lg flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={filtered.length === 0}
            className="px-2.5 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] disabled:opacity-40 rounded-lg flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={history.length === 0}
              className="px-2.5 py-1.5 text-xs font-medium text-[#D64545] dark:text-[#F07878] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#D64545]/30 hover:bg-[#D64545]/10 disabled:opacity-40 rounded-lg flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Temizle
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClear(false);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#D64545] hover:opacity-90 rounded-lg whitespace-nowrap"
              >
                Onayla
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-1.5 text-xs font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg whitespace-nowrap"
              >
                İptal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* History List with Rich Dialogue & Decisions */}
      <div
        className={`flex-1 overflow-y-auto mt-3 border border-[#262320]/15 dark:border-slate-700/70 bg-[#FAF7F0] dark:bg-[#181C26] rounded-lg divide-y divide-[#262320]/10 dark:divide-slate-700/60 ${
          compact ? 'max-h-[360px]' : ''
        }`}
      >
        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs sm:text-sm text-[#575049] dark:text-slate-400">
            {history.length === 0
              ? 'Henüz kayıtlı geçmiş veri bulunmuyor.'
              : 'Arama, kişi veya kategori filtresine uyan kayıt yok.'}
          </div>
        ) : (
          filtered.map((entry) => {
            const meta = CATEGORY_LABEL[entry.category];
            return (
              <div
                key={entry.id}
                className="p-3 sm:p-3.5 hover:bg-[#E6DEC8]/35 dark:hover:bg-[#212634]/70 transition-colors space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-[#575049] dark:text-slate-400 tabular-nums">
                      {entry.displayTime}
                    </span>
                    {entry.simTimeLabel && (
                      <>
                        <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                        <span className="font-mono text-[11px] text-[#D99B26] dark:text-[#F0BA52] font-semibold tabular-nums">
                          {entry.simTimeLabel}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                    <span className={`font-semibold ${meta.colorClass}`}>
                      {meta.label}
                    </span>
                    <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                    <span className="font-semibold text-[#262320] dark:text-[#F4EFE6]">
                      {entry.entityName}
                    </span>
                    {entry.entityCode && (
                      <>
                        <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                        <span className="font-mono text-[11px] text-[#2B6CB0] dark:text-[#6DB3F2]">
                          {entry.entityCode}
                        </span>
                      </>
                    )}
                    {entry.tone === 'gergin' && (
                      <>
                        <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
                        <span className="font-semibold text-[#D64545] dark:text-[#F07878]">Gergin Ton</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#575049] dark:text-slate-400">
                    <span className="font-medium text-[#262320] dark:text-[#F4EFE6]">{entry.action}</span>
                    {typeof entry.durationMs === 'number' && (
                      <span className="font-mono tabular-nums">{entry.durationMs}ms</span>
                    )}
                  </div>
                </div>

                {entry.topic && (
                  <div className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6]">
                    Konu: {entry.topic}
                  </div>
                )}

                <p className="text-xs text-[#575049] dark:text-slate-300 leading-relaxed">
                  {entry.details}
                </p>

                {entry.dialogue && entry.dialogue.length > 0 && (
                  <div className="bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg px-3 py-2 space-y-1">
                    {entry.dialogue.map((line, i) => (
                      <p key={i} className="text-xs text-[#262320] dark:text-[#F4EFE6] leading-relaxed">
                        {line}
                      </p>
                    ))}
                  </div>
                )}

                {entry.decision && (
                  <div className="text-xs font-semibold text-[#246A4D] dark:text-[#55C794] bg-[#389E73]/12 border border-[#389E73]/30 rounded-lg px-3 py-1.5">
                    {entry.decision}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* -------------------- GLOBAL HISTORY DRAWER / MODAL -------------------- */
interface HistoryModalProps {
  history: HistoryEntry[];
  agents: Agent[];
  onClose: () => void;
  onClearHistory: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  history,
  agents,
  onClose,
  onClearHistory,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex justify-end">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] w-full max-w-4xl h-full shadow-2xl border-l border-[#262320]/20 dark:border-slate-700/80 flex flex-col">
        <div className="px-4 sm:px-6 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/45 dark:bg-[#212634] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <History className="w-5 h-5 text-[#262320] dark:text-[#F4EFE6] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                Tüm Vardiya Geçmişi, Görüşmeler ve Kararlar
              </h2>
              <p className="text-xs text-[#575049] dark:text-slate-300 truncate tabular-nums">
                Kalıcı olarak saklanan {history.length} kayıt · PikselYakalıya ve konuya göre filtreleyin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-lg shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 flex-1 flex flex-col min-h-0">
          <HistoryBrowser
            history={history}
            agents={agents}
            onClearHistory={onClearHistory}
          />
        </div>
      </div>
    </div>
  );
};

/* -------------------- SETTINGS MODAL (WITH INTEGRATED HISTORY TAB) -------------------- */
interface SettingsModalProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  history: HistoryEntry[];
  agents: Agent[];
  simMinutes: number;
  onClearHistory: () => void;
  onOpenFullHistory: () => void;
  officeState: OfficeState;
  onImportBackup: (result: ImportValidationResult) => void;
  onResetMemoryAndMood: () => void;
  onResetDefault: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  theme = 'light',
  onToggleTheme,
  history,
  agents,
  simMinutes,
  onClearHistory,
  onOpenFullHistory,
  officeState,
  onImportBackup,
  onResetMemoryAndMood,
  onResetDefault,
  onClose,
}) => {
  const [section, setSection] = useState<'history' | 'general'>('history');
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    messages: string[];
    warnings?: string[];
  } | null>(null);
  const [confirmMemoryReset, setConfirmMemoryReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleDownloadBackup = () => {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      simMinutes: Math.round(simMinutes),
      officeState,
      history,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pikselyaka-tam-yedek-v2.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateAndMigrateBackup(parsed);
        if (res.ok) {
          onImportBackup(res);
          setImportFeedback({
            ok: true,
            messages: ['Yedek dosyası doğrulandı ve başarıyla yüklendi.'],
            warnings: res.warnings,
          });
        } else {
          setImportFeedback({
            ok: false,
            messages: res.errors,
            warnings: res.warnings,
          });
        }
      } catch {
        setImportFeedback({
          ok: false,
          messages: ['JSON dosyası ayrıştırılamadı. Dosya formatını kontrol edin.'],
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-4xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/45 dark:bg-[#212634] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SettingsIcon className="w-5 h-5 text-[#262320] dark:text-[#F4EFE6]" />
            <div>
              <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
                Ayarlar ve Vardiya Geçmişi
              </h2>
              <p className="text-xs text-[#575049] dark:text-slate-300">
                Tema, hafıza, ruh hali yoğunluğu, gece-gündüz vardiyası ve tam JSON yedek yönetimi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 text-[#575049] dark:text-slate-400 hover:text-[#262320] dark:hover:text-white hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#E6DEC8]/30 dark:bg-[#141822] border-b border-[#262320]/15 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#E6DEC8] dark:bg-[#212634] rounded-lg">
            <button
              type="button"
              onClick={() => setSection('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                section === 'history'
                  ? 'bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6] shadow-xs'
                  : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Geçmiş Veriler ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('general')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                section === 'general'
                  ? 'bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6] shadow-xs'
                  : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
              }`}
            >
              <SettingsIcon className="w-3.5 h-3.5" />
              Görünüm, Simülasyon ve Veri Yönetimi
            </button>
          </div>

          {section === 'history' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullHistory();
              }}
              className="px-3 py-1.5 text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:bg-[#2B6CB0]/10 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Tam Panelde Aç
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col min-h-0">
          {section === 'history' ? (
            <HistoryBrowser
              history={history}
              agents={agents}
              onClearHistory={onClearHistory}
              compact
            />
          ) : (
            <div className="space-y-6">
              {/* Theme Mode Preference */}
              {onToggleTheme && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#262320] dark:text-[#F4EFE6]">
                    Arayüz Teması
                  </h3>
                  <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <div>
                      <div className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                        {theme === 'dark' ? 'Karanlık Mod Aktif' : 'Gündüz (Aydınlık) Mod Aktif'}
                      </div>
                      <div className="text-xs text-[#575049] dark:text-slate-400">
                        Göz yorgunluğunu azaltmak için karanlık vardiya paleti veya sıcak gündüz kağıdı arasında geçiş yapın.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#262320]/20 dark:border-slate-700 bg-[#FAF7F0] dark:bg-[#212634] text-[#262320] dark:text-[#F4EFE6] hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {theme === 'dark' ? (
                        <>
                          <Sun className="w-3.5 h-3.5 text-[#F0BA52]" />
                          Gündüz Moduna Geç
                        </>
                      ) : (
                        <>
                          <Moon className="w-3.5 h-3.5 text-[#2B6CB0]" />
                          Karanlık Moda Geç
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Simulation Preferences */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#262320] dark:text-[#F4EFE6]">
                  Vardiya ve Geçmiş Kayıt Tercihleri
                </h3>

                <label className="flex items-center justify-between gap-4 p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg cursor-pointer hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634]">
                  <div>
                    <div className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                      Sayfa açıldığında simülasyonu otomatik başlat
                    </div>
                    <div className="text-xs text-[#575049] dark:text-slate-400">
                      Ofis katında PikselYakalı olayları ve performans metrikleri otomatik akar.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoStartSim}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        autoStartSim: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg cursor-pointer hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634]">
                  <div>
                    <div className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                      Simülasyon olaylarını kalıcı geçmişe kaydet
                    </div>
                    <div className="text-xs text-[#575049] dark:text-slate-400">
                      Canlı akışta üretilen görev ve bağlantı olayları tüm geçmiş verilerde saklanır.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.recordSimToHistory}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        recordSimToHistory: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      Varsayılan Simülasyon Hızı
                    </label>
                    <select
                      value={settings.defaultSimSpeed}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          defaultSimSpeed: Number(e.target.value) as 1 | 2,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                    >
                      <option value={1}>1x (Standart — 2.5 sn)</option>
                      <option value={2}>2x (Hızlı — 1.25 sn)</option>
                    </select>
                  </div>

                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      Maksimum Geçmiş Kayıt Limiti
                    </label>
                    <select
                      value={settings.maxHistoryItems}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          maxHistoryItems: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                    >
                      <option value={200}>Son 200 kayıt</option>
                      <option value={500}>Son 500 kayıt</option>
                      <option value={1000}>Son 1.000 kayıt</option>
                      <option value={5000}>Son 5.000 kayıt</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Memory, Mood, Relationship & Day-Night Cycle Settings */}
              <div className="pt-4 border-t border-[#262320]/15 dark:border-slate-700/70 space-y-3">
                <h3 className="text-sm font-bold text-[#262320] dark:text-[#F4EFE6]">
                  Hafıza, Ruh Hali Sistemi ve Gece-Gündüz Vardiyası
                </h3>

                <label className="flex items-center justify-between gap-4 p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg cursor-pointer hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634]">
                  <div>
                    <div className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                      PikselYakalı hafıza kaydını açık tut
                    </div>
                    <div className="text-xs text-[#575049] dark:text-slate-400">
                      Etkileşimler, görev tamamlamaları ve gerilimler kişi başına en fazla 50 hafıza kaydı olarak saklanır.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.memoryEnabled}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        memoryEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg cursor-pointer hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634]">
                  <div>
                    <div className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                      Gece-gündüz döngüsü ve vardiya saatleri
                    </div>
                    <div className="text-xs text-[#575049] dark:text-slate-400">
                      Sabah, öğle çay molası, akşam ve gece vardiyası atmosferi ile masa lambaları otomatik değişir.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.dayCycleEnabled}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        dayCycleEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg cursor-pointer hover:bg-[#E6DEC8]/45 dark:hover:bg-[#212634]">
                  <div>
                    <div className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                      Hareketi azalt (düşük animasyon modu)
                    </div>
                    <div className="text-xs text-[#575049] dark:text-slate-400">
                      Ofis kat planındaki yürüyüş ve zıplama animasyonlarını sadeleştirir.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.reducedMotionOverride)}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        reducedMotionOverride: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      Ruh Hali Tepki Yoğunluğu
                    </label>
                    <select
                      value={settings.moodIntensity}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          moodIntensity: e.target.value as MoodIntensity,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                    >
                      <option value="dusuk">Düşük (Yumuşak değişim)</option>
                      <option value="orta">Orta (Dengeli)</option>
                      <option value="yuksek">Yüksek (Hızlı tepki)</option>
                    </select>
                  </div>

                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      İlişki Soğuma Hızı
                    </label>
                    <select
                      value={settings.relationshipDecaySpeed}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          relationshipDecaySpeed: e.target.value as DecaySpeed,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                    >
                      <option value="yavas">Yavaş</option>
                      <option value="orta">Orta</option>
                      <option value="hizli">Hızlı</option>
                    </select>
                  </div>

                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      Gerilim ve Çatışma Sıklığı
                    </label>
                    <select
                      value={settings.tensionFrequency}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          tensionFrequency: e.target.value as TensionFrequency,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                    >
                      <option value="dusuk">Düşük</option>
                      <option value="orta">Orta</option>
                      <option value="yuksek">Yüksek</option>
                    </select>
                  </div>

                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      24 Saatlik Gün Döngü Süresi
                    </label>
                    <select
                      value={settings.dayCycleDurationMinutes}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          dayCycleDurationMinutes: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                    >
                      <option value={4}>4 gerçek dk / gün</option>
                      <option value={8}>8 gerçek dk / gün</option>
                      <option value={12}>12 gerçek dk / gün</option>
                      <option value={24}>24 gerçek dk / gün</option>
                    </select>
                  </div>

                  <div className="p-3.5 bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                      Simülasyon Rastgelelik Tohumu (Seed)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={settings.simulationSeed}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            simulationSeed: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="flex-1 px-3 py-2 text-sm font-mono border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            simulationSeed: Math.floor(1000 + Math.random() * 9000),
                          })
                        }
                        className="px-3 py-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8] dark:bg-[#212634] hover:bg-[#DBD0B5] dark:hover:bg-[#2B3244] rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        Yeni Seed
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Backup & Restore */}
              <div className="pt-4 border-t border-[#262320]/15 dark:border-slate-700/70 space-y-3">
                <h3 className="text-sm font-bold text-[#262320] dark:text-[#F4EFE6]">
                  Yedekleme, Doğrulama ve Sıfırlama
                </h3>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-[#262320] hover:bg-[#3A3530] dark:bg-[#2B6CB0] dark:hover:bg-[#357AC5] rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tam Veriyi İndir (JSON v2)
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Yedekten Yükle ve Doğrula
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleFileImport}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      onResetDefault();
                      setImportFeedback({
                        ok: true,
                        messages: ['Tüm PikselYaka ofisi örnek verilere sıfırlandı.'],
                      });
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-[#D64545] dark:text-[#F07878] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#D64545]/30 hover:bg-[#D64545]/10 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Örnek Veriye Sıfırla
                  </button>
                </div>

                <div className="p-3.5 bg-[#D99B26]/10 border border-[#D99B26]/35 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6]">
                      Vardiya Sıfırlama İşlemi
                    </div>
                    <p className="text-xs text-[#575049] dark:text-slate-300">
                      Tüm PikselYakalıların hafıza kayıtlarını ve ruh hali geçmişini siler, vardiya başlangıç dengesine döndürür.
                    </p>
                  </div>
                  <div className="shrink-0">
                    {!confirmMemoryReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmMemoryReset(true)}
                        className="px-3.5 py-2 text-xs font-semibold text-[#7A520B] dark:text-[#F0BA52] bg-[#D99B26]/20 border border-[#D99B26]/45 hover:bg-[#D99B26]/30 rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Tazminatsız Çıkış Ver (Hafızayı Sıfırla)
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onResetMemoryAndMood();
                            setConfirmMemoryReset(false);
                            setImportFeedback({
                              ok: true,
                              messages: [
                                'Tüm PikselYakalıların hafıza kayıtları ve ruh hali geçmişi vardiya başlangıç dengesine döndürüldü.',
                              ],
                            });
                          }}
                          className="px-3 py-2 text-xs font-semibold text-white bg-[#D64545] hover:opacity-90 rounded-lg whitespace-nowrap"
                        >
                          Sıfırlamayı Onayla
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmMemoryReset(false)}
                          className="px-2.5 py-2 text-xs font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg whitespace-nowrap"
                        >
                          İptal
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {importFeedback && (
                  <div
                    className={`p-3 rounded-lg border text-xs space-y-1 ${
                      importFeedback.ok
                        ? 'bg-[#389E73]/12 border-[#389E73]/30 text-[#246A4D] dark:text-[#55C794]'
                        : 'bg-[#D64545]/10 border-[#D64545]/30 text-[#A82C2C] dark:text-[#F07878]'
                    }`}
                  >
                    {importFeedback.messages.map((msg, i) => (
                      <p key={i} className="font-medium flex items-center gap-1.5">
                        {importFeedback.ok ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {msg}
                      </p>
                    ))}
                    {importFeedback.warnings && importFeedback.warnings.length > 0 && (
                      <ul className="list-disc pl-5 text-[11px] text-[#7A520B] dark:text-[#F0BA52] pt-1">
                        {importFeedback.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3 border-t border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/35 dark:bg-[#141822] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
