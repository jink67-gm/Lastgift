# 웹판 src/data/chapter1.ts의 함수 부분(값은 godot/data/data_chapter1.json).
class_name DataCh1
extends RefCounted

const _D: String = "data_chapter1"
static var YARD: Dictionary = GameData.get_value(_D, "YARD")
static var PORCH: Dictionary = GameData.get_value(_D, "PORCH")
static var PORCH_STEPS: Array = GameData.get_value(_D, "PORCH_STEPS")
static var GATES: Array = GameData.get_value(_D, "GATES")
static var GATE_HALF: float = GameData.num(_D, "GATE_HALF")
static var GATE_REACH: float = GameData.num(_D, "GATE_REACH")
static var ENTRY_CRAWL: Dictionary = GameData.get_value(_D, "ENTRY_CRAWL")
static var BUCKET: Dictionary = GameData.get_value(_D, "BUCKET")
static var CH1_WALLS: Array = GameData.get_value(_D, "CH1_WALLS")
static var COVER_COLLIDERS: Array = GameData.get_value(_D, "COVER_COLLIDERS")
static var BUCKET_COLLIDER: Dictionary = DataLane.lane_circle(BUCKET["s"], BUCKET["t"], 0.55)
static var YUNA_GATE_COLLIDER: Dictionary = gate_collider(gate_by_id("yuna"))


static func gate_by_id(id: String) -> Dictionary:
	return JS.find_by(GATES, "id", id)


static func gate_collider(g: Dictionary) -> Dictionary:
	var s: float = g["s"]
	var t: float = g["t"]
	if g["axis"] == "t":
		return DataLane.lane_wall({"s": s, "t": t - GATE_HALF}, {"s": s, "t": t + GATE_HALF}, 0.3)
	return DataLane.lane_wall({"s": s - GATE_HALF, "t": t}, {"s": s + GATE_HALF, "t": t}, 0.3)


static func ch1_colliders(gate_open: bool = false) -> Array:
	var out: Array = CH1_WALLS.duplicate()
	out.append_array(COVER_COLLIDERS)
	out.append(BUCKET_COLLIDER)
	if not gate_open:
		out.append(YUNA_GATE_COLLIDER)
	return out


static func in_yunas_yard(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	var s: float = l["s"]
	var t: float = l["t"]
	return s > float(YARD["front"]) + 0.4 and s < float(YARD["back"]) and t > float(YARD["left"]) and t < float(YARD["right"])


## 손 닿는 대문(없으면 빈 Dictionary)
static func gate_near(p: Dictionary) -> Dictionary:
	var l: Dictionary = DataLane.to_lane(p)
	var best: Dictionary = {}
	var bd: float = GATE_REACH
	for g: Dictionary in GATES:
		var d: float = XZ.hypot(float(l["s"]) - float(g["s"]), float(l["t"]) - float(g["t"]))
		if d < bd:
			bd = d
			best = g
	return best


static func porch_ground_y(p: Dictionary) -> float:
	var l: Dictionary = DataLane.to_lane(p)
	var depth: float = float(YARD["back"]) - float(l["s"])
	var side: float = absf(float(l["t"]) - float(PORCH["t"]))
	var s0: Dictionary = PORCH_STEPS[0]
	if depth < 0.0 or depth > float(s0["depth"]) or side > float(s0["width"]) / 2.0:
		return 0.0
	var h: float = 0.0
	for st: Dictionary in PORCH_STEPS:
		if depth <= float(st["depth"]) and side <= float(st["width"]) / 2.0:
			h = st["height"]
	return h


static func in_entry_crawl(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	var s: float = l["s"]
	var t: float = l["t"]
	var g: Dictionary = ENTRY_CRAWL["gate"]
	var n: Dictionary = ENTRY_CRAWL["snow"]
	if s < float(g["s"]) or s > float(n["s"]):
		return false
	var u: float = (s - float(g["s"])) / (float(n["s"]) - float(g["s"]))
	return (
		t >= float(g["t0"]) + (float(n["t0"]) - float(g["t0"])) * u
		and t <= float(g["t1"]) + (float(n["t1"]) - float(g["t1"])) * u
	)


static func in_porch(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	return absf(float(l["s"]) - float(PORCH["s"])) <= float(PORCH["hs"]) and absf(float(l["t"]) - float(PORCH["t"])) <= float(PORCH["ht"])
