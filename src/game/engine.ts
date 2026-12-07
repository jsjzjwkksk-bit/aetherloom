import { ACHIEVEMENTS, loadUnlockedAchievements, saveUnlockedAchievements } from './achievements';
import { GameAudio } from './audio';
import {
  ARENA_MARGIN,
  BOSS_NAMES,
  COURTYARD_PILLARS,
  DIFFICULTY_CONFIG,
  HIGH_SCORE_STORAGE_KEY,
  OASIS_POOL,
  PALETTE,
  PLAYER_BASE,
  SPAWN_PORTALS,
  UPGRADE_CATALOG,
  WAVES,
  WEAPON_DEFS,
  WEAPON_ORDER,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import { FloaterPool, ParticlePool } from './particles';
import { renderGameWorld, type RenderContextState } from './renderer';
import {
  applyPlayerDamage,
  buildWaveSpawnQueue,
  canAcquireAttackToken,
  circlesOverlap,
  clamp,
  computeDesiredSteering,
  computeScoreAward,
  computeShieldedDamage,
  createEnemyFromArchetype,
  createInitialPlayer,
  deflectProjectile,
  distanceSq,
  isBossArchetype,
  isWithinCleaveArc,
  pickUpgradeChoices,
  recomputePlayerFromUpgrades,
  resolveArenaAndObstacles,
  rollCriticalDamage,
  tryRicochetProjectile,
} from './rules';
import type {
  AchievementDef,
  DifficultyId,
  Enemy,
  EnemyArchetype,
  GamePhase,
  HazardZone,
  HudSnapshot,
  Pickup,
  PickupKind,
  Pillar,
  PlayerState,
  Projectile,
  RunSnapshot,
  SandboxState,
  SandboxTool,
  UpgradeOption,
  WaveEventType,
  WeaponId,
  WorldId,
} from './types';
import { WORLD_THEMES } from './worlds';

export interface EngineCallbacks {
  onHudChange: (hud: HudSnapshot) => void;
  onRunEnd: (snapshot: RunSnapshot) => void;
  onFastMeters?: (dashRatio: number, cleaveRatio: number, bossGhostRatio: number) => void;
  onAchievementsChange?: (unlockedIds: string[]) => void;
}

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export class OasisGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private audio = new GameAudio();

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver | null = null;
  private viewport: ViewportTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  };

  // Game State
  private phase: GamePhase = 'title';
  private worldId: WorldId = 'oasis';
  private difficulty: DifficultyId = 'normal';
  private worldTime = 0;
  private runElapsed = 0;
  private hitstopTimer = 0;
  private endBeatTimer = 0;
  private pendingEndOutcome: 'victory' | 'defeat' | null = null;

  private trauma = 0;
  private shakeX = 0;
  private shakeY = 0;
  private waveBannerText = '';
  private waveBannerTimer = 0;

  private player: PlayerState = createInitialPlayer();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private hazards: HazardZone[] = [];
  private pickups: Pickup[] = [];
  private customPillars: Pillar[] = [];
  private particles = new ParticlePool(360);
  private floaters = new FloaterPool(36);

  // Wave, World Hazards & Events
  private waveIndex = 0;
  private spawnQueue: EnemyArchetype[] = [];
  private spawnTimer = 0;
  private nextEntityId = 1;
  private portalCursor = 0;
  private upgradeChoices: UpgradeOption[] = [];
  private bossGhostHp = 560;
  private envHazardTimer = 4.0;
  private waveEvent: WaveEventType = 'none';
  private waveDamageTaken = 0;

  // Run telemetry
  private score = 0;
  private bestScore = 0;
  private combo = 1;
  private comboTimer = 0;
  private enemiesDefeated = 0;
  private deflections = 0;
  private damageTaken = 0;

  // Achievements
  private unlockedAchievements: Set<string>;
  private recentAchievement: AchievementDef | null = null;
  private recentAchievementTimer = 0;

  // Sandbox state
  private sandbox: SandboxState = {
    active: false,
    tool: 'play',
    selectedEnemy: 'stalker',
    godMode: false,
    timeScale: 1,
    freezeEnemies: false,
    activeUpgradeIds: [],
    customPillarCount: 0,
  };

  // Unified input hub
  private heldKeys = new Set<string>();
  private pointerWorldX = WORLD_WIDTH * 0.5;
  private pointerWorldY = WORLD_HEIGHT * 0.35;
  private pointerActive = false;
  private mousePrimaryDown = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualFire = false;

  // Ambient dust motes
  private ambientMotes: Array<{ x: number; y: number; vx: number; vy: number; r: number; a: number }> = [];

  private lastHudKey = '';

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.bestScore = this.loadBestScore();
    this.unlockedAchievements = new Set(loadUnlockedAchievements());

    for (let i = 0; i < 36; i++) {
      this.ambientMotes.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        vx: -14 - Math.random() * 18,
        vy: 6 + Math.random() * 10,
        r: 1.5 + Math.random() * 2.4,
        a: 0.16 + Math.random() * 0.3,
      });
    }

    this.bindEvents();
    this.updateCanvasSize();
    this.syncBodyState();
    this.callbacks.onAchievementsChange?.(Array.from(this.unlockedAchievements));
    this.emitHud(true);
    this.startLoop();
  }

  private getAllPillars(): Pillar[] {
    if (this.customPillars.length === 0) return COURTYARD_PILLARS;
    return [...COURTYARD_PILLARS, ...this.customPillars];
  }

  private loadBestScore(): number {
    try {
      const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(score: number): void {
    if (this.sandbox.active) return;
    try {
      window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.floor(score)));
    } catch {
      // Ignore storage quota errors
    }
  }

  private unlockAchievement(id: string): void {
    if (this.sandbox.active || this.unlockedAchievements.has(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.unlockedAchievements.add(id);
    const list = Array.from(this.unlockedAchievements);
    saveUnlockedAchievements(list);
    this.recentAchievement = def;
    this.recentAchievementTimer = 3.6;
    this.audio.playAchievement();
    this.callbacks.onAchievementsChange?.(list);
    this.emitHud(true);
  }

  private syncBodyState(): void {
    const bodyState =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'paused'
          ? 'paused'
          : this.phase === 'victory' || this.phase === 'defeat'
            ? 'gameover'
            : 'playing';
    document.body.dataset.state = bodyState;
  }

  public setDifficulty(difficulty: DifficultyId): void {
    this.difficulty = difficulty;
    this.emitHud(true);
  }

  public setWeapon(weapon: WeaponId): void {
    this.audio.unlock();
    this.player.weapon = weapon;
    this.floaters.spawn(this.player.x, this.player.y - 28, WEAPON_DEFS[weapon].name, WEAPON_DEFS[weapon].color, 1.0);
    this.emitHud(true);
  }

  public cycleWeapon(): void {
    const idx = WEAPON_ORDER.indexOf(this.player.weapon);
    const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
    this.setWeapon(next);
  }

  public startNewGame(fromUserGesture = true): void {
    if (fromUserGesture) {
      this.audio.unlock();
    }
    this.clearInputs();
    this.blurActiveElement();

    this.sandbox = {
      active: false,
      tool: 'play',
      selectedEnemy: 'stalker',
      godMode: false,
      timeScale: 1,
      freezeEnemies: false,
      activeUpgradeIds: [],
      customPillarCount: 0,
    };
    this.customPillars = [];

    this.phase = 'playing';
    this.worldId = 'oasis';
    this.audio.setWorld('oasis');
    this.runElapsed = 0;
    this.hitstopTimer = 0;
    this.endBeatTimer = 0;
    this.pendingEndOutcome = null;
    this.trauma = 0;

    this.player = createInitialPlayer();
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.particles.clear();
    this.floaters.clear();

    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.enemiesDefeated = 0;
    this.deflections = 0;
    this.damageTaken = 0;
    this.waveDamageTaken = 0;
    this.upgradeChoices = [];
    this.bossGhostHp = 560;
    this.waveEvent = 'none';

    this.beginWave(0);
    this.syncBodyState();
    this.emitHud(true);
  }

  // SANDBOX MODE API ("وضع الحرية")
  public startSandbox(): void {
    this.audio.unlock();
    this.clearInputs();
    this.blurActiveElement();

    this.phase = 'playing';
    this.worldId = 'oasis';
    this.audio.setWorld('oasis');
    this.runElapsed = 0;
    this.hitstopTimer = 0;
    this.endBeatTimer = 0;
    this.pendingEndOutcome = null;
    this.trauma = 0;

    this.player = createInitialPlayer();
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.customPillars = [];
    this.spawnQueue = [];
    this.particles.clear();
    this.floaters.clear();

    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.enemiesDefeated = 0;
    this.deflections = 0;
    this.damageTaken = 0;
    this.upgradeChoices = [];
    this.waveEvent = 'none';
    this.waveBannerText = 'وضع الحرية · اختبر العوالم والأعداء بحرية كاملة';
    this.waveBannerTimer = 2.6;

    this.sandbox = {
      active: true,
      tool: 'play',
      selectedEnemy: 'stalker',
      godMode: true,
      timeScale: 1,
      freezeEnemies: false,
      activeUpgradeIds: [],
      customPillarCount: 0,
    };

    this.syncBodyState();
    this.emitHud(true);
  }

  public setSandboxWorld(worldId: WorldId): void {
    if (!this.sandbox.active) return;
    this.worldId = worldId;
    this.audio.setWorld(worldId);
    this.waveBannerText = WORLD_THEMES[worldId].name;
    this.waveBannerTimer = 1.8;
    this.emitHud(true);
  }

  public setSandboxTool(tool: SandboxTool): void {
    if (!this.sandbox.active) return;
    this.sandbox = { ...this.sandbox, tool };
    this.emitHud(true);
  }

  public setSandboxSelectedEnemy(archetype: EnemyArchetype): void {
    if (!this.sandbox.active) return;
    this.sandbox = { ...this.sandbox, selectedEnemy: archetype, tool: 'spawn_enemy' };
    this.emitHud(true);
  }

  public setSandboxGodMode(enabled: boolean): void {
    if (!this.sandbox.active) return;
    this.sandbox = { ...this.sandbox, godMode: enabled };
    if (enabled) this.player.hp = this.player.maxHp;
    this.emitHud(true);
  }

  public setSandboxTimeScale(scale: number): void {
    if (!this.sandbox.active) return;
    this.sandbox = { ...this.sandbox, timeScale: clamp(scale, 0.25, 3) };
    this.emitHud(true);
  }

  public setSandboxFreezeEnemies(frozen: boolean): void {
    if (!this.sandbox.active) return;
    this.sandbox = { ...this.sandbox, freezeEnemies: frozen };
    this.emitHud(true);
  }

  public toggleSandboxUpgrade(upgradeId: string): void {
    if (!this.sandbox.active) return;
    const exists = this.sandbox.activeUpgradeIds.includes(upgradeId);
    const nextIds = exists
      ? this.sandbox.activeUpgradeIds.filter((id) => id !== upgradeId)
      : [...this.sandbox.activeUpgradeIds, upgradeId];
    recomputePlayerFromUpgrades(this.player, nextIds);
    this.sandbox = { ...this.sandbox, activeUpgradeIds: nextIds };
    this.emitHud(true);
  }

  public clearSandboxEnemies(): void {
    if (!this.sandbox.active) return;
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.emitHud(true);
  }

  public clearCustomPillars(): void {
    if (!this.sandbox.active) return;
    this.customPillars = [];
    this.sandbox = { ...this.sandbox, customPillarCount: 0 };
    this.emitHud(true);
  }

  public spawnSandboxEnemyAt(archetype: EnemyArchetype, wx: number, wy: number): void {
    if (!this.sandbox.active) return;
    const clampedX = clamp(wx, ARENA_MARGIN + 36, WORLD_WIDTH - ARENA_MARGIN - 36);
    const clampedY = clamp(wy, ARENA_MARGIN + 36, WORLD_HEIGHT - ARENA_MARGIN - 36);
    const enemy = createEnemyFromArchetype(this.nextEntityId++, archetype, clampedX, clampedY, 1, 1);
    enemy.stateTimer = 0.35; // Snappy spawn in sandbox
    if (enemy.isBoss) {
      this.bossGhostHp = enemy.maxHp;
    }
    this.enemies.push(enemy);
    this.particles.burst(clampedX, clampedY, 14, 40, 150, PALETTE.sunGold, 3, 6, 0.25, 0.48);
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.phase = 'title';
    this.worldId = 'oasis';
    this.audio.setWorld('oasis');
    this.sandbox = { ...this.sandbox, active: false, tool: 'play' };
    this.customPillars = [];
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.particles.clear();
    this.floaters.clear();
    this.waveEvent = 'none';
    this.player = createInitialPlayer();
    this.player.x = WORLD_WIDTH * 0.34;
    this.player.y = WORLD_HEIGHT * 0.62;
    this.player.facingAngle = -Math.PI * 0.18;
    this.syncBodyState();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.clearInputs();
      this.phase = 'paused';
      this.syncBodyState();
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.clearInputs();
      this.blurActiveElement();
      this.phase = 'playing';
      this.syncBodyState();
      this.emitHud(true);
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public selectUpgrade(upgradeId: string): void {
    if (this.phase !== 'upgrade') return;
    const choice = this.upgradeChoices.find((u) => u.id === upgradeId);
    if (!choice) return;
    this.audio.unlock();
    choice.apply(this.player);
    this.audio.playPickup(8);
    this.particles.burst(this.player.x, this.player.y, 20, 60, 220, PALETTE.sunGold, 3, 6, 0.3, 0.6, 'spark');
    this.floaters.spawn(this.player.x, this.player.y - 34, choice.title, PALETTE.sunBright, 1.15);

    this.upgradeChoices = [];
    this.clearInputs();
    this.blurActiveElement();
    this.phase = 'playing';
    this.beginWave(this.waveIndex + 1);
    this.syncBodyState();
    this.emitHud(true);
  }

  public setVirtualMove(dx: number, dy: number): void {
    this.virtualMoveX = clamp(dx, -1, 1);
    this.virtualMoveY = clamp(dy, -1, 1);
  }

  public setVirtualFire(active: boolean): void {
    this.audio.unlock();
    this.virtualFire = active;
  }

  public triggerDash(): void {
    this.audio.unlock();
    if (this.phase === 'playing') {
      this.player.dashBufferTimer = 0.14;
    }
  }

  public triggerCleave(): void {
    this.audio.unlock();
    if (this.phase === 'playing') {
      this.player.cleaveBufferTimer = 0.14;
    }
  }

  private blurActiveElement(): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.mousePrimaryDown = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualFire = false;
  }

  private beginWave(index: number): void {
    this.waveIndex = index;
    const def = WAVES[index];
    const diffCfg = DIFFICULTY_CONFIG[this.difficulty];
    const prevWorld = this.worldId;

    this.worldId = def.worldId;
    this.audio.setWorld(this.worldId);
    this.waveDamageTaken = 0;

    // Regenerate Oasis Aegis shield at start of every wave if unlocked
    if (this.player.modifiers.waveAegis && this.player.shieldCharges < 1) {
      this.player.shieldCharges = 1;
    }

    // World transition recovery + announcement when entering a new world!
    if (prevWorld !== this.worldId && index > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
      this.floaters.spawn(this.player.x, this.player.y - 36, '+2 صحة · عالم جديد', PALETTE.oasisFoam, 1.2);
    }

    this.spawnQueue = buildWaveSpawnQueue(def, diffCfg.extraCountFactor);
    this.spawnTimer = index === 0 ? 1.1 : 0.75;
    this.waveBannerText = `${WORLD_THEMES[this.worldId].name} · الموجة ${def.waveNumber} (${def.title})`;
    this.waveBannerTimer = 2.6;
    this.envHazardTimer = Math.max(3.5, WORLD_THEMES[this.worldId].hazardInterval);

    // Random mid-wave event on non-boss waves (Wave >= 2)
    this.waveEvent = 'none';
    const isBossWave = (def.waveNumber % 5) === 0;
    if (!isBossWave && def.waveNumber >= 2) {
      const roll = Math.random();
      if (roll < 0.17) {
        this.waveEvent = 'sandstorm';
      } else if (roll < 0.32) {
        this.waveEvent = 'caravan';
        this.spawnCaravanRewards();
      }
    }
  }

  private spawnCaravanRewards(): void {
    const spots = [
      { x: WORLD_WIDTH * 0.28, y: WORLD_HEIGHT * 0.5 },
      { x: WORLD_WIDTH * 0.72, y: WORLD_HEIGHT * 0.5 },
      { x: WORLD_WIDTH * 0.5, y: WORLD_HEIGHT * 0.24 },
    ];
    const buffs: PickupKind[] = ['buff_speed', 'buff_shield', 'buff_magnet'];
    this.pickups.push({
      id: this.nextEntityId++,
      kind: 'big_gem',
      x: spots[0].x,
      y: spots[0].y,
      vx: 0,
      vy: 0,
      value: 100,
      life: 16,
      bobPhase: 0,
    });
    this.pickups.push({
      id: this.nextEntityId++,
      kind: 'big_gem',
      x: spots[1].x,
      y: spots[1].y,
      vx: 0,
      vy: 0,
      value: 100,
      life: 16,
      bobPhase: 1.5,
    });
    this.pickups.push({
      id: this.nextEntityId++,
      kind: buffs[Math.floor(Math.random() * buffs.length)],
      x: spots[2].x,
      y: spots[2].y,
      vx: 0,
      vy: 0,
      value: 1,
      life: 16,
      bobPhase: 2.5,
    });
    this.floaters.spawn(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.24 - 22, 'قافلة الكنز!', PALETTE.sunBright, 1.25);
  }

  private bindEvents(): void {
    this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private updateCanvasSize(): void {
    const parent = this.canvas.parentElement;
    const cssW = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    const cssH = Math.max(240, parent ? parent.clientHeight : window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;

    const scale = Math.min(cssW / WORLD_WIDTH, cssH / WORLD_HEIGHT);
    this.viewport = {
      scale,
      offsetX: (cssW - WORLD_WIDTH * scale) * 0.5,
      offsetY: (cssH - WORLD_HEIGHT * scale) * 0.5,
      width: cssW,
      height: cssH,
    };
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.viewport.offsetX) / this.viewport.scale,
      y: (sy - this.viewport.offsetY) / this.viewport.scale,
    };
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.pointerWorldX = world.x;
    this.pointerWorldY = world.y;
    this.pointerActive = true;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.pointerWorldX = world.x;
    this.pointerWorldY = world.y;
    this.pointerActive = true;

    if (this.phase !== 'playing') return;

    // Sandbox interactive arena tools on left click
    if (this.sandbox.active && e.button === 0 && this.sandbox.tool !== 'play') {
      if (this.sandbox.tool === 'spawn_enemy') {
        this.spawnSandboxEnemyAt(this.sandbox.selectedEnemy, world.x, world.y);
      } else if (this.sandbox.tool === 'place_pillar') {
        const px = clamp(world.x, ARENA_MARGIN + 36, WORLD_WIDTH - ARENA_MARGIN - 36);
        const py = clamp(world.y, ARENA_MARGIN + 36, WORLD_HEIGHT - ARENA_MARGIN - 36);
        // Avoid placing directly on top of player or oasis center
        if (
          !circlesOverlap(px, py, 32, this.player.x, this.player.y, this.player.radius + 12) &&
          !circlesOverlap(px, py, 32, OASIS_POOL.x, OASIS_POOL.y, OASIS_POOL.rx)
        ) {
          this.customPillars.push({
            id: `custom-${this.nextEntityId++}`,
            x: px,
            y: py,
            radius: 30,
            custom: true,
          });
          this.sandbox = { ...this.sandbox, customPillarCount: this.customPillars.length };
          this.particles.burst(px, py, 10, 30, 100, PALETTE.bronze, 3, 5, 0.2, 0.4);
          this.emitHud(true);
        }
      } else if (this.sandbox.tool === 'erase_pillar') {
        const idx = this.customPillars.findIndex((p) => circlesOverlap(p.x, p.y, p.radius + 14, world.x, world.y, 12));
        if (idx >= 0) {
          const removed = this.customPillars[idx];
          this.customPillars.splice(idx, 1);
          this.sandbox = { ...this.sandbox, customPillarCount: this.customPillars.length };
          this.particles.burst(removed.x, removed.y, 10, 30, 110, PALETTE.sandDark, 3, 5, 0.2, 0.4);
          this.emitHud(true);
        }
      }
      return;
    }

    if (e.button === 2) {
      this.player.cleaveBufferTimer = 0.14;
    } else if (e.button === 0) {
      this.mousePrimaryDown = true;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 0) {
      this.mousePrimaryDown = false;
    }
  };

  private handleBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    const isFresh = !this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (this.phase === 'title') {
      if (isFresh && (code === 'Enter' || code === 'Space')) {
        this.startNewGame();
      }
      return;
    }

    if (isFresh && code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (isFresh && (code === 'Escape' || code === 'KeyP')) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (isFresh && code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      if (this.sandbox.active) {
        this.startSandbox();
      } else {
        this.startNewGame();
      }
      return;
    }

    if (this.phase === 'victory' || this.phase === 'defeat') {
      if (isFresh && (code === 'Enter' || code === 'Space')) {
        this.startNewGame();
      }
      return;
    }

    if (this.phase === 'upgrade' && isFresh) {
      if (code === 'Digit1' && this.upgradeChoices[0]) this.selectUpgrade(this.upgradeChoices[0].id);
      if (code === 'Digit2' && this.upgradeChoices[1]) this.selectUpgrade(this.upgradeChoices[1].id);
      if (code === 'Digit3' && this.upgradeChoices[2]) this.selectUpgrade(this.upgradeChoices[2].id);
      return;
    }

    if (this.phase !== 'playing') return;

    if (isFresh) {
      this.audio.unlock();
      if (code === 'Space') {
        this.player.dashBufferTimer = 0.14;
      } else if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        this.player.cleaveBufferTimer = 0.14;
      } else if (code === 'KeyQ') {
        this.cycleWeapon();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private addTrauma(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  private triggerHitstop(duration: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, duration);
  }

  private update(dt: number): void {
    this.worldTime += dt;

    if (this.recentAchievementTimer > 0) {
      this.recentAchievementTimer -= dt;
      if (this.recentAchievementTimer <= 0) {
        this.recentAchievement = null;
        this.emitHud(true);
      }
    }

    // Ambient motes (faster during sandstorm event)
    const stormMult = this.waveEvent === 'sandstorm' ? 3.2 : 1;
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.x += m.vx * dt * stormMult;
      m.y += m.vy * dt * stormMult;
      if (m.x < -10) m.x = WORLD_WIDTH + 10;
      if (m.y > WORLD_HEIGHT + 10) m.y = -10;
    }

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
      const mag = this.trauma * this.trauma * 15;
      this.shakeX = (Math.random() * 2 - 1) * mag;
      this.shakeY = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.particles.update(dt);
    this.floaters.update(dt);

    if (this.phase === 'title') {
      this.player.x = WORLD_WIDTH * 0.34;
      this.player.y = WORLD_HEIGHT * 0.62;
      this.player.facingAngle = -Math.PI * 0.18 + Math.sin(this.worldTime * 0.8) * 0.14;
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    if (this.player.hitFlashTimer > 0) {
      this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
    }
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].hitFlashTimer > 0) {
        this.enemies[i].hitFlashTimer = Math.max(0, this.enemies[i].hitFlashTimer - dt);
      }
    }

    if (this.pendingEndOutcome) {
      this.endBeatTimer -= dt;
      if (this.endBeatTimer <= 0) {
        this.finalizeRun(this.pendingEndOutcome);
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const simDt = dt * (this.sandbox.active ? this.sandbox.timeScale : 1);
    this.runElapsed += simDt;

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    }

    if (this.combo > 1) {
      this.comboTimer -= simDt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    this.updatePlayer(simDt);
    if (!this.sandbox.active) {
      this.updateWaveSpawner(simDt);
      this.updateWorldEnvironmentalHazards(simDt);
    }
    if (!this.sandbox.active || !this.sandbox.freezeEnemies) {
      this.updateEnemies(simDt);
    }
    this.updateProjectiles(simDt);
    this.updateHazards(simDt);
    this.updatePickups(simDt);
    if (!this.sandbox.active) {
      this.checkWaveCompletion();
    }

    const boss = this.enemies.find((e) => e.isBoss && e.aiState !== 'ko');
    if (boss) {
      this.bossGhostHp += (boss.hp - this.bossGhostHp) * Math.min(1, simDt * 3.8);
    }

    if (this.callbacks.onFastMeters) {
      const dashRatio = 1 - clamp(this.player.dashCooldown / this.player.dashCooldownMax, 0, 1);
      const cleaveRatio = 1 - clamp(this.player.cleaveCooldown / this.player.cleaveCooldownMax, 0, 1);
      const bossGhostRatio = boss ? clamp(this.bossGhostHp / boss.maxHp, 0, 1) : 0;
      this.callbacks.onFastMeters(dashRatio, cleaveRatio, bossGhostRatio);
    }

    this.emitHud(false);
  }

  private updateWorldEnvironmentalHazards(dt: number): void {
    const theme = WORLD_THEMES[this.worldId];
    if (theme.hazardKind === 'none' || theme.hazardInterval <= 0) return;

    this.envHazardTimer -= dt;
    if (this.envHazardTimer <= 0) {
      this.envHazardTimer = theme.hazardInterval;
      // Place environmental hazard with fair telegraph near player or courtyard
      const offsetAng = Math.random() * Math.PI * 2;
      const offsetDist = 40 + Math.random() * 110;
      const hx = clamp(this.player.x + Math.cos(offsetAng) * offsetDist, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70);
      const hy = clamp(this.player.y + Math.sin(offsetAng) * offsetDist, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70);
      this.hazards.push({
        id: this.nextEntityId++,
        x: hx,
        y: hy,
        radius: theme.hazardKind === 'magma_geyser' ? 72 : 62,
        elapsed: 0,
        windupDuration: 0.92,
        activeDuration: 0.34,
        detonated: false,
        damageDealt: false,
        kind: theme.hazardKind,
      });
      this.audio.playTelegraph('vortex');
    }
  }

  private getNearestLivingEnemy(): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = Infinity;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.aiState === 'ko') continue;
      const d2 = distanceSq(this.player.x, this.player.y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.shootCooldown = Math.max(0, p.shootCooldown - dt);
    p.cleaveCooldown = Math.max(0, p.cleaveCooldown - dt);
    p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);
    p.cleaveBufferTimer = Math.max(0, p.cleaveBufferTimer - dt);
    p.speedBuffTimer = Math.max(0, p.speedBuffTimer - dt);
    p.magnetBuffTimer = Math.max(0, p.magnetBuffTimer - dt);
    p.recoil = Math.max(0, p.recoil - dt * 12);

    const damp = Math.min(1, dt * 14);
    p.scaleX += (1 - p.scaleX) * damp;
    p.scaleY += (1 - p.scaleY) * damp;

    let mx = this.virtualMoveX;
    let my = this.virtualMoveY;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) mx -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) mx += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) my -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) my += 1;

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const keyboardShoot = this.heldKeys.has('KeyJ') || this.heldKeys.has('KeyF');
    if (this.pointerActive && !keyboardShoot && !this.virtualFire) {
      p.facingAngle = Math.atan2(this.pointerWorldY - p.y, this.pointerWorldX - p.x);
    } else {
      const target = this.getNearestLivingEnemy();
      if (target) {
        p.facingAngle = Math.atan2(target.y - p.y, target.x - p.x);
      } else if (len > 0.15) {
        p.facingAngle = Math.atan2(my, mx);
      }
    }

    if (p.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashBufferTimer = 0;
      p.dashTimer = PLAYER_BASE.dashDuration;
      p.dashCooldown = p.dashCooldownMax;
      if (len > 0.15) {
        p.dashDirX = mx;
        p.dashDirY = my;
      } else {
        p.dashDirX = Math.cos(p.facingAngle);
        p.dashDirY = Math.sin(p.facingAngle);
      }
      p.scaleX = 1.28;
      p.scaleY = 0.76;
      this.audio.playDash();
      this.particles.directionalBurst(
        p.x,
        p.y,
        Math.atan2(-p.dashDirY, -p.dashDirX),
        0.9,
        10,
        70,
        190,
        PALETTE.oasisFoam,
      );
      if (p.modifiers.emberDashTrail) {
        this.spawnEmberPatch(p.x, p.y);
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * PLAYER_BASE.dashSpeed;
      p.vy = p.dashDirY * PLAYER_BASE.dashSpeed;
      if (Math.random() < 0.7) {
        this.particles.spawn(p.x, p.y, -p.vx * 0.15, -p.vy * 0.15, 7, 0.2, '#2DD4BF', 'circle', 0.88);
      }
      if (p.modifiers.emberDashTrail && Math.random() < 0.45) {
        this.spawnEmberPatch(p.x, p.y);
      }
      if (p.dashTimer <= 0 && p.modifiers.dashShockwave) {
        this.triggerDashShockwave();
      }
    } else {
      const speedBuff = p.speedBuffTimer > 0 ? 1.35 : 1;
      const moveSpeed = PLAYER_BASE.speed * p.modifiers.moveSpeedMult * speedBuff;
      p.vx = mx * moveSpeed;
      p.vy = my * moveSpeed;
    }

    const prevX = p.x;
    const prevY = p.y;
    const resolved = resolveArenaAndObstacles(
      { x: p.x + p.vx * dt, y: p.y + p.vy * dt },
      p.radius,
      this.getAllPillars(),
    );
    p.x = resolved.x;
    p.y = resolved.y;

    const moved = Math.hypot(p.x - prevX, p.y - prevY);
    p.walkDistance += moved;
    if (moved > 1.5 && p.dashTimer <= 0 && Math.random() < 0.22) {
      this.particles.spawn(p.x, p.y + 12, (Math.random() - 0.5) * 20, 8, 3.2, 0.28, '#B89562', 'circle', 0.9);
    }

    if (p.cleaveBufferTimer > 0 && p.cleaveCooldown <= 0) {
      p.cleaveBufferTimer = 0;
      p.cleaveTimer = PLAYER_BASE.cleaveDuration;
      p.cleaveCooldown = p.cleaveCooldownMax;
      p.cleaveAngle = p.facingAngle;
      p.cleaveDirSign *= -1;
      p.scaleX = 1.18;
      p.scaleY = 0.86;
      this.executeCleave();
    }

    if (p.cleaveTimer > 0) {
      p.cleaveTimer = Math.max(0, p.cleaveTimer - dt);
    }

    const canFireWithMouse = this.mousePrimaryDown && (!this.sandbox.active || this.sandbox.tool === 'play');
    if ((canFireWithMouse || keyboardShoot || this.virtualFire) && p.shootCooldown <= 0 && p.dashTimer <= 0) {
      this.firePlayerWeapon();
    }
  }

  private spawnEmberPatch(x: number, y: number): void {
    this.hazards.push({
      id: this.nextEntityId++,
      x,
      y,
      radius: 36,
      elapsed: 0,
      windupDuration: 0,
      activeDuration: 2.2,
      detonated: true,
      damageDealt: false,
      kind: 'ember_patch',
      damagesEnemies: true,
    });
  }

  private triggerDashShockwave(): void {
    const p = this.player;
    this.particles.spawn(p.x, p.y, 0, 0, 110, 0.28, PALETTE.oasisFoam, 'ring', 1);
    this.particles.burst(p.x, p.y, 14, 90, 240, PALETTE.sunGold, 3, 5, 0.2, 0.4, 'spark');
    this.addTrauma(0.26);
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.aiState === 'ko' || e.aiState === 'spawning') continue;
      if (circlesOverlap(p.x, p.y, 115, e.x, e.y, e.radius)) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        this.damageEnemy(e, 26, Math.cos(ang) * 280, Math.sin(ang) * 280, false, p.x, p.y, true);
      }
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const wDef = WEAPON_DEFS[p.weapon];
    const speedBuff = p.speedBuffTimer > 0 ? 1.35 : 1;

    p.shootCooldown = (PLAYER_BASE.shootCooldown * wDef.cooldownMult) / (p.modifiers.fireRateMult * speedBuff);
    p.recoil = 1;
    p.scaleX = 0.92;
    p.scaleY = 1.08;

    const speed = PLAYER_BASE.boltSpeed * wDef.speedMult * p.modifiers.boltSpeedMult;
    const baseDamage = Math.round((PLAYER_BASE.boltDamage + p.modifiers.boltDamageBonus) * wDef.damageMult);
    const cos = Math.cos(p.facingAngle);
    const sin = Math.sin(p.facingAngle);

    const offsets = p.modifiers.twinShot ? [-10, 10] : [0];
    for (let i = 0; i < offsets.length; i++) {
      const lateral = offsets[i];
      const spawnX = p.x + cos * 22 - sin * lateral;
      const spawnY = p.y + sin * 22 + cos * lateral;
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        deflected: false,
        x: spawnX,
        y: spawnY,
        vx: cos * speed,
        vy: sin * speed,
        radius: wDef.radius,
        damage: baseDamage,
        life: 0,
        maxLife: p.weapon === 'bomb' ? 0.62 : 1.35,
        color: wDef.color,
        pierceLeft: wDef.basePierce + p.modifiers.pierceCount,
        bouncesLeft: p.modifiers.ricochetBounces,
        explosiveRadius: wDef.explosiveRadius,
        splitOnHit: p.modifiers.splitShot,
        weaponKind: p.weapon,
        hitEnemyIds: [],
      });
    }

    this.audio.playShoot(p.weapon);
    this.particles.directionalBurst(p.x + cos * 20, p.y + sin * 20, p.facingAngle, 0.55, 4, 70, 150, wDef.color);
  }

  private executeCleave(): void {
    const p = this.player;
    const radius = PLAYER_BASE.cleaveRadius * p.modifiers.cleaveRadiusMult;
    const damage = PLAYER_BASE.cleaveDamage + p.modifiers.cleaveDamageBonus;
    let hitAny = false;
    let deflectedAny = false;

    this.audio.playCleave();
    this.particles.directionalBurst(
      p.x + Math.cos(p.cleaveAngle) * 32,
      p.y + Math.sin(p.cleaveAngle) * 32,
      p.cleaveAngle,
      1.3,
      10,
      90,
      230,
      p.modifiers.burnCleave ? '#FB923C' : PALETTE.sunBright,
    );

    // 1. Deflect enemy projectiles inside cleave arc
    for (let i = 0; i < this.projectiles.length; i++) {
      const proj = this.projectiles[i];
      if (proj.fromPlayer) continue;
      if (
        isWithinCleaveArc(
          p.x,
          p.y,
          p.cleaveAngle,
          PLAYER_BASE.cleaveArc,
          radius + 14,
          proj.x,
          proj.y,
          proj.radius,
        )
      ) {
        this.projectiles[i] = deflectProjectile(proj, p.cleaveAngle);
        deflectedAny = true;
        this.deflections += 1;
        if (!this.sandbox.active) {
          this.score += computeScoreAward(50, this.combo, DIFFICULTY_CONFIG[this.difficulty].scoreMult);
          if (this.deflections >= 5) {
            this.unlockAchievement('deflect_master');
          }
        }
        this.bumpCombo();
        this.particles.burst(proj.x, proj.y, 12, 80, 230, PALETTE.oasisFoam, 3, 5.5, 0.2, 0.42, 'spark');
        this.floaters.spawn(proj.x, proj.y - 16, 'صدّ!', PALETTE.oasisFoam, 1.18);
      }
    }

    if (deflectedAny) {
      this.audio.playDeflect();
      this.triggerHitstop(0.045);
      this.addTrauma(0.32);
    }

    // 2. Hit enemies inside cleave arc (cleave bypasses front shield!)
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.aiState === 'ko' || e.aiState === 'spawning') continue;
      if (isWithinCleaveArc(p.x, p.y, p.cleaveAngle, PLAYER_BASE.cleaveArc, radius, e.x, e.y, e.radius)) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        const knock = e.isBoss ? 110 : 310;
        if (p.modifiers.burnCleave) {
          e.burnTimer = 3.0;
          e.burnTickTimer = 0.45;
        }
        this.damageEnemy(e, damage, Math.cos(ang) * knock, Math.sin(ang) * knock, true, p.x, p.y, true);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.triggerHitstop(0.04);
      this.addTrauma(0.28);
    }
  }

  private bumpCombo(): void {
    this.combo = clamp(this.combo + 1, 1, 10);
    this.comboTimer = 4.2 * this.player.modifiers.comboDurationMult;
    if (this.combo >= 10) {
      this.unlockAchievement('combo_legend');
    }
  }

  private updateWaveSpawner(dt: number): void {
    if (this.spawnQueue.length === 0) return;
    const waveDef = WAVES[this.waveIndex];
    const diffCfg = DIFFICULTY_CONFIG[this.difficulty];
    const activeCount = this.enemies.filter((e) => e.aiState !== 'ko').length;
    if (activeCount >= waveDef.maxConcurrent) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const archetype = this.spawnQueue.shift()!;
      const portal = this.pickFarPortal();
      const enemy = createEnemyFromArchetype(
        this.nextEntityId++,
        archetype,
        portal.x,
        portal.y,
        waveDef.enemySpeedScale * diffCfg.enemySpeedMult,
        diffCfg.enemyHpMult,
      );
      if (enemy.isBoss) {
        this.bossGhostHp = enemy.maxHp;
      }
      this.enemies.push(enemy);
      this.particles.burst(portal.x, portal.y, 12, 30, 120, '#92400E', 3, 6, 0.3, 0.55);
      this.spawnTimer = waveDef.spawnInterval * diffCfg.spawnIntervalMult;
    }
  }

  private pickFarPortal(): { x: number; y: number } {
    let chosen = SPAWN_PORTALS[this.portalCursor % SPAWN_PORTALS.length];
    for (let attempt = 0; attempt < SPAWN_PORTALS.length; attempt++) {
      const candidate = SPAWN_PORTALS[(this.portalCursor + attempt) % SPAWN_PORTALS.length];
      if (distanceSq(candidate.x, candidate.y, this.player.x, this.player.y) > 280 * 280) {
        chosen = candidate;
        this.portalCursor = (this.portalCursor + attempt + 1) % SPAWN_PORTALS.length;
        return chosen;
      }
    }
    this.portalCursor = (this.portalCursor + 1) % SPAWN_PORTALS.length;
    return chosen;
  }

  private updateEnemies(dt: number): void {
    const waveDef = WAVES[Math.min(this.waveIndex, WAVES.length - 1)];
    const maxTokens = this.sandbox.active ? 6 : waveDef.maxAttackTokens;
    const p = this.player;
    const pillars = this.getAllPillars();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      const damp = Math.min(1, dt * 12);
      e.scaleX += (1 - e.scaleX) * damp;
      e.scaleY += (1 - e.scaleY) * damp;

      if (e.aiState === 'ko') {
        e.stateTimer -= dt;
        e.x += e.knockVx * dt;
        e.y += e.knockVy * dt;
        e.knockVx *= Math.pow(0.86, dt * 60);
        e.knockVy *= Math.pow(0.86, dt * 60);
        if (e.stateTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.aiState === 'spawning') {
        e.stateTimer -= dt;
        e.facingAngle = Math.atan2(p.y - e.y, p.x - e.x);
        if (e.stateTimer <= 0) {
          e.aiState = 'approach';
          e.stateTimer = 0;
        }
        continue;
      }

      // Burn DoT tick from Blazing Blade
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.5;
          this.damageEnemy(e, 10, 0, 0, false, e.x, e.y, true);
          if (e.hp <= 0) continue;
        }
      }

      // Mummy slow passive regeneration
      if (e.archetype === 'mummy' && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + 2.5 * dt);
      }

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const angleToPlayer = Math.atan2(dy, dx);

      e.knockVx *= Math.pow(0.84, dt * 60);
      e.knockVy *= Math.pow(0.84, dt * 60);

      if (e.aiState === 'telegraph') {
        e.stateTimer -= dt;
        if (e.archetype === 'archer' || e.archetype === 'weaver' || e.archetype === 'wraith' || e.archetype === 'sand_mage') {
          e.facingAngle = angleToPlayer;
        }
        e.vx = 0;
        e.vy = 0;
        if (e.stateTimer <= 0) {
          this.fireEnemyAttack(e);
        }
      } else if (e.aiState === 'attack') {
        e.stateTimer -= dt;
        if (e.archetype === 'wraith' && e.burstRemaining > 0) {
          // Rapid 3-shot burst
          if (e.stateTimer <= 0) {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            this.spawnEnemyBolt(e.x, e.y, ang, 385, '#67E8F9', 7);
            e.burstRemaining -= 1;
            e.stateTimer = 0.14;
            if (e.burstRemaining <= 0) {
              e.hasAttackToken = false;
              e.aiState = 'recover';
              e.stateTimer = 0.45;
              e.attackCooldown = 1.9;
            }
          }
          continue;
        }

        // Active charge dash (Charger, Imp, Bosses)
        const chargeSpeed = e.archetype === 'imp' ? 560 : e.isBoss ? 550 : 490;
        e.vx = Math.cos(e.facingAngle) * chargeSpeed;
        e.vy = Math.sin(e.facingAngle) * chargeSpeed;

        if (Math.random() < 0.6) {
          this.particles.spawn(e.x, e.y + 10, -e.vx * 0.15, -e.vy * 0.15, 5, 0.25, '#D97706', 'circle');
        }

        const nextPos = resolveArenaAndObstacles(
          { x: e.x + e.vx * dt, y: e.y + e.vy * dt },
          e.radius,
          pillars,
          true,
        );
        e.x = nextPos.x;
        e.y = nextPos.y;

        if (nextPos.hitPillar || nextPos.hitWall) {
          this.addTrauma(0.28);
          this.audio.playHit(true);
          this.particles.burst(e.x, e.y, 16, 60, 210, '#C89B54', 3, 6, 0.25, 0.5);
          e.aiState = 'recover';
          e.stateTimer = e.isBoss ? 0.65 : 0.9;
          e.hasAttackToken = false;
          e.attackCooldown = e.isBoss ? 1.45 : 2.0;
          continue;
        }

        if (e.stateTimer <= 0) {
          e.aiState = 'recover';
          e.stateTimer = e.archetype === 'imp' ? 0.35 : 0.55;
          e.hasAttackToken = false;
          e.attackCooldown = e.isBoss ? 1.35 : 1.7;
        }
      } else if (e.aiState === 'recover') {
        e.stateTimer -= dt;
        e.vx = 0;
        e.vy = 0;
        if (e.stateTimer <= 0) {
          e.aiState = 'approach';
        }
      } else {
        const desired = computeDesiredSteering(e, p.x, p.y, this.worldTime);
        e.vx = desired.x;
        e.vy = desired.y;
        // Shieldbearer turns slightly slower so player can genuinely flank behind its shield!
        if (e.archetype === 'shieldbearer') {
          const delta = Math.atan2(
            Math.sin(angleToPlayer - e.facingAngle),
            Math.cos(angleToPlayer - e.facingAngle),
          );
          e.facingAngle += delta * Math.min(1, dt * 3.1);
        } else {
          e.facingAngle = angleToPlayer;
        }

        if (e.attackCooldown <= 0) {
          this.tryStartEnemyTelegraph(e, dist, angleToPlayer, maxTokens);
        }
      }

      // Soft separation between enemies (skip stationary turrets)
      let sepX = 0;
      let sepY = 0;
      if (e.archetype !== 'crystal_turret') {
        for (let j = 0; j < this.enemies.length; j++) {
          if (i === j) continue;
          const other = this.enemies[j];
          if (other.aiState === 'ko') continue;
          const sdx = e.x - other.x;
          const sdy = e.y - other.y;
          const minSep = e.radius + other.radius + 6;
          const dSq = sdx * sdx + sdy * sdy;
          if (dSq > 0.001 && dSq < minSep * minSep) {
            const d = Math.sqrt(dSq);
            const push = ((minSep - d) / minSep) * 140;
            sepX += (sdx / d) * push;
            sepY += (sdy / d) * push;
          }
        }
      }

      if (e.aiState !== 'attack' && e.archetype !== 'crystal_turret') {
        const res = resolveArenaAndObstacles(
          {
            x: e.x + (e.vx + e.knockVx + sepX) * dt,
            y: e.y + (e.vy + e.knockVy + sepY) * dt,
          },
          e.radius,
          pillars,
        );
        e.x = res.x;
        e.y = res.y;
      }

      if (circlesOverlap(e.x, e.y, e.radius * 0.86, p.x, p.y, p.radius * 0.88)) {
        this.hurtPlayer(e.x, e.y);
      }
    }
  }

  private tryStartEnemyTelegraph(
    e: Enemy,
    dist: number,
    angleToPlayer: number,
    maxTokens: number,
  ): void {
    const p = this.player;
    const hasToken = () => canAcquireAttackToken(this.enemies, maxTokens);

    if (e.archetype === 'stalker' && dist < 110) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.3;
      e.scaleX = 1.24;
      e.scaleY = 0.78;
      e.facingAngle = angleToPlayer;
    } else if (e.archetype === 'scorpion' && dist < 96) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.24;
      e.facingAngle = angleToPlayer;
    } else if (e.archetype === 'bomber' && dist < 96) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.72;
      e.hasAttackToken = true;
      this.audio.playTelegraph('bomb');
    } else if (e.archetype === 'mummy' && dist < 88) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.62;
      e.hasAttackToken = true;
      this.audio.playTelegraph('charge');
    } else if (e.archetype === 'archer' && dist < 520 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.58;
      e.hasAttackToken = true;
      this.audio.playTelegraph('ranged');
    } else if (e.archetype === 'wraith' && dist < 500 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.54;
      e.hasAttackToken = true;
      this.audio.playTelegraph('ranged');
    } else if (e.archetype === 'crystal_turret' && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.65;
      e.hasAttackToken = true;
      this.audio.playTelegraph('vortex');
    } else if (e.archetype === 'charger' && dist < 420 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.68;
      e.hasAttackToken = true;
      e.facingAngle = angleToPlayer;
      e.targetX = p.x;
      e.targetY = p.y;
      e.scaleX = 1.25;
      e.scaleY = 0.78;
      this.audio.playTelegraph('charge');
    } else if (e.archetype === 'imp' && dist < 290 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.42;
      e.hasAttackToken = true;
      e.facingAngle = angleToPlayer;
      this.audio.playTelegraph('charge');
    } else if (e.archetype === 'weaver' && dist < 480 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.52;
      e.hasAttackToken = true;
      e.targetX = p.x;
      e.targetY = p.y;
      this.audio.playTelegraph('vortex');
    } else if (e.archetype === 'magma_beast' && dist < 360 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.68;
      e.hasAttackToken = true;
      this.audio.playTelegraph('charge');
    } else if (e.archetype === 'sand_mage' && dist < 520 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.6;
      e.hasAttackToken = true;
      this.audio.playTelegraph('ranged');
    } else if (e.archetype === 'scarab_queen' && this.enemies.length < 12 && hasToken()) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.65;
      e.hasAttackToken = true;
      this.audio.playTelegraph('vortex');
    } else if (e.isBoss) {
      e.aiState = 'telegraph';
      e.stateTimer = 0.64;
      e.hasAttackToken = true;
      e.facingAngle = angleToPlayer;
      e.targetX = p.x;
      e.targetY = p.y;
      e.phase = (e.phase % 3) + 1;
      this.audio.playTelegraph(e.phase === 2 ? 'vortex' : e.phase === 3 ? 'charge' : 'ranged');
    }
  }

  private spawnEnemyBolt(
    x: number,
    y: number,
    angle: number,
    speed: number,
    color: string,
    radius = 8,
    homing = 0,
  ): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      deflected: false,
      x: x + Math.cos(angle) * 20,
      y: y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage: 1,
      life: 0,
      maxLife: 2.7,
      color,
      homingStrength: homing,
    });
  }

  private fireEnemyAttack(e: Enemy): void {
    const p = this.player;
    const angToPlayer = Math.atan2(p.y - e.y, p.x - e.x);

    if (e.archetype === 'stalker' || e.archetype === 'scorpion') {
      const spd = e.archetype === 'scorpion' ? 400 : 340;
      e.knockVx = Math.cos(e.facingAngle) * spd;
      e.knockVy = Math.sin(e.facingAngle) * spd;
      e.aiState = 'recover';
      e.stateTimer = 0.32;
      e.attackCooldown = 1.1;
      return;
    }

    if (e.archetype === 'bomber') {
      // Self-detonate in wide crimson AoE
      this.audio.playExplosion();
      this.addTrauma(0.35);
      this.particles.spawn(e.x, e.y, 0, 0, 92, 0.3, '#F97316', 'ring', 1);
      this.particles.burst(e.x, e.y, 24, 70, 260, '#EF4444', 3, 6.5, 0.25, 0.55, 'spark');
      if (circlesOverlap(e.x, e.y, 88, p.x, p.y, p.radius)) {
        this.hurtPlayer(e.x, e.y);
      }
      e.hp = 0;
      e.aiState = 'ko';
      e.hasAttackToken = false;
      e.stateTimer = 0.15;
      return;
    }

    if (e.archetype === 'mummy') {
      this.audio.playHit(true);
      this.addTrauma(0.26);
      this.particles.spawn(e.x, e.y, 0, 0, 84, 0.26, '#14B8A6', 'ring', 1);
      if (circlesOverlap(e.x, e.y, 82, p.x, p.y, p.radius)) {
        this.hurtPlayer(e.x, e.y);
      }
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.55;
      e.attackCooldown = 2.0;
      return;
    }

    if (e.archetype === 'archer') {
      this.spawnEnemyBolt(e.x, e.y, angToPlayer, 340, PALETTE.crimson, 8);
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.45;
      e.attackCooldown = 1.9;
      return;
    }

    if (e.archetype === 'wraith') {
      e.aiState = 'attack';
      e.burstRemaining = 3;
      e.stateTimer = 0;
      return;
    }

    if (e.archetype === 'crystal_turret') {
      // 8-way radial crystal ring
      const offset = (e.id % 2) * (Math.PI / 8);
      for (let k = 0; k < 8; k++) {
        this.spawnEnemyBolt(e.x, e.y, offset + (k * Math.PI) / 4, 275, '#C084FC', 8);
      }
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.5;
      e.attackCooldown = 2.25;
      return;
    }

    if (e.archetype === 'charger' || e.archetype === 'imp') {
      e.aiState = 'attack';
      e.stateTimer = e.archetype === 'imp' ? 0.34 : 0.62;
      return;
    }

    if (e.archetype === 'weaver') {
      this.hazards.push({
        id: this.nextEntityId++,
        x: clamp(p.x, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
        y: clamp(p.y, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
        radius: 66,
        elapsed: 0,
        windupDuration: 0.78,
        activeDuration: 0.3,
        detonated: false,
        damageDealt: false,
        kind: 'vortex',
      });
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.55;
      e.attackCooldown = 2.4;
      return;
    }

    if (e.archetype === 'magma_beast') {
      // Twin sequential volcanic geyser slams
      this.audio.playExplosion();
      this.addTrauma(0.28);
      for (let k = 0; k < 2; k++) {
        const ang = angToPlayer + (k === 0 ? -0.35 : 0.35);
        this.hazards.push({
          id: this.nextEntityId++,
          x: clamp(e.x + Math.cos(ang) * 120, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
          y: clamp(e.y + Math.sin(ang) * 120, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
          radius: 74,
          elapsed: 0,
          windupDuration: 0.72 + k * 0.25,
          activeDuration: 0.34,
          detonated: false,
          damageDealt: false,
          kind: 'magma_geyser',
        });
      }
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.65;
      e.attackCooldown = 2.5;
      return;
    }

    if (e.archetype === 'sand_mage') {
      // Curving homing desert orb (deflectable!)
      this.spawnEnemyBolt(e.x, e.y, angToPlayer, 250, '#F59E0B', 9, 2.3);
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.5;
      e.attackCooldown = 2.3;
      return;
    }

    if (e.archetype === 'scarab_queen') {
      for (let s = 0; s < 2; s++) {
        const ang = angToPlayer + (s === 0 ? -0.7 : 0.7);
        const sx = clamp(e.x + Math.cos(ang) * 38, ARENA_MARGIN + 30, WORLD_WIDTH - ARENA_MARGIN - 30);
        const sy = clamp(e.y + Math.sin(ang) * 38, ARENA_MARGIN + 30, WORLD_HEIGHT - ARENA_MARGIN - 30);
        const hatchling = createEnemyFromArchetype(this.nextEntityId++, 'scorpion', sx, sy, 1, 0.8);
        hatchling.stateTimer = 0.35;
        this.enemies.push(hatchling);
      }
      this.particles.burst(e.x, e.y, 12, 40, 140, '#14B8A6', 3, 5, 0.2, 0.45);
      e.hasAttackToken = false;
      e.aiState = 'recover';
      e.stateTimer = 0.7;
      e.attackCooldown = 3.8;
      return;
    }

    // 5 WORLD BOSSES (each with 3 cycling attack phases!)
    this.fireBossAttack(e, angToPlayer);
  }

  private fireBossAttack(e: Enemy, angToPlayer: number): void {
    const p = this.player;

    if (e.archetype === 'sovereign') {
      if (e.phase === 1) {
        for (let k = -2; k <= 2; k++) {
          this.spawnEnemyBolt(e.x, e.y, angToPlayer + k * 0.22, 325, PALETTE.crimson, 9);
        }
      } else if (e.phase === 2) {
        e.aiState = 'attack';
        e.stateTimer = 0.58;
        return;
      } else {
        for (let k = 0; k < 2; k++) {
          const ox = k === 0 ? 0 : Math.cos(e.facingAngle + 1.2) * 115;
          const oy = k === 0 ? 0 : Math.sin(e.facingAngle + 1.2) * 115;
          this.hazards.push({
            id: this.nextEntityId++,
            x: clamp(p.x + ox, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
            y: clamp(p.y + oy, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
            radius: 70,
            elapsed: 0,
            windupDuration: 0.82,
            activeDuration: 0.3,
            detonated: false,
            damageDealt: false,
            kind: 'vortex',
          });
        }
      }
    } else if (e.archetype === 'pharaoh_boss') {
      if (e.phase === 1) {
        // 8-way cursed teal ring
        for (let k = 0; k < 8; k++) {
          this.spawnEnemyBolt(e.x, e.y, angToPlayer + (k * Math.PI) / 4, 300, '#14B8A6', 9);
        }
      } else if (e.phase === 2) {
        // Twin tomb curses
        for (let k = -1; k <= 1; k += 2) {
          this.hazards.push({
            id: this.nextEntityId++,
            x: clamp(p.x + k * 70, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
            y: clamp(p.y, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
            radius: 68,
            elapsed: 0,
            windupDuration: 0.8,
            activeDuration: 0.34,
            detonated: false,
            damageDealt: false,
            kind: 'tomb_beam',
          });
        }
      } else {
        // Summon 2 scorpions + rapid lunge
        if (this.enemies.length < 10) {
          for (let s = 0; s < 2; s++) {
            const sc = createEnemyFromArchetype(
              this.nextEntityId++,
              'scorpion',
              clamp(e.x + (s === 0 ? -45 : 45), ARENA_MARGIN + 30, WORLD_WIDTH - ARENA_MARGIN - 30),
              e.y,
            );
            sc.stateTimer = 0.4;
            this.enemies.push(sc);
          }
        }
        e.knockVx = Math.cos(angToPlayer) * 320;
        e.knockVy = Math.sin(angToPlayer) * 320;
      }
    } else if (e.archetype === 'crystal_boss') {
      if (e.phase === 1) {
        // 10-way prismatic radial burst
        for (let k = 0; k < 10; k++) {
          this.spawnEnemyBolt(e.x, e.y, angToPlayer + (k * Math.PI * 2) / 10, 315, '#C084FC', 9);
        }
      } else if (e.phase === 2) {
        // 3 ceiling crystal shard drops
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3 + this.worldTime;
          const dist = k === 0 ? 0 : 105;
          this.hazards.push({
            id: this.nextEntityId++,
            x: clamp(p.x + Math.cos(a) * dist, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
            y: clamp(p.y + Math.sin(a) * dist, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
            radius: 64,
            elapsed: 0,
            windupDuration: 0.78 + k * 0.14,
            activeDuration: 0.32,
            detonated: false,
            damageDealt: false,
            kind: 'crystal_shard',
          });
        }
      } else {
        e.aiState = 'attack';
        e.stateTimer = 0.56;
        return;
      }
    } else if (e.archetype === 'ember_boss') {
      if (e.phase === 1) {
        // Triple magma geysers
        for (let k = 0; k < 3; k++) {
          const a = angToPlayer + (k - 1) * 0.65;
          this.hazards.push({
            id: this.nextEntityId++,
            x: clamp(p.x + Math.cos(a) * (k === 1 ? 0 : 110), ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
            y: clamp(p.y + Math.sin(a) * (k === 1 ? 0 : 110), ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
            radius: 74,
            elapsed: 0,
            windupDuration: 0.8 + k * 0.12,
            activeDuration: 0.36,
            detonated: false,
            damageDealt: false,
            kind: 'magma_geyser',
          });
        }
      } else if (e.phase === 2) {
        // 7-fireball spread
        for (let k = -3; k <= 3; k++) {
          this.spawnEnemyBolt(e.x, e.y, angToPlayer + k * 0.18, 335, '#F97316', 10);
        }
      } else {
        e.aiState = 'attack';
        e.stateTimer = 0.62;
        return;
      }
    } else if (e.archetype === 'mirage_boss') {
      if (e.phase === 1) {
        // 9-way mirage fan + homing orb
        for (let k = -4; k <= 4; k++) {
          this.spawnEnemyBolt(e.x, e.y, angToPlayer + k * 0.16, 340, '#2DD4BF', 9);
        }
        this.spawnEnemyBolt(e.x, e.y, angToPlayer, 255, '#F59E0B', 10, 2.4);
      } else if (e.phase === 2) {
        // Tri-quicksand snare
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3;
          this.hazards.push({
            id: this.nextEntityId++,
            x: clamp(p.x + Math.cos(a) * 95, ARENA_MARGIN + 70, WORLD_WIDTH - ARENA_MARGIN - 70),
            y: clamp(p.y + Math.sin(a) * 95, ARENA_MARGIN + 70, WORLD_HEIGHT - ARENA_MARGIN - 70),
            radius: 68,
            elapsed: 0,
            windupDuration: 0.78,
            activeDuration: 0.34,
            detonated: false,
            damageDealt: false,
            kind: 'quicksand',
          });
        }
      } else {
        // Phantom charge + summon wraith if room
        if (this.enemies.length < 9) {
          const w = createEnemyFromArchetype(this.nextEntityId++, 'wraith', e.x, e.y);
          w.stateTimer = 0.45;
          this.enemies.push(w);
        }
        e.aiState = 'attack';
        e.stateTimer = 0.58;
        return;
      }
    }

    e.hasAttackToken = false;
    e.aiState = 'recover';
    e.stateTimer = 0.58;
    e.attackCooldown = 1.48;
  }

  private damageEnemy(
    e: Enemy,
    rawAmount: number,
    knockX: number,
    knockY: number,
    heavy: boolean,
    sourceX: number,
    sourceY: number,
    ignoreShield = false,
  ): void {
    const shieldRes = computeShieldedDamage(e, sourceX, sourceY, rawAmount, ignoreShield);
    const critRes = rollCriticalDamage(shieldRes.finalDamage, this.player.modifiers.critChance);
    const amount = critRes.damage;

    e.hp -= amount;
    e.hitFlashTimer = 0.09;
    if (e.archetype !== 'crystal_turret') {
      e.knockVx += knockX * (shieldRes.blocked ? 0.35 : 1);
      e.knockVy += knockY * (shieldRes.blocked ? 0.35 : 1);
    }
    e.scaleX = 1.2;
    e.scaleY = 0.84;

    if (shieldRes.blocked) {
      this.audio.playShieldClang();
      this.particles.burst(e.x, e.y, 7, 60, 170, '#FDE68A', 2, 4, 0.14, 0.28, 'spark');
      this.floaters.spawn(e.x, e.y - 22, 'درع!', '#FDE68A', 0.92);
    } else {
      this.audio.playHit(heavy || critRes.isCrit);
      this.particles.burst(
        e.x,
        e.y,
        heavy || critRes.isCrit ? 12 : 6,
        55,
        195,
        critRes.isCrit ? '#FEF08A' : heavy ? PALETTE.sunBright : PALETTE.sunGold,
        2.5,
        5,
        0.18,
        0.36,
        'spark',
      );
      if (critRes.isCrit) {
        this.floaters.spawn(e.x, e.y - 24, `حرج ${amount}!`, '#FEF08A', 1.12);
      }
    }

    if (e.hp <= 0 && e.aiState !== 'ko') {
      e.hp = 0;
      e.aiState = 'ko';
      e.hasAttackToken = false;
      e.stateTimer = e.koDuration;
      this.enemiesDefeated += 1;

      if (!this.sandbox.active) {
        const diffMult = DIFFICULTY_CONFIG[this.difficulty].scoreMult;
        const earned = computeScoreAward(e.scoreValue, this.combo, diffMult);
        this.score += earned;
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          this.saveBestScore(this.bestScore);
        }
        this.floaters.spawn(e.x, e.y - 18, `+${earned}`, PALETTE.sunBright, e.isBoss ? 1.4 : 1.0);

        if (this.enemiesDefeated >= 10) this.unlockAchievement('first_blood');
        if (e.archetype === 'sovereign') this.unlockAchievement('slay_sovereign');
        if (e.archetype === 'pharaoh_boss') this.unlockAchievement('slay_pharaoh');
        if (e.archetype === 'crystal_boss') this.unlockAchievement('slay_crystal');
      }

      // Soul siphon heal-on-kill upgrade
      if (this.player.modifiers.lifeStealEveryKills > 0) {
        this.player.killsSinceHeal += 1;
        if (this.player.killsSinceHeal >= this.player.modifiers.lifeStealEveryKills) {
          this.player.killsSinceHeal = 0;
          if (this.player.hp < this.player.maxHp) {
            this.player.hp += 1;
            this.floaters.spawn(this.player.x, this.player.y - 28, '+1 شفاء القتال', PALETTE.oasisFoam, 1.08);
          }
        }
      }

      this.bumpCombo();

      this.triggerHitstop(e.isBoss ? 0.08 : 0.038);
      this.addTrauma(e.isBoss ? 0.65 : 0.25);
      this.particles.burst(e.x, e.y, e.isBoss ? 34 : 18, 70, 260, PALETTE.sunGold, 3, 6.5, 0.25, 0.58, 'circle');

      // Drop gems & big gems from elites/bosses
      const gemCount = e.isBoss ? 5 : e.elite ? 2 : 2;
      for (let g = 0; g < gemCount; g++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 90;
        this.pickups.push({
          id: this.nextEntityId++,
          kind: e.isBoss || (e.elite && g === 0) ? 'big_gem' : 'gem',
          x: e.x,
          y: e.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          value: e.isBoss || (e.elite && g === 0) ? 100 : 25,
          life: 11,
          bobPhase: Math.random() * Math.PI * 2,
        });
      }

      // Occasional temporary buff drops from elites/bosses
      if (e.isBoss || (e.elite && Math.random() < 0.28)) {
        const buffs: PickupKind[] = ['buff_speed', 'buff_shield', 'buff_magnet'];
        const chosenBuff = buffs[Math.floor(Math.random() * buffs.length)];
        this.pickups.push({
          id: this.nextEntityId++,
          kind: chosenBuff,
          x: e.x + 14,
          y: e.y,
          vx: (Math.random() - 0.5) * 70,
          vy: (Math.random() - 0.5) * 70,
          value: 1,
          life: 13,
          bobPhase: 0,
        });
      }

      // Oasis Dew heal drop
      if (this.player.hp < this.player.maxHp && (e.elite || e.isBoss || Math.random() < 0.22)) {
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'heal',
          x: e.x,
          y: e.y,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          value: 1,
          life: 12,
          bobPhase: 0,
        });
      }
    }
  }

  private hurtPlayer(sourceX: number, sourceY: number): void {
    const god = this.sandbox.active && this.sandbox.godMode;
    const res = applyPlayerDamage(this.player, 1, god);
    if (res.shieldAbsorbed) {
      this.audio.playDeflect();
      this.triggerHitstop(0.04);
      this.addTrauma(0.28);
      this.particles.spawn(this.player.x, this.player.y, 0, 0, 56, 0.26, '#67E8F9', 'ring', 1);
      this.floaters.spawn(this.player.x, this.player.y - 26, 'درع النور!', '#67E8F9', 1.15);
      return;
    }
    if (!res.damaged) return;

    this.damageTaken += 1;
    this.waveDamageTaken += 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.audio.playPlayerHurt();
    this.triggerHitstop(0.06);
    this.addTrauma(0.55);
    this.particles.burst(this.player.x, this.player.y, 18, 80, 240, PALETTE.crimsonBright, 3, 6, 0.22, 0.48, 'spark');
    this.floaters.spawn(this.player.x, this.player.y - 26, '-1', PALETTE.crimsonBright, 1.2);

    const ang = Math.atan2(this.player.y - sourceY, this.player.x - sourceX);
    const pushed = resolveArenaAndObstacles(
      { x: this.player.x + Math.cos(ang) * 26, y: this.player.y + Math.sin(ang) * 26 },
      this.player.radius,
      this.getAllPillars(),
    );
    this.player.x = pushed.x;
    this.player.y = pushed.y;

    if (res.defeated) {
      if (this.sandbox.active) {
        // In sandbox, auto-revive smoothly instead of Game Over
        this.player.hp = this.player.maxHp;
        this.floaters.spawn(this.player.x, this.player.y - 30, 'إنعاش تلقائي', PALETTE.oasisFoam, 1.15);
      } else {
        this.pendingEndOutcome = 'defeat';
        this.endBeatTimer = 0.55;
        this.audio.playDefeat();
      }
    }
  }

  private detonateBombProjectile(proj: Projectile): void {
    const r = proj.explosiveRadius || 86;
    this.audio.playExplosion();
    this.addTrauma(0.32);
    this.particles.spawn(proj.x, proj.y, 0, 0, r, 0.28, '#F97316', 'ring', 1);
    this.particles.burst(proj.x, proj.y, 20, 60, 230, '#F59E0B', 3, 6, 0.22, 0.48, 'spark');

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.aiState === 'ko' || e.aiState === 'spawning') continue;
      if (circlesOverlap(proj.x, proj.y, r, e.x, e.y, e.radius)) {
        const ang = Math.atan2(e.y - proj.y, e.x - proj.x);
        this.damageEnemy(e, proj.damage, Math.cos(ang) * 240, Math.sin(ang) * 240, true, proj.x, proj.y, true);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const pillars = this.getAllPillars();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life += dt;

      // Enemy homing orb gentle curve toward player
      if (!proj.fromPlayer && proj.homingStrength && proj.homingStrength > 0) {
        const speed = Math.hypot(proj.vx, proj.vy) || 240;
        const curAng = Math.atan2(proj.vy, proj.vx);
        const targetAng = Math.atan2(this.player.y - proj.y, this.player.x - proj.x);
        const diff = Math.atan2(Math.sin(targetAng - curAng), Math.cos(targetAng - curAng));
        const nextAng = curAng + clamp(diff, -proj.homingStrength * dt, proj.homingStrength * dt);
        proj.vx = Math.cos(nextAng) * speed;
        proj.vy = Math.sin(nextAng) * speed;
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.life >= proj.maxLife) {
        if (proj.fromPlayer && proj.explosiveRadius) {
          this.detonateBombProjectile(proj);
        } else {
          this.particles.burst(proj.x, proj.y, 5, 30, 100, proj.color, 2, 3.5, 0.14, 0.25);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Check ricochet bounce before destroying on walls/pillars
      if (proj.fromPlayer && tryRicochetProjectile(proj, pillars)) {
        this.particles.burst(proj.x, proj.y, 6, 40, 120, '#FDE68A', 2, 4, 0.14, 0.26, 'spark');
        continue;
      }

      const outOfBounds =
        proj.x < ARENA_MARGIN ||
        proj.x > WORLD_WIDTH - ARENA_MARGIN ||
        proj.y < ARENA_MARGIN ||
        proj.y > WORLD_HEIGHT - ARENA_MARGIN;

      let hitPillar = false;
      if (!outOfBounds) {
        for (let pIdx = 0; pIdx < pillars.length; pIdx++) {
          const pil = pillars[pIdx];
          if (circlesOverlap(proj.x, proj.y, proj.radius, pil.x, pil.y, pil.radius)) {
            hitPillar = true;
            break;
          }
        }
      }

      if (outOfBounds || hitPillar) {
        if (proj.fromPlayer && proj.explosiveRadius) {
          this.detonateBombProjectile(proj);
        } else {
          this.particles.burst(proj.x, proj.y, 6, 40, 120, proj.color, 2, 4, 0.14, 0.28);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        let consumed = false;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const e = this.enemies[eIdx];
          if (e.aiState === 'ko' || e.aiState === 'spawning') continue;
          if (proj.hitEnemyIds && proj.hitEnemyIds.includes(e.id)) continue;

          if (circlesOverlap(proj.x, proj.y, proj.radius, e.x, e.y, e.radius)) {
            if (proj.explosiveRadius) {
              this.detonateBombProjectile(proj);
              consumed = true;
              break;
            }

            const ang = Math.atan2(proj.vy, proj.vx);
            const kb = proj.deflected ? 260 : 115;
            this.damageEnemy(e, proj.damage, Math.cos(ang) * kb, Math.sin(ang) * kb, proj.deflected, proj.x, proj.y, proj.deflected);

            // Split beam upgrade spawns 2 angled shards on first hit
            if (proj.splitOnHit) {
              proj.splitOnHit = false;
              const spd = Math.hypot(proj.vx, proj.vy) * 0.9;
              for (const deltaA of [-0.42, 0.42]) {
                const a = ang + deltaA;
                this.projectiles.push({
                  id: this.nextEntityId++,
                  fromPlayer: true,
                  deflected: false,
                  x: proj.x,
                  y: proj.y,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  radius: 5.5,
                  damage: Math.round(proj.damage * 0.58),
                  life: 0,
                  maxLife: 0.7,
                  color: '#FDE68A',
                  hitEnemyIds: [e.id],
                });
              }
            }

            if (proj.pierceLeft && proj.pierceLeft > 0) {
              proj.pierceLeft -= 1;
              proj.hitEnemyIds = proj.hitEnemyIds ? [...proj.hitEnemyIds, e.id] : [e.id];
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (circlesOverlap(proj.x, proj.y, proj.radius, this.player.x, this.player.y, this.player.radius * 0.85)) {
          this.hurtPlayer(proj.x, proj.y);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.elapsed += dt;

      // Friendly ember dash trail damages enemies passing over it
      if (h.damagesEnemies) {
        if (!h.damageDealt || Math.floor(h.elapsed * 3) !== Math.floor((h.elapsed - dt) * 3)) {
          h.damageDealt = true;
          for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
            const e = this.enemies[eIdx];
            if (e.aiState === 'ko' || e.aiState === 'spawning') continue;
            if (circlesOverlap(h.x, h.y, h.radius, e.x, e.y, e.radius)) {
              this.damageEnemy(e, 9, 0, 0, false, h.x, h.y, true);
            }
          }
        }
        if (h.elapsed >= h.activeDuration) {
          this.hazards.splice(i, 1);
        }
        continue;
      }

      if (!h.detonated && h.elapsed >= h.windupDuration) {
        h.detonated = true;
        this.addTrauma(0.22);
        this.audio.playHit(true);
        const burstColor =
          h.kind === 'crystal_shard'
            ? '#C084FC'
            : h.kind === 'tomb_beam'
              ? '#2DD4BF'
              : PALETTE.crimsonBright;
        this.particles.burst(h.x, h.y, 18, 70, 220, burstColor, 3, 6, 0.24, 0.45, 'spark');
      }
      if (h.detonated && !h.damageDealt) {
        if (circlesOverlap(h.x, h.y, h.radius * 0.92, this.player.x, this.player.y, this.player.radius * 0.8)) {
          this.hurtPlayer(h.x, h.y);
          h.damageDealt = true;
        }
      }
      if (h.elapsed >= h.windupDuration + h.activeDuration) {
        this.hazards.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const magnetRange =
      p.magnetBuffTimer > 0 ? 1500 : 165 * p.modifiers.magnetRadiusMult;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.life -= dt;
      item.bobPhase += dt * 5;
      if (item.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < magnetRange) {
        const pull = p.magnetBuffTimer > 0 ? 920 : 560;
        item.vx += (dx / dist) * pull * dt;
        item.vy += (dy / dist) * pull * dt;
      }
      item.vx *= Math.pow(0.9, dt * 60);
      item.vy *= Math.pow(0.9, dt * 60);
      item.x += item.vx * dt;
      item.y += item.vy * dt;

      if (dist < p.radius + 16) {
        if (item.kind === 'gem' || item.kind === 'big_gem') {
          if (!this.sandbox.active) {
            const pts = computeScoreAward(
              item.value,
              this.combo,
              p.modifiers.gemValueMult * DIFFICULTY_CONFIG[this.difficulty].scoreMult,
            );
            this.score += pts;
            if (this.score > this.bestScore) {
              this.bestScore = this.score;
              this.saveBestScore(this.bestScore);
            }
            if (item.kind === 'big_gem') {
              this.floaters.spawn(item.x, item.y - 18, `+${pts}`, '#FEF08A', 1.15);
            }
          }
          this.comboTimer = Math.max(this.comboTimer, 3.8 * p.modifiers.comboDurationMult);
          this.audio.playPickup(this.combo);
          this.particles.burst(item.x, item.y, item.kind === 'big_gem' ? 12 : 6, 40, 140, PALETTE.sunBright, 2, 4.5, 0.16, 0.34, 'spark');
        } else if (item.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + 1);
          this.audio.playPickup(9);
          this.particles.burst(item.x, item.y, 12, 50, 150, PALETTE.oasisFoam, 3, 5, 0.22, 0.42, 'spark');
          this.floaters.spawn(p.x, p.y - 26, '+1 شفاء', PALETTE.oasisFoam, 1.1);
        } else if (item.kind === 'buff_speed') {
          p.speedBuffTimer = 7.0;
          this.audio.playPickup(7);
          this.floaters.spawn(p.x, p.y - 28, 'ريح السرعة!', '#99F6E4', 1.15);
        } else if (item.kind === 'buff_shield') {
          p.shieldCharges = Math.min(3, p.shieldCharges + 1);
          this.audio.playDeflect();
          this.floaters.spawn(p.x, p.y - 28, 'درع النور!', '#93C5FD', 1.15);
        } else if (item.kind === 'buff_magnet') {
          p.magnetBuffTimer = 8.0;
          this.audio.playPickup(8);
          this.floaters.spawn(p.x, p.y - 28, 'مغناطيس الجواهر!', '#E9D5FF', 1.15);
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private checkWaveCompletion(): void {
    if (this.pendingEndOutcome) return;
    if (this.spawnQueue.length > 0) return;
    if (this.enemies.length > 0) return;

    this.projectiles = [];
    this.hazards = [];

    if (this.waveDamageTaken === 0) {
      this.unlockAchievement('flawless_wave');
    }

    if (this.waveIndex >= WAVES.length - 1) {
      // All 5 worlds (25 waves) cleared -> Grand Victory!
      this.unlockAchievement('grand_champion');
      this.pendingEndOutcome = 'victory';
      this.endBeatTimer = 0.65;
      this.audio.playVictory();
      this.particles.burst(this.player.x, this.player.y, 38, 80, 320, PALETTE.sunGold, 3, 7, 0.4, 0.9, 'spark');
      return;
    }

    this.audio.playWaveClear();
    this.upgradeChoices = pickUpgradeChoices(3, Math.random, UPGRADE_CATALOG);
    this.clearInputs();
    this.phase = 'upgrade';
    this.syncBodyState();
    this.emitHud(true);
  }

  private finalizeRun(outcome: 'victory' | 'defeat'): void {
    this.pendingEndOutcome = null;
    this.clearInputs();

    const isNewBest = !this.sandbox.active && this.score > 0 && this.score >= this.bestScore;
    if (!this.sandbox.active && this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }

    this.phase = outcome;
    this.syncBodyState();

    const snapshot: RunSnapshot = {
      outcome,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      isNewBest,
      waveReached: this.waveIndex + 1,
      totalWaves: WAVES.length,
      worldName: WORLD_THEMES[this.worldId].name,
      enemiesDefeated: this.enemiesDefeated,
      deflections: this.deflections,
      elapsedSeconds: Math.round(this.runElapsed),
      damageTaken: this.damageTaken,
      difficulty: this.difficulty,
    };

    this.emitHud(true);
    this.callbacks.onRunEnd(snapshot);
  }

  private emitHud(force: boolean): void {
    const boss = this.enemies.find((e) => e.isBoss && e.aiState !== 'ko');
    const livingEnemies =
      this.enemies.filter((e) => e.aiState !== 'ko').length +
      (this.sandbox.active ? 0 : this.spawnQueue.length);

    const waveEventLabel =
      this.waveEvent === 'sandstorm'
        ? 'عاصفة رملية'
        : this.waveEvent === 'caravan'
          ? 'قافلة الكنز'
          : '';

    const hud: HudSnapshot = {
      phase: this.phase,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      shieldCharges: this.player.shieldCharges,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      combo: Math.round(this.combo),
      wave: this.waveIndex + 1,
      totalWaves: WAVES.length,
      worldId: this.worldId,
      worldName: WORLD_THEMES[this.worldId].name,
      worldWave: (this.waveIndex % 5) + 1,
      enemiesRemaining: livingEnemies,
      bossActive: Boolean(boss),
      bossName: boss ? BOSS_NAMES[boss.archetype] || 'سلطان العاصفة' : '',
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 560,
      muted: this.audio.isMuted(),
      weapon: this.player.weapon,
      difficulty: this.difficulty,
      speedBuffActive: this.player.speedBuffTimer > 0,
      magnetBuffActive: this.player.magnetBuffTimer > 0,
      waveEvent: this.waveEvent,
      waveEventLabel,
      upgradeChoices: this.upgradeChoices,
      waveBannerText: this.waveBannerText,
      waveBannerTimer: this.waveBannerTimer > 0 ? 1 : 0,
      sandbox: this.sandbox,
      recentAchievement: this.recentAchievement,
    };

    const key = `${hud.phase}|${hud.worldId}|${hud.hp}/${hud.maxHp}|${hud.shieldCharges}|${hud.score}|${hud.bestScore}|${hud.combo}|${hud.wave}|${hud.enemiesRemaining}|${hud.bossActive}|${hud.bossHp}|${hud.muted}|${hud.weapon}|${hud.difficulty}|${hud.speedBuffActive}|${hud.magnetBuffActive}|${hud.waveEvent}|${hud.waveBannerTimer}|${hud.sandbox.active}|${hud.sandbox.tool}|${hud.sandbox.selectedEnemy}|${hud.sandbox.godMode}|${hud.sandbox.timeScale}|${hud.sandbox.freezeEnemies}|${hud.sandbox.activeUpgradeIds.length}|${hud.sandbox.customPillarCount}|${hud.recentAchievement?.id || ''}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudChange(hud);
  }

  private render(): void {
    const dpr = this.canvas.width / this.viewport.width;
    const state: RenderContextState = {
      ctx: this.ctx,
      dpr,
      viewportWidth: this.viewport.width,
      viewportHeight: this.viewport.height,
      scale: this.viewport.scale,
      offsetX: this.viewport.offsetX,
      offsetY: this.viewport.offsetY,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      worldTime: this.worldTime,
      phase: this.phase,
      worldId: this.worldId,
      waveEvent: this.waveEvent,
      customPillars: this.customPillars,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      hazards: this.hazards,
      pickups: this.pickups,
      particles: this.particles,
      floaters: this.floaters,
      ambientMotes: this.ambientMotes,
    };
    renderGameWorld(state);
  }
}
