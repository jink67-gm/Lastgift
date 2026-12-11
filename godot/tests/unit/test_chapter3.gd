# 5단계: 3장 장면(웹판 src/game/chapter3.ts). 판정은 Chapter3 코어가 웹판과 맞고, 여기서는 장면이 그것을 제대로 잇는지.
extends TestCase


func _scene() -> Node3D:
	var s: Node3D = (load("res://scenes/chapter3.tscn") as PackedScene).instantiate() as Node3D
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


func _had(s: Node3D, type: String) -> bool:
	return s.events.any(func(e: Dictionary) -> bool: return e["type"] == type)


## 장소·요정·콩이가 서고, 장애물이 배치표대로 놓이며, 베란다 높이가 계단을 따라 오른다
func test_chapter3_builds() -> void:
	var s: Node3D = _scene()
	eq(s.elves.size(), 2, "요정 둘")
	for n: String in ["Workshop", "MinjaeHouse", "FrontDoor", "GateLeaf0", "GateLeaf1", "BallSpot", "Goal"]:
		truthy(s.place.find_child(n, true, false) != null, n)
	for o: Dictionary in GameData.get_value("data_chapter3", "OBSTACLES"):
		var want: Vector3 = Chapter3Place.at(o["s"], o["t"])
		truthy(s.place.get_children().any(func(c: Node) -> bool: return c is Node3D and String(c.name).begins_with("Obstacle_") and (c as Node3D).position.distance_to(want) < 0.01), "장애물 %s" % o["id"])
	near(Chapter3Place.porch_lift(54.0, 1.0), 0.5, "베란다 마루")
	near(Chapter3Place.porch_lift(47.0, 1.0), 0.0, "마당")
	var mid: float = Chapter3Place.porch_lift(52.3, 1.0)
	truthy(mid > 0.1 and mid < 0.4, "계단 중간")
	s.free()


## 공 집기 → 던지기 → 받기가 행동 키로 이어지고, 콩이에게 물리면 처음 자리에서 다시 시작한다
func test_ball_and_kongi() -> void:
	var s: Node3D = _scene()
	var b: Dictionary = s.state["ball"]
	var l: Dictionary = DataLane.to_lane(b)
	s.debug_kongi(40, 5)
	s.debug_place("p0", l["s"], l["t"])
	s.debug_place("p1", float(l["s"]) + 3.0, l["t"])
	_tick(s, 2)
	if s.state["ball"]["carriedBy"] == null:
		truthy(s.rings[0].visible, "집을 공에 고리")
		_press(s, 0)
	eq(s.state["ball"]["carriedBy"], "p0", "1P가 공을 들었다")
	truthy(s.catch_ring.visible, "받을 친구 발밑 고리")
	_press(s, 0)
	truthy(_had(s, "throw"), "던졌다")
	_tick(s, 4)
	truthy(s.ball.position.y > 1.0, "공이 날아간다 (%.2f)" % s.ball.position.y)
	_tick(s, 120)
	truthy(_had(s, "catch"), "2P가 받았다")
	eq(s.state["ball"]["carriedBy"], "p1", "2P 손에")
	# 콩이를 바로 옆에 깨워 두면 리본을 문다
	var p: Dictionary = s._player("p1")
	var pl: Dictionary = DataLane.to_lane(p)
	s.debug_kongi(float(pl["s"]) + 0.6, pl["t"], "chase")
	var tug: bool = false
	for i: int in 180:
		_tick(s, 1)
		if s.state["kongi"]["mode"] == "tug":
			tug = tug or s.ribbon.visible
	truthy(_had(s, "bite") and tug, "리본을 물고 잡아당긴다")
	_tick(s, 120)
	truthy(_had(s, "restart"), "처음부터 다시")
	near(s.fade_rect.color.a, 0.0, "화면이 다시 밝다")
	s.free()


## 민재네 대문 안 동그라미에 공을 들고 가면 끝 장면(36초) → 끝. 요정은 문 뒤에 숨고 식구가 나온다
func test_complete_and_ending() -> void:
	var s: Node3D = _scene()
	var done: Array = [0]
	s.finished.connect(func() -> void: done[0] += 1)
	s.debug_kongi(40, 5)
	s.debug_place("p1", 46.6, 2.0)
	s.debug_hold("p1")
	_tick(s, 30)
	truthy(_had(s, "complete") and s.ending > 0.0, "다 왔다")
	truthy(s.end_cam.current and not s.place.spot.visible, "끝 장면 사진기")
	_tick(s, int(60 * (float(Adoption.ADOPTION["familyOut"][1]) + 0.5 - s.ending)))
	truthy(s.minjae.visible and s.mom.visible and s.dad.visible, "민재네 식구가 나왔다")
	truthy(s.place.house._hinge.rotation.y < -1.5, "현관문이 열렸다")
	var gate_s: float = GameData.get_value("data_chapter3", "ALLEY")["s1"]
	for e: Node3D in s.elves:
		truthy(float(DataLane.to_lane(XZ.of(e.position.x, e.position.z))["s"]) < gate_s, "요정은 대문 밖")
	_tick(s, int(60 * (float(Adoption.ADOPTION["hug"][1]) - s.ending)))
	truthy(s.minjae._current == &"Hug", "콩이를 안아 준다 (%s)" % s.minjae._current)
	truthy(s.kongi.position.distance_to(s.minjae.position) < 1.5, "콩이는 민재 곁")
	_tick(s, int(60 * (s._end_at() - s.ending)) + 30)
	eq(done[0], 1, "끝 신호는 한 번")
	near(s.fade_rect.color.a, 1.0, "까맣게 끝난다")
	s.free()


## 시작 영상(intro3)과 시작 장면의 장 순서
func test_video_and_boot() -> void:
	var s: Node3D = (load("res://scenes/chapter3.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	truthy(s.cinema != null and s.cinema.clip == "intro3", "3장 시작 영상")
	s.cinema.skip()
	_tick(s, 30)
	truthy(s.elapsed > 0.3, "건너뛰면 놀이")
	s.free()
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	b.start(3)
	truthy(b.current.has_method("debug_kongi"), "2장 다음은 3장")
	b.free()
