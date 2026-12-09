class_name AtlasLoader
extends RefCounted

const PROP_CELLS := {
	"oak": [0, 0],
	"pine": [1, 0],
	"apple_tree": [2, 0],
	"stump": [3, 0],
	"cottage": [0, 1],
	"iron_rock": [1, 1],
	"crystal_rock": [2, 1],
	"ruin_pillar": [3, 1],
	"campfire": [0, 2],
	"workbench": [1, 2],
	"chest": [2, 2],
	"berry_bush": [3, 2],
}

static var _props_tex: Texture2D = null
static var _prop_cache: Dictionary = {}
static var _base_creatures: Texture2D = null
static var _extra_creatures: Texture2D = null
static var _frames_cache: Dictionary = {}
static var _wind_mat: ShaderMaterial = null
static var _water_mat: ShaderMaterial = null

static func get_prop(prop_name: String) -> Texture2D:
	if _prop_cache.has(prop_name):
		return _prop_cache[prop_name]
	if _props_tex == null:
		_props_tex = load("res://assets/sprites/props_env_4x3.png") as Texture2D
	if _props_tex == null or not PROP_CELLS.has(prop_name):
		return null
	var rc: Array = PROP_CELLS[prop_name]
	var cw := int(_props_tex.get_width() / 4.0)
	var ch := int(_props_tex.get_height() / 3.0)
	var at := AtlasTexture.new()
	at.atlas = _props_tex
	at.region = Rect2(int(rc[0]) * cw, int(rc[1]) * ch, cw, ch)
	_prop_cache[prop_name] = at
	return at

static func build_creature_frames(sheet: String, row: int, anims: Dictionary) -> SpriteFrames:
	var cache_key := "%s_%d_%s" % [sheet, row, str(anims.keys())]
	if _frames_cache.has(cache_key):
		return _frames_cache[cache_key]
	var tex: Texture2D = null
	if sheet == "extra":
		if _extra_creatures == null:
			_extra_creatures = load("res://assets/sprites/creatures_extra_5x5.png") as Texture2D
		tex = _extra_creatures
	else:
		if _base_creatures == null:
			_base_creatures = load("res://assets/sprites/creatures_5x5.png") as Texture2D
		tex = _base_creatures

	var cw := int(tex.get_width() / 5.0)
	var ch := int(tex.get_height() / 5.0)
	var frames := SpriteFrames.new()
	if frames.has_animation("default"):
		frames.remove_animation("default")
	for anim_name in anims.keys():
		var cfg: Dictionary = anims[anim_name]
		frames.add_animation(anim_name)
		frames.set_animation_speed(anim_name, float(cfg.get("fps", 6.0)))
		frames.set_animation_loop(anim_name, bool(cfg.get("loop", true)))
		for col in cfg.get("cols", [0]):
			var at := AtlasTexture.new()
			at.atlas = tex
			at.region = Rect2(int(col) * cw, row * ch, cw, ch)
			frames.add_frame(anim_name, at)
	_frames_cache[cache_key] = frames
	return frames

static func get_wind_material() -> ShaderMaterial:
	if _wind_mat != null:
		return _wind_mat
	var sh := Shader.new()
	sh.code = """
shader_type canvas_item;
uniform float sway_speed = 1.9;
uniform float sway_amp = 2.6;
void vertex() {
	float weight = clamp(1.0 - UV.y, 0.0, 1.0);
	weight = weight * weight;
	VERTEX.x += sin(TIME * sway_speed + MODEL_MATRIX[3].x * 0.025 + MODEL_MATRIX[3].y * 0.015) * sway_amp * weight;
}
"""
	_wind_mat = ShaderMaterial.new()
	_wind_mat.shader = sh
	return _wind_mat

static func get_water_material() -> ShaderMaterial:
	if _water_mat != null:
		return _water_mat
	var sh := Shader.new()
	sh.code = """
shader_type canvas_item;
void fragment() {
	vec2 uv = UV;
	float w1 = sin(uv.y * 55.0 + TIME * 2.2 + uv.x * 14.0) * 0.5 + 0.5;
	float w2 = sin(uv.x * 42.0 - TIME * 1.6 + uv.y * 22.0) * 0.5 + 0.5;
	float shimmer = smoothstep(0.74, 0.96, w1 * 0.6 + w2 * 0.4);
	vec4 base = texture(TEXTURE, uv);
	vec3 foam = vec3(0.58, 0.91, 0.95);
	COLOR = vec4(mix(base.rgb, foam, shimmer * 0.34), base.a);
}
"""
	_water_mat = ShaderMaterial.new()
	_water_mat.shader = sh
	return _water_mat
