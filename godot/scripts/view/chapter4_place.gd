# 4장 장소(웹판 src/scene/chapter4.ts): 눈 덮인 담장길 → 정원 담장·정원문(너머로 불 꺼진 트리) → 할머니네 정원과 집.
# 배치는 data_chapter4(판정과 같은 값)만 따른다. 좌표는 길 좌표(s 화면 위쪽, t 화면 오른쪽).
class_name Chapter4Place
extends Node3D

const _D: String = "data_chapter4"

var detail: String = "normal"
var tree: GrandTree
var house: GrandmaHouse
var shed: Chapter4Props.Shed
var cord: Chapter4Props.Cord
var plug: Chapter4Props.Plug
var mounds: Array[Chapter4Props.Mound] = []
var outlet: Chapter4Props.Outlet
## 콘센트 꽂는 구멍(월드)
var socket: Vector3
var junction: Chapter4Props.Junction
var switches: Dictionary = {}
var tripod: Chapter4Props.Tripod
## 나간 전구 번호와 자리(월드)
var dead_i: int = -1
var dead_at: Vector3
var _leaves: Array[Node3D] = []
var _snow_mat: StandardMaterial3D


func _init(level: String = "normal") -> void:
	name = "Chapter4Place"
	detail = level
	_snow_mat = Shapes.mat("#f4f7fc", 1.0)
	_ground()
	_walls()
	_gate()
	house = GrandmaHouse.new()
	var gh: Dictionary = _v("GRANDMA_HOUSE")
	house.position = at(gh["s"], gh["t"])
	house.rotation.y = yaw("back")
	add_child(house)
	_tree()
	_repair()
	_garden()
	_outside()
	Shapes.cast_shadows(self)


static func _n(key: String) -> float:
	return GameData.num(_D, key)


static func _v(key: String) -> Variant:
	return GameData.get_value(_D, key)


static func at(s: float, t: float, y: float = 0.0) -> Vector3:
	return Chapter3Place.at(s, t, y)


## 길 좌표 사전 {s, t} → 월드
static func lane(p: Dictionary, y: float = 0.0) -> Vector3:
	return at(p["s"], p["t"], y)


static func yaw(n: String) -> float:
	return float(DataLane.YAW[n])


func _fade(n: Node3D) -> Node3D:
	n.set_meta("fadeable", true)
	return n


func _ground() -> void:
	var gm: StandardMaterial3D = Shapes.mat("#eef2f8", 1.0)
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(260, 260)
	var g: MeshInstance3D = Shapes.put(self, pm, gm, at(16, 0, -0.01))
	g.name = "Ground"
	g.set_meta("flat", true)
	PlazaDressing.apply_snow_surface([gm], detail)
	var pts: Array = []
	var tr: Dictionary = _v("TREE")
	for p: Array in [[-5, 0], [6, 0.3], [_v("GARDEN_WALL")["s"], 0], [17.5, -1.8], [float(tr["s"]) - 4.6, 0]]:
		pts.append(DataLane.w(p[0], p[1]))
	add_child(PlazaDressing.packed_path({"width": 2.2, "points": pts}, detail))
	add_child(PlazaDressing.footprints([DataLane.w(-4.5, -0.4), DataLane.w(-2, 0.3), DataLane.w(2, -0.2)]))


## 길 좌표 a → b에 놓을 긴 것의 자리(가운데)와 각도
func _span(n: Node3D, a: Vector3, b: Vector3) -> void:
	n.position = (a + b) / 2
	n.rotation.y = -atan2(b.z - a.z, b.x - a.x)
	add_child(_fade(n))


## 돌을 쌓은 담 + 위에 도톰한 눈
func _stone(s0: float, t0: float, s1: float, t1: float, h: float, seed_v: int) -> void:
	var a: Vector3 = at(s0, t0)
	var b: Vector3 = at(s1, t1)
	var ln: float = a.distance_to(b)
	var g: Node3D = Node3D.new()
	var core: MeshInstance3D = Shapes.put(g, Shapes.box(ln, h - 0.05, 0.44), Shapes.mat("#7d7266", 0.95), Vector3(0, h / 2, 0))
	core.name = "Core"
	g.add_child(Chapter1Place.stone_wall(ln, h, 0.6, seed_v))
	Shapes.put(g, Shapes.box(ln + 0.1, 0.24, 0.86), _snow_mat, Vector3(0, h + 0.08, 0))
	Shapes.put(g, Shapes.cyl(0.4, 0.4, ln + 0.05, 14), _snow_mat, Vector3(0, h + 0.14, 0), Vector3(0, 0, PI / 2), Vector3(0.45, 1, 1))
	_span(g, a, b)


