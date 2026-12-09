class_name PixelArtFactory
extends RefCounted

const TILE := 40

static func _px(img: Image, x: int, y: int, w: int, h: int, col: Color, scale: int = 2) -> void:
	img.fill_rect(Rect2i(x * scale, y * scale, w * scale, h * scale), col)

static func _hash(x: int, y: int) -> float:
	var s := sin(float(x) * 127.1 + float(y) * 311.7) * 43758.5453
	return s - floor(s)

static var _cached_light: Texture2D = null

static func create_radial_light(radius: int = 128) -> Texture2D:
	if _cached_light != null:
		return _cached_light
	var grad := Gradient.new()
	grad.colors = PackedColorArray([Color(1.0, 1.0, 1.0, 1.0), Color(1.0, 1.0, 1.0, 0.35), Color(1.0, 1.0, 1.0, 0.0)])
	grad.offsets = PackedFloat32Array([0.0, 0.45, 1.0])
	var tex := GradientTexture2D.new()
	tex.gradient = grad
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(1.0, 0.5)
	tex.width = radius * 2
	tex.height = radius * 2
	_cached_light = tex
	return tex

static var _shadow_cache: Dictionary = {}

static func create_shadow_ellipse(rw: int, rh: int, alpha: float = 0.34) -> Texture2D:
	var key := "%d_%d" % [rw, rh]
	if _shadow_cache.has(key):
		return _shadow_cache[key]
	var grad := Gradient.new()
	grad.colors = PackedColorArray([Color(0.04, 0.07, 0.05, alpha), Color(0.04, 0.07, 0.05, alpha * 0.7), Color(0.04, 0.07, 0.05, 0.0)])
	grad.offsets = PackedFloat32Array([0.0, 0.65, 1.0])
	var tex := GradientTexture2D.new()
	tex.gradient = grad
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(1.0, 0.5)
	tex.width = maxi(8, rw * 2)
	tex.height = maxi(6, rh * 2)
	_shadow_cache[key] = tex
	return tex

static func build_terrain_grid(cols: int, rows: int) -> Array:
	var grid: Array = []
	for r in range(rows):
		var row: Array = []
		for c in range(cols):
			var t := 0 # 0=deep grass, 1=sunlit clearing, 2=cobble, 3=river, 4=bridge
			var bend := sin(float(r - 9.5) * 0.42) * 1.45
			if r >= 8 and r <= 11:
				bend *= 0.25 # Keep river straight across bridge crossing
			var river_x := 23.5 + bend
			if absf(float(c) - river_x) < 1.95:
				t = 3
			if (r == 9 or r == 10) and c >= 22 and c <= 25:
				t = 4
			var dx := (float(c) - 12.5) / 7.8
			var dy := (float(r) - 9.0) / 5.6
			var dist := dx * dx + dy * dy + (_hash(c * 3, r * 5) - 0.5) * 0.22
			if dist < 1.05 and t == 0:
				t = 1
			if (r == 10 and c >= 8 and c <= 21) or (c == 10 and r >= 8 and r <= 11) or (c == 16 and r >= 5 and r <= 10):
				if t != 3 and t != 4:
					t = 2
			row.append(t)
		grid.append(row)
	return grid

