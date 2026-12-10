# 0장 화면 소품(웹판 src/scene/chapter0.ts · src/scene/ch0Play.ts의 모형 부분, 직접 제작). 판정과 무관.
#   - 모으는 곳: 트리 앞 빨간 성탄 깔개(금빛 두 줄 테두리·별 무늬·술) + 네 귀퉁이 작은 등불 + 바닥 빛(Markers)
#   - 썰매에서 떨어진 물건이 미끄러진 자국(skid_trails), 끝 장면 빛길(GuideTrail)
#   - 놀거리: 썰매 부품 셋, 눈더미·스케치북이 묻힌 눈더미(DigMound), 얼음판, 손에 쥔 눈뭉치
# 캔버스 그림은 같은 모양을 픽셀로 칠한다(가장자리는 반 픽셀 부드럽게). 같은 그림은 한 번만 만든다.
class_name Chapter0Props
extends RefCounted

const ACCENT: Dictionary = {"yuna": "#2f6fd0", "tailor": "#c8323c", "minjae": "#2f9a4a", "grandma": "#e0a021"}


static func _cached(key: String, make: Callable) -> Variant:
	var holder: Resource = load("res://scripts/view/chapter0_props.gd")
	if not holder.has_meta(key):
		holder.set_meta(key, make.call())
	return holder.get_meta(key)


## 둥근 모서리 사각형까지의 부호 거리(안쪽 음수)
static func _rrect_sd(p: Vector2, x: float, y: float, w: float, h: float, r: float) -> float:
	var c: Vector2 = Vector2(x + w / 2.0, y + h / 2.0)
	var q: Vector2 = (p - c).abs() - Vector2(w / 2.0 - r, h / 2.0 - r)
	return Vector2(maxf(q.x, 0.0), maxf(q.y, 0.0)).length() + minf(maxf(q.x, q.y), 0.0) - r


static func _blend(img: Image, x: int, y: int, c: Color, a: float) -> void:
	if a <= 0.0:
		return
	img.set_pixel(x, y, img.get_pixel(x, y).blend(Color(c, c.a * minf(a, 1.0))))


## 채운 다각형(캔버스 fill)
static func _fill_poly(img: Image, poly: PackedVector2Array, c: Color) -> void:
	var lo: Vector2 = poly[0]
	var hi: Vector2 = poly[0]
	for p: Vector2 in poly:
		lo = lo.min(p)
		hi = hi.max(p)
	for y: int in range(maxi(0, int(lo.y)), mini(img.get_height(), int(hi.y) + 1)):
		for x: int in range(maxi(0, int(lo.x)), mini(img.get_width(), int(hi.x) + 1)):
			if Geometry2D.is_point_in_polygon(Vector2(x + 0.5, y + 0.5), poly):
				_blend(img, x, y, c, 1.0)


static func _star_poly(cx: float, cy: float, r_out: float, r_in: float, points: int, start: float) -> PackedVector2Array:
	var out: PackedVector2Array = PackedVector2Array()
	for i: int in points * 2:
		var a: float = start + i * PI / points
		var rr: float = r_in if i % 2 == 1 else r_out
		out.append(Vector2(cx + cos(a) * rr, cy + sin(a) * rr))
	return out


static func _flat_mat(t: Texture2D, c: Color = Color.WHITE) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.albedo_texture = t
	m.albedo_color = c
	return m


static func _plane(w: float, d: float, m: Material, y: float, priority: int = 0) -> MeshInstance3D:
	var p: PlaneMesh = PlaneMesh.new()
	p.size = Vector2(w, d)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = p
	mi.material_override = m
	mi.position.y = y
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.set_meta("flat", true)
	if m is BaseMaterial3D:
		(m as BaseMaterial3D).render_priority = priority
	return mi


## 바닥에 놓는 판 하나에 쓰는 더하기 빛 재질(웹판 AdditiveBlending, 그림자 없음)
static func _glow_mat(t: Texture2D, c: Color) -> StandardMaterial3D:
	var m: StandardMaterial3D = Shapes.additive(t, c)
	return m


# ───────────── 모으는 곳(깔개) ─────────────

