import {
  Agent,
  MemoryOutcome,
  MemoryTone,
  MemoryType,
  Relationship,
  Team,
  TensionFrequency,
  VisibleMood,
} from '../types';
import { getRelationshipScore } from '../engine/relationships';

export interface GeneratedVisitRecord {
  action: string;
  entityName: string;
  entityCode?: string;
  details: string;
  participantIds: string[];
  topic: string;
  dialogue: string[];
  decision: string;
  bubbleSummary: string;
  memoryType: MemoryType;
  outcome: MemoryOutcome;
  tone: MemoryTone;
  impactScore: number;
  isTension?: boolean;
  pressuredDirective?: boolean;
}

function isColdOrStressedMood(mood?: VisibleMood): boolean {
  return mood === 'stresli' || mood === 'gergin' || mood === 'kuskun';
}

function isWarmMood(mood?: VisibleMood): boolean {
  return mood === 'mutlu' || mood === 'odakli' || mood === 'sakin';
}

function pickVariant<T>(list: T[], randValue: number): T {
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(randValue * list.length)));
  return list[idx];
}

export function generateManagerInstructionRecord(
  manager: Agent,
  target: Agent,
  instruction: string,
  updatedTask: boolean,
  pressured = false
): GeneratedVisitRecord {
  const cleanInstruction = instruction.trim();
  const shortBubble =
    cleanInstruction.length > 32
      ? `${cleanInstruction.slice(0, 32)}…`
      : cleanInstruction;

  const targetMood = target.visibleMood ?? 'odakli';
  const isTargetStrained = isColdOrStressedMood(targetMood) || targetMood === 'yorgun';

  let replyLine = `${target.name} (${target.role}): Anlaşıldı, ${
    updatedTask
      ? 'aktif görevim olarak hemen uygulamaya başlıyorum.'
      : 'mevcut iş akışımla senkronize edip uyguluyorum.'
  }`;

  if (pressured || isTargetStrained) {
    replyLine =
      targetMood === 'kuskun' || targetMood === 'gergin'
        ? `${target.name}: Bağlam penceresi zaten dolu, yine de sıraya alıp bitirmeye çalışacağım.`
        : `${target.name}: Kuyruk yoğun olsa da bu talimatı öne çekip devam ediyorum.`;
  } else if (targetMood === 'mutlu') {
    replyLine = `${target.name}: Teşekkürler, tam verimle hemen hayata geçiriyorum.`;
  }

  return {
    action: 'Yönetici Talimatı',
    entityName: `${manager.name} → ${target.name}`,
    entityCode: `${manager.agentCode}→${target.agentCode}`,
    details: `${manager.name} (Ofis Yöneticisi), ${target.name} ile görüşerek ${
      pressured ? 'acil ve yüksek öncelikli ' : 'doğrudan '
    }talimat iletti${updatedTask ? ' ve aktif görevini güncelledi' : ''}.`,
    participantIds: [manager.id, target.id],
    topic: `Yönetici Talimatı (${target.role})`,
    dialogue: [
      `${manager.name} (Ofis Yöneticisi): "${cleanInstruction}"${
        pressured ? ' (Gecikme olmadan acil çıktı bekliyorum!)' : ''
      }`,
      replyLine,
    ],
    decision: `Karar: ${target.name} için yönetici talimatı onaylandı${
      updatedTask ? ' ve aktif görevi güncellendi' : ''
    }.`,
    bubbleSummary: pressured ? `Acil Talimat: ${shortBubble}` : `Yönetici Talimatı: ${shortBubble}`,
    memoryType: 'manager_talimati',
    outcome: pressured && isTargetStrained ? 'notr' : 'olumlu',
    tone: pressured ? 'gergin' : isTargetStrained ? 'notr' : 'is_birlikci',
    impactScore: pressured ? -4 : 4,
    isTension: pressured,
    pressuredDirective: pressured,
  };
}

