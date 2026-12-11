# 7단계: 6장 장면과 끝(웹판 src/game/finale.ts의 6장). 5장 장면을 이어받아 건네기·기억·뼈다귀까지.
extends TestCase


func _scene() -> Node3D:
	var s: Node3D = (load("res://scenes/chapter6.tscn") as PackedScene).instantiate() as Node3D
	s.with_videos = false
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	return s


func _tick(s: Node3D, n: int) -> void:
	for i: int in n:
		s._process(1.0 / 60.0)


func _press(s: Node3D, seat: int) -> void:
	var code: String = "KeyE" if seat == 0 else "Enter"
	s.keys[seat].keydown(code)
	_tick(s, 2)
	s.keys[seat].keyup(code)
	_tick(s, 2)


func _to(s: Node3D, t: float) -> void:
	while s.cut_t < t:
		s._process(1.0 / 20.0)


## 건네기 → 기억 다섯 → 뼈다귀 → 끝 단추
func test_deliver_and_ending() -> void:
	(load("res://scenes/chapter5.gd") as GDScript).carried_by = "p0"  # 앞 시험(5장)이 남긴 값
	var s: Node3D = _scene()
	var got: Dictionary = {"finished": 0, "restart": 0}
	s.finished.connect(func() -> void: got["finished"] += 1)
	s.restart.connect(func() -> void: got["restart"] += 1)
	eq(s.state["chapter"], 6, "6장")
	_tick(s, 80)
	near(s.fade_rect.color.a, 0.0, "화면이 밝아진다")
	truthy(s.globe.visible and s.globe.position.y > 0.4, "스노글로브는 요정 손에")
	truthy(s.sack.position.y > 1.0 and s.tethers["a"].visible, "출발 준비가 끝난 광장")
	_press(s, 0)
	eq(s.cut, "", "멀리서는 못 건넨다")
	s.debug_deliver()
	_tick(s, 3)
	truthy(s.rings[0].visible and not s.rings[1].visible, "든 요정에게만 고리")
	_press(s, 1)
	eq(s.cut, "", "안 든 요정은 못 건넨다")
	_press(s, 0)
	eq(s.cut, "deliver", "건넸다 → 끝 장면")
	_to(s, 2.5)
	truthy(s.globe.position.y > 2.0, "산타 손에")
	truthy(not s.memory.visible and not s.globe.bone.visible, "아직 기억도 뼈다귀도 없다")
	var seen: Array = []
	for m: Dictionary in FinaleScenes.CH6_END["memories"]:
		_to(s, (float(m["span"][0]) + float(m["span"][1])) / 2.0)
		seen.append(s.memory.current)
		truthy(s.memory.visible, "유리가 열려 있다")
	eq(seen, ["yuna", "tailor", "kongi", "tree", "glove"], "기억 다섯이 차례로")
	_to(s, 33.0)
	truthy(not s.memory.visible and not s.globe.bone.visible, "손을 떼기 전에는 뼈다귀가 없다")
	_to(s, 34.5)
	truthy(s.globe.bone.visible, "뼈다귀가 처음 보인다")
	truthy(absf(s.globe.position.x - (s._sleigh.x + s.SEAT_OFF.x)) < 0.01, "썰매 앞자리")
	truthy(not s.end_buttons[0].visible, "끝 단추는 아직")
	s.skip()
	_tick(s, 2)
	eq(got["finished"], 1, "끝 신호 한 번")
	truthy(s.end_buttons[0].visible and s.end_buttons[1].visible and not s._skip.visible, "다시 보기·처음부터")
	s.end_buttons[0].pressed.emit()
	_tick(s, 2)
	truthy(s.cut_t < 3.0 and not s.globe.bone.visible, "다시 보기")
	s.skip()
	_tick(s, 2)
	s.end_buttons[1].pressed.emit()
	eq(got, {"finished": 1, "restart": 1}, "처음부터 · 끝 신호는 그대로 한 번")
	s.free()


## 5장에서 리본을 묶은 요정이 스노글로브를 이어 든다, boot 순서
func test_carry_over_and_boot() -> void:
	var base: GDScript = load("res://scenes/chapter5.gd")
	base.carried_by = "p1"
	var s: Node3D = _scene()
	eq(s.state["globe"]["holder"], "p1", "p1이 든다")
	s.debug_deliver()
	_press(s, 1)
	eq(s.giver, 1, "p1이 건넨다")
	s.free()
	base.carried_by = "p0"
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	b.start(6)
	truthy(b.current.has_signal("restart"), "5장 다음은 6장")
	b.free()


func test_memory_stages() -> void:
	var v: MemoryView = MemoryView.new(FinaleScenes.CH6_END["memories"])
	Engine.get_main_loop().root.add_child(v)
	v.prepare()
	eq(v._sets.size(), 4, "무대 넷(민재네는 같이 쓴다)")
	v.update(5.0, 1.0)
	truthy(v._sets["yuna"]["root"].visible and not v._sets["tree"]["root"].visible, "한 번에 하나만 보인다")
	v.update(40.0, 0.0)
	truthy(not v.visible, "닫히면 감춘다")
	eq(v.vp.render_target_update_mode, SubViewport.UPDATE_DISABLED, "닫히면 그리지 않는다")
	v.free()
