# 웹판 src/data/chapter2.ts의 함수 부분(값은 godot/data/data_chapter2.json).
class_name DataCh2
extends RefCounted

static var CH2: Dictionary = GameData.get_value("data_chapter2", "CH2")
static var GATE_CLOSED: Dictionary = GameData.get_value("data_chapter2", "GATE_CLOSED")
static var BOX_AT_FENCE_Z: float = GameData.num("data_chapter2", "BOX_AT_FENCE_Z")


static func box_collider(b: Dictionary) -> Dictionary:
	var cb: Dictionary = CH2["climbBox"]
	return Collision.box(b["x"], b["z"], float(cb["hx"]) * 2.0 / 2.0, float(cb["hz"]) * 2.0 / 2.0)
