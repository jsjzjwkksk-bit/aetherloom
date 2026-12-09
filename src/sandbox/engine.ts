import { GameAudio } from './audio';
import { FloaterPool, ParticlePool } from './particles';
import { pickText, UI_STRINGS, type Language } from '../i18n/translations';
import {
  checkNearbySecrets,
  findNearestCreature,
  findNearestHostile,
  findNearestObject,
  findPairedPortal,
  isNpcVisual,
  stepHostileEntities,
  stepLivingEcosystem,
} from './ecosystem';
import { combineElements, getElementDef, TERRAIN_COLORS } from './elements';
import { MultiplayerClient } from './multiplayerClient';
import { computeNightFactor, renderOpenWorld, renderWorldMinimap } from './renderer';
import {
  addItemToInventory,
  applyArmorMitigation,
  buildProgressionGoals,
  computeArmorDefense,
  countItemInInventory,
  CRAFTING_RECIPES,
  craftRecipe,
  createEmptyEquipment,
  createStarterInventory,
  DIMENSION_META,
  getDungeonChestLoot,
  getHarvestDropsForObject,
  getHostileLoot,
  getItemDef,
  getToolStats,
  HOTBAR_SIZE,
  PORTAL_ACTIVATION_COSTS,
  removeItemFromInventory,
  SURVIVAL_ITEMS,
} from './survivalData';
import {
  OPEN_WORLD_H,
  OPEN_WORLD_W,
  TILE_SIZE,
  type ActiveBossHud,
  type ArmorSlotType,
  type ChatMessage,
  type ConnectionState,
  type CraftingStation,
  type DimensionId,
  type DiscoveryRecipeLog,
  type DroppedItem,
  type ElementDef,
  type EquipmentState,
  type GameMode,
  type HostileProjectile,
  type InventorySlot,
  type LivingCreature,
  type MiningProgress,
  type ProgressionGoal,
  type RemotePlayer,
  type SandboxHudSnapshot,
  type SandboxToolMode,
  type SculptStampId,
  type TerrainType,
  type TileDelta,
  type WeatherType,
  type WorldData,
  type WorldObject,
} from './types';
import {
  applySculptStamp,
  createHostileEntity,
  generateOpenWorld,
  getDimensionData,
  getDimensionTerrainAt,
  isWalkableTerrain,
  migrateWorldData,
  setDimensionTerrainAt,
  terrainToBiome,
} from './worldGen';

export interface AetherloomCallbacks {
  onHudChange: (snapshot: SandboxHudSnapshot) => void;
  onWorldInventoryChange: (
    discoveredIds: string[],
    customElements: Record<string, ElementDef>,
    recipeLog: DiscoveryRecipeLog[],
  ) => void;
  onChatChange: (messages: ChatMessage[]) => void;
  onElementSampled?: (elementId: string) => void;
  onOpenStation?: (station: CraftingStation) => void;
  onOpenChest?: (chestId: string) => void;
  onChestChange?: (chestId: string, storage: Array<InventorySlot | null>) => void;
}

const PLAYER_NAME_KEY = 'aetherloom_player_name_v1';
const TAB_PLAYER_ID_KEY = 'aetherloom_tab_player_id_v1';

function getOrCreatePlayerId(): string {
  try {
    const existing = window.sessionStorage.getItem(TAB_PLAYER_ID_KEY);
    if (existing) return existing;
    const fresh = `exp_${Date.now().toString(36)}_${Math.floor(Math.random() * 999999).toString(36)}`;
    window.sessionStorage.setItem(TAB_PLAYER_ID_KEY, fresh);
    return fresh;
  } catch {
    return `exp_${Date.now().toString(36)}_${Math.floor(Math.random() * 999999).toString(36)}`;
  }
}

export function loadSavedPlayerName(): string {
  try {
    const saved = window.localStorage.getItem(PLAYER_NAME_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 24);
  } catch {
    // ignore
  }
  return `Explorer-${Math.floor(100 + Math.random() * 899)}`;
}

export function savePlayerName(name: string): void {
  try {
    window.localStorage.setItem(PLAYER_NAME_KEY, name.trim().slice(0, 24));
  } catch {
    // ignore
  }
}

