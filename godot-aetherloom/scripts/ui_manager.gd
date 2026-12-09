class_name UIManager
extends CanvasLayer

signal start_new_game(diff_id: String)
signal continue_saved_game()
signal craft_requested(recipe_idx: int)
signal slot_clicked(slot_idx: int)
signal save_requested()
signal respawn_requested()
signal toggle_mute_requested()
signal return_to_title_requested()

var arabic := true
var selected_diff := "normal"
var hero_ref: PlayerController = null
var props_ref: WorldProps = null
var terrain_ref: WorldTerrain = null
var creatures_ref: Array = []

var ui_theme: Theme
var title_root: Control
var hud_root: Control
var inv_panel: PanelContainer
var craft_panel: PanelContainer
var pause_panel: PanelContainer
var death_panel: PanelContainer

var hp_bar: ProgressBar
var stam_bar: ProgressBar
var hung_bar: ProgressBar
var stat_lbl: Label
var world_lbl: Label
var prompt_lbl: Label
var boss_panel: PanelContainer
var boss_bar: ProgressBar
var boss_lbl: Label
var toast_lbl: Label
var toast_timer := 0.0

var hotbar_btns: Array[Button] = []
var hotbar_icons: Array[TextureRect] = []
var hotbar_qtys: Array[Label] = []
var selected_item_lbl: Label

var inv_grid: GridContainer
var craft_list: VBoxContainer
var diff_btns: Dictionary = {}
var continue_btn: Button
var minimap_ctrl: Control

func _ready() -> void:
	layer = 20
	_build_theme()
	_build_hud()
	_build_inventory_modal()
	_build_craft_modal()
	_build_pause_modal()
	_build_death_modal()
	_build_title_screen()
	show_title(true)

func _build_theme() -> void:
	ui_theme = Theme.new()
	if ResourceLoader.exists("res://assets/fonts/ui_font.ttf"):
		var f := load("res://assets/fonts/ui_font.ttf") as Font
		ui_theme.default_font = f
		ui_theme.default_font_size = 14
	else:
		var sf := SystemFont.new()
		sf.font_names = PackedStringArray(["Segoe UI", "Tahoma", "Noto Sans Arabic", "Arial", "DejaVu Sans"])
		ui_theme.default_font = sf
		ui_theme.default_font_size = 14

	var p_style := StyleBoxFlat.new()
	p_style.bg_color = Color(0.08, 0.11, 0.10, 0.88)
	p_style.border_color = Color("#C9A45C")
	p_style.set_border_width_all(2)
	p_style.set_corner_radius_all(8)
	p_style.set_content_margin_all(10)
	ui_theme.set_stylebox("panel", "PanelContainer", p_style)

	var b_norm := StyleBoxFlat.new()
	b_norm.bg_color = Color(0.14, 0.19, 0.17, 0.94)
	b_norm.border_color = Color("#7A6A46")
	b_norm.set_border_width_all(1)
	b_norm.set_corner_radius_all(6)
	b_norm.set_content_margin_all(6)
	ui_theme.set_stylebox("normal", "Button", b_norm)

	var b_hov := b_norm.duplicate()
	b_hov.bg_color = Color(0.22, 0.29, 0.25, 0.98)
	b_hov.border_color = Color("#FBBF24")
	ui_theme.set_stylebox("hover", "Button", b_hov)
	ui_theme.set_stylebox("pressed", "Button", b_hov)

func _make_bar(col: Color, w: float, h: float) -> ProgressBar:
	var pb := ProgressBar.new()
	pb.custom_minimum_size = Vector2(w, h)
	pb.show_percentage = false
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.05, 0.07, 0.07, 0.9)
	bg.set_corner_radius_all(4)
	var fill := StyleBoxFlat.new()
	fill.bg_color = col
	fill.set_corner_radius_all(4)
	pb.add_theme_stylebox_override("background", bg)
	pb.add_theme_stylebox_override("fill", fill)
	return pb

