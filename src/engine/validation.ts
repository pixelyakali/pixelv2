import {
  Agent,
  AppSettings,
  HistoryEntry,
  OfficeState,
  Relationship,
  Team,
} from '../types';
import { DEFAULT_SETTINGS, INITIAL_OFFICE_STATE } from '../data/initialData';
import { DEFAULT_START_SIM_MINUTES } from './clock';
import { buildSeedMemoriesForAgent } from './memory';
import { buildSeedMoodForAgent } from './mood';
import { hydrateRelationship } from './relationships';

export interface BackupPayloadV2 {
  version?: number;
  exportedAt?: string;
  officeState: OfficeState;
  history?: HistoryEntry[];
  settings?: Partial<AppSettings>;
  simMinutes?: number;
}

export interface ImportValidationResult {
  ok: boolean;
  officeState?: OfficeState;
  history?: HistoryEntry[];
  settings?: AppSettings;
  simMinutes?: number;
  errors: string[];
  warnings: string[];
}

function inferHierarchyTier(agent: Agent): 'manager' | 'lead' | 'member' {
  if (agent.hierarchyTier) return agent.hierarchyTier;
  const r = (agent.role ?? '').toLowerCase();
  if (r.includes('kahya') || r.includes('manager') || r.includes('yönetici')) {
    return 'manager';
  }
  if (r.includes('şef') || r.includes('lider')) return 'lead';
  return 'member';
}

const SEED_TEAM_MAP = new Map(
  INITIAL_OFFICE_STATE.teams.map((t) => [t.id, t])
);

const KNOWN_LEGACY_TEAM_NAMES: Record<string, string[]> = {
  'team-mgmt': ['Yönetim Ofisi', 'Kahya Masası'],
  'team-core': ['Çekirdek Koordinasyon', 'Prompt Ocağı'],
  'team-data': ['Veri İşleme', 'Angarya Timi'],
  'team-design': ['Piksel Tasarım', 'Piksel Atölyesi'],
  'team-sec': ['Güvenlik & Denetim', 'Hata Ayıklama Reviri'],
};

const LEGACY_ROLE_MAP: Record<string, string> = {
  'Kahya (Prompt Ağası)': 'Ofis Yöneticisi',
  'Ofis Yöneticisi (Manager)': 'Ofis Yöneticisi',
  'Vardiya Şefi (Takım Lideri)': 'Takım Lideri',
  'Vardiya Şefi': 'Takım Lideri',
  'Prompt Demircisi': 'Sistem Geliştiricisi',
  'Token Çapalayan': 'Otomasyon Uzmanı',
  'Angarya Operatörü': 'Operasyon Uzmanı',
  'Bağlam Kazıcısı': 'Bilgi & Bağlam Uzmanı',
  'Piksel Zanaatkarı': 'Arayüz Tasarımcısı',
  'Hallüsinasyon Doktoru': 'Kalite & Test Uzmanı',
  'Context Bekçisi': 'Güvenlik Uzmanı',
  'Log Kazıyıcı': 'Sistem İzleme Uzmanı',
};

