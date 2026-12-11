# 5단계: 4장 장면(웹판 src/game/chapter4.ts). 판정은 Chapter4 코어가 웹판과 맞고, 여기서는 장면이 그것을 제대로 잇는지.
extends TestCase


func _scene(with_intro: bool = false) -> Node3D:
	var s: Node3D = (load("res://scenes/chapter4.tscn") as PackedScene).instantiate() as Node3D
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


## 두 요정이 함께 꾹 누른다
func _both(s: Node3D, frames: int) -> void:
	s.keys[0].keydown("KeyE")
	s.keys[1].keydown("Enter")
	_tick(s, frames)
	s.keys[0].keyup("KeyE")
	s.keys[1].keyup("Enter")
	_tick(s, 2)


func _had(s: Node3D, type: String) -> bool:
	return s.events.any(func(e: Dictionary) -> bool: return e["type"] == type)


func _at(s: Node3D, id: String, q: Dictionary, ds: float = 0.0, dt: float = 0.0) -> void:
	s.debug_place(id, float(q["s"]) + ds, float(q["t"]) + dt)


## 장소·사람이 서고 집·트리·스위치·눈더미가 배치표 자리에 있다
func test_chapter4_builds() -> void:
	var s: Node3D = _scene()
	eq(s.elves.size(), 2, "요정 둘")
	eq(s.kids.size(), 3, "아이 셋")
	for n: String in ["GrandmaHouse", "grandmaTree", "ToolShed", "Outlet", "Junction", "SwitchA", "SwitchB", "GardenGate0", "Tripod"]:
		truthy(s.place.find_child(n, true, false) != null, n)
	truthy(s.place.dead_i >= 0, "나간 전구를 골랐다")
	eq(s.place.tree.bulbs_list[s.place.dead_i]["color"], "blue", "나간 전구는 파란 줄")
	near(s.place.mounds[1].position.distance_to(Chapter4Place.lane(Chapter4.MOUNDS[1])), 0.0, "눈더미 자리")
	for f: Node3D in [s.grandma] + s.kids:
		truthy(f != null and not f.visible, "놀이 중엔 가족이 없다")
	s.free()


## 처음부터 끝까지 행동 키로: 창고 → 공구함 → 눈더미 → 연장선 → 퓨즈 → 콘센트 → 검사 → 전구 → 스위치
func test_play_through() -> void:
	var s: Node3D = _scene()
	_at(s, "p0", Chapter4.SHED_DOOR, -0.7, -0.4)
	_at(s, "p1", Chapter4.SHED_DOOR, -0.7, 0.4)
	_tick(s, 2)
	truthy(s.rings[0].visible, "창고 문에 고리")
	_press(s, 0, 110)
	truthy(not s.state["shed"]["open"], "혼자서는 안 열린다")
	_both(s, 120)
	truthy(s.state["shed"]["open"] and _had(s, "shedOpen"), "함께 밀어 열었다")
	s.debug_place("p1", 22, 5)
	_at(s, "p0", Chapter4.TOOLBOX_AT)
	_tick(s, 2)
	_press(s, 0)
	truthy(_had(s, "pick"), "공구함을 들었다")
	s.debug_place("p0", 27.0, -6.6)
	_tick(s, 20)
	truthy(s.things["toolbox"]["v"].position.y > 0.4, "공구함은 손 위")
	_press(s, 0)
	truthy(s.state["box"] != null, "내려놓자 열렸다")
	for i: int in 3:
		var m: Dictionary = Chapter4.MOUNDS[i]
		_at(s, "p1", m, -float(m["r"]) - 0.2)
		_tick(s, 2)
		_press(s, 1, 150)
		truthy(s.state["mounds"][i], "눈더미 %d" % i)
	_at(s, "p0", Chapter4.CORD_ENDS["A"], -0.4)
	_at(s, "p1", Chapter4.CORD_ENDS["B"], 0.4)
	_tick(s, 2)
	_both(s, 120)
	truthy(s.state["cord"]["joined"], "끊긴 선을 맞댔다")
	s.debug_place("p1", 22, 5)
	for job: Array in [["tape", Chapter4.BREAK, "taped"], ["fuse", Chapter4.PLUG_AT, "fuse"]]:
		var b: Dictionary = DataLane.to_lane(s.state["box"])
		_at(s, "p0", b, -0.8)
		_tick(s, 2)
		_press(s, 0)
		eq(s.state["items"][0]["id"] if not s.state["items"].is_empty() else "", job[0], "공구함에서 꺼냈다")
		_at(s, "p0", job[1], -0.7)
		_tick(s, 2)
		_press(s, 0, 150)
		truthy(_had(s, job[2]), job[2])
	truthy(s.place.cord._tape.visible, "테이프를 감았다")
	_at(s, "p0", Chapter4.OUTLET, -0.9)
	_tick(s, 2)
	_press(s, 0, 150)
	truthy(s.state["clear"], "콘센트 눈을 털었다")
	_press(s, 0)
	truthy(s.state["plugged"], "꽂았다")
	_tick(s, 40)
	truthy(s.place.plug.position.y > 0.5, "플러그가 콘센트에")
	for job: Array in [["tester", Chapter4.JUNCTION, "probe", 2], ["bulb", Chapter4.DEAD_BULB, "bulb", 150]]:
		_at(s, "p0", DataLane.to_lane(s.state["box"]), -0.8)
		_tick(s, 2)
		_press(s, 0)
		_at(s, "p0", job[1], -0.8)
		_tick(s, 2)
		_press(s, 0, job[3])
		truthy(_had(s, job[2]), job[2])
		if job[0] == "tester":
			_tick(s, 190)
			truthy(s.dead_glow.visible, "나간 전구가 붉게 깜박")
			if not s.state["items"].is_empty():
				_at(s, "p0", DataLane.to_lane(s.state["box"]), -0.8)
				_tick(s, 2)
				_press(s, 0)
	truthy(Chapter4.powered(s.state), "전기가 들어왔다")
	_at(s, "p0", Chapter4.SWITCHES["A"], -0.8)
	_tick(s, 2)
	_press(s, 0)
	truthy(s.timer_bar.visible, "시간 막대")
	_tick(s, int(60 * (float(s.state["window"]) + 0.5)))
	truthy(_had(s, "timeout") and not s.state["switches"]["A"], "시간이 지나면 꺼진다")
	_at(s, "p1", Chapter4.SWITCHES["B"], -0.8)
	_tick(s, 2)
	_press(s, 0)
	_press(s, 1)
	truthy(_had(s, "complete") and s.ending >= 0.0, "둘 다 켰다 → 끝 장면")
	s.free()


