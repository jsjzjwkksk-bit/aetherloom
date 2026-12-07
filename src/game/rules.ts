import {
  ARENA_MARGIN,
  COURTYARD_PILLARS,
  DEFAULT_MODIFIERS,
  OASIS_POOL,
  PLAYER_BASE,
  UPGRADE_CATALOG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import type {
  Enemy,
  EnemyArchetype,
  Pillar,
  PlayerState,
  Projectile,
  UpgradeOption,
  Vec2,
  WaveDefinition,
} from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(a: number, b: number): number {
  return normalizeAngle(a - b);
}

export function distanceSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): boolean {
  const sum = ar + br;
  return distanceSq(ax, ay, bx, by) <= sum * sum;
}

export function isWithinCleaveArc(
  originX: number,
  originY: number,
  cleaveAngle: number,
  arcRadians: number,
  maxRadius: number,
  targetX: number,
  targetY: number,
  targetRadius: number,
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > maxRadius + targetRadius) return false;
  if (dist < targetRadius + 10) return true;
  const angleToTarget = Math.atan2(dy, dx);
  return Math.abs(angleDiff(angleToTarget, cleaveAngle)) <= arcRadians * 0.52;
}

export function isBossArchetype(archetype: EnemyArchetype): boolean {
  return (
    archetype === 'sovereign' ||
    archetype === 'pharaoh_boss' ||
    archetype === 'crystal_boss' ||
    archetype === 'ember_boss' ||
    archetype === 'mirage_boss'
  );
}

export function createInitialPlayer(): PlayerState {
  return {
    x: WORLD_WIDTH * 0.5,
    y: WORLD_HEIGHT * 0.72,
    vx: 0,
    vy: 0,
    radius: PLAYER_BASE.radius,
    facingAngle: -Math.PI * 0.5,
    hp: PLAYER_BASE.maxHp,
    maxHp: PLAYER_BASE.maxHp,
    shieldCharges: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashCooldownMax: PLAYER_BASE.dashCooldown,
    dashDirX: 0,
    dashDirY: -1,
    dashBufferTimer: 0,
    shootCooldown: 0,
    cleaveTimer: 0,
    cleaveCooldown: 0,
    cleaveCooldownMax: PLAYER_BASE.cleaveCooldown,
    cleaveAngle: -Math.PI * 0.5,
    cleaveBufferTimer: 0,
    cleaveDirSign: 1,
    walkDistance: 0,
    scaleX: 1,
    scaleY: 1,
    recoil: 0,
    weapon: 'bow',
    speedBuffTimer: 0,
    magnetBuffTimer: 0,
    killsSinceHeal: 0,
    modifiers: { ...DEFAULT_MODIFIERS },
  };
}

export function recomputePlayerFromUpgrades(
  player: PlayerState,
  upgradeIds: string[],
  catalog: UpgradeOption[] = UPGRADE_CATALOG,
): void {
  const prevHpRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
  player.modifiers = { ...DEFAULT_MODIFIERS };
  player.maxHp = PLAYER_BASE.maxHp;
  player.dashCooldownMax = PLAYER_BASE.dashCooldown;
  player.cleaveCooldownMax = PLAYER_BASE.cleaveCooldown;
  player.shieldCharges = 0;

  for (let i = 0; i < upgradeIds.length; i++) {
    const up = catalog.find((u) => u.id === upgradeIds[i]);
    if (up) up.apply(player);
  }
  player.hp = clamp(Math.round(player.maxHp * prevHpRatio), 1, player.maxHp);
}

export function resolveArenaAndObstacles(
  pos: Vec2,
  radius: number,
  pillars: Pillar[] = COURTYARD_PILLARS,
  blockPool = true,
): { x: number; y: number; hitWall: boolean; hitPillar: boolean } {
  let x = pos.x;
  let y = pos.y;
  let hitWall = false;
  let hitPillar = false;

  const minX = ARENA_MARGIN + radius;
  const maxX = WORLD_WIDTH - ARENA_MARGIN - radius;
  const minY = ARENA_MARGIN + radius;
  const maxY = WORLD_HEIGHT - ARENA_MARGIN - radius;

  if (x < minX) {
    x = minX;
    hitWall = true;
  } else if (x > maxX) {
    x = maxX;
    hitWall = true;
  }
  if (y < minY) {
    y = minY;
    hitWall = true;
  } else if (y > maxY) {
    y = maxY;
    hitWall = true;
  }

  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const minDist = radius + p.radius;
    const dSq = dx * dx + dy * dy;
    if (dSq < minDist * minDist) {
      hitPillar = true;
      const dist = Math.sqrt(dSq) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;
      x = p.x + nx * minDist;
      y = p.y + ny * minDist;
    }
  }

  if (blockPool) {
    const rx = OASIS_POOL.rx + radius * 0.7;
    const ry = OASIS_POOL.ry + radius * 0.7;
    const dx = (x - OASIS_POOL.x) / rx;
    const dy = (y - OASIS_POOL.y) / ry;
    const normSq = dx * dx + dy * dy;
    if (normSq < 1) {
      const norm = Math.sqrt(normSq) || 0.001;
      x = OASIS_POOL.x + (dx / norm) * rx;
      y = OASIS_POOL.y + (dy / norm) * ry;
    }
  }

  return { x, y, hitWall, hitPillar };
}

