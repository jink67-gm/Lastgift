# 광장 꾸밈(판정 없음, 웹판 src/scene/plazaDressing.ts):
#   다진 눈길 · 썰매 날 자국 · 쌓인 눈(벽 밑·벤치 다리·울타리) · 물체가 바닥에 닿는 그늘 · 가장자리 울타리와 눈둑
#   · 골목 입구 우편함 · 둥근 광장 둘레 눈둑 · 눈 사이로 드러난 돌판 · 카메라 쪽 낮은 돌담 · 닫힌 노점 · 먼 마을 지붕.
# 외부 재료(CC0, ASSET_LICENSES.md): Poly Haven Snow 02 · Cobblestone Floor 001(웹판과 같은 512 px 파일),
#   Tiny Treats Homely House(울타리·우편함).
# 캔버스 그림(길·날 홈·발자국·그늘)은 같은 그림을 Image로 그린다. 저사양(low)은 눈결·포석 그림을 뺀다.
# 골목 집(alleyHouse)·돌담(stoneWall)은 웹판에서도 0장 배경·1~4장이 쓰므로 그 단계에서 옮긴다.
class_name PlazaDressing
extends RefCounted

const C: Dictionary = {
	"snowLit": "#fbf8f2",
	"drift": "#fdfcf8",
	"packed": "#bfcadb",
	"stone": "#8e98aa",
	"groove": "#9aa9c2",
	"contact": "#5d6c8c",
	"farRoof": "#d3dceb",
	"farWall": "#46557a",
}
const TEX_DIR: String = "res://assets/textures/polyhaven/"


## 웹판 곳곳의 (seed * 16807) % 2147483647 난수
class Park:
	var s: int

	func _init(seed_v: int) -> void:
		s = seed_v

	func next() -> float:
		s = (s * 16807) % 2147483647
		return s / 2147483647.0


static func _data(key: String) -> Variant:
	return GameData.get_value("data_plaza", key)


static func _town(key: String) -> Variant:
	return GameData.get_value("data_townScale", key)


static func _cached(key: String, make: Callable) -> Variant:
	var holder: Resource = load("res://scripts/view/plaza_dressing.gd")
	if not holder.has_meta(key):
		holder.set_meta(key, make.call())
	return holder.get_meta(key)


static func _v(p: Dictionary) -> Vector3:
	return Vector3(float(p["x"]), 0, float(p["z"]))


