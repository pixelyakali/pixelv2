import {
  Agent,
  DecaySpeed,
  MemoryOutcome,
  MemoryTone,
  MoodIntensity,
  Relationship,
  RelationshipScorePoint,
  RelationshipThermalCategory,
} from '../types';
import { formatSimTimeLabel } from './clock';
import { getIntensityMultiplier } from './mood';

export const MAX_SCORE_HISTORY = 24;

export function strengthToBaseScore(strength: 1 | 2 | 3 | 4 | 5): number {
  switch (strength) {
    case 1:
      return 22;
    case 2:
      return 38;
    case 3:
      return 56;
    case 4:
      return 74;
    case 5:
      return 90;
  }
}

export function scoreToStrength(score: number): 1 | 2 | 3 | 4 | 5 {
  if (score < 24) return 1;
  if (score < 44) return 2;
  if (score < 64) return 3;
  if (score < 82) return 4;
  return 5;
}

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function getRelationshipScore(rel: Relationship): number {
  if (typeof rel.score === 'number' && Number.isFinite(rel.score)) {
    return clampScore(rel.score);
  }
  return strengthToBaseScore(rel.strength);
}

export function getRelationshipThermalCategory(
  score: number
): RelationshipThermalCategory {
  if (score >= 72) return 'sicak';
  if (score >= 45) return 'notr';
  if (score >= 25) return 'soguk';
  return 'gergin';
}

export const THERMAL_META: Record<
  RelationshipThermalCategory,
  { label: string; strokeColor: string; badgeText: string; badgeBg: string }
> = {
  sicak: {
    label: 'Sıcak',
    strokeColor: '#389E73',
    badgeText: 'text-[#1E6B4C] dark:text-[#55C794]',
    badgeBg: 'bg-[#EAF7F1] dark:bg-[#389E73]/15',
  },
  notr: {
    label: 'Nötr',
    strokeColor: '#2B6CB0',
    badgeText: 'text-[#1F518A] dark:text-[#6DB3F2]',
    badgeBg: 'bg-[#EBF3FB] dark:bg-[#2B6CB0]/15',
  },
  soguk: {
    label: 'Soğuk',
    strokeColor: '#64748B',
    badgeText: 'text-[#475569] dark:text-slate-300',
    badgeBg: 'bg-[#E6DEC8] dark:bg-[#212634]',
  },
  gergin: {
    label: 'Gergin',
    strokeColor: '#D64545',
    badgeText: 'text-[#9B2B2B] dark:text-[#F07878]',
    badgeBg: 'bg-[#FCECEC] dark:bg-[#D64545]/15',
  },
};

export function appendScoreHistory(
  history: RelationshipScorePoint[] | undefined,
  score: number,
  simMinutes: number,
  reason?: string
): RelationshipScorePoint[] {
  const existing = history ?? [];
  const last = existing[existing.length - 1];
  if (last && Math.abs(last.simMinutes - simMinutes) < 5 && last.score === score) {
    return existing;
  }
  const nextPoint: RelationshipScorePoint = {
    simMinutes: Math.round(simMinutes),
    simTimeLabel: formatSimTimeLabel(simMinutes),
    score: clampScore(score),
    reason,
  };
  return [...existing, nextPoint].slice(-MAX_SCORE_HISTORY);
}

export function hydrateRelationship(
  rel: Relationship,
  baseSimMinutes: number
): Relationship {
  const initialStrength = rel.initialStrength ?? rel.strength;
  const score = getRelationshipScore(rel);
  const status = rel.status ?? 'active';
  const lastInteractionSimMinutes =
    rel.lastInteractionSimMinutes ?? Math.round(baseSimMinutes - 15);

  const scoreHistory =
    rel.scoreHistory && rel.scoreHistory.length > 0
      ? rel.scoreHistory
      : [
          {
            simMinutes: Math.max(0, Math.round(baseSimMinutes - 60)),
            simTimeLabel: formatSimTimeLabel(Math.max(0, baseSimMinutes - 60)),
            score: clampScore(score - 3),
            reason: 'Başlangıç bağı',
          },
          {
            simMinutes: Math.round(baseSimMinutes),
            simTimeLabel: formatSimTimeLabel(baseSimMinutes),
            score,
            reason: 'Güncel skor',
          },
        ];

  return {
    ...rel,
    initialStrength,
    score,
    strength: scoreToStrength(score),
    status,
    lastInteractionSimMinutes,
    scoreHistory,
  };
}

export interface InteractionRelationUpdateParams {
  relationships: Relationship[];
  agents: Agent[];
  agentAId: string;
  agentBId: string;
  outcome: MemoryOutcome;
  tone: MemoryTone;
  simMinutes: number;
  intensity: MoodIntensity;
  reason: string;
}

