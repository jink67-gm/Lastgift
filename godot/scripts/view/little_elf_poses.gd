# 꼬마 요정 열쇠 자세·걸음 곡선(웹판 src/scene/littleElf.ts의 상수). 화면 전용.
# 열쇠 자세(라디안, 인물 기준 축): 허벅지 tl·tr(-: 앞으로 듦), 정강이 sl·sr(+: 무릎 굽힘), 허리 sp(+: 앞으로 숙임)·spY(비틀기),
# 위팔 al·ar(-: 앞·위로 듦), 팔 벌리기 az, 아래팔 fa(-: 굽힘), 엉덩이 높이 hy(엉덩이 높이 배, -: 낮춤), 몸 기울기 lean(+: 앞으로)
class_name LittleElfPoses
extends RefCounted

const FIELDS: Array[String] = ["tl", "tr", "sl", "sr", "sp", "spY", "al", "ar", "az", "fa", "hy", "lean"]

const CLIMB_SEC: float = 1.7
const PUSH_SEC: float = 0.8
const UNLOCK_SEC: float = 1.4
const DIG_SEC: float = 0.5
const HAND_DIG_SEC: float = 0.85
const SHAKE_POLE_SEC: float = 0.85
const MAKE_SNOWBALL_SEC: float = 1.0
const CAST_SEC: float = 0.8
## 열쇠 자세 동작의 길이(초): act(…, {at})로 진행을 규칙에 맞출 때 쓴다
const KEYED_SEC: Dictionary = {
	"Climb": CLIMB_SEC, "ClimbOut": CLIMB_SEC, "Push": PUSH_SEC, "Unlock": UNLOCK_SEC, "Dig": DIG_SEC,
	"HandDig": HAND_DIG_SEC, "ShakePole": SHAKE_POLE_SEC, "MakeSnowball": MAKE_SNOWBALL_SEC, "Cast": CAST_SEC,
}
const DEG: float = PI / 180.0

static var _keys: Dictionary = {}


static func key(u: float, k: Dictionary) -> Dictionary:
	var out: Dictionary = {"u": u}
	for f: String in FIELDS:
		out[f] = float(k.get(f, 0.0))
	return out


static func merged(a: Dictionary, b: Dictionary) -> Dictionary:
	var out: Dictionary = a.duplicate()
	out.merge(b, true)
	return out


## 동작 이름 → 열쇠 자세 목록
static func keys_of(kind: String) -> Array[Dictionary]:
	if _keys.is_empty():
		_build()
	var ks: Array[Dictionary] = []
	ks.assign(_keys.get(kind, _keys["Dig"]))
	return ks


## 열쇠 자세 사이를 부드럽게(smoothstep)
static func sample(keys: Array[Dictionary], u: float) -> Dictionary:
	var i: int = 0
	while i < keys.size() - 2 and u > float(keys[i + 1]["u"]):
		i += 1
	var a: Dictionary = keys[i]
	var b: Dictionary = keys[i + 1]
	var f0: float = clampf((u - float(a["u"])) / (float(b["u"]) - float(a["u"])), 0.0, 1.0)
	var f: float = f0 * f0 * (3.0 - 2.0 * f0)
	var out: Dictionary = {}
	for k: String in FIELDS:
		out[k] = float(a[k]) + (float(b[k]) - float(a[k])) * f
	return out


## 삽을 들고 서 있을 때(무릎 살짝 굽혀 두 손으로 앞에)
static func shovel_ready() -> Dictionary:
	var k: Dictionary = keys_of("Dig")[0]
	return k


## 사람 걸음 관절 각도 곡선(한 주기 0~1, 왼발이 땅에 닿는 순간 0, 라디안). 보행 분석 교과서 평균 곡선(Winter, Perry)을 줄인 것
static func gait_curve(keys: Array, u: float) -> float:
	var x: float = fposmod(u, 1.0)
	var i: int = 0
	while i < keys.size() - 2 and x > float(keys[i + 1][0]):
		i += 1
	var u0: float = keys[i][0]
	var a0: float = keys[i][1]
	var u1: float = keys[i + 1][0]
	var a1: float = keys[i + 1][1]
	var f: float = (x - u0) / (u1 - u0)
	var s: float = (1.0 - cos(PI * clampf(f, 0.0, 1.0))) / 2.0
	return (a0 + (a1 - a0) * s) * DEG


