# 5단계: 2장 장면(웹판 src/game/chapter2.ts). 판정은 Sewing 코어(test_sewing_parity가 웹판과 맞춘다), 여기서는 장면이 그것을 제대로 잇는지.
extends TestCase


func _scene() -> Node3D:
	var s: Node3D = (load("res://scenes/chapter2.tscn") as PackedScene).instantiate() as Node3D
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


## 장소·요정·두 사람이 서고, 옷걸이에 빨간 코트가 없다. 두 사람 자리는 막히되 규칙 기록 대조용 "ch2" 배치는 그대로
func test_chapter2_builds() -> void:
	var s: Node3D = _scene()
	eq(s.elves.size(), 2, "요정 둘")
	for n: String in ["YardGate", "ClimbBox", "Bench", "CoatRack", "Roof"]:
		truthy(s.place.find_child(n, true, false) != null, n)
	truthy(s.place.seamstress != null and s.place.girl != null, "재봉사와 소녀")
	_tick(s, 10)
	truthy(s.place.girl._current == &"BeforeRepair", "소녀는 긴 소매")
	var base: Array = Sewing.LAYOUTS["ch2"]["walls"]
	eq((Sewing.layout_of(s.sewing)["walls"] as Array).size(), base.size() + 2, "두 사람 자리를 막는다")
	eq(base.size(), (DataCh2.CH2["walls"] as Array).size(), "웹판 배치는 그대로")
	s.free()


## 상자 밀기(둘이 담 앞까지) → 담 넘기 → 열쇠 찾아 던지기 → 안에서 자물쇠 열기까지 행동 키로 이어진다
func test_route_to_gate() -> void:
	var s: Node3D = _scene()
	var guard: int = 0
	while not Sewing.box_at_fence(s.sewing["route"]) and guard < 12:
		guard += 1
		var b: Dictionary = s.sewing["route"]["box"]
		s.debug_place("p0", float(b["x"]) - 0.3, float(b["z"]) + 1.0, PI)
		s.debug_place("p1", float(b["x"]) + 0.3, float(b["z"]) + 1.0, PI)
		_tick(s, 1)
		_press(s, 0)
		_press(s, 1)
		_tick(s, 120)
	truthy(Sewing.box_at_fence(s.sewing["route"]), "상자를 담 앞까지 밀었다 (%d번)" % guard)
	var box: Dictionary = s.sewing["route"]["box"]
	near(s.place.crate_box.position.z, float(box["z"]), "화면 상자도 그 자리")
	truthy(s.place._trail.visible, "눈에 끌린 자국")
	s.debug_place("p1", 3.4, 21.2)
	s.debug_place("p0", float(box["x"]), float(box["z"]) + 0.95, PI)
	_tick(s, 2)
	_press(s, 0)
	var top: float = 0.0
	for i: int in 130:
		_tick(s, 1)
		top = maxf(top, s.elves[0].position.y)
	truthy(top > 0.8, "담 위로 넘는다 (%.2f)" % top)
	truthy(float(s._player("p0")["z"]) < Chapter2Place.FENCE_Z, "담 안쪽")
	_press(s, 1)
	truthy(_had(s, "keyFound"), "화분 밑 열쇠를 찾았다")
	_tick(s, 30)
	truthy(not s.place._key_peek.visible, "화분 밑 열쇠는 사라졌다")
	var lk: Dictionary = DataCh2.CH2["lock"]
	var guard2: int = 0
	while s.sewing["route"]["key"]["at"] != "held" and guard2 < 5:
		guard2 += 1
		_tick(s, 30)
	truthy(s.key.visible, "손에 열쇠")
	s.debug_place("p1", float(lk["x"]), 20.0, PI)
	s.debug_place("p0", float(lk["x"]), 17.0)
	_tick(s, 2)
	_press(s, 1)
	_tick(s, 90)
	truthy(_had(s, "keyThrown"), "열쇠를 던졌다")
	var k: Dictionary = s.sewing["route"]["key"]
	if k["at"] == "ground":
		s.debug_place("p0", k["x"], k["z"])
		_tick(s, 2)
		_press(s, 0)
	k = s.sewing["route"]["key"]
	truthy(k["at"] == "held" and k["id"] == "p0", "안쪽 요정이 열쇠를 받았다 (%s)" % k)
	s.debug_place("p0", float(lk["x"]), float(lk["standZ"]))
	_tick(s, 2)
	_press(s, 0)
	_tick(s, 180)
	truthy(s.sewing["route"]["gateOpen"], "울타리문이 열렸다")
	truthy(s.place.gate.rotation.y < -1.4, "문짝이 안쪽으로 활짝 (%.2f)" % s.place.gate.rotation.y)
	s.free()


## 재봉틀 상자를 작업대에 내려놓으면 끝 장면(새 재봉틀·재봉사·소녀) → 끝
func test_deliver_and_ending() -> void:
	var s: Node3D = _scene()
	s.sewing = JS.with_(s.sewing, {"space": "workshop"})
	s.debug_crate(0.0, -9.0, PI / 2, true)
	_tick(s, 60)
	truthy(not s.place._roof.visible, "작업실 안에서는 지붕을 걷는다")
	var done: Array = [0]
	s.finished.connect(func() -> void: done[0] += 1)
	_press(s, 0)
	truthy(s.sewing["delivered"], "작업대에 내려놓았다")
	_tick(s, 60 * 3)
	truthy(s.end_cam.current and s.place.new_machine.visible and not s.crate.visible, "끝 장면: 상자에서 꺼낸 새 재봉틀")
	truthy(s.place.seamstress._current == &"SewSleeve", "소매를 박는다")
	_tick(s, 60 * 5)
	truthy(s.place.girl._current == &"ShowHands", "소녀가 두 손을 내밀어 본다")
	_tick(s, 60 * 4)
	eq(done[0], 1, "끝 신호는 한 번")
	near(s.fade_rect.color.a, 1.0, "까맣게 끝난다")
	s.free()


## 시작 영상(intro2)과 시작 장면의 장 순서
func test_video_and_boot() -> void:
	var s: Node3D = (load("res://scenes/chapter2.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	s.sfx.muted = true
	truthy(s.cinema != null and s.cinema.clip == "intro2", "2장 시작 영상")
	s.cinema.skip()
	_tick(s, 30)
	truthy(s.elapsed > 0.3, "건너뛰면 놀이")
	s.free()
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	b.start(2)
	truthy(b.current.has_method("debug_crate"), "1장 다음은 2장")
	b.free()
