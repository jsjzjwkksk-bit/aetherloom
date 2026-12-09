class_name GameWorld
extends Node2D

var sfx: AudioSFX
var terrain: WorldTerrain
var props: WorldProps
var hero: PlayerController
var ui: UIManager
var canvas_mod: CanvasModulate
var rain_particles: CPUParticles2D
var fireflies: CPUParticles2D
var sunbeams: Node2D
var birds: Array[Dictionary] = []
var creatures: Array[CreatureAI] = []

var difficulty_id := "normal"
var day_count := 1
var day_time := 0.28 # 0.0=midnight, 0.25=morning, 0.5=noon, 0.72=sunset, 0.85=night
var is_rain := false
var weather_timer := 55.0
var autosave_timer := 30.0
var night_spawn_cd := 14.0
var boss_defeated := false
var hitstop_active := false

func _ready() -> void:
	y_sort_enabled = true

	sfx = AudioSFX.new()
	add_child(sfx)

	terrain = WorldTerrain.new()
	add_child(terrain)
	terrain.build_terrain()

	props = WorldProps.new()
	add_child(props)
	props.build_world_props(terrain, sfx)
	props.loot_collected.connect(_on_loot_collected)
	props.request_hitstop.connect(_on_hitstop)

	hero = PlayerController.new()
	hero.sfx = sfx
	hero.position = Vector2(845, 775)
	hero.controls_locked = true
	hero.action_swing.connect(_on_hero_swing)
	hero.place_requested.connect(_on_place_requested)
	hero.interact_requested.connect(_on_interact)
	hero.player_died.connect(_on_player_died)
	hero.inventory_changed.connect(func():
		if ui != null:
			ui.refresh_inventory()
	)
	hero.stats_changed.connect(func():
		if ui != null:
			ui.refresh_stats()
	)
	hero.toast_requested.connect(func(a, e, c):
		if ui != null:
			ui.show_toast(a, e, c)
	)
	add_child(hero)
	hero.give_starter_kit()

	_spawn_initial_ecosystem()
	_spawn_ambient_birds()
	_build_atmosphere()

	ui = UIManager.new()
	ui.hero_ref = hero
	ui.props_ref = props
	ui.terrain_ref = terrain
	ui.creatures_ref = creatures
	ui.start_new_game.connect(_on_start_new_game)
	ui.continue_saved_game.connect(_on_continue_game)
	ui.craft_requested.connect(_on_craft_requested)
	ui.slot_clicked.connect(_on_slot_clicked)
	ui.save_requested.connect(_save_now)
	ui.respawn_requested.connect(_on_respawn)
	ui.toggle_mute_requested.connect(func():
		sfx.muted = not sfx.muted
		ui.show_toast("تم كتم الصوت" if sfx.muted else "تم تشغيل الصوت", "Audio Muted" if sfx.muted else "Audio On")
	)
	ui.return_to_title_requested.connect(func():
		hero.controls_locked = true
		ui.show_title(true)
	)
	add_child(ui)
	ui.refresh_all()

	if DisplayServer.get_name() == "headless":
		print("AETHERLOOM_FULL_2D_OK=true")
		get_tree().quit(0)
	else:
		for arg in OS.get_cmdline_user_args():
			if arg.begins_with("--snapshot-final="):
				_capture_final_snapshots(arg.trim_prefix("--snapshot-final="))
				break

