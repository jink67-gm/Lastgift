# 산타 썰매(웹판 src/scene/sleigh.ts, 직접 만든 모형). 광장에서 ×1.8.
# 앞코 = +x(눈더미 쪽), 옆면 = ±z. 원점은 썰매 날 바닥 가운데.
# 옆판은 옆모습 선(낮은 앞 → 말려 올라간 앞코 → 움푹한 좌석 → 높게 둥근 등받이)을 얇게 밀어 만든다.
class_name SleighModel
extends RefCounted

const HALF_W: float = 0.62  # 옆판 사이 반폭
const BODY_Y: float = 0.42  # 몸체 바닥 높이(날 위)
const CURVE_SEG: int = 18


static func _v(x: float, y: float) -> Vector3:
	return Vector3(x, y, 0)


## 옆모습 바깥 선: 뒤 아래 → 앞 아래 → 앞코 말림 → 좌석 → 등받이 → 뒤 아래
static func side_outline() -> PackedVector2Array:
	var pts: PackedVector3Array = PackedVector3Array([_v(-1.28, BODY_Y), _v(0.95, BODY_Y)])
	var cur: Vector3 = _v(0.95, BODY_Y)
	var segs: Array = [
		[_v(1.32, BODY_Y), _v(1.5, 0.62), _v(1.48, 0.95)],
		[_v(1.46, 1.22), _v(1.2, 1.3), _v(1.08, 1.14)],
		[_v(0.98, 1.0), _v(1.12, 0.9), _v(1.2, 0.98)],
		[_v(1.05, 0.98), _v(0.7, 0.9), _v(0.35, 0.92)],
		[_v(0.0, 0.94), _v(-0.35, 0.98), _v(-0.6, 1.05)],
		[_v(-0.85, 1.12), _v(-0.92, 1.62), _v(-1.1, 1.78)],
		[_v(-1.28, 1.92), _v(-1.48, 1.78), _v(-1.44, 1.52)],
		[_v(-1.42, 1.2), _v(-1.3, 0.8), _v(-1.28, BODY_Y)],
	]
	for s: Array in segs:
		pts.append_array(Shapes.bezier(cur, s[0], s[1], s[2], CURVE_SEG))
		cur = s[2]
	pts.remove_at(pts.size() - 1)  # 끝점 = 시작점
	var out: PackedVector2Array = PackedVector2Array()
	for p: Vector3 in pts:
		out.append(Vector2(p.x, p.y))
	return out


## 옆판 윗선만(금색 테두리 관 경로)
static func rim_path() -> PackedVector3Array:
	var pts: PackedVector3Array = PackedVector3Array([_v(1.2, 0.98)])
	var cur: Vector3 = pts[0]
	for s: Array in [
		[_v(1.05, 0.98), _v(0.7, 0.9), _v(0.35, 0.92)],
		[_v(0.0, 0.94), _v(-0.35, 0.98), _v(-0.6, 1.05)],
		[_v(-0.85, 1.12), _v(-0.92, 1.62), _v(-1.1, 1.78)],
		[_v(-1.28, 1.92), _v(-1.48, 1.78), _v(-1.44, 1.52)],
	]:
		pts.append_array(Shapes.bezier(cur, s[0], s[1], s[2], 15))
		cur = s[2]
	return pts


## 썰매 날: 뒤에서 앞으로 곧게, 앞에서 높이 말려 올라가 안쪽으로 감긴다
static func runner_path() -> PackedVector3Array:
	var ctrl: PackedVector3Array = PackedVector3Array([
		_v(-1.5, 0.12), _v(-1.35, 0.04), _v(-0.6, 0.03), _v(0.4, 0.03), _v(1.15, 0.05), _v(1.62, 0.22),
		_v(1.82, 0.55), _v(1.74, 0.86), _v(1.52, 0.9), _v(1.44, 0.72), _v(1.56, 0.62)])
	return Shapes.catmull(ctrl, 80)


