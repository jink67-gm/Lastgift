# 2장 장소(웹판 src/scene/chapter2.ts): 뒷골목 → 울타리문(자물쇠·열쇠 화분·밟는 상자) → 지그재그 뒷마당 → ㄱ자 통로 → 작업실.
# 판정 없음(충돌은 DataCh2·Sewing). 좌표는 웹판 그대로(x 오른쪽, −z 작업실 쪽).
# 웹판과 다른 점(2026-12-09 사용자 결정): 작업실에 재봉사 아주머니(걸상에 앉아 빨간 소매를 손보는 중)와 빨간 코트 소녀(긴 소매)가 있고,
#   옷걸이의 빨간 코트는 뺐다. 끝 장면용 새 재봉틀(set_stage)도 여기 있다.
class_name Chapter2Place
extends Node3D

const FENCE_Z: float = 18.4
## 사람 크기: 작업실 가구·천장에 맞춘다(재봉사 약 2.26, 소녀 약 1.73. 요정 1.42)
const PEOPLE_SCALE: float = 0.58
const SEAMSTRESS_AT: Vector3 = Vector3(-3.0, 0, -9.7)
const GIRL_AT: Vector3 = Vector3(2.3, 0, -10.0)
const STAGE_SEAMSTRESS: Vector3 = Vector3(-0.1, 0, -10.0)
const STAGE_GIRL: Vector3 = Vector3(1.75, 0, -9.7)

var D: Dictionary = DataCh2.CH2
var detail: String = "normal"
var seamstress: PersonView
var girl: PersonView
## 두 사람이 지금 하는 동작
var seamstress_clip: String = "SewSleeve"
var girl_clip: String = "BeforeRepair"
var gate: Node3D
var crate_box: Node3D
var new_machine: Node3D

var _batch: Dictionary = {}  # 재질 → [Transform3D]
var _fades: Dictionary = {}  # 이름 → {mats, a}
var _fade_mats: Dictionary = {}
var _snow: StandardMaterial3D
var _timber: StandardMaterial3D
var _iron: StandardMaterial3D
var _plaster: StandardMaterial3D
var _brass: StandardMaterial3D
var _guide: StandardMaterial3D
var _lamp: StandardMaterial3D
var _scuff_mat: StandardMaterial3D
var _warm: OmniLight3D
var _warm_k: float = 0.0
var _padlock: Node3D
var _shackle: Node3D
var _key_in_lock: Node3D
var _bolt: Node3D
var _pot: Node3D
var _pot_tilt: float = 0.0
var _key_peek: Node3D
var _sparkle: MeshInstance3D
var _trail: MeshInstance3D
var _stool: Node3D
var _sleeve: Node3D
var _roof: Node3D


func _init(level: String = "normal") -> void:
	name = "Chapter2Place"
	detail = level
	_snow = Shapes.mat("#ebf1fb")
	_timber = Shapes.mat("#67463b")
	_iron = Shapes.mat("#303d44")
	_plaster = Shapes.mat("#bf9276")
	_brass = Shapes.mat("#c39853", 0.38, 0.55)
	for k: String in ["fence", "shed", "roof", "wall"]:
		_fades[k] = {"mats": [], "a": 1.0}
	_outside()
	_fence()
	_yard()
	_corridor()
	_workshop_shell()
	_furniture()
	_flush()
	Shapes.cast_shadows(self)
	# 지붕·앞벽은 흐려지거나 사라지므로 그림자를 드리우지 않는다(작업실이 까맣게 덮이지 않게)
	for n: Node in find_children("*", "GeometryInstance3D", true, false):
		var gi: GeometryInstance3D = n
		if gi.material_override != null and _fade_mats.has(gi.material_override):
			gi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


# ───────────── 도구 ─────────────

## 상자. parent가 없으면 같은 재질끼리 한 번에 그린다
func _b(w: float, h: float, d: float, m: Material, x: float, y: float, z: float, parent: Node3D = null, euler: Vector3 = Vector3.ZERO) -> void:
	if parent != null:
		Shapes.put(parent, Shapes.box(w, h, d), m, Vector3(x, y, z), euler)
		return
	if not _batch.has(m):
		_batch[m] = []
	(_batch[m] as Array).append(Transform3D(Basis.from_euler(euler, EULER_ORDER_XYZ) * Basis.from_scale(Vector3(w, h, d)), Vector3(x, y, z)))


func _flush() -> void:
	for m: Material in _batch:
		var list: Array = _batch[m]
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = Shapes.box(1, 1, 1)
		mm.instance_count = list.size()
		for i: int in list.size():
			mm.set_instance_transform(i, list[i])
		var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		mi.multimesh = mm
		mi.material_override = m
		add_child(mi)
	_batch.clear()


