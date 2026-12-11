# 4장 고치기 소품(웹판 src/scene/ch4Props.ts): 공구 창고·공구함·공구 넷·끊긴 연장선·퓨즈 플러그·눈더미·바깥 콘센트·이음 상자·스위치 기둥.
# 원점은 바닥 가운데, 앞(문·얼굴)은 +z. 배치·판정은 data_chapter4.
class_name Chapter4Props
extends RefCounted

const CORD_COL: String = "#e8742a"


static func _snow() -> StandardMaterial3D:
	return Shapes.mat("#f4f7fc", 1.0)


static func _iron() -> StandardMaterial3D:
	return Shapes.mat("#2c2f35", 0.55, 0.6)


static func _brass() -> StandardMaterial3D:
	return Shapes.mat("#c9a24a", 0.3, 0.85)


static func box(g: Node3D, w: float, h: float, d: float, m: Material, x: float, y: float, z: float, euler: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	return Shapes.put(g, Shapes.box(w, h, d), m, Vector3(x, y, z), euler)


## 불이 들어오는 작은 등 재질(세기는 emission_energy_multiplier)
static func led(color: String, glow: String) -> StandardMaterial3D:
	return Shapes.mat(color, 0.3, 0.0, glow, 0.0)


## 울퉁불퉁한 눈 덩이(납작한 반구, 가장자리 물결)
static func lump(r: float, h: float, seed_v: float, seg: int = 20) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows: int = 7
	var pt: Callable = func(i: int, j: int) -> Vector3:
		var a: float = TAU * (i % seg) / seg
		var b: float = PI / 2 * j / rows
		var k: float = 1.0 + 0.09 * sin(a * 3 + seed_v) + 0.06 * sin(a * 7 + seed_v * 2.3) + 0.05 * sin(sin(b) * r * 9 + seed_v)
		return Vector3(cos(a) * cos(b) * r * k, sin(b) * h, sin(a) * cos(b) * r * k)
	for i: int in seg:
		for j: int in rows:
			var p: Array[Vector3] = [pt.call(i, j), pt.call(i + 1, j), pt.call(i + 1, j + 1), pt.call(i, j + 1)]
			# Godot 앞면 = 시계 방향(바깥에서 봄)
			for k: int in [0, 1, 2, 0, 2, 3]:
				st.add_vertex(p[k])
	st.index()
	st.generate_normals()
	return st.commit()


## 세로 판자 묶음(판자마다 색이 조금씩 다르다). 아래 가운데 원점
static func planks(g: Node3D, w: float, h: float, thick: float, n: int, base: String, seed_v: int, pos: Vector3, yaw: float = 0.0) -> void:
	var b: Basis = Basis(Vector3.UP, yaw)
	var pw: float = w / n
	for i: int in n:
		var c: Color = Color(base).lightened((((i * 37 + seed_v * 13) % 7) - 3) * 0.02) if ((i * 37 + seed_v * 13) % 7) >= 3 else Color(base).darkened((3 - ((i * 37 + seed_v * 13) % 7)) * 0.04)
		box(g, pw - 0.012, h, thick, Shapes.mat("#" + c.to_html(false)), 0, 0, 0).transform = Transform3D(b, pos + b * Vector3(-w / 2 + pw * (i + 0.5), h / 2, 0))


# ───────────── 공구 창고 ─────────────

## 판자 창고: 눈 얹힌 박공 지붕·고드름, 얼어붙은 쇠 빗장, 안쪽으로 열리는 문
class Shed:
	extends Node3D
	var _hinge: Node3D
	var _drift: MeshInstance3D
	var _latch: Node3D
	var _ice: MeshInstance3D
	var _d: float
	const DOOR_W: float = 1.0

	func _init(w: float, d: float) -> void:
		name = "ToolShed"
		_d = d
		var P: GDScript = Chapter4Props
		var H: float = 2.05
		var dh: float = 1.72
		var dark: StandardMaterial3D = Shapes.mat("#5b3a26")
		var snow: StandardMaterial3D = P._snow()
		var wood: String = "#8a5a3a"
		P.box(self, w + 0.12, 0.16, d + 0.12, Shapes.mat("#8f8a82"), 0, 0.08, 0)
		P.planks(self, w, H, 0.07, 11, wood, 1, Vector3(0, 0.16, -d / 2 + 0.035))
		var side_w: float = (w - DOOR_W) / 2
		for sx: float in [-1.0, 1.0]:
			P.planks(self, d, H, 0.07, 8, wood, int(sx) + 3, Vector3(sx * (w / 2 - 0.035), 0.16, 0), PI / 2)
			P.planks(self, side_w, H, 0.07, 4, wood, int(sx) + 7, Vector3(sx * (DOOR_W / 2 + side_w / 2), 0.16, d / 2 - 0.035))
			P.box(self, 0.08, dh + 0.06, 0.1, dark, sx * (DOOR_W / 2 + 0.04), 0.16 + dh / 2, d / 2 + 0.01)
			for sz: float in [-1.0, 1.0]:
				P.box(self, 0.12, H, 0.12, dark, sx * w / 2, 0.16 + H / 2, sz * d / 2)
		P.planks(self, DOOR_W, H - dh, 0.07, 4, wood, 9, Vector3(0, 0.16 + dh, d / 2 - 0.035))
		P.box(self, DOOR_W + 0.24, 0.09, 0.1, dark, 0, 0.16 + dh + 0.04, d / 2 + 0.01)
		# 안쪽 어둠과 선반
		P.box(self, w - 0.16, H - 0.05, 0.02, Shapes.mat("#1c1712", 1.0), 0, 0.16 + H / 2, -d / 2 + 0.09)
		for y: float in [0.95, 1.45]:
			P.box(self, w - 0.3, 0.04, 0.32, Shapes.mat("#6e4a30"), 0, y, -d / 2 + 0.28)
			for i: int in 4:
				Shapes.put(self, Shapes.cyl(0.07, 0.07, 0.16, 10), Shapes.mat(["#3f6fb5", "#c9a24a", "#7a8a3a", "#b5463a"][(i + (2 if y > 1 else 0)) % 4], 0.5, 0.4), Vector3(-0.8 + i * 0.5, y + 0.1, -d / 2 + 0.28))
		# 지붕(앞뒤로 기운 두 판)
		var eave: float = H + 0.16
		var ridge: float = eave + 0.75
		var over: float = 0.28
		var slope: float = Vector2(d / 2 + over, 0.75).length()
		var ang: float = atan2(0.75, d / 2 + over)
		for sz: float in [-1.0, 1.0]:
			var half: Node3D = Node3D.new()
			half.position.y = ridge
			half.rotation.x = sz * ang
			P.box(half, w + over * 2, 0.07, slope, Shapes.mat("#5a3b2e", 0.9), 0, 0, sz * slope / 2)
			P.box(half, w + over * 2 + 0.06, 0.16, slope + 0.04, snow, 0, 0.1, sz * slope / 2)
			add_child(half)
			var gable: ArrayMesh = Shapes.extrude(PackedVector2Array([Vector2(-d / 2, 0), Vector2(d / 2, 0), Vector2(0, 0.75)]), 0.05)
			Shapes.put(self, gable, Shapes.mat(wood), Vector3(sz * w / 2 - (0.05 if sz > 0 else 0.0), eave, 0), Vector3(0, PI / 2, 0))
		for i: int in 9:
			var ln: float = 0.12 + ((i * 7) % 5) * 0.05
			Shapes.put(self, Shapes.cyl(0.025, 0.0, ln, 5), Shapes.mat("#dff1fb", 0.1), Vector3(-w / 2 + 0.15 + i * (w - 0.3) / 8.0, eave - sin(ang) * over - ln / 2 + 0.01, d / 2 + over * 0.92))
		# 간판: 망치·스패너
		var sign: Node3D = Node3D.new()
		sign.position = Vector3(0, 0.16 + dh + 0.24, d / 2 + 0.08)
		P.box(sign, 0.62, 0.3, 0.05, Shapes.mat("#c99a62"), 0, 0, 0)
		var paint: StandardMaterial3D = Shapes.mat("#3b3f4a")
		P.box(sign, 0.04, 0.22, 0.01, paint, -0.1, -0.01, 0.03, Vector3(0, 0, 0.6))
		P.box(sign, 0.13, 0.05, 0.01, paint, -0.16, 0.08, 0.03, Vector3(0, 0, 0.6))
		P.box(sign, 0.035, 0.22, 0.01, paint, 0.1, -0.01, 0.03, Vector3(0, 0, -0.6))
		Shapes.put(sign, Shapes.torus_xy(0.04, 0.014, 12), paint, Vector3(0.17, 0.09, 0.03))
		P.box(sign, 0.66, 0.05, 0.08, snow, 0, 0.17, 0)
		add_child(sign)
		# 문
		_hinge = Node3D.new()
		_hinge.name = "Door"
		_hinge.position = Vector3(-DOOR_W / 2, 0.17, d / 2 - 0.02)
		add_child(_hinge)
		P.planks(_hinge, DOOR_W - 0.04, dh - 0.04, 0.06, 5, "#9a6a44", 11, Vector3(DOOR_W / 2, 0, 0))
		var brace: StandardMaterial3D = Shapes.mat("#6e4a30")
		for y: float in [0.3, dh - 0.36]:
			P.box(_hinge, DOOR_W - 0.1, 0.1, 0.035, brace, DOOR_W / 2, y, 0.045)
			P.box(_hinge, 0.42, 0.05, 0.015, P._iron(), 0.2, y, 0.07)
		P.box(_hinge, 0.09, Vector2(DOOR_W - 0.2, dh - 0.76).length(), 0.03, brace, DOOR_W / 2, dh / 2 - 0.03, 0.045, Vector3(0, 0, atan2(DOOR_W - 0.2, dh - 0.76)))
		Shapes.put(_hinge, Shapes.torus_xy(0.06, 0.013, 14), P._iron(), Vector3(DOOR_W - 0.16, dh * 0.52, 0.08))
		_latch = Node3D.new()
		P.box(_latch, 0.34, 0.05, 0.04, P._iron(), 0, 0, 0)
		_ice = P.box(_latch, 0.4, 0.1, 0.08, Shapes.mat("#e6f4fb", 0.35), 0, 0, 0)
		_latch.position = Vector3(DOOR_W / 2 + 0.06, 0.17 + dh * 0.52, d / 2 + 0.07)
		add_child(_latch)
		_drift = Shapes.put(self, P.lump(0.55, 0.22, 4), snow, Vector3(0, 0, d / 2 + 0.25), Vector3.ZERO, Vector3(1.2, 1, 0.7))
		for q: Array in [[-w / 2 - 0.1, -d / 2, 0.6], [w / 2 + 0.1, -d / 2 + 0.3, 0.5], [w / 2 + 0.05, d / 2, 0.45], [-w / 2 - 0.05, d / 2 - 0.2, 0.4]]:
			Shapes.put(self, P.lump(q[2], float(q[2]) * 0.45, float(q[0]) * 3), snow, Vector3(q[0], 0, q[1]))
		add_child(PlazaDressing.contact_shadow(w + 1.2, d + 1.2, 0.3))

	## 밀리는 동안 조금씩 들어가고(push), 혼자 밀면 덜컹(shake), 열리면 안쪽으로 젖혀진다
	func set_state(open: float, push: float, shake: float) -> void:
		_hinge.rotation.y = (open if open > 0.0 else push * 0.08) * 1.75 + shake * 0.04
		_drift.position.z = _d / 2 + 0.25 - open * 0.3
		_drift.scale.y = 1.0 - open * 0.5
		_latch.rotation.z = open * -1.3
		_latch.position.x = DOOR_W / 2 + 0.06 + open * 0.08
		_ice.visible = open < 0.5


# ───────────── 공구함·공구 ─────────────

class Toolbox:
	extends Node3D
	var _lid: Node3D

	func _init() -> void:
		name = "Toolbox"
		var P: GDScript = Chapter4Props
		var red: StandardMaterial3D = Shapes.mat("#c8322b", 0.4, 0.35)
		P.box(self, 0.6, 0.26, 0.3, red, 0, 0.15, 0)
		P.box(self, 0.61, 0.03, 0.31, P._iron(), 0, 0.03, 0)
		P.box(self, 0.55, 0.02, 0.25, Shapes.mat("#2a1a18"), 0, 0.275, 0)
		P.box(self, 0.02, 0.06, 0.24, red, 0.05, 0.3, 0)
		Shapes.put(self, Shapes.cyl(0.03, 0.03, 0.12, 8), Shapes.mat("#e0b021"), Vector3(-0.15, 0.32, 0.04))
		Shapes.put(self, Shapes.cyl(0.03, 0.03, 0.12, 8), Shapes.mat("#2f6fd0"), Vector3(-0.08, 0.32, -0.05))
		Shapes.put(self, RigProps.torus_flat(0.045, 0.022, 16), Shapes.mat("#1a1a1a", 0.4), Vector3(0.17, 0.31, 0))
		_lid = Node3D.new()
		_lid.position = Vector3(0, 0.28, -0.15)
		P.box(_lid, 0.62, 0.06, 0.32, red, 0, 0.04, 0.15)
		Shapes.put(_lid, RigProps.torus_arc(0.1, 0.016, 8, 20, PI), P._iron(), Vector3(0, 0.07, 0.15))
		add_child(_lid)
		for sx: float in [-1.0, 1.0]:
			P.box(self, 0.06, 0.08, 0.02, Shapes.mat("#c9c9c9", 0.3, 0.8), sx * 0.19, 0.24, 0.155)
		add_child(PlazaDressing.contact_shadow(0.8, 0.5, 0.28))

	func set_lid(k: float) -> void:
		_lid.rotation.x = -k * 1.9


static func tape() -> Node3D:
	var g: Node3D = Node3D.new()
	Shapes.put(g, Shapes.torus_xy(0.075, 0.035, 24), Shapes.mat("#16181c", 0.35), Vector3(0, 0.08, 0), Vector3.ZERO, Vector3(1, 1, 1.4))
	Shapes.put(g, Shapes.cyl(0.045, 0.045, 0.09, 16), Shapes.mat("#e9e2d0"), Vector3(0, 0.08, 0), Vector3(PI / 2, 0, 0))
	box(g, 0.06, 0.004, 0.08, Shapes.mat("#16181c"), 0.1, 0.01, 0, Vector3(0, 0, -0.4))
	return g


## 유리관 퓨즈(burnt = 탄 것)
static func fuse(burnt: bool = false) -> Node3D:
	var g: Node3D = Node3D.new()
	var glass: StandardMaterial3D = Shapes.mat("#3a3330" if burnt else "#dff3ff", 0.05, 0.1)
	if not burnt:
		glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		glass.albedo_color.a = 0.5
	var lie: Vector3 = Vector3(0, 0, PI / 2)
	Shapes.put(g, Shapes.cyl(0.05, 0.05, 0.2, 14), glass, Vector3(0, 0.06, 0), lie)
	for sx: float in [-1.0, 1.0]:
		Shapes.put(g, Shapes.cyl(0.056, 0.056, 0.06, 14), Shapes.mat("#d0d4da", 0.25, 0.9), Vector3(sx * 0.12, 0.06, 0), lie)
	Shapes.put(g, Shapes.cyl(0.008, 0.008, 0.2, 5), PropKit.basic(Color("#1a1410") if burnt else Color("#ffe9a8")), Vector3(0, 0.06, 0), lie)
	return g


class Tester:
	extends Node3D
	var _led: StandardMaterial3D
	var _screen: StandardMaterial3D

	func _init() -> void:
		var P: GDScript = Chapter4Props
		var b: Node3D = Node3D.new()
		b.rotation.z = -0.25
		P.box(b, 0.11, 0.26, 0.06, Shapes.mat("#f0c020", 0.45), 0, 0.13, 0)
		P.box(b, 0.08, 0.07, 0.01, Shapes.mat("#2a3038", 0.2), 0, 0.17, 0.031)
		Shapes.put(b, Shapes.cyl(0.0, 0.025, 0.12, 8), Shapes.mat("#1b1d22"), Vector3(0, 0.32, 0))
		_led = P.led("#5a1a14", "#ff3a2a")
		Shapes.put(b, Shapes.sphere(0.018, 10, 8), _led, Vector3(0, 0.235, 0.03))
		_screen = PropKit.basic(Color("#3d5a3a")).duplicate() as StandardMaterial3D
		P.box(b, 0.06, 0.04, 0.004, _screen, 0, 0.17, 0.038)
		add_child(b)

	func set_on(on: float) -> void:
		_led.emission_energy_multiplier = 2.2 * on
		_screen.albedo_color = Color("#9cff8a") if on > 0.1 else Color("#3d5a3a")


static func bulb() -> Node3D:
	var g: Node3D = Node3D.new()
	Shapes.put(g, Shapes.sphere(0.055, 14, 10), Shapes.mat("#3a7ae0", 0.12, 0.1, "#2f6fd0", 0.4), Vector3(0, 0.14, 0), Vector3.ZERO, Vector3(1, 1.6, 1))
	Shapes.put(g, Shapes.cyl(0.03, 0.034, 0.07, 10), Shapes.mat("#2a6a3a", 0.5), Vector3(0, 0.04, 0))
	return g


# ───────────── 연장선 ─────────────

## 주황 연장선: 플러그 → 눈더미 밑 → 끊긴 곳 → 이음 상자. 끊긴 두 끝은 구리선이 삐죽하다
class Cord:
	extends Node3D
	const R: float = 0.045
	var _path: PackedVector3Array
	var _bi: int
	var _a: MeshInstance3D
	var _c: MeshInstance3D
	var _tip_a: Node3D
	var _tip_b: Node3D
	var _tape: Node3D
	var _key: String = ""

	func _init(path: PackedVector3Array, break_i: int) -> void:
		name = "Cord"
		_path = path
		_bi = break_i
		var m: StandardMaterial3D = Shapes.mat(CORD_COL, 0.55)
		_a = Shapes.put(self, ArrayMesh.new(), m)
		_c = Shapes.put(self, ArrayMesh.new(), m)
		_tip_a = _tip()
		_tip_b = _tip()
		_tape = Node3D.new()
		for i: int in 4:
			Shapes.put(_tape, Shapes.cyl(R * 1.5, R * 1.5, 0.06, 12), Shapes.mat("#16181c", 0.35), Vector3(0, -0.09 + i * 0.06, 0), Vector3(0, 0, 0.12 if i % 2 else -0.12))
		add_child(_tape)

	func _tip() -> Node3D:
		var t: Node3D = Node3D.new()
		Shapes.put(t, Shapes.cyl(R * 1.1, R * 1.1, 0.04, 10), Shapes.mat("#1b1d22"))
		for i: int in 3:
			var a: float = i * 2.1
			Shapes.put(t, Shapes.cyl(0.012, 0.012, 0.12, 5), Shapes.mat("#d9824a", 0.3, 0.9), Vector3(cos(a) * 0.025, 0.06, sin(a) * 0.025), Vector3(sin(a) * 0.35, 0, -cos(a) * 0.35))
		add_child(t)
		return t

	func _orient(o: Node3D, at: Vector3, dir: Vector3) -> void:
		o.transform = Transform3D(Basis(Quaternion(Vector3.UP, dir.normalized())), at)

	func _line(pts: PackedVector3Array) -> ArrayMesh:
		return Shapes.tube(Shapes.catmull(pts, maxi(12, pts.size() * 10)), R, 8)

	func set_state(end_a: Vector3, end_b: Vector3, joined: float, taped: bool, plug: Vector3) -> void:
		var key: String = "%.2v|%.2f|%s" % [plug, joined, taped]
		if key == _key:
			return
		_key = key
		var mid: Vector3 = end_a.lerp(end_b, 0.5)
		var ea: Vector3 = end_a.lerp(mid, joined)
		var eb: Vector3 = end_b.lerp(mid, joined)
		var pa: PackedVector3Array = PackedVector3Array([plug])
		for i: int in range(1, _bi):
			pa.append(_path[i])
		pa.append(eb)
		var pb: PackedVector3Array = PackedVector3Array([ea])
		for i: int in range(_bi + 1, _path.size()):
			pb.append(_path[i])
		_a.mesh = _line(pa)
		_c.mesh = _line(pb)
		_orient(_tip_b, eb, eb - pa[pa.size() - 2])
		_orient(_tip_a, ea, ea - pb[1])
		_tip_a.visible = not taped
		_tip_b.visible = not taped
		_tape.visible = taped
		_orient(_tape, mid, end_b - end_a)


class Plug:
	extends Node3D
	var _old: Node3D
	var _fresh: Node3D
	var _lid: Node3D
	var _led: StandardMaterial3D

	func _init() -> void:
		name = "Plug"
		var P: GDScript = Chapter4Props
		var b: Node3D = Node3D.new()
		b.position.y = 0.07
		add_child(b)
		P.box(b, 0.22, 0.12, 0.3, Shapes.mat(CORD_COL, 0.5), 0, 0, 0)
		P.box(b, 0.16, 0.1, 0.12, Shapes.mat("#1b1d22", 0.5), 0, 0, -0.18)
		for sx: float in [-1.0, 1.0]:
			P.box(b, 0.02, 0.05, 0.12, Shapes.mat("#d0d4da", 0.25, 0.9), sx * 0.05, 0, 0.2)
		_old = P.fuse(true)
		_fresh = P.fuse(false)
		for f: Node3D in [_old, _fresh]:
			f.scale = Vector3.ONE * 0.7
			f.position.y = 0.03
			b.add_child(f)
		_lid = Node3D.new()
		_lid.position = Vector3(-0.11, 0.06, 0)
		P.box(_lid, 0.2, 0.02, 0.2, Shapes.mat("#c25f20", 0.5), 0.1, 0.02, 0)
		b.add_child(_lid)
		_led = P.led("#244a24", "#7cff7a")
		Shapes.put(b, Shapes.sphere(0.018, 8, 6), _led, Vector3(0.08, 0.06, -0.1))

	func set_state(fixed: bool, live: bool) -> void:
		_old.visible = not fixed
		_fresh.visible = fixed
		_lid.rotation.z = 0.0 if fixed else 1.9
		_led.emission_energy_multiplier = 1.8 if live else 0.0


class Mound:
	extends Node3D
	var _main: MeshInstance3D
	var _bits: Array[MeshInstance3D] = []
	var _spill: Node3D

	func _init(r: float, seed_v: float) -> void:
		var P: GDScript = Chapter4Props
		var snow: StandardMaterial3D = P._snow()
		_main = Shapes.put(self, P.lump(r, r * 0.62, seed_v, 22), snow)
		for i: int in 4:
			var a: float = seed_v + i * 1.7
			_bits.append(Shapes.put(self, P.lump(r * 0.38, r * 0.3, seed_v + i * 3), snow, Vector3(cos(a), 0, sin(a)) * r * 0.75))
		_spill = Node3D.new()
		for i: int in 7:
			var a: float = seed_v * 0.7 + i / 7.0 * TAU
			var rr: float = r * (0.95 + 0.25 * sin(i * 2.7 + seed_v))
			Shapes.put(_spill, P.lump(r * (0.2 + 0.08 * ((i * 5) % 3)), r * 0.14, seed_v + i), snow, Vector3(cos(a), 0, sin(a)) * rr)
		add_child(_spill)

	## k = 남은 양(1 → 0), dig = 파는 중 흔들림
	func set_state(k: float, dig: float) -> void:
		var h: float = maxf(0.001, k)
		_main.scale = Vector3(0.6 + 0.4 * h, h, 0.6 + 0.4 * h)
		_main.position.x = sin(dig * 40) * 0.02
		_main.visible = k > 0.02
		for b: MeshInstance3D in _bits:
			b.scale = Vector3.ONE * h
			b.visible = k > 0.02
		_spill.visible = k < 1.0
		_spill.scale = Vector3.ONE * (1.0 - k * 0.6)


# ───────────── 콘센트·이음 상자·스위치 ─────────────

class Outlet:
	extends Node3D
	## 플러그가 꽂히는 자리(이 소품 기준)
	const SOCKET: Vector3 = Vector3(0, 0.78, 0.16)
	var _cap: MeshInstance3D
	var _face: MeshInstance3D
	var _lid: Node3D
	var _led: StandardMaterial3D

	func _init() -> void:
		name = "Outlet"
		var P: GDScript = Chapter4Props
		P.box(self, 0.16, 1.05, 0.16, Shapes.mat("#7a5236"), 0, 0.525, -0.05)
		P.box(self, 0.22, 0.08, 0.22, P._snow(), 0, 1.08, -0.05)
		Shapes.put(self, Shapes.cyl(0.025, 0.025, 0.6, 8), Shapes.mat("#8a8f96", 0.4, 0.6), Vector3(0.05, 0.3, -0.15))
		var b: Node3D = Node3D.new()
		b.position = Vector3(0, 0.72, 0.07)
		add_child(b)
		P.box(b, 0.3, 0.38, 0.12, Shapes.mat("#9aa1a8", 0.5, 0.2), 0, 0, 0)
		P.box(b, 0.22, 0.28, 0.01, Shapes.mat("#f1ece0", 0.5), 0, -0.01, 0.062)
		for y: float in [0.06, -0.08]:
			for sx: float in [-1.0, 1.0]:
				P.box(b, 0.014, 0.04, 0.01, Shapes.mat("#1b1d22"), sx * 0.03, y, 0.067)
		_led = P.led("#4a2a10", "#ffb02e")
		Shapes.put(b, Shapes.sphere(0.016, 8, 6), _led, Vector3(0.09, 0.15, 0.065))
		_lid = Node3D.new()
		_lid.position = Vector3(0, 0.2, 0.08)
		b.add_child(_lid)
		P.box(_lid, 0.32, 0.4, 0.03, Shapes.mat("#aeb5bc", 0.35, 0.2), 0, -0.2, 0.03)
		_cap = Shapes.put(b, P.lump(0.24, 0.16, 2), P._snow(), Vector3(0, 0, 0.02))
		_face = Shapes.put(_lid, P.lump(0.2, 0.1, 5), P._snow(), Vector3(0, -0.1, 0.05), Vector3(PI / 2, 0, 0))

	## snow 1(덮임) → 0(털었다: 뚜껑이 열린다)
	func set_state(snow: float, brushing: float, live: bool) -> void:
		var s: float = maxf(0.001, snow)
		_cap.scale = Vector3(s, s, 0.75 * s)
		_face.scale = Vector3.ONE * s
		_cap.visible = snow > 0.02
		_face.visible = snow > 0.02
		_lid.rotation.x = sin(brushing * 30) * 0.03 if snow > 0.02 else -1.75
		_led.emission_energy_multiplier = 1.6 if live else 0.0


class Junction:
	extends Node3D
	var _led: StandardMaterial3D

	func _init() -> void:
		name = "Junction"
		var P: GDScript = Chapter4Props
		P.box(self, 0.36, 0.26, 0.22, Shapes.mat("#2d5a3a", 0.5, 0.2), 0, 0.13, 0)
		P.box(self, 0.3, 0.02, 0.01, Shapes.mat("#c9c9c9", 0.4, 0.7), 0, 0.2, 0.111)
		P.box(self, 0.42, 0.07, 0.28, P._snow(), 0, 0.28, 0)
		var cols: Array[String] = ["#e0342f", "#2f6fd0", "#f0c020"]
		for i: int in 3:
			var x: float = -0.1 + i * 0.1
			Shapes.put(self, Shapes.tube(Shapes.catmull(PackedVector3Array([Vector3(x, 0.24, -0.06), Vector3(x * 0.6, 0.6, -0.3), Vector3(x * 0.3, 1.3, -0.45)]), 12), 0.016, 6), Shapes.mat(cols[i], 0.5))
		_led = P.led("#244a24", "#7cff7a")
		Shapes.put(self, Shapes.sphere(0.02, 8, 6), _led, Vector3(0.13, 0.15, 0.115))
		add_child(PlazaDressing.contact_shadow(0.6, 0.45, 0.25))

	func set_state(live: bool, probe: float) -> void:
		_led.emission_energy_multiplier = (2.2 if sin(probe * 20) > 0 else 0.2) if probe > 0.0 else (1.2 if live else 0.0)


class SwitchPost:
	extends Node3D
	var _lever: Node3D
	var _knob: StandardMaterial3D
	var _lamp: StandardMaterial3D
	var _glow: OmniLight3D

	func _init() -> void:
		var P: GDScript = Chapter4Props
		var green: StandardMaterial3D = Shapes.mat("#244a38", 0.45, 0.5)
		var brass: StandardMaterial3D = P._brass()
		Shapes.put(self, Shapes.cyl(0.26, 0.3, 0.18, 12), Shapes.mat("#8f8a82"), Vector3(0, 0.09, 0))
		Shapes.put(self, P.lump(0.32, 0.1, 7), P._snow(), Vector3(0, 0.12, 0))
		Shapes.put(self, Shapes.cyl(0.07, 0.09, 1.05, 12), green, Vector3(0, 0.7, -0.02))
		for y: float in [0.32, 1.2]:
			Shapes.put(self, RigProps.torus_flat(0.085, 0.018, 16), brass, Vector3(0, y, -0.02))
		Shapes.put(self, Shapes.sphere(0.075, 12, 10), brass, Vector3(0, 1.3, -0.02))
		Shapes.put(self, Shapes.sphere(0.06, 10, 8, true), P._snow(), Vector3(0, 1.34, -0.02))
		var b: Node3D = Node3D.new()
		b.position = Vector3(0, 0.88, 0.1)
		add_child(b)
		P.box(b, 0.34, 0.42, 0.14, Shapes.mat("#efe6d2", 0.3), 0, 0, 0)
		Shapes.put(b, Shapes.torus_xy(0.11, 0.016, 24), brass, Vector3(0, -0.01, 0.075))
		Shapes.put(b, Shapes.cyl(0.1, 0.1, 0.004, 24), Shapes.mat("#2a2d35", 0.4), Vector3(0, -0.01, 0.072), Vector3(PI / 2, 0, 0))
		P.box(b, 0.42, 0.025, 0.24, green, 0, 0.23, 0.04, Vector3(0.18, 0, 0))
		P.box(b, 0.44, 0.07, 0.24, P._snow(), 0, 0.27, 0.03)
		_lever = Node3D.new()
		_lever.position = Vector3(0, -0.01, 0.085)
		P.box(_lever, 0.04, 0.16, 0.04, Shapes.mat("#d0d4da", 0.25, 0.85), 0, 0.07, 0.02)
		_knob = Shapes.mat("#c8322b", 0.35, 0.0, "#ff4a3a", 0.0)
		Shapes.put(_lever, Shapes.sphere(0.05, 12, 10), _knob, Vector3(0, 0.16, 0.03))
		b.add_child(_lever)
		_lamp = P.led("#5a4a2a", "#ffb02e")
		Shapes.put(b, Shapes.sphere(0.045, 12, 10, true), _lamp, Vector3(0, 0.13, 0.08), Vector3(PI / 2, 0, 0))
		_glow = OmniLight3D.new()
		_glow.omni_range = 2.4
		_glow.position = Vector3(0, 1.05, 0.5)
		add_child(_glow)
		add_child(PlazaDressing.contact_shadow(0.9, 0.9, 0.25))

	func set_state(on: bool, ready: bool, live: bool) -> void:
		_lever.rotation.x = -0.55 if on else 0.55
		_knob.emission_energy_multiplier = 0.35 if ready and not on else 0.0
		var c: Color = Color("#7cff7a") if on else Color("#ffb02e")
		_lamp.emission = c
		_lamp.emission_energy_multiplier = 2.2 if on else (1.1 if live else 0.0)
		_glow.light_color = c
		_glow.light_energy = 1.2 if on else (0.5 if live else 0.0)
		_glow.visible = on or live


# ───────────── 장식·삼각대 ─────────────

## 트리에서 떨어져 눈에 반쯤 묻힌 장식 공
static func buried_ornament(r: float, color: String, seed_v: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var b: Node3D = Node3D.new()
	var gold: StandardMaterial3D = Shapes.mat("#d9b85a", 0.28, 0.6)
	Shapes.put(b, Shapes.sphere(r, 24, 16), Shapes.mat(color, 0.15, 0.35))
	Shapes.put(b, RigProps.torus_flat(r, r * 0.07, 32), gold)
	Shapes.put(b, Shapes.cyl(r * 0.24, r * 0.28, r * 0.28, 12), gold, Vector3(0, r, 0))
	Shapes.put(b, Shapes.torus_xy(r * 0.13, r * 0.035, 14), gold, Vector3(0, r * 1.24, 0))
	Shapes.put(b, Shapes.sphere(r * 0.14, 10, 8), PropKit.basic(Color("#ffffff")), Vector3(-r * 0.42, r * 0.6, r * 0.62), Vector3.ZERO, Vector3(1, 0.6, 0.5))
	b.rotation = Vector3(0.25 * sin(seed_v * 2.1), seed_v * 1.7, 0.55 + 0.2 * cos(seed_v))
	b.position.y = r * 0.4
	g.add_child(b)
	Shapes.put(g, lump(r * 1.4, r * 0.5, seed_v), _snow())
	return g


class Tripod:
	extends Node3D
	var _lamp: StandardMaterial3D

	func _init() -> void:
		name = "Tripod"
		var P: GDScript = Chapter4Props
		_lamp = P.led("#552222", "#ff3a2a")
		Shapes.put(self, Shapes.sphere(0.06, 10, 8), _lamp, Vector3(-0.18, 2.62, 0.18))
		var leg: StandardMaterial3D = Shapes.mat("#3b3f4a")
		for i: int in 3:
			var a: float = i / 3.0 * TAU
			var foot: Vector3 = Vector3(cos(a) * 0.68, 0, sin(a) * 0.68)
			var top: Vector3 = Vector3(cos(a) * 0.04, 2.3, sin(a) * 0.04)
			Shapes.put(self, Shapes.tube(PackedVector3Array([foot, (foot + top) / 2, top]), 0.035, 6), leg)
		P.box(self, 0.6, 0.42, 0.34, Shapes.mat("#2a2d35"), 0, 2.45, 0)
		Shapes.put(self, Shapes.cyl(0.13, 0.15, 0.24, 14), Shapes.mat("#15171c", 0.3), Vector3(0, 2.45, 0.26), Vector3(PI / 2, 0, 0))
		P.box(self, 0.16, 0.08, 0.06, Shapes.mat("#f2f2f2"), 0.16, 2.7, 0.05)

	func set_lamp(on: bool) -> void:
		_lamp.emission_energy_multiplier = 2.4 if on else 0.0
