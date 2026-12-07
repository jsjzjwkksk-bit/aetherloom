import type { Language, LocalizedText } from '../i18n/translations.ts';

export const WORLD_TILES_W = 96;
export const WORLD_TILES_H = 96;
export const TILE_SIZE = 40;
export const OPEN_WORLD_W = WORLD_TILES_W * TILE_SIZE;
export const OPEN_WORLD_H = WORLD_TILES_H * TILE_SIZE;

export type GameMode = 'survival' | 'creative';

export type DimensionId = 'overworld' | 'cavern' | 'hell' | 'aether';

export type TerrainType =
  | 'grass'
  | 'meadow'
  | 'forest'
  | 'sand'
  | 'shallow_water'
  | 'deep_water'
  | 'snow'
  | 'stone'
  | 'obsidian'
  | 'lava'
  | 'crystal_floor'
  | 'path'
  | 'farm'
  | 'bridge'
  | 'cavern_floor'
  | 'hell_ash'
  | 'aether_cloud';

export type BiomeType =
  | 'meadow'
  | 'desert'
  | 'forest'
  | 'crystal'
  | 'frost'
  | 'ember'
  | 'cavern'
  | 'hell'
  | 'aether';

export type WorldPreset = 'balanced' | 'archipelago' | 'crystal' | 'volcanic' | 'frost' | 'flat';

export type WeatherType = 'clear' | 'rain' | 'sand' | 'snow' | 'fireflies';

export type SandboxToolMode = 'explore' | 'terrain' | 'place' | 'stamp' | 'erase' | 'pick';

export type SculptStampId = 'forest' | 'river' | 'oasis' | 'ruins' | 'meadow' | 'crystal';

export type ElementCategory =
  | 'element'
  | 'material'
  | 'nature'
  | 'structure'
  | 'creature'
  | 'wonder';

export type ElementAffinity = 'water' | 'fire' | 'earth' | 'wind' | 'light' | 'life' | 'arcane';

export type PlacementKind = 'terrain' | 'object' | 'creature';

export type VisualArchetype =
  | 'orb'
  | 'crystal'
  | 'tree'
  | 'palm'
  | 'pine'
  | 'flower'
  | 'mushroom'
  | 'rock'
  | 'campfire'
  | 'lantern'
  | 'cottage'
  | 'tower'
  | 'windmill'
  | 'fountain'
  | 'castle'
  | 'pyramid'
  | 'portal'
  | 'shrine'
  | 'statue'
  | 'boat'
  | 'observatory'
  | 'world_tree'
  | 'sundial'
  | 'market'
  | 'well'
  | 'deer'
  | 'fox'
  | 'sheep'
  | 'camel'
  | 'wolf'
  | 'crystal_beetle'
  | 'magma_hound'
  | 'fish'
  | 'butterfly'
  | 'firefly'
  | 'owl'
  | 'phoenix'
  | 'dragon'
  | 'golem'
  | 'wisp'
  | 'villager'
  | 'alchemist'
  | 'bard'
  // Survival & Dimension Archetypes
  | 'ore_vein'
  | 'workbench'
  | 'furnace'
  | 'chest'
  | 'wall'
  | 'torch'
  | 'bed'
  | 'crop'
  | 'berry_bush'
  | 'dimension_portal';

export interface ElementDef {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  category: ElementCategory;
  affinity: ElementAffinity;
  color: string;
  accentColor: string;
  placementKind: PlacementKind;
  terrainPaint?: TerrainType;
  visual: VisualArchetype;
  lightRadius?: number;
  interactive?:
    | 'light'
    | 'portal'
    | 'fountain'
    | 'shrine'
    | 'windmill'
    | 'npc'
    | 'workbench'
    | 'furnace'
    | 'chest'
    | 'bed'
    | 'dim_portal';
  targetDimension?: DimensionId;
  solid?: boolean;
  isSynthesized?: boolean;
  parents?: [string, string];
  /** Optional survival hardness (seconds to break by hand) */
  hardness?: number;
  /** Optional survival tool preference */
  preferredTool?: ToolKind;
  /** Optional minimum mining tier required (0=hand, 1=wood, 2=stone, 3=iron, 4=crystal, 5=emberite) */
  minMiningTier?: number;
}

