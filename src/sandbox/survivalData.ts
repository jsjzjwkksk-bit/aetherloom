import type {
  ArmorSlotType,
  CraftingRecipe,
  CraftingStation,
  DimensionId,
  EquipmentState,
  HostileArchetype,
  InventorySlot,
  ProgressionGoal,
  SurvivalItemDef,
  TerrainType,
  ToolKind,
} from './types';

export const INVENTORY_SIZE = 27; // 0..8 = Hotbar (9 slots), 9..26 = Backpack (18 slots)
export const HOTBAR_SIZE = 9;

export const SURVIVAL_ITEMS: Record<string, SurvivalItemDef> = {
  // === RAW & REFINED MATERIALS (17) ===
  wood_log: {
    id: 'wood_log',
    name: { en: 'Timber Log', ar: 'جذع خشب' },
    description: { en: 'Harvested from trees. Craft into planks and tools.', ar: 'يُجمع من الأشجار لصنع الألواح والأدوات.' },
    category: 'material',
    maxStack: 64,
    color: '#8C5832',
    accentColor: '#C99460',
  },
  planks: {
    id: 'planks',
    name: { en: 'Oak Planks', ar: 'ألواح خشبية' },
    description: { en: 'Shaped wood boards for shelters, benches, and sticks.', ar: 'ألواح مصقولة لبناء المأوى وطاولة الصنع.' },
    category: 'material',
    maxStack: 64,
    color: '#B67D47',
    accentColor: '#E5BC86',
    placeTerrain: 'bridge',
  },
  stick: {
    id: 'stick',
    name: { en: 'Wood Stick', ar: 'عصا خشبية' },
    description: { en: 'Sturdy handle for pickaxes, swords, and torches.', ar: 'مقبض متين للفؤوس والسيوف والمشاعل.' },
    category: 'material',
    maxStack: 64,
    color: '#9A683B',
    accentColor: '#D6A46E',
  },
  fiber: {
    id: 'fiber',
    name: { en: 'Plant Fiber', ar: 'ألياف نباتية' },
    description: { en: 'Tough meadow reeds for bows, beds, and gear.', ar: 'ألياف طبيعية لصنع الأقواس والأسِرّة.' },
    category: 'material',
    maxStack: 64,
    color: '#5CA857',
    accentColor: '#A7E696',
  },
  stone_chunk: {
    id: 'stone_chunk',
    name: { en: 'Cobblestone', ar: 'حجر صلب' },
    description: { en: 'Mined bedrock for furnaces, walls, and stone gear.', ar: 'حجر مُستخرج لبناء الأفران والأسوار والأدوات.' },
    category: 'material',
    maxStack: 64,
    color: '#7E8790',
    accentColor: '#C0C9D1',
    placeTerrain: 'path',
  },
  coal: {
    id: 'coal',
    name: { en: 'Coal Chunk', ar: 'فحم حجري' },
    description: { en: 'Fuel for smelting ore and lighting torches.', ar: 'وقود لصهر المعادن وإشعال المشاعل.' },
    category: 'material',
    maxStack: 64,
    color: '#2A2F33',
    accentColor: '#5B646C',
  },
  iron_ore: {
    id: 'iron_ore',
    name: { en: 'Raw Iron', ar: 'خام الحديد' },
    description: { en: 'Smelt in a Furnace into durable Iron Ingots.', ar: 'يُصهر في الفرن للحصول على سبائك الحديد.' },
    category: 'material',
    maxStack: 64,
    color: '#8D7D74',
    accentColor: '#D6B29C',
  },
  iron_ingot: {
    id: 'iron_ingot',
    name: { en: 'Iron Ingot', ar: 'سبيكة حديد' },
    description: { en: 'Forged iron bar for armor, swords, and deep mining.', ar: 'حديد مصهور للدروع والسيوف والتعدين العميق.' },
    category: 'material',
    maxStack: 64,
    color: '#C7CFD6',
    accentColor: '#F3F7FA',
  },
  gold_ore: {
    id: 'gold_ore',
    name: { en: 'Raw Gold', ar: 'خام الذهب' },
    description: { en: 'Precious ore found in caverns and desert crags.', ar: 'خام ثمين في الكهوف والصخور الصحراوية.' },
    category: 'material',
    maxStack: 64,
    color: '#A18A46',
    accentColor: '#FDE047',
  },
  gold_ingot: {
    id: 'gold_ingot',
    name: { en: 'Gold Ingot', ar: 'سبيكة ذهب' },
    description: { en: 'Gleaming bullion for Aether portals and elixirs.', ar: 'ذهب مصقول لصنع بوابات الأثير والإكسير.' },
    category: 'material',
    maxStack: 64,
    color: '#EAB308',
    accentColor: '#FEF08A',
  },
  crystal_shard: {
    id: 'crystal_shard',
    name: { en: 'Crystal Shard', ar: 'شظية بلّور' },
    description: { en: 'Resonant prism mined from Crystal Ridge & Caverns.', ar: 'بلّور رنان يُستخرج من تلال البلّور والكهوف.' },
    category: 'material',
    maxStack: 64,
    color: '#8B5CF6',
    accentColor: '#DDD6FE',
  },
  obsidian_block: {
    id: 'obsidian_block',
    name: { en: 'Obsidian Core', ar: 'لبّ السبج' },
    description: { en: 'Volcanic glass needed to build the Ember Hell Portal.', ar: 'صخر بركاني داكن لبناء بوابة أراضي الجحيم.' },
    category: 'material',
    maxStack: 64,
    color: '#2F243A',
    accentColor: '#8B6FB3',
  },
  emberite_ore: {
    id: 'emberite_ore',
    name: { en: 'Emberite Ore', ar: 'خام الجمر' },
    description: { en: 'Fiery Hell-dimension ore. Smelt for mythic gear.', ar: 'خام ناري من أراضي الجحيم لصناعة أقوى العتاد.' },
    category: 'material',
    maxStack: 64,
    color: '#B91C1C',
    accentColor: '#FB923C',
  },
  emberite_ingot: {
    id: 'emberite_ingot',
    name: { en: 'Emberite Ingot', ar: 'سبيكة الجمر' },
    description: { en: 'Blazing alloy forged from Emberite and Obsidian.', ar: 'سبيكة متقدة تُصهر من خام الجمر.' },
    category: 'material',
    maxStack: 64,
    color: '#EA580C',
    accentColor: '#FDE047',
  },
  aetherium_gem: {
    id: 'aetherium_gem',
    name: { en: 'Aetherium Gem', ar: 'جوهرة الأثير' },
    description: { en: 'Celestial sky-crystal found only in Aether Skyrealm.', ar: 'جوهرة سماوية نادرة توجد فقط في سماء الأثير.' },
    category: 'material',
    maxStack: 64,
    color: '#2DD4BF',
    accentColor: '#CCFBF1',
  },
  leather: {
    id: 'leather',
    name: { en: 'Wild Hide', ar: 'جلد بري' },
    description: { en: 'Cured hide for starter explorer armor.', ar: 'جلد متين لصنع دروع المستكشف الأولى.' },
    category: 'material',
    maxStack: 64,
    color: '#9A5A32',
    accentColor: '#D49566',
  },
  boss_trophy_ash: {
    id: 'boss_trophy_ash',
    name: { en: 'Ashen Crown', ar: 'تاج الرماد' },
    description: { en: 'Trophy of the Ashen Overlord. Unlocks Aether mastery.', ar: 'غنيمة سيّد الرماد. رمز السيطرة على أراضي الجحيم.' },
    category: 'material',
    maxStack: 16,
    color: '#F97316',
    accentColor: '#FEF08A',
  },
  boss_trophy_aether: {
    id: 'boss_trophy_aether',
    name: { en: 'Aether Heart', ar: 'قلب الأثير' },
    description: { en: 'Celestial relic of the Aether Leviathan.', ar: 'أثر سماوي أسطوري من تنّين الأثير.' },
    category: 'material',
    maxStack: 16,
    color: '#2DD4BF',
    accentColor: '#FDE68A',
  },

  // === FOOD & CONSUMABLES (5) ===
  berries: {
    id: 'berries',
    name: { en: 'Wild Berries', ar: 'توت بري' },
    description: { en: 'Eat to restore 4 hunger and 1 heart.', ar: 'يعيد 4 جوع وقلب واحد.' },
    category: 'food',
    maxStack: 32,
    color: '#E11D48',
    accentColor: '#FDA4AF',
    hungerRestore: 4,
    healRestore: 1,
  },
  raw_meat: {
    id: 'raw_meat',
    name: { en: 'Raw Venison', ar: 'لحم نيء' },
    description: { en: 'Cook in a Furnace for rich nourishment.', ar: 'اطهه في الفرن لطعام مشبع.' },
    category: 'food',
    maxStack: 32,
    color: '#BE4B4B',
    accentColor: '#F3B0B0',
    hungerRestore: 3,
    healRestore: 0,
  },
  cooked_meat: {
    id: 'cooked_meat',
    name: { en: 'Roast Steak', ar: 'لحم مشوي' },
    description: { en: 'Hearty meal restoring 8 hunger and 4 health.', ar: 'وجبة دسمة تعيد 8 جوع و4 صحة.' },
    category: 'food',
    maxStack: 32,
    color: '#8C4422',
    accentColor: '#E8A878',
    hungerRestore: 8,
    healRestore: 4,
  },
  oasis_bread: {
    id: 'oasis_bread',
    name: { en: 'Oasis Bread', ar: 'خبز الواحة' },
    description: { en: 'Warm golden loaf restoring 6 hunger and 2 health.', ar: 'رغيف دافئ يعيد 6 جوع و2 صحة.' },
    category: 'food',
    maxStack: 32,
    color: '#D4953A',
    accentColor: '#FDE68A',
    hungerRestore: 6,
    healRestore: 2,
  },
  healing_elixir: {
    id: 'healing_elixir',
    name: { en: 'Vitality Elixir', ar: 'إكسير الشفاء' },
    description: { en: 'Restores 12 health and 4 hunger instantly.', ar: 'يعيد 12 صحة و4 جوع فوراً.' },
    category: 'food',
    maxStack: 16,
    color: '#10B981',
    accentColor: '#A7F3D0',
    hungerRestore: 4,
    healRestore: 12,
  },
  mushroom_stew: {
    id: 'mushroom_stew',
    name: { en: 'Mushroom Stew', ar: 'شوربة الفطر الساخنة' },
    description: { en: 'Steaming forest stew restoring 10 hunger and 6 health.', ar: 'شوربة دافئة تعيد 10 جوع و6 صحة.' },
    category: 'food',
    maxStack: 16,
    color: '#B45309',
    accentColor: '#FDE68A',
    hungerRestore: 10,
    healRestore: 6,
  },

  // === TOOLS & WEAPONS (15) ===
  wood_pickaxe: {
    id: 'wood_pickaxe',
    name: { en: 'Wood Pickaxe', ar: 'معول خشبي' },
    description: { en: 'Tier 1 pickaxe. Mines Stone and Coal.', ar: 'معول مستوى 1 لتعدين الحجر والفحم.' },
    category: 'tool',
    maxStack: 1,
    color: '#A1683A',
    accentColor: '#DEB27E',
    toolKind: 'pickaxe',
    tier: 1,
    damage: 3,
    miningPower: 2.2,
    maxDurability: 60,
  },
  stone_pickaxe: {
    id: 'stone_pickaxe',
    name: { en: 'Stone Pickaxe', ar: 'معول حجري' },
    description: { en: 'Tier 2 pickaxe. Mines Iron Ore rapidly.', ar: 'معول مستوى 2 لتعدين الحديد بسرعة.' },
    category: 'tool',
    maxStack: 1,
    color: '#8C959E',
    accentColor: '#CFD7DF',
    toolKind: 'pickaxe',
    tier: 2,
    damage: 4,
    miningPower: 3.4,
    maxDurability: 110,
  },
  iron_pickaxe: {
    id: 'iron_pickaxe',
    name: { en: 'Iron Pickaxe', ar: 'معول حديدي' },
    description: { en: 'Tier 3 pickaxe. Mines Gold, Crystal, and Obsidian.', ar: 'معول مستوى 3 لتعدين الذهب والبلّور والسبج.' },
    category: 'tool',
    maxStack: 1,
    color: '#C8D1D9',
    accentColor: '#F8FAFC',
    toolKind: 'pickaxe',
    tier: 3,
    damage: 5,
    miningPower: 5.0,
    maxDurability: 200,
  },
  crystal_pickaxe: {
    id: 'crystal_pickaxe',
    name: { en: 'Crystal Pickaxe', ar: 'معول بلّوري' },
    description: { en: 'Tier 4 pickaxe. Mines Emberite in Hell.', ar: 'معول مستوى 4 لتعدين خام الجمر في الجحيم.' },
    category: 'tool',
    maxStack: 1,
    color: '#8B5CF6',
    accentColor: '#DDD6FE',
    toolKind: 'pickaxe',
    tier: 4,
    damage: 6,
    miningPower: 6.8,
    maxDurability: 320,
  },
  emberite_pickaxe: {
    id: 'emberite_pickaxe',
    name: { en: 'Emberite Pickaxe', ar: 'معول الجمر' },
    description: { en: 'Tier 5 mythic pickaxe. Shatters Aetherium effortlessly.', ar: 'معول أسطوري مستوى 5 يحطم جواهر الأثير بسهولة.' },
    category: 'tool',
    maxStack: 1,
    color: '#EA580C',
    accentColor: '#FDE047',
    toolKind: 'pickaxe',
    tier: 5,
    damage: 8,
    miningPower: 9.0,
    maxDurability: 500,
  },
  wood_axe: {
    id: 'wood_axe',
    name: { en: 'Wood Axe', ar: 'فأس خشبي' },
    description: { en: 'Chops oak, pine, and palm timber swiftly.', ar: 'يقطع الأشجار والنخيل بسرعة.' },
    category: 'tool',
    maxStack: 1,
    color: '#9C6234',
    accentColor: '#D6A46E',
    toolKind: 'axe',
    tier: 1,
    damage: 4,
    miningPower: 2.5,
    maxDurability: 65,
  },
  iron_axe: {
    id: 'iron_axe',
    name: { en: 'Iron Axe', ar: 'فأس حديدي' },
    description: { en: 'Heavy steel axe for fast timber harvesting & cleave.', ar: 'فأس فولاذي قوي لقطع الأخشاب والقتال.' },
    category: 'tool',
    maxStack: 1,
    color: '#BFC9D1',
    accentColor: '#F1F5F9',
    toolKind: 'axe',
    tier: 3,
    damage: 7,
    miningPower: 5.2,
    maxDurability: 210,
  },
  wood_sword: {
    id: 'wood_sword',
    name: { en: 'Wood Blade', ar: 'سيف خشبي' },
    description: { en: 'Starter sword for fending off night stalkers.', ar: 'سيف أولي للدفاع ضد وحوش الليل.' },
    category: 'weapon',
    maxStack: 1,
    color: '#A56D3B',
    accentColor: '#E5BC86',
    toolKind: 'sword',
    tier: 1,
    damage: 6,
    miningPower: 1.4,
    maxDurability: 80,
  },
  stone_sword: {
    id: 'stone_sword',
    name: { en: 'Stone Broadsword', ar: 'سيف حجري' },
    description: { en: 'Reliable blade with crisp knockback.', ar: 'نصل حجري متين بضربة مرتدة قوية.' },
    category: 'weapon',
    maxStack: 1,
    color: '#8B949E',
    accentColor: '#DCE2E8',
    toolKind: 'sword',
    tier: 2,
    damage: 9,
    miningPower: 1.5,
    maxDurability: 140,
  },
  iron_sword: {
    id: 'iron_sword',
    name: { en: 'Iron Sabre', ar: 'سيف حديدي' },
    description: { en: 'Sharp cavern-forged sabre dealing 13 damage.', ar: 'سيف حديدي حاد يسبب 13 ضرراً.' },
    category: 'weapon',
    maxStack: 1,
    color: '#CBD5E1',
    accentColor: '#FFFFFF',
    toolKind: 'sword',
    tier: 3,
    damage: 13,
    miningPower: 1.8,
    maxDurability: 240,
  },
  crystal_sword: {
    id: 'crystal_sword',
    name: { en: 'Crystal Greatsword', ar: 'سيف البلّور' },
    description: { en: 'Resonant arcane blade dealing 18 damage.', ar: 'سيف بلّوري سحري يسبب 18 ضرراً.' },
    category: 'weapon',
    maxStack: 1,
    color: '#9333EA',
    accentColor: '#E9D5FF',
    toolKind: 'sword',
    tier: 4,
    damage: 18,
    miningPower: 2.2,
    maxDurability: 360,
  },
  emberite_sword: {
    id: 'emberite_sword',
    name: { en: 'Emberite Cleaver', ar: 'سيف الجمر الأسطوري' },
    description: { en: 'Volcanic boss-slayer blade dealing 26 damage.', ar: 'سيف بركاني قاهر للزعماء يسبب 26 ضرراً.' },
    category: 'weapon',
    maxStack: 1,
    color: '#EA580C',
    accentColor: '#FDE047',
    toolKind: 'sword',
    tier: 5,
    damage: 26,
    miningPower: 2.5,
    maxDurability: 520,
  },
  aether_blade: {
    id: 'aether_blade',
    name: { en: 'Aether Starblade', ar: 'نصل الأثير السماوي' },
    description: { en: 'Endgame celestial sword dealing 34 damage.', ar: 'أقوى سيف سماوي في اللعبة بضرر 34.' },
    category: 'weapon',
    maxStack: 1,
    color: '#2DD4BF',
    accentColor: '#FEF08A',
    toolKind: 'sword',
    tier: 6,
    damage: 34,
    miningPower: 3.0,
    maxDurability: 700,
  },
  sun_bow: {
    id: 'sun_bow',
    name: { en: 'Hunter Bow', ar: 'قوس الصياد' },
    description: { en: 'Fires fast piercing arrows at distant threats.', ar: 'يطلق سهاماً سريعة لإصابة الأعداء عن بُعد.' },
    category: 'weapon',
    maxStack: 1,
    color: '#B87A40',
    accentColor: '#FDE68A',
    toolKind: 'bow',
    tier: 2,
    damage: 11,
    miningPower: 1.0,
    maxDurability: 220,
  },

  // === ARMOR SETS (9: Leather, Iron, Crystal/Emberite) ===
  leather_helmet: {
    id: 'leather_helmet',
    name: { en: 'Hide Hood', ar: 'خوذة جلدية' },
    description: { en: '+1 Armor defense.', ar: '+1 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#9A5A32',
    accentColor: '#D49566',
    armorSlot: 'helmet',
    defense: 1,
  },
  leather_chest: {
    id: 'leather_chest',
    name: { en: 'Hide Tunic', ar: 'درع جلدي' },
    description: { en: '+2 Armor defense.', ar: '+2 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#8C4D27',
    accentColor: '#C9895B',
    armorSlot: 'chestplate',
    defense: 2,
  },
  leather_boots: {
    id: 'leather_boots',
    name: { en: 'Hide Boots', ar: 'حذاء جلدي' },
    description: { en: '+1 Armor defense.', ar: '+1 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#7A4221',
    accentColor: '#B8784A',
    armorSlot: 'boots',
    defense: 1,
  },
  iron_helmet: {
    id: 'iron_helmet',
    name: { en: 'Iron Helm', ar: 'خوذة حديدية' },
    description: { en: '+2 Armor defense.', ar: '+2 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#B8C4CE',
    accentColor: '#F1F5F9',
    armorSlot: 'helmet',
    defense: 2,
  },
  iron_chest: {
    id: 'iron_chest',
    name: { en: 'Iron Cuirass', ar: 'درع حديدي' },
    description: { en: '+4 Armor defense.', ar: '+4 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#A8B5C0',
    accentColor: '#E2E8F0',
    armorSlot: 'chestplate',
    defense: 4,
  },
  iron_boots: {
    id: 'iron_boots',
    name: { en: 'Iron Greaves', ar: 'حذاء حديدي' },
    description: { en: '+2 Armor defense.', ar: '+2 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#94A3B8',
    accentColor: '#CBD5E1',
    armorSlot: 'boots',
    defense: 2,
  },
  crystal_helmet: {
    id: 'crystal_helmet',
    name: { en: 'Crystal Helm', ar: 'خوذة الكريستال' },
    description: { en: '+3 Armor defense.', ar: '+3 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#0284C7',
    accentColor: '#67E8F9',
    armorSlot: 'helmet',
    defense: 3,
  },
  crystal_chest: {
    id: 'crystal_chest',
    name: { en: 'Crystal Plate', ar: 'درع الكريستال' },
    description: { en: '+4 Armor defense.', ar: '+4 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#0369A1',
    accentColor: '#38BDF8',
    armorSlot: 'chestplate',
    defense: 4,
  },
  crystal_boots: {
    id: 'crystal_boots',
    name: { en: 'Crystal Greaves', ar: 'حذاء الكريستال' },
    description: { en: '+3 Armor defense.', ar: '+3 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#075985',
    accentColor: '#BAE6FD',
    armorSlot: 'boots',
    defense: 3,
  },
  emberite_helmet: {
    id: 'emberite_helmet',
    name: { en: 'Emberite Crown', ar: 'خوذة الجمر' },
    description: { en: '+4 Armor defense.', ar: '+4 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#DC2626',
    accentColor: '#FDE047',
    armorSlot: 'helmet',
    defense: 4,
  },
  emberite_chest: {
    id: 'emberite_chest',
    name: { en: 'Emberite Plate', ar: 'درع الجمر' },
    description: { en: '+6 Armor defense.', ar: '+6 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#B91C1C',
    accentColor: '#FB923C',
    armorSlot: 'chestplate',
    defense: 6,
  },
  emberite_boots: {
    id: 'emberite_boots',
    name: { en: 'Emberite Sabatons', ar: 'حذاء الجمر' },
    description: { en: '+4 Armor defense.', ar: '+4 دفاع.' },
    category: 'armor',
    maxStack: 1,
    color: '#991B1B',
    accentColor: '#FDBA74',
    armorSlot: 'boots',
    defense: 4,
  },

  // === CRAFTABLE STATIONS, STRUCTURES & PORTALS (12) ===
  workbench: {
    id: 'workbench',
    name: { en: 'Workbench', ar: 'طاولة الصنع' },
    description: { en: 'Place and stand nearby to craft tools, weapons, armor, and portals.', ar: 'ضعها وقف بقربها لصنع الأدوات والأسلحة والدروع والبوابات.' },
    category: 'station',
    maxStack: 16,
    color: '#A56A3A',
    accentColor: '#F3D096',
    placeElementId: 'workbench',
  },
  furnace: {
    id: 'furnace',
    name: { en: 'Stone Furnace', ar: 'فرن الصهر' },
    description: { en: 'Place and stand nearby to smelt ores and cook meat.', ar: 'ضعه وقف بقربه لصهر المعادن وطهي الطعام.' },
    category: 'station',
    maxStack: 16,
    color: '#6E767E',
    accentColor: '#FB923C',
    placeElementId: 'furnace',
  },
  chest: {
    id: 'chest',
    name: { en: 'Timber Chest', ar: 'صندوق خشبي' },
    description: { en: 'Sturdy supply crate for bases and outposts.', ar: 'صندوق متين لتخزين الموارد في قاعدتك.' },
    category: 'station',
    maxStack: 16,
    color: '#9A6332',
    accentColor: '#EAB308',
    placeElementId: 'chest',
  },
  torch: {
    id: 'torch',
    name: { en: 'Wall Torch', ar: 'مشعل مضيء' },
    description: { en: 'Bright night light that wards off darkness in caves and bases.', ar: 'ينير الظلام في الكهوف وحول منزلك.' },
    category: 'block',
    maxStack: 64,
    color: '#F59E0B',
    accentColor: '#FEF08A',
    placeElementId: 'torch',
  },
  wood_wall: {
    id: 'wood_wall',
    name: { en: 'Timber Wall', ar: 'جدار خشبي' },
    description: { en: 'Solid log wall for houses and shelters.', ar: 'جدار خشبي متين لبناء المنازل والملاجئ.' },
    category: 'block',
    maxStack: 64,
    color: '#8C5832',
    accentColor: '#C99460',
    placeElementId: 'wood_wall',
  },
  stone_wall: {
    id: 'stone_wall',
    name: { en: 'Fortress Wall', ar: 'سور حجري' },
    description: { en: 'Reinforced stone masonry for castles and strongholds.', ar: 'سور حجري حصين لبناء القلاع والحصون.' },
    category: 'block',
    maxStack: 64,
    color: '#7E8790',
    accentColor: '#CBD5E1',
    placeElementId: 'stone_wall',
  },
  bed: {
    id: 'bed',
    name: { en: 'Camp Bed', ar: 'سرير مخيّم' },
    description: { en: 'Place and interact to set respawn point & heal to full.', ar: 'ضعه وتفاعل معه لتحديد نقطة العودة واستعادة الصحة.' },
    category: 'station',
    maxStack: 8,
    color: '#DC2626',
    accentColor: '#F5EFE2',
    placeElementId: 'bed',
  },
  crop_plot: {
    id: 'crop_plot',
    name: { en: 'Wheat Seed', ar: 'بذور قمح' },
    description: { en: 'Plant golden crops to harvest for Oasis Bread.', ar: 'ازرع القمح لصناعة خبز الواحة.' },
    category: 'block',
    maxStack: 64,
    color: '#CA8A04',
    accentColor: '#FEF08A',
    placeElementId: 'wheat_crop',
  },
  cottage_kit: {
    id: 'cottage_kit',
    name: { en: 'Cottage Blueprint', ar: 'مخطط كوخ' },
    description: { en: 'Constructs a full warm timber cottage instantly.', ar: 'يبني كوخاً دافئاً متكاملاً دفعة واحدة.' },
    category: 'block',
    maxStack: 8,
    color: '#C87D55',
    accentColor: '#FDE68A',
    placeElementId: 'cottage',
  },
  cavern_portal: {
    id: 'cavern_portal',
    name: { en: 'Cavern Gate', ar: 'بوابة الكهوف' },
    description: { en: 'Step through to descend into the ore-rich Deep Caverns.', ar: 'ادخلها للنزول إلى الكهوف العميقة الغنية بالمعادن.' },
    category: 'portal',
    maxStack: 4,
    color: '#64748B',
    accentColor: '#38BDF8',
    placeElementId: 'cavern_portal',
  },
  hell_portal: {
    id: 'hell_portal',
    name: { en: 'Hell Portal', ar: 'بوابة الجحيم' },
    description: { en: 'Obsidian fire arch leading to Infernal Ashlands & Ashen Overlord.', ar: 'بوابة سبج مشتعلة تقود لأراضي الجحيم وسيّد الرماد.' },
    category: 'portal',
    maxStack: 4,
    color: '#DC2626',
    accentColor: '#FB923C',
    placeElementId: 'hell_portal',
  },
  aether_portal: {
    id: 'aether_portal',
    name: { en: 'Aether Gate', ar: 'بوابة الأثير السماوية' },
    description: { en: 'Celestial arch leading to Aether Skyrealm & Aether Leviathan.', ar: 'بوابة سماوية تقود إلى سماء الأثير وتنّين الأثير.' },
    category: 'portal',
    maxStack: 4,
    color: '#2DD4BF',
    accentColor: '#FEF08A',
    placeElementId: 'aether_portal',
  },
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // === HAND CRAFTING ===
  {
    id: 'r_planks',
    outputItemId: 'planks',
    outputCount: 4,
    station: 'hand',
    ingredients: [{ itemId: 'wood_log', count: 1 }],
  },
  {
    id: 'r_stick',
    outputItemId: 'stick',
    outputCount: 4,
    station: 'hand',
    ingredients: [{ itemId: 'planks', count: 2 }],
  },
  {
    id: 'r_workbench',
    outputItemId: 'workbench',
    outputCount: 1,
    station: 'hand',
    ingredients: [{ itemId: 'planks', count: 4 }],
  },
  {
    id: 'r_torch',
    outputItemId: 'torch',
    outputCount: 4,
    station: 'hand',
    ingredients: [
      { itemId: 'stick', count: 1 },
      { itemId: 'coal', count: 1 },
    ],
  },
  {
    id: 'r_wood_wall',
    outputItemId: 'wood_wall',
    outputCount: 2,
    station: 'hand',
    ingredients: [{ itemId: 'planks', count: 3 }],
  },
  {
    id: 'r_stone_wall',
    outputItemId: 'stone_wall',
    outputCount: 2,
    station: 'hand',
    ingredients: [{ itemId: 'stone_chunk', count: 3 }],
  },
  {
    id: 'r_wood_pick_hand',
    outputItemId: 'wood_pickaxe',
    outputCount: 1,
    station: 'hand',
    ingredients: [
      { itemId: 'planks', count: 3 },
      { itemId: 'stick', count: 2 },
    ],
  },
  {
    id: 'r_wood_sword_hand',
    outputItemId: 'wood_sword',
    outputCount: 1,
    station: 'hand',
    ingredients: [
      { itemId: 'planks', count: 2 },
      { itemId: 'stick', count: 1 },
    ],
  },

  // === WORKBENCH CRAFTING ===
  {
    id: 'r_furnace',
    outputItemId: 'furnace',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'stone_chunk', count: 8 }],
  },
  {
    id: 'r_chest',
    outputItemId: 'chest',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'planks', count: 8 }],
  },
  {
    id: 'r_bed',
    outputItemId: 'bed',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'planks', count: 4 },
      { itemId: 'fiber', count: 4 },
    ],
  },
  {
    id: 'r_cottage_kit',
    outputItemId: 'cottage_kit',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'planks', count: 12 },
      { itemId: 'stone_chunk', count: 8 },
    ],
  },
  {
    id: 'r_wood_axe',
    outputItemId: 'wood_axe',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'planks', count: 3 },
      { itemId: 'stick', count: 2 },
    ],
  },
  {
    id: 'r_stone_pickaxe',
    outputItemId: 'stone_pickaxe',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'stone_chunk', count: 3 },
      { itemId: 'stick', count: 2 },
    ],
  },
  {
    id: 'r_stone_sword',
    outputItemId: 'stone_sword',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'stone_chunk', count: 2 },
      { itemId: 'stick', count: 1 },
    ],
  },
  {
    id: 'r_sun_bow',
    outputItemId: 'sun_bow',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'stick', count: 3 },
      { itemId: 'fiber', count: 3 },
    ],
  },
  {
    id: 'r_iron_pickaxe',
    outputItemId: 'iron_pickaxe',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'iron_ingot', count: 3 },
      { itemId: 'stick', count: 2 },
    ],
  },
  {
    id: 'r_iron_axe',
    outputItemId: 'iron_axe',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'iron_ingot', count: 3 },
      { itemId: 'stick', count: 2 },
    ],
  },
  {
    id: 'r_iron_sword',
    outputItemId: 'iron_sword',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'iron_ingot', count: 2 },
      { itemId: 'stick', count: 1 },
    ],
  },
  {
    id: 'r_crystal_pickaxe',
    outputItemId: 'crystal_pickaxe',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'crystal_shard', count: 3 },
      { itemId: 'iron_ingot', count: 2 },
    ],
  },
  {
    id: 'r_crystal_sword',
    outputItemId: 'crystal_sword',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'crystal_shard', count: 3 },
      { itemId: 'iron_ingot', count: 1 },
    ],
  },
  {
    id: 'r_emberite_pickaxe',
    outputItemId: 'emberite_pickaxe',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'emberite_ingot', count: 3 },
      { itemId: 'obsidian_block', count: 2 },
    ],
  },
  {
    id: 'r_emberite_sword',
    outputItemId: 'emberite_sword',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'emberite_ingot', count: 3 },
      { itemId: 'obsidian_block', count: 1 },
    ],
  },
  {
    id: 'r_aether_blade',
    outputItemId: 'aether_blade',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'aetherium_gem', count: 4 },
      { itemId: 'emberite_ingot', count: 2 },
    ],
  },
  // Armor recipes
  {
    id: 'r_leather_helmet',
    outputItemId: 'leather_helmet',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'leather', count: 3 }],
  },
  {
    id: 'r_leather_chest',
    outputItemId: 'leather_chest',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'leather', count: 5 }],
  },
  {
    id: 'r_leather_boots',
    outputItemId: 'leather_boots',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'leather', count: 3 }],
  },
  {
    id: 'r_iron_helmet',
    outputItemId: 'iron_helmet',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'iron_ingot', count: 4 }],
  },
  {
    id: 'r_iron_chest',
    outputItemId: 'iron_chest',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'iron_ingot', count: 6 }],
  },
  {
    id: 'r_iron_boots',
    outputItemId: 'iron_boots',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'iron_ingot', count: 4 }],
  },
  {
    id: 'r_crystal_helmet',
    outputItemId: 'crystal_helmet',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'crystal_shard', count: 4 },
      { itemId: 'iron_ingot', count: 2 },
    ],
  },
  {
    id: 'r_crystal_chest',
    outputItemId: 'crystal_chest',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'crystal_shard', count: 6 },
      { itemId: 'iron_ingot', count: 3 },
    ],
  },
  {
    id: 'r_crystal_boots',
    outputItemId: 'crystal_boots',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'crystal_shard', count: 4 },
      { itemId: 'iron_ingot', count: 2 },
    ],
  },
  {
    id: 'r_emberite_helmet',
    outputItemId: 'emberite_helmet',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'emberite_ingot', count: 4 }],
  },
  {
    id: 'r_emberite_chest',
    outputItemId: 'emberite_chest',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'emberite_ingot', count: 6 }],
  },
  {
    id: 'r_emberite_boots',
    outputItemId: 'emberite_boots',
    outputCount: 1,
    station: 'workbench',
    ingredients: [{ itemId: 'emberite_ingot', count: 4 }],
  },
  // Food & Elixir & Portals
  {
    id: 'r_oasis_bread',
    outputItemId: 'oasis_bread',
    outputCount: 2,
    station: 'workbench',
    ingredients: [{ itemId: 'fiber', count: 3 }],
  },
  {
    id: 'r_healing_elixir',
    outputItemId: 'healing_elixir',
    outputCount: 2,
    station: 'workbench',
    ingredients: [
      { itemId: 'berries', count: 2 },
      { itemId: 'crystal_shard', count: 1 },
    ],
  },
  {
    id: 'r_cavern_portal',
    outputItemId: 'cavern_portal',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'stone_chunk', count: 8 },
      { itemId: 'torch', count: 2 },
    ],
  },
  {
    id: 'r_hell_portal',
    outputItemId: 'hell_portal',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'obsidian_block', count: 6 },
      { itemId: 'coal', count: 4 },
    ],
  },
  {
    id: 'r_aether_portal',
    outputItemId: 'aether_portal',
    outputCount: 1,
    station: 'workbench',
    ingredients: [
      { itemId: 'gold_ingot', count: 4 },
      { itemId: 'crystal_shard', count: 4 },
    ],
  },

  // === FURNACE SMELTING & COOKING ===
  {
    id: 'r_smelt_iron',
    outputItemId: 'iron_ingot',
    outputCount: 1,
    station: 'furnace',
    ingredients: [
      { itemId: 'iron_ore', count: 1 },
      { itemId: 'coal', count: 1 },
    ],
  },
  {
    id: 'r_smelt_gold',
    outputItemId: 'gold_ingot',
    outputCount: 1,
    station: 'furnace',
    ingredients: [
      { itemId: 'gold_ore', count: 1 },
      { itemId: 'coal', count: 1 },
    ],
  },
  {
    id: 'r_smelt_emberite',
    outputItemId: 'emberite_ingot',
    outputCount: 1,
    station: 'furnace',
    ingredients: [
      { itemId: 'emberite_ore', count: 1 },
      { itemId: 'coal', count: 2 },
    ],
  },
  {
    id: 'r_cook_meat',
    outputItemId: 'cooked_meat',
    outputCount: 1,
    station: 'furnace',
    ingredients: [
      { itemId: 'raw_meat', count: 1 },
      { itemId: 'coal', count: 1 },
    ],
  },
  {
    id: 'r_mushroom_stew',
    outputItemId: 'mushroom_stew',
    outputCount: 1,
    station: 'furnace',
    ingredients: [
      { itemId: 'berries', count: 2 },
      { itemId: 'fiber', count: 2 },
      { itemId: 'wood_log', count: 1 },
    ],
  },
];

