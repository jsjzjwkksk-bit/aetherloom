import type { ParticlePool } from '../game/particles';
import { getElementDef } from './elements';
import {
  OPEN_WORLD_H,
  OPEN_WORLD_W,
  TILE_SIZE,
  type DimensionData,
  type DimensionId,
  type HostileEntity,
  type HostileProjectile,
  type LivingCreature,
  type SecretLandmark,
  type WorldData,
  type WorldObject,
} from './types';
import {
  getDimensionData,
  getDimensionTerrainAt,
  isWalkableTerrain,
  isWaterTerrain,
} from './worldGen';

export function isFlyingVisual(visual: string): boolean {
  return (
    visual === 'butterfly' ||
    visual === 'firefly' ||
    visual === 'owl' ||
    visual === 'phoenix' ||
    visual === 'dragon' ||
    visual === 'wisp'
  );
}

export function isAquaticVisual(visual: string): boolean {
  return visual === 'fish';
}

export function isNpcVisual(visual: string): boolean {
  return visual === 'villager' || visual === 'alchemist' || visual === 'bard';
}

function isDryLandSpot(dim: DimensionData, x: number, y: number): boolean {
  const offsets = [
    [0, 0],
    [-9, 4],
    [9, 4],
    [0, -6],
    [0, 8],
  ];
  for (const [ox, oy] of offsets) {
    const tx = Math.floor((x + ox) / TILE_SIZE);
    const ty = Math.floor((y + oy) / TILE_SIZE);
    if (!isWalkableTerrain(getDimensionTerrainAt(dim, tx, ty))) return false;
  }
  return true;
}

/**
 * Dimension-aware peaceful creature & NPC ecosystem simulation.
 */
