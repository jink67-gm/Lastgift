# 키 상태 → Intent(웹판 src/input/keyboard.ts KeyState를 그대로 옮김).
# 키는 웹판 event.code와 같은 이름(KeyW, ArrowUp, ShiftLeft …)으로 다룬다. Godot에서는
# physical_keycode(물리 키 자리) + location(왼쪽/오른쪽)으로 이 이름을 만든다 → 한글 입력 상태여도 같은 키.
# 배치는 project.godot InputMap(<seat>_up/down/left/right/action/crouch/throw)이 원본이다.
class_name KeyState
extends RefCounted

const SEATS: PackedStringArray = ["all", "p1", "p2"]

## 물리 키 → 웹 event.code 이름
const CODE_OF_KEY: Dictionary[int, String] = {
	KEY_W: "KeyW",
	KEY_A: "KeyA",
	KEY_S: "KeyS",
	KEY_D: "KeyD",
	KEY_E: "KeyE",
	KEY_C: "KeyC",
	KEY_F: "KeyF",
	KEY_Q: "KeyQ",
	KEY_SPACE: "Space",
	KEY_UP: "ArrowUp",
	KEY_DOWN: "ArrowDown",
	KEY_LEFT: "ArrowLeft",
	KEY_RIGHT: "ArrowRight",
	KEY_ENTER: "Enter",
	KEY_KP_ENTER: "NumpadEnter",
	KEY_PERIOD: "Period",
	KEY_SLASH: "Slash",
	KEY_KP_ADD: "NumpadAdd",
	KEY_ESCAPE: "Escape",
}

## 2P 배치인가(관리자 모드에서 터치를 2P로 돌린 입력을 합칠 자리. 터치는 8단계에서 붙인다)
var is_p2: bool = false

var _pressed: Dictionary[String, bool] = {}
var _action_down: bool = false
var _action_up: bool = false
var _keys: Dictionary[String, bool] = {}
var _up: PackedStringArray
var _down: PackedStringArray
var _left: PackedStringArray
var _right: PackedStringArray
var _action: PackedStringArray
var _crouch: PackedStringArray


## map: { up, down, left, right, action, crouch? } 각 값은 code 이름 배열
func _init(map: Dictionary = {}) -> void:
	if map.is_empty():
		map = keymap("all")
	_up = PackedStringArray(map.get("up", []))
	_down = PackedStringArray(map.get("down", []))
	_left = PackedStringArray(map.get("left", []))
	_right = PackedStringArray(map.get("right", []))
	_action = PackedStringArray(map.get("action", []))
	_crouch = PackedStringArray(map.get("crouch", []))
	is_p2 = map.get("seat", "") == "p2"
	for list: PackedStringArray in [_up, _down, _left, _right, _action, _crouch]:
		for c: String in list:
			_keys[c] = true


## InputEventKey → 웹 code 이름. 모르는 키는 ""
static func code_of(ev: InputEventKey) -> String:
	var k: int = ev.physical_keycode
	if k == KEY_SHIFT:
		return "ShiftRight" if ev.location == KEY_LOCATION_RIGHT else "ShiftLeft"
	return CODE_OF_KEY.get(k, "")


## InputMap 동작 하나에 묶인 키들의 code 이름
static func codes_of_action(action: StringName) -> PackedStringArray:
	var out: PackedStringArray = []
	if not InputMap.has_action(action):
		return out
	for ev: InputEvent in InputMap.action_get_events(action):
		var k: InputEventKey = ev as InputEventKey
		if k == null:
			continue
		var c: String = code_of(k)
		if c != "" and not out.has(c):
			out.append(c)
	return out


## 자리("all" | "p1" | "p2")의 배치. 웹판 KEYMAP_ALL / KEYMAP_P1 / KEYMAP_P2
static func keymap(seat: String) -> Dictionary:
	return {
		"seat": seat,
		"up": codes_of_action(seat + "_up"),
		"down": codes_of_action(seat + "_down"),
		"left": codes_of_action(seat + "_left"),
		"right": codes_of_action(seat + "_right"),
		"action": codes_of_action(seat + "_action"),
		"crouch": codes_of_action(seat + "_crouch"),
	}


## 1장 던지기 키만 쓰는 배치(웹판 chapter1.ts throwKey: 1P F, 2P / · Numpad+)
static func throw_map(seat: String) -> Dictionary:
	return {"seat": seat + "_throw", "action": codes_of_action(seat + "_throw")}


func handles(code: String) -> bool:
	return _keys.has(code)


func keydown(code: String, repeat: bool = false) -> void:
	if not _keys.has(code):
		return
	# 길게 누를 때 반복해서 오는 keydown은 새 입력으로 치지 않는다.
	if repeat or _pressed.has(code):
		return
	_pressed[code] = true
	if _action.has(code):
		_action_down = true


func keyup(code: String) -> void:
	if not _pressed.erase(code):
		return
	if _action.has(code):
		_action_up = true


## 창 전환 등으로 keyup을 못 받을 때 눌린 키가 남지 않게 모두 해제한다.
func clear() -> void:
	var had_action: bool = false
	for c: String in _pressed:
		if _action.has(c):
			had_action = true
	_pressed.clear()
	_action_down = false
	if had_action:
		_action_up = true


func _any(list: PackedStringArray) -> bool:
	for c: String in list:
		if _pressed.has(c):
			return true
	return false


## 현재 의도를 읽는다. down/up 신호는 한 번 읽으면 사라진다.
func sample() -> Intent:
	var x: float = (1.0 if _any(_right) else 0.0) - (1.0 if _any(_left) else 0.0)
	var y: float = (1.0 if _any(_up) else 0.0) - (1.0 if _any(_down) else 0.0)
	var n: float = sqrt(x * x + y * y)
	var it: Intent = Intent.new()
	it.move = Vector2(x / n, y / n) if n > 0.0 else Vector2.ZERO
	it.action_down = _action_down
	it.action_held = _any(_action)
	it.action_up = _action_up
	it.crouch = _any(_crouch)
	_action_down = false
	_action_up = false
	return it
