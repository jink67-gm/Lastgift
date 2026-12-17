# 왼쪽 위 퀘스트 창(2026-12-14 사용자 요청: 간단하게). 장 이름 + 할 일 최대 3줄(지난 일 ★ · 지금 할 일 ▶ · 다음 일).
# 장이 매 프레임 show(Quests.chN(상태))를 부른다. 한동안 안 부르면(영상·연출·끝 장면) 저절로 사라진다.
# 할 일을 마치면 그 줄이 금빛으로 한 번 반짝이고 다음 줄로 넘어간다.
class_name QuestView
extends Control

const GOLD: Color = Color("#ffd86b")
const W: float = 300.0
const STALE: float = 0.15

var _title: Label
var _rows: Array[Label] = []
var _box: PanelContainer
var _shown_at: float = -10.0
var _clock: float = 0.0
var _flash: float = 0.0
var _last_done: int = -1
var _key: String = ""


func _init() -> void:
	name = "Quest"
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_TOP_LEFT)
	_box = PanelContainer.new()
	_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(0.07, 0.09, 0.15, 0.74)
	sb.border_color = Color(1, 1, 1, 0.18)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 12
	sb.content_margin_right = 14
	sb.content_margin_top = 8
	sb.content_margin_bottom = 9
	_box.add_theme_stylebox_override("panel", sb)
	add_child(_box)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 3)
	_box.add_child(col)
	_title = _label(15, GOLD, 700)
	col.add_child(_title)
	for i: int in 3:
		var l: Label = _label(16, Color.WHITE, 400)
		col.add_child(l)
		_rows.append(l)
	modulate.a = 0.0
	visible = false


var _last: Dictionary = {}
var _last_flash: float = 0.0


func _label(size: int, c: Color, weight: int) -> Label:
	var l: Label = Label.new()
	l.add_theme_font_override("font", Fonts.ui(["Malgun Gothic", "Apple SD Gothic Neo", "sans-serif"], weight))
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.55))
	l.add_theme_constant_override("outline_size", 4)
	l.custom_minimum_size.x = W - 26.0
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


## 이번 프레임의 할 일. 빈 사전이면 숨긴다
func show_quest(q: Dictionary) -> void:
	if q.is_empty() or (q.get("steps", []) as Array).is_empty():
		return
	_shown_at = _clock
	# 달라진 것이 없으면 글자를 다시 짜지 않는다(매 프레임 부른다)
	if q == _last and _flash == _last_flash:
		return
	_last = q
	_last_flash = _flash
	var steps: Array = q["steps"]
	var w: Dictionary = Quests.window(steps)
	var done: int = steps.filter(func(s: Dictionary) -> bool: return s["done"]).size()
	var key: String = String(q["title"])
	if key != _key:
		_key = key
		_last_done = done
	elif done > _last_done:
		_flash = 1.0
		_last_done = done
	_title.text = "%s   %d/%d" % [q["title"], done, steps.size()]
	for i: int in 3:
		var row: Label = _rows[i]
		var k: int = int(w["from"]) + i
		row.visible = k < int(w["to"])
		if not row.visible:
			continue
		var s: Dictionary = steps[k]
		var mark: String = "★ " if s["done"] else ("▶ " if k == int(w["current"]) else "· ")
		row.text = mark + String(s["text"]) + ("  " + String(s["count"]) if s.has("count") else "")
		var c: Color = Color(1, 1, 1, 0.5) if s["done"] else (Color.WHITE if k == int(w["current"]) else Color(1, 1, 1, 0.72))
		if s["done"] and k == int(w["current"]) - 1 and _flash > 0.0:
			c = Color(1, 1, 1, 0.5).lerp(GOLD, _flash)
		row.add_theme_color_override("font_color", c)
		row.add_theme_font_size_override("font_size", 17 if k == int(w["current"]) and not s["done"] else 15)


func _process(delta: float) -> void:
	_clock += delta
	_flash = maxf(0.0, _flash - delta / 1.2)
	position = Vector2(12, 100 if AdminPanel.on else 12)
	var want: float = 1.0 if _clock - _shown_at < STALE else 0.0
	modulate.a = move_toward(modulate.a, want, delta * 4.0)
	visible = modulate.a > 0.01
