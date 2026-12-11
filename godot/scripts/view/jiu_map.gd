# 지우의 그림 지도(1장, 웹판 src/ui/mapView.ts): 공책 한 장에 크레파스로 그린 동네 길 그림. 글자 없이.
#   아래 돌 아치 → 골목 → 빨간 우체통 갈림길에서 왼쪽 → 끝에서 위로 → 큰 트리 모퉁이에서 오른쪽 → 나무 대문으로(빨간 화살표).
#   유나네: 낮은 담·나무 대문, 대문 왼쪽 물고기 우편함, 문 오른쪽 포인세티아 화분, 집 오른쪽 창가에 웃는 얼굴. 다른 집은 네모로만.
# 지도를 편 요정 쪽 아래 모서리에 펼쳐진다(1P 왼쪽, 2P 오른쪽). 테두리는 그 요정 모자 색.
class_name JiuMap
extends Control

const W: float = 400.0
const H: float = 500.0

var slot: int = 0
var frame_color: Color = Color.WHITE
var open: bool = false
var _k: float = 0.0


func _init(seat: int = 0) -> void:
	slot = seat
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size = Vector2(W, H)
	pivot_offset = Vector2(W / 2, H)
	visible = false


func set_open(on: bool, color: Color) -> void:
	open = on
	frame_color = color
	queue_redraw()


## 펴기·접기 움직임(웹판 0.28초 튀는 곡선)과 자리
func update(dt: float, view: Vector2) -> void:
	_k = move_toward(_k, 1.0 if open else 0.0, dt / 0.25)
	visible = _k > 0.01
	var e: float = 1.0 - pow(1.0 - _k, 3.0) * (1.0 - 1.6 * _k * (1.0 - _k))
	var w: float = minf(minf(view.y * 0.44 * 0.8, view.x * 0.46), 400.0)
	var s: float = w / W
	scale = Vector2.ONE * s * (0.2 + 0.8 * e)
	rotation = deg_to_rad(3.0 if slot % 2 else -3.0) * e
	modulate.a = clampf(_k * 1.5, 0.0, 1.0)
	var x: float = 12.0 if slot % 2 == 0 else view.x - 12.0 - W
	position = Vector2(x, view.y - 12.0 - H)


func _fx(t: float) -> float:
	return 40.0 + (t + 30.0) * 6.0


func _fy(s: float) -> float:
	return 478.0 - (s + 8.0) * 6.4


func _crayon(pts: Array, color: Color, width: float, seed_v: float = 1.0) -> void:
	var s: int = int(seed_v * 9973) % 2147483647
	for pass_i: int in 2:
		var line: PackedVector2Array = PackedVector2Array()
		for p: Vector2 in pts:
			s = (s * 16807) % 2147483647
			var jx: float = (s / 2147483647.0 - 0.5) * width * 0.5
			s = (s * 16807) % 2147483647
			var jy: float = (s / 2147483647.0 - 0.5) * width * 0.5
			line.append(p + Vector2(jx, jy))
		var c: Color = Color(color, 0.55 if pass_i else 0.9)
		draw_polyline(line, c, width * (0.7 if pass_i else 1.0), true)
		for p: Vector2 in line:
			draw_circle(p, width * (0.35 if pass_i else 0.5), c)


func _fill_poly(pts: PackedVector2Array, color: Color) -> void:
	draw_colored_polygon(pts, Color(color, 0.75))


func _lane(pts: Array) -> Array:
	var out: Array = []
	for p: Vector2 in pts:
		out.append(Vector2(_fx(p.y), _fy(p.x)))
	return out


