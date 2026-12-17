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
const SCOOP_SEC: float = 0.6
const PACK_SEC: float = 0.9
const WIND_UP_SEC: float = 0.28
const PITCH_SEC: float = 0.75
## 던지기(Pitch)에서 팔을 다 젖힌 때·눈뭉치가 손을 떠나는 때(0~1)
const PITCH_COCKED: float = 0.3
const PITCH_RELEASE: float = 0.48
const CAST_SEC: float = 0.8
## 열쇠 자세 동작의 길이(초): act(…, {at})로 진행을 규칙에 맞출 때 쓴다
const KEYED_SEC: Dictionary = {
	"Climb": CLIMB_SEC, "ClimbOut": CLIMB_SEC, "Push": PUSH_SEC, "Unlock": UNLOCK_SEC, "Dig": DIG_SEC,
	"HandDig": HAND_DIG_SEC, "ShakePole": SHAKE_POLE_SEC, "Cast": CAST_SEC,
	"Scoop": SCOOP_SEC, "Pack": PACK_SEC, "WindUp": WIND_UP_SEC, "Pitch": PITCH_SEC,
}
## 꾹 누르는 동안 되풀이하는 구간 [처음, 끝, 되돌아가며]. 여기 없는 동작은 끝 자세로 멈춘다
const LOOPS: Dictionary = {
	"HandDig": [0.0, 1.0, false], "ShakePole": [0.0, 1.0, false], "Cast": [0.0, 1.0, false], "Dig": [0.0, 1.0, false],
	"Push": [0.2, 0.56, false], "Unlock": [0.3, 0.42, true],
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


## 되풀이하는 동작의 진행: 구간 끝까지 한 번 간 뒤 구간을 돈다
static func loop_u(kind: String, u: float) -> float:
	if not LOOPS.has(kind):
		return minf(1.0, u)
	var l: Array = LOOPS[kind]
	var a: float = l[0]
	var b: float = l[1]
	if u <= b:
		return u
	return b - pingpong(u - b, b - a) if l[2] else a + fposmod(u - b, b - a)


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
	# 눈더미에 마법(오른팔 앞·아래) · 차양에 마법(두 팔 위) · 앞으로 마법
	_keys["HandDig"] = cast_keys(-0.75, false, 0.1)
	_keys["ShakePole"] = cast_keys(-2.35, true, -0.06)
	_keys["Cast"] = cast_keys(-1.45, false, 0.05)
	# 눈 퍼 담기: 쪼그려 앉아 두 손을 벌려 눈에 넣고 → 손을 모아 퍼 올린다(끝 자세로 잠깐 기다린다)
	var squat: Dictionary = {"tl": -1.15, "tr": -1.15, "sl": 1.85, "sr": 1.85, "hy": -0.4, "lean": 0.1}
	var scooped: Dictionary = merged(squat, {"sp": 0.5, "al": -0.95, "ar": -0.95, "fa": -0.55, "az": -0.2})
	_keys["Scoop"] = [
		key(0, {}),
		key(0.4, merged(squat, {"sp": 0.65, "al": -0.8, "ar": -0.8, "fa": -0.1, "az": 0.3})),
		key(0.65, merged(squat, {"sp": 0.72, "al": -0.85, "ar": -0.85, "fa": -0.2, "az": 0.05, "hy": -0.43})),
		key(1, scooped),
	]
	# 뭉치기: 퍼 올린 눈을 들고 일어나며 가슴 앞에서 두 손으로 세 번 꾹꾹 → 오른손에 쥔다
	var pat: Dictionary = {"al": -1.0, "ar": -1.0, "fa": -0.95, "az": -0.1, "sp": 0.08}
	var press: Dictionary = merged(pat, {"az": -0.32, "fa": -1.05, "sp": 0.14, "hy": -0.02})
	_keys["Pack"] = [
		key(0, scooped),
		key(0.28, pat),
		key(0.38, press),
		key(0.48, pat),
		key(0.58, merged(press, {"spY": 0.1})),
		key(0.68, pat),
		key(0.78, press),
		key(1, {}),
	]
	# 던지기: 왼발을 내딛고 몸을 틀어 오른팔을 머리 뒤로 젖힌다 → 허리부터 돌리며 팔을 앞으로 뿌린다 → 팔이 왼쪽 아래로 따라 내려온다
	var cocked: Dictionary = {"tl": -0.45, "tr": 0.25, "sl": 0.35, "sr": 0.35, "sp": -0.12, "spY": -0.6, "al": -1.25, "ar": -2.5, "fa": -0.95, "hy": -0.05, "lean": -0.1}
	_keys["WindUp"] = [
		key(0, {}),
		key(1, cocked),
	]
	_keys["Pitch"] = [
		key(0, {}),
		key(PITCH_COCKED, cocked),
		key(PITCH_RELEASE, {"tl": -0.6, "tr": 0.4, "sl": 0.5, "sr": 0.3, "sp": 0.2, "spY": 0.3, "al": -0.4, "ar": -1.75, "fa": -0.1, "hy": -0.08, "lean": 0.14}),
		key(0.64, {"tl": -0.6, "tr": 0.4, "sl": 0.55, "sr": 0.45, "sp": 0.42, "spY": 0.6, "al": 0.3, "ar": -0.55, "fa": -0.25, "hy": -0.1, "lean": 0.2}),
		key(1, {}),
	]


# ── 일어나기 ──
# 모로 굴러 한 손으로 눈을 짚고 → 윗몸을 밀어 올려 옆으로 앉고 → 짚은 손에 기대 허리를 돌리며 엉덩이를 들고 → 한쪽 무릎을 꿇었다가 → 일어선다.
# 「짚는 쪽」(n)과 「디디는 쪽」(f). 짝수 요정은 왼쪽(+x)으로 짚고 홀수 요정은 좌우를 바꾼다. 길이는 모두 엉덩이 높이 배수, 서 있는 발 사이가 원점.
# pitch 몸 기울기(뒤로 -) · roll 긴 축으로 짚는 쪽 돌기 · tilt 짚는 쪽으로 기대기 · h* 엉덩이 자리 · n*·f* 발목 자리와 발끝 각도 p(위로 -)
# · a* 짚는 손 자리와 세기 · b* 다른 손 자리와 세기 · spine 숙임 · twist 허리 돌림 · head·headY 고개
const GETUP_COLS: Array[String] = ["u", "pitch", "roll", "tilt", "hx", "hy", "hz", "nx", "ny", "nz", "np", "fx", "fy", "fz", "fp",
	"ax", "ay", "az", "aw", "bx", "by", "bz", "bw", "spine", "twist", "head", "headY"]
const GETUP_ROWS: Array = [
	# 눈밭에 널브러짐
	[0.00, -1.50, 0.10, 0.00, 0.00, 0.20, -0.45, 0.18, 0.16, 0.33, -1.2, -0.16, 0.20, 0.10, 0.0, 0.72, 0.06, -0.92, 1.0, -0.72, 0.06, -0.95, 1.0, 0.00, 0.00, 0.00, 0.40],
	# 정신이 들어 고개를 든다
	[0.12, -1.46, 0.16, 0.00, 0.00, 0.20, -0.45, 0.18, 0.16, 0.32, -1.1, -0.16, 0.20, 0.09, 0.0, 0.72, 0.06, -0.90, 1.0, -0.66, 0.08, -0.90, 1.0, 0.10, 0.00, 0.32, 0.10],
	# 잠깐 멍하니 있다
	[0.19, -1.46, 0.16, 0.00, 0.00, 0.20, -0.45, 0.18, 0.16, 0.32, -1.1, -0.16, 0.20, 0.09, 0.0, 0.72, 0.06, -0.90, 1.0, -0.66, 0.08, -0.90, 1.0, 0.10, 0.00, 0.26, -0.15],
	# 모로 구르며 먼 쪽 손을 가슴 앞으로 가져와 짚는다
	[0.32, -1.25, 0.95, 0.06, 0.05, 0.22, -0.45, 0.22, 0.14, 0.22, -0.7, -0.02, 0.20, 0.10, 0.0, 0.66, 0.05, -0.78, 1.0, 0.46, 0.08, -0.72, 1.0, 0.15, 0.15, 0.15, 0.15],
	# 짚은 손으로 윗몸을 밀어 올린다
	[0.43, -0.70, 1.00, 0.30, 0.03, 0.21, -0.43, 0.20, 0.13, 0.10, -0.4, -0.08, 0.20, 0.10, 0.0, 0.66, 0.05, -0.58, 1.0, 0.42, 0.08, -0.36, 0.9, 0.12, 0.10, 0.00, 0.00],
	# 옆으로 짚고 앉아 고개를 젓는다(숨 고르기)
	[0.52, -0.10, 0.80, 0.46, 0.00, 0.21, -0.40, 0.14, 0.12, 0.00, 0.2, -0.13, 0.20, 0.10, 0.0, 0.66, 0.05, -0.42, 1.0, 0.00, 0.50, 0.00, 0.6, 0.12, 0.00, 0.10, -0.35],
	[0.58, -0.10, 0.80, 0.46, 0.00, 0.21, -0.40, 0.14, 0.12, 0.00, 0.2, -0.13, 0.20, 0.10, 0.0, 0.66, 0.05, -0.42, 1.0, 0.00, 0.50, 0.00, 0.6, 0.12, 0.00, 0.22, 0.35],
	[0.64, 0.10, 0.75, 0.48, 0.01, 0.22, -0.40, 0.14, 0.12, -0.12, 0.6, -0.14, 0.20, 0.08, 0.0, 0.66, 0.05, -0.38, 1.0, -0.06, 0.52, 0.06, 0.8, 0.16, -0.05, 0.12, -0.05],
	# 손에 기대 허리를 앞으로 돌리며 엉덩이를 든다
	[0.76, 0.72, 0.30, 0.42, 0.10, 0.40, -0.38, 0.17, 0.15, -0.50, 1.1, -0.145, 0.197, 0.00, 0.0, 0.64, 0.05, -0.20, 1.0, -0.12, 0.62, 0.16, 1.0, 0.28, -0.22, -0.25, 0.05],
	# 한쪽 무릎을 꿇고 손을 뗀다. 다른 손은 세운 무릎 위에
	[0.86, 0.50, 0.06, 0.12, 0.04, 0.60, -0.20, 0.15, 0.20, -0.48, 1.0, -0.145, 0.197, 0.00, 0.0, 0.56, 0.36, 0.00, 0.5, -0.14, 0.66, 0.16, 1.0, 0.22, -0.06, -0.28, 0.00],
	# 무릎을 짚고 편다
	[0.94, 0.26, 0.00, 0.03, 0.00, 0.86, -0.07, 0.145, 0.27, -0.20, 0.5, -0.145, 0.197, 0.00, 0.0, 0.48, 0.80, 0.06, 0.1, -0.20, 0.76, 0.14, 0.5, 0.12, 0.00, -0.18, 0.00],
	[1.00, 0.00, 0.00, 0.00, 0.00, 1.00, 0.00, 0.1445, 0.1965, 0.00, 0.0, -0.1445, 0.1965, 0.00, 0.0, 0.40, 1.05, 0.08, 0.0, -0.38, 1.05, 0.08, 0.0, 0.00, 0.00, 0.00, 0.00],
]


static func getup(u: float) -> Dictionary:
	var n: int = GETUP_ROWS.size()
	var i: int = 0
	while i < n - 2 and u > float(GETUP_ROWS[i + 1][0]):
		i += 1
	var a: Array = GETUP_ROWS[i]
	var b: Array = GETUP_ROWS[i + 1]
	var before: Array = GETUP_ROWS[maxi(0, i - 1)]
	var after: Array = GETUP_ROWS[mini(n - 1, i + 2)]
	var span: float = b[0] - a[0]
	var f: float = clampf((u - a[0]) / span, 0.0, 1.0)
	var out: Dictionary = {}
	for c: int in range(1, GETUP_COLS.size()):
		# 앞뒤 열쇠를 잇는 기울기. 오르내림이 바뀌는 곳은 0이라 넘치지 않는다
		var d: float = (b[c] - a[c]) / span
		var d0: float = (a[c] - before[c]) / (a[0] - before[0]) if i > 0 else 0.0
		var d1: float = (after[c] - b[c]) / (after[0] - b[0]) if i < n - 2 else 0.0
		var ma: float = 2.0 * d0 * d / (d0 + d) if d0 * d > 0.0 else 0.0
		var mb: float = 2.0 * d1 * d / (d1 + d) if d1 * d > 0.0 else 0.0
		var f2: float = f * f
		var f3: float = f2 * f
		out[GETUP_COLS[c]] = (2.0 * f3 - 3.0 * f2 + 1.0) * a[c] + (f3 - 2.0 * f2 + f) * span * ma + (3.0 * f2 - 2.0 * f3) * b[c] + (f3 - f2) * span * mb
	return out
