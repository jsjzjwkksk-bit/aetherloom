export type GamePhase = 'title' | 'playing' | 'upgrade' | 'paused' | 'victory' | 'defeat';

export type WorldId = 'oasis' | 'tomb' | 'crystal' | 'ember' | 'sunken';

export type DifficultyId = 'easy' | 'normal' | 'nightmare';

export type WeaponId = 'bow' | 'spear' | 'bomb';

export type UpgradeRarity = 'common' | 'rare' | 'legendary';

export type WaveEventType = 'none' | 'sandstorm' | 'caravan';

export type SandboxTool = 'play' | 'spawn_enemy' | 'place_pillar' | 'erase_pillar';

export type EnemyArchetype =
  | 'stalker'
  | 'archer'
  | 'charger'
  | 'weaver'
  | 'sovereign'
  // 10 new regular enemies
  | 'scorpion'
  | 'bomber'
  | 'shieldbearer'
  | 'mummy'
  | 'wraith'
  | 'crystal_turret'
  | 'imp'
  | 'magma_beast'
  | 'sand_mage'
  | 'scarab_queen'
  // 4 new world bosses
  | 'pharaoh_boss'
  | 'crystal_boss'
  | 'ember_boss'
  | 'mirage_boss';

export type EnemyAIState =
  | 'spawning'
  | 'approach'
  | 'strafe'
  | 'telegraph'
  | 'attack'
  | 'recover'
  | 'ko';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Pillar {
  id: string;
  x: number;
  y: number;
  radius: number;
  custom?: boolean;
}

export interface PlayerModifiers {
  boltSpeedMult: number;
  boltDamageBonus: number;
  fireRateMult: number;
  cleaveRadiusMult: number;
  cleaveDamageBonus: number;
  dashCooldownMult: number;
  moveSpeedMult: number;
  twinShot: boolean;
  dashShockwave: boolean;
  // New additive upgrade modifiers
  pierceCount: number;
  critChance: number;
  lifeStealEveryKills: number;
  magnetRadiusMult: number;
  gemValueMult: number;
  waveAegis: boolean;
  ricochetBounces: number;
  burnCleave: boolean;
  emberDashTrail: boolean;
  splitShot: boolean;
  cleaveCooldownMult: number;
  comboDurationMult: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facingAngle: number;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  invulnTimer: number;
  hitFlashTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashCooldownMax: number;
  dashDirX: number;
  dashDirY: number;
  dashBufferTimer: number;
  shootCooldown: number;
  cleaveTimer: number;
  cleaveCooldown: number;
  cleaveCooldownMax: number;
  cleaveAngle: number;
  cleaveBufferTimer: number;
  cleaveDirSign: number;
  walkDistance: number;
  scaleX: number;
  scaleY: number;
  recoil: number;
  weapon: WeaponId;
  speedBuffTimer: number;
  magnetBuffTimer: number;
  killsSinceHeal: number;
  modifiers: PlayerModifiers;
}

export interface Enemy {
  id: number;
  archetype: EnemyArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  facingAngle: number;
  aiState: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  hasAttackToken: boolean;
  hitFlashTimer: number;
  knockVx: number;
  knockVy: number;
  targetX: number;
  targetY: number;
  strafeDir: number;
  orbitAngle: number;
  scaleX: number;
  scaleY: number;
  koDuration: number;
  scoreValue: number;
  phase: number;
  // New additive fields
  burnTimer: number;
  burnTickTimer: number;
  burstRemaining: number;
  isBoss: boolean;
  hasFrontShield: boolean;
  elite?: boolean;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  deflected: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  // Additive projectile features
  pierceLeft?: number;
  bouncesLeft?: number;
  explosiveRadius?: number;
  homingStrength?: number;
  splitOnHit?: boolean;
  weaponKind?: WeaponId;
  hitEnemyIds?: number[];
}

export interface HazardZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  windupDuration: number;
  activeDuration: number;
  detonated: boolean;
  damageDealt: boolean;
  kind?: 'vortex' | 'tomb_beam' | 'crystal_shard' | 'magma_geyser' | 'quicksand' | 'bomb_blast' | 'ember_patch';
  damagesEnemies?: boolean;
}

export type PickupKind = 'gem' | 'big_gem' | 'heal' | 'buff_speed' | 'buff_shield' | 'buff_magnet';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
  bobPhase: number;
}

export type UpgradeIconKind =
  | 'sun'
  | 'blade'
  | 'wind'
  | 'heart'
  | 'twin'
  | 'storm'
  | 'pierce'
  | 'crit'
  | 'siphon'
  | 'magnet'
  | 'shield'
  | 'ricochet'
  | 'vessel'
  | 'flame'
  | 'trail'
  | 'split'
  | 'tempo'
  | 'bounty';

export interface UpgradeOption {
  id: string;
  title: string;
  subtitle: string;
  effectText: string;
  rarity: UpgradeRarity;
  icon: UpgradeIconKind;
  apply: (player: PlayerState) => void;
}

export interface SandboxState {
  active: boolean;
  tool: SandboxTool;
  selectedEnemy: EnemyArchetype;
  godMode: boolean;
  timeScale: number;
  freezeEnemies: boolean;
  activeUpgradeIds: string[];
  customPillarCount: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  score: number;
  bestScore: number;
  combo: number;
  wave: number;
  totalWaves: number;
  worldId: WorldId;
  worldName: string;
  worldWave: number;
  enemiesRemaining: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  muted: boolean;
  weapon: WeaponId;
  difficulty: DifficultyId;
  speedBuffActive: boolean;
  magnetBuffActive: boolean;
  waveEvent: WaveEventType;
  waveEventLabel: string;
  upgradeChoices: UpgradeOption[];
  waveBannerText: string;
  waveBannerTimer: number;
  sandbox: SandboxState;
  recentAchievement: AchievementDef | null;
}

export interface RunSnapshot {
  outcome: 'victory' | 'defeat';
  score: number;
  bestScore: number;
  isNewBest: boolean;
  waveReached: number;
  totalWaves: number;
  worldName: string;
  enemiesDefeated: number;
  deflections: number;
  elapsedSeconds: number;
  damageTaken: number;
  difficulty: DifficultyId;
}

export interface WaveEntry {
  archetype: EnemyArchetype;
  count: number;
}

export interface WaveDefinition {
  waveNumber: number;
  worldId: WorldId;
  title: string;
  entries: WaveEntry[];
  spawnInterval: number;
  maxConcurrent: number;
  maxAttackTokens: number;
  enemySpeedScale: number;
}
