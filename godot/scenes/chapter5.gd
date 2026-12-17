# 5장: 빈 양말 하나(웹판 src/game/finale.ts의 5장). 처음의 광장. 한 키보드 두 요정(1P WASD·E, 2P 방향키·Enter).
# 판정은 규칙 코어 Finale(60Hz 고정 간격), 연출 시간표는 FinaleScenes. 이 스크립트는 화면만 그린다.
# 시작: 산타가 빈 자루를 혼자 못 싣는다(CH5_ARRIVE).
# 놀이: 출발 준비(방울 걸기 · 썰매 날 눈 털기 · 루돌프 고삐 · 자루 함께 싣기) → 자루 뒤 빈 양말 들여다보기(연출 CH5_STOCKING)
#   → 산타 선물 만들기(가방 속 조각 넷 → 상자 → 포장 → 리본) → 네 빛·스노글로브(CH5_LIGHTS) → 단체사진 예약.
# 끝: 찰칵 → 산타가 사진을 나눠 준다(CH5_SNAP) → finished(6장).
# 소품은 scripts/view/finale_props.gd. 아직: 팀 시간·체크포인트, 터치 단추, 여러 기기. F3: 충돌체 선(개발 도구).
extends Node3D

signal finished

const CAMERA_YAW: float = PI / 4
const CAMERA_PITCH: float = PI / 6
const CAM_DIST: float = 60.0
const ELF_SCALE: float = 1.2
const SIM_DT: float = 1.0 / 60.0
const ACCEL_SEC: float = 0.06
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686
const PLAYERS: Array[String] = ["p0", "p1"]
const PHOTO_SIZE: Vector2i = Vector2i(800, 600)
const BAR_TINT: Color = Color("#ffd84a")
const BOX_SCALE: float = 1.45
const GLOBE_SCALE: float = ELF_SCALE * 0.72
## 꾹 누르는 일 → 요정 동작 [동작, 빠르기]
const HOLD_CLIP: Dictionary = {
	"hang": ["Interact", 1.0], "brush": ["HandDig", 1.2], "rein": ["Interact", 0.8], "lift": ["Push", 0.8], "wrap": ["Interact", 0.7],
}
const LIGHT_KINDS: Array[String] = ["sketchbook", "sewing", "ball", "tree"]
## 상자 안 조각 자리
const SCRAP_IN: Dictionary = {"crayon": Vector3(-0.15, 0.56, -0.09), "cloth": Vector3(0.14, 0.56, 0.07), "ribbon": Vector3(-0.09, 0.62, 0.14), "bulb": Vector3(0.17, 0.62, -0.11)}
## 처음: 동쪽에서 돌아와 배달 가방 동쪽에 선다
const ARRIVE_TO: Array[Vector2] = [Vector2(6.4, -1.4), Vector2(7.3, -0.6)]
## 화면을 끝내는 까만 막(초)
const END_FADE: float = 0.8

## 시작 장면을 보여 줄지(시험은 끈다)
var with_videos: bool = true

## 5장 끝에 스노글로브를 든 요정(6장이 이어받는다)
static var carried_by: String = "p0"

var state: Dictionary
var photo: Dictionary
var keys: Array[KeyState] = []
var eased: Dictionary = {}
var plaza: Node3D
var elves: Array[LittleElfView] = []
var santa: SantaView
var herd: Dictionary = {}  # id → ReindeerView
var herd_at: Dictionary = {}  # id → {x, z, yaw, moveT, heading}
var tethers: Dictionary = {}
var rings: Array[MeshInstance3D] = []
var spot_rings: Array[MeshInstance3D] = []
var bars: Array[StaminaBar] = []
var stocking: FinaleProps.Stocking
var bag: FinaleProps.Bag
var bells: FinaleProps.Bells
var sack: FinaleProps.Sack
var gift_box: FinaleProps.GiftBox
var globe: FinaleProps.Snowglobe
var tripod: Chapter4Props.Tripod
var mounds: Array[Chapter4Props.Mound] = []
var scraps: Dictionary = {}
var lights: Array[FinaleProps.GiftLight] = []
var lint: Array[MeshInstance3D] = []
var cards: Array[Node3D] = []
var hold_tween: GiftModels.HoldTween = GiftModels.HoldTween.new()
var tracks: SnowTracks
var snow: Snowfall
var fader: OcclusionFader
var fx: PlayFx
var sfx: Sfx
var camera: Camera3D
var cine: Camera3D
var photo_vp: SubViewport
var photo_cam: Camera3D
var colliders_view: MeshInstance3D
var hud: CanvasLayer
var controls: ControlsView
var quest: QuestView
var fade_rect: ColorRect
var card_view: PhotoCard

var cam_target: Vector3 = Vector3(5.0, 0, -3.5)
var cam_offset: Vector3
var view_h: float = 12.0
var aspect: float = 16.0 / 9.0
var snap_camera: bool = true
var acc: float = 0.0
var elapsed: float = 0.0
var events: Array = []
var shown: Dictionary = {}
var santa_at: Dictionary = {}
var at_ev: Dictionary = {}
var peek_at: Dictionary = {}
## 연출: "" 놀이 · "arrive" · "stocking" · "lights" · "snap"
var cut: String = ""
var cut_t: float = 0.0
var opener: String = "p0"
var _skip: Button = null
var _stock_pair: Array[int] = []
var _stock_from: Array[Vector2] = []
var _stock_end: Array = []
var _cam_pos: Vector3
var _cam_look: Vector3
var _cam_set: bool = false
var _photo_step: int = 0
var _chimed: int = 0
var _done: bool = false

## 썰매 가운데(x, z)와 방울 고리
var _sleigh: Vector2
var _hook: Vector3


## 찍은 사진 카드(흰 테두리, 살짝 기울어 나타난다) + 하얀 번쩍임
class PhotoCard:
	extends Control
	var tex: Texture2D = null
	var show_k: float = 0.0
	var flash: float = 0.0

	func _init() -> void:
		set_anchors_preset(Control.PRESET_FULL_RECT)
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		visible = false

	func set_state(k: float, f: float) -> void:
		show_k = k
		flash = f
		visible = k > 0.001 or f > 0.001
		queue_redraw()

	func _draw() -> void:
		if show_k > 0.001:
			draw_rect(Rect2(Vector2.ZERO, size), Color(0.03, 0.04, 0.09, 0.55 * show_k))
			var w: float = minf(size.x * 0.56, size.y * 0.92) * (0.72 + 0.28 * show_k)
			var h: float = w * 0.75
			var pad: float = w * 0.045
			var a: float = minf(1.0, show_k * 1.4)
			draw_set_transform(size / 2.0 - Vector2(0, pad * 0.6), -0.05)
			draw_rect(Rect2(-w / 2 - pad + 6, -h / 2 - pad + 10, w + pad * 2, h + pad * 3.4), Color(0, 0, 0, 0.35 * a))
			draw_rect(Rect2(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 3.4), Color(Color("#fbf8f0"), a))
			var r: Rect2 = Rect2(-w / 2, -h / 2, w, h)
			if tex != null:
				draw_texture_rect(tex, r, false, Color(1, 1, 1, a))
			else:
				draw_rect(r, Color(Color("#223049"), a))
			draw_set_transform(Vector2.ZERO)
		if flash > 0.001:
			draw_rect(Rect2(Vector2.ZERO, size), Color(1, 1, 1, flash))


func _ready() -> void:
	var sl: Dictionary = GameData.get_value("data_plaza", "SLEIGH")
	_sleigh = Vector2(sl["x"], sl["z"])
	_hook = Vector3(Finale.HOOK["x"], 1.3, _sleigh.y + 1.26)
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(CAMERA_PITCH), sin(CAMERA_PITCH), cos(CAMERA_YAW) * cos(CAMERA_PITCH)) * CAM_DIST
	photo = Prologue.photo_lineup([0, 1])
	santa_at = _spot(Finale.SANTA_SPOT)
	state = _first_state()
	_light()
	_build_place()
	_build_actors()
	_build_cameras()
	StaticBatch.create(plaza, PlazaView.MOVING)
	fader = OcclusionFader.create(self)
	colliders_view = ColliderView.build(Finale.FINALE_COLLIDERS)
	colliders_view.visible = false
	add_child(colliders_view)
	for seat: String in ["p1", "p2"]:
		var k: KeyState = KeyState.new(KeyState.keymap(seat))
		keys.append(k)
		KeyboardHub.attach(k)
	get_viewport().size_changed.connect(_resize)
	_resize()
	_opening()
	_frame(0.0)


