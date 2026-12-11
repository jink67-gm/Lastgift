# 4장 할머니네 집(웹판 src/scene/grandmaHouse.ts): 붉은 벽돌 한 층 반 오두막, 크림색 박공에 짙은 나무 뼈대,
# 눈 덮인 가파른 지붕·굴뚝 연기·아치 현관문·나무 현관과 작은 차양·덧창 달린 노란 불빛 창·옆 장작 헛간.
# 원점 = 집 바닥 가운데, 앞(+z)이 정원 쪽. 같은 재질 상자는 MultiMesh 하나로 그린다.
class_name GrandmaHouse
extends Node3D

const W: float = 15.0
const D: float = 11.0
const EAVE: float = 6.8
const RIDGE: float = 14.2
const PORCH: float = 2.6
const PLINTH: float = 0.7
const HW: float = W / 2
const HD: float = D / 2

var _mats: Dictionary = {}
var _batch: Dictionary = {}
## 지금 짓는 부분의 자리(창·지붕 비탈처럼 통째로 옮기고 돌린다)
var _at: Transform3D = Transform3D.IDENTITY
var _rng: Shapes.Rng = Shapes.Rng.new(77)


func _init() -> void:
	name = "GrandmaHouse"
	_walls()
	_gable()
	_at = Transform3D.IDENTITY
	_roof(HW, EAVE, RIDGE, D, 0.0, 1.0, 0.7)
	_chimney()
	_front()
	_porch()
	_wood_shed()
	_around()
	_flush()
	Shapes.cast_shadows(self)


# ───────────── 도구 ─────────────

func _m(color: String, rough: float = 0.85, metal: float = 0.0) -> StandardMaterial3D:
	var key: String = "%s|%s|%s" % [color, rough, metal]
	if not _mats.has(key):
		_mats[key] = Shapes.mat(color, rough, metal)
	return _mats[key]


## 그림을 면 방향마다 같은 크기로 입힌다(size = 그림 한 장의 가로·세로, 게임 단위)
static func _tiled(img: Image, size: float) -> StandardMaterial3D:
	var m: StandardMaterial3D = Shapes.tex_mat(Shapes.texture(img), 0.93)
	m.uv1_triplanar = true
	m.uv1_scale = Vector3.ONE / size
	return m


static func _brick_image() -> Image:
	var r: Shapes.Rng = Shapes.Rng.new(11)
	var img: Image = Shapes.image(256, 256, Color("#cfc4b4"))
	var bh: float = 32.0
	var bw: float = 64.0
	for y: int in 8:
		for x: int in range(-1, 5):
			var ox: float = (y % 2) * bw * 0.5
			Shapes.fill_rect(img, x * bw + ox + 3, y * bh + 3, bw - 6, bh - 6, Shapes.hsl(8 + r.next() * 10, 42 + r.next() * 18, 30 + r.next() * 12))
	return img


static func _plaster_image() -> Image:
	var r: Shapes.Rng = Shapes.Rng.new(41)
	var img: Image = Shapes.image(96, 96, Color("#efe3cc"))
	for i: int in 70:
		Shapes.fill_ellipse(img, r.next() * 96, r.next() * 96, 3 + r.next() * 8, 2 + r.next() * 5, Color(0.63, 0.51, 0.35, 0.07) if r.next() < 0.5 else Color(1, 1, 0.96, 0.1), r.next() * 3)
	return img


## 불 켜진 창 안쪽: 따뜻한 빛 + 양옆 붉은 커튼 + 화분
static func _window_image() -> Image:
	var img: Image = Shapes.image(96, 120, Color("#e59a50"))
	for k: int in 12:
		Shapes.fill_ellipse(img, 48, 66, 66 - k * 5, 84 - k * 6, Color(Color("#fff1c4"), 0.13))
	for y: int in 120:
		var u: float = y / 120.0
		var w: float = 32.0 - 22.0 * sin(minf(1.0, u / 0.55) * PI / 2) if u < 0.55 else 10.0 + 14.0 * (u - 0.55) / 0.45
		Shapes.fill_rect(img, 0, y, w, 1, Color("#b8443c"))
		Shapes.fill_rect(img, 96 - w, y, w, 1, Color("#b8443c"))
	Shapes.fill_rect(img, 0, 64, 14, 4, Color("#e7c35a"))
	Shapes.fill_rect(img, 82, 64, 14, 4, Color("#e7c35a"))
	Shapes.fill_rect(img, 40, 104, 16, 16, Color("#6a3a20"))
	Shapes.fill_ellipse(img, 48, 100, 13, 9, Color("#3a6030"))
	img.resize(384, 480, Image.INTERPOLATE_CUBIC)
	return img


