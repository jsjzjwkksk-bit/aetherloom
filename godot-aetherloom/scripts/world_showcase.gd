extends Node2D

const COLS := 32
const ROWS := 18
const TILE := 40

var is_night := false
var is_rain := false
var hero: HeroController
var cottage_roof: Sprite2D
var hero_in_cottage := false
var canvas_mod: CanvasModulate
var rain_particles: CPUParticles2D
var sunbeams: Node2D
var wildlife: Array[WildlifeAgent] = []
var hud_label: Label
var campfire_light: PointLight2D
var window_light: PointLight2D

func _ready() -> void:
	y_sort_enabled = true

	# 1. Pre-baked HD-2D Terrain Layer (z_index below Y-sorted world)
	var grid := PixelArtFactory.build_terrain_grid(COLS, ROWS)
	var terrain_spr := Sprite2D.new()
	terrain_spr.texture = PixelArtFactory.bake_terrain_texture(grid, COLS, ROWS)
	terrain_spr.centered = false
	terrain_spr.z_index = -10
	add_child(terrain_spr)

	# Water collision walls so nobody walks on river (except bridge!)
	var river_body := StaticBody2D.new()
	add_child(river_body)
	for r in range(ROWS):
		for c in range(COLS):
			if grid[r][c] == 3:
				var cs := CollisionShape2D.new()
				var rect := RectangleShape2D.new()
				rect.size = Vector2(TILE, TILE)
				cs.shape = rect
				cs.position = Vector2(c * TILE + TILE * 0.5, r * TILE + TILE * 0.5)
				river_body.add_child(cs)

	# 2. Enterable Half-Timbered HD-2D Cottage (Solid walls + open doorway + smooth roof cutaway!)
	var c_pos := Vector2(280, 175)
	_build_cottage(c_pos)

	# 3. Glowing Cavern Portal (Actual Aetherloom Portal Sprite + PointLight2D!)
	var portal_pos := Vector2(650, 200)
	var portal := Sprite2D.new()
	portal.texture = load("res://assets/sprites/portal_cavern.png") as Texture2D
	portal.position = portal_pos
	portal.scale = Vector2(1.15, 1.15)
	add_child(portal)
	var portal_light := PointLight2D.new()
	portal_light.texture = PixelArtFactory.create_radial_light(110)
	portal_light.color = Color("#38BDF8")
	portal_light.energy = 0.85
	portal_light.position = portal_pos
	add_child(portal_light)

	# 4. Warm Campfire Hearth + Real Godot PointLight2D + Sparks!
	var fire_pos := Vector2(495, 345)
	_build_campfire(fire_pos)

	# 5. HD-2D Trees, Berry Bushes & Crystal Boulders with Solid Colliders
	var oak_tex := PixelArtFactory.create_oak_tree()
	var pine_tex := PixelArtFactory.create_pine_tree()
	var bush_tex := PixelArtFactory.create_bush()
	var rock_tex := PixelArtFactory.create_crystal_rock()

	for p in [Vector2(130, 165), Vector2(165, 515), Vector2(520, 145), Vector2(780, 155), Vector2(1140, 520)]:
		_spawn_prop(oak_tex, p, Vector2(0, -28), 16.0, Vector2(28, 10))
	for p in [Vector2(95, 340), Vector2(230, 610), Vector2(600, 125), Vector2(1170, 210), Vector2(760, 580)]:
		_spawn_prop(pine_tex, p, Vector2(0, -30), 13.0, Vector2(22, 8))
	for p in [Vector2(490, 235), Vector2(360, 540), Vector2(725, 290)]:
		_spawn_prop(bush_tex, p, Vector2(0, -6), 0.0, Vector2(16, 6))
	for p in [Vector2(620, 560), Vector2(815, 340)]:
		_spawn_prop(rock_tex, p, Vector2(0, -8), 16.0, Vector2(20, 8))

	# 6. Playable Hero (CharacterBody2D + 5x5 AnimatedSprite2D + Locked 2.5D Camera2D)
	hero = HeroController.new()
	hero.position = Vector2(445, 405)
	hero.slashed.connect(_on_hero_slashed)
	add_child(hero)

	# 7. Logical Wildlife Pack (Deer, Timber Wolf, Fox, Sheep Flock!)
	_spawn_animal("deer", Vector2(610, 325), fire_pos, c_pos + Vector2(96, 178))
	_spawn_animal("wolf", Vector2(770, 445), fire_pos, c_pos + Vector2(96, 178))
	_spawn_animal("fox", Vector2(510, 260), fire_pos, c_pos + Vector2(96, 178))
	_spawn_animal("sheep", Vector2(345, 480), fire_pos, c_pos + Vector2(75, 185))
	_spawn_animal("sheep", Vector2(395, 510), fire_pos, c_pos + Vector2(118, 185))

	# 8. Real Godot Day/Night CanvasModulate + Golden Sunbeams + Rain Particles
	canvas_mod = CanvasModulate.new()
	canvas_mod.color = Color("#FFF9EA")
	add_child(canvas_mod)

	_build_sunbeams()
	_build_rain()
	_build_hud()

	if DisplayServer.get_name() == "headless":
		print("AETHERLOOM_SHOWCASE_SCENE_OK=true")
		get_tree().quit(0)
	else:
		for arg in OS.get_cmdline_user_args():
			if arg.begins_with("--snapshot="):
				_capture_snapshots(arg.trim_prefix("--snapshot="))
				break

