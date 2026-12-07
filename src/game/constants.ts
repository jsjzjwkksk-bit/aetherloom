import type {
  DifficultyId,
  EnemyArchetype,
  Pillar,
  PlayerModifiers,
  UpgradeOption,
  WaveDefinition,
  WeaponId,
} from './types';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 800;
export const ARENA_MARGIN = 64;

export const OASIS_POOL = {
  x: WORLD_WIDTH * 0.5,
  y: WORLD_HEIGHT * 0.5,
  rx: 92,
  ry: 60,
};

// Four carved sandstone pillars framing the courtyard — open center (>= 4x player diameter wide)
export const COURTYARD_PILLARS: Pillar[] = [
  { id: 'nw', x: 310, y: 235, radius: 34 },
  { id: 'ne', x: WORLD_WIDTH - 310, y: 235, radius: 34 },
  { id: 'sw', x: 310, y: WORLD_HEIGHT - 235, radius: 34 },
  { id: 'se', x: WORLD_WIDTH - 310, y: WORLD_HEIGHT - 235, radius: 34 },
];

// Sand-portal spawn anchors along courtyard perimeter archways
export const SPAWN_PORTALS = [
  { x: 145, y: 145 },
  { x: WORLD_WIDTH - 145, y: 145 },
  { x: 145, y: WORLD_HEIGHT - 145 },
  { x: WORLD_WIDTH - 145, y: WORLD_HEIGHT - 145 },
  { x: WORLD_WIDTH * 0.5, y: 112 },
  { x: WORLD_WIDTH * 0.5, y: WORLD_HEIGHT - 112 },
  { x: 116, y: WORLD_HEIGHT * 0.5 },
  { x: WORLD_WIDTH - 116, y: WORLD_HEIGHT * 0.5 },
];

export const PALETTE = {
  sandLight: '#DFC597',
  sandMid: '#CFAF7D',
  sandDark: '#B38E5A',
  stoneBorder: '#5A422B',
  obsidian: '#1C1612',
  obsidianPanel: 'rgba(26, 20, 16, 0.90)',
  bronze: '#C89B54',
  sunGold: '#F59E0B',
  sunBright: '#FDE68A',
  oasisDeep: '#0F5C66',
  oasisMid: '#158B94',
  oasisFoam: '#67E8F9',
  crimson: '#DC2626',
  crimsonBright: '#F87171',
  indigoSpirit: '#4338CA',
  violetStorm: '#7E22CE',
  parchment: '#FDF6E3',
};

export const PLAYER_BASE = {
  radius: 19,
  maxHp: 5,
  speed: 295,
  dashSpeed: 760,
  dashDuration: 0.16,
  dashCooldown: 1.05,
  shootCooldown: 0.25,
  boltSpeed: 640,
  boltDamage: 24,
  cleaveDuration: 0.18,
  cleaveCooldown: 0.58,
  cleaveRadius: 88,
  cleaveArc: Math.PI * 0.88,
  cleaveDamage: 38,
  invulnDuration: 0.85,
};

export const DEFAULT_MODIFIERS: PlayerModifiers = {
  boltSpeedMult: 1,
  boltDamageBonus: 0,
  fireRateMult: 1,
  cleaveRadiusMult: 1,
  cleaveDamageBonus: 0,
  dashCooldownMult: 1,
  moveSpeedMult: 1,
  twinShot: false,
  dashShockwave: false,
  pierceCount: 0,
  critChance: 0,
  lifeStealEveryKills: 0,
  magnetRadiusMult: 1,
  gemValueMult: 1,
  waveAegis: false,
  ricochetBounces: 0,
  burnCleave: false,
  emberDashTrail: false,
  splitShot: false,
  cleaveCooldownMult: 1,
  comboDurationMult: 1,
};

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  enemySpeedMult: number;
  enemyHpMult: number;
  spawnIntervalMult: number;
  extraCountFactor: number;
  scoreMult: number;
}