export const PORTAL_ACTIVATION_COSTS: Record<
  string,
  Array<{ itemId: string; count: number }>
> = {
  cavern_portal: [
    { itemId: 'stone_chunk', count: 6 },
    { itemId: 'iron_ingot', count: 2 },
  ],
  hell_portal: [
    { itemId: 'obsidian_block', count: 6 },
    { itemId: 'crystal_shard', count: 3 },
  ],
  aether_portal: [
    { itemId: 'gold_ingot', count: 4 },
    { itemId: 'emberite_ingot', count: 2 },
  ],
};

export const DIMENSION_META: Record<
  DimensionId,
  {
    name: { en: string; ar: string };
    subtitle: { en: string; ar: string };
    accent: string;
    ambientHex: string;
    ambientAlpha: number;
  }
> = {
  overworld: {
    name: { en: 'Overworld', ar: 'العالم العلوي' },
    subtitle: { en: 'Biomes, villages & ancient dungeons', ar: 'أقاليم حية وقرى وأطلال قديمة' },
    accent: '#4ADE80',
    ambientHex: '#0C1226',
    ambientAlpha: 0,
  },
  cavern: {
    name: { en: 'Deep Caverns', ar: 'الكهوف العميقة' },
    subtitle: { en: 'Rich ore veins & subterranean vaults', ar: 'عروق معادن غنية وسراديب مظلمة' },
    accent: '#38BDF8',
    ambientHex: '#0A101E',
    ambientAlpha: 0.42,
  },
  hell: {
    name: { en: 'Infernal Ashlands', ar: 'أراضي الجحيم' },
    subtitle: { en: 'Lava seas, Emberite & the Ashen Overlord', ar: 'بحار الحمم وخام الجمر وسيّد الرماد' },
    accent: '#FB923C',
    ambientHex: '#330A06',
    ambientAlpha: 0.28,
  },
  aether: {
    name: { en: 'Aether Skyrealm', ar: 'سماء الأثير' },
    subtitle: { en: 'Starlit islands, Aetherium & the Leviathan', ar: 'جزر سماوية وجوهر الأثير وتنّين السماء' },
    accent: '#2DD4BF',
    ambientHex: '#101B38',
    ambientAlpha: 0.16,
  },
};

