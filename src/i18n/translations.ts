export type Language = 'en' | 'ar';

export interface LocalizedText {
  en: string;
  ar: string;
}

export const LOCALE_STORAGE_KEY = 'aetherloom_lang_v1';

export function pickText(text: LocalizedText, lang: Language): string {
  return lang === 'ar' ? text.ar : text.en;
}

const KNOWN_WORLD_NAMES_AR: Record<string, string> = {
  'Sunlit Realm': 'أرض النور',
  'Creative Atelier': 'مرسم الإبداع',
  'Atelier Canvas': 'مرسم الإبداع',
};

export function localizeWorldName(name: string, lang: Language): string {
  if (lang !== 'ar') return name;
  return KNOWN_WORLD_NAMES_AR[name] ?? name;
}

export function loadSavedLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const UI_STRINGS = {
  appName: { en: 'Aetherloom', ar: 'نسج العوالم' },
  appSubtitle: {
    en: 'Sandbox Survival & Living World Atelier',
    ar: 'مغامرة بقاء وبناء عوالم حيّة',
  },
  appTagline: {
    en: 'Mine ores, forge armor, breach Hell and Aether portals, fuse elements in the Crucible, and build worlds together online.',
    ar: 'اجمع الموارد والخامات، اصنع أسلحتك ودروعك، افتح بوابات الكهوف والجحيم والأثير، ادمج العناصر في البوتقة، وابنِ عالمك مع أصدقائك.',
  },
  // Title Screen & Modes
  enterWorld: { en: 'Enter World', ar: 'ابدأ المغامرة' },
  playSurvival: { en: 'Play Survival', ar: 'ابدأ البقاء' },
  playCreative: { en: 'Creative Mode', ar: 'وضع الإبداع' },
  modeSurvival: { en: 'Survival', ar: 'بقاء' },
  modeCreative: { en: 'Creative', ar: 'إبداعي' },
  gameModeLabel: { en: 'Game Mode', ar: 'نمط اللعب' },
  worldsHub: { en: 'My Worlds', ar: 'عوالمي' },
  joinRoom: { en: 'Join Co-op', ar: 'انضم لصديق' },
  classicArena: { en: 'Oasis Arena', ar: 'ساحة الواحة' },
  languageToggle: { en: 'العربية', ar: 'English' },
  controlsHint: {
    en: 'WASD Move · Hold Click Mine / Attack · 1-9 Hotbar · I Craft & Bag · G Goals · F Eat · C Crucible · E Co-op',
    ar: 'WASD حركة · اضغط مطوّلاً للتكسير والقتال · 1-9 الشريط · I الحقيبة · G المهام · F أكل · C البوتقة · E اللعب الجماعي',
  },
  // Survival & Crafting HUD
  inventoryTitle: { en: 'Bag & Crafting', ar: 'الحقيبة والصناعة' },
  inventoryShort: { en: 'Bag', ar: 'الحقيبة' },
  goalsTitle: { en: 'Quests & Realms', ar: 'المهام والأبعاد' },
  goalsShort: { en: 'Quests', ar: 'المهام' },
  backpackLabel: { en: 'Backpack', ar: 'الحقيبة' },
  hotbarLabel: { en: 'Hotbar (1–9)', ar: 'الشريط السريع (1–9)' },
  armorLabel: { en: 'Hero & Armor', ar: 'البطل والعتاد' },
  defenseLabel: { en: 'Defense', ar: 'الدفاع' },
  dmgShort: { en: 'DMG', ar: 'ضرر' },
  defShort: { en: 'DEF', ar: 'دفاع' },
  onLabel: { en: 'ON', ar: 'مفعّل' },
  offLabel: { en: 'OFF', ar: 'معطّل' },
  readyToCraft: { en: 'Ready', ar: 'جاهز' },
  helmetSlot: { en: 'Helm', ar: 'خوذة' },
  chestSlot: { en: 'Chest', ar: 'درع' },
  bootsSlot: { en: 'Boots', ar: 'حذاء' },
  stationHand: { en: 'Hand', ar: 'يدوي' },
  stationWorkbench: { en: 'Workbench', ar: 'طاولة الصنع' },
  stationFurnace: { en: 'Furnace', ar: 'فرن الصهر' },
  stationNearby: { en: 'Nearby', ar: 'متاح الآن' },
  stationNeeded: { en: 'Stand near station', ar: 'اقترب من الطاولة أو الفرن' },
  craftAction: { en: 'Craft', ar: 'اصنع' },
  smeltAction: { en: 'Smelt', ar: 'اصهر' },
  eatAction: { en: 'Eat [F]', ar: 'تناول [F]' },
  equipHint: {
    en: 'Click armor to equip, food to eat, or backpack items to move to active slot.',
    ar: 'انقر الدروع لارتدائها، الطعام لتناوله، أو أغراض الحقيبة لنقلها إلى الشريط السريع.',
  },
  healthLabel: { en: 'HP', ar: 'الصحة' },
  hungerLabel: { en: 'Food', ar: 'الشبع' },
  levelLabel: { en: 'Lv', ar: 'مستوى' },
  bossesLabel: { en: 'Bosses', ar: 'الزعماء' },
  dimensionsLabel: { en: 'Dimensions', ar: 'العوالم والأبعاد' },
  travelAction: { en: 'Travel', ar: 'انتقال' },
  currentRealm: { en: 'Here', ar: 'موقعك' },
  // Survival Feedback & Death
  youFellTitle: { en: 'You Fell in Battle', ar: 'سقطت في المعركة' },
  youFellSubtitle: {
    en: 'Your gear remains in your pack. Rise again at your camp bed or spawn sanctuary.',
    ar: 'أغراضك محفوظة في حقيبتك. عد إلى سريرك أو نقطة البداية وأكمل المغامرة.',
  },
  respawnButton: { en: 'Respawn', ar: 'العودة للحياة' },
  equippedMsg: { en: 'Equipped', ar: 'تم التجهيز' },
  alreadyFullMsg: { en: 'Health & hunger are already full', ar: 'صحتك وشبعك في أقصى حد بالفعل' },
  enteredDimensionMsg: { en: 'Entered', ar: 'وصلت إلى' },
  moveCloserMsg: { en: 'Move closer to interact or place', ar: 'اقترب أكثر للتفاعل أو البناء' },
  chestLootedMsg: { en: 'Supply Chest Opened!', ar: 'فتحت صندوق الغنائم!' },
  respawnSetMsg: { en: 'Respawn set & health restored!', ar: 'تم حفظ نقطة العودة واستعادة صحتك بالكامل!' },
  bossDefeatedMsg: { en: 'Boss Vanquished:', ar: 'قضيت على الزعيم:' },
  toolBrokeMsg: { en: 'broke!', ar: 'انكسر!' },
  needBetterPickMsg: { en: 'Stronger Pickaxe required', ar: 'تحتاج معولاً أقوى لتكسير هذا الخام' },
  // Tools (Creative Mode)
  toolExplore: { en: 'Explore', ar: 'استكشاف' },
  toolTerrain: { en: 'Terrain', ar: 'تضاريس' },
  toolPlace: { en: 'Build', ar: 'بناء' },
  toolStamp: { en: 'Sculpt', ar: 'تشكيل جاهز' },
  toolErase: { en: 'Erase', ar: 'مسح' },
  toolPick: { en: 'Sample', ar: 'نسخ عنصر' },
  brushSmall: { en: '1×1', ar: '1×1' },
  brushMedium: { en: '2×2', ar: '2×2' },
  brushLarge: { en: '3×3', ar: '3×3' },
  // Stamps
  stampForest: { en: 'Grow Forest', ar: 'إنبات غابة' },
  stampRiver: { en: 'Carve River', ar: 'حفر نهر' },
  stampOasis: { en: 'Bloom Oasis', ar: 'تشكيل واحة' },
  stampRuins: { en: 'Raise Ruins', ar: 'أطلال قديمة' },
  stampMeadow: { en: 'Flower Meadow', ar: 'مرج زهور' },
  stampCrystal: { en: 'Crystal Cluster', ar: 'تجمع بلّوري' },
  // Biomes
  biomeMeadow: { en: 'Sunlit Meadow', ar: 'مروج الشمس' },
  biomeDesert: { en: 'Golden Dunes', ar: 'الكثبان الذهبية' },
  biomeForest: { en: 'Whispering Woods', ar: 'غابة الهمس' },
  biomeCrystal: { en: 'Crystal Ridge', ar: 'تلال البلّور' },
  biomeFrost: { en: 'Frost Peaks', ar: 'قمم الصقيع' },
  biomeEmber: { en: 'Ember Caldera', ar: 'فوهة الجمر' },
  biomeCavern: { en: 'Deep Caverns', ar: 'أعماق الكهوف' },
  biomeHell: { en: 'Infernal Ashlands', ar: 'أرض الحمم' },
  biomeAether: { en: 'Aether Skyrealm', ar: 'سماء الأثير' },
  // Terrain names
  terrainGrass: { en: 'Grassland', ar: 'عشب أخضر' },
  terrainMeadow: { en: 'Wild Meadow', ar: 'مرج مزهر' },
  terrainForest: { en: 'Forest Floor', ar: 'أرض الغابة' },
  terrainSand: { en: 'Golden Sand', ar: 'رمال ذهبية' },
  terrainShallowWater: { en: 'River Water', ar: 'مياه صافية' },
  terrainDeepWater: { en: 'Deep Lake', ar: 'بحيرة عميقة' },
  terrainSnow: { en: 'Alpine Snow', ar: 'ثلج ناصع' },
  terrainStone: { en: 'Limestone', ar: 'صخر رمادي' },
  terrainObsidian: { en: 'Basalt', ar: 'بازلت بركاني' },
  terrainLava: { en: 'Molten Lava', ar: 'حمم منصهرة' },
  terrainCrystalFloor: { en: 'Amethyst Floor', ar: 'أرض بلّورية' },
  terrainPath: { en: 'Cobble Path', ar: 'طريق مرصوف' },
  terrainFarm: { en: 'Fertile Soil', ar: 'تربة زراعية' },
  terrainBridge: { en: 'Wood Bridge', ar: 'جسر خشبي' },
  terrainCavernFloor: { en: 'Cavern Slate', ar: 'صخر الكهوف' },
  terrainHellAsh: { en: 'Infernal Ash', ar: 'رماد بركاني' },
  terrainAetherCloud: { en: 'Sky Cloudstone', ar: 'سحاب الأثير' },
  // Crucible / Discovery
  crucibleTitle: { en: 'Crucible', ar: 'بوتقة الدمج' },
  crucibleSubtitle: {
    en: 'Fuse any two elements to unlock new materials, tools, creatures, or dimensional wonders.',
    ar: 'امزج أي عنصرين معاً لابتكار مواد وأدوات ومخلوقات وعجائب جديدة.',
  },
  slotA: { en: 'Element A', ar: 'العنصر الأول' },
  slotB: { en: 'Element B', ar: 'العنصر الثاني' },
  fuseButton: { en: 'Combine', ar: 'ادمج الآن' },
  clearSlots: { en: 'Clear', ar: 'تفريغ' },
  placeInWorld: { en: 'Place in World', ar: 'ضع في العالم' },
  searchDiscoveries: { en: 'Search discoveries...', ar: 'ابحث في اكتشافاتك...' },
  newDiscovery: { en: 'New Discovery', ar: 'اكتشاف جديد!' },
  alreadyKnown: { en: 'Known Creation', ar: 'مكتشف مسبقاً' },
  discoveriesCount: { en: 'Discoveries', ar: 'الاكتشافات' },
  recentRecipes: { en: 'Recent Fusions', ar: 'أحدث عمليات الدمج' },
  catAll: { en: 'All', ar: 'الكل' },
  catElement: { en: 'Elements', ar: 'عناصر' },
  catMaterial: { en: 'Materials', ar: 'مواد' },
  catNature: { en: 'Nature', ar: 'طبيعة' },
  catStructure: { en: 'Structures', ar: 'مبانٍ' },
  catCreature: { en: 'Living', ar: 'كائنات' },
  catWonder: { en: 'Wonders', ar: 'عجائب' },
  // World Management
  worldManager: { en: 'World Manager', ar: 'إدارة العوالم' },
  createNewWorld: { en: 'Create New World', ar: 'عالم جديد' },
  savedWorlds: { en: 'Saved Worlds', ar: 'العوالم المحفوظة' },
  worldNameLabel: { en: 'World Name', ar: 'اسم العالم' },
  worldSeedLabel: { en: 'World Seed', ar: 'رمز الخريطة' },
  worldPresetLabel: { en: 'World Template', ar: 'نوع التضاريس' },
  presetBalanced: { en: 'Living Continents', ar: 'قارات متوازنة' },
  presetArchipelago: { en: 'Oasis Archipelago', ar: 'جزر الواحات' },
  presetCrystal: { en: 'Crystal Highlands', ar: 'مرتفعات البلّور' },
  presetVolcanic: { en: 'Ember Frontier', ar: 'أرض البراكين' },
  presetFrost: { en: 'Frozen Fjords', ar: 'قمم الصقيع' },
  presetFlat: { en: 'Blank Meadow', ar: 'أرض منبسطة للبناء' },
  createAndEnter: { en: 'Create & Enter', ar: 'إنشاء ودخول' },
  loadWorld: { en: 'Open', ar: 'دخول' },
  deleteWorld: { en: 'Delete', ar: 'حذف' },
  saveWorld: { en: 'Save', ar: 'حفظ' },
  savedToast: { en: 'World saved', ar: 'تم حفظ العالم بنجاح' },
  exportJson: { en: 'Export', ar: 'تصدير' },
  noSavedWorlds: { en: 'No saved worlds yet. Create your first living world.', ar: 'لا توجد عوالم محفوظة بعد. أنشئ عالمك الأول الآن.' },
  // Multiplayer Co-op
  coopTitle: { en: 'Co-op', ar: 'اللعب الجماعي' },
  roomCodeLabel: { en: 'Room Code', ar: 'كود الغرفة' },
  yourNameLabel: { en: 'Explorer Name', ar: 'اسمك في العالم' },
  joinByCode: { en: 'Join Room', ar: 'دخول الغرفة' },
  copyInvite: { en: 'Copy Link', ar: 'نسخ الدعوة' },
  copiedInvite: { en: 'Link Copied', ar: 'تم النسخ!' },
  connectedStatus: { en: 'Connected', ar: 'متصل' },
  connectingStatus: { en: 'Connecting...', ar: 'جارٍ الاتصال...' },
  offlineStatus: { en: 'Offline', ar: 'غير متصل' },
  playersOnline: { en: 'Explorers Here', ar: 'الموجودون حالياً' },
  chatPlaceholder: { en: 'Say hello to explorers...', ar: 'اكتب رسالة لأصدقائك...' },
  sendButton: { en: 'Send', ar: 'إرسال' },
  joinedWorldMsg: { en: 'joined the world', ar: 'دخل إلى العالم' },
  leftWorldMsg: { en: 'left the world', ar: 'غادر العالم' },
  discoveredMsg: { en: 'discovered', ar: 'اكتشف' },
  // Environment & Time
  envTitle: { en: 'Sky', ar: 'الأجواء' },
  timeLabel: { en: 'Time of Day', ar: 'وقت اليوم' },
  timeCycleAuto: { en: 'Cycle', ar: 'تبديل تلقائي' },
  timeDawn: { en: 'Dawn', ar: 'الفجر' },
  timeDay: { en: 'Noon', ar: 'النهار' },
  timeDusk: { en: 'Dusk', ar: 'الغروب' },
  timeNight: { en: 'Night', ar: 'الليل' },
  weatherLabel: { en: 'Weather', ar: 'الطقس' },
  weatherClear: { en: 'Clear', ar: 'صافٍ' },
  weatherRain: { en: 'Rain', ar: 'ممطر' },
  weatherSand: { en: 'Desert Breeze', ar: 'عاصفة رملية' },
  weatherSnow: { en: 'Snowfall', ar: 'ثلوج' },
  weatherFireflies: { en: 'Firefly Mist', ar: 'ليلة اليراعات' },
  // HUD & Settings
  pause: { en: 'Pause', ar: 'إيقاف' },
  resume: { en: 'Resume', ar: 'متابعة اللعب' },
  backToTitle: { en: 'Main Menu', ar: 'القائمة الرئيسية' },
  settings: { en: 'Settings', ar: 'الإعدادات' },
  soundOn: { en: 'Sound On', ar: 'الصوت مفعّل' },
  soundOff: { en: 'Sound Off', ar: 'الصوت مكتوم' },
  close: { en: 'Close', ar: 'إغلاق' },
  cancel: { en: 'Cancel', ar: 'إلغاء' },
  objectsStat: { en: 'Objects', ar: 'العناصر' },
  creaturesStat: { en: 'Life', ar: 'الكائنات' },
  secretsStat: { en: 'Secrets', ar: 'الأسرار' },
  discoveredSecret: { en: 'Secret Landmark Discovered!', ar: 'اكتشفت معلماً سرياً!' },
  portalLinked: { en: 'Teleported through paired Portal', ar: 'انتقلت عبر البوابة المرتبطة' },
  portalNeedPair: { en: 'Place a second Portal to teleport between them', ar: 'ضع بوابة ثانية للانتقال السريع بينهما' },
  toggledLight: { en: 'Flame toggled', ar: 'تم إشعال/إطفاء الشعلة' },
  harvestedElement: { en: 'Sampled into Crucible:', ar: 'أُضيف إلى بوتقة الدمج:' },
  returnToSandbox: { en: 'Return to Aetherloom', ar: 'العودة إلى نسج العوالم' },
  // NPC greetings & hints
  npcHints: [
    {
      en: 'Chop timber and mine stone, then craft a Workbench [I] to forge Iron tools and armor!',
      ar: 'اجمع الخشب والحجر، ثم افتح الحقيبة [I] لصنع طاولة الصنع وأدوات الحديد!',
    },
    {
      en: 'Ignite the glowing Cavern Gate near spawn to mine Gold, Crystals, and Obsidian.',
      ar: 'شغّل بوابة الكهوف القريبة لتدخل الأعماق وتستخرج الذهب والبلّور والأوبسيديان.',
    },
    {
      en: 'Beware the Infernal Ashlands! Forge Iron or Crystal armor before facing the Ashen Overlord.',
      ar: 'احذر أرض الحمم! جهّز دروع الحديد أو البلّور قبل مواجهة سيّد الرماد.',
    },
    {
      en: 'Defeating the Ashen Overlord drops an Aether Gate leading up to the Skyrealm!',
      ar: 'عند هزيمة سيّد الرماد ستحصل على بوابة الأثير للصعود إلى جزر السماء!',
    },
    {
      en: 'Fuse Obsidian + Fire in the Crucible [C] to discover the Hell Portal blueprint.',
      ar: 'ادمج الأوبسيديان مع النار في بوتقة الدمج [C] لاكتشاف مخطط بوابة الحمم.',
    },
    {
      en: 'Place a Camp Bed and click it to save your respawn point and restore full health.',
      ar: 'ضع سريراً وانقر عليه لحفظ نقطة عودتك واستعادة صحتك بالكامل.',
    },
  ],
} as const;
