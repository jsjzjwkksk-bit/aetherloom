class_name WorldTerrain
extends Node2D

const COLS := 60
const ROWS := 40
const TILE := 40
const WORLD_W := COLS * TILE # 2400
const WORLD_H := ROWS * TILE # 1600

# Tile IDs:
# 0 = Deep Forest Grass, 1 = Sunlit Meadow, 2 = Cobblestone Path,
# 3 = River Water, 4 = Wooden Bridge, 5 = Crystal Highlands Slate, 6 = Ancient Ruins Flagstone
var grid: Array = []

static func _hash(x: int, y: int) -> float:
	var s := sin(float(x) * 127.1 + float(y) * 311.7) * 43758.5453
	return s - floor(s)

func build_terrain() -> void:
	grid.clear()
	for r in range(ROWS):
		var row: Array = []
		for c in range(COLS):
			var t := 0 # Deep pine forest default
			var n := _hash(c * 3, r * 5)

			# Sunlit central meadow clearing around Homestead (center ~ c=24, r=19)
			var mdx := (float(c) - 24.0) / 13.5
			var mdy := (float(r) - 19.5) / 10.5
			if mdx * mdx + mdy * mdy + (n - 0.5) * 0.28 < 1.05:
				t = 1

			# Crystal & Iron Highlands in north-central / north-east
			var hdx := (float(c) - 26.0) / 11.0
			var hdy := (float(r) - 6.0) / 6.2
			if hdx * hdx + hdy * hdy + (n - 0.5) * 0.25 < 1.0:
				t = 5

			# Ancient Ruins Plateau east of river (c >= 44)
			if c >= 44:
				var rdx := (float(c) - 51.0) / 7.5
				var rdy := (float(r) - 19.5) / 10.0
				if rdx * rdx + rdy * rdy + (n - 0.5) * 0.2 < 1.05:
					t = 6
				else:
					t = 5 if r < 14 else 0

			# Winding sparkling river running vertically around c = 38..41
			var bend := sin(float(r - 19.0) * 0.24) * 2.1
			if (r >= 18 and r <= 21) or (r >= 8 and r <= 11):
				bend *= 0.25 # Straight across both wooden bridges
			var river_x := 39.5 + bend
			if absf(float(c) - river_x) < 2.05:
				t = 3

			# Two wooden bridges crossing the river (North Highlands + Central Ruins road)
			if ((r == 19 or r == 20) or (r == 9 or r == 10)) and c >= 37 and c <= 42 and t == 3:
				t = 4

			# Cobblestone main roads connecting Cottage -> Clearing -> Bridge -> Ruins & North Highlands
			var on_main_road := (r == 20 and c >= 14 and c <= 48)
			var on_cottage_path := (c == 19 and r >= 15 and r <= 20)
			var on_portal_path := (c == 29 and r >= 10 and r <= 20)
			var on_north_road := (r == 10 and c >= 25 and c <= 46)
			if (on_main_road or on_cottage_path or on_portal_path or on_north_road) and t != 3 and t != 4:
				t = 2

			row.append(t)
		grid.append(row)

	_bake_sprites()
	_build_water_colliders()

