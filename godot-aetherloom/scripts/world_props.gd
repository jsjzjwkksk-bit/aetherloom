class_name WorldProps
extends Node2D

signal loot_collected(item_id: String, qty: int, world_pos: Vector2)
signal floating_text(world_pos: Vector2, text: String, col: Color)
signal request_hitstop(duration: float, shake: float)

var sfx: AudioSFX = null
var terrain: WorldTerrain = null
var harvest_bonus := 0

var cottage_pos := Vector2(760, 620)
var campfire_pos := Vector2(945, 765)
var shelter_pos := Vector2(760, 740)
var workbench_pos := Vector2(640, 720)
var boss_arena_pos := Vector2(2040, 760)

var cottage_exterior: Sprite2D
var hero_in_cottage := false
var window_light: PointLight2D
var campfires: Array[Dictionary] = []
var placed_lights: Array[PointLight2D] = []
var placed_records: Array[Dictionary] = []

var harvestables: Array[Dictionary] = []
var drops: Array[Dictionary] = []

func build_world_props(p_terrain: WorldTerrain, p_sfx: AudioSFX) -> void:
	terrain = p_terrain
	sfx = p_sfx
	y_sort_enabled = true

	_build_cottage(cottage_pos)
	_spawn_campfire(campfire_pos, false)
	_spawn_station("workbench", workbench_pos, 0.44)
	_spawn_station("chest", Vector2(645, 650), 0.40)

	# 3 Glowing Dimensional Portals placed across biomes
	_spawn_portal("res://assets/sprites/portal_cavern.png", Vector2(1160, 560), Color("#38BDF8"))
	_spawn_portal("res://assets/sprites/portal_hell.png", Vector2(460, 1280), Color("#F97316"))
	_spawn_portal("res://assets/sprites/portal_aether.png", Vector2(2140, 600), Color("#A78BFA"))

	# Ancient Ruin Pillars framing the Wraith Boss Arena across the river
	for rp in [
		Vector2(1900, 620), Vector2(2180, 620),
		Vector2(1900, 900), Vector2(2180, 900),
		Vector2(1820, 760), Vector2(2240, 760),
	]:
		_spawn_static_prop("ruin_pillar", rp, 0.52, 16.0, Vector2(0, -34))

	# Rich Forest: Oak, Pine, and Golden Apple Trees (all choppable with falling animations!)
	var oak_pts := [
		Vector2(560, 520), Vector2(520, 880), Vector2(1060, 480), Vector2(1280, 520),
		Vector2(1380, 940), Vector2(880, 1060), Vector2(680, 1140), Vector2(1180, 1120),
		Vector2(340, 660), Vector2(360, 980), Vector2(1420, 680), Vector2(1760, 520),
		Vector2(1780, 1080), Vector2(2040, 1180), Vector2(1020, 1280),
	]
	for p in oak_pts:
		_spawn_tree("oak", p)

	var pine_pts := [
		Vector2(220, 320), Vector2(420, 280), Vector2(620, 260), Vector2(260, 520),
		Vector2(190, 840), Vector2(280, 1140), Vector2(480, 1080), Vector2(180, 1340),
		Vector2(760, 1340), Vector2(1320, 1300), Vector2(1460, 340), Vector2(1780, 260),
		Vector2(2180, 280), Vector2(2260, 980), Vector2(1920, 1340), Vector2(380, 440),
	]
	for p in pine_pts:
		_spawn_tree("pine", p)

	var apple_pts := [
		Vector2(620, 860), Vector2(1090, 960), Vector2(1260, 690),
		Vector2(820, 450), Vector2(560, 680),
	]
	for p in apple_pts:
		_spawn_tree("apple_tree", p)

	# Berry Bushes scattered across meadow & forest edge
	for bp in [
		Vector2(920, 610), Vector2(840, 920), Vector2(1200, 870),
		Vector2(690, 950), Vector2(1340, 620), Vector2(470, 740),
		Vector2(1080, 700), Vector2(1860, 980),
	]:
		_spawn_bush(bp)

	# Iron Ore Boulders (Highlands & Foothills)
	for ip in [
		Vector2(860, 260), Vector2(1040, 220), Vector2(1220, 280), Vector2(1380, 220),
		Vector2(720, 340), Vector2(1140, 380), Vector2(1420, 1140), Vector2(1840, 340),
	]:
		_spawn_rock("iron_rock", ip)

	# Glowing Aether Crystal Formations (Crystal Highlands & Ruins)
	for cp in [
		Vector2(980, 170), Vector2(1290, 190), Vector2(1480, 440),
		Vector2(2040, 460), Vector2(2240, 780), Vector2(1160, 1020),
	]:
		_spawn_rock("crystal_rock", cp)

