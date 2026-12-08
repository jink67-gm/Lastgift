# 4장 앞뒤 장면의 시간표(웹판 src/core/treePhoto.ts). 대사·글 없이 행동과 소품으로만.
class_name TreePhoto
extends RefCounted

static var TREE_INTRO: Dictionary = GameData.get_value("core_treePhoto", "TREE_INTRO")
static var TREE_END: Dictionary = GameData.get_value("core_treePhoto", "TREE_END")
static var PHOTO_LINE: Dictionary = GameData.get_value("core_treePhoto", "PHOTO_LINE")


static func tree_end_beat(t: float) -> String:
	var e: Dictionary = TREE_END
	if t < float(e["kidsIn"][0]):
		return "lights"
	if t < float(e["grandmaIn"][1]):
		return "kids" if t < float(e["grandmaIn"][0]) else "grandma"
	if t < float(e["makeRoom"][0]):
		return "timer"
	if t < float(e["shutter"]):
		return "pose"
	if t < float(e["overlay"][0]):
		return "photo"
	return "overlay"
