# 충돌체 표시: 규칙 데이터(Collision 사전: box·circle·obb, 경계 bounds)를 바닥 위 선으로 그린다.
# 소품·배경을 놓을 때 판정 자리와 화면 자리가 맞는지 눈으로 맞춰 보는 개발 도구(게임 화면에는 켜지 않는다).
class_name ColliderView
extends RefCounted

const Y: float = 0.03
const CIRCLE_SEG: int = 32


## 충돌체 하나의 바닥 윤곽(닫힌 꼭짓점 목록, y = 0). 모양은 Collision.push_out과 같은 뜻
static func outline(c: Dictionary) -> PackedVector3Array:
	var pts: PackedVector3Array = PackedVector3Array()
	var x: float = c.get("x", 0.0)
	var z: float = c.get("z", 0.0)
	match String(c.get("kind", "")):
		"box":
			var hx: float = c["hx"]
			var hz: float = c["hz"]
			pts = PackedVector3Array([Vector3(x - hx, 0, z - hz), Vector3(x + hx, 0, z - hz), Vector3(x + hx, 0, z + hz), Vector3(x - hx, 0, z + hz)])
		"circle":
			var r: float = c["r"]
			for i: int in CIRCLE_SEG:
				var a: float = TAU * i / CIRCLE_SEG
				pts.append(Vector3(x + cos(a) * r, 0, z + sin(a) * r))
		"obb":
			# 긴 축 a = (sin yaw, cos yaw), 옆 축 b = (cos yaw, -sin yaw)
			var yaw: float = c["yaw"]
			var a: Vector3 = Vector3(sin(yaw), 0, cos(yaw)) * float(c["ha"])
			var b: Vector3 = Vector3(cos(yaw), 0, -sin(yaw)) * float(c["hb"])
			var o: Vector3 = Vector3(x, 0, z)
			pts = PackedVector3Array([o + a + b, o + a - b, o - a - b, o - a + b])
		_:
			if c.has("minX"):  # 경계 {minX, maxX, minZ, maxZ}
				pts = PackedVector3Array([Vector3(c["minX"], 0, c["minZ"]), Vector3(c["maxX"], 0, c["minZ"]), Vector3(c["maxX"], 0, c["maxZ"]), Vector3(c["minX"], 0, c["maxZ"])])
	return pts


## 충돌체 목록을 한 메시의 선으로. null 칸(충돌체 없는 소품)은 건너뛴다
static func build(colliders: Array, color: Color = Color("#ff3b6b")) -> MeshInstance3D:
	var im: ImmediateMesh = ImmediateMesh.new()
	var count: int = 0
	for c: Variant in colliders:
		if not (c is Dictionary):
			continue
		var pts: PackedVector3Array = outline(c)
		if pts.size() < 2:
			continue
		im.surface_begin(Mesh.PRIMITIVE_LINE_STRIP)
		for p: Vector3 in pts:
			im.surface_add_vertex(p + Vector3(0, Y, 0))
		im.surface_add_vertex(pts[0] + Vector3(0, Y, 0))
		im.surface_end()
		count += 1
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = color
	m.no_depth_test = true  # 소품에 가려도 보이게
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "Colliders"
	mi.mesh = im
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.set_meta("count", count)
	return mi