export const DIFFICULTY_CONFIG: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'سهل',
    enemySpeedMult: 0.86,
    enemyHpMult: 0.85,
    spawnIntervalMult: 1.2,
    extraCountFactor: 0.85,
    scoreMult: 0.85,
  },
  normal: {
    id: 'normal',
    label: 'عادي',
    enemySpeedMult: 1.0,
    enemyHpMult: 1.0,
    spawnIntervalMult: 1.0,
    extraCountFactor: 1.0,
    scoreMult: 1.0,
  },
  nightmare: {
    id: 'nightmare',
    label: 'كابوس',
    enemySpeedMult: 1.18,
    enemyHpMult: 1.25,
    spawnIntervalMult: 0.82,
    extraCountFactor: 1.25,
    scoreMult: 1.4,
  },
};

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  cooldownMult: number;
  speedMult: number;
  damageMult: number;
  basePierce: number;
  explosiveRadius: number;
  radius: number;
  color: string;
}

export const WEAPON_ORDER: WeaponId[] = ['bow', 'spear', 'bomb'];

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  bow: {
    id: 'bow',
    name: 'قوس الشمس',
    role: 'رمي سريع ومتوازن',
    cooldownMult: 1.0,
    speedMult: 1.0,
    damageMult: 1.0,
    basePierce: 0,
    explosiveRadius: 0,
    radius: 7,
    color: '#F59E0B',
  },
  spear: {
    id: 'spear',
    name: 'رمح الرمال',
    role: 'ثاقب وسريع بضرر عالٍ',
    cooldownMult: 1.55,
    speedMult: 1.38,
    damageMult: 1.65,
    basePierce: 2,
    explosiveRadius: 0,
    radius: 8,
    color: '#2DD4BF',
  },
  bomb: {
    id: 'bomb',
    name: 'قنبلة الرمل',
    role: 'انفجار واسع للمجموعات',
    cooldownMult: 1.95,
    speedMult: 0.72,
    damageMult: 1.45,
    basePierce: 0,
    explosiveRadius: 86,
    radius: 10,
    color: '#F97316',
  },
};

export const ENEMY_CATALOG_META: Array<{
  archetype: EnemyArchetype;
  name: string;
  isBoss: boolean;
}> = [
  { archetype: 'stalker', name: 'زاحف الرمل', isBoss: false },
  { archetype: 'archer', name: 'رامي السراب', isBoss: false },
  { archetype: 'charger', name: 'ثور الحجر', isBoss: false },
  { archetype: 'weaver', name: 'كاهن العاصفة', isBoss: false },
  { archetype: 'scorpion', name: 'عقرب الرمال', isBoss: false },
  { archetype: 'bomber', name: 'قنبلة الجمر', isBoss: false },
  { archetype: 'shieldbearer', name: 'حارس الدرع', isBoss: false },
  { archetype: 'mummy', name: 'مومياء الحراسة', isBoss: false },
  { archetype: 'wraith', name: 'شبح السراب', isBoss: false },
  { archetype: 'crystal_turret', name: 'برج البلّور', isBoss: false },
  { archetype: 'imp', name: 'عفريت الاندفاع', isBoss: false },
  { archetype: 'magma_beast', name: 'وحش الحمم', isBoss: false },
  { archetype: 'sand_mage', name: 'ساحر الكثبان', isBoss: false },
  { archetype: 'scarab_queen', name: 'أم العقارب', isBoss: false },
  { archetype: 'sovereign', name: 'سلطان العاصفة', isBoss: true },
  { archetype: 'pharaoh_boss', name: 'فرعون الظلال', isBoss: true },
  { archetype: 'crystal_boss', name: 'أمير البلّور', isBoss: true },
  { archetype: 'ember_boss', name: 'عملاق الجمر', isBoss: true },
  { archetype: 'mirage_boss', name: 'حارس السراب الأعظم', isBoss: true },
];

export const BOSS_NAMES: Partial<Record<EnemyArchetype, string>> = {
  sovereign: 'سلطان العاصفة',
  pharaoh_boss: 'فرعون الظلال',
  crystal_boss: 'أمير البلّور',
  ember_boss: 'عملاق الجمر',
  mirage_boss: 'حارس السراب الأعظم',
};

