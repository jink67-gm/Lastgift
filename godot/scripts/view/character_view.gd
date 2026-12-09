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

var _clean_bones: PackedInt32Array = PackedInt32Array()
var _clean_rot: Array[Quaternion] = []
var _clean_pos: PackedVector3Array = PackedVector3Array()


## 하위 씬이 _ready에서 먼저 부른다
func setup_view() -> void:
	rig = get_node(rig_path) as Node3D
	skeleton = rig.find_children("*", "Skeleton3D", true, false)[0] as Skeleton3D
	anim = find_children("*", "AnimationPlayer", true, false)[0] as AnimationPlayer
	_own_animations()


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


func meshes() -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	for n: Node in rig.find_children("*", "MeshInstance3D", true, false):
		out.append(n as MeshInstance3D)
	return out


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
func add_shadow(radius: float) -> void:
	var verts: PackedVector3Array = PackedVector3Array()
	var normals: PackedVector3Array = PackedVector3Array()
	var seg: int = 24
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
	mat.albedo_color = SHADOW_COLOR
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


## 지금 뼈 자세로 피부를 입힌 몸의 경계 상자(space 기준). 웹판 Box3.setFromObject(뼈대 있는 몸)와 같다
func skinned_bounds(space: Node3D) -> AABB:
	var lo: Vector3 = Vector3(INF, INF, INF)
	var hi: Vector3 = Vector3(-INF, -INF, -INF)
	var to_space: Transform3D = space.global_transform.affine_inverse() * skeleton.global_transform
	for mi: MeshInstance3D in meshes():
		var skin: Skin = mi.skin
		var xf: Array[Transform3D] = []
		for i: int in skin.get_bind_count():
			var b: int = skin.get_bind_bone(i)
			if b < 0:
				b = skeleton.find_bone(skin.get_bind_name(i))
			xf.append(to_space * skeleton.get_bone_global_pose(b) * skin.get_bind_pose(i))
		for s: int in mi.mesh.get_surface_count():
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


static func ease_to(k: float, want: float, dt: float, rate: float) -> float:
	return k + (want - k) * minf(1.0, dt * rate)
