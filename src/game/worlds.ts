import { ARENA_MARGIN, COURTYARD_PILLARS, OASIS_POOL, WORLD_HEIGHT, WORLD_WIDTH } from './constants';
import type { Pillar, WorldId } from './types';

export interface WorldTheme {
  id: WorldId;
  name: string;
  subtitle: string;
  outerBg: string;
  wallColor: string;
  wallRim: string;
  floorCenter: string;
  floorMid: string;
  floorEdge: string;
  tileLine: string;
  inlayFill: string;
  accentColor: string;
  moteColor: string;
  torchOuter: string;
  torchCore: string;
  hazardKind: 'none' | 'tomb_beam' | 'crystal_shard' | 'magma_geyser' | 'quicksand';
  hazardInterval: number;
  scaleNotes: number[];
}

export const WORLD_ORDER: WorldId[] = ['oasis', 'tomb', 'crystal', 'ember', 'sunken'];

export const WORLD_THEMES: Record<WorldId, WorldTheme> = {
  oasis: {
    id: 'oasis',
    name: 'فناء الواحة',
    subtitle: 'النبع المقدّس تحت شمس الصحراء',
    outerBg: '#201711',
    wallColor: '#4B3624',
    wallRim: '#9C784A',
    floorCenter: '#E8CFA4',
    floorMid: '#D7B886',
    floorEdge: '#BE9B69',
    tileLine: 'rgba(116, 84, 48, 0.22)',
    inlayFill: 'rgba(138, 100, 56, 0.14)',
    accentColor: '#158B94',
    moteColor: '#FEF3C7',
    torchOuter: '#F59E0B',
    torchCore: '#FEF3C7',
    hazardKind: 'none',
    hazardInterval: 0,
    // Hijaz desert scale
    scaleNotes: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 554.37, 587.33, 622.25, 739.99],
  },
  tomb: {
    id: 'tomb',
    name: 'مقبرة الفراعنة',
    subtitle: 'مسلات الذهب ومشاعل الأرواح القديمة',
    outerBg: '#171511',
    wallColor: '#3A3122',
    wallRim: '#B49248',
    floorCenter: '#D9C28E',
    floorMid: '#BEA36D',
    floorEdge: '#8E7548',
    tileLine: 'rgba(72, 56, 32, 0.28)',
    inlayFill: 'rgba(20, 184, 166, 0.16)',
    accentColor: '#14B8A6',
    moteColor: '#99F6E4',
    torchOuter: '#14B8A6',
    torchCore: '#CCFBF1',
    hazardKind: 'tomb_beam',
    hazardInterval: 6.2,
    // Phrygian mystic tomb scale
    scaleNotes: [261.63, 277.18, 329.63, 349.23, 392.0, 415.3, 493.88, 523.25, 554.37, 659.25],
  },
  crystal: {
    id: 'crystal',
    name: 'كهف البلّور',
    subtitle: 'بحيرة الأرجوان وشظايا السقف المتلألئة',
    outerBg: '#131020',
    wallColor: '#2B2246',
    wallRim: '#8B5CF6',
    floorCenter: '#4B3E6D',
    floorMid: '#392F59',
    floorEdge: '#271F40',
    tileLine: 'rgba(167, 139, 250, 0.2)',
    inlayFill: 'rgba(196, 181, 253, 0.14)',
    accentColor: '#A855F7',
    moteColor: '#DDD6FE',
    torchOuter: '#A855F7',
    torchCore: '#F3E8FF',
    hazardKind: 'crystal_shard',
    hazardInterval: 4.8,
    // Crystalline Lydian chime scale
    scaleNotes: [329.63, 369.99, 415.3, 466.16, 493.88, 554.37, 622.25, 659.25, 739.99, 830.61],
  },
  ember: {
    id: 'ember',
    name: 'فوهة الجمر',
    subtitle: 'أعمدة البازلت ونيران البراكين الغاضبة',
    outerBg: '#190E0C',
    wallColor: '#3B1E18',
    wallRim: '#B45309',
    floorCenter: '#5A362C',
    floorMid: '#432720',
    floorEdge: '#2C1814',
    tileLine: 'rgba(249, 115, 22, 0.22)',
    inlayFill: 'rgba(234, 88, 12, 0.18)',
    accentColor: '#F97316',
    moteColor: '#FDBA74',
    torchOuter: '#EF4444',
    torchCore: '#FEF08A',
    hazardKind: 'magma_geyser',
    hazardInterval: 4.3,
    // Deep volcanic Dorian scale
    scaleNotes: [220.0, 246.94, 261.63, 293.66, 329.63, 369.99, 392.0, 440.0, 493.88, 523.25],
  },
  sunken: {
    id: 'sunken',
    name: 'المدينة الغارقة في الرمال',
    subtitle: 'أطلال الساعة الشمسية تحت كثبان السراب',
    outerBg: '#1D1813',
    wallColor: '#4E3B2B',
    wallRim: '#D9A760',
    floorCenter: '#DFB984',
    floorMid: '#C89B62',
    floorEdge: '#9A6F3F',
    tileLine: 'rgba(92, 62, 32, 0.24)',
    inlayFill: 'rgba(20, 184, 166, 0.16)',
    accentColor: '#0D9488',
    moteColor: '#FDE68A',
    torchOuter: '#F59E0B',
    torchCore: '#99F6E4',
    hazardKind: 'quicksand',
    hazardInterval: 5.0,
    // Haunting desert Aeolian scale
    scaleNotes: [293.66, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33, 659.25, 698.46],
  },
};

