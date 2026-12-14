# 관리자 모드(웹판 src/ui/admin.ts): 교사·개발자가 혼자 게임을 점검할 때. 학생 화면에는 보이지 않는다.
# 켜기: 시작 화면 「관리자」에 번호(ADMIN_PIN)를 넣거나, 실행할 때 `-- --admin`. 켜면 게임을 끌 때까지 유지된다.
# 왼쪽 위 「관리」 단추 → 판: 이야기 처음부터·이어서, 장 하나 열기(0~6장), 다음 장, 지금 장 바로 끝내기(끝 장면 보기),
#   연출 건너뛰기, 이 장 처음부터, 시작 화면, 끄기. 옆의 노란 「1P·2P」 단추: 터치(스틱·손 단추)가 움직일 요정.
# 판정·저장 규칙은 바꾸지 않고, 각 장의 시험용 창구(debug_win 등)를 부를 뿐이다.
class_name AdminPanel
extends CanvasLayer

## 2026-12-04 사용자 결정(웹판과 같다): 당장은 고정 번호. 학생이 우연히 켜지 않게 하는 정도의 잠금
const ADMIN_PIN: String = "5813"
const PURPLE: Color = Color("#7a3fc4")

static var on: bool = false

var boot: Node
var toggle: Button
var seat_btn: Button
var panel: PanelContainer
var now: Label
var acts: Dictionary = {}  # 이름 → Button(시험용)


static func enabled_by_args() -> bool:
	return OS.get_cmdline_user_args().has("--admin")


func _init(boot_: Node) -> void:
	boot = boot_
	layer = 60
	name = "Admin"
	if enabled_by_args():
		on = true


func _ready() -> void:
	toggle = _pill("관리", PURPLE, Color.WHITE)
	toggle.position = Vector2(12, 58)
	toggle.pressed.connect(func() -> void: panel.visible = not panel.visible)
	add_child(toggle)
	seat_btn = _pill("1P", Color("#ffd84a"), Color("#2a1f45"))
	seat_btn.position = Vector2(86, 58)
	seat_btn.pressed.connect(func() -> void: set_seat(1 - ControlsView.seat))
	add_child(seat_btn)
	_build_panel()
	panel.visible = false
	refresh()


func _pill(text: String, bg: Color, fg: Color) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 14)
	for c: String in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(c, fg)
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = Color.WHITE
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(999)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	sb.content_margin_top = 7
	sb.content_margin_bottom = 7
	for st: String in ["normal", "hover", "pressed"]:
		b.add_theme_stylebox_override(st, sb)
	return b


func _build_panel() -> void:
	panel = PanelContainer.new()
	panel.position = Vector2(12, 100)
	panel.custom_minimum_size.x = 360
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(24 / 255.0, 26 / 255.0, 40 / 255.0, 0.94)
	sb.set_corner_radius_all(14)
	sb.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", sb)
	add_child(panel)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	panel.add_child(col)
	col.add_child(_text("관리자 점검", 15, Color("#f4f1ff")))
	now = _text("", 13, Color("#ffd84a"))
	col.add_child(now)
	_head(col, "이야기 모드(0~6장 이어서)")
	_row(col, [["story_new", "처음부터", true, _story_new], ["story", "이어서", false, _story]])
	_head(col, "장 하나 열기(첫 연출 포함)")
	var chs: Array = []
	for n: int in 7:
		chs.append(["ch%d" % n, "%d장" % n, false, _open.bind(n)])
	_row(col, chs)
	_head(col, "터치로 움직일 요정(혼자 번갈아)")
	_row(col, [["seat0", "1P", false, set_seat.bind(0)], ["seat1", "2P", false, set_seat.bind(1)]])
	_head(col, "지금 장")
	_row(col, [["next", "다음 장", true, _next], ["win", "바로 끝내기", true, win], ["skip", "연출 건너뛰기", false, skip]])
	_row(col, [["restart", "이 장 처음부터", false, _restart], ["title", "시작 화면", false, _title]])
	col.add_child(_text("혼자 두 요정 움직이기: 1P = WASD + E, 2P = 방향키 + Enter", 12, Color("#d6d0ea")))
	_head(col, "끄기")
	_row(col, [["off", "관리자 모드 끄기", false, _off]])