static func hip_flex(u: float) -> float:
	return gait_curve([[0, 32], [0.12, 28], [0.3, 8], [0.5, -14], [0.6, -6], [0.75, 24], [0.88, 36], [1, 32]], u)


static func knee_flex(u: float) -> float:
	return gait_curve([[0, 6], [0.15, 22], [0.35, 6], [0.5, 10], [0.62, 42], [0.73, 68], [0.85, 40], [0.95, 8], [1, 6]], u)


static func arm_swing(u: float) -> float:
	return gait_curve([[0, 24], [0.5, -20], [1, 24]], u)


## 0장 요정 마법: 손을 가슴 앞에 모았다가 → 대상 쪽으로 휙 뻗고 → 손끝을 살짝 돌리며 잠시 유지 → 거둔다
static func cast_keys(aim: float, both: bool, lean: float, end: Dictionary = {}) -> Array[Dictionary]:
	var arms: Callable = func(r: float, l: float) -> Dictionary:
		return {"ar": r, "al": r} if both else {"ar": r, "al": l}
	var hold: Dictionary = {"tl": -0.15, "sl": 0.2, "lean": lean}
	return [
		key(0, {}),
		key(0.14, merged(arms.call(-0.9, -0.7), {"fa": -1.3, "az": -0.25, "spY": -0.18, "sp": -0.05, "lean": -0.04, "hy": 0.02})),
		key(0.3, merged(merged(arms.call(aim, -0.45), hold), {"fa": -0.05, "az": 0.15 if both else 0.1, "spY": 0.12, "sp": 0.08})),
		key(0.48, merged(merged(arms.call(aim - 0.12, -0.5), hold), {"fa": -0.25, "az": 0.2 if both else 0.12, "spY": 0.08, "sp": 0.06})),
		key(0.66, merged(merged(arms.call(aim + 0.08, -0.45), hold), {"fa": -0.08, "az": 0.12 if both else 0.1, "spY": 0.12, "sp": 0.08})),
		key(0.84, end if not end.is_empty() else merged(arms.call(aim * 0.5, -0.3), {"fa": -0.3, "lean": lean * 0.4})),
		key(1, {}),
	]


