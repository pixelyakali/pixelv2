import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Network,
  Pencil,
  Plus,
  Users,
  ArrowRight,
  Footprints,
  Coffee,
  Home,
  History,
  MessageSquare,
  Crown,
  ShieldCheck,
  Send,
  GitFork,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  Clock,
  Brain,
} from 'lucide-react';
import {
  Agent,
  HistoryEntry,
  Relationship,
  SimulationEvent,
  Team,
  TEAM_COLOR_PALETTE,
  TensionFrequency,
} from '../types';
import {
  GeneratedVisitRecord,
  generateVisitConversation,
} from '../utils/visitGenerator';
import {
  formatClockHHMM,
  formatSimTimeLabel,
  getAgentShiftStatus,
  getDayNumber,
  getDayPhaseInfo,
  SHIFT_STATUS_LABELS,
} from '../engine/clock';
import { MEMORY_TYPE_LABELS } from '../engine/memory';
import { DEFAULT_MOOD_METRICS, MOOD_META } from '../engine/mood';
import {
  getRelationshipScore,
  getRelationshipThermalCategory,
  THERMAL_META,
} from '../engine/relationships';
import { pickWeighted } from '../engine/seededRng';
import {
  PixelCoffeeStationProp,
  PixelDeskProp,
  PixelMeetingTableProp,
  PixelPlantProp,
  PixelSprite,
} from './PixelSprite';
import { SimulationLogPanel } from './SimulationLogPanel';

export interface OfficeWalkCommand {
  id: string;
  actorId: string;
  targetAgentId: string;
  walkBubble: string;
  interactBubble: string;
}

interface PixelOfficeViewProps {
  teams: Team[];
  agents: Agent[];
  relationships: Relationship[];
  historyLogs: HistoryEntry[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string | null) => void;
  onOpenInSchema: (agentId: string) => void;
  onOpenMemoryTab?: (agentId: string) => void;
  onEditAgent: (agent: Agent) => void;
  onAddAgentToTeam: (teamId: string) => void;
  onAddTeam: () => void;
  onAddRelationship: (sourceId?: string) => void;
  onRecordVisit: (record: GeneratedVisitRecord) => void;
  onOpenManagerCommand: (targetAgentId?: string) => void;
  onOpenLeaderDelegate: (teamId: string) => void;
  pendingWalkCommand?: OfficeWalkCommand | null;
  simLogs: SimulationEvent[];
  simRunning: boolean;
  simSpeed: 1 | 2;
  simMinutes: number;
  dayCycleEnabled: boolean;
  tensionFrequency: TensionFrequency;
  reducedMotion?: boolean;
  onSetSimTimeHour?: (hour: number) => void;
  activePulseAgentIds: string[];
  onToggleSimRunning: () => void;
  onToggleSimSpeed: () => void;
  onTriggerSimOnce: () => void;
  onClearSimLogs: () => void;
  onOpenHistory: () => void;
  isDark?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface RoomLayout {
  team: Team;
  x: number;
  y: number;
  width: number;
  height: number;
  doorX: number;
  doorY: number;
  doorSide: 'bottom' | 'top';
}

interface DeskLayout {
  agent: Agent;
  team: Team;
  deskX: number;
  deskY: number;
  seatX: number;
  seatY: number;
  visitX: number;
  visitY: number;
  room: RoomLayout;
}

type WalkPhase = 'at_desk' | 'walking_to_target' | 'interacting' | 'walking_home';

interface AgentMotionState {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  phase: WalkPhase;
  waypoints: Point[];
  waypointIndex: number;
  interactUntil: number;
  facing: 'left' | 'right';
  walkFrame: 0 | 1;
  bubble?: string;
  interactBubble?: string;
  targetAgentId?: string;
  pendingVisit?: GeneratedVisitRecord;
}

const DESK_SLOT_W = 148;
const DESK_SLOT_H = 112;
const ROOM_HEADER_H = 40;
const ATRIUM_H = 116;

export const PixelOfficeView: React.FC<PixelOfficeViewProps> = ({
  teams,
  agents,
  relationships,
  historyLogs,
  selectedAgentId,
  onSelectAgent,
  onOpenInSchema,
  onOpenMemoryTab,
  onEditAgent,
  onAddAgentToTeam,
  onAddTeam,
  onAddRelationship,
  onRecordVisit,
  onOpenManagerCommand,
  onOpenLeaderDelegate,
  pendingWalkCommand,
  simLogs,
  simRunning,
  simSpeed,
  simMinutes,
  dayCycleEnabled,
  tensionFrequency,
  reducedMotion = false,
  onSetSimTimeHour,
  activePulseAgentIds,
  onToggleSimRunning,
  onToggleSimSpeed,
  onTriggerSimOnce,
  onClearSimLogs,
  onOpenHistory,
  isDark = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTeamFilter, setActiveTeamFilter] = useState<string>('all');
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null);
  const [walkingEnabled, setWalkingEnabled] = useState(true);
  const [visitTargetId, setVisitTargetId] = useState<string>('auto');
  const [historyPeerFilter, setHistoryPeerFilter] = useState<string>('all');

  const dayPhase = useMemo(() => getDayPhaseInfo(simMinutes), [simMinutes]);
  const simTimeLabel = useMemo(() => formatSimTimeLabel(simMinutes), [simMinutes]);
  const clockHHMM = useMemo(() => formatClockHHMM(simMinutes), [simMinutes]);
  const dayNumber = useMemo(() => getDayNumber(simMinutes), [simMinutes]);

  const systemPrefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isReducedMotion = reducedMotion || systemPrefersReduced;

  const onRecordVisitRef = useRef(onRecordVisit);
  onRecordVisitRef.current = onRecordVisit;

  useEffect(() => {
    setVisitTargetId('auto');
    setHistoryPeerFilter('all');
  }, [selectedAgentId]);

  const floorContainerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(1120);