export function drawWorldStaticFloor(ctx: CanvasRenderingContext2D, worldId: WorldId): void {
  const theme = WORLD_THEMES[worldId];

  // Outer carved parapet stone wall
  ctx.fillStyle = theme.wallColor;
  ctx.fillRect(16, 16, WORLD_WIDTH - 32, WORLD_HEIGHT - 32);

  ctx.strokeStyle = theme.wallRim;
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, WORLD_WIDTH - 40, WORLD_HEIGHT - 40);

  const innerX = ARENA_MARGIN;
  const innerY = ARENA_MARGIN;
  const innerW = WORLD_WIDTH - ARENA_MARGIN * 2;
  const innerH = WORLD_HEIGHT - ARENA_MARGIN * 2;

  // Base floor gradient
  const floorGrad = ctx.createRadialGradient(
    WORLD_WIDTH * 0.48,
    WORLD_HEIGHT * 0.45,
    60,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.62,
  );
  floorGrad.addColorStop(0, theme.floorCenter);
  floorGrad.addColorStop(0.65, theme.floorMid);
  floorGrad.addColorStop(1, theme.floorEdge);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // Tile grid
  const tileSize = 64;
  ctx.strokeStyle = theme.tileLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = innerX; x <= innerX + innerW; x += tileSize) {
    ctx.moveTo(x, innerY);
    ctx.lineTo(x, innerY + innerH);
  }
  for (let y = innerY; y <= innerY + innerH; y += tileSize) {
    ctx.moveTo(innerX, y);
    ctx.lineTo(innerX + innerW, y);
  }
  ctx.stroke();

  // Alternating corner diamond inlays
  ctx.fillStyle = theme.inlayFill;
  for (let x = innerX + tileSize; x < innerX + innerW; x += tileSize * 2) {
    for (let y = innerY + tileSize; y < innerY + innerH; y += tileSize * 2) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }

  // World-specific floor craftsmanship (pebbles, cracks, veins, ruins)
  drawWorldFloorDetails(ctx, worldId, innerX, innerY, innerW, innerH);

  // Central ornamental medallion / star inlay around central basin
  ctx.save();
  ctx.translate(OASIS_POOL.x, OASIS_POOL.y);
  ctx.strokeStyle =
    worldId === 'crystal'
      ? 'rgba(192, 132, 252, 0.36)'
      : worldId === 'ember'
        ? 'rgba(249, 115, 22, 0.36)'
        : worldId === 'tomb'
          ? 'rgba(20, 184, 166, 0.35)'
          : 'rgba(148, 106, 56, 0.34)';
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 4);
    ctx.strokeRect(-142, -142, 284, 284);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, OASIS_POOL.rx + 36, OASIS_POOL.ry + 36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner wall drop shadow
  ctx.fillStyle = 'rgba(18, 12, 8, 0.28)';
  ctx.fillRect(innerX, innerY, innerW, 12);
  ctx.fillRect(innerX, innerY, 12, innerH);

  // Border frame
  ctx.strokeStyle = theme.wallRim;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(innerX, innerY, innerW, innerH);

  // Corner brazier / torch bowls
  const braziers = [
    { x: 40, y: 40 },
    { x: WORLD_WIDTH - 40, y: 40 },
    { x: 40, y: WORLD_HEIGHT - 40 },
    { x: WORLD_WIDTH - 40, y: WORLD_HEIGHT - 40 },
  ];
  for (let i = 0; i < braziers.length; i++) {
    const b = braziers[i];
    ctx.fillStyle = '#332217';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.wallRim;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Default 4 world pillars drawn onto static cache
  for (let i = 0; i < COURTYARD_PILLARS.length; i++) {
    drawWorldPillar(ctx, COURTYARD_PILLARS[i], worldId);
  }
}