export function createStarterInventory(): Array<InventorySlot | null> {
  const slots: Array<InventorySlot | null> = new Array(INVENTORY_SIZE).fill(null);
  slots[0] = { itemId: 'wood_pickaxe', count: 1, durability: 60 };
  slots[1] = { itemId: 'wood_sword', count: 1, durability: 80 };
  slots[2] = { itemId: 'wood_axe', count: 1, durability: 65 };
  slots[3] = { itemId: 'berries', count: 6 };
  slots[4] = { itemId: 'torch', count: 6 };
  slots[5] = { itemId: 'wood_log', count: 6 };
  slots[6] = { itemId: 'stone_chunk', count: 4 };
  return slots;
}

export function createEmptyEquipment(): EquipmentState {
  return { helmet: null, chestplate: null, boots: null };
}

export function getItemDef(itemId: string): SurvivalItemDef | undefined {
  return SURVIVAL_ITEMS[itemId];
}

export function countItemInInventory(
  inventory: ReadonlyArray<InventorySlot | null>,
  itemId: string,
): number {
  let total = 0;
  for (let i = 0; i < inventory.length; i++) {
    const slot = inventory[i];
    if (slot && slot.itemId === itemId) total += slot.count;
  }
  return total;
}

export function addItemToInventory(
  inventory: Array<InventorySlot | null>,
  itemId: string,
  amount: number,
): number {
  const def = SURVIVAL_ITEMS[itemId];
  if (!def || amount <= 0) return 0;
  let remaining = Math.floor(amount);

  // 1. Fill existing stacks
  if (def.maxStack > 1) {
    for (let i = 0; i < inventory.length && remaining > 0; i++) {
      const slot = inventory[i];
      if (slot && slot.itemId === itemId && slot.count < def.maxStack) {
        const space = def.maxStack - slot.count;
        const take = Math.min(space, remaining);
        slot.count += take;
        remaining -= take;
      }
    }
  }

  // 2. Fill empty slots
  for (let i = 0; i < inventory.length && remaining > 0; i++) {
    if (!inventory[i]) {
      const take = Math.min(def.maxStack, remaining);
      inventory[i] = {
        itemId,
        count: take,
        durability: def.maxDurability,
      };
      remaining -= take;
    }
  }

  return Math.floor(amount) - remaining;
}

