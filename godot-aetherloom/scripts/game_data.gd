class_name GameData
extends RefCounted

# 25 items mapped 1-to-1 to items_icons_5x5.png (row 0..4, col 0..4)
const ITEMS := {
	# Row 0: Resources
	"wood": {"ar": "خشب بلوط", "en": "Oak Wood", "row": 0, "col": 0, "cat": "mat", "stack": 99},
	"stone": {"ar": "حجر خام", "en": "Stone", "row": 0, "col": 1, "cat": "mat", "stack": 99},
	"iron_ore": {"ar": "خام حديد", "en": "Iron Ore", "row": 0, "col": 2, "cat": "mat", "stack": 99},
	"crystal": {"ar": "كريستال أثيري", "en": "Aether Crystal", "row": 0, "col": 3, "cat": "mat", "stack": 99},
	"berries": {"ar": "توت بري", "en": "Wild Berries", "row": 0, "col": 4, "cat": "food", "stack": 99, "hunger": 14.0, "heal": 8.0},

	# Row 1: Food & Potions
	"raw_meat": {"ar": "لحم نيء", "en": "Raw Meat", "row": 1, "col": 0, "cat": "food", "stack": 50, "hunger": 12.0, "heal": 4.0},
	"cooked_meat": {"ar": "لحم مشوي", "en": "Roasted Steak", "row": 1, "col": 1, "cat": "food", "stack": 50, "hunger": 38.0, "heal": 26.0},
	"bread": {"ar": "خبز ريفي", "en": "Rustic Bread", "row": 1, "col": 2, "cat": "food", "stack": 50, "hunger": 30.0, "heal": 16.0},
	"heal_potion": {"ar": "جرعة شفاء", "en": "Healing Potion", "row": 1, "col": 3, "cat": "potion", "stack": 20, "hunger": 4.0, "heal": 60.0},
	"stamina_elixir": {"ar": "إكسير نشاط", "en": "Stamina Elixir", "row": 1, "col": 4, "cat": "potion", "stack": 20, "stamina": 100.0, "heal": 15.0},

	# Row 2: Tools & Weapons
	"wood_axe": {"ar": "فأس حطّاب", "en": "Woodcutter Axe", "row": 2, "col": 0, "cat": "tool", "stack": 1, "dmg": 16, "chop": 2, "mine": 1},
	"iron_pick": {"ar": "معول حديدي", "en": "Iron Pickaxe", "row": 2, "col": 1, "cat": "tool", "stack": 1, "dmg": 18, "chop": 1, "mine": 3},
	"crystal_tool": {"ar": "معول كريستالي", "en": "Crystal Multi-Tool", "row": 2, "col": 2, "cat": "tool", "stack": 1, "dmg": 26, "chop": 4, "mine": 4},
	"iron_sword": {"ar": "سيف الفارس", "en": "Iron Broadsword", "row": 2, "col": 3, "cat": "weapon", "stack": 1, "dmg": 30, "chop": 1, "mine": 1},
	"aether_blade": {"ar": "نصل الأثير", "en": "Aether Runeblade", "row": 2, "col": 4, "cat": "weapon", "stack": 1, "dmg": 52, "chop": 2, "mine": 2},

	# Row 3: Armor & Lights
	"leather_armor": {"ar": "درع جلدي", "en": "Leather Armor", "row": 3, "col": 0, "cat": "armor", "stack": 1, "def": 6},
	"iron_armor": {"ar": "درع حديدي", "en": "Iron Plate", "row": 3, "col": 1, "cat": "armor", "stack": 1, "def": 14},
	"aether_armor": {"ar": "درع الأثير", "en": "Aether Armor", "row": 3, "col": 2, "cat": "armor", "stack": 1, "def": 24},
	"torch": {"ar": "مشعل مضيء", "en": "Wooden Torch", "row": 3, "col": 3, "cat": "place", "stack": 50, "place_kind": "torch"},
	"campfire_kit": {"ar": "نار مخيم", "en": "Campfire Kit", "row": 3, "col": 4, "cat": "place", "stack": 10, "place_kind": "campfire"},

	# Row 4: Building & Rare Drops
	"wood_wall": {"ar": "جدار خشبي", "en": "Timber Wall", "row": 4, "col": 0, "cat": "place", "stack": 99, "place_kind": "wall"},
	"stone_floor": {"ar": "بلاط حجري", "en": "Stone Floor", "row": 4, "col": 1, "cat": "place", "stack": 99, "place_kind": "floor"},
	"chest_kit": {"ar": "صندوق تخزين", "en": "Storage Chest", "row": 4, "col": 2, "cat": "place", "stack": 10, "place_kind": "chest"},
	"wolf_pelt": {"ar": "فرو ذئب", "en": "Wolf Pelt", "row": 4, "col": 3, "cat": "mat", "stack": 50},
	"boss_core": {"ar": "جوهر الأثير", "en": "Wraith Core", "row": 4, "col": 4, "cat": "mat", "stack": 10},
}