static func bake_terrain_texture(grid: Array, cols: int, rows: int) -> ImageTexture:
	var img := Image.create(cols * TILE, rows * TILE, false, Image.FORMAT_RGBA8)
	for r in range(rows):
		for c in range(cols):
			var t: int = grid[r][c]
			var x := c * TILE
			var y := r * TILE
			var n := _hash(c, r)
			if t == 0 or t == 1:
				var base := Color("#548F3A") if (t == 1 and n > 0.5) else (Color("#4E8835") if t == 1 else (Color("#396C31") if n > 0.5 else Color("#34652D")))
				img.fill_rect(Rect2i(x, y, TILE, TILE), base)
				var patch := Color("#629F42") if t == 1 else Color("#427B37")
				var shadow_patch := Color("#457A30") if t == 1 else Color("#2C5826")
				for i in range(7):
					var bx := x + int(_hash(c * 9 + i, r) * 16.0) * 2
					var by := y + int(_hash(c, r * 13 + i) * 16.0) * 2
					img.fill_rect(Rect2i(bx, by, 8, 4), patch if i % 2 == 0 else shadow_patch)
				var gx := x + 6 + int(n * 18.0)
				var gy := y + 8 + int(_hash(r, c) * 18.0)
				img.fill_rect(Rect2i(gx, gy, 2, 6), Color("#264F21"))
				img.fill_rect(Rect2i(gx + 3, gy - 2, 2, 8), Color("#73B84E") if t == 1 else Color("#508E40"))
				img.fill_rect(Rect2i(gx + 6, gy + 1, 2, 5), Color("#2B5A25"))
				if n > 0.85:
					var fcol := Color("#FEF08A") if n > 0.94 else (Color("#F9A8D4") if n > 0.89 else Color("#BAE6FD"))
					img.fill_rect(Rect2i(x + 12, y + 16, 4, 4), fcol)
					img.fill_rect(Rect2i(x + 14, y + 18, 2, 2), Color.WHITE)
			elif t == 2:
				img.fill_rect(Rect2i(x, y, TILE, TILE), Color("#5D7D3B"))
				img.fill_rect(Rect2i(x + 2, y + 2, TILE - 4, TILE - 4), Color("#6E6856"))
				var stones := [[3, 3, 15, 13], [21, 4, 15, 12], [5, 20, 15, 15], [22, 21, 15, 14], [16, 13, 9, 9]]
				for i in range(stones.size()):
					var st: Array = stones[i]
					var shd := _hash(c * 13 + i, r * 7)
					img.fill_rect(Rect2i(x + st[0], y + st[1], st[2], st[3]), Color("#474944"))
					img.fill_rect(Rect2i(x + st[0] + 2, y + st[1] + 2, st[2] - 4, st[3] - 4), Color("#9E9887") if shd > 0.5 else Color("#8B8778"))
					img.fill_rect(Rect2i(x + st[0] + 2, y + st[1] + 2, st[2] - 6, 3), Color("#BEB8A3"))
			else:
				var left_land: bool = c > 0 and grid[r][c - 1] < 3
				var right_land: bool = c < cols - 1 and grid[r][c + 1] < 3
				img.fill_rect(Rect2i(x, y, TILE, TILE), Color("#176273") if (not left_land and not right_land) else Color("#238B9B"))
				# Gentle animated-style water highlight streaks
				var wy := y + 6 + int(_hash(c * 5, r * 11) * 20.0)
				img.fill_rect(Rect2i(x + 8, wy, 14, 2), Color("#58C4CE"))
				img.fill_rect(Rect2i(x + 14, wy + 10, 10, 2), Color("#3FAAB6"))
				if left_land:
					img.fill_rect(Rect2i(x, y, 10, TILE), Color("#BFA476"))
					img.fill_rect(Rect2i(x, y, 5, TILE), Color("#467B35"))
					img.fill_rect(Rect2i(x + 10, y, 3, TILE), Color("#70D8DE"))
				if right_land:
					img.fill_rect(Rect2i(x + TILE - 10, y, 10, TILE), Color("#BFA476"))
					img.fill_rect(Rect2i(x + TILE - 5, y, 5, TILE), Color("#467B35"))
					img.fill_rect(Rect2i(x + TILE - 13, y, 3, TILE), Color("#70D8DE"))
				if t == 4:
					img.fill_rect(Rect2i(x, y + 1, TILE, TILE - 2), Color("#351F12"))
					for bx in range(2, TILE - 2, 8):
						var plank := Color("#8F5B35") if (bx / 8) % 2 == 0 else Color("#82512E")
						img.fill_rect(Rect2i(x + bx, y + 3, 6, TILE - 6), plank)
						img.fill_rect(Rect2i(x + bx, y + 3, 6, 3), Color("#B67D4E"))
					if r == 9:
						img.fill_rect(Rect2i(x, y + 1, TILE, 6), Color("#5A361F"))
						img.fill_rect(Rect2i(x, y + 1, TILE, 2), Color("#98653E"))
						img.fill_rect(Rect2i(x + 2, y, 6, 8), Color("#3D2314"))
						img.fill_rect(Rect2i(x + 3, y + 1, 4, 6), Color("#7E4E2D"))
					if r == 10:
						img.fill_rect(Rect2i(x, y + TILE - 7, TILE, 6), Color("#5A361F"))
						img.fill_rect(Rect2i(x, y + TILE - 7, TILE, 2), Color("#98653E"))
						img.fill_rect(Rect2i(x + 2, y + TILE - 8, 6, 8), Color("#3D2314"))
						img.fill_rect(Rect2i(x + 3, y + TILE - 7, 4, 6), Color("#7E4E2D"))
	return ImageTexture.create_from_image(img)

