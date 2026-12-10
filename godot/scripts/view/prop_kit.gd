# 배경·소품 GLB(웹판 src/scene/models.ts MODEL_FILES의 소품 칸 + src/scene/kenney.ts).
# Kenney Holiday Kit(CC0) 조각으로 통나무집을 조립하고, 소품 하나를 배율만 바꿔 놓는다. 1칸 = 1단위(× KENNEY_SCALE = 2 m).
# 조각 규칙(웹판에서 직접 재서 확인): 벽 조각은 칸 중심 기준 +z 가장자리에 서 있고, 지붕은 높이 1에 얹는다.
# 그래서 2 × N칸 집의 바깥 둘레는 (2 + 0.4) × (N + 0.4)단위다. 판정과 무관한 화면 전용.
class_name PropKit
extends RefCounted

const KENNEY_SCALE: float = 2.0
const DIR: String = "res://assets/models/"
## 소품 이름(웹판 ModelName) → 파일
const FILES: Dictionary = {
	"cabinWall": "kenney-holiday/cabin-wall.glb",
	"cabinCorner": "kenney-holiday/cabin-corner.glb",
	"cabinDoorway": "kenney-holiday/cabin-doorway.glb",
	"cabinWindow": "kenney-holiday/cabin-window-a.glb",
	"cabinWreath": "kenney-holiday/cabin-wall-wreath.glb",
	"cabinGable": "kenney-holiday/cabin-wall-roof.glb",
	"cabinRoof": "kenney-holiday/cabin-roof-snow.glb",
	# 마을 꾸밈(2026-12-10): 창문 두 종류, 굴뚝 지붕, 처마에 거는 등불
	"cabinWindowB": "kenney-holiday/cabin-window-b.glb",
	"cabinWindowC": "kenney-holiday/cabin-window-c.glb",
	"cabinRoofChimney": "kenney-holiday/cabin-roof-snow-chimney.glb",
	"lanternHanging": "kenney-holiday/lantern-hanging.glb",
	"treeSnowA": "kenney-holiday/tree-snow-a.glb",
	"treeSnowB": "kenney-holiday/tree-snow-b.glb",
	"treeDecorated": "kenney-holiday/tree-decorated-snow.glb",
	"lantern": "kenney-holiday/lantern.glb",
	"bench": "kenney-holiday/bench.glb",
	"snowPile": "kenney-holiday/snow-pile.glb",
	"rocks": "kenney-holiday/rocks-medium.glb",
	"lights": "kenney-holiday/lights-colored.glb",
	"presentA": "kenney-holiday/present-a-cube.glb",
	"presentB": "kenney-holiday/present-b-cube.glb",
	"presentRound": "kenney-holiday/present-a-round.glb",
	"presentLong": "kenney-holiday/present-b-rectangle.glb",
	"snowman": "kenney-holiday/snowman-hat.glb",
	"candyCane": "kenney-holiday/candy-cane-red.glb",
	# Tiny Treats · Homely House(CC0, Isa Lousberg). 텍스처 하나(tiny_treats_texture_1.png)를 같이 쓴다
	"ttHouse": "tinytreats/house.gltf",
	"ttFence": "tinytreats/fence_straight_long.gltf",
	"ttFencePost": "tinytreats/fence_post.gltf",
	"ttMailbox": "tinytreats/mailbox.gltf",
}
## 벽 방향: 앞(+z)·오른쪽(+x)·뒤·왼쪽
const R_PZ: float = 0.0
const R_PX: float = PI / 2
const R_NZ: float = PI
const R_NX: float = -PI / 2
## 지붕 조각 길이(앞뒤로 0.2씩 처마)
const ROOF_L: float = 1.4


static func has(n: String) -> bool:
	return FILES.has(n) and ResourceLoader.exists(DIR + FILES[n])


## 소품 장면 하나(바닥 원점 그대로). 없으면 null(웹판 models.clone)
static func clone(n: String) -> Node3D:
	if not has(n):
		return null
	var o: Node3D = (load(DIR + FILES[n]) as PackedScene).instantiate() as Node3D
	o.name = n
	return o


## 소품 하나, 크기 배율 적용(웹판 kenneyProp)
static func prop(n: String, scale: float = KENNEY_SCALE) -> Node3D:
	var o: Node3D = clone(n)
	if o != null:
		o.scale = Vector3.ONE * scale
	return o


