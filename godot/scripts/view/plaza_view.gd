# 광장 소품(웹판 src/scene/plaza.ts). Kenney 모델(CC0)과 직접 만든 모형으로, 배치는 data_plaza.json(PLAZA_PROPS)을 따른다.
class_name PlazaView
extends RefCounted

## 요정을 가리면 잠시 흐려지는 큰 물체(화단은 낮아서 뺀다)
const FADEABLE: PackedStringArray = ["cabin", "workshop", "shed", "pine", "tree", "clockTower", "sleigh", "santa", "lamp", "gate"]
## 장면이 움직이거나 숨기는 물체(StaticBatch가 저마다 따로 합친다)
const MOVING: Array[String] = ["stall", "snowman", "tree", "sleigh", "runnerSouth", "runnerNorth", "snowPile", "santa"]
const SNOW: String = "#f7fbff"


static func _plaza(key: String) -> Variant:
	return GameData.get_value("data_plaza", key)


static func _town(key: String) -> Variant:
	return GameData.get_value("data_townScale", key)


static func _scaled(o: Node3D, k: float) -> Node3D:
	o.scale *= k
	return o


static func sleigh() -> Node3D:
	var g: Node3D = Node3D.new()
	g.add_child(SleighModel.create())
	# 눈에 처박힌 각도(5·6장은 이 각도를 풀어 바로 세운다)
	g.rotation.z = 0.28
	g.position.y = 0.25
	return g


