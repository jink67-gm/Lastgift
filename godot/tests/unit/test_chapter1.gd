# 5단계: 1장 장면(웹판 src/game/chapter1.ts). 판정은 Chapter1 코어(test_calls가 웹판과 맞춘다), 여기서는 장면이 그것을 제대로 잇는지.
extends TestCase


func _scene() -> Node3D:
	var s: Node3D = (load("res://scenes/chapter1.tscn") as PackedScene).instantiate() as Node3D
	s.with_videos = false
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	return s


func _tick(s: Node3D, n: int) -> void:
	for i: int in n:
		s._process(1.0 / 60.0)


func _press(s: Node3D, seat: int, code: String) -> void:
	s.keys[seat].keydown(code)
	_tick(s, 2)
	s.keys[seat].keyup(code)
	_tick(s, 2)


func _lane(s: Node3D, id: String) -> Dictionary:
	return DataLane.to_lane(s._player(id))


## 장소·요정·선물이 서고, 처음은 동네 전체 → 그다음 두 요정 구도
func test_chapter1_builds() -> void:
	var s: Node3D = _scene()
	eq(s.elves.size(), 2, "요정 둘")
	eq(s.gifts.size(), 2, "선물 둘(스케치북·색연필)")
	eq(s.place.doorstep.size(), 2, "현관 깔개 자리 둘")
	truthy(s.place.find_child("YunaHouse", true, false) != null, "유나네 집")
	truthy(s.place.find_child("Gate_yuna", true, false) != null, "유나네 나무 대문")
	eq(s.place.find_children("Mailbox_*", "", true, false).size(), 6, "우편함 여섯(집마다)")
	_tick(s, 30)
	truthy(s.camera.size > 40.0, "처음은 동네 전체 구도 (%.1f)" % s.camera.size)
	_tick(s, 400)
	truthy(s.camera.size < 25.0, "그다음 두 요정 구도 (%.1f)" % s.camera.size)
	# 처음엔 선물을 하나씩 든다(손 위)
	var v: Node3D = s.gifts["sketchbook"]["v"]
	truthy(v.position.y > 0.3, "1P가 스케치북을 손에 (%.2f)" % v.position.y)
	s.free()


## 빈손으로 행동 키: 지우의 지도를 편다(화면 아래 모서리 그림 + 손에 종이)
func test_map_opens() -> void:
	var s: Node3D = _scene()
	var items: Array = (s.state["items"] as Array).map(func(i: Dictionary) -> Dictionary: return JS.with_(i, {"carriedBy": null, "x": 30.0, "z": 30.0}))
	s.state = JS.with_(s.state, {"items": items})
	_tick(s, 2)
	_press(s, 0, "KeyE")
	truthy(s._player("p0")["mapOpen"], "지도를 폈다")
	_tick(s, 30)
	truthy(s.maps[0].visible and s.maps[0].open, "화면 왼쪽 아래 지도")
	truthy(s.paper_maps[0].visible, "손에 든 종이 지도")
	_press(s, 0, "KeyE")
	truthy(not s._player("p0")["mapOpen"], "다시 누르면 접는다")
	s.free()


## 유나네 대문 앞에서 행동 키: 빗장을 열고 문짝이 안쪽으로 열린다. 다른 집 대문은 덜컹(잠김)
func test_gate_opens() -> void:
	var s: Node3D = _scene()
	var og: Dictionary = GameData.get_value("data_chapter1", "OUTSIDE_GATE")
	s.debug_place("p0", float(og["s"]), float(og["t"]))
	_tick(s, 2)
	_press(s, 0, "KeyE")
	truthy(s.state["gateOpen"], "대문이 열렸다")
	truthy(s.events.any(func(e: Dictionary) -> bool: return e["type"] == "gateOpened"), "대문 사건")
	var leaf: Node3D = s.place._gates["yuna"]["leaf"]
	var base: float = s.place._gates["yuna"]["base"]
	_tick(s, 60)
	truthy(absf(leaf.rotation.y - base) > 1.5, "문짝이 활짝 (%.2f)" % absf(leaf.rotation.y - base))
	var gc: Dictionary = DataCh1.gate_by_id("C")
	s.debug_place("p1", float(gc["s"]) - 1.4, float(gc["t"]))
	_tick(s, 2)
	_press(s, 1, "Enter")
	truthy(s.events.any(func(e: Dictionary) -> bool: return e["type"] == "gateLocked"), "옆집 대문은 잠김")
	s.free()


## 손전등 빛 밖에서 걸으면 안 들킨다(빛은 처음에 정면을 비춘다)
func test_outside_beam_safe() -> void:
	var s: Node3D = _scene()
	s.debug_found()
	s.debug_place("p0", 52.0, -6.0, PI)
	_tick(s, 2)
	truthy(s.place.beam.visible, "손전등 빛이 보인다")
	s.keys[0].keydown("KeyW")
	var caught: bool = false
	for k: int in 30:
		_tick(s, 1)
		if s.events.any(func(e: Dictionary) -> bool: return e["type"] == "caught"):
			caught = true
	s.keys[0].keyup("KeyW")
	truthy(not caught, "빛 밖이라 안 들켰다")
	s.free()


