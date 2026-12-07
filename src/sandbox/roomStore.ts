import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ALL_TERRAIN_TYPES } from './elements.ts';
import type {
  DimensionId,
  DiscoveryRecipeLog,
  ElementDef,
  GameMode,
  InventorySlot,
  LivingCreature,
  TerrainType,
  TileDelta,
  WorldData,
  WorldEnvironment,
  WorldObject,
  WorldPreset,
  WorldSummary,
} from './types.ts';
import {
  generateOpenWorld,
  generateRoomCode,
  getDimensionData,
  migrateWorldData,
  setDimensionTerrainAt,
} from './worldGen.ts';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,36}$/;
const VALID_ROOM_RE = /^[a-zA-Z0-9]{4,10}$/;
const VALID_TERRAINS = new Set<string>(ALL_TERRAIN_TYPES);
const VALID_DIMENSIONS = new Set<string>(['overworld', 'cavern', 'hell', 'aether']);
const VALID_MODES = new Set<string>(['survival', 'creative']);
const VALID_PRESETS = new Set<string>([
  'balanced',
  'archipelago',
  'crystal',
  'volcanic',
  'frost',
  'flat',
]);
const VALID_WEATHERS = new Set<string>(['clear', 'rain', 'sand', 'snow', 'fireflies']);

export const MAX_OBJECTS_PER_WORLD = 2400;
export const MAX_CREATURES_PER_WORLD = 140;
export const MAX_DISCOVERIES_PER_WORLD = 500;

export function isValidWorldId(id: string): boolean {
  return typeof id === 'string' && VALID_ID_RE.test(id);
}

export function isValidRoomCode(code: string): boolean {
  return typeof code === 'string' && VALID_ROOM_RE.test(code);
}

export function isValidDimension(dim: unknown): dim is DimensionId {
  return typeof dim === 'string' && VALID_DIMENSIONS.has(dim);
}

export function sanitizeDimension(dim: unknown): DimensionId {
  return isValidDimension(dim) ? dim : 'overworld';
}

export function sanitizeText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLen) || fallback;
}

export function summarizeWorld(w: WorldData): WorldSummary {
  return {
    id: w.id,
    roomCode: w.roomCode,
    name: w.name,
    mode: w.mode ?? 'survival',
    seed: w.seed,
    preset: w.preset,
    objectCount: w.objects.length,
    creatureCount: w.creatures.length,
    discoveryCount: w.discoveredIds.length,
    bossesDefeated: w.defeatedBosses?.length ?? 0,
    updatedAt: w.updatedAt,
  };
}

export class WorldRoomStore {
  private dataDir: string;
  private readonly worlds = new Map<string, WorldData>();
  private readonly roomIndex = new Map<string, string>(); // UPPER_CODE -> worldId
  private persistToDisk: boolean;

  constructor(dataDir?: string, persistToDisk = true) {
    this.dataDir = path.resolve(dataDir ?? path.join(process.cwd(), 'data', 'worlds'));
    this.persistToDisk = persistToDisk;
    if (this.persistToDisk) {
      try {
        fs.mkdirSync(this.dataDir, { recursive: true });
      } catch {
        this.dataDir = path.resolve(path.join(os.tmpdir(), 'aetherloom-worlds'));
        try {
          fs.mkdirSync(this.dataDir, { recursive: true });
        } catch {
          this.persistToDisk = false;
        }
      }
      if (this.persistToDisk) {
        this.loadAllFromDisk();
      }
    }
    this.ensureDefaultWorld();
  }

  private resolveSafePath(worldId: string): string | null {
    if (!isValidWorldId(worldId)) return null;
    const candidate = path.resolve(this.dataDir, `${worldId}.json`);
    if (!candidate.startsWith(this.dataDir + path.sep)) return null;
    return candidate;
  }

  private loadAllFromDisk(): void {
    try {
      const files = fs.readdirSync(this.dataDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const id = file.slice(0, -5);
        const safePath = this.resolveSafePath(id);
        if (!safePath) continue;
        try {
          const raw = fs.readFileSync(safePath, 'utf8');
          const parsed = JSON.parse(raw) as WorldData;
          if (parsed && isValidWorldId(parsed.id) && Array.isArray(parsed.terrain)) {
            const migrated = migrateWorldData(parsed);
            this.worlds.set(migrated.id, migrated);
            if (migrated.roomCode) {
              this.roomIndex.set(migrated.roomCode.toUpperCase(), migrated.id);
            }
          }
        } catch {
          // skip corrupt file
        }
      }
    } catch {
      // directory unreadable
    }
  }

