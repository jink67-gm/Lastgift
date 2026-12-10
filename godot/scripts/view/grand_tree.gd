# 큰 트리(웹판 src/scene/grandTree.ts, 직접 만든 모형): 광장 가운데 마을 트리와 4장 할머니네 트리.
# 층을 쌓은 원뿔이 아니라 진짜 전나무처럼: 줄기에서 돌려나는 가지가 위로 뻗다 끝이 처지고, 가지마다 솔잎 다발 그림.
# 가지 윗면에 눈, 가지 끝에 유리 공·물방울 장식·사탕 지팡이, 안쪽엔 빨간 리본, 금빛 구슬 줄, 전구 줄 셋, 입체 별, 트리 치마.
# 같은 모양끼리는 한 번에 그린다(MultiMesh = 웹판 InstancedMesh). 난수 순서까지 웹판과 같아 같은 자리에 같은 장식이 달린다.
# 색: 정점·인스턴스 색은 웹판처럼 선형 값으로 계산하고, 넣을 때 sRGB로 바꾼다
# (GL Compatibility는 정점·인스턴스 색을 sRGB로 읽는다: vertex_color_is_srgb와 상관없이 0.5 → 화면 #7f).
class_name GrandTree
extends Node3D

const DROOPS: Array[float] = [0.22, 0.34, 0.46]
const ON: Dictionary = {"red": "#ff6b5e", "blue": "#7fc8ff", "yellow": "#ffd36b"}
const DEAD_COL: String = "#2b2724"
## three 점광원 세기 → Godot 에너지(가로등 14 → 2.2와 같은 비)
const LIGHT_K: float = 2.2 / 14.0

var top: float
var bottom: float
var base_r: float
var low: bool
var boughs: Array[Dictionary] = []
var bulbs_list: Array[Dictionary] = []
var _off_col: Dictionary = {}
var _strings: Dictionary = {"red": 0.0, "blue": 0.0, "yellow": 0.0}
var _lit_k: float = 0.0
var _dead: int = -1
var _glows: Dictionary = {}
var _bulb_mm: MultiMesh
## 전구마다 지금 색(선형). 화면 없는 시험에서는 MultiMesh 색을 읽을 수 없어 따로 둔다
var bulb_colors: Array[Color] = []
var _halo_mm: MultiMesh
var _star: Node3D
var _star_mat: StandardMaterial3D
var _inner_mat: StandardMaterial3D
var _star_glow: Sprite3D
var _light: OmniLight3D
## 트리 앞 따뜻한 빛 최대 세기(웹판 30. 광장은 10으로 줄인다)
var light_max: float = 30.0


static func stem_y(u: float, droop: float) -> float:
	return 0.16 * u - droop * u * u


static func _lin(hex: String) -> Color:
	return Color(hex).srgb_to_linear()


## 캐시: 같은 그림·형상은 한 번만 만든다(이 스크립트 자원의 meta. 정적 변수는 끝날 때 자원이 남는다)
static func _cached(key: String, make: Callable) -> Variant:
	var holder: Resource = load("res://scripts/view/grand_tree.gd")
	if not holder.has_meta(key):
		holder.set_meta(key, make.call())
	return holder.get_meta(key)


# ─── 그림 ─────────────────────────────────────────────────


## 전나무 가지 그림(투명 바탕): 가운데 잔가지에서 양옆으로 작은 가지, 가지마다 짧은 솔잎. 왼쪽(u=0)이 줄기 쪽
static func spray_texture() -> ImageTexture:
	return _cached("spray", func() -> ImageTexture:
		var w: int = 512
		var h: int = 256
		var img: Image = Image.create(w, h, false, Image.FORMAT_RGBA8)
		img.fill(Color(0, 0, 0, 0))
		var r: Shapes.Rng = Shapes.Rng.new(4242)
		var cy: float = h / 2.0
		var greens: Callable = func(k: float) -> Color:
			var hh: float = 140.0 - k * 30.0 + (r.next() - 0.5) * 10.0
			var ss: float = 38.0 + k * 14.0
			var ll: float = 16.0 + k * 24.0 + (r.next() - 0.5) * 6.0
			return Shapes.hsl(hh, ss, ll)
		var needles: Callable = func(x0: float, y0: float, ang: float, ln: float, k0: float, dens: float, nl: float) -> void:
			var n: int = int(round(ln / dens))
			for i: int in n:
				var t: float = float(i) / n
				var p: Vector2 = Vector2(x0 + cos(ang) * ln * t, y0 + sin(ang) * ln * t)
				var k: float = minf(1.0, k0 + t * (1.0 - k0) * 0.9)
				var nlen: float = nl * (1.0 - t * 0.35) * (0.8 + r.next() * 0.4)
				for sd: float in [-1.0, 1.0]:
					var a: float = ang + sd * (0.75 + r.next() * 0.35)
					Shapes.stroke(img, p, p + Vector2(cos(a), sin(a)) * nlen, 3.2 - t * 1.2, greens.call(k))
			# 끝 새순 다발
			var e: Vector2 = Vector2(x0 + cos(ang) * ln, y0 + sin(ang) * ln)
			for j: int in 5:
				var a2: float = ang + (j - 2) * 0.28
				Shapes.stroke(img, e, e + Vector2(cos(a2), sin(a2)) * nl * 0.8, 2.6, greens.call(1.0))
		var bark: Color = Color("#4a3524")
		# 옆 가지(앞으로 비스듬히, 끝으로 갈수록 짧게): 먼저 그려 뒤에 깔린다
		var x: float = 30.0
		while x < w - 70:
			var u: float = x / w
			var ln: float = (h * 0.46) * (1.0 - u * 0.55) * (0.8 + r.next() * 0.25)
			for sd: float in [-1.0, 1.0]:
				var ang: float = sd * (0.85 + r.next() * 0.25)
				Shapes.stroke(img, Vector2(x, cy), Vector2(x + cos(ang) * ln, cy + sin(ang) * ln), 3.0, bark)
				needles.call(x, cy, ang, ln, 0.15 + u * 0.4, 6.5, 17.0)
			x += 26.0 + r.next() * 8.0
		# 가운데 잔가지 + 솔잎
		Shapes.stroke(img, Vector2(0, cy), Vector2(w - 10, cy), 6.0, bark)
		needles.call(0.0, cy, 0.0, w - 24.0, 0.1, 6.0, 20.0)
		return Shapes.texture(img))


