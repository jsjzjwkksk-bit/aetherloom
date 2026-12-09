class_name CreatureAI
extends CharacterBody2D

signal died(species: String, pos: Vector2, xp_reward: int, drops: Array)
signal boss_hp_changed(current_hp: int, max_hp: int, visible_bar: bool)

@export var species := "deer"
@export var home_pos := Vector2(900, 700)

var hero_ref: PlayerController = null
var props_ref: WorldProps = null
var sfx: AudioSFX = null

var is_night := false
var is_rain := false
var diff_hp := 1.0
var diff_dmg := 1.0
var diff_aggro := 1.0

var state := "idle"
var timer := 2.0
var goal := Vector2.ZERO
var hp := 50
var max_hp := 50
var is_hostile := false
var is_provoked := false
var attack_cd := 0.0
var flash_timer := 0.0
var knock_vel := Vector2.ZERO
var lunge_dir := Vector2.RIGHT

var sprite: AnimatedSprite2D
var hp_bg: ColorRect
var hp_fill: ColorRect
var telegraph_ring: Polygon2D
var boss_light: PointLight2D

func _ready() -> void:
	motion_mode = CharacterBody2D.MOTION_MODE_FLOATING
	goal = home_pos

	var col := CollisionShape2D.new()
	var sh := CircleShape2D.new()
	sh.radius = 22.0 if (species == "golem" or species == "wraith_boss") else 13.0
	col.shape = sh
	add_child(col)

	var shadow := Sprite2D.new()
	var sw := 28 if (species == "golem" or species == "wraith_boss") else (12 if species == "rabbit" else 18)
	shadow.texture = PixelArtFactory.create_shadow_ellipse(sw, maxi(5, int(sw * 0.34)), 0.32)
	shadow.position = Vector2(0, 5)
	add_child(shadow)

	# Ground telegraph warning ring for heavy Golem Slam & Wraith Boss Shockwave!
	telegraph_ring = Polygon2D.new()
	var pts := PackedVector2Array()
	var rad := 105.0 if species == "wraith_boss" else 76.0
	for i in range(20):
		var a := float(i) * TAU / 20.0
		pts.append(Vector2(cos(a) * rad, sin(a) * rad * 0.65))
	telegraph_ring.polygon = pts
	telegraph_ring.color = Color(0.22, 0.74, 0.97, 0.28) if species == "wraith_boss" else Color(0.98, 0.45, 0.16, 0.28)
	telegraph_ring.visible = false
	telegraph_ring.z_index = -1
	add_child(telegraph_ring)

	sprite = AnimatedSprite2D.new()
	_configure_species()
	add_child(sprite)

	# Subtle crisp health bar (hidden when full HP)
	hp_bg = ColorRect.new()
	hp_bg.size = Vector2(46, 5)
	hp_bg.position = Vector2(-23, -72 if (species == "golem" or species == "wraith_boss") else -54)
	hp_bg.color = Color(0.08, 0.09, 0.11, 0.85)
	hp_bg.visible = false
	add_child(hp_bg)
	hp_fill = ColorRect.new()
	hp_fill.size = Vector2(44, 3)
	hp_fill.position = Vector2(1, 1)
	hp_fill.color = Color("#EF4444") if is_hostile else Color("#4ADE80")
	hp_bg.add_child(hp_fill)