function drawWorldFloorDetails(
  ctx: CanvasRenderingContext2D,
  worldId: WorldId,
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
): void {
  // Deterministic pseudo-random helper so static details never flicker
  const rand = (seed: number) => {
    const s = Math.sin(seed * 12.9898) * 43758.5453;
    return s - Math.floor(s);
  };

  if (worldId === 'oasis') {
    // Subtle sandstone cracks, small desert pebbles, and tiny oasis grass tufts near rim
    ctx.strokeStyle = 'rgba(92, 64, 34, 0.26)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 14; i++) {
      const x = innerX + 70 + rand(i + 1) * (innerW - 140);
      const y = innerY + 70 + rand(i + 41) * (innerH - 140);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand(i + 81) - 0.5) * 34, y + (rand(i + 91) - 0.5) * 26);
      ctx.lineTo(x + (rand(i + 111) - 0.5) * 44, y + (rand(i + 131) - 0.5) * 34);
      ctx.stroke();
    }
    // Small pebbles
    ctx.fillStyle = 'rgba(104, 74, 42, 0.34)';
    for (let i = 0; i < 42; i++) {
      const x = innerX + 24 + rand(i + 201) * (innerW - 48);
      const y = innerY + 24 + rand(i + 301) * (innerH - 48);
      const r = 1.6 + rand(i + 401) * 2.4;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.2, r * 0.85, rand(i) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Small green oasis grass tufts hugging the pool rim
    ctx.strokeStyle = '#2E6F40';
    ctx.lineWidth = 2;
    const tuftAngles = [-0.6, -0.2, 0.7, 2.2, 2.8, 3.6, 4.9];
    for (let t = 0; t < tuftAngles.length; t++) {
      const a = tuftAngles[t];
      const gx = OASIS_POOL.x + Math.cos(a) * (OASIS_POOL.rx + 15);
      const gy = OASIS_POOL.y + Math.sin(a) * (OASIS_POOL.ry + 15);
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + b * 6, gy - 8, gx + b * 10, gy - 11);
        ctx.stroke();
      }
    }
  } else if (worldId === 'tomb') {
    // Hieroglyphic golden-teal border bands & ancient sandstone fractures
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(innerX + 26, innerY + 26, innerW - 52, innerH - 52);

    // Carved ankh/eye runes along top and bottom corridors
    ctx.strokeStyle = 'rgba(130, 96, 38, 0.38)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const rx = innerX + 120 + i * 130;
      for (const ry of [innerY + 46, innerY + innerH - 46]) {
        ctx.beginPath();
        ctx.arc(rx, ry - 4, 5, 0, Math.PI * 2);
        ctx.moveTo(rx, ry + 1);
        ctx.lineTo(rx, ry + 11);
        ctx.moveTo(rx - 5, ry + 5);
        ctx.lineTo(rx + 5, ry + 5);
        ctx.stroke();
      }
    }
    // Aged floor cracks
    ctx.strokeStyle = 'rgba(56, 42, 22, 0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 18; i++) {
      const x = innerX + 60 + rand(i + 17) * (innerW - 120);
      const y = innerY + 60 + rand(i + 53) * (innerH - 120);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand(i + 77) - 0.5) * 42, y + (rand(i + 93) - 0.5) * 32);
      ctx.stroke();
    }
  } else if (worldId === 'crystal') {
    // Glowing crystal mineral veins running across dark cavern slate
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.34)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 12; i++) {
      const x = innerX + 60 + rand(i + 5) * (innerW - 120);
      const y = innerY + 60 + rand(i + 35) * (innerH - 120);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand(i + 65) - 0.5) * 70, y + (rand(i + 95) - 0.5) * 60);
      ctx.lineTo(x + (rand(i + 125) - 0.5) * 90, y + (rand(i + 155) - 0.5) * 70);
      ctx.stroke();
    }
    // Small sparkling crystal shards embedded in the floor
    for (let i = 0; i < 24; i++) {
      const x = innerX + 35 + rand(i + 210) * (innerW - 70);
      const y = innerY + 35 + rand(i + 310) * (innerH - 70);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(192, 132, 252, 0.32)' : 'rgba(103, 232, 249, 0.25)';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand(i) * Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (worldId === 'ember') {
    // Glowing molten magma fissures beneath cracked volcanic basalt
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.48)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 16; i++) {
      const x = innerX + 55 + rand(i + 11) * (innerW - 110);
      const y = innerY + 55 + rand(i + 49) * (innerH - 110);
      ctx.beginPath();
      ctx.moveTo(x, y);
      const x2 = x + (rand(i + 71) - 0.5) * 68;
      const y2 = y + (rand(i + 89) - 0.5) * 58;
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2 + (rand(i + 113) - 0.5) * 48, y2 + (rand(i + 137) - 0.5) * 44);
      ctx.stroke();
    }
    // Charred slag rocks
    ctx.fillStyle = 'rgba(20, 10, 8, 0.42)';
    for (let i = 0; i < 32; i++) {
      const x = innerX + 28 + rand(i + 220) * (innerW - 56);
      const y = innerY + 28 + rand(i + 320) * (innerH - 56);
      ctx.beginPath();
      ctx.arc(x, y, 2 + rand(i + 420) * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'sunken') {
    // Wind-swept sand dune drifts sweeping across broken turquoise mosaics
    ctx.fillStyle = 'rgba(246, 217, 162, 0.28)';
    for (let i = 0; i < 6; i++) {
      const y = innerY + 80 + i * 110;
      ctx.beginPath();
      ctx.moveTo(innerX, y);
      ctx.bezierCurveTo(
        innerX + innerW * 0.3,
        y - 28,
        innerX + innerW * 0.7,
        y + 28,
        innerX + innerW,
        y - 10,
      );
      ctx.lineTo(innerX + innerW, y + 18);
      ctx.bezierCurveTo(
        innerX + innerW * 0.7,
        y + 42,
        innerX + innerW * 0.3,
        y - 6,
        innerX,
        y + 22,
      );
      ctx.closePath();
      ctx.fill();
    }
    // Broken turquoise mosaic tiles peeking through dunes
    ctx.fillStyle = 'rgba(20, 184, 166, 0.28)';
    for (let i = 0; i < 22; i++) {
      const x = innerX + 45 + rand(i + 250) * (innerW - 90);
      const y = innerY + 45 + rand(i + 350) * (innerH - 90);
      ctx.fillRect(x, y, 10, 10);
    }
  }
}