export function createEnemyFromArchetype(
  id: number,
  archetype: EnemyArchetype,
  x: number,
  y: number,
  speedScale = 1,
  hpScale = 1,
): Enemy {
  const boss = isBossArchetype(archetype);
  const scaleHp = (v: number) => Math.max(10, Math.round(v * hpScale));

  const base: Enemy = {
    id,
    archetype,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 18,
    hp: scaleHp(45),
    maxHp: scaleHp(45),
    speed: 140 * speedScale,
    facingAngle: 0,
    aiState: 'spawning',
    stateTimer: boss ? 1.15 : 0.9,
    attackCooldown: 0.7,
    hasAttackToken: false,
    hitFlashTimer: 0,
    knockVx: 0,
    knockVy: 0,
    targetX: x,
    targetY: y,
    strafeDir: id % 2 === 0 ? 1 : -1,
    orbitAngle: (id * 1.37) % (Math.PI * 2),
    scaleX: 1,
    scaleY: 1,
    koDuration: boss ? 0.75 : 0.36,
    scoreValue: 100,
    phase: 1,
    burnTimer: 0,
    burnTickTimer: 0,
    burstRemaining: 0,
    isBoss: boss,
    hasFrontShield: false,
  };

  switch (archetype) {
    case 'stalker':
      return { ...base, radius: 17, hp: scaleHp(46), maxHp: scaleHp(46), speed: 162 * speedScale, scoreValue: 100 };
    case 'archer':
      return { ...base, radius: 18, hp: scaleHp(58), maxHp: scaleHp(58), speed: 122 * speedScale, attackCooldown: 1.1, scoreValue: 150 };
    case 'charger':
      return { ...base, radius: 25, hp: scaleHp(112), maxHp: scaleHp(112), speed: 96 * speedScale, attackCooldown: 1.25, scoreValue: 220, elite: true };
    case 'weaver':
      return { ...base, radius: 19, hp: scaleHp(72), maxHp: scaleHp(72), speed: 128 * speedScale, attackCooldown: 1.3, scoreValue: 190 };
    case 'sovereign':
      return { ...base, radius: 36, hp: scaleHp(560), maxHp: scaleHp(560), speed: 114 * speedScale, attackCooldown: 1.1, scoreValue: 1200 };

    // 10 New Regular Enemies
    case 'scorpion':
      return { ...base, radius: 13, hp: scaleHp(30), maxHp: scaleHp(30), speed: 215 * speedScale, attackCooldown: 0.9, scoreValue: 85 };
    case 'bomber':
      return { ...base, radius: 16, hp: scaleHp(42), maxHp: scaleHp(42), speed: 178 * speedScale, attackCooldown: 0.4, scoreValue: 145 };
    case 'shieldbearer':
      return {
        ...base,
        radius: 22,
        hp: scaleHp(115),
        maxHp: scaleHp(115),
        speed: 98 * speedScale,
        attackCooldown: 1.4,
        scoreValue: 210,
        hasFrontShield: true,
        elite: true,
      };
    case 'mummy':
      return {
        ...base,
        radius: 24,
        hp: scaleHp(165),
        maxHp: scaleHp(165),
        speed: 74 * speedScale,
        attackCooldown: 1.5,
        scoreValue: 230,
        elite: true,
      };
    case 'wraith':
      return { ...base, radius: 17, hp: scaleHp(66), maxHp: scaleHp(66), speed: 148 * speedScale, attackCooldown: 1.35, scoreValue: 185 };
    case 'crystal_turret':
      return { ...base, radius: 22, hp: scaleHp(95), maxHp: scaleHp(95), speed: 0, attackCooldown: 1.5, scoreValue: 200 };
    case 'imp':
      return { ...base, radius: 15, hp: scaleHp(54), maxHp: scaleHp(54), speed: 186 * speedScale, attackCooldown: 1.1, scoreValue: 160 };
    case 'magma_beast':
      return {
        ...base,
        radius: 26,
        hp: scaleHp(155),
        maxHp: scaleHp(155),
        speed: 88 * speedScale,
        attackCooldown: 1.6,
        scoreValue: 260,
        elite: true,
      };
    case 'sand_mage':
      return { ...base, radius: 18, hp: scaleHp(78), maxHp: scaleHp(78), speed: 118 * speedScale, attackCooldown: 1.5, scoreValue: 205 };
    case 'scarab_queen':
      return {
        ...base,
        radius: 25,
        hp: scaleHp(148),
        maxHp: scaleHp(148),
        speed: 92 * speedScale,
        attackCooldown: 2.2,
        scoreValue: 270,
        elite: true,
      };

    // 4 New World Bosses
    case 'pharaoh_boss':
      return { ...base, radius: 38, hp: scaleHp(720), maxHp: scaleHp(720), speed: 108 * speedScale, attackCooldown: 1.1, scoreValue: 1600 };
    case 'crystal_boss':
      return { ...base, radius: 38, hp: scaleHp(880), maxHp: scaleHp(880), speed: 122 * speedScale, attackCooldown: 1.0, scoreValue: 2000 };
    case 'ember_boss':
      return { ...base, radius: 42, hp: scaleHp(1060), maxHp: scaleHp(1060), speed: 104 * speedScale, attackCooldown: 1.05, scoreValue: 2500 };
    case 'mirage_boss':
      return { ...base, radius: 40, hp: scaleHp(1240), maxHp: scaleHp(1240), speed: 130 * speedScale, attackCooldown: 0.95, scoreValue: 3200 };
  }
}