func _configure_species() -> void:
	sprite.position = Vector2(0, -24)
	match species:
		"deer":
			max_hp = 55
			state = "graze"
			sprite.scale = Vector2(0.88, 0.88)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("base", 1, {
				"alert": {"cols": [0], "fps": 4.0},
				"graze": {"cols": [1], "fps": 4.0},
				"walk": {"cols": [2, 0], "fps": 6.0},
				"flee": {"cols": [3, 4, 2], "fps": 11.0},
			})
		"wolf":
			is_hostile = true
			max_hp = int(75 * diff_hp)
			state = "patrol"
			sprite.scale = Vector2(0.90, 0.90)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("base", 2, {
				"patrol": {"cols": [0, 1], "fps": 6.0},
				"stalk": {"cols": [1, 2], "fps": 5.0},
				"telegraph": {"cols": [2], "fps": 5.0},
				"lunge": {"cols": [3], "fps": 8.0},
				"snarl": {"cols": [4], "fps": 5.0},
			})
		"fox":
			max_hp = 38
			state = "rest"
			sprite.scale = Vector2(0.76, 0.76)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("base", 3, {
				"rest": {"cols": [0], "fps": 3.0},
				"sit": {"cols": [1], "fps": 4.0},
				"sniff": {"cols": [2], "fps": 4.0},
				"trot": {"cols": [3, 2], "fps": 7.5},
				"dart": {"cols": [4, 3], "fps": 12.0},
			})
		"sheep":
			max_hp = 45
			state = "graze"
			sprite.scale = Vector2(0.82, 0.82)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("base", 4, {
				"graze": {"cols": [0], "fps": 3.5},
				"idle": {"cols": [1], "fps": 3.5},
				"walk": {"cols": [2, 3], "fps": 6.0},
				"rest": {"cols": [4], "fps": 3.0},
			})
		"rabbit":
			max_hp = 24
			state = "graze"
			sprite.scale = Vector2(0.56, 0.56)
			sprite.position = Vector2(0, -16)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("extra", 0, {
				"alert": {"cols": [0], "fps": 4.0},
				"graze": {"cols": [1], "fps": 4.0},
				"walk": {"cols": [2, 3], "fps": 7.5},
				"flee": {"cols": [3, 4], "fps": 12.0},
			})
		"boar":
			max_hp = int(85 * diff_hp)
			state = "graze"
			sprite.scale = Vector2(0.78, 0.78)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("extra", 1, {
				"idle": {"cols": [0], "fps": 4.0},
				"graze": {"cols": [1], "fps": 4.0},
				"walk": {"cols": [2, 0], "fps": 6.5},
				"telegraph": {"cols": [3], "fps": 5.0},
				"charge": {"cols": [4, 3], "fps": 11.0},
			})
		"goblin":
			is_hostile = true
			max_hp = int(70 * diff_hp)
			state = "patrol"
			sprite.scale = Vector2(0.74, 0.74)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("extra", 2, {
				"idle": {"cols": [0], "fps": 4.0},
				"patrol": {"cols": [1, 2], "fps": 7.0},
				"lunge": {"cols": [3], "fps": 8.0},
				"hurt": {"cols": [4], "fps": 6.0},
			})
		"golem":
			is_hostile = true
			max_hp = int(175 * diff_hp)
			state = "patrol"
			sprite.scale = Vector2(1.05, 1.05)
			sprite.position = Vector2(0, -36)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("extra", 3, {
				"idle": {"cols": [0], "fps": 3.0},
				"patrol": {"cols": [0, 1], "fps": 4.2},
				"telegraph": {"cols": [2], "fps": 4.0},
				"slam": {"cols": [3], "fps": 6.0},
				"hurt": {"cols": [4], "fps": 5.0},
			})
		"wraith_boss":
			is_hostile = true
			max_hp = int(380 * diff_hp)
			state = "idle"
			sprite.scale = Vector2(1.22, 1.22)
			sprite.position = Vector2(0, -44)
			sprite.sprite_frames = AtlasLoader.build_creature_frames("extra", 4, {
				"idle": {"cols": [0], "fps": 4.0},
				"glide": {"cols": [1, 0], "fps": 5.5},
				"charge": {"cols": [2], "fps": 6.0},
				"cast": {"cols": [3], "fps": 7.0},
				"enraged": {"cols": [4], "fps": 7.0},
			})
			boss_light = PointLight2D.new()
			boss_light.texture = PixelArtFactory.create_radial_light(175)
			boss_light.color = Color("#22D3EE")
			boss_light.energy = 1.15
			boss_light.position = Vector2(0, -30)
			add_child(boss_light)
	hp = max_hp
	sprite.play(state if sprite.sprite_frames.has_animation(state) else sprite.sprite_frames.get_animation_names()[0])

func take_hit(dmg: int, from_pos: Vector2) -> void:
	hp = maxi(0, hp - dmg)
	flash_timer = 0.15
	var kb := 110.0 if (species == "golem" or species == "wraith_boss") else 255.0
	knock_vel = (global_position - from_pos).normalized() * kb
	if species == "boar":
		is_provoked = true
		state = "telegraph"
		timer = 0.45
	elif species == "deer" or species == "rabbit" or species == "fox":
		state = "flee"
		timer = 2.6

	if species != "wraith_boss":
		hp_bg.visible = true
		hp_fill.size.x = maxf(2.0, 44.0 * float(hp) / float(max_hp))
	else:
		boss_hp_changed.emit(hp, max_hp, hp > 0)

	if hp <= 0:
		_die()