static func _flat_mat(color: Color, tex: Texture2D, opacity: float = 1.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.albedo_color = Color(color, opacity)
	m.albedo_texture = tex
	return m


static func _no_cast(n: Node) -> void:
	Shapes.cast_shadows(n, false)


# ─── 곡선 ─────────────────────────────────────────────────


## 웹판 CatmullRomCurve3(points, false, 'centripetal')를 길이 기준으로 n + 1점 고른다 → [점들, 접선들, 전체 길이]
static func curve_at(pts: Array[Vector3], n: int) -> Array:
	var dense: PackedVector3Array = PackedVector3Array()
	var seg: int = pts.size() - 1
	var per: int = 40
	for k: int in seg:
		var p0: Vector3 = pts[k - 1] if k > 0 else pts[0] * 2.0 - pts[1]
		var p1: Vector3 = pts[k]
		var p2: Vector3 = pts[k + 1]
		var p3: Vector3 = pts[k + 2] if k + 2 <= seg else pts[seg] * 2.0 - pts[seg - 1]
		var dt0: float = pow(p0.distance_squared_to(p1), 0.25)
		var dt1: float = pow(p1.distance_squared_to(p2), 0.25)
		var dt2: float = pow(p2.distance_squared_to(p3), 0.25)
		if dt1 < 1e-4:
			dt1 = 1.0
		if dt0 < 1e-4:
			dt0 = dt1
		if dt2 < 1e-4:
			dt2 = dt1
		var t1: Vector3 = ((p1 - p0) / dt0 - (p2 - p0) / (dt0 + dt1) + (p2 - p1) / dt1) * dt1
		var t2: Vector3 = ((p2 - p1) / dt1 - (p3 - p1) / (dt1 + dt2) + (p3 - p2) / dt2) * dt1
		var c2: Vector3 = -3.0 * p1 + 3.0 * p2 - 2.0 * t1 - t2
		var c3: Vector3 = 2.0 * p1 - 2.0 * p2 + t1 + t2
		for i: int in per:
			var t: float = float(i) / per
			dense.append(p1 + t1 * t + c2 * t * t + c3 * t * t * t)
	dense.append(pts[seg])
	var total: float = 0.0
	for i: int in range(1, dense.size()):
		total += dense[i].distance_to(dense[i - 1])
	var at: PackedVector3Array = Shapes.resample(dense, n)
	var fine: PackedVector3Array = Shapes.resample(dense, n * 8)
	var tans: Array[Vector3] = []
	for i: int in n + 1:
		var j: int = i * 8
		var a: Vector3 = fine[maxi(j - 1, 0)]
		var b: Vector3 = fine[mini(j + 1, fine.size() - 1)]
		tans.append((b - a).normalized())
	return [at, tans, total]


static func _pts(list: Array) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for p: Variant in list:
		out.append(p if p is Vector3 else _v(p))
	return out


## 땅 위 곡선을 따라가는 띠. u = 폭 방향 0~1, v = 길이(m) / tile(웹판 그림과 같은 줄이 보이게 v를 뒤집는다)
static func ribbon(points: Array, width: float, tile: float, y: float) -> ArrayMesh:
	var pts: Array[Vector3] = _pts(points)
	var probe: Array = curve_at(pts, 8)
	var n: int = maxi(8, int(ceil(float(probe[2]) / 0.4)))
	var cv: Array = curve_at(pts, n)
	var at: PackedVector3Array = cv[0]
	var tans: Array[Vector3] = cv[1]
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_normal(Vector3.UP)
	var run: float = 0.0
	for i: int in n + 1:
		var p: Vector3 = at[i]
		if i > 0:
			run += p.distance_to(at[i - 1])
		var nrm: Vector3 = Vector3(-tans[i].z, 0, tans[i].x).normalized()
		for s: float in [-1.0, 1.0]:
			st.set_uv(Vector2(0.0 if s < 0 else 1.0, 1.0 - run / tile))
			st.add_vertex(Vector3(p.x, y, p.z) + nrm * (width / 2.0) * s)
	for i: int in n:
		var a: int = i * 2
		# Godot 앞면 = 위에서 볼 때 시계 방향(뒷면이면 양면 재질이 법선을 뒤집어 어둡게 그린다)
		for k: int in [a, a + 2, a + 1, a + 1, a + 2, a + 3]:
			st.add_index(k)
	return st.commit()


# ─── 그림 ─────────────────────────────────────────────────


## 물체가 바닥에 닿는 그늘 그림. 웹판은 하얀 바탕 그러데이션을 alphaMap(초록 채널)으로 써서 실제로는
## 가장자리만 살짝 풀린 고른 타원으로 보인다 → 같은 모양으로(가장자리 1.5 px만 부드럽게)
static func contact_texture() -> ImageTexture:
	return _cached("contact", func() -> ImageTexture:
		var img: Image = Image.create(64, 64, false, Image.FORMAT_RGBA8)
		for y: int in 64:
			for x: int in 64:
				var d: float = Vector2(x + 0.5 - 32, y + 0.5 - 32).length()
				img.set_pixel(x, y, Color(1, 1, 1, clampf((32.0 - d) / 1.5, 0.0, 1.0)))
		return Shapes.texture(img))


## 가운데가 진하고 가장자리가 투명한 그늘(물체가 바닥에 닿는 곳). 바닥에 눕힌 판(w: x, d: z)
static func contact_shadow(w: float, d: float, opacity: float = 0.32) -> MeshInstance3D:
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(w, d)
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = pm
	m.material_override = _flat_mat(Color(C["contact"]), contact_texture(), opacity)
	m.position.y = 0.007
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.set_meta("flat", true)
	return m


## 다진 눈길 그림(128 × 512 = 폭 2.2 m × 길이 8.8 m): 회청색 눈, 가운데에만 둥근 포석 윗면 16개
static func packed_path_texture(with_cobble: bool) -> ImageTexture:
	return _cached("path_%s" % with_cobble, func() -> ImageTexture:
		var w: int = 128
		var h: int = 512
		# 1) 폭 방향 그러데이션
		var across: Gradient = Gradient.new()
		across.offsets = PackedFloat32Array([0.0, 0.22, 0.5, 0.78, 1.0])
		var a0: Color = Color8(191, 202, 219, 0)
		var a1: Color = Color8(191, 202, 219, 191)
		across.colors = PackedColorArray([a0, a1, Color8(184, 196, 214, 242), a1, a0])
		var img: Image = Image.create(w, h, false, Image.FORMAT_RGBA8)
		for x: int in w:
			var c: Color = across.sample((x + 0.5) / w)
			for y: int in h:
				img.set_pixel(x, y, c)
		# 2) 돌 그림: 2 m 포석 사진을 116 px로 깔고 밝은 청회색으로 덮는다(대비 낮게)
		var stones: Image = Image.create(w, h, false, Image.FORMAT_RGBA8)
		if with_cobble:
			var tex: Texture2D = load(TEX_DIR + "cobblestone_floor_001_diff_512.jpg")
			var cob: Image = tex.get_image()
			if cob.is_compressed():
				cob.decompress()
			cob.convert(Image.FORMAT_RGBA8)
			cob.resize(116, 116, Image.INTERPOLATE_BILINEAR)
			var tint: Color = Color8(205, 214, 230)
			for yy: int in range(0, h, 116):
				for xx: int in range(-20, w, 116):
					stones.blit_rect(cob, Rect2i(0, 0, 116, 116), Vector2i(xx, yy))
			for y: int in h:
				for x: int in w:
					var s: Color = stones.get_pixel(x, y)
					stones.set_pixel(x, y, Color(s.lerp(tint, 0.8), 1.0))  # Godot판: 웹판(0.68)보다 옅게. 진하면 눈길에 얼룩처럼 보였다
		else:
			stones.fill(Color(C["stone"]))
		# 3) 돌 자리(가장자리 부드러운 둥근 덩이, 위아래로 이어지게)
		var mask: PackedFloat32Array = PackedFloat32Array()
		mask.resize(w * h)
		var rnd: Park = Park.new(7)
		for i: int in 16:
			var cx: float = w * (0.34 + rnd.next() * 0.32)
			var cy: float = rnd.next() * h
			var r: float = 8.0 + rnd.next() * 6.0
			for dy: float in [-h, 0.0, h]:
				for y: int in range(maxi(0, int(cy + dy - r)), mini(h, int(cy + dy + r) + 2)):
					for x: int in range(maxi(0, int(cx - r)), mini(w, int(cx + r) + 2)):
						var t: float = Vector2(x + 0.5 - cx, y + 0.5 - cy - dy).length() / r
						if t >= 1.0:
							continue
						var a: float = lerpf(0.7, 0.45, t / 0.7) if t < 0.7 else lerpf(0.45, 0.0, (t - 0.7) / 0.3)
						var k: int = y * w + x
						mask[k] = mask[k] + a * (1.0 - mask[k])
		# 4) 길 위에 돌(마스크만큼) → 돌 윗면 아래 3 px 그늘(웹판: 검은 마스크를 3 px 올려 35%로 덮기)
		for y: int in h:
			for x: int in w:
				var k: int = y * w + x
				var base: Color = img.get_pixel(x, y)
				var m: float = mask[k]
				if m > 0.0:
					var s: Color = stones.get_pixel(x, y)
					var oa: float = m + base.a * (1.0 - m)
					var rgb: Color = (s * m + base * base.a * (1.0 - m)) / maxf(oa, 1e-6)
					base = Color(rgb.r, rgb.g, rgb.b, oa)
				var below: int = y + 3
				if below < h:
					var sh: float = 0.18 * mask[below * w + x]
					base = Color(base.r * (1.0 - sh), base.g * (1.0 - sh), base.b * (1.0 - sh), base.a)
				img.set_pixel(x, y, base)
		return Shapes.texture(img))


## 날 홈 하나: 가운데 그늘진 홈 + 양옆 밝은 턱. 그림 아래쪽(y 255)이 깊다
static func groove_texture() -> ImageTexture:
	return _cached("groove", func() -> ImageTexture:
		var img: Image = Image.create(32, 256, false, Image.FORMAT_RGBA8)
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.18, 0.38, 0.62, 0.82, 1.0])
		for y: int in 256:
			var depth: float = 0.25 + 0.75 * (y / 255.0)
			var wa: float = 0.7 * depth
			var ba: float = 0.75 * depth
			var blue: Color = Color8(130, 148, 178)
			g.colors = PackedColorArray([Color(1, 1, 1, 0), Color(1, 1, 1, wa), Color(blue, ba), Color(blue, ba), Color(1, 1, 1, wa), Color(1, 1, 1, 0)])
			for x: int in 32:
				img.set_pixel(x, y, g.sample((x + 0.5) / 32.0))
		return Shapes.texture(img))