## 눈 얹힌 둥근 생울타리(덤불을 이어 붙인다)
func _hedge(s0: float, t0: float, s1: float, t1: float, h: float) -> void:
	var a: Vector3 = at(s0, t0)
	var b: Vector3 = at(s1, t1)
	var ln: float = a.distance_to(b)
	var g: Node3D = Node3D.new()
	var leaf: Array[StandardMaterial3D] = [Shapes.mat("#3f6a4a", 1.0), Shapes.mat("#386143", 1.0)]
	Shapes.put(g, Shapes.box(ln, h * 0.85, 0.9), leaf[1], Vector3(0, h * 0.425, 0))
	var n: int = maxi(2, int(ln / 1.1))
	for i: int in n:
		var x: float = -ln / 2 + (i + 0.5) * ln / n
		var k: float = 1.0 + 0.1 * sin(i * 2.7)
		Shapes.put(g, Shapes.sphere(0.8, 12, 8), leaf[i % 2], Vector3(x, h * 0.55, 0.06 * sin(i * 1.9)), Vector3.ZERO, Vector3(0.95, h * 0.62 * k, 0.85))
		Shapes.put(g, Shapes.sphere(0.72, 12, 6, true), _snow_mat, Vector3(x, h * 0.8, 0.06 * sin(i * 1.9)), Vector3.ZERO, Vector3(0.98, h * 0.42 * k, 0.9))
	_span(g, a, b)


func _walls() -> void:
	var lh: float = _n("LANE_HALF")
	var gw: Dictionary = _v("GARDEN_WALL")
	var gd: Dictionary = _v("GARDEN")
	var s: float = gw["s"]
	var h: float = gw["height"]
	var half: float = gd["half"]
	_stone(-6, -lh - 0.3, s, -lh - 0.3, 2.0, 3)
	_hedge(-6, lh + 0.5, s, lh + 0.5, 1.9)
	add_child(PlazaDressing.berm([DataLane.w(-6.6, -lh - 1), DataLane.w(-7, 0), DataLane.w(-6.6, lh + 1)], 2.6, 0.6, 9))
	_stone(s, -half, s, gw["gate"][0], h, 5)
	_stone(s, gw["gate"][1], s, half, h, 8)
	_hedge(gd["front"], -half - 0.4, gd["back"], -half - 0.4, 2.3)
	_hedge(gd["front"], half + 0.4, gd["back"], half + 0.4, 2.3)


func _gate() -> void:
	var gw: Dictionary = _v("GARDEN_WALL")
	var s: float = gw["s"]
	var h: float = gw["height"]
	var w: float = (float(gw["gate"][1]) - float(gw["gate"][0])) / 2
	var wood: StandardMaterial3D = Shapes.mat("#7a4a2a")
	var dark: StandardMaterial3D = Shapes.mat("#5f3820")
	for i: int in 2:
		var t: float = gw["gate"][i]
		var pt: float = t + (-0.35 if i == 0 else 0.35)
		Shapes.put(self, Shapes.box(0.7, h + 0.6, 0.7), Shapes.mat("#9c8d76"), at(s, pt, (h + 0.6) / 2), Vector3(0, yaw("back"), 0))
		Shapes.put(self, Shapes.box(0.85, 0.2, 0.85), _snow_mat, at(s, pt, h + 0.7), Vector3(0, yaw("back"), 0))
		var hinge: Node3D = Node3D.new()
		hinge.name = "GardenGate%d" % i
		hinge.position = at(s, t)
		for k: int in 4:
			Shapes.put(hinge, Shapes.box(w / 4 - 0.03, h * 0.8, 0.09), wood, Vector3(w * (k + 0.5) / 4, h * 0.42, 0))
		for y: float in [0.2, 0.62]:
			Shapes.put(hinge, Shapes.box(w, 0.12, 0.14), dark, Vector3(w / 2, h * y, 0))
		Shapes.put(hinge, Shapes.torus_xy(0.1, 0.025, 12), Shapes.mat("#c9a24a", 0.4, 0.5), Vector3(w - 0.2, h * 0.45, 0.1 if i == 0 else -0.1))
		add_child(hinge)
		_leaves.append(hinge)
	set_gate(0.0)


## 정원문(0 닫힘 ~ 1 열림: 정원 안쪽으로)
func set_gate(open: float) -> void:
	var y: float = yaw("back")
	_leaves[0].rotation.y = y + open * 1.5
	_leaves[1].rotation.y = y + PI - open * 1.5


