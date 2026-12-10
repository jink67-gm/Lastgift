# 4단계: 광장 소품(웹판 src/scene/plaza.ts)과 광장 걷기 장면.
extends TestCase


## 소품 26개가 데이터 자리·이름 그대로 놓이고, 가로등 빛은 셋만
func test_plaza_props_placed() -> void:
	var root: Node3D = PlazaView.create("normal")
	var props: Array = GameData.get_value("data_plaza", "PLAZA_PROPS")
	for p: Dictionary in props:
		var o: Node3D = root.get_node_or_null(String(p["id"])) as Node3D
		truthy(o != null, "소품 %s" % p["id"])
		if o == null:
			continue
		near(o.position.x, float(p["x"]), "%s x" % p["id"], 4)
		near(o.position.z, float(p["z"]), "%s z" % p["id"], 4)
		eq(o.has_meta("fadeable"), PlazaView.FADEABLE.has(String(p["kind"])), "%s 흐려지기" % p["id"])
	eq(_lit(root), 4, "가로등 빛 셋 + 트리 앞 빛")
	var low: Node3D = PlazaView.create("low")
	eq(_lit(low), 0, "낮음 품질은 빛 없음")
	low.free()
	# 썰매 모형(배율 전): 날 뒤 -1.5 ~ 앞 말림 1.82(+관 굵기), 폭은 옆판·장식까지 ±0.75 안(웹판 모형과 같은 치수)
	var model: Node3D = SleighModel.create()
	var b: AABB = load("res://tests/unit/test_props.gd").bounds(model, model)
	truthy(b.position.x > -1.62 and b.position.x < -1.5 and b.end.x > 1.82 and b.end.x < 1.95, "썰매 길이 %s" % b)
	truthy(b.size.z < 1.6, "썰매 폭 %.3f" % b.size.z)
	model.free()
	# 큰 트리: 가지 꼭대기 9.1 + 별(9.1 + 0.95 + 뿔 0.62 = 10.67, 웹판과 같다)
	var tree: AABB = load("res://tests/unit/test_props.gd").bounds(root, root.get_node("tree"))
	near(tree.end.y, 10.67, "트리 키(별 끝)", 2)
	root.free()


## 옆판 윤곽은 닫힌 다각형이고 밀어 만든 판은 앞뒤 면이 있다
func test_sleigh_shapes() -> void:
	var poly: PackedVector2Array = SleighModel.side_outline()
	truthy(poly.size() > 100, "윤곽 점 수")
	truthy(not Geometry2D.triangulate_polygon(poly).is_empty(), "윤곽 삼각형 나누기")
	var m: ArrayMesh = Shapes.extrude(poly, 0.08, 0.03)
	var ab: AABB = m.get_aabb()
	near(ab.position.z, -0.03, "판 뒤", 4)
	near(ab.end.z, 0.11, "판 앞", 4)
	truthy(ab.end.y > 1.8 and ab.end.y < 2.0, "등받이 높이")


