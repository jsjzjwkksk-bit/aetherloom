class_name WildlifeAgent
extends CharacterBody2D

@export var species := "deer" # deer | wolf | fox | sheep
@export var home_pos := Vector2(540, 320)

var hero_ref: HeroController = null
var campfire_pos := Vector2(460, 360)
var shelter_pos := Vector2(340, 360)
var is_night := false
var is_rain := false

var state := "graze"
var timer := 2.4
var goal := Vector2.ZERO
var facing := 1.0
var hp := 80
var flash_timer := 0.0
var knock_vel := Vector2.ZERO
var lunge_dir := Vector2.LEFT

var sprite: AnimatedSprite2D
var label: Label

func _ready() -> void:
	motion_mode = CharacterBody2D.MOTION_MODE_FLOATING
	goal = home_pos

	var col := CollisionShape2D.new()
	var sh := CircleShape2D.new()
	sh.radius = 12.0
	col.shape = sh
	add_child(col)

	var shadow := Sprite2D.new()
	shadow.texture = PixelArtFactory.create_shadow_ellipse(18, 6, 0.30)
	shadow.position = Vector2(0, 4)
	add_child(shadow)

	sprite = AnimatedSprite2D.new()
	sprite.position = Vector2(0, -26)
	if species == "deer":
		state = "graze"
		sprite.scale = Vector2(0.92, 0.92)
		sprite.sprite_frames = SpriteAtlas5x5.build_frames(1, {
			"alert": {"cols": [0], "fps": 4.0},
			"graze": {"cols": [1], "fps": 4.0},
			"walk": {"cols": [2, 0], "fps": 5.5},
			"flee": {"cols": [3, 4, 2], "fps": 11.0},
		})
	elif species == "wolf":
		state = "patrol"
		sprite.scale = Vector2(0.95, 0.95)
		sprite.sprite_frames = SpriteAtlas5x5.build_frames(2, {
			"patrol": {"cols": [0, 1], "fps": 6.0},
			"stalk": {"cols": [1, 2], "fps": 4.5},
			"telegraph": {"cols": [2], "fps": 5.0},
			"lunge": {"cols": [3], "fps": 8.0},
			"snarl": {"cols": [4], "fps": 5.0},
		})
	elif species == "fox":
		state = "rest"
		sprite.scale = Vector2(0.84, 0.84)
		sprite.sprite_frames = SpriteAtlas5x5.build_frames(3, {
			"rest": {"cols": [0], "fps": 3.0},
			"sit": {"cols": [1], "fps": 4.0},
			"sniff": {"cols": [2], "fps": 4.0},
			"trot": {"cols": [3, 2], "fps": 7.5},
			"dart": {"cols": [4, 3], "fps": 12.0},
		})
	else:
		state = "graze"
		sprite.scale = Vector2(0.88, 0.88)
		sprite.sprite_frames = SpriteAtlas5x5.build_frames(4, {
			"graze": {"cols": [0], "fps": 3.5},
			"idle": {"cols": [1], "fps": 3.5},
			"walk": {"cols": [2, 3], "fps": 6.0},
			"rest": {"cols": [4], "fps": 3.0},
		})
	add_child(sprite)

	label = Label.new()
	label.position = Vector2(-48, -68)
	label.size = Vector2(96, 18)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", 11)
	label.add_theme_color_override("font_color", Color("#FEF3C7"))
	label.add_theme_color_override("font_outline_color", Color("#0E1411"))
	label.add_theme_constant_override("outline_size", 3)
	var unshaded := CanvasItemMaterial.new()
	unshaded.light_mode = CanvasItemMaterial.LIGHT_MODE_UNSHADED
	label.material = unshaded
	add_child(label)

func take_hit(dmg: int, from_pos: Vector2) -> void:
	hp = maxi(0, hp - dmg)
	flash_timer = 0.14
	knock_vel = (global_position - from_pos).normalized() * 260.0
	if species == "wolf":
		state = "recover"
		timer = 0.65
	if hp <= 0:
		hp = 80
		global_position = home_pos + Vector2(90, 20)