func _bake_sprites() -> void:
	var land_img := Image.create(WORLD_W, WORLD_H, false, Image.FORMAT_RGBA8)
	var water_img := Image.create(WORLD_W, WORLD_H, false, Image.FORMAT_RGBA8)

	for r in range(ROWS):
		for c in range(COLS):
			var t: int = grid[r][c]
			var x := c * TILE
			var y := r * TILE
			var n := _hash(c, r)

			if t == 0 or t == 1:
				var base := Color("#558E3C") if (t == 1 and n > 0.5) else (Color("#4E8636") if t == 1 else (Color("#34642E") if n > 0.5 else Color("#2F5C29")))
				land_img.fill_rect(Rect2i(x, y, TILE, TILE), base)
				var patch := Color("#639F44") if t == 1 else Color("#3E7435")
				var dark_p := Color("#457830") if t == 1 else Color("#274E22")
				for i in range(8):
					var bx := x + int(_hash(c * 9 + i, r) * 16.0) * 2
					var by := y + int(_hash(c, r * 13 + i) * 16.0) * 2
					land_img.fill_rect(Rect2i(bx, by, 8, 4), patch if i % 2 == 0 else dark_p)
				# Grass tuft blades
				var gx := x + 6 + int(n * 18.0)
				var gy := y + 8 + int(_hash(r, c) * 18.0)
				land_img.fill_rect(Rect2i(gx, gy, 2, 6), Color("#23491E"))
				land_img.fill_rect(Rect2i(gx + 3, gy - 2, 2, 8), Color("#74B84F") if t == 1 else Color("#4C883E"))
				land_img.fill_rect(Rect2i(gx + 6, gy + 1, 2, 5), Color("#2A5523"))
				# Occasional wildflowers / clover / mushrooms
				if t == 1 and n > 0.82:
					var fcol := Color("#FEF08A") if n > 0.92 else (Color("#F9A8D4") if n > 0.87 else Color("#BAE6FD"))
					land_img.fill_rect(Rect2i(x + 12, y + 16, 4, 4), fcol)
					land_img.fill_rect(Rect2i(x + 14, y + 18, 2, 2), Color.WHITE)
				elif t == 0 and n > 0.90:
					land_img.fill_rect(Rect2i(x + 16, y + 20, 4, 3), Color("#DC2626"))
					land_img.fill_rect(Rect2i(x + 17, y + 23, 2, 3), Color("#F5EFE0"))
			elif t == 2:
				land_img.fill_rect(Rect2i(x, y, TILE, TILE), Color("#58783A"))
				land_img.fill_rect(Rect2i(x + 2, y + 2, TILE - 4, TILE - 4), Color("#6B6452"))
				var stones := [[3, 3, 15, 13], [21, 4, 15, 12], [5, 20, 15, 15], [22, 21, 15, 14], [16, 13, 9, 9]]
				for i in range(stones.size()):
					var st: Array = stones[i]
					var shd := _hash(c * 13 + i, r * 7)
					land_img.fill_rect(Rect2i(x + st[0], y + st[1], st[2], st[3]), Color("#454844"))
					land_img.fill_rect(Rect2i(x + st[0] + 2, y + st[1] + 2, st[2] - 4, st[3] - 4), Color("#9D9786") if shd > 0.5 else Color("#8A8577"))
					land_img.fill_rect(Rect2i(x + st[0] + 2, y + st[1] + 2, st[2] - 6, 3), Color("#BEB8A2"))
			elif t == 5:
				var slate := Color("#545F66") if n > 0.5 else Color("#4C565E")
				land_img.fill_rect(Rect2i(x, y, TILE, TILE), slate)
				for i in range(6):
					var bx := x + int(_hash(c * 11 + i, r) * 16.0) * 2
					var by := y + int(_hash(c, r * 17 + i) * 16.0) * 2
					land_img.fill_rect(Rect2i(bx, by, 8, 6), Color("#647078") if i % 2 == 0 else Color("#3E474E"))
				if n > 0.86:
					land_img.fill_rect(Rect2i(x + 14, y + 14, 4, 4), Color("#38BDF8"))
			elif t == 6:
				var flag := Color("#595E66") if (c + r) % 2 == 0 else Color("#4F545C")
				land_img.fill_rect(Rect2i(x, y, TILE, TILE), Color("#363B42"))
				land_img.fill_rect(Rect2i(x + 2, y + 2, TILE - 4, TILE - 4), flag)
				land_img.fill_rect(Rect2i(x + 3, y + 3, TILE - 6, 3), Color("#737982"))
				if n > 0.78:
					land_img.fill_rect(Rect2i(x + 4, y + TILE - 10, 12, 6), Color("#3D6E3B"))
				if c == 51 and r == 19:
					land_img.fill_rect(Rect2i(x + 6, y + 6, 28, 28), Color("#2B3544"))
					land_img.fill_rect(Rect2i(x + 9, y + 9, 22, 22), Color("#0E7490"))
					land_img.fill_rect(Rect2i(x + 13, y + 13, 14, 14), Color("#38BDF8"))
					land_img.fill_rect(Rect2i(x + 17, y + 17, 6, 6), Color("#E0F2FE"))
			else:
				# River water goes into animated water_img, shoreline & bridge into land_img!
				var left_land: bool = c > 0 and grid[r][c - 1] != 3 and grid[r][c - 1] != 4
				var right_land: bool = c < COLS - 1 and grid[r][c + 1] != 3 and grid[r][c + 1] != 4
				var wcol := Color("#166475") if (not left_land and not right_land) else Color("#248E9F")
				water_img.fill_rect(Rect2i(x, y, TILE, TILE), wcol)
				if left_land:
					land_img.fill_rect(Rect2i(x, y, 10, TILE), Color("#C2A778"))
					land_img.fill_rect(Rect2i(x, y, 5, TILE), Color("#467B35"))
					water_img.fill_rect(Rect2i(x + 10, y, 4, TILE), Color("#7EE3E8"))
				if right_land:
					land_img.fill_rect(Rect2i(x + TILE - 10, y, 10, TILE), Color("#C2A778"))
					land_img.fill_rect(Rect2i(x + TILE - 5, y, 5, TILE), Color("#467B35"))
					water_img.fill_rect(Rect2i(x + TILE - 14, y, 4, TILE), Color("#7EE3E8"))
				if t == 4:
					land_img.fill_rect(Rect2i(x, y + 1, TILE, TILE - 2), Color("#351F12"))
					for bx in range(2, TILE - 2, 8):
						var plank := Color("#8F5B35") if (bx / 8) % 2 == 0 else Color("#80502D")
						land_img.fill_rect(Rect2i(x + bx, y + 3, 6, TILE - 6), plank)
						land_img.fill_rect(Rect2i(x + bx, y + 3, 6, 3), Color("#B87F50"))
					var is_top := (r == 9 or r == 19)
					var is_bot := (r == 10 or r == 20)
					if is_top:
						land_img.fill_rect(Rect2i(x, y + 1, TILE, 6), Color("#5A361F"))
						land_img.fill_rect(Rect2i(x, y + 1, TILE, 2), Color("#9A6740"))
					if is_bot:
						land_img.fill_rect(Rect2i(x, y + TILE - 7, TILE, 6), Color("#5A361F"))
						land_img.fill_rect(Rect2i(x, y + TILE - 7, TILE, 2), Color("#9A6740"))

	# Water layer sits below land layer so shorelines & wooden bridges cleanly overlap animated river!
	var water_spr := Sprite2D.new()
	water_spr.texture = ImageTexture.create_from_image(water_img)
	water_spr.centered = false
	water_spr.z_index = -12
	water_spr.material = AtlasLoader.get_water_material()
	add_child(water_spr)

	var land_spr := Sprite2D.new()
	land_spr.texture = ImageTexture.create_from_image(land_img)
	land_spr.centered = false
	land_spr.z_index = -10
	add_child(land_spr)

