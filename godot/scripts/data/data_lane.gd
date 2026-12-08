# 웹판 src/data/lane.ts: 길 좌표(s = 화면 위쪽, t = 화면 오른쪽) ↔ 월드(1장·3장 공용).
class_name DataLane
extends RefCounted

static var YAW: Dictionary = GameData.get_value("data_lane", "YAW")
const _H: float = 0.7071067811865476  # Math.SQRT1_2


## 길 좌표(s, t) → 월드
static func w(s: float, t: float) -> Dictionary:
	return XZ.of(s * -_H + t * _H, s * -_H + t * -_H)


## 월드 → 길 좌표
static func to_lane(p: Dictionary) -> Dictionary:
	var x: float = p["x"]
	var z: float = p["z"]
	return {"s": x * -_H + z * -_H, "t": x * _H + z * -_H}


## 길 좌표의 선분을 두께 있는 벽(회전 사각형)으로
static func lane_wall(a: Dictionary, b: Dictionary, thick: float) -> Dictionary:
	var pa: Dictionary = w(a["s"], a["t"])
	var pb: Dictionary = w(b["s"], b["t"])
	var dx: float = float(pb["x"]) - float(pa["x"])
	var dz: float = float(pb["z"]) - float(pa["z"])
	return {
		"kind": "obb",
		"x": (float(pa["x"]) + float(pb["x"])) / 2.0,
		"z": (float(pa["z"]) + float(pb["z"])) / 2.0,
		"yaw": atan2(dx, dz),
		"ha": XZ.hypot(dx, dz) / 2.0,
		"hb": thick / 2.0,
	}


static func lane_circle(s: float, t: float, r: float) -> Dictionary:
	var p: Dictionary = w(s, t)
	return Collision.circle(p["x"], p["z"], r)