export function buildWaveSpawnQueue(wave: WaveDefinition, countScale = 1): EnemyArchetype[] {
  const buckets = wave.entries.map((e) => ({
    archetype: e.archetype,
    left: isBossArchetype(e.archetype) ? e.count : Math.max(1, Math.round(e.count * countScale)),
  }));
  const result: EnemyArchetype[] = [];

  // Put boss first if present so Boss HP bar appears immediately
  const bossBucket = buckets.find((b) => isBossArchetype(b.archetype));
  if (bossBucket && bossBucket.left > 0) {
    result.push(bossBucket.archetype);
    bossBucket.left -= 1;
  }

  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const b of buckets) {
      if (b.left > 0) {
        result.push(b.archetype);
        b.left -= 1;
        remaining = true;
      }
    }
  }
  return result;
}

export function countActiveAttackTokens(enemies: Enemy[]): number {
  let count = 0;
  for (let i = 0; i < enemies.length; i++) {
    if (enemies[i].hasAttackToken && enemies[i].aiState !== 'ko') {
      count++;
    }
  }
  return count;
}

export function canAcquireAttackToken(enemies: Enemy[], maxTokens: number): boolean {
  return countActiveAttackTokens(enemies) < maxTokens;
}

export function computeScoreAward(basePoints: number, combo: number, mult = 1): number {
  const clampedCombo = clamp(Math.floor(combo), 1, 10);
  return Math.round(basePoints * (1 + (clampedCombo - 1) * 0.25) * mult);
}

export function computeShieldedDamage(
  enemy: Enemy,
  incomingSourceX: number,
  incomingSourceY: number,
  baseDamage: number,
  ignoreShield = false,
): { finalDamage: number; blocked: boolean } {
  if (!enemy.hasFrontShield || ignoreShield) {
    return { finalDamage: baseDamage, blocked: false };
  }
  const angleFromEnemyToHit = Math.atan2(incomingSourceY - enemy.y, incomingSourceX - enemy.x);
  const diff = Math.abs(angleDiff(angleFromEnemyToHit, enemy.facingAngle));
  // Front 120-degree shield arc reduces damage by 75%
  if (diff <= Math.PI / 3) {
    return { finalDamage: Math.max(2, Math.round(baseDamage * 0.25)), blocked: true };
  }
  return { finalDamage: baseDamage, blocked: false };
}

export function rollCriticalDamage(
  baseDamage: number,
  critChance: number,
  roll: number = Math.random(),
): { damage: number; isCrit: boolean } {
  if (critChance > 0 && roll < critChance) {
    return { damage: Math.round(baseDamage * 2), isCrit: true };
  }
  return { damage: baseDamage, isCrit: false };
}

