# 교대 표시(웹판 scene/chapter2 createSwapSign의 Godot판, 2026-12-10 새로 그림): 재봉틀 손잡이를 쥔 요정이 지쳤을 때
# 손잡이 위에 뜨는 둥근 판. 지친 손(빨간 장갑) ↔ 새 손(초록 장갑)과 도는 화살표, 아래 꼬리가 손잡이를 가리킨다.
# 웹판은 3D 스프라이트(캔버스 그림)였고, 여기서는 화면 위 2D로 그려 크기가 일정하고 또렷하다. 통통 튀며 눈길을 끈다.
class_name SwapSign
extends Control

const R: float = 26.0
const INK: Color = Color("#1b2433")


func _init() -> void:
	size = Vector2(R * 2.0 + 4.0, R * 2.0 + 14.0)
	pivot_offset = Vector2(size.x / 2.0, size.y)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


## 꼬리 끝이 at에 오게
func place(at: Vector2) -> void:
	var t: float = Time.get_ticks_msec() / 1000.0
	position = (at - Vector2(size.x / 2.0, size.y)).round() + Vector2(0, -absf(sin(t * 5.0)) * 5.0)
	scale = Vector2.ONE * (1.0 + sin(t * 10.0) * 0.03)


func _ellipse(c: Vector2, rx: float, ry: float, col: Color) -> void:
	var pts: PackedVector2Array = PackedVector2Array()
	for i: int in 24:
		var a: float = TAU * i / 24.0
		pts.append(c + Vector2(cos(a) * rx, sin(a) * ry))
	draw_colored_polygon(pts, col)
	pts.append(pts[0])
	draw_polyline(pts, INK, 1.5, true)


func _mitten(c: Vector2, body: Color, flip: bool) -> void:
	var s: float = -1.0 if flip else 1.0
	_ellipse(c + Vector2(0, -2), 7.0, 8.5, body)  # 손바닥
	_ellipse(c + Vector2(-6.5 * s, -1), 3.0, 4.2, body)  # 엄지
	draw_rect(Rect2(c + Vector2(-6.5, 5.0), Vector2(13.0, 4.5)), Color("#f7f7f7"))  # 소매 끝
	draw_rect(Rect2(c + Vector2(-6.5, 5.0), Vector2(13.0, 4.5)), INK, false, 1.5)


func _arrow(c: Vector2, r: float, a0: float, a1: float) -> void:
	var blue: Color = Color("#2f6fd0")
	draw_arc(c, r, a0, a1, 12, blue, 3.5, true)
	var tip: Vector2 = c + Vector2(cos(a1), sin(a1)) * r
	var dir: Vector2 = Vector2(-sin(a1), cos(a1))
	var side: Vector2 = Vector2(cos(a1), sin(a1))
	draw_colored_polygon(PackedVector2Array([tip + dir * 6.0, tip - side * 5.0, tip + side * 5.0]), blue)


func _draw() -> void:
	var c: Vector2 = Vector2(size.x / 2.0, R + 2.0)
	# 꼬리
	draw_colored_polygon(PackedVector2Array([c + Vector2(-7, R - 4), c + Vector2(7, R - 4), Vector2(c.x, size.y)]), INK)
	draw_circle(c, R + 1.5, INK, true, -1.0, true)
	draw_circle(c, R - 1.5, Color.WHITE, true, -1.0, true)
	draw_arc(c, R - 5.0, 0.0, TAU, 40, Color("#ffd84a"), 3.0, true)
	_mitten(c + Vector2(-9, 1), Color("#e0505a"), false)
	_mitten(c + Vector2(9, 1), Color("#3fae5a"), true)
	_arrow(c, R - 9.5, PI * 1.2, PI * 1.75)
	_arrow(c, R - 9.5, PI * 0.2, PI * 0.75)