static func _build() -> void:
	# 담 넘기(바깥 → 안): 웅크려 손을 뻗고 → 상자 위로 → 울타리 위를 짚고 → 다리를 접어 넘기고 → 착지 → 일어선다
	_keys["Climb"] = [
		key(0, {}),
		key(0.14, {"tl": -0.6, "tr": -0.6, "sl": 1.0, "sr": 1.0, "sp": 0.3, "al": -1.6, "ar": -1.6, "fa": -0.2, "hy": -0.2}),
		key(0.25, {"tl": -1.7, "tr": -0.1, "sl": 1.7, "sr": 0.25, "sp": 0.4, "al": -1.9, "ar": -1.7, "fa": -0.3, "lean": 0.15}),
		key(0.36, {"tl": -0.5, "tr": -1.4, "sl": 0.6, "sr": 1.7, "sp": 0.25, "al": -2.1, "ar": -2.2, "fa": -0.2}),
		key(0.46, {"tl": -0.9, "tr": -0.9, "sl": 1.3, "sr": 1.3, "sp": 0.85, "al": -1.05, "ar": -1.05, "fa": -0.15, "hy": -0.18, "lean": 0.25}),
		key(0.56, {"tl": -1.5, "tr": -1.5, "sl": 2.0, "sr": 2.0, "sp": 0.75, "al": -0.7, "ar": -0.7, "fa": -0.1, "hy": -0.05, "lean": 0.35}),
		key(0.65, {"tl": -1.7, "tr": -1.6, "sl": 2.1, "sr": 2.0, "sp": 0.55, "al": -0.35, "ar": -0.35, "az": 0.25, "lean": 0.2}),
		key(0.76, {"tl": -0.35, "tr": -0.45, "sl": 0.35, "sr": 0.5, "sp": 0.15, "al": -2.1, "ar": -2.1, "az": 0.7, "lean": 0.05}),
		key(0.86, {"tl": -1.15, "tr": -1.15, "sl": 1.85, "sr": 1.85, "sp": 0.55, "al": -1.0, "ar": -1.0, "az": 0.5, "hy": -0.4, "fa": -0.4, "lean": 0.1}),
		key(0.94, {"tl": -0.4, "tr": -0.4, "sl": 0.6, "sr": 0.6, "sp": 0.15, "al": -0.4, "ar": -0.4, "az": 0.2, "hy": -0.1}),
		key(1, {}),
	]
	# 안 → 바깥: 웅크려 두 팔을 위로 → 가로대를 딛고 울타리 위를 잡아 → 넘기고 → 상자 위에 웅크려 → 상자 끝으로 → 뛰어내려 착지
	_keys["ClimbOut"] = [
		key(0, {}),
		key(0.12, {"tl": -0.6, "tr": -0.6, "sl": 1.1, "sr": 1.1, "sp": 0.2, "al": -2.6, "ar": -2.6, "fa": -0.1, "hy": -0.22}),
		key(0.28, {"tl": -1.2, "tr": -0.15, "sl": 1.5, "sr": 0.3, "sp": 0.3, "al": -2.3, "ar": -2.3, "fa": -0.6, "lean": 0.12}),
		key(0.37, {"tl": -1.5, "tr": -1.2, "sl": 1.9, "sr": 1.6, "sp": 0.7, "al": -1.0, "ar": -1.0, "fa": -0.2, "lean": 0.3}),
		key(0.46, {"tl": -1.7, "tr": -1.6, "sl": 2.1, "sr": 2.0, "sp": 0.55, "al": -0.35, "ar": -0.35, "az": 0.25, "lean": 0.2}),
		key(0.6, {"tl": -1.0, "tr": -1.0, "sl": 1.6, "sr": 1.6, "sp": 0.45, "al": -1.2, "ar": -1.2, "az": 0.4, "hy": -0.32, "fa": -0.3}),
		key(0.66, {"tl": -0.45, "tr": 0.15, "sl": 0.6, "sr": 0.3, "sp": 0.15, "al": -0.6, "ar": -0.6, "az": 0.3, "hy": -0.08}),
		key(0.72, {"tl": 0.1, "tr": -0.5, "sl": 0.3, "sr": 0.7, "sp": 0.15, "al": -0.6, "ar": -0.6, "az": 0.3, "hy": -0.1}),
		key(0.77, {"tl": -0.7, "tr": -0.7, "sl": 1.1, "sr": 1.1, "sp": 0.35, "al": 0.4, "ar": 0.4, "hy": -0.22}),
		key(0.81, {"tl": -0.5, "tr": -0.2, "sl": 0.9, "sr": 0.5, "sp": 0.1, "al": -2.3, "ar": -2.3, "az": 0.6}),
		key(0.86, {"tl": -1.15, "tr": -1.15, "sl": 1.85, "sr": 1.85, "sp": 0.55, "al": -1.0, "ar": -1.0, "az": 0.5, "hy": -0.4, "fa": -0.4, "lean": 0.1}),
		key(0.94, {"tl": -0.4, "tr": -0.4, "sl": 0.6, "sr": 0.6, "sp": 0.15, "al": -0.4, "ar": -0.4, "az": 0.2, "hy": -0.1}),
		key(1, {}),
	]
	# 상자 밀기: 두 손을 윗모서리에 대고 몸을 기울여 버티고 → 짧게 두 걸음 내디디며 민다 → 몸을 세운다
	var brace: Dictionary = {"tl": -0.55, "tr": 0.35, "sl": 0.55, "sr": 0.25, "sp": 0.3, "al": -1.5, "ar": -1.5, "fa": -0.35, "hy": -0.1, "lean": 0.3}
	_keys["Push"] = [
		key(0, {}),
		key(0.2, brace),
		key(0.38, {"tl": 0.3, "tr": -0.65, "sl": 0.25, "sr": 0.75, "sp": 0.35, "al": -1.55, "ar": -1.55, "fa": -0.2, "hy": -0.12, "lean": 0.36}),
		key(0.56, merged(brace, {"lean": 0.36, "sp": 0.35, "fa": -0.2})),
		key(0.74, {"tl": 0.25, "tr": -0.5, "sl": 0.25, "sr": 0.6, "sp": 0.3, "al": -1.5, "ar": -1.5, "fa": -0.3, "hy": -0.1, "lean": 0.3}),
		key(0.88, {"tl": -0.15, "tr": -0.1, "sl": 0.25, "sr": 0.2, "sp": 0.15, "al": -1.3, "ar": -1.3, "fa": -0.4, "hy": -0.04, "lean": 0.12}),
		key(1, {}),
	]
	# 자물쇠 열기: 열쇠를 내밀고 → 꽂아 → 몸을 살짝 비튼다 → 움찔 물러섰다가 → 두 팔을 번쩍 든다
	var unlock_in: Dictionary = {"tl": -0.15, "tr": 0.05, "sl": 0.25, "sr": 0.1, "sp": 0.22, "al": -0.95, "ar": -1.3, "fa": -0.15, "lean": 0.08}
	_keys["Unlock"] = [
		key(0, {}),
		key(0.12, {"al": -0.3, "ar": -1.0, "fa": -0.6, "sp": 0.1}),
		key(0.3, unlock_in),
		key(0.42, merged(unlock_in, {"spY": -0.2})),
		key(0.55, merged(unlock_in, {"spY": -0.22, "sp": 0.25})),
		key(0.64, {"tl": 0.2, "tr": -0.35, "sl": 0.3, "sr": 0.45, "sp": -0.05, "al": -0.5, "ar": -0.7, "fa": -0.6, "lean": -0.08}),
		key(0.78, {"tl": -0.3, "tr": -0.3, "sl": 0.45, "sr": 0.45, "al": -2.8, "ar": -2.8, "az": 0.35, "fa": -0.2, "hy": 0.04}),
		key(0.9, {"al": -2.5, "ar": -2.5, "az": 0.3, "fa": -0.3}),
		key(1, {}),
	]
	# 삽질 한 번: 날을 눈에 꽂고 → 들어 올리며 → 몸을 비틀어 던지고 → 다시 잡는다
	var dig0: Dictionary = {"tl": -0.35, "tr": -0.35, "sl": 0.5, "sr": 0.5, "sp": 0.2, "al": -0.9, "ar": -0.9, "fa": -0.6, "hy": -0.06}
	_keys["Dig"] = [
		key(0, dig0),
		key(0.32, {"tl": -0.8, "tr": -0.5, "sl": 1.15, "sr": 0.8, "sp": 0.6, "al": -0.55, "ar": -0.55, "fa": -0.25, "hy": -0.2, "lean": 0.12}),
		key(0.58, {"tl": -0.4, "tr": -0.3, "sl": 0.6, "sr": 0.45, "sp": 0.25, "spY": 0.25, "al": -1.5, "ar": -1.5, "fa": -0.7, "hy": -0.07}),
		key(0.78, {"tl": -0.2, "tr": -0.2, "sl": 0.3, "sr": 0.3, "sp": 0.05, "spY": 0.7, "al": -2.0, "ar": -1.8, "fa": -0.4}),
		key(1, dig0),
	]
	# 눈더미에 마법(오른팔 앞·아래) · 차양에 마법(두 팔 위) · 눈뭉치 마법(끝에 오른손을 가슴 앞으로) · 앞으로 마법
	_keys["HandDig"] = cast_keys(-0.75, false, 0.1)
	_keys["ShakePole"] = cast_keys(-2.35, true, -0.06)
	_keys["MakeSnowball"] = cast_keys(-0.95, false, 0.08, {"ar": -1.05, "al": -0.4, "fa": -0.9, "az": -0.1})
	_keys["Cast"] = cast_keys(-1.45, false, 0.05)