export function stepLivingEcosystem(
  world: WorldData,
  dt: number,
  playerX: number,
  playerY: number,
  isNight: boolean,
  particles?: ParticlePool,
  dimension: DimensionId = 'overworld',
): void {
  const dim = getDimensionData(world, dimension);
  const margin = TILE_SIZE * 1.5;

  const campfires: WorldObject[] = [];
  if (isNight) {
    for (let i = 0; i < dim.objects.length; i++) {
      const o = dim.objects[i];
      if (
        o.lit &&
        (o.elementId === 'campfire' ||
          o.elementId === 'lantern' ||
          o.elementId === 'torch' ||
          o.elementId === 'market')
      ) {
        campfires.push(o);
      }
    }
  }

  for (let i = 0; i < dim.creatures.length; i++) {
    const c = dim.creatures[i];
    const def = getElementDef(c.elementId, world.customElements);
    const visual = def?.visual ?? 'deer';
    const aquatic = isAquaticVisual(visual);
    const flying = isFlyingVisual(visual);
    const npc = isNpcVisual(visual);
    const skittish = visual === 'deer' || visual === 'sheep' || visual === 'fox';

    if (c.hitFlash && c.hitFlash > 0) {
      c.hitFlash = Math.max(0, c.hitFlash - dt);
    }
    if (c.alertTimer && c.alertTimer > 0) {
      c.alertTimer = Math.max(0, c.alertTimer - dt);
    }

    if (c.speechTimer && c.speechTimer > 0) {
      c.speechTimer = Math.max(0, c.speechTimer - dt);
      if (c.speechTimer === 0) c.speechText = undefined;
    }

    const distPlayer = Math.hypot(playerX - c.x, playerY - c.y);

    // Passive skittish wildlife reacts organically when player rushes very close
    if (skittish && distPlayer < 62 && c.mood !== 'flee') {
      c.mood = 'flee';
      c.alertTimer = 1.6;
      c.aiTimer = 1.6;
      const away = Math.atan2(c.y - playerY, c.x - playerX) + (Math.random() - 0.5) * 0.45;
      const fleeSpeed = visual === 'fox' ? 118 : 98;
      c.vx = Math.cos(away) * fleeSpeed;
      c.vy = Math.sin(away) * fleeSpeed;
      if (particles) {
        particles.burst(c.x, c.y + 6, 4, 15, 45, '#D6D3C4', 1.8, 3.2, 0.2, 0.38);
      }
    }

    // Smart NPC proximity reaction: wave and face the explorer or sidestep nearby monsters
    if (npc) {
      let nearestDanger: HostileEntity | null = null;
      let dangerDist = 210;
      for (let hIdx = 0; hIdx < dim.hostiles.length; hIdx += 1) {
        const h = dim.hostiles[hIdx];
        if (h.aiState === 'ko') continue;
        const hd = Math.hypot(h.x - c.x, h.y - c.y);
        if (hd < dangerDist) {
          dangerDist = hd;
          nearestDanger = h;
        }
      }
      if (nearestDanger) {
        const away = Math.atan2(c.y - nearestDanger.y, c.x - nearestDanger.x);
        c.mood = 'flee';
        c.vx = Math.cos(away) * 56;
        c.vy = Math.sin(away) * 56;
        c.aiTimer = Math.min(c.aiTimer, 0.4);
      } else if (distPlayer < 115) {
        c.mood = 'curious';
        c.vx *= Math.exp(-8 * dt);
        c.vy *= Math.exp(-8 * dt);
        c.facing = Math.atan2(playerY - c.y, playerX - c.x);
      }
    }

    c.aiTimer -= dt;
    if (c.aiTimer <= 0) {
      c.aiTimer = 1.4 + Math.random() * 2.8;

      if (aquatic) {
        c.mood = 'swim';
        const angle = c.facing + (Math.random() - 0.5) * 1.6;
        const speed = 26 + Math.random() * 18;
        c.vx = Math.cos(angle) * speed;
        c.vy = Math.sin(angle) * speed;
      } else if (flying) {
        c.mood = 'soar';
        const pullHome = Math.hypot(c.homeX - c.x, c.homeY - c.y) > 420;
        const baseAngle = pullHome
          ? Math.atan2(c.homeY - c.y, c.homeX - c.x) + (Math.random() - 0.5) * 0.7
          : Math.random() * Math.PI * 2;
        const speed = visual === 'dragon' || visual === 'phoenix' ? 62 : visual === 'owl' ? 48 : 34;
        c.vx = Math.cos(baseAngle) * speed;
        c.vy = Math.sin(baseAngle) * speed;
      } else if (npc && isNight && campfires.length > 0) {
        let best = campfires[0];
        let bestD = Math.hypot(best.x - c.x, best.y - c.y);
        for (let k = 1; k < campfires.length; k++) {
          const d = Math.hypot(campfires[k].x - c.x, campfires[k].y - c.y);
          if (d < bestD) {
            bestD = d;
            best = campfires[k];
          }
        }
        if (bestD > 68 && bestD < 520) {
          c.mood = 'curious';
          const a = Math.atan2(best.y - c.y, best.x - c.x) + (Math.random() - 0.5) * 0.4;
          c.vx = Math.cos(a) * 34;
          c.vy = Math.sin(a) * 34;
        } else {
          c.mood = 'rest';
          c.vx = 0;
          c.vy = 0;
        }
      } else {
        if (npc && distPlayer < 130) {
          c.mood = 'curious';
          c.vx = 0;
          c.vy = 0;
          c.facing = Math.atan2(playerY - c.y, playerX - c.x);
        } else if (Math.random() < 0.34) {
          c.mood = 'rest';
          c.vx = 0;
          c.vy = 0;
        } else {
          c.mood = 'wander';
          const tooFar = Math.hypot(c.homeX - c.x, c.homeY - c.y) > 300;
          const angle = tooFar
            ? Math.atan2(c.homeY - c.y, c.homeX - c.x) + (Math.random() - 0.5) * 0.8
            : Math.random() * Math.PI * 2;
          const speed = visual === 'fox' || visual === 'wolf' ? 46 : visual === 'golem' ? 22 : 32;
          c.vx = Math.cos(angle) * speed;
          c.vy = Math.sin(angle) * speed;
        }
      }
    }

    const nextX = Math.max(margin, Math.min(OPEN_WORLD_W - margin, c.x + c.vx * dt));
    const nextY = Math.max(margin, Math.min(OPEN_WORLD_H - margin, c.y + c.vy * dt));
    const tx = Math.floor(nextX / TILE_SIZE);
    const ty = Math.floor(nextY / TILE_SIZE);
    const tile = getDimensionTerrainAt(dim, tx, ty);

    if (aquatic) {
      if (isWaterTerrain(tile)) {
        c.x = nextX;
        c.y = nextY;
      } else {
        c.vx = -c.vx;
        c.vy = -c.vy;
        c.aiTimer = 0.25;
      }
    } else if (flying) {
      c.x = nextX;
      c.y = nextY;
    } else {
      if (isDryLandSpot(dim, nextX, nextY)) {
        c.x = nextX;
        c.y = nextY;
      } else if (!isDryLandSpot(dim, c.x, c.y)) {
        // Actively steer back onto dry inland grass if loaded near a water corner
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ];
        let recovered = false;
        for (const [dxD, dyD] of dirs) {
          const rx = c.x + dxD * 22;
          const ry = c.y + dyD * 22;
          if (isDryLandSpot(dim, rx, ry)) {
            c.x += dxD * 42 * dt;
            c.y += dyD * 42 * dt;
            c.vx = dxD * 34;
            c.vy = dyD * 34;
            recovered = true;
            break;
          }
        }
        if (!recovered && isWalkableTerrain(tile)) {
          c.x = nextX;
          c.y = nextY;
        }
      } else {
        c.vx = -c.vx * 0.7;
        c.vy = -c.vy * 0.7;
        c.aiTimer = 0.2;
      }
    }

    if (Math.hypot(c.vx, c.vy) > 4) {
      c.facing = Math.atan2(c.vy, c.vx);
    }

    if (particles && c.mood === 'flee' && Math.random() < dt * 8) {
      particles.spawn(c.x, c.y + 7, -c.vx * 0.2, -8, 2.2, 0.3, '#DDD6C3', 'circle');
    }

    if (particles && Math.random() < dt * 2.4) {
      if (visual === 'phoenix') {
        particles.spawn(c.x, c.y, (Math.random() - 0.5) * 20, -18, 3, 0.55, '#F97316', 'spark');
      } else if (visual === 'firefly' || visual === 'wisp') {
        particles.spawn(c.x, c.y, (Math.random() - 0.5) * 14, -12, 2.5, 0.65, def?.color ?? '#FDE047', 'circle');
      } else if (visual === 'dragon') {
        particles.spawn(c.x, c.y, (Math.random() - 0.5) * 22, -14, 3, 0.5, '#5EEAD4', 'spark');
      }
    }
  }
}