## 줄무늬(금 띠·반짝이 점) 유리 공 무늬. 흰 바탕이라 공 색으로 물든다
static func ball_stripe_texture() -> ImageTexture:
	return _cached("stripe", func() -> ImageTexture:
		var img: Image = Shapes.image(64, 64, Color.WHITE)
		Shapes.fill_rect(img, 0, 26, 64, 12, Color("#f5d27a"))
		for i: int in 8:
			Shapes.fill_rect(img, i * 8 + 2, 30, 3, 4, Color("#fff6d8"))
		Shapes.fill_rect(img, 0, 18, 64, 2, Color("#e6e6e6"))
		Shapes.fill_rect(img, 0, 44, 64, 2, Color("#e6e6e6"))
		return Shapes.texture(img))


## 사탕 지팡이 줄무늬(비스듬한 빨간 띠)
static func cane_texture() -> ImageTexture:
	return _cached("cane", func() -> ImageTexture:
		var img: Image = Shapes.image(32, 128, Color("#fbf7f2"))
		var red: Color = Color("#d42a2f")
		for yy: int in 128:
			for xx: int in 32:
				# 띠: y0 + 12x/32 ≤ y ≤ y0 + 7 + 12x/32 (y0 = 16의 배수)
				var d: float = fposmod(yy + 0.5 - (xx + 0.5) * 12.0 / 32.0, 16.0)
				if d < 7.0:
					img.set_pixel(xx, yy, red)
		return Shapes.texture(img))


# ─── 형상 ─────────────────────────────────────────────────


## 가지 하나의 모양(+x로 길이 1): 가지 그림 판 몇 장이 줄기 모양(위로 뻗다 처짐)을 따라 휘고, 서로 비스듬히 겹친다. 줄기 쪽은 어둡게(정점 색)
static func bough_mesh(droop: float, seed_v: int, is_low: bool) -> ArrayMesh:
	var r: Shapes.Rng = Shapes.Rng.new(seed_v)
	# [폭, 비틀기(x축), 위아래, 시작 u, 길이 배율]
	var cards: Array = [[0.62, 0.0, 0.0, 0.0, 1.0], [0.5, 1.1, 0.02, 0.18, 0.82]] if is_low else [
		[0.62, 0.0, 0.0, 0.0, 1.0], [0.5, 0.95, 0.025, 0.15, 0.85], [0.5, -0.95, 0.02, 0.22, 0.8], [0.42, 0.25, 0.06, 0.4, 0.62]]
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var base: int = 0
	var seg_x: int = 8
	var seg_y: int = 2
	for c: Array in cards:
		var w: float = c[0]
		var roll: Basis = Basis(Vector3.RIGHT, float(c[1]) + (r.next() - 0.5) * 0.2)
		var dy: float = c[2]
		var u0: float = c[3]
		var k: float = c[4]
		var pts: Array[Vector3] = []
		var uvs: Array[Vector2] = []
		for iy: int in seg_y + 1:
			for ix: int in seg_x + 1:
				var px: float = float(ix) / seg_x - 0.5
				var py: float = w / 2.0 - float(iy) / seg_y * w
				# 웹판 PlaneGeometry(1, w) → rotateX(-π/2): (x, y, 0) → (x, 0, -y) → 비틀기
				var q: Vector3 = roll * Vector3(px, 0, -py)
				var u: float = u0 + (px + 0.5) * k
				var across: float = absf(q.z) / (w / 2.0)
				pts.append(Vector3(u, stem_y(u, droop) + q.y + dy - across * across * 0.06 * (0.4 + u), q.z * (0.75 + 0.35 * u)))
				uvs.append(Vector2(float(ix) / seg_x, float(iy) / seg_y))
		# 면 법선(평균)을 위쪽으로 기울여 판이 고르게 밝게(투명 판끼리 얼룩지지 않게)
		var nrm: Array[Vector3] = []
		nrm.resize(pts.size())
		nrm.fill(Vector3.ZERO)
		var tris: Array[int] = []
		for iy: int in seg_y:
			for ix: int in seg_x:
				var a: int = iy * (seg_x + 1) + ix
				var b: int = a + seg_x + 1
				for t: Array in [[a, a + 1, b], [b, a + 1, b + 1]]:  # Godot 앞면(위에서 시계 방향)이 위를 보게
					var fn: Vector3 = (pts[t[1]] - pts[t[0]]).cross(pts[t[2]] - pts[t[0]])
					for v: int in t:
						nrm[v] += fn
					tris.append_array(t)
		for i: int in pts.size():
			var n0: Vector3 = nrm[i].normalized()
			var shade: float = 0.55 + 0.45 * minf(1.0, (u0 + (float(i % (seg_x + 1)) / seg_x) * k) * 1.2)
			st.set_color(Color(shade, shade, shade).linear_to_srgb())
			st.set_normal(Vector3(n0.x, absf(n0.y) + 1.2, n0.z).normalized())
			st.set_uv(uvs[i])
			st.add_vertex(pts[i])
		for t: int in tris:
			st.add_index(base + t)
		base += pts.size()
	return st.commit()


