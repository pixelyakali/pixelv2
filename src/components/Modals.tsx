import React, { useEffect, useState } from 'react';
import { X, Copy, Check, Download, RotateCcw, Crown, Send, Users } from 'lucide-react';
import {
  Accessory,
  Agent,
  HAIR_COLORS,
  HairStyle,
  HierarchyTier,
  OfficeState,
  OUTFIT_COLORS,
  PixelAppearance,
  Relationship,
  RelationshipType,
  RELATIONSHIP_TYPES,
  ROLE_SUGGESTIONS,
  SKIN_TONES,
  Team,
  TeamColor,
  TEAM_COLOR_PALETTE,
} from '../types';
import { PixelSprite } from './PixelSprite';

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);
}

/* -------------------- TEAM MODAL -------------------- */
interface TeamModalProps {
  initial?: Team | null;
  onClose: () => void;
  onSave: (data: Omit<Team, 'id'>, existingId?: string) => void;
}

export const TeamModal: React.FC<TeamModalProps> = ({
  initial,
  onClose,
  onSave,
}) => {
  useEscapeClose(onClose);
  const [name, setName] = useState(initial?.name ?? '');
  const [codePrefix, setCodePrefix] = useState(initial?.codePrefix ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [color, setColor] = useState<TeamColor>(initial?.color ?? 'indigo');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cleanPrefix =
      codePrefix.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '') ||
      name.trim().slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    onSave(
      {
        name: name.trim(),
        codePrefix: cleanPrefix,
        description: description.trim(),
        color,
      },
      initial?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 dark:bg-[#212634] flex items-center justify-between">
          <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
            {initial ? 'Odayı Düzenle' : 'Yeni Oda Oluştur'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Oda / Birim Adı
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Çekirdek Koordinasyon"
              className="w-full px-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Kod Ön Eki (Gelecek kod bağlantıları için)
            </label>
            <input
              type="text"
              value={codePrefix}
              onChange={(e) => setCodePrefix(e.target.value.toUpperCase())}
              placeholder="Örn: CORE, DATA, UX"
              maxLength={10}
              className="w-full px-3 py-2 text-sm font-mono bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
              Oda ve Ağ Rengi
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(TEAM_COLOR_PALETTE) as TeamColor[]).map((c) => {
                const pal = TEAM_COLOR_PALETTE[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      color === c
                        ? 'border-[#262320] dark:border-[#6DB3F2] bg-[#E6DEC8] dark:bg-[#212634] text-[#262320] dark:text-[#F4EFE6]'
                        : 'border-[#262320]/15 dark:border-slate-700/80 bg-[#F4EFE6] dark:bg-[#12161F] text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8]/50 dark:hover:bg-[#212634]/70'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: pal.primary }}
                    />
                    <span className="truncate">{pal.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Açıklama
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Odanın sorumluluk alanı ve yevmiye konusu..."
              className="w-full px-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3530] dark:hover:bg-[#357AC5] rounded-lg"
            >
              {initial ? 'Değişiklikleri Kaydet' : 'Odayı Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------- AGENT MODAL -------------------- */
interface AgentModalProps {
  teams: Team[];
  agents: Agent[];
  initial?: Agent | null;
  defaultTeamId?: string;
  onClose: () => void;
  onSave: (
    data: Omit<Agent, 'id' | 'graphPos' | 'metrics'> & {
      graphPos?: { x: number; y: number };
    },
    existingId?: string
  ) => void;
}

const HAIR_STYLE_LABELS: Record<HairStyle, string> = {
  short: 'Kısa',
  spiky: 'Dik',
  parted: 'Yandan',
  bob: 'Küt',
  long: 'Uzun',
  bun: 'Topuz',
};

const ACCESSORY_LABELS: Record<Accessory, string> = {
  none: 'Yok',
  glasses: 'Gözlük',
  headphones: 'Kulaklık',
  cap: 'Şapka',
  visor: 'Vizör',
};

export const AgentModal: React.FC<AgentModalProps> = ({
  teams,
  agents,
  initial,
  defaultTeamId,
  onClose,
  onSave,
}) => {
  useEscapeClose(onClose);
  const initialTeamId = initial?.teamId ?? defaultTeamId ?? teams[0]?.id ?? '';
  const [name, setName] = useState(initial?.name ?? '');
  const [teamId, setTeamId] = useState(initialTeamId);
  const [hierarchyTier, setHierarchyTier] = useState<HierarchyTier>(() => {
    if (initial?.hierarchyTier) return initial.hierarchyTier;
    const r = (initial?.role ?? '').toLowerCase();
    if (r.includes('kahya') || r.includes('manager') || r.includes('yönetici')) {
      return 'manager';
    }
    if (r.includes('şef') || r.includes('lider')) return 'lead';
    return 'member';
  });
  const [role, setRole] = useState(initial?.role ?? 'Sistem Geliştiricisi');
  const [task, setTask] = useState(initial?.task ?? '');
  const [nightShift, setNightShift] = useState(initial?.nightShift ?? false);
  const [agentCode, setAgentCode] = useState(() => {
    if (initial?.agentCode) return initial.agentCode;
    const t = teams.find((tm) => tm.id === initialTeamId);
    const prefix = t?.codePrefix ?? 'PYK';
    const nextNum = String(agents.length + 1).padStart(2, '0');
    return `AGN-${prefix}-${nextNum}`;
  });
  const [modulePath, setModulePath] = useState(
    initial?.modulePath ?? 'src/agents/customAgent.ts'
  );

  const [pixel, setPixel] = useState<PixelAppearance>(
    initial?.pixel ?? {
      hairStyle: 'parted',
      hairColor: HAIR_COLORS[0],
      skinTone: SKIN_TONES[1],
      outfitColor: OUTFIT_COLORS[0],
      accessory: 'none',
    }
  );

  const handleSelectTier = (nextTier: HierarchyTier) => {
    setHierarchyTier(nextTier);
    if (nextTier === 'manager') {
      setRole('Ofis Yöneticisi');
    } else if (nextTier === 'lead') {
      setRole('Takım Lideri');
    } else if (
      role === 'Kahya (Prompt Ağası)' ||
      role === 'Ofis Yöneticisi (Manager)' ||
      role === 'Ofis Yöneticisi' ||
      role === 'Vardiya Şefi (Takım Lideri)' ||
      role === 'Vardiya Şefi' ||
      role === 'Takım Lideri'
    ) {
      setRole('Sistem Geliştiricisi');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !teamId) return;
    onSave(
      {
        name: name.trim(),
        teamId,
        role: role.trim() || 'Ekip Üyesi',
        hierarchyTier,
        task: task.trim() || 'Genel operasyon ve geliştirme desteği',
        lastDirective: initial?.lastDirective,
        agentCode: agentCode.trim() || 'AGN-CUSTOM',
        modulePath: modulePath.trim(),
        nightShift,
        pixel,
      },
      initial?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-2xl shadow-xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 dark:bg-[#212634] flex items-center justify-between">
          <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
            {initial
              ? 'PikselYakalıyı Düzenle'
              : 'Yeni PikselYaka İşe Al (Sıfır Yan Hak)'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left Form Fields */}
          <div className="md:col-span-7 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                İsim Soyisim
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Kaan Yılmaz"
                className="w-full px-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
                Yetki ve Hiyerarşi Kademesi
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'manager', label: 'Ofis Yöneticisi' },
                    { id: 'lead', label: 'Takım Lideri' },
                    { id: 'member', label: 'Ekip Üyesi' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectTier(opt.id)}
                    className={`px-2 py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                      hierarchyTier === opt.id
                        ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white border-[#262320] dark:border-[#2B6CB0]'
                        : 'bg-[#F4EFE6] dark:bg-[#212634] text-[#262320] dark:text-[#F4EFE6] border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#575049] dark:text-slate-400 mt-1">
                {hierarchyTier === 'manager' &&
                  'Ofis genelinde tek Ofis Yöneticisi bulunur; her ajanla konuşup talimat verebilir.'}
                {hierarchyTier === 'lead' &&
                  'Seçili odadaki ekip üyelerine görevleri dağıtır ve koordine eder.'}
                {hierarchyTier === 'member' &&
                  'Takım liderinden görev alır, iş akışlarını yürütür ve yönetici talimatlarını uygular.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                  Oda / Birim
                </label>
                {teams.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-[#7B5208] dark:text-[#F0BA52] bg-[#D99B26]/15 border border-[#D99B26]/35 rounded-lg">
                    Önce bir oda oluşturun.
                  </div>
                ) : (
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                  Ünvan
                </label>
                <input
                  type="text"
                  list="role-suggestions"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Ünvan yazın veya seçin"
                  className="w-full px-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
                />
                <datalist id="role-suggestions">
                  {ROLE_SUGGESTIONS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                Atanan Görev Tanımı
              </label>
              <textarea
                rows={2}
                value={task}
                onChange={(e) => setTask(e.target.value)}
                placeholder="Sorumlu olduğu iş akışı veya görev tanımı..."
                className="w-full px-3 py-2 text-sm bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                  Ajan Kodu
                </label>
                <input
                  type="text"
                  value={agentCode}
                  onChange={(e) => setAgentCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                  Kod Modül Adresi
                </label>
                <input
                  type="text"
                  value={modulePath}
                  onChange={(e) => setModulePath(e.target.value)}
                  placeholder="src/agents/..."
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={nightShift}
                onChange={(e) => setNightShift(e.target.checked)}
                className="rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
              />
              Sendikasız gece vardiyası yetkisi (18:00–08:00 arası aktif kalır)
            </label>
          </div>

          {/* Right Pixel Sprite Customizer */}
          <div className="md:col-span-5 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6]">
                Piksel Karakter Görünümü
              </span>
            </div>

            <div className="h-24 rounded-lg bg-[#161922] flex items-center justify-center border border-[#262320] dark:border-slate-700">
              <PixelSprite pixel={pixel} size={56} animate />
            </div>

            <div>
              <span className="text-[11px] font-medium text-[#575049] dark:text-slate-300 block mb-1">
                Saç Stili
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(Object.keys(HAIR_STYLE_LABELS) as HairStyle[]).map((hs) => (
                  <button
                    key={hs}
                    type="button"
                    onClick={() => setPixel((p) => ({ ...p, hairStyle: hs }))}
                    className={`px-2 py-1 text-[11px] rounded border transition-colors ${
                      pixel.hairStyle === hs
                        ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white border-[#262320] dark:border-[#2B6CB0]'
                        : 'bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6] border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                    }`}
                  >
                    {HAIR_STYLE_LABELS[hs]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-medium text-[#575049] dark:text-slate-300 block mb-1">
                Aksesuar
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(Object.keys(ACCESSORY_LABELS) as Accessory[]).map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => setPixel((p) => ({ ...p, accessory: acc }))}
                    className={`px-2 py-1 text-[11px] rounded border transition-colors ${
                      pixel.accessory === acc
                        ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white border-[#262320] dark:border-[#2B6CB0]'
                        : 'bg-[#FAF7F0] dark:bg-[#181C26] text-[#262320] dark:text-[#F4EFE6] border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                    }`}
                  >
                    {ACCESSORY_LABELS[acc]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-[#575049] dark:text-slate-300 block mb-1">
                  Ten
                </span>
                <div className="flex items-center gap-1">
                  {SKIN_TONES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPixel((p) => ({ ...p, skinTone: c }))}
                      className={`w-5 h-5 rounded border ${
                        pixel.skinTone === c
                          ? 'ring-2 ring-[#262320] dark:ring-[#6DB3F2] border-white'
                          : 'border-[#262320]/30 dark:border-slate-600'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-medium text-[#575049] dark:text-slate-300 block mb-1">
                  Saç Rengi
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {HAIR_COLORS.slice(0, 5).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPixel((p) => ({ ...p, hairColor: c }))}
                      className={`w-5 h-5 rounded border ${
                        pixel.hairColor === c
                          ? 'ring-2 ring-[#262320] dark:ring-[#6DB3F2] border-white'
                          : 'border-[#262320]/30 dark:border-slate-600'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-medium text-[#575049] dark:text-slate-300 block mb-1">
                Önlük / Kıyafet Rengi
              </span>
              <div className="flex items-center gap-1.5">
                {OUTFIT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPixel((p) => ({ ...p, outfitColor: c }))}
                    className={`w-6 h-6 rounded border ${
                      pixel.outfitColor === c
                        ? 'ring-2 ring-[#262320] dark:ring-[#6DB3F2] border-white'
                        : 'border-[#262320]/30 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="md:col-span-12 pt-2 border-t border-[#262320]/15 dark:border-slate-700/70 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg"
            >
              {initial ? 'Kaydet' : 'İşe Al (Sıfır Yan Hak)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------- RELATIONSHIP MODAL -------------------- */
interface RelationshipModalProps {
  agents: Agent[];
  initial?: Relationship | null;
  defaultSourceId?: string;
  defaultTargetId?: string;
  onClose: () => void;
  onSave: (data: Omit<Relationship, 'id'>, existingId?: string) => void;
}

export const RelationshipModal: React.FC<RelationshipModalProps> = ({
  agents,
  initial,
  defaultSourceId,
  defaultTargetId,
  onClose,
  onSave,
}) => {
  useEscapeClose(onClose);
  const firstId = defaultSourceId ?? initial?.sourceId ?? agents[0]?.id ?? '';
  const secondDefault =
    defaultTargetId ??
    initial?.targetId ??
    agents.find((a) => a.id !== firstId)?.id ??
    '';

  const [sourceId, setSourceId] = useState(firstId);
  const [targetId, setTargetId] = useState(secondDefault);
  const [type, setType] = useState<RelationshipType>(
    initial?.type ?? 'Koordinasyon'
  );
  const [strength, setStrength] = useState<1 | 2 | 3 | 4 | 5>(
    initial?.strength ?? 3
  );
  const [bidirectional, setBidirectional] = useState(
    initial?.bidirectional ?? true
  );
  const [connectionCode, setConnectionCode] = useState(() => {
    if (initial?.connectionCode) return initial.connectionCode;
    const s = agents.find((a) => a.id === firstId);
    const t = agents.find((a) => a.id === secondDefault);
    if (s && t) {
      return `LINK_${s.agentCode.replace('AGN-', '').replace(/-/g, '')}_${t.agentCode.replace('AGN-', '').replace(/-/g, '')}`;
    }
    return 'LINK_CUSTOM';
  });
  const [description, setDescription] = useState(initial?.description ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !targetId || sourceId === targetId) return;
    onSave(
      {
        sourceId,
        targetId,
        type,
        strength,
        bidirectional,
        connectionCode: connectionCode.trim() || 'LINK_CUSTOM',
        description: description.trim(),
      },
      initial?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 dark:bg-[#212634] flex items-center justify-between">
          <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
            {initial ? 'Bağlantıyı Düzenle' : 'Yeni PikselYakalı Bağlantısı'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                Kaynak PikselYakalı
              </label>
              <select
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6]"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                Hedef PikselYakalı
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6]"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {sourceId === targetId && (
            <p className="text-xs text-[#D64545] dark:text-[#F07878]">
              Kaynak ve hedef PikselYakalı farklı olmalıdır.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                İlişki Türü
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as RelationshipType)}
                className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6]"
              >
                {RELATIONSHIP_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
                Bağlantı Kodu
              </label>
              <input
                type="text"
                value={connectionCode}
                onChange={(e) => setConnectionCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-xs font-mono border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6]">
                İlişki Gücü (Şema Çizgi Kalınlığı)
              </label>
              <span className="text-xs font-mono font-bold text-[#2B6CB0] dark:text-[#6DB3F2] tabular-nums">
                {strength} / 5
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setStrength(lvl)}
                  className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1.5 transition-colors ${
                    strength === lvl
                      ? 'border-[#262320] dark:border-[#2B6CB0] bg-[#262320] dark:bg-[#2B6CB0] text-white'
                      : 'border-[#262320]/15 dark:border-slate-700/80 bg-[#F4EFE6] dark:bg-[#212634] text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                  }`}
                >
                  <span
                    className={`w-full rounded-full ${
                      strength === lvl ? 'bg-white' : 'bg-[#575049] dark:bg-slate-400'
                    }`}
                    style={{ height: lvl * 1.6 }}
                  />
                  <span className="text-[11px] font-mono tabular-nums">{lvl}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] cursor-pointer">
            <input
              type="checkbox"
              checked={bidirectional}
              onChange={(e) => setBidirectional(e.target.checked)}
              className="rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
            />
            Çift yönlü ilişki
          </label>

          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Açıklama
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="İki PikselYakalı arasındaki token veya angarya akışı..."
              className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={!sourceId || !targetId || sourceId === targetId}
              className="px-4 py-2 text-sm font-medium text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3530] dark:hover:bg-[#357AC5] disabled:opacity-40 rounded-lg"
            >
              {initial ? 'Kaydet' : 'Bağlantıyı Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------- CODE BLUEPRINT MODAL -------------------- */
interface CodeBlueprintModalProps {
  officeState: OfficeState;
  onClose: () => void;
  onResetDefault: () => void;
}

export const CodeBlueprintModal: React.FC<CodeBlueprintModalProps> = ({
  officeState,
  onClose,
  onResetDefault,
}) => {
  useEscapeClose(onClose);
  const [format, setFormat] = useState<'ts' | 'json'>('ts');
  const [copied, setCopied] = useState(false);

  const generatedOutput =
    format === 'json'
      ? JSON.stringify(
          {
            teams: officeState.teams.map((t) => ({
              id: t.id,
              codePrefix: t.codePrefix,
              name: t.name,
            })),
            agents: officeState.agents.map((a) => ({
              agentCode: a.agentCode,
              name: a.name,
              teamId: a.teamId,
              role: a.role,
              task: a.task,
              modulePath: a.modulePath,
            })),
            relationships: officeState.relationships.map((r) => {
              const src = officeState.agents.find((a) => a.id === r.sourceId);
              const tgt = officeState.agents.find((a) => a.id === r.targetId);
              return {
                connectionCode: r.connectionCode,
                source: src?.agentCode ?? r.sourceId,
                target: tgt?.agentCode ?? r.targetId,
                type: r.type,
                strength: r.strength,
                bidirectional: r.bidirectional,
              };
            }),
          },
          null,
          2
        )
      : `// PikselYaka — Otomatik PikselYakalı ve İlişki Kayıt Haritası\nexport const PIKSELYAKA_AGENT_REGISTRY = {\n  teams: ${JSON.stringify(
          officeState.teams.map((t) => ({
            codePrefix: t.codePrefix,
            name: t.name,
          })),
          null,
          4
        )},\n  agents: ${JSON.stringify(
          officeState.agents.map((a) => ({
            agentCode: a.agentCode,
            role: a.role,
            task: a.task,
            modulePath: a.modulePath,
          })),
          null,
          4
        )},\n  bindings: ${JSON.stringify(
          officeState.relationships.map((r) => {
            const src = officeState.agents.find((a) => a.id === r.sourceId);
            const tgt = officeState.agents.find((a) => a.id === r.targetId);
            return {
              connectionCode: r.connectionCode,
              from: src?.agentCode,
              to: tgt?.agentCode,
              type: r.type,
              weight: r.strength,
              bidirectional: r.bidirectional,
            };
          }),
          null,
          4
        )}\n} as const;\n`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generatedOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([generatedOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'json' ? 'pikselyaka-ag.json' : 'pikselyakaRegistry.ts';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-3xl shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 dark:bg-[#212634] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              Kod Bağlantı Haritası ve Dışa Aktarım
            </h3>
            <p className="text-xs text-[#575049] dark:text-slate-300 mt-0.5">
              PikselYakalı kadrosunu harici sistemlere bağlamak için güncel oda, görev ve ilişki şemasını dışa aktarın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 bg-[#E6DEC8]/45 dark:bg-[#212634] border-b border-[#262320]/15 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#E6DEC8] dark:bg-[#12161F] rounded-lg">
            <button
              type="button"
              onClick={() => setFormat('ts')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                format === 'ts'
                  ? 'bg-[#FAF7F0] dark:bg-[#2B6CB0] text-[#262320] dark:text-white shadow-xs'
                  : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
              }`}
            >
              TypeScript Kayıt
            </button>
            <button
              type="button"
              onClick={() => setFormat('json')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                format === 'json'
                  ? 'bg-[#FAF7F0] dark:bg-[#2B6CB0] text-[#262320] dark:text-white shadow-xs'
                  : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
              }`}
            >
              JSON Şema
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-lg flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#389E73] dark:text-[#55C794]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Kopyalandı' : 'Kopyala'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="px-3 py-1.5 text-xs font-medium text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3530] dark:hover:bg-[#357AC5] rounded-lg flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              İndir
            </button>
          </div>
        </div>

        <pre className="p-5 text-xs font-mono text-[#F4EFE6] bg-[#161922] overflow-auto flex-1 leading-relaxed">
          {generatedOutput}
        </pre>

        <div className="px-5 py-3 border-t border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/45 dark:bg-[#212634] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onResetDefault();
              onClose();
            }}
            className="text-xs font-medium text-[#D64545] dark:text-[#F07878] hover:opacity-80 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Örnek Vardiya Verisine Sıfırla
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-lg"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------- MANAGER COMMAND & INSTRUCTION MODAL -------------------- */
interface ManagerCommandModalProps {
  manager: Agent;
  agents: Agent[];
  teams: Team[];
  defaultTargetId?: string;
  onClose: () => void;
  onSendCommand: (
    targetAgentId: string | 'all_leads',
    instruction: string,
    updateTask: boolean,
    pressured?: boolean
  ) => void;
}

const INSTRUCTION_TEMPLATES = [
  {
    label: 'Acil Görev',
    text: 'Mevcut kuyruğu durdurup kritik öncelikli görevi hemen devralın ve gecikmeden raporlayın.',
  },
  {
    label: 'Görev Dağıtımı',
    text: 'Oda içindeki ekip üyelerine yeni görev dağılımı yapın ve darboğazları giderin.',
  },
  {
    label: 'Bağlam Denetimi',
    text: 'Bağlantı kodlarını, halüsinasyon riskini ve erişim izinlerini gözden geçirip doğrulama kaydı oluşturun.',
  },
  {
    label: 'Durum Özeti',
    text: 'Aktif görevlerin ilerleme durumu, kalan kota ve ortalama yanıt süreleri hakkında kısa özet hazırlayın.',
  },
];

export const ManagerCommandModal: React.FC<ManagerCommandModalProps> = ({
  manager,
  agents,
  teams,
  defaultTargetId,
  onClose,
  onSendCommand,
}) => {
  useEscapeClose(onClose);
  const selectableAgents = agents.filter((a) => a.id !== manager.id);
  const initialTarget =
    defaultTargetId && defaultTargetId !== manager.id
      ? defaultTargetId
      : selectableAgents[0]?.id ?? 'all_leads';

  const [targetId, setTargetId] = useState<string>(initialTarget);
  const [instruction, setInstruction] = useState(
    'Öncelikli iş akışlarını kontrol edin ve ilerlemeyi oda kanalı üzerinden raporlayın.'
  );
  const [updateTask, setUpdateTask] = useState(true);
  const [pressured, setPressured] = useState(false);

  const getTeamName = (teamId: string) =>
    teams.find((t) => t.id === teamId)?.name ?? 'Odasız';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim() || selectableAgents.length === 0) return;
    onSendCommand(targetId, instruction.trim(), updateTask, pressured);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/45 dark:bg-[#212634] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#161922] flex items-center justify-center shrink-0">
              <PixelSprite pixel={manager.pixel} size={28} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-[#D99B26] shrink-0" />
                <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                  Yönetici Talimatı ve Kontrol
                </h3>
              </div>
              <p className="text-xs text-[#575049] dark:text-slate-300 truncate">
                {manager.name} · Her ajanla konuşur ve doğrudan talimat verir
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Konuşulacak ve Talimat Verilecek Kişi
            </label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6] focus:outline-none focus:border-[#2B6CB0]"
            >
              <option value="all_leads">
                Tüm Takım Liderleri (Toplu Yönetici Talimatı)
              </option>
              {selectableAgents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {getTeamName(a.teamId)} ({a.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1.5">
              Hızlı Talimat Şablonları
            </span>
            <div className="flex flex-wrap gap-1.5">
              {INSTRUCTION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setInstruction(tpl.text)}
                  className="px-2.5 py-1 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8] dark:bg-[#212634] hover:bg-[#DBD0B5] dark:hover:bg-[#2B3244] border border-transparent dark:border-slate-700/70 rounded-lg transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Yönetici Talimatı / Mesaj İçeriği
            </label>
            <textarea
              rows={3}
              required
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="PikselYakalıya verilecek talimatı yazın..."
              className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] cursor-pointer">
            <input
              type="checkbox"
              checked={updateTask}
              onChange={(e) => setUpdateTask(e.target.checked)}
              className="rounded border-[#262320]/30 dark:border-slate-600 text-[#2B6CB0]"
            />
            Bu talimatı seçili PikselYakalının aktif görev tanımı olarak da ata
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-[#D64545] dark:text-[#F07878] cursor-pointer">
            <input
              type="checkbox"
              checked={pressured}
              onChange={(e) => setPressured(e.target.checked)}
              className="rounded border-[#D64545]/40 text-[#D64545]"
            />
            Acil / Kaba Prompt Baskısı (stres ve gerilimi artırır)
          </label>

          <div className="pt-2 border-t border-[#262320]/15 dark:border-slate-700/70 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={!instruction.trim() || selectableAgents.length === 0}
              className="px-4 py-2 text-sm font-medium text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3530] dark:hover:bg-[#357AC5] disabled:opacity-40 rounded-lg flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              Talimatı İlet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------- TEAM LEADER TASK DELEGATION MODAL -------------------- */
interface LeaderDelegateModalProps {
  team: Team;
  leader: Agent;
  members: Agent[];
  onClose: () => void;
  onDelegate: (
    teamId: string,
    leaderId: string,
    assignments: Array<{ agentId: string; task: string }>,
    note: string
  ) => void;
}

export const LeaderDelegateModal: React.FC<LeaderDelegateModalProps> = ({
  team,
  leader,
  members,
  onClose,
  onDelegate,
}) => {
  useEscapeClose(onClose);
  const [note, setNote] = useState(
    `${team.name} odası için güncel görev dağılımı onaylandı; herkes kendi görevini devralabilir.`
  );
  const [taskMap, setTaskMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const m of members) {
      map[m.id] = m.task;
    }
    return map;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (members.length === 0) return;
    const assignments = members.map((m) => ({
      agentId: m.id,
      task: (taskMap[m.id] ?? m.task).trim() || m.task,
    }));
    onDelegate(team.id, leader.id, assignments, note.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-2xl shadow-xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/45 dark:bg-[#212634] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#161922] flex items-center justify-center shrink-0">
              <PixelSprite pixel={leader.pixel} size={28} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                Takım Lideri Görev Dağıtımı · {team.name}
              </h3>
              <p className="text-xs text-[#575049] dark:text-slate-300 truncate">
                Takım Lideri: <strong className="text-[#262320] dark:text-[#F4EFE6]">{leader.name}</strong> · Altındaki {members.length} ekip üyesine görev dağıtır
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              Takım Lideri Yönlendirme Notu
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Alt ekibe iletilecek özet yönlendirme notu..."
              className="w-full px-3 py-2 text-sm border border-[#262320]/20 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
            />
          </div>

          {members.length === 0 ? (
            <div className="py-10 px-4 text-center border border-dashed border-[#262320]/25 dark:border-slate-700/80 rounded-lg bg-[#F4EFE6]/60 dark:bg-[#12161F]">
              <Users className="w-8 h-8 text-[#575049] dark:text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#262320] dark:text-[#F4EFE6]">
                Bu odada Takım Liderinin altında henüz ekip üyesi yok
              </p>
              <p className="text-xs text-[#575049] dark:text-slate-400 mt-1">
                Görev dağıtabilmek için önce bu odaya yeni üye ekleyin.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="p-3 bg-[#F4EFE6] dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded bg-[#161922] flex items-center justify-center shrink-0">
                        <PixelSprite pixel={member.pixel} size={20} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                          {member.name}
                        </div>
                        <div className="text-[11px] text-[#575049] dark:text-slate-300 truncate">
                          {member.role} · <span className="font-mono">{member.agentCode}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={taskMap[member.id] ?? ''}
                    onChange={(e) =>
                      setTaskMap((prev) => ({
                        ...prev,
                        [member.id]: e.target.value,
                      }))
                    }
                    placeholder={`${member.name} için atanacak görev...`}
                    className="w-full px-3 py-1.5 text-xs bg-[#FAF7F0] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 focus:outline-none focus:border-[#2B6CB0]"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[#262320]/15 dark:border-slate-700/70 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={members.length === 0}
              className="px-4 py-2 text-sm font-medium text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3530] dark:hover:bg-[#357AC5] disabled:opacity-40 rounded-lg"
            >
              Görevleri Dağıt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