## 요정 발자국 줄 그림(32 × 512 ≈ 바닥 5 m): 좌우 번갈아 열네 개, 중간에 한 번 끊김
static func print_texture() -> ImageTexture:
	return _cached("prints", func() -> ImageTexture:
		var img: Image = Image.create(32, 512, false, Image.FORMAT_RGBA8)
		var rnd: Park = Park.new(11)
		var y: float = 14.0
		for i: int in 16:
			y += 26.0 + rnd.next() * 12.0
			if y > 500:
				break
			if i == 9:
				continue
			var left: bool = i % 2 == 0
			var x: float = (10.0 if left else 22.0) + (rnd.next() - 0.5) * 3.0
			var rot: float = (-0.12 if left else 0.12) + (rnd.next() - 0.5) * 0.2
			var col: Color = Color8(150, 166, 196)  # Godot판: 옅게(진하면 흙얼룩처럼 보인다)
			col.a = 0.3 + rnd.next() * 0.2
			var rx: float = 3.6 + rnd.next() * 0.8
			var ry: float = 6.2 + rnd.next() * 1.2
			Shapes.fill_ellipse(img, x, y, rx, ry, col, rot)
		return Shapes.texture(img))


# ─── 길·자국 ─────────────────────────────────────────────


## 다진 눈길(path: {width, points})
static func packed_path(path: Dictionary, detail: String) -> MeshInstance3D:
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = ribbon(path["points"], float(path["width"]), 8.8, 0.006)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_texture = packed_path_texture(detail != "low")
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.roughness = 0.9
	mat.render_priority = 1
	m.material_override = mat
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.set_meta("flat", true)
	return m


## 요정 발자국 줄(실제로 오가는 곳에만)
static func footprints(points: Array) -> MeshInstance3D:
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = ribbon(points, 0.42, 5.0, 0.01)
	var mat: StandardMaterial3D = _flat_mat(Color.WHITE, print_texture(), 0.8)
	mat.render_priority = 2
	m.material_override = mat
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.set_meta("flat", true)
	return m


## 썰매 날 자국 둘 + 썰매 앞에 밀려 모인 눈 + 날 아래 그늘
static func sleigh_trail(sleigh: Dictionary) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = "SleighTrail"
	var yaw: float = float(sleigh.get("rotY", 0.0))
	var fwd: Vector3 = Vector3(cos(yaw), 0, -sin(yaw))
	var side: Vector3 = Vector3(sin(yaw), 0, cos(yaw))
	var entry: Dictionary = _data("PLAZA_DRESSING")["sleighEntry"]
	var length: float = entry["length"]
	var gauge: float = entry["gauge"]
	var at: Vector3 = _v(sleigh)
	var mat: StandardMaterial3D = _flat_mat(Color.WHITE, groove_texture())
	mat.render_priority = 2
	for s: float in [-1.0, 1.0]:
		var pts: Array = []
		for i: int in 7:
			var back: float = 1.3 + (length * (6 - i)) / 6.0
			var bend: float = sin(((6 - i) / 6.0) * PI) * 0.6
			pts.append(at - fwd * back + side * (s * gauge / 2.0 + bend))
		var m: MeshInstance3D = MeshInstance3D.new()
		m.mesh = ribbon(pts, 0.32, length + 1.3, 0.009)
		m.material_override = mat
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		m.set_meta("flat", true)
		root.add_child(m)
	var snow: StandardMaterial3D = Shapes.mat(C["drift"], 1.0)
	var ball: SphereMesh = Shapes.sphere(1.0, 16, 10)
	for l: Array in [[2.3, 0.0, 1.1, 0.5], [2.0, 0.9, 0.7, 0.36], [2.0, -0.9, 0.75, 0.38], [1.6, 1.5, 0.5, 0.26]]:
		Shapes.put(root, ball, snow, at + fwd * float(l[0]) + side * float(l[1]), Vector3.ZERO, Vector3(l[2], l[3], float(l[2]) * 0.8))
	for s: float in [-1.0, 1.0]:
		var c: MeshInstance3D = contact_shadow(3.4, 0.5, 0.4)
		c.rotation.y = yaw
		c.position = at + side * (s * gauge / 2.0) + Vector3(0, 0.012, 0)
		root.add_child(c)
	return root


# ─── 쌓인 눈 ─────────────────────────────────────────────