## 깔개 그림(정사각 n에 가로로 긴 깔개, 웹판 createMarkers 캔버스)
static func rug_texture() -> ImageTexture:
	return _cached("rug", func() -> ImageTexture:
		var col: Dictionary = GameData.get_value("data_chapter0", "COLLECT")
		var W: float = float(col["ha"]) * 2.0
		var D: float = float(col["hb"]) * 2.0
		var n: float = 512.0
		var img: Image = Image.create(int(n), int(n), false, Image.FORMAT_RGBA8)
		img.fill(Color(0, 0, 0, 0))
		var h: float = n * (D / W)
		var y0: float = (n - h) / 2.0
		var fr: float = n * 0.03
		var x0: float = fr
		var x1: float = n - fr
		# 술(짧은 변)
		var fringe: Color = Color("#e9d39a")
		var y: float = y0 + h * 0.08
		while y < y0 + h * 0.92:
			Shapes.fill_rect(img, 0, y - 1, x0 + 2, maxf(1.0, n * 0.004), fringe)
			Shapes.fill_rect(img, x1 - 2, y - 1, n - x1 + 2, maxf(1.0, n * 0.004), fringe)
			y += n * 0.012
		var c_in: Color = Color("#b52a2a")
		var c_out: Color = Color("#801b1e")
		var gold: Color = Color("#f2c55c")
		var lw1: float = n * 0.012
		var lw2: float = n * 0.005
		for py: int in range(int(y0) - 1, int(y0 + h) + 2):
			for px: int in range(int(x0) - 1, int(x1) + 2):
				var p: Vector2 = Vector2(px + 0.5, py + 0.5)
				var sd: float = _rrect_sd(p, x0, y0, x1 - x0, h, n * 0.02)
				var cov: float = clampf(0.5 - sd, 0.0, 1.0)
				if cov <= 0.0:
					continue
				var base: Color = c_in.lerp(c_out, clampf(p.distance_to(Vector2(n / 2, n / 2)) / (n * 0.5), 0.0, 1.0))
				var s1: float = absf(_rrect_sd(p, x0 + n * 0.025, y0 + n * 0.025, x1 - x0 - n * 0.05, h - n * 0.05, n * 0.015))
				var s2: float = absf(_rrect_sd(p, x0 + n * 0.05, y0 + n * 0.05, x1 - x0 - n * 0.1, h - n * 0.1, n * 0.01))
				base = base.lerp(gold, clampf(lw1 / 2.0 + 0.5 - s1, 0.0, 1.0))
				base = base.lerp(gold, clampf(lw2 / 2.0 + 0.5 - s2, 0.0, 1.0))
				img.set_pixel(px, py, img.get_pixel(px, py).blend(Color(base, cov)))
		# 작은 별 무늬(엇갈려)
		var star_c: Color = Color(242 / 255.0, 197 / 255.0, 92 / 255.0, 0.55)
		var cols: int = 9
		var rows: int = 4
		for r: int in rows:
			for c: int in cols:
				if (r + c) % 2 == 1:
					continue
				var sx: float = x0 + n * 0.09 + ((x1 - x0 - n * 0.18) * c) / (cols - 1)
				var sy: float = y0 + n * 0.085 + ((h - n * 0.17) * r) / (rows - 1)
				_fill_poly(img, _star_poly(sx, sy, n * 0.012 * 1.6, n * 0.012 * 0.45 * 1.6, 5, -PI / 2), star_c)
		return Shapes.texture(img))


## 테두리 빛 그림(둥근 사각 금빛 선 + 번짐)
static func edge_texture() -> ImageTexture:
	return _cached("edge", func() -> ImageTexture:
		var col: Dictionary = GameData.get_value("data_chapter0", "COLLECT")
		var W: float = float(col["ha"]) * 2.0
		var D: float = float(col["hb"]) * 2.0
		var n: float = 256.0
		var img: Image = Image.create(int(n), int(n), false, Image.FORMAT_RGBA8)
		img.fill(Color(1, 0.86, 0.47, 0))
		var h: float = n * ((D + 0.5) / (W + 0.5))
		var y0: float = (n - h) / 2.0
		var lw: float = n * 0.03
		var blur: float = n * 0.03
		for py: int in int(n):
			for px: int in int(n):
				var d: float = absf(_rrect_sd(Vector2(px + 0.5, py + 0.5), n * 0.03, y0 + n * 0.03, n * 0.94, h - n * 0.06, n * 0.05)) - lw / 2.0
				var a: float = clampf(0.5 - d, 0.0, 1.0)
				if d > 0.0:
					a = maxf(a, exp(-d / (blur * 0.5)) * 0.8)
				if a > 0.003:
					img.set_pixel(px, py, Color(1.0, 0.86, 0.47, a))
		return Shapes.texture(img))


