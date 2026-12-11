# 3장 장소(웹판 src/scene/chapter3.ts): 공방 옆문 → 엇갈린 낮은 울타리 눈밭 → 이웃집 사이 골목 → 민재네 대문과 앞마당.
# 배치는 data_chapter3(판정과 같은 값)만 따른다. 좌표는 길 좌표(s 화면 위쪽, t 화면 오른쪽).
class_name Chapter3Place
extends Node3D

const _D: String = "data_chapter3"

var detail: String = "normal"
var house: MinjaeHouse
## 대문 안쪽 공 자리 표시
var spot: Node3D
## 현관 문간(길 좌표)
var door_lane: Vector2
var _leaves: Array = []
var _snow_mat: StandardMaterial3D


func _init(level: String = "normal") -> void:
	name = "Chapter3Place"
	detail = level
	_snow_mat = Shapes.mat("#f4f7fc", 1.0)
	door_lane = Vector2(_n("YARD_BACK"), _n("MINJAE_DOOR_T"))
	_ground()
	_workshop()
	_fences()
	_alley()
	_gate()
	_minjae()
	_obstacles()
	_outside()
	Shapes.cast_shadows(self)


static func _n(key: String) -> float:
	return GameData.num(_D, key)


static func _v(key: String) -> Variant:
	return GameData.get_value(_D, key)


static func at(s: float, t: float, y: float = 0.0) -> Vector3:
	var p: Dictionary = DataLane.w(s, t)
	return Vector3(p["x"], y, p["z"])


static func yaw(n: String) -> float:
	return float(DataLane.YAW[n])


## 이 자리(길 좌표)의 바닥 높이: 베란다 위면 마루 높이, 계단이면 오르는 중간 높이
static func porch_lift(s: float, t: float) -> float:
	var p: Dictionary = _v("MINJAE_PORCH")
	var h: float = p["h"]
	var front: float = _n("YARD_BACK") - float(p["depth"])
	var run: float = p["stairRun"]
	if s >= front:
		return h if absf(t - float(_v("MINJAE_HOUSE")["t"])) <= float(GameData.get_value("data_chapter1", "HOUSE_HALF")["w"]) + 0.15 else 0.0
	if s >= front - run and absf(t - _n("MINJAE_DOOR_T")) <= float(p["stairHalf"]):
		return h * (s - (front - run)) / run
	return 0.0


func _fade(n: Node3D) -> Node3D:
	n.set_meta("fadeable", true)
	return n


func _box(parent: Node3D, w: float, h: float, d: float, pos: Vector3, m: Material, euler: Vector3 = Vector3.ZERO) -> void:
	Shapes.put(parent, Shapes.box(w, h, d), m, pos, euler)


func _path(pts: Array, width: float) -> void:
	var list: Array = []
	for p: Array in pts:
		list.append(DataLane.w(p[0], p[1]))
	add_child(PlazaDressing.packed_path({"width": width, "points": list}, detail))


## 길 좌표 두 점을 잇는 울타리. out = 바깥쪽(길 좌표 방향)
func _fence(a: Array, b: Array, scale_v: float, out: Vector2) -> void:
	add_child(PlazaDressing.edge_fence(DataLane.w(a[0], a[1]), DataLane.w(b[0], b[1]), scale_v, DataLane.w(out.x, out.y)))


# ───────────── 짓기 ─────────────

func _ground() -> void:
	var gm: StandardMaterial3D = Shapes.mat("#eef2f8", 1.0)
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(260, 260)
	var g: MeshInstance3D = Shapes.put(self, pm, gm, at(24, 0, -0.01))
	g.name = "Ground"
	g.set_meta("flat", true)
	PlazaDressing.apply_snow_surface([gm], detail)
	var a: Dictionary = _v("ALLEY")
	var bs: Dictionary = _v("BALL_SPOT")
	var at_t: float = a["t"]
	_path([[-1.5, -6.4], [2, 0], [6.5, 3.6], [9, 3.4], [13.5, -1], [15.5, -4.2], [18, -3], [22, 3.2], [25.5, 3.4], [29.5, 1.6], [float(a["s0"]) + 1, at_t], [float(a["s1"]) - 0.5, at_t], [bs["s"], bs["t"]]], 1.8)
	add_child(PlazaDressing.footprints([DataLane.w(-1.5, -6.2), DataLane.w(-1.6, -2.6), DataLane.w(-1.8, -0.8)]))