export interface HostileStepEvents {
  playerHitDamage: number;
  playerHitKnockX: number;
  playerHitKnockY: number;
  spawnedProjectiles: HostileProjectile[];
  telegraphCue: boolean;
}

/**
 * Distinct multi-policy Hostile & Boss AI:
 * - Ranged Kiters (bone_archer, ember_imp, sky_sentinel) keep distance & fire telegraphed bolts
 * - Chargers/Brutes (crystal_golem_hostile, magma_brute) wind up a heavy slam/charge with red telegraph ring
 * - Swarmers/Stalkers (shadow_stalker, cave_spider) flank & lunge cleanly
 * - Dimension Bosses (boss_ashen_overlord, boss_aether_leviathan) cycle radial volleys & telegraphed shockwave slams
 */
export function stepHostileEntities(
  dim: DimensionData,
  dt: number,
  playerX: number,
  playerY: number,
  survivalActive: boolean,
  particles?: ParticlePool,
): HostileStepEvents {
  const events: HostileStepEvents = {
    playerHitDamage: 0,
    playerHitKnockX: 0,
    playerHitKnockY: 0,
    spawnedProjectiles: [],
    telegraphCue: false,
  };

  let activeAttackers = 0;
  const maxConcurrentAttackers = 4;
  const margin = TILE_SIZE * 1.5;

  for (let i = dim.hostiles.length - 1; i >= 0; i--) {
    const h = dim.hostiles[i];
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
    if (h.attackCooldown > 0) h.attackCooldown = Math.max(0, h.attackCooldown - dt);

    // KO dissolve animation before removal
    if (h.aiState === 'ko') {
      h.koTimer -= dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vx *= 0.9;
      h.vy *= 0.9;
      if (h.koTimer <= 0) {
        dim.hostiles.splice(i, 1);
      }
      continue;
    }

    const dx = playerX - h.x;
    const dy = playerY - h.y;
    const dist = Math.hypot(dx, dy);
    const aggroRange = h.isBoss ? 460 : 310;

    if (!survivalActive || dist > aggroRange * 1.35) {
      // Gentle patrol near home
      h.aiState = 'idle';
      h.aiTimer -= dt;
      if (h.aiTimer <= 0) {
        h.aiTimer = 1.6 + Math.random() * 2.2;
        const backHome = Math.hypot(h.homeX - h.x, h.homeY - h.y) > 200;
        const a = backHome
          ? Math.atan2(h.homeY - h.y, h.homeX - h.x)
          : Math.random() * Math.PI * 2;
        h.vx = Math.cos(a) * h.speed * 0.35;
        h.vy = Math.sin(a) * h.speed * 0.35;
      }
      moveHostileSafely(dim, h, dt, margin);
      continue;
    }

    const isRanged =
      h.archetype === 'bone_archer' ||
      h.archetype === 'ember_imp' ||
      h.archetype === 'sky_sentinel';
    const isHeavy =
      h.archetype === 'magma_brute' ||
      h.archetype === 'crystal_golem_hostile' ||
      h.isBoss;

    h.facing = Math.atan2(dy, dx);

    // Windup telegraph phase
    if (h.aiState === 'windup') {
      h.aiTimer -= dt;
      h.vx *= 0.85;
      h.vy *= 0.85;
      if (h.aiTimer <= 0) {
        h.aiState = 'attack';
        if (h.isBoss) {
          h.attackPattern = (h.attackPattern + 1) % 2;
          if (h.attackPattern === 0) {
            // Radial 8-bolt volley
            const count = h.archetype === 'boss_aether_leviathan' ? 10 : 8;
            const col = h.archetype === 'boss_aether_leviathan' ? '#2DD4BF' : '#FB923C';
            for (let k = 0; k < count; k++) {
              const ang = h.facing + (k / count) * Math.PI * 2;
              events.spawnedProjectiles.push({
                id: `proj_${h.id}_${Date.now()}_${k}`,
                x: h.x,
                y: h.y,
                vx: Math.cos(ang) * 235,
                vy: Math.sin(ang) * 235,
                damage: h.damage,
                color: col,
                radius: 7,
                life: 2.2,
                fromPlayer: false,
              });
            }
            particles?.burst(h.x, h.y, 18, 40, 140, col, 3, 6, 0.3, 0.55);
          } else {
            // Telegraphed shockwave slam at telegraphX/Y
            const slamDist = Math.hypot(playerX - h.telegraphX, playerY - h.telegraphY);
            const slamRadius = 88;
            particles?.burst(
              h.telegraphX,
              h.telegraphY,
              22,
              40,
              160,
              h.archetype === 'boss_aether_leviathan' ? '#5EEAD4' : '#EF4444',
              3,
              6,
              0.3,
              0.6,
            );
            if (slamDist <= slamRadius) {
              events.playerHitDamage = Math.max(events.playerHitDamage, h.damage + 2);
              const ka = Math.atan2(playerY - h.telegraphY, playerX - h.telegraphX);
              events.playerHitKnockX = Math.cos(ka) * 180;
              events.playerHitKnockY = Math.sin(ka) * 180;
            }
          }
          h.aiState = 'recover';
          h.aiTimer = 0.7;
          h.attackCooldown = 1.9;
        } else if (isRanged) {
          const ang = Math.atan2(playerY - h.y, playerX - h.x);
          const col =
            h.archetype === 'ember_imp'
              ? '#FB923C'
              : h.archetype === 'sky_sentinel'
                ? '#38BDF8'
                : '#E2E8F0';
          events.spawnedProjectiles.push({
            id: `proj_${h.id}_${Date.now()}`,
            x: h.x,
            y: h.y,
            vx: Math.cos(ang) * 250,
            vy: Math.sin(ang) * 250,
            damage: h.damage,
            color: col,
            radius: 5,
            life: 1.8,
            fromPlayer: false,
          });
          h.aiState = 'recover';
          h.aiTimer = 0.45;
          h.attackCooldown = 1.7;
        } else {
          // Heavy lunge / melee strike
          const ang = Math.atan2(h.telegraphY - h.y, h.telegraphX - h.x);
          h.vx = Math.cos(ang) * h.speed * 2.4;
          h.vy = Math.sin(ang) * h.speed * 2.4;
          h.aiTimer = 0.24;
          h.attackCooldown = 1.45;
        }
      }
      continue;
    }

    if (h.aiState === 'attack') {
      h.aiTimer -= dt;
      moveHostileSafely(dim, h, dt, margin);
      if (Math.hypot(playerX - h.x, playerY - h.y) <= h.radius + 18) {
        events.playerHitDamage = Math.max(events.playerHitDamage, h.damage);
        const ka = Math.atan2(playerY - h.y, playerX - h.x);
        events.playerHitKnockX = Math.cos(ka) * 145;
        events.playerHitKnockY = Math.sin(ka) * 145;
        h.aiState = 'recover';
        h.aiTimer = 0.55;
      } else if (h.aiTimer <= 0) {
        h.aiState = 'recover';
        h.aiTimer = 0.4;
      }
      continue;
    }

    if (h.aiState === 'recover') {
      h.aiTimer -= dt;
      h.vx *= 0.86;
      h.vy *= 0.86;
      moveHostileSafely(dim, h, dt, margin);
      if (h.aiTimer <= 0) h.aiState = 'chase';
      continue;
    }

    // Active Chase / Positioning Policy
    if (dist <= aggroRange) {
      h.aiState = 'chase';
      const nx = dist > 1 ? dx / dist : 1;
      const ny = dist > 1 ? dy / dist : 0;

      if (isRanged) {
        // Kiter policy: maintain ~160px optimal distance
        if (dist < 115) {
          h.vx = -nx * h.speed;
          h.vy = -ny * h.speed;
        } else if (dist > 205) {
          h.vx = nx * h.speed;
          h.vy = ny * h.speed;
        } else {
          // Strafe orbit
          h.vx = -ny * h.speed * 0.65;
          h.vy = nx * h.speed * 0.65;
        }
        if (h.attackCooldown <= 0 && activeAttackers < maxConcurrentAttackers) {
          activeAttackers += 1;
          h.aiState = 'windup';
          h.aiTimer = 0.45;
          h.telegraphX = playerX;
          h.telegraphY = playerY;
          events.telegraphCue = true;
        }
      } else if (h.isBoss) {
        // Boss orbits/advances and triggers telegraphed patterns
        h.vx = nx * h.speed * (dist > 140 ? 1 : 0.35);
        h.vy = ny * h.speed * (dist > 140 ? 1 : 0.35);
        if (h.attackCooldown <= 0 && dist < 340) {
          h.aiState = 'windup';
          h.aiTimer = 0.68;
          h.telegraphX = playerX;
          h.telegraphY = playerY;
          events.telegraphCue = true;
        }
      } else if (isHeavy) {
        // Heavy charger/slam
        h.vx = nx * h.speed;
        h.vy = ny * h.speed;
        if (h.attackCooldown <= 0 && dist < 110 && activeAttackers < maxConcurrentAttackers) {
          activeAttackers += 1;
          h.aiState = 'windup';
          h.aiTimer = 0.52;
          h.telegraphX = playerX;
          h.telegraphY = playerY;
          events.telegraphCue = true;
        }
      } else {
        // Agile stalker/spider flanker
        const flank = Math.sin(h.homeX + dist * 0.03) * 0.38;
        const fx = nx * Math.cos(flank) - ny * Math.sin(flank);
        const fy = nx * Math.sin(flank) + ny * Math.cos(flank);
        h.vx = fx * h.speed;
        h.vy = fy * h.speed;
        if (h.attackCooldown <= 0 && dist < 74 && activeAttackers < maxConcurrentAttackers) {
          activeAttackers += 1;
          h.aiState = 'windup';
          h.aiTimer = 0.34;
          h.telegraphX = playerX;
          h.telegraphY = playerY;
          events.telegraphCue = true;
        }
      }

      moveHostileSafely(dim, h, dt, margin);
    }
  }

  return events;
}

