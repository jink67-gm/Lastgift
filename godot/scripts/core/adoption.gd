# 3장 끝: 콩이가 민재네 식구가 되는 장면의 시간표(웹판 src/core/adoption.ts).
class_name Adoption
extends RefCounted

static var ADOPTION: Dictionary = GameData.get_value("core_adoption", "ADOPTION")


static func adoption_beat(t: float) -> String:
	var a: Dictionary = ADOPTION
	if t < float(a["door"][0]):
		return "settle"
	if t < float(a["bow"][0]):
		return "minjae"
	if t < float(a["crouch"][0]):
		return "greet"
	if t < float(a["beckon"][0]):
		return "ball"
	if t < float(a["momIn"][0]):
		return "family"
	if t < float(a["ballIn"][0]):
		return "blanket"
	if t < float(a["turnBack"][0]):
		return "ballIn"
	if t < float(a["toMinjae"][0]):
		return "glove"
	return "hug"


static func at(t: float, s: Array) -> float:
	return Prologue.seg(t, s)