## 트리 앞 모으는 곳(깔개·테두리 빛·놓을 때 번쩍·네 귀퉁이 등불·다 모으면 피어오르는 반짝이)
class Markers:
	extends Node3D

	var mats: Array[Node3D] = []
	var rug_mat: StandardMaterial3D
	var edge_mat: StandardMaterial3D
	var glow_mat: StandardMaterial3D
	var lamp_glass: StandardMaterial3D
	var sparkles: MultiMeshInstance3D
	var flash_t: float = 0.0
	var hint_on: bool = false
	var hint_k: float = 0.0
	## 0 → 1: 다 모음
	var done: float = 0.0
	var clock: float = 0.0
	var W: float
	var D: float
	var sp_seed: Array[Vector3] = []

	func _init() -> void:
		name = "Markers"
		var col: Dictionary = GameData.get_value("data_chapter0", "COLLECT")
		W = float(col["ha"]) * 2.0
		D = float(col["hb"]) * 2.0
		var zone: Node3D = Node3D.new()
		zone.name = "Zone"
		zone.position = Vector3(col["x"], 0, col["z"])
		zone.rotation.y = float(col["yaw"]) - PI / 2.0
		add_child(zone)
		var tex: ImageTexture = Chapter0Props.rug_texture()
		rug_mat = StandardMaterial3D.new()
		rug_mat.albedo_texture = tex
		rug_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		rug_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		rug_mat.roughness = 0.95
		rug_mat.emission_enabled = true
		rug_mat.emission = Color.WHITE
		rug_mat.emission_texture = tex
		rug_mat.emission_energy_multiplier = 0.22
		rug_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		var rug: MeshInstance3D = Chapter0Props._plane(W + 0.3, W + 0.3, rug_mat, 0.034, 4)
		rug.name = "Rug"
		zone.add_child(rug)
		mats.append(rug)
		# 바닥 빛(깔개 둘레를 따뜻하게)
		var pool: MeshInstance3D = PropKit.warm_pool(1.0)
		pool.scale = Vector3(W * 0.75, 1, D * 1.05)
		pool.position.y = 0.012
		var pm: StandardMaterial3D = pool.material_override
		pm.albedo_color.a = 0.75
		zone.add_child(pool)
		mats.append(pool)
		# 테두리 빛(짐을 들고 있으면 숨쉬듯) · 놓을 때 번쩍
		edge_mat = Chapter0Props._glow_mat(Chapter0Props.edge_texture(), Color(1, 1, 1, 0))
		var edge: MeshInstance3D = Chapter0Props._plane(W + 0.5, W + 0.5, edge_mat, 0.04, 5)
		edge.name = "Edge"
		zone.add_child(edge)
		mats.append(edge)
		glow_mat = Chapter0Props._glow_mat(null, Color(Color("#ffd978"), 0))
		var glow: MeshInstance3D = Chapter0Props._plane(W, D, glow_mat, 0.042, 5)
		zone.add_child(glow)
		mats.append(glow)
		# 네 귀퉁이 작은 등불(눈 위에 놓인 유리 등, 충돌 없음)
		lamp_glass = Shapes.mat("#ffe2a0", 0.4, 0.0, "#ffc964", 1.1)
		var frame: StandardMaterial3D = Shapes.mat("#2b2b30", 0.6, 0.3)
		for sx: float in [-1.0, 1.0]:
			for sz: float in [-1.0, 1.0]:
				var l: Node3D = Node3D.new()
				l.name = "Lamp"
				Shapes.put(l, Shapes.box(0.2, 0.04, 0.2), frame, Vector3(0, 0.02, 0))
				Shapes.put(l, Shapes.box(0.14, 0.2, 0.14), lamp_glass, Vector3(0, 0.14, 0))
				Shapes.put(l, Shapes.cyl(0.0, 0.13, 0.09, 4), frame, Vector3(0, 0.285, 0), Vector3(0, PI / 4, 0))
				Shapes.put(l, Shapes.torus_xy(0.035, 0.008, 12), frame, Vector3(0, 0.34, 0))
				var lp: MeshInstance3D = PropKit.warm_pool(0.55)
				lp.position.y = 0.014
				l.add_child(lp)
				l.position = Vector3(sx * (W / 2 + 0.28), 0, sz * (D / 2 + 0.22))
				zone.add_child(l)
				mats.append(l)
		# 다 모았을 때 피어오르는 반짝이(40개)
		for i: int in 40:
			sp_seed.append(Vector3(((i * 37) % 97) / 97.0 - 0.5, ((i * 61) % 89) / 89.0 - 0.5, ((i * 13) % 29) / 29.0))
		var q: QuadMesh = QuadMesh.new()
		q.size = Vector2(0.12, 0.12)
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = q
		mm.instance_count = 40
		sparkles = MultiMeshInstance3D.new()
		sparkles.name = "Sparkles"
		sparkles.multimesh = mm
		sparkles.material_override = Shapes.additive(Shapes.glow_texture(), Color(Color("#ffe9a8"), 0), true)
		sparkles.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		zone.add_child(sparkles)

	func flash() -> void:
		flash_t = 1.1

	func hint(on: bool) -> void:
		hint_on = on

	func celebrate() -> void:
		if done == 0.0:
			done = 0.001

	func show_mats(on: bool) -> void:
		for o: Node3D in mats:
			o.visible = on
		sparkles.visible = on

	func update(dt: float) -> void:
		clock += dt
		flash_t = maxf(0.0, flash_t - dt)
		hint_k += ((1.0 if hint_on else 0.0) - hint_k) * minf(1.0, dt * 4.0)
		if done > 0.0:
			done = minf(1.0, done + dt / 1.2)
		var breathe: float = 0.5 + 0.5 * sin(clock * 3.2)
		edge_mat.albedo_color.a = maxf(maxf(0.28 + 0.12 * sin(clock * 1.3), hint_k * (0.45 + 0.5 * breathe)), done * (0.8 + 0.2 * breathe))
		glow_mat.albedo_color.a = maxf(0.16 + 0.2 * absf(sin(flash_t * 7.0)) if flash_t > 0.0 else 0.0, done * 0.22)
		rug_mat.emission_energy_multiplier = 0.22 + done * 0.35
		lamp_glass.emission_energy_multiplier = 1.1 + 0.15 * sin(clock * 2.1) + done * 0.8
		(sparkles.material_override as StandardMaterial3D).albedo_color.a = done * 0.95
		if done > 0.0:
			for i: int in sp_seed.size():
				var s: Vector3 = sp_seed[i]
				var u: float = fmod(s.z + clock * 0.35, 1.0)
				sparkles.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(s.x * W * 0.9 + sin(clock * 2.0 + i) * 0.05, 0.1 + u * 1.6, s.y * D * 0.9)))