/**
 * Updates relationship score between two interacting agents.
 * If no direct relationship exists yet, creates a weak 'suggested' bond ("Önerilen Bağ").
 */
export function updateRelationshipsOnInteraction(
  params: InteractionRelationUpdateParams
): { relationships: Relationship[]; createdSuggested: boolean } {
  const {
    relationships,
    agents,
    agentAId,
    agentBId,
    outcome,
    tone,
    simMinutes,
    intensity,
    reason,
  } = params;

  if (!agentAId || !agentBId || agentAId === agentBId) {
    return { relationships, createdSuggested: false };
  }

  const mul = getIntensityMultiplier(intensity);
  let delta = 0;

  if (tone === 'gergin' || outcome === 'olumsuz') {
    delta = -(tone === 'gergin' && outcome === 'olumsuz' ? 10 : 6) * mul;
  } else if (outcome === 'olumlu' && tone === 'is_birlikci') {
    delta = 4 * mul;
  } else if (outcome === 'olumlu') {
    delta = 2 * mul;
  } else {
    delta = 1;
  }

  const existingIndex = relationships.findIndex(
    (r) =>
      (r.sourceId === agentAId && r.targetId === agentBId) ||
      (r.targetId === agentAId && r.sourceId === agentBId)
  );

  if (existingIndex >= 0) {
    const nextList = relationships.map((rel, idx) => {
      if (idx !== existingIndex) return rel;
      const curScore = getRelationshipScore(rel);
      const nextScore = clampScore(curScore + delta);
      return {
        ...rel,
        score: nextScore,
        strength: scoreToStrength(nextScore),
        lastInteractionSimMinutes: Math.round(simMinutes),
        scoreHistory: appendScoreHistory(
          rel.scoreHistory,
          nextScore,
          simMinutes,
          reason
        ),
      };
    });
    return { relationships: nextList, createdSuggested: false };
  }

  // Only create automatic suggested link if both agents actually exist
  const src = agents.find((a) => a.id === agentAId);
  const tgt = agents.find((a) => a.id === agentBId);
  if (!src || !tgt) {
    return { relationships, createdSuggested: false };
  }

  const initialSuggestedScore = clampScore(
    tone === 'gergin' ? 20 : outcome === 'olumlu' ? 32 : 26
  );

  const suggestedRel: Relationship = {
    id: `rel-sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceId: agentAId,
    targetId: agentBId,
    type: 'Koordinasyon',
    strength: scoreToStrength(initialSuggestedScore),
    initialStrength: 1,
    score: initialSuggestedScore,
    status: 'suggested',
    lastInteractionSimMinutes: Math.round(simMinutes),
    scoreHistory: [
      {
        simMinutes: Math.round(simMinutes),
        simTimeLabel: formatSimTimeLabel(simMinutes),
        score: initialSuggestedScore,
        reason: 'Otomatik önerilen bağ',
      },
    ],
    connectionCode: `SUG_${src.agentCode.replace('AGN-', '').replace(/-/g, '')}_${tgt.agentCode.replace('AGN-', '').replace(/-/g, '')}`,
    description: `${src.name} ile ${tgt.name} arasındaki etkileşimden otomatik önerildi.`,
    bidirectional: true,
  };

  return {
    relationships: [...relationships, suggestedRel],
    createdSuggested: true,
  };
}

/**
 * Slowly cools down relationships that haven't seen interaction for a long simulated period.
 */
export function applyRelationshipDecay(
  relationships: Relationship[],
  currentSimMinutes: number,
  decaySpeed: DecaySpeed
): Relationship[] {
  const idleThreshold =
    decaySpeed === 'hizli' ? 90 : decaySpeed === 'orta' ? 160 : 280;
  const decayStep =
    decaySpeed === 'hizli' ? 2 : decaySpeed === 'orta' ? 1.2 : 0.6;

  let changed = false;
  const next = relationships.map((rel) => {
    const last = rel.lastInteractionSimMinutes ?? currentSimMinutes;
    const elapsed = currentSimMinutes - last;
    if (elapsed < idleThreshold) return rel;

    const curScore = getRelationshipScore(rel);
    // Do not decay completely below 15 purely from inactivity
    if (curScore <= 18) return rel;

    changed = true;
    const nextScore = clampScore(curScore - decayStep);
    return {
      ...rel,
      score: nextScore,
      strength: scoreToStrength(nextScore),
      lastInteractionSimMinutes: Math.round(currentSimMinutes - idleThreshold * 0.4),
      scoreHistory: appendScoreHistory(
        rel.scoreHistory,
        nextScore,
        currentSimMinutes,
        'Uzun süre etkileşim olmadı (soğuma)'
      ),
    };
  });

  return changed ? next : relationships;
}
