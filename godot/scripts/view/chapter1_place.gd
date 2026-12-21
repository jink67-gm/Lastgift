# 1장 장소(웹판 src/scene/chapter1.ts): 돌 아치 → 우편함 골목 → 갈림길 동네(집 넷·낮은 돌담·나무 대문) → 유나네 앞마당.
# 판정 없음(충돌은 코어 DataCh1). 좌표는 길 좌표(s 위, t 오른쪽) → DataLane.w로 월드.
# 웹판과 같게 지은 것: 길·울타리·눈둑·아치, 골목 집(Tiny Treats)·우편함 무늬·화분·대문, 낮은 돌담, 유나네 집 껍데기(문·창·현관 계단·처마),
#   창가 유나(사용자 에셋 yuna.glb)와 성에, 현관 문간·두리번 유나, 초인종·센서등·벽 스위치·배달 깔개, 앞마당 엄폐물·물통·디딤돌.
# Godot에서 새로 다듬은 것(2026-12-10 "별로면 새로 만들어도 돼"): 창 너머 방은 웹판의 가구 하나하나 대신 따뜻한 벽·책상·등으로 줄였다.
class_name Chapter1Place
extends Node3D

const SNOW: String = "#f4f7fc"
const STOOL_H: float = 0.55
const FROST_OPACITY: float = 0.3
## 창 무리 안 방(창 무리 기준: x = 길 오른쪽, +z = 바깥, 유리 z 1.5)
const ROOM: Dictionary = {"x0": -2.36, "x1": 2.36, "z0": -5.0, "z1": 1.05, "ceil": 6.55}
const PAINT: Dictionary = {"yuna": "#f1ece2", "A": "#5f8f5a", "B": "#b5703f", "C": "#7f9fc4"}

var D: Dictionary = {}
var detail: String = "normal"
var doorstep: Array[Vector3] = []
var window_center: Vector3
var door_center: Vector3
var frost: MeshInstance3D
var window_yuna: YunaView
var porch_yuna: YunaView
var sil: Node3D  # 창가 유나를 담은 무리(웹판 yunaPlaceholder)
var seat: Vector3
var _home_leaf: Node3D
var _gates: Dictionary = {}  # id → {leaf, base, sign}
var _bell: Dictionary = {}
var _mat_trim: StandardMaterial3D
var _lamp_mat: StandardMaterial3D
var _lamp_light: OmniLight3D
var _lamp_pool: MeshInstance3D
var _switch_lever: MeshInstance3D
var _switch_led: StandardMaterial3D
var _door_group: Node3D
var _door_out: Vector3
var _door_sill: Vector3
var _base: Vector3
## 유나 손전등 빛(앞마당 바닥에 비친 부채꼴). 보는 쪽을 알려 준다
var beam: MeshInstance3D
var _beam_mesh: ImmediateMesh
var _last_t: float = NAN
var _snow_mat: StandardMaterial3D


func _init(level: String = "normal") -> void:
	name = "Chapter1Place"
	detail = level
	for k: String in [
		"YAW", "HOUSE_SCALE", "HOUSE_HALF", "YUNA_HOME", "YARD_DEPTH", "LANE_HALF", "ARCH", "STREETS", "GATE_HALF", "YARD",
		"LOW_WALL_H", "GATES", "CH1_HOUSES", "YUNA_WINDOW", "LANDMARKS", "STREET_FENCES", "YUNA_FENCES", "LOW_WALLS",
		"BUCKET", "PORCH_STEPS", "GARDEN_PATH", "YARD_BENCH", "COVERS", "PORCH", "DELIVERY_MAT", "GIFT_OFFSETS", "DOORBELL",
		"PORCH_CANOPY", "PORCH_SWITCH",
	]:
		D[k] = GameData.get_value("data_chapter1", k)
	_snow_mat = Shapes.mat(SNOW, 1.0)
	_build()


# ───────────── 좌표 ─────────────

func _at(s: float, t: float, y: float = 0.0) -> Vector3:
	var p: Dictionary = DataLane.w(s, t)
	return Vector3(p["x"], y, p["z"])


func _wd(s: float, t: float) -> Dictionary:
	return DataLane.w(s, t)


func _yaw(n: String) -> float:
	return float(D["YAW"][n])


func _face_yaw(h: Dictionary) -> float:
	return _yaw("back") if h["faces"] == "back" else (_yaw("left") if h["faces"] == "left" else _yaw("right"))


func _half_of(h: Dictionary) -> Dictionary:
	if h.get("yuna", false):
		var yh: Dictionary = D["YUNA_HOME"]
		return {"w": yh["halfWidth"], "d": yh["halfDepth"]}
	return D["HOUSE_HALF"]


func _door_off(h: Dictionary) -> float:
	return 0.0 if h.get("yuna", false) else 0.8 * float(D["HOUSE_SCALE"])


## 집 기준(앞으로 ahead, 마주 본 사람의 오른쪽으로 side) → 길 좌표(웹판 housePoint)
func _house_point(h: Dictionary, ahead: float, side: float) -> Vector2:
	var face: Vector2 = Vector2(-1, 0) if h["faces"] == "back" else (Vector2(0, -1) if h["faces"] == "left" else Vector2(0, 1))
	var look: Vector2 = -face
	var right: Vector2 = Vector2(-look.y, look.x)
	return Vector2(float(h["s"]), float(h["t"])) + face * ahead + right * side


func _door_of(h: Dictionary) -> Vector2:
	return _house_point(h, float(_half_of(h)["d"]), _door_off(h))


func _gate_by(id: String) -> Dictionary:
	return JS.find_by(D["GATES"], "id", id)


func _gate_of(h: Dictionary) -> Vector2:
	if h.get("lowWall", false):
		var g: Dictionary = _gate_by(h["id"])
		return Vector2(g["s"], g["t"])
	return _house_point(h, float(D["HOUSE_HALF"]["d"]) + float(D["YARD_DEPTH"]), _door_off(h))


func _mailbox_of(h: Dictionary) -> Vector2:
	if h.get("lowWall", false):
		var g: Dictionary = _gate_by(h["id"])
		var side: float = -1.0 if h["mailSide"] == "left" else 1.0
		var off: float = (float(D["GATE_HALF"]) + 0.9) * side
		var out: float = float(g["out"])
		var look: Vector2 = Vector2(-out, 0) if g["axis"] == "t" else Vector2(0, -out)
		var right: Vector2 = Vector2(-look.y, look.x)
		return Vector2(float(g["s"]) + right.x * off + (out * 0.55 if g["axis"] == "t" else 0.0), float(g["t"]) + right.y * off + (out * 0.55 if g["axis"] == "s" else 0.0))
	return _house_point(h, float(D["HOUSE_HALF"]["d"]) + float(D["YARD_DEPTH"]) + 0.5, _door_off(h) + (-1.9 if h["mailSide"] == "left" else 1.9))


func _pot_of(h: Dictionary) -> Vector2:
	var yuna: bool = h.get("yuna", false)
	return _house_point(h, float(_half_of(h)["d"]) + (2.4 if yuna else 0.7), _door_off(h) + (-1.7 if h["potSide"] == "left" else 1.7) * (2.0 if yuna else 1.0))


func _in_street(s: float, t: float) -> bool:
	for k: String in D["STREETS"]:
		var r: Dictionary = D["STREETS"][k]
		if s >= float(r["s0"]) and s <= float(r["s1"]) and t >= float(r["t0"]) and t <= float(r["t1"]):
			return true
	return false


func _fade(n: Node3D) -> Node3D:
	n.set_meta("fadeable", true)
	return n


