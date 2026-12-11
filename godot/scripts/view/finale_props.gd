# 5·6장 소품(웹판 src/scene/finale.ts): 산타 얼굴이 수놓인 빨간 양말, 배달 가방, 썰매 방울, 빈 자루, 산타 선물 상자와 조각 넷,
# 빛으로 그려지는 선물 넷, 스노글로브, 루돌프 고삐 빛 끈.
# 웹판과 다른 점: 선물 빛은 가는 선 대신 굵기 있는 빛 줄(두 겹)로, 공은 축구공 무늬로, 스노글로브 속 유나는 그림 대신 작은 인형으로.
class_name FinaleProps
extends RefCounted

const RED: String = "#c42b30"
const CREAM: String = "#f6f3ea"
const LIGHT: Color = Color("#fff2b0")


## 더하기 섞기 빛 재질
static func add_mat(color: Color, alpha: float) -> StandardMaterial3D:
	var m: StandardMaterial3D = Shapes.additive(null, Color(color, alpha))
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func two_sided(color: String, rough: float = 1.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = Shapes.mat(color, rough)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


## 발밑 그늘
static func blob(parent: Node3D, r: float, at: Vector3 = Vector3(0, 0.012, 0)) -> MeshInstance3D:
	var p: PlaneMesh = PlaneMesh.new()
	p.size = Vector2.ONE * r * 2.4
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.albedo_texture = Shapes.radial(64, [[0.0, Color(1, 1, 1, 1)], [0.6, Color(1, 1, 1, 0.8)], [1.0, Color(1, 1, 1, 0)]])
	m.albedo_color = Color(Color("#1b2433"), 0.28)
	var mi: MeshInstance3D = Shapes.put(parent, p, m, at)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.set_meta("flat", true)
	return mi


# ───────────── 빨간 양말 ─────────────

## 수놓은 산타 얼굴(투명 바탕)
static func _santa_face() -> ImageTexture:
	var img: Image = Shapes.image(256, 256, Color(1, 1, 1, 0))
	var cx: float = 128.0
	var cy: float = 150.0
	var r: float = 56.0
	for k: int in 40:
		var a: float = k / 40.0 * TAU
		if k % 2 == 0:
			Shapes.fill_ellipse(img, cx + cos(a) * r * 1.5, cy - 12 + sin(a) * r * 1.5, 5, 3, Color(1, 1, 1, 0.8), a + PI / 2)
	# 수염 → 얼굴 → 콧수염 → 모자
	Shapes.fill_ellipse(img, cx, cy + r * 0.45, r * 1.1, r * 0.9, Color.WHITE)
	Shapes.fill_ellipse(img, cx, cy, r * 0.9, r * 0.8, Color("#f1c9a5"))
	for sx: float in [-1.0, 1.0]:
		Shapes.fill_ellipse(img, cx + sx * r * 0.32, cy + r * 0.42, r * 0.42, r * 0.2, Color.WHITE, sx * 0.25)
		Shapes.fill_ellipse(img, cx + sx * r * 0.35, cy - r * 0.02, r * 0.11, r * 0.13, Color("#1b1b1b"))
	Shapes.fill_ellipse(img, cx, cy + r * 0.2, r * 0.17, r * 0.15, Color("#e7967f"))
	Chapter0Props._fill_poly(img, PackedVector2Array([Vector2(cx - r * 1.0, cy - r * 0.35), Vector2(cx - r * 0.55, cy - r * 1.2), Vector2(cx + r * 0.1, cy - r * 1.65), Vector2(cx + r * 1.2, cy - r * 1.0), Vector2(cx + r * 1.0, cy - r * 0.35)]), Color("#e0453f"))
	Shapes.fill_ellipse(img, cx, cy - r * 0.38, r * 1.12, r * 0.2, Color.WHITE)
	Shapes.fill_ellipse(img, cx + r * 1.22, cy - r * 0.95, r * 0.24, r * 0.24, Color.WHITE)
	return Shapes.texture(img)


## 원점 = 바닥, 앞 = +z, 발끝 = +x. set_open: 입구를 벌린다(안은 텅 빈 어둠). mouth: 입구 가운데
class Stocking:
	extends Node3D
	const D: float = 0.6
	var mouth: Node3D
	var _cuff: Node3D
	var _inside: MeshInstance3D
	var _shadow: MeshInstance3D

	func _init() -> void:
		name = "Stocking"
		var red: StandardMaterial3D = Shapes.mat(FinaleProps.RED, 0.95)
		var white: StandardMaterial3D = Shapes.mat(FinaleProps.CREAM, 1.0)
		Shapes.put(self, Shapes.cyl(0.21, 0.18, 0.72, 20), red, Vector3(0, 0.6, 0), Vector3.ZERO, Vector3(1, 1, D))
		Shapes.put(self, Shapes.sphere(0.19, 18, 12), red, Vector3(0, 0.25, 0), Vector3.ZERO, Vector3(1, 1, D))
		var foot: CapsuleMesh = CapsuleMesh.new()
		foot.radius = 0.16
		foot.height = 0.62
		Shapes.put(self, foot, red, Vector3(0.2, 0.18, 0), Vector3(0, 0, PI / 2), Vector3(1, 1, D))
		Shapes.put(self, Shapes.sphere(0.166, 16, 10, true), white, Vector3(0.36, 0.18, 0), Vector3(0, 0, -PI / 2), Vector3(1, 1, D * 1.04))
		Shapes.put(self, Shapes.sphere(0.196, 16, 10, true), white, Vector3(-0.04, 0.24, 0), Vector3(0, 0, PI / 2), Vector3(1, 0.85, D * 1.04))
		_cuff = Node3D.new()
		_cuff.position.y = 1.04
		var band: CylinderMesh = Shapes.cyl(0.255, 0.245, 0.2, 22)
		band.cap_top = false
		band.cap_bottom = false
		Shapes.put(_cuff, band, FinaleProps.two_sided(FinaleProps.CREAM))
		for y: float in [-0.1, 0.1]:
			Shapes.put(_cuff, RigProps.torus_flat(0.25, 0.045, 26), white, Vector3(0, y, 0))
		_cuff.scale.z = D
		add_child(_cuff)
		Shapes.put(self, Shapes.torus_xy(0.06, 0.016, 14), Shapes.mat("#e9c35a", 0.5, 0.4), Vector3(-0.2, 1.2, 0))
		var fm: StandardMaterial3D = Shapes.tex_mat(FinaleProps._santa_face(), 0.95)
		fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		var q: QuadMesh = QuadMesh.new()
		q.size = Vector2.ONE * 0.36
		Shapes.put(self, q, fm, Vector3(0, 0.68, 0.2 * D + 0.014), Vector3(-0.04, 0, 0))
		var im: StandardMaterial3D = Shapes.mat("#1a0709")
		im.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_inside = Shapes.put(self, Shapes.cyl(0.24, 0.24, 0.005, 22), im, Vector3(0, 1.1, 0), Vector3.ZERO, Vector3(1, 1, D))
		mouth = Node3D.new()
		mouth.position.y = 1.12
		add_child(mouth)
		_shadow = FinaleProps.blob(self, 0.4, Vector3(0.1, 0.012, 0))

	func set_open(k: float) -> void:
		var z: float = D * (1.0 + 0.75 * k)
		_cuff.scale = Vector3(1.0 + 0.1 * k, 1, z)
		_inside.scale = Vector3(1.0 + 0.08 * k, 1, z * 0.95)
		_shadow.visible = position.y < 0.05


# ───────────── 배달 가방 ─────────────

class Bag:
	extends Node3D
	var _hinge: Node3D
	var _glow: StandardMaterial3D

	func _init() -> void:
		name = "DeliveryBag"
		var P: GDScript = Chapter4Props
		var leather: StandardMaterial3D = Shapes.mat("#8a5a3a")
		var dark: StandardMaterial3D = Shapes.mat("#5a3a24")
		P.box(self, 0.7, 0.5, 0.36, leather, 0, 0.25, 0)
		for sx: float in [-0.2, 0.2]:
			P.box(self, 0.07, 0.5, 0.38, dark, sx, 0.25, 0)
		var arc: PackedVector3Array = PackedVector3Array()
		for i: int in 13:
			var a: float = i / 12.0 * PI
			arc.append(Vector3(cos(a) * 0.3, 0.48 + sin(a) * 0.3, -0.1))
		Shapes.put(self, Shapes.tube(arc, 0.028, 6), dark)
		_hinge = Node3D.new()
		_hinge.position = Vector3(0, 0.51, -0.18)
		add_child(_hinge)
		P.box(_hinge, 0.73, 0.04, 0.42, Shapes.mat("#7a4a2e"), 0, 0, 0.2)
		P.box(_hinge, 0.73, 0.2, 0.03, Shapes.mat("#7a4a2e"), 0, -0.09, 0.4)
		P.box(_hinge, 0.12, 0.09, 0.03, Shapes.mat("#e0b021", 0.4, 0.5), 0, -0.14, 0.42)
		_glow = FinaleProps.add_mat(FinaleProps.LIGHT, 0.0)
		var pm: PlaneMesh = PlaneMesh.new()
		pm.size = Vector2(0.62, 0.3)
		Shapes.put(self, pm, _glow, Vector3(0, 0.515, 0)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		FinaleProps.blob(self, 0.5)

	func set_open(k: float) -> void:
		_hinge.rotation.x = -k * 2.2
		_glow.albedo_color.a = 0.9 * k


# ───────────── 출발 준비 소품 ─────────────

## 썰매 방울: 붉은 띠에 금방울 다섯. hung 0 말림(바닥) → 1 펴져 걸림, amp 흔들림
class Bells:
	extends Node3D
	const N: int = 5
	var _straps: Array[MeshInstance3D] = []
	var _bells: Array[Node3D] = []

	func _init() -> void:
		name = "SleighBells"
		var leather: StandardMaterial3D = Shapes.mat("#a52f2f", 0.7)
		var gold: StandardMaterial3D = Shapes.mat("#e2b83a", 0.28, 0.6, "#e2b83a", 0.12)
		var dark: StandardMaterial3D = Shapes.mat("#3a2a10")
		for i: int in N:
			_straps.append(Shapes.put(self, Shapes.box(0.24, 0.035, 0.07), leather))
			var b: Node3D = Node3D.new()
			Shapes.put(b, Shapes.sphere(0.085, 14, 10), gold)
			Shapes.put(b, Shapes.box(0.11, 0.014, 0.02), dark, Vector3(0, -0.03, 0.078))
			Shapes.put(b, Shapes.cyl(0.02, 0.025, 0.03, 8), gold, Vector3(0, 0.09, 0))
			add_child(b)
			_bells.append(b)
		set_state(0.0, 0.0, 0.0)

	func set_state(hung: float, t: float, amp: float) -> void:
		for i: int in N:
			var u: float = float(i) / (N - 1) - 0.5
			var a: float = u * PI * 1.6
			var p: Vector3 = Vector3(sin(a) * 0.22, 0.04, cos(a) * 0.22 - 0.1).lerp(Vector3(u * 0.95, -0.18 * (1.0 - 4.0 * u * u) - 0.02, 0), hung)
			var sw: float = sin(t * 9.0 + i * 1.3) * amp
			_straps[i].position = p
			_straps[i].rotation = Vector3(0, (1.0 - hung) * a, hung * u * 1.2)
			_bells[i].position = p + Vector3(sw * 0.03, 0.04 * (1.0 - hung) - 0.08 * hung, 0.04 * hung)
			_bells[i].rotation.z = sw * 0.5


## 빈 자루(원점 = 바닥). lift 들썩임, full 0 주저앉음 → 1 실려 둥글게
class Sack:
	extends Node3D
	var _inner: Node3D
	var _body: MeshInstance3D
	var _top: Node3D
	var _shadow: MeshInstance3D

	func _init() -> void:
		name = "Sack"
		var cloth: StandardMaterial3D = Shapes.mat("#9a7148", 1.0)
		_inner = Node3D.new()
		add_child(_inner)
		var arr: Array = Shapes.sphere(0.62, 28, 18).get_mesh_arrays()
		var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		for i: int in vs.size():
			var v: Vector3 = vs[i]
			var fold: float = sin(atan2(v.z, v.x) * 9.0) * 0.035 * clampf(0.5 + v.y, 0.0, 1.0)
			vs[i] = v * (1.0 + fold + 0.05 * sin(v.x * 9.0 + v.z * 5.0) + 0.04 * cos(v.y * 11.0 + v.x * 3.0))
		arr[Mesh.ARRAY_VERTEX] = vs
		arr[Mesh.ARRAY_TANGENT] = null
		var raw: ArrayMesh = ArrayMesh.new()
		raw.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		var st: SurfaceTool = SurfaceTool.new()
		st.create_from(raw, 0)
		st.generate_normals()
		_body = Shapes.put(_inner, st.commit(), cloth)
		_top = Node3D.new()
		_inner.add_child(_top)
		Shapes.put(_top, Shapes.cyl(0.1, 0.24, 0.28, 12), cloth, Vector3(0, 0.13, 0))
		var fr: CylinderMesh = Shapes.cyl(0.22, 0.08, 0.22, 12)
		fr.cap_top = false
		Shapes.put(_top, fr, FinaleProps.two_sided("#7a5636"), Vector3(0, 0.34, 0))
		Shapes.put(_top, RigProps.torus_flat(0.11, 0.03, 14), Shapes.mat("#e0bd6a"), Vector3(0, 0.23, 0))
		_shadow = FinaleProps.blob(self, 0.75)
		set_state(0.0, 0.0)

	func set_state(lift: float, full: float) -> void:
		var sy: float = 0.62 + 0.38 * full
		var sx: float = 1.25 - 0.3 * full
		_body.scale = Vector3(sx, sy, sx * 0.9)
		_body.position.y = 0.58 * sy
		_top.position = Vector3(0.18 * (1.0 - full), 1.14 * sy - 0.02, 0)
		_top.rotation.z = -0.9 * (1.0 - full)
		_inner.position.y = maxf(0.0, sin(lift * 30.0)) * 0.08 * lift
		_inner.rotation.z = sin(lift * 40.0) * 0.05 * lift
		_shadow.visible = full <= 0.0


## 가방 속 오늘 배달의 조각(원점 = 가운데): 파란 색연필 도막 · 빨간 천 자투리 · 공 리본 · 여분 전구
static func scrap(id: String) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "Scrap_" + id
	var z90: Vector3 = Vector3(0, 0, PI / 2)
	match id:
		"crayon":
			var blue: StandardMaterial3D = Shapes.mat("#2f6fd6", 0.6)
			Shapes.put(g, Shapes.cyl(0.035, 0.035, 0.2, 10), blue, Vector3.ZERO, z90)
			Shapes.put(g, Shapes.cyl(0.037, 0.037, 0.1, 10), Shapes.mat("#f2ead8"), Vector3(-0.02, 0, 0), z90)
			Shapes.put(g, Shapes.cyl(0.0, 0.035, 0.07, 10), blue, Vector3(0.135, 0, 0), -z90)
		"cloth":
			var st: SurfaceTool = SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			var at: Callable = func(i: int, j: int) -> Vector3:
				var x: float = (i / 6.0 - 0.5) * 0.24
				var z: float = (j / 4.0 - 0.5) * 0.18
				return Vector3(x, sin(x * 22.0) * 0.018 + cos(z * 30.0) * 0.012, z)
			for i: int in 6:
				for j: int in 4:
					for k: Array in [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]:
						st.add_vertex(at.call(i + k[0], j + k[1]))
			st.generate_normals()
			Shapes.put(g, st.commit(), two_sided("#c4292f"))
			Shapes.put(g, RigProps.torus_flat(0.05, 0.007, 16), Shapes.mat("#f0d8c8"), Vector3(0.05, 0.03, 0))
		"ribbon":
			_bow(g, Shapes.mat("#e0343c", 0.5), 0.05, 0.016)
			for sx: float in [-1.0, 1.0]:
				Chapter4Props.box(g, 0.03, 0.12, 0.012, Shapes.mat("#e0343c", 0.5), sx * 0.03, -0.07, 0, Vector3(0, 0, sx * 0.35))
		"bulb":
			Shapes.put(g, Shapes.sphere(0.06, 12, 10), Shapes.mat("#ffe9a0", 0.3, 0.0, "#ffcf4a", 0.6), Vector3(0, 0.03, 0), Vector3.ZERO, Vector3(1, 1.25, 1))
			Shapes.put(g, Shapes.cyl(0.03, 0.03, 0.05, 10), Shapes.mat("#b9b9b9", 0.4, 0.6), Vector3(0, -0.06, 0))
	return g


## 나비 매듭: 고리 둘 [왼, 오른]을 돌려준다
static func _bow(parent: Node3D, m: Material, r: float, tube: float) -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	for s: float in [-1.0, 1.0]:
		out.append(Shapes.put(parent, Shapes.torus_xy(r, tube, 18), m, Vector3(s * r * 1.05, 0, 0), Vector3(0, 0, s * 0.5), Vector3(1, 0.75, 1.6)))
	Shapes.put(parent, Shapes.sphere(tube * 1.7, 10, 8), m)
	return out


# ───────────── 산타 선물 상자 ─────────────

## 초록 바탕 금빛 별 포장지
static func _paper() -> ImageTexture:
	var img: Image = Shapes.image(256, 256, Color("#2f7a4a"))
	for y: int in 4:
		for x: int in 4:
			Chapter0Props._fill_poly(img, Chapter0Props._star_poly(x * 64 + (y % 2) * 32 + 16, y * 64 + 32, 15, 6.5, 5, -PI / 2), Color("#f3d36b"))
	return Shapes.texture(img)


## 원점 = 바닥 가운데: 빈 상자 → 포장지가 아래에서 위로 → 빨간 띠 + 나비. 망치면 비뚤고 주름지고 테이프가 덕지덕지.
## set_look {wrap, crumpled, bow(null·neat·lopsided), ribbon, glow(틈 빛), lid(뚜껑 들림)}
class GiftBox:
	extends Node3D
	const W: float = 0.5
	const H: float = 0.36
	const L: float = 0.42
	var mouth: Node3D
	var _g: Node3D
	var _hole: MeshInstance3D
	var _sleeve: MeshInstance3D
	var _lid: Node3D
	var _lid_paper: MeshInstance3D
	var _messy: Array[MeshInstance3D] = []
	var _creases: Array[MeshInstance3D] = []
	var _bands: Array[MeshInstance3D] = []
	var _bow: Node3D
	var _loops: Array[MeshInstance3D]
	var _tail: MeshInstance3D
	var _seam: StandardMaterial3D
	var _halo: MeshInstance3D

	func _init() -> void:
		name = "GiftBox"
		_g = Node3D.new()
		add_child(_g)
		var card: StandardMaterial3D = Shapes.mat("#c79a62")
		Shapes.put(_g, Shapes.box(W, H, L), card, Vector3(0, H / 2, 0))
		# 열린 윗면: 어두운 속 + 네 날개
		_hole = Shapes.put(_g, Shapes.box(W * 0.92, 0.004, L * 0.92), Shapes.mat("#4a2e18"), Vector3(0, H + 0.014, 0))
		for s: float in [-1.0, 1.0]:
			Shapes.put(_hole, Shapes.box(0.16, 0.012, L), card, Vector3(s * (W / 2 + 0.06), -0.04, 0), Vector3(0, 0, -s * 0.75))
			Shapes.put(_hole, Shapes.box(W, 0.012, 0.16), card, Vector3(0, -0.04, s * (L / 2 + 0.06)), Vector3(s * 0.75, 0, 0))
		var paper: StandardMaterial3D = Shapes.tex_mat(FinaleProps._paper(), 0.7, Vector2(2, 2))
		_sleeve = Shapes.put(_g, Shapes.box(W + 0.02, 1, L + 0.02), paper)
		_lid = Node3D.new()
		_g.add_child(_lid)
		_lid_paper = Shapes.put(_lid, Shapes.box(W + 0.05, 0.05, L + 0.05), paper, Vector3(0, 0.025, 0))
		for i: int in 4:
			var s: float = 1.0 if i % 2 == 1 else -1.0
			_creases.append(Shapes.put(_g, Shapes.box(0.16, 0.012, 0.09), paper, Vector3(s * (W / 2 + 0.01), 0.1 + i * 0.06, (i - 1.5) * 0.08), Vector3(0.4 * (i - 1.5), 0.3, -s * 1.2)))
		var tape: StandardMaterial3D = Shapes.mat("#f4efdc", 0.4)
		_messy.append(Shapes.put(_g, Shapes.box(0.2, 0.01, 0.16), paper, Vector3(W / 2, H + 0.1, L / 2 - 0.06), Vector3(0.3, 0.4, 0.8)))
		_messy.append(Shapes.put(_g, Shapes.box(0.004, 0.05, 0.2), tape, Vector3(W / 2 + 0.014, 0.16, 0.05), Vector3(0.7, 0, 0)))
		_messy.append(Shapes.put(_g, Shapes.box(0.2, 0.004, 0.05), tape, Vector3(-0.12, H + 0.06, -0.09), Vector3(0, -0.5, 0)))
		_messy.append(Shapes.put(_g, Shapes.box(0.2, 0.05, 0.004), tape, Vector3(0.13, 0.1, L / 2 + 0.014), Vector3(0, 0, 1.1)))
		var red: StandardMaterial3D = Shapes.mat("#d8313a", 0.45)
		_bands.append(Shapes.put(_g, Shapes.box(W + 0.06, H + 0.07, 0.06), red, Vector3(0, (H + 0.05) / 2, 0)))
		_bands.append(Shapes.put(_g, Shapes.box(0.06, H + 0.07, L + 0.06), red, Vector3(0, (H + 0.05) / 2, 0)))
		_bow = Node3D.new()
		_bow.position.y = 0.11
		_lid.add_child(_bow)
		_loops = FinaleProps._bow(_bow, red, 0.075, 0.024)
		_tail = Shapes.put(_bow, Shapes.box(0.04, 0.012, 0.42), red, Vector3(0.12, -0.12, 0.22), Vector3(1.0, 0.5, 0))
		_seam = FinaleProps.add_mat(Color("#ffe08a"), 0.0)
		Shapes.put(_g, Shapes.box(W + 0.09, 0.03, L + 0.09), _seam, Vector3(0, H, 0)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var q: QuadMesh = QuadMesh.new()
		q.size = Vector2.ONE * 0.8
		_halo = Shapes.put(_g, q, Shapes.additive(Shapes.glow_texture(), Color(Color("#ffd97a"), 0.0), true), Vector3(0, H * 1.25, 0))
		_halo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mouth = Node3D.new()
		mouth.position.y = H + 0.05
		_g.add_child(mouth)
		FinaleProps.blob(self, 0.42)
		set_look({})

	func set_look(o: Dictionary) -> void:
		var w: float = clampf(o.get("wrap", 0.0), 0.0, 1.0)
		var bad: bool = o.get("crumpled", false)
		var bow: Variant = o.get("bow")
		var ribbon: float = clampf(o.get("ribbon", 0.0), 0.0, 1.0)
		var glow: float = o.get("glow", 0.0)
		var lid: float = o.get("lid", 0.0)
		var covered: bool = w >= 0.999
		_sleeve.visible = w > 0.01
		_sleeve.scale.y = maxf(0.001, (H + 0.01) * w)
		_sleeve.position.y = _sleeve.scale.y / 2.0
		_sleeve.rotation.y = 0.1 if bad else 0.0
		_g.rotation = Vector3(0.07, 0, 0.13) if bad else Vector3.ZERO
		_g.scale.y = 0.88 if bad else 1.0
		for c: MeshInstance3D in _creases:
			c.visible = bad and w > 0.3
		for c: MeshInstance3D in _messy:
			c.visible = bad and covered and lid < 0.3
		_hole.visible = not covered or lid > 0.05
		_lid.visible = covered
		_lid.position.y = H + lid * 0.35
		_lid.rotation = Vector3(-lid * 0.9, 0, lid * 0.3)
		_lid_paper.rotation = Vector3(0.1, -0.15, 0.08) if bad else Vector3.ZERO
		var tied: bool = bow != null
		for b: MeshInstance3D in _bands:
			b.visible = covered and (ribbon > 0.0 or tied) and lid < 0.5
			b.scale.y = 1.0 if tied else 0.2 + 0.8 * ribbon
			b.position.y = (H + 0.05) / 2.0 * b.scale.y
		_bow.visible = covered and tied and lid < 0.6
		var lop: bool = bow == "lopsided"
		_loops[0].scale = Vector3(1, 0.75, 1.6) * (0.5 if lop else 1.0)
		_loops[1].scale = Vector3(1, 0.75, 1.6) * (1.6 if lop else 1.0)
		_loops[1].position = Vector3(0.15, -0.03, 0) if lop else Vector3(0.079, 0, 0)
		_loops[1].rotation.z = 1.4 if lop else 0.5
		_bow.rotation.z = -0.35 if lop else 0.0
		_tail.visible = lop
		_seam.albedo_color.a = 0.9 * glow * (1.0 - lid * 0.6)
		(_halo.material_override as StandardMaterial3D).albedo_color.a = 0.55 * glow
		_halo.scale = Vector3.ONE * (0.6 + 0.6 * glow)


# ───────────── 빛으로 그려지는 선물 ─────────────

## kind: sketchbook · sewing · ball · tree. 선분마다 빛 막대(밝은 심 + 넓은 겉빛)를 MultiMesh로 차례로 그린다
class GiftLight:
	extends Node3D
	var _lines: Array[MultiMeshInstance3D] = []
	var _core: StandardMaterial3D
	var _soft: StandardMaterial3D
	var _page: Node3D = null
	var _halo: MeshInstance3D
	var _n: int = 0

	func _init(kind: String) -> void:
		name = "GiftLight_" + kind
		_core = FinaleProps.add_mat(Color("#ffe9a8"), 1.0)
		_soft = FinaleProps.add_mat(Color("#ffc94a"), 0.28)
		var segs: Array = []
		match kind:
			"sketchbook":
				_box(segs, Vector3(0.5, 0.03, 0.36), Vector3(-0.26, 0, 0))
				_box(segs, Vector3(0.5, 0.03, 0.36), Vector3(0.26, 0, 0))
				# 고래 낙서: 몸통·꼬리·물줄기
				var whale: PackedVector3Array = PackedVector3Array()
				for i: int in 21:
					var a: float = 0.25 + i / 20.0 * (TAU - 0.5)
					whale.append(Vector3(-0.28 + cos(a) * 0.13, 0.03, sin(a) * 0.075))
				_path(segs, whale)
				_path(segs, PackedVector3Array([Vector3(-0.16, 0.03, 0.02), Vector3(-0.08, 0.03, -0.06), Vector3(-0.07, 0.03, 0.02), Vector3(-0.15, 0.03, -0.02)]))
				_path(segs, PackedVector3Array([Vector3(-0.36, 0.03, -0.13), Vector3(-0.33, 0.03, -0.08), Vector3(-0.29, 0.03, -0.13)]))
				_page = Node3D.new()
				add_child(_page)
				var leaf: Array = []
				_path(leaf, PackedVector3Array([Vector3(0.01, 0.03, -0.17), Vector3(0.49, 0.03, -0.17), Vector3(0.49, 0.03, 0.17), Vector3(0.01, 0.03, 0.17)]))
				_add(_page, leaf)
			"sewing":
				_box(segs, Vector3(0.6, 0.1, 0.3), Vector3(0, 0.05, 0))
				_box(segs, Vector3(0.12, 0.34, 0.2), Vector3(0.2, 0.27, 0))
				_box(segs, Vector3(0.46, 0.1, 0.18), Vector3(0.02, 0.44, 0))
				_path(segs, PackedVector3Array([Vector3(-0.18, 0.39, 0), Vector3(-0.18, 0.12, 0)]))
				_ring(segs, Vector3(0.29, 0.32, 0), Vector3(0, 0.1, 0), Vector3(0, 0, 0.1), 14)
			"ball":
				_ball(segs, 0.27, Vector3(0, 0.27, 0))
			_:
				for c: Array in [[0.1, 0.34, 0.36], [0.32, 0.26, 0.32], [0.54, 0.18, 0.3]]:
					var top: Vector3 = Vector3(0, c[0] + c[2], 0)
					_ring(segs, Vector3(0, c[0], 0), Vector3(c[1], 0, 0), Vector3(0, 0, c[1]), 10)
					for i: int in 5:
						var a: float = i / 5.0 * TAU
						segs.append([Vector3(cos(a) * c[1], c[0], sin(a) * c[1]), top])
				var star: PackedVector3Array = PackedVector3Array()
				for i: int in 11:
					var a: float = i / 10.0 * TAU + PI / 2
					var r: float = 0.05 if i % 2 == 1 else 0.12
					star.append(Vector3(cos(a) * r, 0.95 + sin(a) * r, 0))
				_path(segs, star)
		_n = segs.size()
		_add(self, segs)
		var q: QuadMesh = QuadMesh.new()
		q.size = Vector2.ONE * 1.5
		_halo = Shapes.put(self, q, Shapes.additive(Shapes.glow_texture(), Color(Color("#ffcf6a"), 0.2), true), Vector3(0, 0.3, 0))
		_halo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

	static func _path(segs: Array, pts: PackedVector3Array) -> void:
		for i: int in range(1, pts.size()):
			segs.append([pts[i - 1], pts[i]])

	static func _ring(segs: Array, c: Vector3, u: Vector3, v: Vector3, n: int) -> void:
		var pts: PackedVector3Array = PackedVector3Array()
		for i: int in n + 1:
			var a: float = float(i) / n * TAU
			pts.append(c + u * cos(a) + v * sin(a))
		_path(segs, pts)

	static func _box(segs: Array, s: Vector3, c: Vector3) -> void:
		var h: Vector3 = s / 2.0
		for y: float in [-h.y, h.y]:
			_path(segs, PackedVector3Array([c + Vector3(-h.x, y, -h.z), c + Vector3(h.x, y, -h.z), c + Vector3(h.x, y, h.z), c + Vector3(-h.x, y, h.z), c + Vector3(-h.x, y, -h.z)]))
		for k: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			segs.append([c + Vector3(k.x * h.x, -h.y, k.y * h.z), c + Vector3(k.x * h.x, h.y, k.y * h.z)])

	## 축구공 무늬: 정이십면체의 꼭짓점을 잘라 낸 모서리(오각형 열둘 + 잇는 선)
	static func _ball(segs: Array, r: float, c: Vector3) -> void:
		var g: float = (1.0 + sqrt(5.0)) / 2.0
		var vs: Array[Vector3] = []
		for a: float in [-1.0, 1.0]:
			for b: float in [-g, g]:
				vs.append_array([Vector3(0, a, b), Vector3(a, b, 0), Vector3(b, 0, a)])
		var near: Callable = func(i: int, j: int) -> bool: return i != j and absf(vs[i].distance_to(vs[j]) - 2.0) < 0.01
		var cut: Callable = func(i: int, j: int) -> Vector3: return c + (vs[i] * 2.0 / 3.0 + vs[j] / 3.0).normalized() * r
		for i: int in 12:
			for j: int in 12:
				if not near.call(i, j):
					continue
				if i < j:
					segs.append([cut.call(i, j), cut.call(j, i)])
				for k: int in range(j + 1, 12):
					if near.call(i, k) and near.call(j, k):
						segs.append([cut.call(i, j), cut.call(i, k)])

	func _add(to: Node3D, segs: Array) -> void:
		for layer: Array in [[_core, 0.007], [_soft, 0.018]]:
			var mm: MultiMesh = MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = Shapes.cyl(1.0, 1.0, 1.0, 6)
			mm.instance_count = segs.size()
			for i: int in segs.size():
				var a: Vector3 = segs[i][0]
				var d: Vector3 = (segs[i][1] as Vector3) - a
				var up: Vector3 = d.normalized()
				var q: Quaternion = Quaternion(Vector3.UP, up) if up.y > -0.999 else Quaternion(Vector3.RIGHT, PI)
				mm.set_instance_transform(i, Transform3D(Basis(q).scaled_local(Vector3(layer[1], d.length(), layer[1])), a + d / 2.0))
			var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.material_override = layer[0]
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			to.add_child(mi)
			if to == self:
				_lines.append(mi)

	## draw 그려진 만큼 0~1, glow 밝기 0~1, t 책장 넘기기
	func set_state(draw: float, glow: float, t: float) -> void:
		for l: MultiMeshInstance3D in _lines:
			l.multimesh.visible_instance_count = int(_n * clampf(draw, 0.0, 1.0))
		_core.albedo_color.a = glow
		_soft.albedo_color.a = 0.16 * glow
		(_halo.material_override as StandardMaterial3D).albedo_color.a = 0.2 * glow * clampf(draw, 0.0, 1.0)
		if _page != null:
			_page.visible = draw > 0.95
			_page.rotation.z = PI * (0.5 - 0.5 * cos(t * 5.5)) * 0.95


# ───────────── 스노글로브 ─────────────

## 손바닥 크기(원점 = 받침 바닥, 키 약 0.42). 유리 안에 눈이 내리고, glimpse에 스케치북을 든 작은 유나가 보인다
class Snowglobe:
	extends Node3D
	const FLAKES: int = 60
	const C: Vector3 = Vector3(0, 0.26, 0)
	## 받침 위 하얀 뼈다귀(6장 끝에 처음 보인다)
	var bone: Node3D
	var yuna: PersonView
	var _in: Node3D
	var _yuna_k: float = 1.0
	var _snow: MultiMesh
	var _glow: StandardMaterial3D
	var _night: StandardMaterial3D

	func _init() -> void:
		name = "Snowglobe"
		# 유나가 보일 때 유리 뒤쪽에 깔리는 밤하늘(손에 든 요정 얼굴이 비치지 않게)
		_night = StandardMaterial3D.new()
		_night.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_night.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_night.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		_night.cull_mode = BaseMaterial3D.CULL_FRONT
		_night.albedo_color = Color(Color("#2b4a7a"), 0.0)
		_night.render_priority = -1
		Shapes.put(self, Shapes.sphere(0.157, 32, 20), _night, C)
		Shapes.put(self, Shapes.cyl(0.16, 0.19, 0.1, 24), Shapes.mat("#7a4a2e", 0.6), Vector3(0, 0.05, 0))
		Shapes.put(self, RigProps.torus_flat(0.16, 0.015, 24), Shapes.mat("#e0b021", 0.35, 0.5), Vector3(0, 0.1, 0))
		# 유리 안 눈밭
		Shapes.put(self, Shapes.sphere(0.145, 20, 8, true), Shapes.mat("#f4f8ff", 1.0), Vector3(0, 0.125, 0), Vector3.ZERO, Vector3(1.06, 0.2, 1.06))
		_in = Node3D.new()
		_in.position = Vector3(0, 0.15, 0)
		add_child(_in)
		_snow = MultiMesh.new()
		_snow.transform_format = MultiMesh.TRANSFORM_3D
		_snow.mesh = Shapes.sphere(0.0035, 6, 4)
		_snow.instance_count = FLAKES
		var sm: StandardMaterial3D = Shapes.mat("#ffffff")
		sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		var si: MultiMeshInstance3D = MultiMeshInstance3D.new()
		si.multimesh = _snow
		si.material_override = sm
		si.position = C
		si.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(si)
		var q: QuadMesh = QuadMesh.new()
		q.size = Vector2.ONE * 0.5
		_glow = Shapes.additive(Shapes.glow_texture(), Color(Color("#ffdf9a"), 0.0), true)
		Shapes.put(self, q, _glow, C).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# 유리: 가운데는 맑고 가장자리만 하얗게
		var sh: Shader = Shader.new()
		sh.code = "shader_type spatial;\nrender_mode unshaded, depth_draw_never, shadows_disabled;\nvoid fragment() {\n\tfloat f = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);\n\tALBEDO = vec3(0.86, 0.94, 1.0);\n\tALPHA = 0.06 + 0.5 * f;\n}"
		var gm: ShaderMaterial = ShaderMaterial.new()
		gm.shader = sh
		gm.render_priority = 2
		Shapes.put(self, Shapes.sphere(0.16, 32, 20), gm, C).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var shine: StandardMaterial3D = Shapes.additive(Shapes.glow_texture(), Color(1, 1, 1, 0.8), true)
		var sq: QuadMesh = QuadMesh.new()
		sq.size = Vector2.ONE * 0.08
		Shapes.put(self, sq, shine, Vector3(-0.07, 0.35, 0.11)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		bone = Node3D.new()
		var white: StandardMaterial3D = Shapes.mat(FinaleProps.CREAM, 0.6)
		Shapes.put(bone, Shapes.cyl(0.012, 0.012, 0.08, 8), white, Vector3.ZERO, Vector3(0, 0, PI / 2))
		for sx: float in [-1.0, 1.0]:
			for sz: float in [-1.0, 1.0]:
				Shapes.put(bone, Shapes.sphere(0.014, 8, 6), white, Vector3(sx * 0.042, 0, sz * 0.01))
		bone.position = Vector3(0.03, 0.115, 0.19)
		bone.rotation = Vector3(0, -0.25, 0.12)
		bone.scale = Vector3.ONE * 1.9
		bone.visible = false
		add_child(bone)

	func _ready() -> void:
		if yuna != null:
			return
		yuna = (load("res://scenes/characters/yuna_person.tscn") as PackedScene).instantiate() as PersonView
		_in.add_child(yuna)
		_yuna_k = 0.2 / yuna.height
		# 스케치북을 두 손 앞에
		var book: Node3D = GiftModels.create("sketchbook")
		book.name = "Book"
		book.scale = Vector3.ONE * 1.1 / maxf(0.1, GiftModels.hold_span(book, 1.0))
		book.position = Vector3(0, 1.55, 0.5)
		book.rotation = Vector3(0.9, 0, 0)
		yuna.add_child(book)
		Shapes.cast_shadows(self, false)
		_in.visible = false

	func update(t: float, glimpse: float) -> void:
		for i: int in FLAKES:
			var r: Callable = func(k: int) -> float: return fposmod(sin((i + k) * 12.9898) * 43758.5453, 1.0)
			var y: float = 0.13 - fposmod(float(r.call(0)) * 0.26 + t * (0.04 + float(r.call(7)) * 0.04), 0.24)
			var rr: float = sqrt(float(r.call(5))) * sqrt(maxf(0.0, 0.14 * 0.14 - y * y))
			var a: float = float(r.call(3)) * TAU + t * 0.4
			_snow.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(cos(a) * rr, y, sin(a) * rr)))
		_glow.albedo_color.a = 0.35 * glimpse
		_night.albedo_color.a = 0.92 * glimpse
		_in.visible = glimpse > 0.01
		if _in.visible and yuna != null:
			yuna.scale = Vector3.ONE * _yuna_k * maxf(0.01, glimpse)
			yuna.pose(PersonView.STAND, t)


# ───────────── 루돌프 고삐(빛 끈) ─────────────

## 목 띠 → 썰매 앞코를 잇는 빛 끈 한 줄(등 위로 둥글게 넘어간다)
class Tether:
	extends Node3D
	const SPARKS: int = 8
	var _core: MeshInstance3D
	var _soft: MeshInstance3D
	var _sparks: Array[MeshInstance3D] = []
	var _path: PackedVector3Array
	var _from: Vector3 = Vector3.INF

	func _init() -> void:
		name = "Tether"
		_core = Shapes.put(self, ArrayMesh.new(), FinaleProps.add_mat(Color("#fff1bd"), 0.95))
		_soft = Shapes.put(self, ArrayMesh.new(), FinaleProps.add_mat(Color("#ffc94a"), 0.28))
		for i: int in SPARKS:
			var q: QuadMesh = QuadMesh.new()
			_sparks.append(Shapes.put(self, q, Shapes.additive(Shapes.glow_texture(), Color("#ffe48a"), true)))
		for c: Node in get_children():
			(c as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		visible = false

	func set_line(c: Vector3, e: Vector3, side: Vector3, t: float) -> void:
		visible = true
		if c.distance_to(_from) > 0.015:
			_from = c
			var lift: float = maxf(0.0, c.y - e.y) * 0.5 + 0.8
			var at: Callable = func(u: float, up: float, out: float) -> Vector3: return c.lerp(e, u) + side * out + Vector3(0, up, 0)
			_path = Shapes.resample(Shapes.catmull(PackedVector3Array([c, at.call(0.04, 0.45, 0.2), at.call(0.3, lift, 0.3), at.call(0.65, lift * 0.75, 0.2), at.call(0.9, 0.2, 0.05), e]), 24), 24)
			_core.mesh = Shapes.tube(_path, 0.014, 5)
			_soft.mesh = Shapes.tube(_path, 0.055, 6)
		for k: int in SPARKS:
			var u: float = fposmod(t * 0.8 + float(k) / SPARKS, 1.0)
			var f: float = sin(u * PI)
			_sparks[k].position = _path[mini(_path.size() - 1, int(u * _path.size()))]
			_sparks[k].scale = Vector3.ONE * (0.08 + 0.12 * f)
			(_sparks[k].material_override as StandardMaterial3D).albedo_color.a = 0.9 * f