## 요정 공방: 뒤뜰 왼쪽 옆에 서서 앞면(옆문)이 뒤뜰을 본다
func _workshop() -> void:
	var ws: Dictionary = _v("WORKSHOP")
	var pw: Dictionary = GameData.get_value("data_plaza", "WORKSHOP")
	var s: float = pw["scale"]
	var half: float = 1.2 * s
	var ph: float = _n("PATH_HALF")
	var door: float = ws["door"]
	var g: Node3D = Node3D.new()
	g.name = "Workshop"
	var cabin: Node3D = PropKit.build_cabin({"depth": 2, "wreath": false, "scale": s, "knob": pw["knob"], "warm": "#ffd463", "tint": "#dcc4ae", "village": {"seed": 11, "low": detail == "low"}})
	if cabin != null:
		g.add_child(cabin)
	g.position = at(door + s / 2, -ph - half)
	g.rotation.y = yaw("right")
	add_child(_fade(g))
	var sign: Node3D = WorkshopProps.sign_board()
	sign.position = at(door + 1.6, -ph + 0.3, s * 0.9)
	sign.rotation.y = yaw("right")
	add_child(sign)
	var glow: MeshInstance3D = PropKit.warm_pool(2.4)
	glow.position = at(door, -ph + 1.2, 0.006)
	add_child(glow)


func _fences() -> void:
	var ph: float = _n("PATH_HALF")
	var a: Dictionary = _v("ALLEY")
	var s0: float = a["s0"]
	var s1: float = a["s1"]
	var ws: Dictionary = _v("WORKSHOP")
	var scale_v: float = GameData.get_value("data_plaza", "WORKSHOP")["scale"]
	var start: float = ws["s"]
	var ws_end: float = float(ws["door"]) + scale_v / 2 + 1.2 * scale_v
	var tall: float = GameData.num("data_townScale", "FENCE_SCALE") * 1.35
	var left: Vector2 = Vector2(0, -1)
	var right: Vector2 = Vector2(0, 1)
	var back: Vector2 = Vector2(-1, 0)
	var fwd: Vector2 = Vector2(1, 0)
	var yb: float = _n("YARD_BACK")
	_fence([start, -ph], [start, ph], -1.0, back)
	_fence([ws_end, -ph], [s0, -ph], tall, left)
	_fence([start, ph], [s0, ph], tall, right)
	_fence([s1, -ph], [yb, -ph], tall, left)
	_fence([s1, ph], [yb, ph], tall, right)
	var al: float = float(a["t"]) - float(a["half"])
	var ar: float = float(a["t"]) + float(a["half"])
	_fence([s0, -ph], [s0, al], -1.0, back)
	_fence([s0, ar], [s0, ph], -1.0, back)
	# 눈둑은 골목 바깥쪽으로(웹판은 골목 안쪽이라 걷는 길과 끝 장면 사진기를 덮었다)
	_fence([s0, al], [s1, al], tall, left)
	_fence([s0, ar], [s1, ar], tall, right)
	for f: Dictionary in _v("LOW_FENCES"):
		_fence([f["s"], f["t"][0]], [f["s"], f["t"][1]], -1.0, fwd)
	var y: Dictionary = _v("FENCES")["yard"]
	_fence([y["s"], -ph], [y["s"], y["gate"][0]], -1.0, fwd)
	_fence([y["s"], y["gate"][1]], [y["s"], ph], -1.0, fwd)


func _alley_house(c: Vector3) -> Node3D:
	var k: float = _v("MINJAE_HOUSE")["scale"]
	var g: Node3D = Node3D.new()
	g.name = "AlleyHouse"
	var h: Node3D = PropKit.clone("ttHouse")
	if h != null:
		var m: StandardMaterial3D = Shapes.mat(PlazaDressing.C["drift"], 1.0)
		for s: float in [-1.0, 1.0]:
			_box(h, 2.3, 0.3, 6.4, Vector3(s * 1.12, 4.7, 1.0), m, Vector3(0, 0, s * -0.56))
		h.scale = Vector3.ONE * k
		g.add_child(h)
	var sh: MeshInstance3D = PlazaDressing.contact_shadow(7.2 * k, 8.2 * k, 0.3)
	sh.position.z = k
	g.add_child(sh)
	g.position = c
	g.rotation.y = yaw("back")
	return g


