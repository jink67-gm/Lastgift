# 선물 다섯 개와 대상 표시 고리(웹판 src/scene/gifts.ts, 직접 제작 기본 도형) + 손 위에 얹기(웹판 src/scene/hold.ts).
# 원점은 바닥 중심. 판정과 무관(보이는 자리만).
class_name GiftModels
extends RefCounted

## 선물 배율(0장 요정 크기 1.2 기준). 축구공은 민재 키에 맞춘 어린이 공(지름 약 20 cm)
const GIFT_SCALE: Dictionary = {"sketchbook": 0.95, "pencils": 0.9, "ball": 1.25, "repair": 0.9, "sewing": 1.0}
## 요정 크기 1 기준: 손목 위 손바닥 두께, 손목에서 손바닥 가운데까지(앞으로)
const PALM_UP: float = 0.025
const PALM_FWD: float = 0.07
## 손 자리가 없을 때: 가슴 앞 높이·거리
const PLAIN_Y: float = 0.62
const PLAIN_FWD: float = 0.3


static func _m(color: String, roughness: float = 0.8, metallic: float = 0.0) -> StandardMaterial3D:
	return Shapes.mat(color, roughness, metallic)


static func _ribbon(g: Node3D, w: float, h: float, d: float) -> void:
	var m: StandardMaterial3D = _m("#ffd84a", 0.5)
	Shapes.put(g, Shapes.box(w + 0.02, h + 0.02, 0.06), m, Vector3(0, h / 2, 0))
	Shapes.put(g, Shapes.box(0.06, h + 0.02, d + 0.02), m, Vector3(0, h / 2, 0))
	Shapes.put(g, RigProps.torus_flat(0.07, 0.025, 12), m, Vector3(0, h + 0.05, 0))


## 스케치북 표지 그림(해·파도·고래 꼬리): 멀리서도 그림책으로 보이게
static func sketch_cover() -> ImageTexture:
	var img: Image = Shapes.image(128, 96, Color("#d23a3a"))
	Shapes.fill_rect(img, 14, 16, 100, 66, Color("#fff6e0"))
	Shapes.fill_ellipse(img, 92, 34, 11, 11, Color("#ffcc33"))
	var blue: Color = Color("#2f6fd0")
	var x: int = 18
	while x <= 110:
		Shapes.fill_ellipse(img, x, 66 + sin(x / 7.0) * 4, 2.5, 2.5, blue)
		x += 2
	# 고래 꼬리: 두 갈래 지느러미(웹판 이차 곡선 둘)
	var tail: PackedVector2Array = PackedVector2Array()
	for seg: Array in [[Vector2(40, 58), Vector2(30, 40), Vector2(22, 44)], [Vector2(22, 44), Vector2(34, 48), Vector2(40, 58)],
			[Vector2(40, 58), Vector2(46, 40), Vector2(58, 42)], [Vector2(58, 42), Vector2(46, 48), Vector2(40, 58)]]:
		for i: int in 8:
			var t: float = i / 8.0
			var a: Vector2 = seg[0]
			var c: Vector2 = seg[1]
			var b: Vector2 = seg[2]
			tail.append(a.lerp(c, t).lerp(c.lerp(b, t), t))
	for y: int in range(36, 60):
		for xx: int in range(18, 62):
			if Geometry2D.is_point_in_polygon(Vector2(xx + 0.5, y + 0.5), tail):
				img.set_pixel(xx, y, blue)
	return Shapes.texture(img)