// Original World 1 waves preserved identically (Waves 1–5) + Worlds 2–5 (Waves 6–25)
export const WAVES: WaveDefinition[] = [
  // WORLD 1: فناء الواحة (Waves 1–5 — exact original pacing & entries)
  {
    waveNumber: 1,
    worldId: 'oasis',
    title: 'طلائع الرمال',
    entries: [
      { archetype: 'stalker', count: 5 },
      { archetype: 'archer', count: 2 },
    ],
    spawnInterval: 1.55,
    maxConcurrent: 5,
    maxAttackTokens: 2,
    enemySpeedScale: 1.0,
  },
  {
    waveNumber: 2,
    worldId: 'oasis',
    title: 'رماة السراب',
    entries: [
      { archetype: 'stalker', count: 5 },
      { archetype: 'archer', count: 4 },
      { archetype: 'charger', count: 2 },
    ],
    spawnInterval: 1.35,
    maxConcurrent: 6,
    maxAttackTokens: 3,
    enemySpeedScale: 1.06,
  },
  {
    waveNumber: 3,
    worldId: 'oasis',
    title: 'عاصفة الكثبان',
    entries: [
      { archetype: 'stalker', count: 6 },
      { archetype: 'archer', count: 4 },
      { archetype: 'charger', count: 3 },
      { archetype: 'weaver', count: 2 },
    ],
    spawnInterval: 1.15,
    maxConcurrent: 7,
    maxAttackTokens: 3,
    enemySpeedScale: 1.12,
  },
  {
    waveNumber: 4,
    worldId: 'oasis',
    title: 'حصار الفناء',
    entries: [
      { archetype: 'stalker', count: 7 },
      { archetype: 'archer', count: 5 },
      { archetype: 'charger', count: 3 },
      { archetype: 'weaver', count: 4 },
    ],
    spawnInterval: 1.0,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.18,
  },
  {
    waveNumber: 5,
    worldId: 'oasis',
    title: 'سلطان العاصفة',
    entries: [
      { archetype: 'sovereign', count: 1 },
      { archetype: 'stalker', count: 4 },
      { archetype: 'archer', count: 3 },
      { archetype: 'weaver', count: 2 },
    ],
    spawnInterval: 2.1,
    maxConcurrent: 6,
    maxAttackTokens: 4,
    enemySpeedScale: 1.2,
  },

  // WORLD 2: مقبرة الفراعنة (Waves 6–10)
  {
    waveNumber: 6,
    worldId: 'tomb',
    title: 'سرب العقارب',
    entries: [
      { archetype: 'scorpion', count: 7 },
      { archetype: 'mummy', count: 2 },
      { archetype: 'archer', count: 2 },
    ],
    spawnInterval: 1.3,
    maxConcurrent: 7,
    maxAttackTokens: 3,
    enemySpeedScale: 1.08,
  },
  {
    waveNumber: 7,
    worldId: 'tomb',
    title: 'حرس المسلات',
    entries: [
      { archetype: 'shieldbearer', count: 3 },
      { archetype: 'scorpion', count: 6 },
      { archetype: 'mummy', count: 3 },
      { archetype: 'sand_mage', count: 2 },
    ],
    spawnInterval: 1.2,
    maxConcurrent: 7,
    maxAttackTokens: 3,
    enemySpeedScale: 1.12,
  },
  {
    waveNumber: 8,
    worldId: 'tomb',
    title: 'لعنة التابوت',
    entries: [
      { archetype: 'mummy', count: 3 },
      { archetype: 'shieldbearer', count: 3 },
      { archetype: 'wraith', count: 3 },
      { archetype: 'scarab_queen', count: 2 },
    ],
    spawnInterval: 1.15,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.15,
  },
  {
    waveNumber: 9,
    worldId: 'tomb',
    title: 'موكب الفراعنة',
    entries: [
      { archetype: 'scorpion', count: 7 },
      { archetype: 'shieldbearer', count: 4 },
      { archetype: 'wraith', count: 4 },
      { archetype: 'mummy', count: 3 },
      { archetype: 'sand_mage', count: 2 },
    ],
    spawnInterval: 1.0,
    maxConcurrent: 9,
    maxAttackTokens: 4,
    enemySpeedScale: 1.18,
  },
  {
    waveNumber: 10,
    worldId: 'tomb',
    title: 'فرعون الظلال',
    entries: [
      { archetype: 'pharaoh_boss', count: 1 },
      { archetype: 'scorpion', count: 4 },
      { archetype: 'shieldbearer', count: 2 },
      { archetype: 'sand_mage', count: 2 },
    ],
    spawnInterval: 2.0,
    maxConcurrent: 6,
    maxAttackTokens: 4,
    enemySpeedScale: 1.18,
  },

  // WORLD 3: كهف البلّور (Waves 11–15)
  {
    waveNumber: 11,
    worldId: 'crystal',
    title: 'بريق الشظايا',
    entries: [
      { archetype: 'crystal_turret', count: 3 },
      { archetype: 'wraith', count: 4 },
      { archetype: 'stalker', count: 5 },
    ],
    spawnInterval: 1.2,
    maxConcurrent: 7,
    maxAttackTokens: 3,
    enemySpeedScale: 1.14,
  },
  {
    waveNumber: 12,
    worldId: 'crystal',
    title: 'انكسار الضوء',
    entries: [
      { archetype: 'crystal_turret', count: 3 },
      { archetype: 'wraith', count: 4 },
      { archetype: 'bomber', count: 4 },
      { archetype: 'shieldbearer', count: 3 },
    ],
    spawnInterval: 1.12,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.17,
  },
  {
    waveNumber: 13,
    worldId: 'crystal',
    title: 'أصداء البحيرة',
    entries: [
      { archetype: 'crystal_turret', count: 4 },
      { archetype: 'sand_mage', count: 3 },
      { archetype: 'wraith', count: 4 },
      { archetype: 'charger', count: 3 },
    ],
    spawnInterval: 1.05,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.2,
  },
  {
    waveNumber: 14,
    worldId: 'crystal',
    title: 'عاصفة الألماس',
    entries: [
      { archetype: 'crystal_turret', count: 4 },
      { archetype: 'bomber', count: 5 },
      { archetype: 'wraith', count: 4 },
      { archetype: 'shieldbearer', count: 3 },
      { archetype: 'weaver', count: 3 },
    ],
    spawnInterval: 0.96,
    maxConcurrent: 9,
    maxAttackTokens: 4,
    enemySpeedScale: 1.22,
  },
  {
    waveNumber: 15,
    worldId: 'crystal',
    title: 'أمير البلّور',
    entries: [
      { archetype: 'crystal_boss', count: 1 },
      { archetype: 'crystal_turret', count: 2 },
      { archetype: 'wraith', count: 3 },
      { archetype: 'bomber', count: 2 },
    ],
    spawnInterval: 2.0,
    maxConcurrent: 6,
    maxAttackTokens: 4,
    enemySpeedScale: 1.22,
  },

  // WORLD 4: فوهة الجمر (Waves 16–20)
  {
    waveNumber: 16,
    worldId: 'ember',
    title: 'شرارة الحمم',
    entries: [
      { archetype: 'imp', count: 6 },
      { archetype: 'bomber', count: 4 },
      { archetype: 'magma_beast', count: 2 },
    ],
    spawnInterval: 1.12,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.18,
  },
  {
    waveNumber: 17,
    worldId: 'ember',
    title: 'رماد البازلت',
    entries: [
      { archetype: 'imp', count: 6 },
      { archetype: 'magma_beast', count: 3 },
      { archetype: 'bomber', count: 4 },
      { archetype: 'charger', count: 3 },
    ],
    spawnInterval: 1.05,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.2,
  },
  {
    waveNumber: 18,
    worldId: 'ember',
    title: 'غليان الفوهة',
    entries: [
      { archetype: 'magma_beast', count: 4 },
      { archetype: 'imp', count: 6 },
      { archetype: 'bomber', count: 5 },
      { archetype: 'sand_mage', count: 3 },
    ],
    spawnInterval: 0.98,
    maxConcurrent: 9,
    maxAttackTokens: 4,
    enemySpeedScale: 1.23,
  },
  {
    waveNumber: 19,
    worldId: 'ember',
    title: 'جحيم الصحراء',
    entries: [
      { archetype: 'imp', count: 7 },
      { archetype: 'magma_beast', count: 4 },
      { archetype: 'bomber', count: 5 },
      { archetype: 'shieldbearer', count: 3 },
      { archetype: 'wraith', count: 3 },
    ],
    spawnInterval: 0.92,
    maxConcurrent: 9,
    maxAttackTokens: 5,
    enemySpeedScale: 1.26,
  },
  {
    waveNumber: 20,
    worldId: 'ember',
    title: 'عملاق الجمر',
    entries: [
      { archetype: 'ember_boss', count: 1 },
      { archetype: 'imp', count: 4 },
      { archetype: 'bomber', count: 3 },
      { archetype: 'magma_beast', count: 2 },
    ],
    spawnInterval: 1.9,
    maxConcurrent: 6,
    maxAttackTokens: 5,
    enemySpeedScale: 1.25,
  },

  // WORLD 5: المدينة الغارقة في الرمال (Waves 21–25)
  {
    waveNumber: 21,
    worldId: 'sunken',
    title: 'بوابة الأطلال',
    entries: [
      { archetype: 'scarab_queen', count: 2 },
      { archetype: 'shieldbearer', count: 4 },
      { archetype: 'wraith', count: 4 },
      { archetype: 'sand_mage', count: 3 },
    ],
    spawnInterval: 1.05,
    maxConcurrent: 8,
    maxAttackTokens: 4,
    enemySpeedScale: 1.22,
  },
  {
    waveNumber: 22,
    worldId: 'sunken',
    title: 'رنين الساعة الشمسية',
    entries: [
      { archetype: 'crystal_turret', count: 3 },
      { archetype: 'imp', count: 5 },
      { archetype: 'magma_beast', count: 3 },
      { archetype: 'bomber', count: 4 },
    ],
    spawnInterval: 0.98,
    maxConcurrent: 9,
    maxAttackTokens: 5,
    enemySpeedScale: 1.25,
  },
  {
    waveNumber: 23,
    worldId: 'sunken',
    title: 'جيوش الرمل المنسي',
    entries: [
      { archetype: 'mummy', count: 3 },
      { archetype: 'shieldbearer', count: 4 },
      { archetype: 'wraith', count: 5 },
      { archetype: 'scarab_queen', count: 2 },
      { archetype: 'weaver', count: 3 },
    ],
    spawnInterval: 0.94,
    maxConcurrent: 9,
    maxAttackTokens: 5,
    enemySpeedScale: 1.28,
  },
  {
    waveNumber: 24,
    worldId: 'sunken',
    title: 'ذروة السراب',
    entries: [
      { archetype: 'magma_beast', count: 3 },
      { archetype: 'crystal_turret', count: 3 },
      { archetype: 'imp', count: 6 },
      { archetype: 'bomber', count: 4 },
      { archetype: 'sand_mage', count: 4 },
    ],
    spawnInterval: 0.9,
    maxConcurrent: 10,
    maxAttackTokens: 5,
    enemySpeedScale: 1.3,
  },
  {
    waveNumber: 25,
    worldId: 'sunken',
    title: 'حارس السراب الأعظم',
    entries: [
      { archetype: 'mirage_boss', count: 1 },
      { archetype: 'wraith', count: 3 },
      { archetype: 'shieldbearer', count: 2 },
      { archetype: 'imp', count: 3 },
    ],
    spawnInterval: 1.85,
    maxConcurrent: 7,
    maxAttackTokens: 5,
    enemySpeedScale: 1.3,
  },
];