func _build_cottage(pos: Vector2) -> void:
	# Cozy interior revealed when roof smoothly fades on entering doorway
	var interior := Sprite2D.new()
	interior.texture = PixelArtFactory.create_cottage_interior()
	interior.position = pos + Vector2(0, -18)
	interior.scale = Vector2(0.84, 0.84)
	interior.z_index = -3
	add_child(interior)

	# Perimeter collision walls with generous open doorway at bottom center
	var walls := StaticBody2D.new()
	walls.position = pos
	add_child(walls)
	for b in [
		Rect2(-68, -68, 136, 20),  # back wall
		Rect2(-68, -68, 16, 104),  # left wall
		Rect2(52, -68, 16, 104),   # right wall
		Rect2(-68, 22, 46, 14),    # front left
		Rect2(22, 22, 46, 14),     # front right
	]:
		var cs := CollisionShape2D.new()
		var rect := RectangleShape2D.new()
		rect.size = b.size
		cs.shape = rect
		cs.position = b.position + b.size * 0.5
		walls.add_child(cs)

	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(82, 24, 0.30)
	sh.position = pos + Vector2(6, 26)
	sh.z_index = -4
	add_child(sh)

	cottage_exterior = Sprite2D.new()
	cottage_exterior.texture = AtlasLoader.get_prop("cottage")
	cottage_exterior.position = pos + Vector2(0, -28)
	cottage_exterior.scale = Vector2(1.08, 1.08)
	cottage_exterior.z_index = 12
	add_child(cottage_exterior)

	# Chimney smoke rising gently
	var smoke := CPUParticles2D.new()
	smoke.position = pos + Vector2(40, -96)
	smoke.amount = 14
	smoke.lifetime = 2.1
	smoke.direction = Vector2(0.32, -1.0)
	smoke.spread = 22.0
	smoke.initial_velocity_min = 16.0
	smoke.initial_velocity_max = 30.0
	smoke.scale_amount_min = 4.0
	smoke.scale_amount_max = 9.0
	smoke.color = Color(0.92, 0.94, 0.96, 0.34)
	smoke.z_index = 16
	add_child(smoke)

	window_light = PointLight2D.new()
	window_light.texture = PixelArtFactory.create_radial_light(170)
	window_light.color = Color("#F59E0B")
	window_light.energy = 0.25
	window_light.position = pos + Vector2(0, 12)
	add_child(window_light)

func _spawn_campfire(pos: Vector2, is_placed: bool) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(28, 12, 0.32)
	sh.position = Vector2(0, 6)
	holder.add_child(sh)

	var spr := Sprite2D.new()
	spr.texture = AtlasLoader.get_prop("campfire")
	spr.scale = Vector2(0.42, 0.42)
	spr.position = Vector2(0, -14)
	holder.add_child(spr)

	var cs := CollisionShape2D.new()
	var circ := CircleShape2D.new()
	circ.radius = 16.0
	cs.shape = circ
	holder.add_child(cs)
	add_child(holder)

	var sparks := CPUParticles2D.new()
	sparks.position = Vector2(0, -14)
	sparks.amount = 18
	sparks.lifetime = 0.85
	sparks.direction = Vector2(0, -1)
	sparks.spread = 36.0
	sparks.initial_velocity_min = 24.0
	sparks.initial_velocity_max = 52.0
	sparks.scale_amount_min = 2.0
	sparks.scale_amount_max = 4.5
	sparks.color = Color("#FB923C")
	holder.add_child(sparks)

	var lt := PointLight2D.new()
	lt.texture = PixelArtFactory.create_radial_light(210)
	lt.color = Color("#FBBF24")
	lt.energy = 0.45
	lt.position = Vector2(0, -8)
	holder.add_child(lt)
	campfires.append({"pos": pos, "light": lt, "node": holder})
	if is_placed:
		placed_records.append({"kind": "campfire", "x": pos.x, "y": pos.y})

