# 요정 공방 골목 소품(웹판 src/scene/workshop.ts, 직접 제작): 낮은 작업대, 길가 창고, 공방 간판.
# 모두 요정 크기에 맞춘다. 원점 = 바닥 가운데, 앞(+z)이 광장 쪽.
class_name WorkshopProps
extends RefCounted


static func _wood() -> StandardMaterial3D:
	return Shapes.mat("#8a5a3a")


static func _wood_dark() -> StandardMaterial3D:
	return Shapes.mat("#5e3b25")


static func _snow() -> StandardMaterial3D:
	return Shapes.mat("#fbf8f2", 1.0)


## 포장지 무늬(빨강 바탕 + 흰 점)
static func wrapping_paper() -> ImageTexture:
	var img: Image = Shapes.image(128, 128, Color("#d23a3a"))
	var y: int = 8
	while y < 128:
		var x: int = 20 if (y / 24) % 2 == 1 else 8
		while x < 128:
			Shapes.fill_ellipse(img, x, y, 3.2, 3.2, Color("#fff4e0"))
			x += 24
		y += 24
	return Shapes.texture(img)


## 리본 묶은 작은 선물 상자
static func wrapped(w: float, h: float, d: float, body: String, ribbon: String) -> Node3D:
	var g: Node3D = Node3D.new()
	Shapes.put(g, Shapes.rounded_box(w, h, d), Shapes.mat(body), Vector3(0, h / 2, 0))
	var r: StandardMaterial3D = Shapes.mat(ribbon, 0.5)
	Shapes.put(g, Shapes.box(w + 0.01, h + 0.01, 0.06), r, Vector3(0, h / 2, 0))
	Shapes.put(g, Shapes.box(0.06, h + 0.01, d + 0.01), r, Vector3(0, h / 2, 0))
	Shapes.put(g, RigProps.torus_flat(0.07, 0.025, 10), r, Vector3(0, h + 0.05, 0))  # 웹판 고리를 x축 90° 눕힌 것
	return g