## 처음 상태(6장은 덮어쓴다)
func _first_state() -> Dictionary:
	var players: Array = []
	for i: int in PLAYERS.size():
		players.append({"id": PLAYERS[i], "x": ARRIVE_TO[i].x, "z": ARRIVE_TO[i].y, "facing": -PI / 2 - 0.4})
	return Finale.create_finale(5, players, null, _photo_setup())


func _photo_setup() -> Dictionary:
	var cam: Dictionary = photo["camera"]
	return {"spots": photo["elves"], "santa": photo["santa"], "tripod": {"x": cam["x"], "z": float(cam["z"]) + 0.25}}


## 시작 연출
func _opening() -> void:
	if with_videos:
		_start_cut("arrive")
		_add_skip()


func _add_skip() -> void:
	_skip = CinemaPlayer.skip_button()
	_skip.pressed.connect(skip)
	hud.add_child(_skip)


func _exit_tree() -> void:
	for k: KeyState in keys:
		KeyboardHub.detach(k)


func _light() -> void:
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#17243a")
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
	moon.directional_shadow_max_distance = 90.0
	add_child(moon)
	moon.look_at_from_position(Vector3(-8, 16, 6), Vector3.ZERO)


func _prop(n: Node3D, p: Dictionary, yaw: float = 0.0) -> void:
	n.position = Vector3(p["x"], 0, p["z"])
	n.rotation.y = yaw
	add_child(n)


func _build_place() -> void:
	plaza = PlazaView.create("normal", false)
	add_child(plaza)
	var plain: Node3D = plaza.find_child("santa", true, false) as Node3D
	if plain != null:
		plain.visible = false
	# 도토가 고친 썰매: 눈에 처박힌 각도를 풀고 바로 세운다
	var sleigh: Node3D = plaza.find_child("sleigh", true, false) as Node3D
	if sleigh != null:
		sleigh.rotation.z = 0.0
		sleigh.position.y = 0.0
	tracks = SnowTracks.new()
	add_child(tracks)
	snow = Snowfall.new()
	snow.set_count(Quality.snow_count("normal", false) * Snowfall.PLAY_K)
	add_child(snow)
	fx = PlayFx.new()
	add_child(fx)
	sfx = Sfx.new()
	add_child(sfx)
	stocking = FinaleProps.Stocking.new()
	_prop(stocking, Finale.STOCKING)
	bag = FinaleProps.Bag.new()
	_prop(bag, Finale.BAG, 0.5)
	gift_box = FinaleProps.GiftBox.new()
	_prop(gift_box, Finale.GIFT_BOX, -0.15)
	gift_box.visible = false
	bells = FinaleProps.Bells.new()
	bells.scale = Vector3.ONE * 1.3
	add_child(bells)
	sack = FinaleProps.Sack.new()
	_prop(sack, Finale.SACK, 0.4)
	var hook: MeshInstance3D = Shapes.put(self, Shapes.torus_xy(0.1, 0.025, 16), Shapes.mat("#e2b83a", 0.3, 0.6), _hook)
	hook.name = "Hook"
	for i: int in Finale.RUNNER_SNOW.size():
		var m: Chapter4Props.Mound = Chapter4Props.Mound.new(0.48, 3.0 + i * 5.0)
		_prop(m, Finale.RUNNER_SNOW[i])
		mounds.append(m)
	tripod = Chapter4Props.Tripod.new()
	tripod.scale = Vector3.ONE * 0.62
	_prop(tripod, state["tripod"], PI)
	globe = FinaleProps.Snowglobe.new()
	globe.visible = false
	globe.scale = Vector3.ONE * GLOBE_SCALE
	add_child(globe)
	for id: String in Finale.SCRAPS:
		var v: Node3D = FinaleProps.scrap(id)
		v.scale = Vector3.ONE * 1.3
		v.visible = false
		add_child(v)
		Shapes.cast_shadows(v)
		scraps[id] = v
	for k: String in LIGHT_KINDS:
		var l: FinaleProps.GiftLight = FinaleProps.GiftLight.new(k)
		l.visible = false
		add_child(l)
		lights.append(l)
	var lm: StandardMaterial3D = Shapes.mat("#f4eee4")
	lm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for i: int in 5:
		var f: MeshInstance3D = Shapes.put(self, Shapes.sphere(0.028, 8, 6), lm)
		f.visible = false
		lint.append(f)


func _ring(i: int, to: Array[MeshInstance3D]) -> void:
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	var r: MeshInstance3D = GiftModels.target_ring()
	(r.material_override as StandardMaterial3D).albedo_color = Color(Color((looks[i] as Dictionary)["hat"]), 0.9)
	add_child(r)
	to.append(r)


func _actor(path: String) -> Node3D:
	var n: Node3D = (load("res://scenes/characters/%s.tscn" % path) as PackedScene).instantiate() as Node3D
	add_child(n)
	return n


func _build_actors() -> void:
	hud = CanvasLayer.new()
	hud.name = "Hud"
	add_child(hud)
	controls = ControlsView.new()  # 행동 안내·터치
	hud.add_child(controls)
	quest = QuestView.new()  # 왼쪽 위 할 일
	hud.add_child(quest)
	for i: int in PLAYERS.size():
		var e: LittleElfView = (load("res://scenes/characters/little_elf.tscn") as PackedScene).instantiate() as LittleElfView
		e.slot = i
		e.scale = Vector3.ONE * ELF_SCALE
		add_child(e)
		elves.append(e)
		_ring(i, rings)
		_ring(i, spot_rings)
		var b: StaminaBar = StaminaBar.new()
		b.visible = false
		hud.add_child(b)
		bars.append(b)
		# 나눠 받은 사진 한 장
		var c: Node3D = Node3D.new()
		Shapes.put(c, Shapes.box(0.36, 0.02, 0.3), Shapes.mat("#fbf8f0"))
		c.visible = false
		Shapes.cast_shadows(c, false)
		add_child(c)
		cards.append(c)
	santa = _actor("santa") as SantaView
	santa.set_meta("fadeable", true)
	for id: String in Finale.RUDOLPH_IDS:
		herd[id] = _actor("rudolph") as ReindeerView
		herd_at[id] = _spot(Finale.RUDOLPH_GRAZE[id])
		var t: FinaleProps.Tether = FinaleProps.Tether.new()
		add_child(t)
		tethers[id] = t
	card_view = PhotoCard.new()
	hud.add_child(card_view)
	fade_rect = ColorRect.new()
	fade_rect.color = Color(0, 0, 0, 0)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.add_child(fade_rect)


func _build_cameras() -> void:
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.1
	camera.far = 700.0
	add_child(camera)
	camera.current = true
	cine = Camera3D.new()
	cine.near = 0.05
	cine.far = 700.0
	add_child(cine)
	photo_vp = SubViewport.new()
	photo_vp.size = PHOTO_SIZE
	photo_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(photo_vp)
	var c: Dictionary = photo["camera"]
	photo_cam = Camera3D.new()
	photo_cam.fov = c["fov"]
	photo_cam.far = 700.0
	photo_vp.add_child(photo_cam)
	photo_cam.current = true
	photo_cam.look_at_from_position(Vector3(c["x"], c["y"], c["z"]), Vector3(c["tx"], c["ty"], c["tz"]))


func _resize() -> void:
	var s: Vector2 = get_viewport().get_visible_rect().size
	aspect = s.x / maxf(s.y, 1.0)


func _unhandled_key_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k == null or not k.pressed or k.echo:
		return
	if k.physical_keycode == KEY_F3:
		colliders_view.visible = not colliders_view.visible
	elif k.physical_keycode == KEY_ESCAPE:
		skip()