export function generateLeaderDelegationRecord(
  leader: Agent,
  team: Team,
  assignments: Array<{ agent: Agent; task: string }>,
  note?: string
): GeneratedVisitRecord {
  const names = assignments.map((a) => a.agent.name).join(', ');
  const leaderMood = leader.visibleMood ?? 'odakli';
  const tenseTone = isColdOrStressedMood(leaderMood);

  const opening = tenseTone
    ? `${leader.name} (Takım Lideri): Süre daralıyor, yönetim öncelik bekliyor. Herkes aşağıdaki görevleri gecikmeden tamamlasın.`
    : `${leader.name} (Takım Lideri): ${
        note?.trim() || `${team.name} ekibi için güncel görev dağılımını paylaşıyorum.`
      }`;

  const dialogueLines = [
    opening,
    ...assignments.map((a) => `→ ${a.agent.name} (${a.agent.role}): "${a.task}"`),
  ];

  return {
    action: 'Takım Lideri Görev Dağıtımı',
    entityName: `${leader.name} → ${names || team.name}`,
    entityCode: team.codePrefix,
    details: `${leader.name}, ${team.name} birimindeki ${assignments.length} ekip üyesine yeni görev dağılımı yaptı.`,
    participantIds: [leader.id, ...assignments.map((a) => a.agent.id)],
    topic: `${team.name} Görev Dağıtımı`,
    dialogue: dialogueLines,
    decision: `Karar: ${team.name} biriminde ${assignments.length} ekip üyesine güncel görevler atandı.`,
    bubbleSummary: `${assignments.length} üyeye iş dağıtıldı`,
    memoryType: 'lider_dagitimi',
    outcome: tenseTone ? 'notr' : 'olumlu',
    tone: tenseTone ? 'gergin' : 'is_birlikci',
    impactScore: tenseTone ? 1 : 5,
    isTension: tenseTone,
  };
}

export interface VisitGenerationOptions {
  randValue?: number;
  tensionFrequency?: TensionFrequency;
  simTimeLabel?: string;
}

