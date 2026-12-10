# 캐릭터 화면 공통(웹판 src/scene/santa.ts·littleElf.ts가 함께 쓰던 도구). 판정과 무관한 화면 전용.
# GLB 상속 씬의 뿌리에 붙는다: 뿌리(웹판 root) 아래 rig(웹판 model, 뼈대를 담은 노드)를 키우고 옮긴다.
#   - 동작(AnimationPlayer)은 인스턴스마다 따로 복사해 반복·한 번을 따로 정한다(웹판 action마다 setLoop).
#   - 화면마다 직접 advance한다(웹판 mixer.update). 그 뒤에 뼈를 "인물 기준 축"으로 더 돌린다(turn).
#   - 더한 회전이 쌓이지 않게: 동작 전에 깨끗한 값으로 되돌리고, 동작 뒤 값을 다시 깨끗한 값으로 둔다.
class_name CharacterView
extends Node3D

## 발밑 그림자 색(웹판 #1b2433, 불투명도 0.25)
const SHADOW_COLOR: Color = Color(0x1b / 255.0, 0x24 / 255.0, 0x33 / 255.0, 0.25)
## 인물 기준 축: x 인물 왼쪽, y 위, z 앞(웹판과 같다. glTF 그대로 +Z가 정면)
const AX_X: Vector3 = Vector3(1, 0, 0)
const AX_Y: Vector3 = Vector3(0, 1, 0)
const AX_Z: Vector3 = Vector3(0, 0, 1)

## 웹판 model: 뼈대를 담은 노드(이 노드의 크기·위치·기울기를 바꾼다)
@export var rig_path: NodePath

var rig: Node3D
var skeleton: Skeleton3D
var anim: AnimationPlayer
var shadow: MeshInstance3D

var _meshes: Array[MeshInstance3D] = []
var _clean_bones: PackedInt32Array = PackedInt32Array()
var _clean_rot: Array[Quaternion] = []
var _clean_pos: PackedVector3Array = PackedVector3Array()


## 하위 씬이 _ready에서 먼저 부른다
func setup_view() -> void:
	rig = get_node(rig_path) as Node3D
	skeleton = rig.find_children("*", "Skeleton3D", true, false)[0] as Skeleton3D
	anim = find_children("*", "AnimationPlayer", true, false)[0] as AnimationPlayer
	_own_animations()
	meshes()
	_use_vertex_colors()


## 웹판 GLTFLoader는 정점 색(COLOR_0)이 있으면 재질에 vertexColors를 켠다. Godot 가져오기는 재질에 따라 꺼 두므로
## (예: 꼬마 요정·민재·지우·유나의 팔레트 재질 → 하얗게 나왔다) 이 인스턴스 재질로 복사해 켠다
func _use_vertex_colors() -> void:
	for mi: MeshInstance3D in meshes():
		for i: int in mi.mesh.get_surface_count():
			if (mi.mesh.surface_get_format(i) & Mesh.ARRAY_FORMAT_COLOR) == 0:
				continue
			var m: BaseMaterial3D = mi.get_active_material(i) as BaseMaterial3D
			if m == null or m.vertex_color_use_as_albedo:
				continue
			var own: BaseMaterial3D = m.duplicate() as BaseMaterial3D
			own.vertex_color_use_as_albedo = true
			mi.set_surface_override_material(i, own)


## 동작을 이 인스턴스 것으로 복사한다(반복 설정이 다른 인스턴스로 번지지 않게). 기본은 반복(웹판 LoopRepeat)
func _own_animations() -> void:
	for lib_name: StringName in anim.get_animation_library_list():
		var src: AnimationLibrary = anim.get_animation_library(lib_name)
		var lib: AnimationLibrary = AnimationLibrary.new()
		for a: StringName in src.get_animation_list():
			var copy: Animation = src.get_animation(a).duplicate() as Animation
			copy.loop_mode = Animation.LOOP_LINEAR
			lib.add_animation(a, copy)
		anim.remove_animation_library(lib_name)
		anim.add_animation_library(lib_name, lib)
	anim.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL


## 모델에 원래 있던 메시(나중에 붙인 소품·빛은 빼고). 처음 부를 때 모아 둔다
func meshes() -> Array[MeshInstance3D]:
	if _meshes.is_empty():
		for n: Node in rig.find_children("*", "MeshInstance3D", true, false):
			_meshes.append(n as MeshInstance3D)
	return _meshes


## 재질을 인스턴스 것으로 복사해 고친다(웹판 metalness = 0 등). roughness < 0이면 그대로.
## 뼈로 움직이는 몸은 처음 상자 밖으로 나가므로 화면 밖 판정 여유를 넉넉히(웹판 frustumCulled = false)
func own_materials(metallic: float, roughness: float = -1.0) -> void:
	for mi: MeshInstance3D in meshes():
		mi.extra_cull_margin = 16.0
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for i: int in mi.mesh.get_surface_count():
			var m: Material = mi.get_active_material(i)
			if not (m is BaseMaterial3D):
				continue
			var own: BaseMaterial3D = m.duplicate() as BaseMaterial3D
			own.metallic = metallic
			if roughness >= 0.0:
				own.roughness = roughness
			mi.set_surface_override_material(i, own)