## 건너뛰기: 시작 장면과 끝의 사진 나눠 주기만
func skip() -> void:
	if cut == "arrive":
		cut_t = FinaleScenes.CH5_ARRIVE["end"]
	elif cut == "snap" and _photo_step >= 2:
		cut_t = maxf(cut_t, float(FinaleScenes.CH5_SNAP["end"]))


# ───────────── 판정 ─────────────

func _player(id: String) -> Dictionary:
	return JS.find_by(state["players"], "id", id)


func _ease_inputs(src: Dictionary) -> Dictionary:
	var k: float = 1.0 - exp(-SIM_DT / ACCEL_SEC)
	var out: Dictionary = {}
	for id: String in src:
		var v: Dictionary = src[id]
		var m: Vector2 = eased.get(id, Vector2.ZERO)
		var want: Vector2 = Vector2(v["move"]["x"], v["move"]["y"])
		m += (want - m) * k
		if want == Vector2.ZERO and m.length() < 0.04:
			m = Vector2.ZERO
		eased[id] = m
		out[id] = JS.with_(v, {"move": {"x": m.x, "y": m.y}})
	return out


func _process(delta: float) -> void:
	var frame: float = minf(delta, 0.25)
	elapsed += frame
	if cut != "":
		for k: KeyState in keys:
			k.sample()  # 연출 중에 누른 키가 놀이로 새지 않게
		controls.hide_hints()
		eased.clear()
		acc = 0.0
		cut_t += frame
		_frame(frame)
		return
	acc += frame
	var inputs: Dictionary = {}
	for i: int in PLAYERS.size():
		var it: Intent = controls.with_touch(i, keys[i].sample())
		inputs[PLAYERS[i]] = {"move": {"x": it.move.x, "y": it.move.y}, "actionDown": it.action_down, "actionHeld": it.action_held}
	inputs = Net.inputs(inputs)
	if Net.is_guest():  # 참가자: 판정은 방장 기기에서
		acc = 0.0
		state = Net.apply(state)
		for e: Dictionary in Net.take_events():
			_on_event(e)
			if cut != "":
				break
	while acc >= SIM_DT:
		acc -= SIM_DT
		var r: Dictionary = Finale.step(state, _ease_inputs(inputs), SIM_DT)
		state = r["state"]
		for e: Dictionary in r["events"]:
			_on_event(e)
		for id: String in inputs:
			inputs[id] = JS.with_(inputs[id], {"actionDown": false})
		if cut != "":
			break
	Net.publish(state)
	quest.show_quest(Quests.finale(state))
	_frame(frame)


static func sound_of(e: Dictionary) -> String:
	match String(e["type"]):
		"pick", "scrapTaken":
			return "pick"
		"drop", "scrapIn":
			return "drop"
		"hung":
			return "chime"
		"brushed":
			return "snowball"
		"reined":
			return "calm"
		"loaded":
			return "thud"
		"peek", "pull":
			return "click"
		"wrapped", "tied", "ready":
			return "ok"
		"crumpled", "miss", "notYet":
			return "wrong"
		"timerSet":
			return "switch"
	return ""


func _on_event(e: Dictionary) -> void:
	Net.emit(e)
	events.append(e)
	var snd: String = sound_of(e)
	if snd != "":
		sfx.play(snd)
	var type: String = e["type"]
	at_ev[type] = elapsed
	var gold: Color = Color("#ffd98a")
	match type:
		"hung":
			fx.sparkle(_hook.x, _hook.y, _hook.z, 14, 0.5, gold)
		"brushed":
			var r: Dictionary = JS.find_by(Finale.RUNNER_SNOW, "id", e["id"])
			fx.puff(r["x"], 0.3, r["z"], 14)
		"reined":
			var h: Dictionary = herd_at[e["id"]]
			fx.sparkle(h["x"], 2.2, h["z"], 14, 0.5, gold)
		"peek":
			peek_at[e["playerId"]] = elapsed
			elves[PLAYERS.find(str(e["playerId"]))].act("Interact", {"once": true})
		"scrapIn":
			fx.sparkle(Finale.GIFT_BOX["x"], 0.6, Finale.GIFT_BOX["z"], 8, 0.4, gold)
		"tied":
			fx.sparkle(Finale.GIFT_BOX["x"], 0.8, Finale.GIFT_BOX["z"], 14, 0.5, gold)
		"stockingChecked":
			_start_cut("stocking")
		"opened":
			opener = e["playerId"]
			carried_by = opener
			_start_cut("lights")
		"shot":
			_start_cut("snap")


# ───────────── 공통 그리기 ─────────────

func _since(type: String) -> float:
	return elapsed - float(at_ev.get(type, -99.0))


static func _ez(x: float) -> float:
	return Prologue.ease(x)


static func _seg(t: float, span: Array) -> float:
	return Prologue.seg(t, span)


static func _yaw_to(a: Vector2, b: Vector2) -> float:
	return atan2(b.x - a.x, b.y - a.y)


static func _v2(d: Dictionary) -> Vector2:
	return Vector2(d["x"], d["z"])


## 자리표 {x, z, facing} → 보이는 자리
static func _spot(d: Dictionary) -> Dictionary:
	return {"x": float(d["x"]), "z": float(d["z"]), "yaw": float(d["facing"]), "moveT": 0.0, "heading": float(d["facing"])}


func _start_cut(name_: String) -> void:
	cut = name_
	cut_t = 0.0
	_photo_step = 0
	_cam_set = false
	cine.current = true
	if name_ == "stocking":
		_begin_stocking()
	elif name_ == "snap":
		# 몸이 사진기 쪽으로 다 돌아선 뒤에 찍히게 자세를 미리 맞춘다
		for k: int in 30:
			elapsed += SIM_DT
			for i: int in PLAYERS.size():
				var p: Vector2 = _v2(state["players"][i])
				_pose_elf(i, p, _yaw_to(p, _v2(photo["camera"])), false)


func _end_cut() -> void:
	cut = ""
	camera.current = true
	snap_camera = true
	if _skip != null:
		_skip.queue_free()
		_skip = null


func _frame(frame: float) -> void:
	fx.update(frame)
	tracks.update(elapsed)
	_draw_prep()
	_draw_herd(frame)
	if cut != "":
		for i: int in PLAYERS.size():
			rings[i].visible = false
			spot_rings[i].visible = false
			bars[i].visible = false
		gift_box.visible = false
		match cut:
			"arrive":
				_draw_arrive(cut_t)
				if cut_t >= float(FinaleScenes.CH5_ARRIVE["end"]):
					fade_rect.color.a = 0.0
					_end_cut()
			"stocking":
				_draw_stocking(cut_t, frame)
				if cut_t >= float(FinaleScenes.CH5_STOCKING["end"]):
					for m: MeshInstance3D in lint:
						m.visible = false
					_place_players(_stock_end)
					_end_cut()
			"lights":
				_draw_lights(cut_t)
				if cut_t >= float(FinaleScenes.CH5_LIGHTS["end"]):
					for l: FinaleProps.GiftLight in lights:
						l.visible = false
					var at: Array = []
					for e: LittleElfView in elves:
						at.append({"x": e.position.x, "z": e.position.z, "facing": PI})
					_place_players(at)
					_end_cut()
			"snap":
				_draw_snap(cut_t)
			_:
				_draw_cut(cut, cut_t, frame)
	if cut == "":
		_draw_play(frame)
		_draw_camera(frame)
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	if cut == "":
		snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	else:
		snow.update(frame, 4.0, 5.0 if cut == "snap" else -2.0, 16.0, 14.0 / vh)
	var pts: Array = []
	for i: int in PLAYERS.size():
		tracks.walk(PLAYERS[i], elves[i].position.x, elves[i].position.z, false, elapsed)
		if cut == "":
			pts.append(elves[i].position + Vector3(0, 0.5 * ELF_SCALE, 0))
			pts.append(elves[i].position + Vector3(0, 1.05 * ELF_SCALE, 0))
	fader.update(pts, -(camera if cut == "" else cine).global_basis.z, frame)


## 더 얹을 연출(6장)
func _draw_cut(_name: String, _t: float, _frame_sec: float) -> void:
	pass


