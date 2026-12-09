extends Node

var active_demo: Node = null
var active_mode := 1
var btn_1: Button
var btn_2: Button
var info_lbl: Label

func _ready() -> void:
	_build_ui()
	_load_mode(1)

	if DisplayServer.get_name() == "headless":
		_load_mode(2)
		print("AETHERLOOM_3D_DEMOS_OK=true")
		get_tree().quit(0)
	else:
		for arg in OS.get_cmdline_user_args():
			if arg.begins_with("--snapshot-demos="):
				_capture_all_demos(arg.trim_prefix("--snapshot-demos="))
				break

func _build_ui() -> void:
	var cl := CanvasLayer.new()
	cl.layer = 10
	add_child(cl)

	var vbox := VBoxContainer.new()
	vbox.position = Vector2(16, 14)
	vbox.add_theme_constant_override("separation", 6)
	cl.add_child(vbox)

	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 8)
	vbox.add_child(hbox)

	btn_1 = Button.new()
	btn_1.text = "  [1] Demo 1: HD-2D in 3D World  "
	btn_1.pressed.connect(func(): _load_mode(1))
	hbox.add_child(btn_1)

	btn_2 = Button.new()
	btn_2.text = "  [2] Demo 2: Full Stylized 3D  "
	btn_2.pressed.connect(func(): _load_mode(2))
	hbox.add_child(btn_2)

	var btn_night := Button.new()
	btn_night.text = "  [N] Day / Night  "
	btn_night.pressed.connect(func():
		if active_demo and active_demo.has_method("toggle_night"):
			active_demo.toggle_night()
	)
	hbox.add_child(btn_night)

	var btn_rain := Button.new()
	btn_rain.text = "  [R] Rain  "
	btn_rain.pressed.connect(func():
		if active_demo and active_demo.has_method("toggle_rain"):
			active_demo.toggle_rain()
	)
	hbox.add_child(btn_rain)

	var panel := PanelContainer.new()
	vbox.add_child(panel)
	info_lbl = Label.new()
	info_lbl.add_theme_font_size_override("font_size", 13)
	info_lbl.add_theme_color_override("font_color", Color("#FDE68A"))
	panel.add_child(info_lbl)

func _load_mode(mode: int) -> void:
	active_mode = mode
	if active_demo != null:
		remove_child(active_demo)
		active_demo.queue_free()
		active_demo = null

	if mode == 1:
		active_demo = DemoHD2D3D.new()
		info_lbl.text = " Demo 1 (HD-2D in 3D) | WASD: Move | Shift: Sprint | F / Left-Click: Slash & Break Rocks/Trees | Space: Dodge | Q/E: Rotate Cam | Scroll: Zoom "
		btn_1.modulate = Color("#FDE047")
		btn_2.modulate = Color.WHITE
	else:
		active_demo = DemoStylized3D.new()
		info_lbl.text = " Demo 2 (Full Stylized 3D) | WASD: Move | Shift: Sprint | F / Left-Click: Slash & Break | Right-Click / B: Build 3D Block | Q/E: Rotate Cam | Scroll: Zoom "
		btn_1.modulate = Color.WHITE
		btn_2.modulate = Color("#FDE047")
	add_child(active_demo)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k := event as InputEventKey
		if k.keycode == KEY_1:
			_load_mode(1)
		elif k.keycode == KEY_2:
			_load_mode(2)

func _capture_all_demos(out_dir: String) -> void:
	_load_mode(1)
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("demo1_hd2d_3d_day.png"))
	active_demo.toggle_night()
	for i in range(6):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("demo1_hd2d_3d_night.png"))

	_load_mode(2)
	for i in range(10):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("demo2_stylized_3d_day.png"))
	active_demo.toggle_night()
	for i in range(6):
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out_dir.path_join("demo2_stylized_3d_night.png"))

	print("ALL_3D_DEMO_SNAPSHOTS_SAVED=true")
	get_tree().quit(0)
