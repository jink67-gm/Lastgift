# 벙어리장갑 씌우기(웹판 src/scene/mitten.ts): 손 모양이 어색한 인물 에셋(지우)에 민재 에셋의 벙어리장갑
# (장갑·엄지·소맷부리)을 본떠 씌운다. 민재 장갑 그물을 키에 비례한 같은 크기·같은 방향으로 손 뼈에 달고,
# 뜨개 무늬 그림은 색만 바꿔 칠한다. 원래 손(손 뼈에 주로 붙은 정점)은 손 가운데로 오므린다.
class_name Mittens
extends RefCounted

const DONOR: String = "res://assets/models/custom/minjae.glb"
## 팔뚝 축 둘레 추가 회전(도)·손 오므림·손 흔들기 손목 비틀기(도). 웹판 mittenTune
const TUNE: Dictionary = {"roll": 0.0, "tuck": 0.35, "wave": 140.0}


## 스켈레톤의 지금 자세로 피부를 입힌 한 면의 꼭짓점(to_space 기준)
static func skin_positions(skel: Skeleton3D, mi: MeshInstance3D, s: int, to_space: Transform3D) -> PackedVector3Array:
	var skin: Skin = mi.skin
	var xf: Array[Transform3D] = []
	for i: int in skin.get_bind_count():
		var b: int = skin.get_bind_bone(i)
		if b < 0:
			b = skel.find_bone(skin.get_bind_name(i))
		xf.append(to_space * skel.get_bone_global_pose(b) * skin.get_bind_pose(i))
	var arr: Array = mi.mesh.surface_get_arrays(s)
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var bones: PackedInt32Array = arr[Mesh.ARRAY_BONES]
	var weights: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
	var per: int = bones.size() / verts.size()
	var out: PackedVector3Array = PackedVector3Array()
	out.resize(verts.size())
	for v: int in verts.size():
		var p: Vector3 = Vector3.ZERO
		for k: int in per:
			var w: float = weights[v * per + k]
			if w != 0.0:
				p += (xf[bones[v * per + k]] * verts[v]) * w
		out[v] = p
	return out


## root 기준 노드 변환(장면 트리 밖에서도)
static func rel(n: Node3D, root: Node3D) -> Transform3D:
	var t: Transform3D = Transform3D.IDENTITY
	var cur: Node = n
	while cur != null and cur != root:
		if cur is Node3D:
			t = (cur as Node3D).transform * t
		cur = cur.get_parent()
	return t


static func _height(skel: Skeleton3D, root: Node3D) -> float:
	var lo: float = INF
	var hi: float = -INF
	var to_root: Transform3D = rel(skel, root)
	for n: Node in skel.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.skin == null:
			continue
		for s: int in mi.mesh.get_surface_count():
			for p: Vector3 in skin_positions(skel, mi, s, to_root):
				lo = minf(lo, p.y)
				hi = maxf(hi, p.y)
	return hi - lo if hi > lo else 1.0


## 팔뚝 방향(아래팔 뼈 → 손 뼈, 뿌리 기준)
static func _forearm_dir(skel: Skeleton3D, root: Node3D, hand: int) -> Vector3:
	var to_root: Transform3D = rel(skel, root)
	var h: Vector3 = to_root * skel.get_bone_global_pose(hand).origin
	var par: int = skel.get_bone_parent(hand)
	var e: Vector3 = to_root * (skel.get_bone_global_pose(par).origin if par >= 0 else Vector3.ZERO)
	return (h - e).normalized()


static func _find_bone(skel: Skeleton3D, n: String) -> int:
	for i: int in skel.get_bone_count():
		if skel.get_bone_name(i).replace(".", "") == n.replace(".", ""):
			return i
	return -1


