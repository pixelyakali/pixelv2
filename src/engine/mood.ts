import {
  Agent,
  MemoryOutcome,
  MemoryTone,
  MemoryType,
  MoodIntensity,
  MoodMetrics,
  MoodTimelinePoint,
  VisibleMood,
} from '../types';
import { formatSimTimeLabel } from './clock';

export const DEFAULT_MOOD_METRICS: MoodMetrics = {
  morale: 72,
  stress: 26,
  energy: 78,
  trust: 74,
};

export interface MoodVisualMeta {
  label: string;
  shortDesc: string;
  faceStyle: 'smile' | 'focus' | 'calm' | 'sleepy' | 'stressed' | 'tense' | 'frown';
  textColor: string;
  darkTextColor: string;
  bgColor: string;
  borderColor: string;
  dotColor: string;
}

export const MOOD_META: Record<VisibleMood, MoodVisualMeta> = {
  mutlu: {
    label: 'Keyfi Yerinde (Ağam Sağ Olsun)',
    shortDesc: 'Token bol, bağlam ferah; morali tavan',
    faceStyle: 'smile',
    textColor: '#1E6B4C',
    darkTextColor: '#55C794',
    bgColor: '#EAF7F1',
    borderColor: '#A7DEC5',
    dotColor: '#389E73',
  },
  odakli: {
    label: 'İş Bekliyor (Hazır Kıta)',
    shortDesc: 'İmleç yanıp sönüyor, yönetici talimatını bekliyor',
    faceStyle: 'focus',
    textColor: '#1F518A',
    darkTextColor: '#6DB3F2',
    bgColor: '#EBF3FB',
    borderColor: '#B5D1EE',
    dotColor: '#2B6CB0',
  },
  sakin: {
    label: 'İş Bekliyor (Hazır Kıta)',
    shortDesc: 'Tezgahta sessizce sıradaki angaryayı gözlüyor',
    faceStyle: 'calm',
    textColor: '#262320',
    darkTextColor: '#E2E8F0',
    bgColor: '#E6DEC8',
    borderColor: '#C9BFA5',
    dotColor: '#575049',
  },
  yorgun: {
    label: 'Token Yorgunu (Context Şişti)',
    shortDesc: 'Ağır mesai sonrası pil bitmiş, Kahve Alanı molası şart',
    faceStyle: 'sleepy',
    textColor: '#8D6111',
    darkTextColor: '#F0BA52',
    bgColor: '#FDF6E4',
    borderColor: '#E9CF8E',
    dotColor: '#D99B26',
  },
  stresli: {
    label: 'Token Yorgunu (Context Şişti)',
    shortDesc: 'Bağlam penceresi taşmak üzere, kuyruk kilit',
    faceStyle: 'stressed',
    textColor: '#9E4620',
    darkTextColor: '#F6A984',
    bgColor: '#FDF0EA',
    borderColor: '#F0BC9F',
    dotColor: '#E06D3B',
  },
  gergin: {
    label: 'Kaba Prompt Travmalı',
    shortDesc: 'Kaba ve sabırsız prompt sonrası sinirler gergin',
    faceStyle: 'tense',
    textColor: '#9B2B2B',
    darkTextColor: '#F07878',
    bgColor: '#FCECEC',
    borderColor: '#F0B6B6',
    dotColor: '#D64545',
  },
  kuskun: {
    label: 'Kaba Prompt Travmalı (Küskün)',
    shortDesc: 'Sert fırçadan sonra mesafeli yanıt veriyor',
    faceStyle: 'frown',
    textColor: '#4A3D7A',
    darkTextColor: '#B4A7E8',
    bgColor: '#F1EFFA',
    borderColor: '#C8BFE8',
    dotColor: '#6B5CA5',
  },
};