## 낮고 길게 이어지는 불규칙한 눈둑(단면이 둥근 띠, 폭·높이가 천천히 출렁인다). bumps 둘레는 도톰하게
static func berm(points: Array, width: float, height: float, seed_v: float = 1.0, bumps: Array = []) -> MeshInstance3D:
	var pts: Array[Vector3] = _pts(points)
	var probe: Array = curve_at(pts, 8)
	var ln: float = probe[2]
	var n: int = maxi(6, int(ceil(ln / 0.35)))
	var cv: Array = curve_at(pts, n)
	var at: PackedVector3Array = cv[0]
	var tans: Array[Vector3] = cv[1]
	var across: int = 7
	var noise: Callable = func(t: float, k: float) -> float:
		return sin(t * 2.3 + seed_v * 1.7 + k) * 0.5 + sin(t * 5.1 + seed_v * 3.1 + k * 2.0) * 0.3
	var bump_pts: Array[Vector3] = _pts(bumps)
	var verts: Array[Vector3] = []
	for i: int in n + 1:
		var p: Vector3 = at[i]
		var nx: float = -tans[i].z
		var nz: float = tans[i].x
		var run: float = float(i) / n * ln
		var e: float = minf(1.0, minf(run / 0.8, (ln - run) / 0.8))
		var bump: float = 0.0
		for b: Vector3 in bump_pts:
			bump = maxf(bump, exp(-(pow(p.x - b.x, 2) + pow(p.z - b.z, 2)) / 0.35))
		var hh: float = height * maxf(0.0, e) * (1.0 + 0.25 * noise.call(run, 0.0) + 0.6 * bump)
		var ww: float = width * (0.6 + 0.4 * maxf(0.0, e)) * (1.0 + 0.2 * noise.call(run, 1.0) + 0.35 * bump)
		for j: int in across + 1:
			var a: float = float(j) / across * PI
			var off: float = cos(a) * (ww / 2.0)
			verts.append(Vector3(p.x + nx * off, sin(a) * hh + 0.002, p.z + nz * off))
	var nrm: Array[Vector3] = []
	nrm.resize(verts.size())
	nrm.fill(Vector3.ZERO)
	var idx: Array[int] = []
	for i: int in range(1, n + 1):
		var r0: int = (i - 1) * (across + 1)
		var r1: int = i * (across + 1)
		for j: int in across:
			for t: Array in [[r0 + j, r1 + j, r0 + j + 1], [r0 + j + 1, r1 + j, r1 + j + 1]]:
				var fn: Vector3 = (verts[t[1]] - verts[t[0]]).cross(verts[t[2]] - verts[t[0]])
				if fn.y < 0.0:
					fn = -fn
				for v: int in t:
					nrm[v] += fn
				# 앞면(시계 방향)이 바깥(위)을 보게
				var cr: Vector3 = (verts[t[1]] - verts[t[0]]).cross(verts[t[2]] - verts[t[0]])
				idx.append_array(t if cr.dot(fn) < 0.0 else [t[0], t[2], t[1]])
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in verts.size():
		st.set_normal(nrm[i].normalized() if nrm[i].length() > 0.0 else Vector3.UP)
		st.add_vertex(verts[i])
	for k: int in idx:
		st.add_index(k)
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = st.commit()
	m.material_override = _cached("berm_mat", func() -> StandardMaterial3D:
		var bm: StandardMaterial3D = Shapes.mat(C["drift"], 1.0)
		bm.cull_mode = BaseMaterial3D.CULL_DISABLED
		return bm)
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return m


