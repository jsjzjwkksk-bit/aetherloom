import type { FloaterPool, ParticlePool } from '../game/particles';
import { getElementDef, TERRAIN_COLORS } from './elements';
import { getFoodSpriteKey, getHeroSpriteKey, getSprite, type SpriteKey } from './spriteAtlas';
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

const terrainPatternCache = new Map<string, CanvasPattern | null>();

function getTerrainPattern(
  ctx: CanvasRenderingContext2D,
  t: TerrainType,
  fill: string,
  detail: string,
  edge: string,
): CanvasPattern | null {
  const key = `${t}:${fill}`;
  if (terrainPatternCache.has(key)) return terrainPatternCache.get(key) ?? null;
  if (typeof document === 'undefined') return null;

  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = fill;
  octx.fillRect(0, 0, size, size);

  const count = t === 'shallow_water' || t === 'deep_water' ? 95 : 190;
  for (let i = 0; i < count; i += 1) {
    const px = tileHash(i * 13 + 7, t.length * 19 + 3) * size;
    const py = tileHash(i * 29 + 11, t.length * 31 + 5) * size;
    const r = 1 + tileHash(i * 41, 17) * 2.6;
    octx.fillStyle = i % 3 === 0 ? detail : i % 3 === 1 ? edge : 'rgba(255,255,255,0.12)';
    octx.globalAlpha = i % 3 === 2 ? 0.08 : 0.16;
    octx.beginPath();
    octx.arc(px, py, r, 0, Math.PI * 2);
    octx.fill();
  }
  octx.globalAlpha = 1;

  const pat = ctx.createPattern(off, 'repeat');
  terrainPatternCache.set(key, pat);
  return pat;
}

export function isInsideCottage(obj: WorldObject, px: number, py: number): boolean {
  const s = obj.scale || 1;
  return (
    Math.abs(px - obj.x) <= 92 * s &&
    py >= obj.y - 76 * s &&
    py <= obj.y + 66 * s
  );
}

function drawCottageInterior(
  ctx: CanvasRenderingContext2D,
  obj: WorldObject,
  world: WorldData,
  sunOffsetX: number,
  sunOffsetY: number,
): void {
  const def = getElementDef(obj.elementId, world.customElements);
  const s = obj.scale || 1;

  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.scale(s, s);

  // Soft outer architectural drop shadow
  ctx.fillStyle = 'rgba(6, 10, 12, 0.42)';
  ctx.beginPath();
  ctx.roundRect(-98 + sunOffsetX * 8, -78 + sunOffsetY * 7, 198, 152, 12);
  ctx.fill();

  // Outer beveled stone foundation
  const foundGrad = ctx.createLinearGradient(-96, -80, 96, 72);
  foundGrad.addColorStop(0, '#78716C');
  foundGrad.addColorStop(0.5, '#57534E');
  foundGrad.addColorStop(1, '#292524');
  ctx.fillStyle = foundGrad;
  ctx.beginPath();
  ctx.roundRect(-96, -80, 192, 150, 10);
  ctx.fill();

  // Warm oak wooden plank interior floor
  const floorGrad = ctx.createLinearGradient(-86, -68, 86, 58);
  floorGrad.addColorStop(0, '#9A6B42');
  floorGrad.addColorStop(0.5, '#855733');
  floorGrad.addColorStop(1, '#6E4526');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-86, -68, 172, 128);

  // Plank grain & horizontal seams
  ctx.strokeStyle = 'rgba(38, 22, 10, 0.34)';
  ctx.lineWidth = 1.2;
  for (let py = -54; py <= 54; py += 14) {
    ctx.beginPath();
    ctx.moveTo(-86, py);
    ctx.lineTo(86, py);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 226, 178, 0.12)';
  for (let px = -56; px <= 56; px += 38) {
    ctx.beginPath();
    ctx.moveTo(px, -68);
    ctx.lineTo(px, 60);
    ctx.stroke();
  }

  // Cozy woven hearth rug in the center of the floor
  ctx.fillStyle = '#7C2D12';
  ctx.beginPath();
  ctx.roundRect(-36, -18, 72, 42, 6);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.strokeRect(-31, -13, 62, 32);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(-20, -6, 40, 18);

  // Interior perimeter walls (top, left, right, and split front wall with wide doorway)
  const wallColor = '#3E2D22';
  const wallCap = '#D6C7AE';
  // Back wall
  ctx.fillStyle = wallColor;
  ctx.fillRect(-94, -80, 188, 16);
  ctx.fillStyle = wallCap;
  ctx.fillRect(-92, -78, 184, 7);
  // Left & right walls
  ctx.fillStyle = wallColor;
  ctx.fillRect(-94, -80, 12, 148);
  ctx.fillRect(82, -80, 12, 148);
  ctx.fillStyle = wallCap;
  ctx.fillRect(-92, -78, 6, 144);
  ctx.fillRect(86, -78, 6, 144);
  // Front wall segments leaving a wide 52px open doorway in the middle (-26..+26)
  ctx.fillStyle = wallColor;
  ctx.fillRect(-94, 56, 68, 14);
  ctx.fillRect(26, 56, 68, 14);
  ctx.fillStyle = wallCap;
  ctx.fillRect(-92, 58, 64, 6);
  ctx.fillRect(28, 58, 64, 6);

  // Wooden front doorway threshold & stone welcome step
  ctx.fillStyle = '#B08968';
  ctx.fillRect(-26, 56, 52, 14);
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.roundRect(-30, 68, 60, 10, 3);
  ctx.fill();

  // Warm interior hearth glow if lit
  if (obj.lit) {
    const glow = ctx.createRadialGradient(0, -10, 6, 0, -10, 86);
    glow.addColorStop(0, 'rgba(254, 215, 130, 0.22)');
    glow.addColorStop(1, 'rgba(254, 215, 130, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-86, -68, 172, 128);
  }

  // Timber corner pillars
  ctx.fillStyle = '#4A2C18';
  const corners = [
    [-95, -81],
    [83, -81],
    [-95, 57],
    [83, 57],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 12, 12);
    ctx.fillStyle = def?.accentColor ?? '#F59E0B';
    ctx.fillRect(cx + 3, cy + 3, 6, 6);
    ctx.fillStyle = '#4A2C18';
  }

  ctx.restore();
}