## 발밑 그림자(웹판 CircleGeometry(radius, 24), 땅 위 0.01)
func add_shadow(radius: float, opacity: float = 0.25, segments: int = 24) -> void:
	var verts: PackedVector3Array = PackedVector3Array()
	var normals: PackedVector3Array = PackedVector3Array()
	var seg: int = segments
	for i: int in seg:
		var a0: float = TAU * i / seg
		var a1: float = TAU * (i + 1) / seg
		verts.append_array([Vector3.ZERO, Vector3(cos(a1), 0, -sin(a1)) * radius, Vector3(cos(a0), 0, -sin(a0)) * radius])
		normals.append_array([Vector3.UP, Vector3.UP, Vector3.UP])
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(SHADOW_COLOR, opacity)
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	shadow = MeshInstance3D.new()
	shadow.name = "Shadow"
	shadow.mesh = mesh
	shadow.material_override = mat
	shadow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	shadow.position.y = 0.01
	add_child(shadow)


## 뼈 번호(이름의 점은 무시하고 비교, 웹판과 같다). 없으면 -1
func bone(bone_name: String) -> int:
	var want: String = bone_name.replace(".", "")
	for i: int in skeleton.get_bone_count():
		if skeleton.get_bone_name(i).replace(".", "") == want:
			return i
	return -1


## 뼈를 인물 기준 축(axis, rig 기준)으로 angle만큼 더 돌린다(웹판 turn: 부모 기준으로 바꾼 축으로 premultiply)
func turn(b: int, axis: Vector3, angle: float, eps: float = 0.0) -> void:
	if b < 0 or absf(angle) <= eps:
		return
	var q_rig: Quaternion = rig.global_basis.get_rotation_quaternion()
	var q_parent: Quaternion = skeleton.global_basis.get_rotation_quaternion()
	var parent: int = skeleton.get_bone_parent(b)
	if parent >= 0:
		q_parent = q_parent * skeleton.get_bone_global_pose(parent).basis.get_rotation_quaternion()
	var a: Vector3 = (q_parent.inverse() * (q_rig * axis)).normalized()
	skeleton.set_bone_pose_rotation(b, Quaternion(a, angle) * skeleton.get_bone_pose_rotation(b))


## 뼈 자리(월드)
func bone_world(b: int) -> Vector3:
	return skeleton.global_transform * skeleton.get_bone_global_pose(b).origin


## 더하기 전 깨끗한 값을 둘 뼈들(웹판 clean·touched)
func keep_clean(bones: Array[int]) -> void:
	_clean_bones = PackedInt32Array()
	_clean_rot = []
	_clean_pos = PackedVector3Array()
	for b: int in bones:
		if b < 0:
			continue
		_clean_bones.append(b)
		_clean_rot.append(skeleton.get_bone_pose_rotation(b))
		_clean_pos.append(skeleton.get_bone_pose_position(b))


## 깨끗한 값으로 되돌리고 → 동작을 dt만큼 → 그 값을 다시 깨끗한 값으로
func step_animation(dt: float) -> void:
	for i: int in _clean_bones.size():
		skeleton.set_bone_pose_rotation(_clean_bones[i], _clean_rot[i])
		skeleton.set_bone_pose_position(_clean_bones[i], _clean_pos[i])
	anim.advance(dt)
	for i: int in _clean_bones.size():
		_clean_rot[i] = skeleton.get_bone_pose_rotation(_clean_bones[i])
		_clean_pos[i] = skeleton.get_bone_pose_position(_clean_bones[i])


## 뼈를 월드 축(world_axis)으로 angle만큼 더 돌린다(웹판: 월드 방향에 회전을 앞곱해 부모 기준으로 되돌리기)
func turn_world(b: int, world_axis: Vector3, angle: float) -> void:
	if b < 0:
		return
	var q_parent: Quaternion = skeleton.global_basis.get_rotation_quaternion()
	var parent: int = skeleton.get_bone_parent(b)
	if parent >= 0:
		q_parent = q_parent * skeleton.get_bone_global_pose(parent).basis.get_rotation_quaternion()
	var a: Vector3 = (q_parent.inverse() * world_axis).normalized()
	skeleton.set_bone_pose_rotation(b, Quaternion(a, angle) * skeleton.get_bone_pose_rotation(b))


## 뼈의 월드 변환(뼈 크기 포함)
func bone_xform(b: int) -> Transform3D:
	return skeleton.global_transform * skeleton.get_bone_global_pose(b)