func _build_atmosphere() -> void:
	canvas_mod = CanvasModulate.new()
	canvas_mod.color = Color("#FFF9EA")
	add_child(canvas_mod)

	sunbeams = Node2D.new()
	sunbeams.z_index = 28
	for i in range(5):
		var poly := Polygon2D.new()
		var sx := 360.0 + float(i) * 420.0
		poly.polygon = PackedVector2Array([
			Vector2(sx, 0), Vector2(sx + 130, 0),
			Vector2(sx - 180, float(WorldTerrain.WORLD_H)),
			Vector2(sx - 310, float(WorldTerrain.WORLD_H)),
		])
		poly.color = Color(1.0, 0.95, 0.74, 0.065)
		sunbeams.add_child(poly)
	add_child(sunbeams)

	# Glowing Night Fireflies floating around the clearing
	fireflies = CPUParticles2D.new()
	fireflies.position = Vector2(960, 760)
	fireflies.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	fireflies.emission_rect_extents = Vector2(720, 460)
	fireflies.amount = 42
	fireflies.lifetime = 3.2
	fireflies.direction = Vector2(0, -1)
	fireflies.spread = 180.0
	fireflies.initial_velocity_min = 8.0
	fireflies.initial_velocity_max = 22.0
	fireflies.scale_amount_min = 2.5
	fireflies.scale_amount_max = 4.5
	fireflies.color = Color("#BEF264")
	fireflies.emitting = false
	fireflies.z_index = 29
	add_child(fireflies)

	# Screen-space rain layer
	var rain_layer := CanvasLayer.new()
	rain_layer.layer = 5
	add_child(rain_layer)
	rain_particles = CPUParticles2D.new()
	rain_particles.position = Vector2(640, -20)
	rain_particles.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	rain_particles.emission_rect_extents = Vector2(760, 10)
	rain_particles.amount = 155
	rain_particles.lifetime = 1.3
	rain_particles.direction = Vector2(-0.22, 1.0)
	rain_particles.spread = 4.0
	rain_particles.initial_velocity_min = 430.0
	rain_particles.initial_velocity_max = 580.0
	rain_particles.scale_amount_min = 1.5
	rain_particles.scale_amount_max = 2.6
	rain_particles.color = Color(0.68, 0.87, 1.0, 0.52)
	rain_particles.emitting = false
	rain_layer.add_child(rain_particles)

func _spawn_initial_ecosystem() -> void:
	for c in creatures:
		if is_instance_valid(c):
			c.queue_free()
	creatures.clear()

	# Peaceful Wildlife across Meadow & Forest
	_spawn_creature("deer", Vector2(1065, 675))
	_spawn_creature("deer", Vector2(540, 740))
	_spawn_creature("fox", Vector2(885, 625))
	_spawn_creature("fox", Vector2(1310, 860))
	_spawn_creature("sheep", Vector2(705, 860))
	_spawn_creature("sheep", Vector2(765, 890))
	_spawn_creature("sheep", Vector2(650, 895))
	_spawn_creature("rabbit", Vector2(960, 855))
	_spawn_creature("rabbit", Vector2(1140, 780))
	_spawn_creature("rabbit", Vector2(580, 590))
	_spawn_creature("boar", Vector2(450, 960))
	_spawn_creature("boar", Vector2(1350, 1060))

	# Hostile Threats (Wolves, Night/Ruin Goblins, Crystal Golems, Ancient Wraith Boss!)
	_spawn_creature("wolf", Vector2(1295, 760))
	_spawn_creature("wolf", Vector2(390, 540))
	_spawn_creature("wolf", Vector2(1190, 1180))
	_spawn_creature("goblin", Vector2(1740, 680))
	_spawn_creature("goblin", Vector2(520, 1220))
	_spawn_creature("golem", Vector2(1080, 265))
	_spawn_creature("golem", Vector2(1390, 320))
	if not boss_defeated:
		_spawn_creature("wraith_boss", props.boss_arena_pos)

func _spawn_creature(sp: String, pos: Vector2) -> CreatureAI:
	var pr := DifficultyConfig.get_preset(difficulty_id)
	var cr := CreatureAI.new()
	cr.species = sp
	cr.home_pos = pos
	cr.position = pos
	cr.hero_ref = hero
	cr.props_ref = props
	cr.sfx = sfx
	cr.diff_hp = float(pr["enemy_hp"])
	cr.diff_dmg = float(pr["enemy_dmg"])
	cr.diff_aggro = float(pr["aggro_range"])
	cr.died.connect(_on_creature_died)
	if sp == "wraith_boss":
		cr.boss_hp_changed.connect(func(cur, mx, vis): ui.update_boss_bar(cur, mx, vis))
	add_child(cr)
	creatures.append(cr)
	return cr

func _spawn_ambient_birds() -> void:
	for i in range(5):
		var b := Polygon2D.new()
		b.polygon = PackedVector2Array([Vector2(-7, 2), Vector2(0, -3), Vector2(7, 2), Vector2(0, 0)])
		b.color = Color("#FEF3C7") if i % 2 == 0 else Color("#93C5FD")
		b.position = Vector2(randf_range(400, 1800), randf_range(300, 1200))
		b.z_index = 26
		add_child(b)
		birds.append({"node": b, "vel": Vector2(randf_range(45, 80), randf_range(-18, 18)), "phase": randf() * TAU})

