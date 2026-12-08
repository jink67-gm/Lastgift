# 키보드 이벤트를 붙여 둔 KeyState들에 나눠 준다(웹판 attachKeyboard).
# - 글 입력 칸에 포커스가 있으면 keydown을 무시한다.
# - 버튼에 포커스가 있을 때의 Enter·Space는 그 버튼이 쓴다.
# - 창이 포커스를 잃으면 눌린 키를 모두 뗀다(웹판 blur·visibilitychange).
# keyup은 언제나 전달한다(키가 눌린 채 남지 않게).
extends Node

var _states: Array[KeyState] = []


func attach(state: KeyState) -> void:
	if not _states.has(state):
		_states.append(state)


func detach(state: KeyState) -> void:
	_states.erase(state)


func _input(event: InputEvent) -> void:
	var ev: InputEventKey = event as InputEventKey
	if ev == null:
		return
	var code: String = KeyState.code_of(ev)
	if code == "":
		return
	if not ev.pressed:
		for s: KeyState in _states:
			s.keyup(code)
		return
	if _blocked_by_focus(code):
		return
	for s: KeyState in _states:
		s.keydown(code, ev.echo)


func _blocked_by_focus(code: String) -> bool:
	var vp: Viewport = get_viewport()
	if vp == null:
		return false
	var f: Control = vp.gui_get_focus_owner()
	if f == null:
		return false
	if f is LineEdit or f is TextEdit:
		return true
	return f is BaseButton and (code == "Enter" or code == "Space")


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT:
		for s: KeyState in _states:
			s.clear()
