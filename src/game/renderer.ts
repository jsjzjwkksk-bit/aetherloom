import { PALETTE, PLAYER_BASE, SPAWN_PORTALS, WORLD_HEIGHT, WORLD_WIDTH } from './constants';
import { drawAllEnemies, drawAllEnemyTelegraphs } from './enemyArt';
import type { FloaterPool, ParticlePool } from './particles';
import type {
  Enemy,
  GamePhase,
  HazardZone,
  Pickup,
  Pillar,
  PlayerState,
  Projectile,
  WaveEventType,
  WorldId,
} from './types';
import {
  drawWorldCenterpiece,
  drawWorldPillar,
  drawWorldStaticFloor,
  WORLD_THEMES,
} from './worlds';

export interface RenderContextState {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  viewportWidth: number;
  viewportHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  shakeX: number;
  shakeY: number;
  worldTime: number;
  phase: GamePhase;
  worldId: WorldId;
  waveEvent: WaveEventType;
  customPillars: Pillar[];
  player: PlayerState;
  enemies: Enemy[];
  projectiles: Projectile[];
  hazards: HazardZone[];
  pickups: Pickup[];
  particles: ParticlePool;
  floaters: FloaterPool;
  ambientMotes: Array<{ x: number; y: number; vx: number; vy: number; r: number; a: number }>;
}

const staticWorldCache = new Map<WorldId, HTMLCanvasElement>();

function getStaticWorldCanvas(worldId: WorldId): HTMLCanvasElement {
  const existing = staticWorldCache.get(worldId);
  if (existing) return existing;
  const offscreen = document.createElement('canvas');
  offscreen.width = WORLD_WIDTH;
  offscreen.height = WORLD_HEIGHT;
  const octx = offscreen.getContext('2d');
  if (octx) {
    drawWorldStaticFloor(octx, worldId);
  }
  staticWorldCache.set(worldId, offscreen);
  return offscreen;
}