## 연출에서 선 자리에서 놀이를 잇는다(at[i] = {x, z, facing})
func _place_players(at: Array) -> void:
	var ps: Array = []
	for i: int in PLAYERS.size():
		ps.append(JS.with_(state["players"][i], at[i]))
		shown[PLAYERS[i]] = _spot(at[i])
	state = JS.with_(state, {"players": ps})


func _pose_elf(i: int, p: Vector2, yaw: float, moving: bool, carry: bool = false, span: float = 0.4, look: float = 0.0) -> void:
	var e: LittleElfView = elves[i]
	e.position = Vector3(p.x, 0, p.y)
	e.rotation = Vector3(0, yaw, 0)
	e.look(look)
	e.act("")
	e.animate(elapsed, moving, {"carry": "light" if carry else "none", "act": 0.0, "tired": false, "span": span})


func _in_hands(v: Node3D, i: int) -> void:
	var e: LittleElfView = elves[i]
	GiftModels.place_on_hands(v, e.carry_frame(), e.position.x, e.position.z, e.rotation.y, ELF_SCALE)


## 스노글로브를 등 뒤에 숨긴 자리
func _behind(i: int) -> Vector3:
	var e: LittleElfView = elves[i]
	return e.position + Vector3(-sin(e.rotation.y) * 0.34, 0.5 * ELF_SCALE, -cos(e.rotation.y) * 0.34)


func _hide_globe(i: int) -> void:
	globe.visible = true
	globe.position = _behind(i)
	globe.rotation = Vector3(0, elves[i].rotation.y, 0)
	globe.scale = Vector3.ONE * GLOBE_SCALE


func _carry_globe(i: int) -> void:
	globe.visible = true
	globe.scale = Vector3.ONE * GLOBE_SCALE
	_in_hands(globe, i)
	var yaw: float = elves[i].rotation.y
	globe.position += Vector3(sin(yaw) * 0.16, -0.12, cos(yaw) * 0.16)  # 얼굴을 가리지 않게


func _put_santa(p: Vector2, yaw: float, moving: bool, carry: String = "none") -> void:
	santa_at["x"] = p.x
	santa_at["z"] = p.y
	santa_at["yaw"] = yaw
	santa.position = Vector3(p.x, 0, p.y)
	santa.rotation = Vector3(0, yaw, 0)
	santa.animate(elapsed, moving, {"carry": carry, "act": 0.0})


## 산타가 그 자리까지 걸어간다
func _walk_santa(frame: float, to: Dictionary, facing: float) -> void:
	var d: Vector2 = _v2(to) - _v2(santa_at)
	var p: Vector2 = _v2(santa_at) + d.normalized() * minf(d.length(), frame * 2.2)
	var moving: bool = d.length() > 0.05
	var want: float = atan2(d.x, d.y) if moving else facing
	var yaw: float = lerp_angle(santa_at["yaw"], want, minf(1.0, frame * 5.0))
	santa.act("Inspect" if not moving and to == Finale.SANTA_AWAY else "")
	santa.look(0.0)
	_put_santa(p, yaw, moving)


## 루돌프 둘: 풀을 뜯다가 고삐를 매면 썰매 앞으로 걸어가 선다
func _draw_herd(frame: float) -> void:
	for id: String in Finale.RUDOLPH_IDS:
		var reined: bool = (state["reined"] as Array).has(id)
		var to: Dictionary = Finale.rudolph_at(state, id)
		var s: Dictionary = herd_at[id]
		var d: Vector2 = _v2(to) - _v2(s)
		var stepping: bool = d.length() > 0.05
		if stepping:
			var p: Vector2 = _v2(s) + d.normalized() * minf(d.length(), frame * 1.3)
			s["x"] = p.x
			s["z"] = p.y
			s["heading"] = atan2(d.x, d.y)
		s["moveT"] = 0.35 if stepping else maxf(0.0, float(s["moveT"]) - frame)
		var moving: bool = float(s["moveT"]) > 0.0
		var want: float = s["heading"] if moving else to["facing"]
		var clip: String = "Idle" if reined else ReindeerView.graze_clip(elapsed, id)
		if reined and int(elapsed / 6.0) % 3 == 1:
			clip = "Idle_2"
		for pid: String in state["hold"]:
			var h: Dictionary = state["hold"][pid]
			if h["kind"] == "rein" and h["key"] == id:
				want = _yaw_to(_v2(s), _v2(_player(pid)))
				clip = "Idle"
		s["yaw"] = lerp_angle(s["yaw"], want, minf(1.0, frame * (2.2 if moving else 3.0)))
		var v: ReindeerView = herd[id]
		v.position = Vector3(s["x"], 0, s["z"])
		v.rotation = Vector3(0, s["yaw"], 0)
		if moving:
			v.play("Walk", {"speed": 1.3})
		else:
			v.play(clip)
		v.magic_ring(reined)
		v.update(frame)
		# 매고 나면 목 띠에서 썰매 앞코까지 빛 끈
		var t: FinaleProps.Tether = tethers[id]
		if reined and not moving:
			var side: float = 1.0 if id == "a" else -1.0
			t.set_line(v.collar_world(), Vector3(_sleigh.x + 2.6, 1.75, _sleigh.y + 0.7 * side), Vector3(0, 0, side), elapsed)
		else:
			t.visible = false


## 준비 소품: 양말·방울·썰매 날 눈·자루
func _draw_prep() -> void:
	if cut != "lights" or cut_t < float(FinaleScenes.CH5_LIGHTS["stocking"][0]):
		stocking.transform = Transform3D(Basis.from_euler(Vector3(-0.12, 0.2, 0)), Vector3(Finale.STOCKING["x"], 0, Finale.STOCKING["z"]))
	# 방울: 바닥(손은 _draw_play) → 고리에 걸려 흔들
	var it: Dictionary = JS.find_by(state["items"], "id", "bells")
	if state["bellsHung"]:
		var s: float = _since("hung")
		bells.position = _hook + Vector3(0, -0.08, 0.04)
		bells.rotation = Vector3.ZERO
		bells.set_state(1.0, elapsed, (1.0 - s / 2.0) * 1.2 if s < 2.0 else 0.06)
	elif not it.is_empty() and it["carriedBy"] == null:
		bells.position = Vector3(it["x"], 0, it["z"])
		bells.rotation = Vector3(0, 0.6, 0)
		bells.set_state(0.0, 0.0, 0.0)
	for i: int in mounds.size():
		var id: String = Finale.RUNNER_SNOW[i]["id"]
		var k: float = 1.0
		var busy: bool = false
		for pid: String in state["hold"]:
			var h: Dictionary = state["hold"][pid]
			if h["kind"] == "brush" and h["key"] == id:
				busy = true
				k = 1.0 - 0.7 * float(Finale.hold_progress(state, pid))
		mounds[i].set_state(0.0 if (state["brushed"] as Array).has(id) else k, elapsed if busy else 0.0)
	# 빈 자루: 함께 누르면 들썩 → 실으면 썰매 뒤칸으로 날아가 둥글게
	var ground: Vector3 = Vector3(Finale.SACK["x"], 0, Finale.SACK["z"])
	if not state["sackLoaded"]:
		sack.position = ground
		sack.rotation.y = 0.4
		sack.set_state(float(state["lift"]) / float(Finale.PREP_HOLD["lift"]), 0.0)
	else:
		var k: float = _ez(_since("loaded") / 0.9)
		sack.position = ground.lerp(Vector3(_sleigh.x - 1.0, 1.3, _sleigh.y), k) + Vector3(0, sin(k * PI) * 1.4, 0)
		sack.rotation.y = 0.4 + k * 1.2
		sack.set_state(0.0, maxf(0.01, 0.5 * k))


# ───────────── 놀이 화면 ─────────────

## 꾹 누르는 일의 자리
func _hold_target(kind: String, key: String) -> Dictionary:
	match kind:
		"hang":
			return Finale.HOOK
		"lift":
			return Finale.SACK
		"rein":
			return herd_at[key]
		"wrap":
			return Finale.GIFT_BOX
	return JS.find_by(Finale.RUNNER_SNOW, "id", key)


