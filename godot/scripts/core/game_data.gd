# 웹판에서 그대로 내보낸 수치·배치(godot/data/*.json, tools/godot/export-data.gen.ts가 만든다).
# 이름: "data_plaza" ← src/data/plaza.ts, "core_player" ← src/core/player.ts. 숫자는 모두 float로 온다.
class_name GameData
extends RefCounted

static var _cache: Dictionary[String, Dictionary] = {}


static func of(module: String) -> Dictionary:
	if not _cache.has(module):
		var path: String = "res://data/%s.json" % module
		var text: String = FileAccess.get_file_as_string(path)
		var v: Variant = JSON.parse_string(text)
		if typeof(v) != TYPE_DICTIONARY:
			push_error("GameData: %s 를 읽지 못했다" % path)
			v = {}
		_cache[module] = v
	return _cache[module]


static func num(module: String, key: String) -> float:
	return float(of(module)[key])


static func get_value(module: String, key: String) -> Variant:
	return of(module)[key]