func _box(parent: Node3D, w: float, h: float, d: float, pos: Vector3, m: Material, euler: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	return Shapes.put(parent, Shapes.box(w, h, d), m, pos, euler)


## 모델을 키 h에 맞춘다(웹판 fitHeight)
static func fit_height(o: Node3D, h: float) -> Node3D:
	var box: AABB = AABB()
	var first: bool = true
	for n: Node in o.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		var xf: Transform3D = Transform3D.IDENTITY
		var p: Node = mi
		while p != null and p != o:
			xf = (p as Node3D).transform * xf if p is Node3D else xf
			p = p.get_parent()
		var b: AABB = xf * mi.get_aabb()
		box = b if first else box.merge(b)
		first = false
	var g: Node3D = Node3D.new()
	g.add_child(o)
	if not first and box.size.y > 1e-4:
		o.scale = Vector3.ONE * (h / box.size.y)
		o.position.y = -box.position.y * o.scale.y
	return g


# ───────────── 짓기 ─────────────

func _build() -> void:
	var ground_m: StandardMaterial3D = Shapes.mat("#eef2f8", 1.0)
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(260, 260)
	var ground: MeshInstance3D = Shapes.put(self, pm, ground_m, _at(24, -2, -0.01))
	ground.name = "Ground"
	ground.set_meta("flat", true)
	PlazaDressing.apply_snow_surface([ground], detail)
	_roads()
	var arch: Node3D = _stone_arch()
	arch.position = _at(float(D["ARCH"]["s"]), 0)
	arch.rotation.y = _yaw("back")
	add_child(_fade(arch))
	for seg: Array in D["STREET_FENCES"]:
		var a: Dictionary = seg[0]
		var b: Dictionary = seg[1]
		var ms: float = (float(a["s"]) + float(b["s"])) / 2.0
		var mt: float = (float(a["t"]) + float(b["t"])) / 2.0
		var ns: float = 1.0 if a["t"] == b["t"] else 0.0
		var nt: float = 0.0 if a["t"] == b["t"] else 1.0
		var sgn: float = -1.0 if _in_street(ms + ns * 0.8, mt + nt * 0.8) else 1.0
		add_child(PlazaDressing.edge_fence(_wd(a["s"], a["t"]), _wd(b["s"], b["t"]), -1.0, _wd(ns * sgn, nt * sgn)))
	for seg: Array in D["YUNA_FENCES"]:
		var a: Vector3 = _at(seg[0]["s"], seg[0]["t"])
		var b: Vector3 = _at(seg[1]["s"], seg[1]["t"])
		var ln: float = a.distance_to(b)
		var panels: int = maxi(1, int(round(ln / 2.7)))
		add_child(PlazaDressing.edge_fence({"x": a.x, "z": a.z}, {"x": b.x, "z": b.z}, ln / (2.5 * panels) - 0.000001))
	add_child(PlazaDressing.berm([_wd(-15, -4.5), _wd(-15.5, 0), _wd(-15, 4.5)], 3.0, 0.7, 3.0))
	_houses()
	for seg: Array in D["LOW_WALLS"]:
		add_child(_low_wall(seg[0], seg[1]))
	for g: Dictionary in D["GATES"]:
		_yard_gate(g, PAINT.get(g["id"], "#b5703f"))
	var lm: Dictionary = D["LANDMARKS"]
	var pb: Node3D = _post_box()
	pb.position = _at(lm["postBox"]["s"], lm["postBox"]["t"])
	pb.rotation.y = _yaw("back")
	add_child(pb)
	var ct: Node3D = PlazaView.plaza_tree(detail)
	ct.name = "CornerTree"
	ct.scale = Vector3.ONE * 0.62
	ct.position = _at(lm["cornerTree"]["s"], lm["cornerTree"]["t"])
	add_child(_fade(ct))
	_window()
	_street_props()
	_yard()
	_porch()
	Shapes.cast_shadows(self)


func _roads() -> void:
	var st: Dictionary = D["STREETS"]
	var M: Dictionary = st["M"]
	var Dd: Dictionary = st["D"]
	var X: Dictionary = st["X"]
	var LU: Dictionary = st["LU"]
	var RU: Dictionary = st["RU"]
	var U: Dictionary = st["U"]
	var mid: Callable = func(a: Variant, b: Variant) -> float: return (float(a) + float(b)) / 2.0
	var xs: float = mid.call(X["s0"], X["s1"])
	var us: float = mid.call(U["s0"], U["s1"])
	var roads: Array = [
		[[-14, 0], [D["ARCH"]["s"], 0], [10, 0.3], [xs, 0]],
		[[mid.call(Dd["s0"], Dd["s1"]), float(M["t0"]) + 0.5], [mid.call(Dd["s0"], Dd["s1"]), float(Dd["t0"]) + 1]],
		[[xs, float(X["t0"]) + 3], [xs + 0.3, 0], [xs, float(X["t1"]) - 3]],
		[[xs, mid.call(LU["t0"], LU["t1"])], [us, mid.call(LU["t0"], LU["t1"])]],
		[[xs, mid.call(RU["t0"], RU["t1"])], [float(RU["s1"]) - 1, mid.call(RU["t0"], RU["t1"])]],
		[[us, float(U["t0"]) + 3], [us + 0.4, -8], [us, float(U["t1"]) - 2.5]],
	]
	for r: Array in roads:
		var pts: Array = []
		for p: Array in r:
			pts.append(_wd(p[0], p[1]))
		add_child(PlazaDressing.packed_path({"width": 3.0, "points": pts}, detail))


func _stone_arch() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "StoneArch"
	var stone: StandardMaterial3D = Shapes.mat("#b9a990", 0.95)
	var dark: StandardMaterial3D = Shapes.mat("#9c8d76", 0.95)
	var a: Dictionary = D["ARCH"]
	var span: float = a["halfSpan"]
	var pillar_h: float = float(a["height"]) - 1.4
	for sgn: float in [-1.0, 1.0]:
		var y: float = 0.0
		var i: int = 0
		while y < pillar_h:
			var h: float = 0.55 + ((i * 37) % 5) * 0.05
			_box(g, 1.35 - (i % 2) * 0.12, h, 1.2, Vector3(sgn * span, y + h / 2, 0), dark if i % 3 == 1 else stone)
			y += h + 0.03
			i += 1
	var n: int = 11
	for i: int in n:
		var ang: float = PI - (i + 0.5) * (PI / n)
		_box(g, 0.95, 0.85, 1.2, Vector3(cos(ang) * span, pillar_h + sin(ang) * 1.5, 0), dark if i % 2 else stone, Vector3(0, 0, ang - PI / 2))
	# 눈 얹힌 머리(반원 고리를 납작하게)
	for i: int in 14:
		var ang: float = PI * (i + 0.5) / 14.0
		_box(g, 0.75, 0.3, 1.5, Vector3(cos(ang) * span, pillar_h + 0.5 + sin(ang) * 1.52, 0), _snow_mat, Vector3(0, 0, ang - PI / 2))
	for sgn: float in [-1.0, 1.0]:
		var sh: MeshInstance3D = PlazaDressing.contact_shadow(1.8, 1.8, 0.35)
		sh.position = Vector3(sgn * span, 0.01, 0)
		g.add_child(sh)
	return g


## 돌을 엇갈려 쌓은 담(웹판 stoneWall): 원점 = 바닥 가운데, 길이는 x
static func stone_wall(ln: float, h: float, d: float, seed_v: int = 1) -> MeshInstance3D:
	var r: int = (seed_v * 9301 + 49297) % 2147483647
	var rand: Callable = func() -> float:
		r = (r * 16807) % 2147483647
		return r / 2147483647.0
	var tones: Array[Color] = [Color("#a89a86"), Color("#9c8f7c"), Color("#b3a690"), Color("#958877")]
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows: int = maxi(2, int(round(h / 0.36)))
	var rh: float = h / rows
	for row: int in rows:
		var x: float = -ln / 2 + (-0.3 if row % 2 else 0.0)
		while x < ln / 2:
			var w: float = 0.55 + rand.call() * 0.35
			var x0: float = maxf(-ln / 2, x)
			var x1: float = minf(ln / 2, x + w)
			if x1 - x0 > 0.1:
				var dd: float = d + (rand.call() - 0.5) * 0.06
				var c: Vector3 = Vector3((x0 + x1) / 2, rh * (row + 0.5), (rand.call() - 0.5) * 0.05)
				var col: Color = tones[int(floor(rand.call() * tones.size())) % tones.size()]
				_add_box(st, c, Vector3(x1 - x0 - 0.04, rh - 0.04, dd), col)
			x += w
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = st.commit()
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.95
	m.material_override = mat
	return m


static func _add_box(st: SurfaceTool, c: Vector3, s: Vector3, col: Color) -> void:
	var h: Vector3 = s / 2
	var faces: Array = [
		[Vector3.RIGHT, Vector3(0, 0, 1), Vector3(0, 1, 0)], [Vector3.LEFT, Vector3(0, 0, -1), Vector3(0, 1, 0)],
		[Vector3.UP, Vector3(1, 0, 0), Vector3(0, 0, 1)], [Vector3.DOWN, Vector3(1, 0, 0), Vector3(0, 0, -1)],
		[Vector3.BACK, Vector3(-1, 0, 0), Vector3(0, 1, 0)], [Vector3.FORWARD, Vector3(1, 0, 0), Vector3(0, 1, 0)],
	]
	st.set_color(col)
	for f: Array in faces:
		var n: Vector3 = f[0]
		var u: Vector3 = f[1]
		var v: Vector3 = f[2]
		var o: Vector3 = c + n * h
		var uu: Vector3 = u * h
		var vv: Vector3 = v * h
		var p: Array[Vector3] = [o - uu - vv, o + uu - vv, o + uu + vv, o - uu + vv]
		st.set_normal(n)
		# Godot 앞면 = 시계 방향
		for k: int in [0, 2, 1, 0, 3, 2]:
			st.add_vertex(p[k])


func _low_wall(a: Dictionary, b: Dictionary) -> Node3D:
	var g: Node3D = Node3D.new()
	var pa: Vector3 = _at(a["s"], a["t"])
	var pb: Vector3 = _at(b["s"], b["t"])
	var ln: float = pa.distance_to(pb)
	var h: float = D["LOW_WALL_H"]
	g.add_child(stone_wall(ln, h, 0.5, int(round(ln * 7))))
	_box(g, ln + 0.1, 0.22, 0.7, Vector3(0, h + 0.08, 0), _snow_mat)
	g.position = (pa + pb) / 2
	g.rotation.y = atan2(pb.x - pa.x, pb.z - pa.z) - PI / 2
	return _fade(g)


func _yard_gate(gd: Dictionary, paint: String) -> void:
	var group: Node3D = Node3D.new()
	group.name = "Gate_" + String(gd["id"])
	var stone: StandardMaterial3D = Shapes.mat("#9c8d76", 0.95)
	var half: float = D["GATE_HALF"]
	var wall_h: float = D["LOW_WALL_H"]
	var s: float = gd["s"]
	var t: float = gd["t"]
	var ends: Array[Vector2] = [Vector2(s, t - half), Vector2(s, t + half)]
	if gd["axis"] != "t":
		ends = [Vector2(s - half, t), Vector2(s + half, t)]
	var lamp: StandardMaterial3D = PropKit.basic(Color("#ffe2a0"))
	for e: Vector2 in ends:
		_box(group, 0.72, wall_h + 0.55, 0.72, _at(e.x, e.y, (wall_h + 0.55) / 2), stone)
		_box(group, 0.88, 0.22, 0.88, _at(e.x, e.y, wall_h + 0.66), _snow_mat)
		Shapes.put(group, Shapes.sphere(0.13, 10, 8), lamp, _at(e.x, e.y, wall_h + 0.92))
	var hinge: Vector3 = _at(ends[0].x, ends[0].y)
	var other: Vector3 = _at(ends[1].x, ends[1].y)
	var ln: float = half * 2 - 0.5
	var leaf: Node3D = Node3D.new()
	leaf.position = hinge
	leaf.rotation.y = atan2(other.x - hinge.x, other.z - hinge.z)
	var wood: StandardMaterial3D = Shapes.mat(paint, 0.85)
	var dark: StandardMaterial3D = Shapes.mat("#5a3a24", 0.9)
	var hh: float = wall_h + 0.15
	var panel: Node3D = Node3D.new()
	panel.position.z = 0.25
	for y: float in [0.3, hh - 0.25]:
		_box(panel, 0.08, 0.14, ln, Vector3(0, y, ln / 2), dark)
	var n: int = 7
	for i: int in n:
		var z: float = 0.12 + i * (ln - 0.24) / (n - 1)
		var ph: float = hh - 0.05 + sin(float(i) / (n - 1) * PI) * 0.28
		_box(panel, 0.06, ph, 0.22, Vector3(0.05, ph / 2 + 0.05, z), wood)
		Shapes.put(panel, Shapes.cyl(0.0, 0.13, 0.16, 4), wood, Vector3(0.05, ph + 0.13, z), Vector3(0, PI / 4, 0))
	var bl: float = Vector2(ln, hh - 0.55).length()
	_box(panel, 0.07, 0.12, bl, Vector3(0.09, hh / 2 + 0.02, ln / 2), dark, Vector3(atan2(hh - 0.55, ln), 0, 0))
	Shapes.put(panel, Shapes.torus_xy(0.09, 0.025, 12), Shapes.mat("#e0b64e", 0.35, 0.6), Vector3(0.12, hh * 0.6, ln - 0.12), Vector3(0, PI / 2, 0))
	_box(panel, 0.16, 0.08, ln - 0.1, Vector3(0, hh - 0.12, ln / 2), _snow_mat)
	leaf.add_child(panel)
	group.add_child(leaf)
	var out: float = gd["out"]
	var inward: Dictionary = _wd(-out, 0) if gd["axis"] == "t" else _wd(0, -out)
	var tip: Vector2 = Vector2(sin(leaf.rotation.y + 0.3), cos(leaf.rotation.y + 0.3))
	var sgn: float = 1.0 if tip.x * float(inward["x"]) + tip.y * float(inward["z"]) > 0 else -1.0
	_gates[gd["id"]] = {"leaf": leaf, "base": leaf.rotation.y, "sign": sgn}
	add_child(_fade(group))


func _post_box() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "PostBox"
	var red: StandardMaterial3D = Shapes.mat("#c8282e", 0.55)
	Shapes.put(g, Shapes.cyl(0.5, 0.55, 2.2, 20), red, Vector3(0, 1.1, 0))
	Shapes.put(g, Shapes.sphere(0.52, 20, 10, true), red, Vector3(0, 2.2, 0))
	Shapes.put(g, Shapes.cyl(0.53, 0.53, 0.1, 20), Shapes.mat("#2a2a2e"), Vector3(0, 2.18, 0))
	_box(g, 0.5, 0.07, 0.1, Vector3(0, 1.75, 0.5), Shapes.mat("#1e1e24"))
	Shapes.put(g, Shapes.cyl(0.62, 0.66, 0.18, 20), Shapes.mat("#3b3f4a"), Vector3(0, 0.09, 0))
	Shapes.put(g, Shapes.sphere(0.46, 14, 8, true), _snow_mat, Vector3(0, 2.68, 0), Vector3.ZERO, Vector3(1, 0.45, 1))
	g.add_child(PlazaDressing.contact_shadow(1.6, 1.6, 0.35))
	return g


# ───────────── 집·우편함·화분 ─────────────

func _houses() -> void:
	for h: Dictionary in D["CH1_HOUSES"]:
		var c: Vector3 = _at(h["s"], h["t"])
		if h.get("yuna", false):
			var home: Node3D = _yuna_house()
			home.position = c
			home.rotation.y = _yaw("back")
			add_child(home)
		else:
			add_child(_fade(_alley_house(c, _face_yaw(h))))
		var m: Vector2 = _mailbox_of(h)
		var mb: Node3D = _mailbox(h["mail"])
		mb.name = "Mailbox_" + String(h["id"])
		mb.position = _at(m.x, m.y)
		mb.rotation.y = _face_yaw(h)
		add_child(mb)
		var pp: Vector2 = _pot_of(h)
		var p: Node3D = _pot(h["pot"])
		p.position = _at(pp.x, pp.y)
		p.rotation.y = _face_yaw(h)
		add_child(p)
		var d: Vector2 = _door_of(h)
		var mat_m: PlaneMesh = PlaneMesh.new()
		mat_m.size = Vector2(2.4, 1.3)
		var mat: MeshInstance3D = Shapes.put(self, mat_m, Shapes.mat("#8c4a3a", 1.0), _at(d.x, d.y, 0.012), Vector3(0, _face_yaw(h), 0))
		mat.set_meta("flat", true)
		if not h.get("lowWall", false):
			add_child(_small_gate(_gate_of(h), _face_yaw(h)))
		else:
			var f: Vector2 = Vector2(-1, 0) if h["faces"] == "back" else (Vector2(0, -1) if h["faces"] == "left" else Vector2(0, 1))
			var dd: Vector2 = d + f * 1.2
			var glow: MeshInstance3D = PropKit.warm_pool(2.8)
			glow.position = _at(dd.x, dd.y, 0.006)
			add_child(glow)


func _alley_house(c: Vector3, rot_y: float) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "AlleyHouse"
	var k: float = D["HOUSE_SCALE"]
	var house: Node3D = PropKit.clone("ttHouse")
	if house != null:
		house.add_child(_roof_snow())
		house.scale = Vector3.ONE * k
		g.add_child(house)
		var pool: MeshInstance3D = PropKit.warm_pool(2.2)
		(pool.material_override as StandardMaterial3D).albedo_color.a = 0.6
		pool.position = Vector3(0.8 * k, 0.005, 4.6 * k)
		g.add_child(pool)
	else:
		_box(g, 5.6 * k, 3.4 * k, 6 * k, Vector3(0, 1.7 * k, 0), Shapes.mat("#9aa7c4"))
	var shade: MeshInstance3D = PlazaDressing.contact_shadow(7.2 * k, 8.2 * k, 0.3)
	shade.position.z = 1 * k
	g.add_child(shade)
	g.position = c
	g.rotation.y = rot_y
	return g


func _roof_snow() -> Node3D:
	var g: Node3D = Node3D.new()
	var m: StandardMaterial3D = Shapes.mat(PlazaDressing.C["drift"], 1.0)
	for s: float in [-1.0, 1.0]:
		_box(g, 2.3, 0.3, 6.4, Vector3(s * 1.12, 4.7, 1.0), m, Vector3(0, 0, s * -0.56))
		for z: float in [-1.2, 1.1, 3.0]:
			Shapes.put(g, Shapes.sphere(0.42, 10, 6), m, Vector3(s * (0.95 + (0.2 if z > 0 else -0.1)), 4.98 - (0.12 if z > 2 else 0.0), 1.0 + z), Vector3(0, 0, s * -0.56), Vector3(1.4, 0.35, 1.1))
	return g


func _small_gate(at_lane: Vector2, rot_y: float) -> Node3D:
	var gate: Node3D = Node3D.new()
	var fence_h: float = float(GameData.get_value("data_townScale", "TOWN")["fence"])
	var wood: StandardMaterial3D = Shapes.mat("#7a4a2a", 0.9)
	for sx: float in [-1.0, 1.0]:
		_box(gate, 0.28, fence_h + 0.55, 0.28, Vector3(sx * 1.25, (fence_h + 0.55) / 2, 0), wood)
		_box(gate, 0.4, 0.14, 0.4, Vector3(sx * 1.25, fence_h + 0.6, 0), _snow_mat)
	_box(gate, 2.2, fence_h * 0.85, 0.12, Vector3(0, fence_h * 0.5, 0), Shapes.mat("#b5703f", 0.9))
	for y: float in [0.35, 0.75]:
		_box(gate, 2.25, 0.08, 0.16, Vector3(0, fence_h * y, 0), wood)
	gate.position = _at(at_lane.x, at_lane.y)
	gate.rotation.y = rot_y
	return gate


func _symbol(kind: String) -> Node3D:
	var g: Node3D = Node3D.new()
	if kind == "fish":
		var m: StandardMaterial3D = Shapes.mat("#4a9be8", 0.6)
		Shapes.put(g, Shapes.sphere(0.24, 16, 10), m, Vector3.ZERO, Vector3.ZERO, Vector3(1.5, 1, 0.45))
		Shapes.put(g, Shapes.cyl(0.0, 0.18, 0.28, 3), m, Vector3(0.45, 0, 0), Vector3(0, 0, PI / 2))
	elif kind == "bird":
		var m: StandardMaterial3D = Shapes.mat("#d23a3a", 0.6)
		Shapes.put(g, Shapes.sphere(0.22, 14, 10), m, Vector3.ZERO, Vector3.ZERO, Vector3(1.3, 1, 0.5))
		Shapes.put(g, Shapes.sphere(0.13, 12, 8), m, Vector3(-0.26, 0.16, 0))
		Shapes.put(g, Shapes.cyl(0.0, 0.05, 0.14, 6), Shapes.mat("#f2b02a"), Vector3(-0.43, 0.16, 0), Vector3(0, 0, PI / 2))
	elif kind == "star":
		var poly: PackedVector2Array = PackedVector2Array()
		for i: int in 10:
			var a: float = PI / 5 * i + PI / 2
			var r: float = 0.12 if i % 2 else 0.3
			poly.append(Vector2(cos(a) * r, sin(a) * r))
		Shapes.put(g, Shapes.extrude(poly, 0.08), Shapes.mat("#f2c230", 0.5), Vector3(0, 0, -0.04))
	else:
		var m: StandardMaterial3D = Shapes.mat("#8a8f9c")
		Shapes.put(g, Shapes.sphere(0.24, 14, 10), m, Vector3.ZERO, Vector3.ZERO, Vector3(1.1, 0.95, 0.5))
		for sx: float in [-1.0, 1.0]:
			Shapes.put(g, Shapes.cyl(0.0, 0.09, 0.2, 4), m, Vector3(sx * 0.15, 0.24, 0))
	return g


## 사람 우편함 + 무늬 깃발. 원점 = 기둥 밑, 앞(+z) = 골목 쪽
func _mailbox(kind: String) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "Mailbox_" + kind
	var ms: float = GameData.get_value("data_townScale", "MAILBOX_SCALE")
	var mb: Node3D = PropKit.clone("ttMailbox")
	if mb != null:
		mb.scale = Vector3.ONE * ms
		g.add_child(mb)
	var k: float = ms / 0.75
	var sym: Node3D = _symbol(kind)
	sym.scale = Vector3.ONE * k
	sym.position = Vector3(0, 1.98 * k, 0.35 * k)
	sym.rotation.y = PI / 2
	g.add_child(sym)
	_box(g, 0.5 * k, 0.08 * k, 0.72 * k, Vector3(0, 1.66 * k, 0.38 * k), _snow_mat)
	g.add_child(PlazaDressing.contact_shadow(0.9 * k, 1.2 * k, 0.35))
	return g


## 화분(집마다 다른 꽃: 지도 단서)
func _pot(kind: String) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "Pot_" + kind
	var clay: StandardMaterial3D = Shapes.mat("#c0623a", 0.9)
	Shapes.put(g, Shapes.cyl(0.42, 0.3, 0.62, 16), clay, Vector3(0, 0.31, 0))
	Shapes.put(g, RigProps.torus_flat(0.42, 0.05, 18), clay, Vector3(0, 0.62, 0))
	Shapes.put(g, Shapes.cyl(0.38, 0.38, 0.02, 16), _snow_mat, Vector3(0, 0.6, 0))
	if kind == "poinsettia":
		var leaf: StandardMaterial3D = Shapes.mat("#2f7a3e")
		leaf.cull_mode = BaseMaterial3D.CULL_DISABLED
		var red: StandardMaterial3D = Shapes.mat("#d0283a", 0.7)
		red.cull_mode = BaseMaterial3D.CULL_DISABLED
		Shapes.put(g, Shapes.cyl(0.035, 0.04, 0.55, 6), leaf, Vector3(0, 0.85, 0))
		var star: Callable = func(n: int, ln: float, wid: float, y: float, m: Material, tilt: float, turn: float) -> void:
			for i: int in n:
				var arm: Node3D = Node3D.new()
				arm.position.y = y
				arm.rotation.y = turn + float(i) / n * TAU
				var hinge: Node3D = Node3D.new()
				hinge.rotation.x = -tilt
				Shapes.put(hinge, Shapes.sphere(1.0, 8, 6), m, Vector3(0, 0, ln * 0.9), Vector3.ZERO, Vector3(wid, 0.03, ln))
				arm.add_child(hinge)
				g.add_child(arm)
		star.call(6, 0.32, 0.12, 0.95, leaf, 0.15, 0.3)
		star.call(7, 0.3, 0.12, 1.12, red, 0.35, 0.0)
		star.call(5, 0.2, 0.09, 1.18, red, 0.6, 0.45)
		var bud: StandardMaterial3D = Shapes.mat("#f2c230")
		for xz: Vector2 in [Vector2(0, 0), Vector2(0.05, 0.04), Vector2(-0.04, 0.03), Vector2(0.02, -0.05)]:
			Shapes.put(g, Shapes.sphere(0.035, 8, 6), bud, Vector3(xz.x, 1.22, xz.y))
	elif kind == "tulip":
		for f: Array in [[-0.14, 0.0, 0.75, "#d23a3a"], [0.12, 0.08, 0.95, "#e57ab0"], [0.04, -0.14, 0.62, "#d23a3a"]]:
			var x: float = f[0]
			var z: float = f[1]
			var h: float = f[2]
			Shapes.put(g, Shapes.cyl(0.025, 0.025, h, 6), Shapes.mat("#2f8a3e"), Vector3(x, 0.6 + h / 2, z))
			Shapes.put(g, Shapes.cyl(0.12, 0.07, 0.2, 10), Shapes.mat(f[3]), Vector3(x, 0.6 + h + 0.08, z))
	else:
		var green: StandardMaterial3D = Shapes.mat("#3f8a4e")
		var trunk: CapsuleMesh = CapsuleMesh.new()
		trunk.radius = 0.16
		trunk.height = 1.02
		Shapes.put(g, trunk, green, Vector3(0, 1.1, 0))
		for sx: float in [-1.0, 1.0]:
			var arm: CapsuleMesh = CapsuleMesh.new()
			arm.radius = 0.08
			arm.height = 0.42
			Shapes.put(g, arm, green, Vector3(sx * 0.24, 1.15 + sx * 0.12, 0))
	g.add_child(PlazaDressing.contact_shadow(1.1, 1.1, 0.3))
	return g


# ───────────── 유나네 집 ─────────────

func _yuna_house() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "YunaHouse"
	var yh: Dictionary = D["YUNA_HOME"]
	var hw: float = yh["halfWidth"]
	var hd: float = yh["halfDepth"]
	var wh: float = yh["wallHeight"]
	var dw: float = yh["doorWidth"]
	var dh: float = yh["doorHeight"]
	var stoop: float = yh["stoop"]
	var front: float = hd
	var yw: Dictionary = D["YUNA_WINDOW"]
	var plaster: StandardMaterial3D = Shapes.mat("#a6b4c9")
	var stone: StandardMaterial3D = Shapes.mat("#8994a5")
	var siding: StandardMaterial3D = Shapes.mat("#95a6bd")
	var trim: StandardMaterial3D = Shapes.mat("#e4e8e4")
	var roof: StandardMaterial3D = Shapes.mat("#924936")
	var wood: StandardMaterial3D = Shapes.mat("#265566")
	var panel: StandardMaterial3D = Shapes.mat("#326779")
	var wall: Callable = func(l: float, r: float, b: float, t: float, m: StandardMaterial3D) -> void:
		var c: float = (l + r) / 2
		_box(g, r - l, t - b, 0.37, Vector3(c, (b + t) / 2, front - 0.185), m)
		if m != plaster:
			return
		var seam: float = 1.15
		while seam < wh:
			if seam > b + 0.03 and seam < t - 0.03:
				_box(g, r - l, 0.032, 0.022, Vector3(c, seam, front + 0.007), siding)
			seam += 0.73
	var win_l: float = float(yw["t"]) - float(yw["width"]) / 2
	var win_r: float = float(yw["t"]) + float(yw["width"]) / 2
	var sill: float = yw["sill"]
	var wnh: float = yw["height"]
	var dhalf: float = dw / 2
	wall.call(-hw, -dhalf, 0.0, wh, plaster)
	wall.call(dhalf, win_l, 0.0, wh, plaster)
	wall.call(win_r, hw, 0.0, wh, plaster)
	wall.call(-dhalf, dhalf, 0.0, stoop, stone)
	wall.call(-dhalf, dhalf, stoop + dh, wh, plaster)
	wall.call(win_l, win_r, 0.0, sill, plaster)
	wall.call(win_l, win_r, sill + wnh, wh, plaster)
	for side: float in [-1.0, 1.0]:
		_box(g, 0.36, wh, 2 * hd, Vector3(side * (hw - 0.18), wh / 2, 0), plaster)
		_box(g, 0.43, 0.69, 2 * hd, Vector3(side * (hw - 0.11), 0.345, 0), stone)
		_box(g, hw - dhalf, 0.69, 0.13, Vector3(side * (hw + dhalf) / 2, 0.345, front), stone)
		_box(g, 0.13, 1.85, 2.2, Vector3(side * hw, 3.68, 0.15), trim)
		_box(g, 0.15, 1.56, 1.91, Vector3(side * (hw + 0.03), 3.68, 0.15), panel)
	_box(g, 2 * hw, wh, 0.35, Vector3(0, wh / 2, -hd + 0.175), plaster)
	# 지붕: 박공 두 면 + 처마 판 + 눈
	var rise: float = 2.95
	var run: float = hw + 0.45
	var slope: float = atan2(rise, run)
	var ln: float = Vector2(rise, run).length()
	var gable: PackedVector2Array = PackedVector2Array([Vector2(-run, 0), Vector2(run, 0), Vector2(0, rise)])
	for z: float in [-hd, front - 0.22]:
		Shapes.put(g, Shapes.extrude(gable, 0.23), plaster, Vector3(0, wh, z))
	_box(g, 2 * run, 0.22, 0.18, Vector3(0, wh + 0.05, front + 0.02), trim)
	_box(g, 1.35, 0.74, 0.14, Vector3(0, wh + 0.94, front + 0.02), trim)
	_box(g, 1.1, 0.49, 0.15, Vector3(0, wh + 0.94, front + 0.05), panel)
	for side: float in [-1.0, 1.0]:
		_box(g, ln + 0.1, 0.27, 2 * hd + 0.88, Vector3(side * run / 2, wh + rise / 2, 0), roof, Vector3(0, 0, -side * slope))
		for strip: int in 7:
			var across: float = (strip + 0.55) * run / 7
			_box(g, 0.1, 0.095, 2 * hd + 0.92, Vector3(side * across, wh + rise * (1 - across / run) + 0.15, 0), roof, Vector3(0, 0, -side * slope))
		g.add_child(_roof_snow_sheet(side, run, rise, wh, hd))
	_box(g, 0.26, 0.23, 2 * hd + 0.98, Vector3(0, wh + rise + 0.18, 0), roof)
	_box(g, 0.85, 1.65, 0.95, Vector3(-2.06, wh + rise * 0.72, -2.8), stone)
	_box(g, 1.04, 0.2, 1.14, Vector3(-2.06, wh + rise * 0.72 + 0.87, -2.8), trim)
	for side: float in [-1.0, 1.0]:
		_box(g, 0.16, dh + 0.16, 0.23, Vector3(side * (dhalf + 0.06), stoop + dh / 2, front + 0.02), trim)
	_box(g, dw + 0.38, 0.2, 0.26, Vector3(0, stoop + dh + 0.08, front + 0.02), trim)
	# 현관 처마
	var pc: Dictionary = D["PORCH_CANOPY"]
	var cw: float = pc["width"]
	var cd: float = pc["depth"]
	var wall_y: float = pc["wallY"]
	var lip_y: float = pc["lipY"]
	var sd: float = Vector2(cd, wall_y - lip_y).length()
	var ca: float = atan2(wall_y - lip_y, cd)
	var cy: float = (wall_y + lip_y) / 2
	_box(g, cw, 0.17, sd, Vector3(0, cy, front + cd / 2), roof, Vector3(ca, 0, 0))
	_box(g, cw - 0.4, 0.14, sd - 0.26, Vector3(0, cy + 0.13, front + cd / 2 - 0.045), _snow_mat, Vector3(ca, 0, 0))
	_box(g, cw + 0.025, 0.21, 0.15, Vector3(0, lip_y, front + cd), trim)
	var brace_d: float = cd * 0.78
	var brace_r: float = 0.64
	for side: float in [-1.0, 1.0]:
		var x: float = side * 1.48
		_box(g, 0.13, 0.86, 0.1, Vector3(x, lip_y - 0.14, front + 0.043), wood)
		_box(g, 0.13, 0.13, Vector2(brace_d, brace_r).length(), Vector3(x, lip_y - 0.2, front + brace_d / 2), wood, Vector3(-atan2(brace_r, brace_d), 0, 0))
	# 문짝(경첩 = 왼쪽 문틀)
	_home_leaf = Node3D.new()
	_home_leaf.name = "DoorLeaf"
	_home_leaf.position = Vector3(-dhalf, stoop, front - 0.035)
	g.add_child(_home_leaf)
	_box(_home_leaf, dw - 0.04, dh - 0.035, 0.12, Vector3(dhalf, dh / 2, 0), wood)
	_box(_home_leaf, dw * 0.69, dh * 0.31, 0.045, Vector3(dhalf, dh * 0.26, 0.08), panel)
	_box(_home_leaf, dw * 0.65, dh * 0.32, 0.046, Vector3(dhalf, dh * 0.73, 0.08), trim)
	_box(_home_leaf, dw * 0.55, dh * 0.28, 0.049, Vector3(dhalf, dh * 0.73, 0.103), panel)
	Shapes.put(_home_leaf, Shapes.sphere(0.12, 10, 8), Shapes.mat("#c69c57", 0.85, 0.35), Vector3(dw - 0.25, 2.12, 0.2))
	# 현관 계단: 엇갈린 석판
	var bedding: StandardMaterial3D = Shapes.mat("#847d73")
	var slabs: Array = [Shapes.mat("#bcb3a2", 0.95), Shapes.mat("#c4bba9", 0.95), Shapes.mat("#b8b0a1", 0.95)]
	var steps: Array = D["PORCH_STEPS"]
	for row: int in steps.size():
		var stp: Dictionary = steps[row]
		var back: float = float(steps[row + 1]["depth"]) if row + 1 < steps.size() else 0.0
		var srun: float = float(stp["depth"]) - back
		var cz: float = front + back + srun / 2
		var cap: float = 0.085
		var bh: float = float(stp["height"]) - cap
		var sw: float = stp["width"]
		_box(g, sw - 0.06, bh, srun - 0.035, Vector3(0, bh / 2, cz - 0.0175), bedding)
		var cuts: Array = [0.0, 0.25, 0.75, 1.0] if row % 2 else [0.0, 0.35, 0.68, 1.0]
		for i: int in range(1, cuts.size()):
			var l: float = float(cuts[i - 1]) * sw
			var r: float = float(cuts[i]) * sw
			_box(g, r - l - 0.018, cap, srun, Vector3((l + r - sw) / 2, float(stp["height"]) - cap / 2, cz), slabs[(row + i) % slabs.size()])
	return g


## 처마 위로 흘러내리다 멈춘 눈(가장자리만 굴곡진다)
func _roof_snow_sheet(side: float, run: float, rise: float, wh: float, hd: float) -> MeshInstance3D:
	var nx: int = 13
	var nz: int = 44
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var verts: Array[Vector3] = []
	for j: int in nz + 1:
		for i: int in nx + 1:
			var across: float = float(i) / nx
			var along: float = float(j) / nz
			var z: float = (along - 0.5) * (2 * hd + 0.66)
			var edge: float = 0.79 + 0.085 * sin(z * 1.07 + side) + 0.047 * cos(z * 2.4 - side) + 0.035 * sin(z * 4.1)
			var x: float = across * run * edge
			var taper: float = 1.0 - pow(across, 7)
			var th: float = 0.19 + taper * (0.15 + 0.035 * sin(-side * z * 1.27 + x))
			verts.append(Vector3(side * x, wh + rise * (1 - x / run) + th, -side * z))
	for j: int in nz:
		for i: int in nx:
			var a: int = j * (nx + 1) + i
			var b: int = a + 1
			var c: int = a + nx + 1
			var d: int = c + 1
			for k: int in [a, b, c, b, d, c]:
				st.add_vertex(verts[k])
	st.generate_normals()
	var m: MeshInstance3D = MeshInstance3D.new()
	m.mesh = st.commit()
	var mat: StandardMaterial3D = _snow_mat.duplicate() as StandardMaterial3D
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.material_override = mat
	return m


# ───────────── 창가(유나 방) ─────────────

func _window() -> void:
	var yw: Dictionary = D["YUNA_WINDOW"]
	var stoop: float = D["YUNA_HOME"]["stoop"]
	var w: float = yw["width"]
	var sill: float = yw["sill"]
	var h: float = yw["height"]
	var depth: float = 1.5
	var g: Node3D = Node3D.new()
	g.name = "YunaWindow"
	g.add_child(_room(stoop))
	var frame: StandardMaterial3D = Shapes.mat("#dbe5ed", 0.76)
	var reveal: StandardMaterial3D = Shapes.mat("#e9e2d6")
	var z1: float = ROOM["z1"]
	for side: float in [-1.0, 1.0]:
		_box(g, 0.21, h + 0.18, 0.22, Vector3(side * w / 2, sill + h / 2, depth), frame)
		_box(g, 0.06, h, depth - z1, Vector3(side * (w / 2 + 0.03), sill + h / 2, (depth + z1) / 2), reveal)
	_box(g, w, 0.06, depth - z1, Vector3(0, sill + h + 0.03, (depth + z1) / 2), reveal)
	sil = Node3D.new()
	sil.name = "YunaPlaceholder"
	window_yuna = (load("res://scenes/characters/yuna.tscn") as PackedScene).instantiate() as YunaView
	sil.add_child(window_yuna)
	seat = Vector3(0, stoop + STOOL_H, 0.5)
	sil.position = seat
	g.add_child(sil)
	# 발판(유나가 올라선 작은 의자)
	_box(g, 0.9, STOOL_H, 0.7, Vector3(0, stoop + STOOL_H / 2, 0.5), Shapes.mat("#b07a4a"))
	var glass: StandardMaterial3D = Shapes.mat("#cfe3ff", 0.1)
	glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color.a = 0.14
	glass.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	var gq: QuadMesh = QuadMesh.new()
	gq.size = Vector2(w, h)
	Shapes.put(g, gq, glass, Vector3(0, sill + h / 2, depth))
	_box(g, 0.1, h, 0.1, Vector3(0, sill + h / 2, depth), frame)
	_box(g, w + 0.58, 0.19, 0.33, Vector3(0, sill + 0.02, depth + 0.02), frame)
	_box(g, (w + 0.58) * 0.89, 0.19 * 0.65, 0.33 * 0.65, Vector3(0, sill + h - 0.04, depth + 0.02), frame)
	var fq: QuadMesh = QuadMesh.new()
	fq.size = Vector2(w - 0.05, h - 0.05)
	var fm: StandardMaterial3D = PropKit.basic(Color(1, 1, 1, FROST_OPACITY))
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fm.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	fm.albedo_texture = _frost_texture()
	fm.render_priority = 4
	frost = Shapes.put(g, fq, fm, Vector3(0, sill + h / 2, depth + 0.03))
	frost.name = "Frost"
	var pool: MeshInstance3D = PropKit.warm_pool(2.6)
	pool.position = Vector3(0, 0.006, depth + 1.4)
	g.add_child(pool)
	g.position = _at(float(yw["s"]) + 1.42, yw["t"])
	g.rotation.y = _yaw("back")
	add_child(g)
	window_center = g.transform * Vector3(0, sill + h / 2, 1.5)
	_base = sil.position


## 창 너머 방(Godot에서 줄였다): 따뜻한 벽지·마루·책상과 스탠드·책장. 바깥보다 밝아 창이 빛나 보인다
func _room(floor_y: float) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "Room"
	var x0: float = ROOM["x0"]
	var x1: float = ROOM["x1"]
	var z0: float = ROOM["z0"]
	var z1: float = ROOM["z1"]
	var ceil_y: float = ROOM["ceil"]
	var w: float = x1 - x0
	var d: float = z1 - z0
	var hh: float = ceil_y - floor_y
	var paper: StandardMaterial3D = Shapes.mat("#f2dcb4", 0.95, 0.0, "#f0c88a", 0.35)
	paper.cull_mode = BaseMaterial3D.CULL_DISABLED
	_box(g, w, 0.05, d, Vector3(0, floor_y - 0.025, (z0 + z1) / 2), Shapes.mat("#b98656"))
	_box(g, w, hh, 0.05, Vector3(0, floor_y + hh / 2, z0), paper)
	for sx: float in [x0, x1]:
		_box(g, 0.05, hh, d, Vector3(sx, floor_y + hh / 2, (z0 + z1) / 2), paper)
	_box(g, w, 0.05, d, Vector3(0, ceil_y, (z0 + z1) / 2), Shapes.mat("#efe4d0", 0.9, 0.0, "#f0d8a8", 0.2))
	# 걸레받이·러그
	_box(g, w, 0.5, 0.04, Vector3(0, floor_y + 0.25, z0 + 0.03), Shapes.mat("#cfa27a"))
	_box(g, 2.6, 0.02, 1.8, Vector3(0.2, floor_y + 0.01, -1.6), Shapes.mat("#c8443a", 1.0))
	# 책상 + 스탠드(창 왼쪽 안)
	var desk: StandardMaterial3D = Shapes.mat("#8b5e3c")
	_box(g, 1.6, 0.1, 0.9, Vector3(-1.4, floor_y + 1.2, -2.6), desk)
	for xz: Vector2 in [Vector2(-2.1, -3.0), Vector2(-0.7, -3.0), Vector2(-2.1, -2.2), Vector2(-0.7, -2.2)]:
		_box(g, 0.1, 1.2, 0.1, Vector3(xz.x, floor_y + 0.6, xz.y), desk)
	Shapes.put(g, Shapes.sphere(0.22, 12, 8), PropKit.basic(Color("#fff1c2")), Vector3(-1.9, floor_y + 1.75, -2.8))
	_box(g, 0.05, 0.5, 0.05, Vector3(-1.9, floor_y + 1.45, -2.8), Shapes.mat("#3b3f4a"))
	# 책장(오른쪽 벽)
	_box(g, 0.5, 2.6, 1.6, Vector3(x1 - 0.3, floor_y + 1.3, -3.4), desk)
	var books: Array[String] = ["#d23a3a", "#2f6fd0", "#f2c230", "#3f8a4e", "#e57ab0"]
	for i: int in 10:
		_box(g, 0.35, 0.45, 0.14, Vector3(x1 - 0.55, floor_y + 0.6 + (i / 5) * 0.9, -4.0 + (i % 5) * 0.28), Shapes.mat(books[i % books.size()]))
	# 천장 등
	Shapes.put(g, Shapes.sphere(0.2, 10, 8), PropKit.basic(Color("#fff3c4")), Vector3(0, ceil_y - 0.2, -2.0), Vector3.ZERO, Vector3(1, 0.6, 1))
	var lamp: OmniLight3D = OmniLight3D.new()
	lamp.light_color = Color("#ffd9a0")
	lamp.light_energy = 1.6
	lamp.omni_range = 6.0
	lamp.position = Vector3(0, ceil_y - 0.8, -1.4)
	g.add_child(lamp)
	return g


func _frost_texture() -> ImageTexture:
	var img: Image = Image.create(256, 256, false, Image.FORMAT_RGBA8)
	for y: int in 256:
		for x: int in 256:
			var r: float = clampf(Vector2(x - 128, y - 128).length() / 180.0, 0.0, 1.0)
			var c0: Color = Color8(235, 244, 255, 199)
			var c1: Color = Color8(250, 252, 255, 242)
			img.set_pixel(x, y, c0.lerp(c1, r))
	var s: int = 11
	var rnd: Callable = func() -> float:
		s = (s * 16807) % 2147483647
		return s / 2147483647.0
	var vein: Color = Color8(170, 200, 235, 204)
	for i: int in 26:
		var p: Vector2 = Vector2(rnd.call() * 256, rnd.call() * 256)
		var a: float = rnd.call() * TAU
		for k: int in 6:
			var q: Vector2 = p + Vector2(cos(a), sin(a)) * 12
			Shapes.stroke(img, p, q, 2, vein)
			Shapes.stroke(img, q, q + Vector2(cos(a + 0.8), sin(a + 0.8)) * 7, 2, vein)
			p = q
			a += (rnd.call() - 0.5) * 0.6
	return Shapes.texture(img)


# ───────────── 길가 소품 ─────────────

func _street_props() -> void:
	var st: Dictionary = D["STREETS"]
	var lh: float = D["LANE_HALF"]
	var X: Dictionary = st["X"]
	var LU: Dictionary = st["LU"]
	var U: Dictionary = st["U"]
	var RU: Dictionary = st["RU"]
	for p: Vector2 in [Vector2(2, lh + 1.2), Vector2(14, -lh - 1.2), Vector2(float(X["s1"]) + 1.2, -10), Vector2(float(X["s1"]) + 1.2, 12), Vector2(float(LU["s0"]) + 6, float(LU["t0"]) - 1.2), Vector2(float(U["s0"]) - 1.2, -4), Vector2(float(RU["s0"]) + 7, float(RU["t1"]) + 1.2)]:
		var l: Node3D = PlazaView.town_lamp()
		l.position = _at(p.x, p.y)
		add_child(_fade(l))
	var trees: Array = [
		[-9, -7, "treeSnowA"], [-10, 7.5, "treeSnowB"],
		[25.2, -14, "treeSnowB"], [25.4, -6, "treeSnowA"], [25.2, 6, "treeSnowB"], [25.6, 15.6, "treeSnowA"],
		[12.5, 8, "treeSnowA"], [12, 15, "treeSnowB"], [13.5, -8, "treeSnowA"],
		[20, -32, "treeSnowB"], [36, -32, "treeSnowA"], [8, 29, "treeSnowA"], [24, 29, "treeSnowB"], [-3, -9, "treeSnowB"],
	]
	for t: Array in trees:
		var s: float = t[0]
		var tr: Node3D = PropKit.prop(t[2], 4.2 if s > 20 and s < 34 else 5.4)
		if tr == null:
			continue
		tr.position = _at(s, t[1])
		add_child(_fade(tr))


# ───────────── 앞마당 ─────────────

func _yard() -> void:
	var bk: Dictionary = D["BUCKET"]
	var bucket: Node3D = Node3D.new()
	bucket.name = "Bucket"
	var metal: StandardMaterial3D = Shapes.mat("#7299a2", 0.48, 0.35)
	metal.cull_mode = BaseMaterial3D.CULL_DISABLED
	var body: CylinderMesh = Shapes.cyl(0.66, 0.46, 0.95, 16)
	body.cap_top = false
	Shapes.put(bucket, body, metal, Vector3(0, 0.48, 0))
	Shapes.put(bucket, Shapes.cyl(0.6, 0.6, 0.08, 16), _snow_mat, Vector3(0, 0.86, 0))
	var arc: PackedVector3Array = PackedVector3Array()
	for i: int in 19:
		var a: float = PI * i / 18.0
		arc.append(Vector3(cos(a) * 0.64, 0.83 + sin(a) * 0.64, 0))
	Shapes.put(bucket, Shapes.tube(arc, 0.055, 8), metal)
	bucket.position = _at(bk["s"], bk["t"])
	bucket.rotation.y = _yaw("back")
	add_child(bucket)
	add_child(_stepping_stones(D["GARDEN_PATH"]))
	for c: Dictionary in D["COVERS"]:
		var o: Node3D
		match String(c["kind"]):
			"bench":
				o = _garden_bench()
			"snowbank":
				o = _snowbank()
			"snowman":
				o = _garden_snowman()
			"tree":
				o = _garden_tree()
			"bush":
				o = _garden_bush()
			_:
				o = _logs()
		o.name = String(c["id"])
		o.position = _at(c["s"], c["t"])
		o.rotation.y = _yaw("back") + (-0.5 if c["kind"] == "snowman" else 0.0)
		if c["kind"] == "snowbank":
			o.scale = Vector3.ONE * (float(c["r"]) / 1.2)
			o.rotation.y += (float(c["t"]) - 6.5) * 0.21
		add_child(_fade(o))


func _stepping_stones(points: Array) -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "SteppingStones"
	var pts: PackedVector3Array = PackedVector3Array()
	for p: Dictionary in points:
		pts.append(_at(p["s"], p["t"]))
	var dense: PackedVector3Array = Shapes.catmull(pts, 200)
	var total: float = 0.0
	for i: int in range(1, dense.size()):
		total += dense[i].distance_to(dense[i - 1])
	var n: int = maxi(2, int(round(total / 0.95)))
	var at: PackedVector3Array = Shapes.resample(dense, n)
	var tones: Array = [Shapes.mat("#a99c88", 0.95), Shapes.mat("#9a8e7b", 0.95), Shapes.mat("#b4a893", 0.95)]
	var r0: int = 3
	var rnd: Callable = func() -> float:
		r0 = (r0 * 16807) % 2147483647
		return r0 / 2147483647.0
	for i: int in at.size():
		var p: Vector3 = at[i]
		var top: float = 0.38 + rnd.call() * 0.1
		var bot: float = 0.42 + rnd.call() * 0.1
		var yaw: float = rnd.call() * PI
		var ox: float = (rnd.call() - 0.5) * 0.15
		var oz: float = (rnd.call() - 0.5) * 0.15
		var mi: MeshInstance3D = Shapes.put(g, Shapes.cyl(top, bot, 0.08, 9), tones[i % 3], Vector3(p.x + ox, 0.03, p.z + oz), Vector3(0, yaw, 0), Vector3(1.25, 1, 0.9))
		mi.set_meta("flat", true)
	return g


func _garden_snowman() -> Node3D:
	var g: Node3D = Node3D.new()
	var m: Node3D = PropKit.clone("snowman")
	if m != null:
		g.add_child(fit_height(m, 2.7))
	var red: StandardMaterial3D = Shapes.mat("#d23a3a", 0.9)
	Shapes.put(g, RigProps.torus_flat(0.36, 0.09, 20), red, Vector3(0, 1.62, 0))
	_box(g, 0.16, 0.5, 0.05, Vector3(0.22, 1.35, 0.3), red, Vector3(0, 0, 0.2))
	g.add_child(PlazaDressing.contact_shadow(1.9, 1.9, 0.32))
	return g


func _garden_tree() -> Node3D:
	var g: Node3D = Node3D.new()
	var m: Node3D = PropKit.clone("treeDecorated")
	if m != null:
		g.add_child(fit_height(m, 3.4))
	g.add_child(PlazaDressing.contact_shadow(2.2, 2.2, 0.32))
	return g


func _garden_bush() -> Node3D:
	var g: Node3D = Node3D.new()
	var leaf: StandardMaterial3D = Shapes.mat("#2f5e40", 0.95)
	var leaf2: StandardMaterial3D = Shapes.mat("#3a7150", 0.95)
	for p: Array in [[0.0, 0.0, 0.95, 0], [0.62, 0.3, 0.68, 1], [-0.6, 0.22, 0.7, 1], [0.08, -0.52, 0.66, 0], [0.1, 0.55, 0.6, 0]]:
		var r: float = p[2]
		Shapes.put(g, Shapes.sphere(r, 16, 10), leaf2 if p[3] else leaf, Vector3(p[0], r * 0.35 + 0.02, p[1]), Vector3.ZERO, Vector3(1, 0.82, 1))
		Shapes.put(g, Shapes.sphere(r * 0.9, 16, 8, true), _snow_mat, Vector3(p[0], r * 0.35 + r * 0.2, p[1]), Vector3.ZERO, Vector3(1, 0.55, 1))
	var r0: int = 5
	var rnd: Callable = func() -> float:
		r0 = (r0 * 16807) % 2147483647
		return r0 / 2147483647.0
	var berry: StandardMaterial3D = Shapes.mat("#c8282e", 0.4)
	for i: int in 14:
		var a: float = rnd.call() * TAU
		var y: float = 0.35 + rnd.call() * 0.5
		Shapes.put(g, Shapes.sphere(0.06, 8, 6), berry, Vector3(cos(a) * 1.0, y, sin(a) * 0.9))
	g.add_child(PlazaDressing.contact_shadow(2.4, 2.2, 0.3))
	return g


## 삽으로 퍼 올린 눈더미(높이 그물 + 꼭대기는 희고 아래는 다져진 색)
func _snowbank() -> Node3D:
	var g: Node3D = Node3D.new()
	var nx: int = 32
	var nz: int = 24
	var sx: float = 3.9
	var sz: float = 2.95
	var packed: Color = Color("#ccd8e3")
	var fresh: Color = Color("#fffdf8")
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var vs: Array[Vector3] = []
	var cs: Array[Color] = []
	var load_f: Callable = func(dx: float, dz: float, w: float, d: float) -> float:
		return exp(-(pow(dx / w, 2) + pow(dz / d, 2)))
	for j: int in nz + 1:
		for i: int in nx + 1:
			var x: float = -sx / 2 + sx * i / nx
			var z: float = -sz / 2 + sz * j / nz
			var ridge: float = z - 0.16 * sin(2.6 * x)
			var h: float = 0.97 * load_f.call(x + 0.47, ridge + 0.08, 0.84, 0.62) + 0.74 * load_f.call(x - 0.62, ridge - 0.1, 0.65, 0.55) + 0.33 * load_f.call(x + 0.1, z - 0.57, 0.86, 0.42)
			var grain: float = sin(8 * x + 3 * z) * cos(6 * z - x)
			vs.append(Vector3(x, h * (1 + 0.055 * grain) - 0.065, z))
			cs.append(packed.lerp(fresh, clampf(0.32 + h * 0.7 + grain * 0.04, 0, 1)))
	for j: int in nz:
		for i: int in nx:
			var a: int = j * (nx + 1) + i
			for k: int in [a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1]:
				st.set_color(cs[k])
				st.add_vertex(vs[k])
	st.generate_normals()
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = st.commit()
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.roughness = 1.0
	mi.material_override = m
	g.add_child(mi)
	g.add_child(PlazaDressing.contact_shadow(3.2, 2.1, 0.15))
	return g


func _garden_bench() -> Node3D:
	var g: Node3D = Node3D.new()
	var yb: Dictionary = D["YARD_BENCH"]
	var w: float = yb["width"]
	var d: float = yb["depth"]
	var h: float = yb["height"]
	var frame: StandardMaterial3D = Shapes.mat("#373f46", 0.7)
	var wood: Array = [Shapes.mat("#805137"), Shapes.mat("#9c6747")]
	for side: float in [-1.0, 1.0]:
		var x: float = side * (w / 2 - 0.2)
		_box(g, 0.16, 0.62, 0.17, Vector3(x, 0.31, d / 2 - 0.14), frame)
		_box(g, 0.16, h - 0.07, 0.17, Vector3(x, (h - 0.07) / 2, -d / 2 + 0.16), frame)
	for s: int in 3:
		_box(g, w, 0.12, 0.3, Vector3(0, 0.63, -0.25 + 0.32 * s), wood[s % 2])
	for s: int in 4:
		_box(g, w, 0.183, 0.15, Vector3(0, 0.76 + 0.198 * s, -d / 2 + 0.1), wood[s % 2])
	_box(g, w - 0.1, 0.08, 0.8, Vector3(0, 0.73, 0.05), _snow_mat)
	g.add_child(PlazaDressing.contact_shadow(w + 0.45, d + 0.4, 0.28))
	return g


## 장작더미(통나무 끝면이 보이게 엇갈려 쌓고 위에 눈)
func _logs() -> Node3D:
	var g: Node3D = Node3D.new()
	var bark: StandardMaterial3D = Shapes.mat("#70492f")
	var cut: StandardMaterial3D = Shapes.mat("#c69566")
	var radius: float = 0.27
	for row: int in 4:
		var count: int = 4 - row
		for col: int in count:
			var x: float = (col - (count - 1) / 2.0) * 0.53
			var y: float = radius + row * 0.455
			var sd: int = row * 7 + col
			var ln: float = 1.48 + 0.14 * cos(sd * 2)
			var z: float = 0.095 * sin(sd * 4)
			Shapes.put(g, Shapes.cyl(radius, radius, ln, 12), bark, Vector3(x, y, z), Vector3(PI / 2, 0, 0))
			for e: float in [-1.0, 1.0]:
				Shapes.put(g, Shapes.cyl(radius - 0.02, radius - 0.02, 0.02, 12), cut, Vector3(x, y, z + e * ln / 2), Vector3(PI / 2, 0, 0))
			if row == count - 1 or col == 0 or col == count - 1:
				Shapes.put(g, Shapes.sphere(radius * 1.05, 12, 6, true), _snow_mat, Vector3(x, y + radius * 0.55, z), Vector3.ZERO, Vector3(1, 0.45, ln / radius / 2.1))
	g.add_child(PlazaDressing.contact_shadow(2.4, 1.8, 0.3))
	return g


# ───────────── 현관 ─────────────

func _porch() -> void:
	var stoop: float = D["YUNA_HOME"]["stoop"]
	var yuna_h: Dictionary = JS.find_by(D["CH1_HOUSES"], "id", "yuna")
	var door: Vector2 = _door_of(yuna_h)
	var porch: Dictionary = D["PORCH"]
	var dm: Dictionary = D["DELIVERY_MAT"]
	for off: Variant in D["GIFT_OFFSETS"]:
		doorstep.append(_at(dm["s"], float(dm["t"]) + float(off), stoop + 0.046))
	var mat: Node3D = Node3D.new()
	mat.name = "DeliveryMat"
	_mat_trim = Shapes.mat("#e4b574", 0.85, 0.0, "#ec9b3a", 0.0)
	var w: float = dm["width"]
	var d: float = dm["depth"]
	_box(mat, w, 0.04, d, Vector3.ZERO, _mat_trim)
	var field: StandardMaterial3D = Shapes.mat("#963d32")
	_box(mat, w - 0.13, 0.034, d - 0.13, Vector3(0, 0.01, 0), field)
	for p: Array in [[0.0, 0.08, 0.47, 0.3, _mat_trim], [0.0, -0.095, 0.52, 0.055, _mat_trim], [-0.09, -0.17, 0.15, 0.045, _mat_trim], [0.09, -0.17, 0.15, 0.045, _mat_trim], [0.0, 0.08, 0.055, 0.3, field]]:
		_box(mat, p[2], 0.004, p[3], Vector3(p[0], 0.033, p[1]), p[4])
	mat.position = _at(dm["s"], dm["t"], stoop + 0.01)
	mat.rotation.y = _yaw("back")
	add_child(mat)
	# 초인종(문 오른쪽 벽)
	var db: Dictionary = D["DOORBELL"]
	var bell: Node3D = Node3D.new()
	bell.name = "Doorbell"
	_box(bell, 0.8, 1.05, 0.1, Vector3.ZERO, Shapes.mat("#e0b64e", 0.3, 0.75))
	var bm: StandardMaterial3D = Shapes.mat("#c8282e", 0.4, 0.0, "#ff3b30", 0.0)
	var button: MeshInstance3D = Shapes.put(bell, Shapes.cyl(0.19, 0.21, 0.12, 20), bm, Vector3(0, -0.12, 0.08), Vector3(PI / 2, 0, 0))
	Shapes.put(bell, Shapes.sphere(0.15, 14, 8, true), Shapes.mat("#f2c230", 0.3, 0.6), Vector3(0, 0.26, 0.07))
	Shapes.put(bell, Shapes.sphere(0.04, 8, 6), Shapes.mat("#5a3620"), Vector3(0, 0.25, 0.1))
	var gm: StandardMaterial3D = PropKit.basic(Color(1.0, 0.88, 0.54, 0.0))
	gm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	gm.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	var gq: QuadMesh = QuadMesh.new()
	gq.size = Vector2(0.84, 0.84)
	gm.albedo_texture = Shapes.glow_texture()
	Shapes.put(bell, gq, gm, Vector3(0, 0, 0.14))
	_bell = {"button": button, "mat": bm, "glow": gm}
	bell.scale = Vector3.ONE * 0.58
	bell.position = _at(float(db["s"]) - 0.06, db["t"], db["y"])
	bell.rotation.y = _yaw("back")
	add_child(bell)
	# 문간(열리면 보이는 따뜻한 현관) + 문간 유나
	var hall: Node3D = _entry_hall()
	hall.position = _at(door.x, porch["t"], stoop)
	hall.rotation.y = _yaw("back")
	add_child(hall)
	_door_group = Node3D.new()
	_door_group.name = "PorchYuna"
	porch_yuna = (load("res://scenes/characters/yuna.tscn") as PackedScene).instantiate() as YunaView
	_door_group.add_child(porch_yuna)
	_door_out = _at(door.x - 1.3, porch["t"], stoop)
	_door_sill = _at(door.x - 0.05, porch["t"], stoop)
	_door_group.position = _door_out
	_door_group.rotation.y = _yaw("back")
	_door_group.visible = false
	add_child(_door_group)
	door_center = _at(door.x, porch["t"], stoop + 2.0)
	# 벽 스위치
	var ps: Dictionary = D["PORCH_SWITCH"]
	var sw: Node3D = Node3D.new()
	sw.name = "PorchSwitch"
	var metal: StandardMaterial3D = Shapes.mat("#495868", 0.75)
	var cap: StandardMaterial3D = Shapes.mat("#b6c3c7")
	var pipe: float = float(ps["y"]) - 0.22
	Shapes.put(sw, Shapes.cyl(0.037, 0.037, pipe, 8), metal, Vector3(0, -pipe / 2, -0.045))
	_box(sw, 0.63, 0.76, 0.23, Vector3.ZERO, metal)
	_box(sw, 0.72, 0.09, 0.33, Vector3(0, 0.385, 0.04), cap)
	_box(sw, 0.32, 0.36, 0.06, Vector3(0, -0.075, 0.13), Shapes.mat("#263441"))
	_switch_lever = _box(sw, 0.18, 0.22, 0.1, Vector3(0, -0.03, 0.19), cap)
	_switch_led = PropKit.basic(Color("#ffca70"))
	Shapes.put(sw, Shapes.sphere(0.066, 10, 8), _switch_led, Vector3(0, 0.2, 0.127))
	sw.position = _at(ps["s"], ps["t"], ps["y"])
	sw.rotation.y = _yaw("back")
	add_child(sw)
	add_child(PlazaDressing.footprints([_wd(53.3, -8.1), _wd(55.35, -6.15), _wd(57.6, -5.2)]))
	# 현관 센서등
	var pc: Dictionary = D["PORCH_CANOPY"]
	var lamp: Node3D = Node3D.new()
	lamp.name = "SensorLamp"
	_lamp_mat = Shapes.mat("#fff3c4", 0.4, 0.0, "#ffd36b", 0.05)
	Shapes.put(lamp, Shapes.sphere(0.32, 16, 12), _lamp_mat)
	Shapes.put(lamp, Shapes.cyl(0.22, 0.34, 0.16, 16), Shapes.mat("#3b3f4a", 0.5, 0.5), Vector3(0, 0.32, 0))
	Shapes.put(lamp, Shapes.cyl(0.07, 0.07, 0.19, 10), Shapes.mat("#3b3f4a"), Vector3(0, 0.45, 0))
	_lamp_light = OmniLight3D.new()
	_lamp_light.light_color = Color("#ffd599")
	_lamp_light.omni_range = 9.0
	_lamp_light.light_energy = 0.0
	_lamp_light.position.y = -0.32
	lamp.add_child(_lamp_light)
	lamp.position = _at(door.x - float(pc["depth"]) + 0.35, porch["t"], float(pc["lipY"]) - 0.44)
	lamp.rotation.y = _yaw("back")
	add_child(lamp)
	_lamp_pool = PropKit.warm_pool(4.2)
	(_lamp_pool.material_override as StandardMaterial3D).albedo_color.a = 0.0
	_lamp_pool.position = _at(door.x - 2.0, porch["t"], 0.02)
	add_child(_lamp_pool)


func _entry_hall() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "EntryHall"
	var yh: Dictionary = D["YUNA_HOME"]
	var w: float = float(yh["doorWidth"]) + 0.5
	var d: float = 2.6
	var hgt: float = float(yh["doorHeight"]) + 0.6
	var z0: float = -0.4 - d
	var paper: StandardMaterial3D = Shapes.mat("#f2dfbd", 0.95, 0.0, "#f0c88a", 0.35)
	_box(g, w, 0.02, d, Vector3(0, 0.0, z0 + d / 2), Shapes.mat("#b98656"))
	_box(g, w, hgt, 0.04, Vector3(0, hgt / 2, z0), paper)
	for side: float in [-1.0, 1.0]:
		_box(g, 0.04, hgt, d, Vector3(side * w / 2, hgt / 2, z0 + d / 2), paper)
	_box(g, w, 0.04, d, Vector3(0, hgt, z0 + d / 2), Shapes.mat("#efe4d0"))
	_box(g, w, 0.7, 0.04, Vector3(0, 0.35, z0 + 0.04), Shapes.mat("#cfa27a"))
	var wood: StandardMaterial3D = Shapes.mat("#8b5e3c")
	_box(g, 1.5, 0.12, 0.08, Vector3(-0.3, 3.3, z0 + 0.05), wood)
	_box(g, 0.75, 1.5, 0.22, Vector3(-0.85, 2.45, z0 + 0.2), Shapes.mat("#d9a53a"))
	_box(g, 0.22, 1.2, 0.08, Vector3(-0.3, 2.6, z0 + 0.16), Shapes.mat("#c8443a"))
	for x: float in [0.55, 0.85]:
		_box(g, 0.22, 0.5, 0.26, Vector3(x, 0.25, z0 + 0.45), Shapes.mat("#c8443a"))
		_box(g, 0.22, 0.12, 0.5, Vector3(x, 0.06, z0 + 0.58), Shapes.mat("#c8443a"))
	Shapes.put(g, Shapes.sphere(0.16, 10, 8), PropKit.basic(Color("#fff3c4")), Vector3(0, hgt - 0.2, z0 + d / 2), Vector3.ZERO, Vector3(1, 0.6, 1))
	return g


# ───────────── 움직임 ─────────────

## 손전등 빛 만들기(처음 한 번)
func _build_beam() -> void:
	_beam_mesh = ImmediateMesh.new()
	beam = MeshInstance3D.new()
	beam.name = "YunaBeam"
	beam.mesh = _beam_mesh
	var m: StandardMaterial3D = Shapes.additive(null)
	m.vertex_color_use_as_albedo = true
	m.render_priority = 2
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	beam.material_override = m
	beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	beam.visible = false
	add_child(beam)


## 손전등 빛: a = 길 좌표 각도(Chapter1.beam_angle, null이면 끈다), alarm 0~1 = 들키기 직전일수록 빨갛게
func set_beam(a: Variant, alarm: float = 0.0) -> void:
	if beam == null:
		_build_beam()
	beam.visible = a != null and sil.visible
	if not beam.visible:
		window_yuna.rotation.y = 0.0
		return
	var eye: Dictionary = Chapter1.YUNA_EYE
	var half: float = float(Chapter1.BEAM["half"])
	var col: Color = Color(1.0, 0.86, 0.5).lerp(Color(1.0, 0.25, 0.2), clampf(alarm, 0.0, 1.0))
	var rings: Array[float] = [1.2, 4.0, 11.0, 21.0]
	var glow: Array[float] = [0.7, 0.55, 0.32, 0.0]
	var cols: int = 16
	_beam_mesh.clear_surfaces()
	_beam_mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	for ri: int in rings.size() - 1:
		for ci: int in cols:
			var quad: Array = []
			for c: Array in [[ri, ci], [ri + 1, ci], [ri + 1, ci + 1], [ri, ci + 1]]:
				var u: float = float(c[1]) / cols * 2.0 - 1.0  # -1 ~ 1 (빛 가장자리로 갈수록 옅게)
				var th: float = float(a) + u * half
				var rr: float = rings[c[0]]
				quad.append([_at(float(eye["s"]) - rr * cos(th), float(eye["t"]) + rr * sin(th), 0.05), Color(col, glow[c[0]] * (1.0 - u * u * u * u))])
			for k: int in [0, 1, 2, 0, 2, 3]:
				_beam_mesh.surface_set_color(quad[k][1])
				_beam_mesh.surface_add_vertex(quad[k][0])
	_beam_mesh.surface_end()
	# 창가 유나도 빛 쪽으로 몸을 조금 돌린다
	var t_dir: Vector3 = (_at(0, 1) - _at(0, 0)).normalized()
	var g: Node3D = sil.get_parent() as Node3D
	var side: float = signf(g.global_basis.x.dot(t_dir)) if g.is_inside_tree() else 1.0
	window_yuna.rotation.y = float(a) * side * 0.6

## 들킴 판정용 몸 방향(창가 3D 유나): 단계마다 동작·자리
func set_gaze(phase: String, k: float, _t: float) -> void:
	if phase == "door":
		sil.visible = false
		return
	sil.visible = true
	sil.position = _base
	sil.rotation.y = 0.0
	var y: YunaView = window_yuna
	if phase == "gone":
		var out: float = minf(1.0, minf(k / 0.1, (1.0 - k) / 0.1))
		sil.position.x = _base.x - out * 2.3
		sil.position.y = _base.y - STOOL_H * minf(1.0, out * 2.5)
		sil.rotation.y = -PI / 2 if k < 0.5 else PI / 2
		sil.visible = out < 0.98
		if out < 0.02:
			sil.rotation.y = 0.0
			y.play("WindowLook")
		else:
			y.play("Walk", {"fade": 0.2})
		return
	if phase == "peer" or phase == "peerLeft":
		var side: float = -1.0 if phase == "peerLeft" else 1.0
		var lean: float = minf(1.0, (1.0 - k) * 6.0)
		sil.rotation.y = side * 0.55 * lean
		sil.position.x = _base.x + side * 0.55 * lean
		sil.position.z = _base.z + 0.2 * lean
		y.play("WindowLook")
		return
	if phase == "show":
		y.play("ShowSketch", {"once": true, "fade": 0.3})
		return
	var e: float = k * k * (3.0 - 2.0 * k)
	var turn: float = 0.0 if phase == "away" else (e if phase == "turn" else (1.0 - e if phase == "back" else 1.0))
	sil.rotation.y = PI * (1.0 - turn)
	y.play("WindowLook" if turn > 0.5 else "Idle")


## 현관문: open 0~1, look(-1·0·1, null이면 유나 없음), smile = 문 앞 선물을 내려다본다, sill = 문턱에 선다
func set_door(open: float, look: Variant, smile: bool = false, on_sill: bool = false) -> void:
	_home_leaf.rotation.y = 1.53 * open
	_door_group.visible = look != null and open > 0.3
	_door_group.position = _door_sill if on_sill else _door_out
	if look != null:
		porch_yuna.look(0.0 if smile else -float(round(float(look))) * 0.6, 0.45 if smile else 0.0)


func set_gate_open(k: float) -> void:
	var g: Dictionary = _gates.get("yuna", {})
	if not g.is_empty():
		(g["leaf"] as Node3D).rotation.y = float(g["base"]) + float(g["sign"]) * 1.75 * k


func rattle_gate(id: String, k: float) -> void:
	var g: Dictionary = _gates.get(id, {})
	if not g.is_empty():
		(g["leaf"] as Node3D).rotation.y = float(g["base"]) + float(g["sign"]) * sin(k * PI * 6.0) * 0.06 * (1.0 - k)


func ring_bell(k: float) -> void:
	var on: float = 1.0 - k if k >= 0.0 and k < 1.0 else 0.0
	(_bell["mat"] as StandardMaterial3D).emission_energy_multiplier = 1.2 * on
	(_bell["glow"] as StandardMaterial3D).albedo_color.a = 0.7 * on
	(_bell["button"] as MeshInstance3D).position.z = 0.08 - 0.05 * on


func set_porch_light(on: float, cut_power: bool) -> void:
	_lamp_mat.albedo_color = Color("#6d737d") if cut_power else Color("#fff3c4")
	_lamp_mat.emission_energy_multiplier = 0.0 if cut_power else 0.05 + 2.2 * on
	_lamp_light.light_energy = 0.0 if cut_power else 1.4 * on
	(_lamp_pool.material_override as StandardMaterial3D).albedo_color.a = 0.0 if cut_power else 0.75 * on
	_switch_lever.rotation.x = 0.53 if cut_power else -0.53
	_switch_led.albedo_color = Color("#35464d") if cut_power else Color("#ffca70")


func mark_delivery(active: bool) -> void:
	_mat_trim.emission_energy_multiplier = 0.9 if active else 0.0


func update(t: float) -> void:
	var dt: float = 0.0 if is_nan(_last_t) else clampf(t - _last_t, 0.0, 0.1)
	_last_t = t
	window_yuna.update(dt)
	if _door_group.visible:
		porch_yuna.update(dt)
