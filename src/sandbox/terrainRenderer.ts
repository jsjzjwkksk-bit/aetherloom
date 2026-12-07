import { TERRAIN_COLORS } from './elements';
import {
  TILE_SIZE,
  type DimensionData,
  type DimensionId,
  type TerrainType,
} from './types';
import { getDimensionTerrainAt, isWaterTerrain } from './worldGen';

export function tileHash(tx: number, ty: number): number {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const TERRAIN_BLEND_PRIORITY: Record<TerrainType, number> = {
  deep_water: 0,
  shallow_water: 1,
  lava: 2,
  sand: 3,
  farm: 4,
  path: 5,
  cavern_floor: 6,
  stone: 7,
  obsidian: 8,
  hell_ash: 9,
  crystal_floor: 10,
  grass: 11,
  meadow: 12,
  forest: 13,
  snow: 14,
  aether_cloud: 15,
  bridge: 16,
};

const terrainPatternCache = new Map<string, CanvasPattern | null>();

function createRichTerrainPattern(
  ctx: CanvasRenderingContext2D,
  t: TerrainType,
  fill: string,
  detail: string,
  edge: string,
): CanvasPattern | null {
  const key = `v2:${t}:${fill}`;
  if (terrainPatternCache.has(key)) return terrainPatternCache.get(key) ?? null;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  // Base fill
  octx.fillStyle = fill;
  octx.fillRect(0, 0, size, size);

  // Painterly organic mottling patches (subtle multi-scale depth so tiles never look flat)
  const patches = t === 'shallow_water' || t === 'deep_water' ? 28 : 42;
  for (let i = 0; i < patches; i += 1) {
    const px = tileHash(i * 19 + 3, t.length * 13 + 7) * size;
    const py = tileHash(i * 31 + 11, t.length * 29 + 5) * size;
    const rx = 8 + tileHash(i * 43, 17) * 18;
    const ry = 6 + tileHash(i * 53, 23) * 14;
    const col = i % 3 === 0 ? detail : i % 3 === 1 ? edge : 'rgba(255,255,255,0.12)';
    const alpha = i % 3 === 2 ? 0.06 : 0.14;
    octx.fillStyle = col;
    octx.globalAlpha = alpha;
    // Wrap-safe tiled drawing across edges so 128x128 pattern is 100% seamless!
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (px + ox + rx < 0 || px + ox - rx > size || py + oy + ry < 0 || py + oy - ry > size) continue;
        octx.beginPath();
        octx.ellipse(px + ox, py + oy, rx, ry, tileHash(i, 7) * Math.PI, 0, Math.PI * 2);
        octx.fill();
      }
    }
  }

  // Terrain-specific fine realistic surface texture
  if (t === 'grass' || t === 'meadow' || t === 'forest') {
    const bladeCount = t === 'meadow' ? 120 : t === 'forest' ? 95 : 105;
    for (let i = 0; i < bladeCount; i += 1) {
      const bx = tileHash(i * 17 + 1, 91) * size;
      const by = tileHash(i * 23 + 9, 47) * size;
      const h = 3.2 + tileHash(i * 11, 13) * 3.8;
      const lean = (tileHash(i * 7, 29) - 0.5) * 2.6;
      octx.strokeStyle = i % 4 === 0 ? '#9FE07A' : i % 2 === 0 ? detail : edge;
      octx.globalAlpha = i % 4 === 0 ? 0.28 : 0.34;
      octx.lineWidth = 1.15;
      octx.beginPath();
      octx.moveTo(bx, by);
      octx.quadraticCurveTo(bx + lean * 0.5, by - h * 0.6, bx + lean, by - h);
      octx.stroke();
    }
    // Tiny clover / moss flecks
    for (let i = 0; i < 24; i += 1) {
      const fx = tileHash(i * 37, 101) * size;
      const fy = tileHash(i * 41, 107) * size;
      octx.fillStyle = t === 'forest' ? '#2B5330' : '#A7E87A';
      octx.globalAlpha = 0.22;
      octx.beginPath();
      octx.arc(fx, fy, 1.5, 0, Math.PI * 2);
      octx.fill();
    }
  } else if (t === 'sand') {
    // Wind-rippled desert sand bands & fine quartz sparkles
    octx.strokeStyle = edge;
    octx.globalAlpha = 0.22;
    octx.lineWidth = 1.6;
    for (let row = 8; row < size; row += 16) {
      octx.beginPath();
      octx.moveTo(0, row);
      for (let x = 0; x <= size; x += 16) {
        octx.lineTo(x, row + Math.sin((x / size) * Math.PI * 2 + row * 0.1) * 2.6);
      }
      octx.stroke();
    }
    for (let i = 0; i < 95; i += 1) {
      const sx = tileHash(i * 19, 31) * size;
      const sy = tileHash(i * 29, 37) * size;
      octx.fillStyle = i % 5 === 0 ? '#FFF7DB' : i % 2 === 0 ? detail : edge;
      octx.globalAlpha = i % 5 === 0 ? 0.35 : 0.24;
      octx.fillRect(sx, sy, 1.5, 1.5);
    }
  } else if (t === 'shallow_water' || t === 'deep_water') {
    // Gentle underwater caustic light-web ribbons
    octx.strokeStyle = t === 'shallow_water' ? '#BCEEFF' : '#4BA3C7';
    octx.globalAlpha = t === 'shallow_water' ? 0.18 : 0.14;
    octx.lineWidth = 1.8;
    for (let i = 0; i < 14; i += 1) {
      const cx = tileHash(i * 23, 61) * size;
      const cy = tileHash(i * 31, 67) * size;
      const r = 10 + tileHash(i * 13, 71) * 14;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          octx.beginPath();
          octx.ellipse(cx + ox, cy + oy, r, r * 0.45, 0.2, 0, Math.PI * 2);
          octx.stroke();
        }
      }
    }
  } else if (t === 'stone' || t === 'cavern_floor' || t === 'obsidian') {
    // Natural stone strata & mineral grit
    for (let i = 0; i < 65; i += 1) {
      const sx = tileHash(i * 13, 83) * size;
      const sy = tileHash(i * 29, 89) * size;
      const w = 4 + tileHash(i * 7, 19) * 10;
      const h = 3 + tileHash(i * 11, 23) * 7;
      octx.fillStyle = i % 2 === 0 ? detail : edge;
      octx.globalAlpha = 0.22;
      octx.beginPath();
      octx.roundRect(sx, sy, w, h, 2);
      octx.fill();
    }
    // Hairline rock fissures
    octx.strokeStyle = 'rgba(10, 12, 16, 0.26)';
    octx.globalAlpha = 0.4;
    octx.lineWidth = 1;
    for (let i = 0; i < 14; i += 1) {
      const x1 = tileHash(i * 41, 5) * size;
      const y1 = tileHash(i * 47, 9) * size;
      octx.beginPath();
      octx.moveTo(x1, y1);
      octx.lineTo(x1 + (tileHash(i, 12) - 0.5) * 18, y1 + (tileHash(i, 14) - 0.5) * 14);
      octx.stroke();
    }
  } else if (t === 'hell_ash') {
    // Scorched volcanic ash grit & faint ember flecks
    for (let i = 0; i < 80; i += 1) {
      const sx = tileHash(i * 17, 53) * size;
      const sy = tileHash(i * 23, 59) * size;
      octx.fillStyle = i % 11 === 0 ? '#FB923C' : i % 2 === 0 ? detail : edge;
      octx.globalAlpha = i % 11 === 0 ? 0.32 : 0.28;
      octx.fillRect(sx, sy, i % 11 === 0 ? 2 : 3, 2);
    }
  } else if (t === 'snow') {
    // Wind-swept snow contours & soft crystalline glints
    octx.strokeStyle = '#BFD6E8';
    octx.globalAlpha = 0.34;
    octx.lineWidth = 2;
    for (let row = 12; row < size; row += 22) {
      octx.beginPath();
      octx.moveTo(0, row);
      octx.bezierCurveTo(size * 0.33, row - 5, size * 0.66, row + 5, size, row);
      octx.stroke();
    }
    for (let i = 0; i < 36; i += 1) {
      const sx = tileHash(i * 31, 13) * size;
      const sy = tileHash(i * 43, 17) * size;
      octx.fillStyle = '#FFFFFF';
      octx.globalAlpha = 0.55;
      octx.fillRect(sx, sy, 1.8, 1.8);
    }
  } else if (t === 'crystal_floor') {
    // Faceted crystalline planes
    for (let i = 0; i < 24; i += 1) {
      const cx = tileHash(i * 17, 73) * size;
      const cy = tileHash(i * 29, 79) * size;
      const r = 6 + tileHash(i * 11, 83) * 10;
      octx.fillStyle = i % 2 === 0 ? '#9F7AEA' : '#4C1D95';
      octx.globalAlpha = 0.18;
      octx.beginPath();
      octx.moveTo(cx, cy - r);
      octx.lineTo(cx + r * 0.8, cy);
      octx.lineTo(cx, cy + r);
      octx.lineTo(cx - r * 0.8, cy);
      octx.closePath();
      octx.fill();
    }
  } else if (t === 'aether_cloud') {
    for (let i = 0; i < 22; i += 1) {
      const cx = tileHash(i * 19, 103) * size;
      const cy = tileHash(i * 31, 109) * size;
      const r = 10 + tileHash(i * 13, 113) * 14;
      octx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#B5D2E8';
      octx.globalAlpha = i % 2 === 0 ? 0.25 : 0.16;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          octx.beginPath();
          octx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
          octx.fill();
        }
      }
    }
  }

  octx.globalAlpha = 1;
  const pat = ctx.createPattern(off, 'repeat');
  terrainPatternCache.set(key, pat);
  return pat;
}