## 끝 장면: 트리에 불, 요정은 트리 뒤, 가족이 트리 앞에 서고 사진이 포개진다
func test_ending() -> void:
	var s: Node3D = _scene()
	var done: Array = [0]
	s.finished.connect(func() -> void: done[0] += 1)
	s.debug_stage("ready")
	_at(s, "p0", Chapter4.SWITCHES["A"], -0.8)
	_at(s, "p1", Chapter4.SWITCHES["B"], -0.8)
	_tick(s, 2)
	_press(s, 0)
	_press(s, 1)
	truthy(s.ending >= 0.0 and s.end_cam.current, "끝 장면")
	var E: Dictionary = TreePhoto.TREE_END
	_tick(s, int(60 * (float(E["gather"][0]) + 0.8 - s.ending)))
	near(s.place.tree._lit_k, 1.0, "트리에 불이 다 켜졌다")
	for e: Node3D in s.elves:
		truthy(float(DataLane.to_lane(XZ.of(e.position.x, e.position.z))["s"]) > float(GameData.get_value("data_chapter4", "TREE")["s"]) + 2.0, "요정은 트리 뒤")
	for p: Node3D in [s.grandma] + s.kids:
		near(DataLane.to_lane(XZ.of(p.position.x, p.position.z))["s"], TreePhoto.PHOTO_LINE["s"], "가족은 트리 앞 한 줄")
	_tick(s, int(60 * (float(E["shutter"]) + 0.5 - s.ending)))
	truthy(s.stack != null, "찰칵")
	_tick(s, int(60 * (s._end_at() - s.ending)) + 30)
	eq(done[0], 1, "끝 신호는 한 번")
	near(s.fade_rect.color.a, 1.0, "까맣게 끝난다")
	s.free()


## 시작 장면: 사진 두 장 → 봉투(누르면 펼치고, 또 누르면 내린다) → 할머니 → 놀이. 장 순서도 3장 다음
func test_intro_and_boot() -> void:
	var s: Node3D = _scene(true)
	_tick(s, 5)
	eq(s.intro, "envelope", "봉투")
	truthy(s.envelope._marks.size() > 10, "색연필 불빛 자리")
	s.envelope.next()
	_tick(s, 120)
	eq(s.envelope.stage, 2, "사진 두 장에서 기다린다")
	s.envelope.next()
	_tick(s, 70)
	eq(s.intro, "scene", "할머니 장면")
	_tick(s, int(60 * 6.5))
	truthy(s.grandma.visible and not s.elves[0].visible, "할머니만 보인다")
	_tick(s, int(60 * 6))
	eq(s.intro, "", "놀이 시작")
	truthy(s.camera.current and s.elves[0].visible and not s.grandma.visible, "요정이 보인다")
	s.free()
	s = _scene(true)
	_tick(s, 5)
	s.envelope.skip()
	_tick(s, 2)
	eq(s.intro, "", "건너뛰면 바로 놀이")
	s.free()
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	b.start(4)
	truthy(b.current.has_method("debug_stage"), "3장 다음은 4장")
	b.free()