  private ensureDefaultWorld(): void {
    if (!this.worlds.has('sunlit-realm')) {
      const starterSurvival = generateOpenWorld({
        id: 'sunlit-realm',
        roomCode: 'AETHER',
        name: 'Sunlit Realm',
        seed: 42108,
        preset: 'balanced',
        mode: 'survival',
      });
      this.worlds.set(starterSurvival.id, starterSurvival);
      this.roomIndex.set(starterSurvival.roomCode.toUpperCase(), starterSurvival.id);
      this.saveWorldToDisk(starterSurvival);
    }
    if (!this.worlds.has('creative-atelier')) {
      const starterCreative = generateOpenWorld({
        id: 'creative-atelier',
        roomCode: 'CREATE',
        name: 'Atelier Canvas',
        seed: 88214,
        preset: 'archipelago',
        mode: 'creative',
      });
      this.worlds.set(starterCreative.id, starterCreative);
      this.roomIndex.set(starterCreative.roomCode.toUpperCase(), starterCreative.id);
      this.saveWorldToDisk(starterCreative);
    }
  }

  public saveWorldToDisk(world: WorldData): void {
    if (!this.persistToDisk) return;
    const safePath = this.resolveSafePath(world.id);
    if (!safePath) return;
    world.updatedAt = Date.now();
    try {
      fs.writeFileSync(safePath, JSON.stringify(world), 'utf8');
    } catch {
      // non-fatal disk write error
    }
  }