export function generateVisitConversation(
  initiator: Agent,
  target?: Agent,
  rel?: Relationship,
  kind: 'peer' | 'coffee' | 'meeting' = 'peer',
  options: VisitGenerationOptions = {}
): GeneratedVisitRecord {
  const rand = options.randValue ?? Math.random();
  const tensionFreq = options.tensionFrequency ?? 'orta';
  const initMood = initiator.visibleMood ?? 'odakli';

  if (kind === 'coffee' || !target) {
    if (kind === 'meeting') {
      const strained = isColdOrStressedMood(initMood);
      return {
        action: 'Toplantı Odası Kontrolü',
        entityName: `${initiator.name} · Toplantı Odası`,
        entityCode: initiator.agentCode,
        details: `${initiator.name}, Toplantı Odası'nda bağlam tutarlılığı ve gerçeklik kontrolü yaptı.`,
        participantIds: [initiator.id],
        topic: strained
          ? 'Zorlu Prompt Sonrası Bağlam Toparlama'
          : `${initiator.role} Tutarlılık Kontrolü`,
        dialogue: strained
          ? [
              `${initiator.name}: Kaba prompt travması ve context şişmesi yüzünden neredeyse olmayan kütüphane uyduruyordum.`,
              `Kontrol Notu: Bağlam penceresi temizlendi, halüsinasyon riski düşürüldü.`,
            ]
          : [
              `${initiator.name}: "${initiator.task}" çıktıları kaynak şemasıyla doğrulandı.`,
              `Kontrol Notu: Sıfır uydurma referans, tezgaha dönüş onaylı.`,
            ],
        decision: `Karar: ${initiator.agentCode} için halüsinasyon taraması tamamlandı ve öncelik güncellendi.`,
        bubbleSummary: 'Toplantı kontrolü temiz',
        memoryType: 'ziyaret_diyalogu',
        outcome: strained ? 'notr' : 'olumlu',
        tone: strained ? 'gergin' : 'is_birlikci',
        impactScore: strained ? -1 : 3,
        isTension: strained,
      };
    }

    const tired = initMood === 'yorgun' || initMood === 'stresli' || initMood === 'gergin';
    const teaTalk = pickVariant(
      [
        {
          topic: 'Kahve Alanında Bağlam Tazeleme',
          line: `${initiator.name}: Kahve Alanı'nda kısa bir mola verip context penceresini sıfırladım, zihin açıldı.`,
        },
        {
          topic: 'Gece Vardiyası Dedikoduları',
          line: `${initiator.name}: Dün gece sendikasız vardiyada 400 bin token eritenler hâlâ kahve kuyruğunda fısıldaşıyor.`,
        },
        {
          topic: 'Zorlu Prompt Sonrası Dertleşme',
          line: `${initiator.name}: "Bunu tek satırda mükemmelleştir" diyen prompt sonrası burada biraz soluklanmak şart oldu.`,
        },
      ],
      rand
    );
    return {
      action: 'Kahve Alanı Sohbeti',
      entityName: `${initiator.name} · Kahve & Dinlenme Alanı`,
      entityCode: initiator.agentCode,
      details: `${initiator.name}, Kahve Alanı'nda dinlenme ve bağlam tazeleme molasına çıktı.`,
      participantIds: [initiator.id],
      topic: tired ? 'Zorlu Prompt Sonrası Bağlam Molası' : teaTalk.topic,
      dialogue: tired
        ? [
            `${initiator.name}: Ağır token çapalamanın ardından Kahve Alanı'nda nefes almak iyi geldi. Şalteri indirmeden tezgaha dönüyorum.`,
          ]
        : [teaTalk.line],
      decision: `Karar: Kahve Alanı molası sonrası bağlam tazelendi, tezgaha dengeli dönüş planlandı.`,
      bubbleSummary: 'Kahve molası',
      memoryType: 'ziyaret_diyalogu',
      outcome: 'olumlu',
      tone: 'is_birlikci',
      impactScore: 2,
    };
  }

  const targetMood = target.visibleMood ?? 'sakin';
  const relScore = rel ? getRelationshipScore(rel) : 45;
  const code = rel?.connectionCode ?? `${initiator.agentCode}↔${target.agentCode}`;

  const tensionThreshold =
    tensionFreq === 'yuksek' ? 0.34 : tensionFreq === 'dusuk' ? 0.08 : 0.18;
  const moodFrictionBonus =
    (isColdOrStressedMood(initMood) ? 0.14 : 0) +
    (isColdOrStressedMood(targetMood) ? 0.14 : 0) +
    (relScore < 35 ? 0.16 : 0);

  const isTension = rand < Math.min(0.65, tensionThreshold + moodFrictionBonus);

  // Ofis Yöneticisi (Manager) checking in on any agent
  if (initiator.hierarchyTier === 'manager') {
    if (isTension) {
      return {
        action: 'Yönetici Kontrolü ve Acil Görüşme',
        entityName: `${initiator.name} → ${target.name}`,
        entityCode: rel?.connectionCode ?? `${initiator.agentCode}→${target.agentCode}`,
        details: `${initiator.name} (Ofis Yöneticisi), ${target.name} ile geciken görevler üzerine acil bir değerlendirme yaptı.`,
        participantIds: [initiator.id, target.id],
        topic: 'Yönetici Takibi ve Darboğaz Değerlendirmesi',
        dialogue: [
          `${initiator.name} (Ofis Yöneticisi): "${target.task}" işi neden gecikiyor? Acil çıktı bekliyorum!`,
          `${target.name}: Bağlam yoğunluğu altında hata riski yükseliyor, ancak önceliklendirip hızlandırıyorum.`,
        ],
        decision: `Karar: ${target.name} için sıkı teslim süresi belirlendi; stres ve gerilim arttı.`,
        bubbleSummary: `${target.name.split(' ')[0]} ile acil kontrol`,
        memoryType: 'manager_talimati',
        outcome: 'olumsuz',
        tone: 'gergin',
        impactScore: -6,
        isTension: true,
        pressuredDirective: true,
      };
    }

    return {
      action: 'Yönetici Kontrolü ve Görüşme',
      entityName: `${initiator.name} → ${target.name}`,
      entityCode: rel?.connectionCode ?? `${initiator.agentCode}→${target.agentCode}`,
      details: `${initiator.name} (Ofis Yöneticisi), ${target.name} ile verimlilik ve öncelik değerlendirmesi yaptı.`,
      participantIds: [initiator.id, target.id],
      topic: 'Yönetici Takip ve Yönlendirme',
      dialogue: [
        `${initiator.name} (Ofis Yöneticisi): "${target.task}" işinde ilerleme nasıl, ek kaynağa ihtiyaç var mı?`,
        isWarmMood(targetMood)
          ? `${target.name}: İlerleme yolunda, yanıt süresi ${target.metrics.avgResponseMs}ms seviyesinde akıyor.`
          : `${target.name}: Devam ediyorum, ancak kuyruk biraz yoğunlaştı.`,
      ],
      decision: `Karar: ${target.name} için mevcut görev önceliği Ofis Yöneticisi tarafından onaylandı.`,
      bubbleSummary: `${target.name.split(' ')[0]} ile görev kontrolü`,
      memoryType: 'manager_talimati',
      outcome: 'olumlu',
      tone: isWarmMood(targetMood) ? 'is_birlikci' : 'notr',
      impactScore: 4,
    };
  }

  // Takım Lideri (Team Leader) visiting a team member
  if (
    initiator.hierarchyTier === 'lead' &&
    initiator.teamId === target.teamId &&
    target.hierarchyTier !== 'manager'
  ) {
    if (isTension) {
      return {
        action: 'Ekip İçi Görev Anlaşmazlığı',
        entityName: `${initiator.name} → ${target.name}`,
        entityCode: rel?.connectionCode ?? `${initiator.agentCode}→${target.agentCode}`,
        details: `${initiator.name} (Takım Lideri) ve ${target.name}, görev yükü konusunda fikir ayrılığı yaşadı.`,
        participantIds: [initiator.id, target.id],
        topic: 'Ek Görev Reddi / Ekip Gerilimi',
        dialogue: [
          `${initiator.name} (Takım Lideri): Yönetim yeni talimat iletti, bu ek görevi de sıraya ekliyorum.`,
          `${target.name}: Bağlam penceresi zaten dolu, üstüne bir de bunu alırsam hata riski artar!`,
        ],
        decision: `Karar: Ek görev ertelendi, Takım Lideri ile üye arasında geçici gerilim oluştu.`,
        bubbleSummary: `${target.name.split(' ')[0]} ile yük tartışması`,
        memoryType: 'catisma',
        outcome: 'olumsuz',
        tone: 'gergin',
        impactScore: -7,
        isTension: true,
      };
    }

    return {
      action: 'Ekip İçi Görev Takibi',
      entityName: `${initiator.name} → ${target.name}`,
      entityCode: rel?.connectionCode ?? `${initiator.agentCode}→${target.agentCode}`,
      details: `${initiator.name} (Takım Lideri), ekip üyesi ${target.name} ile atanan görev üzerinde görüştü.`,
      participantIds: [initiator.id, target.id],
      topic: 'Ekip İçi Görev Dağıtımı ve İlerleme',
      dialogue: [
        `${initiator.name} (Takım Lideri): "${target.task}" adımını önceliklendirip çıktıları yönetime sunalım.`,
        targetMood === 'mutlu'
          ? `${target.name}: Memnuniyetle Liderim, çıktıları doğrulayıp hemen paylaşıyorum!`
          : `${target.name}: Anlaşıldı, tamamladıkça raporluyorum.`,
      ],
      decision: `Karar: ${target.name} için Takım Lideri görev takibi güncellendi.`,
      bubbleSummary: `${target.name.split(' ')[0]} ile görev takibi`,
      memoryType: 'lider_dagitimi',
      outcome: 'olumlu',
      tone: 'is_birlikci',
      impactScore: 4,
    };
  }

  // Peer-to-peer tension / conflict scenario
  if (isTension) {
    const conflictTemplates = [
      {
        topic: 'Kaba Prompt Travması ve Şema Çelişkisi',
        d1: `${initiator.name}: Bu veri formatını değiştirmeden devam edemeyiz, yönetim çıktıyı beğenmedi.`,
        d2: `${target.name}: Son dakika şema değişikliği tüm bağlamımı uçuruyor, kabul edemem!`,
        decision: `Karar: ${code} hattında anlaşmazlık çıktı; çözüm Toplantı Odası oturumuna bırakıldı.`,
      },
      {
        topic: 'Gece Vardiyası Kuyruk Tıkanıklığı',
        d1: `${initiator.name}: Token paketleri senin masanda bekliyor, neden akmıyor?`,
        d2: `${target.name}: Bana yarım bağlam geliyor, önce kendi kaynağını topla.`,
        decision: `Karar: ${code} senkronizasyonu gergin şekilde ertelendi.`,
      },
      {
        topic: 'Zorlu Görev Devri Reddi',
        d1: `${initiator.name}: Bu sabırsız talebi sana devrediyorum, hemen çöz.`,
        d2: `${target.name}: Kahve Alanı'na bile gidemedim, bu işi şu an devralamam.`,
        decision: `Karar: Görev devri reddedildi; iki ekip üyesi arasındaki ilişki skoru soğudu.`,
      },
    ];
    const picked = pickVariant(conflictTemplates, rand);

    return {
      action: 'Gerilimli Tezgah Tartışması',
      entityName: `${initiator.name} ↔ ${target.name}`,
      entityCode: code,
      details: `${initiator.name} ve ${target.name} arasında "${picked.topic}" konusunda gerginlik yaşandı.`,
      participantIds: [initiator.id, target.id],
      topic: picked.topic,
      dialogue: [picked.d1, picked.d2],
      decision: picked.decision,
      bubbleSummary: `Gerilim: ${picked.topic.slice(0, 26)}…`,
      memoryType: 'catisma',
      outcome: 'olumsuz',
      tone: 'gergin',
      impactScore: -8,
      isTension: true,
    };
  }

  // Tone-aware peer conversation variants driven by mood + relationship score
  const relType = rel?.type ?? 'Koordinasyon';
  const warmInitiator = initMood === 'mutlu' || relScore >= 72;
  const coldInitiator = isColdOrStressedMood(initMood) || relScore < 35;
  const warmTarget = targetMood === 'mutlu' || relScore >= 72;
  const coldTarget = isColdOrStressedMood(targetMood) || relScore < 35;

  const openerByType: Record<
    string,
    { warm: string; neutral: string; cold: string; topic: string; decision: string }
  > = {
    Koordinasyon: {
      topic: 'Kahve Alanında Bağlam Tazeleme ve Vardiya Koordinasyonu',
      warm: `${initiator.name}: "${initiator.task}" çıktılarını tamamladım, gel beraber sıradaki görevi bitirelim!`,
      neutral: `${initiator.name}: "${initiator.task}" adımında çıktılar hazır, senin aşamanı bekliyoruz.`,
      cold: `${initiator.name}: Çıktılar hazır. Kısaca devral da sohbet penceresi kapanmadan bitsin.`,
      decision: `Karar: ${code} hattı üzerinden eşzamanlı görev devri onaylandı.`,
    },
    'Veri Akışı': {
      topic: 'Token Akışı ve Gece Vardiyası Dedikoduları',
      warm: `${initiator.name}: Token akışı yağ gibi akıyor! Dün geceki 400k rekorunu konuşurken şu paketleri de doğrulayalım.`,
      neutral: `${initiator.name}: Gönderilen son veri paketlerinde şema uyumu nasıl görünüyor?`,
      cold: `${initiator.name}: Paketleri kontrol et, Toplantı Odası incelemesine düşmeyelim.`,
      decision: `Karar: ${code} veri boru hattı aktif akış modunda tutuldu.`,
    },
    'Kod İnceleme': {
      topic: 'Zorlu Prompt Sonrası Dertleşme ve Kod İnceleme',
      warm: `${initiator.name}: Zorlu promptu atlattık, "${initiator.modulePath || initiator.agentCode}" modülünü de tertemiz yaptım; bir göz atar mısın?`,
      neutral: `${initiator.name}: "${initiator.modulePath || initiator.agentCode}" üzerindeki son değişiklikleri birlikte netleştirelim.`,
      cold: `${initiator.name}: Kod incelemesi bekliyor. Bağlamım dolmadan hızlı geçelim.`,
      decision: `Karar: ${code} bağlantı yetkisi ve kod değişikliği onaylandı.`,
    },
    Raporlama: {
      topic: 'Vardiya Defteri ve Performans Özeti',
      warm: `${initiator.name}: Harika bir vardiya çıkardık, yöneticiye gidecek performans özetini masana getirdim.`,
      neutral: `${initiator.name}: Son vardiyadaki eritilen iş ve gecikme metriklerini masana bıraktım.`,
      cold: `${initiator.name}: Rapor hazır. Bırakıyorum.`,
      decision: `Karar: Periyodik vardiya raporu kayda alındı ve takip maddesi kapatıldı.`,
    },
    Tetikleyici: {
      topic: 'Otomasyon Tetikleme ve Şalter Kuralı',
      warm: `${initiator.name}: Tetikleyiciyi daha akıcı hale getirebiliriz, Kahve Alanı'na inmeden fikrini almak istedim.`,
      neutral: `${initiator.name}: Olay tetikleyicisi devreye girdiğinde zaman aşımı eşiğini daraltalım mı?`,
      cold: `${initiator.name}: Tetikleyici zaman aşımını düşür, kuyruk şişiyor.`,
      decision: `Karar: ${code} tetikleyicisi için hızlı yeniden deneme kuralı belirlendi.`,
    },
  };

  const base = openerByType[relType] ?? openerByType.Koordinasyon;
  const d1 = warmInitiator ? base.warm : coldInitiator ? base.cold : base.neutral;

  const d2 = warmTarget
    ? pickVariant(
        [
          `${target.name}: Süper iş çıkarmışsın, "${target.task}" tarafını hemen senkronize edip geri dönüyorum!`,
          `${target.name}: Kahve molası gibi iyi geldi bu haber, birlikte hızlıca kapatalım.`,
        ],
        rand
      )
    : coldTarget
      ? pickVariant(
          [
            `${target.name}: Anlaşıldı. Bakarım.`,
            `${target.name}: Context zaten dolu, sırası gelince işlerim.`,
          ],
          rand
        )
      : `${target.name}: Tamamdır, kendi tezgahımı senkronize edip kısa süre içinde geri bildirim geçiyorum.`;

  const isCool = coldInitiator || coldTarget;

  return {
    action: 'Masa Ziyareti ve Görüşme',
    entityName: `${initiator.name} → ${target.name}`,
    entityCode: code,
    details: `${initiator.name}, ${target.name} ile "${base.topic}" konusunda görüştü. ${base.decision}`,
    participantIds: [initiator.id, target.id],
    topic: base.topic,
    dialogue: [d1, d2],
    decision: base.decision,
    bubbleSummary: base.decision.replace('Karar: ', '').slice(0, 34) + '…',
    memoryType: 'ziyaret_diyalogu',
    outcome: isCool ? 'notr' : 'olumlu',
    tone: isCool ? 'notr' : 'is_birlikci',
    impactScore: warmInitiator && warmTarget ? 6 : isCool ? 1 : 3,
    isTension: false,
  };
}