func _tree() -> void:
	var tr: Dictionary = _v("TREE")
	var tp: Dictionary = _v("TRIPOD")
	tree = GrandTree.create({
		"low": detail == "low", "height": float(tr["height"]), "baseR": 2.45, "bottom": 1.35,
		"wires": [{"color": "red", "off": "#4a1f1c"}, {"color": "blue", "off": "#1f3347"}, {"color": "yellow", "off": "#4a3d1e"}],
	})
	tree.light_max = 18.0
	tree.position = lane(tr)
	# 꼭대기 별이 할머니 사진기를 정면으로 본다
	var d: Vector3 = lane(tp) - lane(tr)
	tree.rotation.y = atan2(d.x, d.z)
	add_child(tree)
	tree.add_child(PlazaDressing.contact_shadow(7, 7, 0.32))
	var db: Dictionary = _v("DEAD_BULB")
	dead_i = tree.nearest_bulb("blue", at(float(db["s"]) + 0.9, float(db["t"]) - 0.2, db["y"]), 2.4)
	tree.set_dead(dead_i)
	dead_at = tree.bulb_at(dead_i)
	tripod = Chapter4Props.Tripod.new()
	tripod.position = lane(tp)
	tripod.rotation.y = atan2(-d.x, -d.z)
	add_child(tripod)


## 할머니 사진기 렌즈 자리(월드)
func lens() -> Vector3:
	return tripod.position + Vector3(0, 2.45, 0)


func _repair() -> void:
	var sd: Dictionary = _v("SHED")
	shed = Chapter4Props.Shed.new(sd["w"], sd["d"])
	shed.position = lane(sd)
	shed.rotation.y = yaw("back")
	add_child(shed)
	outlet = Chapter4Props.Outlet.new()
	outlet.position = lane(_v("OUTLET"))
	outlet.rotation.y = yaw("back") + 0.35
	add_child(outlet)
	socket = outlet.transform * Chapter4Props.Outlet.SOCKET
	junction = Chapter4Props.Junction.new()
	junction.position = lane(_v("JUNCTION"))
	var d: Vector3 = junction.position - tree.position
	junction.rotation.y = atan2(d.x, d.z)
	add_child(junction)
	var cp: Array = _v("CORD_PATH")
	var ms: Array = _v("MOUNDS")
	var brk: Dictionary = ms[int(_n("BREAK_MOUND"))]
	var path: PackedVector3Array = PackedVector3Array()
	var bi: int = 0
	for i: int in cp.size():
		path.append(lane(cp[i], 0.12 if i == cp.size() - 1 else 0.04))
		if cp[i]["s"] == brk["s"] and cp[i]["t"] == brk["t"]:
			bi = i
	cord = Chapter4Props.Cord.new(path, bi)
	add_child(cord)
	plug = Chapter4Props.Plug.new()
	add_child(plug)
	for i: int in ms.size():
		var m: Chapter4Props.Mound = Chapter4Props.Mound.new(ms[i]["r"], i * 2.3 + 1.0)
		m.position = lane(ms[i])
		add_child(m)
		mounds.append(m)
	for id: String in ["A", "B"]:
		var p: Chapter4Props.SwitchPost = Chapter4Props.SwitchPost.new()
		p.name = "Switch" + id
		p.position = lane(_v("SWITCHES")[id])
		p.rotation.y = yaw("back")
		p.scale = Vector3.ONE * 1.3
		add_child(p)
		switches[id] = p


func _garden() -> void:
	var os: Array = _v("ORNAMENTS")
	for i: int in os.size():
		var m: Node3D = Chapter4Props.buried_ornament(os[i]["r"], os[i]["color"], i + 1.0)
		m.position = lane(os[i])
		add_child(m)
	# 다 쓴 수리 상자(봉투가 묶였던 자리)
	var box: Node3D = Node3D.new()
	var green: StandardMaterial3D = Shapes.mat("#2f9a4a")
	Shapes.put(box, Shapes.box(0.9, 0.5, 0.6), green, Vector3(0, 0.25, 0))
	Shapes.put(box, Shapes.box(0.9, 0.06, 0.6), green, Vector3(0, 0.6, -0.3), Vector3(-1.2, 0, 0))
	var bp: Dictionary = _v("CH4_START")["box"]
	box.position = Vector3(bp["x"], 0, bp["z"])
	box.rotation.y = yaw("back") + 0.3
	add_child(box)
	var i: int = 0
	for gp: Dictionary in _v("GARDEN_PROPS"):
		var o: Node3D = _prop(gp["kind"], i)
		i += 1
		if o == null:
			continue
		o.position = lane(gp)
		o.rotation.y += yaw("back") + float(gp.get("yaw", 0.0))
		add_child(o)