static func create_campfire() -> ImageTexture:
	var img := Image.create(52, 44, false, Image.FORMAT_RGBA8)
	# Stone ring hearth
	var stones := [
		[6, 12, 5, 4], [12, 14, 6, 4], [18, 12, 5, 4],
		[4, 8, 5, 4], [17, 8, 5, 4], [7, 5, 5, 4], [14, 5, 5, 4]
	]
	for s in stones:
		_px(img, s[0] - 1, s[1] - 1, s[2] + 2, s[3] + 2, Color("#1F2326"))
		_px(img, s[0], s[1], s[2], s[3], Color("#646E75"))
		_px(img, s[0], s[1], s[2] - 1, 2, Color("#94A0A8"))
	# Ash bed & crossed logs
	_px(img, 8, 8, 10, 7, Color("#2A1E19"))
	_px(img, 7, 10, 12, 3, Color("#4D2B19"))
	_px(img, 9, 8, 8, 6, Color("#5E351F"))
	_px(img, 10, 9, 6, 4, Color("#9A3412"))
	# Glowing flame core
	_px(img, 10, 6, 6, 6, Color("#EA580C"))
	_px(img, 11, 4, 4, 7, Color("#F97316"))
	_px(img, 11, 6, 4, 4, Color("#FACC15"))
	_px(img, 12, 7, 2, 3, Color("#FEF9C3"))
	return ImageTexture.create_from_image(img)

static func create_oak_tree() -> ImageTexture:
	var img := Image.create(80, 92, false, Image.FORMAT_RGBA8)
	_px(img, 16, 26, 8, 17, Color("#3A2315"))
	_px(img, 17, 27, 6, 15, Color("#5E3B23"))
	_px(img, 18, 27, 2, 14, Color("#7E5334"))
	_px(img, 13, 39, 14, 3, Color("#3A2315"))
	_px(img, 15, 38, 10, 3, Color("#53331E"))
	var clusters := [
		[7, 10, 26, 18, "#16291A"], [4, 14, 32, 13, "#16291A"], [11, 4, 18, 22, "#16291A"],
		[8, 11, 24, 15, "#204A28"], [5, 15, 30, 10, "#204A28"], [12, 5, 16, 19, "#204A28"],
		[7, 12, 13, 10, "#2D6B34"], [18, 12, 14, 10, "#286030"], [11, 6, 16, 10, "#337A3A"],
		[8, 9, 10, 6, "#4D9B41"], [14, 5, 10, 5, "#5CAE4B"], [21, 10, 7, 5, "#468E3D"],
		[10, 7, 5, 3, "#84C958"], [16, 6, 5, 2, "#99D967"], [7, 14, 4, 2, "#69B84E"],
		[6, 22, 10, 3, "#16361D"], [20, 22, 11, 3, "#15321B"], [14, 24, 12, 3, "#112916"]
	]
	for b in clusters:
		_px(img, b[0], b[1], b[2], b[3], Color(b[4]))
	return ImageTexture.create_from_image(img)

static func create_pine_tree() -> ImageTexture:
	var img := Image.create(60, 88, false, Image.FORMAT_RGBA8)
	_px(img, 13, 34, 4, 8, Color("#3B2416"))
	_px(img, 14, 34, 2, 8, Color("#6B452A"))
	var tiers := [[14, 2, 2, 3], [12, 5, 6, 4], [10, 9, 10, 5], [7, 14, 16, 6], [5, 20, 20, 6], [3, 26, 24, 7]]
	for t in tiers:
		_px(img, t[0] - 1, t[1], t[2] + 2, t[3] + 1, Color("#11221A"))
		_px(img, t[0], t[1], t[2], t[3], Color("#1C4835"))
		_px(img, t[0] + 1, t[1], maxi(2, int(t[2] * 0.58)), t[3] - 1, Color("#2D6D4D"))
		_px(img, t[0] + 2, t[1], maxi(1, int(t[2] * 0.34)), 2, Color("#4E9B66"))
	return ImageTexture.create_from_image(img)

static func create_bush() -> ImageTexture:
	var img := Image.create(40, 30, false, Image.FORMAT_RGBA8)
	_px(img, 2, 4, 16, 10, Color("#16291A"))
	_px(img, 4, 2, 12, 12, Color("#16291A"))
	_px(img, 3, 5, 14, 8, Color("#23582E"))
	_px(img, 5, 3, 10, 9, Color("#337C3C"))
	_px(img, 5, 3, 6, 4, Color("#59A84B"))
	_px(img, 6, 4, 3, 2, Color("#87CD5B"))
	_px(img, 5, 7, 2, 2, Color("#DC2626"))
	_px(img, 12, 6, 2, 2, Color("#3B82F6"))
	_px(img, 9, 9, 2, 2, Color("#EF4444"))
	return ImageTexture.create_from_image(img)

