export type Language = 'en' | 'ar';

export interface LocalizedText {
  en: string;
  ar: string;
}

export const LOCALE_STORAGE_KEY = 'aetherloom_lang_v1';

export function pickText(text: LocalizedText, lang: Language): string {
  return lang === 'ar' ? text.ar : text.en;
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
    ar: 'البقاء المفتوح وصناعة العوالم الحية',
  },
  appTagline: {
    en: 'Mine ores, forge armor, breach Hell and Aether portals, fuse elements in the Crucible, and build worlds together online.',
    ar: 'عدّن المعادن، اصنع الدروع والأسلحة، اعبر بوابات الجحيم والأثير، ادمج العناصر في البوتقة، وابنِ مع أصدقائك عبر الإنترنت.',
  },
  // Title Screen & Modes
  enterWorld: { en: 'Enter World', ar: 'ادخل العالم' },
  playSurvival: { en: 'Play Survival', ar: 'لعب البقاء' },
  playCreative: { en: 'Creative Mode', ar: 'الوضع الإبداعي' },
  modeSurvival: { en: 'Survival', ar: 'بقاء' },
  modeCreative: { en: 'Creative', ar: 'إبداعي' },
  gameModeLabel: { en: 'Game Mode', ar: 'نمط اللعب' },
  worldsHub: { en: 'My Worlds', ar: 'عوالمي' },
  joinRoom: { en: 'Join Co-op', ar: 'انضم لصديق' },
  classicArena: { en: 'Oasis Arena', ar: 'ساحة الواحة' },
  languageToggle: { en: 'العربية', ar: 'English' },
  controlsHint: {
    en: 'WASD Move · Hold Click Mine / Attack · 1-9 Hotbar · I Craft & Bag · G Goals · F Eat · C Crucible · E Co-op',
    ar: 'WASD حركة · اضغط مطولاً للتعدين والقتال · 1-9 الشريط · I الحقيبة والصنع · G الأهداف · F طعام · C البوتقة · E الأصدقاء',
  },
  // Survival & Crafting HUD
  inventoryTitle: { en: 'Inventory & Crafting', ar: 'الحقيبة والصناعة' },
  inventoryShort: { en: 'Craft', ar: 'صناعة' },
  goalsTitle: { en: 'Goals & Realms', ar: 'الأهداف والأبعاد' },
  goalsShort: { en: 'Goals', ar: 'أهداف' },
  backpackLabel: { en: 'Backpack', ar: 'حقيبة الظهر' },
  hotbarLabel: { en: 'Hotbar (1–9)', ar: 'الشريط السريع (1–9)' },
  armorLabel: { en: 'Armor Gear', ar: 'الدروع' },
  defenseLabel: { en: 'Defense', ar: 'الدفاع' },
  helmetSlot: { en: 'Helm', ar: 'خوذة' },
  chestSlot: { en: 'Chest', ar: 'درع' },
  bootsSlot: { en: 'Boots', ar: 'حذاء' },
  stationHand: { en: 'Hand', ar: 'يدوي' },
  stationWorkbench: { en: 'Workbench', ar: 'طاولة الصنع' },
  stationFurnace: { en: 'Furnace', ar: 'الفرن' },
  stationNearby: { en: 'Nearby', ar: 'قريب' },
  stationNeeded: { en: 'Stand near station', ar: 'اقترب من المحطة' },
  craftAction: { en: 'Craft', ar: 'اصنع' },
  smeltAction: { en: 'Smelt', ar: 'اصهر' },
  eatAction: { en: 'Eat [F]', ar: 'تناول [F]' },
  equipHint: {
    en: 'Click armor to equip, food to eat, or backpack items to move to active slot.',
    ar: 'انقر الدروع للارتداء، والطعام للأكل، أو عناصر الحقيبة لنقلها للشريط.',
  },
  healthLabel: { en: 'HP', ar: 'الصحة' },
  hungerLabel: { en: 'Food', ar: 'الطعام' },
  levelLabel: { en: 'Lv', ar: 'مستوى' },
  bossesLabel: { en: 'Bosses', ar: 'الزعماء' },
  dimensionsLabel: { en: 'Dimensions', ar: 'الأبعاد والعوالم' },
  travelAction: { en: 'Travel', ar: 'انتقال' },
  currentRealm: { en: 'Here', ar: 'هنا' },
  // Survival Feedback & Death
  youFellTitle: { en: 'You Fell in Battle', ar: 'سقطت في المعركة' },
  youFellSubtitle: {
    en: 'Your gear remains in your pack. Rise again at your camp bed or spawn sanctuary.',
    ar: 'عتادك محفوظ في حقيبتك. عد إلى سرير المخيّم أو نقطة البداية.',
  },
  respawnButton: { en: 'Respawn', ar: 'العودة للحياة' },
  equippedMsg: { en: 'Equipped', ar: 'تم الارتداء' },
  alreadyFullMsg: { en: 'Health & hunger are already full', ar: 'الصحة والشبع مكتملان بالفعل' },
  enteredDimensionMsg: { en: 'Entered', ar: 'تم الدخول إلى' },
  moveCloserMsg: { en: 'Move closer to interact or place', ar: 'اقترب أكثر للتفاعل أو البناء' },
  chestLootedMsg: { en: 'Supply Chest Opened!', ar: 'تم فتح صندوق الغنائم!' },
  respawnSetMsg: { en: 'Respawn set & health restored!', ar: 'تم حفظ نقطة العودة واستعادة الصحة!' },
  bossDefeatedMsg: { en: 'Boss Vanquished:', ar: 'تمت هزيمة الزعيم:' },
  toolBrokeMsg: { en: 'broke!', ar: 'تحطّم!' },
  needBetterPickMsg: { en: 'Stronger Pickaxe required', ar: 'يتطلب معولاً أقوى' },
  // Tools (Creative Mode)
  toolExplore: { en: 'Explore', ar: 'استكشاف' },
  toolTerrain: { en: 'Terrain', ar: 'تضاريس' },
  toolPlace: { en: 'Build', ar: 'بناء' },
  toolStamp: { en: 'Sculpt', ar: 'نحت حيوي' },
  toolErase: { en: 'Erase', ar: 'مسح' },
  toolPick: { en: 'Sample', ar: 'التقاط' },
  brushSmall: { en: '1x1', ar: '1×1' },
  brushMedium: { en: '2x2', ar: '2×2' },
  brushLarge: { en: '3x3', ar: '3×3' },
  // Stamps
  stampForest: { en: 'Grow Forest', ar: 'إنبات غابة' },
  stampRiver: { en: 'Carve River', ar: 'حفر نهر' },
  stampOasis: { en: 'Bloom Oasis', ar: 'تشكيل واحة' },
  stampRuins: { en: 'Raise Ruins', ar: 'أطلال قديمة' },
  stampMeadow: { en: 'Flower Meadow', ar: 'مرج زهور' },
  stampCrystal: { en: 'Crystal Cluster', ar: 'تجمع بلّوري' },
  // Biomes
  biomeMeadow: { en: 'Sunlit Meadow', ar: 'مروج الشمس' },
  biomeDesert: { en: 'Golden Dunes', ar: 'كثبان الذهب' },
  biomeForest: { en: 'Whispering Woods', ar: 'غابة الهمس' },
  biomeCrystal: { en: 'Crystal Ridge', ar: 'تلال البلّور' },
  biomeFrost: { en: 'Frost Peaks', ar: 'قمم الصقيع' },
  biomeEmber: { en: 'Ember Caldera', ar: 'فوهة الجمر' },
  biomeCavern: { en: 'Deep Caverns', ar: 'الكهوف العميقة' },
  biomeHell: { en: 'Infernal Ashlands', ar: 'أراضي الجحيم' },
  biomeAether: { en: 'Aether Skyrealm', ar: 'سماء الأثير' },
  // Terrain names
  terrainGrass: { en: 'Grassland', ar: 'عشب' },
  terrainMeadow: { en: 'Wild Meadow', ar: 'مرج مزهر' },
  terrainForest: { en: 'Forest Floor', ar: 'أرض الغابة' },
  terrainSand: { en: 'Golden Sand', ar: 'رمال ذهبية' },
  terrainShallowWater: { en: 'River Water', ar: 'نهر صافٍ' },
  terrainDeepWater: { en: 'Deep Lake', ar: 'بحيرة عميقة' },
  terrainSnow: { en: 'Alpine Snow', ar: 'ثلج' },
  terrainStone: { en: 'Limestone', ar: 'حجر' },
  terrainObsidian: { en: 'Basalt', ar: 'بازلت' },
  terrainLava: { en: 'Molten Lava', ar: 'حمم بركانية' },
  terrainCrystalFloor: { en: 'Amethyst Floor', ar: 'أرض بلّورية' },
  terrainPath: { en: 'Cobble Path', ar: 'طريق مرصوف' },
  terrainFarm: { en: 'Fertile Soil', ar: 'أرض زراعية' },
  terrainBridge: { en: 'Wood Bridge', ar: 'جسر خشبي' },
  terrainCavernFloor: { en: 'Cavern Slate', ar: 'أرضية الكهف' },
  terrainHellAsh: { en: 'Infernal Ash', ar: 'رماد الجحيم' },
  terrainAetherCloud: { en: 'Sky Cloudstone', ar: 'سحاب الأثير' },
  // Crucible / Discovery
  crucibleTitle: { en: 'Crucible', ar: 'البوتقة' },
  crucibleSubtitle: {
    en: 'Fuse any two elements to unlock new materials, tools, creatures, or dimensional wonders.',
    ar: 'ادمج أي عنصرين لفتح مواد وأدوات ومخلوقات وعجائب بُعدية جديدة.',
  },
  slotA: { en: 'Element A', ar: 'العنصر الأول' },
  slotB: { en: 'Element B', ar: 'العنصر الثاني' },
  fuseButton: { en: 'Combine', ar: 'دمج العنصرين' },
  clearSlots: { en: 'Clear', ar: 'مسح' },
  placeInWorld: { en: 'Place in World', ar: 'ضع في العالم' },
  searchDiscoveries: { en: 'Search discoveries...', ar: 'ابحث في الاكتشافات...' },
  newDiscovery: { en: 'New Discovery', ar: 'اكتشاف جديد' },
  alreadyKnown: { en: 'Known Creation', ar: 'اكتشاف معروف مسبقاً' },
  discoveriesCount: { en: 'Discoveries', ar: 'الاكتشافات' },
  recentRecipes: { en: 'Recent Fusions', ar: 'آخر عمليات الدمج' },
  catAll: { en: 'All', ar: 'الكل' },
  catElement: { en: 'Elements', ar: 'عناصر' },
  catMaterial: { en: 'Materials', ar: 'مواد' },
  catNature: { en: 'Nature', ar: 'طبيعة' },
  catStructure: { en: 'Structures', ar: 'مبانٍ' },
  catCreature: { en: 'Living', ar: 'مخلوقات' },
  catWonder: { en: 'Wonders', ar: 'عجائب' },
  // World Management
  worldManager: { en: 'World Manager', ar: 'إدارة العوالم' },
  createNewWorld: { en: 'Create New World', ar: 'إنشاء عالم جديد' },
  savedWorlds: { en: 'Saved Worlds', ar: 'العوالم المحفوظة' },
  worldNameLabel: { en: 'World Name', ar: 'اسم العالم' },
  worldSeedLabel: { en: 'World Seed', ar: 'بذرة العالم' },
  worldPresetLabel: { en: 'World Template', ar: 'نمط العالم' },
  presetBalanced: { en: 'Living Continents', ar: 'قارات متوازنة' },
  presetArchipelago: { en: 'Oasis Archipelago', ar: 'أرخبيل الواحات' },
  presetCrystal: { en: 'Crystal Highlands', ar: 'مرتفعات البلّور' },
  presetVolcanic: { en: 'Ember Frontier', ar: 'حدود الجمر' },
  presetFrost: { en: 'Frozen Fjords', ar: 'ممرات الصقيع' },
  presetFlat: { en: 'Blank Meadow', ar: 'مرج مفتوح للبناء' },
  createAndEnter: { en: 'Create & Enter', ar: 'إنشاء ودخول' },
  loadWorld: { en: 'Open', ar: 'فتح' },
  deleteWorld: { en: 'Delete', ar: 'حذف' },
  saveWorld: { en: 'Save', ar: 'حفظ' },
  savedToast: { en: 'World saved', ar: 'تم حفظ العالم' },
  exportJson: { en: 'Export', ar: 'تصدير' },
  noSavedWorlds: { en: 'No saved worlds yet. Create your first living world.', ar: 'لا توجد عوالم محفوظة بعد. أنشئ عالمك الأول.' },
  // Multiplayer Co-op
  coopTitle: { en: 'Co-op', ar: 'جماعي' },
  roomCodeLabel: { en: 'Room Code', ar: 'رمز الغرفة' },
  yourNameLabel: { en: 'Explorer Name', ar: 'اسم المستكشف' },
  joinByCode: { en: 'Join Room', ar: 'انضم للغرفة' },
  copyInvite: { en: 'Copy Link', ar: 'نسخ الرابط' },
  copiedInvite: { en: 'Link Copied', ar: 'تم النسخ' },
  connectedStatus: { en: 'Connected', ar: 'متصل' },
  connectingStatus: { en: 'Connecting...', ar: 'جارٍ الاتصال...' },
  offlineStatus: { en: 'Offline', ar: 'غير متصل' },
  playersOnline: { en: 'Explorers Here', ar: 'المستكشفون هنا' },
  chatPlaceholder: { en: 'Say hello to explorers...', ar: 'أرسل رسالة للمستكشفين...' },
  sendButton: { en: 'Send', ar: 'إرسال' },
  joinedWorldMsg: { en: 'joined the world', ar: 'انضم إلى العالم' },
  leftWorldMsg: { en: 'left the world', ar: 'غادر العالم' },
  discoveredMsg: { en: 'discovered', ar: 'اكتشف' },
  // Environment & Time
  envTitle: { en: 'Sky', ar: 'الطقس' },
  timeLabel: { en: 'Time of Day', ar: 'وقت اليوم' },
  timeCycleAuto: { en: 'Cycle', ar: 'دورة تلقائية' },
  timeDawn: { en: 'Dawn', ar: 'الفجر' },
  timeDay: { en: 'Noon', ar: 'النهار' },
  timeDusk: { en: 'Dusk', ar: 'الغروب' },
  timeNight: { en: 'Night', ar: 'الليل' },
  weatherLabel: { en: 'Weather', ar: 'الطقس' },
  weatherClear: { en: 'Clear', ar: 'صحو' },
  weatherRain: { en: 'Rain', ar: 'مطر' },
  weatherSand: { en: 'Desert Breeze', ar: 'نسيم رمال' },
  weatherSnow: { en: 'Snowfall', ar: 'ثلوج' },
  weatherFireflies: { en: 'Firefly Mist', ar: 'ضباب اليراعات' },
  // HUD & Settings
  pause: { en: 'Pause', ar: 'إيقاف' },
  resume: { en: 'Resume', ar: 'متابعة' },
  backToTitle: { en: 'Main Menu', ar: 'القائمة الرئيسية' },
  settings: { en: 'Settings', ar: 'الإعدادات' },
  soundOn: { en: 'Sound On', ar: 'الصوت مفعّل' },
  soundOff: { en: 'Sound Off', ar: 'الصوت مكتوم' },
  close: { en: 'Close', ar: 'إغلاق' },
  cancel: { en: 'Cancel', ar: 'إلغاء' },
  objectsStat: { en: 'Objects', ar: 'المنشآت' },
  creaturesStat: { en: 'Life', ar: 'الكائنات' },
  secretsStat: { en: 'Secrets', ar: 'الأسرار' },
  discoveredSecret: { en: 'Secret Landmark Awakened!', ar: 'تم إيقاظ معلم سري!' },
  portalLinked: { en: 'Teleported through paired Portal', ar: 'انتقال فوري عبر البوابة المقترنة' },
  portalNeedPair: { en: 'Place a second Portal to teleport between them', ar: 'ضع بوابة ثانية للانتقال الفوري بينهما' },
  toggledLight: { en: 'Flame toggled', ar: 'تم تبديل الشعلة' },
  harvestedElement: { en: 'Sampled into Crucible:', ar: 'تم التقاطه إلى البوتقة:' },
  returnToSandbox: { en: 'Return to Aetherloom', ar: 'العودة إلى نسج العوالم' },
  // NPC greetings & hints
  npcHints: [
    {
      en: 'Mine timber and stone, then craft a Workbench [I] to forge Iron tools and armor!',
      ar: 'اجمع الخشب والحجر، ثم اصنع طاولة الصنع [I] لصياغة أدوات ودروع الحديد!',
    },
    {
      en: 'Step into the glowing Cavern Gate near spawn to mine Gold, Crystals, and Obsidian.',
      ar: 'ادخل بوابة الكهوف المضيئة بالقرب من البداية لتعدين الذهب والبلّور والسبج.',
    },
    {
      en: 'Beware the Infernal Ashlands! Forge Iron armor before challenging the Ashen Overlord.',
      ar: 'احذر أراضي الجحيم! اصنع دروع الحديد قبل مواجهة سيّد الرماد.',
    },
    {
      en: 'Defeating the Ashen Overlord drops an Aether Gate leading to the celestial Skyrealm!',
      ar: 'هزيمة سيّد الرماد تمنحك بوابة الأثير للصعود إلى سماء الأثير السماوية!',
    },
    {
      en: 'Fuse Obsidian + Fire in the Crucible [C] to discover the Hell Portal blueprint.',
      ar: 'ادمج السبج مع النار في البوتقة [C] لاكتشاف مخطط بوابة الجحيم.',
    },
    {
      en: 'Place a Camp Bed and click it to save your respawn point and restore full health.',
      ar: 'ضع سرير مخيّم وانقر عليه لحفظ نقطة العودة واستعادة صحتك كاملة.',
    },
  ],
} as const;