static func create(kind: String) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = kind
	match kind:
		"sketchbook":
			# 뒤표지(갈색 판지) + 종이 묶음 + 그림 있는 빨간 앞표지 + 위쪽 흰 스프링
			Shapes.put(g, Shapes.box(0.54, 0.025, 0.4), _m("#8a6a4a"), Vector3(0, 0.0125, 0))
			Shapes.put(g, Shapes.box(0.52, 0.05, 0.38), _m("#fbf8f0"), Vector3(0, 0.05, 0.005))
			Shapes.put(g, Shapes.box(0.54, 0.02, 0.4), _m("#c23232"), Vector3(0, 0.085, 0))
			var top: PlaneMesh = PlaneMesh.new()
			top.size = Vector2(0.54, 0.4)
			Shapes.put(g, top, Shapes.tex_mat(sketch_cover(), 0.8), Vector3(0, 0.0955, 0))
			var ring_m: StandardMaterial3D = _m("#e8ecf2", 0.4, 0.5)
			for i: int in range(-5, 6):
				# 웹판 고리(XY 면)를 y축 90° 돌린 것 = YZ 면
				Shapes.put(g, Shapes.torus_xy(0.026, 0.007, 10), ring_m, Vector3(i * 0.045, 0.06, -0.2), Vector3(0, PI / 2, 0))
		"pencils":
			# 색연필 통: 남색 통 + 금띠 + 리본, 깎은 색연필 일곱 자루(나무 끝 + 심 색)
			Shapes.put(g, Shapes.cyl(0.11, 0.1, 0.22, 16), _m("#2a4f9a"), Vector3(0, 0.11, 0))
			Shapes.put(g, Shapes.cyl(0.113, 0.113, 0.03, 16), _m("#e0b64e", 0.4, 0.5), Vector3(0, 0.17, 0))
			Shapes.put(g, Shapes.torus_xy(0.035, 0.012, 10), _m("#d23a3a"), Vector3(0, 0.17, 0.115))
			var wood: StandardMaterial3D = _m("#e8c99a")
			var cols: Array = ["#d23a3a", "#e0b021", "#2f9a4a", "#2f6fd0", "#7a4ad0", "#e07a2a", "#2f6fd0"]
			for i: int in cols.size():
				var a: float = (i / 7.0) * TAU
				var r: float = 0.0 if i == 6 else 0.055
				var k: float = 1.0 if r > 0.0 else 0.0
				var p: Node3D = Node3D.new()
				var c: StandardMaterial3D = _m(cols[i])
				Shapes.put(p, Shapes.cyl(0.019, 0.019, 0.26, 6), c)
				Shapes.put(p, Shapes.cyl(0.0, 0.019, 0.045, 6), wood, Vector3(0, 0.152, 0))
				Shapes.put(p, Shapes.cyl(0.0, 0.008, 0.018, 6), c, Vector3(0, 0.184, 0))
				p.position = Vector3(cos(a) * r, 0.25 + (i % 3) * 0.02, sin(a) * r)
				p.basis = Basis.from_euler(Vector3(sin(a) * 0.18 * k, 0, -cos(a) * 0.18 * k), EULER_ORDER_XYZ)
				g.add_child(p)
		"ball":
			_ball(g)
		"repair":
			# 트리 수리 상자: 초록 공구 상자(진한 뚜껑·쇠 걸쇠·손잡이) + 뚜껑 위에 감긴 전구 줄
			Shapes.put(g, Shapes.box(0.5, 0.2, 0.3), _m("#2f8a46"), Vector3(0, 0.1, 0))
			Shapes.put(g, Shapes.box(0.52, 0.08, 0.32), _m("#236b37"), Vector3(0, 0.24, 0))
			for x: float in [-0.15, 0.15]:
				Shapes.put(g, Shapes.box(0.06, 0.07, 0.02), _m("#c8ccd4", 0.3, 0.7), Vector3(x, 0.2, 0.16))
			Shapes.put(g, RigProps.torus_arc(0.09, 0.018, 6, 12, PI), _m("#3b3f4a"), Vector3(0, 0.28, 0))
			var bulbs: Array = ["#ffd36b", "#ff6b5e", "#7fc8ff", "#a6f08a"]
			for i: int in 10:
				var a: float = (i / 10.0) * TAU
				var bm: StandardMaterial3D = PropKit.basic(Color(bulbs[i % 4]))
				Shapes.put(g, Shapes.sphere(0.022, 8, 6), bm, Vector3(cos(a) * 0.13, 0.295, sin(a) * 0.08))
			# 전구 줄(웹판 고리를 x축 90° 눕히고 0.13 × 0.13 × 0.08로 누른 것)
			Shapes.put(g, RigProps.torus_flat(1.0, 0.08, 24), _m("#2c4a32"), Vector3(0, 0.285, 0), Vector3.ZERO, Vector3(0.13, 0.08, 0.13))
		"sewing":
			# 재봉틀 상자: 나무판 상자(판 사이 홈) + 쇠 모서리 + 양끝 손잡이 막대 + 노란 끈
			var w: float = 1.4
			var h: float = 0.6
			var d: float = 0.7
			Shapes.put(g, Shapes.box(w, h, d), _m("#a8804f"), Vector3(0, h / 2, 0))
			var groove: StandardMaterial3D = _m("#6e4f2f")
			for y: float in [0.15, 0.3, 0.45]:
				Shapes.put(g, Shapes.box(w + 0.004, 0.012, d + 0.004), groove, Vector3(0, y, 0))
			var iron: StandardMaterial3D = _m("#4a4f5a", 0.4, 0.6)
			for sx: float in [-1.0, 1.0]:
				for sz: float in [-1.0, 1.0]:
					for y: float in [0.04, h - 0.04]:
						Shapes.put(g, Shapes.box(0.1, 0.09, 0.1), iron, Vector3(sx * (w / 2 - 0.04), y, sz * (d / 2 - 0.04)))
			_ribbon(g, w, h, d)
			var dark: StandardMaterial3D = _m("#3b3f4a")
			for sx: float in [-1.0, 1.0]:
				Shapes.put(g, Shapes.cyl(0.03, 0.03, d * 0.6, 8), dark, Vector3(sx * (w / 2 + 0.09), 0.4, 0), Vector3(PI / 2, 0, 0))
				for sz: float in [-1.0, 1.0]:
					Shapes.put(g, Shapes.box(0.1, 0.04, 0.04), dark, Vector3(sx * (w / 2 + 0.05), 0.4, sz * d * 0.28))
	Shapes.cast_shadows(g)
	return g