func _capture_snapshots(out_dir: String) -> void:
	for i in range(8):
		await get_tree().process_frame
	var img_day := get_viewport().get_texture().get_image()
	img_day.save_png(out_dir.path_join("godot_live_day.png"))
	is_night = true
	_sync_atmosphere()
	for i in range(6):
		await get_tree().process_frame
	var img_night := get_viewport().get_texture().get_image()
	img_night.save_png(out_dir.path_join("godot_live_night.png"))
	print("SNAPSHOT_SAVED=true")
	get_tree().quit(0)

func _build_cottage(pos: Vector2) -> void:
	var interior := Sprite2D.new()
	interior.texture = PixelArtFactory.create_cottage_interior()
	interior.centered = false
	interior.position = pos
	interior.z_index = -2
	add_child(interior)

	# Solid perimeter walls leaving open doorway at x: 76..116
	var walls := StaticBody2D.new()
	add_child(walls)
	var boxes := [
		Rect2(pos.x + 12, pos.y + 32, 168, 18),
		Rect2(pos.x + 12, pos.y + 32, 14, 124),
		Rect2(pos.x + 166, pos.y + 32, 14, 124),
		Rect2(pos.x + 12, pos.y + 144, 62, 14),
		Rect2(pos.x + 118, pos.y + 144, 62, 14),
	]
	for b in boxes:
		var cs := CollisionShape2D.new()
		var rect := RectangleShape2D.new()
		rect.size = b.size
		cs.shape = rect
		cs.position = b.position + b.size * 0.5
		walls.add_child(cs)

	# Interior roof-cutaway trigger
	var area := Area2D.new()
	var acs := CollisionShape2D.new()
	var arect := RectangleShape2D.new()
	arect.size = Vector2(150, 108)
	acs.shape = arect
	acs.position = pos + Vector2(96, 98)
	area.add_child(acs)
	area.body_entered.connect(func(b):
		if b == hero:
			hero_in_cottage = true
	)
	area.body_exited.connect(func(b):
		if b == hero:
			hero_in_cottage = false
	)
	add_child(area)

	cottage_roof = Sprite2D.new()
	cottage_roof.texture = PixelArtFactory.create_cottage_roof()
	cottage_roof.centered = false
	cottage_roof.position = pos
	cottage_roof.z_index = 20
	add_child(cottage_roof)

	# Chimney smoke particles
	var smoke := CPUParticles2D.new()
	smoke.position = pos + Vector2(150, 10)
	smoke.amount = 14
	smoke.lifetime = 1.9
	smoke.direction = Vector2(0.35, -1.0)
	smoke.spread = 20.0
	smoke.initial_velocity_min = 18.0
	smoke.initial_velocity_max = 32.0
	smoke.scale_amount_min = 4.0
	smoke.scale_amount_max = 8.0
	smoke.color = Color(0.92, 0.94, 0.96, 0.35)
	smoke.z_index = 22
	add_child(smoke)

	window_light = PointLight2D.new()
	window_light.texture = PixelArtFactory.create_radial_light(135)
	window_light.color = Color("#F59E0B")
	window_light.energy = 0.25
	window_light.position = pos + Vector2(96, 120)
	add_child(window_light)

func _build_campfire(pos: Vector2) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(24, 10, 0.34)
	sh.position = Vector2(0, 6)
	holder.add_child(sh)
	var spr := Sprite2D.new()
	spr.texture = PixelArtFactory.create_campfire()
	spr.position = Vector2(0, -6)
	holder.add_child(spr)
	var cs := CollisionShape2D.new()
	var circ := CircleShape2D.new()
	circ.radius = 16.0
	cs.shape = circ
	holder.add_child(cs)
	add_child(holder)

	var sparks := CPUParticles2D.new()
	sparks.position = pos + Vector2(0, -10)
	sparks.amount = 18
	sparks.lifetime = 0.75
	sparks.direction = Vector2(0, -1)
	sparks.spread = 35.0
	sparks.initial_velocity_min = 24.0
	sparks.initial_velocity_max = 52.0
	sparks.scale_amount_min = 2.5
	sparks.scale_amount_max = 5.0
	sparks.color = Color("#FB923C")
	add_child(sparks)

	campfire_light = PointLight2D.new()
	campfire_light.texture = PixelArtFactory.create_radial_light(175)
	campfire_light.color = Color("#FBBF24")
	campfire_light.energy = 0.45
	campfire_light.position = pos
	add_child(campfire_light)

