# 웹 렉 줄이기 스크립트(web_head.js)가 내보내기 설정과 같고, 그 전제(손전등·면 조명 없음)가 지켜지는지
extends TestCase


func test_head_include_matches() -> void:
	var one: PackedStringArray = []
	for l: String in FileAccess.get_file_as_string("res://web_head.js").replace("\r", "").split("\n"):
		if not l.strip_edges().begins_with("//"):
			one.append(l.strip_edges())
	var want: String = "<script>" + " ".join(one).strip_edges() + "</script>"
	truthy(FileAccess.get_file_as_string("res://export_presets.cfg").contains(want), "export_presets.cfg의 head_include가 web_head.js와 같다")


func test_no_spot_light() -> void:
	for dir: String in ["res://scenes", "res://scripts"]:
		for f: String in _files(dir):
			var t: String = FileAccess.get_file_as_string(f)
			truthy(not t.contains("SpotLight" + "3D") and not t.contains("AreaLight" + "3D"), f + ": 손전등·면 조명을 쓰면 web_head.js 3)을 빼야 한다")


func _files(dir: String) -> Array[String]:
	var out: Array[String] = []
	for f: String in DirAccess.get_files_at(dir):
		if f.get_extension() in ["gd", "tscn"]:
			out.append(dir.path_join(f))
	for d: String in DirAccess.get_directories_at(dir):
		out.append_array(_files(dir.path_join(d)))
	return out
