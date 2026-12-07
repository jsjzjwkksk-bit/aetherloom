import { STARTER_ELEMENT_IDS } from './elements.ts';
import {
  OPEN_WORLD_H,
  OPEN_WORLD_W,
  TILE_SIZE,
  WORLD_TILES_H,
  WORLD_TILES_W,
  type BiomeType,
  type DimensionData,
  type DimensionId,
  type GameMode,
  type HostileArchetype,
  type HostileEntity,
  type LivingCreature,
  type SculptStampId,
  type SecretLandmark,
  type TerrainType,
  type TileDelta,
  type WorldData,
  type WorldObject,
  type WorldPreset,
} from './types.ts';

// Deterministic Mulberry32 PRNG
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smoothstep(x - xi);
  const yf = smoothstep(y - yi);

  const v00 = hash2D(xi, yi, seed);
  const v10 = hash2D(xi + 1, yi, seed);
  const v01 = hash2D(xi, yi + 1, seed);
  const v11 = hash2D(xi + 1, yi + 1, seed);

  const nx0 = v00 + (v10 - v00) * xf;
  const nx1 = v01 + (v11 - v01) * xf;
  return nx0 + (nx1 - nx0) * yf;
}

function fbm2D(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export function generateRoomCode(seed = Date.now()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rng = createRng((seed ^ Math.floor(Math.random() * 1_000_000)) >>> 0);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return out;
}

export function isWalkableTerrain(t: TerrainType): boolean {
  return t !== 'deep_water' && t !== 'lava';
}

export function isWaterTerrain(t: TerrainType): boolean {
  return t === 'shallow_water' || t === 'deep_water';
}

export function getDimensionTerrainAt(dim: DimensionData, tx: number, ty: number): TerrainType {
  const cx = Math.max(0, Math.min(dim.width - 1, tx));
  const cy = Math.max(0, Math.min(dim.height - 1, ty));
  return dim.terrain[cy * dim.width + cx];
}

export function setDimensionTerrainAt(
  dim: DimensionData,
  tx: number,
  ty: number,
  t: TerrainType,
): boolean {
  if (tx < 0 || ty < 0 || tx >= dim.width || ty >= dim.height) return false;
  const idx = ty * dim.width + tx;
  if (dim.terrain[idx] === t) return false;
  dim.terrain[idx] = t;
  return true;
}

export function getTerrainAt(world: WorldData, tx: number, ty: number): TerrainType {
  const cx = Math.max(0, Math.min(world.width - 1, tx));
  const cy = Math.max(0, Math.min(world.height - 1, ty));
  return world.terrain[cy * world.width + cx];
}

export function setTerrainAt(world: WorldData, tx: number, ty: number, t: TerrainType): boolean {
  if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return false;
  const idx = ty * world.width + tx;
  if (world.terrain[idx] === t) return false;
  world.terrain[idx] = t;
  return true;
}

export function getBiomeAtTile(world: WorldData, tx: number, ty: number): BiomeType {
  const t = getTerrainAt(world, tx, ty);
  return terrainToBiome(t, 'overworld');
}

export function terrainToBiome(t: TerrainType, dim: DimensionId): BiomeType {
  if (dim === 'cavern') return 'cavern';
  if (dim === 'hell') return 'hell';
  if (dim === 'aether') return 'aether';
  if (t === 'sand') return 'desert';
  if (t === 'forest') return 'forest';
  if (t === 'crystal_floor') return 'crystal';
  if (t === 'snow') return 'frost';
  if (t === 'obsidian' || t === 'lava' || t === 'hell_ash') return 'ember';
  if (t === 'cavern_floor') return 'cavern';
  if (t === 'aether_cloud') return 'aether';
  return 'meadow';
}

export function createHostileEntity(
  id: string,
  archetype: HostileArchetype,
  x: number,
  y: number,
): HostileEntity {
  const specs: Record<
    HostileArchetype,
    {
      name: { en: string; ar: string };
      hp: number;
      damage: number;
      speed: number;
      radius: number;
      isBoss: boolean;
    }
  > = {
    shadow_stalker: {
      name: { en: 'Shadow Stalker', ar: 'مطارد الظل' },
      hp: 26,
      damage: 3,
      speed: 108,
      radius: 13,
      isBoss: false,
    },
    bone_archer: {
      name: { en: 'Bone Archer', ar: 'رامي العظام' },
      hp: 22,
      damage: 3,
      speed: 82,
      radius: 12,
      isBoss: false,
    },
    cave_spider: {
      name: { en: 'Cavern Spider', ar: 'عنكبوت الكهف' },
      hp: 32,
      damage: 4,
      speed: 128,
      radius: 13,
      isBoss: false,
    },
    crystal_golem_hostile: {
      name: { en: 'Runic Golem', ar: 'عملاق الرون' },
      hp: 54,
      damage: 5,
      speed: 68,
      radius: 17,
      isBoss: false,
    },
    ember_imp: {
      name: { en: 'Ember Imp', ar: 'عفريت الجمر' },
      hp: 38,
      damage: 5,
      speed: 112,
      radius: 12,
      isBoss: false,
    },
    magma_brute: {
      name: { en: 'Magma Brute', ar: 'وحش الصهارة' },
      hp: 70,
      damage: 7,
      speed: 78,
      radius: 18,
      isBoss: false,
    },
    sky_sentinel: {
      name: { en: 'Sky Sentinel', ar: 'حارس السماء' },
      hp: 65,
      damage: 6,
      speed: 104,
      radius: 15,
      isBoss: false,
    },
    boss_ashen_overlord: {
      name: { en: 'Ashen Overlord', ar: 'سيّد الرماد' },
      hp: 280,
      damage: 8,
      speed: 92,
      radius: 28,
      isBoss: true,
    },
    boss_aether_leviathan: {
      name: { en: 'Aether Leviathan', ar: 'تنّين الأثير' },
      hp: 380,
      damage: 9,
      speed: 102,
      radius: 30,
      isBoss: true,
    },
  };

  const sp = specs[archetype];
  return {
    id,
    archetype,
    name: sp.name,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    facing: 0,
    hp: sp.hp,
    maxHp: sp.hp,
    damage: sp.damage,
    speed: sp.speed,
    radius: sp.radius,
    isBoss: sp.isBoss,
    aiState: 'idle',
    aiTimer: 1.0,
    attackCooldown: 1.2,
    telegraphX: x,
    telegraphY: y,
    hitFlash: 0,
    koTimer: 0,
    attackPattern: 0,
  };
}

function generateCavernDimension(seed: number): DimensionData {
  const width = WORLD_TILES_W;
  const height = WORLD_TILES_H;
  const terrain = new Array<TerrainType>(width * height);
  const rng = createRng(seed + 1013);
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const idx = ty * width + tx;
      const n1 = fbm2D(tx / 12, ty / 12, seed + 201, 3);
      const n2 = fbm2D(tx / 9, ty / 9, seed + 307, 2);
      const dist = Math.hypot((tx - cx) / (width * 0.5), (ty - cy) / (height * 0.5));
      if (dist > 0.92) {
        terrain[idx] = 'obsidian';
      } else if (n1 < 0.28) {
        terrain[idx] = 'deep_water';
      } else if (n1 < 0.36) {
        terrain[idx] = 'shallow_water';
      } else if (n2 > 0.63) {
        terrain[idx] = 'crystal_floor';
      } else if (n1 > 0.66) {
        terrain[idx] = 'stone';
      } else {
        terrain[idx] = 'cavern_floor';
      }
    }
  }

  // Safe cavern entry chamber
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.hypot(dx, dy) <= 4.8) {
        terrain[(cy + dy) * width + (cx + dx)] = Math.hypot(dx, dy) < 2.3 ? 'path' : 'cavern_floor';
      }
    }
  }

  const objects: WorldObject[] = [];
  const creatures: LivingCreature[] = [];
  const hostiles: HostileEntity[] = [];
  let seq = 1;
  const pushObj = (elementId: string, tx: number, ty: number, scale = 1, lit = true) => {
    objects.push({
      id: `cav_o_${seed}_${seq++}`,
      elementId,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      scale,
      lit,
      variant: Math.floor(rng() * 4),
    });
  };

  // Return portal + entry torches + starter veins
  pushObj('overworld_portal', cx, cy - 3, 1.1, true);
  pushObj('torch', cx - 2, cy - 2, 1, true);
  pushObj('torch', cx + 2, cy - 2, 1, true);
  pushObj('iron_vein', cx - 4, cy + 1, 1, false);
  pushObj('gold_vein', cx + 4, cy + 1, 1, false);
  pushObj('crystal_vein', cx + 3, cy + 3, 1, true);
  pushObj('chest', cx - 3, cy + 3, 1, false);

  // Deep cavern ancient Hell Gate shortcut in south-east vault
  const hx = cx + 16;
  const hy = cy + 14;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      terrain[(hy + dy) * width + (hx + dx)] = Math.abs(dx) <= 2 && Math.abs(dy) <= 2 ? 'obsidian' : 'cavern_floor';
    }
  }
  pushObj('hell_portal', hx, hy, 1.15, true);
  pushObj('obsidian_node', hx - 2, hy + 2, 1, false);
  pushObj('obsidian_node', hx + 2, hy + 2, 1, false);
  pushObj('chest', hx, hy + 3, 1, false);

  // Scatter rich underground ores, glowcaps, and vaults
  for (let ty = 6; ty < height - 6; ty += 3) {
    for (let tx = 6; tx < width - 6; tx += 3) {
      if (Math.hypot(tx - cx, ty - cy) < 7) continue;
      if (Math.hypot(tx - hx, ty - hy) < 5) continue;
      const t = terrain[ty * width + tx];
      if (!isWalkableTerrain(t)) continue;
      const r = rng();
      if (r < 0.08) pushObj('coal_vein', tx, ty);
      else if (r < 0.16) pushObj('iron_vein', tx, ty);
      else if (r < 0.22) pushObj('gold_vein', tx, ty);
      else if (r < 0.28) pushObj('crystal_vein', tx, ty);
      else if (r < 0.31) pushObj('obsidian_node', tx, ty);
      else if (r < 0.37) pushObj('mushroom', tx, ty);
      else if (r < 0.39 && objects.length < 220) pushObj('chest', tx, ty);

      if (hostiles.length < 18 && Math.hypot(tx - cx, ty - cy) > 10 && rng() < 0.045) {
        const arch: HostileArchetype = rng() < 0.65 ? 'cave_spider' : 'crystal_golem_hostile';
        hostiles.push(
          createHostileEntity(`cav_h_${seed}_${hostiles.length + 1}`, arch, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE),
        );
      }
    }
  }

  // Unique Deep Cavern wildlife: bioluminescent Crystal Beetles + glowing wisps
  for (let i = 0; i < 10; i++) {
    const wx = (cx + (rng() - 0.5) * 34) * TILE_SIZE;
    const wy = (cy + (rng() - 0.5) * 34) * TILE_SIZE;
    const isBeetle = i < 6;
    creatures.push({
      id: `cav_c_${seed}_${i}`,
      elementId: isBeetle ? 'crystal_beetle' : 'wisp',
      x: wx,
      y: wy,
      vx: 0,
      vy: 0,
      homeX: wx,
      homeY: wy,
      facing: 0,
      aiTimer: 1.5,
      mood: isBeetle ? 'wander' : 'soar',
      hp: isBeetle ? 20 : 12,
      maxHp: isBeetle ? 20 : 12,
    });
  }

  return {
    id: 'cavern',
    width,
    height,
    terrain,
    objects,
    creatures,
    hostiles,
    secrets: [
      {
        id: 'cav_secret_1',
        x: (hx + 0.5) * TILE_SIZE,
        y: (hy + 0.5) * TILE_SIZE,
        biome: 'cavern',
        rewardElementId: 'crystal_spire',
        title: { en: 'Abyssal Geode Vault', ar: 'خزينة البلّور السحيقة' },
        discovered: false,
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: (cy + 0.5) * TILE_SIZE,
  };
}

function generateHellDimension(seed: number): DimensionData {
  const width = WORLD_TILES_W;
  const height = WORLD_TILES_H;
  const terrain = new Array<TerrainType>(width * height);
  const rng = createRng(seed + 2027);
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const idx = ty * width + tx;
      const n1 = fbm2D(tx / 13, ty / 13, seed + 409, 3);
      const lavaBand = Math.abs(fbm2D(tx / 11, ty / 11, seed + 521, 2) - 0.5);
      const dist = Math.hypot((tx - cx) / (width * 0.5), (ty - cy) / (height * 0.5));
      if (dist > 0.9 || lavaBand < 0.048) {
        terrain[idx] = 'lava';
      } else if (n1 > 0.56) {
        terrain[idx] = 'obsidian';
      } else {
        terrain[idx] = 'hell_ash';
      }
    }
  }

  // Safe obsidian landing bastion
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.hypot(dx, dy) <= 4.8) {
        terrain[(cy + dy) * width + (cx + dx)] = Math.hypot(dx, dy) < 2.2 ? 'stone' : 'obsidian';
      }
    }
  }

  // Carve walkable bridge east to the Ashen Overlord Boss Arena
  const bx = cx + 18;
  const by = cy;
  for (let tx = cx + 3; tx <= bx; tx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (terrain[(cy + dy) * width + tx] === 'lava') {
        terrain[(cy + dy) * width + tx] = 'bridge';
      } else {
        terrain[(cy + dy) * width + tx] = 'obsidian';
      }
    }
  }
  // Boss arena platform
  for (let dy = -7; dy <= 7; dy++) {
    for (let dx = -7; dx <= 7; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 6.8) {
        terrain[(by + dy) * width + (bx + dx)] = d < 3.5 ? 'hell_ash' : 'obsidian';
      }
    }
  }

  const objects: WorldObject[] = [];
  const creatures: LivingCreature[] = [];
  const hostiles: HostileEntity[] = [];
  let seq = 1;
  const pushObj = (elementId: string, tx: number, ty: number, scale = 1, lit = true) => {
    objects.push({
      id: `hell_o_${seed}_${seq++}`,
      elementId,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      scale,
      lit,
      variant: Math.floor(rng() * 4),
    });
  };

  pushObj('overworld_portal', cx, cy - 3, 1.1, true);
  pushObj('campfire', cx - 2, cy + 2, 1, true);
  pushObj('campfire', cx + 2, cy + 2, 1, true);
  pushObj('emberite_vein', cx - 4, cy, 1, true);
  pushObj('obsidian_node', cx + 4, cy - 2, 1, false);
  pushObj('chest', cx - 3, cy - 2, 1, false);

  // Boss arena braziers + chest + Ashen Overlord Boss!
  pushObj('volcano', bx - 5, by - 5, 1.0, true);
  pushObj('volcano', bx + 5, by - 5, 1.0, true);
  pushObj('volcano', bx - 5, by + 5, 1.0, true);
  pushObj('volcano', bx + 5, by + 5, 1.0, true);
  pushObj('chest', bx + 5, by, 1.05, false);

  hostiles.push(
    createHostileEntity(
      'boss_ashen_overlord',
      'boss_ashen_overlord',
      (bx + 0.5) * TILE_SIZE,
      (by + 0.5) * TILE_SIZE,
    ),
  );

  // Scatter Emberite veins, volcanic vents, Hell mobs
  for (let ty = 6; ty < height - 6; ty += 3) {
    for (let tx = 6; tx < width - 6; tx += 3) {
      if (Math.hypot(tx - cx, ty - cy) < 7) continue;
      if (Math.hypot(tx - bx, ty - by) < 8) continue;
      const t = terrain[ty * width + tx];
      if (!isWalkableTerrain(t)) continue;
      const r = rng();
      if (r < 0.09) pushObj('emberite_vein', tx, ty);
      else if (r < 0.16) pushObj('obsidian_node', tx, ty);
      else if (r < 0.21) pushObj('ember_lily', tx, ty);
      else if (r < 0.25) pushObj('volcano', tx, ty);
      else if (r < 0.27 && objects.length < 200) pushObj('chest', tx, ty);

      if (hostiles.length < 18 && Math.hypot(tx - cx, ty - cy) > 9 && rng() < 0.05) {
        const arch: HostileArchetype = rng() < 0.6 ? 'ember_imp' : 'magma_brute';
        hostiles.push(
          createHostileEntity(`hell_h_${seed}_${hostiles.length + 1}`, arch, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE),
        );
      }
    }
  }

  // Unique Infernal Ashlands wildlife: Magma Hounds + Sun Phoenixes
  for (let i = 0; i < 9; i++) {
    const wx = (cx + (rng() - 0.5) * 32) * TILE_SIZE;
    const wy = (cy + (rng() - 0.5) * 32) * TILE_SIZE;
    const isHound = i < 6;
    creatures.push({
      id: `hell_c_${seed}_${i}`,
      elementId: isHound ? 'magma_hound' : 'phoenix',
      x: wx,
      y: wy,
      vx: 0,
      vy: 0,
      homeX: wx,
      homeY: wy,
      facing: 0,
      aiTimer: 1.5,
      mood: isHound ? 'wander' : 'soar',
      hp: isHound ? 26 : 16,
      maxHp: isHound ? 26 : 16,
    });
  }

  return {
    id: 'hell',
    width,
    height,
    terrain,
    objects,
    creatures,
    hostiles,
    secrets: [
      {
        id: 'hell_secret_1',
        x: (bx + 0.5) * TILE_SIZE,
        y: (by + 0.5) * TILE_SIZE,
        biome: 'hell',
        rewardElementId: 'starforge',
        title: { en: 'Throne of the Ashen Overlord', ar: 'عرش سيّد الرماد' },
        discovered: false,
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: (cy + 0.5) * TILE_SIZE,
  };
}

function generateAetherDimension(seed: number): DimensionData {
  const width = WORLD_TILES_W;
  const height = WORLD_TILES_H;
  const terrain = new Array<TerrainType>(width * height);
  const rng = createRng(seed + 3049);
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const idx = ty * width + tx;
      const n1 = fbm2D(tx / 14, ty / 14, seed + 613, 3);
      const dist = Math.hypot((tx - cx) / (width * 0.5), (ty - cy) / (height * 0.5));
      const island = n1 - dist * 0.35;
      if (island < 0.24) {
        terrain[idx] = 'deep_water';
      } else if (island < 0.34) {
        terrain[idx] = 'aether_cloud';
      } else if (island < 0.54) {
        terrain[idx] = 'crystal_floor';
      } else {
        terrain[idx] = 'meadow';
      }
    }
  }

  // Central sky island
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 5.6) {
        terrain[(cy + dy) * width + (cx + dx)] = d < 2.6 ? 'aether_cloud' : 'meadow';
      }
    }
  }

  // Sky bridge north to Aether Leviathan Sanctum
  const bx = cx;
  const by = cy - 19;
  for (let ty = by; ty <= cy - 4; ty++) {
    for (let dx = -1; dx <= 1; dx++) {
      terrain[ty * width + (cx + dx)] = 'bridge';
    }
  }
  for (let dy = -7; dy <= 7; dy++) {
    for (let dx = -7; dx <= 7; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 6.8) {
        terrain[(by + dy) * width + (bx + dx)] = d < 3.4 ? 'crystal_floor' : 'aether_cloud';
      }
    }
  }

  const objects: WorldObject[] = [];
  const creatures: LivingCreature[] = [];
  const hostiles: HostileEntity[] = [];
  let seq = 1;
  const pushObj = (elementId: string, tx: number, ty: number, scale = 1, lit = true) => {
    objects.push({
      id: `aeth_o_${seed}_${seq++}`,
      elementId,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      scale,
      lit,
      variant: Math.floor(rng() * 4),
    });
  };

  pushObj('overworld_portal', cx, cy + 3, 1.1, true);
  pushObj('lantern', cx - 3, cy, 1, true);
  pushObj('lantern', cx + 3, cy, 1, true);
  pushObj('aetherium_vein', cx - 4, cy - 2, 1, true);
  pushObj('aetherium_vein', cx + 4, cy - 2, 1, true);
  pushObj('chest', cx + 3, cy + 2, 1, false);

  // Boss Sanctum & Aether Leviathan
  pushObj('shrine', bx - 5, by - 4, 1.1, true);
  pushObj('shrine', bx + 5, by - 4, 1.1, true);
  pushObj('chest', bx, by - 5, 1.1, false);

  hostiles.push(
    createHostileEntity(
      'boss_aether_leviathan',
      'boss_aether_leviathan',
      (bx + 0.5) * TILE_SIZE,
      (by + 0.5) * TILE_SIZE,
    ),
  );

  for (let ty = 6; ty < height - 6; ty += 3) {
    for (let tx = 6; tx < width - 6; tx += 3) {
      if (Math.hypot(tx - cx, ty - cy) < 8) continue;
      if (Math.hypot(tx - bx, ty - by) < 8) continue;
      const t = terrain[ty * width + tx];
      if (!isWalkableTerrain(t)) continue;
      const r = rng();
      if (r < 0.09) pushObj('aetherium_vein', tx, ty);
      else if (r < 0.16) pushObj('crystal_spire', tx, ty);
      else if (r < 0.23) pushObj('glowing_lotus', tx, ty);
      else if (r < 0.25 && objects.length < 180) pushObj('chest', tx, ty);

      if (hostiles.length < 14 && Math.hypot(tx - cx, ty - cy) > 10 && rng() < 0.045) {
        hostiles.push(
          createHostileEntity(
            `aeth_h_${seed}_${hostiles.length + 1}`,
            'sky_sentinel',
            (tx + 0.5) * TILE_SIZE,
            (ty + 0.5) * TILE_SIZE,
          ),
        );
      }
    }
  }

  for (let i = 0; i < 6; i++) {
    const wx = (cx + (rng() - 0.5) * 32) * TILE_SIZE;
    const wy = (cy + (rng() - 0.5) * 32) * TILE_SIZE;
    creatures.push({
      id: `aeth_c_${seed}_${i}`,
      elementId: i % 2 === 0 ? 'dragon' : 'wisp',
      x: wx,
      y: wy,
      vx: 0,
      vy: 0,
      homeX: wx,
      homeY: wy,
      facing: 0,
      aiTimer: 1.4,
      mood: 'soar',
    });
  }

  return {
    id: 'aether',
    width,
    height,
    terrain,
    objects,
    creatures,
    hostiles,
    secrets: [
      {
        id: 'aeth_secret_1',
        x: (bx + 0.5) * TILE_SIZE,
        y: (by + 0.5) * TILE_SIZE,
        biome: 'aether',
        rewardElementId: 'aurora_arch',
        title: { en: 'Celestial Spire of the Leviathan', ar: 'قمة تنّين الأثير السماوية' },
        discovered: false,
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: (cy + 0.5) * TILE_SIZE,
  };
}

export function generateOpenWorld(options: {
  id: string;
  roomCode?: string;
  name: string;
  seed: number;
  preset: WorldPreset;
  mode?: GameMode;
}): WorldData {
  const width = WORLD_TILES_W;
  const height = WORLD_TILES_H;
  const terrain = new Array<TerrainType>(width * height);
  const rng = createRng(options.seed);
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  // 1. Generate biome & terrain heightfield
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const idx = ty * width + tx;
      if (options.preset === 'flat') {
        const edge = tx <= 2 || ty <= 2 || tx >= width - 3 || ty >= height - 3;
        terrain[idx] = edge ? 'shallow_water' : (tx + ty) % 5 === 0 ? 'meadow' : 'grass';
        continue;
      }

      const nx = tx / 16;
      const ny = ty / 16;
      const elev = fbm2D(nx, ny, options.seed + 11, 3);
      const moist = fbm2D(nx * 0.9, ny * 0.9, options.seed + 37, 3);
      const temp = fbm2D(nx * 0.8, ny * 0.8, options.seed + 73, 3);
      const riverBand = Math.abs(fbm2D(nx * 1.15, ny * 1.15, options.seed + 131, 2) - 0.5);

      const distCenter = Math.hypot((tx - cx) / (width * 0.5), (ty - cy) / (height * 0.5));

      let tile: TerrainType = 'grass';

      if (options.preset === 'archipelago') {
        const islandVal = elev - distCenter * 0.35;
        if (islandVal < 0.28) tile = 'deep_water';
        else if (islandVal < 0.37) tile = 'shallow_water';
        else if (islandVal < 0.54) tile = 'sand';
        else if (moist > 0.56) tile = 'meadow';
        else tile = 'grass';
      } else if (options.preset === 'crystal') {
        if (riverBand < 0.035 && elev < 0.65) tile = 'shallow_water';
        else if (elev > 0.64) tile = 'stone';
        else if (moist > 0.44) tile = 'crystal_floor';
        else tile = 'meadow';
      } else if (options.preset === 'volcanic') {
        if (elev > 0.72) tile = 'lava';
        else if (elev > 0.52) tile = 'obsidian';
        else if (riverBand < 0.032) tile = 'shallow_water';
        else if (temp > 0.5) tile = 'sand';
        else tile = 'stone';
      } else if (options.preset === 'frost') {
        if (elev < 0.3) tile = 'deep_water';
        else if (riverBand < 0.038) tile = 'shallow_water';
        else if (elev > 0.7) tile = 'stone';
        else if (moist > 0.55) tile = 'forest';
        else tile = 'snow';
      } else {
        const dx = (tx - cx) / (width * 0.5);
        const dy = (ty - cy) / (height * 0.5);

        if (distCenter > 0.92 || elev < 0.22) {
          tile = 'deep_water';
        } else if (riverBand < 0.034 && distCenter > 0.14 && distCenter < 0.88) {
          tile = 'shallow_water';
        } else if (dy < -0.32 && dx < -0.15 && elev > 0.34) {
          tile = elev > 0.73 ? 'stone' : 'snow';
        } else if (dy < -0.25 && dx > 0.22 && elev > 0.34) {
          tile = elev > 0.76 ? 'stone' : 'crystal_floor';
        } else if (dy > 0.32 && dx > 0.24 && elev > 0.35) {
          tile = elev > 0.68 ? 'lava' : 'obsidian';
        } else if (dy > 0.22 && dx < -0.18 && elev > 0.32) {
          tile = moist > 0.7 ? 'shallow_water' : 'sand';
        } else if (moist > 0.56) {
          tile = 'forest';
        } else if (temp > 0.66) {
          tile = 'sand';
        } else if (moist > 0.46) {
          tile = 'meadow';
        } else {
          tile = 'grass';
        }
      }

      terrain[idx] = tile;
    }
  }

  // 2. Carve guaranteed safe walkable sunlit starting clearing around center
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 5.4) {
        terrain[(cy + dy) * width + (cx + dx)] = d < 2.2 ? 'path' : d < 3.8 ? 'meadow' : 'grass';
      }
    }
  }
  // Small charming oasis brook near spawn (offset east so player never spawns in water)
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = 6; dx <= 9; dx++) {
      if (Math.hypot(dx - 7.5, dy) <= 2.1) {
        terrain[(cy + dy) * width + (cx + dx)] = 'shallow_water';
      }
    }
  }
  terrain[cy * width + (cx + 6)] = 'bridge';
  terrain[cy * width + (cx + 7)] = 'bridge';
  terrain[cy * width + (cx + 8)] = 'bridge';

  const objects: WorldObject[] = [];
  const creatures: LivingCreature[] = [];
  const hostiles: HostileEntity[] = [];
  let objSeq = 1;
  let creatureSeq = 1;

  const pushObj = (elementId: string, tx: number, ty: number, scale = 1, lit = true) => {
    objects.push({
      id: `obj_${options.seed}_${objSeq++}`,
      elementId,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      scale,
      lit,
      variant: Math.floor(rng() * 4),
    });
  };

  const pushCreature = (elementId: string, tx: number, ty: number) => {
    const x = (tx + 0.5) * TILE_SIZE;
    const y = (ty + 0.5) * TILE_SIZE;
    creatures.push({
      id: `cr_${options.seed}_${creatureSeq++}`,
      elementId,
      x,
      y,
      vx: 0,
      vy: 0,
      homeX: x,
      homeY: y,
      facing: rng() * Math.PI * 2,
      aiTimer: 0.8 + rng() * 2.5,
      mood: elementId === 'fish' ? 'swim' : elementId === 'phoenix' || elementId === 'dragon' ? 'soar' : 'wander',
      hp: 16,
      maxHp: 16,
    });
  };

  // Starter cozy hub around spawn + immediate Survival resources & Cavern Entrance
  pushObj('campfire', cx - 2, cy - 1, 1, true);
  pushObj('cottage', cx - 3, cy - 3, 1.05, true);
  pushObj('lantern', cx + 2, cy - 2, 1, true);
  pushObj('windmill', cx + 3, cy - 4, 1.05, true);
  pushObj('well', cx - 2, cy + 3, 1, true);
  pushObj('flower', cx + 1, cy + 2, 1, true);
  pushObj('palm', cx + 9, cy - 2, 1, true);
  pushObj('tree', cx - 5, cy + 1, 1.05, true);
  pushObj('tree', cx - 4, cy + 4, 1.0, true);
  pushObj('tree', cx + 4, cy + 3, 1.0, true);
  pushObj('coal_vein', cx + 3, cy + 1, 1, false);
  pushObj('iron_vein', cx + 4, cy - 1, 1, false);
  pushObj('berry_bush', cx - 5, cy - 2, 1, true);
  pushObj('berry_bush', cx + 5, cy + 1, 1, true);
  pushObj('chest', cx - 4, cy - 1, 1, false);
  // Dormant ancient Cavern Gate (lit=false in survival until ignited with gathered resources, or craft a new one!)
  pushObj('cavern_portal', cx, cy - 5, 1.1, options.mode === 'creative');

  // Starter friendly NPCs + rich Overworld wildlife near spawn
  pushCreature('villager', cx - 1, cy - 2);
  pushCreature('alchemist', cx + 2, cy + 1);
  pushCreature('butterfly', cx + 1, cy + 2);
  pushCreature('deer', cx - 6, cy + 4);
  pushCreature('fox', cx + 5, cy - 4);
  pushCreature('sheep', cx - 6, cy - 4);
  pushCreature('wolf', cx + 8, cy + 5);
  pushCreature('fish', cx + 7, cy + 1);

  // 2B. Generate a Village to the West & an Ancient Dungeon Ruin to the South-East
  if (options.preset !== 'flat') {
    const vx = cx - 16;
    const vy = cy - 4;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        terrain[(vy + dy) * width + (vx + dx)] = Math.abs(dx) <= 1 || Math.abs(dy) <= 1 ? 'path' : 'meadow';
      }
    }
    pushObj('cottage', vx - 3, vy - 3, 1, true);
    pushObj('cottage', vx + 3, vy - 3, 1, true);
    pushObj('market', vx - 3, vy + 3, 1, true);
    pushObj('well', vx, vy, 1, true);
    pushObj('workbench', vx + 2, vy + 2, 1, false);
    pushObj('chest', vx + 3, vy + 3, 1, false);
    pushCreature('villager', vx - 1, vy + 1);
    pushCreature('bard', vx + 1, vy - 1);

    // Ancient Dungeon Ruin with guards and loot chest
    const dxR = cx + 16;
    const dyR = cy + 12;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        terrain[(dyR + dy) * width + (dxR + dx)] = 'stone';
      }
    }
    pushObj('stone_wall', dxR - 3, dyR - 3);
    pushObj('stone_wall', dxR + 3, dyR - 3);
    pushObj('stone_wall', dxR - 3, dyR + 3);
    pushObj('stone_wall', dxR + 3, dyR + 3);
    pushObj('chest', dxR, dyR, 1.05, false);
    pushObj('hell_portal', dxR + 2, dyR - 2, 1.1, options.mode === 'creative');
    hostiles.push(
      createHostileEntity(`ow_h_${options.seed}_1`, 'shadow_stalker', (dxR - 1.5) * TILE_SIZE, (dyR + 1.5) * TILE_SIZE),
      createHostileEntity(`ow_h_${options.seed}_2`, 'bone_archer', (dxR + 1.5) * TILE_SIZE, (dyR + 1.5) * TILE_SIZE),
    );
  }

  // 3. Populate natural flora, ore veins, props, and biome wildlife across the open world
  if (options.preset !== 'flat') {
    const occupied = new Set<string>();
    for (const o of objects) {
      occupied.add(`${Math.floor(o.x / TILE_SIZE)},${Math.floor(o.y / TILE_SIZE)}`);
    }

    for (let ty = 4; ty < height - 4; ty += 2) {
      for (let tx = 4; tx < width - 4; tx += 2) {
        if (Math.hypot(tx - cx, ty - cy) < 8) continue;
        const jx = tx + (rng() > 0.5 ? 1 : 0);
        const jy = ty + (rng() > 0.5 ? 1 : 0);
        const key = `${jx},${jy}`;
        if (occupied.has(key)) continue;

        const t = terrain[jy * width + jx];
        const roll = rng();

        if (t === 'forest' && roll < 0.42) {
          pushObj(roll < 0.08 ? 'mushroom' : 'forest', jx, jy, 0.9 + rng() * 0.25);
          occupied.add(key);
        } else if (t === 'grass' && roll < 0.18) {
          pushObj(roll < 0.07 ? 'tree' : roll < 0.11 ? 'berry_bush' : roll < 0.14 ? 'flower' : 'coal_vein', jx, jy, 0.9 + rng() * 0.22);
          occupied.add(key);
        } else if (t === 'meadow' && roll < 0.24) {
          pushObj(roll < 0.08 ? 'flower' : roll < 0.13 ? 'berry_bush' : roll < 0.19 ? 'tree' : 'wheat_crop', jx, jy, 0.9 + rng() * 0.2);
          occupied.add(key);
        } else if (t === 'sand' && roll < 0.12) {
          pushObj(roll < 0.065 ? 'palm' : roll < 0.1 ? 'gold_vein' : 'pyramid', jx, jy, roll < 0.065 ? 0.95 : 0.88);
          occupied.add(key);
        } else if (t === 'snow' && roll < 0.18) {
          pushObj(roll < 0.12 ? 'pine' : 'iron_vein', jx, jy, 0.9 + rng() * 0.22);
          occupied.add(key);
        } else if (t === 'crystal_floor' && roll < 0.22) {
          pushObj(roll < 0.12 ? 'crystal_spire' : 'crystal_vein', jx, jy, 0.85 + rng() * 0.3);
          occupied.add(key);
        } else if (t === 'obsidian' && roll < 0.18) {
          pushObj(roll < 0.07 ? 'ember_lily' : roll < 0.14 ? 'obsidian_node' : 'volcano', jx, jy, 0.9 + rng() * 0.2);
          occupied.add(key);
        } else if (t === 'stone' && roll < 0.2) {
          pushObj(roll < 0.08 ? 'coal_vein' : roll < 0.15 ? 'iron_vein' : 'mountain', jx, jy, 0.9 + rng() * 0.2);
          occupied.add(key);
        }

        if (creatures.length < 56 && rng() < 0.038) {
          if (t === 'shallow_water' || t === 'deep_water') pushCreature('fish', jx, jy);
          else if (t === 'sand') pushCreature(rng() < 0.6 ? 'fox' : 'camel', jx, jy);
          else if (t === 'forest') pushCreature(rng() < 0.55 ? 'deer' : rng() < 0.8 ? 'fox' : 'owl', jx, jy);
          else if (t === 'meadow' || t === 'grass') pushCreature(rng() < 0.5 ? 'sheep' : rng() < 0.78 ? 'deer' : 'butterfly', jx, jy);
          else if (t === 'snow') pushCreature('wolf', jx, jy);
          else if (t === 'crystal_floor') pushCreature(rng() < 0.6 ? 'crystal_beetle' : 'wisp', jx, jy);
          else if (t === 'obsidian') pushCreature(rng() < 0.6 ? 'magma_hound' : 'phoenix', jx, jy);
        }
      }
    }
  }

  // 4. Place 6 Secret Landmarks across the world
  const secretSpecs: Array<{
    dx: number;
    dy: number;
    biome: BiomeType;
    reward: string;
    title: { en: string; ar: string };
  }> = [
    {
      dx: -24,
      dy: 22,
      biome: 'desert',
      reward: 'sun_temple',
      title: { en: 'Sunken Sun Obelisk', ar: 'مسلّة الشمس الغارقة' },
    },
    {
      dx: 24,
      dy: -22,
      biome: 'crystal',
      reward: 'portal',
      title: { en: 'Resonant Crystal Altar', ar: 'مذبح البلّور الرنان' },
    },
    {
      dx: -24,
      dy: -24,
      biome: 'frost',
      reward: 'aurora_arch',
      title: { en: 'Glacier Aurora Cairn', ar: 'معلم الشفق الجليدي' },
    },
    {
      dx: 25,
      dy: 24,
      biome: 'ember',
      reward: 'dragon',
      title: { en: 'Caldera Dragon Hearth', ar: 'موقد التنين البركاني' },
    },
    {
      dx: -28,
      dy: 0,
      biome: 'forest',
      reward: 'world_tree',
      title: { en: 'Whispering Grove Shrine', ar: 'ضريح الغابة الهامسة' },
    },
    {
      dx: 28,
      dy: 2,
      biome: 'meadow',
      reward: 'time_sundial',
      title: { en: 'Astral Sundial Ring', ar: 'دائرة المزولة النجمية' },
    },
  ];

  const secrets: SecretLandmark[] = secretSpecs.map((spec, idx) => {
    const sx = Math.max(6, Math.min(width - 7, cx + spec.dx));
    const sy = Math.max(6, Math.min(height - 7, cy + spec.dy));
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const cur = terrain[(sy + oy) * width + (sx + ox)];
        if (!isWalkableTerrain(cur)) {
          terrain[(sy + oy) * width + (sx + ox)] = 'stone';
        }
      }
    }
    pushObj('shrine', sx, sy, 1.15, true);
    return {
      id: `secret_${idx + 1}`,
      x: (sx + 0.5) * TILE_SIZE,
      y: (sy + 0.5) * TILE_SIZE,
      biome: spec.biome,
      rewardElementId: spec.reward,
      title: spec.title,
      discovered: false,
    };
  });

  const spawnX = (cx + 0.5) * TILE_SIZE;
  const spawnY = (cy + 0.5) * TILE_SIZE;

  const overworldDim: DimensionData = {
    id: 'overworld',
    width,
    height,
    terrain,
    objects,
    creatures,
    hostiles,
    secrets,
    spawnX,
    spawnY,
  };

  const dimensions: Record<DimensionId, DimensionData> = {
    overworld: overworldDim,
    cavern: generateCavernDimension(options.seed),
    hell: generateHellDimension(options.seed),
    aether: generateAetherDimension(options.seed),
  };

  return {
    id: options.id,
    roomCode: options.roomCode ?? generateRoomCode(options.seed),
    name: options.name,
    mode: options.mode ?? 'survival',
    seed: options.seed,
    preset: options.preset,
    width,
    height,
    terrain,
    objects,
    creatures,
    secrets,
    dimensions,
    discoveredIds: [...STARTER_ELEMENT_IDS, 'tree', 'flower', 'cottage', 'campfire', 'lantern', 'bridge', 'path'],
    customElements: {},
    recipeLog: [],
    defeatedBosses: [],
    env: {
      timeOfDay: 0.45,
      autoCycle: true,
      weather: 'clear',
    },
    spawnX,
    spawnY,
    updatedAt: Date.now(),
  };
}