# ───────────── 미끄러진 자국 · 빛길 ─────────────

static func skid_texture() -> ImageTexture:
	return _cached("skid", func() -> ImageTexture:
		var img: Image = Image.create(256, 32, false, Image.FORMAT_RGBA8)
		img.fill(Color(120 / 255.0, 140 / 255.0, 175 / 255.0, 0))
		# 가로 = 자국 길이(왼쪽 = 썰매 쪽). 튕긴 자리(타원 홈) 사이를 가는 긁힌 줄이 잇는다
		for i: int in 7:
			var u: float = 14 + i * 34 + (i % 2) * 6
			var a: float = 0.85 - i * 0.09
			Shapes.fill_ellipse(img, u, 16 + ((i * 5) % 7) - 3, 11 - i * 0.8, 7 - i * 0.5, Color(120 / 255.0, 140 / 255.0, 175 / 255.0, a))
		for i: int in 243:
			var x: int = 8 + i
			var y: int = int(round(14.0 + 3.0 * i / 242.0))
			for yy: int in [y - 1, y]:
				Chapter0Props._blend(img, x, yy, Color(120 / 255.0, 140 / 255.0, 175 / 255.0, 0.45), 1.0)
		return Shapes.texture(img))


## 썰매에서 떨어진 물건이 눈 위를 튕기며 미끄러진 자국(썰매 쪽은 깊고 물건 쪽으로 얕아진다)
static func skid_trails(from: Dictionary, to: Array) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = "SkidTrails"
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.albedo_texture = skid_texture()
	for p: Dictionary in to:
		var dx: float = float(p["x"]) - float(from["x"])
		var dz: float = float(p["z"]) - float(from["z"])
		var d: float = Vector2(dx, dz).length()
		var start: float = 1.8  # 썰매 몸체 밑에서 시작하지 않게
		var length: float = d - start - 0.6
		if length < 1.0:
			continue
		var mi: MeshInstance3D = _plane(length, 0.5, m, 0.008)
		mi.rotation.y = atan2(-dz, dx)  # 판의 +x를 (dx, dz) 쪽으로
		var mid: float = start + length / 2.0
		mi.position = Vector3(float(from["x"]) + dx / d * mid, 0.008, float(from["z"]) + dz / d * mid)
		root.add_child(mi)
	return root