export class AetherloomEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private readonly callbacks: AetherloomCallbacks;
  private readonly audio = new GameAudio();
  private readonly particles = new ParticlePool(420);
  private readonly floaters = new FloaterPool(42);
  private readonly net: MultiplayerClient;

  private rafId: number | null = null;
  private lastTs = 0;
  private timeSec = 0;
  private viewportW = 1280;
  private viewportH = 800;
  private activePlay = false;
  private paused = false;
  private lang: Language = 'en';

  // World & Exploration State
  private world: WorldData;
  private activeDimension: DimensionId = 'overworld';
  private visitedDimensions = new Set<DimensionId>(['overworld']);
  private playerId: string;
  private playerName: string;
  private playerColor = '#F59E0B';
  private playerX: number;
  private playerY: number;
  private playerFacing = 0;
  private walkPhase = 0;
  private camX: number;
  private camY: number;
  private zoom = 1;

  // Survival Gameplay State
  private hp = 20;
  private maxHp = 20;
  private hunger = 20;
  private maxHunger = 20;
  private xp = 0;
  private level = 1;
  private isDead = false;
  private respawnPoint: { dimension: DimensionId; x: number; y: number };
  private inventory: Array<InventorySlot | null> = createStarterInventory();
  private equipment: EquipmentState = createEmptyEquipment();
  private hotbarIndex = 0;
  private hasPlacedWorkbench = false;
  private hasPlacedFurnace = false;
  private drops: DroppedItem[] = [];
  private projectiles: HostileProjectile[] = [];
  private miningState: {
    targetId: string;
    x: number;
    y: number;
    elapsed: number;
    required: number;
    label: string;
    hitPulse: number;
    strikeTimer: number;
    strikeAngle: number;
    materialKind: 'wood' | 'stone' | 'ore' | 'foliage' | 'crystal';
  } | null = null;
  private attackSwingTimer = 0;
  private attackCooldown = 0;
  private eatAnimTimer = 0;
  private eatItemId: string | null = null;
  private footstepAcc = 0;
  private ambientParticleAcc = 0;
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private invulnTimer = 0;
  private knockVx = 0;
  private knockVy = 0;
  private hungerDrainAcc = 0;
  private regenTimer = 0;
  private starveTimer = 0;
  private lavaTickTimer = 0;
  private nightSpawnTimer = 6;
  private tierWarnCooldown = 0;

  // Creative Input & Building State
  private keys = new Set<string>();
  private pointerDown = false;
  private hoverWx = 0;
  private hoverWy = 0;
  private lastPaintTileKey = '';
  private tool: SandboxToolMode = 'explore';
  private brushSize: 1 | 2 | 3 = 1;
  private selectedTerrain: TerrainType = 'shallow_water';
  private selectedElementId = 'cottage';
  private selectedStamp: SculptStampId = 'forest';

  // Multiplayer State
  private connection: ConnectionState = 'offline';
  private remotePlayers = new Map<string, RemotePlayer>();
  private chatLog: ChatMessage[] = [];
  private netMoveTimer = 0;
  private hudSyncTimer = 0;
  private minimapTimer = 0;
  private toastSeq = 0;
  private toast: { text: string; accent: string; id: number } | null = null;
  private toastTimer = 0;
  private npcHintCursor = 0;

  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: AetherloomCallbacks, initialLang: Language) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.lang = initialLang;
    this.playerId = getOrCreatePlayerId();
    this.playerName = loadSavedPlayerName();

    this.world = generateOpenWorld({
      id: 'sunlit-realm',
      roomCode: 'AETHER',
      name: 'Sunlit Realm',
      seed: 42108,
      preset: 'balanced',
      mode: 'survival',
    });
    this.playerX = this.world.spawnX;
    this.playerY = this.world.spawnY;
    this.camX = this.world.spawnX;
    this.camY = this.world.spawnY;
    this.hoverWx = this.world.spawnX;
    this.hoverWy = this.world.spawnY;
    this.respawnPoint = {
      dimension: 'overworld',
      x: this.world.spawnX,
      y: this.world.spawnY,
    };

    this.net = new MultiplayerClient({
      getWorldSnapshot: () => this.world,
      onConnectionChange: (state) => {
        this.connection = state;
        this.pushHud();
      },
      onRoomInit: ({ playerId, color, world, players, chat }) => {
        this.playerId = playerId;
        this.playerColor = color;
        this.loadWorldObject(world, false);
        this.remotePlayers.clear();
        for (const p of players) {
          this.remotePlayers.set(p.id, {
            ...p,
            dimension: p.dimension ?? 'overworld',
            targetX: p.x,
            targetY: p.y,
          });
        }
        this.chatLog = chat;
        this.callbacks.onChatChange([...this.chatLog]);
        this.pushHud();
      },
      onPlayerJoined: (player) => {
        this.remotePlayers.set(player.id, {
          ...player,
          dimension: player.dimension ?? 'overworld',
          targetX: player.x,
          targetY: player.y,
        });
        this.pushSystemChat(
          `${player.name} ${pickText(UI_STRINGS.joinedWorldMsg, this.lang)}`,
          player.color,
        );
        this.pushHud();
      },
      onPlayerMoved: (player) => {
        const existing = this.remotePlayers.get(player.id);
        if (existing) {
          existing.targetX = player.x;
          existing.targetY = player.y;
          existing.facing = player.facing;
          existing.tool = player.tool;
          existing.dimension = player.dimension ?? 'overworld';
          existing.equippedItemId = player.equippedItemId;
          existing.hp = player.hp;
          existing.maxHp = player.maxHp;
          existing.cursorX = player.cursorX;
          existing.cursorY = player.cursorY;
          existing.name = player.name;
          existing.color = player.color;
        } else {
          this.remotePlayers.set(player.id, {
            ...player,
            dimension: player.dimension ?? 'overworld',
            targetX: player.x,
            targetY: player.y,
          });
          this.pushHud();
        }
      },
      onPlayerAttacked: (playerId, dimension, facing) => {
        const rp = this.remotePlayers.get(playerId);
        if (rp && dimension === this.activeDimension) {
          rp.facing = facing;
          rp.attackFlash = 0.22;
        }
      },
      onPlayerLeft: (playerId, name) => {
        const existing = this.remotePlayers.get(playerId);
        this.remotePlayers.delete(playerId);
        if (name || existing?.name) {
          this.pushSystemChat(
            `${name || existing?.name} ${pickText(UI_STRINGS.leftWorldMsg, this.lang)}`,
            existing?.color ?? '#94A3B8',
          );
        }
        this.pushHud();
      },
      onTilesPainted: (deltas, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        for (const d of deltas) {
          setDimensionTerrainAt(dim, d.tx, d.ty, d.terrain);
        }
        if (dimension === this.activeDimension) this.minimapTimer = 0;
      },
      onObjectPlaced: (obj, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        if (!dim.objects.some((o) => o.id === obj.id)) {
          dim.objects.push(obj);
          if (dimension === this.activeDimension) {
            this.particles.burst(obj.x, obj.y, 8, 20, 75, '#FDE68A', 2.5, 4.5, 0.25, 0.45);
          }
          this.pushHud();
        }
      },
      onObjectRemoved: (objectId, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        const idx = dim.objects.findIndex((o) => o.id === objectId);
        if (idx !== -1) {
          const removed = dim.objects[idx];
          dim.objects.splice(idx, 1);
          if (dimension === this.activeDimension) {
            this.particles.burst(removed.x, removed.y, 7, 15, 60, '#CBD5E1');
          }
          this.pushHud();
        }
      },
      onObjectLitToggled: (objectId, lit, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        const obj = dim.objects.find((o) => o.id === objectId);
        if (obj) obj.lit = lit;
      },
      onChestLooted: (objectId, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        const obj = dim.objects.find((o) => o.id === objectId);
        if (obj) obj.looted = true;
      },
      onChestStorageUpdated: (objectId, storage, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        const obj = dim.objects.find((o) => o.id === objectId);
        if (obj) {
          obj.storage = storage;
          if (dimension === this.activeDimension) {
            this.callbacks.onChestChange?.(objectId, [...storage]);
          }
        }
      },
      onCreatureSpawned: (creature, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        if (!dim.creatures.some((c) => c.id === creature.id)) {
          dim.creatures.push(creature);
          if (dimension === this.activeDimension) {
            this.particles.burst(creature.x, creature.y, 10, 20, 80, '#5EEAD4');
          }
          this.pushHud();
        }
      },
      onCreatureRemoved: (creatureId, dimension) => {
        const dim = getDimensionData(this.world, dimension);
        const idx = dim.creatures.findIndex((c) => c.id === creatureId);
        if (idx !== -1) {
          dim.creatures.splice(idx, 1);
          this.pushHud();
        }
      },
      onHostileDamaged: ({ hostileId, hp, defeated, isBoss, archetype, dimension }) => {
        const dim = getDimensionData(this.world, dimension);
        const idx = dim.hostiles.findIndex((h) => h.id === hostileId);
        if (idx !== -1) {
          const h = dim.hostiles[idx];
          h.hp = hp;
          h.hitFlash = 0.14;
          if (defeated) {
            h.aiState = 'ko';
            h.koTimer = 0.36;
          }
        }
        if (defeated && isBoss) {
          if (!this.world.defeatedBosses) this.world.defeatedBosses = [];
          if (!this.world.defeatedBosses.includes(archetype)) {
            this.world.defeatedBosses.push(archetype);
          }
        }
        this.pushHud();
      },
      onBossDefeated: (archetype, _dimension, byName) => {
        if (!this.world.defeatedBosses) this.world.defeatedBosses = [];
        if (!this.world.defeatedBosses.includes(archetype)) {
          this.world.defeatedBosses.push(archetype);
        }
        const label =
          archetype === 'boss_aether_leviathan'
            ? pickText({ en: 'Aether Leviathan', ar: 'تنّين الأثير' }, this.lang)
            : pickText({ en: 'Ashen Overlord', ar: 'سيّد الرماد' }, this.lang);
        this.showToast(`${byName}: ${label}!`, '#FDE047');
        this.audio.playDiscovery();
        this.pushHud();
      },
      onDiscoveryUnlocked: ({ elementId, customElement, recipe, newlyAdded, byName, byColor }) => {
        if (customElement && !this.world.customElements[customElement.id]) {
          this.world.customElements[customElement.id] = customElement;
        }
        if (!this.world.discoveredIds.includes(elementId)) {
          this.world.discoveredIds.push(elementId);
        }
        if (recipe) {
          this.world.recipeLog = [recipe, ...this.world.recipeLog.slice(0, 39)];
        }
        const def = getElementDef(elementId, this.world.customElements);
        if (def && newlyAdded) {
          const itemLabel = pickText(def.name, this.lang);
          this.showToast(`${byName} ${pickText(UI_STRINGS.discoveredMsg, this.lang)} ${itemLabel}`, byColor);
          this.pushSystemChat(
            `${byName} ${pickText(UI_STRINGS.discoveredMsg, this.lang)} ${itemLabel}`,
            byColor,
            'discovery',
          );
          this.audio.playDiscovery();
        }
        this.pushInventory();
        this.pushHud();
      },
      onSecretUnlocked: (secretId, dimension, byName) => {
        const dim = getDimensionData(this.world, dimension);
        const s = dim.secrets.find((sec) => sec.id === secretId);
        if (s && !s.discovered) {
          s.discovered = true;
          if (!this.world.discoveredIds.includes(s.rewardElementId)) {
            this.world.discoveredIds.push(s.rewardElementId);
          }
          this.showToast(`${byName}: ${pickText(s.title, this.lang)}`, '#FDE047');
          this.pushInventory();
          this.pushHud();
        }
      },
      onEnvUpdated: (env) => {
        this.world.env = { ...env };
        this.pushHud();
      },
      onChatMessage: (message) => {
        this.chatLog = [...this.chatLog.slice(-49), message];
        this.callbacks.onChatChange(this.chatLog);
      },
      onRoomError: (message) => {
        this.showToast(message, '#F87171');
      },
    });

    this.attachEvents();
    this.handleResize();
    this.pushInventory();
    this.pushHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
    this.minimapTimer = 0;
  }

  public setLanguage(lang: Language): void {
    this.lang = lang;
    this.pushHud();
  }

  public setPlayerName(name: string): void {
    const clean = name.trim().slice(0, 24);
    if (!clean) return;
    this.playerName = clean;
    savePlayerName(clean);
    if (this.connection === 'connected') {
      this.net.connect({
        worldId: this.world.id,
        playerId: this.playerId,
        name: this.playerName,
        color: this.playerColor,
      });
    }
  }

  public getPlayerName(): string {
    return this.playerName;
  }

  public getWorldSnapshot(): WorldData {
    return this.world;
  }

  public getChestStorage(chestId: string): Array<InventorySlot | null> {
    const dim = getDimensionData(this.world, this.activeDimension);
    const obj = dim.objects.find((o) => o.id === chestId);
    if (!obj) return Array.from({ length: 18 }, () => null);
    if (!Array.isArray(obj.storage) || obj.storage.length < 18) {
      const next = Array.from({ length: 18 }, (_, i) => obj.storage?.[i] ?? null);
      obj.storage = next;
    }
    return [...obj.storage];
  }

  public depositToChest(chestId: string, invIndex: number, moveAll = true): boolean {
    const dim = getDimensionData(this.world, this.activeDimension);
    const obj = dim.objects.find((o) => o.id === chestId);
    const src = this.inventory[invIndex];
    if (!obj || !src || src.count <= 0) return false;

    if (!Array.isArray(obj.storage) || obj.storage.length < 18) {
      obj.storage = Array.from({ length: 18 }, (_, i) => obj.storage?.[i] ?? null);
    }

    const amount = moveAll ? src.count : 1;
    const added = addItemToInventory(obj.storage, src.itemId, amount);
    if (added <= 0) return false;

    src.count -= added;
    if (src.count <= 0) {
      this.inventory[invIndex] = null;
    }
    this.net.sendChestStorage(obj.id, obj.storage, this.activeDimension);
    this.audio.playPickup(2);
    this.callbacks.onChestChange?.(obj.id, [...obj.storage]);
    this.pushHud();
    return true;
  }

  public withdrawFromChest(chestId: string, chestIndex: number, moveAll = true): boolean {
    const dim = getDimensionData(this.world, this.activeDimension);
    const obj = dim.objects.find((o) => o.id === chestId);
    if (!obj || !Array.isArray(obj.storage)) return false;
    const src = obj.storage[chestIndex];
    if (!src || src.count <= 0) return false;

    const amount = moveAll ? src.count : 1;
    const added = addItemToInventory(this.inventory, src.itemId, amount);
    if (added <= 0) return false;

    src.count -= added;
    if (src.count <= 0) {
      obj.storage[chestIndex] = null;
    }
    this.net.sendChestStorage(obj.id, obj.storage, this.activeDimension);
    this.audio.playPickup(3);
    this.callbacks.onChestChange?.(obj.id, [...obj.storage]);
    this.pushHud();
    return true;
  }

  public getProgressionGoals(): ProgressionGoal[] {
    return buildProgressionGoals({
      inventory: this.inventory,
      equipment: this.equipment,
      visitedDimensions: this.visitedDimensions,
      defeatedBosses: this.world.defeatedBosses ?? [],
      discoveredCount: this.world.discoveredIds.length,
      hasPlacedWorkbench: this.hasPlacedWorkbench,
      hasPlacedFurnace: this.hasPlacedFurnace,
    });
  }

  public connectToWorld(target: { worldId?: string; roomCode?: string }): void {
    this.net.connect({
      worldId: target.worldId,
      roomCode: target.roomCode,
      playerId: this.playerId,
      name: this.playerName,
      color: this.playerColor,
    });
  }

  public switchQuickMode(mode: GameMode): void {
    const targetId = mode === 'creative' ? 'creative-atelier' : 'sunlit-realm';
    this.connectToWorld({ worldId: targetId });
    this.enterPlay(true);
  }

  public loadWorldObject(world: WorldData, connectNet = true): void {
    this.world = migrateWorldData(world);
    this.activeDimension = 'overworld';
    this.visitedDimensions = new Set<DimensionId>(['overworld']);
    this.playerX = this.world.spawnX;
    this.playerY = this.world.spawnY;
    this.camX = this.world.spawnX;
    this.camY = this.world.spawnY;
    this.respawnPoint = {
      dimension: 'overworld',
      x: this.world.spawnX,
      y: this.world.spawnY,
    };
    this.hp = this.maxHp;
    this.hunger = this.maxHunger;
    this.isDead = false;
    this.drops = [];
    this.projectiles = [];
    this.miningState = null;
    this.particles.clear();
    this.floaters.clear();
    this.minimapTimer = 0;

    // Detect if a workbench or furnace already exists in this world
    const ow = getDimensionData(this.world, 'overworld');
    this.hasPlacedWorkbench = ow.objects.some((o) => o.elementId === 'workbench');
    this.hasPlacedFurnace = ow.objects.some((o) => o.elementId === 'furnace');

    this.pushInventory();
    this.pushHud();
    if (connectNet) {
      this.connectToWorld({ worldId: this.world.id });
    }
  }

  public enterPlay(fromUserGesture = true): void {
    if (fromUserGesture) this.audio.unlock();
    this.activePlay = true;
    this.paused = false;
    this.keys.clear();
    this.pointerDown = false;
    document.body.dataset.state = this.isDead ? 'gameover' : 'playing';
    this.pushHud();
  }

  public returnToTitle(): void {
    this.activePlay = false;
    this.paused = false;
    this.keys.clear();
    this.pointerDown = false;
    document.body.dataset.state = 'title';
    this.pushHud();
  }

  public setPaused(paused: boolean): void {
    if (!this.activePlay) return;
    this.paused = paused;
    this.keys.clear();
    this.pointerDown = false;
    this.miningState = null;
    document.body.dataset.state = paused ? 'paused' : this.isDead ? 'gameover' : 'playing';
    this.pushHud();
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.pushHud();
    return muted;
  }

  // === SURVIVAL INVENTORY, CRAFTING & DIMENSION ACTIONS ===

  public selectHotbarSlot(index: number): void {
    if (index < 0 || index >= HOTBAR_SIZE) return;
    this.hotbarIndex = index;
    this.miningState = null;
    this.pushHud();
  }

  public swapInventorySlots(a: number, b: number): void {
    if (a < 0 || b < 0 || a >= this.inventory.length || b >= this.inventory.length || a === b) return;
    const temp = this.inventory[a];
    this.inventory[a] = this.inventory[b];
    this.inventory[b] = temp;
    this.pushHud();
  }

  public equipOrUseSlot(index: number): void {
    const slot = this.inventory[index];
    if (!slot) return;
    const def = getItemDef(slot.itemId);
    if (!def) return;

    if (def.category === 'food') {
      this.consumeFoodSlot(index);
      return;
    }

    if (def.armorSlot) {
      const prev = this.equipment[def.armorSlot];
      this.equipment[def.armorSlot] = def.id;
      if (prev) {
        this.inventory[index] = { itemId: prev, count: 1 };
      } else {
        this.inventory[index] = null;
      }
      this.audio.playPlace();
      this.showToast(`${pickText(UI_STRINGS.equippedMsg, this.lang)}: ${pickText(def.name, this.lang)}`, def.accentColor);
      this.pushHud();
      return;
    }

    // Move backpack item to active hotbar slot if clicked from backpack
    if (index >= HOTBAR_SIZE) {
      this.swapInventorySlots(index, this.hotbarIndex);
    } else {
      this.selectHotbarSlot(index);
    }
  }

  public unequipArmor(slotType: ArmorSlotType): void {
    const id = this.equipment[slotType];
    if (!id) return;
    const added = addItemToInventory(this.inventory, id, 1);
    if (added > 0) {
      this.equipment[slotType] = null;
      this.audio.playPlace();
      this.pushHud();
    }
  }

  public eatHeldOrBestFood(): boolean {
    const held = this.inventory[this.hotbarIndex];
    if (held && getItemDef(held.itemId)?.category === 'food') {
      return this.consumeFoodSlot(this.hotbarIndex);
    }
    for (let i = 0; i < this.inventory.length; i++) {
      const s = this.inventory[i];
      if (s && getItemDef(s.itemId)?.category === 'food') {
        return this.consumeFoodSlot(i);
      }
    }
    return false;
  }

  private consumeFoodSlot(index: number): boolean {
    const slot = this.inventory[index];
    if (!slot) return false;
    const def = getItemDef(slot.itemId);
    if (!def || def.category !== 'food') return false;
    if (this.hunger >= this.maxHunger && this.hp >= this.maxHp) {
      this.showToast(pickText(UI_STRINGS.alreadyFullMsg, this.lang), '#94A3B8');
      return false;
    }
    const hGain = def.hungerRestore ?? 0;
    const hpGain = def.healRestore ?? 0;
    this.hunger = Math.min(this.maxHunger, this.hunger + hGain);
    this.hp = Math.min(this.maxHp, this.hp + hpGain);
    slot.count -= 1;
    if (slot.count <= 0) this.inventory[index] = null;

    // Trigger live eating animation (food sprite lifts to mouth + crumbs + warm heal ring!)
    this.eatAnimTimer = 0.65;
    this.eatItemId = def.id;
    this.audio.playPickup(3);
    this.particles.burst(this.playerX, this.playerY - 12, 8, 22, 68, def.accentColor, 2.2, 4.0, 0.24, 0.48, 'shard', 140);
    this.particles.spawn(this.playerX, this.playerY - 4, 0, 0, 12, 0.45, '#4ADE80', 'ring');
    this.particles.burst(this.playerX, this.playerY - 6, 7, 16, 56, '#4ADE80', 2.0, 3.8, 0.25, 0.52);

    const healText =
      hpGain > 0 && hGain > 0
        ? this.lang === 'ar'
          ? `+${hpGain} صحة · +${hGain} طعام`
          : `+${hpGain} HP · +${hGain} Food`
        : hpGain > 0
          ? this.lang === 'ar'
            ? `+${hpGain} صحة`
            : `+${hpGain} HP`
          : this.lang === 'ar'
            ? `+${hGain} طعام`
            : `+${hGain} Food`;
    this.floaters.spawn(this.playerX, this.playerY - 26, healText, '#4ADE80', 1.0);
    this.pushHud();
    return true;
  }

  public craftSurvivalRecipe(recipeId: string): boolean {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    const { nearWorkbench, nearFurnace } = this.computeStationProximity();
    const ok = craftRecipe(this.inventory, recipe, nearWorkbench, nearFurnace);
    if (!ok) return false;
    const outDef = getItemDef(recipe.outputItemId);
    this.audio.playDiscovery();
    this.particles.burst(this.playerX, this.playerY, 12, 22, 85, outDef?.accentColor ?? '#FDE047');
    if (outDef) {
      this.floaters.spawn(
        this.playerX,
        this.playerY - 24,
        `+${recipe.outputCount} ${pickText(outDef.name, this.lang)}`,
        '#FDE047',
        1.0,
      );
    }
    this.gainXp(6);
    this.pushHud();
    return true;
  }

  public enterDimension(target: DimensionId): void {
    const dim = getDimensionData(this.world, target);
    this.activeDimension = target;
    this.visitedDimensions.add(target);
    this.playerX = dim.spawnX;
    this.playerY = dim.spawnY;
    this.camX = dim.spawnX;
    this.camY = dim.spawnY;
    this.drops = [];
    this.projectiles = [];
    this.miningState = null;
    this.minimapTimer = 0;
    this.audio.playPortal();
    const meta = DIMENSION_META[target];
    this.particles.burst(this.playerX, this.playerY, 24, 35, 145, meta.accent, 3, 6, 0.35, 0.7);
    this.showToast(
      `${pickText(UI_STRINGS.enteredDimensionMsg, this.lang)} ${pickText(meta.name, this.lang)}`,
      meta.accent,
    );
    this.pushHud();
  }

  public respawnPlayer(): void {
    this.isDead = false;
    this.hp = this.maxHp;
    this.hunger = this.maxHunger;
    this.invulnTimer = 1.6;
    this.activeDimension = this.respawnPoint.dimension;
    this.playerX = this.respawnPoint.x;
    this.playerY = this.respawnPoint.y;
    this.camX = this.playerX;
    this.camY = this.playerY;
    this.projectiles = [];
    this.miningState = null;
    document.body.dataset.state = 'playing';
    this.audio.playPortal();
    this.particles.burst(this.playerX, this.playerY, 20, 30, 120, '#4ADE80', 3, 5.5, 0.3, 0.65);
    this.pushHud();
  }

  // === CREATIVE WORLDBUILDER CONTROLS ===

  public setTool(tool: SandboxToolMode): void {
    this.tool = tool;
    this.pushHud();
  }

  public setBrushSize(size: 1 | 2 | 3): void {
    this.brushSize = size;
    this.pushHud();
  }

  public setSelectedTerrain(terrain: TerrainType): void {
    this.selectedTerrain = terrain;
    this.tool = 'terrain';
    this.pushHud();
  }

  public setSelectedElement(elementId: string): void {
    this.selectedElementId = elementId;
    this.tool = 'place';
    this.pushHud();
  }

  public setSelectedStamp(stamp: SculptStampId): void {
    this.selectedStamp = stamp;
    this.tool = 'stamp';
    this.pushHud();
  }

  public setTimeOfDay(timeOfDay: number): void {
    this.world.env.timeOfDay = ((timeOfDay % 1) + 1) % 1;
    this.net.sendEnv({ timeOfDay: this.world.env.timeOfDay });
    this.pushHud();
  }

  public setAutoCycle(autoCycle: boolean): void {
    this.world.env.autoCycle = autoCycle;
    this.net.sendEnv({ autoCycle });
    this.pushHud();
  }

  public setWeather(weather: WeatherType): void {
    this.world.env.weather = weather;
    this.net.sendEnv({ weather });
    this.pushHud();
  }

  public setZoom(nextZoom: number): void {
    this.zoom = Math.max(0.55, Math.min(1.65, nextZoom));
    this.pushHud();
  }

  public teleportToNormalized(nx: number, ny: number): void {
    const x = Math.max(TILE_SIZE * 2, Math.min(OPEN_WORLD_W - TILE_SIZE * 2, nx * OPEN_WORLD_W));
    const y = Math.max(TILE_SIZE * 2, Math.min(OPEN_WORLD_H - TILE_SIZE * 2, ny * OPEN_WORLD_H));
    this.playerX = x;
    this.playerY = y;
    this.camX = x;
    this.camY = y;
    this.particles.burst(x, y, 12, 20, 90, '#5EEAD4', 2.5, 4.5, 0.25, 0.5);
    this.audio.playPortal();
    this.pushHud();
  }

  public sendChatMessage(text: string): void {
    const clean = text.trim().slice(0, 240);
    if (!clean) return;
    if (this.connection === 'connected') {
      this.net.sendChat(clean);
    } else {
      const localMsg: ChatMessage = {
        id: `local_${Date.now().toString(36)}`,
        sender: this.playerName,
        color: this.playerColor,
        text: clean,
        kind: 'chat',
        timestamp: Date.now(),
      };
      this.chatLog = [...this.chatLog.slice(-49), localMsg];
      this.callbacks.onChatChange(this.chatLog);
    }
  }

  public combineInCrucible(
    idA: string,
    idB: string,
  ): { element: ElementDef; isNew: boolean } | null {
    this.audio.unlock();
    const outcome = combineElements(idA, idB, this.world.customElements);
    if (!outcome) return null;
    const el = outcome.element;
    if (el.isSynthesized && !this.world.customElements[el.id]) {
      this.world.customElements[el.id] = el;
    }
    const isNew = !this.world.discoveredIds.includes(el.id);
    if (isNew) {
      this.world.discoveredIds.push(el.id);
    }
    const logEntry: DiscoveryRecipeLog = {
      a: idA,
      b: idB,
      result: el.id,
      discoveredBy: this.playerName,
      timestamp: Date.now(),
    };
    this.world.recipeLog = [logEntry, ...this.world.recipeLog.slice(0, 39)];

    this.net.sendDiscovery(el.id, el.isSynthesized ? el : undefined, logEntry);

    if (isNew) {
      this.audio.playDiscovery();
      this.particles.burst(this.playerX, this.playerY, 24, 45, 160, el.color, 3, 6, 0.35, 0.7);
      this.floaters.spawn(
        this.playerX,
        this.playerY - 26,
        `${pickText(UI_STRINGS.newDiscovery, this.lang)}: ${pickText(el.name, this.lang)}`,
        '#FDE047',
        1.15,
      );
      this.showToast(
        `${pickText(UI_STRINGS.newDiscovery, this.lang)}: ${pickText(el.name, this.lang)}`,
        el.color,
      );
      // In Survival mode, discovering a matching Survival item grants 1x bonus blueprint item!
      if (this.world.mode === 'survival' && SURVIVAL_ITEMS[el.id]) {
        addItemToInventory(this.inventory, el.id, 1);
      }
      this.gainXp(12);
    } else {
      this.audio.playPlace();
    }

    this.pushInventory();
    this.pushHud();
    return { element: el, isNew };
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    const needed = this.level * 35;
    if (this.xp >= needed) {
      this.xp -= needed;
      this.level += 1;
      this.hp = Math.min(this.maxHp, this.hp + 4);
      this.floaters.spawn(
        this.playerX,
        this.playerY - 34,
        this.lang === 'ar' ? `مستوى ${this.level}!` : `LV ${this.level}!`,
        '#FDE047',
        1.2,
      );
      this.audio.playDiscovery();
    }
  }

  private computeStationProximity(): { nearWorkbench: boolean; nearFurnace: boolean } {
    const dim = getDimensionData(this.world, this.activeDimension);
    let nearWorkbench = false;
    let nearFurnace = false;
    for (let i = 0; i < dim.objects.length; i++) {
      const o = dim.objects[i];
      if (o.elementId !== 'workbench' && o.elementId !== 'furnace') continue;
      if (Math.hypot(o.x - this.playerX, o.y - this.playerY) <= 135) {
        if (o.elementId === 'workbench') nearWorkbench = true;
        if (o.elementId === 'furnace') nearFurnace = true;
      }
    }
    return { nearWorkbench, nearFurnace };
  }

  private findActiveBossHud(): ActiveBossHud | null {
    const dim = getDimensionData(this.world, this.activeDimension);
    for (let i = 0; i < dim.hostiles.length; i++) {
      const h = dim.hostiles[i];
      if (!h.isBoss || h.aiState === 'ko') continue;
      if (Math.hypot(h.x - this.playerX, h.y - this.playerY) <= 560) {
        return {
          id: h.id,
          name: h.name,
          hp: h.hp,
          maxHp: h.maxHp,
          archetype: h.archetype,
        };
      }
    }
    return null;
  }

  private pushSystemChat(
    text: string,
    color: string,
    kind: 'system' | 'discovery' | 'boss' = 'system',
  ): void {
    const msg: ChatMessage = {
      id: `sys_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`,
      sender: '',
      color,
      text,
      kind,
      timestamp: Date.now(),
    };
    this.chatLog = [...this.chatLog.slice(-49), msg];
    this.callbacks.onChatChange(this.chatLog);
  }

  private showToast(text: string, accent = '#F59E0B'): void {
    this.toastSeq += 1;
    this.toast = { text, accent, id: this.toastSeq };
    this.toastTimer = 3.2;
    this.pushHud();
  }

  private pushInventory(): void {
    this.callbacks.onWorldInventoryChange(
      [...this.world.discoveredIds],
      { ...this.world.customElements },
      [...this.world.recipeLog],
    );
  }

  private pushHud(): void {
    const dim = getDimensionData(this.world, this.activeDimension);
    const tx = Math.floor(this.playerX / TILE_SIZE);
    const ty = Math.floor(this.playerY / TILE_SIZE);
    const tile = getDimensionTerrainAt(dim, tx, ty);
    const { nearWorkbench, nearFurnace } = this.computeStationProximity();
    const goals = this.getProgressionGoals();

    this.callbacks.onHudChange({
      worldId: this.world.id,
      worldName: this.world.name,
      mode: this.world.mode ?? 'survival',
      dimension: this.activeDimension,
      roomCode: this.world.roomCode,
      biome: terrainToBiome(tile, this.activeDimension),
      playerX: Math.round(this.playerX),
      playerY: Math.round(this.playerY),
      zoom: Number(this.zoom.toFixed(2)),
      tool: this.tool,
      brushSize: this.brushSize,
      selectedTerrain: this.selectedTerrain,
      selectedElementId: this.selectedElementId,
      selectedStamp: this.selectedStamp,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      hunger: Math.round(this.hunger),
      maxHunger: this.maxHunger,
      armorDefense: computeArmorDefense(this.equipment),
      xp: this.xp,
      level: this.level,
      isDead: this.isDead,
      hotbarIndex: this.hotbarIndex,
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      equipment: { ...this.equipment },
      nearWorkbench,
      nearFurnace,
      activeBoss: this.findActiveBossHud(),
      defeatedBosses: [...(this.world.defeatedBosses ?? [])],
      completedGoalsCount: goals.filter((g) => g.completed).length,
      totalGoalsCount: goals.length,
      discoveredCount: this.world.discoveredIds.length,
      objectCount: dim.objects.length,
      creatureCount: dim.creatures.length,
      hostileCount: dim.hostiles.filter((h) => h.aiState !== 'ko').length,
      secretsFound: dim.secrets.filter((s) => s.discovered).length,
      secretsTotal: dim.secrets.length,
      env: { ...this.world.env },
      connection: this.connection,
      remotePlayers: Array.from(this.remotePlayers.values()),
      toast: this.toast,
      lang: this.lang,
      muted: this.audio.isMuted(),
    });
  }

  private screenToWorld(clientX: number, clientY: number): { wx: number; wy: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - this.viewportW / 2) / this.zoom + this.camX;
    const wy = (sy - this.viewportH / 2) / this.zoom + this.camY;
    return { wx, wy };
  }

  private spawnItemDrops(x: number, y: number, items: Array<{ itemId: string; count: number }>): void {
    for (const entry of items) {
      if (!SURVIVAL_ITEMS[entry.itemId]) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = 42 + Math.random() * 48;
      this.drops.push({
        id: `dr_${Date.now().toString(36)}_${Math.floor(Math.random() * 99999)}`,
        itemId: entry.itemId,
        count: entry.count,
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        age: 0,
      });
    }
  }

  private pickSmartNpcDialogue(visual: string): string {
    const dim = getDimensionData(this.world, this.activeDimension);
    const nearbyHostile = dim.hostiles.some(
      (h) => h.aiState !== 'ko' && Math.hypot(h.x - this.playerX, h.y - this.playerY) < 280,
    );
    const isAr = this.lang === 'ar';

    if (this.world.mode === 'survival') {
      if (nearbyHostile) {
        return isAr
          ? 'احذر! هناك وحوش قريبة، جهّز سيفك أو قوسك!'
          : 'Watch out! Hostiles are prowling nearby — ready your weapon!';
      }
      if (this.hp <= this.maxHp * 0.55) {
        return isAr
          ? 'تبدو متعباً! اضغط F لتناول التوت أو الخبز واستعادة صحتك.'
          : 'You look hurt! Press F to eat berries or bread and recover.';
      }
      if (this.hunger <= 8) {
        return isAr
          ? 'الجوع يضعفك! اقطف التوت البري أو اشوِ اللحم في الفرن.'
          : 'You are getting hungry! Gather wild berries or cook meat in a furnace.';
      }
      if (this.activeDimension === 'cavern') {
        return isAr
          ? 'هنا في الكهوف تجد الحديد والذهب والكريستال — أضئ طريقك بالمشاعل!'
          : 'Deep Caverns hold rich iron, gold, and crystal — light your path with torches!';
      }
      if (this.activeDimension === 'hell') {
        return isAr
          ? 'أرض الحمم خطيرة! اصنع دروع الكريستال قبل مواجهة سيد الرماد.'
          : 'The Infernal Ashlands are fierce! Forge Crystal armor before challenging the Overlord.';
      }
      if (!this.hasPlacedWorkbench && this.npcHintCursor % 2 === 0) {
        return isAr
          ? 'اقطع الأشجار واضغط I لصنع طاولة الصنع — ستفتح لك الأسلحة والدروع!'
          : 'Chop timber and press I to craft a Workbench — it unlocks better gear and armor!';
      }
      if (
        (countItemInInventory(this.inventory, 'iron_ore') > 0 ||
          countItemInInventory(this.inventory, 'gold_ore') > 0) &&
        !this.hasPlacedFurnace
      ) {
        return isAr
          ? 'معك خامات معدنية! اصنع فرن الصهر لتحويلها إلى سبائك قوية.'
          : 'You have raw ore! Craft a Stone Furnace to smelt it into strong ingots.';
      }
      if (!this.visitedDimensions.has('cavern') && this.npcHintCursor % 3 === 1) {
        return isAr
          ? 'اجمع الحجر والفحم لتشغيل بوابة الكهوف الزرقاء شمال القرية!'
          : 'Gather stone and coal to ignite the ancient Cavern Gate north of the village!';
      }
    }

    if (visual === 'alchemist') {
      return isAr
        ? 'جرّب بوتقة الدمج (زر C) لمزج العناصر واكتشاف عجائب جديدة!'
        : 'Try the Alchemy Crucible (key C) to fuse elements and uncover new wonders!';
    }
    if (visual === 'bard') {
      return isAr
        ? 'يُقال إن في أعماق هذا العالم ٦ معالم سرية تنتظر من يكتشفها!'
        : 'Legends say 6 hidden landmarks await discovery across these lands!';
    }

    const hints = UI_STRINGS.npcHints;
    return pickText(hints[this.npcHintCursor % hints.length], this.lang);
  }

  private tryInteractAt(wx: number, wy: number): boolean {
    // 1. Smart Context-Aware Friendly NPC dialogue
    const npc = findNearestCreature(this.world, wx, wy, 48, this.activeDimension);
    if (npc) {
      const def = getElementDef(npc.elementId, this.world.customElements);
      if (def && isNpcVisual(def.visual) && Math.hypot(npc.x - this.playerX, npc.y - this.playerY) <= 145) {
        npc.facing = Math.atan2(this.playerY - npc.y, this.playerX - npc.x);
        npc.mood = 'curious';
        npc.speechText = this.pickSmartNpcDialogue(def.visual);
        npc.speechTimer = 5.2;
        this.npcHintCursor += 1;
        this.particles.burst(npc.x, npc.y - 12, 8, 18, 60, '#FDE68A');
        this.audio.playPickup(2);
        return true;
      }
    }

    // 2. Interactive World Object (prefer interactive furniture inside cottages over the cottage itself)
    const dimObjList = getDimensionData(this.world, this.activeDimension).objects;
    let obj: WorldObject | null = null;
    let bestD = 48;
    for (let i = 0; i < dimObjList.length; i += 1) {
      const candidate = dimObjList[i];
      const cDef = getElementDef(candidate.elementId, this.world.customElements);
      if (!cDef?.interactive && cDef?.id !== 'time_sundial') continue;
      const d = Math.hypot(candidate.x - wx, candidate.y - wy);
      if (d < bestD) {
        bestD = d;
        obj = candidate;
      }
    }
    if (!obj) {
      obj = findNearestObject(this.world, wx, wy, 48, this.activeDimension);
    }
    if (!obj) return false;
    const def = getElementDef(obj.elementId, this.world.customElements);
    if (!def) return false;
    const dist = Math.hypot(obj.x - this.playerX, obj.y - this.playerY);

    if (def.interactive === 'dim_portal' && def.targetDimension) {
      if (dist <= 135 || this.world.mode === 'creative') {
        // In Survival mode, dormant ancient portals (lit === false) must be ignited with gathered resources!
        if (this.world.mode === 'survival' && !obj.lit && def.id !== 'overworld_portal') {
          const costs = PORTAL_ACTIVATION_COSTS[def.id] ?? [];
          const hasAll = costs.every((c) => countItemInInventory(this.inventory, c.itemId) >= c.count);
          if (!hasAll) {
            const neededText = costs
              .map((c) => {
                const iDef = getItemDef(c.itemId);
                return `${c.count} ${iDef ? pickText(iDef.name, this.lang) : c.itemId}`;
              })
              .join(' + ');
            this.showToast(
              this.lang === 'ar'
                ? `بوابة خامدة! اجمع: ${neededText} لتفعيلها (أو اصنع بوابة)`
                : `Dormant portal! Gather ${neededText} to ignite (or craft at Workbench)`,
              '#F59E0B',
            );
            return true;
          }
          for (const c of costs) {
            removeItemFromInventory(this.inventory, c.itemId, c.count);
          }
          obj.lit = true;
          this.net.sendToggleLit(obj.id, this.activeDimension);
          this.particles.burst(obj.x, obj.y, 28, 40, 145, def.accentColor, 3, 6, 0.35, 0.75);
          this.audio.playDiscovery();
          this.showToast(
            this.lang === 'ar' ? 'تم تفعيل البوابة! اضغط للدخول.' : 'Portal ignited! Click again to enter.',
            '#2DD4BF',
          );
          this.gainXp(15);
          this.pushHud();
          return true;
        }
        this.enterDimension(def.targetDimension);
        return true;
      }
      this.showToast(pickText(UI_STRINGS.moveCloserMsg, this.lang), '#FDE047');
      return true;
    }

    if (this.world.mode === 'survival' && (def.interactive === 'workbench' || def.interactive === 'furnace')) {
      if (dist <= 135) {
        this.callbacks.onOpenStation?.(def.interactive);
        return true;
      }
    }

    if (def.interactive === 'chest') {
      if (dist <= 140 || this.world.mode === 'creative') {
        if (this.world.mode === 'survival' && !obj.looted) {
          obj.looted = true;
          this.net.sendChestLoot(obj.id, this.activeDimension);
          const loot = getDungeonChestLoot(this.activeDimension);
          if (!Array.isArray(obj.storage) || obj.storage.length < 18) {
            obj.storage = Array.from({ length: 18 }, () => null);
          }
          for (const drop of loot) {
            addItemToInventory(obj.storage, drop.itemId, drop.count);
          }
          this.net.sendChestStorage(obj.id, obj.storage, this.activeDimension);
          this.particles.burst(obj.x, obj.y, 20, 30, 125, '#FDE047', 3, 5.5, 0.3, 0.6);
          this.audio.playDiscovery();
          this.showToast(pickText(UI_STRINGS.chestLootedMsg, this.lang), '#FDE047');
          this.gainXp(10);
          this.pushHud();
        } else {
          this.audio.playPickup(1);
        }
        this.callbacks.onOpenChest?.(obj.id);
        return true;
      }
      this.showToast(pickText(UI_STRINGS.moveCloserMsg, this.lang), '#FDE047');
      return true;
    }

    if (this.world.mode === 'survival' && def.interactive === 'bed') {
      if (dist <= 125) {
        this.respawnPoint = { dimension: this.activeDimension, x: obj.x, y: obj.y + 24 };
        this.hp = this.maxHp;
        this.particles.burst(obj.x, obj.y, 14, 20, 80, '#4ADE80');
        this.audio.playDiscovery();
        this.showToast(pickText(UI_STRINGS.respawnSetMsg, this.lang), '#4ADE80');
        this.pushHud();
        return true;
      }
    }

    if (def.interactive === 'light' && dist <= 145) {
      obj.lit = !obj.lit;
      this.net.sendToggleLit(obj.id, this.activeDimension);
      this.particles.burst(obj.x, obj.y - 6, 12, 20, 85, obj.lit ? '#FDE047' : '#94A3B8');
      this.floaters.spawn(obj.x, obj.y - 20, pickText(UI_STRINGS.toggledLight, this.lang), '#FDE68A', 0.9);
      this.audio.playPlace();
      return true;
    }

    if (def.interactive === 'portal') {
      const targetPortal = findPairedPortal(this.world, obj, this.activeDimension);
      if (targetPortal) {
        this.particles.burst(this.playerX, this.playerY, 16, 35, 110, '#A78BFA');
        this.playerX = targetPortal.x;
        this.playerY = targetPortal.y + 28;
        this.camX = this.playerX;
        this.camY = this.playerY;
        this.particles.burst(this.playerX, this.playerY, 20, 35, 130, '#2DD4BF');
        this.showToast(pickText(UI_STRINGS.portalLinked, this.lang), '#2DD4BF');
        this.audio.playPortal();
      } else {
        this.showToast(pickText(UI_STRINGS.portalNeedPair, this.lang), '#A78BFA');
      }
      return true;
    }

    if (def.id === 'time_sundial') {
      this.setTimeOfDay((this.world.env.timeOfDay + 0.25) % 1);
      this.particles.burst(obj.x, obj.y, 18, 30, 115, '#FDE047');
      this.audio.playDiscovery();
      return true;
    }

    if (def.interactive === 'fountain' || def.interactive === 'shrine') {
      this.particles.burst(obj.x, obj.y - 6, 18, 30, 110, def.accentColor, 2.5, 5, 0.3, 0.65);
      this.audio.playPickup(4);
      return true;
    }

    return false;
  }

  private tryPlaceSurvivalItem(wx: number, wy: number): boolean {
    const slot = this.inventory[this.hotbarIndex];
    if (!slot) return false;
    const def = getItemDef(slot.itemId);
    if (!def || (!def.placeElementId && !def.placeTerrain)) return false;

    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    const snapX = (tx + 0.5) * TILE_SIZE;
    const snapY = (ty + 0.5) * TILE_SIZE;
    if (Math.hypot(snapX - this.playerX, snapY - this.playerY) > 165) {
      this.showToast(pickText(UI_STRINGS.moveCloserMsg, this.lang), '#FDE047');
      return true;
    }

    const dim = getDimensionData(this.world, this.activeDimension);

    if (def.placeTerrain) {
      if (setDimensionTerrainAt(dim, tx, ty, def.placeTerrain)) {
        this.net.sendTileDeltas([{ tx, ty, terrain: def.placeTerrain }], this.activeDimension);
        slot.count -= 1;
        if (slot.count <= 0) this.inventory[this.hotbarIndex] = null;
        this.particles.burst(snapX, snapY, 8, 18, 65, def.accentColor);
        this.audio.playPlace();
        this.minimapTimer = 0;
        this.pushHud();
        return true;
      }
      return false;
    }

    if (def.placeElementId) {
      // Allow placing chests/stations/furniture inside enterable cottages; block stacking identical/overlapping items
      const existing = dim.objects.find((o) => {
        if (Math.hypot(o.x - snapX, o.y - snapY) >= 24) return false;
        if (o.elementId === 'cottage' && def.placeElementId !== 'cottage') return false;
        return true;
      });
      if (existing) return false;

      const isChest = def.placeElementId === 'chest';
      const obj: WorldObject = {
        id: `obj_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
        elementId: def.placeElementId,
        x: snapX,
        y: snapY,
        scale: 1,
        lit: true,
        variant: Math.floor(Math.random() * 4),
        placedBy: this.playerName,
        ...(isChest ? { looted: true, storage: Array.from({ length: 18 }, () => null) } : {}),
      };
      dim.objects.push(obj);
      this.net.sendPlaceObject(obj, this.activeDimension);
      if (def.placeElementId === 'workbench') this.hasPlacedWorkbench = true;
      if (def.placeElementId === 'furnace') this.hasPlacedFurnace = true;

      slot.count -= 1;
      if (slot.count <= 0) this.inventory[this.hotbarIndex] = null;
      this.particles.burst(snapX, snapY, 12, 22, 95, def.accentColor);
      this.audio.playPlace();
      this.minimapTimer = 0;
      this.pushHud();
      return true;
    }
    return false;
  }

  private performSurvivalAttack(wx: number, wy: number): void {
    if (this.attackCooldown > 0 || this.isDead) return;
    const slot = this.inventory[this.hotbarIndex];
    const stats = getToolStats(slot);
    this.playerFacing = Math.atan2(wy - this.playerY, wx - this.playerX);

    if (stats.kind === 'bow') {
      this.attackCooldown = 0.36;
      this.attackSwingTimer = 0.16;
      this.projectiles.push({
        id: `parrow_${Date.now().toString(36)}`,
        x: this.playerX + Math.cos(this.playerFacing) * 16,
        y: this.playerY + Math.sin(this.playerFacing) * 16,
        vx: Math.cos(this.playerFacing) * 440,
        vy: Math.sin(this.playerFacing) * 440,
        damage: stats.damage,
        color: '#FEF08A',
        radius: 5,
        life: 1.4,
        fromPlayer: true,
      });
      this.net.sendPlayerAttack(this.activeDimension, this.playerFacing);
      this.consumeHeldDurability(1);
      this.audio.playPlace();
      return;
    }

    this.attackCooldown = 0.3;
    this.attackSwingTimer = 0.22;
    this.net.sendPlayerAttack(this.activeDimension, this.playerFacing);
    this.particles.burst(
      this.playerX + Math.cos(this.playerFacing) * 28,
      this.playerY + Math.sin(this.playerFacing) * 28,
      7,
      25,
      90,
      slot && getItemDef(slot.itemId)?.accentColor ? getItemDef(slot.itemId)!.accentColor : '#38BDF8',
      1.8,
      3.5,
      0.12,
      0.26,
    );

    const dim = getDimensionData(this.world, this.activeDimension);
    let hitAny = false;

    // 1. Check Hostile Entities in cleave arc or near cursor
    for (let i = 0; i < dim.hostiles.length; i++) {
      const h = dim.hostiles[i];
      if (h.aiState === 'ko') continue;
      const distPlayer = Math.hypot(h.x - this.playerX, h.y - this.playerY);
      const distCursor = Math.hypot(h.x - wx, h.y - wy);
      if (distPlayer <= 86 + h.radius || (distPlayer <= 115 && distCursor <= 46 + h.radius)) {
        this.damageHostileLocal(h, stats.damage, Math.atan2(h.y - this.playerY, h.x - this.playerX));
        hitAny = true;
      }
    }

    // 2. Check Huntable Wildlife (NOT friendly NPCs)
    if (!hitAny) {
      const cr = findNearestCreature(this.world, wx, wy, 40, this.activeDimension);
      if (cr && Math.hypot(cr.x - this.playerX, cr.y - this.playerY) <= 95) {
        const def = getElementDef(cr.elementId, this.world.customElements);
        if (def && !isNpcVisual(def.visual)) {
          cr.hp = (cr.hp ?? 14) - stats.damage;
          cr.hitFlash = 0.16;
          // Startle animal into fleeing away when struck!
          cr.mood = 'flee';
          cr.alertTimer = 2.4;
          cr.aiTimer = 2.2;
          const fleeA = Math.atan2(cr.y - this.playerY, cr.x - this.playerX);
          cr.vx = Math.cos(fleeA) * 125;
          cr.vy = Math.sin(fleeA) * 125;
          this.floaters.spawn(cr.x, cr.y - 16, `-${stats.damage}`, '#FCA5A5', 0.95);
          this.particles.burst(cr.x, cr.y, 8, 25, 85, '#FCA5A5');
          this.audio.playErase();
          hitAny = true;
          if (cr.hp <= 0) {
            const idx = dim.creatures.findIndex((c) => c.id === cr.id);
            if (idx !== -1) dim.creatures.splice(idx, 1);
            this.net.sendRemoveCreature(cr.id, this.activeDimension);
            const wildlifeDrops =
              cr.elementId === 'sheep'
                ? [
                    { itemId: 'raw_meat', count: 2 },
                    { itemId: 'fiber', count: 3 },
                  ]
                : cr.elementId === 'crystal_beetle'
                  ? [
                      { itemId: 'crystal_shard', count: 2 },
                      { itemId: 'raw_meat', count: 1 },
                    ]
                  : cr.elementId === 'magma_hound'
                    ? [
                        { itemId: 'cooked_meat', count: 2 },
                        { itemId: 'emberite_ore', count: 1 },
                      ]
                    : [
                        { itemId: 'raw_meat', count: 2 },
                        { itemId: 'leather', count: 1 },
                      ];
            this.spawnItemDrops(cr.x, cr.y, wildlifeDrops);
            this.gainXp(5);
            this.pushHud();
          }
        }
      }
    }

    if (hitAny) {
      this.consumeHeldDurability(1);
    }
  }

  private damageHostileLocal(h: ReturnType<typeof createHostileEntity>, dmg: number, knockAngle: number): void {
    h.hp = Math.max(0, h.hp - dmg);
    h.hitFlash = 0.16;
    h.vx += Math.cos(knockAngle) * (h.isBoss ? 70 : 190);
    h.vy += Math.sin(knockAngle) * (h.isBoss ? 70 : 190);
    this.hitstopTimer = 0.04;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + (h.isBoss ? 0.35 : 0.2));
    this.particles.burst(h.x, h.y, 12, 30, 120, '#FCA5A5', 2.5, 5, 0.2, 0.45);
    this.floaters.spawn(h.x, h.y - h.radius - 8, `-${dmg}`, '#FEF08A', h.isBoss ? 1.15 : 1.0);
    this.audio.playErase();
    this.net.sendHostileDamage(h.id, dmg, this.activeDimension);

    if (h.hp <= 0 && h.aiState !== 'ko') {
      h.aiState = 'ko';
      h.koTimer = 0.38;
      const loot = getHostileLoot(h.archetype);
      this.spawnItemDrops(h.x, h.y, loot);
      this.gainXp(h.isBoss ? 70 : 14);
      this.particles.burst(h.x, h.y, h.isBoss ? 36 : 16, 40, 170, '#FDE047', 3, 6.5, 0.35, 0.75);
      if (h.isBoss) {
        if (!this.world.defeatedBosses) this.world.defeatedBosses = [];
        if (!this.world.defeatedBosses.includes(h.archetype)) {
          this.world.defeatedBosses.push(h.archetype);
        }
        this.audio.playDiscovery();
        this.showToast(
          `${pickText(UI_STRINGS.bossDefeatedMsg, this.lang)} ${pickText(h.name, this.lang)}!`,
          '#FDE047',
        );
      }
      this.pushHud();
    }
  }

  private consumeHeldDurability(amount: number): void {
    const slot = this.inventory[this.hotbarIndex];
    if (!slot || slot.durability === undefined) return;
    slot.durability -= amount;
    if (slot.durability <= 0) {
      const def = getItemDef(slot.itemId);
      this.inventory[this.hotbarIndex] = null;
      if (def) {
        this.showToast(`${pickText(def.name, this.lang)} ${pickText(UI_STRINGS.toolBrokeMsg, this.lang)}`, '#F87171');
      }
      this.pushHud();
    }
  }

  private classifyMiningMaterial(
    visual: string,
    elementId: string,
  ): 'wood' | 'stone' | 'ore' | 'foliage' | 'crystal' {
    if (visual === 'tree' || visual === 'pine' || visual === 'palm' || visual === 'world_tree' || visual === 'workbench' || visual === 'chest' || elementId === 'wood_wall') {
      return 'wood';
    }
    if (visual === 'crystal' || elementId === 'crystal_vein' || elementId === 'aetherium_vein') {
      return 'crystal';
    }
    if (visual === 'ore_vein') return 'ore';
    if (visual === 'berry_bush' || visual === 'flower' || visual === 'crop' || visual === 'mushroom') {
      return 'foliage';
    }
    return 'stone';
  }

  private spawnMiningHitDebris(
    x: number,
    y: number,
    strikeAngle: number,
    material: 'wood' | 'stone' | 'ore' | 'foliage' | 'crystal',
    baseColor: string,
    accentColor: string,
    isFinalShatter: boolean,
  ): void {
    const sprayDir = strikeAngle + Math.PI;
    const count = isFinalShatter ? 14 : 5;
    if (material === 'wood') {
      this.particles.directionalBurst(x, y - 4, sprayDir, 1.5, count, 45, isFinalShatter ? 145 : 95, '#A46A3E', 'shard', 180);
      this.particles.directionalBurst(x, y - 14, sprayDir, 1.9, isFinalShatter ? 9 : 3, 28, 82, baseColor, 'leaf', 45);
    } else if (material === 'ore' || material === 'crystal') {
      this.particles.directionalBurst(x, y - 2, sprayDir, 1.4, count, 55, isFinalShatter ? 160 : 105, '#94A3B8', 'shard', 200);
      this.particles.directionalBurst(x, y - 4, sprayDir, 1.8, isFinalShatter ? 10 : 4, 60, isFinalShatter ? 175 : 115, accentColor, 'spark', 40);
    } else if (material === 'foliage') {
      this.particles.directionalBurst(x, y - 4, sprayDir, 2.0, count, 30, 88, baseColor, 'leaf', 50);
      this.particles.directionalBurst(x, y - 4, sprayDir, 1.6, isFinalShatter ? 6 : 2, 35, 85, accentColor, 'circle', 90);
    } else {
      this.particles.directionalBurst(x, y - 2, sprayDir, 1.5, count, 48, isFinalShatter ? 150 : 98, '#94A3B8', 'shard', 210);
      this.particles.directionalBurst(x, y - 2, sprayDir, 1.5, isFinalShatter ? 6 : 2, 42, 100, '#CBD5E1', 'spark', 60);
    }
    if (isFinalShatter) {
      this.particles.spawn(x, y - 2, 0, 0, 14, 0.34, accentColor, 'ring');
    }
  }

  private stepSurvivalMining(dt: number): void {
    if (!this.pointerDown || this.world.mode !== 'survival' || this.isDead || this.paused) {
      this.miningState = null;
      return;
    }

    const dimMining = getDimensionData(this.world, this.activeDimension);
    // Generous hitbox (including tree canopies!) preferring non-cottage objects first
    let obj: WorldObject | null = null;
    let bestMineD = 54;
    for (let i = 0; i < dimMining.objects.length; i += 1) {
      const candidate = dimMining.objects[i];
      if (candidate.elementId === 'cottage') continue;
      const dBase = Math.hypot(candidate.x - this.hoverWx, candidate.y - this.hoverWy);
      const dCanopy = Math.hypot(candidate.x - this.hoverWx, candidate.y - 16 - this.hoverWy);
      const d = Math.min(dBase, dCanopy);
      if (d < bestMineD) {
        bestMineD = d;
        obj = candidate;
      }
    }
    if (!obj) {
      const fallback = findNearestObject(this.world, this.hoverWx, this.hoverWy, 48, this.activeDimension);
      if (
        fallback &&
        (fallback.elementId !== 'cottage' ||
          Math.hypot(fallback.x - this.playerX, fallback.y - this.playerY) > 78)
      ) {
        obj = fallback;
      }
    }
    if (!obj) {
      this.miningState = null;
      return;
    }

    const def = getElementDef(obj.elementId, this.world.customElements);
    if (!def || def.interactive === 'dim_portal') {
      this.miningState = null;
      return;
    }

    const dist = Math.hypot(obj.x - this.playerX, obj.y - this.playerY);
    if (dist > 142) {
      this.miningState = null;
      return;
    }

    const slot = this.inventory[this.hotbarIndex];
    const toolStats = getToolStats(slot);
    const minTier = def.minMiningTier ?? 0;

    if (minTier > 0 && toolStats.tier < minTier) {
      if (this.tierWarnCooldown <= 0) {
        this.tierWarnCooldown = 1.6;
        const tierLabel = this.lang === 'ar' ? `المستوى ${minTier}+` : `Tier ${minTier}+`;
        this.showToast(
          `${pickText(UI_STRINGS.needBetterPickMsg, this.lang)} (${tierLabel})`,
          '#FB923C',
        );
      }
      this.miningState = null;
      return;
    }

    const baseHardness = def.hardness ?? 1.4;
    const preferredMatch = def.preferredTool && toolStats.kind === def.preferredTool;
    const effectiveSpeed = preferredMatch ? toolStats.miningPower * 1.45 : Math.max(0.95, toolStats.miningPower * 0.72);
    const required = Math.max(0.32, baseHardness / effectiveSpeed);
    const strikeAngle = Math.atan2(obj.y - this.playerY, obj.x - this.playerX);
    const materialKind = this.classifyMiningMaterial(def.visual, obj.elementId);

    if (!this.miningState || this.miningState.targetId !== obj.id) {
      this.miningState = {
        targetId: obj.id,
        x: obj.x,
        y: obj.y,
        elapsed: 0,
        required,
        label: pickText(def.name, this.lang),
        hitPulse: 1,
        strikeTimer: 0,
        strikeAngle,
        materialKind,
      };
      this.attackSwingTimer = 0.22;
      this.spawnMiningHitDebris(obj.x, obj.y, strikeAngle, materialKind, def.color, def.accentColor, false);
      this.audio.playPlace();
    }

    this.playerFacing = strikeAngle;
    this.miningState.strikeAngle = strikeAngle;
    this.miningState.elapsed += dt;
    this.miningState.hitPulse = Math.max(0, this.miningState.hitPulse - dt * 5.2);
    this.miningState.strikeTimer += dt;

    // Rhythmic tactile strike impacts every 0.23s!
    if (this.miningState.strikeTimer >= 0.23) {
      this.miningState.strikeTimer -= 0.23;
      this.miningState.hitPulse = 1;
      this.attackSwingTimer = 0.22;
      this.shakeTrauma = Math.min(0.42, this.shakeTrauma + 0.08);
      this.spawnMiningHitDebris(obj.x, obj.y, strikeAngle, materialKind, def.color, def.accentColor, false);
      this.audio.playPlace();
    }

    if (this.miningState.elapsed >= this.miningState.required) {
      const dim = getDimensionData(this.world, this.activeDimension);
      const idx = dim.objects.findIndex((o) => o.id === obj.id);
      if (idx !== -1) {
        dim.objects.splice(idx, 1);
        this.net.sendRemoveObject(obj.id, this.activeDimension);
        const drops = getHarvestDropsForObject(obj.elementId);
        this.spawnItemDrops(obj.x, obj.y, drops);
        this.spawnMiningHitDebris(obj.x, obj.y, strikeAngle, materialKind, def.color, def.accentColor, true);
        this.hitstopTimer = 0.036;
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
        this.audio.playErase();
        this.consumeHeldDurability(1);
        this.gainXp(3);
        this.minimapTimer = 0;
        this.pushHud();
      }
      this.miningState = null;
    }
  }

  private applyCreativeToolAt(wx: number, wy: number, isDrag: boolean): void {
    if (!this.activePlay || this.paused) return;
    if (wx < 0 || wy < 0 || wx >= OPEN_WORLD_W || wy >= OPEN_WORLD_H) return;
    this.audio.unlock();

    const dim = getDimensionData(this.world, this.activeDimension);
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    const tileKey = `${tx},${ty}`;

    if (this.tool === 'terrain') {
      if (isDrag && tileKey === this.lastPaintTileKey) return;
      this.lastPaintTileKey = tileKey;
      const radius = this.brushSize - 1;
      const deltas: TileDelta[] = [];
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (setDimensionTerrainAt(dim, tx + dx, ty + dy, this.selectedTerrain)) {
            deltas.push({ tx: tx + dx, ty: ty + dy, terrain: this.selectedTerrain });
          }
        }
      }
      if (deltas.length > 0) {
        this.net.sendTileDeltas(deltas, this.activeDimension);
        const col = TERRAIN_COLORS[this.selectedTerrain]?.detail ?? '#FDE68A';
        this.particles.burst(wx, wy, 5, 18, 65, col, 2, 4, 0.2, 0.4);
        this.audio.playPlace();
        this.minimapTimer = 0;
      }
      return;
    }

    if (this.tool === 'erase') {
      if (isDrag && tileKey === this.lastPaintTileKey) return;
      this.lastPaintTileKey = tileKey;
      const obj = findNearestObject(this.world, wx, wy, 34, this.activeDimension);
      if (obj) {
        const idx = dim.objects.findIndex((o) => o.id === obj.id);
        if (idx !== -1) {
          dim.objects.splice(idx, 1);
          this.net.sendRemoveObject(obj.id, this.activeDimension);
          this.particles.burst(obj.x, obj.y, 10, 22, 80, '#CBD5E1', 2.5, 4.5, 0.22, 0.45);
          this.audio.playErase();
          this.pushHud();
        }
        return;
      }
      const cr = findNearestCreature(this.world, wx, wy, 32, this.activeDimension);
      if (cr) {
        const idx = dim.creatures.findIndex((c) => c.id === cr.id);
        if (idx !== -1) {
          dim.creatures.splice(idx, 1);
          this.net.sendRemoveCreature(cr.id, this.activeDimension);
          this.particles.burst(cr.x, cr.y, 9, 20, 75, '#CBD5E1');
          this.audio.playErase();
          this.pushHud();
        }
      }
      return;
    }

    if (isDrag) return;

    if (this.tool === 'place') {
      const def = getElementDef(this.selectedElementId, this.world.customElements);
      if (!def) return;

      if (def.placementKind === 'terrain' && def.terrainPaint) {
        const deltas: TileDelta[] = [];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (
              Math.abs(dx) + Math.abs(dy) <= 1 &&
              setDimensionTerrainAt(dim, tx + dx, ty + dy, def.terrainPaint)
            ) {
              deltas.push({ tx: tx + dx, ty: ty + dy, terrain: def.terrainPaint });
            }
          }
        }
        if (deltas.length > 0) {
          this.net.sendTileDeltas(deltas, this.activeDimension);
          this.particles.burst(wx, wy, 10, 25, 90, def.color);
          this.audio.playPlace();
          this.minimapTimer = 0;
        }
        return;
      }

      if (def.placementKind === 'creature') {
        const creature: LivingCreature = {
          id: `cr_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
          elementId: def.id,
          x: wx,
          y: wy,
          vx: 0,
          vy: 0,
          homeX: wx,
          homeY: wy,
          facing: Math.random() * Math.PI * 2,
          aiTimer: 1.2,
          mood: def.visual === 'fish' ? 'swim' : 'wander',
          hp: 16,
          maxHp: 16,
        };
        dim.creatures.push(creature);
        this.net.sendSpawnCreature(creature, this.activeDimension);
        this.particles.burst(wx, wy, 14, 25, 95, def.accentColor, 2.5, 5, 0.28, 0.52);
        this.floaters.spawn(wx, wy - 18, pickText(def.name, this.lang), def.accentColor, 0.95);
        this.audio.playPlace();
        this.pushHud();
        return;
      }

      const snapX = (tx + 0.5) * TILE_SIZE;
      const snapY = (ty + 0.5) * TILE_SIZE;
      const isChest = def.id === 'chest';
      const obj: WorldObject = {
        id: `obj_${Date.now().toString(36)}_${Math.floor(Math.random() * 9999)}`,
        elementId: def.id,
        x: snapX,
        y: snapY,
        scale: def.category === 'wonder' ? 1.2 : 1,
        lit: true,
        variant: Math.floor(Math.random() * 4),
        placedBy: this.playerName,
        ...(isChest ? { looted: true, storage: Array.from({ length: 18 }, () => null) } : {}),
      };
      dim.objects.push(obj);
      this.net.sendPlaceObject(obj, this.activeDimension);
      this.particles.burst(snapX, snapY, 14, 28, 105, def.accentColor, 2.5, 5, 0.25, 0.5);
      this.audio.playPlace();
      this.pushHud();
      return;
    }

    if (this.tool === 'stamp') {
      const seed = (Date.now() ^ (tx * 73856093) ^ (ty * 19349663)) >>> 0;
      const { tiles, objects } = applySculptStamp(this.world, this.selectedStamp, tx, ty, seed);
      if (tiles.length > 0) this.net.sendTileDeltas(tiles, this.activeDimension);
      for (const obj of objects) {
        this.net.sendPlaceObject(obj, this.activeDimension);
      }
      this.particles.burst(wx, wy, 20, 35, 130, '#A7F3D0', 3, 5.5, 0.3, 0.6);
      this.audio.playPlace();
      this.minimapTimer = 0;
      this.pushHud();
      return;
    }

    if (this.tool === 'pick') {
      const obj = findNearestObject(this.world, wx, wy, 36, this.activeDimension);
      if (obj) {
        const def = getElementDef(obj.elementId, this.world.customElements);
        if (def) {
          if (!this.world.discoveredIds.includes(def.id)) {
            this.world.discoveredIds.push(def.id);
            this.net.sendDiscovery(def.id);
            this.pushInventory();
          }
          this.selectedElementId = def.id;
          this.tool = 'place';
          this.callbacks.onElementSampled?.(def.id);
          this.showToast(
            `${pickText(UI_STRINGS.harvestedElement, this.lang)} ${pickText(def.name, this.lang)}`,
            def.color,
          );
          this.audio.playPickup(2);
          this.pushHud();
        }
        return;
      }
      const cr = findNearestCreature(this.world, wx, wy, 34, this.activeDimension);
      if (cr) {
        const def = getElementDef(cr.elementId, this.world.customElements);
        if (def) {
          if (!this.world.discoveredIds.includes(def.id)) {
            this.world.discoveredIds.push(def.id);
            this.net.sendDiscovery(def.id);
            this.pushInventory();
          }
          this.selectedElementId = def.id;
          this.tool = 'place';
          this.callbacks.onElementSampled?.(def.id);
          this.showToast(
            `${pickText(UI_STRINGS.harvestedElement, this.lang)} ${pickText(def.name, this.lang)}`,
            def.color,
          );
          this.audio.playPickup(3);
          this.pushHud();
        }
        return;
      }
      const terrain = getDimensionTerrainAt(dim, tx, ty);
      this.selectedTerrain = terrain;
      this.tool = 'terrain';
      this.audio.playPickup(1);
      this.pushHud();
      return;
    }

    // Explore / Interact in Creative (or swing sword/tool when clicking open space)
    if (!this.tryInteractAt(wx, wy)) {
      this.playerFacing = Math.atan2(wy - this.playerY, wx - this.playerX);
      this.attackSwingTimer = 0.22;
      this.net.sendPlayerAttack(this.activeDimension, this.playerFacing);
      this.particles.burst(
        this.playerX + Math.cos(this.playerFacing) * 28,
        this.playerY + Math.sin(this.playerFacing) * 28,
        6,
        22,
        85,
        '#38BDF8',
        1.8,
        3.5,
        0.12,
        0.24,
      );
      this.audio.playPlace();
    }
  }

  private applySurvivalClick(wx: number, wy: number, isRightClick: boolean): void {
    if (!this.activePlay || this.paused || this.isDead) return;
    if (wx < 0 || wy < 0 || wx >= OPEN_WORLD_W || wy >= OPEN_WORLD_H) return;
    this.audio.unlock();

    // 1. Always allow direct interaction with Portals, Stations, Chests, Beds, NPCs
    if (this.tryInteractAt(wx, wy)) return;

    const slot = this.inventory[this.hotbarIndex];
    const itemDef = slot ? getItemDef(slot.itemId) : undefined;

    // 2. Eating food
    if (itemDef?.category === 'food') {
      this.consumeFoodSlot(this.hotbarIndex);
      return;
    }

    // 3. Placing a block/station/portal
    if (itemDef && (itemDef.placeElementId || itemDef.placeTerrain)) {
      if (this.tryPlaceSurvivalItem(wx, wy)) return;
    }

    if (isRightClick) return;

    // 4. Combat swing / bow shot
    const dim = getDimensionData(this.world, this.activeDimension);
    const hostileNear = findNearestHostile(dim, wx, wy, 60);
    const objNear = findNearestObject(this.world, wx, wy, 40, this.activeDimension);
    if (hostileNear || !objNear || itemDef?.toolKind === 'sword' || itemDef?.toolKind === 'bow') {
      this.performSurvivalAttack(wx, wy);
    }
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.canvas);
  }

  private handleResize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewportW = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.viewportH = Math.max(240, Math.round(rect.height || window.innerHeight));
    this.canvas.width = Math.round(this.viewportW * dpr);
    this.canvas.height = Math.round(this.viewportH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private isTypingInInput(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.isTypingInInput(e.target)) return;
    if (!this.activePlay) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.enterPlay(true);
      }
      return;
    }

    if (this.paused || this.isDead) return;

    this.keys.add(e.code);
    if (e.key) this.keys.add(`key:${e.key.toLowerCase()}`);

    if (this.world.mode === 'survival') {
      if (e.code >= 'Digit1' && e.code <= 'Digit9') {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        this.selectHotbarSlot(idx);
      } else if (e.code === 'KeyF') {
        this.eatHeldOrBestFood();
      }
    } else {
      if (e.code === 'Digit1') this.setTool('explore');
      else if (e.code === 'Digit2') this.setTool('terrain');
      else if (e.code === 'Digit3') this.setTool('place');
      else if (e.code === 'Digit4') this.setTool('stamp');
      else if (e.code === 'Digit5') this.setTool('erase');
      else if (e.code === 'Digit6') this.setTool('pick');
    }

    if (e.code === 'Equal' || e.code === 'NumpadAdd') this.setZoom(this.zoom + 0.15);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.setZoom(this.zoom - 0.15);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.key) this.keys.delete(`key:${e.key.toLowerCase()}`);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.pointerDown = false;
    this.miningState = null;
  };

  private onVisibility = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.pointerDown = false;
      this.miningState = null;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.activePlay || this.paused) return;
    if (e.button !== 0 && e.button !== 2) return;
    const { wx, wy } = this.screenToWorld(e.clientX, e.clientY);
    this.hoverWx = wx;
    this.hoverWy = wy;

    if (this.world.mode === 'survival') {
      if (e.button === 0) this.pointerDown = true;
      this.applySurvivalClick(wx, wy, e.button === 2);
    } else if (e.button === 0) {
      this.pointerDown = true;
      this.lastPaintTileKey = '';
      this.applyCreativeToolAt(wx, wy, false);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const { wx, wy } = this.screenToWorld(e.clientX, e.clientY);
    this.hoverWx = wx;
    this.hoverWy = wy;
    if (this.pointerDown && this.activePlay && !this.paused && this.world.mode === 'creative') {
      this.applyCreativeToolAt(wx, wy, true);
    }
  };

  private onPointerUp = (): void => {
    this.pointerDown = false;
    this.lastPaintTileKey = '';
    this.miningState = null;
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.activePlay || this.paused) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    this.setZoom(this.zoom + delta);
  };

  private applyPlayerDamage(rawDmg: number, knockX: number, knockY: number): void {
    if (this.world.mode !== 'survival' || this.isDead || this.invulnTimer > 0) return;
    const defense = computeArmorDefense(this.equipment);
    const dmg = applyArmorMitigation(rawDmg, defense);
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.65;
    this.knockVx += knockX;
    this.knockVy += knockY;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
    this.particles.burst(this.playerX, this.playerY, 12, 30, 120, '#F87171', 2.5, 5, 0.2, 0.45);
    this.floaters.spawn(this.playerX, this.playerY - 24, `-${dmg}`, '#F87171', 1.1);
    this.audio.playErase();

    if (this.hp <= 0) {
      this.isDead = true;
      this.pointerDown = false;
      this.miningState = null;
      this.keys.clear();
      document.body.dataset.state = 'gameover';
    }
    this.pushHud();
  }

  private step(dt: number): void {
    this.timeSec += dt;

    if (this.shakeTrauma > 0) this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.6);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.pushHud();
      }
    }

    if (this.attackSwingTimer > 0) this.attackSwingTimer = Math.max(0, this.attackSwingTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.eatAnimTimer > 0) {
      this.eatAnimTimer = Math.max(0, this.eatAnimTimer - dt);
      if (this.eatAnimTimer === 0) this.eatItemId = null;
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.tierWarnCooldown > 0) this.tierWarnCooldown = Math.max(0, this.tierWarnCooldown - dt);

    if (!this.paused && this.world.env.autoCycle) {
      this.world.env.timeOfDay = (this.world.env.timeOfDay + dt * 0.0046) % 1;
    }

    const isNight = computeNightFactor(this.world.env.timeOfDay) > 0.35;
    const dim = getDimensionData(this.world, this.activeDimension);

    if (!this.activePlay) {
      this.camX = dim.spawnX + Math.cos(this.timeSec * 0.18) * 140;
      this.camY = dim.spawnY + Math.sin(this.timeSec * 0.14) * 95;
      stepLivingEcosystem(this.world, dt, this.playerX, this.playerY, isNight, this.particles, this.activeDimension);
      this.particles.update(dt);
      this.floaters.update(dt);
      return;
    }

    if (this.paused) return;

    const survivalActive = this.world.mode === 'survival' && !this.isDead;

    // 1. Explorer Movement
    let ix = 0;
    let iy = 0;
    if (!this.isDead) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.keys.has('key:w') || this.keys.has('key:arrowup') || this.keys.has('key:ص')) iy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.keys.has('key:s') || this.keys.has('key:arrowdown') || this.keys.has('key:س')) iy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.keys.has('key:a') || this.keys.has('key:arrowleft') || this.keys.has('key:ش')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.keys.has('key:d') || this.keys.has('key:arrowright') || this.keys.has('key:ي')) ix += 1;
    }

    const isMoving = ix !== 0 || iy !== 0;
    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && (!survivalActive || this.hunger > 4);

    if (isMoving || Math.hypot(this.knockVx, this.knockVy) > 4) {
      if (isMoving) {
        const mag = Math.hypot(ix, iy);
        ix /= mag;
        iy /= mag;
      }
      const speed = sprinting ? 305 : 215;
      const vx = ix * speed + this.knockVx;
      const vy = iy * speed + this.knockVy;
      const nextX = Math.max(TILE_SIZE, Math.min(OPEN_WORLD_W - TILE_SIZE, this.playerX + vx * dt));
      const nextY = Math.max(TILE_SIZE, Math.min(OPEN_WORLD_H - TILE_SIZE, this.playerY + vy * dt));

      const tileX = getDimensionTerrainAt(dim, Math.floor(nextX / TILE_SIZE), Math.floor(this.playerY / TILE_SIZE));
      if (isWalkableTerrain(tileX) || this.world.mode === 'creative') this.playerX = nextX;

      const tileY = getDimensionTerrainAt(dim, Math.floor(this.playerX / TILE_SIZE), Math.floor(nextY / TILE_SIZE));
      if (isWalkableTerrain(tileY) || this.world.mode === 'creative') this.playerY = nextY;

      if (isMoving) {
        this.playerFacing = Math.atan2(iy, ix);
        this.walkPhase += dt * (sprinting ? 16 : 12);
        // Subtle terrain-matched footstep dust puffs!
        this.footstepAcc += dt * (sprinting ? 7.5 : 4.2);
        if (this.footstepAcc >= 1) {
          this.footstepAcc = 0;
          const under = getDimensionTerrainAt(
            dim,
            Math.floor(this.playerX / TILE_SIZE),
            Math.floor(this.playerY / TILE_SIZE),
          );
          const dustCol =
            under === 'sand'
              ? '#E2C285'
              : under === 'snow'
                ? '#F1F5F9'
                : under === 'hell_ash' || under === 'lava'
                  ? '#FB923C'
                  : under === 'shallow_water' || under === 'deep_water'
                    ? '#BAE6FD'
                    : '#C5CBB8';
          this.particles.spawn(
            this.playerX + (Math.random() - 0.5) * 8,
            this.playerY + 12,
            -ix * 24 + (Math.random() - 0.5) * 14,
            -iy * 24 - 10,
            sprinting ? 3.2 : 2.3,
            0.34,
            dustCol,
            under === 'shallow_water' ? 'ring' : 'circle',
          );
        }
      }
      this.knockVx *= Math.exp(-10 * dt);
      this.knockVy *= Math.exp(-10 * dt);
    }

    // Ambient floating biome particles around the camera for living atmosphere
    this.ambientParticleAcc += dt * 4.5;
    if (this.ambientParticleAcc >= 1) {
      this.ambientParticleAcc = 0;
      const ax = this.camX + (Math.random() - 0.5) * (this.viewportW / this.zoom);
      const ay = this.camY + (Math.random() - 0.5) * (this.viewportH / this.zoom);
      if (this.activeDimension === 'overworld') {
        const leafCol = isNight ? '#FDE047' : Math.random() < 0.5 ? '#86EFAC' : '#FDE68A';
        this.particles.spawn(
          ax,
          ay - 20,
          14 + Math.random() * 14,
          isNight ? -8 : 12 + Math.random() * 10,
          isNight ? 2.4 : 3.4,
          2.2,
          leafCol,
          isNight ? 'circle' : 'leaf',
          0.99,
        );
      } else if (this.activeDimension === 'cavern') {
        this.particles.spawn(ax, ay, (Math.random() - 0.5) * 10, -10 - Math.random() * 8, 2.3, 2.1, '#7DD3FC', 'circle', 0.99);
      } else if (this.activeDimension === 'hell') {
        this.particles.spawn(ax, ay + 20, (Math.random() - 0.5) * 18, -28 - Math.random() * 20, 2.5, 1.8, '#FB923C', 'spark', 0.99);
      } else {
        this.particles.spawn(ax, ay, (Math.random() - 0.5) * 12, -12, 2.6, 2.2, '#FEF08A', 'circle', 0.99);
      }
    }

    // Smooth camera follow + trauma shake
    const damp = 1 - Math.exp(-8.5 * dt);
    this.camX += (this.playerX - this.camX) * damp;
    this.camY += (this.playerY - this.camY) * damp;

    // 2. Smooth remote co-op player interpolation
    const remoteDamp = 1 - Math.exp(-12 * dt);
    for (const rp of this.remotePlayers.values()) {
      rp.x += (rp.targetX - rp.x) * remoteDamp;
      rp.y += (rp.targetY - rp.y) * remoteDamp;
      if (rp.attackFlash && rp.attackFlash > 0) {
        rp.attackFlash = Math.max(0, rp.attackFlash - dt);
      }
    }

    // 3. Survival Mining, Vitals, Drops, Hostiles & Projectiles
    if (survivalActive) {
      this.stepSurvivalMining(dt);

      // Gentle hunger drain
      this.hungerDrainAcc += dt * (isMoving ? (sprinting ? 0.18 : 0.08) : 0.015);
      if (this.hungerDrainAcc >= 1) {
        this.hungerDrainAcc -= 1;
        this.hunger = Math.max(0, this.hunger - 1);
      }

      // Natural health regeneration when well-fed
      if (this.hunger >= 14 && this.hp < this.maxHp) {
        this.regenTimer += dt;
        if (this.regenTimer >= 4.0) {
          this.regenTimer = 0;
          this.hp = Math.min(this.maxHp, this.hp + 1);
        }
      } else {
        this.regenTimer = 0;
      }

      // Starvation warning tick (never drops below 1 HP from hunger alone)
      if (this.hunger <= 0 && this.hp > 1) {
        this.starveTimer += dt;
        if (this.starveTimer >= 5.0) {
          this.starveTimer = 0;
          this.hp = Math.max(1, this.hp - 1);
          this.floaters.spawn(this.playerX, this.playerY - 22, '-1', '#FB923C', 0.9);
        }
      } else {
        this.starveTimer = 0;
      }

      // Lava hazard tick
      const underfoot = getDimensionTerrainAt(
        dim,
        Math.floor(this.playerX / TILE_SIZE),
        Math.floor(this.playerY / TILE_SIZE),
      );
      if (underfoot === 'lava') {
        this.lavaTickTimer += dt;
        if (this.lavaTickTimer >= 0.75) {
          this.lavaTickTimer = 0;
          this.applyPlayerDamage(3, 0, 0);
        }
      } else {
        this.lavaTickTimer = 0;
      }

      // Overworld Nighttime Hostile Spawning
      if (this.activeDimension === 'overworld' && isNight) {
        this.nightSpawnTimer -= dt;
        if (this.nightSpawnTimer <= 0 && dim.hostiles.length < 8) {
          this.nightSpawnTimer = 11;
          const a = Math.random() * Math.PI * 2;
          const dist = 360 + Math.random() * 140;
          const sx = Math.max(TILE_SIZE * 2, Math.min(OPEN_WORLD_W - TILE_SIZE * 2, this.playerX + Math.cos(a) * dist));
          const sy = Math.max(TILE_SIZE * 2, Math.min(OPEN_WORLD_H - TILE_SIZE * 2, this.playerY + Math.sin(a) * dist));
          if (isWalkableTerrain(getDimensionTerrainAt(dim, Math.floor(sx / TILE_SIZE), Math.floor(sy / TILE_SIZE)))) {
            const arch = Math.random() < 0.62 ? 'shadow_stalker' : 'bone_archer';
            dim.hostiles.push(createHostileEntity(`night_${Date.now().toString(36)}`, arch, sx, sy));
          }
        }
      }
    }

    // Dropped Items physics & magnet pickup
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.exp(-6 * dt);
      d.vy *= Math.exp(-6 * dt);
      if (survivalActive && d.age > 0.22) {
        const dx = this.playerX - d.x;
        const dy = this.playerY - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 76 && dist > 1) {
          d.x += (dx / dist) * 260 * dt;
          d.y += (dy / dist) * 260 * dt;
        }
        if (dist <= 22) {
          const added = addItemToInventory(this.inventory, d.itemId, d.count);
          if (added > 0) {
            const itemDef = getItemDef(d.itemId);
            this.audio.playPickup(2);
            if (itemDef) {
              this.floaters.spawn(
                this.playerX,
                this.playerY - 22,
                `+${added} ${pickText(itemDef.name, this.lang)}`,
                itemDef.accentColor,
                0.88,
              );
            }
            if (added >= d.count) {
              this.drops.splice(i, 1);
            } else {
              d.count -= added;
            }
            this.pushHud();
          }
        }
      }
      if (d.age > 120) this.drops.splice(i, 1);
    }

    // Hostiles AI step
    const hostileEvents = stepHostileEntities(
      dim,
      dt,
      this.playerX,
      this.playerY,
      survivalActive,
      this.particles,
    );
    if (hostileEvents.spawnedProjectiles.length > 0) {
      this.projectiles.push(...hostileEvents.spawnedProjectiles);
    }
    if (hostileEvents.playerHitDamage > 0 && survivalActive) {
      this.applyPlayerDamage(
        hostileEvents.playerHitDamage,
        hostileEvents.playerHitKnockX,
        hostileEvents.playerHitKnockY,
      );
    }

    // Projectiles update & collisions
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (pr.fromPlayer) {
        let hit = false;
        for (let k = 0; k < dim.hostiles.length; k++) {
          const h = dim.hostiles[k];
          if (h.aiState === 'ko') continue;
          if (Math.hypot(h.x - pr.x, h.y - pr.y) <= h.radius + pr.radius + 4) {
            this.damageHostileLocal(h, pr.damage, Math.atan2(pr.vy, pr.vx));
            hit = true;
            break;
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      } else if (survivalActive) {
        if (Math.hypot(this.playerX - pr.x, this.playerY - pr.y) <= 16 + pr.radius) {
          const ang = Math.atan2(pr.vy, pr.vx);
          this.applyPlayerDamage(pr.damage, Math.cos(ang) * 110, Math.sin(ang) * 110);
          this.projectiles.splice(i, 1);
        }
      }
    }

    // 4. Living Ecosystem AI
    stepLivingEcosystem(
      this.world,
      dt,
      this.playerX,
      this.playerY,
      isNight,
      this.particles,
      this.activeDimension,
    );

    // 5. Secret Landmark Discovery Check
    const foundSecret = checkNearbySecrets(this.world, this.playerX, this.playerY, this.activeDimension);
    if (foundSecret) {
      if (!this.world.discoveredIds.includes(foundSecret.rewardElementId)) {
        this.world.discoveredIds.push(foundSecret.rewardElementId);
      }
      this.net.sendSecretUnlock(foundSecret.id, this.activeDimension);
      this.particles.burst(foundSecret.x, foundSecret.y, 28, 45, 165, '#FDE047', 3, 6, 0.4, 0.8);
      this.audio.playDiscovery();
      const rewardDef = getElementDef(foundSecret.rewardElementId, this.world.customElements);
      const rewardName = rewardDef ? pickText(rewardDef.name, this.lang) : foundSecret.rewardElementId;
      this.showToast(
        `${pickText(UI_STRINGS.discoveredSecret, this.lang)} — ${pickText(foundSecret.title, this.lang)} (+${rewardName})`,
        '#FDE047',
      );
      if (survivalActive) {
        this.spawnItemDrops(foundSecret.x, foundSecret.y, [
          { itemId: 'gold_ingot', count: 2 },
          { itemId: 'healing_elixir', count: 1 },
        ]);
        this.gainXp(25);
      }
      this.pushInventory();
      this.pushHud();
    }

    // 6. Particles & Floaters
    this.particles.update(dt);
    this.floaters.update(dt);

    // 7. Throttled WebSocket presence broadcast (15 Hz)
    this.netMoveTimer += dt;
    if (this.netMoveTimer >= 0.066) {
      this.netMoveTimer = 0;
      if (this.connection === 'connected') {
        const heldId =
          this.world.mode === 'survival' ? this.inventory[this.hotbarIndex]?.itemId ?? null : null;
        this.net.sendMove(
          Math.round(this.playerX),
          Math.round(this.playerY),
          Number(this.playerFacing.toFixed(2)),
          this.tool,
          Math.round(this.hoverWx),
          Math.round(this.hoverWy),
          this.activeDimension,
          heldId,
          Math.round(this.hp),
          this.maxHp,
        );
      }
    }

    // 8. Throttled HUD & Minimap refresh (~4 Hz)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.25) {
      this.hudSyncTimer = 0;
      this.pushHud();
    }

    this.minimapTimer -= dt;
    if (this.minimapCtx && this.minimapCanvas && this.minimapTimer <= 0) {
      this.minimapTimer = 0.25;
      renderWorldMinimap(
        this.minimapCtx,
        this.minimapCanvas.width,
        this.world,
        this.activeDimension,
        this.playerX,
        this.playerY,
        Array.from(this.remotePlayers.values()),
      );
    }
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.step(dt);

    // Smooth summed-sine trauma² camera shake (never random harsh buzz!)
    const shakeAmp = this.shakeTrauma * this.shakeTrauma * 10;
    const t = this.timeSec;
    const sx = shakeAmp > 0.08 ? (Math.sin(t * 43) * 0.6 + Math.sin(t * 71) * 0.4) * shakeAmp : 0;
    const sy = shakeAmp > 0.08 ? (Math.cos(t * 47) * 0.6 + Math.sin(t * 83) * 0.4) * shakeAmp : 0;

    const miningProgress: MiningProgress | null = this.miningState
      ? {
          targetId: this.miningState.targetId,
          x: this.miningState.x,
          y: this.miningState.y,
          progress: Math.min(1, this.miningState.elapsed / this.miningState.required),
          label: this.miningState.label,
          hitPulse: this.miningState.hitPulse,
          strikeAngle: this.miningState.strikeAngle,
          materialKind: this.miningState.materialKind,
        }
      : null;

    renderOpenWorld(
      this.ctx,
      this.viewportW,
      this.viewportH,
      this.world,
      this.activeDimension,
      { x: this.camX + sx, y: this.camY + sy, zoom: this.zoom },
      {
        x: this.playerX,
        y: this.playerY,
        facing: this.playerFacing,
        walkPhase: this.walkPhase,
        name: this.playerName,
        color: this.playerColor,
        tool: this.activePlay ? this.tool : 'explore',
        hoverWx: this.hoverWx,
        hoverWy: this.hoverWy,
        brushSize: this.brushSize,
        isSurvival: this.world.mode === 'survival',
        equippedItemId:
          this.world.mode === 'survival' ? this.inventory[this.hotbarIndex]?.itemId ?? null : null,
        armorDefense: computeArmorDefense(this.equipment),
        attackSwingTimer: this.attackSwingTimer,
        invulnTimer: this.invulnTimer,
        miningProgress,
        eatAnimTimer: this.eatAnimTimer,
        eatItemId: this.eatItemId,
      },
      Array.from(this.remotePlayers.values()),
      this.drops,
      this.projectiles,
      this.particles,
      this.floaters,
      this.timeSec,
    );

    this.rafId = requestAnimationFrame(this.loop);
  };

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.resizeObserver?.disconnect();
    this.net.destroy();
    this.audio.destroy();
  }
}