func _spawn_prop(tex: Texture2D, pos: Vector2, offset: Vector2, col_r: float, shadow_r: Vector2) -> void:
	var holder := StaticBody2D.new()
	holder.position = pos
	var sh := Sprite2D.new()
	sh.texture = PixelArtFactory.create_shadow_ellipse(int(shadow_r.x), int(shadow_r.y), 0.30)
	sh.position = Vector2(5, 4)
	holder.add_child(sh)

	var spr := Sprite2D.new()
	spr.texture = tex
	spr.position = offset
	holder.add_child(spr)

	if col_r > 0.0:
		var cs := CollisionShape2D.new()
		var circ := CircleShape2D.new()
		circ.radius = col_r
		cs.shape = circ
		holder.add_child(cs)
	add_child(holder)

func _spawn_animal(sp: String, pos: Vector2, fire_pos: Vector2, shelter: Vector2) -> void:
	var a := WildlifeAgent.new()
	a.species = sp
	a.home_pos = pos
	a.position = pos
	a.hero_ref = hero
	a.campfire_pos = fire_pos
	a.shelter_pos = shelter
	add_child(a)
	wildlife.append(a)

func _build_sunbeams() -> void:
	sunbeams = Node2D.new()
	sunbeams.z_index = 30
	for i in range(3):
		var poly := Polygon2D.new()
		var sx := 320.0 + float(i) * 260.0
		poly.polygon = PackedVector2Array([
			Vector2(sx, 0), Vector2(sx + 100, 0),
			Vector2(sx - 110, 720), Vector2(sx - 210, 720)
		])
		poly.color = Color(1.0, 0.95, 0.72, 0.08)
		sunbeams.add_child(poly)
	add_child(sunbeams)

func _build_rain() -> void:
	rain_particles = CPUParticles2D.new()
	rain_particles.position = Vector2(640, -20)
	rain_particles.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	rain_particles.emission_rect_extents = Vector2(720, 10)
	rain_particles.amount = 140
	rain_particles.lifetime = 1.4
	rain_particles.direction = Vector2(-0.22, 1.0)
	rain_particles.spread = 4.0
	rain_particles.initial_velocity_min = 420.0
	rain_particles.initial_velocity_max = 560.0
	rain_particles.scale_amount_min = 1.5
	rain_particles.scale_amount_max = 2.5
	rain_particles.color = Color(0.65, 0.85, 1.0, 0.55)
	rain_particles.emitting = false
	rain_particles.z_index = 35
	add_child(rain_particles)

func _build_hud() -> void:
	var cl := CanvasLayer.new()
	var panel := PanelContainer.new()
	panel.position = Vector2(16, 16)
	hud_label = Label.new()
	hud_label.text = "Aetherloom HD-2D (Godot 4.7.2) | WASD: Move | Shift: Sprint | F / Click: Sword | Space: Dodge | N: Day/Night | R: Rain | Scroll: Zoom"
	hud_label.add_theme_font_size_override("font_size", 14)
	hud_label.add_theme_color_override("font_color", Color("#FDE68A"))
	panel.add_child(hud_label)
	cl.add_child(panel)
	add_child(cl)

func _on_hero_slashed(origin: Vector2, _dir: Vector2) -> void:
	for a in wildlife:
		if a.species == "wolf" and a.global_position.distance_to(origin) < 92.0:
			a.take_hit(24, origin)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.keycode == KEY_N:
			is_night = not is_night
			_sync_atmosphere()
		elif k.keycode == KEY_R:
			is_rain = not is_rain
			_sync_atmosphere()

func _sync_atmosphere() -> void:
	canvas_mod.color = Color("#2C3B66") if is_night else (Color("#B8C6D4") if is_rain else Color("#FFF9EA"))
	campfire_light.energy = 1.45 if is_night else 0.45
	window_light.energy = 1.15 if is_night else 0.25
	sunbeams.visible = (not is_night) and (not is_rain)
	rain_particles.emitting = is_rain
	for a in wildlife:
		a.is_night = is_night
		a.is_rain = is_rain

func _process(delta: float) -> void:
	var target_a := 0.0 if hero_in_cottage else 1.0
	cottage_roof.modulate.a = lerpf(cottage_roof.modulate.a, target_a, clampf(delta * 10.0, 0.0, 1.0))
	campfire_light.energy = (1.45 if is_night else 0.45) + sin(Time.get_ticks_msec() * 0.012) * 0.08