static func create_crystal_rock() -> ImageTexture:
	var img := Image.create(48, 36, false, Image.FORMAT_RGBA8)
	_px(img, 2, 5, 20, 12, Color("#1F2426"))
	_px(img, 5, 3, 14, 14, Color("#1F2426"))
	_px(img, 3, 6, 18, 10, Color("#4E565B"))
	_px(img, 5, 4, 14, 9, Color("#6E777C"))
	_px(img, 6, 4, 8, 4, Color("#9AA3A8"))
	_px(img, 4, 5, 6, 3, Color("#3E7B3D"))
	_px(img, 15, 6, 3, 5, Color("#22D3EE"))
	_px(img, 16, 5, 2, 3, Color("#CFFAFE"))
	return ImageTexture.create_from_image(img)

static func create_cottage_roof() -> ImageTexture:
	var img := Image.create(192, 164, false, Image.FORMAT_RGBA8)
	_px(img, 6, 48, 84, 32, Color("#221710"))
	_px(img, 8, 50, 80, 28, Color("#E0CFAF"))
	_px(img, 8, 72, 80, 6, Color("#646E75"))
	for sx in range(10, 84, 9):
		_px(img, sx, 73, 7, 4, Color("#8A939A"))
	for tx in [8, 34, 58, 84]:
		_px(img, tx, 50, 4, 28, Color("#50321E"))
	_px(img, 8, 50, 80, 4, Color("#50321E"))
	_px(img, 8, 68, 80, 3, Color("#50321E"))
	_px(img, 38, 53, 20, 25, Color("#341E12"))
	_px(img, 40, 55, 16, 23, Color("#724527"))
	for dx in range(44, 56, 4):
		_px(img, dx, 55, 1, 23, Color("#4B2C17"))
	_px(img, 40, 61, 16, 2, Color("#2D2927"))
	_px(img, 40, 71, 16, 2, Color("#2D2927"))
	_px(img, 52, 66, 2, 2, Color("#FDE047"))
	for wx in [16, 66]:
		_px(img, wx - 1, 55, 14, 12, Color("#352014"))
		_px(img, wx, 56, 12, 10, Color("#F59E0B"))
		_px(img, wx + 1, 57, 10, 8, Color("#FEF08A"))
		_px(img, wx + 5, 56, 2, 10, Color("#452816"))
		_px(img, wx, 60, 12, 2, Color("#452816"))
	_px(img, 2, 12, 92, 42, Color("#23130C"))
	_px(img, 4, 14, 88, 38, Color("#6B3D24"))
	for row in range(7):
		var ry := 15 + row * 5
		_px(img, 4, ry, 88, 4, Color("#8B5331") if row < 3 else Color("#734226"))
		for sx in range(5 + (row % 2) * 4, 88, 8):
			_px(img, sx, ry, 6, 2, Color("#A86B43") if row < 3 else Color("#8A5230"))
			_px(img, sx + 6, ry, 1, 4, Color("#422212"))
		_px(img, 4, ry + 4, 88, 1, Color("#3B1E11"))
	_px(img, 3, 12, 90, 3, Color("#4B2A18"))
	_px(img, 4, 12, 88, 1, Color("#B88052"))
	_px(img, 68, 4, 14, 22, Color("#24282C"))
	_px(img, 70, 6, 10, 18, Color("#64748B"))
	_px(img, 70, 6, 5, 18, Color("#94A3B8"))
	return ImageTexture.create_from_image(img)

static func create_cottage_interior() -> ImageTexture:
	var img := Image.create(192, 164, false, Image.FORMAT_RGBA8)
	_px(img, 6, 16, 84, 64, Color("#271911"))
	_px(img, 10, 20, 76, 56, Color("#7C5433"))
	for py in range(24, 76, 6):
		_px(img, 10, py, 76, 1, Color("#5B3A21"))
	_px(img, 32, 42, 32, 20, Color("#881337"))
	_px(img, 34, 44, 28, 16, Color("#BE123C"))
	_px(img, 34, 44, 28, 1, Color("#FDE047"))
	_px(img, 34, 59, 28, 1, Color("#FDE047"))
	_px(img, 14, 24, 22, 15, Color("#3E2516"))
	_px(img, 15, 25, 20, 13, Color("#DC2626"))
	_px(img, 15, 25, 7, 13, Color("#F8FAFC"))
	_px(img, 42, 18, 16, 11, Color("#475569"))
	_px(img, 45, 21, 10, 7, Color("#1F130D"))
	_px(img, 47, 23, 6, 4, Color("#F97316"))
	_px(img, 68, 25, 14, 11, Color("#3B2313"))
	_px(img, 69, 26, 12, 9, Color("#B45309"))
	_px(img, 69, 29, 12, 2, Color("#FDE047"))
	_px(img, 38, 72, 20, 8, Color("#A97A4A"))
	return ImageTexture.create_from_image(img)