export function drawWorldPillar(ctx: CanvasRenderingContext2D, p: Pillar, worldId: WorldId): void {
  // Ground shadow
  ctx.fillStyle = 'rgba(18, 12, 8, 0.36)';
  ctx.beginPath();
  ctx.ellipse(p.x + 12, p.y + 14, p.radius + 4, p.radius * 0.9, 0.25, 0, Math.PI * 2);
  ctx.fill();

  if (worldId === 'tomb') {
    // Carved Granite Obelisk (square pyramid cap with gilded tip)
    const r = p.radius * 0.92;
    ctx.fillStyle = '#574832';
    ctx.strokeStyle = '#1E170E';
    ctx.lineWidth = 3;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    ctx.strokeRect(p.x - r, p.y - r, r * 2, r * 2);

    // Pyramidion golden facets
    ctx.fillStyle = '#C8A252';
    ctx.beginPath();
    ctx.moveTo(p.x - r + 5, p.y - r + 5);
    ctx.lineTo(p.x + r - 5, p.y - r + 5);
    ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#8F6D2B';
    ctx.beginPath();
    ctx.moveTo(p.x + r - 5, p.y - r + 5);
    ctx.lineTo(p.x + r - 5, p.y + r - 5);
    ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#14B8A6';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (worldId === 'crystal') {
    // Glowing Crystal Spire Cluster (hexagonal facets)
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#3B1D66';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const rx = Math.cos(a) * p.radius;
      const ry = Math.sin(a) * p.radius;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rx = Math.cos(a) * (p.radius * 0.58);
      const ry = Math.sin(a) * (p.radius * 0.58);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F3E8FF';
    ctx.beginPath();
    ctx.arc(-4, -5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (worldId === 'ember') {
    // Rugged Volcanic Basalt Column with glowing lava cracks
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#291D1A';
    ctx.strokeStyle = '#120A08';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const rad = p.radius * (i % 2 === 0 ? 1.0 : 0.88);
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing magma fissure lines across cap
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(0, 2);
    ctx.lineTo(14, -6);
    ctx.moveTo(0, 2);
    ctx.lineTo(4, 15);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (worldId === 'sunken') {
    // Weathered Sunken Ruin Column with turquoise mosaic collar
    ctx.fillStyle = '#8C6A42';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4A341E';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#DFC394';
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - 2, p.radius * 0.74, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - 2, p.radius * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }

  // Default World 1: Oasis Carved Sandstone Pillar
  ctx.fillStyle = '#9D7B4F';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5C4126';
  ctx.lineWidth = 3;
  ctx.stroke();

  const capGrad = ctx.createRadialGradient(p.x - 8, p.y - 8, 4, p.x, p.y, p.radius * 0.84);
  capGrad.addColorStop(0, '#F0DFBF');
  capGrad.addColorStop(0.7, '#D2B280');
  capGrad.addColorStop(1, '#9E794B');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(p.x - 1, p.y - 2, p.radius * 0.78, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#8F622E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x - 1, p.y - 2, p.radius * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#C89B54';
  ctx.beginPath();
  ctx.arc(p.x - 1, p.y - 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWorldCenterpiece(
  ctx: CanvasRenderingContext2D,
  worldId: WorldId,
  time: number,
): void {
  const { x, y, rx, ry } = OASIS_POOL;
  ctx.save();
  ctx.translate(x, y);

  if (worldId === 'tomb') {
    // Central Royal Pharaoh Sarcophagus on a stepped gilded dais
    ctx.fillStyle = 'rgba(18, 12, 8, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-rx - 4, -ry - 2, (rx + 6) * 2, (ry + 6) * 2, 14);
    ctx.fill();

    // Stepped stone plinth
    ctx.fillStyle = '#7C653D';
    ctx.strokeStyle = '#C8A252';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-rx, -ry, rx * 2, ry * 2, 12);
    ctx.fill();
    ctx.stroke();

    // Inner gilded coffin lid
    ctx.fillStyle = '#2B2218';
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-rx * 0.72, -ry * 0.62, rx * 1.44, ry * 1.24, 16);
    ctx.fill();
    ctx.stroke();

    // Glowing teal spectral runes pulsing across sarcophagus
    const pulse = 0.5 + Math.sin(time * 3.2) * 0.35;
    ctx.strokeStyle = `rgba(45, 212, 191, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.lineTo(42, 0);
    ctx.moveTo(0, -22);
    ctx.lineTo(0, 22);
    ctx.stroke();

    ctx.fillStyle = `rgba(153, 246, 228, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (worldId === 'crystal') {
    // Luminous Violet Crystal Lake with floating prismatic reflections
    ctx.fillStyle = 'rgba(15, 8, 28, 0.38)';
    ctx.beginPath();
    ctx.ellipse(5, 7, rx + 11, ry + 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4C3575';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 10, ry + 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const grad = ctx.createRadialGradient(-16, -10, 8, 0, 0, rx);
    grad.addColorStop(0, '#C084FC');
    grad.addColorStop(0.55, '#7E22CE');
    grad.addColorStop(1, '#3B0764');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 3, ry - 3, 0, 0, Math.PI * 2);
    ctx.clip();
    for (let r = 0; r < 3; r++) {
      const t = (time * 0.42 + r * 0.33) % 1;
      ctx.strokeStyle = `rgba(233, 213, 255, ${(1 - t) * 0.4})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * (0.2 + t * 0.78), ry * (0.2 + t * 0.78), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  if (worldId === 'ember') {
    // Bubbling Volcanic Magma Caldera
    ctx.fillStyle = '#241410';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 11, ry + 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 3;
    ctx.stroke();

    const lavaGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, rx);
    lavaGrad.addColorStop(0, '#FEF08A');
    lavaGrad.addColorStop(0.42, '#F97316');
    lavaGrad.addColorStop(0.85, '#B91C1C');
    lavaGrad.addColorStop(1, '#450A0A');
    ctx.fillStyle = lavaGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated magma bubbles
    for (let b = 0; b < 5; b++) {
      const t = (time * 0.7 + b * 0.21) % 1;
      const bx = Math.cos(b * 2.1) * (rx * 0.55);
      const by = Math.sin(b * 2.7) * (ry * 0.48);
      ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - t) * 0.75})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 4 + t * 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (worldId === 'sunken') {
    // Sunken Sundial Well with rotating golden bronze gnomon shadow
    ctx.fillStyle = 'rgba(32, 20, 10, 0.3)';
    ctx.beginPath();
    ctx.ellipse(5, 6, rx + 10, ry + 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#C9A26B';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 8, ry + 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6E4C24';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Deep turquoise-sand recessed well
    const wellGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, rx);
    wellGrad.addColorStop(0, '#0F766E');
    wellGrad.addColorStop(0.65, '#134E4A');
    wellGrad.addColorStop(1, '#2D2014');
    ctx.fillStyle = wellGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating golden sundial pointer
    ctx.save();
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.6, 0);
    ctx.lineTo(rx * 0.6, 0);
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  // World 1: Oasis Shimmering Turquoise Spring (preserved)
  ctx.fillStyle = 'rgba(46, 30, 16, 0.26)';
  ctx.beginPath();
  ctx.ellipse(5, 7, rx + 11, ry + 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EBD7B4';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 10, ry + 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9C784A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const waterGrad = ctx.createRadialGradient(-16, -12, 8, 0, 0, rx);
  waterGrad.addColorStop(0, '#1FB5B9');
  waterGrad.addColorStop(0.6, '#127A84');
  waterGrad.addColorStop(1, '#0B4A54');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(5, 32, 38, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 3, ry - 3, 0, 0, Math.PI * 2);
  ctx.clip();

  for (let r = 0; r < 3; r++) {
    const t = (time * 0.38 + r * 0.33) % 1;
    ctx.strokeStyle = `rgba(165, 243, 252, ${(1 - t) * 0.35})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * (0.2 + t * 0.78), ry * (0.2 + t * 0.78), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(224, 249, 255, 0.36)';
  for (let k = 0; k < 5; k++) {
    const cx = Math.sin(time * 0.9 + k * 1.4) * (rx * 0.52);
    const cy = Math.cos(time * 0.7 + k * 1.9) * (ry * 0.44);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11 + Math.sin(time * 2 + k) * 3, 4.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}
