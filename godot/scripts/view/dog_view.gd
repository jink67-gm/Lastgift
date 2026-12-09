# 콩이(유기견, 웹판 src/scene/characters.ts createKongi): Quaternius Shiba Inu(CC0)를 주황·크림색으로 다시 칠하고 줄였다.
# 0장·3장·5·6장. 동작은 "AnimalArmature|" 이름만 쓴다(앞 이름은 뗀다). 판정과 무관.
class_name DogView
extends CharacterView

## 머리 꼭대기 약 1.15(0장 요정 키 1.32보다 조금 작다). 사람 기준 시바견(약 45 cm)
const DOG_SCALE: float = 0.37
const PREFIX: String = "AnimalArmature|"
const PAINT: Dictionary = {"Main": "#d9822b", "Main_Light": "#f6ead8", "Eyes_White": "#ffffff"}

var _current: StringName = &""
var _tail: Array[int] = []
var _necks: Array[int] = []
var _nose_down: float = 0.0
var _head_down: float = 0.0
var _head_side: float = 0.0
var _wag: float = 0.0
var _t: float = 0.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	setup_view()
	own_materials(0.0, 0.9)
	for mi: MeshInstance3D in meshes():
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for i: int in mi.mesh.get_surface_count():
			var m: BaseMaterial3D = mi.get_surface_override_material(i) as BaseMaterial3D
			if m != null and PAINT.has(m.resource_name):
				m.albedo_color = Color(PAINT[m.resource_name])
	rig.transform = Transform3D(Basis.from_scale(Vector3.ONE * DOG_SCALE)) * rig.transform
	for i: int in skeleton.get_bone_count():
		var n: String = skeleton.get_bone_name(i)
		if n.length() == 5 and n.begins_with("Tail") and n[4].is_valid_int():
			_tail.append(i)
	_tail.sort_custom(func(a: int, b: int) -> bool: return skeleton.get_bone_name(a) < skeleton.get_bone_name(b))
	for n: String in ["Neck1", "Neck2"]:
		var b: int = skeleton.find_bone(n)
		if b >= 0:
			_necks.append(b)
	keep_clean(_tail + _necks)
	play("Idle")
	# 발바닥을 바닥에
	step_animation(0.3)
	rig.position.y -= skinned_bounds(self).position.y
	add_shadow(0.42, 0.22, 20)
	shadow.scale = Vector3(0.6, 1.0, 1.25)


## Gallop·Walk·Idle·Idle_2_HeadLow 등. 없으면 false
func play(clip: String, o: Dictionary = {}) -> bool:
	var c: StringName = StringName(PREFIX + clip)
	if not anim.has_animation(c):
		return false
	anim.speed_scale = float(o.get("speed", 1.0))
	if c == _current:
		return true
	anim.play(c, 0.0 if _current == &"" else float(o.get("fade", 0.2)))
	_current = c
	return true


## 꼬리 흔들기 세기(0~1)
func wag(a: float) -> void:
	_wag = clampf(a, 0.0, 1.0)


## 코를 땅에 대고 달리기(0~1): 목을 숙여 머리를 낮춘다
func nose(a: float) -> void:
	_nose_down = clampf(a, 0.0, 1.0)


## 연출용 고개: down(-1 올려다보기 ~ 1 숙이기), side(-1~1 옆으로 갸웃·볼 비비기)
func head(down: float, side: float) -> void:
	_head_down = clampf(down, -1.0, 1.0)
	_head_side = clampf(side, -1.0, 1.0)


func _rot_neck(axis: Vector3, angle: float) -> void:
	var a: Vector3 = global_basis.get_rotation_quaternion() * axis
	for b: int in _necks:
		turn_world(b, a, angle)


func update(dt: float) -> void:
	_t += dt
	step_animation(dt)
	# 코를 땅에: 개 기준 옆 축(+x)으로 목을 앞아래로 숙인다
	var down: float = _nose_down + _head_down
	if absf(down) > 0.001:
		_rot_neck(AX_X, 0.42 * down)
	if absf(_head_side) > 0.001:
		_rot_neck(AX_Y, 0.35 * _head_side)
		_rot_neck(AX_Z, 0.3 * _head_side)
	if _wag > 0.001:
		for i: int in _tail.size():
			var q: Quaternion = Quaternion(Vector3(0, 0, 1), sin(_t * 16.0 - i * 0.6) * 0.35 * _wag)
			skeleton.set_bone_pose_rotation(_tail[i], skeleton.get_bone_pose_rotation(_tail[i]) * q)