func _build_hud() -> void:
	hud_root = Control.new()
	hud_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_root.theme = ui_theme
	add_child(hud_root)

	# Top-Left Survival Bars
	var tl := PanelContainer.new()
	tl.position = Vector2(14, 14)
	tl.custom_minimum_size = Vector2(248, 0)
	hud_root.add_child(tl)
	var vtl := VBoxContainer.new()
	vtl.add_theme_constant_override("separation", 5)
	tl.add_child(vtl)

	stat_lbl = Label.new()
	stat_lbl.add_theme_font_size_override("font_size", 13)
	stat_lbl.add_theme_color_override("font_color", Color("#FDE68A"))
	vtl.add_child(stat_lbl)

	hp_bar = _make_bar(Color("#EF4444"), 222, 13)
	stam_bar = _make_bar(Color("#F59E0B"), 222, 10)
	hung_bar = _make_bar(Color("#22C55E"), 222, 10)
	vtl.add_child(hp_bar)
	vtl.add_child(stam_bar)
	vtl.add_child(hung_bar)

	# Top-Center Boss Health Bar + Context Prompt
	boss_panel = PanelContainer.new()
	boss_panel.position = Vector2(400, 14)
	boss_panel.custom_minimum_size = Vector2(480, 0)
	boss_panel.visible = false
	hud_root.add_child(boss_panel)
	var vb := VBoxContainer.new()
	boss_panel.add_child(vb)
	boss_lbl = Label.new()
	boss_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_lbl.add_theme_color_override("font_color", Color("#38BDF8"))
	vb.add_child(boss_lbl)
	boss_bar = _make_bar(Color("#0EA5E9"), 452, 14)
	vb.add_child(boss_bar)

	prompt_lbl = Label.new()
	prompt_lbl.position = Vector2(360, 565)
	prompt_lbl.custom_minimum_size = Vector2(560, 26)
	prompt_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_lbl.add_theme_font_size_override("font_size", 15)
	prompt_lbl.add_theme_color_override("font_color", Color("#FEF08A"))
	prompt_lbl.add_theme_color_override("font_outline_color", Color("#0B110F"))
	prompt_lbl.add_theme_constant_override("outline_size", 4)
	hud_root.add_child(prompt_lbl)

	toast_lbl = Label.new()
	toast_lbl.position = Vector2(360, 92)
	toast_lbl.custom_minimum_size = Vector2(560, 28)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.add_theme_font_size_override("font_size", 16)
	toast_lbl.add_theme_color_override("font_outline_color", Color("#0B110F"))
	toast_lbl.add_theme_constant_override("outline_size", 4)
	hud_root.add_child(toast_lbl)

	# Top-Right Biome, Clock, Weather & Live Minimap
	var tr := PanelContainer.new()
	tr.position = Vector2(1018, 14)
	tr.custom_minimum_size = Vector2(248, 0)
	hud_root.add_child(tr)
	var vtr := VBoxContainer.new()
	vtr.add_theme_constant_override("separation", 6)
	tr.add_child(vtr)

	world_lbl = Label.new()
	world_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	world_lbl.add_theme_font_size_override("font_size", 12)
	world_lbl.add_theme_color_override("font_color", Color("#E2E8F0"))
	vtr.add_child(world_lbl)

	minimap_ctrl = Control.new()
	minimap_ctrl.custom_minimum_size = Vector2(224, 108)
	minimap_ctrl.draw.connect(_draw_minimap)
	vtr.add_child(minimap_ctrl)

	# Bottom-Center 9-Slot Hotbar + Quick Action Buttons
	var bot := PanelContainer.new()
	bot.position = Vector2(288, 608)
	hud_root.add_child(bot)
	var vbot := VBoxContainer.new()
	vbot.add_theme_constant_override("separation", 4)
	bot.add_child(vbot)

	selected_item_lbl = Label.new()
	selected_item_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	selected_item_lbl.add_theme_font_size_override("font_size", 13)
	selected_item_lbl.add_theme_color_override("font_color", Color("#FDE68A"))
	vbot.add_child(selected_item_lbl)

	var hrow := HBoxContainer.new()
	hrow.add_theme_constant_override("separation", 5)
	vbot.add_child(hrow)

	for i in range(9):
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(54, 54)
		var idx := i
		btn.pressed.connect(func():
			if hero_ref:
				hero_ref.selected_slot = idx
				refresh_inventory()
		)
		var icon := TextureRect.new()
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icon.position = Vector2(7, 5)
		icon.size = Vector2(40, 40)
		icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
		btn.add_child(icon)

		var num := Label.new()
		num.text = str(i + 1)
		num.position = Vector2(4, 1)
		num.add_theme_font_size_override("font_size", 10)
		num.add_theme_color_override("font_color", Color("#94A3B8"))
		btn.add_child(num)

		var qty := Label.new()
		qty.position = Vector2(24, 34)
		qty.size = Vector2(26, 18)
		qty.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		qty.add_theme_font_size_override("font_size", 12)
		qty.add_theme_color_override("font_color", Color.WHITE)
		qty.add_theme_color_override("font_outline_color", Color.BLACK)
		qty.add_theme_constant_override("outline_size", 3)
		btn.add_child(qty)

		hrow.add_child(btn)
		hotbar_btns.append(btn)
		hotbar_icons.append(icon)
		hotbar_qtys.append(qty)

	# Quick buttons beside hotbar
	var qv := VBoxContainer.new()
	qv.add_theme_constant_override("separation", 4)
	hrow.add_child(qv)
	var b_inv := Button.new()
	b_inv.text = "الشنطة [I]"
	b_inv.pressed.connect(toggle_inventory)
	qv.add_child(b_inv)
	var b_cr := Button.new()
	b_cr.text = "الصناعة [C]"
	b_cr.pressed.connect(toggle_crafting)
	qv.add_child(b_cr)

	var qv2 := VBoxContainer.new()
	qv2.add_theme_constant_override("separation", 4)
	hrow.add_child(qv2)
	var b_sv := Button.new()
	b_sv.text = "حفظ [F5]"
	b_sv.pressed.connect(func(): save_requested.emit())
	qv2.add_child(b_sv)
	var b_ps := Button.new()
	b_ps.text = "القائمة [Esc]"
	b_ps.pressed.connect(toggle_pause)
	qv2.add_child(b_ps)