## 가지 윗면에 얹힌 눈(줄기를 따라 납작한 반구 셋)
static func bough_snow_mesh(droop: float) -> ArrayMesh:
	var parts: Array = []
	var hemi: SphereMesh = Shapes.sphere(1.0, 6, 3, true)
	for j: int in 3:
		var u: float = 0.32 + j * 0.2
		var k: float = 1.15 - j * 0.15
		parts.append([hemi, Transform3D(Basis.from_scale(Vector3(0.15 * k, 0.04 * k, 0.24 * k)), Vector3(u, stem_y(u, droop) + 0.045, 0))])
	return Shapes.merge(parts)


## 입체 별(다섯 뿔, 뿔마다 가운데가 솟은 각진 면). XY 면, 두께 ±depth
static func faceted_star(r: float, depth: float) -> ArrayMesh:
	var outer: Array[Vector3] = []
	for i: int in 10:
		var a: float = PI / 2 + i * PI / 5
		var rr: float = r if i % 2 == 0 else r * 0.42
		outer.append(Vector3(cos(a) * rr, sin(a) * rr, 0))
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for z: float in [depth, -depth]:
		var c: Vector3 = Vector3(0, 0, z)
		for i: int in 10:
			var a: Vector3 = outer[i]
			var b: Vector3 = outer[(i + 1) % 10]
			# 웹판 반시계(앞면) 순서를 Godot 앞면(시계) 순서로 뒤집는다
			var tri: Array = [c, b, a] if z > 0 else [c, a, b]
			var fn: Vector3 = (tri[2] - tri[0]).cross(tri[1] - tri[0]).normalized()
			for p: Vector3 in tri:
				st.set_normal(fn)
				st.add_vertex(p)
	return st.commit()