## 축구공(흰 바탕 + 검은 오각형 열둘) + 빨간 리본 십자 + 위 나비 매듭
static func _ball(g: Node3D) -> void:
	var r: float = 0.2
	Shapes.put(g, Shapes.sphere(r, 24, 16), _m("#fbfbf8", 0.5), Vector3(0, r, 0))
	# 정이십면체 꼭짓점 열둘 = 오각형 자리
	var t: float = (1.0 + sqrt(5.0)) / 2.0
	var verts: Array[Vector3] = []
	for a: float in [-1.0, 1.0]:
		for b: float in [-t, t]:
			verts.append_array([Vector3(a, b, 0), Vector3(0, a, b), Vector3(b, 0, a)])
	var patch_m: StandardMaterial3D = _m("#22252c", 0.6)
	var pent: ArrayMesh = _pentagon(0.062)
	for v0: Vector3 in verts:
		var v: Vector3 = v0.normalized()
		var mi: MeshInstance3D = Shapes.put(g, pent, patch_m, v * (r + 0.002) + Vector3(0, r, 0))
		# 판의 +z가 바깥을 보게(웹판 lookAt: 물체 +z를 목표로)
		var up: Vector3 = Vector3.UP if absf(v.y) < 0.99 else Vector3.RIGHT
		mi.basis = Basis.looking_at(-v, up)
	var red: StandardMaterial3D = _m("#d23a3a", 0.5)
	for rot: float in [0.0, PI / 2]:
		Shapes.put(g, Shapes.torus_xy(r + 0.006, 0.016, 28), red, Vector3(0, r, 0), Vector3(0, rot, 0))
	for sx: float in [-1.0, 1.0]:
		Shapes.put(g, Shapes.torus_xy(0.05, 0.016, 12), red, Vector3(sx * 0.05, r * 2 + 0.03, 0), Vector3(sx * 0.5, PI / 2, 0))
	Shapes.put(g, Shapes.sphere(0.022, 8, 6), red, Vector3(0, r * 2 + 0.012, 0))


## 웹판 CircleGeometry(r, 5): XY 면, +z를 보는 오각형
static func _pentagon(r: float) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_normal(Vector3.BACK)
	for i: int in 5:
		var a0: float = TAU * i / 5.0
		var a1: float = TAU * (i + 1) / 5.0
		st.add_vertex(Vector3.ZERO)
		st.add_vertex(Vector3(cos(a1), sin(a1), 0) * r)
		st.add_vertex(Vector3(cos(a0), sin(a0), 0) * r)
	return st.commit()