export function applyPlayerDamage(
  player: PlayerState,
  amount = 1,
  godMode = false,
): { damaged: boolean; defeated: boolean; shieldAbsorbed: boolean } {
  if (godMode || player.invulnTimer > 0 || player.dashTimer > 0 || player.hp <= 0) {
    return { damaged: false, defeated: false, shieldAbsorbed: false };
  }
  if (player.shieldCharges > 0) {
    player.shieldCharges -= 1;
    player.invulnTimer = PLAYER_BASE.invulnDuration * 0.85;
    player.hitFlashTimer = 0.14;
    return { damaged: false, defeated: false, shieldAbsorbed: true };
  }
  player.hp = Math.max(0, player.hp - amount);
  player.invulnTimer = PLAYER_BASE.invulnDuration;
  player.hitFlashTimer = 0.16;
  return { damaged: true, defeated: player.hp <= 0, shieldAbsorbed: false };
}

export function deflectProjectile(proj: Projectile, aimAngle: number): Projectile {
  const speed = Math.max(660, Math.hypot(proj.vx, proj.vy) * 1.75);
  return {
    ...proj,
    fromPlayer: true,
    deflected: true,
    vx: Math.cos(aimAngle) * speed,
    vy: Math.sin(aimAngle) * speed,
    damage: Math.max(58, proj.damage * 2.5),
    life: 0,
    maxLife: 1.5,
    color: '#2DD4BF',
    radius: proj.radius + 3,
    homingStrength: 0,
  };
}

export function tryRicochetProjectile(
  proj: Projectile,
  pillars: Pillar[],
): boolean {
  if (!proj.bouncesLeft || proj.bouncesLeft <= 0) return false;

  // Arena walls
  if (proj.x < ARENA_MARGIN + proj.radius) {
    proj.x = ARENA_MARGIN + proj.radius;
    proj.vx = Math.abs(proj.vx);
    proj.bouncesLeft -= 1;
    return true;
  }
  if (proj.x > WORLD_WIDTH - ARENA_MARGIN - proj.radius) {
    proj.x = WORLD_WIDTH - ARENA_MARGIN - proj.radius;
    proj.vx = -Math.abs(proj.vx);
    proj.bouncesLeft -= 1;
    return true;
  }
  if (proj.y < ARENA_MARGIN + proj.radius) {
    proj.y = ARENA_MARGIN + proj.radius;
    proj.vy = Math.abs(proj.vy);
    proj.bouncesLeft -= 1;
    return true;
  }
  if (proj.y > WORLD_HEIGHT - ARENA_MARGIN - proj.radius) {
    proj.y = WORLD_HEIGHT - ARENA_MARGIN - proj.radius;
    proj.vy = -Math.abs(proj.vy);
    proj.bouncesLeft -= 1;
    return true;
  }

  // Pillars reflection
  for (let i = 0; i < pillars.length; i++) {
    const pil = pillars[i];
    if (circlesOverlap(proj.x, proj.y, proj.radius, pil.x, pil.y, pil.radius)) {
      const dx = proj.x - pil.x;
      const dy = proj.y - pil.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      const dot = proj.vx * nx + proj.vy * ny;
      proj.vx -= 2 * dot * nx;
      proj.vy -= 2 * dot * ny;
      proj.x = pil.x + nx * (pil.radius + proj.radius + 2);
      proj.y = pil.y + ny * (pil.radius + proj.radius + 2);
      proj.bouncesLeft -= 1;
      return true;
    }
  }

  return false;
}

export function pickUpgradeChoices(
  count = 3,
  rng: () => number = Math.random,
  catalog: UpgradeOption[] = UPGRADE_CATALOG,
): UpgradeOption[] {
  const pool = [...catalog];
  const chosen: UpgradeOption[] = [];
  const limit = Math.min(count, pool.length);

  // Weighted by rarity: common (6), rare (4), legendary (2)
  const weightOf = (u: UpgradeOption) =>
    u.rarity === 'legendary' ? 2 : u.rarity === 'rare' ? 4 : 6;

  for (let i = 0; i < limit; i++) {
    let totalW = 0;
    for (let j = 0; j < pool.length; j++) totalW += weightOf(pool[j]);
    let pick = rng() * totalW;
    let chosenIdx = pool.length - 1;
    for (let j = 0; j < pool.length; j++) {
      pick -= weightOf(pool[j]);
      if (pick <= 0) {
        chosenIdx = j;
        break;
      }
    }
    chosen.push(pool[chosenIdx]);
    pool.splice(chosenIdx, 1);
  }
  return chosen;
}