## 민재 장갑 조각(모델 높이를 1로 맞춘, 손목을 원점에 둔 몸 기준 좌표)과 팔뚝 방향.
## 원본 장면 자원의 메타에 둔다(정적 변수에 두면 끝날 때 자원이 남는다)
static func donor(side: String) -> Dictionary:
	var res: PackedScene = load(DONOR) as PackedScene
	var key: StringName = StringName("mitten_donor_" + side)
	if res.has_meta(key):
		return res.get_meta(key)
	var d: Node3D = res.instantiate() as Node3D
	var skel: Skeleton3D = d.find_children("*", "Skeleton3D", true, false)[0] as Skeleton3D
	var hand: int = _find_bone(skel, "Hand" + side)
	var out: Dictionary = {}
	if hand >= 0:
		var h: float = _height(skel, d)
		var to_root: Transform3D = rel(skel, d)
		var wrist: Vector3 = to_root * skel.get_bone_global_pose(hand).origin
		var parts: Array = []
		for n: Node in skel.find_children("*", "MeshInstance3D", true, false):
			var mi: MeshInstance3D = n as MeshInstance3D
			for s: int in mi.mesh.get_surface_count():
				var mat: Material = mi.mesh.surface_get_material(s)
				var kind: int = ["Mitten%s pigment" % side, "Thumb%s pigment" % side, "Cuff%s pigment" % side].find(mat.resource_name if mat else "")
				if kind < 0:
					continue
				var arr: Array = mi.mesh.surface_get_arrays(s)
				var pos: PackedVector3Array = skin_positions(skel, mi, s, to_root)
				for i: int in pos.size():
					pos[i] = (pos[i] - wrist) / h
				var mesh_to_root: Basis = rel(mi, d).basis
				var nor: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
				for i: int in nor.size():
					nor[i] = (mesh_to_root.inverse().transposed() * nor[i]).normalized()
				var clean: Array = []
				clean.resize(Mesh.ARRAY_MAX)
				clean[Mesh.ARRAY_VERTEX] = pos
				clean[Mesh.ARRAY_NORMAL] = nor
				clean[Mesh.ARRAY_TEX_UV] = arr[Mesh.ARRAY_TEX_UV]
				clean[Mesh.ARRAY_COLOR] = arr[Mesh.ARRAY_COLOR]
				clean[Mesh.ARRAY_INDEX] = arr[Mesh.ARRAY_INDEX]
				var m: ArrayMesh = ArrayMesh.new()
				m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, clean)
				parts.append({"mesh": m, "mat": mat, "cuff": kind == 2})
		if not parts.is_empty():
			out = {"parts": parts, "dir": _forearm_dir(skel, d, hand)}
	d.free()
	res.set_meta(key, out)
	return out


## 뜨개 무늬 그림의 밝기만 살려 새 색으로 칠한다(무늬 결은 그대로, 색만 바뀐다)
static func tint_image(src: Image, color: Color) -> Image:
	var img: Image = src.duplicate() as Image
	if img.is_compressed():
		img.decompress()
	img.convert(Image.FORMAT_RGBA8)
	if img.get_width() > 1024 or img.get_height() > 1024:
		img.resize(mini(img.get_width(), 1024), mini(img.get_height(), 1024))
	var w: int = img.get_width()
	var h: int = img.get_height()
	var sum: float = 0.0
	for y: int in h:
		for x: int in w:
			var c: Color = img.get_pixel(x, y)
			sum += 0.3 * c.r8 + 0.59 * c.g8 + 0.11 * c.b8
	var mean: float = sum / (w * h)
	if mean == 0.0:
		mean = 1.0
	for y: int in h:
		for x: int in w:
			var c: Color = img.get_pixel(x, y)
			var l: float = (0.3 * c.r8 + 0.59 * c.g8 + 0.11 * c.b8) / mean
			var f: float = minf(1.25, 0.35 + 0.65 * l)  # 무늬 대비를 조금 눌러 밝은 색에서도 얼룩지지 않게
			img.set_pixel(x, y, Color8(mini(255, int(color.r8 * f)), mini(255, int(color.g8 * f)), mini(255, int(color.b8 * f)), c.a8))
	img.generate_mipmaps()
	return img


static func tinted(src: Material, color: Color) -> Material:
	var m: BaseMaterial3D = src.duplicate() as BaseMaterial3D
	if m.albedo_texture != null:
		m.albedo_texture = ImageTexture.create_from_image(tint_image(m.albedo_texture.get_image(), color))
		m.albedo_color = Color.WHITE
	else:
		m.albedo_color = color
	m.vertex_color_use_as_albedo = false
	return m


## 손 뼈(와 그 아래 뼈)에 주로 붙은 정점들을 면마다 그 가운데로 오므린 형상(같은 원본은 한 번만)
static func tucked_mesh(view: CharacterView, mi: MeshInstance3D, hand: int, tuck: float) -> Mesh:
	var key: StringName = StringName("tucked_%d_%s" % [int(tuck * 1000), view.skeleton.get_bone_name(hand).replace(".", "_")])
	var src: Mesh = mi.mesh
	if src.has_meta(key):
		return src.get_meta(key)
	var under: Dictionary = {}
	for b: int in view.skeleton.get_bone_count():
		var p: int = b
		while p >= 0 and p != hand:
			p = view.skeleton.get_bone_parent(p)
		if p == hand:
			under[b] = true
	var bind_of: Dictionary = {}
	for i: int in mi.skin.get_bind_count():
		var b: int = mi.skin.get_bind_bone(i)
		if b < 0:
			b = view.skeleton.find_bone(mi.skin.get_bind_name(i))
		if under.has(b):
			bind_of[i] = true
	var out: ArrayMesh = ArrayMesh.new()
	for s: int in src.get_surface_count():
		var arr: Array = src.surface_get_arrays(s)
		var pos: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var bones: PackedInt32Array = arr[Mesh.ARRAY_BONES]
		var weights: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
		var per: int = bones.size() / pos.size()
		var ids: PackedInt32Array = PackedInt32Array()
		for i: int in pos.size():
			var w: float = 0.0
			for k: int in mini(per, 4):  # 웹판은 영향 4개까지
				if bind_of.has(bones[i * per + k]):
					w += weights[i * per + k]
			if w > 0.5:
				ids.append(i)
		if not ids.is_empty():
			var c: Vector3 = Vector3.ZERO
			for i: int in ids:
				c += pos[i]
			c /= ids.size()
			for i: int in ids:
				pos[i] = (pos[i] - c) * tuck + c
			arr[Mesh.ARRAY_VERTEX] = pos
		var flags: int = (src as ArrayMesh).surface_get_format(s) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, flags)
		out.surface_set_material(s, src.surface_get_material(s))
		out.surface_set_name(s, (src as ArrayMesh).surface_get_name(s))
	src.set_meta(key, out)
	return out


