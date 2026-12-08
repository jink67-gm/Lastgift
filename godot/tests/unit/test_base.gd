# 웹판 screenSpace·movement·framing 시험 + 정답 기록(base.json) 대조.
extends TestCase

const BIG: Dictionary = {"minX": -100.0, "maxX": 100.0, "minZ": -100.0, "maxZ": 100.0}
const YAW: float = PI / 4.0


func test_screen_to_ground_examples() -> void:
	close_deep(ScreenSpace.screen_to_ground({"x": 0.0, "y": 0.0}, 0.0), XZ.of(0.0, 0.0), "멈춤")
	close_deep(ScreenSpace.screen_to_ground({"x": 0.0, "y": 1.0}, 0.0), XZ.of(0.0, -1.0), "위", 1e-6)
	close_deep(ScreenSpace.screen_to_ground({"x": 1.0, "y": 0.0}, 0.0), XZ.of(1.0, 0.0), "오른쪽", 1e-6)
	close_deep(ScreenSpace.screen_to_ground({"x": 0.0, "y": 1.0}, YAW), XZ.of(-sin(YAW), -cos(YAW)), "45°", 1e-6)
	var d: Dictionary = ScreenSpace.screen_to_ground({"x": 1.0, "y": 1.0}, YAW)
	near(XZ.hypot(d["x"], d["z"]), 1.0, "대각선", 6)
	var h: Dictionary = ScreenSpace.screen_to_ground({"x": 0.5, "y": 0.0}, 1.1)
	near(XZ.hypot(h["x"], h["z"]), 0.5, "반 속도", 6)


func test_move_circle_examples() -> void:
	var wall: Dictionary = Collision.box(0.0, 0.0, 1.0, 3.0)
	var p: Dictionary = Collision.move_circle(XZ.of(-3.0, 0.0), XZ.of(5.0, 0.0), 0.35, [wall], BIG)
	near(p["x"], -1.35, "벽 앞", 3)
	eq(Collision.overlaps(p, 0.349, wall), false, "겹치지 않음")
	var q: Dictionary = Collision.move_circle(XZ.of(-1.4, 0.0), XZ.of(1.0, 1.0), 0.35, [wall], BIG)
	near(q["x"], -1.35, "미끄러짐 x", 3)
	near(q["z"], 1.0, "미끄러짐 z", 3)
	var pole: Dictionary = Collision.circle(0.0, 0.0, 0.1)
	var r: Dictionary = Collision.move_circle(XZ.of(-2.0, 0.0), XZ.of(4.0, 0.0), 0.35, [pole], BIG)
	truthy(float(r["x"]) < 0.0, "얇은 기둥")
	var b: Dictionary = {"minX": -5.0, "maxX": 5.0, "minZ": -5.0, "maxZ": 5.0}
	close_deep(Collision.move_circle(XZ.of(0.0, 0.0), XZ.of(20.0, -20.0), 0.35, [], b), XZ.of(4.65, -4.65), "경계")


func test_step_player_examples() -> void:
	var world: Dictionary = {"colliders": [], "bounds": BIG, "cameraYaw": 0.0}
	var p: Dictionary = {"x": 0.0, "z": 0.0, "facing": 0.0, "moving": false}
	for i: int in 60:
		p = Player.step_player(p, {"x": 1.0, "y": 0.0}, 1.0 / 60.0, world)
	near(p["x"], Player.ELF_SPEED, "1초", 5)
	eq(p["moving"], true)
	var s: Dictionary = Player.step_player({"x": 0.0, "z": 0.0, "facing": 0.0, "moving": false}, {"x": 1.0, "y": 0.0}, 1.0 / 60.0, world)
	var f: float = s["facing"]
	s = Player.step_player(s, {"x": 0.0, "y": 0.0}, 1.0 / 60.0, world)
	eq(s["moving"], false)
	eq(s["facing"], f)


func test_plaza_spawn_clear() -> void:
	var cols: Array = GameData.get_value("data_plaza", "PLAZA_COLLIDERS")
	var spawn: Dictionary = GameData.get_value("data_plaza", "ELF_SPAWN")
	for c: Dictionary in cols:
		eq(Collision.overlaps(spawn, Player.ELF_RADIUS, c), false, "시작 위치")