func _die() -> void:
	var drops: Array = []
	var xp := 15
	match species:
		"deer":
			drops = [["raw_meat", 2]]
			xp = 18
		"boar":
			drops = [["raw_meat", 2]]
			xp = 24
		"sheep", "rabbit":
			drops = [["raw_meat", 1]]
			xp = 12
		"fox":
			drops = [["wolf_pelt", 1]]
			xp = 16
		"wolf":
			drops = [["wolf_pelt", 1], ["raw_meat", 1]]
			xp = 32
		"goblin":
			drops = [["iron_ore", 1], ["berries", 2]]
			xp = 36
		"golem":
			drops = [["iron_ore", 2], ["crystal", 2]]
			xp = 70
		"wraith_boss":
			drops = [["boss_core", 1], ["crystal", 4], ["heal_potion", 2]]
			xp = 180
			boss_hp_changed.emit(0, max_hp, false)
	died.emit(species, global_position, xp, drops)
	queue_free()

func _physics_process(delta: float) -> void:
	timer -= delta
	attack_cd = maxf(0.0, attack_cd - delta)
	if flash_timer > 0.0:
		flash_timer -= delta
		sprite.modulate = Color(2.4, 2.4, 2.4, 1.0)
	else:
		sprite.modulate = Color.WHITE

	var hpos := hero_ref.global_position if hero_ref else Vector2(-9999, -9999)
	var hdist := global_position.distance_to(hpos)
	var desired := Vector2.ZERO
	telegraph_ring.visible = false

	match species:
		"deer", "rabbit":
			var flee_r := 145.0 if species == "rabbit" else 110.0
			var threat := hdist < flee_r or (hero_ref != null and hero_ref.is_sprinting and hdist < flee_r + 80.0)
			if threat and state != "flee":
				state = "flee"
				timer = 1.9
			if state == "flee":
				desired = (global_position - hpos).normalized() * (225.0 if species == "rabbit" else 205.0)
				sprite.play("flee")
				if timer <= 0.0 and hdist > flee_r + 85.0:
					state = "graze"
					timer = randf_range(2.2, 4.0)
			elif state == "walk":
				var to_g := goal - global_position
				if to_g.length() < 16.0 or timer <= 0.0:
					state = "graze"
					timer = randf_range(2.2, 4.5)
				else:
					desired = to_g.normalized() * (90.0 if species == "rabbit" else 76.0)
				sprite.play("walk")
			else:
				sprite.play("graze")
				if timer <= 0.0:
					state = "walk"
					goal = home_pos + Vector2(randf_range(-160, 160), randf_range(-120, 120))
					timer = 2.8

		"fox":
			if hdist < 105.0:
				desired = (global_position - hpos).normalized() * 195.0
				sprite.play("dart")
			elif state == "trot":
				var to_g := goal - global_position
				if to_g.length() < 16.0 or timer <= 0.0:
					state = "rest"
					timer = 3.6
				else:
					desired = to_g.normalized() * 98.0
				sprite.play("trot")
			else:
				sprite.play("rest")
				if timer <= 0.0:
					state = "trot"
					goal = home_pos + Vector2(randf_range(-130, 130), randf_range(-100, 100))
					timer = 2.6

		"sheep":
			var sh_pos := props_ref.shelter_pos if props_ref else home_pos
			if is_night or is_rain:
				var to_sh := sh_pos - global_position
				if to_sh.length() > 48.0:
					desired = to_sh.normalized() * 78.0
					sprite.play("walk")
				else:
					sprite.play("rest")
			elif state == "walk":
				var to_g := goal - global_position
				if to_g.length() < 16.0 or timer <= 0.0:
					state = "graze"
					timer = 3.2
				else:
					desired = to_g.normalized() * 58.0
				sprite.play("walk")
			else:
				sprite.play("graze")
				if timer <= 0.0:
					state = "walk"
					goal = home_pos + Vector2(randf_range(-110, 110), randf_range(-90, 90))
					timer = 2.8

		"boar":
			if is_provoked and hdist < 320.0:
				if state == "telegraph":
					sprite.play("telegraph")
					lunge_dir = (hpos - global_position).normalized()
					if timer <= 0.0:
						state = "charge"
						timer = 0.55
				elif state == "charge":
					desired = lunge_dir * 250.0
					sprite.play("charge")
					if hdist < 36.0 and attack_cd <= 0.0 and hero_ref:
						hero_ref.take_damage(14.0 * diff_dmg, global_position)
						attack_cd = 1.0
					if timer <= 0.0:
						state = "telegraph"
						timer = 0.65
				else:
					state = "telegraph"
					timer = 0.45
			else:
				is_provoked = false
				if state == "walk":
					var to_g := goal - global_position
					if to_g.length() < 16.0 or timer <= 0.0:
						state = "graze"
						timer = 3.0
					else:
						desired = to_g.normalized() * 72.0
					sprite.play("walk")
				else:
					sprite.play("graze")
					if timer <= 0.0:
						state = "walk"
						goal = home_pos + Vector2(randf_range(-140, 140), randf_range(-110, 110))
						timer = 2.8

		"wolf":
			var fire_pos := props_ref.get_nearest_campfire(global_position) if props_ref else Vector2(-9999, -9999)
			if is_night and global_position.distance_to(fire_pos) < 175.0:
				desired = (global_position - fire_pos).normalized() * 145.0
				sprite.play("snarl")
			elif hdist < 250.0 * diff_aggro and not (is_night and hpos.distance_to(fire_pos) < 155.0):
				if state == "telegraph":
					sprite.play("telegraph")
					lunge_dir = (hpos - global_position).normalized()
					if timer <= 0.0:
						state = "lunge"
						timer = 0.36
				elif state == "lunge":
					desired = lunge_dir * 285.0
					sprite.play("lunge")
					if hdist < 36.0 and attack_cd <= 0.0 and hero_ref:
						hero_ref.take_damage(13.0 * diff_dmg, global_position)
						attack_cd = 0.95
					if timer <= 0.0:
						state = "stalk"
						timer = 0.75
				else:
					desired = (hpos - global_position).normalized() * 132.0
					sprite.play("stalk")
					if hdist < 105.0 and timer <= 0.0:
						state = "telegraph"
						timer = 0.35
			else:
				var to_g := goal - global_position
				if to_g.length() < 20.0 or timer <= 0.0:
					goal = home_pos + Vector2(randf_range(-160, 160), randf_range(-130, 130))
					timer = 3.2
				else:
					desired = to_g.normalized() * 84.0
				sprite.play("patrol")

		"goblin":
			var aggro := (280.0 if is_night else 180.0) * diff_aggro
			if hdist < aggro:
				if hdist < 42.0 and attack_cd <= 0.0 and hero_ref:
					sprite.play("lunge")
					hero_ref.take_damage(11.0 * diff_dmg, global_position)
					attack_cd = 1.05
				else:
					desired = (hpos - global_position).normalized() * 142.0
					sprite.play("patrol")
			else:
				var to_g := goal - global_position
				if to_g.length() < 20.0 or timer <= 0.0:
					goal = home_pos + Vector2(randf_range(-140, 140), randf_range(-120, 120))
					timer = 3.0
				else:
					desired = to_g.normalized() * 76.0
				sprite.play("patrol")

		"golem":
			if hdist < 240.0 * diff_aggro:
				if state == "telegraph":
					telegraph_ring.visible = true
					sprite.play("telegraph")
					if timer <= 0.0:
						state = "slam"
						timer = 0.45
						if hdist < 82.0 and hero_ref:
							hero_ref.take_damage(24.0 * diff_dmg, global_position)
							hero_ref.add_shake(9.0)
				elif state == "slam":
					sprite.play("slam")
					if timer <= 0.0:
						state = "patrol"
						timer = 1.25
				else:
					desired = (hpos - global_position).normalized() * 68.0
					sprite.play("patrol")
					if hdist < 76.0 and timer <= 0.0:
						state = "telegraph"
						timer = 0.72
			else:
				sprite.play("idle")

		"wraith_boss":
			var engaged := hdist < 420.0
			boss_hp_changed.emit(hp, max_hp, engaged)
			if engaged:
				var enraged := hp < max_hp * 0.5
				if state == "charge":
					telegraph_ring.visible = true
					sprite.play("enraged" if enraged else "charge")
					if timer <= 0.0:
						state = "cast"
						timer = 0.45
						if sfx:
							sfx.play("boss_roar", -3.0)
						if hdist < 118.0 and hero_ref:
							hero_ref.take_damage((28.0 if enraged else 20.0) * diff_dmg, global_position)
							hero_ref.add_shake(11.0)
				elif state == "cast":
					sprite.play("cast")
					if timer <= 0.0:
						state = "glide"
						timer = 1.1 if enraged else 1.65
				else:
					desired = (hpos - global_position).normalized() * (138.0 if enraged else 104.0)
					sprite.play("enraged" if enraged else "glide")
					if hdist < 110.0 and timer <= 0.0:
						state = "charge"
						timer = 0.65 if enraged else 0.85
			else:
				sprite.play("idle")

	velocity = desired + knock_vel
	knock_vel = knock_vel.lerp(Vector2.ZERO, clampf(delta * 10.0, 0.0, 1.0))
	move_and_slide()
	if desired.x < -6.0:
		sprite.flip_h = true
	elif desired.x > 6.0:
		sprite.flip_h = false
	position.x = clampf(position.x, 48.0, float(WorldTerrain.WORLD_W) - 48.0)
	position.y = clampf(position.y, 48.0, float(WorldTerrain.WORLD_H) - 48.0)