export function normalizeAndMigrateOfficeState(
  rawState: OfficeState,
  baseSimMinutes = DEFAULT_START_SIM_MINUTES
): OfficeState {
  // Deduplicate teams by ID and refresh unmodified default room definitions
  const seenTeams = new Set<string>();
  let teams: Team[] = [];
  for (const t of rawState.teams ?? []) {
    if (!t || !t.id || seenTeams.has(t.id)) continue;
    seenTeams.add(t.id);
    const seedTeam = SEED_TEAM_MAP.get(t.id);
    const legacyNames = KNOWN_LEGACY_TEAM_NAMES[t.id];
    const isUnmodifiedSeedName =
      seedTeam && legacyNames && legacyNames.includes(t.name);

    const normalizedTeam = isUnmodifiedSeedName
      ? {
          ...t,
          name: seedTeam.name,
          codePrefix: seedTeam.codePrefix,
          description: seedTeam.description,
          isExecutive: seedTeam.isExecutive ?? t.isExecutive,
        }
      : t.id === 'team-mgmt'
        ? { ...t, isExecutive: true }
        : t;

    teams.push(normalizedTeam);
  }

  // Deduplicate agents by ID and normalize metrics, hierarchy, mood, and memory
  const seenAgents = new Set<string>();
  const rawAgents = (rawState.agents ?? []).filter((a) => {
    if (!a || !a.id || seenAgents.has(a.id)) return false;
    seenAgents.add(a.id);
    return true;
  });

  let agents: Agent[] = rawAgents.map((a, idx) => {
    const normalizedRole = LEGACY_ROLE_MAP[a.role] ?? a.role;
    const baseAgent: Agent = {
      ...a,
      role: normalizedRole,
      hierarchyTier: inferHierarchyTier(a),
      metrics: a.metrics ?? {
        completedTasks: 80 + ((idx * 17) % 90),
        activeTasks: 2 + (idx % 4),
        successRate: 95.5 + (idx % 4),
        avgResponseMs: 120 + ((idx * 13) % 80),
      },
    };
    const moodBundle = buildSeedMoodForAgent(baseAgent, idx, baseSimMinutes);
    return {
      ...baseAgent,
      ...moodBundle,
    };
  });

  // Ensure an Office Manager exists in existing persisted states
  if (!agents.some((a) => a.hierarchyTier === 'manager')) {
    const seedMgmtTeam = INITIAL_OFFICE_STATE.teams.find(
      (t) => t.id === 'team-mgmt'
    );
    const seedManager = INITIAL_OFFICE_STATE.agents.find(
      (a) => a.id === 'agent-mgr'
    );
    if (seedMgmtTeam && !teams.some((t) => t.id === seedMgmtTeam.id)) {
      teams = [seedMgmtTeam, ...teams];
    }
    if (seedManager) {
      const mgrMood = buildSeedMoodForAgent(seedManager, 0, baseSimMinutes);
      agents = [{ ...seedManager, ...mgrMood }, ...agents];
    }
  }

  // Hydrate memories once final agent list is known
  agents = agents.map((agent) => ({
    ...agent,
    memories: buildSeedMemoriesForAgent(agent, agents, baseSimMinutes),
  }));

  const validAgentIds = new Set(agents.map((a) => a.id));
  const managerAgent = agents.find((a) => a.hierarchyTier === 'manager');

  // Ensure every operational team with members has a Team Leader
  const leadIdsByTeam = new Map<string, string>();
  for (const team of teams) {
    if (team.isExecutive || team.id === managerAgent?.teamId) continue;
    const members = agents.filter((a) => a.teamId === team.id);
    if (members.length === 0) continue;
    const lead = members.find((m) => m.hierarchyTier === 'lead');
    if (!lead) {
      const firstId = members[0].id;
      agents = agents.map((a) =>
        a.id === firstId
          ? { ...a, hierarchyTier: 'lead', role: 'Takım Lideri' }
          : a
      );
      leadIdsByTeam.set(team.id, firstId);
    } else {
      leadIdsByTeam.set(team.id, lead.id);
    }
  }

  // Deduplicate relationships & drop orphaned links
  const seenRels = new Set<string>();
  let relationships: Relationship[] = [];
  for (const r of rawState.relationships ?? []) {
    if (
      !r ||
      !r.id ||
      seenRels.has(r.id) ||
      !validAgentIds.has(r.sourceId) ||
      !validAgentIds.has(r.targetId) ||
      r.sourceId === r.targetId
    ) {
      continue;
    }
    seenRels.add(r.id);
    relationships.push(hydrateRelationship(r, baseSimMinutes));
  }

  if (managerAgent) {
    const mgrHasLinks = relationships.some(
      (r) => r.sourceId === managerAgent.id || r.targetId === managerAgent.id
    );
    if (!mgrHasLinks) {
      let idx = 1;
      for (const [, leadId] of leadIdsByTeam) {
        relationships.push(
          hydrateRelationship(
            {
              id: `rel-mgr-auto-${idx}`,
              sourceId: managerAgent.id,
              targetId: leadId,
              type: 'Raporlama',
              strength: 5,
              connectionCode: `CMD_MGR_L${idx}`,
              description:
                'Ofis Yöneticisi ile Takım Lideri arasındaki doğrudan talimat kanalı.',
              bidirectional: true,
            },
            baseSimMinutes
          )
        );
        idx += 1;
      }
    }
  }

  return {
    schemaVersion: 2,
    teams,
    agents,
    relationships,
  };
}