## 물방울 장식(길쭉한 유리, 아래 끝이 뾰족): 웹판 LatheGeometry(점 15, 12조각)
static func drop_mesh() -> ArrayMesh:
	var prof: Array[Vector2] = []
	for i: int in 15:
		var t: float = i / 14.0
		prof.append(Vector2(sin(PI * pow(t, 0.7)) * (0.5 - 0.3 * t) + 0.001, -t * 2.2))
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var seg: int = 12
	var ring: Callable = func(i: int, j: int) -> Array:
		var a: float = TAU * j / seg
		var p: Vector2 = prof[i]
		var d: Vector2 = prof[mini(i + 1, 14)] - prof[maxi(i - 1, 0)]
		var n2: Vector2 = Vector2(-d.y, d.x).normalized()  # 바깥(반지름 +) 쪽
		return [Vector3(sin(a) * p.x, p.y, cos(a) * p.x), Vector3(sin(a) * n2.x, n2.y, cos(a) * n2.x).normalized()]
	for i: int in 14:
		for j: int in seg:
			for e: Array in [[i, j], [i, j + 1], [i + 1, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]:  # 바깥이 앞면
				var v: Array = ring.call(e[0], e[1])
				st.set_normal(v[1])
				st.add_vertex(v[0])
	return st.commit()


## 빨간 리본: 납작한 고리 둘 + 꼬리 둘 + 가운데 매듭
static func bow_mesh() -> ArrayMesh:
	var parts: Array = []
	var loop: ArrayMesh = Shapes.torus_xy(0.1, 0.035, 12)
	for s: float in [-1.0, 1.0]:
		parts.append([loop, Transform3D(Basis.from_scale(Vector3(1.25, 0.8, 0.5)), Vector3(s * 0.11, 0.02, 0))])
		parts.append([Shapes.box(0.06, 0.24, 0.02), Transform3D(Basis(Vector3.BACK, s * 0.35), Vector3(s * 0.07, -0.13, 0))])
	parts.append([Shapes.sphere(0.05, 8, 6), Transform3D.IDENTITY])
	return Shapes.merge(parts)


## 사탕 지팡이(가지에 걸친 J 모양)
static func cane_mesh() -> ArrayMesh:
	var pts: PackedVector3Array = PackedVector3Array()
	for i: int in 13:
		var t: float = i / 12.0
		if t < 0.6:
			pts.append(Vector3(0, -0.9 + (t / 0.6) * 0.9, 0))
		else:
			var a: float = ((t - 0.6) / 0.4) * PI
			pts.append(Vector3(0.18 - cos(a) * 0.18, sin(a) * 0.18, 0))
	return Shapes.tube(Shapes.catmull(pts, 24), 0.04, 6)


# ─── 짓기 ─────────────────────────────────────────────────


func _env_r(y: float) -> float:
	var k: float = clampf((top - y) / (top - bottom), 0.0, 1.0)
	return maxf(0.12, base_r * pow(k, 0.92))


## 가지 위의 점(u: 줄기를 따라 0~1, 트리 기준)
func _on_bough(b: Dictionary, u: float, dy: float = 0.0) -> Vector3:
	return (b["m"] as Transform3D) * Vector3(u, stem_y(u, DROOPS[b["kind"]]) + dy, 0)


static func _multi(mesh: Mesh, mat: Material, xfs: Array, cols: Array = []) -> MultiMeshInstance3D:
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = not cols.is_empty()
	mm.mesh = mesh
	mm.instance_count = xfs.size()
	for i: int in xfs.size():
		mm.set_instance_transform(i, xfs[i])
		if mm.use_colors:
			mm.set_instance_color(i, (cols[i] as Color).linear_to_srgb())
	var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF  # 그림자는 밑동 둥근 그늘로(가지 수만큼 그리면 느리다)
	return mi


static func _std(color: String, roughness: float, metallic: float = 0.0, emissive: String = "") -> StandardMaterial3D:
	var m: StandardMaterial3D = Shapes.mat(color, roughness, metallic, emissive)
	return m


## opts: height(별 아래까지), baseR(맨 아래 가지 끝 반지름), bottom(맨 아래 가지 높이), wires([{color, off}] 셋), low(저사양)
static func create(opts: Dictionary) -> GrandTree:
	var t: GrandTree = GrandTree.new()
	t._build(opts)
	return t


func _build(opts: Dictionary) -> void:
	name = "grandmaTree"
	low = bool(opts.get("low", false))
	var rand: Shapes.Rng = Shapes.Rng.new(20261204)
	top = float(opts["height"]) - 0.5
	bottom = opts["bottom"]
	base_r = opts["baseR"]
	# 줄기 + 속 그늘(가지 사이로 하늘이 비치지 않게)
	Shapes.put(self, Shapes.cyl(0.07, 0.36, top + 0.3, 10), _std("#5a3a22", 0.95), Vector3(0, (top + 0.3) / 2, 0))
	var core_mesh: CylinderMesh = Shapes.cyl(0.0, base_r * 0.66, top - bottom + 0.6, 14)
	core_mesh.cap_bottom = false
	var core_mat: StandardMaterial3D = PropKit.basic(Color("#08180f"))
	core_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	Shapes.put(self, core_mesh, core_mat, Vector3(0, bottom + (top - bottom + 0.6) / 2 - 0.4, 0))
	# 가지: 층(돌려나기)마다 여러 개. 아래 가지는 더 처지고 위 가지는 위로 뻗는다
	var whorls: int = 16 if low else 20
	for w: int in whorls:
		var k: float = float(w) / (whorls - 1)
		var y: float = bottom + pow(k, 0.92) * (top - bottom - 0.25)
		var rr: float = _env_r(y)
		var n: int = maxi(6, int(round(7 + 10 * (rr / base_r))))
		var off: float = rand.next() * TAU
		for i: int in n:
			var yaw: float = off + (float(i) / n) * TAU + (rand.next() - 0.5) * 0.35
			var kind: int = 2 if k < 0.35 else (1 if k < 0.7 else 0)
			var ln: float = rr * (0.92 + rand.next() * 0.14) + 0.12
			var lift: float = (0.06 if k < 0.35 else (0.16 if k < 0.7 else 0.42)) + (rand.next() - 0.5) * 0.12  # 위로 들린 각
			var q: Basis = Basis.from_euler(Vector3(0, -yaw, lift), EULER_ORDER_YXZ)
			q = q * Basis(Vector3.RIGHT, (rand.next() - 0.5) * 0.5)  # 가지 자체를 조금 비튼다
			var pos: Vector3 = Vector3(cos(yaw) * 0.12, y + (rand.next() - 0.5) * 0.12, sin(yaw) * 0.12)
			var scl: Vector3 = Vector3(ln, ln * 0.9, ln * (0.85 + rand.next() * 0.3))
			boughs.append({"m": Transform3D(q * Basis.from_scale(scl), pos), "kind": kind, "y": y, "yaw": yaw, "len": ln})
	var foliage: StandardMaterial3D = StandardMaterial3D.new()
	foliage.vertex_color_use_as_albedo = true
	foliage.albedo_texture = spray_texture()
	foliage.alpha_scissor_threshold = 0.42
	foliage.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	foliage.roughness = 0.85
	foliage.cull_mode = BaseMaterial3D.CULL_DISABLED
	foliage.emission_enabled = true
	foliage.emission = Color("#08160e")
	var snow_mat: StandardMaterial3D = _std("#f5f8fd", 1.0, 0.0, "#151b27")
	for kind: int in DROOPS.size():
		var bm: ArrayMesh = _cached("bough_%d_%s" % [kind, low], func() -> ArrayMesh: return bough_mesh(DROOPS[kind], 100 + kind, low))
		var sm: ArrayMesh = _cached("snow_%d" % kind, func() -> ArrayMesh: return bough_snow_mesh(DROOPS[kind]))
		var xfs: Array = []
		var cols: Array = []
		var snow_xfs: Array = []
		for b: Dictionary in boughs:
			if b["kind"] != kind:
				continue
			xfs.append(b["m"])
			var v: float = 0.72 + rand.next() * 0.26
			var cr: float = v * (0.95 + rand.next() * 0.08)
			var cb: float = v * (0.92 + rand.next() * 0.1)
			cols.append(Color(cr, v, cb))
			if rand.next() < 0.62:
				snow_xfs.append(b["m"])
		add_child(_multi(bm, foliage, xfs, cols))
		add_child(_multi(sm, snow_mat, snow_xfs))
	_ornaments(rand)
	_beads()
	_bulbs(opts["wires"])
	_top_and_skirt()
	_light = OmniLight3D.new()
	_light.light_color = Color("#ffcf7a")
	_light.omni_range = 14.0
	_light.omni_attenuation = 1.6
	_light.position = Vector3(0, float(opts["height"]) * 0.45, 2.8)
	add_child(_light)
	_apply()


func _ornaments(rand: Shapes.Rng) -> void:
	# 바깥쪽 가지(가지 끝이 바깥 껍질 근처)만 장식 자리로
	var outer_b: Array[Dictionary] = []
	for b: Dictionary in boughs:
		if float(b["len"]) > _env_r(b["y"]) * 0.95:
			outer_b.append(b)
	var used: Dictionary = {}
	var pick: Callable = func(want: Callable) -> Dictionary:
		var pool: Array[Dictionary] = []
		for b: Dictionary in outer_b:
			if not used.has(b) and want.call(b):
				pool.append(b)
		var idx: int = int(floor(rand.next() * pool.size()))
		if pool.is_empty():
			return {}
		used[pool[idx]] = true
		return pool[idx]
	var hooks: Array = []
	var hang: Callable = func(at: Vector3, drop: float) -> Vector3:
		hooks.append(Transform3D(Basis.from_scale(Vector3(1, drop, 1)), Vector3(at.x, at.y - drop / 2, at.z)))
		return Vector3(at.x, at.y - drop, at.z)
	# 유리 공: 매끈(금속 광택)·줄무늬 두 가지, 크기 셋. 고리(금 꼭지) + 가는 걸이줄
	var deco: Array = ["#b3122a", "#c9962e", "#dfe3ea", "#7a1428", "#1f5a8a", "#b3122a", "#c9962e", "#2f6b4a"]
	var n_ball: int = 64 if low else 96
	var plain_x: Array = []
	var plain_c: Array = []
	var stripe_x: Array = []
	var stripe_c: Array = []
	var caps: Array = []
	for i: int in n_ball:
		var b: Dictionary = pick.call(func(_b: Dictionary) -> bool: return true)
		if b.is_empty():
			break
		var u: float = 0.72 + rand.next() * 0.2
		var size_k: float = 0.22 if rand.next() < 0.25 else (0.17 if rand.next() < 0.6 else 0.13)
		var sc: float = size_k * minf(1.2, 0.75 + float(b["len"]) / base_r * 0.4)
		var cap_at: Vector3 = hang.call(_on_bough(b, u, -0.02), 0.08 + rand.next() * 0.06)
		var center: Vector3 = Vector3(cap_at.x, cap_at.y - sc * 1.05, cap_at.z)
		var stripe: bool = rand.next() < 0.35
		var xf: Transform3D = Transform3D(Basis.from_scale(Vector3.ONE * sc), center)
		var col: Color = _lin(deco[int(floor(rand.next() * deco.size()))])
		if stripe:
			stripe_x.append(xf)
			stripe_c.append(col)
		else:
			plain_x.append(xf)
			plain_c.append(col)
		caps.append(Transform3D(Basis.from_scale(Vector3.ONE * sc * 0.7), Vector3(cap_at.x, cap_at.y - sc * 0.05, cap_at.z)))
	# 물방울 장식
	var drop_x: Array = []
	var drop_c: Array = []
	var drop_cols: Array = ["#c9962e", "#b3122a", "#dfe3ea", "#1f5a8a"]
	for i: int in 16:
		var b: Dictionary = pick.call(func(bb: Dictionary) -> bool: return int(bb["kind"]) < 2)
		if b.is_empty():
			break
		var cap_at: Vector3 = hang.call(_on_bough(b, 0.62 + rand.next() * 0.2, -0.02), 0.1)
		var sc: float = 0.13 + rand.next() * 0.04
		drop_x.append(Transform3D(Basis.from_scale(Vector3.ONE * sc), Vector3(cap_at.x, cap_at.y - 0.02, cap_at.z)))
		drop_c.append(_lin(drop_cols[i % 4]))
		caps.append(Transform3D(Basis.from_scale(Vector3.ONE * sc * 0.4), Vector3(cap_at.x, cap_at.y + 0.02, cap_at.z)))
	# 사탕 지팡이(가지에 걸친 J 모양)
	var cane_x: Array = []
	for i: int in 12:
		var b: Dictionary = pick.call(func(bb: Dictionary) -> bool: return int(bb["kind"]) > 0)
		if b.is_empty():
			break
		var at: Vector3 = _on_bough(b, 0.55 + rand.next() * 0.2, 0.02)
		cane_x.append(Transform3D(Basis(Vector3.UP, -float(b["yaw"]) + PI / 2).scaled_local(Vector3.ONE * 0.9), Vector3(at.x, at.y - 0.17, at.z)))
	var cane_mat: StandardMaterial3D = Shapes.tex_mat(cane_texture(), 0.35, Vector2(1, 3))
	add_child(_multi(cane_mesh(), cane_mat, cane_x))
	# 빨간 리본(가지 사이 안쪽)
	var bow_x: Array = []
	for i: int in 14:
		var b: Dictionary = boughs[int(floor(rand.next() * boughs.size()))]
		if float(b["y"]) > top - 0.8:
			continue
		var at: Vector3 = _on_bough(b, 0.78, 0.04)
		bow_x.append(Transform3D(Basis(Vector3.UP, -float(b["yaw"]) + PI / 2).scaled_local(Vector3.ONE * 1.3), at))
	add_child(_multi(bow_mesh(), _std("#b51d2a", 0.55), bow_x))
	var ball: SphereMesh = Shapes.sphere(1.0, 12, 8)
	var plain_m: StandardMaterial3D = _std("#ffffff", 0.12, 0.65)
	plain_m.vertex_color_use_as_albedo = true
	add_child(_multi(ball, plain_m, plain_x, plain_c))
	var stripe_m: StandardMaterial3D = Shapes.tex_mat(ball_stripe_texture(), 0.2)
	stripe_m.metallic = 0.45
	stripe_m.vertex_color_use_as_albedo = true
	add_child(_multi(ball, stripe_m, stripe_x, stripe_c))
	add_child(_multi(Shapes.cyl(0.3, 0.34, 0.32, 8), _std("#d8b55a", 0.3, 0.85), caps))
	add_child(_multi(Shapes.cyl(0.006, 0.006, 1.0, 3), _std("#c8c8c8", 0.3, 0.8), hooks))
	var drop_m: StandardMaterial3D = _std("#ffffff", 0.1, 0.7)
	drop_m.vertex_color_use_as_albedo = true
	drop_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	add_child(_multi(drop_mesh(), drop_m, drop_x, drop_c))


## 금빛 구슬 줄: 가지 끝을 잇는 늘어진 고리(위에서 아래로 감기며 내려온다)
func _beads() -> void:
	var beads: Array = []
	var turns: float = 3.2
	var anchors: int = 30
	var anchor: Callable = func(i: int) -> Vector3:
		var k: float = float(i) / anchors
		var y: float = top - 0.9 - k * (top - bottom - 1.2)
		var a: float = k * turns * TAU + 0.6
		var rr: float = _env_r(y) * 1.0 + 0.04
		return Vector3(cos(a) * rr, y, sin(a) * rr)
	for i: int in anchors:
		var a: Vector3 = anchor.call(i)
		var b: Vector3 = anchor.call(i + 1)
		var ln: float = a.distance_to(b)
		var sag: float = 0.12 + ln * 0.18
		var nb: int = maxi(4, int(round(ln / 0.085)))
		for k: int in nb:
			var t: float = float(k) / nb
			var p: Vector3 = a.lerp(b, t)
			# 처진 만큼 바깥으로도 조금(가지 위에 얹혀 늘어진다)
			var out: float = Vector2(p.x, p.z).length()
			var rr: float = maxf(out, _env_r(p.y) + 0.05)
			p.x *= rr / out
			p.z *= rr / out
			p.y -= sag * 4 * t * (1 - t)
			beads.append(Transform3D(Basis.IDENTITY, p))
	# 웹판 정이십면체(지름 0.076) → 낮은 다각형 공
	add_child(_multi(Shapes.sphere(0.038, 6, 4), _std("#e9c35c", 0.25, 0.9), beads))


## 전구 줄 셋: 가지 위(끝에서 조금 안쪽)에 얹힌 전구 알 + 초록 소켓. 아래에서 위로 순서를 기억(불 켜기 진행)
func _bulbs(wires: Array) -> void:
	var per_string: int = 34
	var all_b: Array[Dictionary] = []
	for b: Dictionary in boughs:
		if float(b["len"]) > _env_r(b["y"]) * 0.85:
			all_b.append(b)
	var taken: Dictionary = {}
	for wi: int in wires.size():
		var w: Dictionary = wires[wi]
		_off_col[w["color"]] = _lin(w["off"])
		for i: int in per_string:
			var k: float = float(i) / (per_string - 1)
			var y: float = bottom + 0.15 + k * (top - bottom - 0.5)
			var a: float = k * TAU * 4.2 + (wi * TAU) / 3.0
			# 그 높이·방향에 가장 가까운 비어 있는 가지
			var best: Dictionary = {}
			var bd: float = INF
			for b: Dictionary in all_b:
				if taken.has(b):
					continue
				var dy: float = (float(b["y"]) - y) / (top - bottom)
				var da: float = atan2(sin(float(b["yaw"]) - a), cos(float(b["yaw"]) - a))
				var d: float = dy * dy * 40.0 + da * da
				if d < bd:
					bd = d
					best = b
			if best.is_empty():
				continue
			taken[best] = true
			var p: Vector3 = _on_bough(best, 0.8, 0.07)
			bulbs_list.append({"color": w["color"], "h": (p.y - bottom) / (top - bottom), "idx": bulbs_list.size(), "p": p})
	var bulb_xf: Array = []
	var sock_xf: Array = []
	var cols: Array = []
	var halo_xf: Array = []
	for b: Dictionary in bulbs_list:
		var p: Vector3 = b["p"]
		bulb_xf.append(Transform3D(Basis.IDENTITY, p))
		sock_xf.append(Transform3D(Basis.IDENTITY, Vector3(p.x, p.y - 0.09, p.z)))
		halo_xf.append(Transform3D(Basis.IDENTITY, Vector3(p.x * 1.02, p.y, p.z * 1.02)))
		cols.append(Color.WHITE)
	var bulb_mesh: ArrayMesh = Shapes.merge([[Shapes.sphere(0.07, 8, 6), Transform3D(Basis.from_scale(Vector3(1, 1.55, 1)), Vector3.ZERO)]])
	var bulb_mat: StandardMaterial3D = PropKit.basic(Color.WHITE)
	bulb_mat.vertex_color_use_as_albedo = true
	var bulbs_mi: MultiMeshInstance3D = _multi(bulb_mesh, bulb_mat, bulb_xf, cols)
	bulbs_mi.name = "TreeBulbs"
	_bulb_mm = bulbs_mi.multimesh
	bulb_colors.resize(bulbs_list.size())
	add_child(bulbs_mi)
	add_child(_multi(Shapes.cyl(0.03, 0.035, 0.06, 6), _std("#1d3a26", 0.6), sock_xf))
	# 전구 빛 번짐(웹판 Points 크기 0.85 → 화면을 보는 판)
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(0.85, 0.85)
	var halo_mat: StandardMaterial3D = Shapes.additive(Shapes.glow_texture(), Color(1, 1, 1, 0.65), true)
	halo_mat.vertex_color_use_as_albedo = true
	var halo: MultiMeshInstance3D = _multi(quad, halo_mat, halo_xf, cols.duplicate())
	halo.name = "treeBulbGlow"
	_halo_mm = halo.multimesh
	add_child(halo)


## 꼭대기: 뾰족한 끝순 + 입체 별(금) + 안쪽 작은 별 + 후광 / 밑: 트리 치마(붉은 천 + 흰 털 테두리)
func _top_and_skirt() -> void:
	Shapes.put(self, Shapes.cyl(0.0, 0.1, 0.9, 6), _std("#2b6a45", 0.9), Vector3(0, top + 0.3, 0))
	_star_mat = _std("#c9a64a", 0.25, 0.75, "#ffbf2e")
	_inner_mat = _std("#fff2c4", 0.2, 0.5, "#ffe08a")
	_star = Node3D.new()
	_star.name = "treeStar"
	_star.position.y = top + 0.95
	Shapes.put(_star, faceted_star(0.62, 0.17), _star_mat)
	Shapes.put(_star, faceted_star(0.3, 0.2), _inner_mat)
	add_child(_star)
	_star_glow = Sprite3D.new()
	_star_glow.texture = Shapes.glow_texture()
	_star_glow.pixel_size = 3.4 / 64.0
	_star_glow.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_star_glow.modulate = Color("#ffd36b")
	_star_glow.shaded = false
	_star_glow.no_depth_test = false
	_star_glow.alpha_cut = SpriteBase3D.ALPHA_CUT_DISABLED
	_star_glow.position.y = _star.position.y
	_star_glow.material_override = Shapes.additive(Shapes.glow_texture(), Color("#ffd36b"), true)
	add_child(_star_glow)
	# 치마: 가장자리가 물결치는 원판
	var skirt_r: float = base_r
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_normal(Vector3.UP)
	var seg: int = 48
	for i: int in seg:
		var a0: float = TAU * i / seg
		var a1: float = TAU * (i + 1) / seg
		var p0: Vector3 = Vector3(cos(a0), 0, -sin(a0)) * skirt_r * (1.0 + 0.04 * sin(a0 * 12))
		var p1: Vector3 = Vector3(cos(a1), 0, -sin(a1)) * skirt_r * (1.0 + 0.04 * sin(a1 * 12))
		for p: Vector3 in [Vector3.ZERO, p1, p0]:
			st.add_vertex(p)
	var skirt_mat: StandardMaterial3D = _std("#8f1c24", 0.9)
	skirt_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var skirt: MeshInstance3D = Shapes.put(self, st.commit(), skirt_mat, Vector3(0, 0.03, 0))
	skirt.set_meta("flat", true)
	Shapes.put(self, RigProps.torus_flat(skirt_r, 0.12, 48), _std("#f7f4ee", 1.0), Vector3(0, 0.06, 0))


# ─── 불 켜기 ─────────────────────────────────────────────────


func _apply() -> void:
	for i: int in bulbs_list.size():
		var b: Dictionary = bulbs_list[i]
		# 아래에서 위로 한 알씩 번져 켜진다(나간 전구는 덧불만)
		var up: float = clampf((_lit_k * 1.06 - float(b["h"])) / 0.06, 0.0, 1.0)
		var gl: Variant = _glows.get(i)
		var base: float = 0.0 if i == _dead else maxf(float(_strings[b["color"]]), up)
		var gk: float = 0.0 if gl == null else float(gl["k"])
		var on: float = maxf(base, gk)
		var col: Color = _lin(ON[b["color"]])
		if gl != null and gk > base and gl["tint"] != null:
			col = gl["tint"]
		var off: Color = _lin(DEAD_COL) if i == _dead else _off_col[b["color"]]
		bulb_colors[i] = off.lerp(col, on)
		_bulb_mm.set_instance_color(i, bulb_colors[i].linear_to_srgb())
		_halo_mm.set_instance_color(i, Color(col.r * on, col.g * on, col.b * on, 1.0).linear_to_srgb())
	var s: float = clampf((_lit_k - 0.94) / 0.06, 0.0, 1.0)  # 전구가 다 켜진 뒤 별
	_star_mat.emission_energy_multiplier = 1.6 * s
	_inner_mat.emission_energy_multiplier = 2.4 * s
	_star.scale = Vector3.ONE * (1.0 + 0.25 * sin(PI * s))
	var gm: StandardMaterial3D = _star_glow.material_override as StandardMaterial3D
	gm.albedo_color = Color(gm.albedo_color, 0.75 * s)
	_star_glow.visible = s > 0.0
	_light.light_energy = light_max * _lit_k * LIGHT_K
	_light.visible = _light.light_energy > 0.0


func set_string(c: String, k: float) -> void:
	if _strings[c] == k:
		return
	_strings[c] = k
	_apply()


func set_lit(k: float) -> void:
	if _lit_k == k:
		return
	_lit_k = k
	_apply()


## 나간 전구(-1 = 없음): 불이 켜져도 어둡게 탄 채로 있다
func set_dead(i: int) -> void:
	if _dead == i:
		return
	_dead = i
	_apply()


## 전구마다 덧불(list: [{i, k, tint?}]): 부를 때마다 통째로 바꾼다
func set_glows(list: Array) -> void:
	if list.is_empty() and _glows.is_empty():
		return
	_glows.clear()
	for q: Dictionary in list:
		if float(q["k"]) > 0.0:
			_glows[int(q["i"])] = {"k": minf(1.0, float(q["k"])), "tint": _lin(q["tint"]) if q.has("tint") else null}
	_apply()


## 줄 c의 전구 번호(아래 → 위)
func string_bulbs(c: String) -> Array[int]:
	var l: Array[Dictionary] = []
	for b: Dictionary in bulbs_list:
		if b["color"] == c:
			l.append(b)
	l.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return float(x["h"]) < float(y["h"]))
	var out: Array[int] = []
	for b: Dictionary in l:
		out.append(b["idx"])
	return out


func _xf() -> Transform3D:
	return global_transform if is_inside_tree() else transform


## 전구 하나의 월드 자리
func bulb_at(i: int) -> Vector3:
	return _xf() * (bulbs_list[i]["p"] as Vector3)


func bulbs() -> Array[Vector3]:
	var out: Array[Vector3] = []
	for b: Dictionary in bulbs_list:
		out.append(_xf() * (b["p"] as Vector3))
	return out


## 월드 자리 p에 가장 가까운 c색 전구(트리 기준 높이 max_y 아래)
func nearest_bulb(c: String, p: Vector3, max_y: float) -> int:
	var local: Vector3 = _xf().affine_inverse() * p
	var best: int = -1
	var bd: float = INF
	for b: Dictionary in bulbs_list:
		if b["color"] != c or (b["p"] as Vector3).y > max_y:
			continue
		var d: float = (b["p"] as Vector3).distance_to(local)
		if d < bd:
			bd = d
			best = b["idx"]
	return best