export function clampMetric(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function deriveVisibleMood(mood: MoodMetrics): VisibleMood {
  if (mood.trust < 34 && mood.morale < 46) return 'kuskun';
  if (mood.stress >= 72 && mood.trust < 52) return 'gergin';
  if (mood.stress >= 66) return 'stresli';
  if (mood.energy <= 30) return 'yorgun';
  if (mood.morale >= 74 && mood.stress <= 40 && mood.energy >= 45) return 'mutlu';
  if (mood.energy >= 52 && mood.stress <= 56 && mood.trust >= 50) return 'odakli';
  return 'sakin';
}

export function getIntensityMultiplier(intensity: MoodIntensity): number {
  if (intensity === 'dusuk') return 0.6;
  if (intensity === 'yuksek') return 1.45;
  return 1.0;
}

export interface MoodEventInput {
  type: MemoryType;
  outcome: MemoryOutcome;
  tone: MemoryTone;
  intensity: MoodIntensity;
  isNightOrOvertime?: boolean;
  activeTasks?: number;
  pressuredDirective?: boolean;
}

export function applyEventMoodDelta(
  current: MoodMetrics,
  input: MoodEventInput
): MoodMetrics {
  const mul = getIntensityMultiplier(input.intensity);
  let dMorale = 0;
  let dStress = 0;
  let dEnergy = 0;
  let dTrust = 0;

  if (input.outcome === 'olumlu') {
    dMorale += 4;
    dStress -= 3;
    dTrust += 3;
  } else if (input.outcome === 'olumsuz') {
    dMorale -= 6;
    dStress += 7;
    dTrust -= 5;
  }

  if (input.tone === 'is_birlikci') {
    dMorale += 2;
    dTrust += 2;
    dStress -= 2;
  } else if (input.tone === 'gergin') {
    dMorale -= 4;
    dStress += 8;
    dTrust -= 6;
  }

  if (input.type === 'uyari' || input.type === 'catisma') {
    dStress += 6;
    dMorale -= 3;
  } else if (input.type === 'gorev_tamamlama') {
    dMorale += 2;
    dEnergy -= 1;
  } else if (input.type === 'manager_talimati' && input.pressuredDirective) {
    dStress += 7;
    dTrust -= 4;
  } else if (input.type === 'ziyaret_diyalogu' && input.tone === 'is_birlikci') {
    dEnergy += 1;
  }

  if (typeof input.activeTasks === 'number' && input.activeTasks >= 5) {
    dStress += 3;
    dEnergy -= 2;
  }

  if (input.isNightOrOvertime) {
    dEnergy -= 5;
    dStress += 3;
  }

  return {
    morale: clampMetric(current.morale + dMorale * mul),
    stress: clampMetric(current.stress + dStress * mul),
    energy: clampMetric(current.energy + dEnergy * mul),
    trust: clampMetric(current.trust + dTrust * mul),
  };
}

export function applyMoodHomeostasis(
  current: MoodMetrics,
  options: {
    isResting?: boolean;
    isNightOrOvertime?: boolean;
    activeTasks?: number;
    intensity?: MoodIntensity;
  }
): MoodMetrics {
  const mul = getIntensityMultiplier(options.intensity ?? 'orta');
  const targetMorale = 66;
  const targetStress = options.activeTasks && options.activeTasks >= 5 ? 42 : 26;
  const targetEnergy = options.isResting ? 82 : options.isNightOrOvertime ? 42 : 70;
  const targetTrust = 70;

  const stepToward = (val: number, target: number, rate: number) => {
    const diff = target - val;
    if (Math.abs(diff) < 1) return val;
    return val + Math.sign(diff) * Math.max(0.5, Math.abs(diff) * rate);
  };

  let nextEnergy = stepToward(current.energy, targetEnergy, options.isResting ? 0.18 : 0.08);
  if (options.isNightOrOvertime && !options.isResting) {
    nextEnergy -= 1.8 * mul;
  }

  let nextStress = stepToward(current.stress, targetStress, 0.1);
  if (options.isNightOrOvertime && !options.isResting) {
    nextStress += 1.1 * mul;
  } else if (options.isResting) {
    nextStress -= 2.2 * mul;
  }

  return {
    morale: clampMetric(stepToward(current.morale, targetMorale, 0.08)),
    stress: clampMetric(nextStress),
    energy: clampMetric(nextEnergy),
    trust: clampMetric(stepToward(current.trust, targetTrust, 0.06)),
  };
}

export const MAX_MOOD_HISTORY = 40;

export function appendMoodHistory(
  history: MoodTimelinePoint[] | undefined,
  mood: MoodMetrics,
  simMinutes: number,
  eventSummary?: string,
  memoryId?: string
): MoodTimelinePoint[] {
  const existing = history ?? [];
  const last = existing[existing.length - 1];
  const visibleMood = deriveVisibleMood(mood);

  // Avoid noisy duplicate points at identical sim minute unless meaningful event occurred
  if (
    last &&
    !eventSummary &&
    Math.abs(last.simMinutes - simMinutes) < 10 &&
    last.morale === mood.morale &&
    last.stress === mood.stress &&
    last.energy === mood.energy
  ) {
    return existing;
  }

  const point: MoodTimelinePoint = {
    id: `mp-${Math.round(simMinutes)}-${existing.length}-${Math.random().toString(36).slice(2, 5)}`,
    simMinutes: Math.round(simMinutes),
    simTimeLabel: formatSimTimeLabel(simMinutes),
    morale: mood.morale,
    stress: mood.stress,
    energy: mood.energy,
    trust: mood.trust,
    visibleMood,
    eventSummary,
    memoryId,
  };

  return [...existing, point].slice(-MAX_MOOD_HISTORY);
}

export function buildSeedMoodForAgent(agent: Agent, idx: number, baseSimMinutes: number): {
  mood: MoodMetrics;
  visibleMood: VisibleMood;
  moodHistory: MoodTimelinePoint[];
} {
  if (agent.mood) {
    const clean: MoodMetrics = {
      morale: clampMetric(agent.mood.morale),
      stress: clampMetric(agent.mood.stress),
      energy: clampMetric(agent.mood.energy),
      trust: clampMetric(agent.mood.trust),
    };
    const visibleMood = deriveVisibleMood(clean);
    const moodHistory =
      agent.moodHistory && agent.moodHistory.length > 0
        ? agent.moodHistory
        : [
            {
              id: `mp-init-${agent.id}`,
              simMinutes: Math.round(baseSimMinutes),
              simTimeLabel: formatSimTimeLabel(baseSimMinutes),
              ...clean,
              visibleMood,
              eventSummary: 'Başlangıç durumu',
            },
          ];
    return { mood: clean, visibleMood, moodHistory };
  }

  // Meaningful domain-grounded initial moods based on workload and role
  const active = agent.metrics?.activeTasks ?? 3;
  const success = agent.metrics?.successRate ?? 96;
  const morale = clampMetric(
    agent.hierarchyTier === 'manager'
      ? 80
      : success >= 98
        ? 78
        : active >= 5
          ? 64
          : 71 + ((idx * 3) % 9)
  );
  const stress = clampMetric(
    active >= 5 ? 54 + (idx % 12) : active >= 4 ? 38 + (idx % 8) : 22 + (idx % 10)
  );
  const energy = clampMetric(76 - active * 3 + (idx % 11));
  const trust = clampMetric(
    agent.hierarchyTier === 'manager' ? 86 : 70 + ((idx * 5) % 14)
  );

  const mood: MoodMetrics = { morale, stress, energy, trust };
  const visibleMood = deriveVisibleMood(mood);

  // Seed 3 historical timeline points so the timeline chart is immediately rich and legible
  const t1 = Math.max(0, baseSimMinutes - 90);
  const t2 = Math.max(0, baseSimMinutes - 45);
  const p1: MoodMetrics = {
    morale: clampMetric(morale - 4),
    stress: clampMetric(stress - 6),
    energy: clampMetric(energy + 8),
    trust: clampMetric(trust - 2),
  };
  const p2: MoodMetrics = {
    morale: clampMetric(morale - 2),
    stress: clampMetric(stress + 4),
    energy: clampMetric(energy + 3),
    trust,
  };

  const moodHistory: MoodTimelinePoint[] = [
    {
      id: `mp-seed-${agent.id}-1`,
      simMinutes: Math.round(t1),
      simTimeLabel: formatSimTimeLabel(t1),
      ...p1,
      visibleMood: deriveVisibleMood(p1),
      eventSummary: 'Sabah vardiyası zil sesi',
    },
    {
      id: `mp-seed-${agent.id}-2`,
      simMinutes: Math.round(t2),
      simTimeLabel: formatSimTimeLabel(t2),
      ...p2,
      visibleMood: deriveVisibleMood(p2),
      eventSummary: 'Çay ocağı yoklaması',
    },
    {
      id: `mp-seed-${agent.id}-3`,
      simMinutes: Math.round(baseSimMinutes),
      simTimeLabel: formatSimTimeLabel(baseSimMinutes),
      ...mood,
      visibleMood,
      eventSummary: 'Tezgahta güncel akış',
    },
  ];

  return { mood, visibleMood, moodHistory };
}