func _lane_drift(s0: float, s1: float, t: float, side: float, h: float, reach: float, seed_v: float) -> void:
	var m: MeshInstance3D = MinjaeHouse.snow_drift(s1 - s0, h, reach, seed_v)
	m.position = at((s0 + s1) / 2, t)
	m.rotation.y = yaw("forward") + (-PI / 2 if side > 0 else PI / 2)
	add_child(m)


func _lamp(s: float, t: float) -> void:
	var l: Node3D = PlazaView.town_lamp()
	l.position = at(s, t)
	add_child(_fade(l))


func _alley() -> void:
	var a: Dictionary = _v("ALLEY")
	var s0: float = a["s0"]
	var s1: float = a["s1"]
	var t: float = a["t"]
	var al: float = t - float(a["half"])
	var ar: float = t + float(a["half"])
	var hw: float = GameData.get_value("data_chapter1", "HOUSE_HALF")["w"]
	for ht: float in [al - 0.9 - hw, ar + 0.9 + hw]:
		add_child(_fade(_alley_house(at((s0 + s1) / 2 + 0.3, ht))))
	_lamp(s0 - 0.8, al - 0.9)
	_lamp(s1 - 1.0, ar + 0.9)
	for ps: float in [s0 + 4.5, s1 - 3.5]:
		var g: MeshInstance3D = PropKit.warm_pool(1.8)
		g.position = at(ps, t, 0.006)
		add_child(g)
	_lane_drift(s0 + 0.3, s1 - 0.3, al, 1.0, 0.55, 0.7, 3)
	_lane_drift(s0 + 0.3, s1 - 0.3, ar, -1.0, 0.45, 0.6, 7)


## 민재네 대문(열려 있다). 끝 장면에서 요정들이 거의 닫고 그 뒤에 숨는다
func _gate() -> void:
	var y: Dictionary = _v("FENCES")["yard"]
	var s: float = y["s"]
	var fh: float = float(GameData.get_value("data_townScale", "TOWN")["fence"])
	var wood: StandardMaterial3D = Shapes.mat("#7a4a2a", 0.9)
	var leaf_w: float = _leaf_w()
	for i: int in 2:
		var t: float = y["gate"][i]
		_box(self, 0.4, fh + 0.9, 0.4, at(s, t, (fh + 0.9) / 2), wood, Vector3(0, yaw("forward"), 0))
		_box(self, 0.55, 0.16, 0.55, at(s, t, fh + 0.98), _snow_mat, Vector3(0, yaw("forward"), 0))
		var leaf: Node3D = Node3D.new()
		leaf.name = "GateLeaf%d" % i
		_box(leaf, leaf_w, fh * 0.98, 0.08, Vector3.ZERO, Shapes.mat("#b5703f", 0.9))
		for yy: float in [-0.3, 0.3]:
			_box(leaf, leaf_w, 0.12, 0.12, Vector3(0, yy * fh, 0), wood)
		add_child(leaf)
		_leaves.append({"n": leaf, "t": t, "inward": 1.0 if i == 0 else -1.0})
	set_gate(0.0)


func _leaf_w() -> float:
	var g: Array = _v("FENCES")["yard"]["gate"]
	return (float(g[1]) - float(g[0])) / 2 - 0.15


## 대문 닫기(0 활짝 ~ 1 닫힘): 문짝이 기둥을 축으로 마당 안쪽으로 돈다
func set_gate(shut: float) -> void:
	var phi: float = PI * (1.0 - shut)
	var hs: float = float(_v("FENCES")["yard"]["s"]) + 0.12
	var r: float = _leaf_w() / 2 + 0.1
	var fh: float = float(GameData.get_value("data_townScale", "TOWN")["fence"])
	for l: Dictionary in _leaves:
		var n: Node3D = l["n"]
		var t: float = l["t"]
		var off: float = float(l["inward"]) * cos(phi) * r
		var end: Vector3 = at(hs + sin(phi) * 2 * r, t + off * 2)
		var hinge: Vector3 = at(hs, t)
		n.position = at(hs + sin(phi) * r, t + off, fh * 0.52)
		n.rotation = Vector3(0, atan2(-(end.z - hinge.z), end.x - hinge.x), 0)


