# 마을 집 꾸밈(웹판 src/scene/cabinDressing.ts, 2026-12-10 「이 마을을 보면 예쁘다, 둘러보고 싶다」).
# PropKit.build_cabin이 조립한 통나무집(집 단위, 원점 = 바닥 가운데, 앞 = +z)에 밤 마을 분위기를 덧붙인다:
#   창마다 안쪽 따뜻한 불빛 + 창 밖 빛 번짐 + 눈 위 빛 웅덩이, 처마·앞 박공을 따라 늘어진 색 전구 줄(천천히 반짝),
#   처마 끝 고드름, 굴뚝 연기, 문 옆에 걸린 등불.
# 판정과 무관한 화면 처리. 점광원은 쓰지 않는다(빛을 받지 않는 재질·더하기 섞기로만 밝다).
# 움직이는 것(전구 반짝임·연기)은 CabinFx 노드 하나가 맡는다.
class_name CabinDressing
extends RefCounted

## 처마(지붕 맨 아래 끝) 자리: Kenney 지붕 조각을 재서 얻은 값(집 단위)
const EAVE_X: float = 1.14
const EAVE_Y: float = 0.86
## 용마루 높이
const RIDGE_Y: float = 2.33
## 지붕이 앞뒤 벽 밖으로 나온 길이
const OVERHANG: float = 0.7
const BULB_COLORS: Array[String] = ["#ff4b4b", "#ffd34a", "#4bd46a", "#4aa8ff", "#ff8a3d", "#fff1c4"]


## 웹판 rng(seed): 곱하기 합동 난수(같은 시드면 같은 모양)
class Rng:
	var s: int = 1

	func _init(seed_v: int) -> void:
		s = (seed_v * 2654435761) & 0xFFFFFFFF
		if s == 0:
			s = 1

	func next() -> float:
		s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
		return s / 4294967296.0


## 움직이는 꾸밈: 전구 반짝임(초당 15번만 색을 바꾼다)·굴뚝 연기
class CabinFx:
	extends Node3D
	var bulbs: MultiMesh
	var halo: MultiMesh
	var base: Array[Color] = []
	var phase: Array[float] = []
	var smoke: Array[MeshInstance3D] = []
	var smoke_top: Vector3
	var smoke_wob: Array[float] = []
	var smoke_offset: float = 0.0
	var _last: float = -1.0
	var _t: float = 0.0
	const LIFE: float = 4.2

	func _process(delta: float) -> void:
		_t += delta
		_tick(_t)

	func _tick(t: float) -> void:
		if bulbs != null and t - _last >= 1.0 / 15.0:
			_last = t
			for i: int in base.size():
				var k: float = 0.55 + 0.45 * maxf(0.0, sin(t * 1.6 + phase[i]))
				var c: Color = base[i]
				bulbs.set_instance_color(i, Color(c.r * (0.45 + 0.55 * k), c.g * (0.45 + 0.55 * k), c.b * (0.45 + 0.55 * k)))
				if halo != null:
					halo.set_instance_color(i, Color(c.r * k, c.g * k, c.b * k))
		var n: int = smoke.size()
		for i: int in n:
			var u: float = fposmod((t + smoke_offset) / LIFE + float(i) / n, 1.0)
			var sp: MeshInstance3D = smoke[i]
			sp.position = smoke_top + Vector3(u * 0.55 + sin(u * 5.0 + smoke_wob[i]) * 0.06, u * 1.5, cos(u * 4.0 + smoke_wob[i]) * 0.05)
			var sc: float = 0.22 + u * 0.7
			sp.scale = Vector3(sc, sc, sc)
			(sp.material_override as StandardMaterial3D).albedo_color.a = 0.5 * minf(1.0, u * 6.0) * (1.0 - u)


static func _smoke_texture() -> ImageTexture:
	var holder: Resource = load("res://scripts/view/cabin_dressing.gd")
	if not holder.has_meta("smoke"):
		holder.set_meta("smoke", Shapes.radial(64, [[0.0, Color(0.94, 0.957, 0.98, 0.9)], [0.5, Color(0.88, 0.91, 0.95, 0.45)], [1.0, Color(0.86, 0.89, 0.94, 0.0)]]))
	return holder.get_meta("smoke")


static func _glow_texture() -> ImageTexture:
	var holder: Resource = load("res://scripts/view/cabin_dressing.gd")
	if not holder.has_meta("glow"):
		holder.set_meta("glow", Shapes.glow_texture())
	return holder.get_meta("glow")


static func _quad(w: float, h: float, m: Material, pos: Vector3, flat: bool = false) -> MeshInstance3D:
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(w, h)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = q
	mi.material_override = m
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if flat:
		mi.set_meta("flat", true)
	return mi