// 6 original upgrades (preserved) + 12 new upgrades = 18 total with rarities
export const UPGRADE_CATALOG: UpgradeOption[] = [
  {
    id: 'sun_flurry',
    title: 'شعاع الشمس المتسارع',
    subtitle: 'رمي أسرع وأقوى',
    effectText: '+28% سرعة الرمي و +8 ضرر للشعاع',
    rarity: 'common',
    icon: 'sun',
    apply: (p) => {
      p.modifiers.fireRateMult *= 1.28;
      p.modifiers.boltDamageBonus += 8;
    },
  },
  {
    id: 'crescent_reach',
    title: 'نصل الهلال الواسع',
    subtitle: 'ضربة سيف أوسع للصدّ والقطع',
    effectText: '+25% مدى السيف و +18 ضرر',
    rarity: 'common',
    icon: 'blade',
    apply: (p) => {
      p.modifiers.cleaveRadiusMult *= 1.25;
      p.modifiers.cleaveDamageBonus += 18;
    },
  },
  {
    id: 'desert_zephyr',
    title: 'نسيم الصحراء',
    subtitle: 'خفة حركة واندفاع متكرر',
    effectText: '+14% سرعة حركة و -28% انتظار الاندفاع',
    rarity: 'common',
    icon: 'wind',
    apply: (p) => {
      p.modifiers.moveSpeedMult *= 1.14;
      p.modifiers.dashCooldownMult *= 0.72;
      p.dashCooldownMax = Math.max(0.4, PLAYER_BASE.dashCooldown * p.modifiers.dashCooldownMult);
    },
  },
  {
    id: 'oasis_heart',
    title: 'نبض الواحة',
    subtitle: 'حيوية إضافية وشفاء فوري',
    effectText: '+1 قلب أقصى واستعادة قلبين فوراً',
    rarity: 'rare',
    icon: 'heart',
    apply: (p) => {
      p.maxHp = Math.min(9, p.maxHp + 1);
      p.hp = Math.min(p.maxHp, p.hp + 2);
    },
  },
  {
    id: 'twin_rays',
    title: 'الشعاع المزدوج',
    subtitle: 'إطلاق شعاعين متوازيين معاً',
    effectText: 'كل طلقة تطلق شعاعين ذهبيين',
    rarity: 'rare',
    icon: 'twin',
    apply: (p) => {
      if (!p.modifiers.twinShot) {
        p.modifiers.twinShot = true;
      } else {
        p.modifiers.boltDamageBonus += 12;
      }
    },
  },
  {
    id: 'sand_nova',
    title: 'موجة الاندفاع',
    subtitle: 'انفجار رملي عند انتهاء الاندفاع',
    effectText: 'الاندفاع يطلق موجة صدمة تدفع وتؤذي الأعداء',
    rarity: 'rare',
    icon: 'storm',
    apply: (p) => {
      if (!p.modifiers.dashShockwave) {
        p.modifiers.dashShockwave = true;
      } else {
        p.modifiers.dashCooldownMult *= 0.8;
        p.dashCooldownMax = Math.max(0.4, PLAYER_BASE.dashCooldown * p.modifiers.dashCooldownMult);
      }
    },
  },
  // 12 NEW UPGRADES
  {
    id: 'piercing_light',
    title: 'الشعاع النافذ',
    subtitle: 'يخترق صفوف الأعداء بسهولة',
    effectText: 'الطلقات تخترق عدواً إضافياً وتصيب من خلفه',
    rarity: 'rare',
    icon: 'pierce',
    apply: (p) => {
      p.modifiers.pierceCount += 1;
      p.modifiers.boltSpeedMult *= 1.1;
    },
  },
  {
    id: 'solar_crit',
    title: 'ضربة الشمس الحرجة',
    subtitle: 'انفجار ضوئي مضاعف الضرر',
    effectText: '+22% فرصة لضربة حرجة بضرر مضاعف ×2',
    rarity: 'rare',
    icon: 'crit',
    apply: (p) => {
      p.modifiers.critChance = Math.min(0.75, p.modifiers.critChance + 0.22);
    },
  },
  {
    id: 'soul_siphon',
    title: 'شفاء القتال',
    subtitle: 'استنزاف طاقة الواحة عند النصر',
    effectText: 'كل 6 أعداء تهزمهم يستعيدون لك قلباً واحداً',
    rarity: 'legendary',
    icon: 'siphon',
    apply: (p) => {
      p.modifiers.lifeStealEveryKills =
        p.modifiers.lifeStealEveryKills === 0 ? 6 : Math.max(3, p.modifiers.lifeStealEveryKills - 1);
    },
  },
  {
    id: 'gem_magnet',
    title: 'مغناطيس الجواهر',
    subtitle: 'جذب واسع ومكافآت مضاعفة',
    effectText: 'مضاعفة مدى جذب الجواهر و +25% قيمة النقاط',
    rarity: 'common',
    icon: 'magnet',
    apply: (p) => {
      p.modifiers.magnetRadiusMult *= 1.9;
      p.modifiers.gemValueMult *= 1.25;
    },
  },
  {
    id: 'oasis_aegis',
    title: 'درع الواحة المتجدد',
    subtitle: 'حماية ضوئية تتجدد كل موجة',
    effectText: 'يمنح درعاً يصدّ ضربة كاملة ويتجدد بداية كل موجة',
    rarity: 'legendary',
    icon: 'shield',
    apply: (p) => {
      p.modifiers.waveAegis = true;
      p.shieldCharges = Math.min(3, p.shieldCharges + 1);
    },
  },
  {
    id: 'ricochet_prism',
    title: 'ارتداد الأشعة',
    subtitle: 'زوايا ذكية عبر الجدران والأعمدة',
    effectText: 'ترتد طلقاتك عن الجدران والأعمدة لإصابة الأعداء',
    rarity: 'rare',
    icon: 'ricochet',
    apply: (p) => {
      p.modifiers.ricochetBounces += 1;
    },
  },
  {
    id: 'sacred_vessel',
    title: 'الإناء المقدّس',
    subtitle: 'بركة الواحة الكاملة للحياة',
    effectText: '+2 قلب أقصى وشفاء كامل فوري لجميع القلوب',
    rarity: 'legendary',
    icon: 'vessel',
    apply: (p) => {
      p.maxHp = Math.min(9, p.maxHp + 2);
      p.hp = p.maxHp;
    },
  },
  {
    id: 'blazing_blade',
    title: 'سيف اللهب',
    subtitle: 'حرق مستمر بضربة الهلال',
    effectText: 'ضربة السيف تشعل الأعداء بضرر حارق لـ 3 ثوانٍ',
    rarity: 'rare',
    icon: 'flame',
    apply: (p) => {
      p.modifiers.burnCleave = true;
      p.modifiers.cleaveDamageBonus += 10;
    },
  },
  {
    id: 'ember_trail',
    title: 'أثر الاندفاع الملتهب',
    subtitle: 'رمال متوهجة خلف خطواتك',
    effectText: 'يترك الاندفاع جمر رمال يحرق الأعداء المطاردين',
    rarity: 'rare',
    icon: 'trail',
    apply: (p) => {
      p.modifiers.emberDashTrail = true;
    },
  },
  {
    id: 'split_beam',
    title: 'الشعاع المتفرّع',
    subtitle: 'انشطار ضوئي عند الاصطدام',
    effectText: 'تنشطر طلقاتك عند الإصابة إلى شظيتين جانبيتين',
    rarity: 'legendary',
    icon: 'split',
    apply: (p) => {
      p.modifiers.splitShot = true;
      p.modifiers.boltDamageBonus += 4;
    },
  },
  {
    id: 'swift_reload',
    title: 'إيقاع السيف السريع',
    subtitle: 'صدّ أسرع وهجمات متتالية',
    effectText: '-24% وقت انتظار سيف الصدّ و +12 ضرر للسيف',
    rarity: 'common',
    icon: 'tempo',
    apply: (p) => {
      p.modifiers.cleaveCooldownMult *= 0.76;
      p.cleaveCooldownMax = Math.max(0.24, PLAYER_BASE.cleaveCooldown * p.modifiers.cleaveCooldownMult);
      p.modifiers.cleaveDamageBonus += 12;
    },
  },
  {
    id: 'golden_bounty',
    title: 'كنز القافلة',
    subtitle: 'مضاعف أطول وغنائم أكبر',
    effectText: '+50% مدة بقاء المضاعف و +20% نقاط الجواهر',
    rarity: 'common',
    icon: 'bounty',
    apply: (p) => {
      p.modifiers.comboDurationMult *= 1.5;
      p.modifiers.gemValueMult *= 1.2;
    },
  },
];

export const HIGH_SCORE_STORAGE_KEY = 'oasis_guardian_best_score_v1';
export const ACHIEVEMENTS_STORAGE_KEY = 'oasis_guardian_achievements_v1';