func _fm(group: String, color: String, emissive: String = "", k: float = 1.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = Shapes.mat(color, 0.85, 0.0, emissive, k)
	(_fades[group]["mats"] as Array).append(m)
	_fade_mats[m] = true
	return m


func _fade_to(group: String, want: float, dt: float, rate: float = 8.0) -> float:
	var f: Dictionary = _fades[group]
	var a: float = float(f["a"]) + (want - float(f["a"])) * (1.0 - exp(-dt * rate))
	f["a"] = a
	for m: StandardMaterial3D in f["mats"]:
		m.transparency = BaseMaterial3D.TRANSPARENCY_DISABLED if a > 0.97 else BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color.a = 1.0 if a > 0.97 else (a if a > 0.02 else 0.0)
	return a


func _group(pos: Vector3 = Vector3.ZERO) -> Node3D:
	var g: Node3D = Node3D.new()
	g.position = pos
	add_child(g)
	return g


func _cyl(top: float, bottom: float, h: float, m: Material, pos: Vector3, euler: Vector3 = Vector3.ZERO, parent: Node3D = null) -> void:
	Shapes.put(parent if parent != null else self, Shapes.cyl(top, bottom, h, 14), m, pos, euler)


func _pot_at(p: Dictionary, color: String, parent: Node3D) -> void:
	var r: float = p["r"]
	_cyl(r, r * 0.72, r * 1.5, Shapes.mat(color), Vector3(0, r * 0.75, 0), Vector3.ZERO, parent)
	_cyl(r * 1.06, r * 1.06, 0.06, Shapes.mat("#a4532f"), Vector3(0, r * 1.5, 0), Vector3.ZERO, parent)
	var leaf: StandardMaterial3D = Shapes.mat("#3f6a4c")
	for k: int in 4:
		var a: float = k * TAU / 4.0 + 0.4
		Shapes.put(parent, Shapes.sphere(r * 0.62, 10, 7), leaf, Vector3(cos(a) * r * 0.42, r * 1.85 + (k % 2) * r * 0.15, sin(a) * r * 0.42))
	Shapes.put(parent, Shapes.sphere(r * 0.72, 12, 6, true), _snow, Vector3(0, r * 2.15, 0), Vector3.ZERO, Vector3(1, 0.6, 1))


## 열쇠(원점은 고리와 자루 사이, 자루는 +y)
static func key_mesh() -> Node3D:
	var g: Node3D = Node3D.new()
	var gold: StandardMaterial3D = Shapes.mat("#f0c24a", 0.3, 0.4, "#8a5c10", 0.7)
	Shapes.put(g, Shapes.torus_xy(0.035, 0.012, 14), gold, Vector3(0, -0.035, 0))
	Shapes.put(g, Shapes.cyl(0.011, 0.011, 0.14, 6), gold, Vector3(0, 0.07, 0))
	Shapes.put(g, Shapes.box(0.04, 0.014, 0.01), gold, Vector3(0.02, 0.115, 0))
	Shapes.put(g, Shapes.box(0.028, 0.014, 0.01), gold, Vector3(0.014, 0.135, 0))
	return g


## 열쇠 곁 반짝임(사진기를 보는 네 갈래 별)
static func sparkle_mesh() -> MeshInstance3D:
	var img: Image = Shapes.image(64, 64, Color(0, 0, 0, 0))
	for y: int in 64:
		for x: int in 64:
			var p: Vector2 = Vector2(absf(x - 31.5), absf(y - 31.5)) / 32.0
			var star: float = clampf(1.0 - sqrt(p.x) - sqrt(p.y), 0.0, 1.0) * 2.2
			var glow: float = pow(maxf(0.0, 1.0 - p.length()), 3.0) * 0.5
			img.set_pixel(x, y, Color(1.0, 0.93, 0.68, clampf(star + glow, 0.0, 1.0)))
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2.ONE
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = q
	mi.material_override = Shapes.additive(Shapes.texture(img), Color.WHITE, true)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.set_meta("flat", true)
	return mi


# ───────────── 바깥 ─────────────

func _road(width: float, pts: Array) -> void:
	var list: Array = []
	for p: Array in pts:
		list.append({"x": p[0], "z": p[1]})
	add_child(PlazaDressing.packed_path({"width": width, "points": list}, detail))


func _outside() -> void:
	var gm: StandardMaterial3D = Shapes.mat("#eef2f8", 1.0)
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(160, 160)
	var ground: MeshInstance3D = Shapes.put(self, pm, gm, Vector3(0, -0.012, 0))
	ground.name = "Ground"
	ground.set_meta("flat", true)
	PlazaDressing.apply_snow_surface([ground], detail)
	_road(5.1, [[-31, 25], [-17, 25], [-7.4, 25.5], [1, 26], [8, 28], [13, 34]])
	_road(3.3, [[-7.4, 25.5], [-7.1, 18], [-7.2, 10], [-7.5, 2], [-12, -8]])
	_road(2.2, [[8, 28], [9, 20], [12, 14], [14, 5], [18, -2]])
	_road(2.6, [[0.3, 27.5], [0.3, 22], [0, FENCE_Z + 0.6]])
	for z: float in [4.0, 13.0, 21.5]:
		var h: Node3D = _group(Vector3(-11.8, 0, z))
		h.rotation.y = PI / 2
		var house: Node3D = PropKit.clone("ttHouse")
		if house != null:
			house.scale = Vector3.ONE * 0.94
			h.add_child(house)
			var drift: StandardMaterial3D = Shapes.mat(PlazaDressing.C["drift"], 1.0)
			for s: float in [-1.0, 1.0]:
				_b(2.3, 0.3, 6.4, drift, s * 1.12, 4.7, 1.0, house, Vector3(0, 0, s * -0.56))
		var pool: MeshInstance3D = PropKit.warm_pool(2.2)
		pool.position = Vector3(0.75, 0.02, 4.3)
		h.add_child(pool)
		_road(1.7, [[-9.1, z], [-8.2, z], [-7.2, z + 0.2]])
		add_child(PlazaDressing.edge_fence({"x": -8.5, "z": z - 3.7}, {"x": -8.5, "z": z - 1.0}, 0.55, {"x": -1.0, "z": 0.0}))
	for i: int in 24:
		var tz: float = -13.0 + (i % 12) * 3.65 + sin(i * 2.0)
		var tx: float = 13.8 + (27.0 - tz) * 0.21 + floorf(i / 12.0) * 4.1 + sin(i * 1.7)
		var tree: Node3D = PropKit.prop("treeSnowA" if i % 3 else "treeSnowB", 2.0 + 0.85 * (1.0 + sin(i * 5.0)))
		if tree != null:
			tree.position = Vector3(tx, 0, tz)
			add_child(tree)
	for wx: float in [-6.65, 6.65]:
		var w: MeshInstance3D = Chapter1Place.stone_wall(10.6, 0.42, 0.35, 17 if wx > 0 else 19)
		w.position = Vector3(wx, 0, -6.3)
		w.rotation.y = PI / 2
		add_child(w)
	# 돌 디딤판: 덧문 문턱 → 가로 통로 → 세로 통로
	var pavers: Array = [Shapes.mat("#9c9ca3"), Shapes.mat("#a8a5a4"), Shapes.mat("#b4b1ad")]
	var c: Dictionary = D["corridor"]
	var spots: Array = []
	var pz: float = -1.78
	while pz < float(c["hz0"]) + 0.3:
		for dx: float in [-0.65, 0.0, 0.65]:
			spots.append(Vector2(dx, pz))
		pz += 0.68
	var px: float = -0.65
	while px < float(c["vx1"]) - 0.3:
		for dz: float in [-0.65, 0.0, 0.65]:
			spots.append(Vector2(px, (float(c["hz0"]) + float(c["hz1"])) / 2.0 + dz))
		px += 0.68
	pz = float(c["hz1"]) + 0.2
	while pz < float(c["entryZ"]) + 0.6:
		for dx: float in [-0.65, 0.0, 0.65]:
			spots.append(Vector2((float(c["vx0"]) + float(c["vx1"])) / 2.0 + dx, pz))
		pz += 0.68
	for i: int in spots.size():
		var p: Vector2 = spots[i]
		_b(0.61, 0.028, 0.63, pavers[i % 3], p.x + 0.06 * sin(i * 2.7), 0.003, p.y, null, Vector3(0, sin(i * 2.3) * 0.06, 0))
	for lx: float in [-5.9, 5.9]:
		var lamp: Node3D = PlazaView.town_lamp()
		lamp.scale = Vector3.ONE * 0.53
		lamp.position = Vector3(lx, 0, FENCE_Z + 0.35)
		add_child(lamp)
	var t: Node3D = PlazaView.plaza_tree(detail)
	t.scale = Vector3.ONE * 0.47
	t.position = Vector3(-4.7, 0, 26.8)
	add_child(t)


# ───────────── 울타리문 ─────────────

func _fence() -> void:
	var picket: StandardMaterial3D = _fm("fence", "#8c6950")
	var rail: StandardMaterial3D = _fm("fence", "#67463b")
	var cap: StandardMaterial3D = _fm("fence", "#ebf1fb")
	var gap: float = D["fence"]["halfGap"]
	for side: float in [-1.0, 1.0]:
		var ln: float = 6.3 - gap
		var cx: float = side * (6.3 + gap) / 2.0
		for y: float in [0.35, 0.95]:
			_b(ln, 0.1, 0.08, rail, cx, y, FENCE_Z - 0.05)
		var x: float = gap + 0.12
		while x < 6.3:
			_b(0.13, 1.25, 0.06, picket, side * x, 0.62, FENCE_Z + 0.02)
			_b(0.15, 0.06, 0.1, cap, side * x, 1.27, FENCE_Z + 0.02)
			x += 0.2
		_b(0.18, 1.5, 0.18, rail, side * (gap + 0.09), 0.75, FENCE_Z)
		_b(0.24, 0.08, 0.24, cap, side * (gap + 0.09), 1.53, FENCE_Z)
	gate = _group(Vector3(gap, 0, FENCE_Z))
	gate.name = "YardGate"
	var wood: StandardMaterial3D = _fm("fence", "#a5774d")
	var x2: float = -0.12
	while x2 > -gap * 2.0:
		_b(0.15, 1.15, 0.06, wood, x2, 0.62, 0, gate)
		x2 -= 0.19
	for y: float in [0.32, 0.92]:
		_b(gap * 2.0 - 0.06, 0.11, 0.08, rail, -gap, y, -0.06, gate)
	_b(0.09, 0.95, 0.07, rail, -gap, 0.62, -0.06, gate, Vector3(0, 0, 0.95))
	_bolt = Shapes.put(gate, Shapes.box(0.34, 0.05, 0.05), Shapes.mat("#d8a34e", 0.4, 0.4), Vector3(-gap * 2.0 + 0.05, 0.78, -0.12))
	_b(0.1, 0.14, 0.05, _iron, -gap * 2.0 + 0.2, 0.78, -0.11, gate)
	_b(0.1, 0.14, 0.06, _iron, -gap - 0.12, 0.78, FENCE_Z - 0.12)
	# 안쪽 자물쇠
	var l: Dictionary = D["lock"]
	_padlock = _group(Vector3(l["x"], l["y"], l["z"]))
	_b(0.15, 0.13, 0.06, Shapes.mat("#d6a03a", 0.35, 0.5), 0, 0, 0, _padlock)
	_cyl(0.016, 0.016, 0.01, _iron, Vector3(0, -0.01, -0.032), Vector3(PI / 2, 0, 0), _padlock)
	_shackle = Shapes.put(_padlock, RigProps.torus_arc(0.045, 0.012, 6, 14, PI), Shapes.mat("#c4ccd6", 0.3, 0.6), Vector3(0, 0.065, 0))
	_key_in_lock = key_mesh()
	_key_in_lock.visible = false
	_padlock.add_child(_key_in_lock)
	# 열쇠 화분
	var kp: Dictionary = D["keyPot"]
	_pot = _group(Vector3(kp["x"], 0, kp["z"]))
	_pot_at(kp, "#c9744a", _pot)
	var r: float = kp["r"]
	_key_peek = key_mesh()
	_key_peek.position = Vector3(float(kp["x"]) - r * 0.55, 0.02, float(kp["z"]) + r * 0.75)
	_key_peek.basis = Basis.from_euler(Vector3(-PI / 2, 0, 0.9), EULER_ORDER_XYZ)
	add_child(_key_peek)
	_sparkle = sparkle_mesh()
	_sparkle.position = Vector3(float(kp["x"]) - r * 0.6, 0.35, float(kp["z"]) + r * 0.8)
	add_child(_sparkle)
	_climb_box()


func _climb_box() -> void:
	var cb: Dictionary = D["climbBox"]
	var cx: float = cb["hx"]
	var cz: float = cb["hz"]
	var ch: float = cb["h"]
	crate_box = _group(Vector3(cb["x"], 0, cb["z"]))
	crate_box.name = "ClimbBox"
	var plank: StandardMaterial3D = Shapes.mat("#b48c69")
	var band: StandardMaterial3D = Shapes.mat("#7a5638")
	_b(cx * 2 - 0.02, ch - 0.02, cz * 2 - 0.02, plank, 0, ch / 2, 0, crate_box)
	for y: float in [ch * 0.36, ch * 0.68]:
		_b(cx * 2, 0.02, cz * 2, band, 0, y, 0, crate_box)
	for y: float in [0.08, ch - 0.08]:
		for s: float in [-1.0, 1.0]:
			_b(cx * 2 + 0.02, 0.08, 0.05, band, 0, y, s * cz, crate_box)
			_b(0.05, 0.08, cz * 2 + 0.02, band, s * cx, y, 0, crate_box)
	for dz: float in [-1.0, 1.0]:
		for dx: float in [-1.0, 0.0, 1.0]:
			_b(0.06, ch - 0.1, 0.03, band, dx * (cx - 0.05), ch / 2, dz * (cz + 0.01), crate_box)
		for sx: float in [-1.0, 1.0]:
			_b(Vector2(cx, ch - 0.16).length() - 0.06, 0.05, 0.025, band, sx * cx / 2, ch / 2, dz * (cz + 0.012), crate_box, Vector3(0, 0, sx * atan2(ch - 0.16, cx)))
	for dx: float in [-1.0, 1.0]:
		_b(0.02, 0.07, 0.26, Shapes.mat("#4a3324"), dx * (cx + 0.002), ch * 0.72, 0, crate_box)
	_b(cx * 2 + 0.04, 0.05, cz * 2 + 0.04, _snow, 0, ch + 0.01, 0, crate_box)
	# 눈 위 끌린 자국(밀 수 있다는 힌트): 처음 자리 + 밀고 간 길
	var start: MeshInstance3D = _scuff()
	start.scale = Vector3(cx * 2 + 0.22, 1, cz * 2 + 1.3)
	start.position = Vector3(cb["x"], 0.008, cb["z"])
	_trail = _scuff()
	_trail.visible = false


func _scuff() -> MeshInstance3D:
	if _scuff_mat == null:
		var img: Image = Shapes.image(64, 128, Color(0, 0, 0, 0))
		var rnd: Shapes.Rng = Shapes.Rng.new(7)
		for x: int in 64:
			var edge: bool = x in [5, 6, 7, 56, 57, 58]
			var a: float = 0.55 if edge else (0.15 + rnd.next() * 0.25)
			var col: Color = Color("#8296b4") if edge else Color("#93a5c0")
			for y: int in 128:
				var f: float = clampf(minf(y, 127 - y) / 24.0, 0.0, 1.0) * clampf(minf(x, 63 - x) / 4.0, 0.0, 1.0)
				img.set_pixel(x, y, Color(col, a * f))
		_scuff_mat = Shapes.tex_mat(Shapes.texture(img), 0.95)
		_scuff_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_scuff_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		_scuff_mat.render_priority = 2
	var p: PlaneMesh = PlaneMesh.new()
	p.size = Vector2.ONE
	var m: MeshInstance3D = Shapes.put(self, p, _scuff_mat)
	m.set_meta("flat", true)
	return m


func _place_trail(bx: float, bz: float) -> void:
	var cb: Dictionary = D["climbBox"]
	var dx: float = bx - float(cb["x"])
	var dz: float = bz - float(cb["z"])
	var ln: float = Vector2(dx, dz).length()
	_trail.visible = ln > 0.3
	if not _trail.visible:
		return
	var half: float = float(cb["hx"]) if absf(dz) >= absf(dx) else float(cb["hz"])
	_trail.basis = Basis(Vector3.UP, atan2(dx, dz)) * Basis.from_scale(Vector3(half * 2.0 + 0.16, 1, ln + 0.4))
	_trail.position = Vector3(float(cb["x"]) + dx / 2, 0.01, float(cb["z"]) + dz / 2)


# ───────────── 뒷마당 ─────────────

func _yard() -> void:
	var w: Dictionary = D["woodpile"]
	var wx: float = w["x"]
	var wz: float = w["z"]
	var ww: float = w["w"]
	var wd: float = w["d"]
	var logs: Array = []
	for row: int in 3:
		var lx: float = wx - ww / 2 + 0.16 + (row % 2) * 0.15
		while lx < wx + ww / 2 - 0.12:
			logs.append(Vector3(lx, 0.15 + row * 0.27, wz + sin(lx * 3.0) * 0.04))
			lx += 0.3
	for spec: Array in [[Shapes.cyl(0.15, 0.15, wd, 9), Shapes.mat("#8b5e3c")], [Shapes.cyl(0.125, 0.125, wd + 0.012, 9), Shapes.mat("#d9b48a")]]:
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = spec[0]
		mm.instance_count = logs.size()
		for i: int in logs.size():
			mm.set_instance_transform(i, Transform3D(Basis(Vector3.RIGHT, PI / 2), logs[i]))
		var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		mi.multimesh = mm
		mi.material_override = spec[1]
		add_child(mi)
	_b(ww + 0.1, 0.1, wd + 0.1, _snow, wx, 0.86, wz)
	for sx: float in [wx - ww / 2 - 0.05, wx + ww / 2 + 0.05]:
		_b(0.1, 0.9, wd + 0.1, _timber, sx, 0.45, wz)
	for p: Dictionary in D["pots"]:
		_pot_at(p, "#b8643f", _group(Vector3(p["x"], 0, p["z"])))
	# 빨래 건조대
	var dr: Dictionary = D["dryingRack"]
	var dx0: float = dr["x"]
	var dz0: float = dr["z"]
	var dw: float = dr["w"]
	var enamel: StandardMaterial3D = Shapes.mat("#53776e")
	for side: float in [-1.0, 0.0, 1.0]:
		var ex: float = dx0 + side * (dw / 2 - 0.09)
		_b(0.12, 1.43, 0.12, enamel, ex, 0.75, dz0)
		_b(0.19, 0.13, dr["d"], enamel, ex, 0.1, dz0)
	_b(dw, 0.08, 0.09, enamel, dx0, 1.45, dz0)
	var peg: StandardMaterial3D = Shapes.mat("#b48c69")
	var dyes: Array = ["#ae8575", "#818fa4", "#b9b59d"]
	for n: int in 7:
		var cx: float = dx0 + (n - 3) * 0.95
		var cloth: StandardMaterial3D = Shapes.mat(dyes[n % 3])
		# 주름진 천: 폭을 여섯 조각으로 나눠 앞뒤로 번갈아 기울인다
		for k: int in 6:
			_b(0.135, 0.85 + 0.11 * (n % 2), 0.014, cloth, cx + (k - 2.5) * 0.13, 1.06, dz0 + 0.06, null, Vector3(0, 0.35 if k % 2 else -0.35, 0))
		for off: float in [-0.28, 0.28]:
			_b(0.046, 0.14, 0.09, peg, cx + off, 1.45, dz0 + 0.06)
	# 양옆 울타리와 눈둑
	var ez: float = D["corridor"]["entryZ"]
	for fx: float in [-6.45, 6.45]:
		for y: float in [0.48, 0.9]:
			_b(0.12, 0.15, FENCE_Z - ez, _timber, fx, y, (FENCE_Z + ez) / 2)
		var z: float = ez
		while z <= FENCE_Z:
			_b(0.23, 1.35, 0.23, _timber, fx, 0.67, z)
			_b(0.3, 0.09, 0.3, _snow, fx, 1.37, z)
			z += 1.25
		add_child(PlazaDressing.berm([{"x": fx * 1.07, "z": ez + 0.5}, {"x": fx * 1.07, "z": FENCE_Z - 0.3}], 2.2, 0.42, 6.0 if fx > 0 else 9.0))


func _corridor() -> void:
	var c: Dictionary = D["corridor"]
	var wall: StandardMaterial3D = _fm("shed", "#8f6a52")
	var roof: StandardMaterial3D = _fm("shed", "#5d4a44")
	var top: StandardMaterial3D = _fm("shed", "#e5edf7")
	var x0: float = -6.0
	var x1: float = c["vx0"]
	var z0: float = c["hz1"]
	var z1: float = c["entryZ"]
	var cx: float = (x0 + x1) / 2
	var cz: float = (z0 + z1) / 2
	_b(x1 - x0, 2.1, z1 - z0, wall, cx, 1.05, cz)
	var x: float = x0 + 0.4
	while x < x1:
		_b(0.04, 2.0, 0.03, roof, x, 1.0, z1 + 0.01)
		x += 0.42
	_b(x1 - x0 + 0.3, 0.16, z1 - z0 + 0.3, roof, cx, 2.18, cz)
	_b(x1 - x0 + 0.2, 0.14, z1 - z0 + 0.2, top, cx, 2.31, cz)
	_b(1.0, 1.4, 0.05, roof, cx + 1.5, 0.75, z1 + 0.03)
	# 가로 통로 끝 창고
	var h0: float = c["hz0"]
	var h1: float = c["hz1"]
	_b(4.8, 2.4, h1 - h0, _plaster, -3.6, 1.2, (h0 + h1) / 2)
	_b(5.0, 0.14, h1 - h0 + 0.2, _snow, -3.6, 2.45, (h0 + h1) / 2)
	var vx1: float = c["vx1"]
	var low: MeshInstance3D = Chapter1Place.stone_wall(z1 - h0, 0.85, 0.5, 41)
	low.position = Vector3(vx1 + 0.25, 0, (h0 + z1) / 2)
	low.rotation.y = PI / 2
	add_child(low)
	add_child(PlazaDressing.berm([{"x": vx1 + 1.1, "z": h0 + 0.4}, {"x": vx1 + 1.2, "z": z1 - 0.3}], 1.5, 0.5, 43.0))


# ───────────── 작업실 ─────────────

func _workshop_shell() -> void:
	var floor_m: Array = []
	for col: String in ["#ab7955", "#b4845e", "#bc8b66", "#a87450"]:
		floor_m.append(Shapes.mat(col))
	_b(12, 0.12, 10, _timber, 0, -0.059, -7)
	for row: int in 19:
		var z: float = -11.737 + row * (10.0 / 19.0)
		var joints: Array = [-6.0, -2.1, 1.95, 6.0]
		if row % 2:
			joints = [-6.0, -4.0, -0.15, 3.7, 6.0]
		for i: int in range(1, joints.size()):
			var a: float = joints[i - 1]
			var b: float = joints[i]
			_b(b - a - 0.016, 0.025, 0.51, floor_m[(row + i) % 4], (a + b) / 2, 0, z)
	var siding: StandardMaterial3D = Shapes.mat("#a47b68")
	var fp: StandardMaterial3D = _fm("wall", "#bf9276")
	var fs: StandardMaterial3D = _fm("wall", "#a47b68")
	var ft: StandardMaterial3D = _fm("wall", "#67463b")
	var fg: StandardMaterial3D = _fm("wall", "#ffd399", "#ffad64", 0.7)
	for side: float in [-1.0, 1.0]:
		var x: float = side * 3.475
		_b(5.05, 3.45, 0.3, fp, x, 1.725, 2)
		_b(5.05, 0.38, 0.37, fs, x, 0.19, 2)
		_b(5.05, 0.13, 0.39, ft, x, 3.39, 2)
		_b(0.18, 3.45, 0.38, ft, side * 5.9, 1.725, 2)
		var wx: float = side * 3.25
		_b(1.62, 1.43, 0.08, ft, wx, 2.07, 2.18)
		_b(1.39, 1.2, 0.06, fg, wx, 2.07, 2.23)
		_b(0.065, 1.2, 0.075, ft, wx, 2.07, 2.25)
		_b(1.42, 0.07, 0.075, ft, wx, 2.08, 2.25)
		_b(1.77, 0.12, 0.24, fs, wx, 1.33, 2.22)
		_b(4.7, 0.42, 4, siding, side * 3.65, 0.21, 0)
		_b(4.7, 3.03, 4, fp, side * 3.65, 1.935, 0)
		_b(4.62, 0.036, 3.94, floor_m[1], side * 3.65, 0.43, 0)
	_b(0.22, 2.75, 10, siding, -5.89, 1.375, -7)
	_b(0.22, 0.6, 10, siding, 5.89, 0.3, -7)
	_b(0.22, 2.15, 10, fp, 5.89, 1.675, -7)
	_b(12, 2.75, 0.24, _plaster, 0, 1.375, -11.88)
	_b(12, 0.22, 0.29, _timber, 0, 0.13, -11.83)
	_b(12.05, 0.1, 0.29, _timber, 0, 2.76, -11.86)
	var pane: StandardMaterial3D = Shapes.mat("#546881", 0.85, 0.0, "#1d3152", 0.5)
	for px: float in [-2.6, 2.6]:
		_b(1.68, 1.19, 0.1, _timber, px, 1.95, -11.72)
		_b(1.48, 0.99, 0.12, pane, px, 1.95, -11.66)
		_b(0.051, 1.01, 0.13, _timber, px, 1.95, -11.62)
		_b(1.5, 0.056, 0.13, _timber, px, 1.94, -11.62)
		_b(1.78, 0.09, 0.22, _timber, px, 1.38, -11.63)
	var dr: Dictionary = D["door"]
	var pw: float = dr["halfGap"]
	var dz: float = dr["z"]
	_b(pw * 2, 1.1, 0.31, fp, 0, 2.9, 2)
	# 늘 열린 덧문 두 짝
	var frame: StandardMaterial3D = Shapes.mat("#4a3324")
	for side: float in [-1.0, 1.0]:
		var hinge: Node3D = _group(Vector3(side * pw, 0, dz))
		_b(pw - 0.03, 2.1, 0.11, Shapes.mat("#648159"), -side * pw / 2, 1.05, 0, hinge)
		for y: float in [0.46, 1.65]:
			_b(pw - 0.065, 0.115, 0.15, Shapes.mat("#4f6b45"), -side * pw / 2, y, 0, hinge)
		hinge.rotation.y = 1.58 if side < 0 else 1.52
		_b(0.12, 2.4, 0.4, frame, side * (pw + 0.06), 1.2, dz)
	_b(pw * 2 + 0.26, 0.15, 0.4, frame, 0, 2.35, dz)
	# 문 위 등
	_b(0.55, 0.12, 0.62, ft, 0, 3.12, 2.47)
	_b(0.29, 0.29, 0.29, fg, 0, 2.93, 2.59)
	var entry: OmniLight3D = OmniLight3D.new()
	entry.light_color = Color("#ffd097")
	entry.light_energy = 1.2
	entry.omni_range = 7.0
	entry.position = Vector3(0, 2.5, 3.2)
	add_child(entry)
	var spill: MeshInstance3D = PropKit.warm_pool(2.4)
	spill.position = Vector3(0, 0.023, 3.02)
	add_child(spill)
	# 지붕
	_roof = _group()
	_roof.name = "Roof"
	var rm: StandardMaterial3D = _fm("roof", "#694841")
	var rs: StandardMaterial3D = _fm("roof", "#dce5f0")
	var run: float = 6.35
	var rise: float = 2.07
	for side: float in [-1.0, 1.0]:
		var slope: float = -side * atan2(rise, run)
		_b(Vector2(run, rise).length(), 0.27, 14.85, rm, side * run / 2, 3.49 + rise / 2, -4.91, _roof, Vector3(0, 0, slope))
		for k: int in 7:
			var width: float = 5.05 + 0.56 * sin(k * 2.17 + side)
			_b(width, 0.17, 2.28, rs, side * width * 0.47, 5.71 - width * 0.153, -11.5 + k * 2.06, _roof, Vector3(0, 0, slope))
	var gable: PackedVector2Array = PackedVector2Array([Vector2(-6.05, 3.42), Vector2(6.05, 3.42), Vector2(0, 5.52)])
	Shapes.put(_roof, Shapes.extrude(gable, 0.18), rm, Vector3(0, 0, 2.04))


func _pile(x: float, y: float, z: float, count: int, seed_v: int) -> void:
	var cols: Array = ["#935359", "#d9b283", "#6a7f96", "#899381", "#b58c78"]
	for i: int in count:
		_b(0.68 - i * 0.042, 0.088, 0.45 - i * 0.024, Shapes.mat(cols[(seed_v + i) % 5]), x + sin(float(i + seed_v)) * 0.037, y + i * 0.079 + 0.041, z, null, Vector3(0, sin(float(i * 2 + seed_v)) * 0.15, 0))


func _furniture() -> void:
	var varnish: StandardMaterial3D = Shapes.mat("#bd8658", 0.65)
	var drawer: StandardMaterial3D = Shapes.mat("#9a684c")
	var cleat: StandardMaterial3D = Shapes.mat("#d4a674")
	var pad: StandardMaterial3D = Shapes.mat("#355558")
	_guide = Shapes.mat("#547972")
	# 작업대 + 재봉틀 상자 받침 둘
	var b: Dictionary = D["bench"]
	var bw: float = b["w"]
	var bd: float = b["d"]
	var g: Node3D = _group(Vector3(b["x"], 0, b["z"]))
	g.name = "Bench"
	_b(bw, 0.1, bd, varnish, 0, 0.72, 0, g)
	_b(bw - 0.14, 0.22, bd - 0.16, _timber, 0, 0.57, 0, g)
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			_b(0.12, 0.64, 0.12, _timber, sx * (bw / 2 - 0.11), 0.32, sz * (bd / 2 - 0.11), g, Vector3(0, 0, sx * 0.045))
		_b(0.54, 0.15, 0.065, drawer, sx * 0.31, 0.58, bd / 2 - 0.044, g)
		Shapes.put(g, Shapes.torus_xy(0.046, 0.009, 12), _brass, Vector3(sx * 0.31, 0.568, bd / 2))
	_b(bw - 0.18, 0.095, 0.11, _timber, 0, 0.22, -0.29, g)
	for x: float in [-0.51, 0.51]:
		_b(0.24, 0.067, 0.92, cleat, x, 0.803, 0, g)
		_b(0.21, 0.016, 0.75, pad, x, 0.844, 0, g)
		for z: float in [-0.424, 0.424]:
			_b(0.26, 0.048, 0.082, _guide, x, 0.847, z, g)
	# 옷걸이(빨간 코트는 소녀가 입고 있다): 차례를 기다리는 바지·점퍼만
	var rack: Node3D = _group(Vector3(D["coat"]["x"], 0, D["coat"]["z"]))
	rack.name = "CoatRack"
	var pole: StandardMaterial3D = Shapes.mat("#3b3f4a")
	for x: float in [-0.7, 0.7]:
		_cyl(0.04, 0.04, 1.9, pole, Vector3(x, 0.95, 0), Vector3.ZERO, rack)
	_cyl(0.03, 0.03, 1.5, pole, Vector3(0, 1.85, 0), Vector3(0, 0, PI / 2), rack)
	for x: float in [-0.4, -0.55]:
		_b(0.15, 0.71, 0.075, Shapes.mat("#3d5a8a"), x, 1.44, 0, rack)
	_b(0.33, 0.62, 0.12, Shapes.mat("#6b8f5e"), 0.42, 1.5, 0, rack)
	_b(0.3, 0.5, 0.1, Shapes.mat("#c9a45e"), 0.02, 1.56, 0, rack)
	# 천장 등
	_warm = OmniLight3D.new()
	_warm.light_color = Color("#ffcf8a")
	_warm.light_energy = 0.0
	_warm.omni_range = 11.0
	_warm.position = Vector3(0, 2.6, -8.0)
	add_child(_warm)
	_lamp = Shapes.mat("#fff1c2", 0.85, 0.0, "#ffd98a", 0.0)
	Shapes.put(self, Shapes.sphere(0.18, 12, 10), _lamp, Vector3(0, 2.6, -8.5))
	_cyl(0.06, 0.39, 0.23, Shapes.mat("#526f69"), Vector3(0, 2.8, -8.5))
	_b(0.09, 0.09, 3.35, _iron, 0, 2.84, -10.17)
	_b(0.27, 0.25, 0.09, _timber, 0, 2.63, -11.71)
	# 실패 선반
	_b(2.34, 0.1, 0.42, _timber, -3.58, 1.62, -11.55)
	for x: float in [-4.48, -2.68]:
		_b(0.11, 0.26, 0.29, _timber, x, 1.47, -11.6)
	var cols: Array = ["#a65456", "#536c82", "#d5ad70", "#719085", "#a79a99"]
	for i: int in 5:
		var p: Vector3 = Vector3(-4.51 + i * 0.43, 1.8, -11.47)
		_cyl(0.093, 0.093, 0.26, Shapes.mat(cols[i]), p)
		for off: float in [-0.13, 0.13]:
			_cyl(0.112, 0.112, 0.027, _timber, p + Vector3(0, off, 0))
	# 옛 재봉틀
	_b(2, 0.12, 1.2, _timber, -4.4, 0.78, -8.2)
	for x: float in [-5.28, -3.52]:
		_b(0.16, 0.72, 0.94, _timber, x, 0.36, -8.2)
	_machine(_group(Vector3(-4.51, 0.84, -8.26)), _iron)
	# 서랍장과 갠 옷
	_b(1.6, 1.12, 1.6, _timber, 4.4, 0.56, -6.8)
	_b(1.68, 0.09, 1.67, varnish, 4.4, 1.14, -6.8)
	for y: float in [0.28, 0.57, 0.86]:
		_b(1.44, 0.24, 0.072, drawer, 4.4, y, -5.978)
		Shapes.put(self, Shapes.torus_xy(0.067, 0.014, 14), _brass, Vector3(4.4, y, -5.924))
	var linens: Array = ["#b06058", "#607b7d", "#d4b587"]
	for row: int in 3:
		for layer: int in 2:
			_b(1.17 - row * 0.17, 0.072, 0.83 - row * 0.083, Shapes.mat(linens[row]), 4.39 + row * 0.04, 1.22 + (2 * row + layer) * 0.061, -6.8 + layer * 0.04, null, Vector3(0, (row - 1) * 0.095, 0))
	_pile(4.4, 1.54, -6.8, 2, 2)
	# 접수 선반
	for y: float in [0.13, 0.7, 1.28]:
		_b(2.33, 0.105, 0.87, varnish, -4.5, y, -11.35)
	for x: float in [-5.62, -4.5, -3.38]:
		_b(0.11, 1.31, 0.86, _timber, x, 0.67, -11.35)
	for i: int in 2:
		var sx2: float = [-5.06, -3.94][i]
		_pile(sx2, 0.183, -11.28, 3, i)
		_pile(sx2, 0.753, -11.27, 4, i + 2)
		_pile(sx2, 1.333, -11.3, 2 + i, i + 1)
	# 다림질대 · 바구니 · 깔개
	_b(2.15, 0.14, 0.81, Shapes.mat("#648b85"), 4.5, 1.09, -11.17)
	for side: float in [-1.0, 1.0]:
		_b(0.11, 1.25, 0.13, _iron, 4.5, 0.53, -11.17 + side * 0.25, null, Vector3(0, 0, side * 0.52))
	_pile(4.89, 1.16, -11.12, 2, 3)
	_b(0.46, 0.055, 0.26, _iron, 3.87, 1.19, -11.16)
	_b(0.38, 0.12, 0.24, Shapes.mat("#7b9b9d"), 3.87, 1.25, -11.16)
	_b(0.22, 0.07, 0.08, _iron, 3.87, 1.36, -11.16)
	_cyl(0.37, 0.28, 0.54, Shapes.mat("#a27c55"), Vector3(-5.42, 0.29, -4.45))
	_pile(-5.42, 0.49, -4.45, 2, 0)
	_b(5.25, 0.02, 3.9, Shapes.mat("#834d44"), 0, 0.024, -7.6)
	for x: float in [-2.44, 2.44]:
		_b(0.065, 0.006, 3.75, cleat, x, 0.037, -7.6)
	for z: float in [-9.4, -5.8]:
		_b(5, 0.006, 0.065, cleat, 0, 0.037, z)
	# 끝 장면: 상자에서 꺼낸 새 재봉틀(작업대 위, 빨간 소매가 물려 있다)
	new_machine = _group(Vector3(-0.15, 0.86, -8.95))
	new_machine.scale = Vector3.ONE * 0.72
	_machine(new_machine, Shapes.mat("#3f8f8a", 0.4))
	_b(0.5, 0.03, 0.34, Shapes.mat("#d0282e"), 0.42, 0.17, -0.12, new_machine, Vector3(0, 0.2, 0))
	new_machine.visible = false
	# 걸상
	_stool = _group()
	_cyl(0.24, 0.22, 0.08, varnish, Vector3(0, 0.5, 0), Vector3.ZERO, _stool)
	for k: int in 3:
		var a: float = k * TAU / 3.0
		_b(0.06, 0.48, 0.06, _timber, cos(a) * 0.16, 0.24, sin(a) * 0.16, _stool)
	_people()


## 재봉틀 몸통(원점 = 탁자 위)
func _machine(g: Node3D, body: StandardMaterial3D) -> void:
	_b(1.28, 0.14, 0.55, body, 0, 0.07, 0, g)
	_b(0.31, 0.66, 0.37, body, -0.43, 0.36, 0, g)
	_b(1.03, 0.25, 0.36, body, -0.06, 0.68, 0, g)
	_b(0.23, 0.31, 0.3, body, 0.36, 0.54, 0, g)
	Shapes.put(g, Shapes.torus_xy(0.18, 0.038, 18), _brass, Vector3(-0.605, 0.58, 0), Vector3(0, PI / 2, 0))
	for i: int in 3:
		_b(0.045, 0.31, 0.026, body, -0.605, 0.58, 0, g, Vector3(i * PI / 3, 0, 0))
	_b(0.018, 0.23, 0.018, _brass, 0.36, 0.3, 0, g)
	_b(0.13, 0.023, 0.19, _brass, 0.36, 0.178, 0, g)
	_cyl(0.064, 0.064, 0.16, Shapes.mat("#a6534a"), Vector3(-0.31, 0.88, 0), Vector3.ZERO, g)


func _people() -> void:
	seamstress = (load("res://scenes/characters/seamstress.tscn") as PackedScene).instantiate() as PersonView
	girl = (load("res://scenes/characters/coat_girl.tscn") as PackedScene).instantiate() as PersonView
	for p: PersonView in [seamstress, girl]:
		p.scale = Vector3.ONE * PEOPLE_SCALE
		add_child(p)
	# 손질 중인 빨간 소매(재봉사 두 손 사이)
	_sleeve = _group()
	_cyl(0.1, 0.13, 0.42, Shapes.mat("#c9282e"), Vector3.ZERO, Vector3(0, 0, PI / 2), _sleeve)
	_cyl(0.135, 0.135, 0.05, Shapes.mat("#ae3136"), Vector3(0.2, 0, 0), Vector3(0, 0, PI / 2), _sleeve)
	set_stage(false)


## 끝 장면 무대: 재봉사가 새 재봉틀 앞에 앉고 소녀가 곁에 선다
func set_stage(on: bool) -> void:
	seamstress.position = STAGE_SEAMSTRESS if on else SEAMSTRESS_AT
	seamstress.rotation.y = 0.0 if on else 0.6
	girl.position = STAGE_GIRL if on else GIRL_AT
	girl.rotation.y = 0.25 if on else 0.35
	_stool.position = seamstress.position + Vector3(sin(seamstress.rotation.y), 0, cos(seamstress.rotation.y)) * -0.1
	new_machine.visible = on
	_sleeve.visible = not on


# ───────────── 화면마다 ─────────────

## s: {reveal, see_through, bench_ready, gate_open, box, key_found, unlock, gate_fade, shed_fade, t}
func update(dt: float, s: Dictionary) -> void:
	var t: float = s["t"]
	var l: Dictionary = D["lock"]
	var gap: float = D["fence"]["halfGap"]
	var u: float = 1.0 if s["gate_open"] and float(s["unlock"]) < 0.0 else float(s["unlock"])
	# 열쇠를 꽂아 돌리면 → 고리가 튀어 오르고 자물쇠가 떨어진 뒤 → 빗장이 빠지고 → 안쪽으로 열린다
	_key_in_lock.visible = u >= 0.28
	_key_in_lock.position = Vector3(0, -0.01, -0.07 - 0.08 * (1.0 - smoothstep(0.28, 0.36, u)))
	_key_in_lock.basis = Basis.from_euler(Vector3(PI / 2, (PI / 2) * smoothstep(0.38, 0.52, u), 0), EULER_ORDER_XYZ) * Basis.from_scale(Vector3.ONE * 1.4)
	_shackle.position.y = 0.065 + 0.05 * smoothstep(0.54, 0.6, u)
	var fall: float = clampf((u - 0.6) / 0.14, 0.0, 1.0)
	var ly: float = l["y"]
	_padlock.position = Vector3(float(l["x"]) - 0.12 * fall, ly + (0.06 - ly) * fall * fall + 0.08 * sin(PI * fall) * (1.0 - fall), float(l["z"]) - 0.18 * fall)
	_padlock.rotation = Vector3(-1.3 * fall, 0, 0.9 * fall)
	_bolt.position.x = -gap * 2.0 + 0.05 + 0.25 * smoothstep(0.6, 0.68, u)
	gate.rotation.y += ((-1.55 if s["gate_open"] and u >= 0.66 else 0.0) - gate.rotation.y) * (1.0 - exp(-dt * 5.0))
	_fade_to("fence", 0.25 if s["gate_fade"] else 1.0, dt)
	_fade_to("shed", 0.22 if s["shed_fade"] else 1.0, dt)
	# 열쇠 화분
	var kp: Dictionary = D["keyPot"]
	_pot_tilt += ((1.0 if s["key_found"] else 0.0) - _pot_tilt) * (1.0 - exp(-dt * 8.0))
	_pot.rotation.z = 0.28 * _pot_tilt
	_pot.position.x = float(kp["x"]) + 0.08 * _pot_tilt
	_key_peek.visible = not s["key_found"]
	_sparkle.visible = not s["key_found"]
	_sparkle.scale = Vector3.ONE * (0.5 + 0.14 * sin(t * 5.0))
	var box: Dictionary = s["box"]
	crate_box.position = Vector3(box["x"], 0, box["z"])
	_place_trail(box["x"], box["z"])
	# 앞벽·지붕·불빛
	var open: bool = s["reveal"] == "open"
	var ra: float = _fade_to("roof", 0.0 if open else (0.14 if s["see_through"] else 1.0), dt, 4.0)
	_roof.visible = ra > 0.02
	_fade_to("wall", 0.0 if open else (0.17 if s["see_through"] else 1.0), dt)
	_warm_k += ((0.0 if s["reveal"] == "hidden" else 1.0) - _warm_k) * (1.0 - exp(-dt * 4.0))
	_warm.light_energy = 1.7 * _warm_k
	_lamp.emission_energy_multiplier = 1.3 * _warm_k
	_guide.albedo_color = Color("#9ce0ae") if s["bench_ready"] else Color("#547972")
	seamstress.pose({"clip": seamstress_clip}, t)
	girl.pose({"clip": girl_clip}, t)
	if _sleeve.visible:
		_sleeve.position = (seamstress.hand("L") + seamstress.hand("R")) / 2.0
		_sleeve.rotation.y = seamstress.rotation.y