static func _mat(color: String, roughness: float, metallic: float = 0.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.roughness = roughness
	m.metallic = metallic
	return m


## 빛을 받지 않는 재질(밤에도 밝게 보인다. 웹판 MeshBasicMaterial)
static func basic(color: Color) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = color
	if color.a < 1.0:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	return m


static func _box(size: Vector3, mat: Material, pos: Vector3) -> MeshInstance3D:
	var b: BoxMesh = BoxMesh.new()
	b.size = size
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = b
	mi.material_override = mat
	mi.position = pos
	return mi


## 웹판 PlaneGeometry(w, h): +z를 보는 판
static func _pane(w: float, h: float, mat: Material, pos: Vector3) -> MeshInstance3D:
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(w, h)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = q
	mi.material_override = mat
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


## 바닥에 까는 따뜻한 빛 웅덩이(반지름 r, 웹판 winterLight.warmPool): 가운데 살구빛에서 가장자리로 사라진다
static func warm_pool(r: float) -> MeshInstance3D:
	var g: Gradient = Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.5, 1.0])
	g.colors = PackedColorArray([Color8(255, 190, 120, 191), Color8(255, 175, 105, 82), Color8(255, 170, 100, 0)])
	var tex: GradientTexture2D = GradientTexture2D.new()
	tex.gradient = g
	tex.width = 128
	tex.height = 128
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(1.0, 0.5)
	var m: StandardMaterial3D = basic(Color.WHITE)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_texture = tex
	var p: PlaneMesh = PlaneMesh.new()
	p.size = Vector2(2.0 * r, 2.0 * r)  # 웹판 원판(반지름 r)과 같은 자리: 원 밖은 그림이 투명하다
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "WarmPool"
	mi.mesh = p
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.set_meta("flat", true)
	return mi


