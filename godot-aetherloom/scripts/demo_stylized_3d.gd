class_name DemoStylized3D
extends Node3D

var world: World3DShared
var hero: CharacterBody3D
var hero_visual: Node3D
var hero_leg_l: Node3D
var hero_leg_r: Node3D
var hero_arm_l: Node3D
var hero_arm_r: Node3D
var hero_cape: MeshInstance3D
var slash_arc: MeshInstance3D
var cam_rig: Node3D
var cam: Camera3D

var cam_zoom := 1.0
var cam_yaw := 0.0
var hero_facing := Vector3(1, 0, 0)
var hero_is_sprinting := false
var walk_phase := 0.0
var attack_timer := 0.0
var dodge_timer := 0.0
var dodge_cd := 0.0
var dodge_dir := Vector3.RIGHT
var place_stone := false

var animals: Array[Dictionary] = []

func _m(col: Color, rough: float = 0.85, metal: float = 0.0, emit: Color = Color.BLACK, emit_e: float = 0.0) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.roughness = rough
	mat.metallic = metal
	if emit_e > 0.0:
		mat.emission_enabled = true
		mat.emission = emit
		mat.emission_energy_multiplier = emit_e
	return mat

func _part_box(parent: Node3D, sz: Vector3, pos: Vector3, mat: Material, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	parent.add_child(mi)
	return mi

func _part_sph(parent: Node3D, r: float, pos: Vector3, mat: Material, scl: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = r
	sm.height = r * 2.0
	sm.radial_segments = 10
	sm.rings = 6
	mi.mesh = sm
	mi.material_override = mat
	mi.position = pos
	mi.scale = scl
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	parent.add_child(mi)
	return mi

func _ready() -> void:
	world = World3DShared.new()
	add_child(world)
	_build_3d_hero()
	_build_camera()
	_spawn_3d_animal("deer", Vector3(2.2, 0.0, 0.8))
	_spawn_3d_animal("wolf", Vector3(6.4, 0.0, 3.9))
	_spawn_3d_animal("fox", Vector3(-0.2, 0.0, -2.0))
	_spawn_3d_animal("sheep", Vector3(-5.8, 0.0, 5.2))
	_spawn_3d_animal("sheep", Vector3(-4.2, 0.0, 6.2))

func _build_3d_hero() -> void:
	hero = CharacterBody3D.new()
	hero.position = Vector3(-3.2, 0.05, 3.6)
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.42
	cap.height = 1.5
	col.shape = cap
	col.position = Vector3(0, 0.78, 0)
	hero.add_child(col)

	hero_visual = Node3D.new()
	hero.add_child(hero_visual)

	var steel := _m(Color("#94A3B8"), 0.35, 0.65)
	var steel_dark := _m(Color("#475569"), 0.45, 0.55)
	var tunic := _m(Color("#1E4E3D"), 0.88)
	var cape_m := _m(Color("#1D4ED8"), 0.90)
	var skin := _m(Color("#F1C29B"), 0.75)
	var hair := _m(Color("#C98A42"), 0.80)
	var leather := _m(Color("#5C3720"), 0.90)
	var blade := _m(Color("#E2E8F0"), 0.20, 0.85)
	var gold := _m(Color("#F59E0B"), 0.30, 0.75)

	# Articulated Legs
	hero_leg_l = Node3D.new()
	hero_leg_l.position = Vector3(-0.16, 0.56, 0)
	_part_box(hero_leg_l, Vector3(0.20, 0.56, 0.22), Vector3(0, -0.28, 0), steel_dark)
	_part_box(hero_leg_l, Vector3(0.22, 0.16, 0.28), Vector3(0, -0.50, 0.04), leather)
	hero_visual.add_child(hero_leg_l)

	hero_leg_r = Node3D.new()
	hero_leg_r.position = Vector3(0.16, 0.56, 0)
	_part_box(hero_leg_r, Vector3(0.20, 0.56, 0.22), Vector3(0, -0.28, 0), steel_dark)
	_part_box(hero_leg_r, Vector3(0.22, 0.16, 0.28), Vector3(0, -0.50, 0.04), leather)
	hero_visual.add_child(hero_leg_r)

	# Torso Armor + Belt + Flowing Cape
	_part_box(hero_visual, Vector3(0.56, 0.64, 0.34), Vector3(0, 0.88, 0), steel)
	_part_box(hero_visual, Vector3(0.58, 0.12, 0.36), Vector3(0, 0.60, 0), leather)
	_part_box(hero_visual, Vector3(0.14, 0.14, 0.38), Vector3(0, 0.60, 0.01), gold)
	_part_box(hero_visual, Vector3(0.46, 0.22, 0.36), Vector3(0, 0.48, 0), tunic)
	hero_cape = _part_box(hero_visual, Vector3(0.54, 0.78, 0.08), Vector3(0, 0.82, -0.22), cape_m, Vector3(12, 0, 0))

	# Head + Golden Hair
	_part_sph(hero_visual, 0.24, Vector3(0, 1.44, 0.02), skin, Vector3(0.95, 1.0, 0.95))
	_part_sph(hero_visual, 0.25, Vector3(0, 1.52, -0.04), hair, Vector3(1.04, 0.92, 1.08))
	_part_box(hero_visual, Vector3(0.48, 0.34, 0.18), Vector3(0, 1.32, -0.16), hair)

	# Left Arm + Shield
	hero_arm_l = Node3D.new()
	hero_arm_l.position = Vector3(-0.38, 1.12, 0)
	_part_sph(hero_arm_l, 0.16, Vector3(0, 0.04, 0), steel)
	_part_box(hero_arm_l, Vector3(0.18, 0.50, 0.18), Vector3(0, -0.24, 0.04), steel_dark)
	_part_box(hero_arm_l, Vector3(0.08, 0.56, 0.44), Vector3(-0.14, -0.28, 0.14), leather)
	_part_box(hero_arm_l, Vector3(0.10, 0.22, 0.22), Vector3(-0.15, -0.28, 0.14), gold)
	hero_visual.add_child(hero_arm_l)

	# Right Arm + 3D Broadsword
	hero_arm_r = Node3D.new()
	hero_arm_r.position = Vector3(0.38, 1.12, 0)
	_part_sph(hero_arm_r, 0.16, Vector3(0, 0.04, 0), steel)
	_part_box(hero_arm_r, Vector3(0.18, 0.50, 0.18), Vector3(0, -0.24, 0.04), steel_dark)
	_part_box(hero_arm_r, Vector3(0.08, 0.08, 0.26), Vector3(0.02, -0.44, 0.16), leather)
	_part_box(hero_arm_r, Vector3(0.28, 0.08, 0.08), Vector3(0.02, -0.44, 0.30), gold)
	_part_box(hero_arm_r, Vector3(0.06, 0.12, 0.92), Vector3(0.02, -0.44, 0.78), blade)
	hero_visual.add_child(hero_arm_r)

	slash_arc = MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.9
	tm.outer_radius = 1.4
	slash_arc.mesh = tm
	slash_arc.material_override = _m(Color("#BAE6FD"), 0.2, 0.0, Color("#38BDF8"), 2.8)
	slash_arc.position = Vector3(0, 0.85, 0.3)
	slash_arc.scale = Vector3(1.0, 0.14, 1.0)
	slash_arc.visible = false
	hero_visual.add_child(slash_arc)
	add_child(hero)

func _build_camera() -> void:
	cam_rig = Node3D.new()
	cam_rig.position = hero.position
	add_child(cam_rig)

	cam = Camera3D.new()
	cam.fov = 38.0
	cam.position = Vector3(0.0, 13.5, 16.0)
	cam.look_at_from_position(cam.position, Vector3(0, 0.8, 0), Vector3.UP)
	cam_rig.add_child(cam)
	cam.current = true

func _spawn_3d_animal(sp: String, pos: Vector3) -> void:
	var body := CharacterBody3D.new()
	body.position = pos
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.42
	cap.height = 1.1
	col.shape = cap
	col.position = Vector3(0, 0.55, 0)
	body.add_child(col)

	var vis := Node3D.new()
	body.add_child(vis)
	var legs: Array[Node3D] = []
	var head_pivot := Node3D.new()

	var st := "graze"
	if sp == "deer":
		var fur := _m(Color("#9A653A"), 0.88)
		var belly := _m(Color("#D8C1A0"), 0.92)
		var antler_m := _m(Color("#E5D5BA"), 0.85)
		var hoof := _m(Color("#2D2118"), 0.92)
		_part_sph(vis, 0.36, Vector3(0, 0.84, 0), fur, Vector3(0.95, 0.88, 1.65))
		_part_sph(vis, 0.24, Vector3(0, 0.72, 0), belly, Vector3(0.9, 0.7, 1.4))
		head_pivot.position = Vector3(0, 0.98, 0.48)
		vis.add_child(head_pivot)
		_part_box(head_pivot, Vector3(0.20, 0.52, 0.22), Vector3(0, 0.24, 0.12), fur, Vector3(18, 0, 0))
		_part_box(head_pivot, Vector3(0.24, 0.22, 0.38), Vector3(0, 0.52, 0.28), fur)
		_part_box(head_pivot, Vector3(0.06, 0.36, 0.06), Vector3(-0.14, 0.76, 0.16), antler_m, Vector3(-12, 0, 22))
		_part_box(head_pivot, Vector3(0.06, 0.36, 0.06), Vector3(0.14, 0.76, 0.16), antler_m, Vector3(-12, 0, -22))
		_part_box(head_pivot, Vector3(0.05, 0.22, 0.05), Vector3(-0.22, 0.86, 0.22), antler_m, Vector3(18, 0, 35))
		_part_box(head_pivot, Vector3(0.05, 0.22, 0.05), Vector3(0.22, 0.86, 0.22), antler_m, Vector3(18, 0, -35))
		for lp in [Vector3(-0.18, 0.62, 0.36), Vector3(0.18, 0.62, 0.36), Vector3(-0.18, 0.62, -0.36), Vector3(0.18, 0.62, -0.36)]:
			var l := Node3D.new()
			l.position = lp
			_part_box(l, Vector3(0.10, 0.62, 0.10), Vector3(0, -0.31, 0), fur)
			_part_box(l, Vector3(0.11, 0.10, 0.12), Vector3(0, -0.58, 0), hoof)
			vis.add_child(l)
			legs.append(l)
	elif sp == "wolf":
		st = "patrol"
		var coat := _m(Color("#6F7A82"), 0.90)
		var dark := _m(Color("#3F4850"), 0.92)
		var light := _m(Color("#B8C1C7"), 0.90)
		var eye := _m(Color("#FACC15"), 0.2, 0.0, Color("#F59E0B"), 1.6)
		_part_box(vis, Vector3(0.44, 0.42, 0.98), Vector3(0, 0.64, 0), coat)
		_part_box(vis, Vector3(0.36, 0.18, 0.82), Vector3(0, 0.84, -0.04), dark)
		_part_box(vis, Vector3(0.18, 0.18, 0.56), Vector3(0, 0.68, -0.68), dark, Vector3(-22, 0, 0))
		head_pivot.position = Vector3(0, 0.74, 0.48)
		vis.add_child(head_pivot)
		_part_box(head_pivot, Vector3(0.36, 0.32, 0.36), Vector3(0, 0.06, 0.16), coat)
		_part_box(head_pivot, Vector3(0.20, 0.16, 0.28), Vector3(0, -0.02, 0.38), light)
		_part_box(head_pivot, Vector3(0.09, 0.16, 0.08), Vector3(-0.12, 0.26, 0.12), dark)
		_part_box(head_pivot, Vector3(0.09, 0.16, 0.08), Vector3(0.12, 0.26, 0.12), dark)
		_part_box(head_pivot, Vector3(0.06, 0.05, 0.04), Vector3(-0.10, 0.08, 0.34), eye)
		_part_box(head_pivot, Vector3(0.06, 0.05, 0.04), Vector3(0.10, 0.08, 0.34), eye)
		for lp in [Vector3(-0.16, 0.46, 0.34), Vector3(0.16, 0.46, 0.34), Vector3(-0.16, 0.46, -0.34), Vector3(0.16, 0.46, -0.34)]:
			var l := Node3D.new()
			l.position = lp
			_part_box(l, Vector3(0.12, 0.46, 0.12), Vector3(0, -0.23, 0), coat)
			vis.add_child(l)
			legs.append(l)
	elif sp == "fox":
		st = "rest"
		var orange := _m(Color("#D96426"), 0.88)
		var white := _m(Color("#F8FAFC"), 0.92)
		var ear_tip := _m(Color("#261B15"), 0.92)
		_part_sph(vis, 0.26, Vector3(0, 0.42, 0), orange, Vector3(0.95, 0.85, 1.5))
		_part_sph(vis, 0.18, Vector3(0, 0.44, -0.48), orange, Vector3(0.8, 0.8, 1.6))
		_part_sph(vis, 0.12, Vector3(0, 0.45, -0.74), white)
		head_pivot.position = Vector3(0, 0.50, 0.32)
		vis.add_child(head_pivot)
		_part_box(head_pivot, Vector3(0.28, 0.24, 0.26), Vector3(0, 0.06, 0.10), orange)
		_part_box(head_pivot, Vector3(0.14, 0.12, 0.22), Vector3(0, 0.0, 0.28), white)
		_part_box(head_pivot, Vector3(0.08, 0.16, 0.06), Vector3(-0.10, 0.22, 0.08), ear_tip)
		_part_box(head_pivot, Vector3(0.08, 0.16, 0.06), Vector3(0.10, 0.22, 0.08), ear_tip)
		for lp in [Vector3(-0.12, 0.28, 0.22), Vector3(0.12, 0.28, 0.22), Vector3(-0.12, 0.28, -0.22), Vector3(0.12, 0.28, -0.22)]:
			var l := Node3D.new()
			l.position = lp
			_part_box(l, Vector3(0.09, 0.28, 0.09), Vector3(0, -0.14, 0), ear_tip)
			vis.add_child(l)
			legs.append(l)
	else:
		var wool := _m(Color("#F3EFE2"), 0.96)
		var face := _m(Color("#362F2B"), 0.90)
		_part_sph(vis, 0.42, Vector3(0, 0.58, 0), wool, Vector3(1.05, 0.92, 1.25))
		_part_sph(vis, 0.28, Vector3(-0.22, 0.62, 0.15), wool)
		_part_sph(vis, 0.28, Vector3(0.22, 0.62, -0.14), wool)
		head_pivot.position = Vector3(0, 0.62, 0.46)
		vis.add_child(head_pivot)
		_part_box(head_pivot, Vector3(0.26, 0.24, 0.30), Vector3(0, 0.0, 0.12), face)
		_part_sph(head_pivot, 0.16, Vector3(0, 0.14, 0.06), wool)
		for lp in [Vector3(-0.16, 0.34, 0.22), Vector3(0.16, 0.34, 0.22), Vector3(-0.16, 0.34, -0.22), Vector3(0.16, 0.34, -0.22)]:
			var l := Node3D.new()
			l.position = lp
			_part_box(l, Vector3(0.10, 0.34, 0.10), Vector3(0, -0.17, 0), face)
			vis.add_child(l)
			legs.append(l)

	var lbl := Label3D.new()
	lbl.position = Vector3(0, 1.85, 0)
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
		"species": sp, "body": body, "vis": vis, "legs": legs, "head": head_pivot, "lbl": lbl,
		"home": pos, "goal": pos, "state": st, "timer": 2.2, "phase": randf() * TAU, "knock": Vector3.ZERO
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
		elif mb.button_index == MOUSE_BUTTON_RIGHT:
			_place_block()
	elif event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.keycode == KEY_F:
			_trigger_slash()
		elif k.keycode == KEY_B:
			_place_block()
		elif k.keycode == KEY_SPACE and dodge_cd <= 0.0:
			dodge_timer = 0.24
			dodge_cd = 0.65
			dodge_dir = hero_facing
		elif k.keycode == KEY_N:
			toggle_night()
		elif k.keycode == KEY_R:
			toggle_rain()

func _place_block() -> void:
	var target := hero.global_position + hero_facing * 2.0
	world.place_voxel_block(target, place_stone)
	place_stone = not place_stone

func _trigger_slash() -> void:
	if attack_timer > 0.0:
		return
	attack_timer = 0.26
	slash_arc.visible = true
	world.hit_nearby_breakable(hero.global_position + hero_facing * 1.2, 2.8)
	for a in animals:
		if a["species"] == "wolf" and a["body"].global_position.distance_to(hero.global_position) < 3.2:
			a["knock"] = (a["body"].global_position - hero.global_position).normalized() * 8.0
			a["state"] = "snarl"
			a["timer"] = 0.7

func _physics_process(delta: float) -> void:
	if Input.is_key_pressed(KEY_Q):
		cam_yaw += 1.35 * delta
	if Input.is_key_pressed(KEY_E):
		cam_yaw -= 1.35 * delta

	var raw := Vector2(
		Input.get_axis("move_left", "move_right"),
		Input.get_axis("move_up", "move_down")
	)
	if raw.length() > 1.0:
		raw = raw.normalized()
	var move_dir := Basis(Vector3.UP, cam_yaw) * Vector3(raw.x, 0.0, raw.y)
	if move_dir.length() > 0.05:
		hero_facing = move_dir.normalized()

	dodge_cd = maxf(0.0, dodge_cd - delta)
	hero_is_sprinting = Input.is_action_pressed("sprint") and move_dir.length() > 0.1

	if dodge_timer > 0.0:
		dodge_timer -= delta
		hero.velocity = dodge_dir * 11.5
		hero_visual.rotation.x = lerpf(hero_visual.rotation.x, 0.55, 0.35)
	elif attack_timer > 0.0:
		attack_timer -= delta
		hero.velocity = move_dir * 2.6
		hero_arm_r.rotation.x = -1.6 + (1.0 - attack_timer / 0.26) * 2.5
		hero_arm_r.rotation.y = lerpf(-0.9, 1.1, 1.0 - attack_timer / 0.26)
		slash_arc.rotation.y += 14.0 * delta
		if attack_timer <= 0.0:
			slash_arc.visible = false
			hero_arm_r.rotation = Vector3.ZERO
	else:
		hero_visual.rotation.x = lerpf(hero_visual.rotation.x, 0.0, clampf(delta * 12.0, 0.0, 1.0))
		var spd := 7.6 if hero_is_sprinting else 4.9
		hero.velocity = move_dir * spd

	if not hero.is_on_floor():
		hero.velocity.y -= 18.0 * delta
	hero.move_and_slide()
	hero.position.x = clampf(hero.position.x, -16.0, 19.0)
	hero.position.z = clampf(hero.position.z, -12.0, 12.0)

	# Smooth 3D facing rotation + articulated limb swing
	var target_angle := atan2(hero_facing.x, hero_facing.z)
	hero_visual.rotation.y = lerp_angle(hero_visual.rotation.y, target_angle, clampf(delta * 14.0, 0.0, 1.0))
	var hspd := Vector2(hero.velocity.x, hero.velocity.z).length()
	if hspd > 0.25:
		walk_phase += delta * (14.0 if hero_is_sprinting else 9.5)
		var sw := sin(walk_phase) * 0.65
		hero_leg_l.rotation.x = sw
		hero_leg_r.rotation.x = -sw
		hero_arm_l.rotation.x = -sw * 0.55
		if attack_timer <= 0.0:
			hero_arm_r.rotation.x = sw * 0.55
		hero_cape.rotation.x = deg_to_rad(22.0 + absf(sw) * 18.0)
	else:
		hero_leg_l.rotation.x = lerpf(hero_leg_l.rotation.x, 0.0, 0.2)
		hero_leg_r.rotation.x = lerpf(hero_leg_r.rotation.x, 0.0, 0.2)
		hero_arm_l.rotation.x = lerpf(hero_arm_l.rotation.x, 0.0, 0.2)
		if attack_timer <= 0.0:
			hero_arm_r.rotation.x = lerpf(hero_arm_r.rotation.x, 0.0, 0.2)
		hero_cape.rotation.x = deg_to_rad(12.0 + sin(float(Time.get_ticks_msec()) * 0.003) * 3.0)

	cam_rig.position = cam_rig.position.lerp(hero.position, clampf(delta * 7.0, 0.0, 1.0))
	cam_rig.rotation.y = cam_yaw
	cam.position = Vector3(0.0, 13.5 * cam_zoom, 16.0 * cam_zoom)
	cam.look_at(cam_rig.position + Vector3(0, 0.8, 0), Vector3.UP)

	_update_3d_wildlife(delta)
	world.update_world(delta, hero.global_position)

func _update_3d_wildlife(delta: float) -> void:
	for a in animals:
		var b: CharacterBody3D = a["body"]
		var vis: Node3D = a["vis"]
		var head: Node3D = a["head"]
		var legs: Array = a["legs"]
		var lbl: Label3D = a["lbl"]
		var sp: String = a["species"]
		a["timer"] -= delta

		var hdist := b.global_position.distance_to(hero.global_position)
		var desired := Vector3.ZERO
		var head_pitch := 0.0
		if sp == "deer":
			var threat := (hero_is_sprinting and hdist < 5.2) or hdist < 2.6
			if threat and a["state"] != "flee" and a["state"] != "alert":
				a["state"] = "alert"
				a["timer"] = 0.45
			if a["state"] == "alert":
				head_pitch = -0.22
				lbl.text = "Alert!"
				if a["timer"] <= 0.0:
					a["state"] = "flee"
					a["timer"] = 2.0
			elif a["state"] == "flee":
				desired = (b.global_position - hero.global_position).normalized() * 6.8
				lbl.text = "Fleeing"
				if a["timer"] <= 0.0 and hdist > 5.8:
					a["state"] = "graze"
					a["timer"] = 3.0
			elif a["state"] == "walk":
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.6 or a["timer"] <= 0.0:
					a["state"] = "graze"
					a["timer"] = 3.2
				else:
					desired = to_g.normalized() * 2.1
				lbl.text = "Roaming"
			else:
				head_pitch = 0.72
				lbl.text = "Grazing"
				if a["timer"] <= 0.0:
					a["state"] = "walk"
					a["goal"] = a["home"] + Vector3(randf_range(-3.0, 3.0), 0, randf_range(-2.2, 2.2))
					a["timer"] = 3.0
		elif sp == "wolf":
			var near_fire := b.global_position.distance_to(world.campfire_pos) < 4.5
			if world.is_night and near_fire:
				desired = (b.global_position - world.campfire_pos).normalized() * 4.4
				lbl.text = "Fears Fire!"
			elif a["state"] == "snarl":
				lbl.text = "Wounded"
				if a["timer"] <= 0.0:
					a["state"] = "patrol"
			elif hdist < 5.4 and not (world.is_night and hero.global_position.distance_to(world.campfire_pos) < 4.0):
				var to_h := hero.global_position - b.global_position
				to_h.y = 0.0
				desired = to_h.normalized() * 2.8
				head_pitch = 0.25
				lbl.text = "Stalking"
			else:
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.7 or a["timer"] <= 0.0:
					a["goal"] = a["home"] + Vector3(randf_range(-2.6, 2.2), 0, randf_range(-2.6, 2.6))
					a["timer"] = 3.4
				else:
					desired = to_g.normalized() * 2.2
				lbl.text = "Patrol"
		elif sp == "fox":
			if hdist < 2.6:
				desired = (b.global_position - hero.global_position).normalized() * 5.8
				lbl.text = "Darting"
			elif a["state"] == "trot":
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.6 or a["timer"] <= 0.0:
					a["state"] = "rest"
					a["timer"] = 3.5
				else:
					desired = to_g.normalized() * 2.6
				lbl.text = "Trotting"
			else:
				head_pitch = 0.35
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
				lbl.text = "Sheltering"
			elif a["state"] == "walk":
				var to_g: Vector3 = a["goal"] - b.global_position
				to_g.y = 0.0
				if to_g.length() < 0.5 or a["timer"] <= 0.0:
					a["state"] = "graze"
					a["timer"] = 3.2
				else:
					desired = to_g.normalized() * 1.5
				lbl.text = "Wandering"
			else:
				head_pitch = 0.52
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

		# Articulated 4-leg stride + head grazing pitch
		var spd := Vector2(desired.x, desired.z).length()
		head.rotation.x = lerpf(head.rotation.x, head_pitch, clampf(delta * 6.0, 0.0, 1.0))
		if spd > 0.25:
			vis.rotation.y = lerp_angle(vis.rotation.y, atan2(desired.x, desired.z), clampf(delta * 10.0, 0.0, 1.0))
			a["phase"] += delta * (4.0 + spd * 2.4)
			var s := sin(a["phase"]) * 0.55
			if legs.size() == 4:
				legs[0].rotation.x = s
				legs[3].rotation.x = s
				legs[1].rotation.x = -s
				legs[2].rotation.x = -s
		else:
			for l in legs:
				l.rotation.x = lerpf(l.rotation.x, 0.0, 0.18)