/**
 * Safely upgrades any older saved single-dimension WorldData JSON into the
 * multi-dimension Survival/Creative schema without losing existing tiles or objects.
 */
export function migrateWorldData(world: WorldData): WorldData {
  if (!world.mode || (world.mode !== 'survival' && world.mode !== 'creative')) {
    world.mode = 'survival';
  }
  if (!Array.isArray(world.defeatedBosses)) {
    world.defeatedBosses = [];
  }
  const seed = Number.isFinite(world.seed) ? world.seed : 42108;
  if (!world.dimensions) {
    world.dimensions = {
      overworld: {
        id: 'overworld',
        width: world.width,
        height: world.height,
        terrain: world.terrain,
        objects: world.objects,
        creatures: world.creatures,
        hostiles: [],
        secrets: world.secrets,
        spawnX: world.spawnX,
        spawnY: world.spawnY,
      },
      cavern: generateCavernDimension(seed),
      hell: generateHellDimension(seed),
      aether: generateAetherDimension(seed),
    };
  } else {
    // Ensure overworld dimension shares references with top-level legacy fields
    world.dimensions.overworld = {
      id: 'overworld',
      width: world.width,
      height: world.height,
      terrain: world.terrain,
      objects: world.objects,
      creatures: world.creatures,
      hostiles: Array.isArray(world.dimensions.overworld?.hostiles)
        ? world.dimensions.overworld.hostiles
        : [],
      secrets: world.secrets,
      spawnX: world.spawnX,
      spawnY: world.spawnY,
    };
    if (!world.dimensions.cavern) world.dimensions.cavern = generateCavernDimension(seed);
    if (!world.dimensions.hell) world.dimensions.hell = generateHellDimension(seed);
    if (!world.dimensions.aether) world.dimensions.aether = generateAetherDimension(seed);
  }

  // Ensure starter hub has a Cavern Gate in older saved worlds so all dimensions are reachable
  const ow = world.dimensions.overworld;
  if (!ow.objects.some((o) => o.elementId === 'cavern_portal')) {
    ow.objects.push({
      id: `obj_mig_cav_${seed}`,
      elementId: 'cavern_portal',
      x: world.spawnX,
      y: Math.max(TILE_SIZE * 2, world.spawnY - TILE_SIZE * 5),
      scale: 1.1,
      lit: true,
      variant: 0,
    });
  }
  if (!ow.objects.some((o) => o.elementId === 'coal_vein')) {
    ow.objects.push(
      {
        id: `obj_mig_coal_${seed}`,
        elementId: 'coal_vein',
        x: world.spawnX + TILE_SIZE * 3,
        y: world.spawnY + TILE_SIZE,
        scale: 1,
        lit: false,
        variant: 0,
      },
      {
        id: `obj_mig_iron_${seed}`,
        elementId: 'iron_vein',
        x: world.spawnX + TILE_SIZE * 4,
        y: world.spawnY - TILE_SIZE,
        scale: 1,
        lit: false,
        variant: 1,
      },
    );
  }

  return world;
}

