# 사람 에셋(웹판 src/scene/people.ts createAssetPerson): 민재·아빠·엄마·할머니·유나·지우.
# 발바닥 가운데 원점, +Z 정면, 키는 에셋 그대로(PERSON_HEIGHT). 장면이 주는 자세(PersonPose)를 동작으로 바꿔 튼다.
# 자세: {walk, crouch, look, turn, armL, armR}(팔: down·wave·beckon·reach·hold·hug·pet), clip(있으면 그 동작을 바로 튼다: 연출용)
# 2장 수선집의 코트 소녀·재봉사(사용자 에셋, 2026-12-09)도 같은 방식으로 쓴다(Godot판에서 처음 넣음, 웹판에는 아직 없다).
class_name PersonView
extends CharacterView

## 키(게임 단위): 민재(3~4학년, 약 1.35 m), 엄마(약 1.62 m), 아빠(약 1.75 m), 할머니(약 1.52 m), 유나·지우(에셋 키 그대로)
const PERSON_HEIGHT: Dictionary = {"minjae": 3.3, "mom": 3.95, "dad": 4.27, "grandma": 3.7, "yuna": 3.2, "jiwoo": 3.34, "coat_girl": 2.99, "seamstress": 3.89}
## 지우 장갑 색(베이지)
const JIWOO_MITTEN: String = "#d8c3a2"
## 한 번만 하는 동작 · 되풀이 구간(초): 쓰다듬기는 서서 시작해 서서 끝나므로 무릎 꿇은 가운데만 되풀이한다
const SPEC: Dictionary = {
	"minjae": {"once": ["CrouchBall", "RollBall", "Reach", "Hug"], "loop": {}},
	"dad": {"once": ["Crouch"], "loop": {"KneelPet": [0.9, 2.6]}},
	"mom": {"once": ["Crouch", "OfferBowl", "LayBlanket"], "loop": {}},
	"yuna": {"once": [], "loop": {}},
	"jiwoo": {"once": [], "loop": {}},
	"grandma": {"once": ["PressButton"], "loop": {}},
	# 코트 소녀: 받기·손 내밀어 보기는 한 번 하고 그 자세로 멈춘다. BeforeRepair(긴 소매를 만지작)는 되풀이
	"coat_girl": {"once": ["ReceiveCoat", "ShowHands"], "loop": {}},
	# 재봉사: 소매 박기(SewSleeve)는 되풀이, 실 끊기·코트 건네기는 한 번
	"seamstress": {"once": ["SnipThread", "OfferCoat"], "loop": {}},
}
const STAND: Dictionary = {"walk": 0.0, "crouch": 0.0, "look": 0.0, "armL": "down", "armR": "down"}

@export_enum("minjae", "dad", "mom", "grandma", "yuna", "jiwoo", "coat_girl", "seamstress") var role: String = "minjae"

var height: float = 0.0
var _head: int = -1
var _hands: Dictionary = {}
var _current: StringName = &""
var _last_t: float = NAN
var _turn_now: float = 0.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	setup_view()
	height = PERSON_HEIGHT[role]
	# 지우: 에셋 손이 어색해 민재 장갑 모양의 베이지 벙어리장갑을 씌운다(쉬는 자세일 때)
	if role == "jiwoo":
		Mittens.add(self, JIWOO_MITTEN)
		Mittens.twist_wave_hand(anim)
	_head = bone("Head")
	# 쥐는 자리(Grip)가 있으면 그곳, 없으면 손 뼈
	for side: String in ["L", "R"]:
		var g: int = bone("Grip." + side)
		_hands[side] = g if g >= 0 else bone("Hand." + side)
	keep_clean([_head])
	_play(&"Idle")


static func any_arm(p: Dictionary, a: String) -> bool:
	return p.get("armL", "down") == a or p.get("armR", "down") == a


## 자세 → 민재 에셋 동작
static func minjae_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if any_arm(p, "hug"):
		return "Hug"
	if p.get("crouch", 0.0) > 0.3:
		return "RollBall" if any_arm(p, "reach") else "CrouchBall"
	if any_arm(p, "beckon"):
		return "Beckon"
	if any_arm(p, "wave"):
		return "Wave"
	if any_arm(p, "reach"):
		return "Reach"
	if p.get("look", 0.0) > 0.3:
		return "LookDown"
	return "Idle"