func _draw() -> void:
	# 테두리(요정 모자 색) + 공책 종이
	draw_rect(Rect2(-5, -5, W + 10, H + 10), frame_color)
	draw_rect(Rect2(0, 0, W, H), Color("#fffdf3"))
	var y: float = 40.0
	while y < H:
		draw_line(Vector2(0, y), Vector2(W, y), Color(90 / 255.0, 140 / 255.0, 210 / 255.0, 0.25), 1.5)
		y += 26.0
	draw_line(Vector2(34, 0), Vector2(34, H), Color(220 / 255.0, 80 / 255.0, 80 / 255.0, 0.35), 1.5)
	var road: Color = Color("#d9bf98")
	_crayon(_lane([Vector2(-8, 0), Vector2(19, 0)]), road, 24, 2)
	_crayon(_lane([Vector2(8.6, -1), Vector2(8.6, -16)]), road, 24, 3)
	_crayon(_lane([Vector2(19, -25), Vector2(19, 22)]), road, 24, 4)
	_crayon(_lane([Vector2(19, -25), Vector2(38.2, -25)]), road, 24, 5)
	_crayon(_lane([Vector2(19, 22), Vector2(35, 22)]), road, 24, 6)
	_crayon(_lane([Vector2(38.2, -25), Vector2(38.2, 11)]), road, 24, 7)
	# 돌 아치
	_crayon([Vector2(_fx(-5), 486), Vector2(_fx(-5), _fy(-5.5)), Vector2(_fx(-3), _fy(-3.6)), Vector2(_fx(0), _fy(-2.8)), Vector2(_fx(3), _fy(-3.6)), Vector2(_fx(5), _fy(-5.5)), Vector2(_fx(5), 486)], Color("#8a7d6a"), 8, 3)
	# 다른 집들(네모 + 세모 지붕)
	for st: Vector2 in [Vector2(8.6, -24), Vector2(42.5, 22), Vector2(48, -18)]:
		var x: float = _fx(st.y)
		var yy: float = _fy(st.x)
		_crayon([Vector2(x - 26, yy + 18), Vector2(x - 26, yy - 10), Vector2(x, yy - 30), Vector2(x + 26, yy - 10), Vector2(x + 26, yy + 18), Vector2(x - 26, yy + 18)], Color("#9aa7c4"), 5, x + yy)
	# 갈림길 빨간 우체통
	var pbx: float = _fx(-4.8)
	var pby: float = _fy(22.5)
	draw_rect(Rect2(pbx - 8, pby - 2, 16, 22), Color("#d23a3a", 0.75))
	draw_circle(Vector2(pbx, pby - 2), 8, Color("#d23a3a", 0.75))
	_crayon([Vector2(pbx - 8, pby + 20), Vector2(pbx - 8, pby - 2), Vector2(pbx + 8, pby - 2), Vector2(pbx + 8, pby + 20)], Color("#8a1c1c"), 3, 21)
	# 모퉁이 큰 트리
	var tx0: float = _fx(-18.5)
	var ty0: float = _fy(30.5)
	for wy: Vector2 in [Vector2(22, 16), Vector2(17, 4), Vector2(12, -7)]:
		_fill_poly(PackedVector2Array([Vector2(tx0 - wy.x, ty0 + wy.y), Vector2(tx0, ty0 + wy.y - 18), Vector2(tx0 + wy.x, ty0 + wy.y)]), Color("#2f8a4a"))
	draw_circle(Vector2(tx0, ty0 - 27), 5, Color("#f2c230", 0.75))
	# 유나네 집
	var hx: float = _fx(-7)
	var hw: float = _fx(9) - _fx(-7)
	var hy: float = 34.0
	var hh: float = 62.0
	draw_rect(Rect2(hx, hy, hw, hh), Color("#f3dfc4", 0.75))
	_crayon([Vector2(hx - 8, hy + 4), Vector2(hx + hw / 2, hy - 24), Vector2(hx + hw + 8, hy + 4)], Color("#c0623a"), 8, 5)
	_crayon([Vector2(hx, hy + 4), Vector2(hx, hy + hh), Vector2(hx + hw, hy + hh), Vector2(hx + hw, hy + 4)], Color("#8a5a3a"), 5, 6)
	var wx: float = _fx(4.6)
	draw_rect(Rect2(wx - 18, hy + 14, 36, 30), Color("#ffd27a", 0.75))
	_crayon([Vector2(wx - 18, hy + 14), Vector2(wx + 18, hy + 14), Vector2(wx + 18, hy + 44), Vector2(wx - 18, hy + 44), Vector2(wx - 18, hy + 14)], Color("#2f6fd0"), 4, 7)
	var brown: Color = Color("#5a3620")
	draw_arc(Vector2(wx, hy + 29), 8, 0, TAU, 24, brown, 2.5, true)
	draw_arc(Vector2(wx, hy + 31), 4, 0.2, PI - 0.2, 12, brown, 2.5, true)
	for sx: float in [-1.0, 1.0]:
		draw_circle(Vector2(wx + sx * 10, hy + 30), 3, brown)
	var dx: float = _fx(-1.6)
	draw_rect(Rect2(dx - 9, hy + hh - 30, 18, 30), Color("#8c4a3a", 0.75))
	var px: float = dx + 22
	var py: float = hy + hh - 4
	_crayon([Vector2(px - 6, py), Vector2(px - 8, py - 10), Vector2(px + 8, py - 10), Vector2(px + 6, py), Vector2(px - 6, py)], Color("#c0623a"), 4, 9)
	_crayon([Vector2(px, py - 10), Vector2(px, py - 18)], Color("#2f8a3e"), 3, 10)
	for i: int in 6:
		var a: float = i * PI / 3 - PI / 2
		var c: Vector2 = Vector2(px, py - 22)
		_fill_poly(PackedVector2Array([c, c + Vector2(cos(a - 0.35), sin(a - 0.35)) * 6, c + Vector2(cos(a), sin(a)) * 12, c + Vector2(cos(a + 0.35), sin(a + 0.35)) * 6]), Color("#b8202e") if i % 2 else Color("#d23a3a"))
	draw_circle(Vector2(px, py - 22), 2.5, Color("#f2c230", 0.75))
	# 낮은 담 + 나무 대문
	var wy0: float = _fy(42.5) - 8
	var gx0: float = _fx(7.3)
	var gx1: float = _fx(9.9)
	draw_rect(Rect2(_fx(-9.5), wy0, gx0 - _fx(-9.5), 14), Color("#c9b9a2", 0.75))
	draw_rect(Rect2(gx1, wy0, _fx(10.5) - gx1, 14), Color("#c9b9a2", 0.75))
	_crayon([Vector2(_fx(-9.5), wy0), Vector2(gx0, wy0), Vector2(gx0, wy0 + 14), Vector2(_fx(-9.5), wy0 + 14), Vector2(_fx(-9.5), wy0)], Color("#7a6a56"), 4, 11)
	var x2: float = gx0 + 3
	while x2 < gx1 - 1:
		_crayon([Vector2(x2, wy0 - 2), Vector2(x2, wy0 + 14)], Color("#a0703f"), 2.5, x2)
		x2 += 5
	# 물고기 우편함(대문 왼쪽)
	var mx: float = _fx(5.6)
	var my: float = wy0 + 16
	_crayon([Vector2(mx, my + 14), Vector2(mx, my)], Color("#8a5a3a"), 4, 14)
	var fish: PackedVector2Array = PackedVector2Array()
	for i: int in 24:
		var a: float = TAU * i / 24.0
		fish.append(Vector2(mx - 2 + cos(a) * 12, my - 4 + sin(a) * 7))
	_fill_poly(fish, Color("#4a9be8"))
	_fill_poly(PackedVector2Array([Vector2(mx + 9, my - 4), Vector2(mx + 18, my - 10), Vector2(mx + 18, my + 2)]), Color("#4a9be8"))
	draw_circle(Vector2(mx - 8, my - 6), 1.8, Color.WHITE)
	# 가는 길(빨간 화살표)
	var route: Array = _lane([Vector2(-4, 1.8), Vector2(17.4, 1.8), Vector2(17.4, -26.6), Vector2(36.6, -26.6), Vector2(36.6, 8.6), Vector2(41.5, 8.6)])
	_crayon(route, Color("#e0342f"), 5, 12)
	var ex: float = _fx(8.6)
	var ey: float = _fy(41.5)
	_crayon([Vector2(ex - 8, ey + 8), Vector2(ex, ey), Vector2(ex + 8, ey + 8)], Color("#e0342f"), 5, 13)