## 지금 할 수 있는 일의 고리: {x, z, k} 또는 빈 사전
func _ring_at(a: Dictionary) -> Dictionary:
	var p: Dictionary
	var k: float = 1.0
	match String(a["kind"]):
		"peek":
			p = Finale.STOCKING
		"takeScrap":
			p = Finale.BAG
		"putScrap":
			p = Finale.GIFT_BOX
			k = 1.3
		"pull":
			p = Finale.WRAP_SIDES[a["side"]]
		"notYet":
			p = Finale.GIFT_BOX if Finale.stage_of(state) == "craft" else Finale.BAG
		"pick":
			p = state["items"][0]
		"timer":
			p = state["tripod"]
		"take":
			p = state["globe"]
		"deliver":
			p = Finale.SANTA_SPOT
			k = 2.4
		"hold":
			match String(a["hold"]):
				"wrap":
					p = Finale.WRAP_SIDES[a["key"]]
				"rein":
					p = herd_at[a["key"]]
					k = 2.2
				"lift":
					p = Finale.SACK
					k = 1.9
				_:
					p = _hold_target(a["hold"], a["key"])
					k = 1.2
		_:
			return {}
	return {"x": float(p["x"]), "z": float(p["z"]), "k": k}


func _draw_play(frame: float) -> void:
	var kf: float = 1.0 - exp(-frame * 22.0)
	var stage: String = Finale.stage_of(state)
	var to: Dictionary = Finale.santa_at(state)
	_walk_santa(frame, to, photo["santa"]["facing"] if stage == "photo" else to["facing"])
	globe.visible = false
	for i: int in PLAYERS.size():
		var p: Dictionary = state["players"][i]
		var id: String = p["id"]
		var h: Variant = state["hold"].get(id)
		var yaw: float = p["facing"]
		if h != null:
			yaw = _yaw_to(_v2(p), _v2(_hold_target(h["kind"], h["key"])))
		var s: Dictionary = shown.get(id, {})
		if s.is_empty() or (_v2(s) - _v2(p)).length() > 3.0:
			s = _spot(p)
			shown[id] = s
		s["x"] = lerpf(s["x"], p["x"], kf)
		s["z"] = lerpf(s["z"], p["z"], kf)
		s["yaw"] = lerp_angle(s["yaw"], yaw, kf)
		var e: LittleElfView = elves[i]
		e.position = Vector3(s["x"], 0, s["z"])
		e.rotation = Vector3(0, s["yaw"], 0)
		e.look(0.0)
		var has_globe: bool = state["globe"] != null and state["globe"]["holder"] == id
		var gives: bool = has_globe and state["chapter"] == 6
		var has_bells: bool = not JS.find_by(state["items"], "carriedBy", id).is_empty()
		var has_scrap: bool = (state["craft"]["scraps"] as Dictionary).values().has(id)
		if h != null:
			var hc: Array = HOLD_CLIP[h["kind"]]
			e.act(hc[0], {"speed": hc[1]})
		elif elapsed - float(peek_at.get(id, -9.0)) > 0.8:
			e.act("")
		e.animate(elapsed, p["moving"], {"carry": "light" if has_bells or has_scrap or gives else "none", "act": 0.0, "tired": false, "span": 0.5 if has_bells else (0.4 if gives else 0.25)})
		if has_bells:
			_in_hands(bells, i)
			bells.set_state(0.0, elapsed, 0.4 if p["moving"] else 0.0)
		# 스노글로브: 5장은 등 뒤에 숨기고, 6장은 두 손에 든다
		if gives:
			_carry_globe(i)
		elif has_globe:
			_hide_globe(i)
		var prog: Variant = Finale.hold_progress(state, id)
		bars[i].set_bar((0.0 if prog == null else float(prog)) * 100.0, false, prog != null, BAR_TINT)
		if prog != null:
			bars[i].place(camera.unproject_position(e.position + Vector3(0, 2.2 * ELF_SCALE, 0)), frame)
		var plan: Dictionary = Finale.plan_action(state, id)
		controls.hint(i, ActionIcons.of_finale(plan))
		var at: Dictionary = _ring_at(plan) if h == null else {}
		rings[i].visible = not at.is_empty()
		if rings[i].visible:
			rings[i].position = Vector3(at["x"], 0.04 + i * 0.005, at["z"])
			rings[i].scale = Vector3.ONE * (float(at["k"]) + sin(elapsed * 6.0) * 0.05)
		# 사진 자리: 서면 커진다
		var sr: MeshInstance3D = spot_rings[i]
		sr.visible = stage == "photo"
		sr.position = Vector3(state["spots"][i]["x"], 0.03, state["spots"][i]["z"])
		sr.scale = Vector3.ONE * (1.35 if Finale.on_spot(state, i) else 1.0 + sin(elapsed * 4.0 + i) * 0.08)
	if not (state["items"] as Array).is_empty():
		hold_tween.apply("bells", bells, state["items"][0]["carriedBy"] != null, elapsed)
	globe.update(elapsed, 0.0)
	var left: Variant = Finale.timer_left(state)
	tripod.set_lamp(left != null and FinaleScenes.timer_blink_on(float(left) * float(Finale.PHOTO_PLAY["timer"])))
	var open: float = 0.0
	for id: String in peek_at:
		var d: float = elapsed - float(peek_at[id])
		if d >= 0.0 and d < 1.8:
			open = maxf(open, sin(d / 1.8 * PI))
	stocking.set_open(open)
	_draw_gift(stage == "craft")


## 산타 선물: 상자와 조각(가방 속·든 요정 손·상자 안)
func _draw_gift(crafting: bool) -> void:
	var c: Dictionary = state["craft"]
	gift_box.visible = crafting
	gift_box.scale = Vector3.ONE * BOX_SCALE
	var wrap: float = float(c["wrap"]) / float(Finale.CRAFT["wrap"])
	gift_box.set_look({"wrap": wrap, "crumpled": c["crumpled"], "bow": c["bow"], "ribbon": float((c["pulls"] as Array).size()) / Finale.need_for(state)})
	bag.set_open(0.8 if crafting and (c["scraps"] as Dictionary).values().has("bag") else 0.0)
	for id: String in scraps:
		var v: Node3D = scraps[id]
		var where: String = c["scraps"][id]
		var in_box: bool = where == "box"
		v.visible = crafting and where != "bag" and (not in_box or wrap < 0.95)
		if in_box:
			v.position = Vector3(Finale.GIFT_BOX["x"], 0, Finale.GIFT_BOX["z"]) + (SCRAP_IN[id] as Vector3)
			v.rotation = Vector3(0, (SCRAP_IN[id] as Vector3).x * 6.0, 0)
			v.scale = Vector3.ONE * 1.3
		elif v.visible:
			_in_hands(v, PLAYERS.find(where))
		hold_tween.apply(id, v, v.visible and not in_box, elapsed)


func _draw_camera(frame: float) -> void:
	var pts: Array = []
	for p: Dictionary in state["players"]:
		pts.append(XZ.of(p["x"], p["z"]))
	var stage: String = Finale.stage_of(state)
	var focus: Vector2
	if stage == "prep":
		focus = _sleigh + Vector2(-0.6, 2.6)
	elif stage == "craft":
		focus = (_v2(Finale.BAG) + _v2(Finale.GIFT_BOX)) / 2.0
	elif state["chapter"] == 6:
		focus = _v2(Finale.SANTA_SPOT)
		pts.append(Finale.SANTA_SPOT)
	else:
		focus = (_v2(state["tripod"]) + _v2(photo["santa"])) / 2.0
		pts.append(state["tripod"])
		pts.append_array(state["spots"])
	var w: Dictionary = Framing.frame_for(pts, XZ.of(focus.x, focus.y), aspect, CAMERA_YAW, CAMERA_PITCH)
	var c: Dictionary = Framing.dead_zone(XZ.of(cam_target.x, cam_target.z), w)
	var vh: float = maxf(7.5, float(w["viewH"]) * 0.6) if stage == "craft" else maxf(float(w["viewH"]), 11.0)
	var bd: Dictionary = Finale.FINALE_BOUNDS
	var k: float = 1.0 if snap_camera else 1.0 - exp(-frame * 3.0)
	var kz: float = 1.0 if snap_camera else 1.0 - exp(-frame * (4.0 if vh > view_h else 1.2))
	snap_camera = false
	cam_target.x += (clampf(c["x"], bd["minX"], bd["maxX"]) - cam_target.x) * k
	cam_target.z += (clampf(c["z"], bd["minZ"], bd["maxZ"]) - cam_target.z) * k
	view_h += (vh - view_h) * kz
	camera.size = view_h
	camera.look_at_from_position(cam_target + cam_offset, cam_target)


