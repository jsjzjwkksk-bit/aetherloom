class_name DemoHD2D3D
extends Node3D

var world: World3DShared
var hero: CharacterBody3D
var hero_spr: AnimatedSprite3D
var slash_arc: MeshInstance3D
var cam_rig: Node3D
var cam: Camera3D

var cam_zoom := 1.0
var cam_yaw := 0.0
var hero_facing := Vector3(1, 0, 0)
var hero_is_sprinting := false
var attack_timer := 0.0
var dodge_timer := 0.0
var dodge_cd := 0.0
var dodge_dir := Vector3.RIGHT
var harvested_count := 0

var animals: Array[Dictionary] = []

func _ready() -> void:
	world = World3DShared.new()
	add_child(world)
	_build_hero()
	_build_camera()
	_spawn_animal("deer", Vector3(2.2, 0.0, 0.8))
	_spawn_animal("wolf", Vector3(6.4, 0.0, 3.9))
	_spawn_animal("fox", Vector3(-0.2, 0.0, -2.0))
	_spawn_animal("sheep", Vector3(-5.8, 0.0, 5.2))
	_spawn_animal("sheep", Vector3(-4.2, 0.0, 6.2))

func _build_hero() -> void:
	hero = CharacterBody3D.new()
	hero.position = Vector3(-3.2, 0.05, 3.6)
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.42
	cap.height = 1.4
	col.shape = cap
	col.position = Vector3(0, 0.72, 0)
	hero.add_child(col)

	hero_spr = AnimatedSprite3D.new()
	hero_spr.pixel_size = 0.025
	hero_spr.offset = Vector2(0, 34)
	hero_spr.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	hero_spr.shaded = true
	hero_spr.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS
	hero_spr.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	hero_spr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	hero_spr.sprite_frames = SpriteAtlas5x5.build_frames(0, {
		"idle": {"cols": [0], "fps": 4.0},
		"walk": {"cols": [1, 2], "fps": 8.0},
		"sprint": {"cols": [1, 2], "fps": 13.0},
		"slash": {"cols": [3], "fps": 10.0, "loop": false},
		"dodge": {"cols": [4], "fps": 10.0, "loop": false},
	})
	hero_spr.play("idle")
	hero.add_child(hero_spr)

	slash_arc = MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.85
	tm.outer_radius = 1.35
	slash_arc.mesh = tm
	var sm := StandardMaterial3D.new()
	sm.albedo_color = Color(0.95, 0.98, 1.0, 0.85)
	sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm.emission_enabled = true
	sm.emission = Color("#7DD3FC")
	sm.emission_energy_multiplier = 2.6
	slash_arc.material_override = sm
	slash_arc.position = Vector3(0, 0.9, 0)
	slash_arc.scale = Vector3(1.0, 0.16, 1.0)
	slash_arc.visible = false
	hero.add_child(slash_arc)
	add_child(hero)

func _build_camera() -> void:
	cam_rig = Node3D.new()
	cam_rig.position = hero.position
	add_child(cam_rig)

	cam = Camera3D.new()
	cam.fov = 34.0
	cam.position = Vector3(0.0, 14.5, 17.0)
	cam.look_at_from_position(cam.position, Vector3(0, 0.8, 0), Vector3.UP)
	cam_rig.add_child(cam)
	cam.current = true

func _spawn_animal(sp: String, pos: Vector3) -> void:
	var body := CharacterBody3D.new()
	body.position = pos
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.38
	cap.height = 1.0
	col.shape = cap
	col.position = Vector3(0, 0.55, 0)
	body.add_child(col)

	var spr := AnimatedSprite3D.new()
	spr.offset = Vector2(0, 32)
	spr.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	spr.shaded = true
	spr.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS
	spr.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	spr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

	var st := "graze"
	if sp == "deer":
		spr.pixel_size = 0.024
		spr.sprite_frames = SpriteAtlas5x5.build_frames(1, {
			"alert": {"cols": [0], "fps": 4.0},
			"graze": {"cols": [1], "fps": 4.0},
			"walk": {"cols": [2, 0], "fps": 5.5},
			"flee": {"cols": [3, 4, 2], "fps": 11.0},
		})
	elif sp == "wolf":
		st = "patrol"
		spr.pixel_size = 0.024
		spr.sprite_frames = SpriteAtlas5x5.build_frames(2, {
			"patrol": {"cols": [0, 1], "fps": 6.0},
			"stalk": {"cols": [1, 2], "fps": 4.5},
			"telegraph": {"cols": [2], "fps": 5.0},
			"lunge": {"cols": [3], "fps": 8.0},
			"snarl": {"cols": [4], "fps": 5.0},
		})
	elif sp == "fox":
		st = "rest"
		spr.pixel_size = 0.021
		spr.sprite_frames = SpriteAtlas5x5.build_frames(3, {
			"rest": {"cols": [0], "fps": 3.0},
			"sit": {"cols": [1], "fps": 4.0},
			"sniff": {"cols": [2], "fps": 4.0},
			"trot": {"cols": [3, 2], "fps": 7.5},
			"dart": {"cols": [4, 3], "fps": 12.0},
		})
	else:
		spr.pixel_size = 0.022
		spr.sprite_frames = SpriteAtlas5x5.build_frames(4, {
			"graze": {"cols": [0], "fps": 3.5},
			"idle": {"cols": [1], "fps": 3.5},
			"walk": {"cols": [2, 3], "fps": 6.0},
			"rest": {"cols": [4], "fps": 3.0},
		})
	spr.play(st)
	body.add_child(spr)

	var lbl := Label3D.new()
	lbl.position = Vector3(0, 1.95, 0)
	lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lbl.no_depth_test = true
	lbl.shaded = false
	lbl.font_size = 24
	lbl.outline_size = 6
	lbl.modulate = Color("#FEF3C7")
	lbl.outline_modulate = Color("#0D1410")
	body.add_child(lbl)

	add_child(body)
	animals.append({
		"species": sp, "body": body, "spr": spr, "lbl": lbl,
		"home": pos, "goal": pos, "state": st, "timer": 2.2,
		"hp": 80, "flash": 0.0, "knock": Vector3.ZERO
	})

