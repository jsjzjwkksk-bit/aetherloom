class_name PlayerController
extends CharacterBody2D

signal action_swing(origin: Vector2, dir: Vector2, stats: Dictionary)
signal place_requested(place_kind: String, target_pos: Vector2, slot_idx: int)
signal interact_requested()
signal stats_changed()
signal inventory_changed()
signal player_died()
signal toast_requested(msg_ar: String, msg_en: String, col: Color)

const WALK_SPEED := 195.0
const SPRINT_SPEED := 298.0
const DODGE_SPEED := 460.0
const INV_SIZE := 27

var sfx: AudioSFX = null
var sprite: AnimatedSprite2D
var tool_spr: Sprite2D
var slash_vfx: Polygon2D
var dust_particles: CPUParticles2D
var lantern_light: PointLight2D
var cam: Camera2D

var facing := Vector2.RIGHT
var is_sprinting := false
var attack_timer := 0.0
var dodge_timer := 0.0
var dodge_cd := 0.0
var dodge_dir := Vector2.RIGHT
var invuln_timer := 0.0
var step_timer := 0.0
var shake_trauma := 0.0
var controls_locked := false

# Survival & RPG Stats
var hp := 100.0
var max_hp := 100.0
var stamina := 100.0
var max_stamina := 100.0
var hunger := 100.0
var max_hunger := 100.0
var hunger_mult := 1.0
var xp := 0
var level := 1
var armor_id := ""
var selected_slot := 0
var slots: Array = []

func _ready() -> void:
	motion_mode = CharacterBody2D.MOTION_MODE_FLOATING
	_init_empty_inventory()

	var col := CollisionShape2D.new()
	var sh := CircleShape2D.new()
	sh.radius = 12.0
	col.shape = sh
	add_child(col)

	var shadow := Sprite2D.new()
	shadow.texture = PixelArtFactory.create_shadow_ellipse(18, 7, 0.34)
	shadow.position = Vector2(0, 5)
	add_child(shadow)

	dust_particles = CPUParticles2D.new()
	dust_particles.position = Vector2(0, 4)
	dust_particles.amount = 14
	dust_particles.lifetime = 0.42
	dust_particles.direction = Vector2(0, -1)
	dust_particles.spread = 80.0
	dust_particles.initial_velocity_min = 12.0
	dust_particles.initial_velocity_max = 36.0
	dust_particles.scale_amount_min = 2.5
	dust_particles.scale_amount_max = 5.0
	dust_particles.color = Color(0.86, 0.80, 0.66, 0.52)
	dust_particles.emitting = false
	add_child(dust_particles)

	sprite = AnimatedSprite2D.new()
	sprite.position = Vector2(0, -24)
	sprite.scale = Vector2(0.84, 0.84)
	sprite.sprite_frames = AtlasLoader.build_creature_frames("base", 0, {
		"idle": {"cols": [0], "fps": 4.0},
		"walk": {"cols": [1, 2], "fps": 8.0},
		"sprint": {"cols": [1, 2], "fps": 13.0},
		"slash": {"cols": [3], "fps": 10.0, "loop": false},
		"dodge": {"cols": [4], "fps": 10.0, "loop": false},
	})
	sprite.play("idle")
	add_child(sprite)

	# Held tool/weapon visual overlay during swings
	tool_spr = Sprite2D.new()
	tool_spr.scale = Vector2(0.55, 0.55)
	tool_spr.position = Vector2(18, -22)
	tool_spr.visible = false
	add_child(tool_spr)

	# Crescent swing VFX
	slash_vfx = Polygon2D.new()
	slash_vfx.polygon = PackedVector2Array([
		Vector2(14, -30), Vector2(40, -18), Vector2(52, 0),
		Vector2(40, 18), Vector2(14, 30), Vector2(26, 12),
		Vector2(34, 0), Vector2(26, -12)
	])
	slash_vfx.color = Color(0.96, 0.98, 1.0, 0.85)
	slash_vfx.position = Vector2(0, -18)
	slash_vfx.visible = false
	add_child(slash_vfx)

	# Personal warm lantern aura (scales smoothly at night!)
	lantern_light = PointLight2D.new()
	lantern_light.texture = PixelArtFactory.create_radial_light(195)
	lantern_light.color = Color("#FDE68A")
	lantern_light.energy = 0.0
	lantern_light.position = Vector2(0, -16)
	add_child(lantern_light)

	# Locked straight Top-Down 2.5D Orthographic Camera2D
	cam = Camera2D.new()
	cam.zoom = Vector2(1.22, 1.22)
	cam.position_smoothing_enabled = true
	cam.position_smoothing_speed = 8.0
	cam.limit_left = 0
	cam.limit_top = 0
	cam.limit_right = WorldTerrain.WORLD_W
	cam.limit_bottom = WorldTerrain.WORLD_H
	add_child(cam)
	cam.make_current()