static func _shade(color: Color, k: float) -> Color:
	return Color(color.r * k, color.g * k, color.b * k)


## 인물 두 손에 민재 벙어리장갑을 씌운다(쉬는 자세일 때 부른다). 크기는 키에 비례해 민재 것과 같게,
## 방향은 팔뚝 방향을 맞춰 민재가 낀 모양 그대로. 장갑·엄지는 color, 소맷부리는 cuff 색(없으면 color × 0.62)
static func add(view: CharacterView, color_hex: String, o: Dictionary = {}) -> void:
	var color: Color = Color(color_hex)
	var cuff: Color = Color(o["cuff"]) if o.has("cuff") else _shade(color, 0.62)
	var h: float = _height(view.skeleton, view) * float(o.get("size", 1.0))
	for side: String in ["L", "R"]:
		var hand: int = view.bone("Hand." + side)
		var d: Dictionary = donor(side)
		if hand < 0 or d.is_empty():
			continue
		for mi: MeshInstance3D in view.meshes():
			if mi.skin != null:
				mi.mesh = tucked_mesh(view, mi, hand, float(o.get("tuck", TUNE["tuck"])))
		# 몸 기준 좌표의 장갑(민재 팔뚝 방향 → 이 인물 팔뚝 방향으로 돌려, 손목에 놓는다)
		var turn: Quaternion = Quaternion(d["dir"], _forearm_dir(view.skeleton, view, hand))
		var to_root: Transform3D = rel(view.skeleton, view)
		var wrist: Vector3 = to_root * view.skeleton.get_bone_global_pose(hand).origin
		var place: Transform3D = Transform3D(Basis(turn).scaled(Vector3(h, h, h)), wrist)
		# 모델 기준 → 손 뼈 기준(손 뼈에 달아 함께 움직이게)
		var to_hand: Transform3D = (rel(view.skeleton, view) * view.skeleton.get_bone_global_pose(hand)).affine_inverse() * place
		var glove: Node3D = Node3D.new()
		glove.name = "mitten" + side
		glove.transform = to_hand
		var roll: float = float(o.get("roll", TUNE["roll"])) * (1.0 if side == "R" else -1.0)
		if roll != 0.0:
			var hand_rel: Basis = (rel(view.skeleton, view) * view.skeleton.get_bone_global_pose(hand)).basis
			var axis: Vector3 = (hand_rel.get_rotation_quaternion().inverse() * _forearm_dir(view.skeleton, view, hand)).normalized()
			var r: Quaternion = Quaternion(axis, deg_to_rad(roll))
			glove.transform = Transform3D(Basis(r), Vector3.ZERO) * glove.transform
		for p: Dictionary in d["parts"]:
			var m: MeshInstance3D = MeshInstance3D.new()
			m.mesh = p["mesh"]
			m.material_override = tinted(p["mat"], cuff if p["cuff"] else color)
			glove.add_child(m)
		view.attachment(hand).add_child(glove)


## 손 흔들기(Wave)의 손 뼈 회전에 뼈 길이 축(Y) 둘레로 deg만큼 더 비튼다(손을 들면 엄지가 몸 쪽). 이 인스턴스 동작만 고친다
static func twist_wave_hand(ap: AnimationPlayer, deg: float = TUNE["wave"]) -> void:
	if not ap.has_animation(&"Wave") or deg == 0.0:
		return
	var a: Animation = ap.get_animation(&"Wave")
	for side: String in ["L", "R"]:
		var tw: Quaternion = Quaternion(Vector3.UP, deg_to_rad(deg * (1.0 if side == "R" else -1.0)))
		for t: int in a.get_track_count():
			if a.track_get_type(t) != Animation.TYPE_ROTATION_3D:
				continue
			var path: String = str(a.track_get_path(t))
			if not (path.ends_with(":Hand.%s" % side) or path.ends_with(":Hand%s" % side)):
				continue
			for k: int in a.track_get_key_count(t):
				var q: Quaternion = a.track_get_key_value(t, k)
				a.track_set_key_value(t, k, q * tw)