## 2 × depth 칸 통나무집(웹판 buildCabin). 원점 = 바닥 가운데, 앞 = +z. 조각이 없으면 null(기본 도형으로 대신)
## opt: depth(칸 수), wreath(옆벽 끝 칸에 화환), scale(기본 KENNEY_SCALE), knob(문손잡이 높이, 게임 단위), warm(창·문 불빛 색), tint(통나무 색 곱하기)
## village: {seed, low} 마을 꾸밈(옆·뒷벽 여러 모양 창과 불빛, 굴뚝·연기, 전구 줄·고드름, 문 옆 등불. CabinDressing). 둘레는 그대로
static func build_cabin(opt: Dictionary) -> Node3D:
	for n: String in ["cabinWall", "cabinCorner", "cabinDoorway", "cabinWindow", "cabinGable", "cabinRoof"]:
		if not has(n):
			return null
	var g: Node3D = Node3D.new()
	g.name = "Cabin"
	var pieces: Node3D = Node3D.new()
	pieces.name = "Pieces"
	g.add_child(pieces)
	var put: Callable = func(n: String, x: float, y: float, z: float, ry: float, mirror: bool = false, len_k: float = 1.0) -> void:
		var o: Node3D = clone(n)
		# 좌우 뒤집기는 음수 배율 대신 뒤집은 메시로(GL Compatibility에서 음수 배율 면이 어둡게 나온다)
		if mirror:
			mirror_x(o)
		var b: Basis = Basis(Vector3.UP, ry) * Basis.from_scale(Vector3(1.0, 1.0, len_k))
		o.transform = Transform3D(b, Vector3(x, y, z))
		o.name = "%s_%d" % [n, pieces.get_child_count()]  # 같은 조각이 여럿이라 번호를 붙인다
		pieces.add_child(o)
	var vil: Variant = opt.get("village", null)
	var vrnd: CabinDressing.Rng = CabinDressing.Rng.new(int((vil as Dictionary)["seed"]) if vil != null else 1)
	var windows: Array = []
	var kinds: Array[String] = []
	for kn: String in ["cabinWindowB", "cabinWindowC", "cabinWindow"]:
		if has(kn):
			kinds.append(kn)
	# 마을 꾸밈이면 벽 대신 창(여러 모양), 아니면 그대로
	var wall_or_window: Callable = func(x: float, z: float, ry: float) -> String:
		if vil == null or kinds.is_empty():
			return "cabinWall"
		windows.append({"x": x, "z": z, "ry": ry})
		return kinds[int(floor(vrnd.next() * kinds.size()))]
	var d: int = int(opt.get("depth", 2))
	var zs: Array[float] = []
	for j: int in d:
		zs.append(j - (d - 1) / 2.0)
	var front: float = zs[d - 1]
	var back: float = zs[0]
	var wreath: bool = bool(opt.get("wreath", false)) and has("cabinWreath")
	# 앞벽: 왼쪽 문 + 오른쪽 창 / 뒷벽
	put.call("cabinDoorway", -0.5, 0.0, front, R_PZ)
	put.call("cabinWindow", 0.5, 0.0, front, R_PZ)
	put.call("cabinWall", -0.5, 0.0, back, R_NZ)
	put.call(wall_or_window.call(0.5, back, R_NZ), 0.5, 0.0, back, R_NZ)
	if vil != null:
		windows.append({"x": 0.5, "z": front, "ry": R_PZ})
	# 옆벽
	for j: int in d:
		put.call("cabinWreath" if j == 0 and wreath else wall_or_window.call(0.5, zs[j], R_PX), 0.5, 0.0, zs[j], R_PX)
		put.call("cabinWreath" if j == d - 1 and wreath else wall_or_window.call(-0.5, zs[j], R_NX), -0.5, 0.0, zs[j], R_NX)
	# 모서리 기둥
	put.call("cabinCorner", 0.5, 0.0, front, 0.0)
	put.call("cabinCorner", 0.5, 0.0, back, PI / 2)
	put.call("cabinCorner", -0.5, 0.0, back, PI)
	put.call("cabinCorner", -0.5, 0.0, front, -PI / 2)
	# 박공(앞뒤)과 눈 덮인 지붕(가운데에서 만난다)
	put.call("cabinGable", 0.5, 1.0, front, R_PZ)
	put.call("cabinGable", -0.5, 1.0, front, R_PZ, true)
	put.call("cabinGable", 0.5, 1.0, back, R_NZ, true)
	put.call("cabinGable", -0.5, 1.0, back, R_NZ)
	# 지붕 조각을 칸마다 길이 1.4로 놓으면 이웃과 같은 면이 겹쳐 깜빡인다 → 가운데 칸은 1, 앞·뒤 끝 칸만 바깥 처마 0.2를 남긴다
	# 마을 꾸밈: +x 쪽 지붕 한 칸에 굴뚝(조각 모양만 다르고 크기는 같다)
	var chimney_j: int = int(floor(vrnd.next() * d)) if vil != null and has("cabinRoofChimney") else -1
	var chimney_z: Variant = null
	for j: int in d:
		var is_back: bool = d > 1 and j == 0
		var is_front: bool = d > 1 and j == d - 1
		var roof_len: float = ROOF_L if d == 1 else (1.2 if is_back or is_front else 1.0)
		var zc: float = zs[j] + (0.1 if is_front else (-0.1 if is_back else 0.0))
		if j == chimney_j:
			chimney_z = zc
		put.call("cabinRoofChimney" if j == chimney_j else "cabinRoof", 0.5, 1.0, zc, 0.0, false, roof_len / ROOF_L)
		put.call("cabinRoof", -0.5, 1.0, zc, PI, false, roof_len / ROOF_L)
	# 사람이 사는 집: 창과 문 안쪽에 따뜻한 불빛, 문 앞 눈 위에 빛 웅덩이
	var edge: float = front + 0.5
	var s: float = float(opt.get("scale", KENNEY_SCALE))
	var knob_h: float = float(opt["knob"]) if opt.has("knob") else float(GameData.get_value("data_townScale", "TOWN")["doorKnob"])
	# 문짝은 안쪽으로 열린다(문 앞에 선 요정을 가리지 않고, 열린 틈으로 불빛이 보인다)
	var hinge: Node3D = Node3D.new()
	hinge.name = "DoorHinge"
	hinge.position = Vector3(-0.75, 0.0, edge - 0.17)
	hinge.rotation.y = 1.0
	var door_mat: StandardMaterial3D = _mat("#7a4a2c", 0.85)
	var door_dark: StandardMaterial3D = _mat("#5c361f", 0.9)
	hinge.add_child(_box(Vector3(0.5, 0.8, 0.035), door_mat, Vector3(0.25, 0.4, 0.0)))
	for y: float in [0.18, 0.62]:
		hinge.add_child(_box(Vector3(0.46, 0.05, 0.05), door_dark, Vector3(0.25, y, 0.01)))
	var knob: MeshInstance3D = MeshInstance3D.new()
	knob.name = "Knob"
	var ks: SphereMesh = SphereMesh.new()
	ks.radius = 0.022
	ks.height = 0.044
	ks.radial_segments = 10
	ks.rings = 8
	knob.mesh = ks
	knob.material_override = _mat("#d8b04a", 0.35, 0.6)
	knob.position = Vector3(0.44, knob_h / s, 0.035)
	hinge.add_child(knob)
	g.add_child(hinge)
	g.add_child(_box(Vector3(0.62, 0.03, 0.2), _mat("#a9a39a", 0.95), Vector3(-0.5, 0.015, edge + 0.28)))  # 낮은 문턱
	var warm: StandardMaterial3D = basic(Color(String(opt.get("warm", "#ffc47e"))))
	var pane: MeshInstance3D = _pane(0.42, 0.36, warm, Vector3(0.5, 0.5, edge - 0.09))
	pane.name = "WindowGlow"
	g.add_child(pane)
	# 문 안쪽 바닥 그늘(문턱 너머가 깊어 보이게)
	var inner: MeshInstance3D = MeshInstance3D.new()
	var ip: PlaneMesh = PlaneMesh.new()
	ip.size = Vector2(0.5, 0.45)
	inner.mesh = ip
	inner.material_override = basic(Color(Color("#3a2a22"), 0.55))
	inner.position = Vector3(-0.5, 0.004, edge - 0.3)
	inner.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.add_child(inner)
	var door_glow: MeshInstance3D = _pane(0.5, 0.78, warm, Vector3(-0.5, 0.39, edge - 0.62))  # 안쪽으로 열린 문짝 뒤
	door_glow.name = "DoorGlow"
	g.add_child(door_glow)
	var pr: float = minf(0.75, 2.4 / s)  # 문 앞 빛 웅덩이: 땅에서 반지름 약 2.4
	var pool: MeshInstance3D = warm_pool(pr)
	pool.position = Vector3(-0.4, 0.004, edge + 0.2 + pr * 0.8)
	g.add_child(pool)
	if opt.has("tint"):
		_tint(pieces, Color(String(opt["tint"])))
	if vil != null:
		var vd: Dictionary = vil
		CabinDressing.dress(g, {"depth": d, "front": front, "back": back, "windows": windows, "chimney_z": chimney_z, "warm": String(opt.get("warm", "#ffc47e")), "seed": int(vd["seed"]), "low": bool(vd.get("low", false))})
	g.scale = Vector3.ONE * s
	return g