export interface WorldObject {
  id: string;
  elementId: string;
  x: number;
  y: number;
  scale: number;
  lit: boolean;
  variant: number;
  placedBy?: string;
  /** Optional looted state for dungeon/village chests */
  looted?: boolean;
  /** Optional persistent item slots stored inside a chest */
  storage?: Array<InventorySlot | null>;
}

export interface LivingCreature {
  id: string;
  elementId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  facing: number;
  aiTimer: number;
  mood: 'wander' | 'rest' | 'curious' | 'swim' | 'soar' | 'flee';
  speechText?: string;
  speechTimer?: number;
  hp?: number;
  maxHp?: number;
  hitFlash?: number;
  alertTimer?: number;
}

export type HostileArchetype =
  | 'shadow_stalker'
  | 'bone_archer'
  | 'cave_spider'
  | 'crystal_golem_hostile'
  | 'ember_imp'
  | 'magma_brute'
  | 'sky_sentinel'
  | 'boss_ashen_overlord'
  | 'boss_aether_leviathan';

export interface HostileEntity {
  id: string;
  archetype: HostileArchetype;
  name: LocalizedText;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  facing: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  isBoss: boolean;
  aiState: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'ko';
  aiTimer: number;
  attackCooldown: number;
  telegraphX: number;
  telegraphY: number;
  hitFlash: number;
  koTimer: number;
  attackPattern: number;
}

export interface HostileProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  radius: number;
  life: number;
  fromPlayer: boolean;
}

export interface DroppedItem {
  id: string;
  itemId: string;
  count: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export interface SecretLandmark {
  id: string;
  x: number;
  y: number;
  biome: BiomeType;
  rewardElementId: string;
  title: LocalizedText;
  discovered: boolean;
}

export interface DiscoveryRecipeLog {
  a: string;
  b: string;
  result: string;
  discoveredBy: string;
  timestamp: number;
}

export interface WorldEnvironment {
  timeOfDay: number; // 0..1 (0.25 dawn, 0.5 noon, 0.75 dusk, 0.0/1.0 midnight)
  autoCycle: boolean;
  weather: WeatherType;
}

export interface DimensionData {
  id: DimensionId;
  width: number;
  height: number;
  terrain: TerrainType[];
  objects: WorldObject[];
  creatures: LivingCreature[];
  hostiles: HostileEntity[];
  secrets: SecretLandmark[];
  spawnX: number;
  spawnY: number;
}

export interface WorldData {
  id: string;
  roomCode: string;
  name: string;
  mode: GameMode;
  seed: number;
  preset: WorldPreset;
  width: number;
  height: number;
  /** Overworld terrain (kept at top level for full backward compatibility) */
  terrain: TerrainType[];
  /** Overworld objects (kept at top level for full backward compatibility) */
  objects: WorldObject[];
  /** Overworld creatures (kept at top level for full backward compatibility) */
  creatures: LivingCreature[];
  /** Overworld secrets (kept at top level for full backward compatibility) */
  secrets: SecretLandmark[];
  /** All 4 dimensions (overworld mirrors top-level references on load/migrate) */
  dimensions?: Record<DimensionId, DimensionData>;
  discoveredIds: string[];
  customElements: Record<string, ElementDef>;
  recipeLog: DiscoveryRecipeLog[];
  defeatedBosses?: string[];
  env: WorldEnvironment;
  spawnX: number;
  spawnY: number;
  updatedAt: number;
}

export interface WorldSummary {
  id: string;
  roomCode: string;
  name: string;
  mode: GameMode;
  seed: number;
  preset: WorldPreset;
  objectCount: number;
  creatureCount: number;
  discoveryCount: number;
  bossesDefeated: number;
  updatedAt: number;
}

// === SURVIVAL INVENTORY, TOOLS, ARMOR & CRAFTING ===

export type ToolKind = 'hand' | 'pickaxe' | 'axe' | 'sword' | 'bow';

export type ArmorSlotType = 'helmet' | 'chestplate' | 'boots';

export type ItemCategory =
  | 'material'
  | 'tool'
  | 'weapon'
  | 'armor'
  | 'food'
  | 'block'
  | 'station'
  | 'portal';

export type CraftingStation = 'hand' | 'workbench' | 'furnace';

export interface SurvivalItemDef {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  category: ItemCategory;
  maxStack: number;
  color: string;
  accentColor: string;
  /** Tool/weapon properties */
  toolKind?: ToolKind;
  tier?: number; // 1=wood, 2=stone, 3=iron, 4=crystal, 5=emberite/aether
  damage?: number;
  miningPower?: number;
  maxDurability?: number;
  /** Armor properties */
  armorSlot?: ArmorSlotType;
  defense?: number;
  /** Food / potion properties */
  hungerRestore?: number;
  healRestore?: number;
  /** Placeable object or terrain */
  placeElementId?: string;
  placeTerrain?: TerrainType;
}

export interface InventorySlot {
  itemId: string;
  count: number;
  durability?: number;
}

export interface EquipmentState {
  helmet: string | null;
  chestplate: string | null;
  boots: string | null;
}

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputCount: number;
  station: CraftingStation;
  ingredients: Array<{ itemId: string; count: number }>;
}

