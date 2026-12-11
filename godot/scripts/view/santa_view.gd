# 산타(웹판 src/scene/santa.ts). 사용자가 준 에셋 santa.glb: 뼈 15개(Hips·Spine·Head·UpperArm/Forearm/Hand·Thigh/Shin/Foot),
# 동작은 Idle·ReceiveGift 둘뿐이라 걷기·손 흔들기·썰매 받치기·앉기·살펴보기·고개 숙이기는 뼈를 직접 돌려 얹는다(화면 전용, 판정과 무관).
class_name SantaView
extends CharacterView

## 에셋 기준: 모자를 뺀 머리 꼭대기 높이(m)
const ASSET_HEAD_TOP: float = 1.66
## 웹판 SANTA_HEIGHT(src/scene/characters.ts)
const SANTA_HEIGHT: float = 4.3
## 손 흔들기 각도(인물 기준 축, 라디안): 위팔 옆으로 들기·앞으로, 아래팔 세우기, 흔들기 폭, 손목 따라 흔들기, 아래팔 비틀기
const WAVE: Dictionary = {"raise": -1.6, "forward": 0.1, "bend": -1.4, "swing": 0.36, "wrist": 0.2, "twist": 1.57}
const WAVE_RATE: float = 7.5
## 뼈로 만드는 연출 동작(에셋에 없는 것)
const PROCS: Array[String] = ["Sit", "Inspect", "Wave"]

## 머리 꼭대기(모자 제외) 높이
@export var height: float = SANTA_HEIGHT

var B: Dictionary = {}
## 서 있을 때 엉덩이 높이(뿌리 기준). 앉으면 엉덩이가 뿌리 높이(= 좌석 면)에 오도록 몸을 내린다
var hip_h: float = 0.0

var _current: StringName = &""
var _proc: String = ""
var _inspect_k: float = 0.0
var _insp: Dictionary = {"bend": 0.0, "chin": 0.0, "point": 0.0}
var _sit_k: float = 0.0
var _proc_t: float = 0.0
var _look_down: float = 0.0
var _last_t: float = NAN
var _stride: float = 0.0
var _walk_k: float = 0.0
var _hold_k: float = 0.0
## 작은 것을 두 손에 받쳐 든다(6장 스노글로브)
var _cradle_k: float = 0.0
var _wave_k: float = 0.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	setup_view()
	var s: float = height / ASSET_HEAD_TOP
	rig.scale = Vector3(s, s, s)
	own_materials(0.0)
	add_shadow(0.42 * s)
	B = {
		"hips": bone("Hips"), "spine": bone("Spine"), "head": bone("Head"),
		"ul": bone("UpperArm.L"), "ur": bone("UpperArm.R"), "fl": bone("Forearm.L"), "fr": bone("Forearm.R"),
		"hr": bone("Hand.R"), "tl": bone("Thigh.L"), "tr": bone("Thigh.R"), "sl": bone("Shin.L"), "sr": bone("Shin.R"),
	}
	var hb: int = B["hips"]
	hip_h = to_local(bone_world(hb)).y if hb >= 0 else height * 0.48
	var keep: Array[int] = []
	for v: int in B.values():
		keep.append(v)
	keep_clean(keep)
	_play(&"Idle", {})


func _play(clip: StringName, o: Dictionary) -> void:
	if not anim.has_animation(clip) or clip == _current:
		return
	var a: Animation = anim.get_animation(clip)
	a.loop_mode = Animation.LOOP_NONE if o.get("once", false) else Animation.LOOP_LINEAR
	var fade: float = o.get("fade", 0.3)
	anim.play(clip, fade if _current != &"" else 0.0, o.get("speed", 1.0))
	_current = clip


## 동작 고르기. clip ""(웹판 null) = 서 있기. 에셋 동작이나 연출 동작이 없으면 false
func act(clip: String, o: Dictionary = {}) -> bool:
	if clip == "":
		_proc = ""
		_play(&"Idle", o)
		return true
	if clip in PROCS:
		if clip == "Wave" and _proc != "Wave":
			_proc_t = 0.0
		_proc = clip
		_play(&"Idle", o)
		return true
	if not anim.has_animation(clip):
		return false
	_proc = ""
	_play(StringName(clip), o)
	return true


## 고개 숙이기(0 앞 ~ 1 발밑)
func look(down: float) -> void:
	_look_down = clampf(down, 0.0, 1.0)


