# 5장·6장 연출 시간표(웹판 src/core/finaleScenes.ts). 대사·글 없이 행동과 소품으로만.
class_name FinaleScenes
extends RefCounted

const _D: String = "core_finaleScenes"
static var CH5_ARRIVE: Dictionary = GameData.get_value(_D, "CH5_ARRIVE")
static var CH5_SNAP: Dictionary = GameData.get_value(_D, "CH5_SNAP")
static var CH5_STOCKING: Dictionary = GameData.get_value(_D, "CH5_STOCKING")
static var CH5_LIGHTS: Dictionary = GameData.get_value(_D, "CH5_LIGHTS")
static var CH6_END: Dictionary = GameData.get_value(_D, "CH6_END")


static func _js_mod(a: float, b: float) -> float:
	return fmod(a, b)


## 단체사진 예약 불빛: 남은 시간이 줄수록 빨리 깜박인다
static func timer_blink_on(left: float) -> bool:
	var rate: float = 1.2 if left > 3.0 else (2.4 if left > 1.5 else 5.0)
	return _js_mod(left * rate, 1.0) < 0.35


static func stocking_beat(t: float) -> String:
	var s: Dictionary = CH5_STOCKING
	if t >= float(s["end"]):
		return "done"
	for pair: Array in [["lift", "close"], ["peek", "lift"], ["shake", "peek"], ["eyes", "shake"], ["santa", "eyes"], ["back", "santa"]]:
		if t < float(s[pair[0]][0]):
			return pair[1]
	return "back"


static func lights_beat(t: float) -> String:
	var l: Dictionary = CH5_LIGHTS
	if t >= float(l["end"]):
		return "done"
	var order: Array = [
		["glow", "look"],
		["sketchbook", "glow"],
		["merge", "gifts"],
		["globe", "merge"],
		["glimpse", "globe"],
		["stocking", "glimpse"],
		["hide", "stocking"],
	]
	for pair: Array in order:
		if t < float(l[pair[0]][0]):
			return pair[1]
	return "hide"


static func ending_beat(t: float) -> String:
	var e: Dictionary = CH6_END
	if t >= float(e["end"]):
		return "done"
	if t < float(e["look"][0]):
		return "give"
	var mems: Array = e["memories"]
	if t < float(mems[0]["span"][0]):
		return "look"
	for m: Dictionary in mems:
		if t < float(m["span"][1]):
			return "memory:%s" % m["id"]
	if t < float(e["place"][0]):
		return "settle"
	if t < float(e["bone"][0]):
		return "place"
	if t < float(e["thumb"][0]):
		return "bone"
	return "thumb"