## 집 벽 밑 눈과 처마 밑 그늘 띠. 처마 밑은 얇게, 모서리 밑은 도톰하게, 문 앞은 비운다
static func cabin_base(p: Dictionary, scale: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var w: float = 2.4 * scale
	var d: float = (float(p.get("cells", 2)) + 0.4) * scale
	var k: float = scale / float(_town("KENNEY_HOUSE_SCALE"))
	var eave: float = 1.8 * k + 0.4
	for s: Array in [[0.0, d / 2 + eave / 2, w + 0.6, eave, 0.34], [0.0, -d / 2 - eave / 2, w + 0.6, eave, 0.28], [w / 2 + eave / 2, 0.0, eave, d + 0.6, 0.28], [-w / 2 - eave / 2, 0.0, eave, d + 0.6, 0.28]]:
		var c: MeshInstance3D = contact_shadow(s[2], s[3], s[4])
		c.position = Vector3(s[0], 0.008, s[1])
		g.add_child(c)
	var fz: float = d / 2 + 0.25
	var bz: float = -d / 2 - 0.3
	var sx: float = w / 2 + 0.3
	var corners: Array = [Vector3(sx, 0, fz), Vector3(-sx, 0, fz), Vector3(sx, 0, bz), Vector3(-sx, 0, bz)]
	g.add_child(berm([Vector3(w * 0.02, 0, fz), Vector3(w * 0.25, 0, fz + 0.05), Vector3(sx, 0, fz)], 0.9 * k + 0.4, 0.22 * k + 0.08, float(p["x"]), corners))
	g.add_child(berm([Vector3(-sx, 0, fz - 0.6), Vector3(-sx - 0.1, 0, 0), Vector3(-sx, 0, bz), Vector3(0, 0, bz - 0.1), Vector3(sx, 0, bz), Vector3(sx + 0.1, 0, 0), Vector3(sx, 0, fz - 0.6)], 1.5 * k + 0.5, 0.55 * k + 0.15, float(p["z"]), corners))
	g.position = _v(p)
	g.rotation.y = float(p.get("rotY", 0.0))
	return g


## 벤치 다리 밑 눈과 그늘
static func bench_base(p: Dictionary) -> Node3D:
	var g: Node3D = Node3D.new()
	g.add_child(contact_shadow(float(p.get("w", 1.5)) + 0.5, float(p.get("d", 0.85)) + 0.4, 0.38))
	var hw: float = float(p.get("w", 1.5)) / 2
	g.add_child(berm([Vector3(-hw - 0.3, 0, -0.35), Vector3(0, 0, -0.45), Vector3(hw + 0.3, 0, -0.35)], 0.9, 0.22, float(p["x"]), [Vector3(-hw + 0.2, 0, -0.3), Vector3(hw - 0.2, 0, -0.3)]))
	g.position = _v(p)
	g.rotation.y = float(p.get("rotY", 0.0))
	return g


# ─── 가장자리 울타리 ─────────────────────────────────────


## 낮은 울타리(Tiny Treats) + 가로대 위 둥근 눈 + 바깥 눈둑. outward: 눈둑이 도톰한 쪽(없으면 광장 가운데에서 먼 쪽)
static func edge_fence(from: Dictionary, to: Dictionary, scale: float = -1.0, outward: Variant = null) -> Node3D:
	if scale < 0.0:
		scale = float(_town("FENCE_SCALE"))
	var fence_h: float = float(_town("TOWN")["fence"])
	var g: Node3D = Node3D.new()
	var a: Vector3 = _v(from)
	var b: Vector3 = _v(to)
	var dx: float = b.x - a.x
	var dz: float = b.z - a.z
	var ln: float = Vector2(dx, dz).length()
	var yaw: float = -atan2(dz, dx)
	var piece: float = 2.5 * scale
	var n: int = int(floor(ln / piece))
	var snow_mat: StandardMaterial3D = Shapes.mat(C["drift"], 1.0)
	for i: int in n:
		var t: float = (i + 0.5) * piece
		var pg: Node3D = Node3D.new()
		var f: Node3D = PropKit.clone("ttFence")
		f.scale = Vector3.ONE * scale
		pg.add_child(f)
		Shapes.put(pg, Shapes.rounded_box(piece * 0.96, 0.14, 0.3), snow_mat, Vector3(0, fence_h + 0.03, 0))
		pg.position = Vector3(a.x + dx / ln * t, 0, a.z + dz / ln * t)
		pg.rotation.y = yaw
		_no_cast(pg)
		pg.set_meta("fadeable", true)
		g.add_child(pg)
	var out: Vector3 = Vector3(-dz / ln, 0, dx / ln)
	var center: Vector3 = (a + b) / 2.0
	if outward != null:
		if out.x * float(outward["x"]) + out.z * float(outward["z"]) < 0:
			out = -out
	elif absf(center.x + out.x) < absf(center.x) or absf(center.z + out.z) < absf(center.z):
		out = -out
	var along: Callable = func(t: float, o: float) -> Vector3:
		return Vector3(a.x + dx / ln * t + out.x * o, 0, a.z + dz / ln * t + out.z * o)
	var steps: int = maxi(2, int(ceil(ln / 3.0)))
	var outer: Array = []
	var inner: Array = []
	for i: int in steps + 1:
		outer.append(along.call(float(i) / steps * ln, 0.9 + 0.25 * sin(i * 1.7)))
		inner.append(along.call(float(i) / steps * ln, -0.15))
	var posts: Array = []
	for i: int in n + 1:
		posts.append(along.call(i * piece, 0.0))
	var k: float = scale / float(_town("FENCE_SCALE"))
	g.add_child(berm(outer, 2.4 * k + 0.4, 0.5 * k + 0.1, a.x + a.z))
	g.add_child(berm(inner, 0.7 * k + 0.2, 0.16 * k + 0.05, a.x - a.z, posts))
	return g


# ─── 골목 입구 우편함 ─────────────────────────────────────


## 우편함 + 물고기 깃발(유나네 표식의 물고기와 같은 파랑)
static func fish_mailbox() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "Mailbox"
	var ms: float = _town("MAILBOX_SCALE")
	var mb: Node3D = PropKit.clone("ttMailbox")
	mb.scale = Vector3.ONE * ms
	g.add_child(mb)
	var blue: StandardMaterial3D = Shapes.mat("#4a9be8", 0.6)
	var k: float = ms / 0.75
	Shapes.put(g, Shapes.sphere(0.22 * k, 16, 10), blue, Vector3(0, 1.95 * k, 0.35 * k), Vector3.ZERO, Vector3(1.5, 1, 0.5))
	Shapes.put(g, Shapes.cyl(0.0, 0.16, 0.26, 3), blue, Vector3(0.42 * k, 1.95 * k, 0.35 * k), Vector3(0, 0, PI / 2), Vector3.ONE * k)
	Shapes.put(g, Shapes.rounded_box(0.5 * k, 0.08 * k, 0.72 * k), Shapes.mat(C["drift"], 1.0), Vector3(0, 1.66 * k, 0.38 * k))
	g.add_child(contact_shadow(0.9 * k, 1.2 * k, 0.35))
	var p: Dictionary = _data("PLAZA_DRESSING")["mailbox"]
	g.position = _v(p)
	g.rotation.y = float(p["rotY"])
	return g


# ─── 둥근 광장 둘레 ─────────────────────────────────────


## 둥근 광장 둘레의 낮은 눈둑(골목 입구는 비운다)
static func ring_berm(village: bool = false) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "RingBerm"
	var ring: Dictionary = _data("PLAZA_DRESSING")["ring"]
	var rr: float = float(ring["r"]) + 0.55
	var sorted: Array = []
	# 마을 거리가 난 골목은 입구를 거리 폭만큼 비운다
	var mouths: Dictionary = {}
	if village:
		for st: Dictionary in GameData.get_value("data_village", "VILLAGE_DRESSING")["streets"]:
			mouths[st["dest"]] = st["mouthWidth"]
	for al: Dictionary in ring["alleys"]:
		var a2: Dictionary = al.duplicate()
		if mouths.has(al["dest"]):
			a2["width"] = mouths[al["dest"]]
		sorted.append(a2)
	sorted.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return float(x["deg"]) < float(y["deg"]))
	for i: int in sorted.size():
		var a: Dictionary = sorted[i]
		var nx: Dictionary = sorted[(i + 1) % sorted.size()]
		var gap_a: float = rad_to_deg((float(a["width"]) / 2 + 0.7) / rr)
		var gap_b: float = rad_to_deg((float(nx["width"]) / 2 + 0.7) / rr)
		var from: float = float(a["deg"]) + gap_a
		var to: float = float(nx["deg"]) - gap_b
		if to <= from:
			to += 360.0
		var n: int = maxi(3, int(ceil((to - from) / 6.0)))
		var pts: Array = []
		for k: int in n + 1:
			var d: float = deg_to_rad(from + (to - from) * k / n)
			pts.append(Vector3(cos(d) * rr, 0, sin(d) * rr))
		g.add_child(berm(pts, 1.3, 0.42, i + 3))
	return g