export function removeItemFromInventory(
  inventory: Array<InventorySlot | null>,
  itemId: string,
  amount: number,
): boolean {
  if (amount <= 0) return true;
  if (countItemInInventory(inventory, itemId) < amount) return false;
  let remaining = amount;
  for (let i = inventory.length - 1; i >= 0 && remaining > 0; i--) {
    const slot = inventory[i];
    if (!slot || slot.itemId !== itemId) continue;
    const take = Math.min(slot.count, remaining);
    slot.count -= take;
    remaining -= take;
    if (slot.count <= 0) {
      inventory[i] = null;
    }
  }
  return true;
}

export function isStationAvailable(
  station: CraftingStation,
  nearWorkbench: boolean,
  nearFurnace: boolean,
): boolean {
  if (station === 'hand') return true;
  if (station === 'workbench') return nearWorkbench;
  return nearFurnace;
}

export function canCraftRecipe(
  inventory: ReadonlyArray<InventorySlot | null>,
  recipe: CraftingRecipe,
  nearWorkbench: boolean,
  nearFurnace: boolean,
): boolean {
  if (!isStationAvailable(recipe.station, nearWorkbench, nearFurnace)) return false;
  for (const ing of recipe.ingredients) {
    if (countItemInInventory(inventory, ing.itemId) < ing.count) return false;
  }
  return true;
}