## 낮은 작업대(요정 허리~가슴 높이). 위: 펼친 포장지·두루마리·리본 실패·가위. 아래 선반과 썰매 쪽 옆: 포장 끝난 선물
static func workbench(w: float, d: float, h: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var wood: StandardMaterial3D = _wood()
	var dark: StandardMaterial3D = _wood_dark()
	Shapes.put(g, Shapes.box(w, 0.12, d), wood, Vector3(0, h - 0.06, 0))  # 상판
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			Shapes.put(g, Shapes.box(0.12, h - 0.12, 0.12), dark, Vector3(sx * (w / 2 - 0.1), (h - 0.12) / 2, sz * (d / 2 - 0.1)))
	Shapes.put(g, Shapes.box(w - 0.2, 0.08, d - 0.15), dark, Vector3(0, 0.28, 0))  # 아래 선반
	# 펼친 포장지: 상판 위에 넓게, 앞쪽으로 살짝 늘어진다
	var paper: StandardMaterial3D = Shapes.tex_mat(wrapping_paper(), 0.7, Vector2.ONE, true)
	var sheet: PlaneMesh = PlaneMesh.new()
	sheet.size = Vector2(1.3, d * 0.85)
	Shapes.put(g, sheet, paper, Vector3(-0.35, h + 0.005, 0))
	var flap: QuadMesh = QuadMesh.new()
	flap.size = Vector2(1.3, 0.35)
	Shapes.put(g, flap, paper, Vector3(-0.35, h - 0.17, d / 2 + 0.005))
	# 두루마리 둘(빨강·초록), 리본 실패(금색·하늘색), 가위
	for r: Array in [["#d23a3a", 0.55], ["#2f8a4a", 0.78]]:
		Shapes.put(g, Shapes.cyl(0.09, 0.09, d * 0.8, 12), Shapes.mat(r[0]), Vector3(r[1], h + 0.09, 0), Vector3(PI / 2, 0, 0))
	for s: Array in [["#e8b83a", 1.05, -0.2], ["#6fb8e8", 1.05, 0.15]]:
		Shapes.put(g, Shapes.cyl(0.09, 0.09, 0.1, 14), Shapes.mat(s[0], 0.4), Vector3(s[1], h + 0.05, s[2]))
	var tail: QuadMesh = QuadMesh.new()
	tail.size = Vector2(0.06, 0.5)
	var tail_mat: StandardMaterial3D = Shapes.mat("#e8b83a")
	tail_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	Shapes.put(g, tail, tail_mat, Vector3(1.12, h - 0.2, 0.15 + d / 2 - 0.4), Vector3(0, 0.3, 0))
	var sc: Node3D = Node3D.new()
	Shapes.put(sc, Shapes.box(0.28, 0.015, 0.03), Shapes.mat("#c8ced8", 0.3, 0.6), Vector3(0.1, 0, 0))
	Shapes.put(sc, RigProps.torus_flat(0.04, 0.012, 10), Shapes.mat("#d23a3a"), Vector3(-0.06, 0, 0.03))
	sc.position = Vector3(-0.2, h + 0.02, 0.25)
	sc.rotation.y = 0.5
	g.add_child(sc)
	# 포장이 끝난 선물: 아래 선반과 썰매 쪽(+x) 바닥에 쌓인다
	var done: Array = [
		[-0.7, 0.32, 0.0, 0.45, 0.35, 0.4, "#2f8a4a", "#e8b83a"],
		[-0.15, 0.32, 0.05, 0.4, 0.3, 0.35, "#3a6fd0", "#fff4e0"],
		[0.45, 0.32, -0.05, 0.5, 0.38, 0.4, "#e8b83a", "#d23a3a"],
		[w / 2 + 0.35, 0.0, 0.1, 0.55, 0.45, 0.5, "#d23a3a", "#fff4e0"],
		[w / 2 + 0.4, 0.45, 0.05, 0.4, 0.32, 0.36, "#7a4ad0", "#e8b83a"],
		[w / 2 + 0.85, 0.0, 0.35, 0.42, 0.36, 0.42, "#2f8a4a", "#d23a3a"],
	]
	for e: Array in done:
		var b: Node3D = wrapped(e[3], e[4], e[5], e[6], e[7])
		b.position = Vector3(e[0], e[1], e[2])
		b.rotation.y = fmod(float(e[0]) * 7.0, 0.5)  # 웹판 (x * 7) % 0.5(음수는 음수로 남는다)
		g.add_child(b)
	return g


## 길가 낮은 창고(요정 크기): 판자 벽 + 한쪽으로 기운 지붕 + 지붕 위 눈 + 작은 문 + 옆 장작 더미
static func shed(w: float, d: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var h: float = 1.9
	var img: Image = Shapes.image(64, 64, Color("#9a6a45"))
	var x: int = 0
	while x < 64:
		Shapes.fill_rect(img, x, 0, 2, 64, Color("#7d5435"))
		x += 11
	var wall: StandardMaterial3D = Shapes.tex_mat(Shapes.texture(img), 0.9)
	# 웹판 BoxGeometry 면마다 UV 0~1 × repeat(w / 1.2, 1)
	wall.uv1_scale = Vector3(w / 1.2 * 3.0, 2.0, 1.0)  # Godot BoxMesh는 한 그림에 면 여섯 장(3 × 2)을 펼친다
	Shapes.put(g, Shapes.box(w, h, d), wall, Vector3(0, h / 2, 0))
	Shapes.put(g, Shapes.box(w + 0.5, 0.14, d + 0.7), _wood_dark(), Vector3(0, h + 0.25, 0.05), Vector3(0.2, 0, 0))
	Shapes.put(g, Shapes.rounded_box(w + 0.4, 0.22, d + 0.55), _snow(), Vector3(0, h + 0.4, 0.02), Vector3(0.2, 0, 0))
	Shapes.put(g, Shapes.box(0.8, 1.3, 0.05), _wood_dark(), Vector3(-w / 4, 0.65, d / 2 + 0.03))  # 작은 문
	var log_mat: StandardMaterial3D = Shapes.mat("#7a4f2e")
	for i: int in 3:
		for j: int in 3 - i:
			Shapes.put(g, Shapes.cyl(0.13, 0.13, 0.9, 8), log_mat, Vector3(w / 2 + 0.25 + j * 0.27 + i * 0.13, 0.13 + i * 0.23, 0.2), Vector3(PI / 2, 0, 0))
	return g


## 공방 간판: 문 위에 매단 판(포장된 선물 그림, 글자 없음)
static func sign_board() -> Node3D:
	var g: Node3D = Node3D.new()
	var img: Image = Shapes.image(128, 96, Color("#f3e3c3"))
	var frame: Color = Color("#6b4428")
	Shapes.fill_rect(img, 0, 88, 128, 8, frame)
	Shapes.fill_rect(img, 0, 0, 8, 96, frame)
	Shapes.fill_rect(img, 120, 0, 8, 96, frame)
	Shapes.fill_rect(img, 0, 0, 128, 8, frame)
	Shapes.fill_rect(img, 38, 34, 52, 42, Color("#d23a3a"))
	var gold: Color = Color("#e8b83a")
	Shapes.fill_rect(img, 60, 34, 8, 42, gold)
	Shapes.fill_rect(img, 38, 50, 52, 8, gold)
	Shapes.fill_ellipse(img, 56, 28, 10, 7, gold, -0.4)
	Shapes.fill_ellipse(img, 72, 28, 10, 7, gold, 0.4)
	var wood: StandardMaterial3D = _wood()
	Shapes.put(g, Shapes.box(1.2, 0.9, 0.08), wood)
	# 앞면(+z)에만 그림: 얇은 판을 앞에 붙인다
	var face: QuadMesh = QuadMesh.new()
	face.size = Vector2(1.2, 0.9)
	Shapes.put(g, face, Shapes.tex_mat(Shapes.texture(img), 0.8), Vector3(0, 0, 0.041))
	Shapes.put(g, Shapes.rounded_box(1.25, 0.1, 0.16), _snow(), Vector3(0, 0.5, 0))
	return g