# ───────────── ① 돌아오기 ─────────────

func _draw_arrive(t: float) -> void:
	var A: Dictionary = FinaleScenes.CH5_ARRIVE
	fade_rect.color.a = 1.0 - _ez(t / 0.6)
	var spot: Vector2 = _v2(Finale.SANTA_SPOT)
	for i: int in PLAYERS.size():
		var to: Vector2 = ARRIVE_TO[i]
		var from: Vector2 = to + Vector2(6.0 + i * 0.6, 2.4)
		var k: float = _ez(_seg(t, [float(A["arrive"][0]) + i * 0.3, A["arrive"][1]]))
		var walking: bool = k > 0.0 and k < 1.0
		_pose_elf(i, from.lerp(to, k), _yaw_to(from, to) if walking else _yaw_to(to, spot), walking)
	# 산타: 들어 올리려다(들썩) → 허리를 편다 → 썰매 앞으로 걸어가 손을 흔든다
	var tug: Vector2 = _v2(Finale.SACK) + Vector2(0.95, 0.25)
	var p: Vector2 = tug
	var yaw: float = _yaw_to(tug, _v2(Finale.SACK))
	var moving: bool = false
	var carry: String = "none"
	var act: String = ""
	if t < float(A["drop"]):
		carry = "heavy"
		sack.set_state(t / float(A["drop"]) * (0.5 + 0.5 * sin(t * 9.0)), 0.0)
	elif t < float(A["look"][0]):
		act = "Inspect"
	elif t < float(A["look"][1]):
		var k: float = _ez(_seg(t, [A["look"][0], float(A["look"][1]) - 0.4]))
		p = tug.lerp(spot, k)
		moving = k > 0.0 and k < 1.0
		yaw = _yaw_to(tug, spot) if moving else _yaw_to(spot, _v2(Finale.HOOK))
	else:
		p = spot
		yaw = _yaw_to(spot, ARRIVE_TO[0])
		if t >= float(A["wave"][0]) and t < float(A["wave"][1]):
			act = "Wave"
	santa.act(act)
	santa.look(0.3 if t < float(A["look"][0]) else 0.0)
	_put_santa(p, yaw, moving, carry)
	var mid: Vector3 = Vector3((float(Finale.SACK["x"]) + spot.x) / 2.0, 0, float(Finale.SACK["z"]) + 0.4)
	var k2: float = _ez(_seg(t, [A["arrive"][0], A["end"]]))
	cine.fov = 46.0
	cine.look_at_from_position(mid + Vector3(3.4 + 1.6 * k2, 3.4 + 0.6 * k2, 9.0 + 1.2 * k2), mid + Vector3(0.6 * k2, 1.4, -0.8))


# ───────────── ② 빈 양말 ─────────────

func _begin_stocking() -> void:
	_stock_pair.clear()
	for id: String in state["peeked"]:
		if _stock_pair.size() < 2:
			_stock_pair.append(PLAYERS.find(id))
	_stock_from.clear()
	_stock_end.clear()
	for e: LittleElfView in elves:
		_stock_from.append(Vector2(e.position.x, e.position.z))
		_stock_end.append({})


## 들어 올려 → 들여다보고 → 거꾸로 흔들어도 텅 → 눈이 마주침 → 썰매 너머 산타를 본다 → 제자리에
func _draw_stocking(t: float, frame: float) -> void:
	var C: Dictionary = FinaleScenes.CH5_STOCKING
	_walk_santa(frame, Finale.SANTA_AWAY, Finale.SANTA_AWAY["facing"])
	var sp: Vector2 = _v2(Finale.STOCKING)
	var sv: Vector3 = Vector3(sp.x, 0, sp.y)
	var santa_p: Vector2 = _v2(santa_at)
	var a_spot: Vector2 = sp + Vector2(0.2, 0.95)
	var b_spot: Vector2 = sp + Vector2(0.85, 0.25)
	var b_wait: Vector2 = b_spot + Vector2(0.45, -0.05)
	var to_cam: Vector2 = Vector2(0.82, 0.57)  # 사진기 쪽(남동: 가운데 트리를 피한다)
	var ia: int = _stock_pair[0] if not _stock_pair.is_empty() else 0
	var ib: int = _stock_pair[1] if _stock_pair.size() > 1 else -1
	var p0: float = C["peek"][0]
	var s0: float = C["shake"][0]
	var s1: float = C["shake"][1]
	var e0: float = C["eyes"][0]
	var n0: float = C["santa"][0]
	var r0: float = C["back"][0]
	# 양말: 손이 목을 쥔다. 거꾸로면 발끝이 손에
	var sc: float = 0.62
	var hold: Vector2 = a_spot + to_cam * 0.34
	var lift: float = _ez(_seg(t, C["lift"]))
	var tilt: float = _ez(_seg(t, [p0, p0 + 0.5])) * (1.0 - _ez(_seg(t, [s0, s0 + 0.35])))
	var flip: float = _ez(_seg(t, [s0, s0 + 0.45])) * (1.0 - _ez(_seg(t, [s1 - 0.35, s1])))
	var shaking: bool = t > s0 + 0.45 and t < s1 - 0.35
	var put: float = _ez(_seg(t, [r0 + 0.3, C["back"][1]]))
	var held: float = lift * (1.0 - put)
	var grip: Vector3 = Vector3(hold.x, 0.7 * ELF_SCALE - 0.12 * flip + (absf(sin(t * 17.0)) * 0.07 if shaking else 0.0), hold.y)
	var q: Quaternion = Quaternion.from_euler(Vector3(0.75 * tilt, atan2(to_cam.x, to_cam.y) - 0.25, (sin(t * 17.0) * 0.18 if shaking else 0.0) + PI * flip))
	var pos: Vector3 = grip - q * (Vector3(0.12, 1.04 - 0.7 * flip, 0) * sc)
	var qg: Quaternion = Quaternion.from_euler(Vector3(-0.12, 0.2, 0))
	stocking.transform = Transform3D(Basis(qg.slerp(q, held)).scaled_local(Vector3.ONE * lerpf(1.0, sc, held)), sv.lerp(pos, held))
	stocking.set_open(maxf(_ez(_seg(t, [p0, p0 + 0.6])) * (1.0 - _ez(_seg(t, [e0, e0 + 0.8]))), 0.25 * _ez(_seg(t, C["eyes"])) * (1.0 - put)))
	var mouth: Vector3 = stocking.mouth.global_position
	# 보푸라기 몇 올만 떨어진다
	for i: int in lint.size():
		var d: float = t - (s0 + 0.7 + i * 0.22)
		lint[i].visible = d > 0.0 and d < 3.2
		if lint[i].visible:
			var fall: float = minf(1.0, d / 2.6)
			lint[i].position = Vector3(mouth.x + sin(d * 2.2 + i) * 0.12 + (i - 2) * 0.03, maxf(0.02, mouth.y * (1.0 - fall)), mouth.z + cos(d * 1.7 + i * 2) * 0.08)
			lint[i].scale = Vector3.ONE * minf(1.0, (3.2 - d) / 0.8)
	if t >= s0 + 0.5 and t - frame < s0 + 0.5:
		sfx.play("drop")
	# 요정들
	var close: float = _ez(_seg(t, C["close"]))
	var kb: float = _ez(_seg(t, [e0, e0 + 0.7]))
	for i: int in PLAYERS.size():
		var from: Vector2 = _stock_from[i]
		var is_a: bool = i == ia
		var is_b: bool = i == ib
		var target: Vector2 = a_spot if is_a else (b_wait if is_b else from)
		var p: Vector2 = from.lerp(target, close)
		if is_b:
			p = p.lerp(b_spot, kb)
		var approach: bool = close > 0.0 and close < 1.0 and from.distance_to(target) > 0.1
		var moving: bool = approach or (is_b and kb > 0.0 and kb < 1.0)
		var yaw: float = _yaw_to(from, target) if approach else _yaw_to(p, sp)
		if t >= n0 and t < r0:
			yaw = _yaw_to(p, santa_p)
		elif t >= e0 + 0.5 and t < n0 and ib >= 0 and (is_a or is_b):
			yaw = _yaw_to(p, b_spot if is_a else a_spot)
		elif t >= float(C["lift"][0]) and not (is_a and t >= r0):
			yaw = _yaw_to(p, p + to_cam) if is_a else _yaw_to(p, hold)
		var look: float = 0.0
		if is_a and t >= p0 and t < s0:
			look = 0.6
		elif is_b and t >= p0 and t < e0:
			look = 0.35
		elif t >= e0 and t < n0:
			look = 0.25
		_pose_elf(i, p, yaw, moving, is_a and held > 0.3, 0.35, look)
		_stock_end[i] = {"x": p.x, "z": p.y, "facing": yaw}
	# 사진기: 양말 앞 → 위에서 입구 속 → 흔드는 요정 → 둘의 눈 → 썰매 너머 산타 → 넓게
	var D: Vector3 = Vector3(to_cam.x, 0, to_cam.y)
	var av: Vector3 = Vector3(a_spot.x, 0, a_spot.y)
	var m: Vector2 = a_spot.lerp(b_spot, 0.5) if ib >= 0 else a_spot
	var mv: Vector3 = Vector3(m.x, 0, m.y)
	match FinaleScenes.stocking_beat(t):
		"close", "lift":
			_glide(sv + D * 3.0 + Vector3(0.2, 1.3, 0), sv + Vector3(0.35, 0.6 + 0.25 * lift, 0.45), 44.0, frame)
		"peek":
			_glide(mouth + D * 0.6 + Vector3(0, 1.0, 0), mouth, 36.0, frame)
		"shake":
			_glide(av + D * 2.5 + Vector3(0, 1.1, 0), av + Vector3(0, 0.72, 0), 44.0, frame)
		"eyes":
			_glide(mv + D * 2.6 + Vector3(0, 1.05, 0), mv + Vector3(0, 0.75, 0), 40.0, frame)
		"santa":
			_glide(mv + Vector3(1.5, 2.4, 4.4), Vector3(lerpf(m.x, santa_p.x, 0.4), 1.3, lerpf(m.y, santa_p.y, 0.4)), 56.0, frame)
		_:
			_glide(sv + D * 4.2 + Vector3(0.4, 2.3, 0), sv + Vector3(0.6, 0.6, 0.6), 46.0, frame)


