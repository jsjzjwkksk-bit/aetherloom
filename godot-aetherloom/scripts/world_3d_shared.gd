class_name World3DShared
extends Node3D

var is_night := false
var is_rain := false

var sun: DirectionalLight3D
var world_env: WorldEnvironment
var sky_mat: ProceduralSkyMaterial
var campfire_light: OmniLight3D
var window_light: OmniLight3D
var portal_light: OmniLight3D
var portal_swirl: MeshInstance3D
var flame_mesh: MeshInstance3D
var cottage_roof_pivot: Node3D
var cottage_inside_target := 0.0
var rain_root: Node3D
var rain_drops: Array[MeshInstance3D] = []
var breakables: Array[Dictionary] = []
var debris_list: Array[Dictionary] = []
var campfire_pos := Vector3(-1.2, 0.0, 2.2)
var shelter_pos := Vector3(-6.2, 0.0, 2.8)
var cottage_center := Vector3(-6.2, 0.0, -3.2)
var placed_blocks_root: Node3D

var _mat_cache: Dictionary = {}

func _mat(key: String, col: Color, rough: float = 0.88, metallic: float = 0.0, emit: Color = Color.BLACK, emit_e: float = 0.0, alpha: float = 1.0) -> StandardMaterial3D:
	if _mat_cache.has(key):
		return _mat_cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(col.r, col.g, col.b, alpha)
	m.roughness = rough
	m.metallic = metallic
	if alpha < 0.99:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if emit_e > 0.0:
		m.emission_enabled = true
		m.emission = emit
		m.emission_energy_multiplier = emit_e
	_mat_cache[key] = m
	return m