## 창 불빛·빛 번짐·빛 웅덩이. w: {x, z, ry}
static func _window_light(g: Node3D, w: Dictionary, warm: Material, glow: Material) -> void:
	var slot: Node3D = Node3D.new()
	slot.position = Vector3(w["x"], 0, w["z"])
	slot.rotation.y = w["ry"]
	# 벽 안쪽 바로 뒤 넓은 불빛 판: 벽에 가려 창 구멍으로만 보인다
	slot.add_child(_quad(0.7, 0.66, warm, Vector3(0, 0.52, 0.28)))
	var gl: MeshInstance3D = _quad(1.0, 0.85, glow, Vector3(0, 0.52, 0.9), true)
	gl.sorting_offset = 3.0
	slot.add_child(gl)
	var pool: MeshInstance3D = PropKit.warm_pool(0.5)
	pool.position = Vector3(0, 0.006, 1.15)
	(pool.material_override as StandardMaterial3D).albedo_color.a = 0.7
	slot.add_child(pool)
	g.add_child(slot)


## 두 점 사이를 늘어진 줄로 잇는 점들(웹판 sagLine)
static func _sag_line(a: Vector3, b: Vector3, step: float, sag: float, out: Array[Vector3]) -> void:
	var ln: float = a.distance_to(b)
	var supports: int = maxi(1, roundi(ln / 0.5))
	for k: int in supports:
		var p0: Vector3 = a.lerp(b, float(k) / supports)
		var p1: Vector3 = a.lerp(b, float(k + 1) / supports)
		var n: int = maxi(2, roundi(p0.distance_to(p1) / step))
		for i: int in n:
			var u: float = float(i) / n
			var p: Vector3 = p0.lerp(p1, u)
			p.y -= sin(PI * u) * sag
			out.append(p)
	out.append(b)


static func _unshaded_vc() -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	return m


## 처마·앞 박공을 따라 늘어진 색 전구 줄
static func _lights(g: Node3D, fx: CabinFx, o: Dictionary, rnd: Rng) -> void:
	var z_f: float = float(o["front"]) + 0.5 + OVERHANG - 0.04
	var z_b: float = float(o["back"]) - 0.5 - OVERHANG + 0.04
	var y: float = EAVE_Y - 0.04
	var runs: Array = []
	for sx: float in [-1.0, 1.0]:
		var pts: Array[Vector3] = []
		_sag_line(Vector3(sx * (EAVE_X + 0.02), y, z_b), Vector3(sx * (EAVE_X + 0.02), y, z_f), 0.14, 0.07, pts)
		runs.append(pts)
		var slope: Array[Vector3] = []
		_sag_line(Vector3(sx * (EAVE_X + 0.02), y, z_f + 0.02), Vector3(0, RIDGE_Y - 0.1, z_f + 0.02), 0.14, 0.05, slope)
		runs.append(slope)
	var all: Array[Vector3] = []
	# 전선(짙은 초록 가는 줄)
	var wire: ArrayMesh = ArrayMesh.new()
	for r: Array in runs:
		var arr: Array = []
		arr.resize(Mesh.ARRAY_MAX)
		var v: PackedVector3Array = PackedVector3Array()
		for p: Vector3 in r:
			v.append(p + Vector3(0, 0.02, 0))
			all.append(p)
		arr[Mesh.ARRAY_VERTEX] = v
		wire.add_surface_from_arrays(Mesh.PRIMITIVE_LINE_STRIP, arr)
	var wi: MeshInstance3D = MeshInstance3D.new()
	wi.mesh = wire
	wi.material_override = PropKit.basic(Color("#1f3a26"))
	wi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	wi.set_meta("flat", true)
	g.add_child(wi)
	var bulbs: MultiMesh = MultiMesh.new()
	bulbs.transform_format = MultiMesh.TRANSFORM_3D
	bulbs.use_colors = true
	bulbs.mesh = Shapes.sphere(0.03, 8, 6)
	bulbs.instance_count = all.size()
	var halo: MultiMesh = null
	if not bool(o["low"]):
		halo = MultiMesh.new()
		halo.transform_format = MultiMesh.TRANSFORM_3D
		halo.use_colors = true
		halo.mesh = Shapes.sphere(0.052, 8, 6)
		halo.instance_count = all.size()
	var shift: int = int(floor(rnd.next() * BULB_COLORS.size()))
	for i: int in all.size():
		var t: Transform3D = Transform3D(Basis.IDENTITY, all[i])
		bulbs.set_instance_transform(i, t)
		var c: Color = Color(BULB_COLORS[(i + shift) % BULB_COLORS.size()])
		fx.base.append(c)
		fx.phase.append(rnd.next() * TAU)
		bulbs.set_instance_color(i, c)
		if halo != null:
			halo.set_instance_transform(i, t)
			halo.set_instance_color(i, c)
	var bi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	bi.name = "HouseLights"
	bi.multimesh = bulbs
	bi.material_override = _unshaded_vc()
	bi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.add_child(bi)
	fx.bulbs = bulbs
	if halo != null:
		var hm: StandardMaterial3D = Shapes.additive(null, Color(1, 1, 1, 0.22))
		hm.vertex_color_use_as_albedo = true
		var hi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		hi.multimesh = halo
		hi.material_override = hm
		hi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.add_child(hi)
		fx.halo = halo


