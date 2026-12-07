import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COURTYARD_PILLARS,
  OASIS_POOL,
  UPGRADE_CATALOG,
  WAVES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import {
  applyPlayerDamage,
  buildWaveSpawnQueue,
  canAcquireAttackToken,
  computeDesiredSteering,
  computeScoreAward,
  computeShieldedDamage,
  createEnemyFromArchetype,
  createInitialPlayer,
  deflectProjectile,
  isWithinCleaveArc,
  pickUpgradeChoices,
  recomputePlayerFromUpgrades,
  resolveArenaAndObstacles,
  rollCriticalDamage,
  tryRicochetProjectile,
} from './rules';
import type { Projectile } from './types';

test('initial player spawns in open courtyard clear of pillars and oasis pool', () => {
  const player = createInitialPlayer();
  const resolved = resolveArenaAndObstacles({ x: player.x, y: player.y }, player.radius);
  assert.equal(resolved.hitWall, false);
  assert.equal(resolved.hitPillar, false);
  assert.ok(Math.abs(resolved.x - player.x) < 0.01);
  assert.ok(Math.abs(resolved.y - player.y) < 0.01);
});

test('arena and pillar collision clamps entity outside walls, pillars, custom pillars, and pool', () => {
  const wallRes = resolveArenaAndObstacles({ x: -50, y: WORLD_HEIGHT + 40 }, 19);
  assert.equal(wallRes.hitWall, true);
  assert.ok(wallRes.x >= 64 + 19);
  assert.ok(wallRes.y <= WORLD_HEIGHT - 64 - 19);

  const p0 = COURTYARD_PILLARS[0];
  const pillarRes = resolveArenaAndObstacles({ x: p0.x + 5, y: p0.y }, 19);
  assert.equal(pillarRes.hitPillar, true);
  const dist = Math.hypot(pillarRes.x - p0.x, pillarRes.y - p0.y);
  assert.ok(dist >= p0.radius + 19 - 0.01);

  // Sandbox custom pillar collision check
  const customPillars = [...COURTYARD_PILLARS, { id: 'custom-1', x: 500, y: 500, radius: 30, custom: true }];
  const customRes = resolveArenaAndObstacles({ x: 504, y: 500 }, 19, customPillars);
  assert.equal(customRes.hitPillar, true);
  assert.ok(Math.hypot(customRes.x - 500, customRes.y - 500) >= 48.9);

  const poolRes = resolveArenaAndObstacles({ x: OASIS_POOL.x + 4, y: OASIS_POOL.y }, 19);
  const norm = Math.hypot(
    (poolRes.x - OASIS_POOL.x) / (OASIS_POOL.rx + 19 * 0.7),
    (poolRes.y - OASIS_POOL.y) / (OASIS_POOL.ry + 19 * 0.7),
  );
  assert.ok(norm >= 0.99);
});

test('enemy archetypes exhibit distinct movement policies (archer kites, turret stays still, scorpion swarms)', () => {
  const playerX = 640;
  const playerY = 400;

  const archer = createEnemyFromArchetype(1, 'archer', 540, 400);
  const archerVel = computeDesiredSteering(archer, playerX, playerY, 0);
  assert.ok(archerVel.x < 0, `expected archer to kite backward, got vx=${archerVel.x}`);

  const stalker = createEnemyFromArchetype(2, 'stalker', 540, 400);
  const stalkerVel = computeDesiredSteering(stalker, playerX, playerY, 0);
  assert.ok(stalkerVel.x > 0, `expected stalker to advance, got vx=${stalkerVel.x}`);

  const weaver = createEnemyFromArchetype(3, 'weaver', 360, 400);
  const weaverVel = computeDesiredSteering(weaver, playerX, playerY, 0);
  assert.ok(Math.abs(weaverVel.y) > Math.abs(weaverVel.x), 'expected weaver to orbit laterally');

  const turret = createEnemyFromArchetype(4, 'crystal_turret', 400, 300);
  const turretVel = computeDesiredSteering(turret, playerX, playerY, 1.5);
  assert.equal(turretVel.x, 0);
  assert.equal(turretVel.y, 0);

  const queen = createEnemyFromArchetype(5, 'scarab_queen', 540, 400);
  const queenVel = computeDesiredSteering(queen, playerX, playerY, 0);
  assert.ok(queenVel.x < 0, 'expected scarab queen to keep brooding distance');
});

test('shieldbearer reduces frontal projectile damage by 75% but takes full damage from behind', () => {
  const shield = createEnemyFromArchetype(10, 'shieldbearer', 500, 400);
  shield.facingAngle = 0; // Facing right (+X)

  // Hit coming from directly in front (+X)
  const frontHit = computeShieldedDamage(shield, 620, 400, 40);
  assert.equal(frontHit.blocked, true);
  assert.equal(frontHit.finalDamage, 10);

  // Hit coming from behind (-X)
  const backHit = computeShieldedDamage(shield, 380, 400, 40);
  assert.equal(backHit.blocked, false);
  assert.equal(backHit.finalDamage, 40);
});