func _box(parent: Node3D, sz: Vector3, pos: Vector3, mat: Material, rot_deg: Vector3 = Vector3.ZERO, shadow: bool = true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

func _cyl(parent: Node3D, r_top: float, r_bot: float, h: float, segs: int, pos: Vector3, mat: Material, shadow: bool = true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = r_top
	cm.bottom_radius = r_bot
	cm.height = h
	cm.radial_segments = segs
	mi.mesh = cm
	mi.material_override = mat
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

func _sph(parent: Node3D, r: float, pos: Vector3, mat: Material, scl: Vector3 = Vector3.ONE, shadow: bool = true) -> MeshInstance3D:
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
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

func _add_static_box(parent: Node3D, sz: Vector3, pos: Vector3) -> StaticBody3D:
	var sb := StaticBody3D.new()
	sb.position = pos
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = sz
	cs.shape = bs
	sb.add_child(cs)
	parent.add_child(sb)
	return sb

func _ready() -> void:
	placed_blocks_root = Node3D.new()
	add_child(placed_blocks_root)
	_build_environment_and_sun()
	_build_terrain_and_river()
	_build_bridge()
	_build_cobble_paths()
	_build_cottage()
	_build_campfire()
	_build_portal()
	_build_trees_and_props()
	_build_rain()
	apply_atmosphere()

func _build_environment_and_sun() -> void:
	world_env = WorldEnvironment.new()
	var env := Environment.new()
	var sky := Sky.new()
	sky_mat = ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color("#4A90C8")
	sky_mat.sky_horizon_color = Color("#C9E4DE")
	sky_mat.ground_bottom_color = Color("#2D4F2E")
	sky_mat.ground_horizon_color = Color("#6A9955")
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#8EB387")
	env.ambient_light_energy = 0.28
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.92
	env.fog_enabled = true
	env.fog_light_color = Color("#9EC3B4")
	env.fog_density = 0.006
	world_env.environment = env
	add_child(world_env)

	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_color = Color("#FFF0CC")
	sun.light_energy = 0.82
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 55.0
	sun.shadow_bias = 0.06
	add_child(sun)

func _build_terrain_and_river() -> void:
	var grass_dark := _mat("grass_dark", Color("#3C7032"), 0.95)
	var grass_meadow := _mat("grass_meadow", Color("#59953D"), 0.92)
	var grass_patch := _mat("grass_patch", Color("#6BA848"), 0.92)
	var bank_mat := _mat("sand_bank", Color("#C2A778"), 0.92)
	var water_mat := _mat("water", Color("#2592A3"), 0.18, 0.15, Color("#0E4A59"), 0.25, 0.88)
	var riverbed_mat := _mat("riverbed", Color("#174C5A"), 0.95)

	# Left main landmass (x: -24..8.2) + right east bank (x: 13.8..24)
	_box(self, Vector3(32.5, 1.0, 38.0), Vector3(-8.0, -0.5, 0.0), grass_dark, Vector3.ZERO, false)
	_add_static_box(self, Vector3(32.5, 1.0, 38.0), Vector3(-8.0, -0.5, 0.0))

	_box(self, Vector3(11.0, 1.0, 38.0), Vector3(19.0, -0.5, 0.0), grass_dark, Vector3.ZERO, false)
	_add_static_box(self, Vector3(11.0, 1.0, 38.0), Vector3(19.0, -0.5, 0.0))

	# Sunlit meadow clearing raised cleanly above forest floor (zero z-fighting)
	_cyl(self, 9.6, 10.2, 0.08, 22, Vector3(-1.2, 0.01, 0.5), grass_meadow, false)
	for p in [Vector3(-4.0, 0.04, 3.8), Vector3(2.8, 0.04, -1.6), Vector3(-0.5, 0.04, -4.5), Vector3(3.6, 0.04, 4.4)]:
		_cyl(self, 2.6, 3.0, 0.04, 16, p, grass_patch, false)

	# Sandy riverbanks + carved riverbed + translucent water plane
	_box(self, Vector3(1.1, 0.94, 38.0), Vector3(8.5, -0.52, 0.0), bank_mat, Vector3.ZERO, false)
	_box(self, Vector3(1.1, 0.94, 38.0), Vector3(13.5, -0.52, 0.0), bank_mat, Vector3.ZERO, false)
	_box(self, Vector3(5.6, 0.4, 38.0), Vector3(11.0, -0.85, 0.0), riverbed_mat, Vector3.ZERO, false)
	_box(self, Vector3(5.0, 0.14, 38.0), Vector3(11.0, -0.28, 0.0), water_mat, Vector3.ZERO, false)

	# Invisible river edge walls leaving bridge open at z: 2.3..5.9
	_add_static_box(self, Vector3(4.8, 3.0, 19.0), Vector3(11.0, 1.0, -7.5))
	_add_static_box(self, Vector3(4.8, 3.0, 14.0), Vector3(11.0, 1.0, 13.2))

	# Gentle perimeter grass hills for 3D depth framing
	for h in [
		[Vector3(-14.5, 0.4, -10.0), Vector3(4.8, 1.2, 3.8)],
		[Vector3(-3.0, 0.35, -12.5), Vector3(6.5, 1.0, 3.5)],
		[Vector3(17.5, 0.45, -8.0), Vector3(4.2, 1.3, 4.6)],
		[Vector3(17.5, 0.4, 9.5), Vector3(4.5, 1.1, 4.2)],
	]:
		_sph(self, 1.0, h[0], grass_dark, h[1], true)

	# Scattered meadow grass tufts & wildflowers
	var flower_cols := [Color("#FEF08A"), Color("#F9A8D4"), Color("#BAE6FD"), Color("#FDE68A")]
	var tuft_mat := _mat("tuft", Color("#3E7B33"), 0.92)
	for i in range(42):
		var fx := -11.5 + fmod(float(i) * 3.73, 19.0)
		var fz := -9.0 + fmod(float(i) * 5.19, 18.0)
		if absf(fx - cottage_center.x) < 3.6 and absf(fz - cottage_center.z) < 3.2:
			continue
		if absf(fx - campfire_pos.x) < 1.8 and absf(fz - campfire_pos.z) < 1.8:
			continue
		_box(self, Vector3(0.14, 0.24, 0.14), Vector3(fx, 0.12, fz), tuft_mat, Vector3(0, i * 27.0, 12), false)
		if i % 3 == 0:
			var fm := _mat("fl_%d" % (i % 4), flower_cols[i % 4], 0.7)
			_box(self, Vector3(0.16, 0.12, 0.16), Vector3(fx + 0.12, 0.18, fz + 0.08), fm, Vector3.ZERO, false)

func _build_bridge() -> void:
	var wood_plank := _mat("wood_plank", Color("#8E5B35"), 0.86)
	var wood_dark := _mat("wood_dark", Color("#56351E"), 0.90)
	var bridge_z := 4.1
	var bridge_w := 3.4
	# Collision deck over river
	_add_static_box(self, Vector3(6.6, 0.3, bridge_w), Vector3(11.0, -0.08, bridge_z))
	# Individual wooden planks with slight arch
	for i in range(13):
		var t := float(i) / 12.0
		var px := 7.8 + t * 6.4
		var arch_y := sin(t * PI) * 0.22
		_box(self, Vector3(0.44, 0.14, bridge_w), Vector3(px, 0.08 + arch_y, bridge_z), wood_plank)
	# Side support beams & posts
	for sz in [bridge_z - bridge_w * 0.5 + 0.12, bridge_z + bridge_w * 0.5 - 0.12]:
		_box(self, Vector3(6.4, 0.14, 0.14), Vector3(11.0, 0.78, sz), wood_dark)
		for px in [8.0, 9.5, 11.0, 12.5, 14.0]:
			var arch_y := sin(clampf((px - 7.8) / 6.4, 0.0, 1.0) * PI) * 0.22
			_box(self, Vector3(0.18, 0.95, 0.18), Vector3(px, 0.45 + arch_y, sz), wood_dark)

func _build_cobble_paths() -> void:
	var st_a := _mat("cobble_a", Color("#9B9584"), 0.90)
	var st_b := _mat("cobble_b", Color("#858173"), 0.92)
	var path_pts: Array[Vector2] = []
	for i in range(14):
		path_pts.append(Vector2(-6.2 + float(i) * 1.05, 4.1))
	for j in range(5):
		path_pts.append(Vector2(-6.2, 0.0 + float(j) * 0.95))
	for k in range(6):
		path_pts.append(Vector2(3.6, -2.2 + float(k) * 1.1))
	for idx in range(path_pts.size()):
		var pt := path_pts[idx]
		for sub in [Vector2(-0.28, -0.22), Vector2(0.24, -0.18), Vector2(-0.18, 0.24), Vector2(0.28, 0.22)]:
			var m := st_a if (idx + int(sub.x * 10.0)) % 2 == 0 else st_b
			_box(self, Vector3(0.42, 0.08, 0.36), Vector3(pt.x + sub.x, 0.05, pt.y + sub.y), m, Vector3(0, (idx * 17) % 15 - 7, 0), false)

func _build_cottage() -> void:
	var root := Node3D.new()
	root.position = cottage_center
	add_child(root)

	var plaster := _mat("plaster", Color("#E4D5B8"), 0.92)
	var timber := _mat("timber", Color("#4F301D"), 0.88)
	var stone := _mat("cottage_stone", Color("#6E777E"), 0.94)
	var floor_wood := _mat("floor_wood", Color("#7B5130"), 0.85)
	var roof_tile := _mat("roof_tile", Color("#834529"), 0.86)
	var roof_ridge := _mat("roof_ridge", Color("#562B17"), 0.90)
	var win_glow := _mat("win_glow", Color("#FCD34D"), 0.25, 0.0, Color("#F59E0B"), 1.6)
	var rug_mat := _mat("rug", Color("#A81D3A"), 0.95)
	var bed_mat := _mat("bed", Color("#C92A2A"), 0.9)
	var pillow_mat := _mat("pillow", Color("#F8FAFC"), 0.9)

	# Foundation & Interior wooden floor
	_box(root, Vector3(5.6, 0.3, 4.4), Vector3(0, 0.15, 0), stone)
	_box(root, Vector3(5.1, 0.08, 3.9), Vector3(0, 0.31, 0), floor_wood, Vector3.ZERO, false)

	# Interior furnishings (visible when roof lifts/fades!)
	_box(root, Vector3(2.0, 0.04, 1.3), Vector3(0.0, 0.36, 0.25), rug_mat, Vector3.ZERO, false)
	_box(root, Vector3(1.5, 0.45, 0.95), Vector3(-1.55, 0.56, -1.05), bed_mat)
	_box(root, Vector3(0.42, 0.18, 0.72), Vector3(-2.05, 0.84, -1.05), pillow_mat)
	_box(root, Vector3(1.1, 0.55, 0.7), Vector3(1.55, 0.60, -1.1), timber)
	# Interior hearth fireplace
	_box(root, Vector3(1.1, 1.5, 0.55), Vector3(0.1, 1.05, -1.65), stone)
	_box(root, Vector3(0.65, 0.55, 0.35), Vector3(0.1, 0.62, -1.48), win_glow, Vector3.ZERO, false)

	# Perimeter walls (open doorway on +Z front: x from -0.65..0.65)
	_box(root, Vector3(5.4, 2.3, 0.28), Vector3(0, 1.45, -2.0), plaster)
	_add_static_box(root, Vector3(5.4, 2.6, 0.35), Vector3(0, 1.45, -2.0))
	_box(root, Vector3(0.28, 2.3, 4.2), Vector3(-2.58, 1.45, 0), plaster)
	_add_static_box(root, Vector3(0.35, 2.6, 4.2), Vector3(-2.58, 1.45, 0))
	_box(root, Vector3(0.28, 2.3, 4.2), Vector3(2.58, 1.45, 0), plaster)
	_add_static_box(root, Vector3(0.35, 2.6, 4.2), Vector3(2.58, 1.45, 0))

	# Front wall left & right of open doorway
	_box(root, Vector3(1.95, 2.3, 0.28), Vector3(-1.72, 1.45, 2.0), plaster)
	_add_static_box(root, Vector3(1.95, 2.6, 0.35), Vector3(-1.72, 1.45, 2.0))
	_box(root, Vector3(1.95, 2.3, 0.28), Vector3(1.72, 1.45, 2.0), plaster)
	_add_static_box(root, Vector3(1.95, 2.6, 0.35), Vector3(1.72, 1.45, 2.0))
	_box(root, Vector3(1.5, 0.45, 0.32), Vector3(0.0, 2.38, 2.0), timber)

	# Timber framing pillars & glowing front windows
	for px in [-2.62, -0.78, 0.78, 2.62]:
		_box(root, Vector3(0.22, 2.35, 0.34), Vector3(px, 1.45, 2.02), timber)
	for wx in [-1.72, 1.72]:
		_box(root, Vector3(0.95, 0.85, 0.34), Vector3(wx, 1.45, 2.02), timber)
		_box(root, Vector3(0.76, 0.66, 0.36), Vector3(wx, 1.45, 2.02), win_glow, Vector3.ZERO, false)
		_box(root, Vector3(0.1, 0.72, 0.39), Vector3(wx, 1.45, 2.02), timber, Vector3.ZERO, false)
		_box(root, Vector3(0.8, 0.1, 0.39), Vector3(wx, 1.45, 2.02), timber, Vector3.ZERO, false)

	# Pitched 3D Roof Pivot (smoothly lifts & scales away when hero enters!)
	cottage_roof_pivot = Node3D.new()
	cottage_roof_pivot.position = Vector3(0, 2.6, 0)
	root.add_child(cottage_roof_pivot)

	# Two pitched roof slopes + ridge beam + stone chimney
	_box(cottage_roof_pivot, Vector3(6.3, 0.26, 3.15), Vector3(0, 0.75, -1.18), roof_tile, Vector3(-34, 0, 0))
	_box(cottage_roof_pivot, Vector3(6.3, 0.26, 3.15), Vector3(0, 0.75, 1.18), roof_tile, Vector3(34, 0, 0))
	_box(cottage_roof_pivot, Vector3(6.45, 0.28, 0.32), Vector3(0, 1.65, 0), roof_ridge)
	# Gable end triangles (stepped timber fill)
	for gx in [-2.55, 2.55]:
		_box(cottage_roof_pivot, Vector3(0.26, 0.65, 3.2), Vector3(gx, 0.35, 0), plaster)
		_box(cottage_roof_pivot, Vector3(0.26, 0.65, 1.7), Vector3(gx, 0.95, 0), plaster)
	# Chimney
	_box(cottage_roof_pivot, Vector3(0.75, 1.9, 0.75), Vector3(1.65, 1.45, -0.8), stone)
	_box(cottage_roof_pivot, Vector3(0.9, 0.22, 0.9), Vector3(1.65, 2.42, -0.8), roof_ridge)

	window_light = OmniLight3D.new()
	window_light.position = cottage_center + Vector3(0, 1.6, 2.7)
	window_light.light_color = Color("#FBBF24")
	window_light.omni_range = 8.5
	window_light.light_energy = 0.45
	add_child(window_light)

func _build_campfire() -> void:
	var root := Node3D.new()
	root.position = campfire_pos
	add_child(root)

	var st_mat := _mat("fire_stone", Color("#6B7280"), 0.92)
	var log_mat := _mat("fire_log", Color("#4A2B18"), 0.95)
	var ember_mat := _mat("ember", Color("#EA580C"), 0.5, 0.0, Color("#F97316"), 2.2)
	var flame_mat := _mat("flame", Color("#FDE047"), 0.3, 0.0, Color("#FB923C"), 3.2)

	for i in range(9):
		var a := float(i) * TAU / 9.0
		_sph(root, 0.22, Vector3(cos(a) * 0.72, 0.14, sin(a) * 0.72), st_mat, Vector3(1.2, 0.75, 1.0))
	_box(root, Vector3(0.95, 0.16, 0.18), Vector3(0, 0.14, 0), log_mat, Vector3(0, 28, 12))
	_box(root, Vector3(0.95, 0.16, 0.18), Vector3(0, 0.16, 0), log_mat, Vector3(0, -34, -10))
	_cyl(root, 0.42, 0.48, 0.08, 10, Vector3(0, 0.06, 0), ember_mat, false)
	flame_mesh = _cyl(root, 0.04, 0.32, 0.78, 7, Vector3(0, 0.48, 0), flame_mat, false)
	_add_static_box(root, Vector3(1.3, 1.2, 1.3), Vector3(0, 0.6, 0))

	campfire_light = OmniLight3D.new()
	campfire_light.position = campfire_pos + Vector3(0, 1.1, 0)
	campfire_light.light_color = Color("#FB923C")
	campfire_light.omni_range = 10.5
	campfire_light.light_energy = 1.2
	add_child(campfire_light)

func _build_portal() -> void:
	var root := Node3D.new()
	root.position = Vector3(3.6, 0.0, -3.5)
	add_child(root)

	var arch_mat := _mat("portal_stone", Color("#4B5563"), 0.85)
	var rune_mat := _mat("portal_rune", Color("#38BDF8"), 0.3, 0.0, Color("#38BDF8"), 2.4)
	var swirl_mat := _mat("portal_swirl", Color("#38BDF8"), 0.15, 0.0, Color("#0EA5E9"), 2.8, 0.85)

	_box(root, Vector3(3.0, 0.34, 1.1), Vector3(0, 0.17, 0), arch_mat)
	_box(root, Vector3(0.55, 3.1, 0.72), Vector3(-1.15, 1.75, 0), arch_mat)
	_box(root, Vector3(0.55, 3.1, 0.72), Vector3(1.15, 1.75, 0), arch_mat)
	_box(root, Vector3(2.9, 0.58, 0.76), Vector3(0, 3.35, 0), arch_mat)
	_box(root, Vector3(0.18, 2.2, 0.78), Vector3(-1.15, 1.75, 0), rune_mat, Vector3.ZERO, false)
	_box(root, Vector3(0.18, 2.2, 0.78), Vector3(1.15, 1.75, 0), rune_mat, Vector3.ZERO, false)
	portal_swirl = _box(root, Vector3(1.72, 2.72, 0.16), Vector3(0, 1.72, 0), swirl_mat, Vector3.ZERO, false)
	_add_static_box(root, Vector3(2.9, 3.5, 1.0), Vector3(0, 1.75, 0))

	portal_light = OmniLight3D.new()
	portal_light.position = root.position + Vector3(0, 1.8, 0.8)
	portal_light.light_color = Color("#38BDF8")
	portal_light.omni_range = 9.0
	portal_light.light_energy = 1.6
	add_child(portal_light)

func _build_trees_and_props() -> void:
	for p in [Vector3(-10.8, 0, -4.5), Vector3(-9.8, 0, 5.2), Vector3(-1.2, 0, -6.4), Vector3(6.2, 0, -5.8), Vector3(15.6, 0, 1.2), Vector3(15.4, 0, 6.8)]:
		_spawn_oak(p)
	for p in [Vector3(-12.2, 0, 0.8), Vector3(-7.6, 0, 8.2), Vector3(1.8, 0, -7.8), Vector3(15.8, 0, -4.5), Vector3(5.8, 0, 7.6)]:
		_spawn_pine(p)
	for p in [Vector3(-1.4, 0, -1.8), Vector3(-4.2, 0, 6.6), Vector3(5.6, 0, 0.2)]:
		_spawn_bush(p)
	for p in [Vector3(1.8, 0, 6.8), Vector3(6.4, 0, 1.8), Vector3(-8.8, 0, 1.5)]:
		_spawn_crystal_rock(p)

func _spawn_oak(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	var trunk_m := _mat("oak_trunk", Color("#5B3A22"), 0.95)
	var leaf_a := _mat("oak_leaf_a", Color("#2B6A32"), 0.90)
	var leaf_b := _mat("oak_leaf_b", Color("#47913F"), 0.88)
	var leaf_c := _mat("oak_leaf_c", Color("#64B04B"), 0.85)
	_cyl(root, 0.26, 0.42, 2.1, 8, Vector3(0, 1.05, 0), trunk_m)
	_sph(root, 1.35, Vector3(0, 2.75, 0), leaf_a, Vector3(1.15, 0.92, 1.15))
	_sph(root, 0.98, Vector3(-0.72, 2.55, 0.48), leaf_b, Vector3(1.05, 0.88, 1.05))
	_sph(root, 0.95, Vector3(0.78, 2.65, -0.35), leaf_b, Vector3(1.05, 0.88, 1.05))
	_sph(root, 0.82, Vector3(-0.18, 3.45, 0.15), leaf_c, Vector3(1.1, 0.78, 1.1))
	var col := _add_static_box(root, Vector3(0.9, 2.4, 0.9), Vector3(0, 1.2, 0))
	breakables.append({"root": root, "col": col, "pos": pos, "hp": 3, "kind": "wood", "shake": 0.0, "color": Color("#6B4423")})

func _spawn_pine(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	var trunk_m := _mat("pine_trunk", Color("#4B2E1B"), 0.95)
	var pine_a := _mat("pine_a", Color("#1C4B36"), 0.92)
	var pine_b := _mat("pine_b", Color("#2B6B49"), 0.90)
	_cyl(root, 0.18, 0.30, 1.6, 7, Vector3(0, 0.8, 0), trunk_m)
	_cyl(root, 0.25, 1.45, 1.55, 8, Vector3(0, 2.0, 0), pine_a)
	_cyl(root, 0.18, 1.15, 1.45, 8, Vector3(0, 3.05, 0), pine_b)
	_cyl(root, 0.02, 0.82, 1.25, 8, Vector3(0, 3.98, 0), pine_b)
	var col := _add_static_box(root, Vector3(0.8, 2.4, 0.8), Vector3(0, 1.2, 0))
	breakables.append({"root": root, "col": col, "pos": pos, "hp": 3, "kind": "wood", "shake": 0.0, "color": Color("#2B6B49")})

func _spawn_bush(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	var bush_m := _mat("bush", Color("#2E6D35"), 0.92)
	var berry_m := _mat("berry", Color("#EF4444"), 0.45)
	_sph(root, 0.55, Vector3(0, 0.38, 0), bush_m, Vector3(1.2, 0.82, 1.1))
	_sph(root, 0.42, Vector3(0.36, 0.32, 0.18), bush_m)
	for bp in [Vector3(-0.22, 0.56, 0.42), Vector3(0.28, 0.48, 0.44), Vector3(0.05, 0.66, 0.22)]:
		_sph(root, 0.08, bp, berry_m, Vector3.ONE, false)

func _spawn_crystal_rock(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	var rk_mat := _mat("rock_3d", Color("#647078"), 0.94)
	var cry_mat := _mat("crystal_3d", Color("#22D3EE"), 0.2, 0.1, Color("#06B6D4"), 1.8)
	_sph(root, 0.68, Vector3(0, 0.42, 0), rk_mat, Vector3(1.25, 0.78, 1.05))
	_sph(root, 0.42, Vector3(-0.42, 0.28, 0.28), rk_mat, Vector3(1.0, 0.72, 1.0))
	_box(root, Vector3(0.22, 0.65, 0.22), Vector3(0.25, 0.78, 0.12), cry_mat, Vector3(14, 22, -18))
	_box(root, Vector3(0.16, 0.48, 0.16), Vector3(-0.08, 0.72, 0.24), cry_mat, Vector3(-12, -18, 16))
	var col := _add_static_box(root, Vector3(1.4, 1.1, 1.2), Vector3(0, 0.55, 0))
	breakables.append({"root": root, "col": col, "pos": pos, "hp": 3, "kind": "crystal", "shake": 0.0, "color": Color("#22D3EE")})

func hit_nearby_breakable(origin: Vector3, radius: float = 2.6) -> String:
	for b in breakables:
		if b["hp"] <= 0:
			continue
		if origin.distance_to(b["pos"]) <= radius:
			b["hp"] -= 1
			b["shake"] = 0.22
			_spawn_debris(b["pos"] + Vector3(0, 0.8, 0), b["color"], 8 if b["hp"] > 0 else 16)
			if b["hp"] <= 0:
				b["root"].visible = false
				b["col"].collision_layer = 0
				b["col"].collision_mask = 0
				return String(b["kind"]) + "_broken"
			return String(b["kind"]) + "_hit"
	return ""

func place_voxel_block(world_pos: Vector3, is_stone: bool = false) -> void:
	var snapped := Vector3(roundf(world_pos.x), 0.5, roundf(world_pos.z))
	var mat := _mat("vox_stone", Color("#7C858D"), 0.90) if is_stone else _mat("vox_wood", Color("#9B6439"), 0.86)
	var holder := Node3D.new()
	holder.position = snapped
	_box(holder, Vector3(0.96, 0.96, 0.96), Vector3.ZERO, mat)
	_add_static_box(holder, Vector3(0.96, 0.96, 0.96), Vector3.ZERO)
	placed_blocks_root.add_child(holder)
	_spawn_debris(snapped + Vector3(0, 0.4, 0), mat.albedo_color, 6)

func _spawn_debris(origin: Vector3, col: Color, count: int) -> void:
	var mat := _mat("deb_%s" % col.to_html(false), col, 0.7)
	for i in range(count):
		var m := _box(self, Vector3(0.18, 0.18, 0.18), origin, mat, Vector3.ZERO, false)
		var ang := randf() * TAU
		var spd := randf_range(1.6, 4.2)
		debris_list.append({
			"node": m,
			"vel": Vector3(cos(ang) * spd, randf_range(2.8, 5.2), sin(ang) * spd),
			"life": randf_range(0.45, 0.85)
		})

func _build_rain() -> void:
	rain_root = Node3D.new()
	rain_root.visible = false
	add_child(rain_root)
	var drop_mat := _mat("rain_drop", Color("#BAE6FD"), 0.2, 0.0, Color("#7DD3FC"), 0.5, 0.65)
	for i in range(75):
		var d := _box(rain_root, Vector3(0.03, 0.65, 0.03), Vector3(randf_range(-14.0, 14.0), randf_range(1.0, 11.0), randf_range(-10.0, 10.0)), drop_mat, Vector3(0, 0, 10), false)
		rain_drops.append(d)

func apply_atmosphere() -> void:
	var env := world_env.environment
	if is_night:
		sky_mat.sky_top_color = Color("#0D1B36")
		sky_mat.sky_horizon_color = Color("#1F355E")
		env.ambient_light_color = Color("#516FA3")
		env.ambient_light_energy = 0.28
		env.fog_light_color = Color("#13223F")
		env.fog_density = 0.015
		sun.light_color = Color("#7AA2E3")
		sun.light_energy = 0.34
		campfire_light.light_energy = 2.6
		window_light.light_energy = 1.9
		portal_light.light_energy = 2.4
	elif is_rain:
		sky_mat.sky_top_color = Color("#4B6073")
		sky_mat.sky_horizon_color = Color("#8EA3B3")
		env.ambient_light_color = Color("#B9C9D6")
		env.ambient_light_energy = 0.48
		env.fog_light_color = Color("#7E95A6")
		env.fog_density = 0.016
		sun.light_color = Color("#D8E6F2")
		sun.light_energy = 0.72
		campfire_light.light_energy = 1.6
		window_light.light_energy = 1.1
		portal_light.light_energy = 1.8
	else:
		sky_mat.sky_top_color = Color("#4A90C8")
		sky_mat.sky_horizon_color = Color("#C9E4DE")
		env.ambient_light_color = Color("#96BA8E")
		env.ambient_light_energy = 0.28
		env.fog_light_color = Color("#9EC3B4")
		env.fog_density = 0.006
		sun.light_color = Color("#FFF0CC")
		sun.light_energy = 0.82
		campfire_light.light_energy = 0.45
		window_light.light_energy = 0.18
		portal_light.light_energy = 0.65
	rain_root.visible = is_rain

func update_world(delta: float, hero_pos: Vector3) -> void:
	var t := float(Time.get_ticks_msec()) * 0.001
	# Smooth cottage roof cutaway when hero walks inside
	var dx := absf(hero_pos.x - cottage_center.x)
	var dz := absf(hero_pos.z - cottage_center.z)
	var inside := dx < 2.45 and dz < 1.95
	cottage_inside_target = lerpf(cottage_inside_target, 1.0 if inside else 0.0, clampf(delta * 8.0, 0.0, 1.0))
	cottage_roof_pivot.position.y = 2.6 + cottage_inside_target * 2.2
	cottage_roof_pivot.scale = Vector3.ONE * lerpf(1.0, 0.01, cottage_inside_target)
	cottage_roof_pivot.visible = cottage_inside_target < 0.96

	# Campfire flicker & portal pulse
	flame_mesh.scale = Vector3(1.0 + sin(t * 14.0) * 0.14, 0.92 + sin(t * 19.0) * 0.22, 1.0 + cos(t * 12.0) * 0.14)
	campfire_light.light_energy = (2.6 if is_night else 0.45) + sin(t * 13.0) * 0.16
	portal_swirl.scale = Vector3(1.0 + sin(t * 3.5) * 0.05, 1.0 + cos(t * 2.8) * 0.04, 1.0)

	# Breakable hit shake
	for b in breakables:
		if b["shake"] > 0.0:
			b["shake"] = maxf(0.0, b["shake"] - delta)
			b["root"].position = b["pos"] + Vector3(sin(t * 60.0) * 0.14 * (b["shake"] / 0.22), 0.0, 0.0)
		else:
			b["root"].position = b["pos"]

	# Debris physics
	for i in range(debris_list.size() - 1, -1, -1):
		var d: Dictionary = debris_list[i]
		d["life"] -= delta
		if d["life"] <= 0.0:
			d["node"].queue_free()
			debris_list.remove_at(i)
		else:
			d["vel"].y -= 13.5 * delta
			d["node"].position += d["vel"] * delta
			d["node"].rotation += Vector3(4.0, 5.0, 3.0) * delta

	# Rain animation
	if is_rain:
		for drop in rain_drops:
			drop.position.y -= 16.0 * delta
			drop.position.x -= 2.4 * delta
			if drop.position.y < 0.1:
				drop.position.y = randf_range(9.0, 12.5)
				drop.position.x = hero_pos.x + randf_range(-13.0, 13.0)
				drop.position.z = hero_pos.z + randf_range(-9.0, 9.0)