func _init_empty_inventory() -> void:
	slots.clear()
	for i in range(INV_SIZE):
		slots.append({})

func give_starter_kit() -> void:
	_init_empty_inventory()
	add_item("iron_sword", 1)
	add_item("wood_axe", 1)
	add_item("iron_pick", 1)
	add_item("berries", 6)
	add_item("bread", 2)
	add_item("torch", 4)
	add_item("wood_wall", 4)
	selected_slot = 0
	inventory_changed.emit()

func add_item(id: String, qty: int) -> bool:
	if not GameData.ITEMS.has(id) or qty <= 0:
		return false
	var max_stk: int = int(GameData.ITEMS[id].get("stack", 99))
	var rem := qty
	for i in range(INV_SIZE):
		if slots[i].get("id", "") == id and int(slots[i].get("qty", 0)) < max_stk:
			var add_n := mini(rem, max_stk - int(slots[i]["qty"]))
			slots[i]["qty"] = int(slots[i]["qty"]) + add_n
			rem -= add_n
			if rem <= 0:
				inventory_changed.emit()
				return true
	for i in range(INV_SIZE):
		if slots[i].is_empty():
			var add_n := mini(rem, max_stk)
			slots[i] = {"id": id, "qty": add_n}
			rem -= add_n
			if rem <= 0:
				inventory_changed.emit()
				return true
	inventory_changed.emit()
	return rem < qty

func count_item(id: String) -> int:
	var total := 0
	for s in slots:
		if s.get("id", "") == id:
			total += int(s.get("qty", 0))
	return total

func consume_item(id: String, qty: int) -> bool:
	if count_item(id) < qty:
		return false
	var rem := qty
	for i in range(INV_SIZE):
		if slots[i].get("id", "") == id:
			var take := mini(rem, int(slots[i]["qty"]))
			slots[i]["qty"] = int(slots[i]["qty"]) - take
			if int(slots[i]["qty"]) <= 0:
				slots[i] = {}
			rem -= take
			if rem <= 0:
				break
	inventory_changed.emit()
	return true

func consume_slot(idx: int, qty: int = 1) -> void:
	if idx < 0 or idx >= INV_SIZE or slots[idx].is_empty():
		return
	slots[idx]["qty"] = int(slots[idx]["qty"]) - qty
	if int(slots[idx]["qty"]) <= 0:
		slots[idx] = {}
	inventory_changed.emit()

func can_craft(recipe: Dictionary, near_fire: bool) -> bool:
	if String(recipe.get("station", "hand")) == "fire" and not near_fire:
		return false
	var need: Dictionary = recipe["need"]
	for k in need.keys():
		if count_item(String(k)) < int(need[k]):
			return false
	return true

func craft_recipe(recipe: Dictionary, near_fire: bool) -> bool:
	if not can_craft(recipe, near_fire):
		return false
	var need: Dictionary = recipe["need"]
	for k in need.keys():
		consume_item(String(k), int(need[k]))
	var out_id: String = recipe["out"]
	add_item(out_id, int(recipe["qty"]))
	if GameData.ITEMS[out_id].get("cat", "") == "armor":
		equip_armor(out_id)
	gain_xp(12)
	if sfx:
		sfx.play("craft")
	return true

func equip_armor(id: String) -> void:
	if GameData.ITEMS.has(id) and GameData.ITEMS[id].get("cat", "") == "armor":
		armor_id = id
		stats_changed.emit()

func get_defense() -> int:
	if armor_id != "" and GameData.ITEMS.has(armor_id):
		return int(GameData.ITEMS[armor_id].get("def", 0))
	return 0

