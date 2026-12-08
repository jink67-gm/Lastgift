# 프롤로그 시간표와 단체사진 구도(웹판 src/core/prologue.ts). 대사·자막·글자 없음.
class_name Prologue
extends RefCounted

static var PROLOGUE: Dictionary = GameData.get_value("core_prologue", "PROLOGUE")
static var PHOTO_SPOT: Dictionary = GameData.get_value("core_prologue", "PHOTO_SPOT")


## t가 구간 [a, b] 안에서 어디쯤인가(0~1)
static func seg(t: float, s: Array) -> float:
	var a: float = s[0]
	var b: float = s[1]
	if b <= a:
		return 1.0 if t >= b else 0.0
	return minf(1.0, maxf(0.0, (t - a) / (b - a)))


static func ease(x: float) -> float:
	var t: float = minf(1.0, maxf(0.0, x))
	return t * t * (3.0 - 2.0 * t)


static func beat_at(t: float) -> String:
	if t >= float(PROLOGUE["end"]):
		return "done"
	if t < float(PROLOGUE["flight"]["end"]):
		return "flight"
	var crash: Dictionary = PROLOGUE["crash"]
	if t < float(crash["sleigh"][0]):
		return "storm"
	if t < float(crash["impact"]) + 0.6:
		return "crash"
	return "aftermath"


static func photo_lineup(slots: Array) -> Dictionary:
	var order: Array = slots.duplicate()
	order.sort()
	var sx: float = PHOTO_SPOT["x"]
	var sz: float = PHOTO_SPOT["z"]
	var camera: Dictionary = {"x": sx - 1.2, "y": 1.2, "z": sz + 9.0, "tx": sx - 0.6, "ty": 2.8, "tz": sz, "fov": 46}
	var cx: float = camera["x"]
	var cz: float = camera["z"]
	var elves: Array = []
	for i: int in order.size():
		var side: float = -1.0 if i % 2 == 0 else 1.0
		var rank: float = floorf(i / 2.0)
		var x: float = sx + side * (1.0 + rank * 0.95)
		var z: float = sz + 1.7 + rank * 0.3
		elves.append({"slot": order[i], "x": x, "z": z, "facing": atan2(cx - x, cz - z)})
	var san_x: float = sx
	var san_z: float = sz - 0.35
	return {
		"version": 1,
		"elves": elves,
		"santa": {"x": san_x, "z": san_z, "facing": atan2(cx - san_x, cz - san_z)},
		"camera": camera,
	}


static func _num(x: Variant) -> bool:
	return (x is float or x is int) and is_finite(float(x))


static func is_photo_setup(v: Variant) -> bool:
	if not (v is Dictionary):
		return false
	var p: Dictionary = v
	if not p.has("version") or not _num(p["version"]) or p["version"] != 1:
		return false
	var elves: Variant = p.get("elves")
	if not (elves is Array) or (elves as Array).size() < 1 or (elves as Array).size() > 4:
		return false
	for e: Variant in elves:
		if not (e is Dictionary):
			return false
		var slot: Variant = e.get("slot")
		if not _num(slot) or float(slot) != floorf(float(slot)):
			return false
		if not (_num(e.get("x")) and _num(e.get("z")) and _num(e.get("facing"))):
			return false
	var santa: Variant = p.get("santa")
	if not (santa is Dictionary) or not (_num(santa.get("x")) and _num(santa.get("z")) and _num(santa.get("facing"))):
		return false
	var cam: Variant = p.get("camera")
	if not (cam is Dictionary):
		return false
	for k: String in ["x", "y", "z", "tx", "ty", "tz", "fov"]:
		if not _num(cam.get(k)):
			return false
	return true
