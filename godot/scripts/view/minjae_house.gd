# 3장 민재네 집(웹판 src/scene/minjaeHouse.ts): 겨자색 판자벽, 초록 슬레이트 지붕(지붕창·굴뚝·고드름·전구줄),
# 앞 전체 폭 나무 베란다, 빨간 현관문(열린다), 돌출 창, 덧문 달린 거실 창. 현관 복도와 거실은 안이 들여다보인다.
# 집 기준 좌표: x = 길 오른쪽(t), +z = 집 앞(사진기 쪽). 같은 재질 상자는 MultiMesh 하나로 그린다.
class_name MinjaeHouse
extends Node3D

const WALL_H: float = 6.6

var hw: float
var hd: float
var door_x: float
var _hinge: Node3D
var _mats: Dictionary = {}
var _batch: Dictionary = {}
var _bulbs: Array[StandardMaterial3D] = []
var _bulb_base: Array[Color] = []


func _init() -> void:
	name = "MinjaeHouse"
	var half: Dictionary = GameData.get_value("data_chapter1", "HOUSE_HALF")
	hw = half["w"]
	hd = half["d"]
	var mh: Dictionary = GameData.get_value("data_chapter3", "MINJAE_HOUSE")
	door_x = GameData.num("data_chapter3", "MINJAE_DOOR_T") - float(mh["t"])
	_shell()
	_roof()
	_door()
	_hall()
	_bay_window()
	_living_room()
	_porch()
	var sh: MeshInstance3D = PlazaDressing.contact_shadow(2 * hw + 2.0, 2 * hd + 4.5, 0.3)
	sh.position.z = 1.35
	add_child(sh)
	_flush()
	Shapes.cast_shadows(self)


# ───────────── 도구 ─────────────

## 재질(색·빛 같은 것은 한 번만 만든다). glow > 0이면 그 색으로 은은히 빛난다(불 켜진 방 안)
func _m(color: String, glow: float = 0.0, rough: float = 0.85) -> StandardMaterial3D:
	var key: String = "%s|%s|%s" % [color, glow, rough]
	if not _mats.has(key):
		_mats[key] = Shapes.mat(color, rough, 0.0, color if glow > 0.0 else "", glow)
	return _mats[key]


func _b(w: float, h: float, d: float, x: float, y: float, z: float, m: Material, euler: Vector3 = Vector3.ZERO) -> void:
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