## 처마 끝 고드름(길이 제각각)
static func _icicles(g: Node3D, o: Dictionary, rnd: Rng) -> void:
	var z_f: float = float(o["front"]) + 0.5 + OVERHANG - 0.05
	var z_b: float = float(o["back"]) - 0.5 - OVERHANG + 0.05
	var spots: Array[Vector3] = []
	for sx: float in [-1.0, 1.0]:
		var z: float = z_b
		while z <= z_f:
			if rnd.next() >= 0.35:
				spots.append(Vector3(sx * (EAVE_X - 0.02), z + (rnd.next() - 0.5) * 0.03, 0.05 + rnd.next() * rnd.next() * 0.22))
			z += 0.085
	# 끝이 아래로, 원점 = 뿌리
	var cone: CylinderMesh = Shapes.cyl(0.02, 0.0, 1.0, 5)
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = cone
	mm.instance_count = spots.size()
	for i: int in spots.size():
		var s: Vector3 = spots[i]
		mm.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3(1, s.z, 1)), Vector3(s.x, EAVE_Y + 0.01 - s.z / 2, s.y)))
	var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	mi.name = "Icicles"
	mi.multimesh = mm
	mi.material_override = Shapes.mat("#e6f4ff", 0.2, 0.0, "#9cc6ea", 0.3)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.add_child(mi)


## 굴뚝 연기: 몇 덩이가 차례로 피어올라 +x 쪽으로 흩어진다
static func _smoke(g: Node3D, fx: CabinFx, chimney_z: float, rnd: Rng) -> void:
	fx.smoke_top = Vector3(0.704, 2.32, chimney_z)
	fx.smoke_offset = rnd.next() * CabinFx.LIFE
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2.ONE
	for i: int in 9:
		var m: StandardMaterial3D = StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.billboard_keep_scale = true
		m.albedo_texture = _smoke_texture()
		m.albedo_color = Color(1, 1, 1, 0)
		var sp: MeshInstance3D = MeshInstance3D.new()
		sp.name = "ChimneySmoke"
		sp.mesh = q
		sp.material_override = m
		sp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		sp.sorting_offset = 6.0
		sp.set_meta("flat", true)
		fx.add_child(sp)
		fx.smoke.append(sp)
		fx.smoke_wob.append(rnd.next() * TAU)


## 문 옆에 걸린 등불(+ 빛 번짐)
static func _door_lantern(g: Node3D, o: Dictionary) -> void:
	var edge: float = float(o["front"]) + 0.5
	var l: Node3D = PropKit.clone("lanternHanging")
	if l == null:
		return
	l.scale = Vector3.ONE * 0.7
	l.position = Vector3(-0.06, 0.95, edge + 0.12)
	g.add_child(l)
	var gm: StandardMaterial3D = Shapes.additive(_glow_texture(), Color("#ffc46a", 0.85), true)
	var gl: MeshInstance3D = _quad(0.6, 0.6, gm, Vector3(-0.06, 0.74, edge + 0.4), true)
	gl.sorting_offset = 5.0
	g.add_child(gl)


## o: depth, front, back, windows([{x, z, ry}]), chimney_z(없으면 null), warm, seed, low
static func dress(g: Node3D, o: Dictionary) -> void:
	var rnd: Rng = Rng.new(int(o["seed"]))
	var fx: CabinFx = CabinFx.new()
	fx.name = "CabinFx"
	g.add_child(fx)
	var warm: StandardMaterial3D = PropKit.basic(Color(String(o["warm"])))
	var glow: StandardMaterial3D = Shapes.additive(_glow_texture(), Color(Color(String(o["warm"])), 0.3))
	for w: Dictionary in o["windows"]:
		_window_light(g, w, warm, glow)
	_lights(g, fx, o, rnd)
	if bool(o["low"]):
		return
	_icicles(g, o, rnd)
	if o["chimney_z"] != null:
		_smoke(g, fx, float(o["chimney_z"]), rnd)
	_door_lantern(g, o)