func _minjae() -> void:
	house = MinjaeHouse.new()
	var mh: Dictionary = _v("MINJAE_HOUSE")
	var p: Dictionary = _v("MINJAE_PORCH")
	var ph: float = p["h"]
	var yb: float = _n("YARD_BACK")
	house.position = at(mh["s"], mh["t"])
	house.rotation.y = yaw("back")
	add_child(house)
	_box(self, 2.2, 0.02, 1.0, at(yb - 0.65, door_lane.y, ph + 0.01), Shapes.mat("#2f6a4a", 1.0), Vector3(0, yaw("back"), 0))
	var pool: MeshInstance3D = PropKit.warm_pool(3.0)
	pool.position = at(yb - float(p["depth"]) - 1.2, door_lane.y, 0.006)
	add_child(pool)
	# 현관 불빛(식구와 콩이 얼굴이 어둡지 않게)
	var light: OmniLight3D = OmniLight3D.new()
	light.light_color = Color("#ffcf8a")
	light.light_energy = 1.6
	light.omni_range = 12.0
	light.position = at(yb - 3.2, door_lane.y - 0.6, 3.6)
	add_child(light)
	# 낡은 골대(민재가 공을 좋아한다)
	var bs: Dictionary = _v("BALL_SPOT")
	var goal: Node3D = Node3D.new()
	goal.name = "Goal"
	var white: StandardMaterial3D = Shapes.mat("#f2f2f2")
	for sx: float in [-1.4, 1.4]:
		Shapes.put(goal, Shapes.cyl(0.06, 0.06, 1.5, 8), white, Vector3(sx, 0.75, 0))
	Shapes.put(goal, Shapes.cyl(0.06, 0.06, 2.9, 8), white, Vector3(0, 1.5, 0), Vector3(0, 0, PI / 2))
	goal.position = at(float(bs["s"]) + 1.5, -4.6)
	goal.rotation.y = yaw("right")
	add_child(_fade(goal))
	# 공 자리: 눈 위에 그린 동그라미 + 작은 흰 점
	spot = Node3D.new()
	spot.name = "BallSpot"
	var r: float = bs["r"]
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in 40:
		var d0: Vector3 = Vector3(cos(TAU * i / 40.0), 0, sin(TAU * i / 40.0))
		var d1: Vector3 = Vector3(cos(TAU * (i + 1) / 40.0), 0, sin(TAU * (i + 1) / 40.0))
		for v: Vector3 in [d0 * (r - 0.18), d1 * (r - 0.18), d0 * r, d0 * r, d1 * (r - 0.18), d1 * r]:
			st.add_vertex(v)
	var gm: StandardMaterial3D = PropKit.basic(Color(Color("#2f9a4a"), 0.65)).duplicate() as StandardMaterial3D
	gm.cull_mode = BaseMaterial3D.CULL_DISABLED
	gm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	Shapes.put(spot, st.commit(), gm, Vector3(0, 0.03, 0)).set_meta("flat", true)
	Shapes.put(spot, Shapes.cyl(0.3, 0.3, 0.005, 20), PropKit.basic(Color("#ffffff")), Vector3(0, 0.03, 0)).set_meta("flat", true)
	spot.position = at(bs["s"], bs["t"])
	add_child(spot)


# ───────────── 장애물 ─────────────

func _obstacles() -> void:
	for o: Dictionary in _v("OBSTACLES"):
		var id: String = o["id"]
		var n: Node3D = null
		match id:
			"logs":
				n = _logs()
			"box":
				n = _dog_box()
			"sled":
				n = _sled()
			"snowman":
				n = PropKit.prop("snowman", 1.5)
		if n == null:
			n = Node3D.new()
			var r: float = o["r"]
			Shapes.put(n, Shapes.sphere(r, 18, 9, true), _snow_mat, Vector3.ZERO, Vector3.ZERO, Vector3(1.25, 0.6, 1))
		n.name = "Obstacle_" + id
		n.position = at(o["s"], o["t"])
		n.rotation.y = yaw("back") + (0.5 if id == "box" else (0.3 if id == "logs" else 0.0))
		add_child(_fade(n), true)