## 노드의 월드 변환. 뼈에 붙은 노드(BoneAttachment3D 아래)는 지금 뼈 자세로 바로 계산한다(화면 갱신 전에도 맞게)
func node_xform(n: Node3D) -> Transform3D:
	if n is BoneAttachment3D:
		var ba: BoneAttachment3D = n as BoneAttachment3D
		var b: int = ba.bone_idx if ba.bone_idx >= 0 else skeleton.find_bone(ba.bone_name)
		return bone_xform(b)
	var p: Node = n.get_parent()
	if p is Node3D and p != get_parent():
		return node_xform(p as Node3D) * n.transform
	return n.global_transform


## 지금 뼈 자세로 피부를 입힌 몸의 경계 상자(space 기준). 웹판 Box3.setFromObject와 같다:
## 뼈 없는 메시(칼·뿔)는 형상 상자 여덟 꼭짓점으로 넣는다. pick(mi, 면 번호) → false인 면은 뺀다
func skinned_bounds(space: Node3D, pick: Callable = Callable()) -> AABB:
	var lo: Vector3 = Vector3(INF, INF, INF)
	var hi: Vector3 = Vector3(-INF, -INF, -INF)
	var inv_space: Transform3D = node_xform(space).affine_inverse()
	var to_space: Transform3D = inv_space * skeleton.global_transform
	for mi: MeshInstance3D in meshes():
		if mi.skin == null:
			if pick.is_valid():
				var any: bool = false
				for s: int in mi.mesh.get_surface_count():
					any = any or pick.call(mi, s)
				if not any:
					continue
			var ab: AABB = mi.mesh.get_aabb()
			var xf_r: Transform3D = inv_space * node_xform(mi)
			for c: int in 8:
				var p_r: Vector3 = xf_r * ab.get_endpoint(c)
				lo = lo.min(p_r)
				hi = hi.max(p_r)
			continue
		var skin: Skin = mi.skin
		var xf: Array[Transform3D] = []
		for i: int in skin.get_bind_count():
			var b: int = skin.get_bind_bone(i)
			if b < 0:
				b = skeleton.find_bone(skin.get_bind_name(i))
			xf.append(to_space * skeleton.get_bone_global_pose(b) * skin.get_bind_pose(i))
		for s: int in mi.mesh.get_surface_count():
			if pick.is_valid() and not pick.call(mi, s):
				continue
			var arr: Array = mi.mesh.surface_get_arrays(s)
			var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			var bones: PackedInt32Array = arr[Mesh.ARRAY_BONES]
			var weights: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
			var per: int = bones.size() / verts.size()
			for v: int in verts.size():
				var p: Vector3 = Vector3.ZERO
				for k: int in per:
					var w: float = weights[v * per + k]
					if w != 0.0:
						p += (xf[bones[v * per + k]] * verts[v]) * w
				lo = lo.min(p)
				hi = hi.max(p)
	return AABB(lo, hi - lo)


## 지금 재생 중인 동작의 남은 시간이 거의 없나(한 번만 하는 동작이 끝났나)
func clip_done() -> bool:
	if anim.current_animation == "":
		return true
	var a: Animation = anim.get_animation(anim.current_animation)
	return anim.current_animation_position >= a.length - 1e-3


## 뼈에 붙는 자리(BoneAttachment3D)를 만들거나 있는 것을 쓴다
func attachment(b: int) -> BoneAttachment3D:
	var nm: String = "At_%s" % skeleton.get_bone_name(b).replace(".", "_")
	var ba: BoneAttachment3D = skeleton.get_node_or_null(nm) as BoneAttachment3D
	if ba == null:
		ba = BoneAttachment3D.new()
		ba.name = nm
		skeleton.add_child(ba)
		ba.bone_name = skeleton.get_bone_name(b)
	return ba


## 둥근 빛 번짐(가운데 밝고 가장자리로 사라짐, 더하기 섞기, 늘 카메라를 본다). 크기 1 = 지름 1
static func glow_quad(color: Color, opacity: float) -> MeshInstance3D:
	var g: Gradient = Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.25, 0.6, 1.0])
	g.colors = PackedColorArray([Color(1, 1, 1, 1), Color(1, 1, 1, 0.55), Color(1, 1, 1, 0.12), Color(1, 1, 1, 0)])
	var tex: GradientTexture2D = GradientTexture2D.new()
	tex.gradient = g
	tex.width = 64
	tex.height = 64
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(1.0, 0.5)
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mat.billboard_keep_scale = true  # 웹판 Sprite: 부모 크기·자기 크기를 따른다
	mat.albedo_texture = tex
	mat.albedo_color = Color(color, opacity)
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2.ONE
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = q
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.extra_cull_margin = 4.0
	return mi


static func glow_set(mi: MeshInstance3D, opacity: float) -> void:
	var mat: StandardMaterial3D = mi.material_override as StandardMaterial3D
	mat.albedo_color.a = opacity


static func ease_to(k: float, want: float, dt: float, rate: float) -> float:
	return k + (want - k) * minf(1.0, dt * rate)