## 걷기 장면: 오른쪽 키를 누르면 화면 오른쪽(카메라 45°)으로 가고 충돌체 안에 들어가지 않는다
func test_walk_scene_moves() -> void:
	var s: Node3D = (load("res://scenes/plaza_walk.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	var x0: float = s.player["x"]
	var z0: float = s.player["z"]
	s.keys.keydown("KeyD")
	for i: int in 30:
		s._process(1.0 / 60.0)
	s.keys.keyup("KeyD")
	var dx: float = float(s.player["x"]) - x0
	var dz: float = float(s.player["z"]) - z0
	truthy(dx > 0.3 and dz < -0.3, "오른쪽 = +x·-z 대각선 (%.2f, %.2f)" % [dx, dz])
	near(s.elf.position.x, float(s.player["x"]), "요정 화면 자리", 6)
	for c: Dictionary in s.world["colliders"]:
		truthy(not Collision.overlaps(s.player, Player.ELF_RADIUS - 1e-3, c), "충돌체 밖")
	s.free()


## 선물: 가까운 스케치북을 들고 다른 곳에 내려놓는다. 재봉틀 상자는 충돌체라 들어갈 수 없고, 들 수도 없다
func test_walk_scene_carry() -> void:
	var s: Node3D = (load("res://scenes/plaza_walk.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	s.player = {"x": 5.5, "z": 2.4, "facing": PI, "moving": false}
	s.keys.keydown("KeyE")
	s._process(1.0 / 60.0)
	s.keys.keyup("KeyE")
	eq(s._held().get("id", ""), "sketchbook", "스케치북을 든다")
	truthy(s.ring.visible == false, "들고 있으면 대상 고리 없음")
	var book: Node3D = s.gift_views["sketchbook"]
	for i: int in 20:
		s._process(1.0 / 60.0)
	truthy(book.position.y > 0.4, "손 위 높이 %.2f" % book.position.y)
	s.player = {"x": 2.0, "z": 6.0, "facing": 0.0, "moving": false}
	s.keys.keydown("KeyE")
	s._process(1.0 / 60.0)
	s.keys.keyup("KeyE")
	var it: Dictionary = JS.find_by(s.items, "id", "sketchbook")
	eq(it["carriedBy"], null, "내려놓는다")
	truthy(float(it["z"]) > 6.0, "앞에 놓인다")
	eq(s.action_log, ["pick", "drop"] as Array[String], "행동 기록")
	# 재봉틀 상자 앞: 무거워서 못 든다
	s.player = {"x": -7.0, "z": 1.2, "facing": PI, "moving": false}
	s.keys.keydown("KeyE")
	s._process(1.0 / 60.0)
	s.keys.keyup("KeyE")
	eq(s.action_log[-1], "tooHeavy", "재봉틀 상자는 무겁다")
	s.free()


## 큰 트리(웹판 grandTree): 전구 줄 셋 × 34알, 아래에서 위로 켜지고, 다 켜진 뒤 별이 빛난다
func test_grand_tree() -> void:
	var wires: Array = [{"color": "yellow", "off": "#4a3d1e"}, {"color": "red", "off": "#4a1f1c"}, {"color": "blue", "off": "#1f3347"}]
	var t: GrandTree = GrandTree.create({"height": 9.6, "baseR": 2.3, "bottom": 1.2, "wires": wires})
	eq(t.bulbs_list.size(), 102, "전구 수")
	eq(t.boughs.size() > 200, true, "가지 수 %d" % t.boughs.size())
	for c: String in ["red", "blue", "yellow"]:
		var l: Array[int] = t.string_bulbs(c)
		eq(l.size(), 34, "%s 줄" % c)
		truthy(float(t.bulbs_list[l[0]]["h"]) < float(t.bulbs_list[l[33]]["h"]), "%s 아래 → 위" % c)
	# 가지 끝·전구는 밑 반지름(2.3) + 조금 안
	for b: Dictionary in t.bulbs_list:
		var p: Vector3 = b["p"]
		truthy(Vector2(p.x, p.z).length() < 2.6, "전구 반지름 %.2f" % Vector2(p.x, p.z).length())
	# 꺼짐: 별 빛 없음. 반쯤: 아래 전구만. 다 켜짐: 별
	var low_i: int = t.string_bulbs("red")[0]
	var high_i: int = t.string_bulbs("red")[33]
	eq(t._star_glow.visible, false, "꺼진 별")
	t.set_lit(0.5)
	truthy(_close(t.bulb_colors[low_i], GrandTree._lin(GrandTree.ON["red"])), "아래 전구 켜짐")
	truthy(_close(t.bulb_colors[high_i], GrandTree._lin("#4a1f1c")), "위 전구 꺼짐")
	eq(t._star_glow.visible, false, "반쯤: 별 아직")
	t.set_lit(1.0)
	eq(t._star_glow.visible, true, "다 켜진 뒤 별")
	t.set_dead(low_i)
	truthy(_close(t.bulb_colors[low_i], GrandTree._lin("#2b2724")), "나간 전구")
	t.set_glows([{"i": low_i, "k": 1.0, "tint": "#ffffff"}])
	truthy(_close(t.bulb_colors[low_i], Color.WHITE), "덧불")
	eq(t.nearest_bulb("red", t.bulb_at(low_i), 99.0), low_i, "가장 가까운 전구")
	# 같은 씨앗이면 같은 모양(난수 순서가 웹판처럼 고정)
	var t2: GrandTree = GrandTree.create({"height": 9.6, "baseR": 2.3, "bottom": 1.2, "wires": wires})
	near((t2.bulbs_list[50]["p"] as Vector3).x, (t.bulbs_list[50]["p"] as Vector3).x, "같은 자리", 5)
	t.free()
	t2.free()
	eq(Shapes.Rng.new(1).next(), 1015568748.0 / 4294967296.0, "웹판 rng 첫 값")


static func _close(a: Color, b: Color) -> bool:
	return absf(a.r - b.r) < 0.01 and absf(a.g - b.g) < 0.01 and absf(a.b - b.b) < 0.01


## 켜 둔 점광원 수(보이고 세기가 있는 것)
static func _lit(root: Node) -> int:
	var n: int = 0
	for l: Node in root.find_children("*", "OmniLight3D", true, false):
		if (l as OmniLight3D).visible and (l as OmniLight3D).light_energy > 0.0:
			n += 1
	return n


## 광장 꾸밈(웹판 plazaDressing): 길·자국·울타리·우편함·둘레 눈둑·돌판·노점·먼 마을
func test_plaza_dressing() -> void:
	var d: Node3D = PlazaDressing.create("low")
	var dr: Dictionary = GameData.get_value("data_plaza", "PLAZA_DRESSING")
	truthy(d.get_node_or_null("PackedPath") != null, "다진 눈길")
	truthy(d.get_node_or_null("SleighTrail") != null, "썰매 자국")
	eq(d.get_node("RingBerm").get_child_count(), (dr["ring"]["alleys"] as Array).size(), "둘레 눈둑 = 골목 사이 수")
	var mb: Node3D = d.get_node("Mailbox")
	near(mb.position.x, float(dr["mailbox"]["x"]), "우편함 x", 4)
	near(mb.position.z, float(dr["mailbox"]["z"]), "우편함 z", 4)
	var fades: int = 0
	for n: Node in d.find_children("*", "Node3D", true, false):
		if n.has_meta("fadeable"):
			fades += 1
	truthy(fades >= 8, "울타리 조각(흐려지기) %d" % fades)
	truthy(d.get_node("FarTown").get_child_count() == 33, "먼 마을 집 33채")
	var stall: Node3D = d.get_node("stall")
	near(stall.position.x, float(dr["stall"]["x"]), "노점 x", 4)
	# 돌판: 트리 둘레 3.5 안·깔개 밑에는 없다
	var pav: MeshInstance3D = d.get_node("Paving")
	truthy(pav.mesh != null, "돌판 있음")
	var verts: PackedVector3Array = pav.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	var bad: int = 0
	for i: int in range(0, verts.size(), 3):
		var c: Vector3 = verts[i]  # 조각 가운데(부채꼴 첫 점)
		if Vector2(c.x, c.z).length() < 3.4 or PlazaDressing.in_collect(c.x, c.z, -0.5):
			bad += 1
	eq(bad, 0, "돌판 자리")
	d.free()
	# 곡선: 곧은 선은 길이 그대로, 띠는 길이 0.4 m마다 두 점
	var cv: Array = PlazaDressing.curve_at([Vector3(0, 0, 0), Vector3(2, 0, 0), Vector3(4, 0, 0)] as Array[Vector3], 10)
	near(float(cv[2]), 4.0, "곡선 길이", 3)
	near((cv[1][5] as Vector3).x, 1.0, "접선", 3)
	var rb: ArrayMesh = PlazaDressing.ribbon([Vector3(0, 0, 0), Vector3(8, 0, 0)], 2.0, 8.8, 0.006)
	var ab: AABB = rb.get_aabb()
	near(ab.size.z, 2.0, "띠 폭", 3)
	near(ab.size.x, 8.0, "띠 길이", 3)
	# 그림 크기(웹판 캔버스와 같게)
	eq(PlazaDressing.packed_path_texture(false).get_size(), Vector2(128, 512), "길 그림")
	eq(PlazaDressing.groove_texture().get_size(), Vector2(32, 256), "날 홈 그림")
	eq(PlazaDressing.print_texture().get_size(), Vector2(32, 512), "발자국 그림")


## 발자국: 걸음 폭 0.52 m마다 좌우 번갈아, 3초부터 옅어져 6초에 사라진다. 3 m 넘게 순간 이동하면 새로 시작
func test_snow_tracks() -> void:
	var t: SnowTracks = SnowTracks.new()
	t.walk("a", 0.0, 0.0, false, 0.0)
	eq(t.count(), 0, "처음 자리는 찍지 않는다")
	t.walk("a", 2.0, 0.0, false, 1.0)
	eq(t.count(), 3, "2 m = 세 걸음")
	var z0: float = t.marks[0].origin.z
	var z1: float = t.marks[1].origin.z
	truthy(z0 * z1 < 0.0, "좌우 번갈아")
	near(absf(z0), 0.105, "발 간격", 3)
	t.walk("a", 2.3, 0.0, true, 1.0)
	eq(t.count(), 4, "웅크린 걸음: 남은 거리(0.44)가 걸음 폭(0.37)보다 길어 바로 한 발(웹판과 같다)")
	t.walk("a", 9.0, 0.0, false, 1.0)
	eq(t.count(), 4, "순간 이동은 찍지 않는다")
	t.update(1.0 + 4.5)
	near(t.alpha(0), 0.5, "4.5초 뒤 반쯤", 2)
	t.update(1.0 + 6.5)
	near(t.alpha(0), 0.0, "6초 뒤 사라짐", 3)
	t.on_snow = func(_x: float, _z: float) -> bool: return false
	t.walk("a", 11.0, 0.0, false, 2.0)
	eq(t.count(), 4, "눈이 아닌 곳은 찍지 않는다")
	t.free()


## 눈 내림: 수는 0~600, 눈송이는 화면 중심 상자 안에 고르게 머문다, 크기는 최대 12 px
func test_snowfall() -> void:
	var s: Snowfall = Snowfall.new()
	s.set_count(9999)
	eq(s.count(), 600, "최대 600")
	s.set_count(Quality.snow_count("low", false))
	eq(s.count(), 160, "낮음 160")
	for i: int in 200:
		s.update(1.0 / 30.0, 100.0, -50.0, 15.6, 0.02)
	var inside: bool = true
	for i: int in s.count():
		var p: Vector3 = s.pos[i]
		if absf(p.x - 100.0) > 15.6 or absf(p.z + 50.0) > 15.6 or p.y < 0.0 or p.y > Snowfall.ORTHO_TOP:
			inside = false
	truthy(inside, "상자 안")
	# 고르게: 상자를 넷으로 나눈 칸마다 눈송이 수가 비슷하다(접혀서 한쪽만 촘촘하지 않다)
	var quad: Array[int] = [0, 0, 0, 0]
	for i: int in s.count():
		var p: Vector3 = s.pos[i]
		quad[(1 if p.x > 100.0 else 0) + (2 if p.z > -50.0 else 0)] += 1
	truthy(quad.min() > s.count() / 4.0 * 0.7, "고르게 %s" % [quad])
	var w: float = s.size_m[0]
	truthy(w <= 12.0 * 0.02 + 1e-5 and w >= 5.0 * 0.7 * 0.02 - 1e-5, "눈송이 크기 %.4f" % w)
	s.set_count(0)
	eq(s.visible, false, "0이면 끔")
	s.free()


## 가림 흐리기: 사진기와 요정 사이의 물체만 흐려지고, 비키면 돌아온다
func test_occlusion_fader() -> void:
	var root: Node3D = Node3D.new()
	var wall: Node3D = Node3D.new()
	wall.name = "wall"
	wall.set_meta("fadeable", true)
	Shapes.put(wall, Shapes.box(4, 4, 0.5), Shapes.mat("#a0522d"), Vector3(0, 2, 0))
	root.add_child(wall)
	var f: OcclusionFader = OcclusionFader.create(root)
	eq(f.items.size(), 1, "흐릴 물체 하나")
	var dir: Vector3 = Vector3(-1, -1, -1).normalized()
	# 벽(z = 0) 뒤(-z) 요정: 사진기(+x+y+z 쪽)에서 보면 가린다
	for i: int in 60:
		f.update([Vector3(0, 1, -1.5)], dir, 1.0 / 30.0)
	eq(f.faded(), ["wall"] as Array[String], "뒤에 있으면 흐림")
	near(float(f.items[0]["opacity"]), OcclusionFader.FADED, "30%", 2)
	var mi: MeshInstance3D = wall.get_child(0)
	eq((mi.material_override as BaseMaterial3D).transparency, BaseMaterial3D.TRANSPARENCY_ALPHA, "투명으로")
	eq((mi.get_child(0) as MeshInstance3D).visible, true, "깊이 가림막 켜짐")
	# 벽 앞(+z) 요정: 가리지 않는다 → 돌아온다
	for i: int in 90:
		f.update([Vector3(0, 1, 2.0)], dir, 1.0 / 30.0)
	eq(f.faded().size(), 0, "앞에 있으면 그대로")
	eq((mi.material_override as BaseMaterial3D).transparency, BaseMaterial3D.TRANSPARENCY_DISABLED, "불투명으로 되돌림")
	eq((mi.get_child(0) as MeshInstance3D).visible, false, "가림막 꺼짐")
	root.free()