export function renderGameWorld(state: RenderContextState): void {
  const { ctx, dpr, viewportWidth, viewportHeight, scale, offsetX, offsetY, shakeX, shakeY } = state;
  const theme = WORLD_THEMES[state.worldId];

  ctx.save();
  ctx.scale(dpr, dpr);

  // Outer stone surround matched to active world
  ctx.fillStyle = theme.outerBg;
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);

  // Apply fixed top-down world-to-screen transform + camera shake
  ctx.save();
  ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
  ctx.scale(scale, scale);

  // 1 fast drawImage blits the cached floor, details, parapet, and default 4 world pillars
  ctx.drawImage(getStaticWorldCanvas(state.worldId), 0, 0);

  // Dynamic sandbox custom pillars (rendered live so add/remove is instant!)
  for (let i = 0; i < state.customPillars.length; i++) {
    drawWorldPillar(ctx, state.customPillars[i], state.worldId);
  }

  drawBrazierFlames(ctx, state.worldTime, theme.torchOuter, theme.torchCore);
  drawSpawnPortals(ctx, state.worldTime, state.phase, theme.accentColor);
  drawWorldCenterpiece(ctx, state.worldId, state.worldTime);
  drawHazards(ctx, state.hazards, state.worldTime);
  drawPickups(ctx, state.pickups, state.worldTime);
  drawAllEnemyTelegraphs(ctx, state.enemies, state.worldTime);

  drawAllEnemies(ctx, state.enemies, state.worldTime);
  drawPlayer(ctx, state.player, state.worldTime);
  drawProjectiles(ctx, state.projectiles);
  drawParticles(ctx, state.particles);

  if (state.worldId === 'oasis' || state.worldId === 'sunken') {
    drawPalmShadows(ctx, state.worldTime);
  }
  drawAmbientMotes(ctx, state.ambientMotes, theme.moteColor);

  // Mid-wave Sandstorm Event atmospheric sweep (keeps center clear enough to fight!)
  if (state.waveEvent === 'sandstorm' && state.phase === 'playing') {
    drawSandstormOverlay(ctx, state.worldTime);
  }

  drawFloaters(ctx, state.floaters);

  // Title-stage warm negative-space vignette on the right third for RTL Arabic title clarity
  if (state.phase === 'title') {
    const titleScrim = ctx.createLinearGradient(WORLD_WIDTH * 0.44, 0, WORLD_WIDTH, 0);
    titleScrim.addColorStop(0, 'rgba(22, 16, 12, 0)');
    titleScrim.addColorStop(0.55, 'rgba(22, 16, 12, 0.58)');
    titleScrim.addColorStop(1, 'rgba(22, 16, 12, 0.86)');
    ctx.fillStyle = titleScrim;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  ctx.restore();

  // Critical Low-HP peripheral crimson vignette
  if (state.phase === 'playing' && state.player.hp <= 1 && state.player.hp > 0) {
    const pulse = 0.24 + Math.sin(state.worldTime * 7) * 0.08;
    const lowGrad = ctx.createRadialGradient(
      viewportWidth * 0.5,
      viewportHeight * 0.5,
      Math.min(viewportWidth, viewportHeight) * 0.34,
      viewportWidth * 0.5,
      viewportHeight * 0.5,
      Math.max(viewportWidth, viewportHeight) * 0.65,
    );
    lowGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    lowGrad.addColorStop(1, `rgba(185, 28, 28, ${pulse.toFixed(3)})`);
    ctx.fillStyle = lowGrad;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  ctx.restore();
}

function drawBrazierFlames(
  ctx: CanvasRenderingContext2D,
  time: number,
  outerColor: string,
  coreColor: string,
): void {
  const braziers = [
    { x: 40, y: 40 },
    { x: WORLD_WIDTH - 40, y: 40 },
    { x: 40, y: WORLD_HEIGHT - 40 },
    { x: WORLD_WIDTH - 40, y: WORLD_HEIGHT - 40 },
  ];
  for (let i = 0; i < braziers.length; i++) {
    const b = braziers[i];
    const flicker = 0.85 + Math.sin(time * 9 + i * 2.1) * 0.15;

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 32 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3.5 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpawnPortals(
  ctx: CanvasRenderingContext2D,
  time: number,
  phase: GamePhase,
  accentColor: string,
): void {
  const alpha = phase === 'title' ? 0.22 : 0.42;
  for (let i = 0; i < SPAWN_PORTALS.length; i++) {
    const p = SPAWN_PORTALS[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 0.35 * (i % 2 === 0 ? 1 : -1));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHazards(ctx: CanvasRenderingContext2D, hazards: HazardZone[], time: number): void {
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    ctx.save();
    ctx.translate(h.x, h.y);

    // Friendly ember dash trail patch
    if (h.kind === 'ember_patch') {
      const fade = 1 - Math.min(1, h.elapsed / h.activeDuration);
      ctx.fillStyle = `rgba(249, 115, 22, ${(fade * 0.34).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(fade * 0.7).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const colorStroke =
      h.kind === 'crystal_shard'
        ? 'rgba(192, 132, 252, 0.9)'
        : h.kind === 'tomb_beam'
          ? 'rgba(20, 184, 166, 0.9)'
          : h.kind === 'magma_geyser'
            ? 'rgba(249, 115, 22, 0.92)'
            : 'rgba(220, 38, 38, 0.88)';

    const colorFillBase =
      h.kind === 'crystal_shard'
        ? '168, 85, 247'
        : h.kind === 'tomb_beam'
          ? '20, 184, 166'
          : h.kind === 'magma_geyser'
            ? '234, 88, 12'
            : '220, 38, 38';

    if (!h.detonated) {
      const progress = Math.min(1, h.elapsed / Math.max(0.01, h.windupDuration));
      ctx.fillStyle = `rgba(${colorFillBase}, ${(0.12 + progress * 0.18).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = colorStroke;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * progress, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(time * 4);
      ctx.strokeStyle = 'rgba(254, 226, 226, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.55, 0, Math.PI * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.55, Math.PI, Math.PI * 1.7);
      ctx.stroke();
    } else {
      const fade = 1 - Math.min(1, (h.elapsed - h.windupDuration) / Math.max(0.01, h.activeDuration));
      ctx.fillStyle = `rgba(${colorFillBase}, ${(fade * 0.56).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(253, 230, 138, ${(fade * 0.9).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * (1 + (1 - fade) * 0.14), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawPickups(ctx: CanvasRenderingContext2D, pickups: Pickup[], time: number): void {
  for (let i = 0; i < pickups.length; i++) {
    const item = pickups[i];
    const bob = Math.sin(item.bobPhase + time * 2) * 3.5;

    ctx.save();
    ctx.translate(item.x, item.y + bob);

    ctx.fillStyle = 'rgba(24, 16, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 11 - bob * 0.5, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (item.kind === 'gem') {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = PALETTE.sunGold;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-2.5, -2.5, 5, 5);
    } else if (item.kind === 'big_gem') {
      // Royal large faceted jewel dropped by elites/bosses/caravans
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-4, -4, 8, 8);
    } else if (item.kind === 'heal') {
      ctx.fillStyle = '#14B8A6';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.bezierCurveTo(9, -1, 8, 9, 0, 9);
      ctx.bezierCurveTo(-8, 9, -9, -1, 0, -10);
      ctx.fill();
      ctx.strokeStyle = '#0F4C54';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#CCFBF1';
      ctx.beginPath();
      ctx.arc(-2.5, 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'buff_speed') {
      // Luminous wind chevron orb
      ctx.fillStyle = '#0D9488';
      ctx.strokeStyle = '#99F6E4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(3, 0);
      ctx.lineTo(-4, 4);
      ctx.stroke();
    } else if (item.kind === 'buff_shield') {
      // Golden shield crest pickup
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(10, -6);
      ctx.lineTo(8, 5);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 5);
      ctx.lineTo(-10, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (item.kind === 'buff_magnet') {
      // Prismatic magnet horseshoe orb
      ctx.fillStyle = '#7E22CE';
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 1, 5, Math.PI, 0, false);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Active Oasis Aegis / Light Shield ring
  if (p.shieldCharges > 0) {
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 11, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Speed buff aura
  if (p.speedBuffTimer > 0) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dash i-frame oasis aura
  if (p.dashTimer > 0) {
    ctx.strokeStyle = PALETTE.oasisFoam;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crescent Cleave sweeping golden-teal (or fiery if blazing blade) arc
  if (p.cleaveTimer > 0) {
    const progress = 1 - p.cleaveTimer / PLAYER_BASE.cleaveDuration;
    const radius = PLAYER_BASE.cleaveRadius * p.modifiers.cleaveRadiusMult;
    const halfArc = PLAYER_BASE.cleaveArc * 0.5;
    const startA = p.cleaveAngle - halfArc * p.cleaveDirSign;
    const endA = p.cleaveAngle + halfArc * p.cleaveDirSign;
    const currentEnd = startA + (endA - startA) * Math.min(1, progress * 1.45);
    const alpha = Math.max(0, 1 - progress * 0.85);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.modifiers.burnCleave
      ? 'rgba(249, 115, 22, 0.28)'
      : 'rgba(253, 224, 71, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, Math.min(startA, currentEnd), Math.max(startA, currentEnd));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = p.modifiers.burnCleave ? '#FB923C' : '#FEF08A';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, radius - 3, Math.min(startA, currentEnd), Math.max(startA, currentEnd));
    ctx.stroke();

    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 14, Math.min(startA, currentEnd), Math.max(startA, currentEnd));
    ctx.stroke();
    ctx.restore();
  }

  if (p.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 && p.dashTimer <= 0) {
    ctx.globalAlpha = 0.55;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(30, 18, 10, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, p.radius * 0.72, p.radius * 0.96, p.radius * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  const gaitBob = Math.sin(p.walkDistance * 0.14) * 2.2;
  ctx.translate(0, gaitBob);
  ctx.scale(p.scaleX, p.scaleY);

  ctx.rotate(p.facingAngle);
  ctx.translate(-p.recoil * 4, 0);

  const flash = p.hitFlashTimer > 0;

  // Flowing cloak
  const cloakWave = Math.sin(p.walkDistance * 0.12 + time * 3) * 4;
  ctx.fillStyle = flash ? '#FFFFFF' : '#0F5C66';
  ctx.strokeStyle = '#092B30';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.quadraticCurveTo(-24, -12 + cloakWave, -26, cloakWave * 0.5);
  ctx.quadraticCurveTo(-24, 12 + cloakWave, -4, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden trim sash
  ctx.fillStyle = flash ? '#FFFFFF' : '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 0, p.radius - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Ivory keffiyeh & golden agal headband
  ctx.fillStyle = flash ? '#FFFFFF' : '#FDF6E3';
  ctx.beginPath();
  ctx.arc(2, 0, p.radius * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(2, 0, p.radius * 0.48, 0, Math.PI * 2);
  ctx.stroke();

  // Scimitar at right flank
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 13);
  ctx.quadraticCurveTo(22, 16, 26, 4);
  ctx.stroke();
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(8, 13, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Weapon tip cue matching equipped weapon (bow/spear/bomb)
  if (p.weapon === 'spear') {
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(28, -6);
    ctx.stroke();
  } else if (p.weapon === 'bomb') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(17, -7, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(17, -6, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]): void {
  for (let i = 0; i < projectiles.length; i++) {
    const proj = projectiles[i];
    const ang = Math.atan2(proj.vy, proj.vx);

    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(ang);

    if (proj.fromPlayer) {
      if (proj.weaponKind === 'spear') {
        ctx.strokeStyle = '#2DD4BF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.fillStyle = '#CCFBF1';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(8, -5);
        ctx.lineTo(8, 5);
        ctx.closePath();
        ctx.fill();
      } else if (proj.weaponKind === 'bomb') {
        ctx.fillStyle = '#EA580C';
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(2, -2, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = proj.deflected ? 'rgba(45, 212, 191, 0.35)' : 'rgba(245, 158, 11, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-6, 0, proj.radius * 2.2, proj.radius * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = proj.deflected ? '#2DD4BF' : proj.color || '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(proj.radius * 1.5, 0);
        ctx.lineTo(-proj.radius, -proj.radius * 0.85);
        ctx.lineTo(-proj.radius * 0.4, 0);
        ctx.lineTo(-proj.radius, proj.radius * 0.85);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(2, 0, proj.radius * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(220, 38, 38, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 1.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = proj.color || '#DC2626';
      ctx.strokeStyle = '#3B0808';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(1.5, 0, proj.radius * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, pool: ParticlePool): void {
  const items = pool.items;
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    if (!p.active) continue;
    const t = 1 - p.life / p.maxLife;

    ctx.save();
    ctx.globalAlpha = Math.max(0, t);
    if (p.shape === 'ring') {
      const r = p.size * (0.35 + (1 - t) * 0.75);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.5 * t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 1.2, -p.size * 0.45, p.size * 2.4, p.size * 0.9);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPalmShadows(ctx: CanvasRenderingContext2D, time: number): void {
  const clusters = [
    { x: 46, y: 52, baseAngle: 0.65 },
    { x: WORLD_WIDTH - 46, y: WORLD_HEIGHT - 44, baseAngle: -2.45 },
  ];

  ctx.save();
  ctx.fillStyle = 'rgba(38, 25, 14, 0.11)';
  for (let c = 0; c < clusters.length; c++) {
    const cl = clusters[c];
    const sway = Math.sin(time * 0.85 + c * 2) * 0.06;
    ctx.save();
    ctx.translate(cl.x, cl.y);
    for (let f = -2; f <= 2; f++) {
      ctx.save();
      ctx.rotate(cl.baseAngle + f * 0.32 + sway);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(85, -18, 175, 0);
      ctx.quadraticCurveTo(85, 18, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  motes: Array<{ x: number; y: number; r: number; a: number }>,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    ctx.globalAlpha = m.a;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSandstormOverlay(ctx: CanvasRenderingContext2D, time: number): void {
  ctx.save();
  // Soft sandy haze reducing peripheral visibility while keeping central combat readable
  const grad = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    180,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.68,
  );
  grad.addColorStop(0, 'rgba(217, 167, 96, 0.08)');
  grad.addColorStop(1, 'rgba(138, 92, 40, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Diagonal wind streaks
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = ((i * 110 - time * 420) % (WORLD_WIDTH + 200)) + (WORLD_WIDTH + 200);
    const wrappedX = (x % (WORLD_WIDTH + 200)) - 100;
    const y = (i * 53 + time * 90) % WORLD_HEIGHT;
    ctx.beginPath();
    ctx.moveTo(wrappedX, y);
    ctx.lineTo(wrappedX - 75, y + 22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloaters(ctx: CanvasRenderingContext2D, pool: FloaterPool): void {
  const items = pool.items;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < items.length; i++) {
    const f = items[i];
    if (!f.active) continue;
    const t = 1 - f.life / f.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.font = `700 ${Math.round(17 * f.scale)}px 'Tajawal', sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(24, 16, 10, 0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}