## 빛길 별 그림(가운데 밝고 네 갈래 빛)
static func guide_star_texture() -> ImageTexture:
	return _cached("guideStar", func() -> ImageTexture:
		var img: Image = Image.create(128, 128, false, Image.FORMAT_RGBA8)
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.25, 1.0])
		g.colors = PackedColorArray([Color8(255, 248, 210, 255), Color8(255, 214, 120, 217), Color8(255, 190, 80, 0)])
		for y: int in 128:
			for x: int in 128:
				img.set_pixel(x, y, g.sample(clampf(Vector2(x + 0.5 - 64, y + 0.5 - 64).length() / 64.0, 0.0, 1.0)))
		var poly: PackedVector2Array = PackedVector2Array()
		for k: int in 8:
			var r: float = 9.0 if k % 2 == 1 else 60.0
			var a: float = k / 8.0 * TAU
			poly.append(Vector2(64 + cos(a) * r, 64 + sin(a) * r))
		Chapter0Props._fill_poly(img, poly, Color8(255, 252, 230, 242))
		return Shapes.texture(img))


## 다음 갈 곳 빛길: from(선물 모은 곳)에서 to(골목 입구)를 지나 골목 안쪽까지 금빛 별을 1 m쯤마다 둔다
class GuideTrail:
	extends Node3D

	const WAY: Array = [Vector2(8.6, 1.0), Vector2(12.4, -3.6), Vector2(12.2, -8.6), Vector2(8.4, -11.6)]
	const STEP: float = 1.05
	const SPEED: float = 7.0
	var pts: PackedVector2Array = PackedVector2Array()
	var cum: PackedFloat32Array = PackedFloat32Array()
	var length: float = 0.0
	var stars: Array[MeshInstance3D] = []

	func _init(from: Vector2, to: Vector2) -> void:
		name = "GuideTrail"
		visible = false
		var l: float = maxf(to.length(), 1.0)
		var inner: Vector2 = to + to / l * 6.0
		var poly: PackedVector2Array = PackedVector2Array([from])
		for w: Vector2 in WAY:
			poly.append(w)
		poly.append(to)
		# 모서리를 둥글게(Chaikin 세 번)
		for r: int in 3:
			var nxt: PackedVector2Array = PackedVector2Array([poly[0]])
			for i: int in poly.size() - 1:
				nxt.append(poly[i] * 0.75 + poly[i + 1] * 0.25)
				nxt.append(poly[i] * 0.25 + poly[i + 1] * 0.75)
			nxt.append(poly[poly.size() - 1])
			poly = nxt
		pts = poly
		for i: int in range(1, 11):
			pts.append(to.lerp(inner, i / 10.0))
		cum.append(0.0)
		for i: int in range(1, pts.size()):
			cum.append(cum[i - 1] + pts[i].distance_to(pts[i - 1]))
		length = cum[cum.size() - 1]
		var tex: ImageTexture = Chapter0Props.guide_star_texture()
		var q: QuadMesh = QuadMesh.new()
		var d: float = 0.6
		while d < length:
			var p: Vector2 = at(d)
			var mi: MeshInstance3D = MeshInstance3D.new()
			mi.mesh = q
			var m: StandardMaterial3D = Shapes.additive(tex, Color.WHITE, true)
			m.render_priority = 20
			mi.material_override = m
			mi.position = Vector3(p.x, 0.35, p.y)
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)
			stars.append(mi)
			d += STEP

	func at(d: float) -> Vector2:
		var dd: float = clampf(d, 0.0, length)
		var i: int = 1
		while i < cum.size() - 1 and cum[i] < dd:
			i += 1
		var k: float = (dd - cum[i - 1]) / maxf(1e-6, cum[i] - cum[i - 1])
		return pts[i - 1].lerp(pts[i], k)

	func lit(t: float) -> float:
		return clampf(t * SPEED, 0.0, length)

	## t: 켜지기 시작한 뒤 초(음수면 숨김)
	func update(t: float, now: float) -> void:
		visible = t >= 0.0
		if t < 0.0:
			return
		for i: int in stars.size():
			var sp: MeshInstance3D = stars[i]
			var on: float = t - (0.6 + i * STEP) / SPEED
			var pop: float = 0.0 if on < 0.0 else minf(1.0, on / 0.25)
			var tw: float = 0.75 + 0.25 * sin(now * 5.0 + i * 0.9)
			var s: float = pop * (0.85 + (0.5 * (1.0 - on / 0.25) if on < 0.25 else 0.0)) * tw
			sp.scale = Vector3.ONE * maxf(s, 0.001)
			sp.position.y = 0.3 + 0.08 * sin(now * 2.2 + i)
			(sp.material_override as StandardMaterial3D).albedo_color.a = pop


