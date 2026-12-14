# 이야기 모드 저장 칸 하나(웹판 src/save/store.ts의 "story" 칸에서 시작 화면·장 이어 하기에 쓰는 것만).
# 지금 장, 마친 장, 5장에서 스노글로브를 든 요정. 기기 안(user://)에 JSON 하나로 둔다. 개인정보는 없다.
class_name StorySave
extends RefCounted

## 시험은 다른 파일을 쓴다(run_tests.gd가 바꾼다)
static var path: String = "user://story.json"


static func load_save() -> Variant:
	if not FileAccess.file_exists(path):
		return null
	var f: FileAccess = FileAccess.open(path, FileAccess.READ)
	if f == null:
		return null
	var v: Variant = JSON.parse_string(f.get_as_text())
	if not (v is Dictionary) or not (v as Dictionary).has("chapterId"):
		return null
	var d: Dictionary = v
	var done: Array = []
	for c: Variant in d.get("completedChapters", []):
		done.append(int(c))
	return {"chapterId": int(d["chapterId"]), "completedChapters": done, "globeHolder": str(d.get("globeHolder", "p0"))}


static func _write(d: Dictionary) -> void:
	var f: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	if f != null:  # 저장이 막힌 기기: 다음에 처음부터 할 뿐
		f.store_string(JSON.stringify(d))


static func _current() -> Dictionary:
	var d: Variant = load_save()
	return d if d != null else {"chapterId": 0, "completedChapters": [], "globeHolder": "p0"}


## n장에 들어섰다
static func enter(n: int) -> void:
	var d: Dictionary = _current()
	d["chapterId"] = n
	_write(d)


## n장을 마쳤다(다음 장이 있으면 그 장에서 이어 한다)
static func complete(n: int, last: int) -> void:
	var d: Dictionary = _current()
	if not (d["completedChapters"] as Array).has(n):
		d["completedChapters"].append(n)
	d["chapterId"] = mini(n + 1, last)
	_write(d)


static func set_globe_holder(id: String) -> void:
	var d: Dictionary = _current()
	d["globeHolder"] = id
	_write(d)


static func clear() -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