func _spawn_station(kind: String, pos: Vector2, scl: float) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(24, 9, 0.28)
	sh.position = Vector2(2, 6)
	holder.add_child(sh)
	var spr := Sprite2D.new()
	spr.texture = AtlasLoader.get_prop(kind)
	spr.scale = Vector2(scl, scl)
	spr.position = Vector2(0, -16)
	holder.add_child(spr)
	var cs := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(36, 20)
	cs.shape = rect
	holder.add_child(cs)
	add_child(holder)

func _spawn_static_prop(kind: String, pos: Vector2, scl: float, col_r: float, offset: Vector2) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(24, 9, 0.30)
	sh.position = Vector2(4, 5)
	holder.add_child(sh)
	var spr := Sprite2D.new()
	spr.texture = AtlasLoader.get_prop(kind)
	spr.scale = Vector2(scl, scl)
	spr.position = offset
	holder.add_child(spr)
	var cs := CollisionShape2D.new()
	var circ := CircleShape2D.new()
	circ.radius = col_r
	cs.shape = circ
	holder.add_child(cs)
	add_child(holder)

func _spawn_portal(tex_path: String, pos: Vector2, glow_col: Color) -> void:
	if not ResourceLoader.exists(tex_path):
		return
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(36, 12, 0.34)
	sh.position = Vector2(0, 12)
	holder.add_child(sh)
	var spr := Sprite2D.new()
	spr.texture = load(tex_path) as Texture2D
	spr.scale = Vector2(1.15, 1.15)
	spr.position = Vector2(0, -28)
	holder.add_child(spr)
	var lt := PointLight2D.new()
	lt.texture = PixelArtFactory.create_radial_light(155)
	lt.color = glow_col
	lt.energy = 0.85
	lt.position = Vector2(0, -22)
	holder.add_child(lt)
	placed_lights.append(lt)
	var cs := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(56, 22)
	cs.shape = rect
	holder.add_child(cs)
	add_child(holder)

func _spawn_tree(kind: String, pos: Vector2) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(38, 13, 0.30)
	sh.position = Vector2(6, 5)
	holder.add_child(sh)

	# Pivot sits right at trunk base so falling rotation pivots naturally around the roots!
	var pivot := Node2D.new()
	holder.add_child(pivot)
	var spr := Sprite2D.new()
	spr.texture = AtlasLoader.get_prop(kind)
	var scl := 0.88 if kind == "oak" else (0.86 if kind == "pine" else 0.80)
	spr.scale = Vector2(scl, scl)
	spr.position = Vector2(0, -62.0 * scl)
	spr.material = AtlasLoader.get_wind_material()
	pivot.add_child(spr)

	var col := CollisionShape2D.new()
	var circ := CircleShape2D.new()
	circ.radius = 15.0
	col.shape = circ
	holder.add_child(col)

	var hp_bg := ColorRect.new()
	hp_bg.size = Vector2(44, 6)
	hp_bg.position = Vector2(-22, -112)
	hp_bg.color = Color(0.08, 0.1, 0.1, 0.85)
	hp_bg.visible = false
	holder.add_child(hp_bg)
	var hp_fill := ColorRect.new()
	hp_fill.size = Vector2(42, 4)
	hp_fill.position = Vector2(1, 1)
	hp_fill.color = Color("#4ADE80")
	hp_bg.add_child(hp_fill)

	add_child(holder)
	var max_hp := 5 if kind == "oak" else 4
	harvestables.append({
		"type": "tree", "kind": kind, "holder": holder, "pivot": pivot, "spr": spr,
		"shadow": sh, "col": col, "hp_bg": hp_bg, "hp_fill": hp_fill,
		"pos": pos, "hp": max_hp, "max_hp": max_hp, "alive": true, "regrow": 0.0
	})