const RECIPES := [
	{"out": "torch", "qty": 3, "need": {"wood": 2}, "station": "hand", "ar": "مشعل مضيء ×3", "en": "Wooden Torch x3"},
	{"out": "wood_wall", "qty": 4, "need": {"wood": 4}, "station": "hand", "ar": "جدار خشبي ×4", "en": "Timber Wall x4"},
	{"out": "stone_floor", "qty": 4, "need": {"stone": 4}, "station": "hand", "ar": "بلاط حجري ×4", "en": "Stone Floor x4"},
	{"out": "campfire_kit", "qty": 1, "need": {"wood": 4, "stone": 4}, "station": "hand", "ar": "نار مخيم", "en": "Campfire Kit"},
	{"out": "chest_kit", "qty": 1, "need": {"wood": 8, "iron_ore": 1}, "station": "hand", "ar": "صندوق تخزين", "en": "Storage Chest"},
	{"out": "cooked_meat", "qty": 1, "need": {"raw_meat": 1}, "station": "fire", "ar": "شواء اللحم (قرب النار)", "en": "Roast Steak (near fire)"},
	{"out": "bread", "qty": 2, "need": {"berries": 3, "wood": 1}, "station": "fire", "ar": "خبز ريفي ×2 (قرب النار)", "en": "Rustic Bread x2 (near fire)"},
	{"out": "heal_potion", "qty": 1, "need": {"berries": 4, "crystal": 1}, "station": "hand", "ar": "جرعة شفاء", "en": "Healing Potion"},
	{"out": "stamina_elixir", "qty": 1, "need": {"berries": 3, "iron_ore": 1}, "station": "hand", "ar": "إكسير نشاط", "en": "Stamina Elixir"},
	{"out": "iron_pick", "qty": 1, "need": {"wood": 3, "iron_ore": 4}, "station": "hand", "ar": "معول حديدي", "en": "Iron Pickaxe"},
	{"out": "iron_sword", "qty": 1, "need": {"wood": 2, "iron_ore": 5}, "station": "hand", "ar": "سيف الفارس", "en": "Iron Broadsword"},
	{"out": "leather_armor", "qty": 1, "need": {"wolf_pelt": 3, "wood": 2}, "station": "hand", "ar": "درع جلدي (+6 دفاع)", "en": "Leather Armor (+6 DEF)"},
	{"out": "iron_armor", "qty": 1, "need": {"iron_ore": 8, "wolf_pelt": 2}, "station": "hand", "ar": "درع حديدي (+14 دفاع)", "en": "Iron Plate (+14 DEF)"},
	{"out": "crystal_tool", "qty": 1, "need": {"iron_ore": 4, "crystal": 5}, "station": "hand", "ar": "معول كريستالي فائق", "en": "Crystal Multi-Tool"},
	{"out": "aether_blade", "qty": 1, "need": {"iron_ore": 6, "crystal": 6, "boss_core": 1}, "station": "hand", "ar": "نصل الأثير الأسطوري", "en": "Aether Runeblade"},
	{"out": "aether_armor", "qty": 1, "need": {"iron_ore": 8, "crystal": 6, "boss_core": 1}, "station": "hand", "ar": "درع الأثير (+24 دفاع)", "en": "Aether Armor (+24 DEF)"},
]

static var _icon_tex: Texture2D = null
static var _icon_cache: Dictionary = {}

static func get_item_name(id: String, arabic: bool = true) -> String:
	if not ITEMS.has(id):
		return id
	return String(ITEMS[id]["ar" if arabic else "en"])

static func get_item_icon(id: String) -> Texture2D:
	if _icon_cache.has(id):
		return _icon_cache[id]
	if _icon_tex == null:
		if ResourceLoader.exists("res://assets/sprites/items_icons_5x5.png"):
			_icon_tex = load("res://assets/sprites/items_icons_5x5.png") as Texture2D
	if _icon_tex == null or not ITEMS.has(id):
		return null
	var info: Dictionary = ITEMS[id]
	var cw := int(_icon_tex.get_width() / 5.0)
	var ch := int(_icon_tex.get_height() / 5.0)
	var at := AtlasTexture.new()
	at.atlas = _icon_tex
	at.region = Rect2(int(info["col"]) * cw, int(info["row"]) * ch, cw, ch)
	_icon_cache[id] = at
	return at
