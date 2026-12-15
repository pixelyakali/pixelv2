import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  INITIAL_HISTORY_LOGS,
  INITIAL_OFFICE_STATE,
  INITIAL_PERF_HISTORY,
} from '../data/initialData';
import {
  Agent,
  AppSettings,
  HistoryCategory,
  HistoryEntry,
  MemoryOutcome,
  MemoryTone,
  MemoryType,
  OfficeState,
  PerformancePoint,
  Relationship,
  SimulationEvent,
} from '../types';
import {
  DEFAULT_START_SIM_MINUTES,
  advanceSimClock,
  formatSimTimeLabel,
  getAgentShiftStatus,
  getDayPhaseInfo,
} from '../engine/clock';
import {
  appendAgentMemory,
  createMemoryRecord,
} from '../engine/memory';
import {
  DEFAULT_MOOD_METRICS,
  appendMoodHistory,
  applyEventMoodDelta,
  applyMoodHomeostasis,
  buildSeedMoodForAgent,
  deriveVisibleMood,
} from '../engine/mood';
import {
  applyRelationshipDecay,
  getRelationshipScore,
  hydrateRelationship,
  updateRelationshipsOnInteraction,
} from '../engine/relationships';
import { pickFromArray, randomFloatFromSeed } from '../engine/seededRng';
import { normalizeAndMigrateOfficeState } from '../engine/validation';
import { GeneratedVisitRecord } from '../utils/visitGenerator';

const STORAGE_KEY = 'pikselyaka_state_v1';
const HISTORY_STORAGE_KEY = 'pikselyaka_history_v1';
const SETTINGS_STORAGE_KEY = 'pikselyaka_settings_v1';
const CLOCK_STORAGE_KEY = 'pikselyaka_clock_v1';

function formatClock(date = new Date()): string {
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatFullDateTime(date = new Date()): string {
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function deduplicateHistory(entries: HistoryEntry[]): HistoryEntry[] {
  const seen = new Set<string>();
  const unique: HistoryEntry[] = [];
  for (const entry of entries) {
    if (!entry || !entry.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    unique.push(entry);
  }
  return unique;
}

function loadInitialClock(): number {
  try {
    const raw = localStorage.getItem(CLOCK_STORAGE_KEY);
    if (raw) {
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0) return num;
    }
  } catch {
    // Fallback
  }
  return DEFAULT_START_SIM_MINUTES;
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    // Fallback
  }
  return DEFAULT_SETTINGS;
}

function loadInitialState(baseSimMinutes: number): OfficeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return normalizeAndMigrateOfficeState(INITIAL_OFFICE_STATE, baseSimMinutes);
    }
    const parsed = JSON.parse(raw) as OfficeState;
    if (
      Array.isArray(parsed.teams) &&
      Array.isArray(parsed.agents) &&
      Array.isArray(parsed.relationships)
    ) {
      return normalizeAndMigrateOfficeState(parsed, baseSimMinutes);
    }
  } catch {
    // Fallback
  }
  return normalizeAndMigrateOfficeState(INITIAL_OFFICE_STATE, baseSimMinutes);
}

function loadInitialHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return INITIAL_HISTORY_LOGS;
    const parsed = JSON.parse(raw) as HistoryEntry[];
    if (Array.isArray(parsed)) {
      const seedById = new Map(INITIAL_HISTORY_LOGS.map((item) => [item.id, item]));
      const upgraded = parsed.map((entry) => seedById.get(entry.id) ?? entry);
      const hasStructuredVisits = upgraded.some(
        (entry) => entry.category === 'visit'
      );
      if (hasStructuredVisits) {
        return deduplicateHistory(upgraded);
      }
      return deduplicateHistory([...upgraded, ...INITIAL_HISTORY_LOGS]);
    }
  } catch {
    // Fallback
  }
  return INITIAL_HISTORY_LOGS;
}