/**
 * Draws an organic scalloped edge transition along one side of a tile,
 * eliminating flat grid seams and harsh rectangular bars.
 */
function drawOrganicEdgeTransition(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: 'n' | 's' | 'w' | 'e',
  neighborColor: string,
  neighborEdge: string,
  h: number,
): void {
  const depth = 6.5 + h * 2.5;
  ctx.save();
  ctx.fillStyle = neighborColor;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  if (side === 'n') {
    ctx.moveTo(x - 0.5, y - 0.5);
    ctx.lineTo(x + TILE_SIZE + 0.5, y - 0.5);
    ctx.lineTo(x + TILE_SIZE + 0.5, y + depth * 0.55);
    ctx.quadraticCurveTo(x + TILE_SIZE * 0.75, y + depth * 1.15, x + TILE_SIZE * 0.5, y + depth * 0.65);
    ctx.quadraticCurveTo(x + TILE_SIZE * 0.25, y + depth * 1.1, x - 0.5, y + depth * 0.55);
  } else if (side === 's') {
    ctx.moveTo(x - 0.5, y + TILE_SIZE + 0.5);
    ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE + 0.5);
    ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE - depth * 0.55);
    ctx.quadraticCurveTo(x + TILE_SIZE * 0.75, y + TILE_SIZE - depth * 1.15, x + TILE_SIZE * 0.5, y + TILE_SIZE - depth * 0.65);
    ctx.quadraticCurveTo(x + TILE_SIZE * 0.25, y + TILE_SIZE - depth * 1.1, x - 0.5, y + TILE_SIZE - depth * 0.55);
  } else if (side === 'w') {
    ctx.moveTo(x - 0.5, y - 0.5);
    ctx.lineTo(x - 0.5, y + TILE_SIZE + 0.5);
    ctx.lineTo(x + depth * 0.55, y + TILE_SIZE + 0.5);
    ctx.quadraticCurveTo(x + depth * 1.15, y + TILE_SIZE * 0.75, x + depth * 0.65, y + TILE_SIZE * 0.5);
    ctx.quadraticCurveTo(x + depth * 1.1, y + TILE_SIZE * 0.25, x + depth * 0.55, y - 0.5);
  } else {
    ctx.moveTo(x + TILE_SIZE + 0.5, y - 0.5);
    ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE + 0.5);
    ctx.lineTo(x + TILE_SIZE - depth * 0.55, y + TILE_SIZE + 0.5);
    ctx.quadraticCurveTo(x + TILE_SIZE - depth * 1.15, y + TILE_SIZE * 0.75, x + TILE_SIZE - depth * 0.65, y + TILE_SIZE * 0.5);
    ctx.quadraticCurveTo(x + TILE_SIZE - depth * 1.1, y + TILE_SIZE * 0.25, x + TILE_SIZE - depth * 0.55, y - 0.5);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle grounded contact edge rim for 2.5D relief
  ctx.strokeStyle = neighborEdge;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws organic curved shoreline bank + soft water drop shadow + animated surf ripple
 * (completely replaces the blocky white straight-line rectangles around water tiles!).
 */
