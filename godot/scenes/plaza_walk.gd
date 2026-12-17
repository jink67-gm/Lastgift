# 광장 걷기(웹판 src/game/plaza.ts의 시험용 광장): 요정 1명을 키보드로 움직인다(고정 회전 쿼터뷰).
# 판정은 1단계에서 옮긴 규칙 코어(Player.step_player, 60Hz 고정 간격)를 그대로 쓴다.
# 행동 키(E·Space·Enter): 가벼운 선물 들기·놓기. 무거운 재봉틀 상자는 혼자 들 수 없어 길을 막는 충돌체가 된다.
# 0장과 같은 화면 처리: 눈 위 발자국, 눈 내림, 요정을 가리는 집·나무·울타리 흐리기.
# 마을 거리(2026-12-10 B안): 광장 + 유나네 거리(data_village). 둘레 벽이 거리 입구만큼 열려 끝 대문까지 걸어 들어간다.
# 아직 붙이지 않은 것: 팀 시간(run)·0장 놀이(4단계에서 이어서).
# F3: 충돌체 선 켜고 끄기(개발 도구).
extends Node3D

const CAMERA_YAW: float = PI / 4  # 게임 중 바뀌지 않는다
const VIEW_HEIGHT: float = 12.0  # 화면 세로에 담기는 월드 길이(m)
const SIM_DT: float = 1.0 / 60.0
const CAM_DIST: float = 40.0
## three 빛 세기 → Godot: three 표준 재질은 빛 세기에 1/π(Lambert)를 곱한다. 같은 밝기로 보이게 맞춘 값(그림 비교)
## 빛 세기 맞추기: 웹판(three 0.187)은 빛에 1/π를 곱한다. 웹판 광장 화면(바닥 #8b94a5)과 같은 밝기가 나오게 잰 값
## 주변광은 1/π 그대로, 달빛은 Godot(GL Compatibility) 쪽이 더 세게 나와 실측(바닥 색 비교)으로 맞췄다
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686

var player: Dictionary = {}
var world: Dictionary = {}
var keys: KeyState = KeyState.new()
var elf: LittleElfView
var camera: Camera3D
var cam_target: Vector3
var cam_offset: Vector3
var colliders_view: MeshInstance3D
var _acc: float = 0.0
const ME: String = "p0"
var items: Array = []
var action_log: Array[String] = []
var gift_views: Dictionary = {}
var ring: MeshInstance3D
var hold_tween: GiftModels.HoldTween = GiftModels.HoldTween.new()
var _elapsed: float = 0.0
var tracks: SnowTracks
var snow: Snowfall
var fader: OcclusionFader
## 웹판 0장 요정 배율(가림 판정 점 높이)
const ELF_SCALE: float = 1.2


func _ready() -> void:
	var pitch: float = atan(1.0 / sqrt(2.0))
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(pitch), sin(pitch), cos(CAMERA_YAW) * cos(pitch)) * CAM_DIST
	_light()
	var plaza: Node3D = PlazaView.create("normal", true)
	add_child(plaza)
	tracks = SnowTracks.new()
	add_child(tracks)
	snow = Snowfall.new()
	snow.set_count(Quality.snow_count("normal", false) * Snowfall.PLAY_K)
	add_child(snow)
	var spawn: Dictionary = GameData.get_value("data_plaza", "ELF_SPAWN")
	var cols: Array = (GameData.get_value("data_village", "VILLAGE_COLLIDERS") as Array).duplicate()
	# 무거운 재봉틀 상자는 혼자 들 수 없으므로 길을 막는 충돌체가 된다
	var gifts: Array = GameData.get_value("data_gifts", "PLAZA_GIFTS")
	var sew_size: Dictionary = GameData.get_value("data_gifts", "SEWING_SIZE")
	for g: Dictionary in gifts:
		if not g["light"]:
			cols.append(Collision.box(g["x"], g["z"], float(sew_size["w"]) / 2, float(sew_size["d"]) / 2))
	for g: Dictionary in gifts:
		var it: Dictionary = {"id": g["id"], "x": float(g["x"]), "z": float(g["z"]), "light": g["light"], "carriedBy": null}
		if not g["light"]:
			it["reach"] = float(sew_size["w"]) / 2
		items.append(it)
		# 가벼운 선물은 요정이 두 손에 얹을 수 있는 크기(0장과 같은 비율)
		var v: Node3D = GiftModels.create(g["kind"])
		if g["light"]:
			v.scale = Vector3.ONE * GiftModels.gift_scale(g["kind"], 1.0)
		add_child(v)
		gift_views[g["id"]] = v
	ring = GiftModels.target_ring()
	add_child(ring)
	world = {"colliders": cols, "bounds": GameData.get_value("data_village", "VILLAGE_BOUNDS"), "cameraYaw": CAMERA_YAW}
	player = {"x": float(spawn["x"]), "z": float(spawn["z"]), "facing": 0.0, "moving": false}
	elf = (load("res://scenes/characters/little_elf.tscn") as PackedScene).instantiate() as LittleElfView
	elf.slot = 0
	add_child(elf)
	cam_target = Vector3(player["x"], 0, player["z"])
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.1
	camera.far = 200.0
	add_child(camera)
	StaticBatch.create(plaza, PlazaView.MOVING)
	fader = OcclusionFader.create(self)
	colliders_view = ColliderView.build(cols)
	colliders_view.visible = false
	add_child(colliders_view)
	KeyboardHub.attach(keys)
	get_viewport().size_changed.connect(_resize)
	_resize()
	_place_camera(1.0)
	_sync_views()


