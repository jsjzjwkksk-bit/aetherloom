class_name SpriteAtlas5x5
extends RefCounted

const CELL_W := 88
const CELL_H := 76
const ATLAS_PATH := "res://assets/sprites/creatures_5x5.png"

static var _atlas_tex: Texture2D = null

static func _get_atlas() -> Texture2D:
	if _atlas_tex == null:
		_atlas_tex = load(ATLAS_PATH) as Texture2D
	return _atlas_tex

static func frame_tex(row: int, col: int) -> AtlasTexture:
	var at := AtlasTexture.new()
	at.atlas = _get_atlas()
	at.region = Rect2(col * CELL_W, row * CELL_H, CELL_W, CELL_H)
	return at

static func build_frames(row: int, anims: Dictionary) -> SpriteFrames:
	var sf := SpriteFrames.new()
	sf.remove_animation("default")
	for anim_name in anims.keys():
		var cfg: Dictionary = anims[anim_name]
		sf.add_animation(anim_name)
		sf.set_animation_speed(anim_name, float(cfg.get("fps", 7.0)))
		sf.set_animation_loop(anim_name, bool(cfg.get("loop", true)))
		for col in cfg.get("cols", [0]):
			sf.add_frame(anim_name, frame_tex(row, int(col)))
	return sf