func _logs() -> Node3D:
	var g: Node3D = Node3D.new()
	var bark: StandardMaterial3D = Shapes.mat("#8a5a3a")
	var cut: StandardMaterial3D = Shapes.mat("#d9b27a")
	for row: int in 3:
		for i: int in 4 - row:
			var pos: Vector3 = Vector3(0, 0.22 + row * 0.38, (i - (3 - row) / 2.0) * 0.46)
			Shapes.put(g, Shapes.cyl(0.22, 0.22, 1.8, 10), bark, pos, Vector3(0, 0, PI / 2))
			Shapes.put(g, Shapes.cyl(0.19, 0.19, 1.82, 10), cut, pos, Vector3(0, 0, PI / 2))
	_box(g, 1.9, 0.16, 1.0, Vector3(0, 1.22, 0), _snow_mat)
	g.add_child(PlazaDressing.contact_shadow(2.4, 2.2, 0.28))
	return g


## 콩이가 지내는 종이 상자(옆으로 누운 상자 + 낡은 담요)
func _dog_box() -> Node3D:
	var g: Node3D = Node3D.new()
	var card: StandardMaterial3D = Shapes.mat("#c79a62", 1.0)
	_box(g, 1.2, 0.05, 1.0, Vector3(0, 0.025, 0), card)
	_box(g, 1.2, 0.05, 1.0, Vector3(0, 0.85, 0), card)
	for sx: float in [-0.6, 0.6]:
		_box(g, 0.05, 0.85, 1.0, Vector3(sx, 0.425, 0), card)
	_box(g, 1.2, 0.85, 0.05, Vector3(0, 0.425, -0.5), card)
	_box(g, 1.2, 0.04, 0.45, Vector3(0, 0.95, 0.65), card, Vector3(0.5, 0, 0))
	_box(g, 1.02, 0.08, 0.8, Vector3(0, 0.09, 0.05), Shapes.mat("#6a8cc4", 1.0))
	_box(g, 1.3, 0.1, 1.1, Vector3(0, 0.91, 0), _snow_mat)
	g.add_child(PlazaDressing.contact_shadow(1.6, 1.4, 0.3))
	return g


func _sled() -> Node3D:
	var g: Node3D = Node3D.new()
	_box(g, 0.7, 0.06, 1.5, Vector3(0, 0.75, 0), Shapes.mat("#c43a30"), Vector3(-1.0, 0, 0))
	var gold: StandardMaterial3D = Shapes.mat("#c9a24a", 0.4, 0.4)
	for sx: float in [-0.32, 0.32]:
		_box(g, 0.06, 0.08, 1.7, Vector3(sx, 0.75, -0.1), gold, Vector3(-1.0, 0, 0))
	g.add_child(PlazaDressing.contact_shadow(1.2, 1.4, 0.25))
	return g


func _outside() -> void:
	var ph: float = _n("PATH_HALF")
	var rows: Array = [[-4, 11, "treeSnowB"], [14, -11.5, "treeSnowA"], [24, 11.5, "treeSnowB"], [50, -11, "treeSnowA"], [56, 11, "treeSnowB"]]
	# 민재네 집 뒤·옆 숲(끝 장면 배경)
	for i: int in 22:
		var side: float = -1.0 if i % 2 else 1.0
		rows.append([46 + i * 1.4 + sin(i * 2.1), side * (12.5 + 2.5 * absf(sin(i * 1.7)) + (i % 3) * 1.6), "treeSnowA" if i % 3 else "treeSnowB"])
	for i: int in 9:
		rows.append([71 + 2.0 * sin(i * 2.3), -13 + i * 3.2, "treeSnowB" if i % 2 else "treeSnowA"])
	for r: Array in rows:
		var tr: Node3D = PropKit.prop(r[2], 4.2)
		if tr != null:
			tr.position = at(r[0], r[1])
			add_child(_fade(tr) if float(r[0]) < 58.0 else tr)
	_lamp(8, ph + 1.0)
	_lamp(27, -ph - 1.0)
	_lamp(49, ph + 1.0)
	var s: float = _v("WORKSHOP")["s"]
	add_child(PlazaDressing.berm([DataLane.w(s - 1.5, -ph - 3), DataLane.w(s - 2, 0), DataLane.w(s - 1.5, ph + 3)], 3, 0.7, 5))


func set_door(open: float) -> void:
	house.set_door(open)


func update(t: float) -> void:
	house.update(t)