function drawCottageRoof(
  ctx: CanvasRenderingContext2D,
  obj: WorldObject,
  world: WorldData,
  timeSec: number,
  playerInside: boolean,
): void {
  const def = getElementDef(obj.elementId, world.customElements);
  const roofColor = def?.color ?? '#B45309';
  const accent = def?.accentColor ?? '#FDE68A';
  const s = obj.scale || 1;

  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.scale(s, s);

  if (playerInside) {
    // Cutaway translucent eaves hint so player has 100% visibility inside the house
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(-102, -88, 204, 152);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // Front facade wall visible below pitched roof eaves
  const facadeGrad = ctx.createLinearGradient(0, 12, 0, 68);
  facadeGrad.addColorStop(0, '#E7DAC2');
  facadeGrad.addColorStop(1, '#C7B497');
  ctx.fillStyle = facadeGrad;
  ctx.fillRect(-92, 12, 184, 56);
  ctx.strokeStyle = '#3E2E22';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-92, 12, 184, 56);

  // Timber frame crossbeams on front facade
  ctx.fillStyle = '#5C3820';
  ctx.fillRect(-92, 12, 10, 56);
  ctx.fillRect(82, 12, 10, 56);
  ctx.fillRect(-30, 12, 6, 56);
  ctx.fillRect(24, 12, 6, 56);

  // Arched wooden front door (clearly inviting entry!)
  const doorGrad = ctx.createLinearGradient(-22, 24, 22, 68);
  doorGrad.addColorStop(0, '#7C4A27');
  doorGrad.addColorStop(1, '#4A2B15');
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(-22, 68);
  ctx.lineTo(-22, 34);
  ctx.arc(0, 34, 22, Math.PI, 0);
  ctx.lineTo(22, 68);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2B180C';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Door brass handle + warm doorway glow slit
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(13, 49, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Warm glowing cottage windows (left & right)
  const winXs = [-66, 42];
  for (const wx of winXs) {
    ctx.fillStyle = '#3B2516';
    ctx.fillRect(wx - 2, 26, 28, 24);
    if (obj.lit) {
      const wg = ctx.createRadialGradient(wx + 12, 38, 2, wx + 12, 38, 18);
      wg.addColorStop(0, '#FEF9C3');
      wg.addColorStop(0.65, accent);
      wg.addColorStop(1, '#D97706');
      ctx.fillStyle = wg;
    } else {
      ctx.fillStyle = '#334155';
    }
    ctx.fillRect(wx + 1, 29, 22, 18);
    // Window muntin crossbars
    ctx.fillStyle = '#3B2516';
    ctx.fillRect(wx + 11, 29, 2, 18);
    ctx.fillRect(wx + 1, 37, 22, 2);
  }

  // Pitched 3D layered shingle roof
  // Shadow under eaves
  ctx.fillStyle = 'rgba(12, 10, 9, 0.35)';
  ctx.fillRect(-100, 12, 200, 8);

  // Back roof slope (darker)
  const topRoofGrad = ctx.createLinearGradient(0, -104, 0, -40);
  topRoofGrad.addColorStop(0, '#5A2A14');
  topRoofGrad.addColorStop(1, roofColor);
  ctx.fillStyle = topRoofGrad;
  ctx.beginPath();
  ctx.moveTo(-104, -36);
  ctx.lineTo(-78, -98);
  ctx.lineTo(78, -98);
  ctx.lineTo(104, -36);
  ctx.closePath();
  ctx.fill();

  // Front roof slope (sunlit 3D gradient)
  const frontRoofGrad = ctx.createLinearGradient(0, -42, 0, 18);
  frontRoofGrad.addColorStop(0, '#D97706');
  frontRoofGrad.addColorStop(0.45, roofColor);
  frontRoofGrad.addColorStop(1, '#6C2E12');
  ctx.fillStyle = frontRoofGrad;
  ctx.beginPath();
  ctx.moveTo(-108, 16);
  ctx.lineTo(-82, -46);
  ctx.lineTo(82, -46);
  ctx.lineTo(108, 16);
  ctx.closePath();
  ctx.fill();

  // Shingle row lines
  ctx.strokeStyle = 'rgba(28, 14, 6, 0.32)';
  ctx.lineWidth = 1.6;
  for (let ry = -34; ry <= 6; ry += 12) {
    const pad = ((ry + 46) / 62) * 24;
    ctx.beginPath();
    ctx.moveTo(-82 - pad, ry);
    ctx.lineTo(82 + pad, ry);
    ctx.stroke();
  }

  // Timber ridge beam & outline
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-82, -49, 164, 6);
  ctx.strokeStyle = '#29150A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-108, 16);
  ctx.lineTo(-82, -46);
  ctx.lineTo(-78, -98);
  ctx.lineTo(78, -98);
  ctx.lineTo(82, -46);
  ctx.lineTo(108, 16);
  ctx.closePath();
  ctx.stroke();

  // Stone chimney on right roof slope + rising soft smoke wisps
  const chimGrad = ctx.createLinearGradient(44, -92, 68, -56);
  chimGrad.addColorStop(0, '#94A3B8');
  chimGrad.addColorStop(1, '#475569');
  ctx.fillStyle = chimGrad;
  ctx.fillRect(46, -92, 22, 34);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(46, -92, 22, 34);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(43, -96, 28, 6);
  if (obj.lit) {
    for (let i = 0; i < 3; i += 1) {
      const p = (timeSec * 0.45 + i * 0.33 + obj.variant * 0.2) % 1;
      ctx.fillStyle = `rgba(226, 232, 240, ${((1 - p) * 0.36).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(57 + Math.sin(timeSec * 1.8 + i) * 6, -102 - p * 32, 4 + p * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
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

  const pat = getTerrainPattern(ctx, t, pal.fill, pal.detail, pal.edge);
  ctx.fillStyle = pat ?? pal.fill;
  ctx.fillRect(x, y, TILE_SIZE + 0.6, TILE_SIZE + 0.6);

  const h = tileHash(tx, ty);
  const n = ty > 0 ? getDimensionTerrainAt(dim, tx, ty - 1) : t;
  const s = ty < dim.height - 1 ? getDimensionTerrainAt(dim, tx, ty + 1) : t;
  const w = tx > 0 ? getDimensionTerrainAt(dim, tx - 1, ty) : t;
  const e = tx < dim.width - 1 ? getDimensionTerrainAt(dim, tx + 1, ty) : t;

  // Soft biome edge transition strips so zoomed-in blocks blend organically
  if (!isWaterTerrain(t) && t !== 'bridge') {
    const blendSize = 7;
    if (n !== t && !isWaterTerrain(n)) {
      const np = TERRAIN_COLORS[n];
      if (np) {
        ctx.fillStyle = np.fill;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, y, TILE_SIZE, blendSize);
        ctx.globalAlpha = 1;
      }
    }
    if (s !== t && !isWaterTerrain(s)) {
      const sp = TERRAIN_COLORS[s];
      if (sp) {
        ctx.fillStyle = sp.fill;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, y + TILE_SIZE - blendSize, TILE_SIZE, blendSize);
        ctx.globalAlpha = 1;
      }
    }
    if (w !== t && !isWaterTerrain(w)) {
      const wp = TERRAIN_COLORS[w];
      if (wp) {
        ctx.fillStyle = wp.fill;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, y, blendSize, TILE_SIZE);
        ctx.globalAlpha = 1;
      }
    }
    if (e !== t && !isWaterTerrain(e)) {
      const ep = TERRAIN_COLORS[e];
      if (ep) {
        ctx.fillStyle = ep.fill;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x + TILE_SIZE - blendSize, y, blendSize, TILE_SIZE);
        ctx.globalAlpha = 1;
      }
    }
  }

  if (t === 'shallow_water' || t === 'deep_water') {
    const wave = Math.sin(timeSec * 2.2 + tx * 0.7 + ty * 0.5) * 4;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 15 + wave, y + 13, 10, 2.1, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 24 - wave * 0.7, y + 29, 8.5, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated shoreline foam & shallow glow along land borders
    const foam = 3.5 + Math.sin(timeSec * 2.5 + tx + ty) * 1.1;
    ctx.fillStyle = 'rgba(224, 250, 255, 0.52)';
    if (!isWaterTerrain(n)) ctx.fillRect(x, y, TILE_SIZE, foam);
    if (!isWaterTerrain(s)) ctx.fillRect(x, y + TILE_SIZE - foam, TILE_SIZE, foam);
    if (!isWaterTerrain(w)) ctx.fillRect(x, y, foam, TILE_SIZE);
    if (!isWaterTerrain(e)) ctx.fillRect(x + TILE_SIZE - foam, y, foam, TILE_SIZE);
  } else if (t === 'lava') {
    const pulse = 0.55 + Math.sin(timeSec * 3.1 + tx * 0.9 + ty) * 0.35;
    const lg = ctx.createRadialGradient(x + 20, y + 20, 2, x + 20, y + 20, 18);
    lg.addColorStop(0, `rgba(254, 240, 138, ${(0.75 * pulse).toFixed(2)})`);
    lg.addColorStop(0.6, `rgba(251, 146, 60, ${(0.45 * pulse).toFixed(2)})`);
    lg.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(x + 20, y + 20, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (t === 'grass' || t === 'meadow' || t === 'forest') {
    if (h > 0.32) {
      const sway = Math.sin(timeSec * 2.3 + tx * 0.8 + ty * 0.5) * 1.6;
      const gx = x + 7 + h * 22;
      const gy = y + 12 + ((h * 17) % 1) * 18;
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway, gy - 4, gx + sway * 1.3, gy - 7);
      ctx.moveTo(gx + 4, gy + 1);
      ctx.quadraticCurveTo(gx + 4 + sway, gy - 3, gx + 4 + sway * 1.2, gy - 5.5);
      ctx.stroke();
    }
    if (t === 'meadow' && h > 0.7) {
      ctx.fillStyle = h > 0.85 ? '#FDE047' : '#F472B6';
      ctx.beginPath();
      ctx.arc(x + 12 + h * 14, y + 14 + ((h * 7) % 1) * 14, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'sand') {
    if (h > 0.42) {
      ctx.strokeStyle = 'rgba(161, 120, 68, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 16 + h * 12);
      ctx.quadraticCurveTo(x + 20, y + 11 + h * 12, x + 35, y + 16 + h * 12);
      ctx.stroke();
    }
  } else if (t === 'crystal_floor') {
    if (h > 0.42) {
      const cg = ctx.createLinearGradient(x + 12, y + 8, x + 28, y + 32);
      cg.addColorStop(0, 'rgba(224, 242, 254, 0.52)');
      cg.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(x + 20, y + 7);
      ctx.lineTo(x + 29, y + 20);
      ctx.lineTo(x + 20, y + 33);
      ctx.lineTo(x + 11, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  } else if (t === 'snow') {
    if (h > 0.5) {
      const sparkle = 0.55 + Math.sin(timeSec * 3 + tx + ty) * 0.35;
      ctx.fillStyle = `rgba(255, 255, 255, ${sparkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + 9 + h * 20, y + 10 + ((h * 13) % 1) * 18, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'path') {
    // Organic rounded cobblestones with subtle 3D shading
    const stones = [
      [11, 11, 7.5, 5],
      [28, 12, 6.5, 4.8],
      [15, 27, 8, 5.2],
      [31, 28, 5.5, 4.5],
    ];
    for (const [sx, sy, rx, ry] of stones) {
      ctx.fillStyle = 'rgba(15, 18, 20, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x + sx + 1, y + sy + 1.8, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.detail;
      ctx.beginPath();
      ctx.ellipse(x + sx, y + sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'farm') {
    ctx.fillStyle = pal.detail;
    for (let row = 6; row < TILE_SIZE; row += 9) {
      ctx.beginPath();
      ctx.roundRect(x + 3, y + row, TILE_SIZE - 6, 3.5, 1.5);
      ctx.fill();
    }
  } else if (t === 'bridge') {
    ctx.fillStyle = pal.edge;
    ctx.fillRect(x, y + 2, TILE_SIZE, 3.5);
    ctx.fillRect(x, y + TILE_SIZE - 5.5, TILE_SIZE, 3.5);
    ctx.fillStyle = pal.detail;
    for (let px = 4; px < TILE_SIZE; px += 9) {
      ctx.fillRect(x + px, y + 5, 2, TILE_SIZE - 10);
    }
  } else if (t === 'stone' || t === 'obsidian') {
    if (h > 0.45) {
      ctx.fillStyle = pal.detail;
      ctx.beginPath();
      ctx.roundRect(x + 7, y + 9, 14, 9, 3);
      ctx.roundRect(x + 20, y + 23, 11, 8, 3);
      ctx.fill();
    }
  } else if (t === 'cavern_floor') {
    if (h > 0.42) {
      ctx.fillStyle = pal.detail;
      ctx.beginPath();
      ctx.roundRect(x + 6 + h * 14, y + 7 + ((h * 11) % 1) * 18, 10, 7, 3);
      ctx.fill();
    }
    if (h > 0.85) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.beginPath();
      ctx.arc(x + 17, y + 19, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'hell_ash') {
    if (h > 0.48) {
      ctx.fillStyle = pal.detail;
      ctx.fillRect(x + 6 + h * 16, y + 10 + ((h * 13) % 1) * 16, 12, 3);
    }
    if (h > 0.8) {
      const glow = 0.45 + Math.sin(timeSec * 3.5 + tx + ty) * 0.3;
      ctx.fillStyle = `rgba(249, 115, 22, ${glow.toFixed(2)})`;
      ctx.fillRect(x + 11, y + 24, 15, 2.2);
    }
  } else if (t === 'aether_cloud') {
    ctx.fillStyle = pal.detail;
    if (h > 0.3) {
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 10, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 28, y + 26, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (h > 0.78) {
      const glint = 0.45 + Math.sin(timeSec * 2.8 + tx * 2 + ty) * 0.35;
      ctx.fillStyle = `rgba(254, 240, 138, ${glint.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + 19, y + 15, 2.4, 0, Math.PI * 2);
      ctx.fill();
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
      // Faceted 2.5D granite boulder with lit top bevel and protruding glowing ore/crystal shards
      const rockGrad = ctx.createLinearGradient(-18, -18, 18, 14);
      rockGrad.addColorStop(0, '#94A3B8');
      rockGrad.addColorStop(0.45, color);
      rockGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = '#11161C';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-19, 8);
      ctx.lineTo(-15, -10);
      ctx.lineTo(-1, -18);
      ctx.lineTo(15, -10);
      ctx.lineTo(19, 6);
      ctx.lineTo(5, 14);
      ctx.lineTo(-11, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit top facet highlight
      ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.beginPath();
      ctx.moveTo(-15, -10);
      ctx.lineTo(-1, -18);
      ctx.lineTo(11, -10);
      ctx.lineTo(-2, -4);
      ctx.closePath();
      ctx.fill();

      // Soft ore gleam halo
      const glint = 0.6 + Math.sin(timeSec * 3.4 + obj.x) * 0.38;
      const halo = ctx.createRadialGradient(2, -5, 1, 2, -5, 22);
      halo.addColorStop(0, `${accent}55`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(2, -5, 22, 0, Math.PI * 2);
      ctx.fill();

      // Protruding 3D crystal/ore facets
      const shards = [
        [-8, -7, -11, -19, -2, -11],
        [3, -8, 9, -20, 13, -7],
        [-1, 1, 4, -8, 9, 2],
      ];
      for (const [x1, y1, x2, y2, x3, y3] of shards) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = `rgba(255,255,255,${glint.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(-6, -13, 1.8, 0, Math.PI * 2);
      ctx.arc(8, -14, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'workbench': {
      // 2.5D shaded oak crafting table with legs, beveled top, grid & tools
      const bodyGrad = ctx.createLinearGradient(-17, -6, 17, 15);
      bodyGrad.addColorStop(0, '#7C4A27');
      bodyGrad.addColorStop(1, '#452510');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#18130E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-16, -4, 32, 19, 3);
      ctx.fill();
      ctx.stroke();

      // Beveled tabletop
      const topGrad = ctx.createLinearGradient(-18, -17, 18, -2);
      topGrad.addColorStop(0, '#D49B6A');
      topGrad.addColorStop(0.5, color);
      topGrad.addColorStop(1, '#7A4924');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.roundRect(-18, -17, 36, 15, 4);
      ctx.fill();
      ctx.stroke();

      // Carved 3x3 crafting grid inlays
      ctx.fillStyle = accent;
      for (let gx = -12; gx <= 4; gx += 8) {
        for (let gy = -14; gy <= -8; gy += 6) {
          ctx.fillRect(gx, gy, 5.5, 4);
        }
      }
      // Side steel hammer & saw
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-12, 3, 8, 3.2);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(6, 2, 4.5, 9);
      break;
    }
    case 'furnace': {
      // 2.5D beveled stone blacksmith forge with chimney, rising smoke & glowing fire spill
      if (obj.lit) {
        const flicker = 0.88 + Math.sin(timeSec * 9.5 + obj.x) * 0.12;
        const spill = ctx.createRadialGradient(0, 10, 3, 0, 10, 48 * flicker);
        spill.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
        spill.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.ellipse(0, 10, 48, 30, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const fBody = ctx.createLinearGradient(-18, -20, 18, 14);
      fBody.addColorStop(0, '#64748B');
      fBody.addColorStop(0.5, color);
      fBody.addColorStop(1, '#1E293B');
      ctx.fillStyle = fBody;
      ctx.strokeStyle = '#141920';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-18, -18, 36, 31, 6);
      ctx.fill();
      ctx.stroke();
      // Top stone slab & chimney
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(-20, -22, 40, 8, 3);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(-7, -31, 14, 11, 2.5);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(0, -31, 5.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glowing arched firebox
      if (obj.lit) {
        const fireGrad = ctx.createRadialGradient(0, 4, 1.5, 0, 4, 12);
        fireGrad.addColorStop(0, '#FEF08A');
        fireGrad.addColorStop(0.55, '#FB923C');
        fireGrad.addColorStop(1, '#9A3412');
        ctx.fillStyle = fireGrad;
      } else {
        ctx.fillStyle = '#1C1917';
      }
      ctx.beginPath();
      ctx.arc(0, 4, 8.5, Math.PI, 0);
      ctx.lineTo(8.5, 11);
      ctx.lineTo(-8.5, 11);
      ctx.closePath();
      ctx.fill();
      // Rising smoke wisps
      if (obj.lit) {
        for (let i = 0; i < 2; i += 1) {
          const p = (timeSec * 0.55 + i * 0.5 + obj.variant * 0.2) % 1;
          ctx.fillStyle = `rgba(203, 213, 225, ${((1 - p) * 0.34).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(Math.sin(timeSec * 2 + i) * 3.5, -35 - p * 20, 3 + p * 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'chest': {
      // 2.5D arched iron-bound oak storage chest
      const storedCount = (obj.storage ?? []).filter((s) => s && s.count > 0).length;
      const chestGrad = ctx.createLinearGradient(-16, -13, 16, 12);
      chestGrad.addColorStop(0, obj.looted ? '#9A6B42' : '#C28246');
      chestGrad.addColorStop(0.5, obj.looted ? '#6B4426' : color);
      chestGrad.addColorStop(1, '#3B2210');
      ctx.fillStyle = chestGrad;
      ctx.strokeStyle = '#18130E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-16, -12, 32, 23, 5);
      ctx.fill();
      ctx.stroke();
      // Arched top lid highlight
      ctx.fillStyle = 'rgba(255, 232, 188, 0.22)';
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 6, 3);
      ctx.fill();
      // Iron straps & lid seam
      ctx.fillStyle = '#334155';
      ctx.fillRect(-16, -2, 32, 3);
      ctx.fillRect(-11, -12, 3.2, 23);
      ctx.fillRect(8, -12, 3.2, 23);
      // Gold lock clasp
      ctx.fillStyle = !obj.looted || storedCount > 0 ? '#F59E0B' : '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(-3.5, -5, 7, 8, 2);
      ctx.fill();
      // Specular gleam or stored-items indicator pip
      if (!obj.looted) {
        const shine = 0.55 + Math.sin(timeSec * 4 + obj.x) * 0.4;
        ctx.fillStyle = `rgba(254, 240, 138, ${shine.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-9, -8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (storedCount > 0) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(11, -9, 3.4, 0, Math.PI * 2);
        ctx.fill();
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
    case 'berry_bush': {
      // Lush HD-2D leafy bush dotted with bright wild berries
      const swayB = sway * 0.45;
      const lobes = [
        { ox: -10, oy: -1, r: 12, c1: '#22C55E', c2: '#14532D' },
        { ox: 10, oy: 0, r: 11.5, c1: '#16A34A', c2: '#14532D' },
        { ox: 0, oy: -8, r: 13.5, c1: '#4ADE80', c2: '#15803D' },
      ];
      for (const l of lobes) {
        const bg = ctx.createRadialGradient(l.ox + swayB - 3, l.oy - 4, 1.5, l.ox + swayB, l.oy, l.r);
        bg.addColorStop(0, l.c1);
        bg.addColorStop(1, l.c2);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(l.ox + swayB, l.oy, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
      const berryImg = getSprite('food_berries');
      if (berryImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(berryImg, -11 + swayB, -13, 22, 22);
        ctx.restore();
      } else {
        const dots = [
          [-8, -5],
          [4, -10],
          [9, -1],
          [-2, 1],
          [3, -3],
        ];
        for (const [bx, by] of dots) {
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.arc(bx + swayB, by, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFE4E6';
          ctx.beginPath();
          ctx.arc(bx + swayB - 0.8, by - 0.8, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'dimension_portal': {
      // HD-2D Pixel Art carved dimensional gateway (dims cleanly when dormant/unlit!)
      const pKey: SpriteKey =
        def?.targetDimension === 'hell'
          ? 'portal_hell'
          : def?.targetDimension === 'aether'
            ? 'portal_aether'
            : 'portal_cavern';
      const pSprite = getSprite(pKey);
      const isLit = obj.lit || def?.id === 'overworld_portal';

      if (pSprite) {
        const aspect = pSprite.naturalWidth / pSprite.naturalHeight;
        const drawH = 74;
        const drawW = drawH * aspect;

        if (isLit) {
          const halo = ctx.createRadialGradient(0, -16, 4, 0, -16, 44);
          halo.addColorStop(0, `${accent}66`);
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, -16, 44, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (!isLit) {
          ctx.globalAlpha = 0.62;
          ctx.filter = 'grayscale(82%) brightness(0.68)';
        }
        ctx.drawImage(pSprite, -drawW / 2, -drawH + 14, drawW, drawH);
        ctx.restore();

        if (isLit) {
          ctx.fillStyle = '#FFFFFF';
          for (let i = 0; i < 4; i++) {
            const a = timeSec * 2.6 + (i / 4) * Math.PI * 2;
            ctx.fillRect(Math.cos(a) * 14 - 1.5, -20 + Math.sin(a) * 18 - 1.5, 3, 3);
          }
        } else {
          // Subtle pulsing gold rune indicator showing this ancient gate can be ignited with resources
          const pulse = 0.55 + Math.sin(timeSec * 3.2) * 0.35;
          ctx.fillStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, -24, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#18130E';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        break;
      }

      // Procedural fallback if sprite hasn't loaded yet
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
      ctx.fillRect(-24, -26, 9, 40);
      ctx.strokeRect(-24, -26, 9, 40);
      ctx.fillRect(15, -26, 9, 40);
      ctx.strokeRect(15, -26, 9, 40);
      ctx.fillRect(-26, -32, 52, 10);
      ctx.strokeRect(-26, -32, 52, 10);
      if (isLit) {
        const swirl = ctx.createRadialGradient(0, -6, 2, 0, -6, 20);
        swirl.addColorStop(0, '#FFFFFF');
        swirl.addColorStop(0.45, accent);
        swirl.addColorStop(0.85, color);
        swirl.addColorStop(1, 'rgba(10, 12, 18, 0.5)');
        ctx.fillStyle = swirl;
        ctx.fillRect(-15, -22, 30, 34);
      } else {
        ctx.fillStyle = 'rgba(15, 20, 28, 0.72)';
        ctx.fillRect(-15, -22, 30, 34);
      }
      break;
    }
    case 'tree': {
      // 2.5D tapered bark trunk with root flare + volumetric multi-lobe canopy
      const trunkGrad = ctx.createLinearGradient(-7, 0, 8, 0);
      trunkGrad.addColorStop(0, '#854D27');
      trunkGrad.addColorStop(0.55, '#5C341A');
      trunkGrad.addColorStop(1, '#2E180A');
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(-8, 12);
      ctx.quadraticCurveTo(-5, 2, -4.5, -12);
      ctx.lineTo(5, -12);
      ctx.quadraticCurveTo(5, 2, 8.5, 12);
      ctx.closePath();
      ctx.fill();

      const lobes = [
        { ox: -12, oy: -12, r: 14, c1: '#1B4332', c2: '#0F291E' },
        { ox: 12, oy: -10, r: 13, c1: '#1B4332', c2: '#0D241B' },
        { ox: 0, oy: -9, r: 17, c1: '#2D6A4F', c2: '#1B4332' },
        { ox: -8, oy: -20, r: 13, c1: color, c2: '#2D6A4F' },
        { ox: 8, oy: -18, r: 12, c1: color, c2: '#1B4332' },
        { ox: -2, oy: -26, r: 12, c1: accent, c2: color },
      ];
      for (const l of lobes) {
        const g = ctx.createRadialGradient(
          l.ox + sway * 0.7 - 4,
          l.oy - 4,
          1.5,
          l.ox + sway * 0.7,
          l.oy,
          l.r,
        );
        g.addColorStop(0, l.c1);
        g.addColorStop(1, l.c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(l.ox + sway * 0.7, l.oy, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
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
      const trunkGrad = ctx.createLinearGradient(-5, 0, 5, 0);
      trunkGrad.addColorStop(0, '#784625');
      trunkGrad.addColorStop(1, '#331B0B');
      ctx.fillStyle = trunkGrad;
      ctx.fillRect(-4, 3, 8, 11);
      const layers = [
        { y: 3, r: 19, c1: '#2D6A5A', c2: '#12332B' },
        { y: -7, r: 15, c1: color, c2: '#163D34' },
        { y: -16, r: 10.5, c1: accent, c2: color },
      ];
      for (const l of layers) {
        const lg = ctx.createLinearGradient(-l.r, l.y - l.r, l.r, l.y + 6);
        lg.addColorStop(0, l.c1);
        lg.addColorStop(1, l.c2);
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(sway * 0.5, l.y - l.r);
        ctx.lineTo(sway * 0.25 + l.r, l.y + 7);
        ctx.quadraticCurveTo(sway * 0.25, l.y + 10, sway * 0.25 - l.r, l.y + 7);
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
      // Rendered in 2 dedicated passes (interior floor beneath players + cutaway roof above)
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

  // HD-2D Pixel Art Wildlife & Dimension Creature Sprites!
  const creatureSpriteKey: SpriteKey | null =
    visual === 'deer' ||
    visual === 'fox' ||
    visual === 'sheep' ||
    visual === 'wolf' ||
    visual === 'crystal_beetle' ||
    visual === 'magma_hound'
      ? visual
      : null;

  if (creatureSpriteKey) {
    const sp = getSprite(creatureSpriteKey);
    if (sp) {
      // Subtle bioluminescent / molten ground aura for Cavern & Hell creatures
      if (visual === 'crystal_beetle' || visual === 'magma_hound') {
        const aura = ctx.createRadialGradient(0, 2, 2, 0, 2, 26);
        aura.addColorStop(
          0,
          visual === 'crystal_beetle' ? 'rgba(56, 189, 248, 0.36)' : 'rgba(249, 115, 22, 0.42)',
        );
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 2, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      const targetH =
        visual === 'deer'
          ? 52
          : visual === 'wolf' || visual === 'magma_hound'
            ? 44
            : visual === 'sheep'
              ? 38
              : 40;
      const aspect = sp.naturalWidth / sp.naturalHeight;
      const drawW = targetH * aspect;
      const facingLeft = Math.cos(c.facing) < -0.05;
      const trotTilt = speed > 5 ? Math.sin(timeSec * 12 + c.x * 0.1) * 0.06 : 0;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.rotate(trotTilt);
      if (facingLeft) ctx.scale(-1, 1);
      if (c.hitFlash && c.hitFlash > 0) {
        ctx.filter = 'brightness(2.2) saturate(0.2)';
      }
      ctx.drawImage(sp, -drawW / 2, -targetH + 12, drawW, targetH);
      ctx.restore();
      ctx.restore();
      return;
    }
  }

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

  // HD-2D Pixel Art Dropped Item Sprite (for foods & portals) with fallback
  const itemSpriteKey = getFoodSpriteKey(drop.itemId);
  const itemSprite = itemSpriteKey ? getSprite(itemSpriteKey) : null;
  if (itemSprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const aspect = itemSprite.naturalWidth / itemSprite.naturalHeight;
    const dh = 20;
    const dw = dh * aspect;
    ctx.drawImage(itemSprite, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  } else {
    // Crisp pixel item diamond/crate
    ctx.fillStyle = color;
    ctx.strokeStyle = '#121518';
    ctx.lineWidth = 2;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeRect(-6, -6, 12, 12);

    ctx.fillStyle = accent;
    ctx.fillRect(-3, -3, 6, 5);
  }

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
  const bob = Math.sin(walkPhase) * 1.9;
  const stride = Math.sin(walkPhase) * 3.4;
  const isSwinging = attackSwingTimer > 0;
  const swingProgress = isSwinging ? Math.max(0, Math.min(1, 1 - attackSwingTimer / 0.22)) : 0;
  const lunge = isSwinging ? Math.sin(swingProgress * Math.PI) * 5.5 : 0;
  const lungeX = Math.cos(facing) * lunge;
  const lungeY = Math.sin(facing) * lunge;

  ctx.save();
  ctx.translate(x + lungeX, y + lungeY);

  if (invulnTimer > 0 && Math.floor(invulnTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(5, 8, 12, 0.46)';
  ctx.beginPath();
  ctx.ellipse(1.5, 14, 15.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const item = equippedItemId ? SURVIVAL_ITEMS[equippedItemId] : undefined;
  const slashColor =
    item?.toolKind === 'sword' && item.accentColor
      ? item.accentColor
      : item?.color ?? '#38BDF8';

  // Multi-layer luminous sword/melee cleave slash wave
  if (isSwinging) {
    const fade = Math.max(0, 1 - swingProgress * 0.85);
    const startA = -1.25 + swingProgress * 0.7;
    const endA = -0.35 + swingProgress * 1.7;

    ctx.save();
    ctx.rotate(facing);

    // Outer wide energy aura
    ctx.strokeStyle = slashColor;
    ctx.globalAlpha = 0.28 * fade;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 36, startA, endA);
    ctx.stroke();

    // Vibrant mid crescent trail
    ctx.strokeStyle = slashColor;
    ctx.globalAlpha = 0.78 * fade;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(0, 0, 36, startA + 0.18, endA);
    ctx.stroke();

    // White-hot leading razor edge
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = 0.95 * fade;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 37, Math.max(startA, endA - 0.55), endA);
    ctx.stroke();

    // Tip impact spark flare
    const tipX = Math.cos(endA) * 37;
    const tipY = Math.sin(endA) * 37;
    ctx.fillStyle = '#FEF9C3';
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.8 * fade + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(0, bob);

  // HD-2D Pixel Art Armored Hero Sprite (dynamically switches across all 5 armor tiers!)
  const heroSprite = getSprite(getHeroSpriteKey(armorDefense));
  if (heroSprite) {
    const drawH = 54;
    const aspect = heroSprite.naturalWidth / heroSprite.naturalHeight;
    const drawW = drawH * aspect;
    const facingLeft = Math.cos(facing) < -0.05;
    const walkTilt = Math.sin(walkPhase) * 0.055;
    const swingTilt = isSwinging ? Math.sin(swingProgress * Math.PI) * (facingLeft ? -0.18 : 0.18) : 0;

    // Subtle colored ground ring for co-op multiplayer readability
    if (isRemote) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 12, 15, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.rotate(walkTilt + swingTilt);
    if (facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(heroSprite, -drawW / 2, -drawH + 14, drawW, drawH);
    ctx.restore();

    // Animated tool/weapon swing overlay when swinging or holding pickaxe/axe/bow
    const showToolOverlay =
      isSwinging ||
      (item && (item.toolKind === 'pickaxe' || item.toolKind === 'axe' || item.toolKind === 'bow'));
    if (showToolOverlay) {
      const eased = 1 - Math.pow(1 - swingProgress, 2.4);
      const swingAngle = isSwinging ? -1.25 + eased * 2.55 : 0.35;
      ctx.save();
      ctx.rotate(facing + swingAngle);
      if (item?.toolKind === 'pickaxe' || item?.toolKind === 'axe') {
        ctx.fillStyle = '#7A4C2B';
        ctx.fillRect(10, -1.8, 15, 3.6);
        ctx.fillStyle = item.color;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.3;
        if (item.toolKind === 'pickaxe') {
          ctx.beginPath();
          ctx.moveTo(22, -10);
          ctx.quadraticCurveTo(29, 0, 22, 10);
          ctx.lineTo(19, 7);
          ctx.quadraticCurveTo(23.5, 0, 19, -7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.roundRect(20, -8.5, 7, 11, 2.5);
          ctx.fill();
          ctx.stroke();
        }
      } else if (item?.toolKind === 'bow') {
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(14, 0, 9.5, -1.15, 1.15);
        ctx.stroke();
      } else if (isSwinging) {
        // Gleaming sword sweep arc matching the wielded blade!
        const bladeBase = item?.color ?? (armorDefense >= 12 ? '#F97316' : '#38BDF8');
        const bladeEdge = item?.accentColor ?? '#FEF08A';
        const bladeGrad = ctx.createLinearGradient(14, -3, 38, 3);
        bladeGrad.addColorStop(0, '#FFFFFF');
        bladeGrad.addColorStop(0.5, bladeEdge);
        bladeGrad.addColorStop(1, bladeBase);
        ctx.fillStyle = bladeGrad;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(14, -2.5);
        ctx.lineTo(31, -2);
        ctx.lineTo(38, 0);
        ctx.lineTo(31, 2);
        ctx.lineTo(14, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    if (isRemote && name) {
      ctx.save();
      ctx.font = '700 11px "Plus Jakarta Sans", "Tajawal", sans-serif';
      const w = ctx.measureText(name).width + 16;
      ctx.fillStyle = 'rgba(15, 15, 35, 0.9)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 56, w, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDF6E3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, x, y - 46);
      ctx.restore();
    }
    return;
  }

  // Procedural fallback before sprite image finishes loading
  // Articulated leather/iron boots with walking stride
  ctx.fillStyle = armorDefense >= 5 ? '#475569' : '#3B2314';
  ctx.beginPath();
  ctx.ellipse(-5, 10.5 + stride * 0.55, 4.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(5, 10.5 - stride * 0.55, 4.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing explorer cloak with rich gradient
  const cloakGrad = ctx.createLinearGradient(-13, -8, 13, 13);
  cloakGrad.addColorStop(0, color);
  cloakGrad.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#121018';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10.5, -4);
  ctx.quadraticCurveTo(-14.5, 6, -10.5, 11.5);
  ctx.lineTo(10.5, 11.5);
  ctx.quadraticCurveTo(14.5, 6, 10.5, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored torso scaled by defense tier (Starter / Leather / Iron / Emberite)
  const torsoGrad = ctx.createLinearGradient(-9, -6, 9, 8);
  if (armorDefense >= 10) {
    torsoGrad.addColorStop(0, '#FB923C');
    torsoGrad.addColorStop(1, '#7C2D12');
  } else if (armorDefense >= 5) {
    torsoGrad.addColorStop(0, '#E2E8F0');
    torsoGrad.addColorStop(1, '#475569');
  } else if (armorDefense >= 1) {
    torsoGrad.addColorStop(0, '#D49566');
    torsoGrad.addColorStop(1, '#78350F');
  } else {
    torsoGrad.addColorStop(0, '#CBD5E1');
    torsoGrad.addColorStop(1, '#475569');
  }
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-8.5, -5.5, 17, 14, 4.5);
  ctx.fill();

  // Belt & gold shoulder pauldrons
  const trimColor =
    armorDefense >= 10 ? '#FDE047' : armorDefense >= 5 ? '#38BDF8' : '#F59E0B';
  ctx.fillStyle = trimColor;
  ctx.fillRect(-8.5, 3, 17, 2.4);
  ctx.beginPath();
  ctx.arc(-9.5, -2, 4.2, 0, Math.PI * 2);
  ctx.arc(9.5, -2, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Detailed hooded head with directional facing eyes/visor
  const headGrad = ctx.createRadialGradient(-2.5, -14.5, 1.5, 0, -12.5, 9.5);
  headGrad.addColorStop(0, color);
  headGrad.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#121018';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -12.5, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const lookX = Math.cos(facing) * 2.8;
  const lookY = Math.sin(facing) * 1.8;
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(lookX, -11.5 + lookY * 0.6, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(lookX - 3, -12.4 + lookY * 0.6, 1.9, 2.1);
  ctx.fillRect(lookX + 1.1, -12.4 + lookY * 0.6, 1.9, 2.1);

  // Equipped weapon / tool held in articulated hand with wide animated swing!
  const shouldDrawDefaultSword = !item && isSwinging;
  if (
    shouldDrawDefaultSword ||
    (item && (item.toolKind || item.category === 'block' || item.category === 'station'))
  ) {
    // Eased sweep from -1.25 rad to +1.35 rad across the facing direction
    const eased = 1 - Math.pow(1 - swingProgress, 2.4);
    const swingAngle = isSwinging ? -1.25 + eased * 2.55 : 0.42 + Math.sin(walkPhase * 0.5) * 0.08;

    ctx.save();
    ctx.rotate(facing + swingAngle);

    if (shouldDrawDefaultSword || item?.toolKind === 'sword') {
      const bladeBase = item?.color ?? '#38BDF8';
      const bladeEdge = item?.accentColor ?? '#E0F2FE';
      // Pommel & leather grip
      ctx.fillStyle = '#78350F';
      ctx.fillRect(8, -2, 6, 4);
      // Gold crossguard
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(13.5, -5.5, 3.2, 11, 1);
      ctx.fill();
      // Gleaming tapered 3D blade
      const bladeGrad = ctx.createLinearGradient(16, -3.5, 36, 3.5);
      bladeGrad.addColorStop(0, '#FFFFFF');
      bladeGrad.addColorStop(0.45, bladeEdge);
      bladeGrad.addColorStop(1, bladeBase);
      ctx.fillStyle = bladeGrad;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(16.5, -2.8);
      ctx.lineTo(31, -2.2);
      ctx.lineTo(37, 0);
      ctx.lineTo(31, 2.2);
      ctx.lineTo(16.5, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center blade highlight glint
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(18, -0.7, 13, 1.4);
    } else if (item?.toolKind === 'pickaxe' || item?.toolKind === 'axe') {
      ctx.fillStyle = '#7A4C2B';
      ctx.fillRect(9, -1.8, 15, 3.6);
      const headGrad = ctx.createLinearGradient(20, -9, 27, 9);
      headGrad.addColorStop(0, item.accentColor || '#E2E8F0');
      headGrad.addColorStop(1, item.color);
      ctx.fillStyle = headGrad;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.3;
      if (item.toolKind === 'pickaxe') {
        ctx.beginPath();
        ctx.moveTo(21, -10);
        ctx.quadraticCurveTo(28, 0, 21, 10);
        ctx.lineTo(18, 7);
        ctx.quadraticCurveTo(22.5, 0, 18, -7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(19, -8.5, 7, 11, 2.5);
        ctx.fill();
        ctx.stroke();
      }
    } else if (item?.toolKind === 'bow') {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(13, 0, 9.5, -1.15, 1.15);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(13 + Math.cos(-1.15) * 9.5, Math.sin(-1.15) * 9.5);
      ctx.lineTo(13 + Math.cos(1.15) * 9.5, Math.sin(1.15) * 9.5);
      ctx.stroke();
    } else if (item) {
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#111316';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(11, -4.5, 9, 9, 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  if (isRemote && name) {
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", "Tajawal", sans-serif';
    const w = ctx.measureText(name).width + 16;
    ctx.fillStyle = 'rgba(15, 15, 35, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 42, w, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDF6E3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x, y - 32);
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

  const sunAngle = (world.env.timeOfDay - 0.25) * Math.PI * 2;
  const sunOffsetX = Math.cos(sunAngle) * 0.9;
  const sunOffsetY = 0.55 + Math.sin(sunAngle) * 0.3;

  // 2b. Enterable cottage interiors (floor + walls rendered UNDER dropped items, furniture & players)
  const visibleCottages: WorldObject[] = [];
  for (let i = 0; i < dim.objects.length; i++) {
    const o = dim.objects[i];
    if (
      o.x < camera.x - halfW - 140 ||
      o.x > camera.x + halfW + 140 ||
      o.y < camera.y - halfH - 140 ||
      o.y > camera.y + halfH + 140
    ) {
      continue;
    }
    const def = getElementDef(o.elementId, world.customElements);
    if (def?.visual === 'cottage') {
      visibleCottages.push(o);
      drawCottageInterior(ctx, o, world, sunOffsetX, sunOffsetY);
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
    const def = getElementDef(o.elementId, world.customElements);
    if (def?.visual === 'cottage') continue;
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

  // 4b. Enterable cottage roofs (cut away smoothly when player enters or hovers inside!)
  for (let i = 0; i < visibleCottages.length; i++) {
    const c = visibleCottages[i];
    const inside =
      isInsideCottage(c, localPlayer.x, localPlayer.y) ||
      isInsideCottage(c, localPlayer.hoverWx, localPlayer.hoverWy);
    drawCottageRoof(ctx, c, world, timeSec, inside);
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
  // Subtle cinematic edge vignette for 2.5D depth
  const vig = ctx.createRadialGradient(
    viewportW / 2,
    viewportH / 2,
    viewportW * 0.32,
    viewportW / 2,
    viewportH / 2,
    viewportW * 0.74,
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(7, 9, 19, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewportW, viewportH);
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
