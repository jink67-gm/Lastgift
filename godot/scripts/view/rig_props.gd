# 뼈대 인물(후드 모험가 모델)에 덧붙이는 소품 형상(웹판 src/scene/miniElf.ts elfBoot·characters.ts aviatorCap·wrench).
# 웹판 three.js 도형을 같은 크기로 옮긴다: three 고리(TorusGeometry)는 XY 면, Godot TorusMesh는 XZ 면이므로
# 웹판에서 x축 90° 눕힌 고리는 Godot에서 그대로 둔다. 회전은 웹판 Euler(XYZ) 그대로.
class_name RigProps
extends RefCounted


static func std(color: String, roughness: float = 0.85, metallic: float = 0.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.roughness = roughness
	m.metallic = metallic
	return m


static func part(mesh: Mesh, mat: Material, pos: Vector3 = Vector3.ZERO, euler: Vector3 = Vector3.ZERO, scl: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.transform = Transform3D(Basis.from_euler(euler, EULER_ORDER_XYZ).scaled_local(scl), pos)
	return mi


static func sphere(r: float, hemisphere: bool = false) -> SphereMesh:
	var s: SphereMesh = SphereMesh.new()
	s.radius = r
	s.height = r if hemisphere else 2.0 * r
	s.is_hemisphere = hemisphere
	return s


## 웹판 CylinderGeometry(top, bottom, h, seg)·ConeGeometry(r, h, seg) = top 0
static func cylinder(top: float, bottom: float, h: float, seg: int) -> CylinderMesh:
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = top
	c.bottom_radius = bottom
	c.height = h
	c.radial_segments = seg
	c.rings = 1
	return c


## 웹판 TorusGeometry(radius, tube)를 x축으로 90° 눕힌 것(XZ 면 고리)
static func torus_flat(radius: float, tube: float, rings: int = 24) -> TorusMesh:
	var t: TorusMesh = TorusMesh.new()
	t.inner_radius = radius - tube
	t.outer_radius = radius + tube
	t.rings = rings
	t.ring_segments = 8
	return t


## 웹판 TorusGeometry(radius, tube, radial, tubular, arc): XY 면, x축에서 시작해 arc만큼 도는 고리 조각
static func torus_arc(radius: float, tube: float, radial: int, tubular: int, arc: float) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j: int in radial + 1:
		for i: int in tubular + 1:
			var u: float = float(i) / tubular * arc
			var v: float = float(j) / radial * TAU
			var c: Vector3 = Vector3(radius * cos(u), radius * sin(u), 0)
			var p: Vector3 = Vector3((radius + tube * cos(v)) * cos(u), (radius + tube * cos(v)) * sin(u), tube * sin(v))
			st.set_normal((p - c).normalized())
			st.add_vertex(p)
	for j: int in range(1, radial + 1):
		for i: int in range(1, tubular + 1):
			var a: int = (tubular + 1) * j + i - 1
			var b: int = (tubular + 1) * (j - 1) + i - 1
			var c2: int = (tubular + 1) * (j - 1) + i
			var d: int = (tubular + 1) * j + i
			# three 순서(a b d, b c d)는 반시계 = 앞면. Godot는 시계 방향이 앞면이므로 뒤집는다
			st.add_index(a)
			st.add_index(d)
			st.add_index(b)
			st.add_index(b)
			st.add_index(d)
			st.add_index(c2)
	return st.commit()


## 가죽 비행 모자 + 이마 위 고글(원점 = 테두리 가운데, 머리 반지름 0.158 기준)
static func aviator_cap() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "AviatorCap"
	var leather: StandardMaterial3D = std("#7a4a2a", 0.75)
	g.add_child(part(sphere(0.172, true), leather, Vector3.ZERO, Vector3.ZERO, Vector3(1, 0.95, 1.05)))
	# 귀덮개
	for sx: float in [-1.0, 1.0]:
		g.add_child(part(sphere(0.07), leather, Vector3(sx * 0.168, -0.05, -0.01), Vector3.ZERO, Vector3(0.35, 1.25, 0.95)))
	# 고글: 띠 + 두 렌즈(이마 위)
	g.add_child(part(torus_flat(0.176, 0.016, 32), std("#2f2a26"), Vector3(0, 0.05, 0)))
	var rim: StandardMaterial3D = std("#c9a24a", 0.4, 0.5)
	var glass: StandardMaterial3D = std("#9fd3f0", 0.2)
	glass.emission_enabled = true
	glass.emission = Color("#5aa8d8")
	glass.emission_energy_multiplier = 0.25
	for sx: float in [-1.0, 1.0]:
		g.add_child(part(cylinder(0.052, 0.052, 0.04, 18), rim, Vector3(sx * 0.062, 0.075, 0.155), Vector3(PI / 2 - 0.35, 0, 0)))
		# 웹판 CircleGeometry(+z를 보는 원판)를 얇은 원기둥으로: 원기둥 축(y)을 +z로 눕힌 뒤 -0.35
		g.add_child(part(cylinder(0.04, 0.04, 0.001, 18), glass, Vector3(sx * 0.062, 0.082, 0.177), Vector3(PI / 2 - 0.35, 0, 0)))
	return g


## 큰 렌치(원점 = 손잡이 가운데: 손이 자루 가운데를 쥔다, 길이 방향 +y = 물림쇠 쪽)
static func wrench() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "dotoWrench"
	var steel: StandardMaterial3D = std("#b9c0c9", 0.35, 0.6)
	var box: BoxMesh = BoxMesh.new()
	box.size = Vector3(0.035, 0.24, 0.018)
	g.add_child(part(box, steel))
	g.add_child(part(torus_arc(0.045, 0.018, 6, 12, PI * 1.4), steel, Vector3(0, 0.15, 0), Vector3(0, 0, PI * 0.8)))
	return g


## 요정 장화 한 짝(원점 = 바닥 위 발목 아래, 앞 = +z). 길이 약 0.2
static func elf_boot() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "ElfBoot"
	var leather: StandardMaterial3D = std("#5a3420", 0.7)
	var sole: StandardMaterial3D = std("#2a1a10", 0.9)
	var fur: StandardMaterial3D = std("#f7f4ee", 1.0)
	var gold: StandardMaterial3D = std("#e2b23c", 0.4, 0.5)
	g.add_child(part(sphere(0.06), leather, Vector3(0, 0.045, 0.03), Vector3.ZERO, Vector3(0.95, 0.7, 1.7)))
	g.add_child(part(cylinder(0.048, 0.055, 0.1, 12), leather, Vector3(0, 0.09, -0.01)))
	g.add_child(part(torus_flat(0.05, 0.018, 14), fur, Vector3(0, 0.14, -0.01)))
	g.add_child(part(cylinder(0.0, 0.03, 0.09, 10), leather, Vector3(0, 0.06, 0.13), Vector3(PI / 2 - 0.9, 0, 0)))  # 앞으로 나가다 위로 말린다
	g.add_child(part(sphere(0.014), gold, Vector3(0, 0.1, 0.165)))
	var sl: BoxMesh = BoxMesh.new()
	sl.size = Vector3(0.1, 0.018, 0.2)
	g.add_child(part(sl, sole, Vector3(0, 0.009, 0.03)))
	var bk: BoxMesh = BoxMesh.new()
	bk.size = Vector3(0.035, 0.03, 0.008)
	g.add_child(part(bk, gold, Vector3(0, 0.075, 0.075)))
	return g