func _spawn_rock(kind: String, pos: Vector2) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(28, 11, 0.30)
	sh.position = Vector2(4, 6)
	holder.add_child(sh)

	var pivot := Node2D.new()
	holder.add_child(pivot)
	var spr := Sprite2D.new()
	spr.texture = AtlasLoader.get_prop(kind)
	spr.scale = Vector2(0.48, 0.48)
	spr.position = Vector2(0, -24)
	pivot.add_child(spr)

	var lt: PointLight2D = null
	if kind == "crystal_rock":
		lt = PointLight2D.new()
		lt.texture = PixelArtFactory.create_radial_light(115)
		lt.color = Color("#22D3EE")
		lt.energy = 0.65
		lt.position = Vector2(0, -20)
		holder.add_child(lt)
		placed_lights.append(lt)

	var col := CollisionShape2D.new()
	var circ := CircleShape2D.new()
	circ.radius = 20.0
	col.shape = circ
	holder.add_child(col)

	var hp_bg := ColorRect.new()
	hp_bg.size = Vector2(42, 6)
	hp_bg.position = Vector2(-21, -56)
	hp_bg.color = Color(0.08, 0.1, 0.1, 0.85)
	hp_bg.visible = false
	holder.add_child(hp_bg)
	var hp_fill := ColorRect.new()
	hp_fill.size = Vector2(40, 4)
	hp_fill.position = Vector2(1, 1)
	hp_fill.color = Color("#38BDF8") if kind == "crystal_rock" else Color("#CBD5E1")
	hp_bg.add_child(hp_fill)

	add_child(holder)
	var max_hp := 6 if kind == "crystal_rock" else 5
	harvestables.append({
		"type": "rock", "kind": kind, "holder": holder, "pivot": pivot, "spr": spr,
		"shadow": sh, "col": col, "hp_bg": hp_bg, "hp_fill": hp_fill, "light": lt,
		"pos": pos, "hp": max_hp, "max_hp": max_hp, "alive": true, "regrow": 0.0
	})

func _spawn_bush(pos: Vector2) -> void:
	var holder := Node2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(22, 8, 0.25)
	sh.position = Vector2(2, 4)
	holder.add_child(sh)
	var pivot := Node2D.new()
	holder.add_child(pivot)
	var spr := Sprite2D.new()
	spr.texture = AtlasLoader.get_prop("berry_bush")
	spr.scale = Vector2(0.38, 0.38)
	spr.position = Vector2(0, -16)
	spr.material = AtlasLoader.get_wind_material()
	pivot.add_child(spr)
	add_child(holder)
	harvestables.append({
		"type": "bush", "kind": "berry_bush", "holder": holder, "pivot": pivot, "spr": spr,
		"shadow": sh, "col": null, "hp_bg": null, "hp_fill": null,
		"pos": pos, "hp": 1, "max_hp": 1, "alive": true, "regrow": 0.0
	})

