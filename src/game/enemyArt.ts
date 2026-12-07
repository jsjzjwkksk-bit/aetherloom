import { PALETTE } from './constants';
import type { Enemy } from './types';

export function drawAllEnemyTelegraphs(
  ctx: CanvasRenderingContext2D,
  enemies: Enemy[],
  time: number,
): void {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.aiState !== 'telegraph') continue;

    const pulse = 0.55 + Math.sin(time * 28) * 0.3;

    // Aiming sight-line telegraph
    if (
      e.archetype === 'archer' ||
      e.archetype === 'wraith' ||
      e.archetype === 'sand_mage' ||
      (e.archetype === 'sovereign' && e.phase === 1) ||
      (e.archetype === 'ember_boss' && e.phase === 2) ||
      (e.archetype === 'mirage_boss' && e.phase === 1)
    ) {
      const len = e.isBoss ? 340 : 420;
      ctx.save();
      ctx.strokeStyle =
        e.archetype === 'wraith'
          ? `rgba(103, 232, 249, ${pulse})`
          : `rgba(220, 38, 38, ${pulse})`;
      ctx.lineWidth = e.isBoss ? 3 : 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.facingAngle) * len, e.y + Math.sin(e.facingAngle) * len);
      ctx.stroke();
      ctx.restore();
    }

    // Directional charge-lane telegraph
    if (
      e.archetype === 'charger' ||
      e.archetype === 'imp' ||
      (e.archetype === 'sovereign' && e.phase === 2) ||
      (e.archetype === 'crystal_boss' && e.phase === 3) ||
      (e.archetype === 'ember_boss' && e.phase === 3) ||
      (e.archetype === 'mirage_boss' && e.phase === 3)
    ) {
      const laneLen = e.archetype === 'imp' ? 190 : 300;
      const laneHalfW = e.radius * 0.92;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      ctx.fillRect(0, -laneHalfW, laneLen, laneHalfW * 2);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, -laneHalfW, laneLen, laneHalfW * 2);

      const shift = (time * 160) % 40;
      ctx.strokeStyle = 'rgba(254, 226, 226, 0.85)';
      ctx.lineWidth = 2.5;
      for (let x = shift; x < laneLen - 24; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x + 12, 0);
        ctx.lineTo(x, 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bomber & Mummy & Magma Beast radial blast telegraph
    if (e.archetype === 'bomber' || e.archetype === 'mummy' || e.archetype === 'magma_beast') {
      const blastR = e.archetype === 'bomber' ? 88 : e.archetype === 'magma_beast' ? 112 : 82;
      ctx.save();
      ctx.fillStyle = `rgba(220, 38, 38, ${(0.18 + pulse * 0.15).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, blastR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, blastR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crystal Turret & Radial Ring Boss telegraph
    if (
      e.archetype === 'crystal_turret' ||
      (e.archetype === 'pharaoh_boss' && e.phase === 1) ||
      (e.archetype === 'crystal_boss' && e.phase === 1)
    ) {
      ctx.save();
      ctx.strokeStyle =
        e.archetype === 'pharaoh_boss'
          ? `rgba(45, 212, 191, ${pulse})`
          : `rgba(192, 132, 252, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 16 + Math.sin(time * 24) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawAllEnemies(
  ctx: CanvasRenderingContext2D,
  enemies: Enemy[],
  time: number,
): void {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.aiState === 'spawning') {
      const dur = e.isBoss ? 1.15 : 0.9;
      const t = 1 - Math.max(0, e.stateTimer / dur);
      ctx.strokeStyle = PALETTE.crimson;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * (1.8 - t * 0.7), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = t * 0.85;
    } else if (e.aiState === 'ko') {
      const fade = Math.max(0, e.stateTimer / e.koDuration);
      ctx.globalAlpha = fade;
      ctx.scale(1 + (1 - fade) * 0.35, 1 - (1 - fade) * 0.45);
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(24, 15, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2, e.radius * 0.7, e.radius * 0.95, e.radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(e.scaleX, e.scaleY);

    const flash = e.hitFlashTimer > 0;
    const isTelegraph = e.aiState === 'telegraph';

    drawEnemyBody(ctx, e, time, flash, isTelegraph);

    // Burn flame overlay if ignited by blazing blade
    if (e.burnTimer > 0 && e.aiState !== 'ko') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.78)';
      for (let b = 0; b < 3; b++) {
        const bx = Math.cos(time * 9 + b * 2.1) * (e.radius * 0.65);
        const by = -e.radius * 0.35 + Math.sin(time * 12 + b) * 4;
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Compact health bar over damaged regular enemies (bosses use top HUD bar)
    if (!e.isBoss && e.aiState !== 'ko' && e.hp < e.maxHp) {
      const bw = Math.max(30, e.radius * 1.8);
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - 14;
      ctx.fillStyle = 'rgba(20, 14, 10, 0.78)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = e.hasFrontShield ? '#F59E0B' : '#EF4444';
      ctx.fillRect(bx + 1, by + 1, Math.max(0, (bw - 2) * (e.hp / e.maxHp)), 3);
    }
  }
}

function drawEnemyBody(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  flash: boolean,
  isTelegraph: boolean,
): void {
  switch (e.archetype) {
    case 'stalker': {
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#3B281E';
      ctx.strokeStyle = '#140E0A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(e.radius + 3, 0);
      ctx.lineTo(2, -e.radius * 0.88);
      ctx.lineTo(-e.radius, -e.radius * 0.45);
      ctx.lineTo(-e.radius * 0.65, 0);
      ctx.lineTo(-e.radius, e.radius * 0.45);
      ctx.lineTo(2, e.radius * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#FFFFFF' : isTelegraph ? '#F87171' : '#D97706';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(8, -5, 2.6, 0, Math.PI * 2);
      ctx.arc(8, 5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'archer': {
      ctx.translate(0, Math.sin(time * 5 + e.id) * 3);
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#312E81';
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
      ctx.beginPath();
      ctx.arc(3, 0, e.radius * 0.58, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isTelegraph ? '#FEF08A' : '#F87171';
      ctx.beginPath();
      ctx.arc(7, -3.5, 2.5, 0, Math.PI * 2);
      ctx.arc(7, 3.5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isTelegraph ? '#FDE047' : '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(8, 0, 16, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      break;
    }

    case 'charger': {
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
      ctx.strokeStyle = '#1C110E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-e.radius * 0.9, -e.radius * 0.92, e.radius * 1.8, e.radius * 1.84, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#FFFFFF' : '#451A1A';
      ctx.fillRect(-10, -e.radius * 0.82, 16, e.radius * 1.64);

      ctx.strokeStyle = isTelegraph ? '#FEF08A' : '#EAB308';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10, -14);
      ctx.quadraticCurveTo(28, -22, 32, -8);
      ctx.moveTo(10, 14);
      ctx.quadraticCurveTo(28, 22, 32, 8);
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#F97316';
      ctx.beginPath();
      ctx.arc(6, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'weaver': {
      ctx.translate(0, Math.sin(time * 4.5 + e.id) * 3.5);
      for (let s = 0; s < 3; s++) {
        const a = time * 2.8 + (s * Math.PI * 2) / 3;
        ctx.fillStyle = isTelegraph ? '#F87171' : '#EAB308';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (e.radius + 8), Math.sin(a) * (e.radius + 8), 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
      ctx.strokeStyle = '#2E1065';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 3);
      ctx.lineTo(e.radius + 2, 0);
      ctx.lineTo(0, e.radius + 3);
      ctx.lineTo(-e.radius - 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FEF08A' : '#E9D5FF';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 10 NEW REGULAR ENEMIES
    case 'scorpion': {
      ctx.rotate(e.facingAngle);
      // Segmented stinger tail curled behind
      ctx.strokeStyle = flash ? '#FFFFFF' : '#14B8A6';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(-18, -8, -14, 0);
      ctx.stroke();
      // Pincers
      ctx.strokeStyle = flash ? '#FFFFFF' : '#B45309';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(6, -5);
      ctx.lineTo(15, -10);
      ctx.moveTo(6, 5);
      ctx.lineTo(15, 10);
      ctx.stroke();
      // Body
      ctx.fillStyle = flash ? '#FFFFFF' : '#451A03';
      ctx.strokeStyle = '#0F0905';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.arc(6, -3, 2, 0, Math.PI * 2);
      ctx.arc(6, 3, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bomber': {
      const throb = 1 + Math.sin(time * (isTelegraph ? 32 : 10)) * (isTelegraph ? 0.16 : 0.06);
      ctx.scale(throb, throb);
      ctx.fillStyle = flash ? '#FFFFFF' : isTelegraph ? '#EF4444' : '#9A3412';
      ctx.strokeStyle = '#2A0A05';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing volatile cracks
      ctx.fillStyle = isTelegraph ? '#FEF08A' : '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Fuse spark on top
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(4, -e.radius - 7);
      ctx.stroke();
      break;
    }

    case 'shieldbearer': {
      ctx.rotate(e.facingAngle);
      // Armored body
      ctx.fillStyle = flash ? '#FFFFFF' : '#3F3222';
      ctx.strokeStyle = '#18120B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-2, 0, e.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Prominent curved golden-bronze front tower shield (clearly signals frontal block!)
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(2, 0, e.radius + 2, -Math.PI / 3, Math.PI / 3);
      ctx.stroke();

      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(2, 0, e.radius + 2, -Math.PI / 3, Math.PI / 3);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(2, -5, 2.5, 0, Math.PI * 2);
      ctx.arc(2, 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mummy': {
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#D6C59E';
      ctx.strokeStyle = '#3B301E';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-e.radius * 0.85, -e.radius * 0.9, e.radius * 1.7, e.radius * 1.8, 9);
      ctx.fill();
      ctx.stroke();

      // Bandage wrap lines
      ctx.strokeStyle = '#786342';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(14, -4);
      ctx.moveTo(-14, 4);
      ctx.lineTo(14, 10);
      ctx.stroke();

      // Glowing teal tomb eyes
      ctx.fillStyle = isTelegraph ? '#FEF08A' : '#14B8A6';
      ctx.beginPath();
      ctx.arc(9, -6, 3.2, 0, Math.PI * 2);
      ctx.arc(9, 6, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wraith': {
      ctx.translate(0, Math.sin(time * 6 + e.id) * 4);
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : 'rgba(14, 116, 144, 0.85)';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.quadraticCurveTo(0, -e.radius, -e.radius - 6, -6);
      ctx.lineTo(-e.radius + 2, 0);
      ctx.lineTo(-e.radius - 6, 6);
      ctx.quadraticCurveTo(0, e.radius, e.radius + 4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#CFFAFE';
      ctx.beginPath();
      ctx.arc(6, -3.5, 2.5, 0, Math.PI * 2);
      ctx.arc(6, 3.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crystal_turret': {
      // Stationary hexagonal glowing crystal pylon
      ctx.rotate(time * 0.7);
      ctx.fillStyle = flash ? '#FFFFFF' : '#4C1D95';
      ctx.strokeStyle = isTelegraph ? '#FDE047' : '#C084FC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const rx = Math.cos(a) * e.radius;
        const ry = Math.sin(a) * e.radius;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#E9D5FF';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'imp': {
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#C2410C';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-e.radius * 0.7, -e.radius);
      ctx.lineTo(-e.radius * 0.3, 0);
      ctx.lineTo(-e.radius * 0.7, e.radius);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(5, -3.5, 2.5, 0, Math.PI * 2);
      ctx.arc(5, 3.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'magma_beast': {
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#3B1813';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const rad = e.radius * (k % 2 === 0 ? 1.04 : 0.88);
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FEF08A' : '#EA580C';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sand_mage': {
      ctx.translate(0, Math.sin(time * 4 + e.id) * 3);
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#854D0E';
      ctx.strokeStyle = '#422006';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden staff tip floating ahead
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, 12);
      ctx.lineTo(20, 12);
      ctx.stroke();
      ctx.fillStyle = isTelegraph ? '#F87171' : '#2DD4BF';
      ctx.beginPath();
      ctx.arc(21, 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'scarab_queen': {
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#115E59';
      ctx.strokeStyle = '#042F2E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.radius * 1.08, e.radius * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden winged crest on carapace
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.moveTo(-4, -14);
      ctx.lineTo(6, 0);
      ctx.lineTo(-4, 14);
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FEF08A' : '#5EEAD4';
      ctx.beginPath();
      ctx.arc(14, -6, 3, 0, Math.PI * 2);
      ctx.arc(14, 6, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 5 WORLD BOSSES
    case 'sovereign': {
      drawBossHalo(ctx, e.radius + 11, time, isTelegraph ? '#F87171' : '#F59E0B');
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#7C1D25';
      ctx.strokeStyle = '#1E0E0F';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#FFFFFF' : '#D97706';
      ctx.beginPath();
      ctx.arc(-4, -22, 13, 0, Math.PI * 2);
      ctx.arc(-4, 22, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1C1612';
      ctx.beginPath();
      ctx.arc(6, 0, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#FDE047';
      ctx.beginPath();
      ctx.arc(14, -6, 3.8, 0, Math.PI * 2);
      ctx.arc(14, 6, 3.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pharaoh_boss': {
      drawBossHalo(ctx, e.radius + 12, time, isTelegraph ? '#FEF08A' : '#14B8A6');
      ctx.rotate(e.facingAngle);
      // Nemes golden-and-lapis royal headdress silhouette
      ctx.fillStyle = flash ? '#FFFFFF' : '#1E3A5F';
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(e.radius * 0.9, 0);
      ctx.lineTo(0, -e.radius * 1.05);
      ctx.lineTo(-e.radius, -e.radius * 0.6);
      ctx.lineTo(-e.radius * 0.75, 0);
      ctx.lineTo(-e.radius, e.radius * 0.6);
      ctx.lineTo(0, e.radius * 1.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(4, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#2DD4BF';
      ctx.beginPath();
      ctx.arc(12, -6, 4, 0, Math.PI * 2);
      ctx.arc(12, 6, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'crystal_boss': {
      drawBossHalo(ctx, e.radius + 13, -time * 1.4, isTelegraph ? '#FEF08A' : '#C084FC');
      ctx.rotate(time * 0.6);
      ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const rad = e.radius * (k % 2 === 0 ? 1.12 : 0.76);
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#67E8F9';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ember_boss': {
      drawBossHalo(ctx, e.radius + 12, time * 1.3, isTelegraph ? '#FEF08A' : '#F97316');
      ctx.rotate(e.facingAngle);
      ctx.fillStyle = flash ? '#FFFFFF' : '#450A0A';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-e.radius * 0.92, -e.radius * 0.92, e.radius * 1.84, e.radius * 1.84, 14);
      ctx.fill();
      ctx.stroke();

      // Blazing volcanic core
      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#F59E0B';
      ctx.beginPath();
      ctx.arc(4, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(8, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mirage_boss': {
      drawBossHalo(ctx, e.radius + 14, time * 1.6, isTelegraph ? '#F87171' : '#2DD4BF');
      ctx.rotate(e.facingAngle);
      // Twin golden desert crescent wings
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, -Math.PI * 0.72, -Math.PI * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, Math.PI * 0.2, Math.PI * 0.72);
      ctx.stroke();

      ctx.fillStyle = flash ? '#FFFFFF' : '#0F4C54';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTelegraph ? '#FFFFFF' : '#FDE047';
      ctx.beginPath();
      ctx.arc(14, -7, 4.2, 0, Math.PI * 2);
      ctx.arc(14, 7, 4.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

function drawBossHalo(
  ctx: CanvasRenderingContext2D,
  radius: number,
  time: number,
  color: string,
): void {
  ctx.save();
  ctx.rotate(time * 1.1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