func _exit_tree() -> void:
	KeyboardHub.detach(keys)


## 웹판: 반구광(하늘 #acbfe2 · 땅 #7886aa, 0.85) + 달빛(#c9d8f4, 1.05) + 짙은 밤하늘 배경
func _light() -> void:
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#17243a")
	# 반구광 → 하늘색 고른 주변광(바닥처럼 위를 보는 면은 웹판과 같다. 벽은 웹판보다 조금 밝다)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#acbfe2")
	env.ambient_light_energy = 0.85 * AMBIENT_K
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var moon: DirectionalLight3D = DirectionalLight3D.new()
	moon.light_color = Color("#c9d8f4")
	moon.light_energy = 1.05 * MOON_K
	moon.shadow_enabled = true
	moon.directional_shadow_max_distance = 60.0
	add_child(moon)
	moon.look_at_from_position(Vector3(-8, 16, 6), Vector3.ZERO)


## 세로 화면에서도 좌우가 너무 좁아지지 않게 짧은 변 기준으로 맞춘다
func _resize() -> void:
	var s: Vector2 = get_viewport().get_visible_rect().size
	var aspect: float = s.x / maxf(s.y, 1.0)
	camera.size = VIEW_HEIGHT if aspect >= 1.0 else VIEW_HEIGHT / maxf(aspect, 0.6)


func _place_camera(dt: float) -> void:
	var k: float = 1.0 - exp(-dt * 6.0)
	cam_target.x += (float(player["x"]) - cam_target.x) * k
	cam_target.z += (float(player["z"]) - cam_target.z) * k
	camera.look_at_from_position(cam_target + cam_offset, cam_target)


func _held() -> Dictionary:
	return JS.find_by(items, "carriedBy", ME)


func _sync_views() -> void:
	elf.position = Vector3(player["x"], 0, player["z"])
	elf.rotation.y = player["facing"]
	var held: Dictionary = _held()
	elf.animate(_elapsed, player["moving"], {"carry": "none" if held.is_empty() else "light", "act": 0, "tired": false})
	for it: Dictionary in items:
		var v: Node3D = gift_views[it["id"]]
		var mine: bool = it["carriedBy"] == ME
		if mine:
			# 두 손 위에 얹고 간다(손·몸통과 함께 움직인다)
			GiftModels.place_on_hands(v, elf.carry_frame(), player["x"], player["z"], player["facing"], 1.0)
		else:
			GiftModels.place_on_ground(v, it["x"], it["z"])
		hold_tween.apply(it["id"], v, mine, _elapsed)
	var target: Variant = null if not held.is_empty() else Carry.choose_target(player, items)
	ring.visible = target != null
	if target != null:
		ring.position.x = target["x"]
		ring.position.z = target["z"]
		var k: float = (1.0 if target["light"] else 1.9) * (1.0 + sin(_elapsed * 6.0) * 0.06)
		ring.scale = Vector3(k, 1, k)


func _unhandled_key_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k != null and k.pressed and not k.echo and k.physical_keycode == KEY_F3:
		colliders_view.visible = not colliders_view.visible


func _process(delta: float) -> void:
	var frame: float = minf(delta, 0.25)
	_acc += frame
	var intent: Intent = keys.sample()
	var move: Dictionary = {"x": intent.move.x, "y": intent.move.y}
	# 행동은 프레임당 한 번만 판정한다(같은 입력을 두 번 쓰지 않는다)
	if intent.action_down:
		var a: Dictionary = Carry.plan_action(ME, player, items, world["colliders"], world["bounds"])
		if a["kind"] != "none":
			action_log.append(a["kind"])
		items = Carry.apply_action(ME, items, a)
	while _acc >= SIM_DT:
		player = Player.step_player(player, move, SIM_DT, world)
		_acc -= SIM_DT
		_elapsed += SIM_DT
	_sync_views()
	_place_camera(frame)
	tracks.walk(ME, player["x"], player["z"], false, _elapsed)
	tracks.update(_elapsed)
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	fader.update(_guard_points(), -camera.global_basis.z, frame)


## 가려지면 안 되는 점: 요정 몸통·머리, 들고 있는 선물
func _guard_points() -> Array:
	var x: float = player["x"]
	var z: float = player["z"]
	var pts: Array = [Vector3(x, 0.5 * ELF_SCALE, z), Vector3(x, 1.05 * ELF_SCALE, z)]
	var held: Dictionary = _held()
	if not held.is_empty():
		pts.append((gift_views[held["id"]] as Node3D).global_position)
	return pts