## node 아래 메시를 x로 뒤집은 메시로 바꾼다(위치·법선·접선 x 반전, 삼각형 감김 순서 반전). 원본 메시 meta에 한 번만 만든다
static func mirror_x(node: Node) -> void:
	for n: Node in node.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		var src: Mesh = mi.mesh
		if src.has_meta("mirror_x"):
			mi.mesh = src.get_meta("mirror_x")
			continue
		var out: ArrayMesh = ArrayMesh.new()
		for i: int in src.get_surface_count():
			var arr: Array = src.surface_get_arrays(i)
			var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			for k: int in v.size():
				v[k].x = -v[k].x
			arr[Mesh.ARRAY_VERTEX] = v
			if arr[Mesh.ARRAY_NORMAL] != null:
				var nr: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
				for k: int in nr.size():
					nr[k].x = -nr[k].x
				arr[Mesh.ARRAY_NORMAL] = nr
			if arr[Mesh.ARRAY_TANGENT] != null:
				var tg: PackedFloat32Array = arr[Mesh.ARRAY_TANGENT]
				for k: int in range(0, tg.size(), 4):
					tg[k] = -tg[k]
					tg[k + 3] = -tg[k + 3]
				arr[Mesh.ARRAY_TANGENT] = tg
			if arr[Mesh.ARRAY_INDEX] != null:
				var ix: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
				for k: int in range(0, ix.size(), 3):
					var t: int = ix[k + 1]
					ix[k + 1] = ix[k + 2]
					ix[k + 2] = t
				arr[Mesh.ARRAY_INDEX] = ix
			else:
				for slot: int in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_COLOR]:
					if arr[slot] != null:
						var a2: Variant = arr[slot]
						for k: int in range(0, a2.size(), 3):
							var t2: Variant = a2[k + 1]
							a2[k + 1] = a2[k + 2]
							a2[k + 2] = t2
						arr[slot] = a2
			out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			out.surface_set_material(i, src.surface_get_material(i))
		src.set_meta("mirror_x", out)
		mi.mesh = out


## 텍스처를 쓰는 Kenney 조각만 이 집 것 재질로 복사해 색을 곱한다(덧붙인 문짝·문턱은 그대로)
static func _tint(root: Node, tint: Color) -> void:
	var done: Dictionary = {}
	for n: Node in root.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		for i: int in mi.mesh.get_surface_count():
			var m: BaseMaterial3D = mi.get_active_material(i) as BaseMaterial3D
			if m == null or m.albedo_texture == null:
				continue
			if not done.has(m):
				var own: BaseMaterial3D = m.duplicate() as BaseMaterial3D
				own.albedo_color = tint
				done[m] = own
			mi.set_surface_override_material(i, done[m])
