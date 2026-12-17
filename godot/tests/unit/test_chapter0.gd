# 4단계: 0장 장면(웹판 src/game/chapter0.ts). 판정은 Sorting 코어(test_calls가 웹판과 맞춘다), 여기서는 장면이 그것을 제대로 잇는지.
extends TestCase


func _scene() -> Node3D:
	var s: Node3D = (load("res://scenes/chapter0.tscn") as PackedScene).instantiate() as Node3D
	s.with_prologue = false
	Engine.get_main_loop().root.add_child(s)
	return s


func _tick(s: Node3D, n: int) -> void:
	for i: int in n:
		s._process(1.0 / 60.0)


## 요정을 그 자리에 세운다(시험용)
func _place(s: Node3D, id: String, x: float, z: float) -> void:
	var sw: Dictionary = s.sort["sewing"]
	var ps: Array = (sw["players"] as Array).map(func(p: Dictionary) -> Dictionary: return JS.with_(p, {"x": x, "z": z}) if p["id"] == id else p)
	s.sort = JS.with_(s.sort, {"sewing": JS.with_(sw, {"players": ps})})


## 0장은 마을 거리 넷을 연다(경계·판정이 마을 것), 요정 둘·루돌프 둘·선물 넷·부품 셋이 선다
func test_chapter0_builds() -> void:
	var s: Node3D = _scene()
	var b: Dictionary = s.D0["CH0"]["bounds"]
	var vb: Dictionary = GameData.get_value("data_village", "VILLAGE_BOUNDS")
	near(float(b["maxX"]), float(vb["maxX"]), "경계 = 마을 경계")
	eq(s.elves.size(), 2, "요정 둘")
	eq(s.rd_views.size(), 2, "루돌프 둘")
	eq(s.gifts.size(), 7, "선물 넷 + 부품 셋")
	_tick(s, 30)
	truthy(s.camera.size > 20.0, "처음은 광장 전체 구도 (%.1f)" % s.camera.size)
	_tick(s, 260)
	truthy(s.camera.size < 15.0, "그다음 두 요정 구도 (%.1f)" % s.camera.size)
	s.free()


## 1P가 수리 상자를 집어 깔개에 놓으면 모은 것이 된다(사건·화면 자리)
func test_pick_and_sort() -> void:
	var s: Node3D = _scene()
	var it: Dictionary = s._item("repair")
	_place(s, "p0", float(it["x"]) + 0.6, float(it["z"]))
	_tick(s, 2)
	s.keys[0].keydown("KeyE")
	_tick(s, 2)
	s.keys[0].keyup("KeyE")
	_tick(s, 2)
	eq(s._item("repair")["carriedBy"], "p0", "집었다")
	truthy(s.events.any(func(e: Dictionary) -> bool: return e["type"] == "pick"), "집기 사건")
	truthy(s.sfx.played.has("pick"), "집기 소리")
	_tick(s, 20)
	var v: Node3D = s.gifts["repair"]["v"]
	truthy(v.position.y > 0.3, "손 위에 든다 (%.2f)" % v.position.y)
	var col: Dictionary = s.D0["COLLECT"]
	_place(s, "p0", float(col["x"]), float(col["z"]))
	_tick(s, 2)
	s.keys[0].keydown("KeyE")
	_tick(s, 2)
	s.keys[0].keyup("KeyE")
	_tick(s, 40)
	truthy(s._item("repair")["sorted"], "깔개에 놓으면 모았다")
	truthy(s.events.any(func(e: Dictionary) -> bool: return e["type"] == "sorted"), "모으기 사건")
	truthy(s.sfx.played.has("ok"), "모으기 소리")
	truthy(DataCh0.in_collect({"x": v.position.x, "z": v.position.z}), "선물이 깔개 위에 보인다")
	s.free()


## 다 나누면 끝 장면: 두 요정이 유나의 선물을 들고 빛길을 따라 유나네 거리 쪽으로 간다
func test_ending_walks_to_street() -> void:
	var s: Node3D = _scene()
	s.sort = JS.with_(Sorting.reveal_all(s.sort), {"complete": true})
	# 빛길(깔개 → 유나네 거리 입구, 약 28 m)을 초속 2.1 m로: 2.9초 뒤 출발해 약 16초
	_tick(s, 60 * 17)
	var mouth: Dictionary = GameData.get_value("data_plaza", "PLAZA_DRESSING")["alleyMouth"]
	var e: Node3D = s.elves[0]
	var pr: float = GameData.get_value("data_plaza", "PLAZA_R")
	truthy(XZ.hypot(e.position.x, e.position.z) > pr, "광장 둘레를 넘어 거리로 (%.1f, %.1f)" % [e.position.x, e.position.z])
	truthy(XZ.hypot(e.position.x - float(mouth["x"]), e.position.z - float(mouth["z"])) < 6.0, "유나네 거리 입구 쪽")
	truthy(s.trail.visible, "빛길이 켜졌다")
	s.free()


