# 웹판 tests/unit/keyboard.test.ts를 그대로 옮김 + InputMap 배치가 웹판 KEYMAP_*과 같은지.
extends TestCase


func _act(it: Intent) -> Array[bool]:
	return [it.action_down, it.action_held, it.action_up]


func test_wasd_and_arrows_same_direction() -> void:
	var pairs: Array = [
		["KeyW", "ArrowUp", Vector2(0, 1)],
		["KeyS", "ArrowDown", Vector2(0, -1)],
		["KeyA", "ArrowLeft", Vector2(-1, 0)],
		["KeyD", "ArrowRight", Vector2(1, 0)],
	]
	for p: Array in pairs:
		for code: String in [p[0], p[1]]:
			var k: KeyState = KeyState.new()
			k.keydown(code)
			eq(k.sample().move, p[2], code)


func test_opposite_keys_cancel() -> void:
	var k: KeyState = KeyState.new()
	k.keydown("KeyA")
	k.keydown("ArrowRight")
	eq(k.sample().move, Vector2.ZERO)


func test_diagonal_length_is_one() -> void:
	var k: KeyState = KeyState.new()
	k.keydown("KeyW")
	k.keydown("KeyD")
	near(k.sample().move.length(), 1.0)


func test_release_one_of_two_up_keys_keeps_moving() -> void:
	var k: KeyState = KeyState.new()
	k.keydown("KeyW")
	k.keydown("ArrowUp")
	k.keyup("KeyW")
	eq(k.sample().move, Vector2(0, 1))


func test_action_down_once_held_until_release() -> void:
	var k: KeyState = KeyState.new()
	k.keydown("KeyE")
	eq(_act(k.sample()), [true, true, false] as Array[bool], "첫 샘플")
	k.keydown("KeyE", true)
	k.keydown("KeyE")
	eq(_act(k.sample()), [false, true, false] as Array[bool], "반복 keydown")
	k.keyup("KeyE")
	eq(_act(k.sample()), [false, false, true] as Array[bool], "뗌")
	eq(_act(k.sample()), [false, false, false] as Array[bool], "그다음")


func test_clear_releases_everything() -> void:
	var k: KeyState = KeyState.new()
	k.keydown("KeyD")
	k.keydown("KeyE")
	k.sample()
	k.clear()
	var s: Intent = k.sample()
	eq(s.move, Vector2.ZERO)
	eq(s.action_held, false)
	eq(s.action_up, true)


func test_unused_keys_ignored() -> void:
	var k: KeyState = KeyState.new()
	k.keydown("KeyQ")
	k.keydown("Space")
	var s: Intent = k.sample()
	eq(s.move, Vector2.ZERO)
	eq(s.action_down, false)


# ── InputMap = 웹판 KEYMAP_ALL / P1 / P2 / 던지기 ──


func _same(seat: String, key: String, expected: Array) -> void:
	var got: PackedStringArray = KeyState.keymap(seat)[key]
	eq(got, PackedStringArray(expected), "%s.%s" % [seat, key])


func test_keymap_all_matches_web() -> void:
	_same("all", "up", ["KeyW", "ArrowUp"])
	_same("all", "down", ["KeyS", "ArrowDown"])
	_same("all", "left", ["KeyA", "ArrowLeft"])
	_same("all", "right", ["KeyD", "ArrowRight"])
	_same("all", "action", ["KeyE"])
	_same("all", "crouch", ["KeyC", "ShiftLeft", "ShiftRight"])


func test_keymap_p1_matches_web() -> void:
	_same("p1", "up", ["KeyW"])
	_same("p1", "down", ["KeyS"])
	_same("p1", "left", ["KeyA"])
	_same("p1", "right", ["KeyD"])
	_same("p1", "action", ["KeyE"])
	_same("p1", "crouch", ["KeyC", "ShiftLeft"])
	eq(KeyState.throw_map("p1")["action"], PackedStringArray(["KeyF"]), "p1 던지기")


func test_keymap_p2_matches_web() -> void:
	_same("p2", "up", ["ArrowUp"])
	_same("p2", "down", ["ArrowDown"])
	_same("p2", "left", ["ArrowLeft"])
	_same("p2", "right", ["ArrowRight"])
	_same("p2", "action", ["Enter", "NumpadEnter"])
	_same("p2", "crouch", ["ShiftRight", "Period"])
	eq(KeyState.throw_map("p2")["action"], PackedStringArray(["Slash", "NumpadAdd"]), "p2 던지기")


func test_one_keyboard_two_players_independent() -> void:
	var k1: KeyState = KeyState.new(KeyState.keymap("p1"))
	var k2: KeyState = KeyState.new(KeyState.keymap("p2"))
	for c: String in ["KeyD", "ArrowLeft", "Enter"]:
		k1.keydown(c)
		k2.keydown(c)
	var a: Intent = k1.sample()
	var b: Intent = k2.sample()
	eq(a.move, Vector2(1, 0), "1P")
	eq(a.action_down, false, "1P 행동")
	eq(b.move, Vector2(-1, 0), "2P")
	eq(b.action_down, true, "2P 행동")
