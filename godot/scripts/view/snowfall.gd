# 눈 내리기(웹판 src/scene/snowfall.ts): 상자 안에서 천천히 내려오는 눈송이. 상자는 화면 중심을 따라간다. 판정과 무관.
# 웹판은 점(Points, 화면 픽셀 크기)으로 그린다. 여기서는 사진기를 보는 판(MultiMesh)으로 그리고,
# 직교 사진기의 픽셀 크기를 월드 길이로 바꿔 같은 크기로 보이게 한다. 작고 옅게, 바람에 살짝 흔들리며.
# 지금은 위에서 내려다보는 놀이 화면(직교)만 옮겼다. 원근 연출 사진기 쪽은 연출 단계에서.
class_name Snowfall
extends MultiMeshInstance3D

const MAX: int = 600
const TOP: float = 14.0
## 위에서 내려다보는 놀이 화면의 눈 상자 높이(m): 낮을수록 화면에 보이는 눈이 촘촘하다
const ORTHO_TOP: float = 8.0
## 놀이 화면 눈송이 수 비율(웹판 수 × 이 값). 위에서 내려다보면 눈송이가 다 보여 웹판 수는 정신없다
const PLAY_K: float = 0.55

var pos: PackedVector3Array = PackedVector3Array()
var seed_v: PackedFloat32Array = PackedFloat32Array()
var speed: PackedFloat32Array = PackedFloat32Array()
var flake_scale: PackedFloat32Array = PackedFloat32Array()
## 눈송이마다 지금 그리는 크기(m)
var size_m: PackedFloat32Array = PackedFloat32Array()
var _count: int = 0
var _want: float = 0.0
## 눈송이 비율(느린 기기에서 Graphics가 줄인다)
static var density: float = 1.0
var _t: float = 0.0
var _storm: float = 0.0
## 화면 세로 픽셀당 월드 길이(놀이 사진기 size / 화면 높이). update에서 받는다
var _px: float = 0.02
## 눈 상자에 처음 고르게 뿌렸는가, 그때 상자 반지름(m). 상자 크기가 바뀌면 비율대로 늘이고 줄여 고르게 둔다
var _laid: bool = false
var _box_r: float = 0.0


static func flake_texture() -> ImageTexture:
	var holder: Resource = load("res://scripts/view/snowfall.gd")
	if not holder.has_meta("tex"):
		holder.set_meta("tex", Shapes.radial(32, [[0.0, Color(1, 1, 1, 1)], [0.35, Color(1, 1, 1, 0.75)], [1.0, Color(1, 1, 1, 0)]]))
	return holder.get_meta("tex")


func _init() -> void:
	name = "Snowfall"
	var rnd: PlazaDressing.Park = PlazaDressing.Park.new(12345)
	pos.resize(MAX)
	seed_v.resize(MAX)
	speed.resize(MAX)
	flake_scale.resize(MAX)
	size_m.resize(MAX)
	for i: int in MAX:
		pos[i] = Vector3((rnd.next() - 0.5) * 40.0, rnd.next() * TOP, (rnd.next() - 0.5) * 40.0)
		seed_v[i] = rnd.next() * TAU
		speed[i] = 0.7 + rnd.next() * 0.7  # 초당 0.7~1.4 내려온다
		# 눈송이마다 크기가 다르다(작은 것은 멀리 있는 것처럼 옅게)
		var r: float = rnd.next()
		flake_scale[i] = 0.7 + 0.7 * r * r
		speed[i] = speed[i] * (0.75 + 0.35 * flake_scale[i])  # 큰(가까운) 눈송이가 조금 빨리
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2.ONE
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = quad
	mm.instance_count = MAX
	mm.visible_instance_count = 0
	multimesh = mm
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_texture = flake_texture()
	mat.albedo_color = Color(1, 1, 1, 0.85)
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mat.billboard_keep_scale = true
	mat.render_priority = 20
	material_override = mat
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	visible = false
	# 눈송이 진하기(직교 화면): 작은(먼) 것은 옅게. 너무 진하면 화면이 정신없다
	for i: int in MAX:
		mm.set_instance_color(i, Color(1, 1, 1, 0.3 + 0.35 * (flake_scale[i] - 0.7) / 0.7))


func count() -> int:
	return _count


## 보일 눈송이 수(0이면 끔)
func set_count(n: float) -> void:
	_want = n
	_count = clampi(int(round(n * density)), 0, MAX)
	multimesh.visible_instance_count = _count
	visible = _count > 0


func refresh() -> void:
	set_count(_want)


## 눈보라(0~1): 눈송이가 커지고 바람에 옆으로 날린다
func set_storm(k: float) -> void:
	_storm = clampf(k, 0.0, 1.0)


static func _wrap(d: float, r: float) -> float:
	return fposmod(d + r, 2.0 * r) - r


## 화면 중심(땅 위 cx, cz)과 화면 크기(radius)에 맞춰 눈송이를 움직인다. px_world: 화면 1픽셀의 월드 길이
func update(dt: float, cx: float, cz: float, radius: float, px_world: float, base_y: float = 0.0) -> void:
	if _count == 0:
		return
	_px = px_world
	_t += dt
	var oy: float = base_y + ORTHO_TOP / 2.0
	var ry: float = ORTHO_TOP / 2.0
	# 처음에는 상자 안에 고르게 뿌린다(넓은 곳에 뿌린 뒤 접으면 겹친 곳만 촘촘해져 눈이 뭉쳐 보인다)
	if not _laid:
		_laid = true
		_box_r = radius
		var rnd: PlazaDressing.Park = PlazaDressing.Park.new(777)
		for i: int in MAX:
			pos[i] = Vector3(cx + (rnd.next() * 2.0 - 1.0) * radius, oy + (rnd.next() * 2.0 - 1.0) * ry, cz + (rnd.next() * 2.0 - 1.0) * radius)
	elif absf(radius - _box_r) > 0.001:
		# 사진기가 당기거나 물러나면 상자째 늘이고 줄인다(접지 않으니 고르게 남는다)
		var k: float = radius / _box_r
		for i: int in MAX:
			var p0: Vector3 = pos[i]
			pos[i] = Vector3(cx + _wrap(p0.x - cx, _box_r) * k, p0.y, cz + _wrap(p0.z - cz, _box_r) * k)
		_box_r = radius
	var wind: float = 0.1 + 3.2 * _storm
	var fall: float = 0.85 + 0.9 * _storm
	# 화면 크기(픽셀): (5 + 4 × 눈보라) × 크기, 최대 12 → 월드 길이
	var size_px: float = 5.0 + 4.0 * _storm
	for i: int in _count:
		var p: Vector3 = pos[i]
		var y: float = p.y - speed[i] * fall * dt
		# 천천히 크게 흔들리며 바람 쪽(+x)으로. 눈송이마다 박자가 달라 줄지어 움직이지 않는다
		var sway: float = 0.6 + 0.4 * sin(seed_v[i] * 3.7)
		var x: float = p.x + sin(_t * 0.6 * sway + seed_v[i]) * 0.18 * dt + wind * dt
		var z: float = p.z + cos(_t * 0.45 * sway + seed_v[i] * 1.3) * 0.1 * dt
		p = Vector3(cx + _wrap(x - cx, radius), oy + _wrap(y - oy, ry), cz + _wrap(z - cz, radius))
		pos[i] = p
		var w: float = minf(size_px * flake_scale[i], 12.0) * _px
		size_m[i] = w
		multimesh.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3(w, w, w)), p))