test('attack token pool enforces fair concurrent attack limit', () => {
  const e1 = createEnemyFromArchetype(1, 'archer', 200, 200);
  const e2 = createEnemyFromArchetype(2, 'charger', 300, 200);
  const e3 = createEnemyFromArchetype(3, 'weaver', 400, 200);
  e1.hasAttackToken = true;
  e2.hasAttackToken = true;

  assert.equal(canAcquireAttackToken([e1, e2, e3], 2), false);
  assert.equal(canAcquireAttackToken([e1, e2, e3], 3), true);

  e1.aiState = 'ko';
  assert.equal(canAcquireAttackToken([e1, e2, e3], 2), true);
});

test('cleave arc hit detection and projectile deflection work accurately', () => {
  assert.equal(isWithinCleaveArc(100, 100, 0, Math.PI * 0.88, 90, 175, 100, 16), true);
  assert.equal(isWithinCleaveArc(100, 100, 0, Math.PI * 0.88, 90, 20, 100, 16), false);

  const deflected = deflectProjectile(
    {
      id: 9,
      fromPlayer: false,
      deflected: false,
      x: 200,
      y: 200,
      vx: -300,
      vy: 0,
      radius: 8,
      damage: 1,
      life: 0.4,
      maxLife: 2,
      color: '#DC2626',
    },
    0,
  );
  assert.equal(deflected.fromPlayer, true);
  assert.equal(deflected.deflected, true);
  assert.ok(deflected.vx > 600);
  assert.ok(deflected.damage >= 58);
});

test('player damage absorbs shield charge first, respects godMode, and reaches genuine defeat at 0 HP', () => {
  const player = createInitialPlayer();
  player.hp = 2;
  player.shieldCharges = 1;

  // God mode prevents all damage
  const godHit = applyPlayerDamage(player, 1, true);
  assert.equal(godHit.damaged, false);
  assert.equal(player.shieldCharges, 1);

  // Shield absorbs hit without losing HP
  const shieldedHit = applyPlayerDamage(player, 1, false);
  assert.equal(shieldedHit.shieldAbsorbed, true);
  assert.equal(shieldedHit.damaged, false);
  assert.equal(player.hp, 2);
  assert.equal(player.shieldCharges, 0);

  player.invulnTimer = 0;
  const hit1 = applyPlayerDamage(player, 1);
  assert.equal(hit1.damaged, true);
  assert.equal(hit1.defeated, false);
  assert.equal(player.hp, 1);

  const blocked = applyPlayerDamage(player, 1);
  assert.equal(blocked.damaged, false);

  player.invulnTimer = 0;
  const hit2 = applyPlayerDamage(player, 1);
  assert.equal(hit2.damaged, true);
  assert.equal(hit2.defeated, true);
  assert.equal(player.hp, 0);
});

test('all 5 worlds (25 waves) exist and boss waves put their world boss first', () => {
  assert.equal(WAVES.length, 25);

  const bossWaves = [
    { idx: 4, boss: 'sovereign' },
    { idx: 9, boss: 'pharaoh_boss' },
    { idx: 14, boss: 'crystal_boss' },
    { idx: 19, boss: 'ember_boss' },
    { idx: 24, boss: 'mirage_boss' },
  ];

  for (const bw of bossWaves) {
    const queue = buildWaveSpawnQueue(WAVES[bw.idx]);
    assert.equal(queue[0], bw.boss);
    const expectedTotal = WAVES[bw.idx].entries.reduce((sum, e) => sum + e.count, 0);
    assert.equal(queue.length, expectedTotal);
  }
});

test('ricochet bounces projectiles off arena walls and decrements bouncesLeft', () => {
  const proj: Projectile = {
    id: 1,
    fromPlayer: true,
    deflected: false,
    x: WORLD_WIDTH - 60,
    y: 400,
    vx: 500,
    vy: 100,
    radius: 7,
    damage: 24,
    life: 0.2,
    maxLife: 1.5,
    color: '#F59E0B',
    bouncesLeft: 1,
  };
  const bounced = tryRicochetProjectile(proj, COURTYARD_PILLARS);
  assert.equal(bounced, true);
  assert.ok(proj.vx < 0);
  assert.equal(proj.bouncesLeft, 0);
});

test('critical damage roll, combo scoring, upgrade catalog (18 items), and sandbox recompute work cleanly', () => {
  assert.equal(computeScoreAward(100, 1), 100);
  assert.equal(computeScoreAward(100, 5), 200);
  assert.equal(computeScoreAward(100, 99), 325);

  const crit = rollCriticalDamage(30, 0.25, 0.1);
  assert.equal(crit.isCrit, true);
  assert.equal(crit.damage, 60);

  const nonCrit = rollCriticalDamage(30, 0.25, 0.9);
  assert.equal(nonCrit.isCrit, false);
  assert.equal(nonCrit.damage, 30);

  assert.ok(UPGRADE_CATALOG.length >= 18);

  let seed = 0.2;
  const choices = pickUpgradeChoices(3, () => {
    seed = (seed + 0.31) % 1;
    return seed;
  }, UPGRADE_CATALOG);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((c) => c.id)).size, 3);

  // Sandbox upgrade toggling recompute
  const p = createInitialPlayer();
  recomputePlayerFromUpgrades(p, ['piercing_light', 'oasis_aegis', 'sacred_vessel']);
  assert.equal(p.modifiers.pierceCount, 1);
  assert.equal(p.modifiers.waveAegis, true);
  assert.equal(p.maxHp, 7);
  recomputePlayerFromUpgrades(p, []);
  assert.equal(p.modifiers.pierceCount, 0);
  assert.equal(p.maxHp, 5);
});
