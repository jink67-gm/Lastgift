# 웹판 src/data/chapter0.ts의 함수 부분(값은 godot/data/data_chapter0.json).
class_name DataCh0
extends RefCounted

static var COLLECT: Dictionary = GameData.get_value("data_chapter0", "COLLECT")


## 이 점이 모으는 곳 안인가(구역 가장자리에서 margin m 안쪽까지)
static func in_collect(p: Dictionary, margin: float = 0.0) -> bool:
	var dx: float = float(p["x"]) - float(COLLECT["x"])
	var dz: float = float(p["z"]) - float(COLLECT["z"])
	var yaw: float = COLLECT["yaw"]
	var a: float = dx * sin(yaw) + dz * cos(yaw)
	var b: float = dx * cos(yaw) - dz * sin(yaw)
	return absf(a) <= float(COLLECT["ha"]) - margin and absf(b) <= float(COLLECT["hb"]) - margin


## 깔개 좌표(a: 긴 쪽, b: 짧은 쪽) → 광장 좌표
static func on_rug(a: float, b: float) -> Dictionary:
	var yaw: float = COLLECT["yaw"]
	var sy: float = sin(yaw)
	var cy: float = cos(yaw)
	return XZ.of(float(COLLECT["x"]) + a * sy + b * cy, float(COLLECT["z"]) + a * cy - b * sy)