function drawWaterShoreline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  n: TerrainType,
  s: TerrainType,
  w: TerrainType,
  e: TerrainType,
  timeSec: number,
): void {
  const landN = !isWaterTerrain(n) && n !== 'bridge';
  const landS = !isWaterTerrain(s) && s !== 'bridge';
  const landW = !isWaterTerrain(w) && w !== 'bridge';
  const landE = !isWaterTerrain(e) && e !== 'bridge';

  const wave = Math.sin(timeSec * 2.1 + tx * 0.8 + ty * 0.6);
  const bankColor = (terr: TerrainType) =>
    terr === 'sand' ? '#C7A062' : terr === 'snow' ? '#B9D0E3' : terr === 'stone' || terr === 'cavern_floor' ? '#58626E' : '#7E6D50';

  const drawBank = (side: 'n' | 's' | 'w' | 'e', terr: TerrainType) => {
    const lip = 5.2;
    const foamOff = 6.2 + wave * 1.4;
    ctx.save();
    // 1. Soft recessed earthen/sandy bank overhang
    ctx.fillStyle = bankColor(terr);
    ctx.beginPath();
    if (side === 'n') {
      ctx.moveTo(x - 0.5, y - 0.5);
      ctx.lineTo(x + TILE_SIZE + 0.5, y - 0.5);
      ctx.lineTo(x + TILE_SIZE + 0.5, y + lip);
      ctx.quadraticCurveTo(x + TILE_SIZE * 0.5, y + lip + 2.4, x - 0.5, y + lip);
    } else if (side === 's') {
      ctx.moveTo(x - 0.5, y + TILE_SIZE + 0.5);
      ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE + 0.5);
      ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE - lip);
      ctx.quadraticCurveTo(x + TILE_SIZE * 0.5, y + TILE_SIZE - lip - 2.2, x - 0.5, y + TILE_SIZE - lip);
    } else if (side === 'w') {
      ctx.moveTo(x - 0.5, y - 0.5);
      ctx.lineTo(x - 0.5, y + TILE_SIZE + 0.5);
      ctx.lineTo(x + lip, y + TILE_SIZE + 0.5);
      ctx.quadraticCurveTo(x + lip + 2.2, y + TILE_SIZE * 0.5, x + lip, y - 0.5);
    } else {
      ctx.moveTo(x + TILE_SIZE + 0.5, y - 0.5);
      ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE + 0.5);
      ctx.lineTo(x + TILE_SIZE - lip, y + TILE_SIZE + 0.5);
      ctx.quadraticCurveTo(x + TILE_SIZE - lip - 2.2, y + TILE_SIZE * 0.5, x + TILE_SIZE - lip, y - 0.5);
    }
    ctx.closePath();
    ctx.fill();

    // 2. Dark undercut bank shadow into water
    ctx.fillStyle = 'rgba(11, 42, 62, 0.34)';
    if (side === 'n') ctx.fillRect(x, y + lip - 0.5, TILE_SIZE, 4.5);
    else if (side === 's') ctx.fillRect(x, y + TILE_SIZE - lip - 3, TILE_SIZE, 3.5);
    else if (side === 'w') ctx.fillRect(x + lip - 0.5, y, 4, TILE_SIZE);
    else ctx.fillRect(x + TILE_SIZE - lip - 3, y, 3.5, TILE_SIZE);

    // 3. Soft translucent organic surf foam ribbon (never crisp neon-white squares!)
    ctx.strokeStyle = `rgba(220, 248, 255, ${(0.36 + (wave + 1) * 0.1).toFixed(2)})`;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (side === 'n') {
      ctx.moveTo(x + 4, y + foamOff + 1);
      ctx.quadraticCurveTo(x + TILE_SIZE * 0.5, y + foamOff + 3.4, x + TILE_SIZE - 4, y + foamOff + 1);
    } else if (side === 's') {
      ctx.moveTo(x + 4, y + TILE_SIZE - foamOff - 1);
      ctx.quadraticCurveTo(x + TILE_SIZE * 0.5, y + TILE_SIZE - foamOff - 3.2, x + TILE_SIZE - 4, y + TILE_SIZE - foamOff - 1);
    } else if (side === 'w') {
      ctx.moveTo(x + foamOff + 1, y + 4);
      ctx.quadraticCurveTo(x + foamOff + 3.2, y + TILE_SIZE * 0.5, x + foamOff + 1, y + TILE_SIZE - 4);
    } else {
      ctx.moveTo(x + TILE_SIZE - foamOff - 1, y + 4);
      ctx.quadraticCurveTo(x + TILE_SIZE - foamOff - 3.2, y + TILE_SIZE * 0.5, x + TILE_SIZE - foamOff - 1, y + TILE_SIZE - 4);
    }
    ctx.stroke();
    ctx.restore();
  };

  if (landN) drawBank('n', n);
  if (landS) drawBank('s', s);
  if (landW) drawBank('w', w);
  if (landE) drawBank('e', e);

  // Inner corner rounding so ponds and bends feel smooth and organic
  const drawCornerCap = (cx: number, cy: number, terr: TerrainType) => {
    ctx.fillStyle = bankColor(terr);
    ctx.beginPath();
    ctx.arc(cx, cy, 8.2, 0, Math.PI * 2);
    ctx.fill();
  };
  if (landN && landW) drawCornerCap(x, y, n);
  if (landN && landE) drawCornerCap(x + TILE_SIZE, y, n);
  if (landS && landW) drawCornerCap(x, y + TILE_SIZE, s);
  if (landS && landE) drawCornerCap(x + TILE_SIZE, y + TILE_SIZE, s);
}

