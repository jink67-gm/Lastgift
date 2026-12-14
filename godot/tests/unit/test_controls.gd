# 8단계 일부: 행동 안내와 터치(웹판 tests/unit의 touch·merge와 같은 기대값).
extends TestCase


func test_touch_stick_and_button() -> void:
	var t: TouchState = TouchState.new()
	eq(t.sample().move, Vector2.ZERO, "가만히")
	truthy(t.stick_start(1, Vector2(100, 300)), "스틱 시작")
	truthy(not t.stick_start(2, Vector2(50, 300)), "두 번째 손가락은 스틱이 아니다")
	t.move(1, Vector2(100 + TouchState.STICK_RADIUS * 2.0, 300))
	near(t.sample().move.x, 1.0, "끝까지 끌면 최고 속도")
	t.move(1, Vector2(100, 300 - TouchState.STICK_RADIUS))
	near(t.sample().move.y, 1.0, "화면 위로 끌면 +y")
	t.move(1, Vector2(100 + TouchState.STICK_RADIUS * 0.1, 300))
	eq(t.sample().move, Vector2.ZERO, "가운데 둘레는 0")
	t.action_start(5)
	var a: Intent = t.sample()
	truthy(a.action_down and a.action_held, "누름")
	t.action_start(6)
	truthy(not t.sample().action_down, "다른 손가락은 새 누름이 아니다")
	t.end(5)
	truthy(t.sample().action_held, "한 손가락이 아직")
	t.end(6)
	var u: Intent = t.sample()
	truthy(u.action_up and not u.action_held, "다 떼면 뗌")
	t.clear()
	eq(t.stick_view(), {}, "화면이 바뀌면 놓는다")


func test_merge() -> void:
	var k: Intent = Intent.new()
	k.move = Vector2(1, 0)
	k.action_held = true
	var t: Intent = Intent.new()
	t.move = Vector2(0, 1)
	t.action_up = true
	var m: Intent = Intent.merge([k, t])
	near(m.move.length(), 1.0, "길이 1을 넘지 않는다")
	truthy(m.action_held and not m.action_up, "하나라도 누르고 있으면 뗌이 아니다")


func test_icons_and_hints() -> void:
	for icon: String in ActionIcons.SVG:
		truthy(ActionIcons.texture(icon, 64).get_width() == 64, "그림 %s" % icon)
	eq(ActionIcons.of_ch0({"kind": "calm"}), "rein", "0장 루돌프 달래기")
	eq(ActionIcons.of_ch1({"kind": "map", "open": false}), "mapClose", "1장 지도 접기")
	eq(ActionIcons.of_ch4({"kind": "hold", "hold": "tape"}), "tape", "4장 테이프")
	eq(ActionIcons.of_finale({"kind": "deliver"}), "give", "6장 건네기")
	eq(ActionIcons.sewing_icon("handover"), "swap", "2장 교대")
	var s: Node3D = (load("res://scenes/chapter0.tscn") as PackedScene).instantiate() as Node3D
	s.with_prologue = false
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	for i: int in 5:
		s._process(1.0 / 60.0)
	var c: ControlsView = s.controls
	truthy(c._duo, "한 키보드 2인: 2P 안내도")
	# 터치: 1P 자리로 들어간다
	var ev: InputEventScreenTouch = InputEventScreenTouch.new()
	ev.index = 0
	ev.pressed = true
	ev.position = c.action_center()
	c._input(ev)
	truthy(c.touch_mode, "손가락이 닿으면 터치 모드")
	var it: Intent = c.with_touch(0, Intent.new())
	truthy(it.action_down, "손 단추 → 1P 행동")
	truthy(not c.with_touch(1, Intent.new()).action_held, "2P에는 안 간다")
	s.free()
