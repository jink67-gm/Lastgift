# 관리자 모드(웹판 src/ui/admin.ts): 번호로 켜기, 장 열기, 바로 끝내기, 연출 건너뛰기, 터치 요정 바꾸기.
extends TestCase


func _boot() -> Node:
	StorySave.clear()
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	return b


func test_pin_and_panel() -> void:
	AdminPanel.on = false
	var b: Node = _boot()
	truthy(not b.admin.visible, "학생 화면에는 없다")
	var t: Node = b.current
	t.sfx.muted = true
	t.buttons["admin"].pressed.emit()
	t.buttons["pin"].text = "1234"
	t._check_pin()
	truthy(not AdminPanel.on, "틀린 번호")
	t.buttons["pin"].text = AdminPanel.ADMIN_PIN
	t._check_pin()
	truthy(AdminPanel.on and b.admin.visible and b.admin.panel.visible, "맞히면 관리자 판")
	truthy(b.admin.acts["win"].disabled, "시작 화면에서는 끝내기 없음")
	b.admin.acts["ch3"].pressed.emit()
	eq(b.index, 3, "3장 열기")
	eq(b.admin.now.text, "지금: 3장", "지금 장")
	b.admin.acts["next"].pressed.emit()
	eq(b.index, 4, "다음 장")
	b.admin.acts["off"].pressed.emit()
	truthy(not b.admin.visible, "끄기")
	b.free()


func test_win_each_chapter() -> void:
	AdminPanel.on = true
	var b: Node = _boot()
	for n: int in [0, 1, 2, 3, 4]:
		b.start(n)
		var c: Node = b.current
		c.sfx.muted = true
		b.admin.win()
		var st: Dictionary = c.get("sort") if n == 0 else (c.get("sewing") if n == 2 else c.get("state"))
		truthy(st.get("complete", st.get("delivered", false)), "%d장 바로 끝내기" % n)
	b.start(6)
	b.current.sfx.muted = true
	b.admin.win()
	eq(b.current.cut, "deliver", "6장: 건네기 끝 장면")
	b.start(5)
	b.current.sfx.muted = true
	b.admin.win()
	eq(b.index, 5, "5장 끝 신호는 다음 화면에서 6장으로")
	AdminPanel.on = false
	b.free()
	StorySave.clear()


func test_skip_and_touch_seat() -> void:
	AdminPanel.on = true
	var b: Node = _boot()
	b.start(1)
	var c: Node = b.current
	c.sfx.muted = true
	truthy(c.cinema != null, "1장 시작 영상")
	b.admin.skip()
	truthy(c.cinema == null or c.cinema.done, "연출 건너뛰기")
	b.admin.set_seat(1)
	eq(b.admin.seat_btn.text, "2P", "터치 → 2P")
	var ev: InputEventScreenTouch = InputEventScreenTouch.new()
	ev.index = 0
	ev.pressed = true
	ev.position = c.controls.action_center()
	c.controls._input(ev)
	truthy(c.controls.with_touch(1, Intent.new()).action_down, "손 단추가 2P로")
	truthy(not c.controls.with_touch(0, Intent.new()).action_held, "1P에는 안 간다")
	b.admin.set_seat(0)
	AdminPanel.on = false
	b.free()
	StorySave.clear()