## 부드럽게 따라가는 연출 사진기(빈 양말 연출)
func _glide(want: Vector3, look: Vector3, fov: float, frame: float) -> void:
	if not _cam_set:
		var s: Vector3 = Vector3(Finale.STOCKING["x"], 0, Finale.STOCKING["z"])
		_cam_pos = s + Vector3(4.6, 3.2, 3.6)
		_cam_look = s + Vector3(0.4, 0.6, 0.6)
		cine.fov = 46.0
		_cam_set = true
	var k: float = 1.0 - exp(-frame * 3.2)
	_cam_pos = _cam_pos.lerp(want, k)
	_cam_look = _cam_look.lerp(look, k)
	cine.fov = lerpf(cine.fov, fov, k)
	cine.look_at_from_position(_cam_pos, _cam_look)


# ───────────── ③ 네 빛 → 스노글로브 ─────────────

func _draw_lights(t: float) -> void:
	var L: Dictionary = FinaleScenes.CH5_LIGHTS
	var box: Vector2 = _v2(Finale.GIFT_BOX)
	var oi: int = maxi(0, PLAYERS.find(opener))
	var fi: int = 1 - oi
	var spots: Dictionary = {oi: box + Vector2(-0.6, -0.45), fi: box + Vector2(0.6, -0.45)}
	var mv: Vector3 = Vector3(box.x, 0, box.y - 0.45)
	var hands_y: float = 0.95 * ELF_SCALE
	var c: Dictionary = state["craft"]
	var messy: bool = c["crumpled"] or c["bow"] == "lopsided"
	var hide: float = _ez(_seg(t, L["hide"]))
	var g0: float = L["globe"][0]
	var sock: bool = t >= float(L["stocking"][0])
	globe.visible = t >= g0
	for i: int in [oi, fi]:
		var p: Vector2 = spots[i]
		var o: Vector2 = spots[fi if i == oi else oi]
		# 선물을 본다 → (망쳤으면) 마주 본다 → 빛 → 손 위 스노글로브 → 산타 쪽을 슬쩍
		var yaw: float = _yaw_to(p, box)
		if messy and t > 0.7 and t < 1.6:
			yaw = _yaw_to(p, o)
		if t >= float(L["glow"][1]):
			yaw = _yaw_to(p, box + Vector2(0, 1.0))
		if t >= g0:
			yaw = 0.0 if i == oi else _yaw_to(p, o)
		yaw = lerp_angle(yaw, _yaw_to(p, _v2(Finale.SANTA_AWAY)), hide)
		var look: float = 0.3
		if t < float(L["glow"][0]):
			look += 0.55 * _ez(_seg(t, [1.4, 1.9])) if messy else 0.35 * maxf(0.0, sin(_seg(t, [0.6, 1.6]) * TAU))
		elif t < g0:
			look = 0.0
		_pose_elf(i, p, yaw, false, t >= g0 if i == oi else sock, 0.4, look)
		if i == oi and t >= g0:
			globe.scale = Vector3.ONE * GLOBE_SCALE * (0.2 + 0.8 * _ez(_seg(t, L["globe"])))
			_in_hands(globe, i)
			globe.position += Vector3(sin(yaw) * 0.16, -0.12, cos(yaw) * 0.16)  # 얼굴을 가리지 않게
			globe.position = globe.position.lerp(_behind(i), hide)
		elif i == fi and sock:
			# 빨간 양말을 살짝 들어 보인다
			stocking.scale = Vector3.ONE * 0.55
			_in_hands(stocking, i)
	santa.act("Inspect")
	santa.look(0.0)
	_put_santa(_v2(Finale.SANTA_AWAY), Finale.SANTA_AWAY["facing"], false)
	bag.set_open(0.0)
	stocking.set_open(0.0)
	for id: String in scraps:
		(scraps[id] as Node3D).visible = false
	# 선물 상자: 틈에서 빛 → 뚜껑이 들린다 → 빛 속으로 작아진다
	var shrink: float = _ez(_seg(t, [L["merge"][0], g0]))
	gift_box.visible = t < g0
	gift_box.scale = Vector3.ONE * maxf(0.001, BOX_SCALE * (1.0 - shrink))
	gift_box.set_look({
		"wrap": 1.0, "crumpled": c["crumpled"], "bow": c["bow"], "ribbon": 1.0,
		"glow": _ez(_seg(t, [float(L["glow"][0]) - 0.3, L["glow"][1]])) * (1.0 - shrink),
		"lid": _ez(_seg(t, [float(L["glow"][0]) + 0.35, float(L["glow"][1]) + 0.3])),
	})
	# 네 빛: 상자에서 차례로 떠올라 나란히 섰다가 손 위에서 포개진다
	var merge: float = _ez(_seg(t, L["merge"]))
	var center: Vector3 = Vector3(spots[oi].x, hands_y, spots[oi].y + 0.35)
	var lit: int = 0
	for i: int in LIGHT_KINDS.size():
		var k: float = _seg(t, L[LIGHT_KINDS[i]])
		var l: FinaleProps.GiftLight = lights[i]
		l.visible = k > 0.0 and t < float(L["globe"][1])
		if k > 0.0:
			lit += 1
		if not l.visible:
			continue
		var u: float = i - 1.5
		var at: Vector3 = mv + Vector3(u * 1.15, hands_y + 1.0 - absf(u) * 0.28 + sin(t * 1.6 + i) * 0.06, 0.1)
		l.position = Vector3(box.x, 0.6, box.y).lerp(at, _ez(k * 1.4)).lerp(center, merge)
		l.rotation.x = 1.0 if i == 0 else 0.0  # 스케치북은 펼친 면을 보여 준다
		l.rotation.y = sin(t * 0.8 + i) * 0.7 + merge * 5.0
		l.scale = Vector3.ONE * 1.5 * (1.0 - 0.85 * merge)
		l.set_state(_ez(k * 1.6), 1.0 - _ez(_seg(t, L["globe"])), t)
	# 빛이 하나 켜질 때마다 종소리
	if lit > _chimed:
		_chimed = lit
		sfx.play("chime")
	var gl: Array = L["glimpse"]
	globe.update(elapsed, _ez(_seg(t, [gl[0], float(gl[0]) + 0.8])) * (1.0 - _ez(_seg(t, [gl[1], float(gl[1]) + 0.6]))))
	# 사진기: 선물 → 떠오르는 빛 → 손바닥 스노글로브 → 둘이 산타 쪽을
	match FinaleScenes.lights_beat(t):
		"look":
			cine.fov = 38.0
			cine.look_at_from_position(Vector3(box.x + 0.4, 1.5, box.y + 3.2), Vector3(box.x, 0.85, box.y - 0.2))
		"glimpse":
			var gp: Vector3 = globe.global_position
			cine.fov = 26.0
			cine.look_at_from_position(gp + Vector3(0.25, 0.42, 1.1), gp + Vector3(0, 0.17, 0))
		"stocking", "hide", "done":
			cine.fov = 46.0
			cine.look_at_from_position(mv + Vector3(-1.4, 2.0, 4.0), mv + Vector3(0.9, 0.9, -1.2))
		_:
			cine.fov = 50.0
			cine.look_at_from_position(mv + Vector3(0.3, 1.5, 3.9), mv + Vector3(0, 1.0 + 0.6 * _ez(_seg(t, L["sketchbook"])), -0.2))


