# 조작 화면(웹판 src/ui/controls.ts): 키보드 행동 안내와 터치 조작(왼쪽 가상 스틱 · 오른쪽 손 단추 · 1장 앉기 단추).
# 기기 이름이 아니라 실제 입력으로 터치 모드를 켠다(손가락이 화면에 닿으면). 터치 노트북은 키보드와 섞어 쓴다.
# 터치는 1P 자리로 들어간다(각 장이 keys[0].sample()에 touch.sample()을 합친다). 관리자 모드에서 2P로 바꿀 수 있다(seat).
# 한 키보드 2인: 1P 안내(E) 옆에 2P 안내(Enter), 모자 색 점으로 누구 것인지.
class_name ControlsView
extends Control

const PANEL: Color = Color(27 / 255.0, 36 / 255.0, 51 / 255.0, 0.72)
const YELLOW: Color = Color("#ffd84a")
const ACTION_R: float = 48.0
const CROUCH_R: float = 36.0

## 터치가 움직이는 요정(0 = 1P, 1 = 2P). 관리자 판이 바꾼다
static var seat: int = 0

var touch: TouchState = TouchState.new()
var touch_mode: bool = false
var _crouch_enabled: bool = false
var _hint1: HBoxContainer
var _hint2: HBoxContainer
var _crouch_hint: HBoxContainer
var _icon1: String = "none"
var _icon2: String = ""
var _duo: bool = false
var _font: SystemFont
var _crouch_show: bool = false
static var _crouch_cache: Texture2D = null


func _init() -> void:
	name = "Controls"
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = SystemFont.new()
	_font.font_names = PackedStringArray(["Malgun Gothic", "Apple SD Gothic Neo", "sans-serif"])
	_font.font_weight = 700
	_hint1 = _hint("E")
	_hint2 = _hint("Enter")
	_crouch_hint = _hint("C")
	(_crouch_hint.get_node("Pic") as TextureRect).texture = _crouch_tex()
	(_crouch_hint.get_node("Who") as Control).visible = false
	for h: HBoxContainer in [_hint1, _hint2, _crouch_hint]:
		_bg(h).visible = false


func _ready() -> void:
	get_viewport().size_changed.connect(touch.clear)
	get_window().focus_exited.connect(touch.clear)


## 안내 한 칸: [색 점] [키] [그림]
func _hint(key: String) -> HBoxContainer:
	var box: HBoxContainer = HBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	var bg: PanelContainer = PanelContainer.new()
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = PANEL
	sb.set_corner_radius_all(14)
	sb.content_margin_left = 8
	sb.content_margin_right = 12
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	bg.add_theme_stylebox_override("panel", sb)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)
	bg.add_child(box)
	var who: Panel = Panel.new()
	who.name = "Who"
	who.custom_minimum_size = Vector2(14, 14)
	who.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var wsb: StyleBoxFlat = StyleBoxFlat.new()
	wsb.set_corner_radius_all(7)
	wsb.border_color = Color.WHITE
	wsb.set_border_width_all(2)
	who.add_theme_stylebox_override("panel", wsb)
	who.visible = false
	box.add_child(who)
	var k: Label = Label.new()
	k.name = "Key"
	k.text = key
	k.custom_minimum_size = Vector2(36, 36)
	k.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	k.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	k.add_theme_font_override("font", _font)
	k.add_theme_font_size_override("font_size", 19)
	k.add_theme_color_override("font_color", Color("#1b2433"))
	var ksb: StyleBoxFlat = StyleBoxFlat.new()
	ksb.bg_color = Color.WHITE
	ksb.set_corner_radius_all(8)
	ksb.shadow_color = Color("#9aa6bb")
	ksb.shadow_offset = Vector2(0, 3)
	ksb.shadow_size = 0
	ksb.content_margin_left = 7
	ksb.content_margin_right = 7
	k.add_theme_stylebox_override("normal", ksb)
	box.add_child(k)
	var pic: TextureRect = TextureRect.new()
	pic.name = "Pic"
	pic.custom_minimum_size = Vector2(44, 44)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	box.add_child(pic)
	return box


