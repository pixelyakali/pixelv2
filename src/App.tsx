import React, { useEffect, useState } from 'react';
import {
  Code2,
  Plus,
  Link2,
  Menu,
  X,
  History,
  Settings,
  MessageSquare,
  Sun,
  Moon,
} from 'lucide-react';
import {
  INITIAL_OFFICE_STATE,
  INITIAL_PERF_HISTORY,
} from './data/initialData';
import {
  Agent,
  HistoryEntry,
  Relationship,
  Team,
} from './types';
import { useSimulation } from './hooks/useSimulation';
import { DEFAULT_START_SIM_MINUTES } from './engine/clock';
import { createMemoryRecord } from './engine/memory';
import { buildSeedMoodForAgent } from './engine/mood';
import {
  appendScoreHistory,
  hydrateRelationship,
  strengthToBaseScore,
} from './engine/relationships';
import {
  ImportValidationResult,
  normalizeAndMigrateOfficeState,
} from './engine/validation';
import { PixelOfficeView, OfficeWalkCommand } from './components/PixelOfficeView';
import { NetworkSchemaView } from './components/NetworkSchemaView';
import { MemoryMoodView } from './components/MemoryMoodView';
import { AnalyticsView } from './components/AnalyticsView';
import { TeamsView } from './components/TeamsView';
import { AgentsView } from './components/AgentsView';
import { TokenOcagiCrest } from './components/PixelSprite';
import {
  AgentModal,
  CodeBlueprintModal,
  LeaderDelegateModal,
  ManagerCommandModal,
  RelationshipModal,
  TeamModal,
} from './components/Modals';
import {
  HistoryModal,
  SettingsModal,
} from './components/HistoryAndSettingsModals';
import {
  generateLeaderDelegationRecord,
  generateManagerInstructionRecord,
} from './utils/visitGenerator';

type ActiveTab =
  | 'office'
  | 'schema'
  | 'memory'
  | 'analytics'
  | 'teams'
  | 'agents';