func _quad(w: float, h: float, m: Material, pos: Vector3, euler: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(w, h)
	var mi: MeshInstance3D = Shapes.put(self, q, m, pos, euler)
	mi.set_meta("flat", true)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


func _picture(img: Image, glow: float) -> StandardMaterial3D:
	var t: ImageTexture = Shapes.texture(img)
	var m: StandardMaterial3D = Shapes.tex_mat(t, 0.95)
	m.emission_enabled = true
	m.emission = Color.BLACK
	m.emission_texture = t
	m.emission_energy_multiplier = glow
	return m


## 주름진 천(커튼)
func _curtain(w: float, h: float, color: String, glow_k: float, pos: Vector3, yaw: float = 0.0) -> void:
	var n: int = maxi(8, int(w * 24))
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in n:
		var xs: Array[float] = [(float(i) / n - 0.5) * w, (float(i + 1) / n - 0.5) * w]
		var zs: Array[float] = []
		for x: float in xs:
			zs.append(0.05 * sin(x / 0.2 * PI))
		var tl: Vector3 = Vector3(xs[0], h / 2, zs[0])
		var tr: Vector3 = Vector3(xs[1], h / 2, zs[1])
		var bl: Vector3 = Vector3(xs[0], -h / 2, zs[0])
		var br: Vector3 = Vector3(xs[1], -h / 2, zs[1])
		for v: Vector3 in [tl, tr, bl, tr, br, bl]:
			st.add_vertex(v)
	st.generate_normals()
	var m: StandardMaterial3D = Shapes.mat(color, 0.9, 0.0, "#ff9a50", glow_k)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	Shapes.put(self, st.commit(), m, pos, Vector3(0, yaw, 0))


## 격자 점(가로 nx+1 × 세로 nz+1) → 매끈한 면. flip이면 앞뒤를 뒤집는다
static func _sheet(verts: Array[Vector3], nx: int, nz: int, flip: bool) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i: int in nx:
		for j: int in nz:
			var a: int = i * (nz + 1) + j
			var b: int = a + nz + 1
			var order: Array = [a, a + 1, b, b, a + 1, b + 1] if flip else [a, b, a + 1, b, b + 1, a + 1]
			for k: int in order:
				st.add_vertex(verts[k])
	st.generate_normals()
	return st.commit()


## 벽·울타리 밑에 바람에 몰려 쌓인 눈(웹판 snowDrift): x = 길이(가운데 0), +z = 벽에서 멀어지는 쪽
static func snow_drift(length: float, height: float, reach: float, seed_v: float = 0.0) -> MeshInstance3D:
	var nx: int = maxi(8, roundi(length * 3))
	var nz: int = 9
	var verts: Array[Vector3] = []
	for i: int in nx + 1:
		var u: float = float(i) / nx
		var x: float = (u - 0.5) * length
		var e: float = minf(1.0, minf(u, 1.0 - u) / minf(0.5, 0.9 / length + 0.06))
		var taper: float = e * e * (3.0 - 2.0 * e)
		var hh: float = height * taper * (0.78 + 0.16 * sin(x * 1.1 + seed_v) + 0.08 * sin(x * 2.9 + seed_v * 1.7))
		var rr: float = reach * (0.75 + 0.18 * sin(x * 0.7 + seed_v * 2.3) + 0.07 * cos(x * 2.2 + seed_v)) * (0.35 + 0.65 * taper)
		for j: int in nz + 1:
			var v: float = float(j) / nz
			var y: float = hh * pow(1.0 - v, 1.8) * (1.0 + 0.05 * sin(v * 9.0 + x * 3.0 + seed_v))
			verts.append(Vector3(x, maxf(0.004, y), -0.06 + v * (rr + 0.06)))
	var m: StandardMaterial3D = Shapes.mat("#f4f7fc", 1.0)
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return RigProps.part(_sheet(verts, nx, nz, false), m)


func _drift(len_v: float, h: float, reach: float, seed_v: float, pos: Vector3, yaw: float) -> void:
	var d: MeshInstance3D = snow_drift(len_v, h, reach, seed_v)
	d.position = pos
	d.rotation.y = yaw
	add_child(d)


# ───────────── 벽 ─────────────

func _p() -> Dictionary:
	return GameData.get_value("data_chapter3", "MINJAE_PORCH")


func _door_h() -> float:
	return float(GameData.get_value("data_townScale", "TOWN")["doorOpening"])


const DOOR_W: float = 2.2
const WIN: Dictionary = {"x": 4.25, "w": 1.45, "y0": 1.8, "h": 2.45}


func _shell() -> void:
	var ph: float = _p()["h"]
	var siding: Material = _m("#e2b04f")
	var lap: Material = _m("#c79440")
	var trim: Material = _m("#f3eee2")
	var brick: Material = _m("#9b4a3a", 0.0, 0.95)
	var t: float = 0.3
	var fz: float = hd - t / 2
	var dl: float = door_x - DOOR_W / 2
	var dr: float = door_x + DOOR_W / 2
	var dt: float = ph + _door_h()
	var wx0: float = float(WIN["x"]) - float(WIN["w"]) / 2
	var wx1: float = wx0 + float(WIN["w"])
	var wy0: float = WIN["y0"]
	var wy1: float = wy0 + float(WIN["h"])
	# 앞면은 현관과 거실 창 자리를 실제로 비우고 쌓는다
	_b(dl + hw, WALL_H, t, (dl - hw) / 2, WALL_H / 2, fz, siding)
	_b(wx0 - dr, WALL_H, t, (dr + wx0) / 2, WALL_H / 2, fz, siding)
	_b(hw - wx1, WALL_H, t, (wx1 + hw) / 2, WALL_H / 2, fz, siding)
	_b(WIN["w"], wy0, t, WIN["x"], wy0 / 2, fz, siding)
	_b(WIN["w"], WALL_H - wy1, t, WIN["x"], (wy1 + WALL_H) / 2, fz, siding)
	_b(DOOR_W, WALL_H - dt, t, door_x, (dt + WALL_H) / 2, fz, siding)
	_b(DOOR_W, ph, t, door_x, ph / 2, fz, siding)
	_b(2 * hw, WALL_H, t, 0, WALL_H / 2, -hd + t / 2, siding)
	for side: float in [-1.0, 1.0]:
		_b(t, WALL_H, 2 * hd, side * (hw - t / 2), WALL_H / 2, 0, siding)
	# 가로 비늘판
	var y: float = 0.95
	while y < WALL_H - 0.1:
		var holes: Array = []
		if y < dt + 0.05:
			holes.append([dl - 0.12, dr + 0.12])
		if y > wy0 - 0.25 and y < wy1 + 0.25:
			holes.append([wx0 - 0.62, wx1 + 0.62])
		holes.append([hw, hw])
		var x: float = -hw
		for h: Array in holes:
			if float(h[0]) - x > 0.05:
				_b(float(h[0]) - x, 0.07, 0.05, (x + float(h[0])) / 2, y, hd + 0.02, lap)
			x = h[1]
		for side: float in [-1.0, 1.0]:
			_b(0.05, 0.07, 2 * hd, side * (hw + 0.02), y, 0, lap)
		y += 0.42
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			_b(0.34, WALL_H, 0.34, sx * (hw - 0.1), WALL_H / 2, sz * (hd - 0.1), trim)
		_b(0.12, 0.75, 2 * hd + 0.12, sx * (hw + 0.05), 0.375, 0, brick)


# ───────────── 지붕 ─────────────

const RISE: float = 3.3
const OVER: float = 0.75


func _slope_y(z: float) -> float:
	return WALL_H + RISE * (1.0 - absf(z) / hd)


func _roof() -> void:
	var roof: Material = _m("#3e544d")
	var edge: Material = _m("#2f413b")
	var trim: Material = _m("#f3eee2")
	var siding: Material = _m("#e2b04f")
	var snow: Material = _m("#f4f7fc", 0.0, 1.0)
	var alpha: float = atan2(RISE, hd)
	var reach: float = hd + OVER
	var snow2: StandardMaterial3D = Shapes.mat("#f4f7fc", 1.0)
	snow2.cull_mode = BaseMaterial3D.CULL_DISABLED
	for sz: float in [-1.0, 1.0]:
		_b(2 * hw + 1.0, 0.28, reach / cos(alpha), 0, _slope_y(reach / 2) + 0.14 * cos(alpha), sz * (reach / 2 + 0.14 * sin(alpha)), roof, Vector3(sz * alpha, 0, 0))
		for k: int in 5:
			var z: float = reach - 0.25 - k * 0.42
			_b(2 * hw + 1.0 - (k % 2) * 0.2, 0.06, 0.4, 0, _slope_y(z) + 0.31, sz * z, edge, Vector3(sz * alpha, 0, 0))
		_b(2 * hw + 1.05, 0.32, 0.1, 0, _slope_y(reach) + 0.02, sz * (reach + 0.07), trim)
		# 지붕 눈: 용마루에서 이어져 처마 앞에서 굴곡지게 멈춘다
		var verts: Array[Vector3] = []
		for i: int in 41:
			var x: float = (i / 40.0 - 0.5) * (2 * hw + 0.9)
			for j: int in 15:
				var v: float = j / 14.0
				var e: float = 0.85 + 0.045 * sin(x * 0.8 + sz) + 0.025 * cos(x * 1.7 - sz * 2.0)
				var z: float = v * reach * e
				var th: float = (0.36 + 0.14 * (1.0 - pow(v, 6)) + 0.03 * sin(x * 2.1 + v * 4.0)) * 0.6
				if j == 14:
					th = 0.1
				verts.append(Vector3(x, _slope_y(z) + 0.14 * cos(alpha) + cos(alpha) * th, sz * (z + sin(alpha) * th)))
		Shapes.put(self, _sheet(verts, 40, 14, sz < 0.0), snow2)
	_b(2 * hw + 1.1, 0.24, 0.42, 0, WALL_H + RISE + 0.32, 0, edge)
	_b(2 * hw + 0.9, 0.3, 0.8, 0, WALL_H + RISE + 0.5, 0, snow)
	# 박공벽과 둥근 환기창
	var gable: PackedVector2Array = PackedVector2Array([Vector2(-hd, 0), Vector2(hd, 0), Vector2(0, RISE)])
	for side: float in [-1.0, 1.0]:
		Shapes.put(self, Shapes.extrude(gable, 0.3), siding, Vector3(hw - 0.3 if side > 0 else -hw, WALL_H, 0), Vector3(0, PI / 2, 0))
		Shapes.put(self, Shapes.cyl(0.42, 0.42, 0.04, 20), _m("#4a3a2c"), Vector3(side * hw, WALL_H + RISE * 0.45, 0), Vector3(0, 0, PI / 2))
		Shapes.put(self, Shapes.torus_xy(0.45, 0.07, 20), trim, Vector3(side * (hw + 0.01), WALL_H + RISE * 0.45, 0), Vector3(0, PI / 2, 0))
	# 지붕창
	var dx: float = -2.7
	var zd: float = hd * 0.5
	var ys: float = _slope_y(zd)
	_b(2.3, 2.25, 2.8, dx, ys + 0.875, zd - 1.4, siding)
	_b(1.24, 1.29, 0.08, dx, ys + 0.85, zd + 0.04, trim)
	_quad(1.0, 1.05, PropKit.basic(Color("#f6c27a")), Vector3(dx, ys + 0.85, zd + 0.09))
	_b(0.06, 1.05, 0.04, dx, ys + 0.85, zd + 0.11, trim)
	_b(1.0, 0.06, 0.04, dx, ys + 0.85, zd + 0.11, trim)
	for sx: float in [-1.0, 1.0]:
		var rz: float = -sx * atan2(0.85, 1.35)
		_b(1.7, 0.18, 3.3, dx + sx * 0.68, ys + 2.12, zd - 1.15, roof, Vector3(0, 0, rz))
		_b(1.6, 0.16, 3.2, dx + sx * 0.68, ys + 2.28, zd - 1.15, snow, Vector3(0, 0, rz))
	Shapes.put(self, Shapes.extrude(PackedVector2Array([Vector2(-1.15, 0), Vector2(1.15, 0), Vector2(0, 0.85)]), 0.1), trim, Vector3(dx, ys + 1.7, zd - 0.06))
	# 굴뚝
	var top: float = WALL_H + RISE + 1.5
	_b(1.1, top - WALL_H, 1.1, 3.7, (WALL_H + top) / 2, -1.6, _m("#9b4a3a", 0.0, 0.95))
	_b(1.35, 0.2, 1.35, 3.7, top + 0.1, -1.6, _m("#6e6a66"))
	_b(1.25, 0.22, 1.25, 3.7, top + 0.3, -1.6, snow)
	# 고드름
	var ice: Material = _m("#e4f3ff", 0.0, 0.25)
	var ix: float = -hw - 0.3
	while ix <= hw + 0.3:
		var ln: float = 0.22 + 0.45 * absf(sin(ix * 2.7) * cos(ix * 1.3))
		Shapes.put(self, Shapes.cyl(0.06, 0.0, ln, 6), ice, Vector3(ix, _slope_y(reach) - 0.12 - ln / 2, reach + 0.08))
		ix += 0.38
	# 처마 전구줄
	for c: String in ["#ff4b3e", "#3fd16a", "#ffd23f", "#4aa3ff"]:
		var bm: StandardMaterial3D = (PropKit.basic(Color(c)).duplicate()) as StandardMaterial3D
		_bulbs.append(bm)
		_bulb_base.append(Color(c))
	var pts: PackedVector3Array = PackedVector3Array()
	var x0: float = -hw - 0.4
	var count: int = int((2 * hw + 0.8) / 0.12)
	var bulb: SphereMesh = Shapes.sphere(0.085, 8, 6)
	for i: int in count + 1:
		var f: float = float(i) / count * 7.0
		var p: Vector3 = Vector3(x0 + i * 0.12, _slope_y(reach) - 0.25 - 0.32 * sin(PI * (f - floorf(f))), reach + 0.12)
		pts.append(p)
		if i % 4 == 0:
			Shapes.put(self, bulb, _bulbs[(i / 4) % 4], p + Vector3(0, -0.1, 0), Vector3.ZERO, Vector3(1, 1.35, 1))
	Shapes.put(self, Shapes.tube(pts, 0.018, 4), _m("#2a3a2a"))


# ───────────── 현관 ─────────────

func _door() -> void:
	var ph: float = _p()["h"]
	var dh: float = _door_h()
	var dt: float = ph + dh
	var trim: Material = _m("#f3eee2")
	for sx: float in [-1.0, 1.0]:
		_b(0.22, dh + 0.2, 0.16, door_x + sx * (DOOR_W / 2 + 0.11), ph + dh / 2 + 0.05, hd + 0.06, trim)
	_b(DOOR_W + 0.7, 0.24, 0.2, door_x, dt + 0.12, hd + 0.07, trim)
	_b(DOOR_W + 0.9, 0.12, 0.34, door_x, dt + 0.86, hd + 0.12, trim)
	_quad(DOOR_W - 0.2, 0.48, PropKit.basic(Color("#f6c27a")), Vector3(door_x, dt + 0.5, hd + 0.03))
	for i: int in [1, 2, 3]:
		_b(0.05, 0.48, 0.04, door_x - 1.0 + 0.5 * i, dt + 0.5, hd + 0.05, trim)
	_hinge = Node3D.new()
	_hinge.name = "FrontDoor"
	_hinge.position = Vector3(door_x - DOOR_W / 2, ph, hd - 0.02)
	add_child(_hinge)
	var red: Material = _m("#a8352e", 0.0, 0.6)
	var dark: Material = _m("#8a2a25", 0.0, 0.6)
	Shapes.put(_hinge, Shapes.box(DOOR_W - 0.04, dh - 0.03, 0.11), red, Vector3(DOOR_W / 2, dh / 2, 0))
	for r: Array in [[0.55, 0.85, 1.15], [1.65, 0.85, 1.15], [0.55, 2.35, 1.35], [1.65, 2.35, 1.35]]:
		Shapes.put(_hinge, Shapes.box(0.62, r[2], 0.04), dark, Vector3(r[0], r[1], 0.075))
		Shapes.put(_hinge, Shapes.box(0.48, float(r[2]) - 0.14, 0.03), red, Vector3(r[0], r[1], 0.095))
	var half: PackedVector2Array = PackedVector2Array()
	for i: int in 21:
		half.append(Vector2(cos(PI * i / 20.0), sin(PI * i / 20.0)) * 0.55)
	Shapes.put(_hinge, Shapes.extrude(half, 0.02), PropKit.basic(Color("#f6c27a")), Vector3(DOOR_W / 2, 3.55, 0.07))
	Shapes.put(_hinge, RigProps.torus_arc(0.55, 0.06, 6, 20, PI), trim, Vector3(DOOR_W / 2, 3.55, 0.08))
	Shapes.put(_hinge, Shapes.box(1.22, 0.08, 0.06), trim, Vector3(DOOR_W / 2, 3.55, 0.08))
	Shapes.put(_hinge, Shapes.sphere(0.1, 10, 8), Shapes.mat("#e0b021", 0.4, 0.5), Vector3(DOOR_W - 0.3, float(GameData.get_value("data_townScale", "TOWN")["doorKnob"]), 0.12))
	Shapes.put(_hinge, Shapes.torus_xy(0.4, 0.13, 22), _m("#2f7a3f"), Vector3(DOOR_W / 2, 2.95, 0.16))
	for i: int in 7:
		var a: float = i / 7.0 * TAU
		Shapes.put(_hinge, Shapes.sphere(0.06, 6, 5), _m("#d23a30"), Vector3(DOOR_W / 2 + cos(a) * 0.4, 2.95 + sin(a) * 0.4, 0.27))
	Shapes.put(_hinge, Shapes.cyl(0.0, 0.14, 0.26, 4), _m("#d23a30"), Vector3(DOOR_W / 2, 2.58, 0.22))
	# 문 옆 벽등
	var lx: float = door_x - DOOR_W / 2 - 0.6
	var iron: Material = _m("#2a2a2a")
	_b(0.08, 0.5, 0.25, lx, ph + 3.75, hd + 0.12, iron)
	_b(0.3, 0.44, 0.3, lx, ph + 3.55, hd + 0.33, PropKit.basic(Color("#ffd98a")))
	_b(0.36, 0.07, 0.36, lx, ph + 3.31, hd + 0.33, iron)
	_b(0.42, 0.08, 0.42, lx, ph + 3.8, hd + 0.33, iron)


## 현관 안 복도: 마루·러너·벽·계단·콘솔, 그리고 민재가 그린 강아지 그림(강아지를 바라던 아이)
func _hall() -> void:
	var ph: float = _p()["h"]
	var wid: float = DOOR_W + 1.0
	var dep: float = 3.4
	var zf: float = hd - 0.3
	var zb: float = zf - dep
	var zc: float = zf - dep / 2
	var x0: float = door_x - wid / 2
	var x1: float = door_x + wid / 2
	var ceil_y: float = ph + _door_h() + 0.7
	var paper: Material = _m("#f2dcae", 0.45)
	var dado: Material = _m("#efe8da", 0.4)
	var wood: Material = _m("#7a4a2a", 0.3)
	_b(wid, 0.06, dep, door_x, ph - 0.03, zc, _m("#9c6a40", 0.35))
	_b(wid, ceil_y - ph, 0.1, door_x, (ph + ceil_y) / 2, zb, paper)
	for x: float in [x0, x1]:
		_b(0.1, ceil_y - ph, dep, x, (ph + ceil_y) / 2, zc, paper)
	_b(wid, 0.1, dep, door_x, ceil_y, zc, _m("#f7efe0", 0.5))
	_b(wid - 0.02, 1.35, 0.04, door_x, ph + 0.675, zb + 0.07, dado)
	_b(wid - 0.02, 0.08, 0.08, door_x, ph + 1.38, zb + 0.08, wood)
	_b(0.04, 1.35, dep, x1 - 0.07, ph + 0.675, zc, dado)
	_b(1.0, 0.02, dep - 0.3, door_x + 0.25, ph + 0.01, zc + 0.1, _m("#9a2f2a", 0.35))
	for sx: float in [-1.0, 1.0]:
		_b(0.06, 0.024, dep - 0.3, door_x + 0.25 + sx * 0.38, ph + 0.01, zc + 0.1, _m("#e0b85a", 0.35))
	Shapes.put(self, Shapes.sphere(0.32, 16, 8), PropKit.basic(Color("#fff1c8")), Vector3(door_x, ceil_y, zc))
	# 왼쪽 벽을 따라 올라가는 계단
	var run: float = (dep - 0.5) / 9.0
	var sx0: float = x0 + 0.55
	for i: int in 9:
		var y: float = ph + 0.46 * (i + 1)
		var z: float = zf - 0.4 - run * (i + 0.5)
		_b(1.0, 0.06, run + 0.03, sx0, y, z, _m("#8a5a36", 0.35))
		_b(1.0, y - ph - 0.03, run, sx0, ph + (y - ph) / 2 - 0.03, z, _m("#e6dccb", 0.3))
		_b(0.05, 1.3, 0.05, sx0 + 0.42, y + 0.65, z, _m("#f7f2e8", 0.35))
	_b(0.09, 0.09, Vector2(4.14, run * 9).length(), sx0 + 0.42, ph + 2.07 + 1.35, zf - 0.4 - run * 4.5, wood, Vector3(atan2(4.14, run * 9), 0, 0))
	# 콘솔과 스탠드
	_b(0.42, 0.06, 1.1, x1 - 0.3, ph + 1.6, zb + 1.0, wood)
	for dz: float in [-0.45, 0.45]:
		_b(0.05, 1.6, 0.05, x1 - 0.35, ph + 0.8, zb + 1.0 + dz, wood)
	_b(0.08, 0.5, 0.08, x1 - 0.3, ph + 1.88, zb + 0.75, _m("#c9a24a", 0.3))
	Shapes.put(self, Shapes.cyl(0.14, 0.24, 0.3, 14), PropKit.basic(Color("#ffe0a0")), Vector3(x1 - 0.3, ph + 2.25, zb + 0.75))
	var pic: MeshInstance3D = _quad(1.35, 1.01, _picture(_dog_drawing(), 0.6), Vector3(door_x + 0.35, ph + 2.55, zb + 0.07), Vector3(0, 0, -0.03))
	pic.name = "DogDrawing"
	# 코트걸이와 신발
	_b(0.06, 0.12, 1.2, x1 - 0.08, ph + 3.1, zf - 0.75, wood)
	_b(0.3, 1.1, 0.6, x1 - 0.25, ph + 2.5, zf - 1.0, _m("#2f5fae", 0.25))
	for s: Array in [[-0.35, "#3a3a3a"], [0.05, "#c94036"]]:
		for dx: float in [-0.1, 0.1]:
			_b(0.16, 0.14, 0.42, door_x + float(s[0]) + dx, ph + 0.07, zf - 0.45, _m(s[1], 0.2))


## 민재가 크레파스로 그린 강아지
static func _dog_drawing() -> Image:
	var g: Image = Shapes.image(256, 192, Color("#fffdf6"))
	var fur: Color = Color("#e39a4c")
	var dark: Color = Color("#a8622a")
	var red: Color = Color("#d8342c")
	var x: int = 8
	while x < 250:
		Shapes.stroke(g, Vector2(x, 172), Vector2(x + 4, 162), 4, Color("#7cc46a"))
		x += 12
	Shapes.stroke(g, Vector2(68, 104), Vector2(50, 84), 9, fur)
	Shapes.stroke(g, Vector2(50, 84), Vector2(52, 64), 9, fur)
	for lx: float in [82, 100, 136, 154]:
		Shapes.fill_rect(g, lx - 7, 126, 14, 38, dark)
		Shapes.fill_rect(g, lx - 5, 126, 10, 36, fur)
	Shapes.fill_ellipse(g, 118, 112, 55, 31, dark)
	Shapes.fill_ellipse(g, 118, 112, 51, 27, fur)
	Shapes.fill_ellipse(g, 180, 76, 31, 31, dark)
	Shapes.fill_ellipse(g, 210, 88, 24, 16, dark, 0.15)
	Shapes.fill_ellipse(g, 180, 76, 27, 27, fur)
	Shapes.fill_ellipse(g, 210, 88, 20, 12, fur, 0.15)
	Shapes.fill_ellipse(g, 214, 106, 6, 10, Color("#ef6f86"))
	Shapes.fill_ellipse(g, 230, 84, 7, 6, Color("#222222"))
	Shapes.fill_ellipse(g, 188, 68, 4, 5, Color("#222222"))
	Shapes.fill_ellipse(g, 162, 82, 11, 22, dark, 0.35)
	Shapes.stroke(g, Vector2(160, 102), Vector2(190, 106), 7, red)
	Shapes.fill_rect(g, 26, 150, 34, 9, Color("#b9b9b9"))
	for e: Vector2 in [Vector2(26, 150), Vector2(26, 159), Vector2(60, 150), Vector2(60, 159)]:
		Shapes.fill_ellipse(g, e.x, e.y, 6, 6, Color("#b9b9b9"))
	Shapes.fill_ellipse(g, 236, 156, 13, 13, Color("#333333"))
	Shapes.fill_ellipse(g, 236, 156, 11, 11, Color.WHITE)
	Shapes.fill_ellipse(g, 236, 156, 4.5, 4.5, Color("#333333"))
	for h: Array in [[212.0, 26.0, 1.0], [236.0, 44.0, 0.7]]:
		var k: float = h[2]
		for sx: float in [-6.0, 6.0]:
			Shapes.fill_ellipse(g, float(h[0]) + sx * k, h[1], 7 * k, 7 * k, red)
		for yy: int in int(14 * k):
			var half: float = (12.0 * k) * (1.0 - yy / (14.0 * k))
			Shapes.fill_rect(g, float(h[0]) - half, float(h[1]) + 2 + yy, half * 2, 1, red)
	return g


# ───────────── 창 ─────────────

func _bay_window() -> void:
	var ph: float = _p()["h"]
	var siding: Material = _m("#e2b04f")
	var trim: Material = _m("#f3eee2")
	var bx: float = -2.7
	var bw: float = 3.0
	var bp: float = 0.75
	var y0: float = ph + 0.9
	var gh: float = 2.5
	var zf: float = hd + bp
	var yc: float = y0 + gh / 2 + 0.06
	_b(bw + 0.2, 0.9, bp, bx, ph + 0.45, hd + bp / 2, siding)
	_b(bw + 0.3, 0.12, bp + 0.15, bx, y0, hd + bp / 2 + 0.05, trim)
	_quad(bw - 0.2, gh, PropKit.basic(Color("#ffcf86")), Vector3(bx, yc, hd + 0.07))
	for sx: float in [-1.0, 1.0]:
		_curtain((bw - 0.3) / 2, gh - 0.15, "#8f2622", 0.16, Vector3(bx + sx * ((bw - 0.3) / 4 + 0.04), yc - 0.05, zf - 0.22))
		_curtain(bp - 0.25, gh - 0.15, "#8f2622", 0.16, Vector3(bx + sx * (bw / 2 - 0.22), yc - 0.05, hd + bp / 2), sx * PI / 2)
		_b(0.16, gh + 0.1, 0.16, bx + sx * (bw / 2 - 0.05), yc, zf - 0.05, trim)
		_b(0.1, gh, 0.08, bx + sx / 3.0 * (bw - 0.2), yc, zf, trim)
	_curtain(bw - 0.2, 0.32, "#7a201c", 0.12, Vector3(bx, y0 + gh - 0.12, zf - 0.16))
	_b(bw - 0.2, 0.08, 0.06, bx, y0 + gh * 0.68, zf, trim)
	_b(bw + 0.2, 0.16, 0.16, bx, y0 + gh + 0.12, zf - 0.05, trim)
	_b(bw + 0.5, 0.16, bp + 0.45, bx, y0 + gh + 0.35, hd + bp / 2 + 0.05, _m("#3e544d"), Vector3(0.28, 0, 0))
	_b(bw + 0.3, 0.16, bp + 0.3, bx, y0 + gh + 0.5, hd + bp / 2 + 0.03, _m("#f4f7fc", 0.0, 1.0), Vector3(0.28, 0, 0))


func _living_room() -> void:
	var ph: float = _p()["h"]
	var trim: Material = _m("#f3eee2")
	var snow: Material = _m("#f4f7fc", 0.0, 1.0)
	var wx: float = WIN["x"]
	var ww: float = WIN["w"]
	var y0: float = WIN["y0"]
	var wh: float = WIN["h"]
	var yc: float = y0 + wh / 2
	for sx: float in [-1.0, 1.0]:
		_b(0.12, wh + 0.24, 0.12, wx + sx * (ww / 2 + 0.06), yc, hd + 0.04, trim)
		# 초록 덧문(살창)
		var cx: float = wx + sx * (ww / 2 + 0.35)
		_b(0.46, wh + 0.2, 0.05, cx, yc, hd + 0.03, _m("#264d3d"))
		for ex: float in [-1.0, 1.0]:
			_b(0.08, wh + 0.2, 0.06, cx + ex * 0.19, yc, hd + 0.05, _m("#2f5d4a"))
		var n: int = int(wh / 0.14)
		for k: int in n:
			_b(0.3, 0.025, 0.1, cx, y0 + 0.08 + k * 0.14, hd + 0.05, _m("#2f5d4a"), Vector3(0.55, 0, 0))
		_curtain(0.34, wh + 0.3, "#2f6b4c", 0.06, Vector3(wx + sx * (ww / 2 - 0.05), yc + 0.05, hd - 0.42))
	_b(ww + 0.36, 0.16, 0.14, wx, y0 + wh + 0.1, hd + 0.05, trim)
	_b(ww + 0.4, 0.1, 0.34, wx, y0 - 0.04, hd + 0.12, trim)
	_b(ww + 0.3, 0.09, 0.26, wx, y0 + 0.04, hd + 0.14, snow)
	_b(0.05, wh, 0.05, wx, yc, hd - 0.1, trim)
	for fy: float in [1.0 / 3.0, 0.5, 2.0 / 3.0]:
		_b(ww, 0.05, 0.05, wx, y0 + wh * fy, hd - 0.1, trim)
	# 창 화분
	_b(ww + 0.3, 0.36, 0.4, wx, y0 - 0.32, hd + 0.26, _m("#6e4428"))
	_b(ww + 0.26, 0.1, 0.36, wx, y0 - 0.12, hd + 0.26, snow)
	for i: int in 7:
		Shapes.put(self, Shapes.cyl(0.0, 0.1, 0.36, 6), _m("#2f6b46"), Vector3(wx - ww / 2 + 0.05 + i * (ww - 0.1) / 6.0, y0 - 0.02, hd + 0.26), Vector3(0, 0, (i % 3 - 1) * 0.35))
		Shapes.put(self, Shapes.sphere(0.05, 6, 5), _m("#d23a30"), Vector3(wx - ww / 2 + 0.12 + i * (ww - 0.2) / 6.0, y0 + 0.08 + (i % 2) * 0.08, hd + 0.3))
	# 거실
	var x0: float = door_x + DOOR_W / 2 + 0.58
	var x1: float = hw - 0.3
	var dep: float = 4.2
	var zf: float = hd - 0.3
	var zb: float = zf - dep
	var zc: float = zf - dep / 2
	var cxr: float = (x0 + x1) / 2
	var rw: float = x1 - x0
	var top: float = ph + 5.4
	var paper: Material = _m("#e9dcc0", 0.45)
	var wood: Material = _m("#7a4a2a", 0.3)
	_b(rw, 0.06, dep, cxr, ph - 0.03, zc, _m("#9c6a40", 0.35))
	_b(rw, top - ph, 0.1, cxr, (ph + top) / 2, zb, paper)
	for x: float in [x0, x1]:
		_b(0.1, top - ph, dep, x, (ph + top) / 2, zc, paper)
	_b(rw, 0.1, dep, cxr, top, zc, _m("#f4ecdc", 0.45))
	_b(rw - 0.02, 1.2, 0.04, cxr, ph + 0.6, zb + 0.07, _m("#efe8da", 0.4))
	# 소파의자
	var fab: Material = _m("#5f86b0", 0.28)
	_b(1.3, 0.5, 1.0, cxr + 0.1, ph + 0.55, zb + 1.0, fab)
	_b(1.3, 1.2, 0.25, cxr + 0.1, ph + 1.0, zb + 0.58, fab)
	for ex: float in [-0.6, 0.6]:
		_b(0.22, 0.75, 1.0, cxr + 0.1 + ex, ph + 0.72, zb + 1.0, fab)
	_b(0.5, 0.42, 0.14, cxr + 0.35, ph + 1.05, zb + 0.78, _m("#e7b52c", 0.3), Vector3(0, 0, 0.2))
	# 스탠드
	_b(0.05, 2.6, 0.05, x0 + 0.4, ph + 1.3, zb + 0.4, _m("#2a2a2a", 0.1))
	Shapes.put(self, Shapes.cyl(0.2, 0.32, 0.4, 16), PropKit.basic(Color("#ffe2a8")), Vector3(x0 + 0.4, ph + 2.7, zb + 0.4))
	# 책장
	var shx: float = x1 - 0.25
	for dz: float in [-0.7, 0.7]:
		_b(0.45, 3.4, 0.06, shx, ph + 1.7, zc + 0.3 + dz, wood)
	var cols: Array = ["#c0392b", "#2e86c1", "#f1c40f", "#27ae60", "#8e44ad", "#e67e22", "#ecf0f1"]
	for r: int in 4:
		var y: float = ph + 0.3 + r * 0.85
		_b(0.45, 0.05, 1.4, shx, y, zc + 0.3, wood)
		var z: float = zc - 0.32
		var k: int = r * 3
		while z < zc + 0.85:
			var bwid: float = 0.08 + ((k * 13) % 5) * 0.015
			var bh: float = 0.5 + ((k * 7) % 4) * 0.06
			_b(0.32, bh, bwid, shx - 0.02, y + 0.03 + bh / 2, z + bwid / 2, _m(cols[k % 7], 0.3))
			z += bwid + 0.01
			k += 1
	# 액자와 선반
	_b(0.95, 0.75, 0.05, cxr + 0.3, ph + 3.3, zb + 0.08, _m("#5a3a22", 0.3))
	_b(0.8, 0.6, 0.02, cxr + 0.3, ph + 3.3, zb + 0.11, _m("#bfe0f5", 0.5))
	_b(1.2, 0.05, 0.3, cxr - 0.2, ph + 2.35, zb + 0.2, wood)
	Shapes.put(self, Shapes.sphere(0.17, 14, 10), _m("#fafafa", 0.35), Vector3(cxr - 0.5, ph + 2.55, zb + 0.22))


# ───────────── 베란다 ─────────────

func _rail(a: Vector3, b: Vector3) -> void:
	var trim: Material = _m("#f3eee2")
	var snow: Material = _m("#f4f7fc", 0.0, 1.0)
	var ln: float = a.distance_to(b)
	var mid: Vector3 = (a + b) / 2
	var e: Vector3 = Vector3(0, atan2(b.x - a.x, b.z - a.z), 0)
	_b(0.16, 0.12, ln + 0.1, mid.x, mid.y + 1.9, mid.z, trim, e)
	_b(0.1, 0.08, ln, mid.x, mid.y + 0.35, mid.z, trim, e)
	_b(0.2, 0.1, ln, mid.x, mid.y + 2.0, mid.z, snow, e)
	var n: int = maxi(1, int(ln / 0.3))
	for i: int in range(1, n):
		var p: Vector3 = a.lerp(b, float(i) / n)
		_b(0.07, 1.55, 0.07, p.x, p.y + 1.125, p.z, trim)
	for p: Vector3 in [a, b]:
		_b(0.22, 2.1, 0.22, p.x, p.y + 1.05, p.z, trim)
		_b(0.28, 0.12, 0.28, p.x, p.y + 2.17, p.z, snow)


func _porch() -> void:
	var p: Dictionary = _p()
	var ph: float = p["h"]
	var depth: float = p["depth"]
	var run: float = p["stairRun"]
	var sh: float = p["stairHalf"]
	var front: float = hd + depth
	var dw: float = 2 * hw + 0.3
	var dark: Material = _m("#7b5537")
	var planks: Array = [_m("#ab7c52"), _m("#a37349"), _m("#b2845a")]
	var n: int = int(dw / 0.3)
	for i: int in n:
		_b(dw / n - 0.015, 0.14, depth, -dw / 2 + (i + 0.5) * dw / n, ph - 0.07, hd + depth / 2, planks[i % 3])
	_b(dw + 0.06, 0.2, 0.1, 0, ph - 0.1, front + 0.02, dark)
	_b(dw - 0.1, ph - 0.2, 0.06, 0, (ph - 0.2) / 2, front, _m("#4a3324"))
	for sx: float in [-1.0, 1.0]:
		_b(0.06, ph - 0.1, depth, sx * (dw / 2 - 0.03), (ph - 0.1) / 2, hd + depth / 2, _m("#4a3324"))
	var rz: float = front - 0.1
	var lx: float = -dw / 2 + 0.1
	var rx: float = dw / 2 - 0.1
	var sl: float = door_x - sh
	var sr: float = door_x + sh
	var ml: float = (lx + sl) / 2
	_rail(Vector3(lx, ph, rz), Vector3(ml, ph, rz))
	_rail(Vector3(ml, ph, rz), Vector3(sl, ph, rz))
	_rail(Vector3(sr, ph, rz), Vector3(rx, ph, rz))
	for x: float in [lx, rx]:
		_rail(Vector3(x, ph, hd + 0.2), Vector3(x, ph, rz))
	# 계단 세 단
	var tr: float = run / 3.0
	for i: int in 3:
		var h: float = ph * (3 - i) / 4.0
		var z: float = front + tr * (i + 0.5)
		_b(2 * sh, 0.1, tr + 0.04, door_x, h - 0.05, z, _m("#a87a50"))
		_b(2 * sh - 0.1, h - 0.1, 0.06, door_x, (h - 0.1) / 2, z + tr / 2 - 0.03, dark)
		for sx: float in [-1.0, 1.0]:
			_b(0.45, 0.1, tr * 0.9, door_x + sx * (sh - 0.25), h + 0.03, z, _m("#f4f7fc", 0.0, 1.0))
	# 바람에 몰린 눈
	_drift(sl - lx - 0.3, 0.22, 0.6, 1, Vector3((lx + sl) / 2, ph, rz - 0.02), PI)
	_drift(rx - sr - 0.3, 0.2, 0.55, 2, Vector3((sr + rx) / 2, ph, rz - 0.02), PI)
	_drift(sl + dw / 2 - 0.2, 0.42, 1.3, 3, Vector3((sl - dw / 2) / 2 - 0.1, 0, front + 0.02), 0)
	_drift(dw / 2 - sr - 0.2, 0.36, 1.1, 4, Vector3((sr + dw / 2) / 2 + 0.1, 0, front + 0.02), 0)
	for sx: float in [-1.0, 1.0]:
		_drift(2 * hd + depth - 0.4, 0.5, 1.4, 5 + sx, Vector3(sx * (dw / 2 + 0.02), 0, (depth - 0.2) / 2), sx * PI / 2)
	# 눈삽과 장화
	var tilt: Vector3 = Vector3(-0.2, 0.3, 0.12)
	_b(0.06, 1.9, 0.06, sr + 0.55, ph + 0.95, front - 0.45, _m("#7a4a2a"), tilt)
	_b(0.55, 0.55, 0.05, sr + 0.62, ph + 0.2, front - 0.25, _m("#c94036"), tilt)
	for bx: float in [0.0, 0.4]:
		var x: float = door_x + DOOR_W / 2 + 0.6 + bx
		_b(0.26, 0.55, 0.26, x, ph + 0.275, hd + 0.4, _m("#e7b52c"))
		_b(0.26, 0.18, 0.45, x, ph + 0.09, hd + 0.5, _m("#e7b52c"))


# ───────────── 화면마다 ─────────────

## 현관문: 0 닫힘 ~ 1 활짝(바깥으로)
func set_door(open: float) -> void:
	_hinge.rotation.y = -clampf(open, 0.0, 1.0) * 2.3


func update(t: float) -> void:
	for k: int in _bulbs.size():
		var v: float = 0.7 + 0.3 * sin(t * 2.2 + k * 1.57)
		var c: Color = _bulb_base[k]
		_bulbs[k].albedo_color = Color(c.r * v, c.g * v, c.b * v)