func _build_water_colliders() -> void:
	var river_body := StaticBody2D.new()
	add_child(river_body)
	for r in range(ROWS):
		for c in range(COLS):
			if grid[r][c] == 3:
				var cs := CollisionShape2D.new()
				var rect := RectangleShape2D.new()
				rect.size = Vector2(TILE, TILE)
				cs.shape = rect
				cs.position = Vector2(c * TILE + TILE * 0.5, r * TILE + TILE * 0.5)
				river_body.add_child(cs)

func is_walkable(pos: Vector2) -> bool:
	var c := int(pos.x / float(TILE))
	var r := int(pos.y / float(TILE))
	if c < 1 or c >= COLS - 1 or r < 1 or r >= ROWS - 1:
		return false
	return grid[r][c] != 3

func get_biome_name(pos: Vector2, arabic: bool = true) -> String:
	var c := clampi(int(pos.x / float(TILE)), 0, COLS - 1)
	var r := clampi(int(pos.y / float(TILE)), 0, ROWS - 1)
	var t: int = grid[r][c]
	if t == 4:
		return "جسر النهر الخشبي" if arabic else "Timber River Bridge"
	if c >= 44 or t == 6:
		return "أطلال الأثير القديمة" if arabic else "Ancient Aether Ruins"
	if t == 5 or r <= 10:
		return "مرتفعات الكريستال والحديد" if arabic else "Crystal & Iron Highlands"
	if t == 1 or t == 2:
		return "المرج المشمس (المسكن)" if arabic else "Sunlit Meadow"
	return "غابة الصنوبر العميقة" if arabic else "Deep Pine Forest"
