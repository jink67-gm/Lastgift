# 6단계: 5장 장면(웹판 src/game/finale.ts의 5장). 판정은 Finale 코어가 웹판과 맞고, 여기서는 장면이 그것을 제대로 잇는지.
extends TestCase


func _scene(with_intro: bool = false) -> Node3D:
	var s: Node3D = (load("res://scenes/chapter5.tscn") as PackedScene).instantiate() as Node3D
	s.with_videos = with_intro
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	return s


func _tick(s: Node3D, n: int) -> void:
	for i: int in n:
		s._process(1.0 / 60.0)


func _press(s: Node3D, seat: int, frames: int = 2) -> void:
	var code: String = "KeyE" if seat == 0 else "Enter"
	s.keys[seat].keydown(code)
	_tick(s, frames)
	s.keys[seat].keyup(code)
	_tick(s, 2)


func _both(s: Node3D, frames: int) -> void:
	s.keys[0].keydown("KeyE")
	s.keys[1].keydown("Enter")
	_tick(s, frames)
	s.keys[0].keyup("KeyE")
	s.keys[1].keyup("Enter")
	_tick(s, 2)


func _had(s: Node3D, type: String) -> bool:
	return s.events.any(func(e: Dictionary) -> bool: return e["type"] == type)


func _at(s: Node3D, id: String, q: Dictionary, dx: float = 0.0, dz: float = 0.8) -> void:
	s.debug_place(id, float(q["x"]) + dx, float(q["z"]) + dz)
	_tick(s, 2)


func test_chapter5_builds() -> void:
	var s: Node3D = _scene()
	eq(s.elves.size(), 2, "요정 둘")
	eq(s.herd.size(), 2, "루돌프 둘")
	eq(s.lights.size(), 4, "네 빛")
	near((s.plaza.find_child("sleigh", true, false) as Node3D).rotation.z, 0.0, "썰매는 바로 서 있다")
	truthy(not s.globe.visible and not s.gift_box.visible, "스노글로브·선물 상자는 아직")
	truthy(s.globe.yuna != null, "스노글로브 속 유나")
	for l: FinaleProps.GiftLight in s.lights:
		truthy(l._n > 15, "빛 줄이 있다")
	s.free()