/**
 * Validates an imported JSON backup payload (supports both legacy v1 and v2).
 * Rejects structural errors and reports sanitized warnings for duplicate IDs or orphaned links.
 */
export function validateAndMigrateBackup(raw: unknown): ImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return {
      ok: false,
      errors: ['Dosya içeriği geçerli bir JSON nesnesi değil.'],
      warnings: [],
    };
  }

  const obj = raw as Record<string, unknown>;
  const candidateState = (obj.officeState ?? obj) as Partial<OfficeState>;

  if (
    !candidateState ||
    !Array.isArray(candidateState.teams) ||
    !Array.isArray(candidateState.agents) ||
    !Array.isArray(candidateState.relationships)
  ) {
    return {
      ok: false,
      errors: [
        'Yedek dosyasında "teams", "agents" veya "relationships" dizileri eksik.',
      ],
      warnings: [],
    };
  }

  // Check missing fields, duplicate IDs, and dangling relationships
  const teamIds = new Set<string>();
  const duplicateTeamIds = new Set<string>();
  for (const t of candidateState.teams) {
    if (!t || typeof t.id !== 'string' || typeof t.name !== 'string') {
      errors.push('Takım kayıtlarından birinde zorunlu "id" veya "name" alanı eksik.');
      continue;
    }
    if (teamIds.has(t.id)) {
      duplicateTeamIds.add(t.id);
    }
    teamIds.add(t.id);
  }
  if (duplicateTeamIds.size > 0) {
    warnings.push(
      `Kopya takım kimliği temizlendi: ${Array.from(duplicateTeamIds).join(', ')}`
    );
  }

  const agentIds = new Set<string>();
  const duplicateAgentIds = new Set<string>();
  for (const a of candidateState.agents) {
    if (!a || typeof a.id !== 'string' || typeof a.name !== 'string') {
      errors.push('Ajan kayıtlarından birinde zorunlu "id" veya "name" alanı eksik.');
      continue;
    }
    if (agentIds.has(a.id)) {
      duplicateAgentIds.add(a.id);
    }
    agentIds.add(a.id);
  }
  if (duplicateAgentIds.size > 0) {
    warnings.push(
      `Kopya ajan kimliği temizlendi: ${Array.from(duplicateAgentIds).join(', ')}`
    );
  }

  const relIds = new Set<string>();
  let danglingCount = 0;
  let duplicateRelCount = 0;
  for (const r of candidateState.relationships) {
    if (!r || typeof r.id !== 'string' || !r.sourceId || !r.targetId) {
      errors.push('İlişki kayıtlarından birinde kaynak/hedef veya kimlik alanı eksik.');
      continue;
    }
    if (relIds.has(r.id)) {
      duplicateRelCount += 1;
    }
    relIds.add(r.id);
    if (!agentIds.has(r.sourceId) || !agentIds.has(r.targetId)) {
      danglingCount += 1;
    }
  }

  if (duplicateRelCount > 0) {
    warnings.push(`${duplicateRelCount} adet kopya ilişki kaydı ayıklandı.`);
  }
  if (danglingCount > 0) {
    warnings.push(
      `Var olmayan ajana işaret eden ${danglingCount} adet geçersiz ilişki bağlantısı temizlendi.`
    );
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      warnings,
    };
  }

  const simMinutes =
    typeof obj.simMinutes === 'number' && Number.isFinite(obj.simMinutes)
      ? obj.simMinutes
      : DEFAULT_START_SIM_MINUTES;

  const migratedState = normalizeAndMigrateOfficeState(
    candidateState as OfficeState,
    simMinutes
  );

  let migratedHistory: HistoryEntry[] | undefined;
  if (Array.isArray(obj.history)) {
    const seenH = new Set<string>();
    migratedHistory = (obj.history as HistoryEntry[]).filter((h) => {
      if (!h || typeof h.id !== 'string' || seenH.has(h.id)) return false;
      seenH.add(h.id);
      return true;
    });
  }

  const rawSettings = obj.settings as Partial<AppSettings> | undefined;
  const migratedSettings: AppSettings | undefined = rawSettings
    ? {
        ...DEFAULT_SETTINGS,
        ...rawSettings,
      }
    : undefined;

  return {
    ok: true,
    officeState: migratedState,
    history: migratedHistory,
    settings: migratedSettings,
    simMinutes,
    errors: [],
    warnings,
  };
}