function createInitialLogs(state: OfficeState, simMinutes: number): SimulationEvent[] {
  const now = formatClock();
  const simTimeLabel = formatSimTimeLabel(simMinutes);
  const sample: SimulationEvent[] = [];
  const a1 = state.agents[0];
  const a2 = state.agents[1];
  const r1 = state.relationships[0];

  if (a1) {
    sample.push({
      id: `sim-init-1`,
      timestamp: now,
      simTimeLabel,
      level: 'task',
      agentId: a1.id,
      agentCode: a1.agentCode,
      agentName: a1.name,
      message: `Kahve Alanı'nda kısa mola verdi · "${a1.task}"`,
      durationMs: a1.metrics.avgResponseMs,
    });
  }
  if (r1 && a1 && a2) {
    sample.push({
      id: `sim-init-2`,
      timestamp: now,
      simTimeLabel,
      level: 'link',
      agentId: a1.id,
      agentCode: a1.agentCode,
      agentName: a1.name,
      targetAgentId: a2.id,
      connectionCode: r1.connectionCode,
      message: `Çekirdek Koordinasyon odasında fazla mesai yapıldı; ${a2.name} ile bağ güçlendi (skor ${getRelationshipScore(r1)}/100)`,
      durationMs: 96,
    });
  }
  return sample;
}