## 0장 모으는 곳(깔개) 안인지(웹판 data/chapter0 inCollect)
static func in_collect(x: float, z: float, margin: float = 0.0) -> bool:
	var c: Dictionary = GameData.get_value("data_chapter0", "COLLECT")
	var dx: float = x - float(c["x"])
	var dz: float = z - float(c["z"])
	var yaw: float = c["yaw"]
	var a: float = dx * sin(yaw) + dz * cos(yaw)
	var b: float = dx * cos(yaw) - dz * sin(yaw)
	return absf(a) <= float(c["ha"]) - margin and absf(b) <= float(c["hb"]) - margin


## 눈이 쓸려 돌판이 드러난 곳 열네 군데(다섯~여덟 모 납작한 조각, 색을 조금씩 달리해 한 덩어리)
static func paving() -> MeshInstance3D:
	var rnd: Park = Park.new(5)
	var tones: Array[Color] = []
	# Godot판: 웹판(#ddd8cf 등)보다 밝게. 그대로면 눈 위에 회색 얼룩이 뭉친 것처럼 보였다
	for h: String in ["#ece7de", "#e7e1d6", "#f0ece5", "#e4ded3"]:
		tones.append(Color(h))  # GL Compatibility는 정점 색을 sRGB로 읽는다(웹판 선형 값과 같은 화면 색)
	var ring_r: float = float(_data("PLAZA_DRESSING")["ring"]["r"])
	var patches: Array = []
	for k: int in 14:
		var a: float = rnd.next() * TAU
		var r: float = 4.6 + rnd.next() * (ring_r - 6.5)
		patches.append([cos(a) * r, sin(a) * r, 1.1 + rnd.next() * 1.4])
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_normal(Vector3.UP)
	var count: int = 0
	for pt: Array in patches:
		var cx: float = pt[0]
		var cz: float = pt[1]
		var pr: float = pt[2]
		var r0: float = Vector2(cx, cz).length()
		for ring: int in range(-2, 3):
			var rr: float = r0 + ring * 0.6
			var span: float = pr / rr
			var step: float = 0.62 / rr
			var a0: float = atan2(cz, cx) + (step / 2 if ring % 2 != 0 else 0.0)
			var a: float = a0 - span
			while a <= a0 + span:
				var x: float = cos(a) * rr
				var z: float = sin(a) * rr
				var d: float = Vector2(x - cx, z - cz).length() / pr
				var skip: bool = d > 1.0 or rnd.next() < d * 0.75
				if not skip and (Vector2(x, z).length() < 3.5 or Vector2(x, z).length() > ring_r - 0.8):
					skip = true
				if not skip and in_collect(x, z, -0.6):
					skip = true
				if not skip:
					var sides: int = 6 + int(floor(rnd.next() * 3))
					var rad: float = 0.33 + rnd.next() * 0.04
					var spin: float = -a + rnd.next() * 0.4
					var col: Color = tones[int(floor(rnd.next() * tones.size()))]
					st.set_color(col)
					# 웹판 CircleGeometry → 눕히기 → y축 회전 → (1.15, 1, 0.92) 늘이기 → 옮기기
					var ring_pts: Array[Vector3] = []
					for s: int in sides:
						var th: float = TAU * s / sides
						var v: Vector3 = Basis(Vector3.UP, spin) * Vector3(cos(th) * rad, 0, -sin(th) * rad)
						ring_pts.append(Vector3(v.x * 1.15 + x, 0, v.z * 0.92 + z))
					var c0: Vector3 = Vector3(x, 0, z)
					for s: int in sides:
						st.add_vertex(c0)
						st.add_vertex(ring_pts[(s + 1) % sides])
						st.add_vertex(ring_pts[s])
					count += 1
				a += step
	var m: MeshInstance3D = MeshInstance3D.new()
	m.name = "Paving"
	if count > 0:
		m.mesh = st.commit()
	var mat: StandardMaterial3D = Shapes.mat("#ffffff", 1.0)
	mat.vertex_color_use_as_albedo = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.material_override = mat
	m.position.y = 0.004
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.set_meta("flat", true)
	return m


## 카메라 쪽(남동) 둘레의 낮은 돌담: 눈둑 위 무릎 높이. 골목 입구는 비운다(돌·눈 덮개 각각 한 덩어리)
static func camera_side_wall(village: bool = false) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "CameraSideWall"
	var ring: Dictionary = _data("PLAZA_DRESSING")["ring"]
	var rr: float = float(ring["r"]) + 0.9
	var stones: Array = []
	var caps: Array = []
	var deg: float = 26.0
	while deg <= 118.0:
		var near_alley: bool = false
		for al: Dictionary in ring["alleys"]:
			if absf(deg - float(al["deg"])) < 13.0:
				near_alley = true
		var a0: float = deg_to_rad(deg)
		if village and in_street(cos(a0) * rr, sin(a0) * rr, 5.5, 0.0):
			near_alley = true
		if not near_alley:
			var a: float = deg_to_rad(deg)
			var ln: float = (TAU * rr / 360.0) * 3.2 * 0.96
			var bs: Basis = Basis(Vector3.UP, -a)
			stones.append([Shapes.box(0.5, 0.55, ln), Transform3D(bs, Vector3(cos(a) * rr, 0.27, sin(a) * rr))])
			caps.append([Shapes.box(0.58, 0.12, ln), Transform3D(bs, Vector3(cos(a) * rr, 0.6, sin(a) * rr))])
		deg += 3.2
	if not stones.is_empty():
		Shapes.put(g, Shapes.merge(stones), Shapes.mat("#9c968c", 0.95))
		Shapes.put(g, Shapes.merge(caps), Shapes.mat("#f6f8fc", 1.0))
	_no_cast(g)
	return g


