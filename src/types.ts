export type TeamColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'teal' | 'violet';

export type HairStyle = 'short' | 'spiky' | 'bob' | 'long' | 'bun' | 'parted';
export type Accessory = 'none' | 'glasses' | 'headphones' | 'cap' | 'visor';

export interface PixelAppearance {
  hairStyle: HairStyle;
  hairColor: string;
  skinTone: string;
  outfitColor: string;
  accessory: Accessory;
}

export type HierarchyTier = 'manager' | 'lead' | 'member';

/* -------------------- MEMORY, MOOD & CLOCK TYPES -------------------- */
export type MemoryType =
  | 'manager_talimati'
  | 'lider_dagitimi'
  | 'ziyaret_diyalogu'
  | 'veri_aktarimi'
  | 'gorev_tamamlama'
  | 'uyari'
  | 'catisma'
  | 'ozet';

export type MemoryOutcome = 'olumlu' | 'notr' | 'olumsuz';
export type MemoryTone = 'is_birlikci' | 'notr' | 'gergin';

export interface AgentMemoryRecord {
  id: string;
  timestamp: string;
  simTimeLabel: string;
  simMinutes: number;
  type: MemoryType;
  relatedAgentIds: string[];
  summary: string;
  outcome: MemoryOutcome;
  tone: MemoryTone;
  impactScore: number; // -10 to +10
  historyEntryId?: string;
}

export interface MoodMetrics {
  morale: number; // 0-100
  stress: number; // 0-100
  energy: number; // 0-100
  trust: number; // 0-100
}

export type VisibleMood =
  | 'mutlu'
  | 'odakli'
  | 'sakin'
  | 'yorgun'
  | 'stresli'
  | 'gergin'
  | 'kuskun';

export interface MoodTimelinePoint {
  id: string;
  simMinutes: number;
  simTimeLabel: string;
  morale: number;
  stress: number;
  energy: number;
  trust: number;
  visibleMood: VisibleMood;
  eventSummary?: string;
  memoryId?: string;
}

export type DayPhase = 'sabah' | 'ogle' | 'aksam' | 'gece';
export type AgentShiftStatus = 'working' | 'break' | 'off_duty' | 'overtime' | 'on_watch';

export type RelationshipThermalCategory = 'sicak' | 'notr' | 'soguk' | 'gergin';
export type RelationshipStatus = 'active' | 'suggested';

export interface RelationshipScorePoint {
  simMinutes: number;
  simTimeLabel: string;
  score: number;
  reason?: string;
}

export type MoodIntensity = 'dusuk' | 'orta' | 'yuksek';
export type DecaySpeed = 'yavas' | 'orta' | 'hizli';
export type TensionFrequency = 'dusuk' | 'orta' | 'yuksek';

export interface Team {
  id: string;
  name: string;
  codePrefix: string;
  description: string;
  color: TeamColor;
  isExecutive?: boolean;
}

export interface AgentMetrics {
  completedTasks: number;
  activeTasks: number;
  successRate: number;
  avgResponseMs: number;
}

export interface Agent {
  id: string;
  name: string;
  teamId: string;
  role: string;
  hierarchyTier?: HierarchyTier;
  task: string;
  lastDirective?: string;
  agentCode: string;
  modulePath: string;
  pixel: PixelAppearance;
  graphPos: {
    x: number;
    y: number;
  };
  metrics: AgentMetrics;
  mood?: MoodMetrics;
  visibleMood?: VisibleMood;
  memories?: AgentMemoryRecord[];
  moodHistory?: MoodTimelinePoint[];
  nightShift?: boolean;
}

export type SimulationLogLevel = 'task' | 'link' | 'check' | 'warn';

export interface SimulationEvent {
  id: string;
  timestamp: string;
  simTimeLabel?: string;
  level: SimulationLogLevel;
  agentId: string;
  agentCode: string;
  agentName: string;
  targetAgentId?: string;
  connectionCode?: string;
  message: string;
  durationMs?: number;
}

export interface PerformancePoint {
  label: string;
  completed: number;
  avgLatencyMs: number;
  throughput: number;
}

export type HistoryCategory = 'change' | 'simulation' | 'warning' | 'visit';

export interface HistoryEntry {
  id: string;
  isoTime: string;
  displayTime: string;
  simTimeLabel?: string;
  simMinutes?: number;
  category: HistoryCategory;
  action: string;
  entityName: string;
  entityCode?: string;
  details: string;
  durationMs?: number;
  participantIds?: string[];
  topic?: string;
  dialogue?: string[];
  decision?: string;
  outcome?: MemoryOutcome;
  tone?: MemoryTone;
}

