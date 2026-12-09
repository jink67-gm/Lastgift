# 유나(웹판 src/scene/yuna.ts): 사용자가 준 에셋 yuna.glb. 발바닥 가운데 원점, +Y 위, +Z 정면, 키 3.20.
# 동작: Idle·Walk·Wave·WindowLook·DrawSeated·ShowSketch. 스케치북·연필·의자와 손 모양은 GLB 안에 있고 동작이 보이고 숨긴다.
# 1장 창가·현관·끝 장면에 쓴다(4장 사진처럼 자세로 움직일 때는 PersonView role "yuna").
class_name YunaView
extends CharacterView

const YUNA_HEIGHT: float = 3.2
## 스케치북 펼친 두 쪽: 사용자가 준 고래 그림(2026-12-02)
const SKETCH: String = "res://assets/textures/custom/yuna-sketchbook.jpg"
const SKETCH_MATERIAL: String = "Whale in coloured pencil"

var _current: StringName = &""
var _head: int = -1
var _spine: int = -1
var _yaw_want: float = 0.0
var _pitch_want: float = 0.0
var _yaw_now: float = 0.0
var _pitch_now: float = 0.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	setup_view()
	_use_whale_sketch()
	# 그림자: 드리우기만(받지는 않음. Godot는 받기를 따로 끄지 않는다)
	for mi: MeshInstance3D in meshes():
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_head = bone("Head")
	_spine = bone("Spine")
	keep_clean([_head, _spine])
	play("Idle")


## 스케치북 펼친 면 재질만 고래 그림으로 바꾼다(glTF 텍스처 좌표 그대로)
func _use_whale_sketch() -> void:
	var tex: Texture2D = load(SKETCH) as Texture2D
	for mi: MeshInstance3D in meshes():
		for i: int in mi.mesh.get_surface_count():
			var m: Material = mi.get_active_material(i)
			if m is BaseMaterial3D and m.resource_name == SKETCH_MATERIAL:
				var own: BaseMaterial3D = m.duplicate() as BaseMaterial3D
				own.albedo_texture = tex
				own.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC  # 웹판 anisotropy 4
				mi.set_surface_override_material(i, own)


## 동작 바꾸기(같은 동작이면 그대로). o: once(한 번만 하고 마지막 자세 유지)·fade·speed
func play(clip: String, o: Dictionary = {}) -> void:
	var c: StringName = StringName(clip)
	if not anim.has_animation(c) or c == _current:
		return
	anim.get_animation(c).loop_mode = Animation.LOOP_NONE if o.get("once", false) else Animation.LOOP_LINEAR
	anim.play(c, 0.0 if _current == &"" else float(o.get("fade", 0.35)), float(o.get("speed", 1.0)))
	_current = c


## 고개 돌리기(라디안, +는 유나의 왼쪽) · 고개 숙이기(라디안, +는 아래)
func look(yaw: float, pitch: float = 0.0) -> void:
	_yaw_want = yaw
	_pitch_want = pitch


func update(dt: float) -> void:
	step_animation(dt)
	# 고개·윗몸을 동작 위에 살짝 더 돌린다(두리번거리기·내려다보기). 웹판 Euler(XYZ) 뒤곱
	var k: float = 1.0 - exp(-dt * 6.0)
	_yaw_now += (_yaw_want - _yaw_now) * k
	_pitch_now += (_pitch_want - _pitch_now) * k
	if _spine >= 0 and absf(_yaw_now) > 1e-3:
		var q: Quaternion = Quaternion.from_euler(Vector3(0, _yaw_now * 0.35, 0))
		skeleton.set_bone_pose_rotation(_spine, skeleton.get_bone_pose_rotation(_spine) * q)
	if _head >= 0 and (absf(_yaw_now) > 1e-3 or absf(_pitch_now) > 1e-3):
		var e: Basis = Basis.from_euler(Vector3(_pitch_now, _yaw_now * 0.65, 0), EULER_ORDER_XYZ)
		skeleton.set_bone_pose_rotation(_head, skeleton.get_bone_pose_rotation(_head) * e.get_rotation_quaternion())