## 머리 위 막대: 체력이 덜 차면 보이고, 둘이 재봉틀을 든 채 지치면 손잡이 위에 교대 표시
func test_stamina_and_swap() -> void:
	var s: Node3D = _scene()
	_tick(s, 5)
	truthy(not s.bars[0].visible, "다 찬 빈손은 막대 없음")
	var sw: Dictionary = s.sort["sewing"]
	var c: Dictionary = sw["crate"]
	var ps: Array = []
	for i: int in (sw["players"] as Array).size():
		var p: Dictionary = sw["players"][i]
		var g: Dictionary = Sewing.grip_pos(c, i)
		ps.append(JS.with_(p, {"x": g["x"], "z": g["z"], "holding": i, "stamina": 12.0 if i == 0 else 90.0}))
	s.sort = JS.with_(s.sort, {"sewing": JS.with_(sw, {"players": ps, "crate": JS.with_(c, {"lifted": true})})})
	_tick(s, 2)
	truthy(s.bars[0].visible, "든 요정은 막대")
	truthy(s.swaps[0].visible, "지친 요정 쪽에 교대 표시")
	truthy(not s.swaps[1].visible, "기운 있는 요정 쪽은 없음")
	s.free()


## 프롤로그: 하늘을 나는 썰매(요정·산타·루돌프가 함께) → 땅에서 누운 요정들 → 건너뛰면 모두 놀이 시작 자리, 놀이 사진기로
## 하늘 장면: 요정들과 도토가 의자에 걸터앉아 있고(엉덩이가 윗면 바로 위, 무릎이 앞), 시간이 지나도 다리가 늘어나지 않는다
func test_prologue_seated() -> void:
	var s: Node3D = (load("res://scenes/chapter0.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	var p: Prologue0 = s.prologue
	var worst: float = 0.0
	var knee_ahead: float = INF
	var shin_lo: float = INF
	var shin_hi: float = 0.0
	while p.t < 11.0:
		p.step(0.05)
		var inv: Transform3D = p.sleigh.global_transform.affine_inverse()
		for a: Array in [[s.elves[0], s.elves[0].B["thl"], s.elves[0].B["shl"], Prologue0.BENCH_ELF.y],
				[s.elves[1], s.elves[1].B["thl"], s.elves[1].B["shl"], Prologue0.BENCH_ELF.y],
				[s.doto, s.doto.bone("UpperLegL"), s.doto.bone("LowerLegL"), Prologue0.BENCH_DOTO.y]]:
			var hip: Vector3 = inv * a[0].bone_world(a[1])
			var knee: Vector3 = inv * a[0].bone_world(a[2])
			worst = maxf(worst, absf(hip.y - float(a[3]) - 0.06))
			knee_ahead = minf(knee_ahead, knee.x - hip.x)
		var shin: float = s.doto.bone_world(s.doto.bone("LowerLegL")).distance_to(s.doto.bone_world(s.doto.bone("FootL")))
		shin_lo = minf(shin_lo, shin)
		shin_hi = maxf(shin_hi, shin)
	truthy(worst < 0.06, "의자 윗면에서 엉덩이가 벗어난 거리 %f" % worst)
	truthy(knee_ahead > 0.05, "무릎이 엉덩이보다 앞 %f" % knee_ahead)
	truthy(shin_hi - shin_lo < 0.02, "도토 정강이 길이 변화 %f" % (shin_hi - shin_lo))
	p.skip()
	truthy(not p.benches.visible, "놀이 화면에는 의자가 없다")
	s.free()


func test_prologue() -> void:
	var s: Node3D = (load("res://scenes/chapter0.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	var p: Prologue0 = s.prologue
	truthy(p != null and p.running, "처음에 프롤로그")
	truthy(p.cam.current, "프롤로그 사진기")
	var sleigh: Node3D = s.plaza.find_child("sleigh", true, false)
	var sleigh0: Transform3D = p.sleigh_xf0
	while p.t < 5.0:
		p.step(1.0 / 30.0)
	truthy(sleigh.global_position.y > 15.0, "하늘을 난다 (y %.1f)" % sleigh.global_position.y)
	truthy(s.elves[0].visible and s.elves[0].global_position.distance_to(sleigh.global_position) < 4.0, "요정이 썰매에 탔다")
	truthy((s.rd_views["a"] as Node3D).visible, "루돌프가 끈다")
	var elapsed0: float = s.elapsed
	s._process(1.0 / 60.0)
	eq(s.elapsed, elapsed0, "프롤로그 동안 0장은 멈춤")
	while p.t < 23.0:
		p.step(1.0 / 30.0)
	truthy(p.laid_down, "까만 화면 뒤 요정들이 눈밭에")
	truthy(not (s.rd_views["a"] as Node3D).visible or (s.rd_views["a"] as Node3D).global_position.y < 0.5, "루돌프는 땅에")
	p.skip()
	truthy(not p.running, "건너뛰면 끝")
	truthy(s.camera.current, "놀이 사진기로")
	truthy(sleigh.transform.is_equal_approx(sleigh0), "썰매는 놀이 자리")
	var ps: Array = s.sort["sewing"]["players"]
	near(s.elves[0].position.x, float(ps[0]["x"]), "요정 놀이 시작 자리 x")
	near(s.elves[0].position.z, float(ps[0]["z"]), "요정 놀이 시작 자리 z")
	eq(s.env.fog_enabled, false, "안개 끔")
	s._process(1.0 / 60.0)
	truthy(s.elapsed > elapsed0, "0장이 이어진다")
	s.free()


## 꾹 누르는 동안 게이지가 다시 찰 때마다 손 동작도 다시 한다(두 번째부터 멀뚱히 서 있지 않는다)
func test_hold_motion_repeats() -> void:
	var s: Node3D = _scene()
	_tick(s, 5)
	var dig: Dictionary = s.D0["DIG"]
	_place(s, "p0", float(dig["x"]) - 1.2, float(dig["z"]))
	_tick(s, 2)
	s.keys[0].keydown("KeyE")
	var sec: int = int(float(s.D0["HOLD"]["sec"]) * 60.0)
	_tick(s, sec + int(sec * 0.45))
	eq(s.sort["dig"], float(dig["need"]) - 1.0, "한 번 팠다")
	var e: LittleElfView = s.elves[0]
	eq(e._proc, "HandDig", "두 번째 게이지 동안에도 파는 동작")
	truthy(e._proc_t > 0.2 and e._proc_t < 0.7, "동작 가운데쯤 %.2f" % e._proc_t)
	s.keys[0].keyup("KeyE")
	_tick(s, 5)
	eq(e._proc, "", "떼면 거둔다")
	s.free()


## 루돌프: 꾹 눌러 이어지면 손을 떼도 따라오고, 멀어지면 끊어진다
func test_rudolph_follows_without_holding() -> void:
	var s: Node3D = _scene()
	_tick(s, 5)
	var l: Dictionary = s.RD["RUDOLPH_LOST"]["a"]
	_place(s, "p0", float(l["x"]) + 1.2, float(l["z"]))
	_tick(s, 2)
	s.keys[0].keydown("KeyE")
	_tick(s, 70)
	s.keys[0].keyup("KeyE")
	_tick(s, 60)
	eq(s.sort["rudolphs"][0]["mode"], "follow", "손을 떼도 이어져 있다")
	_place(s, "p0", float(l["x"]) + 8.0, float(l["z"]))
	_tick(s, 2)
	eq(s.sort["rudolphs"][0]["mode"], "lost", "멀어지면 끊어진다")
	s.free()


## 눈뭉치: 꾹 눌러 퍼서 뭉치고 → 꾹 누르면 팔을 젖히고 → 떼면 뿌리는 팔에서 눈뭉치가 떠난다
func test_snowball_scoop_and_pitch() -> void:
	var s: Node3D = _scene()
	_tick(s, 5)
	var src: Dictionary = s.D0["SNOW_SOURCES"][1]
	_place(s, "p0", float(src["x"]) + float(src["r"]) + 0.6, float(src["z"]))
	_tick(s, 2)
	var e: LittleElfView = s.elves[0]
	s.keys[0].keydown("KeyE")
	_tick(s, 20)
	eq(e._proc, "Scoop", "쪼그려 눈을 푼다")
	_tick(s, 25)
	s.keys[0].keyup("KeyE")
	eq(e._proc, "Pack", "두 손으로 뭉친다")
	truthy(s.hand_balls[0].visible, "손에 눈뭉치")
	_tick(s, 70)
	s.keys[0].keydown("KeyE")
	_tick(s, 30)
	eq(e._proc, "WindUp", "팔을 젖힌다")
	s.keys[0].keyup("KeyE")
	_tick(s, 2)
	eq(e._proc, "Pitch", "던진다")
	truthy(s.hand_balls[0].visible and s.fx.flies.is_empty(), "팔이 나올 때까지 손에 있다")
	_tick(s, 12)
	truthy(not s.hand_balls[0].visible and s.fx.flies.size() == 1, "손을 떠나 날아간다")
	s.free()
