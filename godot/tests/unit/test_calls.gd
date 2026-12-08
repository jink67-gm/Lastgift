# 웹판 단위 시험이 부른 코어 함수 기록(tests/fixtures/calls/*.json, tools/godot/record.setup.ts)을 그대로 다시 불러 비교한다.
# 아직 옮기지 않은 모듈·함수는 건너뛰고 개수를 알린다(1단계가 끝나면 0이어야 한다).
extends TestCase

const DIR: String = "res://tests/fixtures/calls"
const CLASSES: Dictionary[String, String] = {
	"collision": "Collision",
	"screenSpace": "ScreenSpace",
	"player": "Player",
	"framing": "Framing",
	"carry": "Carry",
	"sewing": "Sewing",
	"sorting": "Sorting",
	"chapter1": "Chapter1",
	"chapter3": "Chapter3",
	"chapter4": "Chapter4",
	"finale": "Finale",
	"run": "Run",
	"prologue": "Prologue",
	"presence": "Presence",
	"quality": "Quality",
	"playLog": "PlayLog",
	"titleMenu": "TitleMenu",
	"treePhoto": "TreePhoto",
	"adoption": "Adoption",
	"finaleScenes": "FinaleScenes",
}


static func _script_of(cls: String) -> GDScript:
	for c: Dictionary in ProjectSettings.get_global_class_list():
		if c["class"] == cls:
			return load(c["path"]) as GDScript
	return null


func test_recorded_calls_match_web() -> void:
	if not DirAccess.dir_exists_absolute(DIR):
		failures.append("기록 없음: npx vitest run --config tools/godot/vitest.record.config.ts 를 먼저 돌린다")
		return
	var files: PackedStringArray = DirAccess.get_files_at(DIR)
	files.sort()
	var checked: int = 0
	var missing: Dictionary[String, int] = {}
	for f: String in files:
		var mod: String = f.get_basename().get_slice("__", 1)
		var cls: String = CLASSES.get(mod, "")
		var script: GDScript = _script_of(cls) if cls != "" else null
		var recs: Array = JSON.parse_string(FileAccess.get_file_as_string(DIR + "/" + f))
		for r: Dictionary in recs:
			# createChapter1 → create_chapter1(Godot to_snake_case는 create_chapter_1을 만든다)
			var method: String = _DIGIT.sub(String(r["fn"]).to_snake_case(), "$1", true)
			if script == null or not _has_static(script, method):
				var k: String = "%s.%s" % [mod, r["fn"]]
				missing[k] = missing.get(k, 0) + 1
				continue
			var out: Variant = script.callv(method, r["args"])
			checked += 1
			if not close_deep(out, r["out"], "%s %s.%s" % [f.get_basename(), mod, r["fn"]]):
				failures.append("  입력: %s" % JSON.stringify(r["args"]).left(400))
				return
	print("    기록 대조 %d건 일치" % checked)
	if not missing.is_empty():
		var keys: Array = missing.keys()
		keys.sort()
		print("    아직 옮기지 않은 함수 %d종: %s" % [keys.size(), ", ".join(PackedStringArray(keys))])


static var _DIGIT: RegEx = RegEx.create_from_string("_(\\d)")


static func _has_static(script: GDScript, method: String) -> bool:
	for m: Dictionary in script.get_script_method_list():
		if m["name"] == method:
			return true
	return false
