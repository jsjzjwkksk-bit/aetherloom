import type { FloaterPool, ParticlePool } from '../game/particles';
import { getElementDef, TERRAIN_COLORS } from './elements';
import { DIMENSION_META, SURVIVAL_ITEMS } from './survivalData';
import {
  TILE_SIZE,
  type DimensionData,
  type DimensionId,
  type DroppedItem,
  type HostileEntity,
  type HostileProjectile,
  type LivingCreature,
  type MiningProgress,
  type RemotePlayer,
  type SandboxToolMode,
  type TerrainType,
  type WorldData,
  type WorldObject,
} from './types';
import { getDimensionData, getDimensionTerrainAt, isWaterTerrain } from './worldGen';

export interface RenderCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface LocalExplorerRender {
  x: number;
  y: number;
  facing: number;
  walkPhase: number;
  name: string;
  color: string;
  tool: SandboxToolMode;
  hoverWx: number;
  hoverWy: number;
  brushSize: 1 | 2 | 3;
  isSurvival: boolean;
  equippedItemId: string | null;
  armorDefense: number;
  attackSwingTimer: number;
  invulnTimer: number;
  miningProgress: MiningProgress | null;
}

export function computeNightFactor(timeOfDay: number): number {
  const distNoon = Math.abs(timeOfDay - 0.5) * 2;
  return Math.max(0, Math.min(1, (distNoon - 0.36) / 0.58));
}