func get_equipped_stats() -> Dictionary:
	var s: Dictionary = slots[selected_slot] if selected_slot < INV_SIZE else {}
	var id: String = s.get("id", "")
	if id != "" and GameData.ITEMS.has(id):
		var it: Dictionary = GameData.ITEMS[id]
		return {
			"id": id,
			"dmg": int(it.get("dmg", 12)) + (level - 1) * 2,
			"chop": int(it.get("chop", 1)),
			"mine": int(it.get("mine", 1)),
			"cat": String(it.get("cat", "mat")),
		}
	return {"id": "", "dmg": 12 + (level - 1) * 2, "chop": 1, "mine": 1, "cat": "hand"}

func gain_xp(amount: int) -> void:
	xp += amount
	var req := level * 60
	while xp >= req:
		xp -= req
		level += 1
		max_hp += 15.0
		hp = minf(max_hp, hp + 35.0)
		req = level * 60
		if sfx:
			sfx.play("level_up")
		toast_requested.emit("ارتفع مستواك إلى المستوى %d!" % level, "Level Up! Reached Lv.%d!" % level, Color("#FDE047"))
	stats_changed.emit()

func take_damage(raw_dmg: float, from_pos: Vector2) -> void:
	if invuln_timer > 0.0 or dodge_timer > 0.0:
		return
	var mitigated := maxf(3.0, raw_dmg - float(get_defense()) * 0.55)
	hp = maxf(0.0, hp - mitigated)
	invuln_timer = 0.65
	add_shake(7.5)
	velocity = (global_position - from_pos).normalized() * 240.0
	if sfx:
		sfx.play("hurt")
	stats_changed.emit()
	if hp <= 0.0:
		player_died.emit()

func heal_and_rest() -> void:
	hp = max_hp
	stamina = max_stamina
	hunger = maxf(hunger, 75.0)
	stats_changed.emit()

func add_shake(amount: float) -> void:
	shake_trauma = minf(14.0, shake_trauma + amount)

func use_item_in_slot(idx: int) -> bool:
	if idx < 0 or idx >= INV_SIZE or slots[idx].is_empty():
		return false
	var id: String = slots[idx]["id"]
	var it: Dictionary = GameData.ITEMS[id]
	var cat: String = it.get("cat", "")
	if cat == "food" or cat == "potion":
		hp = minf(max_hp, hp + float(it.get("heal", 0.0)))
		hunger = minf(max_hunger, hunger + float(it.get("hunger", 0.0)))
		stamina = minf(max_stamina, stamina + float(it.get("stamina", 0.0)))
		consume_slot(idx, 1)
		if sfx:
			sfx.play("eat")
		toast_requested.emit("تناولت: %s" % it["ar"], "Used: %s" % it["en"], Color("#4ADE80"))
		stats_changed.emit()
		return true
	if cat == "armor":
		equip_armor(id)
		toast_requested.emit("ارتديت: %s" % it["ar"], "Equipped: %s" % it["en"], Color("#60A5FA"))
		return true
	if cat == "place":
		var target := global_position + facing.normalized() * 44.0
		place_requested.emit(String(it["place_kind"]), target, idx)
		return true
	return false

func _unhandled_input(event: InputEvent) -> void:
	if controls_locked:
		return
	if event is InputEventMouseButton and event.pressed:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_WHEEL_UP:
			cam.zoom = (cam.zoom + Vector2(0.12, 0.12)).clamp(Vector2(0.85, 0.85), Vector2(1.9, 1.9))
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			cam.zoom = (cam.zoom - Vector2(0.12, 0.12)).clamp(Vector2(0.85, 0.85), Vector2(1.9, 1.9))
		elif mb.button_index == MOUSE_BUTTON_LEFT:
			var mdir := (get_global_mouse_position() - global_position).normalized()
			if mdir.length() > 0.1:
				facing = mdir
			_trigger_swing()
		elif mb.button_index == MOUSE_BUTTON_RIGHT:
			use_item_in_slot(selected_slot)
	elif event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.keycode >= KEY_1 and k.keycode <= KEY_9:
			selected_slot = k.keycode - KEY_1
			inventory_changed.emit()
		elif k.keycode == KEY_F:
			_trigger_swing()
		elif k.keycode == KEY_Q or k.keycode == KEY_B:
			use_item_in_slot(selected_slot)
		elif k.keycode == KEY_E:
			interact_requested.emit()
		elif k.keycode == KEY_SPACE and dodge_cd <= 0.0 and stamina >= 18.0:
			stamina -= 18.0
			dodge_timer = 0.22
			dodge_cd = 0.65
			dodge_dir = facing.normalized()
			if sfx:
				sfx.play("dodge")
			stats_changed.emit()