func _build_inventory_modal() -> void:
	inv_panel = PanelContainer.new()
	inv_panel.theme = ui_theme
	inv_panel.position = Vector2(345, 130)
	inv_panel.custom_minimum_size = Vector2(590, 390)
	inv_panel.visible = false
	add_child(inv_panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	inv_panel.add_child(v)

	var hdr := HBoxContainer.new()
	v.add_child(hdr)
	var title := Label.new()
	title.text = "الشنطة والمعدات — اضغط على أي عنصر للاستخدام أو الارتداء"
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title.add_theme_font_size_override("font_size", 16)
	title.add_theme_color_override("font_color", Color("#FDE68A"))
	hdr.add_child(title)
	var xbtn := Button.new()
	xbtn.text = " إغلاق [I] "
	xbtn.pressed.connect(toggle_inventory)
	hdr.add_child(xbtn)

	inv_grid = GridContainer.new()
	inv_grid.columns = 9
	inv_grid.add_theme_constant_override("h_separation", 6)
	inv_grid.add_theme_constant_override("v_separation", 6)
	v.add_child(inv_grid)

func _build_craft_modal() -> void:
	craft_panel = PanelContainer.new()
	craft_panel.theme = ui_theme
	craft_panel.position = Vector2(315, 95)
	craft_panel.custom_minimum_size = Vector2(650, 480)
	craft_panel.visible = false
	add_child(craft_panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	craft_panel.add_child(v)

	var hdr := HBoxContainer.new()
	v.add_child(hdr)
	var title := Label.new()
	title.text = "ورشة الصناعة والطهي (اقترب من نار المخيم لوصفات الشواء)"
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title.add_theme_font_size_override("font_size", 16)
	title.add_theme_color_override("font_color", Color("#FDE68A"))
	hdr.add_child(title)
	var xbtn := Button.new()
	xbtn.text = " إغلاق [C] "
	xbtn.pressed.connect(toggle_crafting)
	hdr.add_child(xbtn)

	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(620, 405)
	v.add_child(scroll)
	craft_list = VBoxContainer.new()
	craft_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	craft_list.add_theme_constant_override("separation", 6)
	scroll.add_child(craft_list)

func _build_pause_modal() -> void:
	pause_panel = PanelContainer.new()
	pause_panel.theme = ui_theme
	pause_panel.position = Vector2(460, 175)
	pause_panel.custom_minimum_size = Vector2(360, 0)
	pause_panel.visible = false
	add_child(pause_panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	pause_panel.add_child(v)

	var t := Label.new()
	t.text = "إيقاف مؤقت — نسج العوالم"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_font_size_override("font_size", 19)
	t.add_theme_color_override("font_color", Color("#FDE68A"))
	v.add_child(t)

	for row in [
		["استكمال اللعب", toggle_pause],
		["حفظ التقدم الآن", func(): save_requested.emit(); toggle_pause()],
		["كتم / تشغيل الصوت", func(): toggle_mute_requested.emit()],
		["تبديل اللغة (عربي / EN)", func(): arabic = not arabic; refresh_all()],
		["العودة للشاشة الرئيسية", func(): pause_panel.visible = false; return_to_title_requested.emit()],
	]:
		var b := Button.new()
		b.text = String(row[0])
		b.custom_minimum_size = Vector2(320, 38)
		b.pressed.connect(row[1])
		v.add_child(b)

func _build_death_modal() -> void:
	death_panel = PanelContainer.new()
	death_panel.theme = ui_theme
	death_panel.position = Vector2(440, 230)
	death_panel.custom_minimum_size = Vector2(400, 0)
	death_panel.visible = false
	add_child(death_panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	death_panel.add_child(v)
	var t := Label.new()
	t.text = "سقطت في المعركة!"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_font_size_override("font_size", 22)
	t.add_theme_color_override("font_color", Color("#F87171"))
	v.add_child(t)
	var sub := Label.new()
	sub.text = "ستعود عند كوخك بكامل صحتك وممتلكاتك."
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(sub)
	var rb := Button.new()
	rb.text = "النهوض عند الكوخ"
	rb.custom_minimum_size = Vector2(360, 42)
	rb.pressed.connect(func(): death_panel.visible = false; respawn_requested.emit())
	v.add_child(rb)

func _build_title_screen() -> void:
	title_root = Control.new()
	title_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	title_root.theme = ui_theme
	add_child(title_root)

	var dim := ColorRect.new()
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.04, 0.07, 0.06, 0.62)
	title_root.add_child(dim)

	var card := PanelContainer.new()
	card.position = Vector2(280, 140)
	card.custom_minimum_size = Vector2(720, 0)
	title_root.add_child(card)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	card.add_child(v)

	var ttl := Label.new()
	ttl.text = "نسج العوالم — AETHERLOOM"
	ttl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ttl.add_theme_font_size_override("font_size", 32)
	ttl.add_theme_color_override("font_color", Color("#FDE68A"))
	v.add_child(ttl)

	var sub := Label.new()
	sub.text = "عالم HD-2D حيّ للاستكشاف، تقطيع الأشجار، الصيد، الصناعة، البناء، ومواجهة زعيم الأثير"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_size_override("font_size", 15)
	sub.add_theme_color_override("font_color", Color("#CBD5E1"))
	v.add_child(sub)

	var dlbl := Label.new()
	dlbl.text = "اختر مستوى الصعوبة:"
	dlbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	dlbl.add_theme_font_size_override("font_size", 16)
	dlbl.add_theme_color_override("font_color", Color("#93C5FD"))
	v.add_child(dlbl)

	var dh := HBoxContainer.new()
	dh.alignment = BoxContainer.ALIGNMENT_CENTER
	dh.add_theme_constant_override("separation", 12)
	v.add_child(dh)

	for did in ["peaceful", "normal", "hard"]:
		var pr := DifficultyConfig.get_preset(did)
		var b := Button.new()
		b.custom_minimum_size = Vector2(215, 118)
		b.text = "%s\n\n%s" % [pr["ar"], pr["desc_ar"]]
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var cap_id: String = String(did)
		b.pressed.connect(func():
			selected_diff = cap_id
			_update_diff_buttons()
		)
		dh.add_child(b)
		diff_btns[did] = b
	_update_diff_buttons()

	var play_btn := Button.new()
	play_btn.text = "▶  ابدأ مغامرة جديدة الآن"
	play_btn.custom_minimum_size = Vector2(460, 48)
	play_btn.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	play_btn.add_theme_font_size_override("font_size", 18)
	play_btn.pressed.connect(func():
		show_title(false)
		start_new_game.emit(selected_diff)
	)
	v.add_child(play_btn)

	continue_btn = Button.new()
	continue_btn.text = "متابعة آخر عالم محفوظ"
	continue_btn.custom_minimum_size = Vector2(460, 40)
	continue_btn.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	continue_btn.pressed.connect(func():
		show_title(false)
		continue_saved_game.emit()
	)
	v.add_child(continue_btn)

	var tips := Label.new()
	tips.text = "التحكم: WASD حركة | Shift جري | كليك شمال/F تكسير وقتال | كليك يمين/B أكل وبناء | Space تفادي | E تفاعل/نوم | I شنطة | C صناعة | N ليل/نهار | R مطر"
	tips.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tips.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tips.add_theme_font_size_override("font_size", 12)
	tips.add_theme_color_override("font_color", Color("#94A3B8"))
	v.add_child(tips)

func _update_diff_buttons() -> void:
	for k in diff_btns.keys():
		var b: Button = diff_btns[k]
		var pr := DifficultyConfig.get_preset(k)
		b.modulate = pr["badge_color"] if k == selected_diff else Color(0.82, 0.85, 0.84, 1.0)

func show_title(flag: bool) -> void:
	title_root.visible = flag
	hud_root.visible = not flag
	if flag:
		inv_panel.visible = false
		craft_panel.visible = false
		pause_panel.visible = false
		death_panel.visible = false
		continue_btn.visible = SaveManager.has_save()

func is_any_modal_open() -> bool:
	return title_root.visible or inv_panel.visible or craft_panel.visible or pause_panel.visible or death_panel.visible

func toggle_inventory() -> void:
	if title_root.visible or death_panel.visible:
		return
	craft_panel.visible = false
	pause_panel.visible = false
	inv_panel.visible = not inv_panel.visible
	if inv_panel.visible:
		refresh_inventory()

func toggle_crafting() -> void:
	if title_root.visible or death_panel.visible:
		return
	inv_panel.visible = false
	pause_panel.visible = false
	craft_panel.visible = not craft_panel.visible
	if craft_panel.visible:
		refresh_crafting()

func toggle_pause() -> void:
	if title_root.visible or death_panel.visible:
		return
	inv_panel.visible = false
	craft_panel.visible = false
	pause_panel.visible = not pause_panel.visible

func show_death() -> void:
	inv_panel.visible = false
	craft_panel.visible = false
	pause_panel.visible = false
	death_panel.visible = true

func show_toast(msg_ar: String, msg_en: String, col: Color = Color("#FDE68A")) -> void:
	toast_lbl.text = msg_ar if arabic else msg_en
	toast_lbl.add_theme_color_override("font_color", col)
	toast_timer = 2.8

func update_boss_bar(cur: int, mx: int, show_it: bool) -> void:
	boss_panel.visible = show_it and not title_root.visible
	if show_it:
		boss_lbl.text = ("شبح الأثير القديم (زعيم) — %d / %d" if arabic else "Ancient Aether Wraith — %d / %d") % [cur, mx]
		boss_bar.max_value = mx
		boss_bar.value = cur

func refresh_all() -> void:
	refresh_stats()
	refresh_inventory()
	if craft_panel.visible:
		refresh_crafting()

func refresh_stats() -> void:
	if hero_ref == null:
		return
	hp_bar.max_value = hero_ref.max_hp
	hp_bar.value = hero_ref.hp
	stam_bar.max_value = hero_ref.max_stamina
	stam_bar.value = hero_ref.stamina
	hung_bar.max_value = hero_ref.max_hunger
	hung_bar.value = hero_ref.hunger
	var pr := DifficultyConfig.get_preset(selected_diff)
	if arabic:
		stat_lbl.text = "المستوى %d | دفاع %d | %s" % [hero_ref.level, hero_ref.get_defense(), pr["ar"].split(" ")[0]]
	else:
		stat_lbl.text = "Lv.%d | DEF %d | %s" % [hero_ref.level, hero_ref.get_defense(), pr["id"].capitalize()]

func refresh_inventory() -> void:
	if hero_ref == null:
		return
	for i in range(9):
		var s: Dictionary = hero_ref.slots[i]
		var id: String = s.get("id", "")
		hotbar_icons[i].texture = GameData.get_item_icon(id) if id != "" else null
		hotbar_qtys[i].text = str(s["qty"]) if (id != "" and int(s["qty"]) > 1) else ""
		hotbar_btns[i].modulate = Color("#FDE047") if i == hero_ref.selected_slot else Color.WHITE

	var cur_id: String = hero_ref.slots[hero_ref.selected_slot].get("id", "")
	if cur_id != "":
		selected_item_lbl.text = GameData.get_item_name(cur_id, arabic)
	else:
		selected_item_lbl.text = "يد فارغة" if arabic else "Empty Hand"

	if inv_panel.visible:
		for c in inv_grid.get_children():
			c.queue_free()
		for i in range(PlayerController.INV_SIZE):
			var s: Dictionary = hero_ref.slots[i]
			var id: String = s.get("id", "")
			var btn := Button.new()
			btn.custom_minimum_size = Vector2(56, 56)
			btn.tooltip_text = GameData.get_item_name(id, arabic) if id != "" else ""
			var idx := i
			btn.pressed.connect(func(): slot_clicked.emit(idx))
			var ic := TextureRect.new()
			ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			ic.position = Vector2(8, 6)
			ic.size = Vector2(40, 40)
			ic.texture = GameData.get_item_icon(id) if id != "" else null
			ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
			btn.add_child(ic)
			var ql := Label.new()
			ql.text = str(s["qty"]) if (id != "" and int(s["qty"]) > 1) else ""
			ql.position = Vector2(24, 36)
			ql.size = Vector2(28, 18)
			ql.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
			ql.add_theme_font_size_override("font_size", 12)
			btn.add_child(ql)
			inv_grid.add_child(btn)

func refresh_crafting() -> void:
	if hero_ref == null or props_ref == null:
		return
	for c in craft_list.get_children():
		c.queue_free()
	var near_fire := props_ref.is_near_campfire(hero_ref.global_position)
	for i in range(GameData.RECIPES.size()):
		var r: Dictionary = GameData.RECIPES[i]
		var can := hero_ref.can_craft(r, near_fire)
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 10)
		var ic := TextureRect.new()
		ic.custom_minimum_size = Vector2(36, 36)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.texture = GameData.get_item_icon(r["out"])
		row.add_child(ic)

		var req_parts: Array[String] = []
		for k in r["need"].keys():
			var need_n: int = int(r["need"][k])
			var have_n := hero_ref.count_item(String(k))
			req_parts.append("%s %d/%d" % [GameData.get_item_name(String(k), arabic), have_n, need_n])
		var lbl := Label.new()
		lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lbl.text = "%s  —  [%s]" % [r["ar" if arabic else "en"], " | ".join(req_parts)]
		lbl.add_theme_color_override("font_color", Color("#ECFDF5") if can else Color("#94A3B8"))
		row.add_child(lbl)

		var btn := Button.new()
		btn.text = " اصنع " if arabic else " Craft "
		btn.disabled = not can
		var idx := i
		btn.pressed.connect(func(): craft_requested.emit(idx))
		row.add_child(btn)
		craft_list.add_child(row)

func update_hud_tick(delta: float, day: int, phase_ar: String, phase_en: String, weather_ar: String, weather_en: String) -> void:
	if toast_timer > 0.0:
		toast_timer -= delta
		toast_lbl.modulate.a = clampf(toast_timer, 0.0, 1.0)
	else:
		toast_lbl.text = ""

	if hero_ref and terrain_ref:
		var bname := terrain_ref.get_biome_name(hero_ref.global_position, arabic)
		if arabic:
			world_lbl.text = "اليوم %d • %s • %s\n%s" % [day, phase_ar, weather_ar, bname]
		else:
			world_lbl.text = "Day %d • %s • %s\n%s" % [day, phase_en, weather_en, bname]

		if props_ref and props_ref.hero_in_cottage:
			prompt_lbl.text = "[E] النوم في السرير حتى الفجر واستعادة الصحة" if arabic else "[E] Sleep in Cottage Bed till Dawn"
		elif props_ref and props_ref.is_near_campfire(hero_ref.global_position):
			prompt_lbl.text = "[C] فتح قائمة الشواء والطهي قرب نار المخيم" if arabic else "[C] Open Campfire Cooking & Crafting"
		else:
			prompt_lbl.text = ""
		refresh_stats()
		minimap_ctrl.queue_redraw()

func _draw_minimap() -> void:
	var w := minimap_ctrl.size.x
	var h := minimap_ctrl.size.y
	minimap_ctrl.draw_rect(Rect2(0, 0, w, h), Color("#234B26"))
	# Sunlit meadow + Crystal highlands + River + Ancient ruins landmarks
	minimap_ctrl.draw_rect(Rect2(w * 0.18, h * 0.25, w * 0.42, h * 0.48), Color("#4A8536"))
	minimap_ctrl.draw_rect(Rect2(w * 0.25, 0, w * 0.36, h * 0.24), Color("#4E5A63"))
	minimap_ctrl.draw_rect(Rect2(w * 0.72, h * 0.18, w * 0.26, h * 0.56), Color("#585D66"))
	minimap_ctrl.draw_rect(Rect2(w * 0.63, 0, w * 0.06, h), Color("#248FA0"))
	# Bridges
	minimap_ctrl.draw_rect(Rect2(w * 0.62, h * 0.22, w * 0.08, 4), Color("#A67244"))
	minimap_ctrl.draw_rect(Rect2(w * 0.62, h * 0.48, w * 0.08, 4), Color("#A67244"))
	var sx := w / float(WorldTerrain.WORLD_W)
	var sy := h / float(WorldTerrain.WORLD_H)
	if props_ref:
		minimap_ctrl.draw_rect(Rect2(props_ref.cottage_pos.x * sx - 3, props_ref.cottage_pos.y * sy - 3, 6, 6), Color("#F59E0B"))
	for cr in creatures_ref:
		if not is_instance_valid(cr):
			continue
		var cpos := Vector2(cr.global_position.x * sx, cr.global_position.y * sy)
		var col := Color("#38BDF8") if cr.species == "wraith_boss" else (Color("#EF4444") if cr.is_hostile else Color("#86EFAC"))
		minimap_ctrl.draw_circle(cpos, 3.5 if cr.species == "wraith_boss" else 2.0, col)
	if hero_ref:
		var ppos := Vector2(hero_ref.global_position.x * sx, hero_ref.global_position.y * sy)
		minimap_ctrl.draw_circle(ppos, 3.5, Color("#FEF08A"))
