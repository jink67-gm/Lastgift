# 터치 → Intent(웹판 src/input/touch.ts). 손가락(index)마다 스틱과 행동 단추를 따로 따라가 두 손가락을 함께 쓴다.
# 손가락을 떼거나 화면이 바뀌면 그 입력만 놓는다. 좌표는 화면 px(아래가 +y).
class_name TouchState
extends RefCounted

const STICK_RADIUS: float = 56.0  # 이만큼 끌면 최고 속도
const STICK_DEADZONE: float = 0.15

var _stick: Dictionary = {}  # {id, o: Vector2, p: Vector2}
var _action_ids: Dictionary = {}
var _down: bool = false
var _up: bool = false
## 앉기 단추(누를 때마다 켜고 끈다)
var crouch_on: bool = false


## 스틱 쪽에 손가락이 닿았다. 이미 스틱을 쓰는 손가락이 있으면 무시
func stick_start(id: int, p: Vector2) -> bool:
	if not _stick.is_empty():
		return false
	_stick = {"id": id, "o": p, "p": p}
	return true


func move(id: int, p: Vector2) -> void:
	if not _stick.is_empty() and _stick["id"] == id:
		_stick["p"] = p


## 행동 단추에 손가락이 닿았다. 다른 손가락이 이미 누르고 있으면 새 입력이 아니다
func action_start(id: int) -> void:
	if _action_ids.is_empty():
		_down = true
	_action_ids[id] = true


func end(id: int) -> void:
	if not _stick.is_empty() and _stick["id"] == id:
		_stick = {}
	if _action_ids.erase(id) and _action_ids.is_empty():
		_up = true


func clear() -> void:
	_stick = {}
	if not _action_ids.is_empty():
		_up = true
	_action_ids.clear()
	_down = false


## 스틱 그리기용 {o, knob}. 안 쓰면 빈 사전
func stick_view() -> Dictionary:
	if _stick.is_empty():
		return {}
	var o: Vector2 = _stick["o"]
	return {"o": o, "knob": o + ((_stick["p"] as Vector2) - o).limit_length(STICK_RADIUS)}


func action_held() -> bool:
	return not _action_ids.is_empty()


func using_stick() -> bool:
	return not _stick.is_empty()


func sample() -> Intent:
	var it: Intent = Intent.new()
	if not _stick.is_empty():
		var d: Vector2 = ((_stick["p"] as Vector2) - (_stick["o"] as Vector2)) / STICK_RADIUS
		var l: float = d.length()
		if l > STICK_DEADZONE:
			var mag: float = minf(1.0, (l - STICK_DEADZONE) / (1.0 - STICK_DEADZONE))
			it.move = Vector2(d.x / l * mag, -d.y / l * mag)  # 화면 위로 끌면 +y
	it.action_down = _down
	it.action_held = not _action_ids.is_empty()
	it.action_up = _up
	it.crouch = crouch_on
	_down = false
	_up = false
	return it