func _apply_difficulty(diff_id: String) -> void:
	difficulty_id = diff_id
	var pr := DifficultyConfig.get_preset(diff_id)
	hero.hunger_mult = float(pr["hunger_rate"])
	props.harvest_bonus = int(pr["harvest_bonus"])
	ui.selected_diff = diff_id
	ui.refresh_stats()

func _on_start_new_game(diff_id: String) -> void:
	day_count = 1
	day_time = 0.28
	is_rain = false
	boss_defeated = false
	hero.position = Vector2(845, 775)
	hero.hp = 100.0
	hero.max_hp = 100.0
	hero.stamina = 100.0
	hero.hunger = 100.0
	hero.level = 1
	hero.xp = 0
	hero.armor_id = ""
	hero.give_starter_kit()
	_apply_difficulty(diff_id)
	_spawn_initial_ecosystem()
	hero.controls_locked = false
	ui.creatures_ref = creatures
	ui.refresh_all()
	ui.show_toast("مرحباً بك في نسج العوالم! قطّع الأشجار وابنِ ملجأك قبل الليل.", "Welcome to Aetherloom! Gather wood and prepare for night.", Color("#4ADE80"))

func _on_continue_game() -> void:
	var data := SaveManager.load_game()
	if data.is_empty():
		_on_start_new_game("normal")
		return
	day_count = int(data.get("day", 1))
	day_time = float(data.get("day_time", 0.28))
	boss_defeated = bool(data.get("boss_defeated", false))
	_apply_difficulty(String(data.get("difficulty", "normal")))
	hero.position = Vector2(float(data.get("px", 845)), float(data.get("py", 775)))
	hero.hp = float(data.get("hp", 100.0))
	hero.max_hp = float(data.get("max_hp", 100.0))
	hero.hunger = float(data.get("hunger", 100.0))
	hero.level = int(data.get("level", 1))
	hero.xp = int(data.get("xp", 0))
	hero.armor_id = String(data.get("armor_id", ""))
	if data.has("slots") and data["slots"] is Array:
		for i in range(mini(PlayerController.INV_SIZE, data["slots"].size())):
			hero.slots[i] = data["slots"][i] if data["slots"][i] is Dictionary else {}
	if data.has("placed") and data["placed"] is Array:
		for rec in data["placed"]:
			if rec is Dictionary:
				props.place_structure(String(rec.get("kind", "")), Vector2(float(rec.get("x", 0)), float(rec.get("y", 0))), true)
	_spawn_initial_ecosystem()
	hero.controls_locked = false
	ui.creatures_ref = creatures
	ui.refresh_all()
	ui.show_toast("تم تحميل عالمك بنجاح!", "Saved world loaded!", Color("#38BDF8"))

func _save_now() -> void:
	var payload := {
		"difficulty": difficulty_id,
		"day": day_count,
		"day_time": day_time,
		"boss_defeated": boss_defeated,
		"px": hero.position.x,
		"py": hero.position.y,
		"hp": hero.hp,
		"max_hp": hero.max_hp,
		"hunger": hero.hunger,
		"level": hero.level,
		"xp": hero.xp,
		"armor_id": hero.armor_id,
		"slots": hero.slots,
		"placed": props.placed_records,
	}
	if SaveManager.save_game(payload):
		ui.show_toast("تم حفظ التقدم بنجاح!", "Progress Saved!", Color("#4ADE80"))

func _on_hero_swing(origin: Vector2, dir: Vector2, stats: Dictionary) -> void:
	var hit_enemy := false
	for i in range(creatures.size() - 1, -1, -1):
		var cr := creatures[i]
		if not is_instance_valid(cr):
			creatures.remove_at(i)
			continue
		var to_cr := cr.global_position - origin
		if to_cr.length() < 92.0 and (to_cr.normalized().dot(dir.normalized()) > -0.15 or to_cr.length() < 36.0):
			var dmg: int = int(stats["dmg"])
			cr.take_hit(dmg, origin)
			_spawn_floating_text(cr.global_position + Vector2(0, -48), "-%d" % dmg, Color("#FDE047"))
			hit_enemy = true
	if hit_enemy:
		_on_hitstop(0.05, 5.5)
	else:
		props.hit_harvestable(origin, dir, int(stats["chop"]), int(stats["mine"]))