func test_framing_examples() -> void:
	var fr: Dictionary = Framing.FRAMING
	var pitch: float = atan(1.0 / sqrt(2.0))
	var f: Dictionary = Framing.frame_for([XZ.of(0.0, 0.0), XZ.of(1.0, 0.0)], {}, 16.0 / 9.0, YAW, pitch)
	near(f["viewH"], fr["baseH"], "가까이")
	var g: Dictionary = Framing.frame_for([XZ.of(-18.0, 12.0), XZ.of(18.0, -12.0)], {}, 16.0 / 9.0, YAW, pitch)
	near(g["viewH"], fr["maxH"], "상한")
	near(Framing.frame_for([XZ.of(0.0, 0.0)], XZ.of(20.0, 0.0), 16.0 / 9.0, YAW, pitch)["x"], fr["leadMax"], "앞세움 최대")
	near(Framing.frame_for([XZ.of(0.0, 0.0)], XZ.of(4.0, 0.0), 16.0 / 9.0, YAW, pitch)["x"], 4.0 * float(fr["lead"]), "앞세움")
	close_deep(Framing.dead_zone(XZ.of(0.0, 0.0), XZ.of(0.5, 0.0)), XZ.of(0.0, 0.0), "여유 안")
	near(Framing.dead_zone(XZ.of(0.0, 0.0), XZ.of(3.0, 0.0))["x"], 3.0 - float(fr["dead"]), "여유 밖")


# ── 정답 기록 대조 ──


func test_parity_screen() -> void:
	for c: Dictionary in fixture("base")["screen"]:
		var s: Dictionary = c["s"]
		var g: Dictionary = ScreenSpace.screen_to_ground({"x": s["x"], "y": s["y"]}, c["yaw"])
		if not close_deep(g, c["g"], "g"):
			return
		if not close_deep(ScreenSpace.ground_to_screen(g, c["yaw"]), c["back"], "back"):
			return


func test_parity_move_circle() -> void:
	for c: Dictionary in fixture("base")["move"]:
		var out: Dictionary = Collision.move_circle(c["from"], c["delta"], c["radius"], c["colliders"], c["bounds"])
		if not close_deep(out, c["out"], "move"):
			return
		var hits: Array = []
		for col: Dictionary in c["colliders"]:
			hits.append(Collision.overlaps(c["from"], c["radius"], col))
		if not close_deep(hits, c["hit"], "overlaps"):
			return


func test_parity_obb() -> void:
	for c: Dictionary in fixture("base")["obb"]:
		var hits: Array = []
		for col: Dictionary in c["others"]:
			hits.append(Collision.obb_overlaps(c["o"], col))
		if not close_deep(hits, c["hits"], "obbOverlaps"):
			return
		if not close_deep(Collision.obb_corners(c["o"]), c["corners"], "obbCorners"):
			return


func test_parity_walk_plaza_30s() -> void:
	var world: Dictionary = {
		"colliders": GameData.get_value("data_plaza", "PLAZA_COLLIDERS"),
		"bounds": GameData.get_value("data_plaza", "PLAZA_BOUNDS"),
		"cameraYaw": YAW,
	}
	var sp: Dictionary = GameData.get_value("data_plaza", "ELF_SPAWN")
	var a: Dictionary = {"x": sp["x"], "z": sp["z"], "facing": 0.0, "moving": false}
	var b: Dictionary = {"x": float(sp["x"]) - 1.5, "z": sp["z"], "facing": 0.0, "moving": false}
	var t: int = 0
	for c: Dictionary in fixture("base")["walk"]:
		a = Player.step_player(a, {"x": c["ia"]["x"], "y": c["ia"]["y"]}, 1.0 / 60.0, world)
		b = Player.step_player(b, {"x": c["ib"]["x"], "y": c["ib"]["y"]}, 1.0 / 60.0, world)
		if not close_deep(a, c["a"], "틱 %d 1P" % t) or not close_deep(b, c["b"], "틱 %d 2P" % t):
			return
		t += 1


func test_parity_framing() -> void:
	for c: Dictionary in fixture("base")["frame"]:
		var goal: Dictionary = c["goal"] if c["goal"] != null else {}
		var out: Dictionary = Framing.frame_for(c["players"], goal, c["aspect"], c["yaw"], c["pitch"])
		if not close_deep(out, c["out"], "frameFor"):
			return
		if not close_deep(Framing.dead_zone(c["cur"], c["want"]), c["dz"], "deadZone"):
			return
