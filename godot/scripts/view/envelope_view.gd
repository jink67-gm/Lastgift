# 4장 시작: 산타 앞 봉투(웹판 src/ui/envelope.ts). 글자 없이 그림만.
#   ① 봉투 → 행동 키(E·Enter·스페이스)나 화면 누르기로 펼친다 ② 사진 두 장: 작년(환한 트리 앞 할머니와 아이들), 올해(불 꺼진 트리 위 노란 색연필 불빛)
#   ③ 한 번 더 누르면 사진을 내린다 → 같은 구도의 마당. Esc·「건너뛰기」로 넘긴다.
class_name EnvelopeView
extends Control

## 작년 사진: 조금 따뜻하게 바랜 색
const AGED: Color = Color(1.0, 0.93, 0.8)

## 0 봉투 · 1 펼치는 중 · 2 사진 두 장(기다림) · 3 내리는 중 · 4 끝
var stage: int = 0
var skipped: bool = false
var _t: float = 0.0
var _last: Texture2D
var _this: Texture2D
## 올해 사진 위 노란 색연필 불빛 자리(사진 기준 0~1)
var _marks: PackedVector2Array


func _init(last_year: Texture2D, this_year: Texture2D, marks: PackedVector2Array) -> void:
	name = "Envelope"
	_last = last_year
	_this = this_year
	_marks = marks
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP


func _ready() -> void:
	var b: Button = CinemaPlayer.skip_button()
	b.pressed.connect(skip)
	add_child(b)


func next() -> void:
	if stage == 0 or stage == 2:
		stage += 1
		_t = 0.0


func skip() -> void:
	stage = 4
	skipped = true


func _gui_input(e: InputEvent) -> void:
	var m: InputEventMouseButton = e as InputEventMouseButton
	if m != null and m.pressed:
		next()


func _unhandled_key_input(e: InputEvent) -> void:
	var k: InputEventKey = e as InputEventKey
	if k == null or not k.pressed or k.echo:
		return
	match k.physical_keycode:
		KEY_ESCAPE:
			skip()
		KEY_E, KEY_ENTER, KEY_KP_ENTER, KEY_SPACE, KEY_SLASH:
			next()


## 시각을 흘린다. 다 끝나 사진을 내렸으면 true
func update(dt: float) -> bool:
	_t += dt
	if stage == 1 and _t > 1.8:
		stage = 2
		_t = 0.0
	if stage == 3 and _t > 1.0:
		stage = 4
	queue_redraw()
	return stage >= 4


static func _ez(x: float) -> float:
	var k: float = clampf(x, 0.0, 1.0)
	return k * k * (3.0 - 2.0 * k)


func _photo(tex: Texture2D, at: Vector2, w: float, rot: float, alpha: float, warm: bool) -> void:
	var h: float = w * 0.75
	var pad: float = w * 0.045
	draw_set_transform(at, rot)
	draw_rect(Rect2(-w / 2 - pad + 5, -h / 2 - pad + 8, w + pad * 2, h + pad * 3.2), Color(0, 0, 0, 0.3 * alpha))
	draw_rect(Rect2(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 3.2), Color(Color("#fbfaf6"), alpha))
	var r: Rect2 = Rect2(-w / 2, -h / 2, w, h)
	if tex != null:
		draw_texture_rect(tex, r, false, Color(AGED if warm else Color.WHITE, alpha))
	else:
		draw_rect(r, Color(Color("#24344e"), alpha))
	if not warm:
		# 할머니가 노란 색연필로 전구마다 그린 작은 불빛
		for i: int in _marks.size():
			var p: Vector2 = r.position + _marks[i] * r.size
			var rr: float = (4.5 + ((i * 37) % 5) * 0.4) * w / 800.0
			draw_circle(p, rr, Color(1.0, 0.84, 0.25, 0.9 * alpha))
			for k: int in 4:
				var d: Vector2 = Vector2.from_angle(k * PI / 2 + (i % 3) * 0.3)
				draw_line(p + d * rr * 1.4, p + d * rr * 2.3, Color(1.0, 0.78, 0.16, 0.8 * alpha), maxf(1.0, w / 500.0))
	draw_set_transform(Vector2.ZERO)