# ───────────── 놀거리 ─────────────

static func _std(color: String, roughness: float = 0.7, metallic: float = 0.0) -> StandardMaterial3D:
	return Shapes.mat(color, roughness, metallic)


static func snow_mat() -> StandardMaterial3D:
	return _cached("snowMat", func() -> StandardMaterial3D: return Shapes.mat("#f7fbff", 1.0))


## 썰매 부품(원점은 바닥 가운데). 요정 두 손에 얹히는 크기
static func part(kind: String) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "part-" + kind
	if kind == "bolt":
		# 큰 금빛 너트 + 나사
		Shapes.put(g, Shapes.cyl(0.2, 0.2, 0.13, 6), _std("#d9b14a", 0.35, 0.7), Vector3(0, 0.065, 0))
		Shapes.put(g, Shapes.cyl(0.08, 0.08, 0.14, 12), _std("#5a4a2a"), Vector3(0, 0.066, 0))
		Shapes.put(g, Shapes.cyl(0.06, 0.06, 0.38, 10), _std("#b9bec6", 0.3, 0.8), Vector3(0.12, 0.08, 0.2), Vector3(0, 0, PI / 2))
	elif kind == "lantern":
		# 썰매 앞에 거는 작은 등(고치면 불이 켜진다)
		var brass: StandardMaterial3D = _std("#c89a3a", 0.4, 0.6)
		Shapes.put(g, Shapes.cyl(0.15, 0.17, 0.06, 8), brass, Vector3(0, 0.03, 0))
		var gm: StandardMaterial3D = Shapes.mat("#ffe9a8", 0.7, 0.0, "#ffb84a", 0.25)
		gm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		gm.albedo_color.a = 0.85
		var glass: MeshInstance3D = Shapes.put(g, Shapes.cyl(0.12, 0.12, 0.26, 8), gm, Vector3(0, 0.19, 0))
		glass.name = "glass"
		Shapes.put(g, Shapes.cyl(0.0, 0.17, 0.14, 8), brass, Vector3(0, 0.39, 0))
		Shapes.put(g, Shapes.torus_xy(0.06, 0.015, 12), brass, Vector3(0, 0.5, 0))
		# 고치면 켜지는 빛 무리
		var tex: ImageTexture = _cached("haloTex", func() -> ImageTexture:
			return Shapes.radial(64, [[0.0, Color8(255, 240, 190, 255)], [0.35, Color8(255, 190, 90, 140)], [1.0, Color8(255, 170, 60, 0)]]))
		var halo: MeshInstance3D = MeshInstance3D.new()
		halo.name = "halo"
		halo.mesh = QuadMesh.new()
		halo.material_override = Shapes.additive(tex, Color.WHITE, true)
		halo.position.y = 0.2
		halo.scale = Vector3.ONE * 1.6
		halo.visible = false
		halo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.add_child(halo)
	else:
		# 썰매 날 조각: 붉은 나무 위 금빛 날, 끝이 말려 있다
		var gold: StandardMaterial3D = _std("#e0b44c", 0.35, 0.6)
		Shapes.put(g, Shapes.box(0.7, 0.08, 0.14), _std("#b2322f"), Vector3(0, 0.1, 0))
		Shapes.put(g, Shapes.box(0.74, 0.04, 0.1), gold, Vector3(0, 0.04, 0))
		Shapes.put(g, RigProps.torus_arc(0.1, 0.03, 6, 12, PI * 1.3), gold, Vector3(0.38, 0.13, 0))
	Shapes.cast_shadows(g)
	return g