func _text(t: String, size: int, c: Color) -> Label:
	var l: Label = Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 336
	return l


func _head(col: VBoxContainer, t: String) -> void:
	col.add_child(_text(t, 13, Color("#cdbdf5")))


func _row(col: VBoxContainer, items: Array) -> void:
	var row: HFlowContainer = HFlowContainer.new()
	row.add_theme_constant_override("h_separation", 6)
	row.add_theme_constant_override("v_separation", 6)
	col.add_child(row)
	for it: Array in items:
		var b: Button = Button.new()
		b.text = it[1]
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size.y = 34
		b.add_theme_font_size_override("font_size", 14)
		for c: String in ["font_color", "font_hover_color", "font_pressed_color", "font_disabled_color"]:
			b.add_theme_color_override(c, Color("#2a1f45"))
		var sb: StyleBoxFlat = StyleBoxFlat.new()
		sb.bg_color = Color("#ffd84a") if it[2] else Color("#ece6ff")
		sb.set_corner_radius_all(9)
		sb.content_margin_left = 11
		sb.content_margin_right = 11
		var sel: StyleBoxFlat = sb.duplicate()
		sel.bg_color = sb.bg_color.lightened(0.2)
		b.add_theme_stylebox_override("normal", sb)
		b.add_theme_stylebox_override("hover", sel)
		b.add_theme_stylebox_override("pressed", sel)
		var dis: StyleBoxFlat = sb.duplicate()
		dis.bg_color.a = 0.4
		b.add_theme_stylebox_override("disabled", dis)
		b.pressed.connect(it[3])
		row.add_child(b)
		acts[it[0]] = b


## 보이기·「지금」 글·쓸 수 있는 단추를 맞춘다(boot가 장을 바꿀 때마다 부른다)
func refresh() -> void:
	visible = on
	if not is_node_ready():
		return
	var i: int = boot.index
	now.text = "지금: 시작 화면" if i < 0 else "지금: %d장" % i
	acts["next"].disabled = i < 0 or i >= 6
	acts["next"].text = "다음 장(%d장)" % (i + 1) if i >= 0 and i < 6 else "다음 장"
	for k: String in ["win", "skip", "restart"]:
		acts[k].disabled = i < 0
	_show_seat()


func _show_seat() -> void:
	var s: int = ControlsView.seat
	seat_btn.text = "1P" if s == 0 else "2P"
	var sb: StyleBoxFlat = seat_btn.get_theme_stylebox("normal")
	sb.bg_color = Color("#ffd84a") if s == 0 else Color("#4aa3ff")
	for c: String in ["font_color", "font_hover_color", "font_pressed_color"]:
		seat_btn.add_theme_color_override(c, Color("#2a1f45") if s == 0 else Color.WHITE)
	for n: int in 2:
		(acts["seat%d" % n] as Button).modulate = Color(1, 1, 1) if n == s else Color(1, 1, 1, 0.55)


# ───────────── 할 일 ─────────────

func set_seat(s: int) -> void:
	ControlsView.seat = s
	_show_seat()


func _story_new() -> void:
	StorySave.clear()
	_go(0)


func _story() -> void:
	var sv: Variant = StorySave.load_save()
	_go(int(sv["chapterId"]) if sv != null else 0)


func _open(n: int) -> void:
	_go(n)


func _next() -> void:
	if boot.index >= 0 and boot.index < 6:
		_go(boot.index + 1)


func _restart() -> void:
	if boot.index >= 0:
		_go(boot.index)


func _title() -> void:
	panel.visible = false
	boot.show_title()


func _go(n: int) -> void:
	panel.visible = false
	boot.start(n)


## 지금 장 바로 끝내기(끝 장면 보기)
func win() -> void:
	panel.visible = false
	var c: Node = boot.current
	if c != null and c.has_method("debug_win"):
		c.debug_win()


## 화면에 떠 있는 「건너뛰기」(프롤로그·영상·연출)를 누른다
func skip() -> void:
	panel.visible = false
	if boot.current == null:
		return
	for b: Node in boot.current.find_children("*", "Button", true, false):
		var btn: Button = b as Button
		if btn.is_visible_in_tree() and btn.text.begins_with("건너뛰기"):
			btn.pressed.emit()
			return


func _off() -> void:
	on = false
	set_seat(0)
	panel.visible = false
	refresh()