## 화면마다: t 흐른 시간(초), moving 걷는 중, pose {carry, act}
func animate(t: float, moving: bool, pose: Dictionary = {}) -> void:
	var dt: float = 0.0 if is_nan(_last_t) else clampf(t - _last_t, 0.0, 0.1)
	_last_t = t
	step_animation(dt)
	var carry: String = pose.get("carry", "none")
	var holding: bool = carry == "heavy" or carry == "grip"
	_walk_k = ease_to(_walk_k, 1.0 if moving else 0.0, dt, 6)
	_hold_k = ease_to(_hold_k, 1.0 if holding else 0.0, dt, 4)
	_cradle_k = ease_to(_cradle_k, 1.0 if carry == "cradle" else 0.0, dt, 4)
	_wave_k = ease_to(_wave_k, 1.0 if _proc == "Wave" else 0.0, dt, 5)
	_sit_k = ease_to(_sit_k, 1.0 if _proc == "Sit" else 0.0, dt, 6)
	_inspect_k = ease_to(_inspect_k, 1.0 if _proc == "Inspect" else 0.0, dt, 3)
	var ph: int = roundi(float(pose.get("act", 0.0)))
	var insp_on: bool = _proc == "Inspect"
	_insp["bend"] = ease_to(_insp["bend"], 1.0 if insp_on and ph == 0 else 0.0, dt, 2.5)
	_insp["chin"] = ease_to(_insp["chin"], 1.0 if insp_on and ph == 1 else 0.0, dt, 2.5)
	_insp["point"] = ease_to(_insp["point"], 1.0 if insp_on and ph == 2 else 0.0, dt, 2.5)
	if moving:
		_stride += dt * (5.2 if holding else 6.4)
	_proc_t += dt
	_walk_pose()
	_hold_pose()
	_cradle_pose()
	_wave_pose()
	_sit_pose()
	_inspect_pose()
	# 고개 숙이기: 머리 먼저, 많이 숙이면 등도 조금
	if _look_down > 0.001:
		turn(B["spine"], AX_X, 0.18 * _look_down)
		turn(B["head"], AX_X, 0.42 * _look_down)


## 걷기: 다리를 앞뒤로, 무릎을 굽히고, 팔은 반대로 흔든다(무거운 걸 받치면 팔은 그대로)
func _walk_pose() -> void:
	var w: float = _walk_k
	if w <= 0.001:
		return
	var s: float = sin(_stride)
	var c: float = cos(_stride)
	turn(B["tl"], AX_X, -0.42 * s * w)
	turn(B["tr"], AX_X, 0.42 * s * w)
	turn(B["sl"], AX_X, 0.55 * maxf(0.0, c) * w)
	turn(B["sr"], AX_X, 0.55 * maxf(0.0, -c) * w)
	var arm: float = 0.32 * s * w * (1.0 - _hold_k)
	turn(B["ul"], AX_X, arm)
	turn(B["ur"], AX_X, -arm)
	turn(B["spine"], AX_Y, 0.06 * s * w)
	_hips_up((absf(c) - 0.6) * 0.025 * w)


## 받치기: 두 팔을 앞으로 쭉, 팔꿈치를 조금 굽힌다. 몸은 살짝 뒤로 버틴다
func _hold_pose() -> void:
	var k: float = _hold_k
	if k <= 0.001:
		return
	turn(B["ul"], AX_X, -1.25 * k)
	turn(B["ur"], AX_X, -1.25 * k)
	turn(B["ul"], AX_Z, -0.18 * k)
	turn(B["ur"], AX_Z, 0.18 * k)
	turn(B["fl"], AX_X, -0.35 * k)
	turn(B["fr"], AX_X, -0.35 * k)
	turn(B["spine"], AX_X, -0.08 * k)
	_hips_up(-0.03 * k)


## 두 손을 가슴 앞에 모아 작은 것을 받친다(손 사이 = 앞 0.95, 높이 약 2.5)
func _cradle_pose() -> void:
	var k: float = _cradle_k
	if k <= 0.001:
		return
	for a: Array in [["ul", "fl", -1.0], ["ur", "fr", 1.0]]:
		turn(B[a[0]], AX_X, -0.7 * k)
		turn(B[a[0]], AX_Y, 0.7 * float(a[2]) * k)
		turn(B[a[1]], AX_X, -0.2 * k)