static func create() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "sleighModel"
	var red: StandardMaterial3D = Shapes.mat("#b3262e", 0.5, 0.05)
	var inner: StandardMaterial3D = Shapes.mat("#7a1820", 0.8)
	var gold: StandardMaterial3D = Shapes.mat("#e0b64e", 0.3, 0.75)
	var velvet: StandardMaterial3D = Shapes.mat("#1f5a3a", 0.95)
	var wood: StandardMaterial3D = Shapes.mat("#5a3a24", 0.8)
	# 옆판 두 장
	var side_mesh: ArrayMesh = Shapes.extrude(side_outline(), 0.08, 0.03)
	var rim_mesh: ArrayMesh = Shapes.tube(rim_path(), 0.035, 6)
	var wave: PackedVector3Array = PackedVector3Array()
	for i: int in 49:
		var u: float = i / 48.0
		wave.append(Vector3(-0.95 + u * 1.75, 0.68 + sin(u * PI * 5) * 0.06 * sin(u * PI), 0))
	var swirl_mesh: ArrayMesh = Shapes.tube(Shapes.catmull(wave, 96), 0.022, 5)
	for s: float in [-1.0, 1.0]:
		Shapes.put(g, side_mesh, red, Vector3(0, 0, HALF_W - 0.04 if s > 0 else -HALF_W - 0.04))
		Shapes.put(g, rim_mesh, gold, Vector3(0, 0, s * (HALF_W + 0.07)))
		Shapes.put(g, swirl_mesh, gold, Vector3(0, 0, s * (HALF_W + 0.075)))
		for x: float in [-1.02, 0.87]:
			Shapes.put(g, Shapes.sphere(0.045, 10, 8), gold, Vector3(x, 0.68, s * (HALF_W + 0.075)))
		Shapes.put(g, Shapes.box(2.3, 0.05, 0.03), gold, Vector3(-0.15, BODY_Y + 0.09, s * (HALF_W + 0.07)))  # 아래 금띠
	# 바닥·앞판·등판(안쪽은 어두운 빨강)
	Shapes.put(g, Shapes.box(2.3, 0.1, HALF_W * 2), inner, Vector3(-0.15, BODY_Y + 0.05, 0))
	Shapes.put(g, Shapes.rounded_box(0.08, 0.62, HALF_W * 2), red, Vector3(1.1, 0.72, 0), Vector3(0, 0, -0.55))
	Shapes.put(g, Shapes.rounded_box(0.16, 1.2, HALF_W * 2), red, Vector3(-1.28, 1.08, 0), Vector3(0, 0, -0.12))
	# 좌석 쿠션 + 등 쿠션(초록 벨벳)과 단추
	Shapes.put(g, Shapes.rounded_box(0.78, 0.2, HALF_W * 2 - 0.06), velvet, Vector3(-0.72, 0.62, 0))
	Shapes.put(g, Shapes.rounded_box(0.16, 0.72, HALF_W * 2 - 0.1), velvet, Vector3(-1.12, 1.04, 0), Vector3(0, 0, -0.12))
	for z: float in [-0.3, 0.0, 0.3]:
		Shapes.put(g, Shapes.sphere(0.03, 8, 6), gold, Vector3(-1.03, 1.08, z))
	# 날 두 줄 + 몸체를 받치는 받침대(앞·가운데·뒤)
	var runner_mesh: ArrayMesh = Shapes.tube(runner_path(), 0.05, 8)
	for s: float in [-1.0, 1.0]:
		var runner: MeshInstance3D = Shapes.put(g, runner_mesh, gold, Vector3(0, 0, s * (HALF_W - 0.02)))
		runner.name = "runnerSouth" if s > 0 else "runnerNorth"  # 프롤로그: 남쪽 날 나사가 빠져 덜컹거린다
		for x: float in [-1.0, -0.2, 0.7]:
			Shapes.put(g, Shapes.cyl(0.03, 0.035, BODY_Y - 0.03, 6), gold, Vector3(x, (BODY_Y + 0.03) / 2, s * (HALF_W - 0.02)))
	for x: float in [-1.0, 0.7]:
		Shapes.put(g, Shapes.cyl(0.03, 0.03, HALF_W * 2, 6), wood, Vector3(x, 0.2, 0), Vector3(PI / 2, 0, 0))
	# 앞쪽 발 놓는 곳 양 구석에 실려 있던 작은 선물 둘
	_gift(g, 0.26, 0.22, 0.26, "#2f7a4f", "#f0d060", 0.72, -0.36, 0.3)
	_gift(g, 0.22, 0.18, 0.22, "#f3f0e8", "#c0303a", 0.78, 0.38, -0.4)
	Shapes.cast_shadows(g)
	return g


static func _gift(g: Node3D, w: float, h: float, d: float, c: String, rib: String, x: float, z: float, rot: float) -> void:
	var b: Node3D = Node3D.new()
	Shapes.put(b, Shapes.box(w, h, d), Shapes.mat(c, 0.7))
	var rm: StandardMaterial3D = Shapes.mat(rib, 0.5)
	Shapes.put(b, Shapes.box(w + 0.01, h + 0.01, 0.05), rm)
	Shapes.put(b, Shapes.box(0.05, h + 0.01, d + 0.01), rm)
	b.position = Vector3(x, BODY_Y + 0.1 + h / 2, z)
	b.rotation.y = rot
	g.add_child(b)