export function craftRecipe(
  inventory: Array<InventorySlot | null>,
  recipe: CraftingRecipe,
  nearWorkbench: boolean,
  nearFurnace: boolean,
): boolean {
  if (!canCraftRecipe(inventory, recipe, nearWorkbench, nearFurnace)) return false;
  // Clone check so we don't lose items if inventory is completely full
  const testInv = inventory.map((s) => (s ? { ...s } : null));
  for (const ing of recipe.ingredients) {
    if (!removeItemFromInventory(testInv, ing.itemId, ing.count)) return false;
  }
  const added = addItemToInventory(testInv, recipe.outputItemId, recipe.outputCount);
  if (added < recipe.outputCount) return false;

  // Commit in-place
  for (let i = 0; i < inventory.length; i++) {
    inventory[i] = testInv[i];
  }
  return true;
}

export function computeArmorDefense(equipment: EquipmentState): number {
  let total = 0;
  const slots: ArmorSlotType[] = ['helmet', 'chestplate', 'boots'];
  for (const s of slots) {
    const id = equipment[s];
    if (id) {
      total += SURVIVAL_ITEMS[id]?.defense ?? 0;
    }
  }
  return total;
}

export function applyArmorMitigation(rawDamage: number, defense: number): number {
  // Smooth Minecraft-inspired mitigation: up to 72% reduction at high emberite armor
  const reduction = Math.min(0.72, defense * 0.052);
  return Math.max(1, Math.round(rawDamage * (1 - reduction)));
}