## 처음부터 끝까지 행동 키로
func test_play_through() -> void:
	var s: Node3D = _scene()
	var done: Array = [0]
	s.finished.connect(func() -> void: done[0] += 1)
	_at(s, "p0", Finale.BELLS_AT)
	truthy(s.rings[0].visible, "방울에 고리")
	_press(s, 0)
	truthy(_had(s, "pick"), "방울을 주웠다")
	_tick(s, 20)
	truthy(s.bells.position.y > 0.4, "방울은 손 위")
	_at(s, "p0", Finale.HOOK)
	_press(s, 0, 80)
	truthy(s.state["bellsHung"], "방울을 걸었다")
	_at(s, "p0", Finale.RUNNER_SNOW[0])
	_press(s, 0, 90)
	_at(s, "p0", Finale.RUNNER_SNOW[1], -0.8, 0.0)
	_press(s, 0, 90)
	eq(s.state["brushed"].size(), 2, "눈을 다 털었다")
	for id: String in Finale.RUDOLPH_IDS:
		_at(s, "p1", Finale.RUDOLPH_GRAZE[id], 0.0, 1.4)
		_press(s, 1, 100)
	eq(s.state["reined"].size(), 2, "고삐 둘")
	_at(s, "p0", Finale.SACK, -1.0, 0.4)
	_press(s, 0, 120)
	truthy(not s.state["sackLoaded"], "혼자서는 못 싣는다")
	_at(s, "p1", Finale.SACK, 1.0, 0.4)
	_both(s, 120)
	truthy(s.state["sackLoaded"] and _had(s, "ready"), "함께 실었다 → 준비 끝")
	_tick(s, 400)
	truthy(s.tethers["a"].visible and s.tethers["b"].visible, "썰매까지 빛 끈")
	truthy(s.sack.position.y > 1.0, "자루는 썰매 위")
	_at(s, "p0", Finale.STOCKING)
	_at(s, "p1", Finale.STOCKING, 0.9, 0.6)
	_press(s, 0)
	eq(s.cut, "", "한 요정만으로는 연출이 없다")
	_press(s, 1)
	eq(s.cut, "stocking", "둘 다 들여다봤다 → 빈 양말 연출")
	_tick(s, int(60 * 4.5))
	truthy(s.stocking.position.y > 0.2, "양말을 들었다")
	_tick(s, int(60 * 5.5))
	eq(s.cut, "", "놀이로")
	truthy(s.camera.current and s.gift_box.visible, "빈 선물 상자")
	for i: int in 4:
		_at(s, "p0", Finale.BAG, -0.9, 0.4)
		_press(s, 0)
		_at(s, "p0", Finale.GIFT_BOX, 0.0, 1.0)
		_press(s, 0)
	eq(s.events.filter(func(e: Dictionary) -> bool: return e["type"] == "scrapIn").size(), 4, "조각 넷")
	_at(s, "p0", Finale.WRAP_SIDES["L"], 0.0, 0.4)
	_at(s, "p1", Finale.WRAP_SIDES["R"], 0.0, 0.4)
	_both(s, 120)
	truthy(s.state["craft"]["wrapped"], "포장했다")
	_both(s, 2)
	eq(s.state["craft"]["bow"], "neat", "함께 당기면 반듯한 나비")
	eq(s.cut, "lights", "네 빛 연출")
	_tick(s, int(60 * 10.5))
	truthy(s.lights.all(func(l: Node3D) -> bool: return l.visible), "네 빛이 다 떴다")
	_tick(s, int(60 * 5.3))
	truthy(s.globe.visible and s.globe._in.visible, "스노글로브 속 유나")
	_tick(s, int(60 * 5))
	eq(s.cut, "", "사진 놀이로")
	_tick(s, 5)
	truthy(s.spot_rings[0].visible and s.spot_rings[1].visible, "사진 자리")
	# 자리가 비면 다시
	_at(s, "p0", s.state["tripod"], 0.0, -1.0)
	_press(s, 0)
	_tick(s, 60 * 8)
	truthy(_had(s, "miss") and s.cut == "", "자리가 비면 안 찍힌다")
	_press(s, 0)
	for i: int in 2:
		_at(s, s.PLAYERS[i], s.state["spots"][i], 0.0, 0.0)
	_tick(s, 60 * 7 + 10)
	eq(s.cut, "snap", "찰칵")
	_tick(s, int(60 * 4.6))
	truthy(s.cards[0].visible and s.cards[1].visible, "사진을 한 장씩")
	_tick(s, 60 * 4)
	eq(done[0], 1, "끝 신호는 한 번")
	near(s.fade_rect.color.a, 1.0, "까맣게 끝난다")
	s.free()


## 시작 장면과 망친 선물, 장 순서
func test_intro_mess_and_boot() -> void:
	var s: Node3D = _scene(true)
	eq(s.cut, "arrive", "돌아오기")
	_tick(s, 60 * 9)
	eq(s.cut, "", "놀이 시작")
	near(s.fade_rect.color.a, 0.0, "화면이 밝다")
	truthy(s.camera.current and s._skip == null, "건너뛰기 단추는 사라진다")
	s.free()
	s = _scene(true)
	s.skip()
	_tick(s, 2)
	eq(s.cut, "", "건너뛰면 바로 놀이")
	s.debug_stage("wrap")
	_at(s, "p1", Finale.BELLS_AT)
	_at(s, "p0", Finale.WRAP_SIDES["L"], 0.0, 0.4)
	_press(s, 0, 60)
	truthy(s.state["craft"]["crumpled"], "한쪽만 누르면 구겨진다")
	s.free()
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	b.start(5)
	truthy(b.current.has_method("_draw_lights"), "4장 다음은 5장")
	b.free()