func _on_creature_died(sp: String, pos: Vector2, xp_reward: int, drops_arr: Array) -> void:
	hero.gain_xp(xp_reward)
	for pair in drops_arr:
		props.spawn_drop(pos, String(pair[0]), int(pair[1]))
	if sp == "wraith_boss":
		boss_defeated = true
		ui.show_toast("انتصار أسطوري! هزمت شبح الأثير وحصلت على جوهر الأثير!", "Victory! Ancient Wraith defeated!", Color("#38BDF8"))
		_save_now()

func _on_loot_collected(item_id: String, qty: int, pos: Vector2) -> void:
	hero.add_item(item_id, qty)
	_spawn_floating_text(pos + Vector2(0, -44), "+%d %s" % [qty, GameData.get_item_name(item_id, ui.arabic)], Color("#86EFAC"))

func _on_place_requested(place_kind: String, target_pos: Vector2, slot_idx: int) -> void:
	if props.place_structure(place_kind, target_pos, true):
		hero.consume_slot(slot_idx, 1)
	else:
		ui.show_toast("لا يمكن البناء فوق الماء!", "Cannot build on water!", Color("#F87171"))

func _on_interact() -> void:
	if props.hero_in_cottage:
		day_count += 1
		day_time = 0.25
		hero.heal_and_rest()
		_save_now()
		ui.show_toast("صباح اليوم %d! استعدت كامل صحتك ونشاطك." % day_count, "Good morning Day %d! Full HP restored." % day_count, Color("#FDE68A"))
	elif props.is_near_campfire(hero.global_position):
		ui.toggle_crafting()

func _on_craft_requested(recipe_idx: int) -> void:
	if recipe_idx < 0 or recipe_idx >= GameData.RECIPES.size():
		return
	var r: Dictionary = GameData.RECIPES[recipe_idx]
	if hero.craft_recipe(r, props.is_near_campfire(hero.global_position)):
		ui.show_toast("صنعت: %s" % r["ar"], "Crafted: %s" % r["en"], Color("#34D399"))
		ui.refresh_all()

func _on_slot_clicked(idx: int) -> void:
	if not hero.use_item_in_slot(idx):
		if idx >= 9 and not hero.slots[idx].is_empty():
			var tmp = hero.slots[hero.selected_slot]
			hero.slots[hero.selected_slot] = hero.slots[idx]
			hero.slots[idx] = tmp
			hero.inventory_changed.emit()

func _on_player_died() -> void:
	hero.controls_locked = true
	ui.show_death()

func _on_respawn() -> void:
	hero.position = props.cottage_pos + Vector2(0, 68)
	hero.heal_and_rest()
	hero.controls_locked = false

func _on_hitstop(duration: float, shake: float) -> void:
	hero.add_shake(shake)
	if hitstop_active:
		return
	hitstop_active = true
	Engine.time_scale = 0.10
	await get_tree().create_timer(duration, true, false, true).timeout
	Engine.time_scale = 1.0
	hitstop_active = false

func _spawn_floating_text(pos: Vector2, txt: String, col: Color) -> void:
	var l := Label.new()
	l.text = txt
	l.position = pos - Vector2(40, 0)
	l.add_theme_font_size_override("font_size", 14)
	l.add_theme_color_override("font_color", col)
	l.add_theme_color_override("font_outline_color", Color("#090E0C"))
	l.add_theme_constant_override("outline_size", 3)
	l.z_index = 40
	var unsh := CanvasItemMaterial.new()
	unsh.light_mode = CanvasItemMaterial.LIGHT_MODE_UNSHADED
	l.material = unsh
	add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "position:y", pos.y - 36.0, 0.75)
	tw.parallel().tween_property(l, "modulate:a", 0.0, 0.75)
	tw.tween_callback(l.queue_free)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.keycode == KEY_I or k.keycode == KEY_TAB:
			ui.toggle_inventory()
			hero.controls_locked = ui.is_any_modal_open()
		elif k.keycode == KEY_C:
			ui.toggle_crafting()
			hero.controls_locked = ui.is_any_modal_open()
		elif k.keycode == KEY_ESCAPE:
			ui.toggle_pause()
			hero.controls_locked = ui.is_any_modal_open()
		elif k.keycode == KEY_F5 and not ui.title_root.visible:
			_save_now()
		elif k.keycode == KEY_N and not ui.is_any_modal_open():
			day_time = 0.92 if day_time < 0.72 else 0.30
			ui.show_toast("تبديل الوقت: %s" % ("الليل" if day_time >= 0.78 else "النهار"), "Time switched", Color("#93C5FD"))
		elif k.keycode == KEY_R and not ui.is_any_modal_open():
			is_rain = not is_rain
			ui.show_toast("الطقس: %s" % ("ممطر" if is_rain else "صافٍ"), "Weather toggled", Color("#7DD3FC"))