export default function App() {
  const {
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
    createInitialLogs,
  } = useSimulation();

  const [activeTab, setActiveTab] = useState<ActiveTab>('office');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved = localStorage.getItem('pikselyaka_theme_v1');
      if (saved === 'dark' || saved === 'light') return saved;
      if (document.documentElement.classList.contains('dark')) return 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });
  const isDark = theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('pikselyaka_theme_v1', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme, isDark]);

  const toggleTheme = () =>
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(
    'agent-1'
  );
  const [memoryExploreFocus, setMemoryExploreFocus] = useState<{
    agentAId?: string | null;
    agentBId?: string | null;
  }>({});

  // Modal & Global History/Settings drawer states
  const [teamModal, setTeamModal] = useState<{
    open: boolean;
    editing?: Team | null;
  }>({ open: false });

  const [agentModal, setAgentModal] = useState<{
    open: boolean;
    editing?: Agent | null;
    defaultTeamId?: string;
  }>({ open: false });

  const [relModal, setRelModal] = useState<{
    open: boolean;
    editing?: Relationship | null;
    defaultSourceId?: string;
    defaultTargetId?: string;
  }>({ open: false });

  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [deleteTeamConfirm, setDeleteTeamConfirm] = useState<Team | null>(null);
  const [dialogueModalEntry, setDialogueModalEntry] =
    useState<HistoryEntry | null>(null);
  const [managerCommandModal, setManagerCommandModal] = useState<{
    open: boolean;
    defaultTargetId?: string;
  }>({ open: false });
  const [leaderDelegateTeamId, setLeaderDelegateTeamId] = useState<string | null>(
    null
  );
  const [pendingWalkCommand, setPendingWalkCommand] =
    useState<OfficeWalkCommand | null>(null);

  // Esc accessibility for inline App modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (dialogueModalEntry) {
        setDialogueModalEntry(null);
      } else if (deleteTeamConfirm) {
        setDeleteTeamConfirm(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialogueModalEntry, deleteTeamConfirm]);

  const { teams, agents, relationships } = officeState;

  /* -------------------- TEAM HANDLERS -------------------- */
  const handleSaveTeam = (data: Omit<Team, 'id'>, existingId?: string) => {
    if (existingId) {
      setOfficeState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === existingId ? { ...t, ...data } : t
        ),
      }));
      appendHistory(
        'change',
        'Takım Güncellendi',
        data.name,
        data.description || 'Takım bilgileri düzenlendi.',
        data.codePrefix
      );
    } else {
      const newTeam: Team = {
        id: `team-${Date.now()}`,
        ...data,
      };
      setOfficeState((prev) => ({
        ...prev,
        teams: [...prev.teams, newTeam],
      }));
      appendHistory(
        'change',
        'Takım Oluşturuldu',
        newTeam.name,
        newTeam.description || 'Yeni takım odası oluşturuldu.',
        newTeam.codePrefix
      );
    }
    setTeamModal({ open: false });
  };

  const handleRequestDeleteTeam = (teamId: string) => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) return;
    const hasMembers = agents.some((a) => a.teamId === teamId);
    if (hasMembers) {
      setDeleteTeamConfirm(team);
      return;
    }
    setOfficeState((prev) => ({
      ...prev,
      teams: prev.teams.filter((t) => t.id !== teamId),
    }));
    appendHistory(
      'change',
      'Takım Silindi',
      team.name,
      'Boş takım odası kaldırıldı.',
      team.codePrefix
    );
  };

  const confirmDeleteTeam = (reassignTeamId?: string) => {
    if (!deleteTeamConfirm) return;
    const deletingId = deleteTeamConfirm.id;
    const deletingName = deleteTeamConfirm.name;
    const deletingCode = deleteTeamConfirm.codePrefix;

    setOfficeState((prev) => {
      if (reassignTeamId) {
        return {
          ...prev,
          teams: prev.teams.filter((t) => t.id !== deletingId),
          agents: prev.agents.map((a) =>
            a.teamId === deletingId ? { ...a, teamId: reassignTeamId } : a
          ),
        };
      }
      const removedAgentIds = new Set(
        prev.agents.filter((a) => a.teamId === deletingId).map((a) => a.id)
      );
      return {
        ...prev,
        teams: prev.teams.filter((t) => t.id !== deletingId),
        agents: prev.agents.filter((a) => a.teamId !== deletingId),
        relationships: prev.relationships.filter(
          (r) =>
            !removedAgentIds.has(r.sourceId) && !removedAgentIds.has(r.targetId)
        ),
      };
    });

    appendHistory(
      'change',
      'Takım Silindi',
      deletingName,
      reassignTeamId
        ? 'Üyeler diğer takıma aktarılarak takım silindi.'
        : 'Takım ve tüm üyeleri silindi.',
      deletingCode
    );
    setDeleteTeamConfirm(null);
  };

  /* -------------------- AGENT HANDLERS -------------------- */
  const handleSaveAgent = (
    data: Omit<Agent, 'id' | 'graphPos' | 'metrics'> & {
      graphPos?: { x: number; y: number };
    },
    existingId?: string
  ) => {
    const teamName = teams.find((t) => t.id === data.teamId)?.name ?? 'Takımsız';
    const nextTier = data.hierarchyTier ?? 'member';

    if (existingId) {
      setOfficeState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => {
          if (a.id === existingId) return { ...a, ...data, hierarchyTier: nextTier };
          if (nextTier === 'manager' && a.hierarchyTier === 'manager') {
            return { ...a, hierarchyTier: 'member' };
          }
          if (
            nextTier === 'lead' &&
            a.teamId === data.teamId &&
            a.hierarchyTier === 'lead'
          ) {
            return { ...a, hierarchyTier: 'member' };
          }
          return a;
        }),
      }));
      appendHistory(
        'change',
        'Ajan Güncellendi',
        data.name,
        `${teamName} · ${data.role} · "${data.task}"`,
        data.agentCode,
        undefined,
        { participantIds: [existingId] }
      );
    } else {
      const count = agents.length;
      const col = count % 4;
      const row = Math.floor(count / 4);
      const baseAgent: Agent = {
        id: `agent-${Date.now()}`,
        ...data,
        hierarchyTier: nextTier,
        graphPos: data.graphPos ?? {
          x: 240 + col * 220,
          y: 180 + row * 150,
        },
        metrics: {
          completedTasks: 12,
          activeTasks: 2,
          successRate: 97.5,
          avgResponseMs: 140,
        },
      };
      const moodBundle = buildSeedMoodForAgent(baseAgent, count, simMinutes);
      const welcomeMem = createMemoryRecord({
        simMinutes,
        type: 'gorev_tamamlama',
        relatedAgentIds: [],
        summary: `${teamName} takımına ${baseAgent.role} olarak katıldı.`,
        outcome: 'olumlu',
        tone: 'is_birlikci',
        impactScore: 3,
      });

      const newAgent: Agent = {
        ...baseAgent,
        ...moodBundle,
        memories: [welcomeMem],
      };

      setOfficeState((prev) => ({
        ...prev,
        agents: [
          ...prev.agents.map((a) => {
            if (nextTier === 'manager' && a.hierarchyTier === 'manager') {
              return { ...a, hierarchyTier: 'member' as const };
            }
            if (
              nextTier === 'lead' &&
              a.teamId === data.teamId &&
              a.hierarchyTier === 'lead'
            ) {
              return { ...a, hierarchyTier: 'member' as const };
            }
            return a;
          }),
          newAgent,
        ],
      }));
      setSelectedAgentId(newAgent.id);
      appendHistory(
        'change',
        'Ajan Oluşturuldu',
        newAgent.name,
        `${teamName} takımına ${newAgent.role} olarak eklendi.`,
        newAgent.agentCode,
        undefined,
        { participantIds: [newAgent.id] }
      );
    }
    setAgentModal({ open: false });
  };

  /* -------------------- HIERARCHY & COMMAND HANDLERS -------------------- */
  const handlePromoteTeamLead = (teamId: string, agentId: string) => {
    const team = teams.find((t) => t.id === teamId);
    const chosen = agents.find((a) => a.id === agentId);
    if (!chosen) return;

    setOfficeState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => {
        if (a.id === agentId) {
          return { ...a, hierarchyTier: 'lead', role: 'Takım Lideri' };
        }
        if (a.teamId === teamId && a.hierarchyTier === 'lead') {
          return {
            ...a,
            hierarchyTier: 'member',
            role:
              a.role === 'Vardiya Şefi (Takım Lideri)' || a.role === 'Takım Lideri'
                ? 'Sistem Geliştiricisi'
                : a.role,
          };
        }
        return a;
      }),
    }));

    appendHistory(
      'change',
      'Takım Lideri Atandı',
      chosen.name,
      `${team?.name ?? 'Oda'} için görev dağıtan Takım Lideri olarak atandı.`,
      chosen.agentCode,
      undefined,
      { participantIds: [chosen.id] }
    );
  };

  const handleSendManagerCommand = (
    targetAgentId: string | 'all_leads',
    instruction: string,
    updateTask: boolean,
    pressured = false
  ) => {
    const manager = agents.find((a) => a.hierarchyTier === 'manager');
    if (!manager) return;

    const targets =
      targetAgentId === 'all_leads'
        ? agents.filter((a) => a.hierarchyTier === 'lead')
        : agents.filter((a) => a.id === targetAgentId);

    if (targets.length === 0) return;
    const targetIdSet = new Set(targets.map((t) => t.id));

    setOfficeState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) =>
        targetIdSet.has(a.id)
          ? {
              ...a,
              lastDirective: instruction,
              task: updateTask ? instruction : a.task,
            }
          : a
      ),
    }));

    targets.forEach((target) => {
      const rec = generateManagerInstructionRecord(
        manager,
        target,
        instruction,
        updateTask,
        pressured
      );
      handleRecordVisit(rec);
    });

    const primaryTarget = targets[0];
    setActivePulseAgentIds([manager.id, ...targets.map((t) => t.id)]);
    setPendingWalkCommand({
      id: `walk-mgr-${Date.now()}`,
      actorId: manager.id,
      targetAgentId: primaryTarget.id,
      walkBubble: pressured
        ? `${primaryTarget.name.split(' ')[0]}'a acil talimat`
        : `${primaryTarget.name.split(' ')[0]}'a talimat`,
      interactBubble:
        instruction.length > 34 ? `${instruction.slice(0, 34)}…` : instruction,
    });
  };

  const handleDelegateTeamTasks = (
    teamId: string,
    leaderId: string,
    assignments: Array<{ agentId: string; task: string }>,
    note: string
  ) => {
    const team = teams.find((t) => t.id === teamId);
    const leader = agents.find((a) => a.id === leaderId);
    if (!team || !leader || assignments.length === 0) return;

    const taskByAgent = new Map(assignments.map((a) => [a.agentId, a.task]));
    setOfficeState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => {
        const nextTask = taskByAgent.get(a.id);
        return nextTask ? { ...a, task: nextTask } : a;
      }),
    }));

    const resolvedAssignments = assignments
      .map((item) => {
        const member = agents.find((a) => a.id === item.agentId);
        return member ? { agent: member, task: item.task } : null;
      })
      .filter(Boolean) as Array<{ agent: Agent; task: string }>;

    if (resolvedAssignments.length > 0) {
      const rec = generateLeaderDelegationRecord(
        leader,
        team,
        resolvedAssignments,
        note
      );
      handleRecordVisit(rec);

      const firstMember = resolvedAssignments[0].agent;
      setActivePulseAgentIds([
        leader.id,
        ...resolvedAssignments.map((r) => r.agent.id),
      ]);
      setPendingWalkCommand({
        id: `walk-lead-${Date.now()}`,
        actorId: leader.id,
        targetAgentId: firstMember.id,
        walkBubble: 'Ekibe görev dağıtıyor',
        interactBubble: `${resolvedAssignments.length} üyeye görev verildi`,
      });
    }
  };

  const handleDeleteAgent = (agentId: string) => {
    const target = agents.find((a) => a.id === agentId);
    setOfficeState((prev) => ({
      ...prev,
      agents: prev.agents.filter((a) => a.id !== agentId),
      relationships: prev.relationships.filter(
        (r) => r.sourceId !== agentId && r.targetId !== agentId
      ),
    }));
    if (selectedAgentId === agentId) {
      setSelectedAgentId(null);
    }
    if (target) {
      appendHistory(
        'change',
        'Ajan Silindi',
        target.name,
        `${target.role} kaydı ve bağlantıları kaldırıldı.`,
        target.agentCode
      );
    }
  };

  const handleUpdateAgentPos = (
    agentId: string,
    pos: { x: number; y: number }
  ) => {
    setOfficeState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) =>
        a.id === agentId ? { ...a, graphPos: pos } : a
      ),
    }));
  };

  const handleAutoLayout = () => {
    setOfficeState((prev) => {
      const updatedPositions = new Map<string, { x: number; y: number }>();
      const manager = prev.agents.find((a) => a.hierarchyTier === 'manager');
      if (manager) {
        updatedPositions.set(manager.id, { x: 560, y: 50 });
      }

      const operationalTeams = prev.teams.filter(
        (t) => !t.isExecutive && t.id !== manager?.teamId
      );
      const teamGroups = operationalTeams.map((team) => ({
        team,
        members: prev.agents
          .filter((a) => a.teamId === team.id && a.id !== manager?.id)
          .sort((a, b) =>
            a.hierarchyTier === 'lead' ? -1 : b.hierarchyTier === 'lead' ? 1 : 0
          ),
      }));

      const cols = Math.max(1, Math.min(2, teamGroups.length));

      teamGroups.forEach((group, gIdx) => {
        const blockCol = gIdx % cols;
        const blockRow = Math.floor(gIdx / cols);
        const originX = 140 + blockCol * 520;
        const originY = (manager ? 190 : 120) + blockRow * 320;

        group.members.forEach((member, mIdx) => {
          const mCol = mIdx % 2;
          const mRow = Math.floor(mIdx / 2);
          updatedPositions.set(member.id, {
            x: originX + mCol * 210,
            y: originY + mRow * 125,
          });
        });
      });

      return {
        ...prev,
        agents: prev.agents.map((a) => ({
          ...a,
          graphPos: updatedPositions.get(a.id) ?? a.graphPos,
        })),
      };
    });
  };

  /* -------------------- RELATIONSHIP HANDLERS -------------------- */
  const handleSaveRelationship = (
    data: Omit<Relationship, 'id'>,
    existingId?: string
  ) => {
    const src = agents.find((a) => a.id === data.sourceId);
    const tgt = agents.find((a) => a.id === data.targetId);
    const pairLabel = `${src?.name ?? '?'} ↔ ${tgt?.name ?? '?'}`;
    const nextScore = strengthToBaseScore(data.strength);

    if (existingId) {
      setOfficeState((prev) => ({
        ...prev,
        relationships: prev.relationships.map((r) =>
          r.id === existingId
            ? {
                ...r,
                ...data,
                status: 'active',
                score: nextScore,
                lastInteractionSimMinutes: Math.round(simMinutes),
                scoreHistory: appendScoreHistory(
                  r.scoreHistory,
                  nextScore,
                  simMinutes,
                  'Manuel düzenleme'
                ),
              }
            : r
        ),
      }));
      appendHistory(
        'change',
        'Bağlantı Güncellendi',
        pairLabel,
        `${data.type} · Güç ${data.strength}/5 (Skor ${nextScore})`,
        data.connectionCode,
        undefined,
        { participantIds: [data.sourceId, data.targetId] }
      );
    } else {
      const newRel = hydrateRelationship(
        {
          id: `rel-${Date.now()}`,
          ...data,
          initialStrength: data.strength,
          score: nextScore,
          status: 'active',
        },
        simMinutes
      );
      setOfficeState((prev) => ({
        ...prev,
        relationships: [...prev.relationships, newRel],
      }));
      appendHistory(
        'change',
        'Bağlantı Kuruldu',
        pairLabel,
        `${data.type} · Güç ${data.strength}/5 (Skor ${nextScore})`,
        data.connectionCode,
        undefined,
        { participantIds: [data.sourceId, data.targetId] }
      );
    }
    setRelModal({ open: false });
  };

  const handleDeleteRelationship = (relId: string) => {
    const rel = relationships.find((r) => r.id === relId);
    setOfficeState((prev) => ({
      ...prev,
      relationships: prev.relationships.filter((r) => r.id !== relId),
    }));
    if (rel) {
      const src = agents.find((a) => a.id === rel.sourceId);
      const tgt = agents.find((a) => a.id === rel.targetId);
      appendHistory(
        'change',
        'Bağlantı Silindi',
        `${src?.name ?? '?'} ↔ ${tgt?.name ?? '?'}`,
        `${rel.type} bağlantısı kaldırıldı.`,
        rel.connectionCode
      );
    }
  };

  const handleQuickUpdateStrength = (
    relId: string,
    strength: 1 | 2 | 3 | 4 | 5
  ) => {
    const rel = relationships.find((r) => r.id === relId);
    const nextScore = strengthToBaseScore(strength);
    setOfficeState((prev) => ({
      ...prev,
      relationships: prev.relationships.map((r) =>
        r.id === relId
          ? {
              ...r,
              strength,
              score: nextScore,
              scoreHistory: appendScoreHistory(
                r.scoreHistory,
                nextScore,
                simMinutes,
                `Manuel güç ayarı (${strength}/5)`
              ),
            }
          : r
      ),
    }));
    if (rel) {
      const src = agents.find((a) => a.id === rel.sourceId);
      const tgt = agents.find((a) => a.id === rel.targetId);
      appendHistory(
        'change',
        'Bağlantı Gücü Değişti',
        `${src?.name ?? '?'} ↔ ${tgt?.name ?? '?'}`,
        `İlişki gücü ${strength}/5 (Skor ${nextScore}/100) olarak güncellendi.`,
        rel.connectionCode,
        undefined,
        { participantIds: [rel.sourceId, rel.targetId] }
      );
    }
  };

  const handleOpenInSchema = (agentId: string) => {
    setSelectedAgentId(agentId);
    setActiveTab('schema');
  };

  const handleOpenMemoryExplore = (agentAId: string, agentBId?: string) => {
    setSelectedAgentId(agentAId);
    setMemoryExploreFocus({ agentAId, agentBId: agentBId ?? null });
    setActiveTab('memory');
  };

  const handleResetDefault = () => {
    const fresh = normalizeAndMigrateOfficeState(
      INITIAL_OFFICE_STATE,
      DEFAULT_START_SIM_MINUTES
    );
    setSimMinutes(DEFAULT_START_SIM_MINUTES);
    setOfficeState(fresh);
    setSelectedAgentId('agent-1');
    setPerfHistory(INITIAL_PERF_HISTORY);
    setSimLogs(createInitialLogs(fresh));
    appendHistory(
      'change',
      'Veriler Sıfırlandı',
      'PikselYaka',
      'Vardiya düzeni varsayılan örnek verilere döndürüldü.'
    );
  };

  const handleImportBackup = (result: ImportValidationResult) => {
    if (!result.ok || !result.officeState) return;
    if (typeof result.simMinutes === 'number') {
      setSimMinutes(result.simMinutes);
    }
    setOfficeState(result.officeState);
    if (result.history) {
      setHistoryLogs(result.history);
    }
    if (result.settings) {
      setSettings(result.settings);
      setSimSpeed(result.settings.defaultSimSpeed);
    }
    setSelectedAgentId(result.officeState.agents[0]?.id ?? null);
    appendHistory(
      'change',
      'Yedek Yüklendi',
      'PikselYaka',
      `${result.officeState.teams.length} oda ve ${result.officeState.agents.length} PikselYakalı doğrulama sonrası içe aktarıldı.`
    );
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'office', label: 'Ofis Katı' },
    { id: 'schema', label: 'Ağ Şeması' },
    { id: 'teams', label: 'Ekipler & Odalar' },
    { id: 'agents', label: 'PikselYakalılar' },
    { id: 'memory', label: 'Hafıza & Ruh Hali' },
    { id: 'analytics', label: 'Terleme Analizi' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4EFE6] text-[#262320] dark:bg-[#0F1218] dark:text-[#F4EFE6] transition-colors">
      {/* Top Bar Contract: 3 zones (Wordmark — Nav Links — 1 Primary Action) */}
      <header className="bg-[#E6DEC8] dark:bg-[#141822] border-b border-[#262320]/20 dark:border-slate-700/70 sticky top-0 z-30 w-full">
        <div className="w-full px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-6">
          {/* Zone 1: Brand wordmark + mobile menu button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-1.5 -ml-1 text-[#575049] dark:text-slate-300 hover:text-[#262320] dark:hover:text-white hover:bg-[#FAF7F0]/60 dark:hover:bg-[#212634] rounded-lg"
              aria-label="Menüyü Aç/Kapat"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('office');
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-2 text-lg font-display font-bold tracking-tight text-[#262320] dark:text-[#F4EFE6] whitespace-nowrap shrink-0 text-left"
            >
              <TokenOcagiCrest size={22} />
              <span>PikselYaka</span>
            </button>
          </div>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-4 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-[#262320] dark:border-[#6DB3F2] text-[#262320] dark:text-white'
                    : 'border-transparent text-[#575049] dark:text-slate-400 hover:text-[#262320] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setAgentModal({ open: true })}
              className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2B6CB0] hover:bg-[#235994] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Yeni PikselYaka İşe Al (Sıfır Yan Hak)</span>
              <span className="sm:hidden">Yeni PikselYaka</span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#262320]/15 dark:border-slate-700/70 bg-[#FAF7F0] dark:bg-[#181C26] px-4 py-2 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === item.id
                    ? 'bg-[#262320] dark:bg-[#2B6CB0] text-white'
                    : 'text-[#262320] dark:text-[#F4EFE6] hover:bg-[#E6DEC8]/60 dark:hover:bg-[#212634]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full px-3 sm:px-6 py-4 flex flex-col gap-4">
        {/* Persistent Contextual Workspace Strip — accessible on every screen */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#575049] dark:text-slate-300">
            <span className="font-display font-bold text-[#262320] dark:text-[#F4EFE6]">
              {activeTab === 'office' && 'Ofis Katı · Canlı Mesai'}
              {activeTab === 'schema' && 'Ağ Şeması · Hiyerarşi & Bağlantılar'}
              {activeTab === 'memory' && 'Hafıza & Ruh Hali Defteri'}
              {activeTab === 'analytics' && 'Terleme Analizi · Token & Efor'}
              {activeTab === 'teams' && 'Ekipler & Odalar'}
              {activeTab === 'agents' && 'PikselYakalı Kadrosu'}
            </span>
            <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
            <span className="hidden lg:inline text-[#575049] dark:text-slate-300">
              Token Ocağı ve Dijital Emek Ofisi
            </span>
            <span aria-hidden="true" className="hidden lg:inline text-[#262320]/25 dark:text-slate-600">·</span>
            <span className="hidden 2xl:inline italic text-[#575049] dark:text-slate-400">
              “Mavi yaka bitti, beyaz yaka yoruldu; şimdi sıra 7/24 token çapalayan piksel yakalılarda.”
            </span>
            <span aria-hidden="true" className="hidden 2xl:inline text-[#262320]/25 dark:text-slate-600">·</span>
            <span className="font-semibold text-[#6B5CA5] dark:text-[#B4A7E8]">
              Rol: Ofis Yöneticisi
            </span>
            <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
            <span className="tabular-nums font-mono text-xs">{teams.length} Oda</span>
            <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
            <span className="tabular-nums font-mono text-xs">{agents.length} PikselYakalı</span>
            <span aria-hidden="true" className="text-[#262320]/25 dark:text-slate-600">·</span>
            <span className="tabular-nums font-mono text-xs">{relationships.length} Bağlantı</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTeamModal({ open: true })}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Oda Aç
            </button>
            <button
              type="button"
              onClick={() => setRelModal({ open: true })}
              disabled={agents.length < 2}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5" />
              Bağlantı Kur
            </button>
            <button
              type="button"
              onClick={() => setCodeModalOpen(true)}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Code2 className="w-3.5 h-3.5" />
              Kod Haritası
            </button>
            <button
              type="button"
              onClick={() => setHistoryModalOpen(true)}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 tabular-nums"
            >
              <History className="w-3.5 h-3.5" />
              Geçmiş Veriler ({historyLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Settings className="w-3.5 h-3.5" />
              Ayarlar
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Aydınlık Moda Geç' : 'Karanlık Moda Geç'}
              title={isDark ? 'Aydınlık Moda Geç' : 'Karanlık Moda Geç'}
              className="px-3 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 hover:bg-[#E6DEC8]/70 dark:hover:bg-[#212634] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#F0BA52]" />
                  <span>Gündüz</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#2B6CB0]" />
                  <span>Karanlık</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Active View */}
        <div className="flex-1 flex flex-col">
          {activeTab === 'office' && (
            <PixelOfficeView
              teams={teams}
              agents={agents}
              relationships={relationships}
              historyLogs={historyLogs}
              selectedAgentId={selectedAgentId}
              onSelectAgent={setSelectedAgentId}
              onOpenInSchema={handleOpenInSchema}
              onOpenMemoryTab={(agentId) => handleOpenMemoryExplore(agentId)}
              onEditAgent={(agent) =>
                setAgentModal({ open: true, editing: agent })
              }
              onAddAgentToTeam={(teamId) =>
                setAgentModal({ open: true, defaultTeamId: teamId })
              }
              onAddTeam={() => setTeamModal({ open: true })}
              onAddRelationship={(sourceId) =>
                setRelModal({ open: true, defaultSourceId: sourceId })
              }
              onOpenManagerCommand={(targetAgentId) =>
                setManagerCommandModal({ open: true, defaultTargetId: targetAgentId })
              }
              onOpenLeaderDelegate={(teamId) => setLeaderDelegateTeamId(teamId)}
              pendingWalkCommand={pendingWalkCommand}
              simLogs={simLogs}
              simRunning={simRunning}
              simSpeed={simSpeed}
              simMinutes={simMinutes}
              dayCycleEnabled={settings.dayCycleEnabled}
              tensionFrequency={settings.tensionFrequency}
              reducedMotion={settings.reducedMotionOverride}
              onSetSimTimeHour={setSimTimeHour}
              activePulseAgentIds={activePulseAgentIds}
              onToggleSimRunning={() => setSimRunning((r) => !r)}
              onToggleSimSpeed={() => setSimSpeed((s) => (s === 1 ? 2 : 1))}
              onTriggerSimOnce={triggerSimulationEvent}
              onClearSimLogs={() => setSimLogs([])}
              onOpenHistory={() => setHistoryModalOpen(true)}
              onRecordVisit={handleRecordVisit}
              isDark={isDark}
            />
          )}

          {activeTab === 'schema' && (
            <NetworkSchemaView
              teams={teams}
              agents={agents}
              relationships={relationships}
              historyLogs={historyLogs}
              selectedAgentId={selectedAgentId}
              onSelectAgent={setSelectedAgentId}
              onUpdateAgentPos={handleUpdateAgentPos}
              onAutoLayout={handleAutoLayout}
              onEditAgent={(agent) =>
                setAgentModal({ open: true, editing: agent })
              }
              onAddRelationship={(sourceId, targetId) =>
                setRelModal({
                  open: true,
                  defaultSourceId: sourceId,
                  defaultTargetId: targetId,
                })
              }
              onEditRelationship={(rel) =>
                setRelModal({ open: true, editing: rel })
              }
              onDeleteRelationship={handleDeleteRelationship}
              onQuickUpdateStrength={handleQuickUpdateStrength}
              onApproveSuggestedRel={approveSuggestedRelationship}
              onDismissSuggestedRel={dismissSuggestedRelationship}
              onOpenManagerCommand={(targetAgentId) =>
                setManagerCommandModal({ open: true, defaultTargetId: targetAgentId })
              }
              onOpenLeaderDelegate={(teamId) => setLeaderDelegateTeamId(teamId)}
              onOpenMemoryExplore={handleOpenMemoryExplore}
              isDark={isDark}
            />
          )}

          {activeTab === 'memory' && (
            <MemoryMoodView
              teams={teams}
              agents={agents}
              relationships={relationships}
              historyLogs={historyLogs}
              simMinutes={simMinutes}
              initialAgentId={memoryExploreFocus.agentAId}
              initialPeerId={memoryExploreFocus.agentBId}
              onSelectAgentInOffice={(agentId) => {
                setSelectedAgentId(agentId);
                setActiveTab('office');
              }}
              onOpenHistoryEntry={(entry) => setDialogueModalEntry(entry)}
              onApproveSuggestedRel={approveSuggestedRelationship}
              onDismissSuggestedRel={dismissSuggestedRelationship}
              isDark={isDark}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              teams={teams}
              agents={agents}
              relationships={relationships}
              perfHistory={perfHistory}
              totalSimEvents={totalSimEvents}
              onSelectAgentInOffice={(agentId) => {
                setSelectedAgentId(agentId);
                setActiveTab('office');
              }}
              isDark={isDark}
            />
          )}

          {activeTab === 'teams' && (
            <TeamsView
              teams={teams}
              agents={agents}
              historyLogs={historyLogs}
              onAddTeam={() => setTeamModal({ open: true })}
              onEditTeam={(team) => setTeamModal({ open: true, editing: team })}
              onDeleteTeam={handleRequestDeleteTeam}
              onAddAgentToTeam={(teamId) =>
                setAgentModal({ open: true, defaultTeamId: teamId })
              }
              onSelectAgent={(agentId) => {
                setSelectedAgentId(agentId);
                setActiveTab('office');
              }}
              onOpenManagerCommand={(targetAgentId) =>
                setManagerCommandModal({ open: true, defaultTargetId: targetAgentId })
              }
              onOpenLeaderDelegate={(teamId) => setLeaderDelegateTeamId(teamId)}
              onPromoteTeamLead={handlePromoteTeamLead}
            />
          )}

          {activeTab === 'agents' && (
            <AgentsView
              teams={teams}
              agents={agents}
              relationships={relationships}
              onAddAgent={() => setAgentModal({ open: true })}
              onEditAgent={(agent) =>
                setAgentModal({ open: true, editing: agent })
              }
              onDeleteAgent={handleDeleteAgent}
              onOpenInSchema={handleOpenInSchema}
              onOpenManagerCommand={(targetAgentId) =>
                setManagerCommandModal({ open: true, defaultTargetId: targetAgentId })
              }
              onOpenLeaderDelegate={(teamId) => setLeaderDelegateTeamId(teamId)}
            />
          )}
        </div>
      </main>

      {/* Modals */}
      {teamModal.open && (
        <TeamModal
          initial={teamModal.editing}
          onClose={() => setTeamModal({ open: false })}
          onSave={handleSaveTeam}
        />
      )}

      {agentModal.open && (
        <AgentModal
          teams={teams}
          agents={agents}
          initial={agentModal.editing}
          defaultTeamId={agentModal.defaultTeamId}
          onClose={() => setAgentModal({ open: false })}
          onSave={handleSaveAgent}
        />
      )}

      {relModal.open && (
        <RelationshipModal
          agents={agents}
          initial={relModal.editing}
          defaultSourceId={relModal.defaultSourceId}
          defaultTargetId={relModal.defaultTargetId}
          onClose={() => setRelModal({ open: false })}
          onSave={handleSaveRelationship}
        />
      )}

      {codeModalOpen && (
        <CodeBlueprintModal
          officeState={officeState}
          onClose={() => setCodeModalOpen(false)}
          onResetDefault={handleResetDefault}
        />
      )}

      {historyModalOpen && (
        <HistoryModal
          history={historyLogs}
          agents={agents}
          onClose={() => setHistoryModalOpen(false)}
          onClearHistory={() => setHistoryLogs([])}
        />
      )}

      {managerCommandModal.open &&
        (() => {
          const mgr = agents.find((a) => a.hierarchyTier === 'manager');
          if (!mgr) return null;
          return (
            <ManagerCommandModal
              manager={mgr}
              agents={agents}
              teams={teams}
              defaultTargetId={managerCommandModal.defaultTargetId}
              onClose={() => setManagerCommandModal({ open: false })}
              onSendCommand={handleSendManagerCommand}
            />
          );
        })()}

      {leaderDelegateTeamId &&
        (() => {
          const team = teams.find((t) => t.id === leaderDelegateTeamId);
          if (!team) return null;
          const teamAgents = agents.filter((a) => a.teamId === team.id);
          const leader =
            teamAgents.find((a) => a.hierarchyTier === 'lead') ?? teamAgents[0];
          if (!leader) return null;
          const members = teamAgents.filter((a) => a.id !== leader.id);
          return (
            <LeaderDelegateModal
              team={team}
              leader={leader}
              members={members}
              onClose={() => setLeaderDelegateTeamId(null)}
              onDelegate={handleDelegateTeamTasks}
            />
          );
        })()}

      {settingsModalOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={(next) => {
            setSettings(next);
            setSimSpeed(next.defaultSimSpeed);
          }}
          theme={theme}
          onToggleTheme={toggleTheme}
          history={historyLogs}
          agents={agents}
          simMinutes={simMinutes}
          onClearHistory={() => setHistoryLogs([])}
          onOpenFullHistory={() => setHistoryModalOpen(true)}
          officeState={officeState}
          onImportBackup={handleImportBackup}
          onResetMemoryAndMood={resetMemoryAndMoodData}
          onResetDefault={handleResetDefault}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {/* Dialogue & Decision Detail Modal (linked from Memory & Mood Explorer) */}
      {dialogueModalEntry && (
        <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#262320]/15 dark:border-slate-700/70 bg-[#E6DEC8]/45 dark:bg-[#212634] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-[#2B6CB0] dark:text-[#6DB3F2] shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-[#262320] dark:text-[#F4EFE6] truncate">
                  {dialogueModalEntry.topic || dialogueModalEntry.action}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDialogueModalEntry(null)}
                aria-label="Kapat"
                className="p-1 text-[#575049] dark:text-slate-400 hover:text-[#262320] dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#575049] dark:text-slate-400">
                <span className="font-semibold text-[#262320] dark:text-[#F4EFE6]">
                  {dialogueModalEntry.entityName}
                </span>
                {dialogueModalEntry.simTimeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#D99B26] dark:text-[#F0BA52] font-semibold tabular-nums">
                      {dialogueModalEntry.simTimeLabel}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {dialogueModalEntry.displayTime}
                </span>
              </div>

              <p className="text-[#575049] dark:text-slate-300 leading-relaxed">
                {dialogueModalEntry.details}
              </p>

              {dialogueModalEntry.dialogue &&
                dialogueModalEntry.dialogue.length > 0 && (
                  <div className="bg-[#F4EFE6] dark:bg-[#12161F] border border-[#262320]/15 dark:border-slate-700/70 rounded-lg p-3 space-y-1.5">
                    {dialogueModalEntry.dialogue.map((line, i) => (
                      <p key={i} className="text-[#262320] dark:text-[#F4EFE6] leading-relaxed">
                        {line}
                      </p>
                    ))}
                  </div>
                )}

              {dialogueModalEntry.decision && (
                <div className="font-semibold text-[#246A4D] dark:text-[#55C794] bg-[#389E73]/12 border border-[#389E73]/30 rounded-lg p-3">
                  {dialogueModalEntry.decision}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setDialogueModalEntry(null)}
                  className="px-4 py-1.5 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8] dark:bg-[#212634] hover:bg-[#DBD0B5] dark:hover:bg-[#2B3244] rounded-lg"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Safe Delete Team Confirmation */}
      {deleteTeamConfirm && (
        <div className="fixed inset-0 z-50 bg-[#161922]/60 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-[#FAF7F0] dark:bg-[#181C26] border border-[#262320]/20 dark:border-slate-700/80 rounded-xl w-full max-w-md p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#262320] dark:text-[#F4EFE6]">
              Odayı Kapat: {deleteTeamConfirm.name}
            </h3>
            <p className="text-sm text-[#575049] dark:text-slate-300">
              Bu odada halen çalışan PikselYakalılar bulunuyor. Odayı kapatırken kadroyu başka bir odaya aktarabilir veya kadroyla birlikte silebilirsiniz.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTeamConfirm(null)}
                className="px-3 py-2 text-xs font-medium text-[#575049] dark:text-slate-300 hover:bg-[#E6DEC8] dark:hover:bg-[#212634] rounded-lg"
              >
                İptal
              </button>
              {teams.filter((t) => t.id !== deleteTeamConfirm.id).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const fallback = teams.find(
                      (t) => t.id !== deleteTeamConfirm.id
                    );
                    if (fallback) confirmDeleteTeam(fallback.id);
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#262320] dark:text-[#F4EFE6] bg-[#E6DEC8] dark:bg-[#212634] hover:bg-[#DBD0B5] dark:hover:bg-[#2B3244] rounded-lg"
                >
                  PikselYakalıları İlk Odaya Taşı ve Sil
                </button>
              )}
              <button
                type="button"
                onClick={() => confirmDeleteTeam()}
                className="px-3 py-2 text-xs font-medium text-white bg-[#D64545] hover:opacity-90 rounded-lg"
              >
                Üyelerle Birlikte Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
