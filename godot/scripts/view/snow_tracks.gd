# 눈 위 발자국(웹판 src/scene/snowTracks.ts, 모든 장 공용). 걸어간 거리만큼 좌우 번갈아 찍고, 오래된 것부터 덮어 쓴다.
# 찍힌 뒤 FADE_FROM초부터 옅어져 FADE_TO초에 사라진다(눈이 덮는 느낌). 웹판은 셰이더에서, 여기서는 인스턴스 색 알파로 흐린다.
# on_snow: 그 자리가 눈 덮인 땅인가(돌 디딤판·실내·계단 위면 찍지 않는다)
class_name SnowTracks
extends MultiMeshInstance3D

const FADE_FROM: float = 3.0
const FADE_TO: float = 6.0
const CAPACITY: int = 512

var on_snow: Callable = func(_x: float, _z: float) -> bool: return true
var _born: PackedFloat32Array = PackedFloat32Array()
## 자국 자리(화면 없는 시험에서는 MultiMesh 값을 읽을 수 없어 따로 둔다)
var marks: Array[Transform3D] = []
var _walkers: Dictionary = {}
var _next: int = 0
var _count: int = 0
var _now: float = 0.0


## 장화 자국 그림(48 × 80): 앞꿈치·뒤꿈치 두 덩이, 밀려난 눈 턱(밝은 색을 2 px 비껴 먼저)
static func print_texture() -> ImageTexture:
	var holder: Resource = load("res://scripts/view/snow_tracks.gd")
	if not holder.has_meta("tex"):
		var img: Image = Image.create(48, 80, false, Image.FORMAT_RGBA8)
		for e: Array in [[29.0, 17.0, 22.0], [58.0, 13.0, 11.0]]:
			for layer: Array in [[2.0, Color("#e7eff9")], [0.0, Color("#a9b8cf")]]:
				Shapes.fill_ellipse(img, 24.0 + float(layer[0]), float(e[0]) + float(layer[0]), e[1], e[2], layer[1])
		holder.set_meta("tex", Shapes.texture(img))
	return holder.get_meta("tex")


func _init() -> void:
	name = "SnowTracks"
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(0.25, 0.42)
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = quad
	mm.instance_count = CAPACITY
	mm.visible_instance_count = 0
	multimesh = mm
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_texture = print_texture()
	mat.albedo_color = Color(1, 1, 1, 0.5)  # 옅게(진하면 흙얼룩처럼 보인다)
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mat.roughness = 1.0
	mat.render_priority = 3
	material_override = mat
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_born.resize(CAPACITY)
	_born.fill(-1e6)
	marks.resize(CAPACITY)
	set_meta("flat", true)


func count() -> int:
	return _count


func forget(id: String) -> void:
	_walkers.erase(id)


func reset() -> void:
	_walkers.clear()
	_count = 0
	_next = 0
	multimesh.visible_instance_count = 0


## 걷는 이(id)가 (x, z)에 왔다. now: 지금 시각(초)
func walk(id: String, x: float, z: float, crouching: bool, now: float) -> void:
	_now = now
	var prev: Variant = _walkers.get(id)
	if prev == null or Vector2(x - float(prev["x"]), z - float(prev["z"])).length() > 3.0:
		_walkers[id] = {"x": x, "z": z, "remainder": 0.0, "side": 1.0}
		return
	var dx: float = x - float(prev["x"])
	var dz: float = z - float(prev["z"])
	var distance: float = Vector2(dx, dz).length()
	if distance == 0.0:
		return
	var stride: float = 0.37 if crouching else 0.52
	var ux: float = dx / distance
	var uz: float = dz / distance
	var side: float = prev["side"]
	var along: float = maxf(0.0, stride - float(prev["remainder"]))
	while along <= distance:
		var fx: float = float(prev["x"]) + ux * along + uz * side * 0.105
		var fz: float = float(prev["z"]) + uz * along - ux * side * 0.105
		if on_snow.call(fx, fz):
			var yaw: float = atan2(-ux, -uz) + side * 0.07
			var b: Basis = Basis.from_euler(Vector3(-PI / 2, yaw, 0), EULER_ORDER_YXZ)
			marks[_next] = Transform3D(b, Vector3(fx, 0.018, fz))
			multimesh.set_instance_transform(_next, marks[_next])
			_born[_next] = now
			_count = mini(_count + 1, CAPACITY)
			_next = (_next + 1) % CAPACITY
			multimesh.visible_instance_count = _count
		side = -side
		along += stride
	prev["side"] = side
	prev["remainder"] = distance + stride - along
	prev["x"] = x
	prev["z"] = z


## 찍힌 지 오래된 자국을 흐린다(매 프레임)
func update(now: float) -> void:
	_now = now
	for i: int in _count:
		multimesh.set_instance_color(i, Color(1, 1, 1, alpha(i)))


## 자국 i의 지금 진하기(0~1)
func alpha(i: int) -> float:
	return 1.0 - smoothstep(FADE_FROM, FADE_TO, _now - _born[i])