## 앉기 그림(웹판 controls.ts의 앉기 단추 SVG)
static func _crouch_tex() -> Texture2D:
	if _crouch_cache != null:
		return _crouch_cache
	var svg: String = '<svg viewBox="0 0 64 64"><circle cx="32" cy="20" r="9" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M20 52l6-14 12 2 6 12M26 38l4-9h8l4 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 56h48" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/></svg>'
	var img: Image = Image.new()
	img.load_svg_from_string(svg, 1.0)
	_crouch_cache = ImageTexture.create_from_image(img)
	return _crouch_cache


static func _set_hint(h: HBoxContainer, icon: String, key: String) -> void:
	var k: Label = h.get_node("Key")
	if k.text != key:
		k.text = key
	(h.get_node("Pic") as TextureRect).texture = ActionIcons.texture(icon, 88)


func _bg(h: HBoxContainer) -> PanelContainer:
	return h.get_parent() as PanelContainer


# ───────────── 각 장이 화면마다 부른다 ─────────────

## 1P 안내(그림 'none'이면 숨긴다)
func update(icon: String, key: String = "E") -> void:
	if icon != _icon1 or (_hint1.get_node("Key") as Label).text != key:
		_set_hint(_hint1, icon, key)
	_icon1 = icon
	queue_redraw()


## 한 키보드 2인: 2P 안내. colors = [1P 모자 색, 2P 모자 색]
func update2(icon: String, key: String, colors: Array) -> void:
	_duo = true
	for a: Array in [[_hint1, colors[0]], [_hint2, colors[1]]]:
		var who: Panel = (a[0] as HBoxContainer).get_node("Who")
		who.visible = true
		(who.get_theme_stylebox("panel") as StyleBoxFlat).bg_color = Color(a[1])
	if icon != _icon2 or (_hint2.get_node("Key") as Label).text != key:
		_set_hint(_hint2, icon, key)
	_icon2 = icon


## 한 키보드 2인 안내 한 번에: i = 0(1P, E) · 1(2P, Enter). key 비우면 기본 키
func hint(i: int, icon: String, key: String = "") -> void:
	if i == 0:
		update(icon, key if key != "" else "E")
	else:
		var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
		update2(icon, key if key != "" else "Enter", [looks[0]["hat"], looks[1]["hat"]])


## 터치 자리(보통 1P) 입력에 터치를 합친다
func with_touch(i: int, it: Intent) -> Intent:
	return Intent.merge([it, touch.sample()]) if i == seat else it


## 둘 다 숨긴다(연출 중)
func hide_hints() -> void:
	update("none")
	if _duo:
		_icon2 = "none"


## 앉기 단추를 쓰는 장(1장)에서 켠다
func enable_crouch(on: bool) -> void:
	_crouch_enabled = on
	if not on:
		touch.crouch_on = false


## 키보드 앉기 안내(C + 앉기 그림): show 보이기, on 지금 앉아 있음
func crouch_hint(show: bool, on: bool, key: String = "C") -> void:
	var k: Label = _crouch_hint.get_node("Key")
	if k.text != key:
		k.text = key
	_crouch_show = show
	var sb: StyleBoxFlat = _bg(_crouch_hint).get_theme_stylebox("panel")
	sb.bg_color = Color(60 / 255.0, 140 / 255.0, 90 / 255.0, 0.85) if on else PANEL


func _process(_delta: float) -> void:
	var v: Vector2 = size
	var show1: bool = _icon1 != "none" and not touch_mode
	var show2: bool = _duo and _icon2 != "none" and not touch_mode
	for a: Array in [[_hint1, show1], [_hint2, show2], [_crouch_hint, _crouch_show and not touch_mode]]:
		_bg(a[0]).visible = a[1]
		(a[0] as HBoxContainer).visible = true
		_bg(a[0]).reset_size()
	var w1: float = _bg(_hint1).size.x
	var narrow: bool = v.x <= 820.0
	if _duo:
		_bg(_hint1).position = Vector2(v.x / 2.0 - w1 - 8.0, 12.0)
		_bg(_hint2).position = Vector2(v.x / 2.0 + 8.0, 64.0 if narrow else 12.0)
	else:
		_bg(_hint1).position = Vector2((v.x - w1) / 2.0, 12.0)
	_bg(_crouch_hint).position = Vector2((v.x - _bg(_crouch_hint).size.x) / 2.0, 124.0 if narrow else 76.0)
	queue_redraw()


