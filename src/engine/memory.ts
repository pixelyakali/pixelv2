import {
  Agent,
  AgentMemoryRecord,
  MemoryOutcome,
  MemoryTone,
  MemoryType,
} from '../types';
import { formatSimTimeLabel } from './clock';

export const MAX_AGENT_MEMORY = 50;

export const MEMORY_TYPE_LABELS: Record<MemoryType, string> = {
  manager_talimati: 'Yönetici Talimatı',
  lider_dagitimi: 'Takım Lideri Dağıtımı',
  ziyaret_diyalogu: 'Ziyaret & Kahve Alanı',
  veri_aktarimi: 'Token Aktarımı',
  gorev_tamamlama: 'Görev Tamamlama',
  uyari: 'Context Şişmesi / Uyarı',
  catisma: 'Vardiya Gerilimi',
  ozet: 'Sıkıştırılmış Özet',
};

export const MEMORY_OUTCOME_LABELS: Record<MemoryOutcome, string> = {
  olumlu: 'Olumlu',
  notr: 'Nötr',
  olumsuz: 'Olumsuz',
};

export const MEMORY_TONE_LABELS: Record<MemoryTone, string> = {
  is_birlikci: 'İş Birlikçi',
  notr: 'Nötr',
  gergin: 'Gergin',
};

export interface CreateMemoryInput {
  id?: string;
  timestamp?: string;
  simMinutes: number;
  type: MemoryType;
  relatedAgentIds: string[];
  summary: string;
  outcome: MemoryOutcome;
  tone: MemoryTone;
  impactScore: number;
  historyEntryId?: string;
}

export function createMemoryRecord(input: CreateMemoryInput): AgentMemoryRecord {
  const ts = input.timestamp ?? new Date().toISOString();
  const simMin = Math.round(input.simMinutes);
  return {
    id:
      input.id ??
      `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: ts,
    simTimeLabel: formatSimTimeLabel(simMin),
    simMinutes: simMin,
    type: input.type,
    relatedAgentIds: Array.from(new Set(input.relatedAgentIds)),
    summary: input.summary.trim(),
    outcome: input.outcome,
    tone: input.tone,
    impactScore: Math.max(-10, Math.min(10, Math.round(input.impactScore))),
    historyEntryId: input.historyEntryId,
  };
}

/**
 * Appends a memory record while keeping at most MAX_AGENT_MEMORY (50) records.
 * When capacity is exceeded, oldest records are compressed into a single summarized 'ozet' record.
 */
export function appendAgentMemory(
  existing: AgentMemoryRecord[] | undefined,
  nextRecord: AgentMemoryRecord,
  maxItems = MAX_AGENT_MEMORY
): AgentMemoryRecord[] {
  const list = [nextRecord, ...(existing ?? [])];
  if (list.length <= maxItems) {
    return list;
  }

  // Keep newest (maxItems - 1) items, compress the tail oldest batch into 1 summary entry
  const keepCount = Math.max(10, maxItems - 1);
  const newest = list.slice(0, keepCount);
  const tail = list.slice(keepCount);

  if (tail.length === 0) return newest;

  const positive = tail.filter((m) => m.outcome === 'olumlu').length;
  const negative = tail.filter((m) => m.outcome === 'olumsuz').length;
  const tense = tail.filter((m) => m.tone === 'gergin').length;
  const netImpact = tail.reduce((acc, m) => acc + m.impactScore, 0);
  const related = Array.from(
    new Set(tail.flatMap((m) => m.relatedAgentIds))
  ).slice(0, 6);
  const oldestTime = tail[tail.length - 1];

  const compressed: AgentMemoryRecord = {
    id: `mem-summary-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: oldestTime.timestamp,
    simTimeLabel: oldestTime.simTimeLabel,
    simMinutes: oldestTime.simMinutes,
    type: 'ozet',
    relatedAgentIds: related,
    summary: `${tail.length} eski olay özetlendi: ${positive} olumlu, ${negative} olumsuz, ${tense} gergin etkileşim.`,
    outcome: netImpact > 2 ? 'olumlu' : netImpact < -2 ? 'olumsuz' : 'notr',
    tone: tense > positive ? 'gergin' : positive > tense ? 'is_birlikci' : 'notr',
    impactScore: Math.max(-10, Math.min(10, Math.round(netImpact / Math.max(1, tail.length)))),
  };

  return [...newest, compressed].slice(0, maxItems);
}

