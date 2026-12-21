# 8단계 일부: 시작 화면과 이야기 저장(웹판 src/game/title.ts · core/titleMenu.ts · game/story.ts).
extends TestCase


func _boot() -> Node:
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	return b


func _sfx_off(b: Node) -> void:
	if b.current.get("sfx") != null:
		b.current.sfx.muted = true


## 저장 없음 → 「시작」 하나. 누르면 0장, 저장에 0장
func test_fresh_start() -> void:
	StorySave.clear()
	var b: Node = _boot()
	eq(b.index, -1, "시작 화면")
	var t: Node = b.current
	_sfx_off(b)
	eq(t.buttons.keys(), ["start", "friends", "sound", "admin"], "시작 + 소리·관리자")
	eq(t.stars.size(), 0, "별 없음")
	var got: Array = []
	t.chosen.connect(func(n: int) -> void: got.append(n))
	t._finish(0)
	truthy(t.buttons["start"].disabled, "두 번 못 누른다")
	b.free()
	StorySave.enter(0)
	eq(StorySave.load_save()["chapterId"], 0, "저장 칸")


## 장을 마치면 저장 → 다시 켜면 「이어 하기」(별: 마친 장·지금 장), 처음부터는 한 번 더 묻는다
func test_continue_and_restart() -> void:
	StorySave.clear()
	StorySave.enter(0)
	StorySave.complete(0, 6)
	StorySave.complete(1, 6)
	var sv: Dictionary = StorySave.load_save()
	eq([sv["chapterId"], sv["completedChapters"]], [2, [0, 1]], "2장에서 이어 한다")
	var b: Node = _boot()
	var t: Node = b.current
	_sfx_off(b)
	eq(t.buttons.keys(), ["continue", "restart", "friends", "sound", "admin"], "이어 하기·처음부터·소리·관리자")
	var st: Array = []
	for l: Label in t.stars:
		st.append(l.get_meta("state"))
	eq(st, ["done", "done", "now", "todo", "todo", "todo", "todo"], "별 일곱 개")
	t.buttons["restart"].pressed.emit()
	eq(t.buttons.keys(), ["yes", "no"], "한 번 더 묻는다")
	t.buttons["no"].pressed.emit()
	eq(t.buttons.keys(), ["continue", "restart", "friends", "sound", "admin"], "취소")
	t.buttons["sound"].pressed.emit()
	truthy(t.buttons["music"] is HSlider and t.buttons["sfx"] is HSlider, "소리: 크기 막대 둘")
	t.buttons["back"].pressed.emit()
	truthy(StorySave.load_save() != null, "취소하면 저장 그대로")
	t.buttons["restart"].pressed.emit()
	t.buttons["yes"].pressed.emit()
	eq(StorySave.load_save(), null, "처음부터: 저장을 지운다")
	b.free()


## boot: 장 시작·끝을 저장, 6장 「처음부터」는 시작 화면으로
func test_boot_saves() -> void:
	StorySave.clear()
	var b: Node = _boot()
	b.start(3)
	eq(StorySave.load_save()["chapterId"], 3, "들어선 장")
	b._finished(3)
	eq(StorySave.load_save()["completedChapters"], [3], "마친 장")
	StorySave.set_globe_holder("p1")
	b.start(6)
	eq(b.current.state["globe"]["holder"], "p1", "6장 이어 하기: 저장된 요정이 든다")
	b.current.restart.emit()
	eq(b.index, -1, "시작 화면으로")
	eq(StorySave.load_save(), null, "다 끝내고 처음부터: 저장을 지운다")
	(load("res://scenes/chapter5.gd") as GDScript).carried_by = "p0"
	b.free()
	StorySave.clear()


## 웹(인터넷 방): 친구와 함께 → 방 만들기 · 코드로 들어가기, 잘못된 코드는 들어가지 않는다
func test_online_friends_menu() -> void:
	StorySave.clear()
	var T: GDScript = load("res://scenes/title.gd")
	T.set("force_online", true)
	var b: Node = _boot()
	var t: Node = b.current
	_sfx_off(b)
	t.buttons["friends"].pressed.emit()
	eq(t.buttons.keys(), ["make", "find", "back"], "방 만들기·코드로 들어가기·뒤로")
	eq(t.buttons["find"].text, "코드로 들어가기 (2P)", "인터넷 방 문구")
	t.buttons["find"].pressed.emit()
	truthy(t.buttons["code"] is LineEdit, "코드 넣는 칸")
	t._join_code("12")
	eq(Net.role, "local", "잘못된 코드는 들어가지 않는다")
	truthy(t.reason_text("timeout").contains("학교 망"), "이어지지 않으면 학교 망 안내")
	T.set("force_online", false)
	Net.leave()
	b.free()
