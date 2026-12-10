# 요정 머리 위 체력 막대(웹판 scene/chapter2 createStaminaBar의 Godot판, 2026-12-10 새로 그림).
# 웹판은 3D 판을 카메라 쪽으로 돌렸고, 여기서는 화면 위 2D로 그린다: 카메라가 멀어져도 같은 크기로 또렷하다.
#   - 체력: 50 넘으면 초록, 50 이하 노랑, 25 이하(또는 교대할 때)는 주황빨강으로 깜박인다.
#   - 꾹 누르기·눈뭉치 힘: 정한 색(tint)으로 채우고 깜박이지 않는다.
#   - 줄어든 체력은 흰 꼬리가 잠깐 남았다가 따라 줄어든다(얼마나 깎였는지 보인다).
class_name StaminaBar
extends Control

const W: float = 64.0
const H: float = 13.0
const GREEN: Color = Color("#5fd36a")
const YELLOW: Color = Color("#ffd84a")
const LOW: Color = Color("#ff6a3d")

var value: float = 100.0
var warn: bool = false
var tint: Variant = null
var _trail: float = 100.0
var _shown: float = 100.0


func _init() -> void:
	size = Vector2(W, H)
	pivot_offset = size / 2.0
	mouse_filter = Control.MOUSE_FILTER_IGNORE


## v 0~100. tint가 있으면 힘 모으기 막대
func set_bar(v: float, warn_on: bool, on: bool, tint_color: Variant = null) -> void:
	visible = on
	if tint != tint_color:
		_shown = v
		_trail = v
	value = clampf(v, 0.0, 100.0)
	warn = warn_on
	tint = tint_color
	queue_redraw()


## 화면 자리(막대 가운데)
func place(at: Vector2, frame: float) -> void:
	position = (at - size / 2.0).round()
	_shown += (value - _shown) * minf(1.0, frame * 18.0)
	if _trail < _shown or tint != null:
		_trail = _shown
	else:
		_trail = maxf(_shown, _trail - frame * 30.0)
	queue_redraw()


func _pill(r: Rect2, c: Color) -> void:
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = c
	sb.set_corner_radius_all(int(r.size.y / 2.0))
	sb.anti_aliasing = true
	draw_style_box(sb, r)


func _draw() -> void:
	var r: Rect2 = Rect2(Vector2.ZERO, size)
	_pill(r.grow(1.5), Color("#0e1420", 0.85))
	_pill(r, Color.WHITE)
	var inner: Rect2 = r.grow(-2.0)
	_pill(inner, Color("#1b2433"))
	var fill: Rect2 = inner.grow(-1.5)
	var full_w: float = fill.size.x
	var k: float = maxf(0.06, _shown / 100.0)
	var col: Color
	if tint != null:
		col = tint
	else:
		var low: bool = warn or value <= 25.0
		col = LOW if low else (YELLOW if value <= 50.0 else GREEN)
		if low:
			col.a = 0.65 + 0.35 * absf(sin(Time.get_ticks_msec() / 160.0))
		if _trail > _shown + 0.5:
			_pill(Rect2(fill.position, Vector2(maxf(fill.size.y, full_w * _trail / 100.0), fill.size.y)), Color(1, 1, 1, 0.7))
	_pill(Rect2(fill.position, Vector2(maxf(fill.size.y, full_w * k), fill.size.y)), col)
	# 윗면 빛(유리알처럼)
	draw_line(fill.position + Vector2(fill.size.y / 2.0, 2.0), fill.position + Vector2(maxf(fill.size.y / 2.0, full_w * k - fill.size.y / 2.0), 2.0), Color(1, 1, 1, 0.35), 1.5, true)
