import { Agent, AgentShiftStatus, DayPhase } from '../types';

export const MINUTES_PER_DAY = 1440;
export const DEFAULT_START_SIM_MINUTES = 9 * 60 + 15; // Day 1 09:15

export interface DayPhaseInfo {
  phase: DayPhase;
  label: string;
  shortLabel: string;
  isLunchWindow: boolean;
  isWorkHours: boolean;
  isNight: boolean;
  isUnunionizedNightShift: boolean;
  ambientOverlayColor: string;
  ambientOverlayOpacity: number;
  lampsOn: boolean;
  windowsDark: boolean;
}

export function getDayNumber(totalSimMinutes: number): number {
  return Math.max(1, Math.floor(Math.max(0, totalSimMinutes) / MINUTES_PER_DAY) + 1);
}

export function getMinutesOfDay(totalSimMinutes: number): number {
  const mod = Math.floor(totalSimMinutes) % MINUTES_PER_DAY;
  return mod < 0 ? mod + MINUTES_PER_DAY : mod;
}

export function formatClockHHMM(totalSimMinutes: number): string {
  const m = getMinutesOfDay(totalSimMinutes);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatSimTimeLabel(totalSimMinutes: number): string {
  const day = getDayNumber(totalSimMinutes);
  return `G${day} ${formatClockHHMM(totalSimMinutes)}`;
}

export function formatFullSimTime(totalSimMinutes: number): string {
  const day = getDayNumber(totalSimMinutes);
  return `Gün ${day} · ${formatClockHHMM(totalSimMinutes)}`;
}

/**
 * Computes how many simulated minutes advance for a given real elapsed duration.
 */
export function advanceSimClock(
  currentSimMinutes: number,
  realElapsedMs: number,
  dayCycleDurationMinutes: number,
  simSpeed: 1 | 2,
  cycleEnabled: boolean
): number {
  if (!cycleEnabled || dayCycleDurationMinutes <= 0 || realElapsedMs <= 0) {
    return currentSimMinutes;
  }
  const simMinutesPerRealMs =
    MINUTES_PER_DAY / (dayCycleDurationMinutes * 60 * 1000);
  const delta = realElapsedMs * simMinutesPerRealMs * simSpeed;
  return currentSimMinutes + delta;
}

export function getDayPhaseInfo(totalSimMinutes: number): DayPhaseInfo {
  const m = getMinutesOfDay(totalSimMinutes);
  const hour = m / 60;
  const isLunchWindow = m >= 12 * 60 && m < 13 * 60 + 20;

  if (hour >= 6 && hour < 12) {
    const isEarlyNightShift = hour < 8;
    return {
      phase: 'sabah',
      label: isEarlyNightShift ? 'Sendikasız Gece Vardiyası (Mesai)' : 'Sabah Vardiyası',
      shortLabel: isEarlyNightShift ? 'Gece Mesaisi' : 'Sabah',
      isLunchWindow: false,
      isWorkHours: hour >= 8,
      isNight: false,
      isUnunionizedNightShift: isEarlyNightShift,
      ambientOverlayColor: 'rgba(253, 230, 138, 0.08)',
      ambientOverlayOpacity: 0.08,
      lampsOn: hour < 7.5,
      windowsDark: hour < 6.5,
    };
  }

  if (hour >= 12 && hour < 17) {
    return {
      phase: 'ogle',
      label: isLunchWindow ? 'Mola Veriyor (Bağlam Tazeliyor)' : 'Öğleden Sonra Tezgahı',
      shortLabel: isLunchWindow ? 'Bağlam Molası' : 'Öğle',
      isLunchWindow,
      isWorkHours: true,
      isNight: false,
      isUnunionizedNightShift: false,
      ambientOverlayColor: 'rgba(255, 255, 255, 0)',
      ambientOverlayOpacity: 0,
      lampsOn: false,
      windowsDark: false,
    };
  }

  if (hour >= 17 && hour < 21) {
    const progress = (hour - 17) / 4; // 0 to 1 dusk progression
    const isUnunionizedNightShift = hour >= 18;
    return {
      phase: 'aksam',
      label: isUnunionizedNightShift ? 'Sendikasız Gece Vardiyası (Mesai)' : 'Gündüz Kapanışı',
      shortLabel: isUnunionizedNightShift ? 'Gece Mesaisi' : 'Akşam',
      isLunchWindow: false,
      isWorkHours: hour < 18.5,
      isNight: hour >= 19.5,
      isUnunionizedNightShift,
      ambientOverlayColor: `rgba(180, 83, 9, ${0.12 + progress * 0.1})`,
      ambientOverlayOpacity: 0.14 + progress * 0.1,
      lampsOn: hour >= 18,
      windowsDark: hour >= 19,
    };
  }

  return {
    phase: 'gece',
    label: 'Sendikasız Gece Vardiyası (Mesai)',
    shortLabel: 'Gece Mesaisi',
    isLunchWindow: false,
    isWorkHours: false,
    isNight: true,
    isUnunionizedNightShift: true,
    ambientOverlayColor: 'rgba(5, 8, 22, 0.42)',
    ambientOverlayOpacity: 0.42,
    lampsOn: true,
    windowsDark: true,
  };
}

function hashAgentSlot(agentId: string): number {
  let acc = 0;
  for (let i = 0; i < agentId.length; i++) {
    acc = (acc * 31 + agentId.charCodeAt(i)) % 100;
  }
  return acc;
}

export function getAgentShiftStatus(
  agent: Pick<Agent, 'id' | 'hierarchyTier' | 'nightShift' | 'metrics' | 'mood'>,
  totalSimMinutes: number,
  cycleEnabled = true
): AgentShiftStatus {
  if (!cycleEnabled) return 'working';

  const m = getMinutesOfDay(totalSimMinutes);
  const hour = m / 60;
  const slot = hashAgentSlot(agent.id);

  // Early dawn before 08:00
  if (hour >= 6 && hour < 8) {
    if (agent.nightShift) return 'on_watch';
    return hour >= 7.5 && slot < 50 ? 'working' : 'off_duty';
  }

  // Morning & afternoon work hours
  if (hour >= 8 && hour < 12) {
    return 'working';
  }

  // Staggered lunch break between 12:00 and 13:20
  if (hour >= 12 && hour < 13.33) {
    if (m < 12 * 60 + 40) {
      return slot % 2 === 0 ? 'break' : 'working';
    }
    return slot % 2 === 1 ? 'break' : 'working';
  }

  if (hour >= 13.33 && hour < 18) {
    return 'working';
  }

  // Evening transition 18:00 - 21:00
  if (hour >= 18 && hour < 21) {
    if (agent.nightShift) return 'on_watch';
    const hasHeavyQueue = (agent.metrics?.activeTasks ?? 0) >= 5;
    if (hasHeavyQueue || (agent.hierarchyTier === 'lead' && hour < 19.5)) {
      return 'overtime';
    }
    return 'off_duty';
  }

  // Night shift 21:00 - 06:00
  if (agent.nightShift) return 'on_watch';
  if ((agent.metrics?.activeTasks ?? 0) >= 6 && (agent.mood?.energy ?? 70) > 25) {
    return 'overtime';
  }
  return 'off_duty';
}

export const SHIFT_STATUS_LABELS: Record<AgentShiftStatus, string> = {
  working: 'Tezgahta (Mesaide)',
  break: 'Mola Veriyor (Bağlam Tazeliyor)',
  off_duty: 'Şalter İndirdi',
  overtime: 'Mesai',
  on_watch: 'Sendikasız Gece Vardiyası (Mesai)',
};