# ───────────── 터치 ─────────────

func _stick_idle() -> Vector2:
	return Vector2(maxf(24.0 + TouchState.STICK_RADIUS, size.x * 0.14), size.y - 28.0 - TouchState.STICK_RADIUS - 24.0)


func action_center() -> Vector2:
	return Vector2(size.x - 24.0 - ACTION_R, size.y - 28.0 - ACTION_R)


func crouch_center() -> Vector2:
	return Vector2(size.x - 132.0 - CROUCH_R, size.y - 24.0 - CROUCH_R)


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree():
		return
	if event is InputEventScreenTouch:
		var e: InputEventScreenTouch = make_input_local(event) as InputEventScreenTouch
		if e.pressed:
			touch_mode = true
			if e.position.distance_to(action_center()) <= ACTION_R + 8.0:
				touch.action_start(e.index)
			elif _crouch_enabled and e.position.distance_to(crouch_center()) <= CROUCH_R + 8.0:
				touch.crouch_on = not touch.crouch_on
			elif e.position.x < size.x * 0.5 and e.position.y > 72.0:
				touch.stick_start(e.index, e.position)
			else:
				return
			get_viewport().set_input_as_handled()
		else:
			touch.end(e.index)
	elif event is InputEventScreenDrag:
		var d: InputEventScreenDrag = make_input_local(event) as InputEventScreenDrag
		touch.move(d.index, d.position)


func _draw() -> void:
	if not touch_mode:
		return
	# 스틱: 받침(손가락이 닿은 자리, 쉬면 왼쪽 아래)과 손잡이
	var sv: Dictionary = touch.stick_view()
	var o: Vector2 = sv["o"] if not sv.is_empty() else _stick_idle()
	draw_circle(o, TouchState.STICK_RADIUS, Color(27 / 255.0, 36 / 255.0, 51 / 255.0, 0.18))
	draw_arc(o, TouchState.STICK_RADIUS - 1.5, 0, TAU, 48, Color(1, 1, 1, 0.75), 3.0, true)
	if not sv.is_empty():
		draw_circle(sv["knob"], 28.0, Color(1, 1, 1, 0.92))
		draw_arc(sv["knob"], 26.5, 0, TAU, 32, Color("#1b2433"), 3.0, true)
	# 손 단추: 지금 할 수 있는 행동 그림
	var c: Vector2 = action_center()
	var held: bool = touch.action_held()
	var r: float = ACTION_R * (0.94 if held else 1.0)
	draw_circle(c, r, Color(1, 216 / 255.0, 74 / 255.0, 0.85) if held else PANEL)
	draw_arc(c, r - 2.0, 0, TAU, 48, Color.WHITE, 4.0, true)
	var pic: float = (r - 14.0) * 2.0
	var btn_icon: String = _icon2 if seat == 1 and _icon2 != "" else _icon1
	draw_texture_rect(ActionIcons.texture(btn_icon, 128), Rect2(c - Vector2.ONE * pic / 2.0, Vector2.ONE * pic), false)
	if _crouch_enabled:
		var cc: Vector2 = crouch_center()
		draw_circle(cc, CROUCH_R, Color(80 / 255.0, 170 / 255.0, 110 / 255.0, 0.9) if touch.crouch_on else PANEL)
		draw_arc(cc, CROUCH_R - 2.0, 0, TAU, 40, Color.WHITE, 4.0, true)
		var cp: float = (CROUCH_R - 10.0) * 2.0
		draw_texture_rect(_crouch_tex(), Rect2(cc - Vector2.ONE * cp / 2.0, Vector2.ONE * cp), false)