function tileHash(tx: number, ty: number): number {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  dim: DimensionData,
  tx: number,
  ty: number,
  t: TerrainType,
  timeSec: number,
): void {
  const x = tx * TILE_SIZE;
  const y = ty * TILE_SIZE;
  const pal = TERRAIN_COLORS[t] ?? TERRAIN_COLORS.grass;

  ctx.fillStyle = pal.fill;
  ctx.fillRect(x, y, TILE_SIZE + 0.5, TILE_SIZE + 0.5);

  const h = tileHash(tx, ty);

  if (t === 'shallow_water' || t === 'deep_water') {
    const wave = Math.sin(timeSec * 2.2 + tx * 0.7 + ty * 0.5) * 3.5;
    ctx.fillStyle = pal.detail;
    ctx.globalAlpha = t === 'shallow_water' ? 0.42 : 0.28;
    ctx.fillRect(x + 6 + wave, y + 11, 16, 2.5);
    ctx.fillRect(x + 14 - wave * 0.7, y + 26, 13, 2);
    ctx.globalAlpha = 1;

    const n = ty > 0 ? getDimensionTerrainAt(dim, tx, ty - 1) : t;
    const s = ty < dim.height - 1 ? getDimensionTerrainAt(dim, tx, ty + 1) : t;
    const w = tx > 0 ? getDimensionTerrainAt(dim, tx - 1, ty) : t;
    const e = tx < dim.width - 1 ? getDimensionTerrainAt(dim, tx + 1, ty) : t;

    ctx.fillStyle = 'rgba(230, 248, 255, 0.42)';
    if (!isWaterTerrain(n)) ctx.fillRect(x, y, TILE_SIZE, 3);
    if (!isWaterTerrain(s)) ctx.fillRect(x, y + TILE_SIZE - 3, TILE_SIZE, 3);
    if (!isWaterTerrain(w)) ctx.fillRect(x, y, 3, TILE_SIZE);
    if (!isWaterTerrain(e)) ctx.fillRect(x + TILE_SIZE - 3, y, 3, TILE_SIZE);
  } else if (t === 'lava') {
    const pulse = 0.55 + Math.sin(timeSec * 3.1 + tx * 0.9 + ty) * 0.35;
    ctx.fillStyle = pal.detail;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.ellipse(x + 20, y + 20, 12, 6, h * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (t === 'grass' || t === 'meadow' || t === 'forest') {
    if (h > 0.35) {
      ctx.fillStyle = pal.detail;
      const gx = x + 6 + h * 22;
      const gy = y + 8 + ((h * 17) % 1) * 20;
      ctx.fillRect(gx, gy, 2, 5);
      ctx.fillRect(gx + 4, gy + 2, 2, 4);
    }
    if (t === 'meadow' && h > 0.72) {
      ctx.fillStyle = h > 0.86 ? '#FDE047' : '#F9A8D4';
      ctx.beginPath();
      ctx.arc(x + 12 + h * 14, y + 14 + ((h * 7) % 1) * 14, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'sand') {
    if (h > 0.45) {
      ctx.strokeStyle = pal.detail;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 16 + h * 12);
      ctx.quadraticCurveTo(x + 20, y + 12 + h * 12, x + 34, y + 16 + h * 12);
      ctx.stroke();
    }
  } else if (t === 'crystal_floor') {
    if (h > 0.45) {
      ctx.fillStyle = pal.detail;
      ctx.beginPath();
      ctx.moveTo(x + 20, y + 8);
      ctx.lineTo(x + 28, y + 20);
      ctx.lineTo(x + 20, y + 32);
      ctx.lineTo(x + 12, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  } else if (t === 'snow') {
    if (h > 0.55) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + 8 + h * 18, y + 10 + ((h * 13) % 1) * 18, 3, 3);
    }
  } else if (t === 'path') {
    ctx.fillStyle = pal.detail;
    ctx.fillRect(x + 4, y + 5, 14, 12);
    ctx.fillRect(x + 22, y + 6, 13, 11);
    ctx.fillRect(x + 8, y + 22, 16, 12);
    ctx.fillRect(x + 27, y + 23, 9, 10);
  } else if (t === 'farm') {
    ctx.fillStyle = pal.detail;
    for (let row = 6; row < TILE_SIZE; row += 9) {
      ctx.fillRect(x + 3, y + row, TILE_SIZE - 6, 3);
    }
  } else if (t === 'bridge') {
    ctx.fillStyle = pal.edge;
    ctx.fillRect(x, y + 2, TILE_SIZE, 3);
    ctx.fillRect(x, y + TILE_SIZE - 5, TILE_SIZE, 3);
    ctx.fillStyle = pal.detail;
    for (let px = 4; px < TILE_SIZE; px += 9) {
      ctx.fillRect(x + px, y + 5, 2, TILE_SIZE - 10);
    }
  } else if (t === 'stone' || t === 'obsidian') {
    if (h > 0.5) {
      ctx.fillStyle = pal.detail;
      ctx.fillRect(x + 8, y + 10, 14, 9);
      ctx.fillRect(x + 20, y + 24, 11, 8);
    }
  } else if (t === 'cavern_floor') {
    ctx.fillStyle = pal.edge;
    ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
    if (h > 0.42) {
      ctx.fillStyle = pal.detail;
      ctx.fillRect(x + 6 + h * 14, y + 7 + ((h * 11) % 1) * 18, 10, 7);
    }
    if (h > 0.85) {
      ctx.fillStyle = '#38BDF8';
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x + 16, y + 18, 3, 3);
      ctx.globalAlpha = 1;
    }
  } else if (t === 'hell_ash') {
    if (h > 0.48) {
      ctx.fillStyle = pal.detail;
      ctx.fillRect(x + 6 + h * 16, y + 10 + ((h * 13) % 1) * 16, 12, 3);
    }
    if (h > 0.82) {
      const glow = 0.4 + Math.sin(timeSec * 3.5 + tx + ty) * 0.25;
      ctx.fillStyle = `rgba(249, 115, 22, ${glow.toFixed(2)})`;
      ctx.fillRect(x + 12, y + 24, 14, 2);
    }
  } else if (t === 'aether_cloud') {
    ctx.fillStyle = pal.detail;
    if (h > 0.3) {
      ctx.fillRect(x + 5, y + 6, 14, 8);
      ctx.fillRect(x + 22, y + 22, 12, 8);
    }
    if (h > 0.78) {
      const glint = 0.45 + Math.sin(timeSec * 2.8 + tx * 2 + ty) * 0.35;
      ctx.fillStyle = `rgba(254, 240, 138, ${glint.toFixed(2)})`;
      ctx.fillRect(x + 18, y + 14, 3, 3);
    }
  }
}

function drawWorldObject(
  ctx: CanvasRenderingContext2D,
  obj: WorldObject,
  world: WorldData,
  timeSec: number,
  sunOffsetX: number,
  sunOffsetY: number,
): void {
  const def = getElementDef(obj.elementId, world.customElements);
  const visual = def?.visual ?? 'rock';
  const color = def?.color ?? '#94A3B8';
  const accent = def?.accentColor ?? '#FDE68A';
  const s = obj.scale;

  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.scale(s, s);

  // Soft sun-angled contact shadow
  ctx.fillStyle = 'rgba(10, 14, 12, 0.32)';
  ctx.beginPath();
  ctx.ellipse(sunOffsetX * 4.5, sunOffsetY * 3.8 + 8, 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const sway = Math.sin(timeSec * 1.9 + obj.x * 0.03 + obj.y * 0.02) * 2.2;

  switch (visual) {
    case 'ore_vein': {
      // Chunky mined rock boulder with metallic/gem ore flecks
      ctx.fillStyle = color;
      ctx.strokeStyle = '#181C20';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-12, -10);
      ctx.lineTo(2, -15);
      ctx.lineTo(15, -5);
      ctx.lineTo(16, 9);
      ctx.lineTo(-4, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glinting ore seams
      ctx.fillStyle = accent;
      ctx.fillRect(-8, -7, 6, 5);
      ctx.fillRect(3, -10, 5, 5);
      ctx.fillRect(5, 0, 6, 5);
      ctx.fillRect(-4, 3, 5, 4);
      // Specular pixel sparkle
      const glint = 0.55 + Math.sin(timeSec * 3.4 + obj.x) * 0.4;
      ctx.fillStyle = `rgba(255,255,255,${glint.toFixed(2)})`;
      ctx.fillRect(-7, -6, 2, 2);
      ctx.fillRect(4, -9, 2, 2);
      break;
    }
    case 'workbench': {
      // Pixel-crafted oak crafting table
      ctx.fillStyle = '#6B3E22';
      ctx.strokeStyle = '#18130E';
      ctx.lineWidth = 2;
      ctx.fillRect(-16, -6, 32, 20);
      ctx.strokeRect(-16, -6, 32, 20);
      // Tabletop
      ctx.fillStyle = color;
      ctx.fillRect(-17, -15, 34, 14);
      ctx.strokeRect(-17, -15, 34, 14);
      // Crafting 3x3 grid inlays
      ctx.fillStyle = accent;
      for (let gx = -11; gx <= 5; gx += 8) {
        for (let gy = -12; gy <= -6; gy += 6) {
          ctx.fillRect(gx, gy, 5, 4);
        }
      }
      // Side steel tool icon
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-12, 2, 7, 3);
      ctx.fillRect(6, 2, 4, 8);
      break;
    }
    case 'furnace': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1A1F24';
      ctx.lineWidth = 2;
      ctx.fillRect(-16, -16, 32, 30);
      ctx.strokeRect(-16, -16, 32, 30);
      // Top stone rim
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-14, -14, 28, 5);
      // Firebox hearth
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(-10, -3, 20, 13);
      if (obj.lit) {
        const flick = Math.sin(timeSec * 10 + obj.x) * 1.5;
        ctx.fillStyle = '#EA580C';
        ctx.fillRect(-8, 1 - flick * 0.4, 16, 8 + flick * 0.4);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-5, 3, 10, 5);
      }
      break;
    }
    case 'chest': {
      ctx.fillStyle = obj.looted ? '#5E3D22' : color;
      ctx.strokeStyle = '#18130E';
      ctx.lineWidth = 2;
      ctx.fillRect(-15, -11, 30, 22);
      ctx.strokeRect(-15, -11, 30, 22);
      // Lid seam & iron trim
      ctx.fillStyle = '#2B241D';
      ctx.fillRect(-15, -2, 30, 3);
      // Clasp
      ctx.fillStyle = obj.looted ? '#64748B' : accent;
      ctx.fillRect(-3, -4, 6, 7);
      if (!obj.looted) {
        const shine = 0.5 + Math.sin(timeSec * 4 + obj.x) * 0.4;
        ctx.fillStyle = `rgba(254, 240, 138, ${shine.toFixed(2)})`;
        ctx.fillRect(-11, -8, 6, 2);
      }
      break;
    }
    case 'wall': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1A1D20';
      ctx.lineWidth = 2;
      ctx.fillRect(-19, -18, 38, 34);
      ctx.strokeRect(-19, -18, 38, 34);
      // Top masonry / timber cap highlight
      ctx.fillStyle = accent;
      ctx.fillRect(-17, -16, 34, 7);
      // Brick/plank mortar seams
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(-18, -3, 36, 2);
      ctx.fillRect(-18, 7, 36, 2);
      ctx.fillRect(0, -16, 2, 14);
      ctx.fillRect(-8, -2, 2, 10);
      ctx.fillRect(8, -2, 2, 10);
      break;
    }
    case 'torch': {
      ctx.fillStyle = '#6E4224';
      ctx.strokeStyle = '#1A1410';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3, -6, 6, 18);
      ctx.strokeRect(-3, -6, 6, 18);
      if (obj.lit) {
        const flick = Math.sin(timeSec * 14 + obj.x) * 2;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, -9 - flick * 0.3, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, -9 - flick * 0.2, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'bed': {
      ctx.fillStyle = '#6E4224';
      ctx.strokeStyle = '#18130E';
      ctx.lineWidth = 2;
      ctx.fillRect(-17, -12, 34, 24);
      ctx.strokeRect(-17, -12, 34, 24);
      // Pillow
      ctx.fillStyle = accent;
      ctx.fillRect(-14, -9, 10, 18);
      // Quilt blanket
      ctx.fillStyle = color;
      ctx.fillRect(-3, -9, 17, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-3, -9, 4, 18);
      break;
    }
    case 'crop': {
      for (let i = -10; i <= 10; i += 5) {
        ctx.strokeStyle = '#65A30D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(i, 10);
        ctx.lineTo(i + sway * 0.8, -6);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(i + sway * 0.8 - 2, -10, 4, 6);
      }
      break;
    }
    case 'dimension_portal': {
      // Imposing carved dimensional gateway with animated swirling vortex
      const frameColor =
        def?.targetDimension === 'hell'
          ? '#2E1F3B'
          : def?.targetDimension === 'aether'
            ? '#D4AF37'
            : def?.targetDimension === 'cavern'
              ? '#475569'
              : '#3E6B4C';
      ctx.fillStyle = frameColor;
      ctx.strokeStyle = '#0F1316';
      ctx.lineWidth = 2.4;
      // Stone pillars + lintel arch
      ctx.fillRect(-24, -26, 9, 40);
      ctx.strokeRect(-24, -26, 9, 40);
      ctx.fillRect(15, -26, 9, 40);
      ctx.strokeRect(15, -26, 9, 40);
      ctx.fillRect(-26, -32, 52, 10);
      ctx.strokeRect(-26, -32, 52, 10);
      // Glowing vortex core
      const swirl = ctx.createRadialGradient(0, -6, 2, 0, -6, 20);
      swirl.addColorStop(0, '#FFFFFF');
      swirl.addColorStop(0.45, accent);
      swirl.addColorStop(0.85, color);
      swirl.addColorStop(1, 'rgba(10, 12, 18, 0.5)');
      ctx.fillStyle = swirl;
      ctx.fillRect(-15, -22, 30, 34);
      // Orbiting portal motes
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 4; i++) {
        const a = timeSec * 2.6 + (i / 4) * Math.PI * 2;
        ctx.fillRect(Math.cos(a) * 11 - 1.5, -5 + Math.sin(a) * 13 - 1.5, 3, 3);
      }
      break;
    }
    case 'tree': {
      ctx.fillStyle = '#6E472B';
      ctx.fillRect(-4, 2, 8, 12);
      ctx.fillStyle = '#2A6336';
      ctx.beginPath();
      ctx.arc(sway * 0.5, -6, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sway - 3, -9, 14, 0, Math.PI * 2);
      ctx.arc(sway + 7, -4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(sway - 5, -13, 6.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'palm': {
      ctx.strokeStyle = '#8F5E38';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.quadraticCurveTo(4, 2, sway * 0.6, -8);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + sway * 0.04;
        ctx.fillStyle = i % 2 === 0 ? color : accent;
        ctx.beginPath();
        ctx.ellipse(
          sway * 0.6 + Math.cos(a) * 11,
          -8 + Math.sin(a) * 11,
          12,
          4,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      break;
    }
    case 'pine': {
      ctx.fillStyle = '#5C3D28';
      ctx.fillRect(-3.5, 4, 7, 10);
      const layers = [
        { y: 2, r: 17, c: '#1E4D42' },
        { y: -6, r: 13.5, c: color },
        { y: -13, r: 9, c: accent },
      ];
      for (const l of layers) {
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.moveTo(sway * 0.4, l.y - l.r);
        ctx.lineTo(sway * 0.2 + l.r, l.y + 6);
        ctx.lineTo(sway * 0.2 - l.r, l.y + 6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'world_tree': {
      ctx.fillStyle = '#5E3A24';
      ctx.fillRect(-8, 0, 16, 20);
      ctx.fillStyle = '#14532D';
      ctx.beginPath();
      ctx.arc(sway * 0.5, -10, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sway - 6, -14, 22, 0, Math.PI * 2);
      ctx.arc(sway + 12, -8, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      for (let i = 0; i < 6; i++) {
        const a = timeSec * 0.6 + (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sway + Math.cos(a) * 16, -12 + Math.sin(a) * 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'flower': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + obj.variant;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mushroom': {
      ctx.fillStyle = '#EDE9FE';
      ctx.fillRect(-3.5, 0, 7, 9);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, -1, 11, 7.5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-4, -4, 2, 0, Math.PI * 2);
      ctx.arc(3.5, -5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crystal': {
      const shards = [
        { ox: -7, oy: 4, w: 6, h: 15, rot: -0.25 },
        { ox: 7, oy: 5, w: 6, h: 13, rot: 0.28 },
        { ox: 0, oy: 2, w: 8, h: 22, rot: 0 },
      ];
      for (const sh of shards) {
        ctx.save();
        ctx.translate(sh.ox, sh.oy);
        ctx.rotate(sh.rot);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(sh.w, 0);
        ctx.lineTo(0, 5);
        ctx.lineTo(-sh.w, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(sh.w * 0.45, 0);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'campfire': {
      ctx.fillStyle = '#6B7280';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 11, Math.sin(a) * 8 + 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#5A3820';
      ctx.fillRect(-9, 0, 18, 4);
      if (obj.lit) {
        const flick = Math.sin(timeSec * 12 + obj.x) * 2.2;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -16 - flick);
        ctx.quadraticCurveTo(10, -2, 0, 4);
        ctx.quadraticCurveTo(-10, -2, 0, -16 - flick);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(0, -9 - flick * 0.5);
        ctx.quadraticCurveTo(5, -1, 0, 3);
        ctx.quadraticCurveTo(-5, -1, 0, -9 - flick * 0.5);
        ctx.fill();
      }
      break;
    }
    case 'lantern': {
      ctx.fillStyle = '#3B3026';
      ctx.fillRect(-2.5, -4, 5, 16);
      ctx.fillStyle = '#B88940';
      ctx.fillRect(-7, -14, 14, 12);
      ctx.fillStyle = obj.lit ? accent : '#475569';
      ctx.fillRect(-4.5, -11.5, 9, 7);
      ctx.fillStyle = '#92672A';
      ctx.beginPath();
      ctx.moveTo(-9, -14);
      ctx.lineTo(0, -20);
      ctx.lineTo(9, -14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'cottage': {
      ctx.fillStyle = '#E7DAC2';
      ctx.strokeStyle = '#3E2E22';
      ctx.lineWidth = 2;
      ctx.fillRect(-22, -10, 44, 24);
      ctx.strokeRect(-22, -10, 44, 24);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-26, -8);
      ctx.lineTo(0, -28);
      ctx.lineTo(26, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6B4226';
      ctx.fillRect(-5, 2, 10, 12);
      ctx.fillStyle = obj.lit ? accent : '#475569';
      ctx.fillRect(-17, -3, 7, 7);
      ctx.fillRect(10, -3, 7, 7);
      break;
    }
    case 'windmill': {
      ctx.fillStyle = '#DFD3BE';
      ctx.strokeStyle = '#3D3127';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, 16);
      ctx.lineTo(-9, -16);
      ctx.lineTo(9, -16);
      ctx.lineTo(14, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8C5A34';
      ctx.beginPath();
      ctx.arc(0, -16, 10, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -14);
      ctx.rotate(timeSec * 1.4 + obj.variant);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = accent;
        ctx.strokeStyle = '#6B4423';
        ctx.lineWidth = 1.5;
        ctx.fillRect(2, -3, 22, 6);
        ctx.strokeRect(2, -3, 22, 6);
      }
      ctx.restore();
      break;
    }
    case 'tower': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#2B3138';
      ctx.lineWidth = 2;
      ctx.fillRect(-13, -22, 26, 36);
      ctx.strokeRect(-13, -22, 26, 36);
      ctx.fillRect(-16, -27, 8, 7);
      ctx.fillRect(-4, -27, 8, 7);
      ctx.fillRect(8, -27, 8, 7);
      if (obj.lit) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, -28, 6 + Math.sin(timeSec * 8) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'castle': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#262C36';
      ctx.lineWidth = 2;
      ctx.fillRect(-26, -16, 52, 32);
      ctx.strokeRect(-26, -16, 52, 32);
      const corners = [
        [-28, -22],
        [16, -22],
        [-28, 4],
        [16, 4],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillRect(cx, cy, 12, 16);
        ctx.strokeRect(cx, cy, 12, 16);
      }
      ctx.fillStyle = '#3B281E';
      ctx.fillRect(-7, 2, 14, 14);
      ctx.fillStyle = accent;
      ctx.fillRect(-2, -30, 12, 7);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-3, -30, 2, 14);
      break;
    }
    case 'pyramid': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#523B1B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(26, 14);
      ctx.lineTo(-26, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(26, 14);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -18, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'fountain':
    case 'well': {
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2AA3D6';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      const rip = ((timeSec * 14) % 11) + 2;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, rip, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'portal': {
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, -4, 16, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
      const swirl = ctx.createRadialGradient(0, -4, 2, 0, -4, 15);
      swirl.addColorStop(0, accent);
      swirl.addColorStop(0.6, color);
      swirl.addColorStop(1, 'rgba(30, 18, 56, 0.4)');
      ctx.fillStyle = swirl;
      ctx.beginPath();
      ctx.ellipse(0, -4, 13, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 3; i++) {
        const a = timeSec * 2.5 + (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, -4 + Math.sin(a) * 18, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'shrine': {
      ctx.fillStyle = '#64748B';
      ctx.fillRect(-16, 4, 32, 8);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-11, -10, 22, 16);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -24 + Math.sin(timeSec * 3) * 2.5);
      ctx.lineTo(8, -14 + Math.sin(timeSec * 3) * 2.5);
      ctx.lineTo(0, -6 + Math.sin(timeSec * 3) * 2.5);
      ctx.lineTo(-8, -14 + Math.sin(timeSec * 3) * 2.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'observatory': {
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -3, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(Math.cos(timeSec * 0.5) * 16, -3 + Math.sin(timeSec * 0.5) * 16);
      ctx.stroke();
      break;
    }
    case 'sundial': {
      ctx.fillStyle = '#B48A3E';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5E7C4';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#523A18';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sunOffsetX * 13, sunOffsetY * 13);
      ctx.stroke();
      break;
    }
    case 'market': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#3D1E16';
      ctx.lineWidth = 2;
      ctx.fillRect(-20, -14, 40, 24);
      ctx.strokeRect(-20, -14, 40, 24);
      ctx.fillStyle = accent;
      for (let rx = -16; rx <= 12; rx += 12) {
        ctx.fillRect(rx, -14, 6, 24);
      }
      break;
    }
    case 'boat': {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#4A2F1B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(0, -12, 18, 0);
      ctx.quadraticCurveTo(0, 12, -18, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-4, -5, 8, 10);
      break;
    }
    case 'statue': {
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-10, 4, 20, 9);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-6, -3, 12, 10);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -10, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'orb': {
      const pulse = 1 + Math.sin(timeSec * 3.5 + obj.x) * 0.1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -4, 11 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-3, -7, 4.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#2B3136';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(-9, -10);
      ctx.lineTo(5, -13);
      ctx.lineTo(15, 2);
      ctx.lineTo(8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(-7, -8);
      ctx.lineTo(4, -10);
      ctx.lineTo(2, -2);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
  }

  ctx.restore();
}

function drawCreature(
  ctx: CanvasRenderingContext2D,
  c: LivingCreature,
  world: WorldData,
  timeSec: number,
): void {
  const def = getElementDef(c.elementId, world.customElements);
  const visual = def?.visual ?? 'deer';
  const color = c.hitFlash && c.hitFlash > 0 ? '#FFFFFF' : def?.color ?? '#B87A4B';
  const accent = def?.accentColor ?? '#FDE68A';
  const speed = Math.hypot(c.vx, c.vy);
  const bob =
    speed > 5 ? Math.sin(timeSec * 10 + c.x * 0.1) * 2.2 : Math.sin(timeSec * 2.5 + c.y) * 0.8;

  ctx.save();
  ctx.translate(c.x, c.y);

  if (visual !== 'fish') {
    ctx.fillStyle = 'rgba(10, 14, 12, 0.28)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      8,
      visual === 'dragon' ? 18 : 10,
      visual === 'dragon' ? 9 : 5.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.translate(0, bob);

  if (visual === 'fish') {
    ctx.rotate(c.facing);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fill();
  } else if (
    visual === 'butterfly' ||
    visual === 'phoenix' ||
    visual === 'dragon' ||
    visual === 'owl'
  ) {
    const flap = Math.sin(timeSec * (visual === 'butterfly' ? 16 : 9) + c.homeX) * 0.55;
    const wingScale =
      visual === 'dragon' ? 1.8 : visual === 'phoenix' ? 1.4 : visual === 'owl' ? 1.15 : 0.75;
    ctx.rotate(c.facing);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(
      -2,
      -9 * wingScale * (1 - flap * 0.4),
      7 * wingScale,
      9 * wingScale,
      -0.3,
      0,
      Math.PI * 2,
    );
    ctx.ellipse(
      -2,
      9 * wingScale * (1 - flap * 0.4),
      7 * wingScale,
      9 * wingScale,
      0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(3, 0, 8 * wingScale, 4 * wingScale, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (visual === 'firefly' || visual === 'wisp') {
    const glow = 8 + Math.sin(timeSec * 6 + c.homeY) * 2.5;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.arc(0, -4, glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (visual === 'villager' || visual === 'alchemist' || visual === 'bard') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1E1B18';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5D5B8';
    ctx.beginPath();
    ctx.arc(Math.cos(c.facing) * 3, Math.sin(c.facing) * 3 - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -4, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(c.facing);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#241E18';
    ctx.lineWidth = 1.6;
    const radX = visual === 'golem' || visual === 'camel' ? 13 : 10;
    const radY = visual === 'golem' ? 11 : 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, radX, radY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(radX * 0.75, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (c.speechText && c.speechTimer && c.speechTimer > 0) {
    ctx.save();
    ctx.font = '600 12px "Plus Jakarta Sans", "Tajawal", sans-serif';
    const textW = Math.min(250, ctx.measureText(c.speechText).width + 20);
    const bx = c.x - textW / 2;
    const by = c.y - 46;
    ctx.fillStyle = 'rgba(20, 24, 22, 0.96)';
    ctx.strokeStyle = 'rgba(218, 178, 102, 0.9)';
    ctx.lineWidth = 2;
    ctx.fillRect(bx, by, textW, 26);
    ctx.strokeRect(bx, by, textW, 26);
    ctx.fillStyle = '#FDF6E3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.speechText, c.x, by + 13, textW - 12);
    ctx.restore();
  }
}

function drawHostile(
  ctx: CanvasRenderingContext2D,
  h: HostileEntity,
  timeSec: number,
): void {
  // 1. Danger Telegraph Ground Indicator during windup
  if (h.aiState === 'windup') {
    ctx.save();
    if (h.isBoss) {
      const pulse = 0.55 + Math.sin(timeSec * 22) * 0.35;
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.telegraphX, h.telegraphY, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (
      h.archetype === 'bone_archer' ||
      h.archetype === 'ember_imp' ||
      h.archetype === 'sky_sentinel'
    ) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.telegraphX, h.telegraphY);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(h.x, h.y);

  // KO dissolve/shrink
  if (h.aiState === 'ko') {
    const ratio = Math.max(0, h.koTimer / 0.38);
    ctx.globalAlpha = ratio;
    ctx.scale(ratio, ratio);
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(8, 10, 12, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, h.radius * 0.6, h.radius * 0.95, h.radius * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = h.hitFlash > 0;
  const bob = Math.sin(timeSec * 8 + h.homeX) * (h.isBoss ? 3 : 1.8);
  ctx.translate(0, bob);

  if (h.archetype === 'boss_ashen_overlord') {
    // Horned obsidian-ember colossus
    ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
    ctx.strokeStyle = '#140808';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing lava armor ribs
    ctx.strokeStyle = flash ? '#FEF08A' : '#FB923C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // Crown horns
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-18, -16);
    ctx.lineTo(-26, -34);
    ctx.lineTo(-8, -22);
    ctx.moveTo(18, -16);
    ctx.lineTo(26, -34);
    ctx.lineTo(8, -22);
    ctx.fill();

    // Burning eyes
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-10, -6, 6, 5);
    ctx.fillRect(4, -6, 6, 5);
  } else if (h.archetype === 'boss_aether_leviathan') {
    // Celestial winged sky-serpent guardian
    const flap = Math.sin(timeSec * 6.5) * 8;
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F766E';
    ctx.strokeStyle = '#082F49';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-22, -4 + flap, 22, 11, -0.35, 0, Math.PI * 2);
    ctx.ellipse(22, -4 + flap, 22, 11, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#2DD4BF';
    ctx.beginPath();
    ctx.arc(0, 0, h.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden celestial halo crest
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -6, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(-8, -4, 5, 5);
    ctx.fillRect(3, -4, 5, 5);
  } else {
    // Standard hostile archetypes with distinct silhouettes
    const palette: Record<string, { body: string; eye: string }> = {
      shadow_stalker: { body: '#272038', eye: '#F43F5E' },
      bone_archer: { body: '#CBD5E1', eye: '#EF4444' },
      cave_spider: { body: '#1E293B', eye: '#38BDF8' },
      crystal_golem_hostile: { body: '#6D28D9', eye: '#E9D5FF' },
      ember_imp: { body: '#DC2626', eye: '#FEF08A' },
      magma_brute: { body: '#9A3412', eye: '#FDE047' },
      sky_sentinel: { body: '#0284C7', eye: '#FEF08A' },
    };
    const pal = palette[h.archetype] ?? { body: '#991B1B', eye: '#FEF08A' };

    if (h.archetype === 'cave_spider') {
      // Spider legs
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      for (let side = -1; side <= 1; side += 2) {
        for (let leg = -1; leg <= 1; leg++) {
          ctx.beginPath();
          ctx.moveTo(0, leg * 4);
          ctx.lineTo(side * 16, leg * 8 + Math.sin(timeSec * 14 + leg) * 2);
          ctx.stroke();
        }
      }
    }

    ctx.fillStyle = flash ? '#FFFFFF' : pal.body;
    ctx.strokeStyle = '#0D1014';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (h.archetype === 'crystal_golem_hostile' || h.archetype === 'magma_brute') {
      ctx.rect(-h.radius, -h.radius, h.radius * 2, h.radius * 2);
    } else {
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Glowing eyes facing target
    const ex = Math.cos(h.facing) * (h.radius * 0.35);
    const ey = Math.sin(h.facing) * (h.radius * 0.35);
    ctx.fillStyle = pal.eye;
    ctx.fillRect(ex - 4, ey - 2, 3, 3);
    ctx.fillRect(ex + 1, ey - 2, 3, 3);
  }

  ctx.restore();

  // Crisp pixel HP bar for wounded non-boss hostiles
  if (!h.isBoss && h.hp < h.maxHp && h.aiState !== 'ko') {
    const bw = 30;
    const bx = h.x - bw / 2;
    const by = h.y - h.radius - 13;
    ctx.fillStyle = '#0F1215';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(bx, by, bw * Math.max(0, h.hp / h.maxHp), 4);
  }
}

function drawDroppedItem(
  ctx: CanvasRenderingContext2D,
  drop: DroppedItem,
  timeSec: number,
): void {
  const def = SURVIVAL_ITEMS[drop.itemId];
  const color = def?.color ?? '#F59E0B';
  const accent = def?.accentColor ?? '#FEF08A';
  const bob = Math.sin(timeSec * 5 + drop.age * 3) * 3;

  ctx.save();
  ctx.translate(drop.x, drop.y + bob);

  // Subtle ground glow
  ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  // Crisp pixel item diamond/crate
  ctx.fillStyle = color;
  ctx.strokeStyle = '#121518';
  ctx.lineWidth = 2;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeRect(-6, -6, 12, 12);

  ctx.fillStyle = accent;
  ctx.fillRect(-3, -3, 6, 5);

  ctx.restore();
}

function drawExplorerAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  walkPhase: number,
  color: string,
  name: string,
  isRemote: boolean,
  armorDefense: number,
  equippedItemId: string | null | undefined,
  attackSwingTimer: number,
  invulnTimer: number,
): void {
  const bob = Math.sin(walkPhase) * 2;
  ctx.save();
  ctx.translate(x, y);

  if (invulnTimer > 0 && Math.floor(invulnTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 14, 12, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Melee cleave slash arc when swinging
  if (attackSwingTimer > 0) {
    const progress = 1 - attackSwingTimer / 0.22;
    ctx.save();
    ctx.rotate(facing);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 34, -0.95 + progress * 0.4, 0.95 + progress * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(0, bob);

  // Flowing explorer cloak
  ctx.fillStyle = color;
  ctx.strokeStyle = '#181410';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Armor trim ring based on defense tier
  const trimColor =
    armorDefense >= 10 ? '#FB923C' : armorDefense >= 5 ? '#E2E8F0' : armorDefense >= 1 ? '#D49566' : '#FDE68A';
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = armorDefense >= 5 ? 2.6 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.stroke();

  // Equipped weapon/tool held in hand
  if (equippedItemId) {
    const item = SURVIVAL_ITEMS[equippedItemId];
    if (item && (item.toolKind || item.category === 'block' || item.category === 'station')) {
      const swingOffset = attackSwingTimer > 0 ? Math.sin((attackSwingTimer / 0.22) * Math.PI) * 1.1 : 0;
      ctx.save();
      ctx.rotate(facing + 0.45 - swingOffset);
      if (item.toolKind === 'sword') {
        ctx.fillStyle = '#6B4226';
        ctx.fillRect(10, -2, 5, 4);
        ctx.fillStyle = item.color;
        ctx.strokeStyle = '#111316';
        ctx.lineWidth = 1.4;
        ctx.fillRect(15, -2.5, 13, 5);
        ctx.strokeRect(15, -2.5, 13, 5);
      } else if (item.toolKind === 'pickaxe' || item.toolKind === 'axe') {
        ctx.fillStyle = '#7A4C2B';
        ctx.fillRect(10, -1.5, 12, 3);
        ctx.fillStyle = item.color;
        ctx.strokeStyle = '#111316';
        ctx.lineWidth = 1.4;
        ctx.fillRect(18, -7, 5, 14);
        ctx.strokeRect(18, -7, 5, 14);
      } else if (item.toolKind === 'bow') {
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(13, 0, 8, -1.1, 1.1);
        ctx.stroke();
      } else {
        ctx.fillStyle = item.color;
        ctx.strokeStyle = '#111316';
        ctx.lineWidth = 1.4;
        ctx.fillRect(11, -4, 8, 8);
        ctx.strokeRect(11, -4, 8, 8);
      }
      ctx.restore();
    }
  }

  // Facing visor
  const hx = Math.cos(facing) * 6.5;
  const hy = Math.sin(facing) * 6.5;
  ctx.fillStyle = '#FDF6E3';
  ctx.beginPath();
  ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (isRemote && name) {
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", "Tajawal", sans-serif';
    const w = ctx.measureText(name).width + 14;
    ctx.fillStyle = 'rgba(16, 20, 18, 0.92)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.fillRect(x - w / 2, y - 35, w, 20);
    ctx.strokeRect(x - w / 2, y - 35, w, 20);
    ctx.fillStyle = '#FDF6E3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x, y - 25);
    ctx.restore();
  }
}

export function renderOpenWorld(
  ctx: CanvasRenderingContext2D,
  viewportW: number,
  viewportH: number,
  world: WorldData,
  dimension: DimensionId,
  camera: RenderCamera,
  localPlayer: LocalExplorerRender,
  remotePlayers: RemotePlayer[],
  drops: DroppedItem[],
  projectiles: HostileProjectile[],
  particles: ParticlePool,
  floaters: FloaterPool,
  timeSec: number,
): void {
  const dim = getDimensionData(world, dimension);
  const dimMeta = DIMENSION_META[dimension];

  ctx.save();
  ctx.fillStyle =
    dimension === 'hell'
      ? '#1A0B0A'
      : dimension === 'cavern'
        ? '#0B0F14'
        : dimension === 'aether'
          ? '#162642'
          : '#121614';
  ctx.fillRect(0, 0, viewportW, viewportH);

  // World camera transform
  ctx.translate(viewportW / 2, viewportH / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  const halfW = viewportW / (2 * camera.zoom) + TILE_SIZE * 2;
  const halfH = viewportH / (2 * camera.zoom) + TILE_SIZE * 2;

  const minTx = Math.max(0, Math.floor((camera.x - halfW) / TILE_SIZE));
  const maxTx = Math.min(dim.width - 1, Math.ceil((camera.x + halfW) / TILE_SIZE));
  const minTy = Math.max(0, Math.floor((camera.y - halfH) / TILE_SIZE));
  const maxTy = Math.min(dim.height - 1, Math.ceil((camera.y + halfH) / TILE_SIZE));

  // 1. Visible terrain tiles
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const t = dim.terrain[ty * dim.width + tx];
      drawTile(ctx, dim, tx, ty, t, timeSec);
    }
  }

  // 2. Undiscovered Secret Landmark aura rings
  for (let i = 0; i < dim.secrets.length; i++) {
    const s = dim.secrets[i];
    if (
      s.x < camera.x - halfW ||
      s.x > camera.x + halfW ||
      s.y < camera.y - halfH ||
      s.y > camera.y + halfH
    ) {
      continue;
    }
    if (!s.discovered) {
      const pulse = 26 + Math.sin(timeSec * 3 + i) * 5;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 3. Dropped survival items on ground
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    if (
      d.x < camera.x - halfW ||
      d.x > camera.x + halfW ||
      d.y < camera.y - halfH ||
      d.y > camera.y + halfH
    ) {
      continue;
    }
    drawDroppedItem(ctx, d, timeSec);
  }

  const sunAngle = (world.env.timeOfDay - 0.25) * Math.PI * 2;
  const sunOffsetX = Math.cos(sunAngle) * 0.9;
  const sunOffsetY = 0.55 + Math.sin(sunAngle) * 0.3;

  // 4. Y-sorted drawables (objects + creatures + hostiles + players)
  type DrawItem = { y: number; draw: () => void };
  const drawList: DrawItem[] = [];

  for (let i = 0; i < dim.objects.length; i++) {
    const o = dim.objects[i];
    if (
      o.x < camera.x - halfW ||
      o.x > camera.x + halfW ||
      o.y < camera.y - halfH ||
      o.y > camera.y + halfH
    ) {
      continue;
    }
    drawList.push({
      y: o.y,
      draw: () => drawWorldObject(ctx, o, world, timeSec, sunOffsetX, sunOffsetY),
    });
  }

  for (let i = 0; i < dim.creatures.length; i++) {
    const c = dim.creatures[i];
    if (
      c.x < camera.x - halfW ||
      c.x > camera.x + halfW ||
      c.y < camera.y - halfH ||
      c.y > camera.y + halfH
    ) {
      continue;
    }
    drawList.push({
      y: c.y,
      draw: () => drawCreature(ctx, c, world, timeSec),
    });
  }

  for (let i = 0; i < dim.hostiles.length; i++) {
    const h = dim.hostiles[i];
    if (
      h.x < camera.x - halfW - 90 ||
      h.x > camera.x + halfW + 90 ||
      h.y < camera.y - halfH - 90 ||
      h.y > camera.y + halfH + 90
    ) {
      continue;
    }
    drawList.push({
      y: h.y,
      draw: () => drawHostile(ctx, h, timeSec),
    });
  }

  drawList.push({
    y: localPlayer.y,
    draw: () =>
      drawExplorerAvatar(
        ctx,
        localPlayer.x,
        localPlayer.y,
        localPlayer.facing,
        localPlayer.walkPhase,
        localPlayer.color,
        localPlayer.name,
        false,
        localPlayer.armorDefense,
        localPlayer.equippedItemId,
        localPlayer.attackSwingTimer,
        localPlayer.invulnTimer,
      ),
  });

  for (let i = 0; i < remotePlayers.length; i++) {
    const rp = remotePlayers[i];
    if (rp.dimension !== dimension) continue;
    drawList.push({
      y: rp.y,
      draw: () => {
        drawExplorerAvatar(
          ctx,
          rp.x,
          rp.y,
          rp.facing,
          timeSec * 5,
          rp.color,
          rp.name,
          true,
          0,
          rp.equippedItemId,
          rp.attackFlash ?? 0,
          0,
        );
        if (rp.tool !== 'explore') {
          ctx.strokeStyle = rp.color;
          ctx.lineWidth = 1.6;
          ctx.globalAlpha = 0.65;
          ctx.strokeRect(
            Math.floor(rp.cursorX / TILE_SIZE) * TILE_SIZE,
            Math.floor(rp.cursorY / TILE_SIZE) * TILE_SIZE,
            TILE_SIZE,
            TILE_SIZE,
          );
          ctx.globalAlpha = 1;
        }
      },
    });
  }

  drawList.sort((a, b) => a.y - b.y);
  for (let i = 0; i < drawList.length; i++) {
    drawList[i].draw();
  }

  // 5. Projectiles (Hunter Bow arrows & hostile fire/energy bolts)
  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(Math.atan2(pr.vy, pr.vx));
    if (pr.fromPlayer) {
      ctx.fillStyle = '#7A4C2B';
      ctx.fillRect(-9, -1.5, 16, 3);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(4, -4);
      ctx.lineTo(4, 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = '#111316';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Active Tool / Survival Placement Reticle & Mining Progress Bar
  if (!localPlayer.isSurvival && localPlayer.tool !== 'explore') {
    const hoverTx = Math.floor(localPlayer.hoverWx / TILE_SIZE);
    const hoverTy = Math.floor(localPlayer.hoverWy / TILE_SIZE);
    const radius =
      localPlayer.tool === 'terrain'
        ? localPlayer.brushSize - 1
        : localPlayer.tool === 'stamp'
          ? 2
          : 0;
    const rx = (hoverTx - radius) * TILE_SIZE;
    const ry = (hoverTy - radius) * TILE_SIZE;
    const rw = (radius * 2 + 1) * TILE_SIZE;

    ctx.strokeStyle =
      localPlayer.tool === 'erase'
        ? '#F87171'
        : localPlayer.tool === 'pick'
          ? '#38BDF8'
          : '#FDE047';
    ctx.fillStyle =
      localPlayer.tool === 'erase'
        ? 'rgba(248, 113, 113, 0.16)'
        : 'rgba(253, 224, 71, 0.12)';
    ctx.lineWidth = 2;
    ctx.fillRect(rx, ry, rw, rw);
    ctx.strokeRect(rx, ry, rw, rw);
  } else if (localPlayer.isSurvival && localPlayer.equippedItemId) {
    const eq = SURVIVAL_ITEMS[localPlayer.equippedItemId];
    if (eq && (eq.placeElementId || eq.placeTerrain)) {
      const hoverTx = Math.floor(localPlayer.hoverWx / TILE_SIZE);
      const hoverTy = Math.floor(localPlayer.hoverWy / TILE_SIZE);
      const dist = Math.hypot(
        (hoverTx + 0.5) * TILE_SIZE - localPlayer.x,
        (hoverTy + 0.5) * TILE_SIZE - localPlayer.y,
      );
      if (dist <= 165) {
        ctx.strokeStyle = '#FDE047';
        ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
        ctx.lineWidth = 2;
        ctx.fillRect(hoverTx * TILE_SIZE, hoverTy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        ctx.strokeRect(hoverTx * TILE_SIZE, hoverTy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  // Mining crack & progress meter over target
  if (localPlayer.miningProgress) {
    const mp = localPlayer.miningProgress;
    const bw = 42;
    const bx = mp.x - bw / 2;
    const by = mp.y - 32;
    ctx.fillStyle = '#0D110F';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx, by, bw * Math.min(1, mp.progress), 5);
    // Crack crosshatch on target
    ctx.strokeStyle = 'rgba(15, 18, 22, 0.78)';
    ctx.lineWidth = 2;
    const cr = 8 + mp.progress * 8;
    ctx.beginPath();
    ctx.moveTo(mp.x - cr, mp.y - cr * 0.5);
    ctx.lineTo(mp.x + cr * 0.6, mp.y + cr * 0.5);
    ctx.moveTo(mp.x + cr * 0.5, mp.y - cr * 0.6);
    ctx.lineTo(mp.x - cr * 0.5, mp.y + cr * 0.6);
    ctx.stroke();
  }

  // 7. Particles in world space
  for (let i = 0; i < particles.items.length; i++) {
    const p = particles.items[i];
    if (!p.active) continue;
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.shape === 'ring') {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 2.4), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 8. Dynamic Lighting + Glowing Sources (always active in cavern/hell/aether or overworld night)
  const night = dimension === 'overworld' ? computeNightFactor(world.env.timeOfDay) : 0;
  const glowIntensity = dimension === 'overworld' ? night : Math.max(0.65, dimMeta.ambientAlpha * 1.8);

  if (glowIntensity > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < dim.objects.length; i++) {
      const o = dim.objects[i];
      if (!o.lit) continue;
      if (
        o.x < camera.x - halfW - 180 ||
        o.x > camera.x + halfW + 180 ||
        o.y < camera.y - halfH - 180 ||
        o.y > camera.y + halfH + 180
      ) {
        continue;
      }
      const def = getElementDef(o.elementId, world.customElements);
      const radius = def?.lightRadius;
      if (!radius) continue;
      const g = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, radius);
      g.addColorStop(0, `rgba(255, 224, 150, ${(0.34 * glowIntensity).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(245, 168, 70, ${(0.13 * glowIntensity).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. World-space Floating Damage / Pickup / Discovery Numbers
  for (let i = 0; i < floaters.items.length; i++) {
    const f = floaters.items[i];
    if (!f.active) continue;
    const alpha = Math.max(0, 1 - f.life / f.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(14 * f.scale)}px "Plus Jakarta Sans", "Tajawal", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(12, 16, 14, 0.92)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  ctx.restore();

  // 10. Screen-space Atmosphere Overlay
  if (dimension === 'overworld') {
    const isDawnOrDusk =
      (world.env.timeOfDay > 0.16 && world.env.timeOfDay < 0.34) ||
      (world.env.timeOfDay > 0.66 && world.env.timeOfDay < 0.84);
    if (night > 0.04) {
      ctx.fillStyle = `rgba(12, 18, 38, ${(night * 0.44).toFixed(3)})`;
      ctx.fillRect(0, 0, viewportW, viewportH);
    } else if (isDawnOrDusk) {
      ctx.fillStyle = 'rgba(235, 138, 62, 0.10)';
      ctx.fillRect(0, 0, viewportW, viewportH);
    }
  } else if (dimMeta.ambientAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = dimMeta.ambientAlpha;
    ctx.fillStyle = dimMeta.ambientHex;
    ctx.fillRect(0, 0, viewportW, viewportH);
    ctx.restore();
  }

  // Ambient weather / dimension particles
  const w = dimension === 'overworld' ? world.env.weather : dimension === 'hell' ? 'sand' : dimension === 'aether' ? 'fireflies' : 'clear';
  if (w === 'rain') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 197 + timeSec * 210) % (viewportW + 80)) - 40;
      const ry = ((i * 131 + timeSec * 620) % (viewportH + 60)) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 18);
    }
    ctx.stroke();
  } else if (w === 'snow') {
    ctx.fillStyle = 'rgba(241, 248, 255, 0.72)';
    for (let i = 0; i < 55; i++) {
      const sx = ((i * 173 + Math.sin(timeSec + i) * 35 + timeSec * 26) % (viewportW + 40)) - 20;
      const sy = ((i * 97 + timeSec * (55 + (i % 4) * 14)) % (viewportH + 20)) - 10;
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (w === 'sand') {
    const isHell = dimension === 'hell';
    ctx.fillStyle = isHell ? 'rgba(251, 146, 60, 0.58)' : 'rgba(253, 230, 175, 0.48)';
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 211 + timeSec * (isHell ? 95 : 310)) % (viewportW + 40)) - 20;
      const sy =
        (((i * 149 + (isHell ? -timeSec * 45 : Math.sin(timeSec * 2 + i) * 18)) % viewportH) +
          viewportH) %
        viewportH;
      ctx.fillRect(sx, sy, isHell ? 3 : 8 + (i % 7), isHell ? 3 : 1.8);
    }
  } else if (w === 'fireflies') {
    for (let i = 0; i < 30; i++) {
      const fx = (((i * 233 + Math.sin(timeSec * 0.7 + i) * 60) % viewportW) + viewportW) % viewportW;
      const fy =
        (((i * 157 + Math.cos(timeSec * 0.9 + i * 1.3) * 45) % viewportH) + viewportH) % viewportH;
      const alpha = 0.35 + Math.sin(timeSec * 4 + i) * 0.35;
      ctx.fillStyle =
        dimension === 'aether'
          ? `rgba(94, 234, 212, ${alpha.toFixed(2)})`
          : `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function renderWorldMinimap(
  ctx: CanvasRenderingContext2D,
  size: number,
  world: WorldData,
  dimension: DimensionId,
  playerX: number,
  playerY: number,
  remotePlayers: RemotePlayer[],
): void {
  const dim = getDimensionData(world, dimension);
  const cellW = size / dim.width;
  const cellH = size / dim.height;

  for (let ty = 0; ty < dim.height; ty++) {
    for (let tx = 0; tx < dim.width; tx++) {
      const t = dim.terrain[ty * dim.width + tx];
      ctx.fillStyle = TERRAIN_COLORS[t]?.fill ?? '#6EA85C';
      ctx.fillRect(tx * cellW, ty * cellH, cellW + 0.4, cellH + 0.4);
    }
  }

  // Dimension portal markers
  for (let i = 0; i < dim.objects.length; i++) {
    const o = dim.objects[i];
    if (
      o.elementId === 'cavern_portal' ||
      o.elementId === 'hell_portal' ||
      o.elementId === 'aether_portal' ||
      o.elementId === 'overworld_portal'
    ) {
      ctx.strokeStyle =
        o.elementId === 'hell_portal'
          ? '#FB923C'
          : o.elementId === 'aether_portal'
            ? '#2DD4BF'
            : '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        (o.x / (dim.width * TILE_SIZE)) * size,
        (o.y / (dim.height * TILE_SIZE)) * size,
        3.5,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }

  // Secret markers
  for (let i = 0; i < dim.secrets.length; i++) {
    const s = dim.secrets[i];
    ctx.fillStyle = s.discovered ? '#2DD4BF' : '#FDE047';
    ctx.beginPath();
    ctx.arc(
      (s.x / (dim.width * TILE_SIZE)) * size,
      (s.y / (dim.height * TILE_SIZE)) * size,
      2.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Boss markers (crimson diamond)
  for (let i = 0; i < dim.hostiles.length; i++) {
    const h = dim.hostiles[i];
    if (!h.isBoss || h.aiState === 'ko') continue;
    const mx = (h.x / (dim.width * TILE_SIZE)) * size;
    const my = (h.y / (dim.height * TILE_SIZE)) * size;
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mx, my - 5);
    ctx.lineTo(mx + 5, my);
    ctx.lineTo(mx, my + 5);
    ctx.lineTo(mx - 5, my);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Remote co-op friends in the same dimension
  for (let i = 0; i < remotePlayers.length; i++) {
    const rp = remotePlayers[i];
    if (rp.dimension !== dimension) continue;
    ctx.fillStyle = rp.color;
    ctx.strokeStyle = '#121614';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(
      (rp.x / (dim.width * TILE_SIZE)) * size,
      (rp.y / (dim.height * TILE_SIZE)) * size,
      3.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }

  // Local player dot
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(
    (playerX / (dim.width * TILE_SIZE)) * size,
    (playerY / (dim.height * TILE_SIZE)) * size,
    4,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();
}