# ───────────── ④ 찰칵 → 사진 나눠 주기 ─────────────

func _draw_snap(t: float) -> void:
	var P: Dictionary = FinaleScenes.CH5_SNAP
	tripod.set_lamp(false)
	var n: int = PLAYERS.size()
	var h0: float = P["handout"][0]
	var h1: float = P["handout"][1]
	for i: int in n:
		var p: Vector2 = _v2(state["players"][i])
		var got: bool = t >= h0 + (h1 - h0) / n * (i + 0.6)
		_pose_elf(i, p, _yaw_to(p, _v2(photo["camera"])) if t < h0 else _yaw_to(p, _v2(santa_at)), false, got, 0.34)
		cards[i].visible = got
		if got:
			_in_hands(cards[i], i)
		if state["globe"] != null and state["globe"]["holder"] == PLAYERS[i]:
			_hide_globe(i)
	globe.update(elapsed, 0.0)
	# 산타: 요정마다 앞에 서서 한 장씩 → 썰매로
	var front: Callable = func(i: int) -> Vector2: return _v2(state["players"][i]) + Vector2(0.2, -1.1)
	var sp: Vector2 = _v2(photo["santa"])
	var yaw: float = photo["santa"]["facing"]
	var moving: bool = false
	if t >= float(P["toSleigh"][0]):
		var from: Vector2 = front.call(n - 1)
		var k: float = _ez(_seg(t, P["toSleigh"]))
		sp = from.lerp(_v2(Finale.SANTA_SPOT), k)
		yaw = _yaw_to(from, _v2(Finale.SANTA_SPOT))
		moving = k < 1.0
	elif t >= h0:
		var kk: float = _seg(t, P["handout"]) * n
		var i: int = mini(n - 1, int(kk))
		var prev: Vector2 = sp if i == 0 else front.call(i - 1)
		var next: Vector2 = front.call(i)
		var k: float = _ez(minf(1.0, (kk - i) * 1.8))
		sp = prev.lerp(next, k)
		moving = k < 1.0
		yaw = _yaw_to(prev, next) if moving else _yaw_to(sp, _v2(state["players"][i]))
	santa.act("")
	santa.look(0.0)
	_put_santa(sp, yaw, moving)
	# 사진기 구도로 찍는다: 이번 프레임에 그리고 다음 프레임에 거둔다
	if _photo_step == 0:
		photo_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
		_photo_step = 1
	elif _photo_step == 1:
		_photo_step = 2
		sfx.play("click")
		_take_photo()
	var cb: Array = P["card"]
	card_view.set_state(_ez(_seg(t, [cb[0], float(cb[0]) + 0.5])) * (1.0 - _ez(_seg(t, [float(cb[1]) - 0.5, cb[1]]))), maxf(0.0, 1.0 - t / 0.5))
	var c: Dictionary = photo["camera"]
	cine.fov = 50.0
	cine.look_at_from_position(Vector3(float(c["x"]) + 3.6, 3.6, float(c["z"]) - 1.5), Vector3((float(c["tx"]) + float(Finale.SANTA_SPOT["x"])) / 2.0, 1.2, (float(c["tz"]) + float(Finale.SANTA_SPOT["z"])) / 2.0 + 2.0))
	fade_rect.color.a = smoothstep(float(P["end"]) - END_FADE, float(P["end"]), t)
	if t >= float(P["end"]) and not _done:
		_done = true
		finished.emit()


## 찍힌 그림을 큰 카드와 손에 든 작은 사진에 붙인다(화면 없는 시험에서는 빈 사진)
func _take_photo() -> void:
	if DisplayServer.get_name() != "headless":
		var img: Image = photo_vp.get_texture().get_image()
		if img != null and not img.is_empty():
			img.generate_mipmaps()
			card_view.tex = ImageTexture.create_from_image(img)
	var pm: PlaneMesh = PlaneMesh.new()
	pm.size = Vector2(0.3, 0.22)
	for c: Node3D in cards:
		var m: StandardMaterial3D = Shapes.mat("#ffffff")
		m.albedo_texture = card_view.tex
		Shapes.put(c, pm, m, Vector3(0, 0.012, -0.015))
		Shapes.cast_shadows(c, false)


# ───────────── 시험·촬영 ─────────────

func debug_place(id: String, x: float, z: float, facing: float = PI) -> void:
	state = JS.with_(state, {
		"players": (state["players"] as Array).map(func(p: Dictionary) -> Dictionary: return JS.with_(p, {"x": x, "z": z, "facing": facing}) if p["id"] == id else p),
		"items": (state["items"] as Array).map(func(i: Dictionary) -> Dictionary: return JS.with_(i, {"x": x, "z": z}) if i["carriedBy"] == id else i),
	})
	snap_camera = true


## 단계 건너뛰기: ready(준비 끝, 양말 남음) · craft(조각) · wrap(포장) · ribbon(리본) · photo(단체사진)
func debug_stage(stage: String) -> void:
	var n: int = ["ready", "craft", "wrap", "ribbon", "photo"].find(stage)
	var s: Dictionary = JS.with_(state, {"items": [], "bellsHung": true, "brushed": ["A", "B"], "reined": ["a", "b"], "sackLoaded": true})
	for id: String in Finale.RUDOLPH_IDS:
		herd_at[id] = _spot(Finale.RUDOLPH_HITCH[id])
	var c: Dictionary = s["craft"]
	if n >= 1:
		s = JS.with_(s, {"peeked": ["p0", "p1"]})
		santa_at = _spot(Finale.SANTA_AWAY)
	if n >= 2:
		var sc: Dictionary = {}
		for id: String in Finale.SCRAPS:
			sc[id] = "box"
		c = JS.with_(c, {"scraps": sc})
	if n >= 3:
		c = JS.with_(c, {"wrap": Finale.CRAFT["wrap"], "wrapped": true})
	if n >= 4:
		c = JS.with_(c, {"bow": "neat"})
		s = JS.with_(s, {"opened": true, "opener": "p0", "globe": {"holder": "p0", "x": 0.0, "z": 0.0}})
		santa_at = _spot(photo["santa"])
	state = JS.with_(s, {"craft": c})
	snap_camera = true

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	# 5장: 가방·사진 연출 없이 6장으로(스노글로브는 1P 손에)
	if _done:
		return
	_done = true
	opener = PLAYERS[0]
	carried_by = opener
	finished.emit()
