# 3단계: 배경·소품 GLB(웹판 src/scene/kenney.ts·models.ts)와 충돌체 표시.
extends TestCase


## node 아래 메시들의 경계 상자(space 기준, 형상 상자 여덟 꼭짓점)
static func bounds(space: Node3D, node: Node, skip_flat: bool = true) -> AABB:
	var lo: Vector3 = Vector3(INF, INF, INF)
	var hi: Vector3 = Vector3(-INF, -INF, -INF)
	for n: Node in node.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if skip_flat and mi.has_meta("flat"):
			continue
		var xf: Transform3D = Mittens.rel(mi, space)
		var ab: AABB = mi.mesh.get_aabb()
		for c: int in 8:
			var p: Vector3 = xf * ab.get_endpoint(c)
			lo = lo.min(p)
			hi = hi.max(p)
	return AABB(lo, hi - lo)


## 웹판 소품 이름 25개 + 마을 꾸밈 4개(2026-12-10)가 모두 있고, 발밑이 바닥(원점)에 있다
func test_all_props_load() -> void:
	eq(PropKit.FILES.size(), 29, "소품 수")
	for n: String in PropKit.FILES:
		var o: Node3D = PropKit.prop(n, 1.0)
		truthy(o != null, "소품 %s" % n)
		if o == null:
			continue
		var b: AABB = bounds(o, o)
		# 지붕 조각만 높이 1에 얹는 조각이라 처마 밑이 -0.14까지 내려온다
		var floor_tol: float = 0.15 if n.begins_with("cabinRoof") else 0.05
		# 처마에 거는 등불은 고리(원점) 아래로 매달린다
		if n != "lanternHanging":
			truthy(absf(b.position.y) < floor_tol, "%s 바닥 %.3f" % [n, b.position.y])
		truthy(b.size.y > 0.05, "%s 높이" % n)
		o.free()
	eq(PropKit.prop("nope"), null, "없는 소품은 null")
	var t: Node3D = PropKit.prop("treeSnowA", 5.4)
	near(t.scale.x, 5.4, "배율", 6)
	t.free()


## 통나무집 2 × N칸: 바깥 둘레는 (2 + 0.4) × (N + 0.4)단위, 지붕은 높이 1 위, 문·창 불빛·문 앞 빛 웅덩이
func test_cabin_layout() -> void:
	for d: int in [1, 2, 3]:
		var c: Node3D = PropKit.build_cabin({"depth": d, "scale": 1.0})
		var walls: AABB = bounds(c, c.get_node("Pieces"))
		truthy(absf(walls.size.x - 2.4) < 0.25, "깊이 %d 가로 %.3f" % [d, walls.size.x])
		truthy(absf(walls.size.z - (d + 0.4)) < 0.25, "깊이 %d 세로 %.3f" % [d, walls.size.z])
		# 앞 창틀이 0.85까지 튀어나와 가운데가 앞으로 0.07쯤 밀린다
		truthy(absf(walls.get_center().x) < 0.05 and absf(walls.get_center().z) < 0.1, "깊이 %d 가운데 %s" % [d, walls.get_center()])
		truthy(absf(walls.position.y) < 0.02 and walls.end.y > 1.2, "깊이 %d 바닥·지붕" % d)
		# 조각 수: 앞 2 + 뒤 2 + 옆 2d + 모서리 4 + 박공 4 + 지붕 2d
		eq(c.get_node("Pieces").get_child_count(), 12 + 4 * d, "깊이 %d 조각 수" % d)
		c.free()
	var h: Node3D = PropKit.build_cabin({"depth": 2, "wreath": true, "scale": 6.1875, "tint": "#d8c2ad"})
	near(h.scale.x, 6.1875, "집 배율", 6)
	# 손잡이는 사람 손 높이(TOWN.doorKnob = 2.2)
	var knob: Node3D = h.find_child("Knob", true, false) as Node3D
	near(Mittens.rel(knob, h).origin.y * h.scale.y, 2.2, "손잡이 높이", 3)
	truthy(h.find_child("WindowGlow", true, false) != null and h.find_child("DoorGlow", true, false) != null, "창·문 불빛")
	truthy(h.find_child("WarmPool", true, false) != null, "빛 웅덩이")
	var wreaths: int = 0
	for n: Node in h.get_node("Pieces").get_children():
		wreaths += 1 if String(n.name).begins_with("cabinWreath") else 0
	eq(wreaths, 2, "화환 두 개")
	# 뒤집은 박공은 음수 배율 없이 뒤집은 메시(앞 왼쪽 박공은 x가 0 이하)
	var mirrored: int = 0
	for n: Node in h.get_node("Pieces").get_children():
		var p3: Node3D = n as Node3D
		truthy(p3.transform.basis.determinant() > 0.0, "%s 음수 배율 없음" % n.name)
		if String(n.name).begins_with("cabinGable"):
			var mi: MeshInstance3D = n.find_children("*", "MeshInstance3D", true, false)[0] as MeshInstance3D
			mirrored += 1 if mi.mesh.resource_path == "" and not mi.mesh.has_meta("mirror_x") else 0
	eq(mirrored, 2, "뒤집은 박공 두 개")
	# 색 곱하기는 이 집 재질만(원본 재질은 그대로)
	var tinted: bool = false
	for n: Node in h.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		var m: BaseMaterial3D = mi.get_surface_override_material(0) as BaseMaterial3D
		if m != null and m.albedo_texture != null:
			tinted = m.albedo_color.is_equal_approx(Color("#d8c2ad")) and mi.mesh.surface_get_material(0) != m
			break
	truthy(tinted, "통나무 색 곱하기")
	h.free()


