# 렉 줄이기(자동 로드 Graphics, 2026-12-17). 모든 장면에 똑같이 걸린다.
#   - 3D 화면은 세로 800점까지만 그린다(태블릿처럼 촘촘한 화면에서 점 수가 서너 배가 되지 않게). 글자·단추는 원래 선명도 그대로다.
#   - 달 그림자는 넉 장 대신 두 장. 놀이 화면(직교)에서는 보이는 깊이에만 그려 또렷하다(한 장은 눈에 띄게 흐려져 쓰지 않는다).
#   - 그래도 느리면 재 보고 한 단계씩 낮춘다: 1 = 3D 점 줄이기·눈 덜, 2 = 다음 장면부터 그림자 끄기(하던 중에 끄면 셰이더를 다시 만드느라 멈춘다), 3 = 3D 점 더 줄이기. 게임을 다시 열면 처음부터 다시 잰다.
extends Node

const MAX_H: float = 800.0
## 단계별 3D 화면 비율
const SCALE: Array[float] = [1.0, 0.8, 0.8, 0.6]
## 단계별 눈송이 비율
const SNOW: Array[float] = [1.0, 0.6, 0.6, 0.35]
## 초당 이만큼 못 그리면 한 단계 낮춘다
const MIN_FPS: float = 30.0
## 장면이 바뀐 뒤 기다리는 시간, 재는 시간(초)
const WARMUP: float = 2.5
const WINDOW: float = 3.0

var level: int = 0
## 시험·사진 찍기에서는 끈다
var auto: bool = true
var _scene: Node
var _wait: float = WARMUP
var _sum: float = 0.0
var _n: int = 0
var _sun: DirectionalLight3D


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	auto = DisplayServer.get_name() != "headless"
	get_viewport().size_changed.connect(_scale_3d)
	get_tree().node_added.connect(_seen)
	_scale_3d()


func _seen(n: Node) -> void:
	if n is DirectionalLight3D and n.get_viewport() == get_viewport():
		_sun = n
		_sun.set_meta("reach", 0.0)
		if level >= 2:
			_sun.set_deferred("shadow_enabled", false)


func _scale_3d() -> void:
	var v: Window = get_viewport() as Window
	v.scaling_3d_scale = minf(1.0, MAX_H / maxf(1.0, minf(v.size.x, v.size.y))) * SCALE[level]


func set_level(k: int) -> void:
	level = clampi(k, 0, SCALE.size() - 1)
	Snowfall.density = SNOW[level]
	for s: Node in get_tree().root.find_children("Snowfall*", "MultiMeshInstance3D", true, false):
		if s is Snowfall:
			(s as Snowfall).refresh()
	_scale_3d()


func _process(delta: float) -> void:
	_fit_shadow()
	_judge(delta)


## 달 그림자가 덮는 깊이를 화면에 보이는 만큼으로 좁힌다
func _fit_shadow() -> void:
	var cam: Camera3D = get_viewport().get_camera_3d()
	if cam == null or not is_instance_valid(_sun) or not _sun.is_inside_tree():
		return
	if float(_sun.get_meta("reach", 0.0)) == 0.0:
		_sun.set_meta("reach", _sun.directional_shadow_max_distance)
	_sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	if cam.projection != Camera3D.PROJECTION_ORTHOGONAL:
		_sun.directional_shadow_max_distance = _sun.get_meta("reach")
		return
	var d: Vector2 = depth_range(cam.global_position.y, -cam.global_basis.z.y, cam.size)
	cam.near = d.x
	_sun.directional_shadow_max_distance = d.y


## 내려다보는 직교 화면에 땅이 담기는 깊이(앞, 뒤). 앞쪽은 키 큰 집·나무 몫 22 m를 더 둔다. 1 m 단위라 화면이 조금 움직여도 그대로다
static func depth_range(cam_y: float, look_y: float, size: float) -> Vector2:
	var down: float = maxf(0.2, -look_y)
	var mid: float = cam_y / down
	var half: float = size * 0.5 * sqrt(1.0 - down * down) / down
	return Vector2(maxf(0.1, floorf(mid - half - 22.0)), ceilf(mid + half + 2.0))


func _judge(delta: float) -> void:
	if not auto or level >= SCALE.size() - 1:
		return
	if get_tree().current_scene != _scene or delta > 0.5:  # 장면을 불러오는 중이거나 다른 창에 다녀옴
		_scene = get_tree().current_scene
		_restart()
		return
	if _wait > 0.0:
		_wait -= delta
		return
	_sum += delta
	_n += 1
	if _sum < WINDOW:
		return
	var fps: float = _n / _sum
	_restart()
	if fps < MIN_FPS:
		set_level(level + 1)


func _restart() -> void:
	_wait = WARMUP
	_sum = 0.0
	_n = 0