func _physics_process(delta: float) -> void:
	timer -= delta
	if flash_timer > 0.0:
		flash_timer -= delta
		sprite.modulate = Color(2.4, 2.4, 2.4, 1.0)
	else:
		sprite.modulate = Color.WHITE

	var desired := Vector2.ZERO
	var hpos := hero_ref.global_position if hero_ref else Vector2(-999, -999)
	var hdist := global_position.distance_to(hpos)
	var hero_sprint := hero_ref != null and hero_ref.is_sprinting

	if species == "deer":
		var threat := (hero_sprint and hdist < 175.0) or hdist < 76.0
		if threat and state != "flee" and state != "alert":
			state = "alert"
			timer = 0.45
			facing = 1.0 if hpos.x >= global_position.x else -1.0
		if state == "graze":
			_play("graze", "Graze")
			if timer <= 0.0:
				state = "walk"
				timer = 2.8
				goal = home_pos + Vector2(randf_range(-110, 110), randf_range(-80, 80))
		elif state == "alert":
			_play("alert", "Alert!")
			if timer <= 0.0:
				state = "flee" if threat else "graze"
				timer = 2.0
		elif state == "flee":
			_play("flee", "Fleeing")
			desired = (global_position - hpos).normalized() * 175.0
			if timer <= 0.0 and not threat:
				state = "graze"
				timer = 3.0
		else:
			_play("walk", "Wandering")
			if global_position.distance_to(goal) < 16.0 or timer <= 0.0:
				state = "graze"
				timer = 3.2
			else:
				desired = (goal - global_position).normalized() * 62.0

	elif species == "wolf":
		var fdist := global_position.distance_to(campfire_pos)
		if is_night and fdist < 155.0 and state != "warded":
			state = "warded"
			timer = 1.2
		if state == "warded":
			_play("snarl", "Warded (Fire)")
			desired = (global_position - campfire_pos).normalized() * 95.0
			if fdist > 190.0 and timer <= 0.0:
				state = "patrol"
				timer = 2.0
		elif state == "patrol":
			_play("patrol", "Patrol")
			if hdist < 230.0 and (not is_night or hpos.distance_to(campfire_pos) > 140.0):
				state = "stalk"
				timer = 1.8
			else:
				if global_position.distance_to(goal) < 18.0 or timer <= 0.0:
					goal = home_pos + Vector2(randf_range(-90, 90), randf_range(-70, 70))
					timer = 2.6
				else:
					desired = (goal - global_position).normalized() * 68.0
		elif state == "stalk":
			_play("stalk", "Stalking")
			facing = 1.0 if hpos.x >= global_position.x else -1.0
			if hdist > 280.0:
				state = "patrol"
			elif hdist < 120.0:
				state = "telegraph"
				timer = 0.45
				lunge_dir = (hpos - global_position).normalized()
			else:
				desired = (hpos - global_position).normalized() * 66.0
		elif state == "telegraph":
			_play("telegraph", "Pounce!")
			if timer <= 0.0:
				state = "lunge"
				timer = 0.32
		elif state == "lunge":
			_play("lunge", "Lunge!")
			desired = lunge_dir * 260.0
			if timer <= 0.0:
				state = "recover"
				timer = 0.85
		else:
			_play("snarl", "Recover")
			if timer <= 0.0:
				state = "patrol"
				timer = 1.8

	elif species == "fox":
		if hero_sprint and hdist < 130.0 and state != "dart":
			state = "dart"
			timer = 1.1
		if state == "rest":
			_play("rest", "Sleeping")
			if hdist < 95.0 or (timer <= 0.0 and not is_rain):
				state = "sit"
				timer = 1.6
		elif state == "sit":
			_play("sit", "Watching")
			if timer <= 0.0:
				state = "trot"
				timer = 2.4
				goal = home_pos + Vector2(randf_range(-95, 95), randf_range(-65, 65))
		elif state == "trot":
			_play("trot", "Trotting")
			if global_position.distance_to(goal) < 14.0 or timer <= 0.0:
				state = "sniff"
				timer = 2.0
			else:
				desired = (goal - global_position).normalized() * 78.0
		elif state == "sniff":
			_play("sniff", "Sniffing")
			if timer <= 0.0:
				state = "rest" if randf() < 0.55 else "trot"
				timer = 3.2
		else:
			_play("dart", "Darting!")
			desired = (global_position - hpos).normalized() * 175.0
			if timer <= 0.0:
				state = "sit"
				timer = 1.8

	else: # sheep
		if is_rain or is_night:
			if global_position.distance_to(shelter_pos) > 26.0:
				state = "shelter"
				_play("walk", "Sheltering")
				desired = (shelter_pos - global_position).normalized() * 64.0
			else:
				state = "rest"
				_play("rest", "Resting")
		else:
			if state == "shelter" or state == "rest":
				state = "walk"
				timer = 2.2
				goal = home_pos + Vector2(randf_range(-60, 60), randf_range(-40, 40))
			if state == "graze":
				_play("graze", "Grazing")
				if timer <= 0.0:
					state = "walk"
					timer = 2.5
					goal = home_pos + Vector2(randf_range(-85, 85), randf_range(-55, 55))
			else:
				_play("walk", "Flocking")
				if global_position.distance_to(goal) < 14.0 or timer <= 0.0:
					state = "graze"
					timer = 3.0
				else:
					desired = (goal - global_position).normalized() * 48.0

	knock_vel = knock_vel.lerp(Vector2.ZERO, clampf(delta * 9.0, 0.0, 1.0))
	velocity = velocity.lerp(desired, clampf(delta * 8.0, 0.0, 1.0)) + knock_vel
	move_and_slide()
	if absf(velocity.x) > 8.0 and state != "warded":
		facing = 1.0 if velocity.x > 0.0 else -1.0
	sprite.flip_h = facing < 0.0

func _play(anim: String, text: String) -> void:
	if sprite.animation != anim:
		sprite.play(anim)
	label.text = text