export function filterMemories(
  records: Array<{ agent: Agent; memory: AgentMemoryRecord }>,
  filters: {
    search?: string;
    agentId?: string;
    type?: 'all' | MemoryType;
    tone?: 'all' | MemoryTone;
    outcome?: 'all' | MemoryOutcome;
    simRangeMinutes?: 'all' | 'last60' | 'last240' | 'today';
    currentSimMinutes?: number;
  }
) {
  const q = (filters.search ?? '').trim().toLowerCase();
  const nowSim = filters.currentSimMinutes ?? 0;

  return records.filter(({ agent, memory }) => {
    if (filters.agentId && filters.agentId !== 'all') {
      const matchAgent =
        agent.id === filters.agentId ||
        memory.relatedAgentIds.includes(filters.agentId);
      if (!matchAgent) return false;
    }
    if (filters.type && filters.type !== 'all' && memory.type !== filters.type) {
      return false;
    }
    if (filters.tone && filters.tone !== 'all' && memory.tone !== filters.tone) {
      return false;
    }
    if (
      filters.outcome &&
      filters.outcome !== 'all' &&
      memory.outcome !== filters.outcome
    ) {
      return false;
    }
    if (filters.simRangeMinutes && filters.simRangeMinutes !== 'all') {
      const age = nowSim - memory.simMinutes;
      if (filters.simRangeMinutes === 'last60' && age > 60) return false;
      if (filters.simRangeMinutes === 'last240' && age > 240) return false;
      if (
        filters.simRangeMinutes === 'today' &&
        Math.floor(memory.simMinutes / 1440) !== Math.floor(nowSim / 1440)
      ) {
        return false;
      }
    }
    if (q) {
      const hit =
        memory.summary.toLowerCase().includes(q) ||
        agent.name.toLowerCase().includes(q) ||
        agent.agentCode.toLowerCase().includes(q) ||
        MEMORY_TYPE_LABELS[memory.type].toLowerCase().includes(q) ||
        memory.simTimeLabel.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}

export function buildSeedMemoriesForAgent(
  agent: Agent,
  allAgents: Agent[],
  baseSimMinutes: number
): AgentMemoryRecord[] {
  if (agent.memories && agent.memories.length > 0) {
    return agent.memories.slice(0, MAX_AGENT_MEMORY);
  }

  const sameTeamPeer = allAgents.find(
    (a) => a.id !== agent.id && a.teamId === agent.teamId
  );
  const mgr = allAgents.find((a) => a.hierarchyTier === 'manager');

  const records: AgentMemoryRecord[] = [];
  records.push(
    createMemoryRecord({
      id: `mem-seed-${agent.id}-1`,
      simMinutes: Math.max(0, baseSimMinutes - 35),
      type: 'gorev_tamamlama',
      relatedAgentIds: sameTeamPeer ? [sameTeamPeer.id] : [],
      summary: `"${agent.task}" kapsamında rutin angarya adımı çapalandı.`,
      outcome: 'olumlu',
      tone: 'is_birlikci',
      impactScore: 4,
    })
  );

  if (sameTeamPeer) {
    records.push(
      createMemoryRecord({
        id: `mem-seed-${agent.id}-2`,
        simMinutes: Math.max(0, baseSimMinutes - 18),
        type: 'ziyaret_diyalogu',
        relatedAgentIds: [sameTeamPeer.id],
        summary: `${sameTeamPeer.name} ile Kahve Alanı'nda bağlam tazeleme ve iş sırası görüşüldü.`,
        outcome: 'olumlu',
        tone: 'is_birlikci',
        impactScore: 5,
      })
    );
  }

  if (agent.lastDirective && mgr && mgr.id !== agent.id) {
    records.push(
      createMemoryRecord({
        id: `mem-seed-${agent.id}-3`,
        simMinutes: Math.max(0, baseSimMinutes - 10),
        type: 'manager_talimati',
        relatedAgentIds: [mgr.id],
        summary: `${mgr.name} (Ofis Yöneticisi) talimatı alındı: "${agent.lastDirective.slice(0, 68)}"`,
        outcome: 'notr',
        tone: 'notr',
        impactScore: 2,
      })
    );
  }

  return records;
}