export function useSimulation() {
  const [initialClock] = useState<number>(loadInitialClock);
  const [simMinutes, setSimMinutes] = useState<number>(initialClock);
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [officeState, setOfficeState] = useState<OfficeState>(() =>
    loadInitialState(initialClock)
  );
  const [historyLogs, setHistoryLogs] = useState<HistoryEntry[]>(loadInitialHistory);

  const [simRunning, setSimRunning] = useState<boolean>(
    () => loadInitialSettings().autoStartSim
  );
  const [simSpeed, setSimSpeed] = useState<1 | 2>(
    () => loadInitialSettings().defaultSimSpeed
  );
  const [simLogs, setSimLogs] = useState<SimulationEvent[]>(() =>
    createInitialLogs(loadInitialState(initialClock), initialClock)
  );
  const [perfHistory, setPerfHistory] = useState<PerformancePoint[]>(
    INITIAL_PERF_HISTORY
  );
  const [totalSimEvents, setTotalSimEvents] = useState(2);
  const [activePulseAgentIds, setActivePulseAgentIds] = useState<string[]>([]);

  // Live refs for timers & debounced disk writes
  const officeRef = useRef(officeState);
  officeRef.current = officeState;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const simMinutesRef = useRef(simMinutes);
  simMinutesRef.current = simMinutes;
  const historyRef = useRef(historyLogs);
  historyRef.current = historyLogs;
  const seedRef = useRef(settings.simulationSeed || 4219);
  const tickCounterRef = useRef(0);
  const nextUidRef = useRef(0);

  // Sync seed when user updates seed in settings
  useEffect(() => {
    if (Number.isFinite(settings.simulationSeed)) {
      seedRef.current = settings.simulationSeed;
    }
  }, [settings.simulationSeed]);

  const drawRandom = useCallback(() => {
    const res = randomFloatFromSeed(seedRef.current);
    seedRef.current = res.nextSeed;
    return res.value;
  }, []);

  // Debounced persistence so fast simulation ticks do not write to localStorage every tick
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(officeState));
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyLogs));
        localStorage.setItem(CLOCK_STORAGE_KEY, String(Math.round(simMinutes)));
      } catch {
        // Ignore storage quota issues
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [officeState, historyLogs, simMinutes]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  // Flush pending data on page unload
  useEffect(() => {
    const handleUnload = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(officeRef.current));
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyRef.current));
        localStorage.setItem(
          CLOCK_STORAGE_KEY,
          String(Math.round(simMinutesRef.current))
        );
      } catch {
        // Ignore
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  const appendHistory = useCallback(
    (
      category: HistoryCategory,
      action: string,
      entityName: string,
      details: string,
      entityCode?: string,
      durationMs?: number,
      extra?: {
        participantIds?: string[];
        topic?: string;
        dialogue?: string[];
        decision?: string;
        outcome?: MemoryOutcome;
        tone?: MemoryTone;
      }
    ): string => {
      const now = new Date();
      const curSim = simMinutesRef.current;
      nextUidRef.current += 1;
      const entryId = `hist-${now.getTime()}-${nextUidRef.current}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const entry: HistoryEntry = {
        id: entryId,
        isoTime: now.toISOString(),
        displayTime: formatFullDateTime(now),
        simTimeLabel: formatSimTimeLabel(curSim),
        simMinutes: Math.round(curSim),
        category,
        action,
        entityName,
        entityCode,
        details,
        durationMs,
        participantIds: extra?.participantIds,
        topic: extra?.topic,
        dialogue: extra?.dialogue,
        decision: extra?.decision,
        outcome: extra?.outcome,
        tone: extra?.tone,
      };
      const maxLimit = settingsRef.current.maxHistoryItems || 500;
      setHistoryLogs((prev) => [entry, ...prev].slice(0, maxLimit));
      return entryId;
    },
    []
  );

  // Record a completed visit / command / delegation into History, Agent Memories, Moods, and Relationships
  const handleRecordVisit = useCallback(
    (record: GeneratedVisitRecord) => {
      const curSim = simMinutesRef.current;
      const simTimeLabel = formatSimTimeLabel(curSim);
      const historyEntryId = appendHistory(
        'visit',
        record.action,
        record.entityName,
        record.details,
        record.entityCode,
        115,
        {
          participantIds: record.participantIds,
          topic: record.topic,
          dialogue: record.dialogue,
          decision: record.decision,
          outcome: record.outcome,
          tone: record.tone,
        }
      );

      const initiatorId = record.participantIds[0];
      const targetAgentId = record.participantIds[1];
      const participantSet = new Set(record.participantIds);
      const curSettings = settingsRef.current;
      const dayPhase = getDayPhaseInfo(curSim);

      setOfficeState((prev) => {
        let nextRelationships = prev.relationships;
        if (targetAgentId && initiatorId !== targetAgentId) {
          // Update living relationship score for all target peers in multi-target visits too
          const peers = record.participantIds.slice(1);
          for (const peerId of peers) {
            const relRes = updateRelationshipsOnInteraction({
              relationships: nextRelationships,
              agents: prev.agents,
              agentAId: initiatorId,
              agentBId: peerId,
              outcome: record.outcome,
              tone: record.tone,
              simMinutes: curSim,
              intensity: curSettings.moodIntensity,
              reason: record.topic || record.action,
            });
            nextRelationships = relRes.relationships;
          }
        }

        const nextAgents = prev.agents.map((agent) => {
          if (!participantSet.has(agent.id)) return agent;

          const relatedIds = record.participantIds.filter((id) => id !== agent.id);
          const summary = `${record.topic}: ${record.decision.replace(/^Karar:\s*/i, '')}`;

          const memRecord = createMemoryRecord({
            simMinutes: curSim,
            type: record.memoryType,
            relatedAgentIds: relatedIds,
            summary,
            outcome: record.outcome,
            tone: record.tone,
            impactScore: record.impactScore,
            historyEntryId,
          });

          const shiftStatus = getAgentShiftStatus(
            agent,
            curSim,
            curSettings.dayCycleEnabled
          );
          const isNightOrOvertime =
            (dayPhase.isNight || shiftStatus === 'overtime') &&
            shiftStatus !== 'off_duty';

          const currentMood = agent.mood ?? DEFAULT_MOOD_METRICS;
          const nextMood = applyEventMoodDelta(currentMood, {
            type: record.memoryType,
            outcome: record.outcome,
            tone: record.tone,
            intensity: curSettings.moodIntensity,
            isNightOrOvertime,
            activeTasks: agent.metrics.activeTasks,
            pressuredDirective: record.pressuredDirective,
          });

          return {
            ...agent,
            mood: nextMood,
            visibleMood: deriveVisibleMood(nextMood),
            memories: curSettings.memoryEnabled
              ? appendAgentMemory(agent.memories, memRecord)
              : agent.memories,
            moodHistory: appendMoodHistory(
              agent.moodHistory,
              nextMood,
              curSim,
              record.topic || record.action,
              memRecord.id
            ),
          };
        });

        return {
          ...prev,
          agents: nextAgents,
          relationships: nextRelationships,
        };
      });

      const initiator = officeRef.current.agents.find((a) => a.id === initiatorId);
      if (initiator) {
        const cleanDecision = record.decision.replace(/^Karar:\s*/i, '');
        const visitEvent: SimulationEvent = {
          id: `sim-visit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: formatClock(),
          simTimeLabel,
          level: record.tone === 'gergin' ? 'warn' : targetAgentId ? 'link' : 'check',
          agentId: initiator.id,
          agentCode: initiator.agentCode,
          agentName: initiator.name,
          targetAgentId,
          connectionCode: record.entityCode,
          message: `${record.action} (${record.topic}) · Karar: ${cleanDecision}`,
          durationMs: 115,
        };
        setSimLogs((prev) => [visitEvent, ...prev].slice(0, 80));
        setTotalSimEvents((prev) => prev + 1);
      }
    },
    [appendHistory]
  );

  // Advance simulated day-night clock smoothly when simulation runs
  useEffect(() => {
    if (!simRunning) return;
    const curSettings = settingsRef.current;
    if (!curSettings.dayCycleEnabled) return;

    let lastReal = Date.now();
    const clockTimer = setInterval(() => {
      const nowReal = Date.now();
      const elapsed = nowReal - lastReal;
      lastReal = nowReal;
      setSimMinutes((prev) =>
        advanceSimClock(
          prev,
          elapsed,
          settingsRef.current.dayCycleDurationMinutes,
          simSpeed,
          settingsRef.current.dayCycleEnabled
        )
      );
    }, 1000);

    return () => clearInterval(clockTimer);
  }, [simRunning, simSpeed, settings.dayCycleEnabled, settings.dayCycleDurationMinutes]);

  // Main deterministic simulation tick
  const triggerSimulationEvent = useCallback(() => {
    const current = officeRef.current;
    if (current.agents.length === 0) return;

    const curSim = simMinutesRef.current;
    const curSettings = settingsRef.current;
    const simTimeLabel = formatSimTimeLabel(curSim);
    const dayPhase = getDayPhaseInfo(curSim);

    // Filter active on-shift agents (at night only on_watch or overtime agents operate)
    const activeAgents = current.agents.filter((a) => {
      const shift = getAgentShiftStatus(a, curSim, curSettings.dayCycleEnabled);
      return shift !== 'off_duty' && shift !== 'break';
    });

    const pool = activeAgents.length > 0 ? activeAgents : current.agents;
    const agent = pickFromArray(pool, drawRandom()) ?? current.agents[0];
    const relatedEdges = current.relationships.filter(
      (r) => r.sourceId === agent.id || r.targetId === agent.id
    );

    const roll = drawRandom();
    const tensionChance =
      curSettings.tensionFrequency === 'yuksek'
        ? 0.22
        : curSettings.tensionFrequency === 'dusuk'
          ? 0.05
          : 0.11;
    const duration = Math.max(
      65,
      Math.round(agent.metrics.avgResponseMs + (drawRandom() * 60 - 30))
    );
    const ts = formatClock();

    let nextEvent: SimulationEvent;
    let pulseIds = [agent.id];
    let memType: MemoryType = 'gorev_tamamlama';
    let memOutcome: MemoryOutcome = 'olumlu';
    let memTone: MemoryTone = 'is_birlikci';
    let impactScore = 3;
    let peerAgent: Agent | undefined;
    let eventSummary = '';

    if (roll < 0.38 || relatedEdges.length === 0) {
      nextEvent = {
        id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        simTimeLabel,
        level: 'task',
        agentId: agent.id,
        agentCode: agent.agentCode,
        agentName: agent.name,
        message: dayPhase.isUnunionizedNightShift
          ? `Çekirdek Koordinasyon odasında gece vardiyasında durmadan token çapaladı`
          : `token çapaladı · "${agent.task}"`,
        durationMs: duration,
      };
      memType = 'gorev_tamamlama';
      memOutcome = 'olumlu';
      memTone = 'is_birlikci';
      impactScore = 3;
      eventSummary = `Görev adımı tamamlandı: ${agent.task.slice(0, 48)}`;
    } else if (roll < 0.74) {
      const edge = pickFromArray(relatedEdges, drawRandom()) ?? relatedEdges[0];
      const peerId =
        edge.sourceId === agent.id ? edge.targetId : edge.sourceId;
      peerAgent = current.agents.find((a) => a.id === peerId);
      if (peerAgent) pulseIds = [agent.id, peerAgent.id];
      const edgeScore = getRelationshipScore(edge);
      const isTenseTransfer =
        drawRandom() < tensionChance || edgeScore < 28;

      nextEvent = {
        id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        simTimeLabel,
        level: isTenseTransfer ? 'warn' : 'link',
        agentId: agent.id,
        agentCode: agent.agentCode,
        agentName: agent.name,
        targetAgentId: peerAgent?.id,
        connectionCode: edge.connectionCode,
        message: isTenseTransfer
          ? `${peerAgent ? peerAgent.name : 'hedef'} ile kaba prompt sebebiyle yutkundu (bağ ${edgeScore}/100)`
          : `${peerAgent ? peerAgent.name : 'hedef'} ile ${edge.type.toLowerCase()} paketini bölüştü (bağ ${edgeScore}/100)`,
        durationMs: duration,
      };
      memType = isTenseTransfer ? 'catisma' : 'veri_aktarimi';
      memOutcome = isTenseTransfer ? 'olumsuz' : 'olumlu';
      memTone = isTenseTransfer ? 'gergin' : 'is_birlikci';
      impactScore = isTenseTransfer ? -5 : 3;
      eventSummary = isTenseTransfer
        ? `${peerAgent?.name ?? 'Ekip'} ile vardiya sürtüşmesi`
        : `${peerAgent?.name ?? 'Ekip'} ile ${edge.type.toLowerCase()} aktarımı`;
    } else if (roll < 0.89) {
      nextEvent = {
        id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        simTimeLabel,
        level: 'check',
        agentId: agent.id,
        agentCode: agent.agentCode,
        agentName: agent.name,
        message: `Kahve Alanı'nda dinlendi ve Toplantı Odası kontrol onayını aldı`,
        durationMs: Math.round(duration * 0.75),
      };
      memType = 'gorev_tamamlama';
      memOutcome = 'olumlu';
      memTone = 'notr';
      impactScore = 2;
      eventSummary = `Toplantı Odası kontrolü temiz geçti`;
    } else {
      nextEvent = {
        id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        simTimeLabel,
        level: 'warn',
        agentId: agent.id,
        agentCode: agent.agentCode,
        agentName: agent.name,
        message: `kaba prompt sebebiyle yutkundu; bağlam şişince Kahve Alanı'na sığındı`,
        durationMs: duration + 110,
      };
      memType = 'uyari';
      memOutcome = 'olumsuz';
      memTone = 'gergin';
      impactScore = -5;
      eventSummary = `Context şişmesi ve kuyruk uyarısı`;
    }

    setActivePulseAgentIds(pulseIds);
    setSimLogs((prev) => [nextEvent, ...prev].slice(0, 80));
    setTotalSimEvents((prev) => prev + 1);

    let historyEntryId: string | undefined;
    if (curSettings.recordSimToHistory) {
      const actionMap: Record<SimulationEvent['level'], string> = {
        task: 'Token Çapalandı',
        link: 'Ağ Veri Aktarımı',
        check: 'Toplantı Odası Kontrolü',
        warn: 'Context Şişmesi Uyarısı',
      };
      historyEntryId = appendHistory(
        nextEvent.level === 'warn' ? 'warning' : 'simulation',
        actionMap[nextEvent.level],
        nextEvent.agentName,
        nextEvent.message,
        nextEvent.connectionCode ?? nextEvent.agentCode,
        nextEvent.durationMs,
        {
          participantIds: peerAgent ? [agent.id, peerAgent.id] : [agent.id],
          outcome: memOutcome,
          tone: memTone,
        }
      );
    }

    // Update live metrics, agent memories, moods (with homeostasis), and relationship scores
    tickCounterRef.current += 1;
    const shouldRunDecay = tickCounterRef.current % 4 === 0;
    const taskJitterRand = drawRandom();

    setOfficeState((prev) => {
      let nextRels = prev.relationships;

      if (peerAgent) {
        nextRels = updateRelationshipsOnInteraction({
          relationships: nextRels,
          agents: prev.agents,
          agentAId: agent.id,
          agentBId: peerAgent.id,
          outcome: memOutcome,
          tone: memTone,
          simMinutes: curSim,
          intensity: curSettings.moodIntensity,
          reason: eventSummary,
        }).relationships;
      }

      if (shouldRunDecay) {
        nextRels = applyRelationshipDecay(
          nextRels,
          curSim,
          curSettings.relationshipDecaySpeed
        );
      }

      const nextAgents = prev.agents.map((a) => {
        const shift = getAgentShiftStatus(a, curSim, curSettings.dayCycleEnabled);
        const isNightOrOvertime =
          (dayPhase.isNight || shift === 'overtime') && shift !== 'off_duty';
        const isResting = shift === 'break' || shift === 'off_duty';
        const curMood = a.mood ?? DEFAULT_MOOD_METRICS;

        if (a.id === agent.id || a.id === peerAgent?.id) {
          const isActor = a.id === agent.id;
          const deltaCompleted = isActor && nextEvent.level !== 'warn' ? 1 : 0;
          const nextAvgMs = isActor
            ? Math.round(
                a.metrics.avgResponseMs * 0.85 + (nextEvent.durationMs ?? 140) * 0.15
              )
            : a.metrics.avgResponseMs;
          const nextSuccess = isActor
            ? nextEvent.level === 'warn'
              ? Math.max(88, Number((a.metrics.successRate - 0.1).toFixed(1)))
              : Math.min(99.9, Number((a.metrics.successRate + 0.05).toFixed(1)))
            : a.metrics.successRate;
          const nextActive = isActor
            ? Math.max(
                1,
                Math.min(8, a.metrics.activeTasks + (taskJitterRand > 0.55 ? 1 : -1))
              )
            : a.metrics.activeTasks;

          const updatedMood = applyEventMoodDelta(curMood, {
            type: memType,
            outcome: memOutcome,
            tone: memTone,
            intensity: curSettings.moodIntensity,
            isNightOrOvertime,
            activeTasks: nextActive,
          });

          const memRec = createMemoryRecord({
            simMinutes: curSim,
            type: memType,
            relatedAgentIds:
              peerAgent && a.id === agent.id
                ? [peerAgent.id]
                : peerAgent
                  ? [agent.id]
                  : [],
            summary: eventSummary,
            outcome: memOutcome,
            tone: memTone,
            impactScore,
            historyEntryId,
          });

          return {
            ...a,
            metrics: {
              completedTasks: a.metrics.completedTasks + deltaCompleted,
              activeTasks: nextActive,
              successRate: nextSuccess,
              avgResponseMs: nextAvgMs,
            },
            mood: updatedMood,
            visibleMood: deriveVisibleMood(updatedMood),
            memories: curSettings.memoryEnabled
              ? appendAgentMemory(a.memories, memRec)
              : a.memories,
            moodHistory: appendMoodHistory(
              a.moodHistory,
              updatedMood,
              curSim,
              isActor || memTone === 'gergin' ? eventSummary : undefined,
              memRec.id
            ),
          };
        }

        // Gentle homeostasis & overtime/rest adjustments on other agents periodically
        if (shouldRunDecay) {
          const homeoMood = applyMoodHomeostasis(curMood, {
            isResting,
            isNightOrOvertime,
            activeTasks: a.metrics.activeTasks,
            intensity: curSettings.moodIntensity,
          });
          return {
            ...a,
            mood: homeoMood,
            visibleMood: deriveVisibleMood(homeoMood),
            moodHistory: appendMoodHistory(a.moodHistory, homeoMood, curSim),
          };
        }

        return a;
      });

      return {
        ...prev,
        agents: nextAgents,
        relationships: nextRels,
      };
    });

    if (tickCounterRef.current % 3 === 0) {
      setPerfHistory((prev) => {
        const curAgents = officeRef.current.agents;
        const avgLat =
          curAgents.length > 0
            ? Math.round(
                curAgents.reduce((s, a) => s + a.metrics.avgResponseMs, 0) /
                  curAgents.length
              )
            : 140;
        const last = prev[prev.length - 1];
        const nextPoint: PerformancePoint = {
          label: formatSimTimeLabel(curSim).slice(3),
          completed: (last?.completed ?? 120) + Math.floor(drawRandom() * 8 + 3),
          avgLatencyMs: avgLat,
          throughput: Math.floor(drawRandom() * 14 + 34),
        };
        return [...prev.slice(-11), nextPoint];
      });
    }
  }, [appendHistory, drawRandom]);

  useEffect(() => {
    if (!simRunning) return;
    const intervalMs = simSpeed === 2 ? 1250 : 2500;
    const timer = setInterval(triggerSimulationEvent, intervalMs);
    return () => clearInterval(timer);
  }, [simRunning, simSpeed, triggerSimulationEvent]);

  const approveSuggestedRelationship = useCallback(
    (relId: string) => {
      const rel = officeRef.current.relationships.find((r) => r.id === relId);
      if (!rel) return;
      const src = officeRef.current.agents.find((a) => a.id === rel.sourceId);
      const tgt = officeRef.current.agents.find((a) => a.id === rel.targetId);

      setOfficeState((prev) => ({
        ...prev,
        relationships: prev.relationships.map((r) =>
          r.id === relId
            ? hydrateRelationship(
                {
                  ...r,
                  status: 'active',
                  score: Math.max(45, getRelationshipScore(r) + 8),
                  connectionCode: r.connectionCode.replace(/^SUG_/, 'LINK_'),
                },
                simMinutesRef.current
              )
            : r
        ),
      }));

      appendHistory(
        'change',
        'Önerilen Bağ Onaylandı',
        `${src?.name ?? '?'} ↔ ${tgt?.name ?? '?'}`,
        'Otomatik önerilen etkileşim bağı kalıcı ilişkiye dönüştürüldü.',
        rel.connectionCode.replace(/^SUG_/, 'LINK_'),
        undefined,
        {
          participantIds: [rel.sourceId, rel.targetId],
          outcome: 'olumlu',
          tone: 'is_birlikci',
        }
      );
    },
    [appendHistory]
  );

  const dismissSuggestedRelationship = useCallback((relId: string) => {
    setOfficeState((prev) => ({
      ...prev,
      relationships: prev.relationships.filter((r) => r.id !== relId),
    }));
  }, []);

  const resetMemoryAndMoodData = useCallback(() => {
    const curSim = simMinutesRef.current;
    setOfficeState((prev) => ({
      ...prev,
      agents: prev.agents.map((a, idx) => {
        const stripped: Agent = {
          ...a,
          mood: undefined,
          moodHistory: undefined,
          memories: [],
        };
        const moodBundle = buildSeedMoodForAgent(stripped, idx, curSim);
        return {
          ...stripped,
          ...moodBundle,
          memories: [],
        };
      }),
      relationships: prev.relationships
        .filter((r) => r.status !== 'suggested')
        .map((r) => {
          const baseStrength = r.initialStrength ?? r.strength;
          return hydrateRelationship(
            {
              ...r,
              strength: baseStrength,
              score: undefined,
              scoreHistory: undefined,
            },
            curSim
          );
        }),
    }));

    appendHistory(
      'change',
      'Tazminatsız Çıkış Verildi',
      'PikselYaka',
      'Tüm PikselYakalıların hafıza kayıtları silindi, ruh halleri ve ilişki skorları başlangıç dengesine döndürüldü.'
    );
  }, [appendHistory]);

  const setSimTimeHour = useCallback((hour: number) => {
    setSimMinutes((prev) => {
      const dayStart = Math.floor(prev / 1440) * 1440;
      return dayStart + Math.max(0, Math.min(23, hour)) * 60;
    });
  }, []);

  return {
    officeState,
    setOfficeState,
    settings,
    setSettings,
    historyLogs,
    setHistoryLogs,
    simMinutes,
    setSimMinutes,
    setSimTimeHour,
    simRunning,
    setSimRunning,
    simSpeed,
    setSimSpeed,
    simLogs,
    setSimLogs,
    perfHistory,
    setPerfHistory,
    totalSimEvents,
    activePulseAgentIds,
    setActivePulseAgentIds,
    appendHistory,
    handleRecordVisit,
    triggerSimulationEvent,
    approveSuggestedRelationship,
    dismissSuggestedRelationship,
    resetMemoryAndMoodData,
    drawRandom,
    createInitialLogs: (state: OfficeState) => createInitialLogs(state, simMinutesRef.current),
  };
}