function moveHostileSafely(dim: DimensionData, h: HostileEntity, dt: number, margin: number): void {
  const nextX = Math.max(margin, Math.min(OPEN_WORLD_W - margin, h.x + h.vx * dt));
  const nextY = Math.max(margin, Math.min(OPEN_WORLD_H - margin, h.y + h.vy * dt));
  const flying = h.archetype === 'sky_sentinel' || h.archetype === 'boss_aether_leviathan';
  if (flying) {
    h.x = nextX;
    h.y = nextY;
    return;
  }
  const tx = Math.floor(nextX / TILE_SIZE);
  const ty = Math.floor(h.y / TILE_SIZE);
  if (isWalkableTerrain(getDimensionTerrainAt(dim, tx, ty))) {
    h.x = nextX;
  }
  const tx2 = Math.floor(h.x / TILE_SIZE);
  const ty2 = Math.floor(nextY / TILE_SIZE);
  if (isWalkableTerrain(getDimensionTerrainAt(dim, tx2, ty2))) {
    h.y = nextY;
  }
}

export function findPairedPortal(
  world: WorldData,
  sourceObj: WorldObject,
  dimension: DimensionId = 'overworld',
): WorldObject | null {
  const dim = getDimensionData(world, dimension);
  const portals = dim.objects.filter((o) => {
    if (o.id === sourceObj.id) return false;
    const def = getElementDef(o.elementId, world.customElements);
    return def?.interactive === 'portal';
  });
  if (portals.length === 0) return null;
  let best = portals[0];
  let bestDist = Math.hypot(best.x - sourceObj.x, best.y - sourceObj.y);
  for (let i = 1; i < portals.length; i++) {
    const d = Math.hypot(portals[i].x - sourceObj.x, portals[i].y - sourceObj.y);
    if (d > bestDist) {
      bestDist = d;
      best = portals[i];
    }
  }
  return best;
}