func hit_harvestable(origin: Vector2, dir: Vector2, chop_power: int, mine_power: int) -> bool:
	var best: Dictionary = {}
	var best_d := 82.0
	var strike_pt := origin + dir.normalized() * 30.0
	for h in harvestables:
		if not h["alive"]:
			continue
		var d := strike_pt.distance_to(h["pos"])
		if d < best_d:
			best_d = d
			best = h
	if best.is_empty():
		return false

	var htype: String = best["type"]
	var dmg := chop_power if htype == "tree" else (mine_power if htype == "rock" else 1)
	best["hp"] -= maxi(1, dmg)

	# Juice: Micro-hitstop, shake, particle burst, directional wobble, white flash!
	request_hitstop.emit(0.048, 5.0 if htype != "bush" else 2.0)
	var pivot: Node2D = best["pivot"]
	var spr: Sprite2D = best["spr"]
	var push_dir := 1.0 if best["pos"].x >= origin.x else -1.0

	if htype == "tree":
		if sfx:
			sfx.play("chop")
		_burst_particles(best["pos"] + Vector2(0, -34), Color("#8B5A2B"), 7)
		_burst_particles(best["pos"] + Vector2(0, -78), Color("#65A30D") if best["kind"] != "apple_tree" else Color("#EA580C"), 10)
	elif htype == "rock":
		if sfx:
			sfx.play("mine")
		var scol := Color("#22D3EE") if best["kind"] == "crystal_rock" else Color("#CBD5E1")
		_burst_particles(best["pos"] + Vector2(0, -18), scol, 11)
	else:
		if sfx:
			sfx.play("chop", -4.0)
		_burst_particles(best["pos"] + Vector2(0, -14), Color("#EF4444"), 7)

	# White impact flash + directional wobble tween
	var tw := create_tween()
	spr.modulate = Color(2.0, 2.0, 2.0, 1.0)
	tw.tween_property(spr, "modulate", Color.WHITE, 0.12)
	tw.parallel().tween_property(pivot, "rotation", deg_to_rad(7.5 * push_dir), 0.05)
	tw.tween_property(pivot, "rotation", deg_to_rad(-4.5 * push_dir), 0.06)
	tw.tween_property(pivot, "rotation", 0.0, 0.07)

	if best["hp_bg"] != null:
		best["hp_bg"].visible = true
		var ratio := clampf(float(best["hp"]) / float(best["max_hp"]), 0.0, 1.0)
		best["hp_fill"].size.x = maxf(2.0, 40.0 * ratio)

	if best["hp"] <= 0:
		best["alive"] = false
		if best["hp_bg"] != null:
			best["hp_bg"].visible = false
		if htype == "tree":
			_animate_tree_fall(best, push_dir)
		elif htype == "rock":
			_shatter_rock(best)
		else:
			best["spr"].modulate = Color(0.55, 0.65, 0.55, 0.65)
			best["regrow"] = 35.0
			spawn_drop(best["pos"], "berries", 2 + harvest_bonus)
	return true

func _animate_tree_fall(h: Dictionary, fall_dir: float) -> void:
	var col: CollisionShape2D = h["col"]
	col.set_deferred("disabled", true)
	var pivot: Node2D = h["pivot"]
	var spr: Sprite2D = h["spr"]
	var sh: Sprite2D = h["shadow"]
	if sfx:
		sfx.play("tree_fall")
	request_hitstop.emit(0.065, 8.5)

	# Spawn authentic cut tree stump immediately at roots!
	var stump := Sprite2D.new()
	stump.texture = AtlasLoader.get_prop("stump")
	stump.scale = Vector2(0.36, 0.36)
	stump.position = h["pos"] + Vector2(0, -10)
	add_child(stump)

	# Realistic gravity-accelerated tree topple animation!
	spr.material = null
	var tw := create_tween()
	tw.tween_property(pivot, "rotation", deg_to_rad(86.0 * fall_dir), 0.52).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.parallel().tween_property(sh, "modulate:a", 0.0, 0.45)
	tw.tween_callback(func():
		_burst_particles(h["pos"] + Vector2(fall_dir * 62.0, -4), Color("#D6D3D1"), 14)
		_burst_particles(h["pos"] + Vector2(fall_dir * 62.0, -10), Color("#4D7C0F"), 12)
		request_hitstop.emit(0.02, 5.5)
		var wood_qty := 3 + harvest_bonus
		for i in range(wood_qty):
			spawn_drop(h["pos"] + Vector2(fall_dir * randf_range(24.0, 74.0), randf_range(-10.0, 12.0)), "wood", 1)
		if h["kind"] == "apple_tree":
			spawn_drop(h["pos"] + Vector2(fall_dir * 45.0, 6), "berries", 2 + harvest_bonus)
	)
	tw.tween_property(spr, "modulate:a", 0.0, 0.35)
	tw.tween_callback(func():
		h["holder"].visible = false
	)