export function getToolStats(slot: InventorySlot | null): {
  kind: ToolKind;
  tier: number;
  damage: number;
  miningPower: number;
} {
  if (!slot) {
    return { kind: 'hand', tier: 0, damage: 2, miningPower: 1.0 };
  }
  const def = SURVIVAL_ITEMS[slot.itemId];
  if (!def || !def.toolKind) {
    return { kind: 'hand', tier: 0, damage: 2, miningPower: 1.0 };
  }
  return {
    kind: def.toolKind,
    tier: def.tier ?? 1,
    damage: def.damage ?? 3,
    miningPower: def.miningPower ?? 1.5,
  };
}

export function getHarvestDropsForObject(
  elementId: string,
): Array<{ itemId: string; count: number }> {
  switch (elementId) {
    case 'tree':
    case 'forest':
    case 'palm':
    case 'pine':
      return [
        { itemId: 'wood_log', count: 3 },
        { itemId: 'berries', count: 1 },
      ];
    case 'flower':
    case 'glowing_lotus':
    case 'ember_lily':
    case 'wheat_crop':
      return [
        { itemId: 'fiber', count: 2 },
        { itemId: 'berries', count: 1 },
      ];
    case 'mushroom':
      return [{ itemId: 'berries', count: 2 }];
    case 'berry_bush':
      return [
        { itemId: 'berries', count: 3 },
        { itemId: 'fiber', count: 1 },
      ];
    case 'mountain':
    case 'stone':
    case 'statue':
      return [{ itemId: 'stone_chunk', count: 3 }];
    case 'coal_vein':
      return [
        { itemId: 'coal', count: 3 },
        { itemId: 'stone_chunk', count: 1 },
      ];
    case 'iron_vein':
      return [
        { itemId: 'iron_ore', count: 2 },
        { itemId: 'stone_chunk', count: 1 },
      ];
    case 'gold_vein':
      return [
        { itemId: 'gold_ore', count: 2 },
        { itemId: 'stone_chunk', count: 1 },
      ];
    case 'crystal_vein':
    case 'crystal_spire':
      return [{ itemId: 'crystal_shard', count: 2 }];
    case 'obsidian_node':
    case 'volcano':
      return [{ itemId: 'obsidian_block', count: 2 }];
    case 'emberite_vein':
      return [{ itemId: 'emberite_ore', count: 2 }];
    case 'aetherium_vein':
      return [{ itemId: 'aetherium_gem', count: 2 }];
    case 'workbench':
      return [{ itemId: 'workbench', count: 1 }];
    case 'furnace':
      return [{ itemId: 'furnace', count: 1 }];
    case 'chest':
      return [{ itemId: 'chest', count: 1 }];
    case 'torch':
      return [{ itemId: 'torch', count: 1 }];
    case 'wood_wall':
      return [{ itemId: 'wood_wall', count: 1 }];
    case 'stone_wall':
      return [{ itemId: 'stone_wall', count: 1 }];
    case 'bed':
      return [{ itemId: 'bed', count: 1 }];
    case 'cavern_portal':
      return [{ itemId: 'cavern_portal', count: 1 }];
    case 'hell_portal':
      return [{ itemId: 'hell_portal', count: 1 }];
    case 'aether_portal':
      return [{ itemId: 'aether_portal', count: 1 }];
    default:
      return [{ itemId: 'stone_chunk', count: 1 }];
  }
}