export function checkNearbySecrets(
  world: WorldData,
  playerX: number,
  playerY: number,
  dimension: DimensionId = 'overworld',
): SecretLandmark | null {
  const dim = getDimensionData(world, dimension);
  for (let i = 0; i < dim.secrets.length; i++) {
    const s = dim.secrets[i];
    if (s.discovered) continue;
    if (Math.hypot(s.x - playerX, s.y - playerY) <= 78) {
      s.discovered = true;
      return s;
    }
  }
  return null;
}

export function findNearestCreature(
  world: WorldData,
  wx: number,
  wy: number,
  maxDist = 42,
  dimension: DimensionId = 'overworld',
): LivingCreature | null {
  const dim = getDimensionData(world, dimension);
  let best: LivingCreature | null = null;
  let bestD = maxDist;
  for (let i = 0; i < dim.creatures.length; i++) {
    const c = dim.creatures[i];
    const d = Math.hypot(c.x - wx, c.y - wy);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

export function findNearestObject(
  world: WorldData,
  wx: number,
  wy: number,
  maxDist = 40,
  dimension: DimensionId = 'overworld',
): WorldObject | null {
  const dim = getDimensionData(world, dimension);
  let best: WorldObject | null = null;
  let bestD = maxDist;
  for (let i = 0; i < dim.objects.length; i++) {
    const o = dim.objects[i];
    const d = Math.hypot(o.x - wx, o.y - wy);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

export function findNearestHostile(
  dim: DimensionData,
  wx: number,
  wy: number,
  maxDist = 52,
): HostileEntity | null {
  let best: HostileEntity | null = null;
  let bestD = maxDist;
  for (let i = 0; i < dim.hostiles.length; i++) {
    const h = dim.hostiles[i];
    if (h.aiState === 'ko') continue;
    const d = Math.hypot(h.x - wx, h.y - wy);
    if (d < bestD + h.radius * 0.6) {
      bestD = d;
      best = h;
    }
  }
  return best;
}
