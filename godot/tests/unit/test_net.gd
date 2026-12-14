# 친구와 함께(같은 와이파이 2인, 자동 로드 Net): 입력 합치기·누른 횟수, 참가자 화면이 방장 상태·사건을 따른다.
# 실제 두 기기 연결은 README의 두 프로그램 시험으로 본다.
extends TestCase


func test_merge_and_remote_press() -> void:
	var a: Dictionary = {"move": {"x": 1.0, "y": 0.0}, "actionDown": false, "actionHeld": false}
	var b: Dictionary = {"move": {"x": 0.0, "y": 1.0}, "actionDown": true, "actionHeld": true, "crouch": true}
	var m: Dictionary = Net.merge_inputs([a, b])
	near(Vector2(m["move"]["x"], m["move"]["y"]).length(), 1.0, "합친 이동은 1을 넘지 않는다")
	truthy(m["actionDown"] and m["actionHeld"] and m["crouch"], "단추·앉기 합치기")
	Net.leave()
	Net.role = "host"
	Net.linked = true
	Net._rpc_input({"mx": 0.5, "my": 0.0, "held": true, "downs": 1, "crouch": false, "cancel": false})
	var r1: Dictionary = Net.remote_input()
	var r2: Dictionary = Net.remote_input()
	truthy(r1["actionDown"] and not r2["actionDown"], "한 번 누른 것은 한 번만")
	near(r1["move"]["x"], 0.5, "2P 이동")
	var src: Dictionary = {"p0": a, "p1": a}
	var out: Dictionary = Net.inputs(src)
	near(out["p1"]["move"]["x"], 0.5, "방장: 2P 자리를 친구 입력으로")
	near(out["p0"]["move"]["x"], 1.0, "1P는 그대로")
	Net.leave()


func test_guest_follows_host_state() -> void:
	Net.leave()
	var c: Node = (load("res://scenes/chapter2.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(c)
	c.sfx.muted = true
	if c.cinema != null:
		c.cinema.skip()
	var st: Dictionary = c.sewing.duplicate(true)
	st["players"][1]["x"] = float(st["players"][1]["x"]) + 3.0
	Net.role = "guest"
	Net.linked = true
	Net.set_page(2)
	var raw: PackedByteArray = var_to_bytes(st)
	Net._rpc_snap(2, 1, raw.size(), raw.compress(FileAccess.COMPRESSION_DEFLATE))
	c._process(0.05)
	near(float(c.sewing["players"][1]["x"]), float(st["players"][1]["x"]), "참가자: 방장 상태로 그린다")
	Net._rpc_events(2, [{"type": "delivered"}])
	c._process(0.05)
	truthy(c.events.any(func(e: Dictionary) -> bool: return e["type"] == "delivered"), "참가자: 방장 사건을 받는다")
	Net._rpc_snap(3, 2, raw.size(), raw.compress(FileAccess.COMPRESSION_DEFLATE))
	eq(Net.host_page, 3, "방장이 연 장")
	Net.leave()
	c.free()