## 손 흔들기(오른손, "안녕"): 위팔은 옆으로 어깨보다 조금 높이·조금 앞으로, 아래팔을 세워 팔꿈치를 축으로 흔든다
func _wave_pose() -> void:
	var k: float = _wave_k
	if k <= 0.001:
		return
	var sw: float = sin(_proc_t * WAVE_RATE) * minf(1.0, _proc_t * 3.0)
	turn(B["ur"], AX_Z, WAVE["raise"] * k)
	turn(B["ur"], AX_Y, WAVE["forward"] * k)
	turn(B["fr"], AX_Z, (WAVE["bend"] + WAVE["swing"] * sw) * k)
	turn(B["hr"], AX_Z, WAVE["wrist"] * sw * k)
	# 아래팔을 제 길이 축(뼈의 +y)으로 비틀어 손바닥이 앞, 엄지가 몸 안쪽을 보게 한다
	var tw: float = WAVE["twist"] * k
	var fr: int = B["fr"]
	if fr >= 0 and tw != 0.0:
		skeleton.set_bone_pose_rotation(fr, skeleton.get_bone_pose_rotation(fr) * Quaternion(AX_Y, tw))
	turn(B["spine"], AX_Z, 0.04 * k)
	turn(B["head"], AX_Z, 0.06 * k)


## 앉기(썰매 좌석): 허벅지를 앞으로 눕히고 무릎을 조금 굽힌다. 엉덩이를 뿌리 높이까지 내리고, 두 손은 앞에
func _sit_pose() -> void:
	rig.position.y = -hip_h * _sit_k
	shadow.visible = _sit_k < 0.5
	var k: float = _sit_k
	if k <= 0.001:
		return
	turn(B["tl"], AX_X, -1.5 * k)
	turn(B["tr"], AX_X, -1.5 * k)
	turn(B["sl"], AX_X, 0.5 * k)
	turn(B["sr"], AX_X, 0.5 * k)
	turn(B["spine"], AX_X, -0.06 * k)
	turn(B["ul"], AX_X, -0.7 * k)
	turn(B["ur"], AX_X, -0.7 * k)
	turn(B["fl"], AX_X, -0.5 * k)
	turn(B["fr"], AX_X, -0.5 * k)


## 썰매 살펴보기(걸을 때는 줄인다): 허리 굽혀 들여다보기(act 0) / 턱 괴고 생각(1) / 허리에 손 얹고 가리키기(2)
func _inspect_pose() -> void:
	if _inspect_k <= 0.001:
		return
	var still: float = 1.0 - _walk_k
	var kb: float = _insp["bend"] * still
	var kc: float = _insp["chin"] * still
	var kp: float = _insp["point"] * still
	var breathe: float = sin(_proc_t * 1.3)
	turn(B["spine"], AX_X, (0.5 + 0.04 * breathe) * kb)
	turn(B["head"], AX_X, 0.32 * kb)
	turn(B["head"], AX_Y, 0.25 * sin(_proc_t * 0.7) * kb)
	turn(B["ul"], AX_X, -0.45 * kb)
	turn(B["ur"], AX_X, -0.45 * kb)
	turn(B["fl"], AX_X, -0.25 * kb)
	turn(B["fr"], AX_X, -0.25 * kb)
	turn(B["tl"], AX_X, -0.28 * kb)
	turn(B["tr"], AX_X, -0.28 * kb)
	turn(B["sl"], AX_X, 0.4 * kb)
	turn(B["sr"], AX_X, 0.4 * kb)
	_hips_up(-0.05 * kb)
	turn(B["ur"], AX_X, -0.95 * kc)
	turn(B["ur"], AX_Z, 0.25 * kc)
	turn(B["fr"], AX_X, -2.0 * kc)
	turn(B["ul"], AX_X, -0.5 * kc)
	turn(B["ul"], AX_Z, -0.2 * kc)
	turn(B["fl"], AX_X, -1.3 * kc)
	turn(B["head"], AX_Z, 0.14 * kc)
	turn(B["head"], AX_X, (0.12 + 0.07 * maxf(0.0, sin(_proc_t * 2.2))) * kc)
	turn(B["ul"], AX_Z, 0.55 * kp)
	turn(B["ul"], AX_X, 0.25 * kp)
	turn(B["fl"], AX_Z, 1.3 * kp)
	turn(B["ur"], AX_X, -0.85 * kp)
	turn(B["ur"], AX_Z, -0.15 * kp)
	turn(B["fr"], AX_X, -0.12 * kp)
	turn(B["spine"], AX_X, 0.15 * kp)
	turn(B["spine"], AX_Y, -0.12 * kp)
	turn(B["head"], AX_X, 0.18 * kp)


## 엉덩이 뼈를 제 부모 기준 위(+y)로 옮긴다(웹판 B.hips.position.y += …)
func _hips_up(dy: float) -> void:
	var hb: int = B["hips"]
	if hb >= 0:
		skeleton.set_bone_pose_position(hb, skeleton.get_bone_pose_position(hb) + Vector3(0, dy, 0))