func _prop(kind: String, i: int) -> Node3D:
	match kind:
		"bench":
			return PlazaView.town_bench()
		"snowman":
			return PropKit.prop("snowman", 2.6)
		"sled":
			var g: Node3D = Node3D.new()
			Shapes.put(g, Shapes.box(0.7, 0.06, 1.5), Shapes.mat("#c43a30"), Vector3(0, 0.75, 0), Vector3(-1.0, 0, 0))
			for sx: float in [-0.32, 0.32]:
				Shapes.put(g, Shapes.box(0.06, 0.08, 1.7), Shapes.mat("#c9a24a", 0.4, 0.4), Vector3(sx, 0.75, -0.1), Vector3(-1.0, 0, 0))
			return g
		"snowPile":
			return PropKit.prop("snowPile", 3.0)
		"lantern":
			var g: Node3D = Node3D.new()
			var iron: StandardMaterial3D = Shapes.mat("#3a3530")
			Shapes.put(g, Shapes.cyl(0.06, 0.08, 1.1, 8), iron, Vector3(0, 0.55, 0))
			Shapes.put(g, Shapes.box(0.34, 0.42, 0.34), PropKit.basic(Color("#ffd98a")), Vector3(0, 1.3, 0))
			Shapes.put(g, Shapes.cyl(0.0, 0.32, 0.22, 4), iron, Vector3(0, 1.62, 0), Vector3(0, PI / 4, 0))
			Shapes.put(g, Shapes.cyl(0.0, 0.26, 0.12, 4), _snow_mat, Vector3(0, 1.72, 0), Vector3(0, PI / 4, 0))
			var pool: MeshInstance3D = PropKit.warm_pool(1.6)
			pool.position.y = 0.008
			g.add_child(pool)
			return g
		"feeder":
			var g: Node3D = Node3D.new()
			Shapes.put(g, Shapes.cyl(0.06, 0.07, 1.6, 8), Shapes.mat("#6a4a32"), Vector3(0, 0.8, 0))
			Shapes.put(g, Shapes.box(0.5, 0.36, 0.42), Shapes.mat("#b5703f"), Vector3(0, 1.75, 0))
			Shapes.put(g, Shapes.cyl(0.0, 0.44, 0.3, 4), Shapes.mat("#a33a32"), Vector3(0, 2.08, 0), Vector3(0, PI / 4, 0))
			Shapes.put(g, Shapes.cyl(0.0, 0.4, 0.14, 4), _snow_mat, Vector3(0, 2.22, 0), Vector3(0, PI / 4, 0))
			Shapes.put(g, Shapes.sphere(0.08, 10, 8), Shapes.mat("#2a1d14"), Vector3(0, 1.78, 0.2), Vector3.ZERO, Vector3(1, 1, 0.3))
			return g
		"presents":
			var g: Node3D = Node3D.new()
			var names: Array[String] = ["presentA", "presentRound", "presentB"]
			for k: int in 3:
				var o: Node3D = PropKit.prop(names[k], 1.4 + 0.3 * ((k + i) % 2))
				if o == null:
					continue
				var a: float = k * 2.1 + i
				o.position = Vector3(cos(a), 0, sin(a)) * 0.5
				o.rotation.y = a
				g.add_child(o)
			return g
	return null


func _outside() -> void:
	var lh: float = _n("LANE_HALF")
	var rows: Array = [[-2, -8, 0], [6, 8, 1], [20, -14, 1], [30, 14, 0], [5, -9.5, 1], [12, 11, 0]]
	# 정원 둘레·집 뒤 숲(할머니 사진의 배경)
	for k: int in 18:
		var side: float = -1.0 if k % 2 else 1.0
		rows.append([18 + k * 1.7 + sin(k * 2.1), side * (15.0 + 2.5 * absf(sin(k * 1.7)) + (k % 3) * 1.6), k % 2])
	for k: int in 10:
		rows.append([53 + 2.5 * sin(k * 2.3), -16 + k * 3.6, k % 2])
	for r: Array in rows:
		var tr: Node3D = PropKit.prop("treeSnowB" if r[2] else "treeSnowA", 4.2)
		if tr != null:
			tr.position = at(r[0], r[1])
			add_child(_fade(tr) if float(r[0]) < 33.0 else tr)
	for p: Array in [[4, lh + 1.6], [7, -lh - 1.2]]:
		var l: Node3D = PlazaView.town_lamp()
		l.position = at(p[0], p[1])
		add_child(_fade(l))
	# 정원 안 은은한 등불(밤 정원에서 일할 자리가 보이게)
	for p: Array in [[30.5, -5.0], [33.0, 3.0]]:
		var o: OmniLight3D = OmniLight3D.new()
		o.light_color = Color("#ffcf8a")
		o.light_energy = 1.0
		o.omni_range = 9.0
		o.position = at(p[0], p[1], 3.4)
		add_child(o)