## 충돌체 표시: 광장 충돌체가 모두 선이 되고, 모양별 윤곽이 판정 모양과 같다
func test_collider_outlines() -> void:
	var cols: Array = GameData.get_value("data_plaza", "PLAZA_COLLIDERS")
	var mi: MeshInstance3D = ColliderView.build(cols)
	eq(mi.get_meta("count"), cols.size(), "광장 충돌체 선 수")
	mi.free()
	var b: PackedVector3Array = ColliderView.outline(Collision.box(1, 2, 0.5, 1))
	eq(b.size(), 4, "상자 네 꼭짓점")
	truthy(b[0].is_equal_approx(Vector3(0.5, 0, 1)) and b[2].is_equal_approx(Vector3(1.5, 0, 3)), "상자 꼭짓점")
	var c: PackedVector3Array = ColliderView.outline(Collision.circle(0, 0, 2))
	for p: Vector3 in c:
		near(p.length(), 2.0, "원 반지름", 6)
	# 회전 사각형: 윤곽 꼭짓점은 살짝 안쪽이면 판정에 걸리고, 살짝 바깥이면 안 걸린다
	var o: Dictionary = Collision.obb(3, -1, 0.7, 2.0, 0.6)
	for p: Vector3 in ColliderView.outline(o):
		var dir: Vector3 = (p - Vector3(3, 0, -1)).normalized()
		var inside: Vector3 = p - dir * 0.05
		var outside: Vector3 = p + dir * 0.05
		truthy(not Collision.push_out(inside.x, inside.z, 0.0, o).is_empty(), "회전 사각형 안쪽")
		truthy(Collision.push_out(outside.x, outside.z, 0.0, o).is_empty(), "회전 사각형 바깥")
	eq(ColliderView.outline({"minX": -1, "maxX": 1, "minZ": -2, "maxZ": 2}).size(), 4, "경계")


## 마을 꾸밈 집: 둘레는 그대로, 창이 늘고 굴뚝·전구 줄·고드름·등불이 붙는다. 같은 시드면 같은 모양
func test_village_cabin() -> void:
	var plain: Node3D = PropKit.build_cabin({"depth": 2, "scale": 1.0})
	var a: Node3D = PropKit.build_cabin({"depth": 2, "scale": 1.0, "village": {"seed": 5}})
	var b: Node3D = PropKit.build_cabin({"depth": 2, "scale": 1.0, "village": {"seed": 5}})
	var wa: AABB = bounds(a, a.get_node("Pieces"))
	var wp: AABB = bounds(plain, plain.get_node("Pieces"))
	# 옆·뒷벽 창틀이 벽보다 0.2 튀어나온다(창턱은 높이 0.3 위라 요정 키보다 높다). 판정 둘레는 data 쪽이라 그대로
	truthy(absf(wa.size.x - wp.size.x) < 0.42 and absf(wa.size.z - wp.size.z) < 0.42 and absf(wa.size.y - wp.size.y) < 0.01, "둘레 거의 그대로 %s / %s" % [wa.size, wp.size])
	eq(a.get_node("Pieces").get_child_count(), plain.get_node("Pieces").get_child_count(), "조각 수 그대로")
	var names: Array = []
	for c: Node in a.get_node("Pieces").get_children():
		names.append(String(c.name).get_slice("_", 0))
	truthy(names.has("cabinRoofChimney"), "굴뚝 지붕")
	truthy(a.find_child("HouseLights", true, false) != null and a.find_child("Icicles", true, false) != null, "전구 줄·고드름")
	truthy(a.find_child("lanternHanging", true, false) != null, "문 옆 등불")
	truthy(a.find_child("ChimneySmoke", true, false) != null, "굴뚝 연기")
	var names_b: Array = []
	for c: Node in b.get_node("Pieces").get_children():
		names_b.append(String(c.name).get_slice("_", 0))
	eq(names_b, names, "같은 시드 같은 모양")
	var low: Node3D = PropKit.build_cabin({"depth": 2, "scale": 1.0, "village": {"seed": 5, "low": true}})
	truthy(low.find_child("Icicles", true, false) == null and low.find_child("ChimneySmoke", true, false) == null, "낮음 품질은 고드름·연기 없음")
	for n: Node3D in [plain, a, b, low]:
		n.free()