func toggle_night() -> void:
	world.is_night = not world.is_night
	world.apply_atmosphere()

func toggle_rain() -> void:
	world.is_rain = not world.is_rain
	world.apply_atmosphere()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_WHEEL_UP:
			cam_zoom = clampf(cam_zoom - 0.1, 0.65, 1.55)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			cam_zoom = clampf(cam_zoom + 0.1, 0.65, 1.55)
		elif mb.button_index == MOUSE_BUTTON_LEFT:
			_trigger_slash()
	elif event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.keycode == KEY_F:
			_trigger_slash()
		elif k.keycode == KEY_SPACE and dodge_cd <= 0.0:
			dodge_timer = 0.24
			dodge_cd = 0.65
			dodge_dir = hero_facing
		elif k.keycode == KEY_N:
			toggle_night()
		elif k.keycode == KEY_R:
			toggle_rain()

func _trigger_slash() -> void:
	if attack_timer > 0.0:
		return
	attack_timer = 0.24
	slash_arc.visible = true
	var res := world.hit_nearby_breakable(hero.global_position + hero_facing * 1.1, 2.7)
	if res.ends_with("_broken"):
		harvested_count += 1
	for a in animals:
		if a["species"] == "wolf" and a["body"].global_position.distance_to(hero.global_position) < 3.2:
			a["flash"] = 0.16
			a["knock"] = (a["body"].global_position - hero.global_position).normalized() * 8.0
			a["state"] = "snarl"
			a["timer"] = 0.7

func _physics_process(delta: float) -> void:
	if Input.is_key_pressed(KEY_Q):
		cam_yaw += 1.25 * delta
	if Input.is_key_pressed(KEY_E):
		cam_yaw -= 1.25 * delta

	var raw := Vector2(
		Input.get_axis("move_left", "move_right"),
		Input.get_axis("move_up", "move_down")
	)
	if raw.length() > 1.0:
		raw = raw.normalized()
	var basis_rot := Basis(Vector3.UP, cam_yaw)
	var move_dir := basis_rot * Vector3(raw.x, 0.0, raw.y)
	if move_dir.length() > 0.05:
		hero_facing = move_dir.normalized()

	dodge_cd = maxf(0.0, dodge_cd - delta)
	hero_is_sprinting = Input.is_action_pressed("sprint") and move_dir.length() > 0.1

	if dodge_timer > 0.0:
		dodge_timer -= delta
		hero.velocity = dodge_dir * 11.5
		hero_spr.play("dodge")
	elif attack_timer > 0.0:
		attack_timer -= delta
		hero.velocity = move_dir * 2.5
		hero_spr.play("slash")
		slash_arc.rotation.y += 14.0 * delta
		if attack_timer <= 0.0:
			slash_arc.visible = false
	else:
		var spd := 7.6 if hero_is_sprinting else 4.9
		hero.velocity = move_dir * spd
		if move_dir.length() > 0.1:
			hero_spr.play("sprint" if hero_is_sprinting else "walk")
		else:
			hero_spr.play("idle")

	if not hero.is_on_floor():
		hero.velocity.y -= 18.0 * delta
	hero.move_and_slide()
	hero.position.x = clampf(hero.position.x, -16.0, 19.0)
	hero.position.z = clampf(hero.position.z, -12.0, 12.0)

	# Flip sprite horizontally relative to camera right axis
	var screen_dx := hero_facing.dot(cam_rig.global_transform.basis.x)
	if absf(screen_dx) > 0.12:
		hero_spr.flip_h = screen_dx < 0.0

	cam_rig.position = cam_rig.position.lerp(hero.position, clampf(delta * 7.0, 0.0, 1.0))
	cam_rig.rotation.y = cam_yaw
	cam.position = Vector3(0.0, 14.5 * cam_zoom, 17.0 * cam_zoom)
	cam.look_at(cam_rig.position + Vector3(0, 0.8, 0), Vector3.UP)

	_update_wildlife(delta)
	world.update_world(delta, hero.global_position)