## 자세 → 아빠 에셋 동작(Idle·Walk·Crouch·KneelPet)
static func dad_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if p.get("crouch", 0.0) > 0.3:
		return "KneelPet" if any_arm(p, "pet") else "Crouch"
	return "Idle"


## 자세 → 엄마 에셋 동작(Idle·Walk·Crouch·CarryBowl·OfferBowl·LayBlanket·Wave)
static func mom_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if p.get("crouch", 0.0) > 0.3:
		return "LayBlanket" if any_arm(p, "reach") else "Crouch"
	if any_arm(p, "wave"):
		return "Wave"
	if any_arm(p, "reach"):
		return "OfferBowl"
	if any_arm(p, "hold"):
		return "CarryBowl"
	return "Idle"


## 자세 → 유나·지우 에셋 동작(둘 다 Idle·Walk·Wave)
static func kid_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if any_arm(p, "wave"):
		return "Wave"
	return "Idle"


## 자세 → 할머니 에셋 동작. 손을 뻗으면 단추 누르기(PressButton). 끝 사진은 브이 없이 서 있으므로 PhotoPose·VSign은 쓰지 않는다
static func grandma_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if any_arm(p, "reach"):
		return "PressButton"
	return "Idle"


## 자세 → 코트 소녀 동작. 받기(hold) → ReceiveCoat, 두 손 내밀기(reach) → ShowHands, 긴 소매 만지작은 clip "BeforeRepair"
static func coat_girl_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if any_arm(p, "hold"):
		return "ReceiveCoat"
	if any_arm(p, "reach"):
		return "ShowHands"
	return "Idle"


## 자세 → 재봉사 동작. 두 손으로 박기(reach) → SewSleeve, 건네기(hold) → OfferCoat, 실 끊기는 clip "SnipThread"
static func seamstress_clip(p: Dictionary) -> String:
	if p.get("walk", 0.0) > 0.0:
		return "Walk"
	if any_arm(p, "hold"):
		return "OfferCoat"
	if any_arm(p, "reach"):
		return "SewSleeve"
	return "Idle"


func clip_for(p: Dictionary) -> String:
	if p.has("clip") and anim.has_animation(StringName(p["clip"])):
		return p["clip"]
	match role:
		"coat_girl":
			return coat_girl_clip(p)
		"seamstress":
			return seamstress_clip(p)
		"minjae":
			return minjae_clip(p)
		"dad":
			return dad_clip(p)
		"mom":
			return mom_clip(p)
		"grandma":
			return grandma_clip(p)
	return kid_clip(p)


func _play(clip: StringName) -> void:
	var name_: StringName = clip if anim.has_animation(clip) else &"Idle"
	if name_ == _current:
		return
	var once: bool = String(clip) in SPEC[role]["once"]
	anim.get_animation(name_).loop_mode = Animation.LOOP_NONE if once else Animation.LOOP_LINEAR
	var first: bool = _current == &""
	anim.play(name_, 0.0 if first else 0.3)
	var win: Array = SPEC[role]["loop"].get(String(clip), [])
	if not win.is_empty() and not first:
		anim.seek(win[0], false)  # 이미 앉아 있으면 앉은 자리부터
	_current = name_


## 자세를 놓는다(t: 장면 시각)
func pose(p: Dictionary, t: float) -> void:
	var dt: float = 0.0 if is_nan(_last_t) else clampf(t - _last_t, 0.0, 0.1)
	_last_t = t
	var want: String = clip_for(p)
	if StringName(want) != _current:
		_play(StringName(want))
	step_animation(dt)
	var win: Array = SPEC[role]["loop"].get(String(_current), [])
	if not win.is_empty() and anim.current_animation_position > win[1]:
		anim.seek(win[0] + (anim.current_animation_position - win[1]), true)
	# 고개 돌리기: 동작 위에 얹는다(머리 뼈의 부모 기준 위 축)
	_turn_now += (float(p.get("turn", 0.0)) - _turn_now) * minf(1.0, dt * 6.0)
	if _head >= 0 and absf(_turn_now) > 1e-3:
		skeleton.set_bone_pose_rotation(_head, Quaternion(Vector3.UP, _turn_now) * skeleton.get_bone_pose_rotation(_head))


## 오른손·왼손 끝(월드): 물그릇·담요를 손에 들릴 때. 손 뼈가 없으면 뿌리
func hand(side: String) -> Vector3:
	var b: int = _hands.get(side, -1)
	return bone_world(b) if b >= 0 else global_position
