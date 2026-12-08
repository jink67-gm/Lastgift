# 공유 구도 계산(웹판 src/core/framing.ts).
# - 두 요정이 늘 함께 보이게 정사영 화면 높이(viewH)를 넓히고 좁힌다.
# - 들고 가는 짐의 목적지 쪽으로 화면 중심을 조금 앞세운다.
# - 작은 흔들림에는 카메라가 따라가지 않도록 여유 영역(dead)을 둔다.
# 카메라 yaw·pitch는 바꾸지 않는다.
class_name Framing
extends RefCounted

static var FRAMING: Dictionary = GameData.get_value("core_framing", "FRAMING")


## 화면 오른쪽·화면 위쪽(땅 위 먼 쪽)의 땅 기준 단위 벡터
static func screen_axes(yaw: float) -> Dictionary:
	return {"right": XZ.of(cos(yaw), -sin(yaw)), "away": XZ.of(-sin(yaw), -cos(yaw))}


static func base_view_h(aspect: float) -> float:
	return maxf(float(FRAMING["baseH"]), float(FRAMING["minWidth"]) / maxf(aspect, 0.3))


## 요정들(과 다음 목표)을 담는 구도 {x, z, viewH}. goal이 비었으면 목표 없음
static func frame_for(
	players: Array, goal: Variant, aspect: float, yaw: float, pitch: float
) -> Dictionary:
	var n: int = maxi(players.size(), 1)
	var sx_sum: float = 0.0
	var sz_sum: float = 0.0
	for p: Dictionary in players:
		sx_sum += float(p["x"])
		sz_sum += float(p["z"])
	var x: float = sx_sum / n
	var z: float = sz_sum / n
	if goal != null and not (goal as Dictionary).is_empty():
		var dx: float = float(goal["x"]) - x
		var dz: float = float(goal["z"]) - z
		var d: float = XZ.hypot(dx, dz)
		var k: float = (
			minf(d * float(FRAMING["lead"]), float(FRAMING["leadMax"])) / d if d > 0.0 else 0.0
		)
		x += dx * k
		z += dz * k
	var axes: Dictionary = screen_axes(yaw)
	var right: Dictionary = axes["right"]
	var away: Dictionary = axes["away"]
	var sp: float = sin(pitch)
	var margin: float = FRAMING["margin"]
	var need_h: float = base_view_h(aspect)
	for p: Dictionary in players:
		var ox: float = float(p["x"]) - x
		var oz: float = float(p["z"]) - z
		var sx: float = absf(ox * float(right["x"]) + oz * float(right["z"])) + margin
		var sy: float = absf(ox * float(away["x"]) + oz * float(away["z"])) * sp + margin * sp + 0.9
		need_h = maxf(need_h, maxf(2.0 * sy, (2.0 * sx) / aspect))
	var max_h: float = maxf(float(FRAMING["maxH"]), base_view_h(aspect) * 1.4)
	return {"x": x, "z": z, "viewH": minf(need_h, max_h)}


## 여유 영역: 목표 중심이 지금 중심에서 dead 안이면 그대로, 밖이면 경계까지만 끌려간다
static func dead_zone(cur: Dictionary, want: Dictionary, dead: float = NAN) -> Dictionary:
	if is_nan(dead):
		dead = FRAMING["dead"]
	var dx: float = float(want["x"]) - float(cur["x"])
	var dz: float = float(want["z"]) - float(cur["z"])
	var d: float = XZ.hypot(dx, dz)
	if d <= dead:
		return XZ.of(cur["x"], cur["z"])
	var k: float = (d - dead) / d
	return XZ.of(float(cur["x"]) + dx * k, float(cur["z"]) + dz * k)