  // Measure actual floor container width so fullscreen monitors fill edge-to-edge
  useEffect(() => {
    const el = floorContainerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setMeasuredWidth(Math.floor(entry.contentRect.width));
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const worldWidth = Math.max(920, measuredWidth - 8);

  const filteredTeams = useMemo(() => {
    if (activeTeamFilter === 'all') return teams;
    return teams.filter((t) => t.id === activeTeamFilter);
  }, [teams, activeTeamFilter]);

  // Compute Big Office Architectural Layout: Top Rooms -> Central Boulevard & Lounge -> Bottom Rooms
  const officeLayout = useMemo(() => {
    const padding = 20;
    const gap = 20;
    const innerWidth = worldWidth - padding * 2;

    const topTeams = filteredTeams.filter((_, idx) => idx % 2 === 0);
    const bottomTeams = filteredTeams.filter((_, idx) => idx % 2 === 1);

    const computeRowRooms = (
      rowTeams: Team[],
      startY: number,
      doorSide: 'bottom' | 'top'
    ): { rooms: RoomLayout[]; rowHeight: number } => {
      if (rowTeams.length === 0) return { rooms: [], rowHeight: 0 };
      const count = rowTeams.length;
      const roomW = Math.floor((innerWidth - gap * (count - 1)) / count);
      const colsPerRoom = Math.max(1, Math.floor((roomW - 24) / DESK_SLOT_W));

      const maxRowsNeeded = Math.max(
        1,
        ...rowTeams.map((t) => {
          const memberCount = agents.filter((a) => a.teamId === t.id).length;
          return Math.max(1, Math.ceil(memberCount / colsPerRoom));
        })
      );

      const rowHeight = ROOM_HEADER_H + 30 + maxRowsNeeded * DESK_SLOT_H + 16;

      const rooms: RoomLayout[] = rowTeams.map((team, idx) => {
        const x = padding + idx * (roomW + gap);
        return {
          team,
          x,
          y: startY,
          width: roomW,
          height: rowHeight,
          doorX: x + Math.round(roomW / 2),
          doorY: doorSide === 'bottom' ? startY + rowHeight : startY,
          doorSide,
        };
      });

      return { rooms, rowHeight };
    };

    const topStartY = padding;
    const topRes = computeRowRooms(topTeams, topStartY, 'bottom');

    const atriumY =
      topTeams.length > 0 ? topStartY + topRes.rowHeight + 18 : padding;
    const corridorY = atriumY + Math.round(ATRIUM_H / 2);

    const bottomStartY = atriumY + ATRIUM_H + 18;
    const bottomRes = computeRowRooms(bottomTeams, bottomStartY, 'top');

    const allRooms = [...topRes.rooms, ...bottomRes.rooms];
    const totalHeight =
      bottomTeams.length > 0
        ? bottomStartY + bottomRes.rowHeight + padding
        : atriumY + ATRIUM_H + padding;

    // Place desks inside each room
    const desks: DeskLayout[] = [];
    for (const room of allRooms) {
      const members = agents.filter((a) => a.teamId === room.team.id);
      const cols = Math.max(1, Math.floor((room.width - 24) / DESK_SLOT_W));
      const usedW = Math.min(members.length || 1, cols) * DESK_SLOT_W;
      const startX = room.x + Math.max(12, Math.floor((room.width - usedW) / 2));

      members.forEach((agent, mIdx) => {
        const c = mIdx % cols;
        const r = Math.floor(mIdx / cols);
        const slotX = startX + c * DESK_SLOT_W;
        const slotY = room.y + ROOM_HEADER_H + 22 + r * DESK_SLOT_H;

        const deskX = slotX + Math.round((DESK_SLOT_W - 82) / 2);
        const deskY = slotY + 26;
        const seatX = deskX + 41;
        const seatY = deskY + 8;

        desks.push({
          agent,
          team: room.team,
          deskX,
          deskY,
          seatX,
          seatY,
          visitX: seatX + (c % 2 === 0 ? 44 : -44),
          visitY: seatY + 28,
          room,
        });
      });
    }

    // Shared Atrium spots (Coffee Lounge & Meeting Table)
    const coffeeSpot: Point = {
      x: padding + 92,
      y: corridorY + 14,
    };
    const meetingSpots: Point[] = [
      { x: Math.round(worldWidth / 2) - 68, y: corridorY + 10 },
      { x: Math.round(worldWidth / 2) + 68, y: corridorY + 10 },
      { x: Math.round(worldWidth / 2) - 24, y: corridorY - 22 },
      { x: Math.round(worldWidth / 2) + 24, y: corridorY + 34 },
    ];

    return {
      width: worldWidth,
      height: Math.max(600, totalHeight),
      rooms: allRooms,
      desks,
      atriumY,
      corridorY,
      coffeeSpot,
      meetingSpots,
      padding,
      innerWidth,
    };
  }, [worldWidth, filteredTeams, agents]);

  // Agent Motion State Map
  const motionRef = useRef<Record<string, AgentMotionState>>({});
  const [, setRenderTick] = useState(0);

  // Synchronize home desk coordinates when layout or agents change
  useEffect(() => {
    const nextMap: Record<string, AgentMotionState> = {};
    for (const desk of officeLayout.desks) {
      const existing = motionRef.current[desk.agent.id];
      if (existing) {
        nextMap[desk.agent.id] = {
          ...existing,
          homeX: desk.seatX,
          homeY: desk.seatY,
          // Snap gently if currently sitting at desk
          x: existing.phase === 'at_desk' ? desk.seatX : existing.x,
          y: existing.phase === 'at_desk' ? desk.seatY : existing.y,
        };
      } else {
        nextMap[desk.agent.id] = {
          x: desk.seatX,
          y: desk.seatY,
          homeX: desk.seatX,
          homeY: desk.seatY,
          phase: 'at_desk',
          waypoints: [],
          waypointIndex: 0,
          interactUntil: 0,
          facing: 'right',
          walkFrame: 0,
        };
      }
    }
    motionRef.current = nextMap;
    setRenderTick((t) => t + 1);
  }, [officeLayout]);

  // Helper to build corridor-respecting path between a desk and any destination
  const sendAgentOnTrip = (
    agentId: string,
    destination: Point,
    bubbleText: string,
    targetRoom?: RoomLayout,
    targetAgentId?: string,
    pendingVisit?: GeneratedVisitRecord,
    interactBubble?: string,
    forceInterrupt = false
  ) => {
    const desk = officeLayout.desks.find((d) => d.agent.id === agentId);
    const state = motionRef.current[agentId];
    if (!desk || !state) return;
    if (!forceInterrupt && state.phase !== 'at_desk') return;

    // Subtle corridor lane avoidance if a tense/sulking colleague is near the central corridor
    const hasTenseInCorridor = officeLayout.desks.some((d) => {
      if (d.agent.id === agentId || d.agent.id === targetAgentId) return false;
      const m = motionRef.current[d.agent.id];
      const mood = d.agent.visibleMood;
      return (
        m &&
        m.phase !== 'at_desk' &&
        (mood === 'kuskun' || mood === 'gergin') &&
        Math.abs(m.y - officeLayout.corridorY) < 28
      );
    });
    const corridorY = officeLayout.corridorY + (hasTenseInCorridor ? 16 : 0);
    const waypoints: Point[] = [];

    // 1. Step down/up from desk to own room door, then onto central boulevard
    waypoints.push({ x: desk.room.doorX, y: desk.seatY + (desk.room.doorSide === 'bottom' ? 14 : -14) });
    waypoints.push({ x: desk.room.doorX, y: corridorY });

    // 2. Walk along central boulevard to target room door (or destination X if in atrium)
    if (targetRoom) {
      if (targetRoom.team.id !== desk.room.team.id) {
        waypoints.push({ x: targetRoom.doorX, y: corridorY });
      }
      waypoints.push({
        x: targetRoom.doorX,
        y: destination.y,
      });
    } else {
      waypoints.push({ x: destination.x, y: corridorY });
    }

    waypoints.push(destination);

    motionRef.current[agentId] = {
      ...state,
      phase: 'walking_to_target',
      waypoints,
      waypointIndex: 0,
      bubble: bubbleText,
      interactBubble,
      targetAgentId,
      pendingVisit,
    };
  };

  // Trigger physical walk when Manager sends instruction or Leader delegates tasks
  const lastWalkCmdIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingWalkCommand || pendingWalkCommand.id === lastWalkCmdIdRef.current) {
      return;
    }
    lastWalkCmdIdRef.current = pendingWalkCommand.id;
    const targetDesk = officeLayout.desks.find(
      (d) => d.agent.id === pendingWalkCommand.targetAgentId
    );
    if (!targetDesk) return;

    sendAgentOnTrip(
      pendingWalkCommand.actorId,
      { x: targetDesk.visitX, y: targetDesk.visitY },
      pendingWalkCommand.walkBubble,
      targetDesk.room,
      targetDesk.agent.id,
      undefined,
      pendingWalkCommand.interactBubble,
      true
    );
    setRenderTick((t) => t + 1);
  }, [pendingWalkCommand, officeLayout]);

  // Trigger walking animation when a new simulation log arrives
  const lastProcessedLogIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!walkingEnabled || simLogs.length === 0) return;
    const latest = simLogs[0];
    if (latest.id === lastProcessedLogIdRef.current) return;
    lastProcessedLogIdRef.current = latest.id;
    if (latest.id.startsWith('sim-visit-')) return;

    const initiatorDesk = officeLayout.desks.find(
      (d) => d.agent.id === latest.agentId
    );
    if (!initiatorDesk) return;

    if (latest.level === 'link' && latest.targetAgentId) {
      const targetDesk = officeLayout.desks.find(
        (d) => d.agent.id === latest.targetAgentId
      );
      if (targetDesk) {
        const rel = relationships.find(
          (r) =>
            (r.sourceId === initiatorDesk.agent.id &&
              r.targetId === targetDesk.agent.id) ||
            (r.targetId === initiatorDesk.agent.id &&
              r.sourceId === targetDesk.agent.id)
        );
        const visitRec = generateVisitConversation(
          initiatorDesk.agent,
          targetDesk.agent,
          rel,
          'peer',
          { tensionFrequency, simTimeLabel }
        );
        sendAgentOnTrip(
          latest.agentId,
          { x: targetDesk.visitX, y: targetDesk.visitY },
          `${targetDesk.agent.name.split(' ')[0]}'a gidiyor`,
          targetDesk.room,
          targetDesk.agent.id,
          visitRec
        );
      }
    } else if (latest.level === 'check') {
      const spot =
        officeLayout.meetingSpots[
          Math.floor(Math.random() * officeLayout.meetingSpots.length)
        ];
      const visitRec = generateVisitConversation(
        initiatorDesk.agent,
        undefined,
        undefined,
        'meeting',
        { tensionFrequency, simTimeLabel }
      );
      sendAgentOnTrip(
        latest.agentId,
        spot,
        'Toplantı Odası’na gidiyor',
        undefined,
        undefined,
        visitRec
      );
    } else if (latest.level === 'warn') {
      const visitRec = generateVisitConversation(
        initiatorDesk.agent,
        undefined,
        undefined,
        'coffee',
        { tensionFrequency, simTimeLabel }
      );
      sendAgentOnTrip(
        latest.agentId,
        officeLayout.coffeeSpot,
        'Kahve molası',
        undefined,
        undefined,
        visitRec
      );
    }
  }, [simLogs, walkingEnabled, officeLayout, relationships, tensionFrequency, simTimeLabel]);

  // Helper to choose weighted peer based on living relationship score & mood avoidance
  const pickWeightedPeerDesk = (initiatorDesk: DeskLayout, desks: DeskLayout[]) => {
    const rels = relationships.filter(
      (r) =>
        r.sourceId === initiatorDesk.agent.id ||
        r.targetId === initiatorDesk.agent.id
    );
    const candidates = rels
      .map((rel) => {
        const peerId =
          rel.sourceId === initiatorDesk.agent.id ? rel.targetId : rel.sourceId;
        const peerDesk = desks.find((d) => d.agent.id === peerId);
        if (!peerDesk) return null;
        const peerShift = getAgentShiftStatus(
          peerDesk.agent,
          simMinutes,
          dayCycleEnabled
        );
        if (peerShift === 'off_duty') return null;

        const score = getRelationshipScore(rel);
        const peerMood = peerDesk.agent.visibleMood;
        let weight = score >= 72 ? 4.5 : score >= 45 ? 2.2 : score >= 25 ? 0.9 : 0.35;
        if (peerMood === 'kuskun' || peerMood === 'gergin') {
          weight *= 0.45;
        }
        return { item: { rel, peerDesk }, weight };
      })
      .filter(Boolean) as Array<{
      item: { rel: Relationship; peerDesk: DeskLayout };
      weight: number;
    }>;

    return pickWeighted(candidates, Math.random());
  };

  // Autonomous background office life (coffee breaks & teammate check-ins)
  useEffect(() => {
    if (!walkingEnabled || isReducedMotion) return;
    const timer = setInterval(() => {
      const desks = officeLayout.desks;
      if (desks.length === 0) return;

      const currentlyWalking = Object.values(motionRef.current).filter(
        (m: AgentMotionState) => m.phase !== 'at_desk'
      ).length;
      if (currentlyWalking >= 3) return;

      const idleDesks = desks.filter((d) => {
        if (motionRef.current[d.agent.id]?.phase !== 'at_desk') return false;
        const shift = getAgentShiftStatus(d.agent, simMinutes, dayCycleEnabled);
        return shift !== 'off_duty';
      });
      if (idleDesks.length === 0) return;

      const chosen = idleDesks[Math.floor(Math.random() * idleDesks.length)];
      const chosenShift = getAgentShiftStatus(chosen.agent, simMinutes, dayCycleEnabled);
      const roll = Math.random();
      const coffeeThreshold = chosenShift === 'break' || chosen.agent.visibleMood === 'yorgun' ? 0.62 : 0.34;

      if (roll < coffeeThreshold) {
        const visitRec = generateVisitConversation(
          chosen.agent,
          undefined,
          undefined,
          'coffee',
          { tensionFrequency, simTimeLabel }
        );
        sendAgentOnTrip(
          chosen.agent.id,
          {
            x: officeLayout.coffeeSpot.x + (Math.random() * 36 - 18),
            y: officeLayout.coffeeSpot.y + (Math.random() * 14 - 7),
          },
          chosenShift === 'break' ? 'Dinlenme molası' : 'Kahve molası',
          undefined,
          undefined,
          visitRec
        );
      } else if (roll < 0.64) {
        const mSpot =
          officeLayout.meetingSpots[
            Math.floor(Math.random() * officeLayout.meetingSpots.length)
          ];
        const visitRec = generateVisitConversation(
          chosen.agent,
          undefined,
          undefined,
          'meeting',
          { tensionFrequency, simTimeLabel }
        );
        sendAgentOnTrip(
          chosen.agent.id,
          mSpot,
          'Toplantı Odası',
          undefined,
          undefined,
          visitRec
        );
      } else {
        const weighted = pickWeightedPeerDesk(chosen, desks);
        if (weighted) {
          const visitRec = generateVisitConversation(
            chosen.agent,
            weighted.peerDesk.agent,
            weighted.rel,
            'peer',
            { tensionFrequency, simTimeLabel }
          );
          sendAgentOnTrip(
            chosen.agent.id,
            { x: weighted.peerDesk.visitX, y: weighted.peerDesk.visitY },
            `${weighted.peerDesk.agent.name.split(' ')[0]} ile görüşme`,
            weighted.peerDesk.room,
            weighted.peerDesk.agent.id,
            visitRec
          );
        }
      }
    }, 3500);

    return () => clearInterval(timer);
  }, [walkingEnabled, isReducedMotion, officeLayout, relationships, simMinutes, dayCycleEnabled, tensionFrequency, simTimeLabel]);

  // 30fps Animation Loop for smooth walking + stride frames + return-to-seat
  useEffect(() => {
    if (isReducedMotion) return;

    let rafId = 0;
    let lastTime = performance.now();
    let strideTimer = 0;

    const step = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      strideTimer += dt;
      const toggleStride = strideTimer > 0.16;
      if (toggleStride) strideTimer = 0;

      let anyActive = false;
      const speedPx = simSpeed === 2 ? 190 : 125;

      for (const id of Object.keys(motionRef.current)) {
        const m = motionRef.current[id];
        if (m.phase === 'at_desk') continue;

        anyActive = true;

        if (m.phase === 'interacting') {
          if (now >= m.interactUntil) {
            // Walk back home reversing waypoints!
            const desk = officeLayout.desks.find((d) => d.agent.id === id);
            const returnPath: Point[] = [];
            if (desk) {
              returnPath.push({
                x: m.x,
                y: officeLayout.corridorY,
              });
              returnPath.push({
                x: desk.room.doorX,
                y: officeLayout.corridorY,
              });
              returnPath.push({
                x: desk.room.doorX,
                y: desk.seatY + (desk.room.doorSide === 'bottom' ? 14 : -14),
              });
            }
            returnPath.push({ x: m.homeX, y: m.homeY });

            m.phase = 'walking_home';
            m.waypoints = returnPath;
            m.waypointIndex = 0;
            m.bubble = 'Tezgaha dönüyor';
            m.targetAgentId = undefined;
          }
          continue;
        }

        // Moving toward current waypoint
        const target = m.waypoints[m.waypointIndex];
        if (!target) {
          m.phase = 'at_desk';
          m.x = m.homeX;
          m.y = m.homeY;
          m.bubble = undefined;
          continue;
        }

        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const dist = Math.hypot(dx, dy);
        const stepDist = speedPx * dt;

        if (Math.abs(dx) > 1) {
          m.facing = dx < 0 ? 'left' : 'right';
        }
        if (toggleStride) {
          m.walkFrame = m.walkFrame === 0 ? 1 : 0;
        }

        if (dist <= stepDist) {
          m.x = target.x;
          m.y = target.y;
          m.waypointIndex += 1;

          if (m.waypointIndex >= m.waypoints.length) {
            if (m.phase === 'walking_to_target') {
              m.phase = 'interacting';
              m.interactUntil = now + (simSpeed === 2 ? 1500 : 2500);
              if (m.pendingVisit) {
                m.bubble = m.pendingVisit.bubbleSummary;
                onRecordVisitRef.current(m.pendingVisit);
                m.pendingVisit = undefined;
              } else if (m.interactBubble) {
                m.bubble = m.interactBubble;
                m.interactBubble = undefined;
              }
            } else {
              m.phase = 'at_desk';
              m.x = m.homeX;
              m.y = m.homeY;
              m.bubble = undefined;
              m.interactBubble = undefined;
              m.targetAgentId = undefined;
              m.pendingVisit = undefined;
            }
          }
        } else {
          m.x += (dx / dist) * stepDist;
          m.y += (dy / dist) * stepDist;
        }
      }

      if (anyActive) {
        setRenderTick((t) => (t + 1) % 1000000);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [officeLayout, simSpeed, isReducedMotion]);

  const recallAllToDesks = () => {
    const now = performance.now();
    for (const id of Object.keys(motionRef.current)) {
      const m = motionRef.current[id];
      if (m.phase === 'walking_to_target' || m.phase === 'interacting') {
        m.phase = 'interacting';
        m.interactUntil = now;
      }
    }
    setRenderTick((t) => t + 1);
  };

  const triggerManualVisit = (agentId?: string, explicitTargetId?: string) => {
    const targetDesk = agentId
      ? officeLayout.desks.find((d) => d.agent.id === agentId)
      : officeLayout.desks.find((d) => {
          if (motionRef.current[d.agent.id]?.phase !== 'at_desk') return false;
          return getAgentShiftStatus(d.agent, simMinutes, dayCycleEnabled) !== 'off_duty';
        }) ??
        officeLayout.desks.find(
          (d) => motionRef.current[d.agent.id]?.phase === 'at_desk'
        );
    if (!targetDesk) return;

    // If agent is already walking, ignore
    if (motionRef.current[targetDesk.agent.id]?.phase !== 'at_desk') {
      return;
    }

    if (explicitTargetId && explicitTargetId !== 'auto') {
      if (explicitTargetId === 'coffee') {
        const visitRec = generateVisitConversation(
          targetDesk.agent,
          undefined,
          undefined,
          'coffee',
          { tensionFrequency, simTimeLabel }
        );
        sendAgentOnTrip(
          targetDesk.agent.id,
          officeLayout.coffeeSpot,
          'Kahve molası',
          undefined,
          undefined,
          visitRec
        );
        setRenderTick((t) => t + 1);
        return;
      }
      const peerDesk = officeLayout.desks.find(
        (d) => d.agent.id === explicitTargetId
      );
      if (peerDesk) {
        const rel = relationships.find(
          (r) =>
            (r.sourceId === targetDesk.agent.id &&
              r.targetId === peerDesk.agent.id) ||
            (r.targetId === targetDesk.agent.id &&
              r.sourceId === peerDesk.agent.id)
        );
        const visitRec = generateVisitConversation(
          targetDesk.agent,
          peerDesk.agent,
          rel,
          'peer',
          { tensionFrequency, simTimeLabel }
        );
        sendAgentOnTrip(
          targetDesk.agent.id,
          { x: peerDesk.visitX, y: peerDesk.visitY },
          `${peerDesk.agent.name.split(' ')[0]} ile görüşme`,
          peerDesk.room,
          peerDesk.agent.id,
          visitRec
        );
        setRenderTick((t) => t + 1);
        return;
      }
    }

    const weighted = pickWeightedPeerDesk(targetDesk, officeLayout.desks);
    if (weighted) {
      const visitRec = generateVisitConversation(
        targetDesk.agent,
        weighted.peerDesk.agent,
        weighted.rel,
        'peer',
        { tensionFrequency, simTimeLabel }
      );
      sendAgentOnTrip(
        targetDesk.agent.id,
        { x: weighted.peerDesk.visitX, y: weighted.peerDesk.visitY },
        `${weighted.peerDesk.agent.name.split(' ')[0]} ile görüşme`,
        weighted.peerDesk.room,
        weighted.peerDesk.agent.id,
        visitRec
      );
      setRenderTick((t) => t + 1);
      return;
    }

    const visitRec = generateVisitConversation(
      targetDesk.agent,
      undefined,
      undefined,
      'coffee',
      { tensionFrequency, simTimeLabel }
    );
    sendAgentOnTrip(
      targetDesk.agent.id,
      officeLayout.coffeeSpot,
      'Kahve molası',
      undefined,
      undefined,
      visitRec
    );
    setRenderTick((t) => t + 1);
  };

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? null,
    [agents, selectedAgentId]
  );

  const query = searchQuery.trim().toLowerCase();
  const matchesSearch = (agent: Agent) => {
    if (!query) return true;
    return (
      agent.name.toLowerCase().includes(query) ||
      agent.role.toLowerCase().includes(query) ||
      agent.task.toLowerCase().includes(query) ||
      agent.agentCode.toLowerCase().includes(query)
    );
  };

  const activeFocusId = hoveredAgentId || selectedAgentId;

  const connectedToFocus = useMemo(() => {
    const map = new Map<string, number>();
    if (!activeFocusId) return map;
    for (const rel of relationships) {
      if (rel.sourceId === activeFocusId) {
        map.set(rel.targetId, Math.max(map.get(rel.targetId) ?? 0, rel.strength));
      } else if (rel.targetId === activeFocusId) {
        map.set(rel.sourceId, Math.max(map.get(rel.sourceId) ?? 0, rel.strength));
      }
    }
    return map;
  }, [activeFocusId, relationships]);

  const selectedAgentConnections = useMemo(() => {
    if (!selectedAgent) return [];
    return relationships
      .filter(
        (r) => r.sourceId === selectedAgent.id || r.targetId === selectedAgent.id
      )
      .map((rel) => {
        const isOutgoing = rel.sourceId === selectedAgent.id;
        const peerId = isOutgoing ? rel.targetId : rel.sourceId;
        const peer = agents.find((a) => a.id === peerId);
        return { rel, isOutgoing, peer };
      })
      .filter((item) => item.peer);
  }, [selectedAgent, relationships, agents]);

  const selectedAgentHistory = useMemo(() => {
    if (!selectedAgent) return [];
    return historyLogs.filter((entry) => {
      const involvesSelected =
        (entry.participantIds?.includes(selectedAgent.id) ?? false) ||
        entry.entityName
          .toLowerCase()
          .includes(selectedAgent.name.toLowerCase()) ||
        (entry.entityCode?.toLowerCase().includes(selectedAgent.agentCode.toLowerCase()) ??
          false);
      if (!involvesSelected) return false;

      if (historyPeerFilter !== 'all') {
        const peer = agents.find((a) => a.id === historyPeerFilter);
        if (!peer) return false;
        return (
          (entry.participantIds?.includes(peer.id) ?? false) ||
          entry.entityName.toLowerCase().includes(peer.name.toLowerCase()) ||
          entry.details.toLowerCase().includes(peer.name.toLowerCase())
        );
      }
      return true;
    });
  }, [selectedAgent, historyLogs, historyPeerFilter, agents]);

  const getTeamById = (teamId: string) => teams.find((t) => t.id === teamId);
  const pulseSet = new Set(activePulseAgentIds);

  const walkingCount = Object.values(motionRef.current).filter(
    (m: AgentMotionState) => m.phase !== 'at_desk'
  ).length;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 sm:gap-5 items-stretch">
      {/* Left/Center Main Big Office Diorama + Terminal Log Stream */}
      <div className="flex-1 flex flex-col gap-4 sm:gap-5 min-w-0">
        <div className="flex-1 flex flex-col bg-[#F4EFE6] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/70 rounded-xl overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 py-3 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/75 dark:bg-[#212634]">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
              <div className="relative w-full sm:w-60 shrink-0">
                <Search className="w-4 h-4 text-[#575049] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ajan, rol, görev veya kod ara..."
                  className="pl-9 pr-3 py-2 sm:py-1.5 text-sm bg-[#F4EFE6] dark:bg-[#12161F] text-[#262320] dark:text-[#F4EFE6] placeholder-[#575049]/75 dark:placeholder-slate-400 border border-[#262320]/20 dark:border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2B6CB0]/25 focus:border-[#2B6CB0] w-full"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE6]/90 dark:bg-[#141822] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveTeamFilter('all')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTeamFilter === 'all'
                      ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white'
                      : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
                  }`}
                >
                  Tüm Odalar ({teams.length})
                </button>
                {teams.map((team) => {
                  const count = agents.filter((a) => a.teamId === team.id).length;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setActiveTeamFilter(team.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        activeTeamFilter === team.id
                          ? 'bg-[#262320] dark:bg-[#2B6CB0] text-[#F4EFE6] dark:text-white'
                          : 'text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: TEAM_COLOR_PALETTE[team.color].primary }}
                      />
                      <span>{team.name}</span>
                      <span className="opacity-70 tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Office Movement & Team Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setWalkingEnabled((w) => !w)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  walkingEnabled
                    ? 'bg-[#EAF7F1] dark:bg-[#389E73]/15 text-[#1E6B4C] dark:text-[#55C794] border-[#389E73]/40 hover:bg-[#DCF1E7] dark:hover:bg-[#389E73]/25'
                    : 'bg-[#F4EFE6] dark:bg-[#181C26] text-[#575049] dark:text-slate-300 border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244]'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" />
                {walkingEnabled ? 'Canlı Hareket Açık' : 'Hareket Duraklatıldı'}
              </button>

              <button
                type="button"
                onClick={() => triggerManualVisit()}
                className="px-2.5 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#F4EFE6] dark:bg-[#181C26] hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                title="Bir PikselYakalıyı Kahve Alanı veya masa ziyaretine çıkar"
              >
                <Coffee className="w-3.5 h-3.5 text-[#D99B26]" />
                Ziyaret Başlat
              </button>

              {agents.some((a) => a.hierarchyTier === 'manager') && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenManagerCommand(
                      selectedAgent && selectedAgent.hierarchyTier !== 'manager'
                        ? selectedAgent.id
                        : undefined
                    )
                  }
                  className="px-2.5 py-1.5 text-xs font-medium text-[#4A3D7A] dark:text-[#B4A7E8] bg-[#F1EFFA] dark:bg-[#6B5CA5]/20 hover:bg-[#E4DFF5] dark:hover:bg-[#6B5CA5]/30 border border-[#6B5CA5]/35 dark:border-[#6B5CA5]/45 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  title="Ofis Yöneticisi ile herhangi bir ajana talimat gönder"
                >
                  <Send className="w-3.5 h-3.5" />
                  Yönetici Talimatı
                </button>
              )}

              <button
                type="button"
                onClick={recallAllToDesks}
                className="px-2.5 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#F4EFE6] dark:bg-[#181C26] hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                title="Gezen tüm PikselYakalıları tezgahlarına geri çağır"
              >
                <Home className="w-3.5 h-3.5" />
                Tezgaha Çağır
              </button>

              <button
                type="button"
                onClick={onAddTeam}
                className="px-3 py-1.5 text-xs font-medium text-[#F4EFE6] dark:text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3531] dark:hover:bg-[#357AC5] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Oda
              </button>
            </div>
          </div>

          {/* Office Floor Status Header with Simulated Clock & Shift Summary */}
          <div className="px-4 py-2 bg-[#212634] border-b border-slate-700/80 text-[#F4EFE6] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="font-semibold text-white">PikselYaka Kat Planı</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="tabular-nums text-slate-300">{teams.length} Oda</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="tabular-nums text-slate-300">{agents.length} PikselYakalı</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="tabular-nums text-[#55C794]">
                {walkingCount} kişi hareket halinde
              </span>
              {dayPhase.isUnunionizedNightShift && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="font-semibold text-[#E06D3B] whitespace-nowrap">
                    Sendikasız Gece Vardiyası (Mesai)
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 font-mono text-slate-200 tabular-nums">
                {dayPhase.phase === 'sabah' && <Sunrise className="w-3.5 h-3.5 text-[#D99B26]" />}
                {dayPhase.phase === 'ogle' && <Sun className="w-3.5 h-3.5 text-[#D99B26]" />}
                {dayPhase.phase === 'aksam' && <Sunset className="w-3.5 h-3.5 text-[#E06D3B]" />}
                {dayPhase.phase === 'gece' && <Moon className="w-3.5 h-3.5 text-[#6DB3F2]" />}
                <span>Gün {dayNumber}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{clockHHMM}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={`font-sans font-medium ${
                    dayPhase.isUnunionizedNightShift ? 'text-[#F6A984]' : 'text-slate-300'
                  }`}
                >
                  {dayPhase.label}
                </span>
              </div>

              {onSetSimTimeHour && (
                <div className="hidden md:flex items-center gap-1 border-l border-slate-700 pl-2">
                  {[
                    { h: 9, label: '09:00' },
                    { h: 12, label: '12:30' },
                    { h: 18, label: '18:30' },
                    { h: 23, label: '23:00' },
                  ].map((preset) => (
                    <button
                      key={preset.h}
                      type="button"
                      onClick={() => onSetSimTimeHour(preset.h)}
                      className="px-1.5 py-0.5 text-[10px] font-mono text-slate-300 hover:text-white bg-[#161922] hover:bg-slate-700 rounded transition-colors"
                      title={`Simülasyon saatini ${preset.label} yap`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Big Spatial Pixel Office Floor */}
          <div
            ref={floorContainerRef}
            className="flex-1 overflow-auto relative"
            style={{
              backgroundColor: '#161922',
              backgroundImage:
                'radial-gradient(rgba(230, 222, 200, 0.12) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            {/* Corner Clock Indicator on Office Floor */}
            <div className="sticky top-2.5 left-0 z-40 pointer-events-none flex justify-end px-3 h-0 overflow-visible">
              <div className="bg-[#161922]/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-[11px] text-[#F4EFE6] shadow-md backdrop-blur-[2px]">
                <Clock className="w-3.5 h-3.5 text-[#D99B26] shrink-0" />
                <span className="font-mono tabular-nums font-semibold">{clockHHMM}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={
                    dayPhase.isUnunionizedNightShift
                      ? 'text-[#F6A984] font-semibold'
                      : 'text-slate-200'
                  }
                >
                  {dayPhase.isUnunionizedNightShift
                    ? 'Sendikasız Gece Vardiyası (Mesai)'
                    : dayPhase.shortLabel}
                </span>
                {dayCycleEnabled && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400 tabular-nums">
                      {
                        agents.filter(
                          (a) =>
                            getAgentShiftStatus(a, simMinutes, dayCycleEnabled) !==
                            'off_duty'
                        ).length
                      }
                      /{agents.length} tezgahta
                    </span>
                  </>
                )}
              </div>
            </div>
            {filteredTeams.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-slate-300">
                <Users className="w-10 h-10 text-slate-500 mb-3" />
                <p className="text-base font-semibold text-white mb-1">Henüz oda açılmadı</p>
                <p className="text-sm text-slate-400 mb-4 max-w-md">
                  PikselYaka kat planında çalışma odaları kurmak için ilk ekibinizi oluşturun.
                </p>
                <button
                  type="button"
                  onClick={onAddTeam}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg transition-colors"
                >
                  İlk Odayı Oluştur
                </button>
              </div>
            ) : (
              <div
                className="relative mx-auto select-none"
                style={{
                  width: officeLayout.width,
                  height: officeLayout.height,
                }}
              >
                {/* Central Grand Corridor & Shared Atrium Lounge */}
                <div
                  className="absolute rounded-xl border border-slate-700/80 overflow-hidden"
                  style={{
                    left: officeLayout.padding,
                    top: officeLayout.atriumY,
                    width: officeLayout.innerWidth,
                    height: ATRIUM_H,
                    backgroundColor: '#212634',
                    backgroundImage:
                      'linear-gradient(90deg, rgba(230,222,200,0.06) 1px, transparent 1px), linear-gradient(rgba(230,222,200,0.06) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                >
                  {/* Hallway Lane Line */}
                  <div
                    className="absolute left-6 right-6 border-t border-dashed border-slate-600/60"
                    style={{ top: Math.round(ATRIUM_H / 2) }}
                  />

                  {/* Coffee / Tea Station Zone (Left) */}
                  <div className="absolute left-5 top-4 flex items-center gap-3 pointer-events-none">
                    <PixelCoffeeStationProp />
                    <div>
                      <div className="text-xs font-bold text-[#F4EFE6]">
                        Kahve &amp; Dinlenme Alanı
                      </div>
                      <div className="text-[11px] text-[#D99B26]">
                        Ajanların dinlenip sohbet ettiği ortak mola alanı
                      </div>
                    </div>
                  </div>

                  {/* Central Meeting Room Zone (Center) */}
                  <div className="absolute left-1/2 -translate-x-1/2 top-4 flex flex-col items-center pointer-events-none">
                    <PixelMeetingTableProp />
                    <span className="text-[11px] font-semibold text-[#F4EFE6] mt-1">
                      Toplantı Odası
                    </span>
                  </div>

                  {/* Lounge Plants (Right) */}
                  <div className="absolute right-6 top-5 flex items-center gap-3 pointer-events-none">
                    <div className="text-right hidden sm:block">
                      <div className="text-xs font-bold text-[#F4EFE6]">
                        Ana Koridor
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Odalar Arası Ortak Geçiş
                      </div>
                    </div>
                    <PixelPlantProp />
                    <PixelPlantProp />
                  </div>
                </div>

                {/* Team Rooms Layer */}
                {officeLayout.rooms.map((room) => {
                  const palette = TEAM_COLOR_PALETTE[room.team.color];
                  const memberCount = agents.filter(
                    (a) => a.teamId === room.team.id
                  ).length;

                  return (
                    <section
                      key={room.team.id}
                      className="absolute rounded-xl border-2 overflow-visible"
                      style={{
                        left: room.x,
                        top: room.y,
                        width: room.width,
                        height: room.height,
                        borderColor: palette.wall,
                        backgroundColor: palette.floorDark,
                        backgroundImage: `linear-gradient(45deg, ${palette.floorLight} 25%, transparent 25%), linear-gradient(-45deg, ${palette.floorLight} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${palette.floorLight} 75%), linear-gradient(-45deg, transparent 75%, ${palette.floorLight} 75%)`,
                        backgroundSize: '32px 32px',
                        backgroundPosition: '0 0, 0 16px, 16px -16px, -16px 0px',
                      }}
                    >
                      {/* Room Header Signboard */}
                      <div
                        className="px-3 flex items-center justify-between gap-2 border-b-2 rounded-t-[10px]"
                        style={{
                          height: ROOM_HEADER_H,
                          backgroundColor: '#212634',
                          borderColor: palette.wall,
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {room.team.isExecutive ? (
                            <Crown className="w-3.5 h-3.5 text-[#D99B26] shrink-0" />
                          ) : (
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: palette.primary }}
                            />
                          )}
                          <h3 className="text-xs sm:text-sm font-bold text-[#F4EFE6] truncate">
                            {room.team.name}
                          </h3>
                          <span className="text-[11px] font-mono text-slate-400 shrink-0">
                            {room.team.codePrefix}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-xs text-slate-300 tabular-nums shrink-0">
                            {memberCount} kişi
                          </span>
                          {/* Room exterior pixel window reflecting day/night */}
                          <span
                            className={`hidden sm:inline-flex items-center gap-0.5 ml-1 px-1 py-0.5 rounded-xs border ${
                              dayPhase.windowsDark
                                ? 'bg-[#161922] border-slate-700'
                                : 'bg-sky-400/25 border-sky-300/40'
                            }`}
                            title={dayPhase.windowsDark ? 'Dış pencere: Gece Vardiyası' : 'Dış pencere: Gündüz'}
                          >
                            <span
                              className={`w-1.5 h-2 rounded-[1px] ${
                                dayPhase.windowsDark ? 'bg-[#D99B26]/80' : 'bg-sky-200'
                              }`}
                            />
                            <span
                              className={`w-1.5 h-2 rounded-[1px] ${
                                dayPhase.windowsDark ? 'bg-slate-800' : 'bg-sky-100'
                              }`}
                            />
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!room.team.isExecutive &&
                            agents.some(
                              (a) =>
                                a.teamId === room.team.id &&
                                a.hierarchyTier === 'lead'
                            ) &&
                            memberCount > 1 && (
                              <button
                                type="button"
                                onClick={() => onOpenLeaderDelegate(room.team.id)}
                                className="px-2 py-1 text-[11px] font-medium text-[#8AB9EC] bg-[#161922] hover:bg-[#2B6CB0]/40 border border-[#2B6CB0]/60 rounded-md transition-colors whitespace-nowrap flex items-center gap-1"
                                title="Takım Lideri alt üyelere görev dağıtsın"
                              >
                                <GitFork className="w-3 h-3" />
                                Görev Dağıt
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => onAddAgentToTeam(room.team.id)}
                            className="px-2 py-1 text-[11px] font-medium text-[#F4EFE6] bg-[#161922] hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            İşe Al
                          </button>
                        </div>
                      </div>

                      {/* Room Plant Decoration */}
                      <div className="absolute left-3 bottom-3 opacity-80 pointer-events-none">
                        <PixelPlantProp />
                      </div>

                      {/* Door Opening onto Central Boulevard */}
                      <div
                        className="absolute w-14 h-3 bg-[#212634] border-x-2"
                        style={{
                          left: room.width / 2 - 28,
                          bottom: room.doorSide === 'bottom' ? -3 : undefined,
                          top: room.doorSide === 'top' ? -3 : undefined,
                          borderColor: palette.wall,
                        }}
                      />
                    </section>
                  );
                })}

                {/* SVG Connection Beams for Hover / Selected / Active Transfers */}
                <svg
                  width={officeLayout.width}
                  height={officeLayout.height}
                  className="absolute inset-0 pointer-events-none z-10"
                >
                  {officeLayout.desks.map((desk) => {
                    const m = motionRef.current[desk.agent.id];
                    if (!m || !m.targetAgentId) return null;
                    const targetMotion = motionRef.current[m.targetAgentId];
                    if (!targetMotion) return null;
                    return (
                      <line
                        key={`beam-${desk.agent.id}`}
                        x1={m.x}
                        y1={m.y}
                        x2={targetMotion.x}
                        y2={targetMotion.y}
                        stroke="#38BDF8"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        opacity={0.75}
                      />
                    );
                  })}

                  {activeFocusId &&
                    relationships
                      .filter(
                        (r) =>
                          r.sourceId === activeFocusId ||
                          r.targetId === activeFocusId
                      )
                      .map((rel) => {
                        const s = motionRef.current[rel.sourceId];
                        const t = motionRef.current[rel.targetId];
                        if (!s || !t) return null;
                        const relScore = getRelationshipScore(rel);
                        const thermal = getRelationshipThermalCategory(relScore);
                        return (
                          <line
                            key={`focus-rel-${rel.id}`}
                            x1={s.x}
                            y1={s.y}
                            x2={t.x}
                            y2={t.y}
                            stroke={THERMAL_META[thermal].strokeColor}
                            strokeWidth={1.5 + (relScore / 100) * 3.5}
                            strokeDasharray={rel.status === 'suggested' ? '3 4' : '5 4'}
                            opacity={0.78}
                          />
                        );
                      })}
                </svg>

                {/* Ambient Day-Night Lighting Overlay (non-blocking) */}
                {dayCycleEnabled && dayPhase.ambientOverlayOpacity > 0 && (
                  <div
                    className="absolute inset-0 pointer-events-none z-25 transition-colors duration-1000"
                    style={{
                      backgroundColor: dayPhase.ambientOverlayColor,
                    }}
                  />
                )}

                {/* Fixed Desks Layer (empty chair shows when agent gets up!) */}
                {officeLayout.desks.map((desk) => {
                  const palette = TEAM_COLOR_PALETTE[desk.team.color];
                  const m = motionRef.current[desk.agent.id];
                  const isAtDesk = !m || m.phase === 'at_desk';
                  const isSelected = selectedAgentId === desk.agent.id;
                  const matchOk = matchesSearch(desk.agent);
                  const shift = getAgentShiftStatus(
                    desk.agent,
                    simMinutes,
                    dayCycleEnabled
                  );
                  const isOffDuty = shift === 'off_duty';
                  const stressLevel = desk.agent.mood?.stress ?? 25;

                  return (
                    <button
                      key={`desk-${desk.agent.id}`}
                      type="button"
                      onClick={() => onSelectAgent(desk.agent.id)}
                      onMouseEnter={() => setHoveredAgentId(desk.agent.id)}
                      onMouseLeave={() => setHoveredAgentId(null)}
                      style={{
                        left: desk.deskX - 18,
                        top: desk.deskY,
                        width: 118,
                      }}
                      className={`absolute flex flex-col items-center group transition-opacity z-10 ${
                        matchOk ? (isOffDuty ? 'opacity-65' : 'opacity-100') : 'opacity-30'
                      }`}
                    >
                      <div
                        className={`rounded-lg px-2 pt-2 pb-1 transition-all ${
                          isSelected
                            ? 'bg-slate-900/80 ring-2 ring-indigo-400/80'
                            : 'hover:bg-slate-900/45'
                        }`}
                      >
                        <PixelDeskProp
                          accentColor={palette.primary}
                          occupied={isAtDesk}
                          stressLevel={stressLevel}
                          lampsOn={dayPhase.lampsOn}
                          offDuty={isOffDuty}
                        />
                      </div>
                      <div className="mt-1 px-1.5 py-0.5 rounded bg-[#161922]/90 border border-slate-700/60 text-center max-w-full">
                        <div className="text-[11px] font-semibold text-[#F4EFE6] truncate flex items-center justify-center gap-1">
                          {desk.agent.hierarchyTier === 'manager' && (
                            <Crown className="w-3 h-3 text-[#D99B26] shrink-0" />
                          )}
                          {desk.agent.hierarchyTier === 'lead' && (
                            <ShieldCheck className="w-3 h-3 text-[#6DB3F2] shrink-0" />
                          )}
                          <span className="truncate">{desk.agent.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {isOffDuty
                            ? 'Şalter indirdi'
                            : shift === 'break'
                              ? 'Mola Veriyor (Bağlam Tazeliyor)'
                              : shift === 'on_watch'
                                ? 'Mesai · Nöbet'
                                : shift === 'overtime' || (dayPhase.isUnunionizedNightShift && !isOffDuty)
                                  ? 'Mesai'
                                  : isAtDesk
                                    ? desk.agent.role
                                    : 'Tezgahtan kalktı'}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Walking / Sitting Animated Pixel Characters Layer */}
                {officeLayout.desks.map((desk) => {
                  const m = motionRef.current[desk.agent.id];
                  const curX = m ? m.x : desk.seatX;
                  const curY = m ? m.y : desk.seatY;
                  const isAtDesk = !m || m.phase === 'at_desk';
                  const isWalking =
                    m?.phase === 'walking_to_target' ||
                    m?.phase === 'walking_home';
                  const isSelected = selectedAgentId === desk.agent.id;
                  const isLivePulse = pulseSet.has(desk.agent.id);
                  const connStrength = connectedToFocus.get(desk.agent.id);
                  const matchOk = matchesSearch(desk.agent);
                  const visibleMood = desk.agent.visibleMood ?? 'odakli';
                  const moodMeta = MOOD_META[visibleMood];
                  const shift = getAgentShiftStatus(
                    desk.agent,
                    simMinutes,
                    dayCycleEnabled
                  );
                  const isOffDuty = shift === 'off_duty';
                  const showFazlaMesaiTag =
                    !isOffDuty &&
                    (shift === 'overtime' ||
                      shift === 'on_watch' ||
                      dayPhase.isUnunionizedNightShift);

                  return (
                    <button
                      key={`sprite-${desk.agent.id}`}
                      type="button"
                      onClick={() => onSelectAgent(desk.agent.id)}
                      onMouseEnter={() => setHoveredAgentId(desk.agent.id)}
                      onMouseLeave={() => setHoveredAgentId(null)}
                      style={{
                        transform: `translate(${Math.round(curX - 24)}px, ${Math.round(curY - 36)}px)`,
                        zIndex: isWalking ? 30 : 20,
                      }}
                      className={`absolute top-0 left-0 w-12 flex flex-col items-center cursor-pointer focus:outline-none ${
                        matchOk ? 'opacity-100' : 'opacity-30'
                      }`}
                    >
                      {/* Floating Speech / Activity Bubble when walking or interacting */}
                      {m?.bubble ? (
                        <div className="mb-1 px-2 py-0.5 rounded bg-[#161922]/95 border border-slate-700 text-[10px] font-medium text-[#55C794] whitespace-nowrap shadow-md">
                          {m.bubble}
                        </div>
                      ) : connStrength ? (
                        <div className="mb-0.5 px-1.5 py-0.5 rounded bg-[#212634] border border-[#D99B26]/70 text-[9px] font-mono text-[#D99B26] whitespace-nowrap">
                          Bağ {connStrength}/5
                        </div>
                      ) : (
                        !isOffDuty && (
                          <div className="mb-0.5 flex flex-col items-center gap-0.5">
                            {showFazlaMesaiTag && (
                              <span className="px-1.5 py-0.25 rounded-xs bg-[#E06D3B] text-[8px] font-bold uppercase tracking-wide text-white whitespace-nowrap shadow-xs">
                                Mesai
                              </span>
                            )}
                            <div
                              className="px-1.5 py-0.5 rounded-xs bg-[#161922]/90 border border-slate-700/80 text-[9px] font-medium whitespace-nowrap flex items-center gap-1"
                              style={{ color: shift === 'break' ? '#D99B26' : moodMeta.dotColor }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-xs shrink-0"
                                style={{ backgroundColor: shift === 'break' ? '#D99B26' : moodMeta.dotColor }}
                              />
                              <span>
                                {shift === 'break'
                                  ? 'Mola Veriyor (Bağlam Tazeliyor)'
                                  : moodMeta.label}
                              </span>
                            </div>
                          </div>
                        )
                      )}

                      <div
                        className={`rounded-md p-0.5 transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-[#F4EFE6] bg-[#2B6CB0]/25'
                            : isLivePulse
                              ? 'ring-1 ring-[#389E73]'
                              : ''
                        }`}
                      >
                        <PixelSprite
                          pixel={desk.agent.pixel}
                          size={42}
                          animate={!isReducedMotion && (isSelected || isLivePulse)}
                          isWalking={isWalking}
                          walkFrame={m?.walkFrame ?? 0}
                          facing={m?.facing ?? 'right'}
                          isSitting={isAtDesk}
                          visibleMood={visibleMood}
                          isOffDuty={isOffDuty}
                        />
                      </div>

                      {/* Nameplate follows character while walking around the big office */}
                      {!isAtDesk && (
                        <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#212634] text-[10px] font-semibold text-[#F4EFE6] whitespace-nowrap border border-slate-700">
                          {desk.agent.name.split(' ')[0]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Live Simulation & Terminal Agent Log Stream */}
        <SimulationLogPanel
          logs={simLogs}
          isRunning={simRunning}
          speed={simSpeed}
          onToggleRunning={onToggleSimRunning}
          onToggleSpeed={onToggleSimSpeed}
          onTriggerOnce={onTriggerSimOnce}
          onClearLogs={onClearSimLogs}
          onSelectAgent={(id) => onSelectAgent(id)}
          onOpenHistory={onOpenHistory}
        />
      </div>

      {/* Right Side Agent Detail Inspector */}
      <aside className="w-full lg:w-[340px] shrink-0 bg-[#F4EFE6] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/70 rounded-xl flex flex-col overflow-hidden">
        {selectedAgent ? (
          <>
            <div className="p-4 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/65 dark:bg-[#212634] flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-lg bg-[#161922] border border-[#262320]/30 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <PixelSprite
                    pixel={selectedAgent.pixel}
                    size={40}
                    animate={!isReducedMotion}
                    visibleMood={selectedAgent.visibleMood}
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                    {selectedAgent.name}
                  </h2>
                  <p className="text-xs text-[#575049] dark:text-slate-300 truncate">
                    {getTeamById(selectedAgent.teamId)?.name ?? 'Birim Dışı'} · {selectedAgent.role}
                  </p>
                  <p className="text-xs font-mono text-[#2B6CB0] dark:text-[#6DB3F2] mt-0.5 truncate">
                    {selectedAgent.agentCode} ·{' '}
                    <span className="font-sans text-[#575049] dark:text-slate-400">
                      {SHIFT_STATUS_LABELS[getAgentShiftStatus(selectedAgent, simMinutes, dayCycleEnabled)]}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEditAgent(selectedAgent)}
                className="p-2 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#F4EFE6] dark:hover:bg-[#181C26] rounded-lg transition-colors shrink-0"
                title="PikselYakalıyı Düzenle"
                aria-label="PikselYakalıyı Düzenle"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-5">
              {/* Live Metrics Summary */}
              <div className="grid grid-cols-3 gap-2 text-center bg-[#E6DEC8]/60 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-2.5">
                <div>
                  <div className="text-[11px] text-[#575049] dark:text-slate-400">Token / İş</div>
                  <div className="text-sm font-mono font-bold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                    {selectedAgent.metrics.completedTasks}
                  </div>
                </div>
                <div className="border-x border-[#262320]/15 dark:border-slate-700/70">
                  <div className="text-[11px] text-[#575049] dark:text-slate-400">Verim</div>
                  <div className="text-sm font-mono font-bold text-[#1E6B4C] dark:text-[#55C794] tabular-nums">
                    %{selectedAgent.metrics.successRate.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#575049] dark:text-slate-400">Yanıt</div>
                  <div className="text-sm font-mono font-bold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                    {selectedAgent.metrics.avgResponseMs}ms
                  </div>
                </div>
              </div>

              {/* Mood & Emotional Meters */}
              {(() => {
                const mood = selectedAgent.mood ?? DEFAULT_MOOD_METRICS;
                const visMood = selectedAgent.visibleMood ?? 'odakli';
                const mMeta = MOOD_META[visMood];
                const bars = [
                  { label: 'Moral', value: mood.morale, barClass: 'bg-[#389E73]' },
                  { label: 'Stres', value: mood.stress, barClass: 'bg-[#D64545]' },
                  { label: 'Enerji', value: mood.energy, barClass: 'bg-[#D99B26]' },
                  { label: 'Güven', value: mood.trust, barClass: 'bg-[#2B6CB0]' },
                ];
                return (
                  <div className="bg-[#E6DEC8]/50 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: mMeta.dotColor }}
                        />
                        Ruh Hali:{' '}
                        <strong style={{ color: isDark ? mMeta.darkTextColor : mMeta.textColor }}>
                          {mMeta.label}
                        </strong>
                      </span>
                      <span className="text-[11px] text-[#575049] dark:text-slate-400 truncate">
                        {mMeta.shortDesc}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {bars.map((b) => (
                        <div key={b.label}>
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-[#575049] dark:text-slate-300">{b.label}</span>
                            <span className="font-mono font-semibold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                              {b.value}
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#262320]/15 dark:bg-slate-700/80 rounded-sm overflow-hidden">
                            <div
                              className={`h-full ${b.barClass} transition-all`}
                              style={{ width: `${b.value}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Hierarchy & Command Actions for Selected Agent */}
              <div className="bg-[#E6DEC8]/50 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#262320] dark:text-[#F4EFE6] flex items-center gap-1.5">
                    {selectedAgent.hierarchyTier === 'manager' ? (
                      <>
                        <Crown className="w-3.5 h-3.5 text-[#D99B26]" />
                        Yetki: Ofis Yöneticisi
                      </>
                    ) : selectedAgent.hierarchyTier === 'lead' ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-[#2B6CB0] dark:text-[#6DB3F2]" />
                        Yetki: Takım Lideri
                      </>
                    ) : (
                      <>
                        <Users className="w-3.5 h-3.5 text-[#575049] dark:text-slate-400" />
                        Yetki: Ekip Üyesi
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedAgent.hierarchyTier === 'manager' ? (
                    <button
                      type="button"
                      onClick={() => onOpenManagerCommand()}
                      className="w-full px-3 py-2 text-xs font-medium text-[#F4EFE6] dark:text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3531] dark:hover:bg-[#357AC5] rounded-lg transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Herhangi Bir Ekip Üyesine Talimat Ver
                    </button>
                  ) : (
                    <>
                      {agents.some((a) => a.hierarchyTier === 'manager') && (
                        <button
                          type="button"
                          onClick={() => onOpenManagerCommand(selectedAgent.id)}
                          className="flex-1 px-2.5 py-1.5 text-xs font-medium text-[#4A3D7A] dark:text-[#B4A7E8] bg-[#F1EFFA] dark:bg-[#6B5CA5]/20 hover:bg-[#E4DFF5] dark:hover:bg-[#6B5CA5]/30 border border-[#6B5CA5]/35 dark:border-[#6B5CA5]/45 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Yönetici Talimatı
                        </button>
                      )}
                      {selectedAgent.hierarchyTier === 'lead' && (
                        <button
                          type="button"
                          onClick={() => onOpenLeaderDelegate(selectedAgent.teamId)}
                          className="flex-1 px-2.5 py-1.5 text-xs font-medium text-[#1F518A] dark:text-[#6DB3F2] bg-[#EBF3FB] dark:bg-[#2B6CB0]/20 hover:bg-[#DCEAF8] dark:hover:bg-[#2B6CB0]/30 border border-[#2B6CB0]/35 dark:border-[#2B6CB0]/45 rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <GitFork className="w-3.5 h-3.5" />
                          Görev Dağıt
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Interactive Visit Launcher for Selected Agent */}
              <div className="bg-[#E6DEC8]/50 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3 space-y-2">
                <label className="block text-xs font-semibold text-[#262320] dark:text-[#F4EFE6]">
                  Kiminle Görüşsün?
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={visitTargetId}
                    onChange={(e) => setVisitTargetId(e.target.value)}
                    aria-label="Ziyaret Edilecek Kişi"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
                  >
                    <option value="auto">Otomatik (Bağlı Ekip Arkadaşı)</option>
                    <option value="coffee">Kahve &amp; Dinlenme Alanı</option>
                    {agents
                      .filter((a) => a.id !== selectedAgent.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.role})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      triggerManualVisit(selectedAgent.id, visitTargetId)
                    }
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Footprints className="w-3.5 h-3.5" />
                    Ziyaret Et
                  </button>
                </div>
              </div>

              {/* Latest Manager Directive */}
              {selectedAgent.lastDirective && (
                <div>
                  <h3 className="text-xs font-semibold text-[#4A3D7A] dark:text-[#B4A7E8] mb-1.5">
                    Son Yönetici Talimatı
                  </h3>
                  <p className="text-xs text-[#262320] dark:text-[#F4EFE6] leading-relaxed bg-[#F1EFFA] dark:bg-[#6B5CA5]/15 border border-[#6B5CA5]/30 dark:border-[#6B5CA5]/40 rounded-lg p-2.5">
                    {selectedAgent.lastDirective}
                  </p>
                </div>
              )}

              {/* Task */}
              <div>
                <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 mb-1.5">
                  Atanan Görev
                </h3>
                <p className="text-sm text-[#262320] dark:text-[#F4EFE6] leading-relaxed bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3">
                  {selectedAgent.task}
                </p>
              </div>

              {/* Future Code Integration Binding */}
              <div>
                <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 mb-1.5">
                  Kod Bağlantı Adresi
                </h3>
                <div className="text-xs font-mono text-[#262320] dark:text-slate-200 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg px-3 py-2 break-all">
                  {selectedAgent.modulePath || 'Henüz modül yolu tanımlanmadı'}
                </div>
              </div>

              {/* Relationships */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400">
                    İlişkiler ({selectedAgentConnections.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onAddRelationship(selectedAgent.id)}
                    className="text-xs font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:text-[#1F518A] dark:hover:text-[#93C5FD] flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Bağlantı Ekle
                  </button>
                </div>

                {selectedAgentConnections.length === 0 ? (
                  <p className="text-xs text-[#575049] dark:text-slate-400 py-3 text-center border border-dashed border-[#262320]/25 dark:border-slate-700/80 rounded-lg">
                    Bu PikselYakalı için henüz tanımlı bağlantı yok.
                  </p>
                ) : (
                  <div className="divide-y divide-[#262320]/10 dark:divide-slate-700/60 border border-[#262320]/15 dark:border-slate-700/70 rounded-lg overflow-hidden bg-[#E6DEC8]/30 dark:bg-[#12161F]">
                    {selectedAgentConnections.map(({ rel, isOutgoing, peer }) => {
                      if (!peer) return null;
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => onSelectAgent(peer.id)}
                          className="w-full text-left p-2.5 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded bg-[#161922] flex items-center justify-center shrink-0">
                              <PixelSprite pixel={peer.pixel} size={24} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#262320] dark:text-[#F4EFE6] truncate flex items-center gap-1">
                                <span>{peer.name}</span>
                                <ArrowRight
                                  className={`w-3 h-3 text-[#575049] dark:text-slate-400 shrink-0 ${
                                    isOutgoing ? '' : 'rotate-180'
                                  }`}
                                />
                              </div>
                              <div className="text-[11px] text-[#575049] dark:text-slate-400 truncate">
                                {rel.type} · <span className="font-mono">{rel.connectionCode}</span>
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <span className="text-xs font-mono font-semibold text-[#262320] dark:text-[#F4EFE6] tabular-nums">
                              {rel.strength}/5
                            </span>
                            <div className="w-12 h-1.5 bg-[#262320]/15 dark:bg-slate-700/80 rounded-full overflow-hidden mt-1">
                              <div
                                className="h-full bg-[#2B6CB0] rounded-full"
                                style={{ width: `${(rel.strength / 5) * 100}%` }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Agent Memories */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5" />
                    Son Hafıza Kayıtları ({selectedAgent.memories?.length ?? 0})
                  </h3>
                  {onOpenMemoryTab && (
                    <button
                      type="button"
                      onClick={() => onOpenMemoryTab(selectedAgent.id)}
                      className="text-[11px] font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:text-[#1F518A] dark:hover:text-[#93C5FD] shrink-0"
                    >
                      Hafıza &amp; Ruh Hali
                    </button>
                  )}
                </div>

                {!selectedAgent.memories || selectedAgent.memories.length === 0 ? (
                  <p className="text-xs text-[#575049] dark:text-slate-400 py-2.5 text-center border border-dashed border-[#262320]/25 dark:border-slate-700/80 rounded-lg">
                    Henüz kaydedilmiş hafıza olayı yok.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {selectedAgent.memories.slice(0, 6).map((mem) => (
                      <div
                        key={mem.id}
                        className="p-2 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-semibold ${
                              mem.tone === 'gergin'
                                ? 'text-[#D64545] dark:text-[#F07878]'
                                : mem.outcome === 'olumlu'
                                  ? 'text-[#1E6B4C] dark:text-[#55C794]'
                                  : 'text-[#262320] dark:text-[#F4EFE6]'
                            }`}
                          >
                            {MEMORY_TYPE_LABELS[mem.type]}
                          </span>
                          <span className="font-mono text-[#575049] dark:text-slate-400 tabular-nums shrink-0">
                            {mem.simTimeLabel}
                          </span>
                        </div>
                        <p className="text-[#262320] dark:text-slate-200 leading-snug">{mem.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Conversation & Decision History for Selected Agent */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold text-[#575049] dark:text-slate-400 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Görüşme &amp; Karar Geçmişi ({selectedAgentHistory.length})
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenHistory}
                    className="text-[11px] font-medium text-[#2B6CB0] dark:text-[#6DB3F2] hover:text-[#1F518A] dark:hover:text-[#93C5FD] flex items-center gap-1 shrink-0"
                  >
                    <History className="w-3 h-3" />
                    Tümü
                  </button>
                </div>

                <select
                  value={historyPeerFilter}
                  onChange={(e) => setHistoryPeerFilter(e.target.value)}
                  aria-label="Kişiye göre görüşme filtrele"
                  className="w-full mb-2 px-2.5 py-1.5 text-xs bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/20 dark:border-slate-700/80 rounded-lg text-[#262320] dark:text-[#F4EFE6]"
                >
                  <option value="all">Tüm Kişilerle Olan Kayıtlar</option>
                  {agents
                    .filter((a) => a.id !== selectedAgent.id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ile Geçmişi
                      </option>
                    ))}
                </select>

                {selectedAgentHistory.length === 0 ? (
                  <p className="text-xs text-[#575049] dark:text-slate-400 py-3 text-center border border-dashed border-[#262320]/25 dark:border-slate-700/80 rounded-lg">
                    Seçili filtre için geçmiş görüşme veya olay kaydı bulunmuyor.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                    {selectedAgentHistory.slice(0, 15).map((entry) => (
                      <div
                        key={entry.id}
                        className="p-2.5 bg-[#E6DEC8]/45 dark:bg-[#212634] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#262320] dark:text-[#F4EFE6] truncate">
                            {entry.entityName}
                          </span>
                          <span className="font-mono text-[#575049] dark:text-slate-400 shrink-0 tabular-nums">
                            {entry.simTimeLabel ?? entry.displayTime.split(' ')[1] ?? entry.displayTime}
                          </span>
                        </div>
                        {entry.topic && (
                          <div className="text-[11px] font-semibold text-[#2B6CB0] dark:text-[#6DB3F2]">
                            {entry.topic}
                          </div>
                        )}
                        <p className="text-[11px] text-[#575049] dark:text-slate-300 leading-relaxed">
                          {entry.details}
                        </p>
                        {entry.dialogue && entry.dialogue.length > 0 && (
                          <div className="bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded p-2 space-y-1">
                            {entry.dialogue.map((line, i) => (
                              <p
                                key={i}
                                className="text-[11px] text-[#262320] dark:text-slate-200 leading-snug"
                              >
                                {line}
                              </p>
                            ))}
                          </div>
                        )}
                        {entry.decision && (
                          <div className="text-[11px] font-semibold text-[#1E6B4C] dark:text-[#55C794] bg-[#EAF7F1] dark:bg-[#389E73]/15 border border-[#389E73]/30 rounded px-2 py-1">
                            {entry.decision}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 border-t border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/65 dark:bg-[#212634] flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenInSchema(selectedAgent.id)}
                className="flex-1 px-3 py-2 text-xs font-medium text-[#F4EFE6] dark:text-white bg-[#262320] dark:bg-[#2B6CB0] hover:bg-[#3A3531] dark:hover:bg-[#357AC5] rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Network className="w-3.5 h-3.5" />
                Ağ Şemasında Odakla
              </button>
              {onOpenMemoryTab && (
                <button
                  type="button"
                  onClick={() => onOpenMemoryTab(selectedAgent.id)}
                  className="px-3 py-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#F4EFE6] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8] dark:hover:bg-[#2B3244] rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Brain className="w-3.5 h-3.5" />
                  Hafıza
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-14 h-14 rounded-xl bg-[#E6DEC8] dark:bg-[#212634] flex items-center justify-center mb-3">
              <Users className="w-6 h-6 text-[#575049] dark:text-slate-400" />
            </div>
            <h3 className="text-sm font-semibold text-[#262320] dark:text-[#F4EFE6] mb-1">
              PikselYakalı Seçilmedi
            </h3>
            <p className="text-xs text-[#575049] dark:text-slate-400 leading-relaxed max-w-[230px]">
              Ofis katında çalışan veya Kahve Alanı’na yürüyen herhangi bir piksel karakterin üzerine tıklayın.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
};