## 집 그림 도장(빨간 지붕 + 문 + 작은 트리)
func _stamp(at: Vector2, s: float, c: Color) -> void:
	draw_set_transform(at, 0.0, Vector2(s, s))
	draw_arc(Vector2.ZERO, 34, 0, TAU, 40, c, 4, true)
	draw_polyline(PackedVector2Array([Vector2(-18, 2), Vector2(0, -16), Vector2(18, 2)]), c, 4, true)
	draw_polyline(PackedVector2Array([Vector2(-13, 0), Vector2(-13, 18), Vector2(13, 18), Vector2(13, 0)]), c, 4, true)
	draw_rect(Rect2(-4, 6, 8, 12), c)
	draw_set_transform(Vector2.ZERO)


func _envelope(at: Vector2, w: float, open: float) -> void:
	var h: float = w * 0.62
	var line: Color = Color("#b89a6a")
	draw_rect(Rect2(at.x - w / 2, at.y - h / 2, w, h), Color("#efe3c8"))
	draw_rect(Rect2(at.x - w / 2, at.y - h / 2, w, h), line, false, 3)
	draw_polyline(PackedVector2Array([at + Vector2(-w / 2, h / 2), at, at + Vector2(w / 2, h / 2)]), line, 3, true)
	var flap: float = -h / 2 + h * 0.55 * (1.0 - 2.0 * open)
	var tri: PackedVector2Array = PackedVector2Array([at + Vector2(-w / 2, -h / 2), at + Vector2(0, flap), at + Vector2(w / 2, -h / 2)])
	if absf(flap + h / 2) > 1.0:
		draw_colored_polygon(tri, Color("#e4d4b0") if open > 0.5 else Color("#f3e8d0"))
	draw_polyline(tri, line, 3, true)
	if open >= 0.5:
		return
	# 우표: 산타 모자
	var sr: Rect2 = Rect2(at.x + w * 0.3, at.y - h / 2 + h * 0.08, w * 0.15, w * 0.17)
	draw_rect(sr, Color.WHITE)
	draw_rect(sr, Color("#d23a3a"), false, 2)
	var c: Vector2 = sr.get_center()
	draw_colored_polygon(PackedVector2Array([c + Vector2(-0.05, 0.035) * w, c + Vector2(0.02, -0.055) * w, c + Vector2(0.05, 0.035) * w]), Color("#d23a3a"))
	draw_rect(Rect2(c.x - w * 0.055, c.y + w * 0.03, w * 0.11, w * 0.022), Color("#e8ecf2"))
	draw_circle(c + Vector2(0.025, -0.055) * w, w * 0.014, Color("#e8ecf2"))
	_stamp(at + Vector2(-w * 0.18, h * 0.12), w / 260.0, Color("#d23a3a"))


## 누르라는 초록 단추(손가락)
func _hint(at: Vector2) -> void:
	var r: float = 38.0 * (1.0 + 0.05 * sin(Time.get_ticks_msec() / 180.0))
	draw_circle(at, r + 4, Color.WHITE)
	draw_circle(at, r, Color("#2f9a4a"))
	var p: Vector2 = at + Vector2(-2, -4)
	draw_line(p + Vector2(0, -14), p + Vector2(0, 12), Color.WHITE, 8, true)
	draw_circle(p + Vector2(0, -14), 4, Color.WHITE)
	draw_rect(Rect2(p.x - 10, p.y + 4, 24, 16), Color.WHITE)
	draw_circle(p + Vector2(2, 18), 11, Color.WHITE)