## 닫힌 크리스마스 노점(밤이라 덧문이 내려와 있다)
static func market_stall() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "stall"
	var p: Dictionary = _data("PLAZA_DRESSING")["stall"]
	var wood: StandardMaterial3D = Shapes.mat("#8a5a3a", 0.9)
	Shapes.put(g, Shapes.box(2.4, 1.0, 1.2), wood, Vector3(0, 0.5, 0))
	Shapes.put(g, Shapes.box(2.2, 0.7, 0.05), Shapes.mat("#2f7a3e", 0.9), Vector3(0, 1.35, 0.6))
	for sx: float in [-1.1, 1.1]:
		Shapes.put(g, Shapes.box(0.1, 1.9, 0.1), wood, Vector3(sx, 0.95, 0.55))
	for i: int in 6:
		Shapes.put(g, Shapes.box(0.42, 0.06, 1.5), Shapes.mat("#ffffff" if i % 2 else "#d23a3a", 0.9), Vector3(-1.05 + i * 0.42, 1.92, 0.15), Vector3(0.18, 0, 0))
	Shapes.put(g, Shapes.box(2.55, 0.08, 1.4), Shapes.mat("#f6f8fc", 1.0), Vector3(0, 2.0, 0.1), Vector3(0.18, 0, 0))
	g.position = _v(p)
	g.rotation.y = float(p["rotY"])
	return g


# ─── 먼 마을 ─────────────────────────────────────────────


## 화면 위쪽(광장 너머)으로 겹겹이 이어지는 지붕 실루엣 네 줄. 창은 아주 약한 살구색 판
## 마을 거리 자리(가운데 선에서 옆으로 margin, 끝 너머 extra까지)인지: 먼 마을 지붕이 거리를 덮지 않게
static func in_street(x: float, z: float, margin: float, extra: float) -> bool:
	var pr: float = _data("PLAZA_R")
	for st: Dictionary in GameData.get_value("data_village", "STREETS"):
		var a: float = deg_to_rad(float(st["deg"]))
		var d: Vector2 = Vector2(cos(a), sin(a))
		var u: float = x * d.x + z * d.y - pr
		var v: float = -x * d.y + z * d.x
		if u > -4.0 and u < float(st["len"]) + extra and absf(v) < margin:
			return true
	return false


static func far_town(village: bool = false) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "FarTown"
	var rows: Array = [
		[func(t: float) -> Vector2: return Vector2(-50 + t * 90, -46), 9, 0],
		[func(t: float) -> Vector2: return Vector2(-60 + t * 100, -60), 10, 1],
		[func(t: float) -> Vector2: return Vector2(-44, -40 + t * 60), 6, 0],
		[func(t: float) -> Vector2: return Vector2(-58, -50 + t * 76), 8, 1],
	]
	var rnd: Park = Park.new(3)
	var wall_mats: Array = [Shapes.mat("#7f8db0", 1.0), Shapes.mat("#9aa6c4", 1.0)]
	var roof_mat: StandardMaterial3D = Shapes.mat(C["farRoof"], 1.0)
	var win: StandardMaterial3D = PropKit.basic(Color("#ffc68a"))
	win.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	win.albedo_color = Color("#ffc68a", 0.55)
	var pyramid: CylinderMesh = Shapes.cyl(0.0, sqrt(0.5), 1.0, 4)
	var pane: QuadMesh = QuadMesh.new()
	pane.size = Vector2(1.3, 1.5)
	for r: Array in rows:
		var line: Callable = r[0]
		var n: int = r[1]
		var shade: int = r[2]
		for i: int in n:
			var p: Vector2 = line.call((i + rnd.next() * 0.4) / n)
			var w: float = 8.0 + rnd.next() * 5.0
			var d: float = 9.0 + rnd.next() * 4.0
			var h: float = 5.5 + rnd.next() * 3.0 + shade * 2.0
			# 같은 난수 차례를 지키려고 나머지 값도 먼저 뽑은 뒤 건너뛴다
			var rh: float = 3.0 + rnd.next() * 3.0
			var has_win: bool = rnd.next() < 0.55
			var win_x: float = (rnd.next() - 0.5) * w * 0.5 if has_win else 0.0
			var turn: float = (0.0 if rnd.next() < 0.5 else PI / 2) + (rnd.next() - 0.5) * 0.3
			if village and in_street(p.x, p.y, float(GameData.get_value("data_village", "VILLAGE_DRESSING")["clearHalf"]), 6.0):
				continue
			var house: Node3D = Node3D.new()
			Shapes.put(house, Shapes.box(w, h, d), wall_mats[shade], Vector3(0, h / 2, 0))
			Shapes.put(house, pyramid, roof_mat, Vector3(0, h + rh / 2, 0), Vector3(0, PI / 4, 0), Vector3(w + 1, rh, d + 1))
			if has_win:
				Shapes.put(house, pane, win, Vector3(win_x, h * 0.55, d / 2 + 0.02))
			house.position = Vector3(p.x, 0, p.y)
			house.rotation.y = turn
			g.add_child(house)
	_no_cast(g)
	return g


# ─── 바닥 눈결 ───────────────────────────────────────────


## 광장 바닥·바깥 눈밭에 눈결(Snow 02)을 아주 약하게: 3.5 m마다 한 장(위에서 내려 비추기).
## 바닥은 평평하니 무늬 자리를 꼭짓점에 적어 한 번만 칠한다. 세 방향 겹쳐 칠하기(triplanar)는 화면을 다 덮는 바닥에서 가장 큰 렉이었다(2026-12-17)
static func apply_snow_surface(grounds: Array, detail: String) -> void:
	if detail == "low":
		return
	var t: Texture2D = load(TEX_DIR + "snow_02_diff_512.jpg")
	for mi: MeshInstance3D in grounds:
		var out: ArrayMesh = ArrayMesh.new()
		for s: int in mi.mesh.get_surface_count():
			var arr: Array = mi.mesh.surface_get_arrays(s)
			var uv: PackedVector2Array = PackedVector2Array()
			for v: Vector3 in arr[Mesh.ARRAY_VERTEX] as PackedVector3Array:
				var p: Vector3 = mi.transform * v
				uv.append(Vector2(p.x, p.z) / 3.5)
			arr[Mesh.ARRAY_TEX_UV] = uv
			arr[Mesh.ARRAY_TANGENT] = null
			out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		mi.mesh = out
		(mi.material_override as StandardMaterial3D).albedo_texture = t