## 앞마당 손전등 빛 안에서 서서 걸으면 창가 유나에게 들킨다: 느낌표 → 깜깜 → 대문 밖으로
func test_caught_in_yard() -> void:
	var s: Node3D = _scene()
	s.debug_found()
	s.debug_place("p0", 50.0, 3.4, PI)
	_tick(s, 2)
	s.keys[0].keydown("KeyD")
	var caught: bool = false
	var dark: float = 0.0
	for k: int in 60:
		_tick(s, 1)
		dark = maxf(dark, s.fade_rect.color.a)
		if s.events.any(func(e: Dictionary) -> bool: return e["type"] == "caught"):
			caught = true
	s.keys[0].keyup("KeyD")
	truthy(caught, "들켰다")
	truthy(s.bang.visible, "창 위 느낌표")
	for k: int in 120:
		_tick(s, 1)
		dark = maxf(dark, s.fade_rect.color.a)
	truthy(dark > 0.9, "깜깜해졌다 (%.2f)" % dark)
	near(s.fade_rect.color.a, 0.0, "다시 밝아졌다")
	var l: Dictionary = _lane(s, "p0")
	truthy(float(l["s"]) < float(DataCh1.YARD["front"]), "대문 밖으로 돌아갔다 (s %.1f)" % float(l["s"]))
	s.free()


## 선물 둘을 현관 깔개에 놓고 모두 앞마당을 나가면 유나가 문을 열고 → 끝 장면 → 끝(finished)
func test_deliver_and_ending() -> void:
	var s: Node3D = _scene()
	s.debug_found()
	var porch: Dictionary = Chapter1.PORCH
	s.debug_place("p0", float(porch["s"]) + 0.3, float(porch["t"]) - 0.6, PI + PI / 4.0)
	s.debug_place("p1", float(porch["s"]) + 0.3, float(porch["t"]) + 0.6, PI + PI / 4.0)
	_tick(s, 2)
	_press(s, 0, "KeyE")
	_press(s, 1, "Enter")
	eq((s.state["placed"] as Array).size(), 2, "선물 둘을 놓았다")
	_tick(s, 10)
	var v: Node3D = s.gifts["pencils"]["v"]
	truthy(v.position.y > 0.5, "현관 계단 윗단에 (%.2f)" % v.position.y)
	var og: Dictionary = GameData.get_value("data_chapter1", "OUTSIDE_GATE")
	s.debug_place("p0", float(og["s"]) - 2.0, float(og["t"]))
	s.debug_place("p1", float(og["s"]) - 3.0, float(og["t"]))
	var done: Array = [false]
	s.finished.connect(func() -> void: done[0] = true)
	_tick(s, 60 * 4)
	truthy(s.state["complete"], "유나가 문을 열고 선물을 찾았다")
	truthy(s.ending >= 0.0, "끝 장면 시작")
	truthy(s.end_cam.current, "끝 장면 사진기")
	_tick(s, 60 * 6)
	truthy(s.place.window_yuna._current == &"ShowSketch", "창가에서 다 그린 스케치북을 들어 보인다")
	truthy(s.gifts["pencils"]["v"].scale.x < 0.01, "현관 선물은 들여갔다")
	_tick(s, 60 * 3)
	truthy(done[0], "끝(다음 장으로 넘어갈 신호)")
	s.free()


## 시작 장면: 0장부터, 장이 끝나면(finished) 다음 장으로 갈아 끼운다
func test_boot_chapters() -> void:
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	b.with_title = false
	Engine.get_main_loop().root.add_child(b)
	eq(b.index, 0, "0장부터")
	truthy(b.current.has_signal("finished"), "0장은 끝 신호가 있다")
	b.start(1)
	eq(b.index, 1, "다음은 1장")
	truthy(b.current.has_method("debug_found"), "1장 장면")
	b.free()


## 시작 영상이 도는 동안 놀이는 멈추고, 건너뛰면 놀이가 이어진다. 장별 영상 파일이 모두 있다
func test_videos() -> void:
	for n: String in ["intro1", "intro2", "intro3", "ch1-ending", "ch2-red-coat"]:
		truthy(ResourceLoader.exists(CinemaPlayer.path_of(n)), "영상 %s" % n)
	var s: Node3D = (load("res://scenes/chapter1.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	truthy(s.cinema != null and s.cinema.clip == "intro1" and not s.cinema.failed, "1장 시작 영상")
	_tick(s, 30)
	eq(s.elapsed, 0.0, "영상 중 놀이는 멈춘다")
	s.cinema.skip()
	truthy(s.cinema == null, "건너뛰었다")
	_tick(s, 30)
	truthy(s.elapsed > 0.3, "놀이가 이어진다")
	s.free()