export function computeDesiredSteering(
  enemy: Enemy,
  playerX: number,
  playerY: number,
  time: number,
): Vec2 {
  const dx = playerX - enemy.x;
  const dy = playerY - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  switch (enemy.archetype) {
    case 'stalker': {
      const perpX = -ny;
      const perpY = nx;
      const weave = Math.sin(time * 5.2 + enemy.id * 1.7) * 0.42;
      return {
        x: (nx + perpX * weave) * enemy.speed,
        y: (ny + perpY * weave) * enemy.speed,
      };
    }
    case 'archer': {
      const perpX = -ny * enemy.strafeDir;
      const perpY = nx * enemy.strafeDir;
      let radial = 0;
      if (dist < 220) radial = -0.95;
      else if (dist > 360) radial = 0.85;
      return {
        x: (nx * radial + perpX * 0.72) * enemy.speed,
        y: (ny * radial + perpY * 0.72) * enemy.speed,
      };
    }
    case 'charger':
    case 'mummy':
    case 'shieldbearer': {
      return { x: nx * enemy.speed, y: ny * enemy.speed };
    }
    case 'weaver': {
      const perpX = -ny * enemy.strafeDir;
      const perpY = nx * enemy.strafeDir;
      const radial = dist < 245 ? -0.65 : dist > 330 ? 0.65 : 0;
      return {
        x: (nx * radial + perpX * 0.9) * enemy.speed,
        y: (ny * radial + perpY * 0.9) * enemy.speed,
      };
    }
    case 'scorpion': {
      // High-frequency erratic scuttling swarm rush
      const perpX = -ny;
      const perpY = nx;
      const dart = Math.sin(time * 9.5 + enemy.id * 2.3) * 0.68;
      return {
        x: (nx * 0.95 + perpX * dart) * enemy.speed,
        y: (ny * 0.95 + perpY * dart) * enemy.speed,
      };
    }
    case 'bomber': {
      // Relentless suicide sprint straight toward player
      return { x: nx * enemy.speed, y: ny * enemy.speed };
    }
    case 'wraith': {
      // Fast spectral flanker circling at mid-range
      const perpX = -ny * enemy.strafeDir;
      const perpY = nx * enemy.strafeDir;
      const radial = dist < 200 ? -0.8 : dist > 340 ? 0.7 : 0;
      return {
        x: (nx * radial + perpX * 0.95) * enemy.speed,
        y: (ny * radial + perpY * 0.95) * enemy.speed,
      };
    }
    case 'crystal_turret': {
      // Stationary crystalline spire — never chases!
      return { x: 0, y: 0 };
    }
    case 'imp': {
      // Sharp zig-zag fiery rusher
      const perpX = -ny;
      const perpY = nx;
      const zig = Math.sign(Math.sin(time * 4.8 + enemy.id)) * 0.58;
      return {
        x: (nx * 0.88 + perpX * zig) * enemy.speed,
        y: (ny * 0.88 + perpY * zig) * enemy.speed,
      };
    }
    case 'magma_beast': {
      // Heavy molten stride holding mid-close pressure
      const radial = dist > 190 ? 0.9 : 0.25;
      return { x: nx * radial * enemy.speed, y: ny * radial * enemy.speed };
    }
    case 'sand_mage': {
      // Careful long-range kiter
      const perpX = -ny * enemy.strafeDir;
      const perpY = nx * enemy.strafeDir;
      const radial = dist < 260 ? -0.9 : dist > 420 ? 0.75 : 0;
      return {
        x: (nx * radial + perpX * 0.65) * enemy.speed,
        y: (ny * radial + perpY * 0.65) * enemy.speed,
      };
    }
    case 'scarab_queen': {
      // Keeps safe brooding distance while circling
      const perpX = -ny * enemy.strafeDir;
      const perpY = nx * enemy.strafeDir;
      const radial = dist < 280 ? -0.85 : dist > 410 ? 0.6 : 0;
      return {
        x: (nx * radial + perpX * 0.72) * enemy.speed,
        y: (ny * radial + perpY * 0.72) * enemy.speed,
      };
    }
    case 'sovereign':
    case 'pharaoh_boss':
    case 'crystal_boss':
    case 'ember_boss':
    case 'mirage_boss': {
      const perpX = -ny * enemy.strafeDir;
      const perpY = nx * enemy.strafeDir;
      const radial = dist > 260 ? 0.75 : dist < 160 ? -0.45 : 0.15;
      return {
        x: (nx * radial + perpX * 0.6) * enemy.speed,
        y: (ny * radial + perpY * 0.6) * enemy.speed,
      };
    }
  }
}
