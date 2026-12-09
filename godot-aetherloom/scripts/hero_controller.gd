class_name HeroController
extends CharacterBody2D

signal slashed(origin: Vector2, dir: Vector2)

const WALK_SPEED := 145.0
const SPRINT_SPEED := 235.0
const DODGE_SPEED := 390.0

var facing := 1.0
var last_dir := Vector2.RIGHT
var is_sprinting := false
var swing_timer := 0.0
var dodge_timer := 0.0
var dodge_cd := 0.0
var dodge_dir := Vector2.RIGHT
var step_acc := 0.0

var sprite: AnimatedSprite2D
var shadow: Sprite2D
var dust_emitter: CPUParticles2D
var cam: Camera2D

func _ready() -> void:
	motion_mode = CharacterBody2D.MOTION_MODE_FLOATING
	y_sort_enabled = false

	# Solid circular foot collider (allows true wall-sliding!)
	var col := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = 12.0
	col.shape = shape
	add_child(col)

	shadow = Sprite2D.new()
	shadow.texture = PixelArtFactory.create_shadow_ellipse(16, 6, 0.38)
	shadow.position = Vector2(0, 4)
	add_child(shadow)

	sprite = AnimatedSprite2D.new()
	sprite.sprite_frames = SpriteAtlas5x5.build_frames(0, {
		"idle": {"cols": [0], "fps": 4.0, "loop": true},
		"walk": {"cols": [1, 0, 2, 0], "fps": 8.0, "loop": true},
		"sprint": {"cols": [1, 0, 2, 0], "fps": 13.0, "loop": true},
		"slash": {"cols": [3, 4, 4], "fps": 12.0, "loop": false},
	})
	sprite.position = Vector2(0, -28)
	sprite.scale = Vector2(0.95, 0.95)
	sprite.play("idle")
	add_child(sprite)

	dust_emitter = CPUParticles2D.new()
	dust_emitter.emitting = false
	dust_emitter.one_shot = true
	dust_emitter.amount = 5
	dust_emitter.lifetime = 0.32
	dust_emitter.explosiveness = 0.85
	dust_emitter.direction = Vector2(0, -1)
	dust_emitter.spread = 160.0
	dust_emitter.initial_velocity_min = 14.0
	dust_emitter.initial_velocity_max = 36.0
	dust_emitter.scale_amount_min = 2.0
	dust_emitter.scale_amount_max = 3.5
	dust_emitter.color = Color("#D6C7A1")
	dust_emitter.position = Vector2(0, 5)
	add_child(dust_emitter)

	# Locked Top-Down 2.5D Orthographic Camera2D
	cam = Camera2D.new()
	cam.position_smoothing_enabled = true
	cam.position_smoothing_speed = 8.0
	cam.zoom = Vector2(1.15, 1.15)
	cam.limit_left = 0
	cam.limit_top = 0
	cam.limit_right = 1280
	cam.limit_bottom = 720
	add_child(cam)

func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("attack") and swing_timer <= 0.0:
		_trigger_slash()
	elif event is InputEventMouseButton and event.pressed:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT and swing_timer <= 0.0:
			var to_mouse := (get_global_mouse_position() - global_position).normalized()
			if to_mouse.length() > 0.1:
				last_dir = to_mouse
				facing = 1.0 if to_mouse.x >= 0.0 else -1.0
			_trigger_slash()
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP:
			var z := clampf(cam.zoom.x + 0.12, 1.0, 2.0)
			cam.zoom = Vector2(z, z)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			var z := clampf(cam.zoom.x - 0.12, 1.0, 2.0)
			cam.zoom = Vector2(z, z)
	elif event.is_action_pressed("dodge") and dodge_cd <= 0.0:
		dodge_timer = 0.18
		dodge_cd = 0.6
		dodge_dir = last_dir
		dust_emitter.restart()

func _trigger_slash() -> void:
	swing_timer = 0.26
	sprite.flip_h = facing < 0.0
	sprite.play("slash")
	slashed.emit(global_position, last_dir)

func _physics_process(delta: float) -> void:
	if dodge_cd > 0.0:
		dodge_cd -= delta
	if swing_timer > 0.0:
		swing_timer -= delta

	var input_vec := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	is_sprinting = Input.is_action_pressed("sprint") and input_vec.length() > 0.1

	if input_vec.length() > 0.1:
		last_dir = input_vec.normalized()
		if absf(input_vec.x) > 0.1:
			facing = 1.0 if input_vec.x > 0.0 else -1.0

	if dodge_timer > 0.0:
		dodge_timer -= delta
		velocity = dodge_dir * DODGE_SPEED
		sprite.modulate = Color(0.65, 0.95, 1.0, 0.85)
	else:
		sprite.modulate = Color.WHITE
		var target_spd := SPRINT_SPEED if is_sprinting else WALK_SPEED
		velocity = velocity.lerp(input_vec * target_spd, clampf(delta * 14.0, 0.0, 1.0))

	move_and_slide()

	sprite.flip_h = facing < 0.0
	if swing_timer <= 0.0:
		var spd := velocity.length()
		if spd > 18.0:
			var anim := "sprint" if is_sprinting else "walk"
			if sprite.animation != anim:
				sprite.play(anim)
			step_acc += delta * (11.0 if is_sprinting else 6.5)
			if step_acc >= 1.0:
				step_acc = 0.0
				dust_emitter.restart()
		else:
			if sprite.animation != "idle":
				sprite.play("idle")