export function drawRichTile(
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

  const pat = createRichTerrainPattern(ctx, t, pal.fill, pal.detail, pal.edge);
  ctx.fillStyle = pat ?? pal.fill;
  ctx.fillRect(x, y, TILE_SIZE + 0.6, TILE_SIZE + 0.6);

  const h = tileHash(tx, ty);
  const h2 = tileHash(tx * 3 + 7, ty * 5 + 11);
  const n = ty > 0 ? getDimensionTerrainAt(dim, tx, ty - 1) : t;
  const s = ty < dim.height - 1 ? getDimensionTerrainAt(dim, tx, ty + 1) : t;
  const w = tx > 0 ? getDimensionTerrainAt(dim, tx - 1, ty) : t;
  const e = tx < dim.width - 1 ? getDimensionTerrainAt(dim, tx + 1, ty) : t;

  // Organic higher-priority biome overlap transitions
  if (!isWaterTerrain(t) && t !== 'bridge' && t !== 'lava') {
    const myPrio = TERRAIN_BLEND_PRIORITY[t] ?? 5;
    const blendSide = (side: 'n' | 's' | 'w' | 'e', nb: TerrainType) => {
      if (nb === t || isWaterTerrain(nb) || nb === 'bridge' || nb === 'lava') return;
      const nbPrio = TERRAIN_BLEND_PRIORITY[nb] ?? 5;
      if (nbPrio > myPrio) {
        const np = TERRAIN_COLORS[nb];
        if (np) drawOrganicEdgeTransition(ctx, x, y, side, np.fill, np.edge, h);
      }
    };
    blendSide('n', n);
    blendSide('s', s);
    blendSide('w', w);
    blendSide('e', e);
  }

  if (t === 'shallow_water' || t === 'deep_water') {
    // Soft depth gradient for deep water + organic feathered blend along shallow_water borders
    if (t === 'deep_water') {
      ctx.fillStyle = 'rgba(9, 44, 72, 0.28)';
      ctx.fillRect(x, y, TILE_SIZE + 0.4, TILE_SIZE + 0.4);
      const feather = (side: 'n' | 's' | 'w' | 'e') => {
        const g =
          side === 'n'
            ? ctx.createLinearGradient(x, y, x, y + 14)
            : side === 's'
              ? ctx.createLinearGradient(x, y + TILE_SIZE, x, y + TILE_SIZE - 14)
              : side === 'w'
                ? ctx.createLinearGradient(x, y, x + 14, y)
                : ctx.createLinearGradient(x + TILE_SIZE, y, x + TILE_SIZE - 14, y);
        g.addColorStop(0, 'rgba(53, 165, 204, 0.52)');
        g.addColorStop(1, 'rgba(53, 165, 204, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      };
      if (n === 'shallow_water') feather('n');
      if (s === 'shallow_water') feather('s');
      if (w === 'shallow_water') feather('w');
      if (e === 'shallow_water') feather('e');
    }

    // Animated caustic sheen ribbons
    const drift = Math.sin(timeSec * 1.85 + tx * 0.65 + ty * 0.55) * 4.5;
    const shimmer = 0.2 + Math.sin(timeSec * 2.7 + tx * 1.1 + ty * 0.9) * 0.08;
    ctx.strokeStyle = t === 'shallow_water'
      ? `rgba(218, 248, 255, ${shimmer.toFixed(2)})`
      : `rgba(125, 211, 252, ${(shimmer * 0.72).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 7 + drift * 0.6, y + 13);
    ctx.quadraticCurveTo(x + 18 + drift * 0.6, y + 10.5, x + 28 + drift * 0.6, y + 13.5);
    ctx.moveTo(x + 12 - drift * 0.5, y + 29);
    ctx.quadraticCurveTo(x + 22 - drift * 0.5, y + 27, x + 31 - drift * 0.5, y + 29.5);
    ctx.stroke();

    // Occasional sunlight water diamond glint
    if (h > 0.78) {
      const glint = Math.max(0, Math.sin(timeSec * 3.2 + h * 15));
      if (glint > 0.5) {
        ctx.fillStyle = `rgba(255, 255, 255, ${((glint - 0.5) * 1.0).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x + 10 + h2 * 20, y + 10 + h * 18, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawWaterShoreline(ctx, x, y, tx, ty, n, s, w, e, timeSec);
  } else if (t === 'lava') {
    // Continuous flowing multi-tile molten magma currents (ZERO per-tile polka-dots or coffee-bean spots!)
    const flowA = Math.sin(tx * 0.75 + ty * 0.55 + timeSec * 1.35);
    const flowB = Math.cos(tx * 0.52 - ty * 0.85 + timeSec * 0.95);
    const heat = 0.5 + (flowA * 0.5 + flowB * 0.5) * 0.45;
    ctx.fillStyle = `rgba(251, 146, 60, ${(0.22 + heat * 0.34).toFixed(2)})`;
    ctx.fillRect(x, y, TILE_SIZE + 0.6, TILE_SIZE + 0.6);

    // Sweeping golden magma current vein
    const waveY = y + 18 + flowA * 9;
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.28 + heat * 0.36).toFixed(2)})`;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 2, waveY);
    ctx.quadraticCurveTo(x + 20, waveY + flowB * 8, x + TILE_SIZE + 2, waveY - flowA * 4);
    ctx.stroke();

    // Rare cooled volcanic rock crust island (only ~12% of tiles, never repetitive dots!)
    if (h > 0.88) {
      ctx.fillStyle = '#3B1814';
      ctx.beginPath();
      ctx.ellipse(x + 14 + h2 * 12, y + 16 + h * 8, 8.5, 4.5, h2 * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Organic charred scorched basalt overhang along non-lava banks
    const drawLavaBank = (side: 'n' | 's' | 'w' | 'e') => {
      ctx.fillStyle = '#2B1412';
      ctx.beginPath();
      if (side === 'n') {
        ctx.moveTo(x - 0.5, y - 0.5);
        ctx.lineTo(x + TILE_SIZE + 0.5, y - 0.5);
        ctx.lineTo(x + TILE_SIZE + 0.5, y + 4.5);
        ctx.quadraticCurveTo(x + TILE_SIZE * 0.5, y + 7, x - 0.5, y + 4.5);
      } else if (side === 's') {
        ctx.moveTo(x - 0.5, y + TILE_SIZE + 0.5);
        ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE + 0.5);
        ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE - 4.5);
        ctx.quadraticCurveTo(x + TILE_SIZE * 0.5, y + TILE_SIZE - 7, x - 0.5, y + TILE_SIZE - 4.5);
      } else if (side === 'w') {
        ctx.moveTo(x - 0.5, y - 0.5);
        ctx.lineTo(x - 0.5, y + TILE_SIZE + 0.5);
        ctx.lineTo(x + 4.5, y + TILE_SIZE + 0.5);
        ctx.quadraticCurveTo(x + 7, y + TILE_SIZE * 0.5, x + 4.5, y - 0.5);
      } else {
        ctx.moveTo(x + TILE_SIZE + 0.5, y - 0.5);
        ctx.lineTo(x + TILE_SIZE + 0.5, y + TILE_SIZE + 0.5);
        ctx.lineTo(x + TILE_SIZE - 4.5, y + TILE_SIZE + 0.5);
        ctx.quadraticCurveTo(x + TILE_SIZE - 7, y + TILE_SIZE * 0.5, x + TILE_SIZE - 4.5, y - 0.5);
      }
      ctx.closePath();
      ctx.fill();
    };
    if (n !== 'lava' && n !== 'bridge') drawLavaBank('n');
    if (s !== 'lava' && s !== 'bridge') drawLavaBank('s');
    if (w !== 'lava' && w !== 'bridge') drawLavaBank('w');
    if (e !== 'lava' && e !== 'bridge') drawLavaBank('e');
  } else if (t === 'grass' || t === 'meadow' || t === 'forest') {
    // Natural sparser swaying grass clusters (lets the rich painterly 128x128 terrain breathe!)
    if (h > 0.56) {
      const sway = Math.sin(timeSec * 2.2 + tx * 0.75 + ty * 0.45) * 1.7;
      const gx = x + 8 + h2 * 22;
      const gy = y + 14 + h * 16;
      ctx.fillStyle = 'rgba(18, 42, 20, 0.16)';
      ctx.beginPath();
      ctx.ellipse(gx + 1.5, gy + 1, 5, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = t === 'forest' ? '#2A5934' : '#3C7A3C';
      ctx.lineWidth = 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx - 2, gy);
      ctx.quadraticCurveTo(gx - 3.5 + sway * 0.6, gy - 3.5, gx - 4 + sway, gy - 6.8);
      ctx.moveTo(gx + 1.2, gy + 0.4);
      ctx.quadraticCurveTo(gx + 1.2 + sway * 0.7, gy - 4.5, gx + 1.8 + sway * 1.15, gy - 8.2);
      ctx.moveTo(gx + 4.4, gy);
      ctx.quadraticCurveTo(gx + 5.2 + sway * 0.6, gy - 3, gx + 6.5 + sway, gy - 5.8);
      ctx.stroke();

      ctx.strokeStyle = t === 'forest' ? '#5BA863' : '#9FE87B';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(gx + 1.2 + sway * 0.4, gy - 3.5);
      ctx.lineTo(gx + 1.8 + sway * 1.15, gy - 8.2);
      ctx.stroke();
    }

    // Meadow tiny wildflowers & forest fallen leaves
    if (t === 'meadow' && h > 0.64) {
      const fx = x + 9 + h2 * 22;
      const fy = y + 10 + ((h * 13) % 1) * 20;
      const petalCol = h > 0.88 ? '#FDE047' : h > 0.76 ? '#F472B6' : '#FAF5FF';
      ctx.fillStyle = '#2F6D36';
      ctx.fillRect(fx - 0.6, fy, 1.2, 4);
      ctx.fillStyle = petalCol;
      ctx.beginPath();
      ctx.arc(fx - 2, fy, 1.8, 0, Math.PI * 2);
      ctx.arc(fx + 2, fy, 1.8, 0, Math.PI * 2);
      ctx.arc(fx, fy - 2, 1.8, 0, Math.PI * 2);
      ctx.arc(fx, fy + 1.6, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (t === 'forest' && h > 0.76) {
      // Warm mossy pebbles & fallen autumn leaf specks
      ctx.fillStyle = h > 0.88 ? '#B45309' : '#6B7280';
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.ellipse(x + 10 + h2 * 18, y + 12 + h * 14, 3.2, 1.8, h * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (t === 'sand') {
    if (h > 0.52) {
      ctx.strokeStyle = 'rgba(154, 110, 56, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 15 + h2 * 14);
      ctx.quadraticCurveTo(x + 20, y + 10 + h2 * 14, x + 35, y + 15 + h2 * 14);
      ctx.stroke();
    }
    if (h > 0.82) {
      // Small sun-bleached desert pebbles
      ctx.fillStyle = '#B89566';
      ctx.beginPath();
      ctx.ellipse(x + 12 + h2 * 16, y + 14 + h * 12, 2.8, 1.9, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'path') {
    // Hand-laid 2.5D rounded village flagstones with mortar shadow & warm top bevel
    const stones = [
      [11, 10, 7.8, 5.2, '#C8B89C', '#E4D8C1'],
      [28, 12, 6.8, 5.0, '#BDA98B', '#DCD0B8'],
      [14, 27, 8.2, 5.5, '#C4B294', '#E2D5BD'],
      [30, 28, 6.2, 4.6, '#B6A285', '#D7C9B0'],
    ] as const;
    for (const [sx, sy, rx, ry, body, hi] of stones) {
      const ox = sx + (h - 0.5) * 2.2;
      const oy = sy + (h2 - 0.5) * 2.2;
      ctx.fillStyle = 'rgba(34, 26, 18, 0.32)';
      ctx.beginPath();
      ctx.ellipse(x + ox + 1, y + oy + 1.8, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(x + ox - 1.2, y + oy - 1.4, rx * 0.55, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'farm') {
    for (let row = 5; row < TILE_SIZE; row += 9) {
      ctx.fillStyle = '#4B321C';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + row + 1.5, TILE_SIZE - 6, 4.2, 2);
      ctx.fill();
      ctx.fillStyle = '#7A5432';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + row, TILE_SIZE - 6, 3.0, 1.5);
      ctx.fill();
    }
  } else if (t === 'bridge') {
    // Ground shadow cast into water below bridge
    ctx.fillStyle = 'rgba(10, 22, 32, 0.35)';
    ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 5);
    // Warm oak horizontal deck & individual plank boards
    const deckGrad = ctx.createLinearGradient(x, y, x, y + TILE_SIZE);
    deckGrad.addColorStop(0, '#BC8550');
    deckGrad.addColorStop(0.5, '#A06D3E');
    deckGrad.addColorStop(1, '#7D502A');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(x, y + 3, TILE_SIZE + 0.5, TILE_SIZE - 6);
    // Plank seams & iron rivets
    for (let px = 4; px < TILE_SIZE; px += 8) {
      ctx.fillStyle = 'rgba(42, 24, 12, 0.48)';
      ctx.fillRect(x + px, y + 4, 1.5, TILE_SIZE - 8);
      ctx.fillStyle = 'rgba(255, 226, 184, 0.16)';
      ctx.fillRect(x + px + 1.5, y + 5, 2, TILE_SIZE - 10);
      ctx.fillStyle = '#2B2F36';
      ctx.fillRect(x + px + 3.5, y + 7, 1.8, 1.8);
      ctx.fillRect(x + px + 3.5, y + TILE_SIZE - 9, 1.8, 1.8);
    }
    // Side guard rails with highlight cap
    ctx.fillStyle = '#543318';
    ctx.fillRect(x, y + 1, TILE_SIZE + 0.5, 5);
    ctx.fillRect(x, y + TILE_SIZE - 6, TILE_SIZE + 0.5, 5);
    ctx.fillStyle = '#C99562';
    ctx.fillRect(x, y + 1.5, TILE_SIZE + 0.5, 2);
    ctx.fillRect(x, y + TILE_SIZE - 5.5, TILE_SIZE + 0.5, 2);
  } else if (t === 'crystal_floor') {
    if (h > 0.38) {
      const shimmer = 0.4 + Math.sin(timeSec * 2.5 + tx + ty) * 0.22;
      const cg = ctx.createLinearGradient(x + 10, y + 6, x + 30, y + 34);
      cg.addColorStop(0, `rgba(233, 213, 255, ${shimmer.toFixed(2)})`);
      cg.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(x + 20, y + 6);
      ctx.lineTo(x + 30, y + 20);
      ctx.lineTo(x + 20, y + 34);
      ctx.lineTo(x + 10, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  } else if (t === 'snow') {
    if (h > 0.48) {
      const sparkle = 0.45 + Math.sin(timeSec * 3.1 + tx * 1.3 + ty) * 0.4;
      ctx.fillStyle = `rgba(255, 255, 255, ${sparkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + 8 + h * 22, y + 9 + h2 * 20, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'cavern_floor') {
    if (h > 0.78) {
      const glow = 0.36 + Math.sin(timeSec * 2.6 + tx + ty) * 0.22;
      ctx.fillStyle = `rgba(56, 189, 248, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + 10 + h2 * 20, y + 10 + h * 18, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (t === 'hell_ash') {
    if (h > 0.74) {
      const glow = 0.45 + Math.sin(timeSec * 3.4 + tx * 1.1 + ty) * 0.32;
      ctx.strokeStyle = `rgba(249, 115, 22, ${glow.toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 8 + h2 * 10, y + 18 + h * 8);
      ctx.lineTo(x + 18 + h2 * 8, y + 22 + h * 6);
      ctx.lineTo(x + 28, y + 17 + h * 8);
      ctx.stroke();
    }
  } else if (t === 'aether_cloud') {
    if (h > 0.72) {
      const glint = 0.4 + Math.sin(timeSec * 2.6 + tx * 1.7 + ty) * 0.35;
      ctx.fillStyle = `rgba(254, 240, 138, ${glint.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x + 10 + h2 * 20, y + 10 + h * 18, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Draws gentle drifting sunlit cloud shadows across the Overworld for atmospheric depth.
 */
export function drawDriftingCloudShadows(
  ctx: CanvasRenderingContext2D,
  dimension: DimensionId,
  camX: number,
  camY: number,
  halfW: number,
  halfH: number,
  timeSec: number,
  nightFactor: number,
): void {
  if (dimension !== 'overworld' || nightFactor > 0.7) return;
  const alpha = 0.085 * (1 - nightFactor * 1.25);
  if (alpha <= 0.01) return;

  const spacing = 460;
  const driftX = timeSec * 14;
  const driftY = timeSec * 5;
  const startCx = Math.floor((camX - halfW - driftX) / spacing) - 1;
  const endCx = Math.ceil((camX + halfW - driftX) / spacing) + 1;
  const startCy = Math.floor((camY - halfH - driftY) / spacing) - 1;
  const endCy = Math.ceil((camY + halfH - driftY) / spacing) + 1;

  ctx.save();
  ctx.fillStyle = `rgba(14, 30, 38, ${alpha.toFixed(3)})`;
  for (let cy = startCy; cy <= endCy; cy += 1) {
    for (let cx = startCx; cx <= endCx; cx += 1) {
      const h = tileHash(cx * 7 + 19, cy * 13 + 31);
      if (h < 0.35) continue;
      const wx = cx * spacing + driftX + h * 160;
      const wy = cy * spacing + driftY + tileHash(cx, cy) * 150;
      const r = 85 + h * 95;
      ctx.beginPath();
      ctx.ellipse(wx, wy, r * 1.35, r * 0.72, -0.18, 0, Math.PI * 2);
      ctx.ellipse(wx + r * 0.65, wy + r * 0.12, r * 0.9, r * 0.56, -0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