func _b(w: float, h: float, d: float, x: float, y: float, z: float, m: Material, euler: Vector3 = Vector3.ZERO) -> void:
	if not _batch.has(m):
		_batch[m] = []
	(_batch[m] as Array).append(_at * Transform3D(Basis.from_euler(euler, EULER_ORDER_XYZ) * Basis.from_scale(Vector3(w, h, d)), Vector3(x, y, z)))


func _p(mesh: Mesh, m: Material, x: float, y: float, z: float, euler: Vector3 = Vector3.ZERO, scl: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mi: MeshInstance3D = Shapes.put(self, mesh, m)
	mi.transform = _at * Transform3D(Basis.from_euler(euler, EULER_ORDER_XYZ) * Basis.from_scale(scl), Vector3(x, y, z))
	return mi


func _glow(mesh: Mesh, m: Material, x: float, y: float, z: float) -> void:
	var mi: MeshInstance3D = _p(mesh, m, x, y, z)
	mi.set_meta("flat", true)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _flush() -> void:
	for m: Material in _batch:
		var list: Array = _batch[m]
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = Shapes.box(1, 1, 1)
		mm.instance_count = list.size()
		for i: int in list.size():
			mm.set_instance_transform(i, list[i])
		var mi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		mi.multimesh = mm
		mi.material_override = m
		add_child(mi)
	_batch.clear()


## 앞면(XY)에서 a → b로 이은 각목
func _beam(a: Vector2, b: Vector2, z: float, t: float, d: float, m: Material) -> void:
	var v: Vector2 = b - a
	var mid: Vector2 = (a + b) / 2
	_b(t, v.length(), d, mid.x, mid.y, z, m, Vector3(0, 0, -atan2(v.x, v.y)))


func _snow() -> StandardMaterial3D:
	return _m("#f6f9fd", 1.0)


func _trim() -> StandardMaterial3D:
	return _m("#f3ede2", 0.6)


# ───────────── 벽 ─────────────

func _walls() -> void:
	_b(W + 0.5, PLINTH, D + 0.5, 0, PLINTH / 2, 0, _m("#858079", 0.95))
	var brick: StandardMaterial3D = _tiled(_brick_image(), 1.8)
	_mats["brick"] = brick
	var h: float = EAVE - PLINTH
	_p(Shapes.box(W, h, D), brick, 0, PLINTH + h / 2, 0)
	var quoin: Material = _m("#cfc5b3", 0.95)
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			for i: int in 9:
				var big: bool = i % 2 == 0
				var y: float = PLINTH + 0.35 + i * 0.68
				_b(0.9 if big else 0.55, 0.6, 0.12, sx * (HW - (0.45 if big else 0.27)), y, sz * (HD + 0.06), quoin)
				_b(0.12, 0.6, 0.55 if big else 0.9, sx * (HW + 0.06), y, sz * (HD - (0.27 if big else 0.45)), quoin)
	_b(W + 0.3, 0.35, D + 0.3, 0, EAVE - 0.15, 0, _trim())


## 앞·뒤 박공(회벽 + 반목조 뼈대 + 위층 창 + 둥근 다락 창)
func _gable() -> void:
	var gh: float = RIDGE - EAVE
	_p(Shapes.extrude(PackedVector2Array([Vector2(-HW, 0), Vector2(HW, 0), Vector2(0, gh)]), D), _tiled(_plaster_image(), 3.0), 0, EAVE, -HD)
	var timber: Material = _m("#4a3020")
	var z: float = HD + 0.06
	var half: Callable = func(y: float) -> float: return HW * (1.0 - y / gh)
	var h26: float = half.call(2.6)
	var h49: float = half.call(4.9)
	for l: Array in [
		[-HW + 0.2, 0.2, HW - 0.2, 0.2], [-h26 + 0.1, 2.6, h26 - 0.1, 2.6], [-h49 + 0.1, 4.9, h49 - 0.1, 4.9], [0.0, 4.9, 0.0, gh - 0.5],
		[-2.4, 0.2, -2.4, 2.6], [2.4, 0.2, 2.4, 2.6], [-5.2, 0.2, -3.6, 2.6], [5.2, 0.2, 3.6, 2.6],
		[-h26 + 0.3, 2.6, -1.2, 4.9], [h26 - 0.3, 2.6, 1.2, 4.9],
	]:
		_beam(Vector2(l[0], EAVE + float(l[1])), Vector2(l[2], EAVE + float(l[3])), z, 0.28, 0.14, timber)
	_window(Vector3(0, EAVE + 0.55, z + 0.02), 0.0, 2.8, 1.9, true)
	var oy: float = EAVE + 5.95
	_glow(_disc(0.7), PropKit.basic(Color("#ffcb7c")), 0, oy, z + 0.04)
	_p(Shapes.torus_xy(0.78, 0.13, 28), _trim(), 0, oy, z + 0.09)
	_b(1.4, 0.06, 0.05, 0, oy, z + 0.09, _trim())
	_b(0.06, 1.4, 0.05, 0, oy, z + 0.09, _trim())


static func _disc(r: float, from: float = 0.0, to: float = TAU) -> ArrayMesh:
	var p: PackedVector2Array = PackedVector2Array()
	if to - from < TAU - 0.01:
		p.append(Vector2.ZERO)
	for i: int in 25:
		var a: float = from + (to - from) * i / 24.0
		if i == 24 and to - from > TAU - 0.01:
			break
		p.append(Vector2(cos(a), sin(a)) * r)
	return Shapes.extrude(p, 0.01)


## 아치 다각형(문): 폭 w, 높이 h
static func _arch(w: float, h: float) -> PackedVector2Array:
	var r: float = w / 2
	var p: PackedVector2Array = PackedVector2Array([Vector2(-r, 0), Vector2(r, 0)])
	for i: int in 17:
		var a: float = PI * i / 16.0
		p.append(Vector2(cos(a) * r, h - r + sin(a) * r))
	return p


# ───────────── 지붕 ─────────────

## 박공 지붕(용마루는 z 방향). zc = 가운데 z, over·end = 처마·박공 내밈
func _roof(half: float, eave: float, ridge: float, depth: float, zc: float, over: float, end: float) -> void:
	var base: Transform3D = _at
	var rise: float = ridge - eave
	var pitch: float = atan2(rise, half)
	var ln: float = Vector2(half, rise).length() + over
	var d: float = depth + end * 2
	for side: float in [-1.0, 1.0]:
		_at = base * Transform3D(Basis(Vector3.BACK, -side * pitch), Vector3(0, ridge + 0.3, zc))
		_b(ln, 0.32, d, side * ln / 2, -0.16, 0, _m("#55271f", 0.8))
		for k: int in 3:
			_b(0.06, 0.07, d, side * (ln - 0.14 - k * 0.2), 0.02, 0, _m("#3a1d18", 0.8))
		var sl: float = ln - 0.55
		_b(sl, 0.46, d + 0.1, side * (sl / 2 + 0.02), 0.2, 0, _snow())
		_p(Shapes.cyl(0.24, 0.24, d + 0.1, 12), _snow(), side * sl, 0.19, 0, Vector3(PI / 2, 0, 0))
	_at = base
	_p(Shapes.cyl(0.42, 0.42, d + 0.1, 14), _snow(), 0, ridge + 0.55, zc, Vector3(PI / 2, 0, 0))
	var ex: float = half + over * cos(pitch)
	for z: float in [-d / 2, d / 2]:
		for side: float in [-1.0, 1.0]:
			_beam(Vector2(0, ridge + 0.25), Vector2(side * ex, ridge + 0.25 - ln * sin(pitch)), zc + z, 0.5, 0.2, _m("#3d2a1f", 0.8))
	# 고드름
	var ice: StandardMaterial3D = _m("#dff0ff", 0.15)
	var ey: float = ridge - ln * sin(pitch)
	var n: int = int(d * 2.4)
	for side: float in [-1.0, 1.0]:
		for i: int in n:
			var l: float = over * (0.25 + _rng.next() * 0.8)
			_p(Shapes.cyl(0.07, 0.0, l, 5), ice, side * ex, ey - l / 2, zc - d / 2 + (i + 0.5) / n * d)


func _chimney() -> void:
	var x: float = HW * 0.5
	var z: float = -HD * 0.25
	var y0: float = EAVE + (RIDGE - EAVE) * 0.5 - 2.0
	var top: float = RIDGE + 2.2
	_p(Shapes.box(1.7, top - y0, 1.7), _mats["brick"], x, (y0 + top) / 2, z)
	_b(2.0, 0.3, 2.0, x, top + 0.15, z, _m("#8e8378"))
	_b(1.9, 0.35, 1.9, x, top + 0.42, z, _snow())
	for dx: float in [-0.4, 0.4]:
		_p(Shapes.cyl(0.22, 0.22, 0.7, 10), _m("#7a4a38"), x + dx, top + 0.75, z)
	var fx: CabinDressing.CabinFx = CabinDressing.CabinFx.new()
	CabinDressing._smoke(self, fx, 0.0, CabinDressing.Rng.new(5))
	fx.smoke_top = Vector3.ZERO
	fx.position = Vector3(x + 0.4, top + 1.1, z)
	fx.scale = Vector3.ONE * 3.6
	add_child(fx)


# ───────────── 창·문 ─────────────

## 창: 불빛 유리 + 흰 창틀·창살 + 덧창 + 눈 얹힌 창턱(+ 꽃상자). pos = 창 아래 가운데(벽면)
func _window(pos: Vector3, yaw: float, w: float, h: float, box: bool) -> void:
	var base: Transform3D = _at
	_at = base * Transform3D(Basis(Vector3.UP, yaw), pos)
	if not _mats.has("glass"):
		var tex: ImageTexture = Shapes.texture(_window_image())
		var gm: StandardMaterial3D = StandardMaterial3D.new()
		gm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		gm.albedo_texture = tex
		_mats["glass"] = gm
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2(w, h)
	_glow(q, _mats["glass"], 0, h / 2, 0.03)
	var fr: Material = _trim()
	var t: float = 0.18
	_b(w + t * 2, t, 0.3, 0, h + t / 2, 0.08, fr)
	for s: float in [-1.0, 1.0]:
		_b(t, h, 0.3, s * (w / 2 + t / 2), h / 2, 0.08, fr)
	_b(0.07, h, 0.08, 0, h / 2, 0.07, fr)
	_b(w, 0.07, 0.08, 0, h * 0.52, 0.07, fr)
	_b(w, 0.07, 0.08, 0, h * 0.78, 0.07, fr)
	_b(w + 0.7, 0.32, 0.22, 0, h + t + 0.16, 0.06, _m("#8e8378", 0.95))
	_b(0.34, 0.42, 0.26, 0, h + t + 0.2, 0.08, _m("#a49888", 0.95))
	_b(w + 0.7, 0.16, 0.5, 0, -0.08, 0.2, fr)
	_b(w + 0.6, 0.14, 0.42, 0, 0.06, 0.22, _snow())
	for s: float in [-1.0, 1.0]:
		var e: Vector3 = Vector3(0, s * -0.12, 0)
		var sx: float = s * (w / 2 + t + w * 0.27)
		_b(w * 0.52, h + 0.2, 0.08, sx, h / 2, 0.12, _m("#2f5a45", 0.8), e)
		var n: int = int(h / 0.3)
		for k: int in n:
			_b(w * 0.42, 0.04, 0.03, sx, 0.12 + k * 0.3, 0.175, _m("#21402f", 0.8), e)
		for yy: float in [0.2, h - 0.2]:
			_b(0.28, 0.06, 0.04, s * (w / 2 + t + 0.1), yy, 0.18, _m("#2a2522", 0.4, 0.6))
	if box:
		_b(w + 0.2, 0.5, 0.55, 0, -0.5, 0.45, _m("#7a4a2a"))
		_b(w + 0.1, 0.12, 0.5, 0, -0.2, 0.45, _snow())
		for i: int in 9:
			var x: float = -w / 2 + 0.2 + i / 8.0 * (w - 0.4)
			_p(Shapes.cyl(0.0, 0.16, 0.6 + _rng.next() * 0.3, 5), _m("#2c5e3c", 0.9), x, -0.05, 0.45 + (_rng.next() - 0.5) * 0.25, Vector3(0, 0, (_rng.next() - 0.5) * 0.7))
			if i % 2 == 0:
				_p(Shapes.sphere(0.07, 6, 5), _m("#c4232c", 0.4), x + 0.1, -0.14, 0.67)
	_at = base


func _front() -> void:
	for sx: float in [-1.0, 1.0]:
		_window(Vector3(sx * 4.6, PLINTH + 1.9, HD + 0.02), 0.0, 2.6, 2.9, true)
		for z: float in [-2.4, 2.4]:
			_window(Vector3(sx * (HW + 0.02), PLINTH + 2.0, z), sx * PI / 2, 2.2, 2.6, false)
		# 벽등
		var iron: Material = _m("#1e1d1f", 0.45, 0.6)
		var x: float = sx * 1.95
		var y: float = PLINTH + 3.5
		_b(0.1, 0.5, 0.1, x, y, HD + 0.07, iron)
		_b(0.08, 0.08, 0.42, x, y + 0.18, HD + 0.27, iron)
		_b(0.34, 0.42, 0.34, x, y - 0.05, HD + 0.47, PropKit.basic(Color("#ffd089")))
		_b(0.4, 0.06, 0.4, x, y + 0.19, HD + 0.47, iron)
		_b(0.4, 0.06, 0.4, x, y - 0.28, HD + 0.47, iron)
		# 홈통
		_p(Shapes.cyl(0.09, 0.09, EAVE - 0.2, 8), _m("#5b5f66", 0.4, 0.6), sx * (HW + 0.35), (EAVE - 0.2) / 2, HD + 0.2)
	# 아치 현관문
	_at = Transform3D(Basis.IDENTITY, Vector3(0, PLINTH + 0.25, HD))
	var w: float = 2.5
	var h: float = 4.9
	_p(Shapes.extrude(_arch(w + 0.7, h + 0.35), 0.16), _m("#b8ad9c", 0.95), 0, 0, 0)
	_p(Shapes.extrude(_arch(w, h), 0.06), _m("#8e2b26", 0.7), 0, 0, 0.16)
	for i: int in range(1, 5):
		_b(0.03, h - 0.9, 0.02, -w / 2 + w * i / 5.0, (h - 0.9) / 2, 0.225, _m("#6e1f1b", 0.7))
	_glow(_disc(0.9, 0.0, PI), PropKit.basic(Color("#ffd28a")), 0, h - w / 2 + 0.05, 0.225)
	for i: int in [1, 2, 3]:
		var a: float = i / 4.0 * PI
		_b(0.05, 0.9, 0.04, cos(a) * 0.45, h - w / 2 + 0.05 + sin(a) * 0.45, 0.25, _m("#8e2b26", 0.7), Vector3(0, 0, a - PI / 2))
	for yy: float in [0.7, h * 0.45]:
		_b(w * 0.98, 0.14, 0.05, 0, yy, 0.24, _m("#6e1f1b", 0.7))
	var brass: Material = _m("#d4a548", 0.3, 0.85)
	_p(Shapes.sphere(0.11, 12, 8), brass, w / 2 - 0.32, h * 0.42, 0.32)
	_b(0.6, 0.12, 0.04, 0, h * 0.33, 0.25, brass)
	# 화환
	var wy: float = h * 0.62
	_p(Shapes.torus_xy(0.5, 0.17, 24), _m("#245236", 0.95), 0, wy, 0.34)
	var red: Material = _m("#c62a30", 0.45)
	for i: int in 26:
		var a: float = i / 26.0 * TAU
		_p(Shapes.cyl(0.0, 0.09, 0.42, 4), _m("#2f6a43", 0.95), cos(a) * 0.5, wy + sin(a) * 0.5, 0.42, Vector3(0, 0, a + (_rng.next() - 0.5) * 0.8))
		if i % 3 == 0:
			_p(Shapes.sphere(0.075, 8, 6), red, cos(a + 0.2) * 0.52, wy + sin(a + 0.2) * 0.52, 0.54)
	for s: float in [-1.0, 1.0]:
		_p(Shapes.torus_xy(0.16, 0.06, 12), red, s * 0.18, wy - 0.48, 0.56, Vector3.ZERO, Vector3(1.2, 0.8, 0.6))
		_b(0.1, 0.45, 0.03, s * 0.12, wy - 0.75, 0.56, red, Vector3(0, 0, s * 0.3))
	_at = Transform3D.IDENTITY


# ───────────── 현관 ─────────────

func _porch() -> void:
	_at = Transform3D(Basis.IDENTITY, Vector3(0, 0, HD))
	var dw: float = 5.4
	var top: float = PLINTH + 0.2
	var deck: Material = _m("#8a5a36", 0.8)
	var deck2: Material = _m("#7d5130", 0.8)
	_b(dw, top - 0.06, PORCH, 0, (top - 0.06) / 2, PORCH / 2, deck2)
	for i: int in 18:
		_b(dw / 18.0 - 0.02, 0.06, PORCH, -dw / 2 + (i + 0.5) * dw / 18.0, top - 0.03, PORCH / 2, deck if i % 2 else deck2)
	for i: int in 2:
		var h: float = top * (1.0 - (i + 1) / 3.0)
		var sw: float = dw - 1.2 - i * 0.4
		var z: float = PORCH + 0.27 + i * 0.55
		_b(sw, h, 0.55, 0, h / 2, z, deck)
		for s: float in [-1.0, 1.0]:
			_b(0.7, 0.14, 0.45, s * (sw / 2 - 0.35), h + 0.05, z, _snow())
	_b(1.8, 0.04, 1.0, 0, top + 0.02, 0.8, _m("#7a3326", 1.0))
	var ph: float = 5.2
	var red: Material = _m("#c62a30", 0.5)
	for s: float in [-1.0, 1.0]:
		var px: float = s * (dw / 2 - 0.35)
		_p(Shapes.cyl(0.17, 0.2, ph, 10), _trim(), px, top + ph / 2, PORCH - 0.3)
		_b(0.5, 0.25, 0.5, px, top + 0.12, PORCH - 0.3, _trim())
		var pts: PackedVector3Array = PackedVector3Array()
		for i: int in 73:
			var u: float = i / 72.0
			var a: float = u * TAU * 6.0
			pts.append(Vector3(px + cos(a) * 0.2, top + 0.4 + u * (ph - 0.8), PORCH - 0.3 + sin(a) * 0.2))
		_p(Shapes.tube(pts, 0.05, 5), red, 0, 0, 0)
		# 화분 속 작은 전나무
		var tx: float = s * (dw / 2 - 1.15)
		var tz: float = PORCH - 0.55
		_p(Shapes.cyl(0.4, 0.3, 0.6, 12), _m("#a9532f"), tx, top + 0.3, tz)
		for k: int in 4:
			_p(Shapes.cyl(0.0, 0.62 - k * 0.12, 0.7, 9), _m("#2d6a45" if k % 2 else "#265c3b", 0.9), tx, top + 0.85 + k * 0.38, tz)
		_p(Shapes.sphere(0.1, 8, 6), PropKit.basic(Color("#ffd36b")), tx, top + 2.45, tz)
	var cy: float = top + ph
	_roof(dw / 2 + 0.2, cy, cy + 1.6, PORCH, PORCH / 2, 0.5, 0.15)
	_p(Shapes.extrude(PackedVector2Array([Vector2(-dw / 2 - 0.1, 0), Vector2(dw / 2 + 0.1, 0), Vector2(0, 1.55)]), 0.15), _trim(), 0, cy, PORCH)
	_b(dw + 0.3, 0.3, 0.3, 0, cy - 0.1, PORCH - 0.3, _trim())
	# 빨간 하트
	for s: float in [-1.0, 1.0]:
		_p(Shapes.sphere(0.17, 12, 8), red, s * 0.13, cy + 0.68, PORCH + 0.16, Vector3.ZERO, Vector3(1, 1, 0.4))
	_p(Shapes.cyl(0.29, 0.0, 0.4, 14), red, 0, cy + 0.43, PORCH + 0.16, Vector3.ZERO, Vector3(1, 1, 0.22))
	# 상록 줄 장식 + 줄전구
	var gp: PackedVector3Array = PackedVector3Array()
	for i: int in 61:
		var u: float = i / 60.0
		gp.append(Vector3(-dw / 2 + u * dw, cy - 0.35 - 0.45 * absf(sin(u * PI * 3.0)), PORCH + 0.05))
	_p(Shapes.tube(gp, 0.15, 6), _m("#265c3b", 0.95), 0, 0, 0)
	var cols: Array[String] = ["#ffcf6a", "#ff7a6a", "#8fd0ff", "#a8f08a"]
	for i: int in 16:
		var v: Vector3 = gp[int((i + 0.5) / 16.0 * 60.0)]
		_p(Shapes.sphere(0.08, 6, 5), PropKit.basic(Color(cols[i % 4])), v.x, v.y - 0.06, v.z + 0.16)
	var pool: MeshInstance3D = PropKit.warm_pool(2.6)
	pool.transform = _at * Transform3D(Basis.IDENTITY, Vector3(0, top + 0.01, 1.2))
	add_child(pool)
	# 눈삽·장화
	var tilt: Vector3 = Vector3(-0.2, 0.3, 0.1)
	_b(0.09, 2.4, 0.09, -dw / 2 + 0.5, top + 1.4, 0.35, _m("#a0723e"), tilt)
	_b(0.75, 0.6, 0.06, -dw / 2 + 0.6, top + 0.25, 0.6, _m("#c33b33", 0.6), tilt)
	for x: float in [dw / 2 - 0.9, dw / 2 - 0.55]:
		_b(0.26, 0.55, 0.26, x, top + 0.28, 0.5, _m("#3a5a8a", 0.6))
		_b(0.28, 0.18, 0.5, x, top + 0.09, 0.6, _m("#3a5a8a", 0.6))
	_at = Transform3D.IDENTITY
	var lamp: OmniLight3D = OmniLight3D.new()
	lamp.light_color = Color("#ffcf8a")
	lamp.light_energy = 1.5
	lamp.omni_range = 11.0
	lamp.position = Vector3(0, 4.2, HD + 3.2)
	add_child(lamp)


## 왼쪽 옆 장작 헛간
func _wood_shed() -> void:
	_at = Transform3D(Basis(Vector3.UP, PI), Vector3(-HW - 0.02, 0, -1.2))
	var ln: float = 5.5
	var dp: float = 2.4
	var h: float = 4.4
	var wood: Material = _m("#6b4428", 0.9)
	for z: float in [-ln / 2 + 0.2, ln / 2 - 0.2]:
		_b(0.25, h - 0.8, 0.25, dp - 0.2, (h - 0.8) / 2, z, wood)
	var e: Vector3 = Vector3(0, 0, -0.32)
	_b(dp + 0.9, 0.18, ln + 0.4, (dp + 0.5) / 2 * cos(0.32), h - (dp + 0.5) / 2 * sin(0.32), 0, wood, e)
	_b(dp + 0.6, 0.4, ln + 0.4, (dp + 0.5) / 2 * cos(0.32), h + 0.28 - (dp + 0.5) / 2 * sin(0.32), 0, _snow(), e)
	var log: CylinderMesh = Shapes.cyl(0.2, 0.2, dp - 0.5, 8)
	var end: CylinderMesh = Shapes.cyl(0.18, 0.18, dp - 0.47, 10)
	for row: int in 8:
		for k: int in 10:
			var z: float = -ln / 2 + 0.6 + k * 0.41 + (row % 2) * 0.2
			if z > ln / 2 - 0.5:
				continue
			_p(log, _m(["#8a5a34", "#7a4e2c", "#946440"][(row * 3 + k) % 3], 0.95), (dp - 0.5) / 2 + 0.05, 0.22 + row * 0.36, z, Vector3(0, 0, PI / 2))
			_p(end, _m("#d9b07a", 0.95), (dp - 0.5) / 2 + 0.06, 0.22 + row * 0.36, z, Vector3(0, 0, PI / 2))
	_at = Transform3D.IDENTITY


func _around() -> void:
	for d: Array in [[-HW + 1.6, HD + 0.4, 2.8, 0.9], [HW - 1.6, HD + 0.4, 2.8, 0.9], [HW + 0.4, 0.0, 0.9, D - 1.0], [-HW - 0.3, HD - 1.5, 0.8, 2.0]]:
		_p(Shapes.sphere(1.0, 14, 8, true), _m("#f2f6fb", 1.0), d[0], 0, d[1], Vector3.ZERO, Vector3(d[2], 0.55, d[3]))
	for sx: float in [-1.0, 1.0]:
		var pool: MeshInstance3D = PropKit.warm_pool(2.4)
		(pool.material_override as StandardMaterial3D).albedo_color.a *= 0.7
		pool.position = Vector3(sx * 4.6, 0.012, HD + 1.4)
		add_child(pool)