export function getHarvestDropsForTerrain(terrain: TerrainType): { itemId: string; count: number } | null {
  if (terrain === 'stone' || terrain === 'cavern_floor') return { itemId: 'stone_chunk', count: 1 };
  if (terrain === 'obsidian' || terrain === 'hell_ash') return { itemId: 'obsidian_block', count: 1 };
  if (terrain === 'crystal_floor') return { itemId: 'crystal_shard', count: 1 };
  if (terrain === 'forest' || terrain === 'meadow') return { itemId: 'fiber', count: 1 };
  return null;
}

export function getHostileLoot(archetype: HostileArchetype): Array<{ itemId: string; count: number }> {
  switch (archetype) {
    case 'shadow_stalker':
      return [
        { itemId: 'coal', count: 2 },
        { itemId: 'leather', count: 1 },
      ];
    case 'bone_archer':
      return [
        { itemId: 'stick', count: 2 },
        { itemId: 'fiber', count: 2 },
      ];
    case 'cave_spider':
      return [
        { itemId: 'fiber', count: 3 },
        { itemId: 'iron_ore', count: 1 },
      ];
    case 'crystal_golem_hostile':
      return [
        { itemId: 'crystal_shard', count: 3 },
        { itemId: 'gold_ore', count: 1 },
      ];
    case 'ember_imp':
      return [
        { itemId: 'coal', count: 2 },
        { itemId: 'emberite_ore', count: 1 },
      ];
    case 'magma_brute':
      return [
        { itemId: 'emberite_ore', count: 2 },
        { itemId: 'obsidian_block', count: 2 },
      ];
    case 'sky_sentinel':
      return [
        { itemId: 'aetherium_gem', count: 2 },
        { itemId: 'gold_ingot', count: 1 },
      ];
    case 'boss_ashen_overlord':
      return [
        { itemId: 'boss_trophy_ash', count: 1 },
        { itemId: 'emberite_ingot', count: 5 },
        { itemId: 'gold_ingot', count: 4 },
        { itemId: 'aether_portal', count: 1 },
      ];
    case 'boss_aether_leviathan':
      return [
        { itemId: 'boss_trophy_aether', count: 1 },
        { itemId: 'aetherium_gem', count: 8 },
        { itemId: 'healing_elixir', count: 4 },
      ];
  }
}