func _shatter_rock(h: Dictionary) -> void:
	var col: CollisionShape2D = h["col"]
	col.set_deferred("disabled", true)
	request_hitstop.emit(0.06, 7.5)
	var is_cry: bool = h["kind"] == "crystal_rock"
	_burst_particles(h["pos"] + Vector2(0, -16), Color("#22D3EE") if is_cry else Color("#94A3B8"), 18)
	h["holder"].visible = false
	if h.get("light") != null:
		h["light"].visible = false
	spawn_drop(h["pos"] + Vector2(-12, 4), "stone", 2 + harvest_bonus)
	if is_cry:
		spawn_drop(h["pos"] + Vector2(14, -4), "crystal", 2 + harvest_bonus)
	else:
		spawn_drop(h["pos"] + Vector2(14, -4), "iron_ore", 2 + harvest_bonus)

func _burst_particles(pos: Vector2, col: Color, count: int) -> void:
	var p := CPUParticles2D.new()
	p.position = pos
	p.one_shot = true
	p.explosiveness = 0.92
	p.amount = count
	p.lifetime = 0.55
	p.direction = Vector2(0, -1)
	p.spread = 115.0
	p.gravity = Vector2(0, 290)
	p.initial_velocity_min = 65.0
	p.initial_velocity_max = 155.0
	p.scale_amount_min = 3.0
	p.scale_amount_max = 6.5
	p.color = col
	p.z_index = 25
	add_child(p)
	p.emitting = true
	get_tree().create_timer(0.8).timeout.connect(p.queue_free)

func spawn_drop(pos: Vector2, item_id: String, qty: int = 1) -> void:
	var holder := Node2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(11, 4, 0.30)
	sh.position = Vector2(0, 6)
	holder.add_child(sh)
	var spr := Sprite2D.new()
	spr.texture = GameData.get_item_icon(item_id)
	spr.scale = Vector2(0.46, 0.46)
	spr.position = Vector2(0, -8)
	holder.add_child(spr)
	add_child(holder)

	var ang := randf() * TAU
	var spd := randf_range(45.0, 95.0)
	drops.append({
		"node": holder, "spr": spr, "id": item_id, "qty": qty,
		"vel": Vector2(cos(ang) * spd, sin(ang) * spd),
		"z": 12.0, "vz": randf_range(120.0, 175.0), "age": 0.0
	})

func place_structure(kind: String, raw_pos: Vector2, record: bool = true) -> bool:
	var pos := Vector2(floor(raw_pos.x / 40.0) * 40.0 + 20.0, floor(raw_pos.y / 40.0) * 40.0 + 20.0)
	if terrain and not terrain.is_walkable(pos):
		return false
	if kind == "campfire":
		_spawn_campfire(pos, record)
	elif kind == "torch":
		var holder := Node2D.new()
		holder.position = pos
		var spr := Sprite2D.new()
		spr.texture = GameData.get_item_icon("torch")
		spr.scale = Vector2(0.62, 0.62)
		spr.position = Vector2(0, -16)
		holder.add_child(spr)
		var lt := PointLight2D.new()
		lt.texture = PixelArtFactory.create_radial_light(175)
		lt.color = Color("#FB923C")
		lt.energy = 0.95
		lt.position = Vector2(0, -20)
		holder.add_child(lt)
		placed_lights.append(lt)
		add_child(holder)
		if record:
			placed_records.append({"kind": kind, "x": pos.x, "y": pos.y})
	elif kind == "wall":
		var sb := StaticBody2D.new()
		sb.position = pos
		var spr := Sprite2D.new()
		spr.texture = GameData.get_item_icon("wood_wall")
		spr.scale = Vector2(0.76, 0.76)
		spr.position = Vector2(0, -12)
		sb.add_child(spr)
		var cs := CollisionShape2D.new()
		var rect := RectangleShape2D.new()
		rect.size = Vector2(36, 26)
		cs.shape = rect
		sb.add_child(cs)
		add_child(sb)
		if record:
			placed_records.append({"kind": kind, "x": pos.x, "y": pos.y})
	elif kind == "floor":
		var spr := Sprite2D.new()
		spr.texture = GameData.get_item_icon("stone_floor")
		spr.scale = Vector2(0.75, 0.75)
		spr.position = pos
		spr.z_index = -5
		add_child(spr)
		if record:
			placed_records.append({"kind": kind, "x": pos.x, "y": pos.y})
	elif kind == "chest":
		_spawn_station("chest", pos, 0.40)
		if record:
			placed_records.append({"kind": kind, "x": pos.x, "y": pos.y})
	else:
		return false

	_burst_particles(pos, Color("#E7E5E4"), 8)
	if sfx:
		sfx.play("build")
	return true