func _process(delta: float) -> void:
	var active_play := not ui.is_any_modal_open()
	hero.controls_locked = not active_play

	# Day / Sunset / Night progression (~3.5 min per full day)
	if active_play:
		day_time += delta / 210.0
		if day_time >= 1.0:
			day_time -= 1.0
			day_count += 1
		weather_timer -= delta
		if weather_timer <= 0.0:
			weather_timer = randf_range(50.0, 95.0)
			is_rain = randf() < 0.30
		autosave_timer -= delta
		if autosave_timer <= 0.0:
			autosave_timer = 45.0
			_save_now()

	var night_factor := 0.0
	var phase_ar := "نهار"
	var phase_en := "Day"
	var pr := DifficultyConfig.get_preset(difficulty_id)
	var night_col: Color = pr["night_color"]
	var target_mod := Color("#FFF9EA")

	if day_time < 0.20 or day_time >= 0.82:
		night_factor = 1.0
		phase_ar = "ليل"
		phase_en = "Night"
		target_mod = night_col
	elif day_time < 0.27:
		night_factor = 1.0 - (day_time - 0.20) / 0.07
		phase_ar = "فجر"
		phase_en = "Dawn"
		target_mod = night_col.lerp(Color("#FFD9B3"), 1.0 - night_factor)
	elif day_time >= 0.72:
		night_factor = (day_time - 0.72) / 0.10
		phase_ar = "غروب"
		phase_en = "Sunset"
		target_mod = Color("#FDBA74").lerp(night_col, night_factor)
	elif is_rain:
		target_mod = Color("#B8C8D6")

	canvas_mod.color = canvas_mod.color.lerp(target_mod, clampf(delta * 4.0, 0.0, 1.0))
	sunbeams.visible = night_factor < 0.25 and not is_rain
	fireflies.emitting = night_factor > 0.55 and not is_rain
	rain_particles.emitting = is_rain

	var is_night_now := night_factor > 0.55
	hero.set_night_factor(night_factor)
	props.update_props(delta, hero.global_position, night_factor)

	for cr in creatures:
		if is_instance_valid(cr):
			cr.is_night = is_night_now
			cr.is_rain = is_rain

	# Ambient fluttering birds
	for bd in birds:
		var nd: Polygon2D = bd["node"]
		bd["phase"] += delta * 9.0
		nd.position += bd["vel"] * delta
		nd.scale.y = 0.55 + absf(sin(bd["phase"])) * 0.75
		if nd.position.x > float(WorldTerrain.WORLD_W) + 40.0:
			nd.position.x = -40.0
			nd.position.y = randf_range(220.0, 1300.0)

	ui.update_hud_tick(delta, day_count, phase_ar, phase_en, "ممطر" if is_rain else "صافٍ", "Rain" if is_rain else "Clear")

func _capture_final_snapshots(out_dir: String) -> void:
	for i in range(6):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("final_01_title_screen.png"))

	# Start live game in Normal survival mode
	ui.show_title(false)
	_on_start_new_game("normal")
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("final_02_day_meadow.png"))

	# Chop a nearby tree + open Crafting UI to prove icons & chopping particles!
	hero.position = Vector2(610, 865)
	props.hit_harvestable(hero.position, Vector2.RIGHT, 2, 1)
	ui.toggle_crafting()
	for i in range(8):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("final_03_chop_and_craft.png"))

	# Night lighting near Campfire + Torches + Cottage!
	ui.toggle_crafting()
	hero.position = Vector2(880, 775)
	props.place_structure("torch", Vector2(780, 795), false)
	day_time = 0.92
	for i in range(25):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("final_04_night_campfire.png"))

	# Ancient Ruins Boss Arena at Night!
	hero.position = props.boss_arena_pos + Vector2(-120, 40)
	for i in range(18):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("final_05_boss_ruins.png"))

	print("FINAL_2D_SNAPSHOTS_SAVED=true")
	get_tree().quit(0)