  public listSummaries(): WorldSummary[] {
    return Array.from(this.worlds.values())
      .map(summarizeWorld)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public getWorld(id: string): WorldData | undefined {
    if (!isValidWorldId(id)) return undefined;
    return this.worlds.get(id);
  }

  public getWorldByRoomCode(code: string): WorldData | undefined {
    const clean = sanitizeText(code, 12).toUpperCase();
    if (!isValidRoomCode(clean)) return undefined;
    const id = this.roomIndex.get(clean);
    return id ? this.worlds.get(id) : undefined;
  }

  public createWorld(input: {
    name?: unknown;
    seed?: unknown;
    preset?: unknown;
    mode?: unknown;
  }): WorldData {
    const mode: GameMode =
      typeof input.mode === 'string' && VALID_MODES.has(input.mode)
        ? (input.mode as GameMode)
        : 'survival';
    const name = sanitizeText(input.name, 48, mode === 'creative' ? 'Creative Realm' : 'Survival Frontier');
    const numericSeed =
      typeof input.seed === 'number' && Number.isFinite(input.seed)
        ? Math.floor(Math.abs(input.seed)) % 999_999
        : Math.floor(10_000 + Math.random() * 899_999);
    const preset: WorldPreset =
      typeof input.preset === 'string' && VALID_PRESETS.has(input.preset)
        ? (input.preset as WorldPreset)
        : 'balanced';

    const id = `w_${Date.now().toString(36)}_${Math.floor(Math.random() * 46656).toString(36)}`;
    let roomCode = generateRoomCode(numericSeed);
    while (this.roomIndex.has(roomCode)) {
      roomCode = generateRoomCode(numericSeed + Math.floor(Math.random() * 9999));
    }

    const world = generateOpenWorld({ id, roomCode, name, seed: numericSeed, preset, mode });
    this.worlds.set(world.id, world);
    this.roomIndex.set(world.roomCode.toUpperCase(), world.id);
    this.saveWorldToDisk(world);
    return world;
  }

  public deleteWorld(id: string): boolean {
    if (!isValidWorldId(id)) return false;
    const existing = this.worlds.get(id);
    if (!existing) return false;
    this.worlds.delete(id);
    if (existing.roomCode) {
      this.roomIndex.delete(existing.roomCode.toUpperCase());
    }
    if (this.persistToDisk) {
      const safePath = this.resolveSafePath(id);
      if (safePath && fs.existsSync(safePath)) {
        try {
          fs.unlinkSync(safePath);
        } catch {
          // ignore
        }
      }
    }
    this.ensureDefaultWorld();
    return true;
  }

  public applyTileDeltas(
    world: WorldData,
    deltas: TileDelta[],
    dimension: DimensionId = 'overworld',
  ): TileDelta[] {
    const dim = getDimensionData(world, dimension);
    const applied: TileDelta[] = [];
    const cap = Math.min(deltas.length, 64);
    for (let i = 0; i < cap; i++) {
      const d = deltas[i];
      if (!d || typeof d.tx !== 'number' || typeof d.ty !== 'number') continue;
      if (!VALID_TERRAINS.has(d.terrain)) continue;
      const tx = Math.floor(d.tx);
      const ty = Math.floor(d.ty);
      if (setDimensionTerrainAt(dim, tx, ty, d.terrain as TerrainType)) {
        applied.push({ tx, ty, terrain: d.terrain as TerrainType });
      }
    }
    if (applied.length > 0) world.updatedAt = Date.now();
    return applied;
  }

  public addObjectIdempotent(
    world: WorldData,
    obj: WorldObject,
    dimension: DimensionId = 'overworld',
  ): WorldObject | null {
    const dim = getDimensionData(world, dimension);
    if (!obj || typeof obj.id !== 'string' || !obj.id.trim()) return null;
    if (dim.objects.length >= MAX_OBJECTS_PER_WORLD) return null;
    if (dim.objects.some((o) => o.id === obj.id)) return null;
    if (!Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return null;

    const clean: WorldObject = {
      id: sanitizeText(obj.id, 64),
      elementId: sanitizeText(obj.elementId, 64, 'tree'),
      x: Math.max(20, Math.min(dim.width * 40 - 20, obj.x)),
      y: Math.max(20, Math.min(dim.height * 40 - 20, obj.y)),
      scale: Number.isFinite(obj.scale) ? Math.max(0.5, Math.min(2, obj.scale)) : 1,
      lit: Boolean(obj.lit),
      variant: Number.isFinite(obj.variant) ? Math.floor(obj.variant) % 8 : 0,
      placedBy: obj.placedBy ? sanitizeText(obj.placedBy, 28) : undefined,
      looted: Boolean(obj.looted),
    };
    dim.objects.push(clean);
    world.updatedAt = Date.now();
    return clean;
  }

  public removeObject(
    world: WorldData,
    objectId: string,
    dimension: DimensionId = 'overworld',
  ): boolean {
    const dim = getDimensionData(world, dimension);
    const idx = dim.objects.findIndex((o) => o.id === objectId);
    if (idx === -1) return false;
    dim.objects.splice(idx, 1);
    world.updatedAt = Date.now();
    return true;
  }

  public toggleObjectLit(
    world: WorldData,
    objectId: string,
    dimension: DimensionId = 'overworld',
  ): WorldObject | null {
    const dim = getDimensionData(world, dimension);
    const obj = dim.objects.find((o) => o.id === objectId);
    if (!obj) return null;
    obj.lit = !obj.lit;
    world.updatedAt = Date.now();
    return obj;
  }

  public markChestLooted(
    world: WorldData,
    objectId: string,
    dimension: DimensionId = 'overworld',
  ): boolean {
    const dim = getDimensionData(world, dimension);
    const obj = dim.objects.find((o) => o.id === objectId);
    if (!obj || obj.looted) return false;
    obj.looted = true;
    world.updatedAt = Date.now();
    return true;
  }

  public setChestStorage(
    world: WorldData,
    objectId: string,
    rawStorage: unknown,
    dimension: DimensionId = 'overworld',
  ): Array<InventorySlot | null> | null {
    const dim = getDimensionData(world, dimension);
    const obj = dim.objects.find((o) => o.id === objectId);
    if (!obj || !Array.isArray(rawStorage)) return null;
    const sanitized: Array<InventorySlot | null> = [];
    const maxSlots = 18;
    for (let i = 0; i < maxSlots; i += 1) {
      const entry = rawStorage[i];
      if (!entry || typeof entry !== 'object') {
        sanitized.push(null);
        continue;
      }
      const itemId = sanitizeText((entry as InventorySlot).itemId, 48);
      const count = Number((entry as InventorySlot).count);
      if (!itemId || !Number.isFinite(count) || count <= 0) {
        sanitized.push(null);
        continue;
      }
      const slot: InventorySlot = {
        itemId,
        count: Math.min(999, Math.max(1, Math.floor(count))),
      };
      const dur = Number((entry as InventorySlot).durability);
      if (Number.isFinite(dur) && dur >= 0) {
        slot.durability = Math.floor(dur);
      }
      sanitized.push(slot);
    }
    obj.storage = sanitized;
    world.updatedAt = Date.now();
    return sanitized;
  }

  public addCreatureIdempotent(
    world: WorldData,
    creature: LivingCreature,
    dimension: DimensionId = 'overworld',
  ): LivingCreature | null {
    const dim = getDimensionData(world, dimension);
    if (!creature || typeof creature.id !== 'string' || !creature.id.trim()) return null;
    if (dim.creatures.length >= MAX_CREATURES_PER_WORLD) return null;
    if (dim.creatures.some((c) => c.id === creature.id)) return null;
    if (!Number.isFinite(creature.x) || !Number.isFinite(creature.y)) return null;

    const clean: LivingCreature = {
      id: sanitizeText(creature.id, 64),
      elementId: sanitizeText(creature.elementId, 64, 'deer'),
      x: Math.max(40, Math.min(dim.width * 40 - 40, creature.x)),
      y: Math.max(40, Math.min(dim.height * 40 - 40, creature.y)),
      vx: 0,
      vy: 0,
      homeX: Math.max(40, Math.min(dim.width * 40 - 40, creature.homeX ?? creature.x)),
      homeY: Math.max(40, Math.min(dim.height * 40 - 40, creature.homeY ?? creature.y)),
      facing: Number.isFinite(creature.facing) ? creature.facing : 0,
      aiTimer: 1.5,
      mood: creature.mood ?? 'wander',
      hp: 16,
      maxHp: 16,
    };
    dim.creatures.push(clean);
    world.updatedAt = Date.now();
    return clean;
  }

  public removeCreature(
    world: WorldData,
    creatureId: string,
    dimension: DimensionId = 'overworld',
  ): boolean {
    const dim = getDimensionData(world, dimension);
    const idx = dim.creatures.findIndex((c) => c.id === creatureId);
    if (idx === -1) return false;
    dim.creatures.splice(idx, 1);
    world.updatedAt = Date.now();
    return true;
  }

  public damageHostile(
    world: WorldData,
    hostileId: string,
    damage: number,
    dimension: DimensionId = 'overworld',
  ): { hostileId: string; hp: number; defeated: boolean; isBoss: boolean; archetype: string } | null {
    const dim = getDimensionData(world, dimension);
    const idx = dim.hostiles.findIndex((h) => h.id === hostileId);
    if (idx === -1) return null;
    const h = dim.hostiles[idx];
    const cleanDmg = Math.max(1, Math.min(100, Math.round(damage)));
    h.hp = Math.max(0, h.hp - cleanDmg);
    const defeated = h.hp <= 0;
    if (defeated) {
      dim.hostiles.splice(idx, 1);
      if (h.isBoss) {
        if (!world.defeatedBosses) world.defeatedBosses = [];
        if (!world.defeatedBosses.includes(h.archetype)) {
          world.defeatedBosses.push(h.archetype);
        }
      }
    }
    world.updatedAt = Date.now();
    return {
      hostileId: h.id,
      hp: h.hp,
      defeated,
      isBoss: h.isBoss,
      archetype: h.archetype,
    };
  }

  public unlockDiscovery(
    world: WorldData,
    elementId: string,
    customElement?: ElementDef,
    recipe?: DiscoveryRecipeLog,
  ): boolean {
    const cleanId = sanitizeText(elementId, 64);
    if (!cleanId) return false;
    if (customElement && customElement.id === cleanId && !world.customElements[cleanId]) {
      if (Object.keys(world.customElements).length < MAX_DISCOVERIES_PER_WORLD) {
        world.customElements[cleanId] = customElement;
      }
    }
    let newlyAdded = false;
    if (!world.discoveredIds.includes(cleanId) && world.discoveredIds.length < MAX_DISCOVERIES_PER_WORLD) {
      world.discoveredIds.push(cleanId);
      newlyAdded = true;
    }
    if (recipe) {
      world.recipeLog = [
        {
          a: sanitizeText(recipe.a, 64),
          b: sanitizeText(recipe.b, 64),
          result: cleanId,
          discoveredBy: sanitizeText(recipe.discoveredBy, 28, 'Explorer'),
          timestamp: Date.now(),
        },
        ...world.recipeLog.slice(0, 39),
      ];
    }
    world.updatedAt = Date.now();
    return newlyAdded;
  }

  public unlockSecret(
    world: WorldData,
    secretId: string,
    dimension: DimensionId = 'overworld',
  ): boolean {
    const dim = getDimensionData(world, dimension);
    const secret = dim.secrets.find((s) => s.id === secretId);
    if (!secret || secret.discovered) return false;
    secret.discovered = true;
    this.unlockDiscovery(world, secret.rewardElementId);
    return true;
  }

  public updateEnvironment(world: WorldData, patch: Partial<WorldEnvironment>): WorldEnvironment {
    if (typeof patch.timeOfDay === 'number' && Number.isFinite(patch.timeOfDay)) {
      world.env.timeOfDay = ((patch.timeOfDay % 1) + 1) % 1;
    }
    if (typeof patch.autoCycle === 'boolean') {
      world.env.autoCycle = patch.autoCycle;
    }
    if (typeof patch.weather === 'string' && VALID_WEATHERS.has(patch.weather)) {
      world.env.weather = patch.weather as WorldEnvironment['weather'];
    }
    world.updatedAt = Date.now();
    return world.env;
  }

  public updateWorldMetadata(world: WorldData, name?: unknown): WorldData {
    if (typeof name === 'string') {
      world.name = sanitizeText(name, 48, world.name);
      world.updatedAt = Date.now();
      this.saveWorldToDisk(world);
    }
    return world;
  }
}
