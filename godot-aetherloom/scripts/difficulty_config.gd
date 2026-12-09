class_name DifficultyConfig
extends RefCounted

const PRESETS := {
	"peaceful": {
		"id": "peaceful",
		"ar": "هادئ (استكشاف وبناء)",
		"en": "Peaceful (Explore & Build)",
		"desc_ar": "جوع بطيء، وحوش مسالمة وضعيفة، وموارد وفيرة للبناء والاسترخاء.",
		"desc_en": "Slow hunger, gentle wildlife & enemies, and generous harvest drops.",
		"hunger_rate": 0.42,
		"enemy_hp": 0.65,
		"enemy_dmg": 0.45,
		"aggro_range": 0.65,
		"night_spawn_mult": 0.5,
		"harvest_bonus": 1,
		"night_color": Color("#3B4E7A"),
		"badge_color": Color("#34D399"),
	},
	"normal": {
		"id": "normal",
		"ar": "عادي (بقاء متوازن)",
		"en": "Normal (Balanced Survival)",
		"desc_ar": "التجربة الكاملة: صيد، صناعة، وحوش ليلية، وزعيم شبح الأثير.",
		"desc_en": "Full survival balance: hunting, crafting, night raiders, and the Wraith Boss.",
		"hunger_rate": 1.0,
		"enemy_hp": 1.0,
		"enemy_dmg": 1.0,
		"aggro_range": 1.0,
		"night_spawn_mult": 1.0,
		"harvest_bonus": 0,
		"night_color": Color("#243359"),
		"badge_color": Color("#FBBF24"),
	},
	"hard": {
		"id": "hard",
		"ar": "قاسٍ (ملحمي)",
		"en": "Hard (Nightmare)",
		"desc_ar": "ليل حالك يحتاج مشاعل، وحوش شرسة وسريعة، جوع أسرع، وزعيم فتاك.",
		"desc_en": "Pitch-dark nights demanding torches, fierce packs, faster hunger, deadly boss.",
		"hunger_rate": 1.48,
		"enemy_hp": 1.45,
		"enemy_dmg": 1.55,
		"aggro_range": 1.35,
		"night_spawn_mult": 1.6,
		"harvest_bonus": 0,
		"night_color": Color("#131D38"),
		"badge_color": Color("#F87171"),
	},
}

static func get_preset(diff_id: String) -> Dictionary:
	return PRESETS.get(diff_id, PRESETS["normal"])