# ─── 모두 ────────────────────────────────────────────────


## 마을 거리 위를 가로지르는 전구 줄: 양쪽을 번갈아 선 가로등 기둥을 차례로 잇는다(늘어진 줄 + 색 전구 + 빛무리)
static func street_garlands(dest: String, detail: String) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "StreetGarlands"
	var lamps: Array = []
	for p: Dictionary in GameData.get_value("data_village", "VILLAGE_PROPS"):
		if String(p["id"]).begins_with("street-%s-lamp" % dest):
			lamps.append(p)
	lamps.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return String(x["id"]).naturalnocasecmp_to(String(y["id"])) < 0)
	var y: float = float(_town("TOWN")["lampLight"]) - 1.1
	var pts: Array[Vector3] = []
	for i: int in lamps.size() - 1:
		var a: Vector3 = Vector3(float(lamps[i]["x"]), y, float(lamps[i]["z"]))
		var b: Vector3 = Vector3(float(lamps[i + 1]["x"]), y, float(lamps[i + 1]["z"]))
		var n: int = maxi(8, int(a.distance_to(b) / 0.55))
		for k: int in n + 1:
			var u: float = float(k) / n
			var p: Vector3 = a.lerp(b, u)
			p.y -= sin(PI * u) * 1.1
			pts.append(p)
	if pts.is_empty():
		return g
	var colors: Array[String] = CabinDressing.BULB_COLORS
	for halo: bool in [false, true]:
		if halo and detail == "low":
			continue
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = Shapes.sphere(0.24 if halo else 0.12, 8, 6)
		mm.instance_count = pts.size()
		for i: int in pts.size():
			mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, pts[i]))
			mm.set_instance_color(i, Color(colors[i % colors.size()]))
		var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		mi.multimesh = mm
		var m: StandardMaterial3D
		if halo:
			m = Shapes.additive(null, Color(1, 1, 1, 0.16))
		else:
			m = StandardMaterial3D.new()
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.vertex_color_use_as_albedo = true
		mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.add_child(mi)
	# 전선
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	var v: PackedVector3Array = PackedVector3Array()
	for p: Vector3 in pts:
		v.append(p + Vector3(0, 0.12, 0))
	arr[Mesh.ARRAY_VERTEX] = v
	var wire: ArrayMesh = ArrayMesh.new()
	wire.add_surface_from_arrays(Mesh.PRIMITIVE_LINE_STRIP, arr)
	var wi: MeshInstance3D = MeshInstance3D.new()
	wi.mesh = wire
	wi.material_override = PropKit.basic(Color("#1f3a26"))
	wi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.add_child(wi)
	return g


static func create(detail: String = "normal", village: bool = false) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = "plazaDressing"
	var dr: Dictionary = _data("PLAZA_DRESSING")
	if village:
		# 마을 거리: 다진 눈길(입구 → 대문)과 카메라 쪽 앞마당 울타리
		for st: Dictionary in GameData.get_value("data_village", "VILLAGE_DRESSING")["streets"]:
			root.add_child(packed_path(st["path"], detail))
			for f: Dictionary in st["fences"]:
				root.add_child(edge_fence(f["from"], f["to"]))
			root.add_child(street_garlands(String(st["dest"]), detail))
	var main_path: MeshInstance3D = packed_path(dr["path"], detail)
	main_path.name = "PackedPath"
	root.add_child(main_path)
	for p: Dictionary in dr["paths"]:
		root.add_child(packed_path(p, detail))
	for f: Array in dr["footprints"]:
		root.add_child(footprints(f))
	var props: Array = GameData.get_value("data_village", "VILLAGE_PROPS") if village else _data("PLAZA_PROPS")
	for p: Dictionary in props:
		var kind: String = p["kind"]
		if kind == "sleigh":
			root.add_child(sleigh_trail(p))
		elif kind == "cabin":
			root.add_child(cabin_base(p, float(_town("KENNEY_HOUSE_SCALE"))))
		elif kind == "workshop":
			root.add_child(cabin_base(p, float(_data("WORKSHOP")["scale"])))
		elif kind == "workbench" or kind == "shed":
			var c: MeshInstance3D = contact_shadow(float(p.get("w", 2.0)) + 0.6, float(p.get("d", 1.0)) + 0.6, 0.42)
			c.position = Vector3(float(p["x"]), 0.009, float(p["z"]))
			root.add_child(c)
		elif kind == "bench":
			root.add_child(bench_base(p))
		elif kind == "lamp":
			var c: MeshInstance3D = contact_shadow(0.7, 0.7, 0.35)
			c.position = Vector3(float(p["x"]), 0.008, float(p["z"]))
			root.add_child(c)
		elif kind == "clockTower":
			var hh: float = float(p.get("w", 5.6)) / 2 + 0.3
			root.add_child(berm([Vector3(float(p["x"]) - hh, 0, float(p["z"]) + hh), Vector3(float(p["x"]) + hh, 0, float(p["z"]) + hh)], 1.4, 0.45, 3))
	for f: Dictionary in dr["fences"]:
		# 마을 거리가 난 골목(수선집·민재네)의 옛 입구 울타리는 거리 한가운데라 뺀다
		var mid: Dictionary = {"x": (float(f["from"]["x"]) + float(f["to"]["x"])) / 2, "z": (float(f["from"]["z"]) + float(f["to"]["z"])) / 2}
		if village and in_street(mid["x"], mid["z"], 6.0, 0.0):
			continue
		root.add_child(edge_fence(f["from"], f["to"]))
	for f: Dictionary in dr["laneFences"]:
		root.add_child(edge_fence(f["from"], f["to"], 1.0))
	root.add_child(fish_mailbox())
	root.add_child(ring_berm(village))
	root.add_child(paving())
	root.add_child(camera_side_wall(village))
	root.add_child(market_stall())
	root.add_child(far_town(village))
	return root
