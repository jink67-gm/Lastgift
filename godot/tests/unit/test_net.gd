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


## 인터넷 방(웹): 방 코드 규칙은 웹판과 같다
func test_online_room_code() -> void:
	eq(Net.normalize_code(" k7m-2q "), "K7M2Q", "소문자·빈칸·붙임표 정리")
	truthy(Net.is_room_code("K7M2Q"), "5자리")
	truthy(not Net.is_room_code("K7M2"), "4자리는 아니다")
	truthy(not Net.is_room_code("K0M2Q") and not Net.is_room_code("KIM2Q"), "0·I는 쓰지 않는다")
	truthy(not Net.can_online(), "PC 앱에서는 인터넷 방이 없다")


## 인터넷 방: 다리 사건 처리(방 코드, 잘못된 코드, 방장 쪽 실패)
func test_online_bridge_events() -> void:
	Net.leave()
	var failed: Array = []
	var f: Callable = func() -> void: failed.append(Net.fail_reason)
	Net.join_failed.connect(f)
	Net.join_online("ab")
	await Engine.get_main_loop().process_frame
	eq(failed, ["badCode"], "짧은 코드는 바로 실패")
	eq(Net.role, "local", "그대로 한 기기")
	Net.join_failed.disconnect(f)
	# 방장 흉내: 다리가 방 코드를 돌려주면 room_ready
	Net.role = "host"
	Net.online = true
	var ready: Array = []
	var r: Callable = func() -> void: ready.append(Net.room_name)
	Net.room_ready.connect(r)
	Net._on_bridge({"t": "room", "code": "K7M2Q"})
	eq(ready, ["K7M2Q"], "방 코드")
	Net.room_ready.disconnect(r)
	# 모르는 사람이 보낸 신호는 버린다
	Net._other = "guestA"
	Net._on_signal({"from": "someone", "kind": "answer", "link": "x", "data": ""})
	eq(Net._pc, null, "다른 사람 신호 무시")
	Net._on_bridge({"t": "error", "code": "unavailable"})
	eq(Net.role, "host", "방 코드가 나온 뒤의 오류로는 방을 닫지 않는다")
	Net.leave()
	eq(Net.room_name, "", "나가면 방 코드도 비운다")