## 둥근 눈더미(반지름 r): 큰 덩이 + 작은 덩이 셋
static func snow_heap(r: float) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "SnowHeap"
	var sm: StandardMaterial3D = snow_mat()
	Shapes.put(g, Shapes.sphere(r, 18, 10), sm, Vector3.ZERO, Vector3.ZERO, Vector3(1, 0.55, 1))
	for l: Vector3 in [Vector3(0.7, 0.4, 0.45), Vector3(-0.6, 0.5, 0.4), Vector3(0.1, -0.7, 0.5)]:
		Shapes.put(g, Shapes.sphere(r * l.z, 12, 8), sm, Vector3(l.x * r, 0, l.y * r), Vector3.ZERO, Vector3(1, 0.6, 1))
	Shapes.cast_shadows(g, false)
	return g


## 스케치북이 묻힌 눈더미: 팔수록 낮아지고, 모서리가 살짝 삐져나와 있다
class DigMound:
	extends Node3D

	var heap: Node3D
	var corner: MeshInstance3D
	var r: float

	func _init(radius: float) -> void:
		name = "DigMound"
		r = radius
		heap = Chapter0Props.snow_heap(radius)
		add_child(heap)
		corner = Shapes.put(self, Shapes.box(0.34, 0.03, 0.26), Chapter0Props._std("#2f6fd0"), Vector3(0.15, radius * 0.5, 0.25))
		corner.basis = Basis.from_euler(Vector3(0.5, 0.4, 0.3), EULER_ORDER_XYZ)

	## left: 남은 파기 횟수
	func set_left(left: float, need: float) -> void:
		var k: float = left / need if need != 0.0 else 0.0
		heap.scale = Vector3(0.55 + 0.45 * k, 0.25 + 0.75 * k, 0.55 + 0.45 * k)
		corner.visible = left > 0.0
		corner.position.y = r * 0.5 * (0.3 + 0.7 * k)


static func ice_texture() -> ImageTexture:
	return _cached("ice", func() -> ImageTexture:
		var img: Image = Image.create(256, 256, false, Image.FORMAT_RGBA8)
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 10.0 / 128.0, 0.8, 1.0])
		g.colors = PackedColorArray([Color8(214, 238, 255, 242), Color8(214, 238, 255, 242), Color8(176, 214, 245, 230), Color8(176, 214, 245, 0)])
		for y: int in 256:
			for x: int in 256:
				var d: float = Vector2(x + 0.5 - 128, y + 0.5 - 128).length()
				var c: Color = g.sample(clampf(d / 128.0, 0.0, 1.0))
				c.a *= clampf(126.5 - d, 0.0, 1.0)
				img.set_pixel(x, y, c)
		var crack: Color = Color(1, 1, 1, 0.85)
		for s: Vector3 in [Vector3(40, 70, 60), Vector3(150, 60, 50), Vector3(90, 190, 70), Vector3(190, 170, 40)]:
			var a: Vector2 = Vector2(s.x, s.y)
			var b: Vector2 = a + Vector2(s.z * 0.6, s.z * 0.3)
			var c2: Vector2 = a + Vector2(s.z, s.z * 0.1)
			Shapes.stroke(img, a, b, 3, crack)
			Shapes.stroke(img, b, c2, 3, crack)
		Shapes.fill_ellipse(img, 95, 85, 30, 9, Color(1, 1, 1, 0.7), -0.5)
		return Shapes.texture(img))


## 얼음판: 옅은 푸른 반들반들한 원 + 금 몇 줄
static func ice_patch(r: float) -> MeshInstance3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_texture = ice_texture()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.roughness = 0.08
	m.metallic = 0.15
	var mi: MeshInstance3D = _plane(2.0 * r, 2.0 * r, m, 0.03, 2)
	mi.name = "icePatch"
	return mi


## 손에 쥔 눈뭉치 하나
static func snowball() -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "Snowball"
	mi.mesh = _cached("ballMesh", func() -> Mesh: return Shapes.sphere(0.11, 12, 8))
	mi.material_override = snow_mat()
	return mi