## 가까운 대상을 미리 보여 주는 바닥 고리(웹판 RingGeometry(0.42, 0.55, 32))
static func target_ring() -> MeshInstance3D:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_normal(Vector3.UP)
	var seg: int = 32
	for i: int in seg:
		var a0: float = TAU * i / seg
		var a1: float = TAU * (i + 1) / seg
		var i0: Vector3 = Vector3(cos(a0), 0, sin(a0)) * 0.42
		var o0: Vector3 = Vector3(cos(a0), 0, sin(a0)) * 0.55
		var i1: Vector3 = Vector3(cos(a1), 0, sin(a1)) * 0.42
		var o1: Vector3 = Vector3(cos(a1), 0, sin(a1)) * 0.55
		for p: Vector3 in [i0, i1, o0, o0, i1, o1]:
			st.add_vertex(p)
	var m: StandardMaterial3D = PropKit.basic(Color(Color("#ffd84a"), 0.9))
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "TargetRing"
	mi.mesh = st.commit()
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position.y = 0.02
	mi.visible = false
	return mi


static func gift_scale(kind: String, elf_scale: float) -> float:
	return (float(GIFT_SCALE[kind]) * elf_scale) / 1.2


## 손 위에 얹은 물건의 가로 폭(요정 크기 1 기준). 요정이 이 폭에 맞춰 두 손 사이를 맞춘다
static func hold_span(v: Node3D, elf_scale: float) -> float:
	var lo: float = INF
	var hi: float = -INF
	var inv: Transform3D = Transform3D(Basis.from_scale(v.scale), Vector3.ZERO)  # 회전·자리를 뺀 크기만
	for n: Node in v.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		var xf: Transform3D = inv * Mittens.rel(mi, v)
		var ab: AABB = mi.mesh.get_aabb()
		for c: int in 8:
			var x: float = (xf * ab.get_endpoint(c)).x
			lo = minf(lo, x)
			hi = maxf(hi, x)
	return (hi - lo) / elf_scale


## 손 위 자리(frame {pos, quat}, 비었으면 기본 자리)에 물건 v를 얹는다
static func place_on_hands(v: Node3D, frame: Dictionary, x: float, z: float, yaw: float, scale: float) -> void:
	var s: Vector3 = v.scale
	if not frame.is_empty():
		var q: Quaternion = frame["quat"]
		v.quaternion = q
		v.position = frame["pos"] + q * Vector3(0, PALM_UP * scale, PALM_FWD * scale)
	else:
		v.rotation = Vector3(0, yaw, 0)
		v.position = Vector3(x + sin(yaw) * PLAIN_FWD * scale, PLAIN_Y * scale, z + cos(yaw) * PLAIN_FWD * scale)
	v.scale = s


## 바닥에 내려놓을 때 자세를 되돌린다
static func place_on_ground(v: Node3D, x: float, z: float) -> void:
	var s: Vector3 = v.scale
	v.rotation = Vector3.ZERO
	v.position = Vector3(x, 0, z)
	v.scale = s


## 집기·놓기 이어 주기: 들거나 내려놓는 순간 바닥 ↔ 손으로 순간 이동하지 않게 0.25초 옮긴다. 집을 때는 살짝 들어 올리는 호
class HoldTween:
	var sec: float = 0.25
	var st: Dictionary = {}

	## v를 이번 프레임 목표 자리에 놓은 뒤 부른다
	func apply(id: String, v: Node3D, held: bool, now: float) -> void:
		if not st.has(id):
			st[id] = {"held": held, "pos": v.position, "quat": v.quaternion, "from": null}
		var s: Dictionary = st[id]
		if s["held"] != held:
			s["from"] = {"pos": s["pos"], "quat": s["quat"], "t0": now, "up": held}
			s["held"] = held
		if s["from"] != null:
			var f: Dictionary = s["from"]
			var t: float = (now - float(f["t0"])) / sec
			if t >= 1.0 or t < 0.0:
				s["from"] = null
			else:
				var e: float = t * t * (3.0 - 2.0 * t)
				var scl: Vector3 = v.scale
				var target_q: Quaternion = v.quaternion
				v.position = (f["pos"] as Vector3).lerp(v.position, e)
				if f["up"]:
					v.position.y += sin(PI * e) * 0.08
				v.quaternion = (f["quat"] as Quaternion).slerp(target_q, e)
				v.scale = scl
		s["pos"] = v.position
		s["quat"] = v.quaternion