func _update_wildlife(delta: float) -> void:
	for a in animals:
		var b: CharacterBody3D = a["body"]
		var spr: AnimatedSprite3D = a["spr"]
		var lbl: Label3D = a["lbl"]
		var sp: String = a["species"]
		a["timer"] -= delta
		if a["flash"] > 0.0:
			a["flash"] -= delta
			spr.modulate = Color(2.5, 2.5, 2.5, 1.0)
		else:
			spr.modulate = Color.WHITE

		var hdist := b.global_position.distance_to(hero.global_position)
		var desired := Vector3.ZERO
		if sp == "deer":
			var threat := (hero_is_sprinting and hdist < 5.2) or hdist < 2.6
			if threat and a["state"] != "flee" and a["state"] != "alert":
				a["state"] = "alert"
				a["timer"] = 0.45
			if a["state"] == "alert":
				spr.play("alert")
				lbl.text = "Alert!"
				if a["timer"] <= 0.0:
					a["state"] = "flee"
					a["timer"] = 2.0
			elif a["state"] == "flee":
				desired = (b.global_position - hero.global_position).normalized() * 6.8
				spr.play("flee")
				lbl.text = "Fleeing"
				if a["timer"] <= 0.0 and hdist > 5.8:
					a["state"] = "graze"
					a["timer"] = 3.0
			elif a["state"] == "walk":
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.6 or a["timer"] <= 0.0:
					a["state"] = "graze"
					a["timer"] = randf_range(2.5, 4.5)
				else:
					desired = to_g.normalized() * 2.1
				spr.play("walk")
				lbl.text = "Roaming"
			else:
				spr.play("graze")
				lbl.text = "Grazing"
				if a["timer"] <= 0.0:
					a["state"] = "walk"
					a["goal"] = a["home"] + Vector3(randf_range(-3.0, 3.0), 0, randf_range(-2.2, 2.2))
					a["timer"] = 3.0
		elif sp == "wolf":
			var near_fire := b.global_position.distance_to(world.campfire_pos) < 4.5
			if world.is_night and near_fire:
				desired = (b.global_position - world.campfire_pos).normalized() * 4.4
				spr.play("snarl")
				lbl.text = "Fears Fire!"
			elif a["state"] == "snarl":
				spr.play("snarl")
				lbl.text = "Wounded"
				if a["timer"] <= 0.0:
					a["state"] = "patrol"
			elif hdist < 5.4 and not (world.is_night and hero.global_position.distance_to(world.campfire_pos) < 4.0):
				var to_h := (hero.global_position - b.global_position)
				to_h.y = 0.0
				desired = to_h.normalized() * 2.8
				spr.play("stalk")
				lbl.text = "Stalking"
			else:
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.7 or a["timer"] <= 0.0:
					a["goal"] = a["home"] + Vector3(randf_range(-2.6, 2.2), 0, randf_range(-2.6, 2.6))
					a["timer"] = 3.4
				else:
					desired = to_g.normalized() * 2.2
				spr.play("patrol")
				lbl.text = "Patrol"
		elif sp == "fox":
			if hdist < 2.6:
				desired = (b.global_position - hero.global_position).normalized() * 5.8
				spr.play("dart")
				lbl.text = "Darting"
			elif a["state"] == "trot":
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.6 or a["timer"] <= 0.0:
					a["state"] = "rest"
					a["timer"] = 3.5
				else:
					desired = to_g.normalized() * 2.6
				spr.play("trot")
				lbl.text = "Trotting"
			else:
				spr.play("rest")
				lbl.text = "Sleeping"
				if a["timer"] <= 0.0:
					a["state"] = "trot"
					a["goal"] = a["home"] + Vector3(randf_range(-2.5, 2.5), 0, randf_range(-2.0, 2.0))
					a["timer"] = 2.6
		else:
			if world.is_night or world.is_rain:
				var to_sh := world.shelter_pos - b.global_position
				to_sh.y = 0.0
				if to_sh.length() > 1.3:
					desired = to_sh.normalized() * 2.2
					spr.play("walk")
				else:
					spr.play("rest")
				lbl.text = "Sheltering"
			elif a["state"] == "walk":
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.5 or a["timer"] <= 0.0:
					a["state"] = "graze"
					a["timer"] = 3.2
				else:
					desired = to_g.normalized() * 1.5
				spr.play("walk")
				lbl.text = "Wandering"
			else:
				spr.play("graze")
				lbl.text = "Grazing"
				if a["timer"] <= 0.0:
					a["state"] = "walk"
					a["goal"] = a["home"] + Vector3(randf_range(-2.2, 2.2), 0, randf_range(-1.8, 1.8))
					a["timer"] = 2.8

		desired.y = 0.0
		b.velocity = desired + a["knock"]
		if not b.is_on_floor():
			b.velocity.y -= 18.0 * delta
		a["knock"] = a["knock"].lerp(Vector3.ZERO, clampf(delta * 10.0, 0.0, 1.0))
		b.move_and_slide()
		if desired.length() > 0.25:
			var sdx := desired.normalized().dot(cam_rig.global_transform.basis.x)
			if absf(sdx) > 0.12:
				spr.flip_h = sdx < 0.0