func _draw() -> void:
	var dim: float = 1.0 - _ez(_t / 0.9) if stage == 3 else (0.0 if stage >= 4 else 1.0)
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.08, 0.1, 0.16, 0.82 * dim))
	if stage >= 4:
		return
	var c: Vector2 = Vector2(size.x / 2, size.y * 0.47)
	var big: float = minf(size.x * 0.36, size.y * 0.55)
	if stage <= 1:
		if stage == 1 and _t > 0.5:
			var up: float = _ez((_t - 0.5) / 0.7)
			_photo(_this, c + Vector2(8, -big * 0.35 * up), big * 0.9, 0.03, 1.0, false)
			_photo(_last, c + Vector2(-8, -big * 0.42 * up), big * 0.9, -0.04, 1.0, true)
		_envelope(c + Vector2(0, big * 0.25), big * 1.25, _ez(_t / 0.6) if stage == 1 else 0.0)
	else:
		var spread: float = _ez(_t / 0.6) if stage == 2 else 1.0
		var down: float = _ez(_t / 0.9) if stage == 3 else 0.0
		var w: float = big * (0.9 + 0.15 * spread)
		var y: float = c.y - big * 0.35 * (1.0 - spread) + down * size.y * 0.7
		_photo(_last, Vector2(c.x - w * 0.58 * spread, y), w, -0.05 * spread, 1.0 - down * 0.6, true)
		_photo(_this, Vector2(c.x + w * 0.58 * spread, y + 6), w, 0.04 * spread, 1.0 - down * 0.6, false)
	if stage == 0 or stage == 2:
		_hint(Vector2(size.x / 2, size.y - 62))


## 4장 끝: 찰칵 → 화면을 채운 올해 사진 → 작년 사진이 아래에서 올라와 같은 구도로 포개진다
class PhotoStack:
	extends Control
	var t: float = 0.0
	var _new: Texture2D
	var _old: Texture2D
	var _at: float
	var _dur: float

	func _init(this_year: Texture2D, last_year: Texture2D, overlay_at: float, overlay_dur: float) -> void:
		name = "PhotoStack"
		_new = this_year
		_old = last_year
		_at = overlay_at
		_dur = overlay_dur
		set_anchors_preset(Control.PRESET_FULL_RECT)
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func update(time: float) -> void:
		t = time
		queue_redraw()

	func _frame(tex: Texture2D, at: Vector2, w: float, rot: float, alpha: float, warm: bool) -> void:
		var h: float = w * 0.75
		var pad: float = w * 0.035
		draw_set_transform(at, rot)
		draw_rect(Rect2(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 3), Color(Color("#fbfaf6"), alpha))
		var r: Rect2 = Rect2(-w / 2, -h / 2, w, h)
		if tex != null:
			draw_texture_rect(tex, r, false, Color(AGED if warm else Color.WHITE, alpha))
		draw_set_transform(Vector2.ZERO)

	func _draw() -> void:
		var appear: float = EnvelopeView._ez(t / 0.6)
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.08, 0.1, 0.16, 0.85 * appear))
		var w: float = minf(size.x * 0.78, size.y * 0.78 * 4.0 / 3.0)
		var h: float = w * 0.75
		var c: Vector2 = size / 2 + Vector2(0, -h * 0.02)
		_frame(_new, c, w, 0.0, appear, false)
		var k: float = EnvelopeView._ez((t - _at) / _dur)
		if k > 0.0:
			# 똑바로 포개진 뒤에는 반쯤 비쳐 두 사진이 같은 자리임을 보인다
			var a: float = 1.0 if k < 1.0 else 0.55 + 0.45 * cos(minf(1.0, (t - _at - _dur) / 3.0) * PI)
			_frame(_old, c + Vector2((1.0 - k) * w * 0.25, (1.0 - k) * size.y * 0.75), w, (1.0 - k) * 0.18, a, true)
		var flash: float = maxf(0.0, 1.0 - t / 0.35)
		if flash > 0.0:
			draw_rect(Rect2(Vector2.ZERO, size), Color(1, 1, 1, flash))