export interface AppSettings {
  autoStartSim: boolean;
  defaultSimSpeed: 1 | 2;
  recordSimToHistory: boolean;
  maxHistoryItems: number;
  memoryEnabled: boolean;
  moodIntensity: MoodIntensity;
  relationshipDecaySpeed: DecaySpeed;
  dayCycleEnabled: boolean;
  dayCycleDurationMinutes: number; // Real minutes per 24 simulated hours
  tensionFrequency: TensionFrequency;
  simulationSeed: number;
  reducedMotionOverride?: boolean;
}

export type RelationshipType =
  | 'Koordinasyon'
  | 'Veri Akışı'
  | 'Kod İnceleme'
  | 'Raporlama'
  | 'Tetikleyici';

export interface Relationship {
  id: string;
  sourceId: string;
  targetId: string;
  type: RelationshipType;
  strength: 1 | 2 | 3 | 4 | 5;
  initialStrength?: 1 | 2 | 3 | 4 | 5;
  score?: number; // 0-100 living score
  status?: RelationshipStatus;
  lastInteractionSimMinutes?: number;
  scoreHistory?: RelationshipScorePoint[];
  connectionCode: string;
  description: string;
  bidirectional: boolean;
}

export interface OfficeState {
  schemaVersion?: number;
  teams: Team[];
  agents: Agent[];
  relationships: Relationship[];
}

export const TEAM_COLOR_PALETTE: Record<
  TeamColor,
  {
    label: string;
    primary: string;
    softBg: string;
    border: string;
    text: string;
    floorLight: string;
    floorDark: string;
    wall: string;
  }
> = {
  indigo: {
    label: 'PikselYaka Kobaltı',
    primary: '#2B6CB0',
    softBg: '#EBF3FB',
    border: '#B8D0EB',
    text: '#1E4E82',
    floorLight: '#21293B',
    floorDark: '#1C2333',
    wall: '#2B6CB0',
  },
  emerald: {
    label: 'Token Yeşili',
    primary: '#389E73',
    softBg: '#EAF7F1',
    border: '#AEDCC7',
    text: '#22694B',
    floorLight: '#1E332D',
    floorDark: '#192B26',
    wall: '#2E835F',
  },
  amber: {
    label: 'Kehribar Sarısı',
    primary: '#D99B26',
    softBg: '#FDF6E4',
    border: '#EED297',
    text: '#8D6111',
    floorLight: '#332C20',
    floorDark: '#2B251B',
    wall: '#B8811C',
  },
  rose: {
    label: 'Context Kırmızısı',
    primary: '#D64545',
    softBg: '#FCECEC',
    border: '#EFC0C0',
    text: '#9B2B2B',
    floorLight: '#362228',
    floorDark: '#2D1C21',
    wall: '#B73838',
  },
  teal: {
    label: 'Mesai Turuncusu',
    primary: '#E06D3B',
    softBg: '#FDF0EA',
    border: '#F2C5B0',
    text: '#9E4620',
    floorLight: '#342724',
    floorDark: '#2B201E',
    wall: '#C35A2D',
  },
  violet: {
    label: 'Yönetim Moru',
    primary: '#6B5CA5',
    softBg: '#F1EFFA',
    border: '#CFC9EA',
    text: '#4A3D7A',
    floorLight: '#28253A',
    floorDark: '#211F31',
    wall: '#5A4D8F',
  },
};

export const ROLE_SUGGESTIONS: string[] = [
  'Ofis Yöneticisi',
  'Takım Lideri',
  'Sistem Geliştiricisi',
  'Otomasyon Uzmanı',
  'Veri Analisti',
  'Bilgi & Bağlam Uzmanı',
  'Arayüz Tasarımcısı',
  'Kalite & Test Uzmanı',
  'Güvenlik Uzmanı',
];

export const RELATIONSHIP_TYPES: RelationshipType[] = [
  'Koordinasyon',
  'Veri Akışı',
  'Kod İnceleme',
  'Raporlama',
  'Tetikleyici',
];

export const SKIN_TONES = ['#FDE2C8', '#F4C7A1', '#D99B72', '#A86B46', '#6F4329'];
export const HAIR_COLORS = ['#262320', '#4A2C1D', '#B45309', '#D99B26', '#64748B', '#2B6CB0', '#D64545'];
export const OUTFIT_COLORS = ['#2B6CB0', '#389E73', '#D99B26', '#D64545', '#E06D3B', '#6B5CA5', '#3B4254'];
