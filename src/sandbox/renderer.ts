import type { FloaterPool, ParticlePool } from '../game/particles';
import {
  drawCreatureSpeechBubble,
  drawExplorerAvatar,
  drawHostileEntity,
  drawLivingCreature,
} from './creatureRenderer';
import { getElementDef, TERRAIN_COLORS } from './elements';
import { getFoodSpriteKey, getSprite, type SpriteKey } from './spriteAtlas';
import { DIMENSION_META, SURVIVAL_ITEMS } from './survivalData';
import { drawDriftingCloudShadows, drawRichTile } from './terrainRenderer';
import {
  TILE_SIZE,
  type DimensionId,
  type DroppedItem,
  type HostileProjectile,
  type MiningProgress,
  type RemotePlayer,
  type SandboxToolMode,
  type WorldData,
  type WorldObject,
} from './types';
import { getDimensionData } from './worldGen';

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
  eatAnimTimer?: number;
  eatItemId?: string | null;
}

export function computeNightFactor(timeOfDay: number): number {
  const distNoon = Math.abs(timeOfDay - 0.5) * 2;
  return Math.max(0, Math.min(1, (distNoon - 0.36) / 0.58));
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

/**
 * Draws progressive 4-stage branching fracture cracks directly onto an object being broken/mined.
 */
function drawProgressiveFractureCracks(
  ctx: CanvasRenderingContext2D,
  progress: number,
  hitPulse: number,
  radius: number,
): void {
  const stage = progress < 0.25 ? 1 : progress < 0.5 ? 2 : progress < 0.78 ? 3 : 4;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Bold, unmistakably readable fracture web starting immediately from Stage 1
  const drawCrackNetwork = (strokeStyle: string, widthMul: number, ox: number, oy: number) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = (2.4 + stage * 0.52) * widthMul;
    ctx.beginPath();
    // Stage 1: prominent forked fracture right across the struck object
    ctx.moveTo(ox - radius * 0.28, oy - radius * 0.34);
    ctx.lineTo(ox + radius * 0.06, oy - radius * 0.04);
    ctx.lineTo(ox - radius * 0.14, oy + radius * 0.32);
    ctx.moveTo(ox + radius * 0.06, oy - radius * 0.04);
    ctx.lineTo(ox + radius * 0.36, oy - radius * 0.16);
    if (stage >= 2) {
      // Stage 2: wider diagonal branches
      ctx.moveTo(ox + radius * 0.36, oy - radius * 0.16);
      ctx.lineTo(ox + radius * 0.62, oy - radius * 0.04);
      ctx.moveTo(ox - radius * 0.14, oy + radius * 0.32);
      ctx.lineTo(ox - radius * 0.52, oy + radius * 0.38);
      ctx.moveTo(ox + radius * 0.06, oy - radius * 0.04);
      ctx.lineTo(ox + radius * 0.28, oy + radius * 0.36);
    }
    if (stage >= 3) {
      // Stage 3: deep spiderweb splits
      ctx.moveTo(ox - radius * 0.28, oy - radius * 0.34);
      ctx.lineTo(ox - radius * 0.56, oy - radius * 0.44);
      ctx.moveTo(ox + radius * 0.28, oy + radius * 0.36);
      ctx.lineTo(ox + radius * 0.56, oy + radius * 0.46);
    }
    if (stage >= 4) {
      // Stage 4: imminent shatter fissures
      ctx.moveTo(ox - radius * 0.52, oy + radius * 0.38);
      ctx.lineTo(ox - radius * 0.68, oy + radius * 0.04);
      ctx.moveTo(ox + radius * 0.36, oy - radius * 0.16);
      ctx.lineTo(ox + radius * 0.32, oy - radius * 0.6);
      ctx.moveTo(ox - radius * 0.14, oy + radius * 0.32);
      ctx.lineTo(ox + radius * 0.06, oy + radius * 0.62);
    }
    ctx.stroke();
  };

  // Bright warm chipped rim + deep dark fracture shadow
  drawCrackNetwork('rgba(254, 243, 199, 0.72)', 1.45, 1.1, 1.1);
  drawCrackNetwork('rgba(8, 10, 14, 0.95)', 1.0, 0, 0);

  // Impact flash star & shock ring at peak strike pulse
  if (hitPulse > 0.12) {
    ctx.strokeStyle = `rgba(254, 240, 138, ${(hitPulse * 0.85).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.38 + (1 - hitPulse) * 0.55), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWorldObject(
  ctx: CanvasRenderingContext2D,
  obj: WorldObject,
  world: WorldData,
  timeSec: number,
  sunOffsetX: number,
  sunOffsetY: number,
  miningProgress: MiningProgress | null,
): void {
  const def = getElementDef(obj.elementId, world.customElements);
  const visual = def?.visual ?? 'rock';
  const color = def?.color ?? '#94A3B8';
  const accent = def?.accentColor ?? '#FDE68A';
  const s = obj.scale;
  const isMined = Boolean(miningProgress && miningProgress.targetId === obj.id);
  const hitPulse = isMined ? miningProgress?.hitPulse ?? 0 : 0;
  const strikeAngle = isMined ? miningProgress?.strikeAngle ?? 0 : 0;

  ctx.save();
  // Directional recoil kick + elastic squash/stretch wobble on every mining strike!
  const kickX = isMined ? Math.cos(strikeAngle) * hitPulse * 4.5 : 0;
  const kickY = isMined ? Math.sin(strikeAngle) * hitPulse * 3.2 : 0;
  const wobbleRot = isMined ? Math.sin(hitPulse * Math.PI * 3) * 0.11 * hitPulse : 0;
  const sx = s * (1 + hitPulse * 0.08);
  const sy = s * (1 - hitPulse * 0.07);
  ctx.translate(obj.x + kickX, obj.y + kickY);
  ctx.rotate(wobbleRot);
  ctx.scale(sx, sy);

  // Soft sun-angled contact shadow
  ctx.fillStyle = 'rgba(8, 12, 10, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sunOffsetX * 5.2, sunOffsetY * 4.2 + 9, 19, 10.5, 0, 0, Math.PI * 2);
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
      const isWood = obj.elementId === 'wood_wall';
      if (isWood) {
        // 2.5D vertical timber palisade logs with rope binding & beveled log tops
        for (let lx = -15; lx <= 15; lx += 10) {
          const logG = ctx.createLinearGradient(lx - 5, -18, lx + 5, 16);
          logG.addColorStop(0, '#B07443');
          logG.addColorStop(0.55, color);
          logG.addColorStop(1, '#4A2B15');
          ctx.fillStyle = logG;
          ctx.strokeStyle = '#1C110A';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(lx - 5, -18, 10, 34, 3);
          ctx.fill();
          ctx.stroke();
          // Beveled cut log end on top
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.ellipse(lx, -16, 4.4, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Horizontal wooden crossbeam & iron bolts
        ctx.fillStyle = '#5C381F';
        ctx.strokeStyle = '#1C110A';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-19, -5, 38, 6);
        ctx.strokeRect(-19, -5, 38, 6);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(-14, -3, 2.5, 2.5);
        ctx.fillRect(11.5, -3, 2.5, 2.5);
      } else {
        // Heavy carved fortress stone wall with battlements & mortar depth
        const stG = ctx.createLinearGradient(-19, -18, 19, 16);
        stG.addColorStop(0, '#94A3B8');
        stG.addColorStop(0.5, color);
        stG.addColorStop(1, '#334155');
        ctx.fillStyle = stG;
        ctx.strokeStyle = '#141920';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-19, -18, 38, 34, 3);
        ctx.fill();
        ctx.stroke();
        // Top beveled stone parapet & crenellations
        ctx.fillStyle = accent;
        ctx.fillRect(-18, -17, 36, 7);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
        ctx.fillRect(-18, -9, 36, 2);
        ctx.fillRect(-18, 2, 36, 2);
        ctx.fillRect(-2, -9, 2, 11);
        ctx.fillRect(-10, 2, 2, 13);
        ctx.fillRect(8, 2, 2, 13);
      }
      break;
    }
    case 'torch': {
      if (obj.lit) {
        const flick = 0.88 + Math.sin(timeSec * 14 + obj.x) * 0.12;
        const glow = ctx.createRadialGradient(0, -10, 2, 0, -10, 34 * flick);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.44)');
        glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.16)');
        glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -10, 34 * flick, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6E4224';
      ctx.strokeStyle = '#1A1410';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-3.2, -6, 6.4, 18, 2);
      ctx.fill();
      ctx.stroke();
      // Iron torch collar
      ctx.fillStyle = '#334155';
      ctx.fillRect(-4.5, -7, 9, 3.5);
      if (obj.lit) {
        const flick = Math.sin(timeSec * 14 + obj.x) * 2.2;
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(0, -21 - flick * 0.6);
        ctx.quadraticCurveTo(7.5, -11, 0, -6);
        ctx.quadraticCurveTo(-7.5, -11, 0, -21 - flick * 0.6);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(0, -16 - flick * 0.4);
        ctx.quadraticCurveTo(4, -10, 0, -7);
        ctx.quadraticCurveTo(-4, -10, 0, -16 - flick * 0.4);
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
      // Handcrafted HD-2D oak tree: gnarled bark trunk, roots, dark outline & layered leafy tufts (no shiny plastic balls!)
      const trunkGrad = ctx.createLinearGradient(-8, 0, 9, 0);
      trunkGrad.addColorStop(0, '#8D552E');
      trunkGrad.addColorStop(0.55, '#62381D');
      trunkGrad.addColorStop(1, '#311B0C');
      ctx.fillStyle = trunkGrad;
      ctx.strokeStyle = '#1B110A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-10, 12);
      ctx.quadraticCurveTo(-5.5, 4, -5, -10);
      ctx.lineTo(5.5, -10);
      ctx.quadraticCurveTo(5.5, 4, 10.5, 12);
      ctx.quadraticCurveTo(3, 9.5, 0, 12);
      ctx.quadraticCurveTo(-3, 9.5, -10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bark grain ridges
      ctx.strokeStyle = 'rgba(30, 14, 6, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2, -6);
      ctx.lineTo(-2.5, 8);
      ctx.moveTo(2.5, -4);
      ctx.lineTo(3.5, 7);
      ctx.stroke();

      const sw = sway * 0.72;
      // 1. Crisp dark outer foliage silhouette for grounded HD-2D readability
      const outerTufts = [
        [-15, -12, 13.5],
        [15, -11, 13],
        [-10, -24, 13.5],
        [10, -23, 13],
        [0, -30, 14.5],
        [0, -14, 16.5],
      ];
      ctx.fillStyle = '#12291C';
      ctx.beginPath();
      for (const [ox, oy, r] of outerTufts) {
        ctx.moveTo(ox + sw + r + 2, oy);
        ctx.arc(ox + sw, oy, r + 2, 0, Math.PI * 2);
      }
      ctx.fill();

      // 2. Deep under-canopy shade layer
      ctx.fillStyle = '#1E4A2F';
      ctx.beginPath();
      for (const [ox, oy, r] of outerTufts) {
        ctx.moveTo(ox + sw + r, oy);
        ctx.arc(ox + sw, oy, r, 0, Math.PI * 2);
      }
      ctx.fill();

      // 3. Rich mid-tone leafy clusters
      const midTufts = [
        [-13, -15, 10.5],
        [13, -14, 10],
        [-8, -25, 11.2],
        [9, -24, 10.5],
        [0, -30, 12],
        [-1, -18, 12.5],
      ];
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [ox, oy, r] of midTufts) {
        ctx.moveTo(ox + sw + r, oy);
        ctx.arc(ox + sw, oy, r, 0, Math.PI * 2);
      }
      ctx.fill();

      // 4. Sunlit top-left leaf highlight tufts & dappled leaf flecks
      const hiTufts = [
        [-10, -26, 6.2],
        [-2, -33, 7.2],
        [6, -27, 5.5],
        [-12, -17, 5.0],
        [1, -21, 5.8],
      ];
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (const [ox, oy, r] of hiTufts) {
        ctx.moveTo(ox + sw + r, oy);
        ctx.arc(ox + sw, oy, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'palm': {
      // Segmented curved desert palm trunk + coconuts + 7 arching feathered fronds
      ctx.strokeStyle = '#3B2312';
      ctx.lineWidth = 8.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.quadraticCurveTo(6, 1, sway * 0.65, -13);
      ctx.stroke();
      ctx.strokeStyle = '#9A673D';
      ctx.lineWidth = 5.4;
      ctx.stroke();
      // Bark segment rings
      ctx.strokeStyle = '#5E3B1E';
      ctx.lineWidth = 1.4;
      for (let t = 0.15; t <= 0.85; t += 0.2) {
        const px = 3 * t + sway * 0.5 * t;
        const py = 12 - 25 * t;
        ctx.beginPath();
        ctx.moveTo(px - 3, py);
        ctx.lineTo(px + 3, py + 1);
        ctx.stroke();
      }
      const crownX = sway * 0.65;
      const crownY = -14;
      // Clustered coconuts beneath fronds
      ctx.fillStyle = '#5C381C';
      ctx.strokeStyle = '#24140A';
      ctx.lineWidth = 1.1;
      for (const [cx, cy] of [[-3.5, 3], [3.5, 3], [0, 5]]) {
        ctx.beginPath();
        ctx.arc(crownX + cx, crownY + cy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // 7 arching feathered palm fronds
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2 + sway * 0.04;
        const tipX = crownX + Math.cos(a) * 23;
        const tipY = crownY + Math.sin(a) * 19 + 4;
        const midX = crownX + Math.cos(a) * 12;
        const midY = crownY + Math.sin(a) * 9 - 4;
        ctx.fillStyle = i % 2 === 0 ? color : '#3E8438';
        ctx.strokeStyle = '#183619';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(midX - Math.sin(a) * 5.5, midY + Math.cos(a) * 5.5, tipX, tipY);
        ctx.quadraticCurveTo(midX + Math.sin(a) * 4.5, midY - Math.cos(a) * 4.5, crownX, crownY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Bright sunlit midrib
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(midX, midY, tipX, tipY);
        ctx.stroke();
      }
      break;
    }
    case 'pine': {
      // Multi-tiered serrated evergreen pine with crisp outline & frost/needle highlights
      const trunkGrad = ctx.createLinearGradient(-5, 0, 5, 0);
      trunkGrad.addColorStop(0, '#7C4927');
      trunkGrad.addColorStop(1, '#311A0B');
      ctx.fillStyle = trunkGrad;
      ctx.strokeStyle = '#1B110A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-4.5, 2, 9, 12, 2);
      ctx.fill();
      ctx.stroke();

      const tiers = [
        { y: 2, w: 20, h: 17, fill: '#1C4B3E', hi: '#2E6F5B' },
        { y: -9, w: 16.5, h: 16, fill: color, hi: '#468C74' },
        { y: -19, w: 12, h: 15, fill: '#2D6E5C', hi: accent },
      ];
      for (let i = 0; i < tiers.length; i += 1) {
        const l = tiers[i];
        const ox = sway * (0.25 + i * 0.18);
        ctx.fillStyle = l.fill;
        ctx.strokeStyle = '#102620';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(ox, l.y - l.h);
        ctx.lineTo(ox + l.w * 0.65, l.y - l.h * 0.25);
        ctx.lineTo(ox + l.w, l.y + 4);
        ctx.lineTo(ox + l.w * 0.45, l.y + 6);
        ctx.lineTo(ox, l.y + 4);
        ctx.lineTo(ox - l.w * 0.45, l.y + 6);
        ctx.lineTo(ox - l.w, l.y + 4);
        ctx.lineTo(ox - l.w * 0.65, l.y - l.h * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sunlit left bough highlight / snow cap
        ctx.fillStyle = l.hi;
        ctx.globalAlpha = i === 2 ? 0.8 : 0.42;
        ctx.beginPath();
        ctx.moveTo(ox, l.y - l.h + 1.5);
        ctx.lineTo(ox - l.w * 0.65, l.y + 2);
        ctx.lineTo(ox - l.w * 0.1, l.y + 1);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'world_tree': {
      // Monumental ancient rune-trunk tree with glowing emerald canopy & floating starlight
      const trunkG = ctx.createLinearGradient(-12, 0, 12, 0);
      trunkG.addColorStop(0, '#78482B');
      trunkG.addColorStop(0.5, '#52301C');
      trunkG.addColorStop(1, '#29160B');
      ctx.fillStyle = trunkG;
      ctx.strokeStyle = '#160C06';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-16, 20);
      ctx.quadraticCurveTo(-9, 6, -9, -10);
      ctx.lineTo(9, -10);
      ctx.quadraticCurveTo(9, 6, 16, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing golden rune sap line
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(-2, 4);
      ctx.lineTo(2, -4);
      ctx.stroke();
      const sw = sway * 0.55;
      ctx.fillStyle = '#0D3B28';
      ctx.strokeStyle = '#082218';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sw, -16, 33, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sw - 10, -20, 22, 0, Math.PI * 2);
      ctx.arc(sw + 13, -14, 19, 0, Math.PI * 2);
      ctx.arc(sw, -28, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      for (let i = 0; i < 6; i++) {
        const a = timeSec * 0.7 + (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sw + Math.cos(a) * 20, -18 + Math.sin(a) * 14, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'flower': {
      // Botanical wildflower cluster with stems, leaves & layered blossoms
      const fsw = sway * 0.45;
      const blooms = [
        { ox: -5, oy: -4, sc: 0.9 },
        { ox: 6, oy: -2, sc: 0.82 },
        { ox: 0, oy: -10, sc: 1.05 },
      ];
      // Leaves at base
      ctx.fillStyle = '#2F855A';
      ctx.strokeStyle = '#143D28';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(-5, 4, 6, 3, -0.4, 0, Math.PI * 2);
      ctx.ellipse(5, 4, 6, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const b of blooms) {
        ctx.strokeStyle = '#2F855A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(b.ox * 0.4, 5);
        ctx.quadraticCurveTo(b.ox * 0.7, 0, b.ox + fsw, b.oy);
        ctx.stroke();
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2 + obj.variant;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(b.ox + fsw + Math.cos(a) * 4.5 * b.sc, b.oy + Math.sin(a) * 4.5 * b.sc, 3.0 * b.sc, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(b.ox + fsw, b.oy, 2.5 * b.sc, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mushroom': {
      // Handcrafted bioluminescent woodland mushroom cluster
      const caps = [
        { ox: -6, oy: 2, s: 0.65 },
        { ox: 2, oy: -1, s: 1.05 },
      ];
      for (const cap of caps) {
        ctx.save();
        ctx.translate(cap.ox, cap.oy);
        ctx.scale(cap.s, cap.s);
        // Curved stalk
        ctx.fillStyle = '#EDE9FE';
        ctx.strokeStyle = '#2E1065';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-3.5, -1, 7, 10, 2.5);
        ctx.fill();
        ctx.stroke();
        // Gill underside
        ctx.fillStyle = '#DDD6FE';
        ctx.beginPath();
        ctx.ellipse(0, -1, 10, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Spotted domed cap
        const capG = ctx.createRadialGradient(-3, -6, 1, 0, -3, 12);
        capG.addColorStop(0, accent);
        capG.addColorStop(0.5, color);
        capG.addColorStop(1, '#4C1D95');
        ctx.fillStyle = capG;
        ctx.beginPath();
        ctx.ellipse(0, -2, 11.5, 8.2, 0, Math.PI, Math.PI * 2);
        ctx.quadraticCurveTo(0, 1.5, -11.5, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FAF5FF';
        ctx.beginPath();
        ctx.arc(-4.5, -5.5, 2.1, 0, Math.PI * 2);
        ctx.arc(3.5, -6.2, 1.8, 0, Math.PI * 2);
        ctx.arc(0, -8, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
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
      // Warm ground firelight spill
      if (obj.lit) {
        const fl = 0.88 + Math.sin(timeSec * 11 + obj.x) * 0.12;
        const spill = ctx.createRadialGradient(0, 2, 4, 0, 2, 46 * fl);
        spill.addColorStop(0, 'rgba(251, 146, 60, 0.36)');
        spill.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.ellipse(0, 2, 46 * fl, 30 * fl, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Ash pit + river stone ring
      ctx.fillStyle = '#29221E';
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#78716C' : '#57534E';
        ctx.strokeStyle = '#1C1917';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 13, Math.sin(a) * 8.5 + 2, 4.4, 3.4, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Crisscrossed charred oak logs
      ctx.strokeStyle = '#1C1008';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, 5);
      ctx.lineTo(9, -2);
      ctx.moveTo(-9, -2);
      ctx.lineTo(9, 5);
      ctx.stroke();
      ctx.strokeStyle = '#6E4224';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      if (obj.lit) {
        const flick = Math.sin(timeSec * 12 + obj.x) * 2.8;
        const flick2 = Math.cos(timeSec * 16 + obj.y) * 2.0;
        // Outer deep orange flame
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(flick2 * 0.4, -20 - flick);
        ctx.quadraticCurveTo(11, -5, 4, 4);
        ctx.lineTo(-4, 4);
        ctx.quadraticCurveTo(-11, -5, flick2 * 0.4, -20 - flick);
        ctx.fill();
        // Mid golden flame
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-flick2 * 0.3, -15 - flick * 0.7);
        ctx.quadraticCurveTo(7.5, -4, 2.5, 3);
        ctx.lineTo(-2.5, 3);
        ctx.quadraticCurveTo(-7.5, -4, -flick2 * 0.3, -15 - flick * 0.7);
        ctx.fill();
        // White-hot core
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(0, -9 - flick * 0.4);
        ctx.quadraticCurveTo(4, -2, 0, 3);
        ctx.quadraticCurveTo(-4, -2, 0, -9 - flick * 0.4);
        ctx.fill();
      }
      break;
    }
    case 'lantern': {
      // Ornate wrought-iron lamp post & glowing brass oasis lantern
      if (obj.lit) {
        const fl = 0.92 + Math.sin(timeSec * 7 + obj.x) * 0.08;
        const lg = ctx.createRadialGradient(0, -14, 2, 0, -14, 38 * fl);
        lg.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
        lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(0, -14, 38 * fl, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#0F0D0C';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-3, -6, 6, 18);
      ctx.strokeRect(-3, -6, 6, 18);
      ctx.fillRect(-7, 9, 14, 4);
      // Brass glass housing
      ctx.fillStyle = '#B88940';
      ctx.beginPath();
      ctx.roundRect(-8, -19, 16, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = obj.lit ? '#FEF9C3' : '#475569';
      ctx.fillRect(-5, -16, 10, 8.5);
      // Pointed lantern cap
      ctx.fillStyle = '#92672A';
      ctx.beginPath();
      ctx.moveTo(-10, -19);
      ctx.lineTo(0, -26);
      ctx.lineTo(10, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cottage': {
      // Rendered in 2 dedicated passes (interior floor beneath players + cutaway roof above)
      break;
    }
    case 'windmill': {
      // Handcrafted 2.5D medieval stone & timber windmill with lattice cloth sails
      const towerG = ctx.createLinearGradient(-16, -24, 16, 16);
      towerG.addColorStop(0, '#EFE6D5');
      towerG.addColorStop(0.6, '#D6C6AA');
      towerG.addColorStop(1, '#9E8B6E');
      ctx.fillStyle = towerG;
      ctx.strokeStyle = '#2B2017';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-17, 16);
      ctx.lineTo(-11, -22);
      ctx.lineTo(11, -22);
      ctx.lineTo(17, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Stone foundation & arched wooden door
      ctx.fillStyle = '#78716C';
      ctx.fillRect(-17, 8, 34, 8);
      ctx.fillStyle = '#5C381F';
      ctx.beginPath();
      ctx.arc(0, 9, 5.5, Math.PI, 0);
      ctx.lineTo(5.5, 16);
      ctx.lineTo(-5.5, 16);
      ctx.closePath();
      ctx.fill();
      // Warm attic window
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#3B2516';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.5, -10, 7, 7);
      ctx.strokeRect(-3.5, -10, 7, 7);
      // Shingled wooden roof cap
      ctx.fillStyle = '#9A4A24';
      ctx.strokeStyle = '#2B160B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -22, 12.5, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rotating lattice-cloth windmill sails
      ctx.save();
      ctx.translate(0, -19);
      ctx.rotate(timeSec * 1.15 + obj.variant);
      for (let i = 0; i < 4; i += 1) {
        ctx.rotate(Math.PI / 2);
        // Wooden spar
        ctx.fillStyle = '#5C381F';
        ctx.fillRect(0, -1.6, 28, 3.2);
        // Woven cloth sail with lattice bars
        ctx.fillStyle = '#FAF3E3';
        ctx.strokeStyle = '#6B4423';
        ctx.lineWidth = 1.4;
        ctx.fillRect(6, -2, 21, 8.5);
        ctx.strokeRect(6, -2, 21, 8.5);
        ctx.beginPath();
        ctx.moveTo(13, -2);
        ctx.lineTo(13, 6.5);
        ctx.moveTo(20, -2);
        ctx.lineTo(20, 6.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#3B2314';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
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
      // Detailed 2.5D carved stone village well / courtyard fountain (replaces flat blue concentric rings!)
      const isWell = visual === 'well';
      // Lower curved masonry base
      const baseG = ctx.createLinearGradient(-20, -10, 20, 14);
      baseG.addColorStop(0, '#CBD5E1');
      baseG.addColorStop(0.55, '#94A3B8');
      baseG.addColorStop(1, '#475569');
      ctx.fillStyle = baseG;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 19, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top rim stones
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(0, -2, 18.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Masonry joint lines around stone rim
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13, -2 + Math.sin(a) * 7.5);
        ctx.lineTo(Math.cos(a) * 18.5, -2 + Math.sin(a) * 11.5);
        ctx.stroke();
      }

      // Shaded turquoise spring water basin
      const watG = ctx.createRadialGradient(-2, -3, 2, 0, -2, 14);
      watG.addColorStop(0, '#38BDF8');
      watG.addColorStop(0.65, '#0284C7');
      watG.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = watG;
      ctx.beginPath();
      ctx.ellipse(0, -2, 13.2, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated water ripple
      const rip = ((timeSec * 12) % 10) + 2;
      ctx.strokeStyle = `rgba(224, 242, 254, ${(0.78 * (1 - (rip - 2) / 10)).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -2, rip, rip * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (isWell) {
        // Timber posts & miniature pitched shingle roof over village well!
        ctx.fillStyle = '#6E4224';
        ctx.strokeStyle = '#24140A';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-15, -24, 4, 22);
        ctx.strokeRect(-15, -24, 4, 22);
        ctx.fillRect(11, -24, 4, 22);
        ctx.strokeRect(11, -24, 4, 22);
        // Rope & winch axle
        ctx.fillStyle = '#B08968';
        ctx.fillRect(-13, -15, 26, 3);
        ctx.strokeStyle = '#E7D8C3';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, -3);
        ctx.stroke();
        // Mini timber roof
        ctx.fillStyle = '#A85527';
        ctx.strokeStyle = '#2B160B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-20, -21);
        ctx.lineTo(0, -35);
        ctx.lineTo(20, -21);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Central stone fountain spout with animated sparkling water jets!
        ctx.fillStyle = '#CBD5E1';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-4, -18, 8, 17, 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 2;
        const arcPulse = Math.sin(timeSec * 8) * 1.6;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, -17);
          ctx.quadraticCurveTo(side * 8, -23 - arcPulse, side * 10, -4);
          ctx.stroke();
        }
      }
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
      // Faceted 2.5D granite crag boulder with crisp crevices & moss cap
      const rGrad = ctx.createLinearGradient(-15, -14, 15, 12);
      rGrad.addColorStop(0, accent);
      rGrad.addColorStop(0.45, color);
      rGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = rGrad;
      ctx.strokeStyle = '#141920';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-16, 7);
      ctx.lineTo(-11, -10);
      ctx.lineTo(3, -15);
      ctx.lineTo(16, -2);
      ctx.lineTo(13, 10);
      ctx.lineTo(-6, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(-10, -9);
      ctx.lineTo(3, -14);
      ctx.lineTo(7, -3);
      ctx.lineTo(-5, -1);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  // Render realistic 4-stage branching fracture cracks directly onto the struck object!
  if (isMined && miningProgress) {
    const crackR = visual === 'tree' || visual === 'pine' || visual === 'world_tree' ? 24 : 18;
    ctx.translate(0, visual === 'tree' || visual === 'pine' ? -18 : -4);
    drawProgressiveFractureCracks(ctx, miningProgress.progress, hitPulse, crackR);
  }

  ctx.restore();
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

  const night = dimension === 'overworld' ? computeNightFactor(world.env.timeOfDay) : 0;

  // 1. Visible rich terrain tiles + organic shoreline & biome transitions
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const t = dim.terrain[ty * dim.width + tx];
      drawRichTile(ctx, dim, tx, ty, t, timeSec);
    }
  }

  // 1b. Soft drifting sunlit cloud shadows across Overworld
  drawDriftingCloudShadows(ctx, dimension, camera.x, camera.y, halfW, halfH, timeSec, night);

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
      draw: () =>
        drawWorldObject(ctx, o, world, timeSec, sunOffsetX, sunOffsetY, localPlayer.miningProgress),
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
      draw: () => drawLivingCreature(ctx, c, world, timeSec),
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
      draw: () => drawHostileEntity(ctx, h, timeSec),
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
        timeSec,
        localPlayer.eatAnimTimer ?? 0,
        localPlayer.eatItemId ?? null,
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
          timeSec,
          0,
          null,
          rp.hp !== undefined && rp.maxHp ? rp.hp / rp.maxHp : undefined,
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

  // 4c. NPC Speech Bubbles (always rendered above trees & roofs for 100% legibility!)
  for (let i = 0; i < dim.creatures.length; i++) {
    const c = dim.creatures[i];
    if (!c.speechText || !c.speechTimer || c.speechTimer <= 0) continue;
    if (
      c.x < camera.x - halfW - 140 ||
      c.x > camera.x + halfW + 140 ||
      c.y < camera.y - halfH - 120 ||
      c.y > camera.y + halfH + 120
    ) {
      continue;
    }
    drawCreatureSpeechBubble(ctx, c);
  }

  // 5. Projectiles (Hunter Bow arrows & hostile fire/energy bolts)
  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(Math.atan2(pr.vy, pr.vx));
    if (pr.fromPlayer) {
      ctx.fillStyle = '#7A4C2B';
      ctx.fillRect(-10, -1.5, 17, 3);
      // Fletching feathers
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-14, -4);
      ctx.lineTo(-7, -1.5);
      ctx.moveTo(-10, 0);
      ctx.lineTo(-14, 4);
      ctx.lineTo(-7, 1.5);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(4, -4);
      ctx.lineTo(4, 4);
      ctx.closePath();
      ctx.fill();
    } else {
      const orbG = ctx.createRadialGradient(0, 0, 1, 0, 0, pr.radius * 2);
      orbG.addColorStop(0, '#FFFFFF');
      orbG.addColorStop(0.5, pr.color);
      orbG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 2, 0, Math.PI * 2);
      ctx.fill();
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

  // 6. Active Tool / Survival Placement Reticle & Crisp Mining Progress Pill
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

  // Sleek Mining Progress Bar + Target Name Badge positioned cleanly above fracture cracks
  if (localPlayer.miningProgress) {
    const mp = localPlayer.miningProgress;
    const pct = Math.max(0, Math.min(1, mp.progress));
    const bw = 64;
    const bx = mp.x - bw / 2;
    const by = mp.y - 58;
    ctx.save();
    // Subtle pulsing selection ring at base of mined object
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.62)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(mp.x, mp.y + 8, 22, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label pill
    ctx.font = '700 11px "Plus Jakarta Sans", "Tajawal", sans-serif';
    const labelW = Math.max(bw + 10, ctx.measureText(mp.label).width + 16);
    ctx.fillStyle = 'rgba(13, 18, 16, 0.92)';
    ctx.strokeStyle = 'rgba(218, 178, 102, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mp.x - labelW / 2, by - 16, labelW, 27, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FBF6EA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mp.label, mp.x, by - 8);

    // Track + warm molten gold bar fill
    ctx.fillStyle = '#1E2723';
    ctx.beginPath();
    ctx.roundRect(bx, by + 1, bw, 6, 3);
    ctx.fill();
    const fillG = ctx.createLinearGradient(bx, by, bx + bw, by);
    fillG.addColorStop(0, '#F59E0B');
    fillG.addColorStop(1, '#FEF08A');
    ctx.fillStyle = fillG;
    if (pct > 0.02) {
      ctx.beginPath();
      ctx.roundRect(bx, by + 1, Math.max(4, bw * pct), 6, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Particles in world space (wood splinters, stone shards, leaves, sparks, shockwaves)
  for (let i = 0; i < particles.items.length; i++) {
    const p = particles.items[i];
    if (!p.active) continue;
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.shape === 'ring') {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 2.5), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'shard') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const sw = p.size * (0.65 + alpha * 0.55);
      const sh = sw * 0.58;
      ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
      ctx.strokeStyle = 'rgba(15, 18, 22, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
      ctx.restore();
    } else if (p.shape === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.05, p.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'spark') {
      const ang = Math.atan2(p.vy, p.vx);
      const len = Math.min(12, Math.max(3, Math.hypot(p.vx, p.vy) * 0.06));
      ctx.lineWidth = Math.max(1.2, p.size * 0.55 * alpha);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 8. Dynamic Lighting + Flickering Firelight & Handheld Torch Light
  const glowIntensity = dimension === 'overworld' ? night : Math.max(0.68, dimMeta.ambientAlpha * 1.85);

  if (glowIntensity > 0.04) {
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
      const baseRadius = def?.lightRadius;
      if (!baseRadius) continue;
      const flicker = 0.94 + Math.sin(timeSec * 8.5 + o.x * 0.07) * 0.06;
      const radius = baseRadius * flicker;
      const isCool = def?.affinity === 'arcane' || def?.affinity === 'water';
      const g = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, radius);
      g.addColorStop(
        0,
        isCool
          ? `rgba(125, 249, 255, ${(0.34 * glowIntensity).toFixed(3)})`
          : `rgba(255, 224, 150, ${(0.36 * glowIntensity).toFixed(3)})`,
      );
      g.addColorStop(
        0.5,
        isCool
          ? `rgba(56, 189, 248, ${(0.13 * glowIntensity).toFixed(3)})`
          : `rgba(245, 168, 70, ${(0.14 * glowIntensity).toFixed(3)})`,
      );
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player handheld torch / warm aura light in dark spaces
    const playerLightR =
      localPlayer.equippedItemId === 'torch' || localPlayer.equippedItemId === 'campfire'
        ? 215 * (0.95 + Math.sin(timeSec * 11) * 0.05)
        : 95;
    const pg = ctx.createRadialGradient(localPlayer.x, localPlayer.y, 4, localPlayer.x, localPlayer.y, playerLightR);
    pg.addColorStop(0, `rgba(255, 232, 168, ${(0.34 * glowIntensity).toFixed(3)})`);
    pg.addColorStop(0.55, `rgba(245, 158, 11, ${(0.12 * glowIntensity).toFixed(3)})`);
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(localPlayer.x, localPlayer.y, playerLightR, 0, Math.PI * 2);
    ctx.fill();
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