func is_near_campfire(pos: Vector2, dist: float = 115.0) -> bool:
	for cf in campfires:
		if pos.distance_to(cf["pos"]) <= dist:
			return true
	return false

func get_nearest_campfire(pos: Vector2) -> Vector2:
	var best := campfire_pos
	var best_d := 999999.0
	for cf in campfires:
		var d := pos.distance_to(cf["pos"])
		if d < best_d:
			best_d = d
			best = cf["pos"]
	return best

func update_props(delta: float, hero_pos: Vector2, night_factor: float) -> void:
	# Smooth cottage roof cutaway when hero walks inside doorway
	var dx := absf(hero_pos.x - cottage_pos.x)
	var dy := hero_pos.y - cottage_pos.y
	hero_in_cottage = dx < 58.0 and dy > -56.0 and dy < 24.0
	var target_a := 0.12 if hero_in_cottage else 1.0
	cottage_exterior.modulate.a = lerpf(cottage_exterior.modulate.a, target_a, clampf(delta * 10.0, 0.0, 1.0))

	# Dynamic warm lights scaling smoothly with night factor
	var flicker := sin(float(Time.get_ticks_msec()) * 0.014) * 0.09
	window_light.energy = lerpf(0.18, 1.25, night_factor)
	for cf in campfires:
		cf["light"].energy = lerpf(0.35, 1.45, night_factor) + flicker
	for lt in placed_lights:
		if is_instance_valid(lt):
			lt.energy = lerpf(0.45, 1.15, night_factor) + flicker * 0.5

	# Berry bush regrowth
	for h in harvestables:
		if not h["alive"] and h["type"] == "bush" and h["regrow"] > 0.0:
			h["regrow"] -= delta
			if h["regrow"] <= 0.0:
				h["alive"] = true
				h["hp"] = 1
				h["spr"].modulate = Color.WHITE

	# Bouncing magnetic item drops!
	for i in range(drops.size() - 1, -1, -1):
		var d: Dictionary = drops[i]
		d["age"] += delta
		var nd: Node2D = d["node"]
		var spr: Sprite2D = d["spr"]
		if d["z"] > 0.0 or d["vz"] > 0.0:
			d["vz"] -= 540.0 * delta
			d["z"] += d["vz"] * delta
			nd.position += d["vel"] * delta
			d["vel"] = d["vel"].lerp(Vector2.ZERO, clampf(delta * 5.0, 0.0, 1.0))
			if d["z"] <= 0.0:
				d["z"] = 0.0
				d["vz"] = 0.0
		var bob := sin(d["age"] * 4.5) * 2.5
		spr.position.y = -8.0 - d["z"] + bob

		if d["age"] > 0.25:
			var dist := nd.position.distance_to(hero_pos)
			if dist < 96.0:
				nd.position = nd.position.lerp(hero_pos, clampf(delta * 11.0, 0.0, 1.0))
			if dist < 24.0:
				loot_collected.emit(d["id"], d["qty"], hero_pos)
				if sfx:
					sfx.play("pickup")
				nd.queue_free()
				drops.remove_at(i)