func _trigger_swing() -> void:
	if attack_timer > 0.0 or stamina < 6.0:
		return
	var st := get_equipped_stats()
	if st["cat"] == "food" or st["cat"] == "potion" or st["cat"] == "place":
		use_item_in_slot(selected_slot)
		return
	stamina = maxf(0.0, stamina - 6.0)
	attack_timer = 0.24
	slash_vfx.visible = true
	slash_vfx.rotation = facing.angle()
	slash_vfx.color = Color("#38BDF8") if st["id"] == "aether_blade" or st["id"] == "crystal_tool" else Color(0.98, 0.96, 0.86, 0.82)
	if st["id"] != "":
		tool_spr.texture = GameData.get_item_icon(st["id"])
		tool_spr.visible = true
		tool_spr.position = facing.normalized() * 22.0 + Vector2(0, -20)
		tool_spr.rotation = facing.angle() + 0.6
	if sfx:
		sfx.play("slash")
	action_swing.emit(global_position, facing, st)
	stats_changed.emit()

func set_night_factor(nf: float) -> void:
	var has_torch: bool = count_item("torch") > 0 or String(slots[selected_slot].get("id", "")) == "torch"
	lantern_light.energy = lerpf(0.0, 1.15 if has_torch else 0.72, nf)

func _physics_process(delta: float) -> void:
	if controls_locked:
		velocity = Vector2.ZERO
		sprite.play("idle")
		return

	# Hunger & stamina survival ticks
	hunger = maxf(0.0, hunger - delta * 0.42 * hunger_mult)
	if hunger <= 0.0:
		hp = maxf(1.0, hp - delta * 1.4)
	elif hunger >= 75.0 and hp < max_hp:
		hp = minf(max_hp, hp + delta * 1.2)

	dodge_cd = maxf(0.0, dodge_cd - delta)
	invuln_timer = maxf(0.0, invuln_timer - delta)
	if invuln_timer > 0.0:
		sprite.modulate = Color(2.0, 0.75, 0.75, 1.0) if int(invuln_timer * 20.0) % 2 == 0 else Color.WHITE
	else:
		sprite.modulate = Color.WHITE

	var dir := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if dir.length() > 0.08:
		facing = dir.normalized()
		sprite.flip_h = facing.x < -0.05

	var want_sprint := Input.is_action_pressed("sprint") and dir.length() > 0.1 and stamina > 4.0
	is_sprinting = want_sprint
	if is_sprinting:
		stamina = maxf(0.0, stamina - delta * 22.0)
	else:
		stamina = minf(max_stamina, stamina + delta * (18.0 if hunger > 25.0 else 9.0))

	if dodge_timer > 0.0:
		dodge_timer -= delta
		velocity = dodge_dir * DODGE_SPEED
		sprite.play("dodge")
		dust_particles.emitting = true
	elif attack_timer > 0.0:
		attack_timer -= delta
		velocity = dir * (WALK_SPEED * 0.48)
		sprite.play("slash")
		tool_spr.rotation += delta * 11.0
		if attack_timer <= 0.0:
			slash_vfx.visible = false
			tool_spr.visible = false
	else:
		velocity = dir * (SPRINT_SPEED if is_sprinting else WALK_SPEED)
		if dir.length() > 0.1:
			sprite.play("sprint" if is_sprinting else "walk")
			dust_particles.emitting = is_sprinting
			step_timer -= delta
			if step_timer <= 0.0:
				step_timer = 0.24 if is_sprinting else 0.36
				if sfx:
					sfx.play("step", -10.0, 0.14)
		else:
			sprite.play("idle")
			dust_particles.emitting = false

	move_and_slide()
	position.x = clampf(position.x, 36.0, float(WorldTerrain.WORLD_W) - 36.0)
	position.y = clampf(position.y, 36.0, float(WorldTerrain.WORLD_H) - 36.0)

	# Camera trauma shake decay
	if shake_trauma > 0.0:
		shake_trauma = maxf(0.0, shake_trauma - delta * 24.0)
		cam.offset = Vector2(randf_range(-shake_trauma, shake_trauma), randf_range(-shake_trauma, shake_trauma))
	else:
		cam.offset = Vector2.ZERO
