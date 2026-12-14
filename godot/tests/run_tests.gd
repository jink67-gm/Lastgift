# 단위 시험 실행기(외부 추가 기능 없이). 웹판 tests/unit/*.test.ts를 같은 기대값으로 옮긴다.
#   godot --headless --path godot -s res://tests/run_tests.gd
# tests/unit/test_*.gd 안의 test_* 함수를 차례로 부르고, 하나라도 실패하면 종료 코드 1.
extends SceneTree

const DIR: String = "res://tests/unit"


func _initialize() -> void:
	# 뿌리가 장면 트리에 들어간 뒤에 돈다(캐릭터 씬 시험이 월드 좌표를 쓴다)
	_run_all.call_deferred()


func _run_all() -> void:
	StorySave.path = "user://story_test.json"  # 실제 저장을 건드리지 않는다
	(load("res://scripts/autoload/music.gd") as GDScript).set("settings_path", "user://sound_test.json")
	StorySave.clear()
	var failed: int = 0
	var passed: int = 0
	var files: PackedStringArray = DirAccess.get_files_at(DIR)
	files.sort()
	for f: String in files:
		if not (f.begins_with("test_") and f.ends_with(".gd")):
			continue
		var script: GDScript = load(DIR + "/" + f) as GDScript
		if script == null:
			printerr("불러오기 실패: ", f)
			failed += 1
			continue
		for m: Dictionary in script.get_script_method_list():
			var name: String = m["name"]
			if not name.begins_with("test_"):
				continue
			var t: TestCase = script.new() as TestCase
			t.call(name)
			if t.failures.is_empty():
				passed += 1
				print("  ok   ", f, " · ", name)
			else:
				failed += 1
				printerr("  FAIL ", f, " · ", name)
				for msg: String in t.failures:
					printerr("       ", msg)
	print("통과 %d · 실패 %d" % [passed, failed])
	quit(1 if failed > 0 else 0)