export function getDungeonChestLoot(dimension: DimensionId): Array<{ itemId: string; count: number }> {
  if (dimension === 'cavern') {
    return [
      { itemId: 'iron_ingot', count: 4 },
      { itemId: 'gold_ingot', count: 3 },
      { itemId: 'crystal_shard', count: 3 },
      { itemId: 'healing_elixir', count: 2 },
    ];
  }
  if (dimension === 'hell') {
    return [
      { itemId: 'emberite_ingot', count: 3 },
      { itemId: 'obsidian_block', count: 4 },
      { itemId: 'healing_elixir', count: 3 },
      { itemId: 'cooked_meat', count: 3 },
    ];
  }
  if (dimension === 'aether') {
    return [
      { itemId: 'aetherium_gem', count: 4 },
      { itemId: 'gold_ingot', count: 5 },
      { itemId: 'healing_elixir', count: 3 },
    ];
  }
  return [
    { itemId: 'iron_ore', count: 4 },
    { itemId: 'coal', count: 5 },
    { itemId: 'oasis_bread', count: 3 },
    { itemId: 'leather', count: 3 },
  ];
}

export function buildProgressionGoals(state: {
  inventory: ReadonlyArray<InventorySlot | null>;
  equipment: EquipmentState;
  visitedDimensions: ReadonlySet<DimensionId>;
  defeatedBosses: ReadonlyArray<string>;
  discoveredCount: number;
  hasPlacedWorkbench: boolean;
  hasPlacedFurnace: boolean;
}): ProgressionGoal[] {
  const hasAny = (id: string) => countItemInInventory(state.inventory, id) > 0;
  const hasTier2Pick =
    hasAny('stone_pickaxe') ||
    hasAny('iron_pickaxe') ||
    hasAny('crystal_pickaxe') ||
    hasAny('emberite_pickaxe');
  const hasIronGear =
    hasAny('iron_ingot') ||
    hasAny('iron_pickaxe') ||
    hasAny('iron_sword') ||
    state.equipment.chestplate === 'iron_chest';

  return [
    {
      id: 'g_workbench',
      title: { en: 'Craft & Place a Workbench', ar: 'اصنع وضع طاولة الصنع' },
      description: {
        en: 'Gather timber, craft planks, and set up your crafting station.',
        ar: 'اجمع الخشب واصنع الألواح وضع طاولة الصنع.',
      },
      dimension: 'overworld',
      completed: state.hasPlacedWorkbench || hasAny('workbench'),
    },
    {
      id: 'g_stone_tools',
      title: { en: 'Upgrade to Stone Tools', ar: 'الترقية لأدوات الحجر' },
      description: {
        en: 'Mine Cobblestone and forge a Stone Pickaxe.',
        ar: 'عدّن الحجر واصنع معولاً حجرياً.',
      },
      dimension: 'overworld',
      completed: hasTier2Pick,
    },
    {
      id: 'g_furnace_iron',
      title: { en: 'Smelt Iron in a Furnace', ar: 'صهر الحديد في الفرن' },
      description: {
        en: 'Build a Stone Furnace and smelt Raw Iron with Coal.',
        ar: 'ابنِ فرن الصهر واصهر خام الحديد بالفحم.',
      },
      dimension: 'overworld',
      completed: state.hasPlacedFurnace && hasIronGear,
    },
    {
      id: 'g_enter_cavern',
      title: { en: 'Descend into Deep Caverns', ar: 'الهبوط إلى الكهوف العميقة' },
      description: {
        en: 'Enter the Cavern Gate near spawn to mine Gold and Crystals.',
        ar: 'ادخل بوابة الكهوف القريبة لتعدين الذهب والبلّور.',
      },
      dimension: 'cavern',
      completed: state.visitedDimensions.has('cavern'),
    },
    {
      id: 'g_enter_hell',
      title: { en: 'Breach Infernal Ashlands', ar: 'دخول أراضي الجحيم' },
      description: {
        en: 'Step through a Hell Portal to harvest Emberite.',
        ar: 'اعبر بوابة الجحيم لاستخراج خام الجمر النادر.',
      },
      dimension: 'hell',
      completed: state.visitedDimensions.has('hell'),
    },
    {
      id: 'g_boss_ash',
      title: { en: 'Defeat the Ashen Overlord', ar: 'هزيمة سيّد الرماد' },
      description: {
        en: 'Conquer the ruler of Infernal Ashlands to claim the Ashen Crown.',
        ar: 'اهزم زعيم أراضي الجحيم للحصول على تاج الرماد وبوابة الأثير.',
      },
      dimension: 'hell',
      completed: state.defeatedBosses.includes('boss_ashen_overlord'),
    },
    {
      id: 'g_enter_aether',
      title: { en: 'Ascend to Aether Skyrealm', ar: 'الصعود إلى سماء الأثير' },
      description: {
        en: 'Build or open an Aether Gate to reach the celestial islands.',
        ar: 'افتح بوابة الأثير السماوية للوصول للجزر النجمية.',
      },
      dimension: 'aether',
      completed: state.visitedDimensions.has('aether'),
    },
    {
      id: 'g_boss_aether',
      title: { en: 'Vanquish the Aether Leviathan', ar: 'هزيمة تنّين الأثير' },
      description: {
        en: 'Defeat the endgame guardian of the Skyrealm.',
        ar: 'اهزم الحارس الأسطوري لسماء الأثير.',
      },
      dimension: 'aether',
      completed: state.defeatedBosses.includes('boss_aether_leviathan'),
    },
    {
      id: 'g_crucible_20',
      title: { en: 'Master the Crucible (20 Discoveries)', ar: 'إتقان بوتقة الاكتشاف (20 اكتشافاً)' },
      description: {
        en: 'Combine elements in the Discovery Crucible to unlock 20 creations.',
        ar: 'ادمج العناصر في بوتقة الاكتشاف لفتح 20 عنصراً ومخلوقاً.',
      },
      dimension: 'overworld',
      completed: state.discoveredCount >= 20,
    },
  ];
}