static func snow_pile(r: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var snow: StandardMaterial3D = Shapes.mat(SNOW, 1.0)
	Shapes.put(g, Shapes.sphere(r, 20, 12), snow, Vector3.ZERO, Vector3.ZERO, Vector3(1, 0.38, 1))
	for l: Array in [[1.4, 0.9, 0.9], [-1.5, 0.6, 0.8], [0.4, -1.5, 1.0]]:
		Shapes.put(g, Shapes.sphere(l[2], 14, 10), snow, Vector3(l[0], 0, l[1]), Vector3.ZERO, Vector3(1, 0.45, 1))
	return g


## 썰매 옆 산타 자리 표시(기본 도형. 장면의 산타 연출은 SantaView가 따로 한다)
static func santa() -> Node3D:
	var g: Node3D = Node3D.new()
	var red: StandardMaterial3D = Shapes.mat("#c42b30")
	Shapes.put(g, Shapes.cyl(0.42, 0.55, 1.1, 16), red, Vector3(0, 0.55, 0))
	Shapes.put(g, RigProps.torus_flat(0.47, 0.06, 20), Shapes.mat("#2a1d14"), Vector3(0, 0.55, 0))
	Shapes.put(g, Shapes.sphere(0.3, 16, 12), Shapes.mat("#f3cfb0"), Vector3(0, 1.38, 0))
	Shapes.put(g, Shapes.cyl(0.0, 0.28, 0.5, 14), Shapes.mat("#f8f8f8"), Vector3(0, 1.15, 0.15), Vector3(PI, 0, 0))
	Shapes.put(g, Shapes.cyl(0.0, 0.3, 0.55, 16), red, Vector3(0, 1.8, -0.03))
	Shapes.put(g, Shapes.sphere(0.08, 10, 8), Shapes.mat("#f8f8f8"), Vector3(0, 2.08, -0.05))
	g.rotation.y = -0.9  # 썰매 쪽을 본다
	return g


## 웹판 rand(): 시드 7에서 16807배 나머지(같은 모양이 나오게)
class Lcg:
	var state: int = 7

	func next() -> float:
		state = (state * 16807) % 2147483647
		return state / 2147483647.0


## 가운데 트리 둘레 화단: 크기·색이 조금씩 다른 둥근 돌 테두리(위에 눈) + 눈 덮인 흙 둔덕 + 트리 밑 선물 상자
static func tree_bed(r: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var rnd: Lcg = Lcg.new()
	var n: int = 26
	var tones: Array[StandardMaterial3D] = []
	for c: String in ["#8f877b", "#a29a8c", "#7f786f", "#9b8f7d"]:
		var m: StandardMaterial3D = Shapes.mat(c, 0.95)
		tones.append(m)
	var snow: StandardMaterial3D = Shapes.mat("#f6f8fc", 1.0)
	# 웹판 각진 공(정십이면체)은 낮은 다각형 공으로 갈음한다
	var stone: SphereMesh = Shapes.sphere(1.0, 6, 3)
	var cap: SphereMesh = Shapes.sphere(1.0, 10, 6, true)
	for i: int in n:
		var a: float = (float(i) / n) * TAU + rnd.next() * 0.05
		var stone_len: float = ((TAU * (r - 0.3)) / n) * (0.62 + rnd.next() * 0.08)
		var h: float = 0.26 + rnd.next() * 0.1
		var sc: Vector3 = Vector3(0.3 + rnd.next() * 0.05, h, stone_len)
		var e: Vector3 = Vector3(rnd.next() * 0.2, -a + (rnd.next() - 0.5) * 0.25, rnd.next() * 0.2)
		var at: Vector3 = Vector3(cos(a) * (r - 0.3), 0, sin(a) * (r - 0.3))
		Shapes.put(g, stone, tones[i % tones.size()], at + Vector3(0, h * 0.55, 0), e, sc)
		Shapes.put(g, cap, snow, at + Vector3(0, h * 1.25, 0), e, Vector3(sc.x * 0.95, 0.09, sc.z * 0.9))
	# 흙 위로 소복이 쌓인 눈 둔덕(가운데가 조금 높다)
	Shapes.put(g, Shapes.sphere(r - 0.4, 40, 8, true), snow, Vector3(0, 0.02, 0), Vector3.ZERO, Vector3(1, 0.55 / (r - 0.4), 1))
	# 트리 밑 선물 상자(Kenney CC0): 아래 가지 밑으로 보이게 줄기 둘레에
	var presents: Array = [
		["presentA", 1.35, 0.4, 0.75, 0.3], ["presentRound", 1.6, 1.25, 0.7, 0.0], ["presentB", 1.3, 2.3, 0.85, -0.4], ["presentLong", 1.7, 3.2, 0.8, 0.9],
		["presentA", 1.45, 4.1, 0.65, 0.2], ["presentB", 1.75, 5.0, 0.7, -0.2], ["presentRound", 1.3, 5.75, 0.6, 0.0],
	]
	for p: Array in presents:
		var o: Node3D = PropKit.clone(p[0])
		if o == null:
			continue
		o.scale = Vector3.ONE * float(p[3]) * 1.4
		o.position = Vector3(cos(p[2]) * float(p[1]), 0.32, sin(p[2]) * float(p[1]))
		o.rotation.y = float(p[4]) + float(p[2])
		g.add_child(o)
	Shapes.cast_shadows(g)
	return g


## 광장 시계탑(랜드마크): 돌 기둥 + 시계 네 면 + 눈 덮인 뾰족 지붕
static func clock_tower() -> Node3D:
	var g: Node3D = Node3D.new()
	Shapes.put(g, Shapes.box(2.2, 6.4, 2.2), Shapes.mat("#b9a38a"), Vector3(0, 3.2, 0))
	Shapes.put(g, Shapes.box(2.6, 0.3, 2.6), Shapes.mat("#8a7560"), Vector3(0, 6.5, 0))
	var face: StandardMaterial3D = Shapes.mat("#fff8e6", 0.85, 0.0, "#ffe9b0", 0.4)
	var hand: StandardMaterial3D = Shapes.mat("#2a2522")
	for i: int in 4:
		var a: float = i * PI / 2
		var f: MeshInstance3D = Shapes.put(g, Shapes.cyl(0.7, 0.7, 0.08, 24), face, Vector3(sin(a) * 1.12, 5.4, cos(a) * 1.12))
		f.basis = Basis.from_euler(Vector3(PI / 2, a, 0), EULER_ORDER_YXZ)  # 원판 축을 바깥(sin a, 0, cos a)으로
		Shapes.put(g, Shapes.box(0.06, 0.45, 0.04), hand, Vector3(sin(a) * 1.17, 5.55, cos(a) * 1.17), Vector3(0, a, 0))
		Shapes.put(g, Shapes.box(0.32, 0.06, 0.04), hand, Vector3(sin(a) * 1.17 + cos(a) * 0.14, 5.4, cos(a) * 1.17 - sin(a) * 0.14), Vector3(0, a, 0))
	Shapes.put(g, Shapes.cyl(0.0, 1.9, 2.2, 4), Shapes.mat("#7a3a2e"), Vector3(0, 7.75, 0), Vector3(0, PI / 4, 0))
	Shapes.put(g, Shapes.cyl(0.0, 1.2, 1.2, 4), Shapes.mat(SNOW, 1.0), Vector3(0, 8.25, 0), Vector3(0, PI / 4, 0))
	return g


## 사람 가로등: 눈 바닥 ~ 등불 가운데 = 요정 키 × 7. 받침 · 가는 기둥 · 장식 고리 · 등불 상자 · 눈 얹힌 갓 · 바닥 빛 웅덩이
static func town_lamp() -> Node3D:
	var g: Node3D = Node3D.new()
	var town: Dictionary = _town("TOWN")
	var iron: StandardMaterial3D = Shapes.mat("#2f3340", 0.6, 0.3)
	var top: float = town["lampLight"]
	var r: float = float(town["lampPoleDiameter"]) / 2.0
	Shapes.put(g, Shapes.cyl(r * 2.2, r * 2.8, 0.55, 12), iron, Vector3(0, 0.275, 0))
	Shapes.put(g, Shapes.cyl(r * 0.8, r, top - 0.9, 10), iron, Vector3(0, 0.55 + (top - 0.9 - 0.55) / 2 + 0.275, 0))
	Shapes.put(g, RigProps.torus_flat(r * 2, r * 0.35, 14), iron, Vector3(0, top - 0.75, 0))
	var glass: StandardMaterial3D = Shapes.mat("#fff1c2", 0.85, 0.0, "#ffd98a", 1.3)
	Shapes.put(g, Shapes.box(0.42, 0.62, 0.42), glass, Vector3(0, top, 0))
	for c: Vector2 in [Vector2(-0.22, -0.22), Vector2(0.22, -0.22), Vector2(-0.22, 0.22), Vector2(0.22, 0.22)]:
		Shapes.put(g, Shapes.box(0.05, 0.7, 0.05), iron, Vector3(c.x, top, c.y))
	Shapes.put(g, Shapes.cyl(0.0, 0.42, 0.34, 4), iron, Vector3(0, top + 0.5, 0), Vector3(0, PI / 4, 0))
	Shapes.put(g, Shapes.cyl(0.0, 0.3, 0.16, 4), Shapes.mat(SNOW, 1.0), Vector3(0, top + 0.62, 0), Vector3(0, PI / 4, 0))
	var pool: MeshInstance3D = PropKit.warm_pool(3.4)
	pool.position.y = 0.025
	g.add_child(pool)
	return g


## 사람 벤치: 앉는 면 = 요정 어깨~정수리, 폭 = 요정 키 × 3.6(폭과 높이 배율을 따로)
static func town_bench() -> Node3D:
	var k: Node3D = PropKit.clone("bench")
	var s: Dictionary = _town("BENCH_SCALE")
	k.scale = Vector3(s["x"], s["y"], s["z"])
	return k


## 가운데 큰 마을 트리: 4장 할머니네 트리와 같은 방식(GrandTree)으로 짓는다. 광장 트리는 처음부터 불이 켜져 있다.
## 키 9.6·밑 반지름 2.3(가지 끝·장식 공이 화단 판정 반지름 3.2 안에 들게, 웹판 VILLAGE_TREE)
static func plaza_tree(detail: String) -> Node3D:
	var t: GrandTree = GrandTree.create({
		"low": detail == "low", "height": 9.6, "baseR": 2.3, "bottom": 1.2,
		"wires": [{"color": "yellow", "off": "#4a3d1e"}, {"color": "red", "off": "#4a1f1c"}, {"color": "blue", "off": "#1f3347"}],
	})
	# 광장은 가로등·창 불빛이 이미 밝다: 트리 앞 따뜻한 빛은 은은하게
	t.light_max = 0.0 if detail == "low" else 10.0
	t.set_lit(1.0)
	t.name = "villageTree"
	return t


static func build(p: Dictionary, lamp_lights: Dictionary, detail: String) -> Node3D:
	var kind: String = p["kind"]
	match kind:
		"sleigh":
			return _scaled(sleigh(), 1.8)  # 산타(사람 어른)가 앉을 크기
		"snowPile":
			return _scaled(snow_pile(2.2), (float(p.get("r", 2.2)) / 2.2) * 1.25)  # 썰매 앞이 처박힌 눈둑
		"santa":
			return _scaled(santa(), 2.05)  # 사람 어른: 요정 키의 약 4배
		"clockTower":
			return _scaled(clock_tower(), 2.5)
		"tree":
			return plaza_tree(detail)
		"treeBed":
			return tree_bed(float(p.get("r", 3.2)))
		"pine":
			# 크기는 가지 반지름 r에 맞춘다(광장 소나무 r 2.9 = 배율 5.4, 마을 거리의 작은 소나무는 r 1.2)
			return PropKit.prop("treeSnowB" if float(p["x"]) + float(p["z"]) > 0 else "treeSnowA", 5.4 * float(p.get("r", 2.9)) / 2.9)
		"cabin":
			# 집 모양은 회전 전 기준(앞 = +z)으로 만들고, 배치 때 rotY로 돌린다.
			# 마을 꾸밈: 집마다 창 모양·굴뚝 자리·전구 차례·통나무 색이 조금씩 다르다(이름으로 정해 늘 같다)
			var seed_v: int = int(p["seed"]) if p.has("seed") else house_seed(String(p["id"]))
			var tint: String = ["#d8c2ad", "#e2c6a8", "#cdb9a8", "#dcbfa2"][seed_v % 4]
			return PropKit.build_cabin({"depth": int(p.get("cells", 2)), "wreath": true, "scale": _town("KENNEY_HOUSE_SCALE"), "tint": tint, "village": {"seed": seed_v, "low": detail == "low"}})
		"gate":
			return street_gate(float(p.get("w", 10.0)))
		"bench":
			return town_bench()
		"workshop":
			# 요정 공방: 요정 크기 통나무집(문 = 요정 키의 약 2.1배), 창은 따뜻한 노랑
			var ws_d: Dictionary = _plaza("WORKSHOP")
			var s: float = ws_d["scale"]
			var g: Node3D = Node3D.new()
			g.add_child(PropKit.build_cabin({"depth": 2, "wreath": true, "scale": s, "knob": ws_d["knob"], "warm": "#ffd463", "tint": "#dcc4ae", "village": {"seed": 11, "low": detail == "low"}}))
			var board: Node3D = WorkshopProps.sign_board()
			board.position = Vector3(-s / 2, s * 0.93, 1.2 * s + 0.25)
			g.add_child(board)
			return g
		"workbench":
			var wb: Dictionary = _plaza("WORKBENCH")
			return WorkshopProps.workbench(wb["w"], wb["d"], wb["h"])
		"shed":
			return WorkshopProps.shed(float(p.get("w", 3.4)), float(p.get("d", 2.4)))
		"snowman":
			return PropKit.prop("snowman", 1.5)  # 요정 키보다 조금 크게
		"candyCane":
			return PropKit.prop("candyCane", 2.6)  # 요정 키쯤
		"lamp":
			var lamp: Node3D = town_lamp()
			# 빛은 세 개까지만, 낮음 품질에서는 없음(점광원이 낮음 FPS를 가장 많이 깎았다). 바닥 빛 웅덩이는 남긴다
			if int(lamp_lights["n"]) < int(lamp_lights["max"]):
				var light: OmniLight3D = OmniLight3D.new()
				light.light_color = Color("#ffd98a")
				light.light_energy = 2.2
				light.omni_range = 13.0
				light.omni_attenuation = 1.6
				light.position.y = float(_town("TOWN")["lampLight"])
				lamp.add_child(light)
			lamp_lights["n"] = int(lamp_lights["n"]) + 1
			return lamp
	push_error("광장 소품 종류를 모름: %s" % kind)
	return Node3D.new()


## 웹판 plaza.ts: 집 이름 → 꾸밈 시드((h * 31 + 글자) 32비트, 처음 7)
static func house_seed(id: String) -> int:
	var h: int = 7
	for i: int in id.length():
		h = (h * 31 + id.unicode_at(i)) & 0xFFFFFFFF
	return h


## 거리 끝 대문(1장 돌 아치로 가는 길, 아직 닫혀 있다): 눈 얹은 돌기둥 둘 + 돌 아치 + 닫힌 나무 대문 두 짝 + 화환.
## 양옆은 낮은 돌담으로 거리 폭(w)을 막는다. 원점 = 대문 가운데 바닥, 앞(+z) = 거리 쪽
static func street_gate(w: float) -> Node3D:
	var g: Node3D = Node3D.new()
	var stone: StandardMaterial3D = Shapes.mat("#a59d90", 0.95)
	var dark: StandardMaterial3D = Shapes.mat("#8a8276", 0.95)
	var snow: StandardMaterial3D = Shapes.mat(SNOW, 1.0)
	var wood: StandardMaterial3D = Shapes.mat("#7a4a2c", 0.85)
	var wood_dark: StandardMaterial3D = Shapes.mat("#5c361f", 0.9)
	var span: float = 3.4  # 대문 반폭
	var post_h: float = 5.2
	for sx: float in [-1.0, 1.0]:
		Shapes.put(g, Shapes.box(1.3, post_h, 1.3), stone, Vector3(sx * (span + 0.65), post_h / 2, 0))
		Shapes.put(g, Shapes.box(1.5, 0.3, 1.5), dark, Vector3(sx * (span + 0.65), post_h + 0.15, 0))
		Shapes.put(g, Shapes.box(1.4, 0.22, 1.4), snow, Vector3(sx * (span + 0.65), post_h + 0.4, 0))
		# 양옆 낮은 돌담(거리 끝까지)
		var wl: float = w / 2 - span - 1.3
		if wl > 0.1:
			Shapes.put(g, Shapes.box(wl, 1.5, 0.9), stone, Vector3(sx * (span + 1.3 + wl / 2), 0.75, 0))
			Shapes.put(g, Shapes.box(wl + 0.1, 0.18, 1.0), snow, Vector3(sx * (span + 1.3 + wl / 2), 1.58, 0))
	# 아치: 반원 돌 조각
	var n: int = 11
	for i: int in n:
		var a: float = PI * (float(i) + 0.5) / n
		var r: float = span + 0.45
		Shapes.put(g, Shapes.box(0.9, (PI * r) / n + 0.06, 1.1), stone if i % 2 == 0 else dark, Vector3(cos(a) * r, post_h - 0.3 + sin(a) * r, 0), Vector3(0, 0, a))
	Shapes.put(g, Shapes.box(1.6, 0.3, 1.2), snow, Vector3(0, post_h - 0.3 + span + 0.45 + 0.5, 0))
	# 닫힌 나무 대문 두 짝(세로 널 + 가로 띠)
	for sx: float in [-1.0, 1.0]:
		var leaf: Node3D = Node3D.new()
		leaf.position = Vector3(sx * span / 2, 0, 0)
		for k: int in 5:
			var x: float = -span / 2 + span / 10 + k * span / 5
			Shapes.put(leaf, Shapes.box(span / 5 - 0.06, 3.6 + (0.25 if k % 2 == 0 else 0.0), 0.16), wood, Vector3(x, 1.85, 0))
		for y: float in [0.8, 2.9]:
			Shapes.put(leaf, Shapes.box(span - 0.1, 0.22, 0.2), wood_dark, Vector3(0, y, 0.06))
		g.add_child(leaf)
	# 대문 가운데 화환(Kenney 화환 벽 조각 대신 고리 모양)
	Shapes.put(g, RigProps.torus_flat(0.55, 0.16, 18), Shapes.mat("#2f6b3a", 0.9), Vector3(0, 2.6, 0.2), Vector3(PI / 2, 0, 0))
	Shapes.put(g, Shapes.box(0.36, 0.22, 0.1), Shapes.mat("#c42b30", 0.8), Vector3(0, 2.15, 0.3))
	# 대문 위 등불 둘
	for sx: float in [-1.0, 1.0]:
		var l: Node3D = PropKit.clone("lanternHanging")
		if l != null:
			l.scale = Vector3.ONE * 2.2
			l.position = Vector3(sx * (span + 0.65), post_h - 0.6, 0.65)
			g.add_child(l)
		var pool: MeshInstance3D = PropKit.warm_pool(2.6)
		pool.position = Vector3(sx * (span + 0.65), 0.02, 2.0)
		g.add_child(pool)
	Shapes.cast_shadows(g)
	return g


## 광장 전체. detail: "normal" | "low". village: 광장 + 마을 거리(data_village)
static func create(detail: String = "normal", village: bool = false) -> Node3D:
	var root: Node3D = Node3D.new()
	root.name = "Plaza"
	# 바깥 눈밭은 걸을 수 있는 곳(마을이면 거리 끝까지)보다 넉넉히
	var b: Dictionary = GameData.get_value("data_village", "VILLAGE_BOUNDS") if village else _plaza("PLAZA_BOUNDS")
	var w: float = float(b["maxX"]) - float(b["minX"])
	var d: float = float(b["maxZ"]) - float(b["minZ"])
	var pr: float = _plaza("PLAZA_R")
	# 둥근 광장 바닥(돌 포장 위 다져진 눈)과 그 바깥의 푹 쌓인 눈밭(조금 더 푸르다)
	var ground: MeshInstance3D = Shapes.put(root, Shapes.cyl(pr + 0.2, pr + 0.2, 0.4, 72), Shapes.mat("#fbf8f2", 0.95), Vector3(0, -0.2, 0))
	ground.name = "Ground"
	ground.set_meta("flat", true)
	var apron_mesh: PlaneMesh = PlaneMesh.new()
	apron_mesh.size = Vector2(w + 160, d + 160)
	var cx: float = (float(b["maxX"]) + float(b["minX"])) / 2
	var cz: float = (float(b["maxZ"]) + float(b["minZ"])) / 2
	var apron: MeshInstance3D = Shapes.put(root, apron_mesh, Shapes.mat("#e6edf6", 1.0), Vector3(cx, -0.02, cz))
	apron.name = "Apron"
	apron.set_meta("flat", true)
	PlazaDressing.apply_snow_surface([ground.material_override, apron.material_override], detail)
	root.add_child(PlazaDressing.create(detail, village))
	var lamp_lights: Dictionary = {"n": 0, "max": 0 if detail == "low" else 3}
	var props: Array = GameData.get_value("data_village", "VILLAGE_PROPS") if village else _plaza("PLAZA_PROPS")
	for p: Dictionary in props:
		var o: Node3D = build(p, lamp_lights, detail)
		o.position.x = p["x"]
		o.position.z = p["z"]
		if p.has("rotY"):
			o.rotation.y += float(p["rotY"])
		o.name = String(p["id"])
		if FADEABLE.has(String(p["kind"])):
			o.set_meta("fadeable", true)
		root.add_child(o)
	return root