export interface ProgressionGoal {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  dimension: DimensionId;
  completed: boolean;
}

export type MiningMaterialKind = 'wood' | 'stone' | 'ore' | 'foliage' | 'crystal';

export interface MiningProgress {
  targetId: string;
  x: number;
  y: number;
  progress: number; // 0..1
  label: string;
  hitPulse?: number; // 0..1 decaying recoil pulse on each rhythmic strike
  strikeAngle?: number;
  materialKind?: MiningMaterialKind;
}

export interface RemotePlayer {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: number;
  tool: SandboxToolMode;
  dimension: DimensionId;
  equippedItemId?: string;
  hp?: number;
  maxHp?: number;
  attackFlash?: number;
  cursorX: number;
  cursorY: number;
  lastSeen: number;
}

export interface ChatMessage {
  id: string;
  sender: string;
  color: string;
  text: string;
  kind: 'chat' | 'system' | 'discovery' | 'boss';
  timestamp: number;
}

export interface TileDelta {
  tx: number;
  ty: number;
  terrain: TerrainType;
}

export type ConnectionState = 'offline' | 'connecting' | 'connected';

export interface ActiveBossHud {
  id: string;
  name: LocalizedText;
  hp: number;
  maxHp: number;
  archetype: HostileArchetype;
}

export interface SandboxHudSnapshot {
  worldId: string;
  worldName: string;
  mode: GameMode;
  dimension: DimensionId;
  roomCode: string;
  biome: BiomeType;
  playerX: number;
  playerY: number;
  zoom: number;
  // Creative builder tools
  tool: SandboxToolMode;
  brushSize: 1 | 2 | 3;
  selectedTerrain: TerrainType;
  selectedElementId: string;
  selectedStamp: SculptStampId;
  // Survival state
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  armorDefense: number;
  xp: number;
  level: number;
  isDead: boolean;
  hotbarIndex: number;
  inventory: Array<InventorySlot | null>; // 27 slots: 0..8 hotbar, 9..26 backpack
  equipment: EquipmentState;
  nearWorkbench: boolean;
  nearFurnace: boolean;
  activeBoss: ActiveBossHud | null;
  defeatedBosses: string[];
  completedGoalsCount: number;
  totalGoalsCount: number;
  // Shared world stats
  discoveredCount: number;
  objectCount: number;
  creatureCount: number;
  hostileCount: number;
  secretsFound: number;
  secretsTotal: number;
  env: WorldEnvironment;
  connection: ConnectionState;
  remotePlayers: RemotePlayer[];
  toast: { text: string; accent: string; id: number } | null;
  lang: Language;
  muted: boolean;
}