export function getDimensionData(world: WorldData, dimension: DimensionId): DimensionData {
  if (!world.dimensions) migrateWorldData(world);
  return world.dimensions![dimension] ?? world.dimensions!.overworld;
}

/**
 * Applies a creative multi-tile sculpt stamp (Grow Forest, Carve River, Bloom Oasis, etc.)
 * and returns the exact tile deltas + new objects so multiplayer can broadcast them cleanly.
 */
export function applySculptStamp(
  world: WorldData,
  stamp: SculptStampId,
  centerTx: number,
  centerTy: number,
  seed: number,
  dimension: DimensionId = 'overworld',
): { tiles: TileDelta[]; objects: WorldObject[] } {
  const dim = getDimensionData(world, dimension);
  const rng = createRng(seed);
  const tiles: TileDelta[] = [];
  const objects: WorldObject[] = [];

  const paint = (tx: number, ty: number, t: TerrainType) => {
    if (setDimensionTerrainAt(dim, tx, ty, t)) {
      tiles.push({ tx, ty, terrain: t });
    }
  };

  const addObj = (elementId: string, tx: number, ty: number, scale = 1) => {
    const x = Math.max(TILE_SIZE, Math.min(OPEN_WORLD_W - TILE_SIZE, (tx + 0.5) * TILE_SIZE));
    const y = Math.max(TILE_SIZE, Math.min(OPEN_WORLD_H - TILE_SIZE, (ty + 0.5) * TILE_SIZE));
    const exists = dim.objects.some((o) => Math.hypot(o.x - x, o.y - y) < TILE_SIZE * 0.72);
    if (exists) return;
    const obj: WorldObject = {
      id: `st_${seed.toString(36)}_${objects.length}_${tx}_${ty}`,
      elementId,
      x,
      y,
      scale,
      lit: true,
      variant: Math.floor(rng() * 4),
    };
    dim.objects.push(obj);
    objects.push(obj);
  };

  if (stamp === 'forest') {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.hypot(dx, dy) > 2.4) continue;
        paint(centerTx + dx, centerTy + dy, 'forest');
        if (rng() < 0.48) {
          addObj(rng() < 0.2 ? 'mushroom' : 'tree', centerTx + dx, centerTy + dy, 0.92 + rng() * 0.25);
        }
      }
    }
  } else if (stamp === 'river') {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= 1.2) paint(centerTx + dx, centerTy + dy, 'deep_water');
        else if (d <= 2.3) paint(centerTx + dx, centerTy + dy, 'shallow_water');
      }
    }
  } else if (stamp === 'oasis') {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= 1.3) paint(centerTx + dx, centerTy + dy, 'shallow_water');
        else if (d <= 2.4) paint(centerTx + dx, centerTy + dy, 'meadow');
        else if (d <= 3.2) paint(centerTx + dx, centerTy + dy, 'sand');
      }
    }
    addObj('palm', centerTx - 2, centerTy - 1, 1.05);
    addObj('palm', centerTx + 2, centerTy - 1, 1.0);
    addObj('glowing_lotus', centerTx, centerTy + 2, 1.0);
  } else if (stamp === 'ruins') {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 3) {
          paint(centerTx + dx, centerTy + dy, Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? 'path' : 'stone');
        }
      }
    }
    addObj('statue', centerTx - 2, centerTy - 1, 1);
    addObj('statue', centerTx + 2, centerTy - 1, 1);
    addObj('lantern', centerTx, centerTy + 1, 1);
    addObj('shrine', centerTx, centerTy - 1, 1.05);
  } else if (stamp === 'meadow') {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.hypot(dx, dy) > 2.5) continue;
        paint(centerTx + dx, centerTy + dy, 'meadow');
        if (rng() < 0.55) {
          addObj(rng() < 0.2 ? 'glowing_lotus' : 'flower', centerTx + dx, centerTy + dy, 0.9 + rng() * 0.2);
        }
      }
    }
  } else if (stamp === 'crystal') {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.hypot(dx, dy) > 2.3) continue;
        paint(centerTx + dx, centerTy + dy, 'crystal_floor');
        if (rng() < 0.4) {
          addObj('crystal_spire', centerTx + dx, centerTy + dy, 0.85 + rng() * 0.35);
        }
      }
    }
  }

  return { tiles, objects };
}
