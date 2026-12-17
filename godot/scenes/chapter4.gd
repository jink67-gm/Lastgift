# 4장: 할머니의 트리에 다시 불이 켜지면(웹판 src/game/chapter4.ts). 한 키보드 두 요정(1P WASD·E, 2P 방향키·Enter).
# 판정은 규칙 코어 Chapter4(60Hz 고정 간격), 이 스크립트는 화면만 그린다.
# 놀이: 언 창고 문을 함께 밀어 공구함 → 눈더미를 파 끊긴 연장선을 찾아 함께 맞대고 테이프 → 퓨즈 → 콘센트 눈 털고 꽂기
#   → 검사기로 나간 전구 찾기 → 새 전구 → 트리 양쪽 스위치를 시간 안에 둘 다.
# 시작: 산타 앞 봉투의 사진 두 장(EnvelopeView) → 같은 구도의 마당에서 할머니가 스위치를 눌러 본다(TreePhoto.TREE_INTRO).
# 끝: 트리에 불 → 가족사진 → 작년 사진과 포개진다(TreePhoto.TREE_END).
# 장소는 scripts/view/chapter4_place.gd. 아직: 팀 시간·체크포인트, 터치 단추, 여러 기기. F3: 충돌체 선(개발 도구).
extends Node3D

signal finished

const CAMERA_YAW: float = PI / 4
const CAMERA_PITCH: float = PI / 6
const CAM_DIST: float = 60.0
const ELF_SCALE: float = 1.2
## 정원 안에서는 조금 더 가까이
const VIEW_K_GARDEN: float = 0.88
const SIM_DT: float = 1.0 / 60.0
const ACCEL_SEC: float = 0.06
## 처음 몇 초: 담장길~트리 꼭대기 / 정원문을 처음 지나면 트리와 집
const WIDE_VIEW_H: float = 32.0
const ESTABLISH_S: float = 13.0
const ESTABLISH_SEC: float = 3.0
const REVEAL_S: float = 24.0
const REVEAL_SEC: float = 2.6
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686
const PLAYERS: Array[String] = ["p0", "p1"]
const PHOTO_SIZE: Vector2i = Vector2i(800, 600)
const PHOTO_FOV: float = 66.0
const END_FOV: float = 42.0
## 끝 장면 사진기를 왼쪽으로 비켜 사진기·문기둥이 가족을 가리지 않게
const END_SIDE: float = 1.0
const BAR_TINT: Color = Color("#ffd84a")
## 꾹 누르는 일 → 요정 동작 [동작, 빠르기]
const HOLD_CLIP: Dictionary = {
	"push": ["Push", 1.0], "dig": ["HandDig", 1.1], "grip": ["Interact", 0.6], "tape": ["Unlock", 1.3],
	"fuse": ["Unlock", 1.0], "brush": ["Interact", 1.5], "bulb": ["Unlock", 0.9],
}

## 시작 장면(봉투·할머니)을 보여 줄지(시험은 끈다)
var with_videos: bool = true

var state: Dictionary
var place: Chapter4Place
var keys: Array[KeyState] = []
var eased: Dictionary = {}
var elves: Array[LittleElfView] = []
var rings: Array[MeshInstance3D] = []
var bars: Array[StaminaBar] = []
var toolbox: Chapter4Props.Toolbox
var tester: Chapter4Props.Tester
## 들 것: id → {v, span}
var things: Dictionary = {}
var dead_glow: MeshInstance3D
var grandma: PersonView
var kids: Array[PersonView] = []
var hold_tween: GiftModels.HoldTween = GiftModels.HoldTween.new()
var tracks: SnowTracks
var snow: Snowfall
var fader: OcclusionFader
var fx: PlayFx
var sfx: Sfx
var camera: Camera3D
var end_cam: Camera3D
var colliders_view: MeshInstance3D
var hud: CanvasLayer
var controls: ControlsView
var quest: QuestView
var fade_rect: ColorRect
var timer_bar: TimerBar

var cam_target: Vector3
var cam_offset: Vector3
var view_h: float = WIDE_VIEW_H
var establish: float = ESTABLISH_SEC
var reveal: float = 0.0
var aspect: float = 16.0 / 9.0
var snap_camera: bool = false
var acc: float = 0.0
var elapsed: float = 0.0
var events: Array = []
var shown: Dictionary = {}
var act_at: Dictionary = {}
## 일이 일어난 시각(문·상자·꽂기·검사·전구·눈더미)
var at_ev: Dictionary = {}
var dug_at: Array[float] = [-9.0, -9.0, -9.0]
var gate_open: float = 0.0
var intro_fade: float = 0.8

## 시작 장면 단계: ""(놀이) · "photos" · "envelope" · "scene"
var intro: String = ""
var intro_t: float = 0.0
var envelope: EnvelopeView = null
var _skip: Button = null
## 할머니 사진기
var photo_vp: SubViewport
var photo_cam: Camera3D
var photos: Dictionary = {}
var _grab: String = ""

## 끝 장면 시각(초). -1이면 아직
var ending: float = -1.0
var stack: EnvelopeView.PhotoStack = null
var _s0: Dictionary = {}


## 스위치 남은 시간 막대(화면 위 가운데)
class TimerBar:
	extends Control
	var left: float = 1.0

	func _init() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		set_anchors_preset(Control.PRESET_CENTER_TOP)
		offset_left = -180.0
		offset_right = 180.0
		offset_top = 26.0
		offset_bottom = 56.0
		visible = false

	func _pill(r: Rect2, c: Color) -> void:
		var sb: StyleBoxFlat = StyleBoxFlat.new()
		sb.bg_color = c
		sb.set_corner_radius_all(int(r.size.y / 2.0))
		draw_style_box(sb, r)

	func _draw() -> void:
		var r: Rect2 = Rect2(Vector2.ZERO, size)
		_pill(r, Color.WHITE)
		_pill(r.grow(-3.0), Color("#1b2433"))
		var f: Rect2 = r.grow(-6.0)
		f.size.x = maxf(f.size.y, f.size.x * left)
		_pill(f, Color("#e0342f") if left < 0.3 else BAR_TINT)


func _ready() -> void:
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(CAMERA_PITCH), sin(CAMERA_PITCH), cos(CAMERA_YAW) * cos(CAMERA_PITCH)) * CAM_DIST
	cam_target = Chapter4Place.at(ESTABLISH_S, 0)
	_light()
	place = Chapter4Place.new("normal")
	add_child(place)
	tracks = SnowTracks.new()
	add_child(tracks)
	snow = Snowfall.new()
	snow.set_count(Quality.snow_count("normal", false) * Snowfall.PLAY_K)
	add_child(snow)
	fx = PlayFx.new()
	add_child(fx)
	sfx = Sfx.new()
	add_child(sfx)
	state = Chapter4.create_chapter4(PLAYERS)
	_build_actors()
	_build_cameras()
	StaticBatch.create(place)
	fader = OcclusionFader.create(self)
	colliders_view = ColliderView.build(Chapter4.CH4_COLLIDERS)
	colliders_view.visible = false
	add_child(colliders_view)
	for seat: String in ["p1", "p2"]:
		var k: KeyState = KeyState.new(KeyState.keymap(seat))
		keys.append(k)
		KeyboardHub.attach(k)
	get_viewport().size_changed.connect(_resize)
	_resize()
	_draw(0.0)
	if with_videos:
		_begin_intro()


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
	moon.directional_shadow_max_distance = 110.0
	add_child(moon)
	moon.look_at_from_position(Vector3(-8, 16, 6), Vector3.ZERO)


func _hat(i: int) -> Color:
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	return Color((looks[i] as Dictionary)["hat"])


func _actor(path: String) -> Node3D:
	var n: Node3D = (load("res://scenes/characters/%s.tscn" % path) as PackedScene).instantiate() as Node3D
	add_child(n)
	return n


func _thing(id: String, v: Node3D, scl: float, span: float) -> void:
	v.scale = Vector3.ONE * ELF_SCALE * scl
	add_child(v)
	Shapes.cast_shadows(v)
	things[id] = {"v": v, "span": span}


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
		var r: MeshInstance3D = GiftModels.target_ring()
		(r.material_override as StandardMaterial3D).albedo_color = Color(_hat(i), 0.9)
		add_child(r)
		rings.append(r)
		var b: StaminaBar = StaminaBar.new()
		b.visible = false
		hud.add_child(b)
		bars.append(b)
	toolbox = Chapter4Props.Toolbox.new()
	tester = Chapter4Props.Tester.new()
	_thing("toolbox", toolbox, 1.0, 0.6)
	_thing("tape", Chapter4Props.tape(), 1.3, 0.25)
	_thing("fuse", Chapter4Props.fuse(), 1.3, 0.25)
	_thing("tester", tester, 1.2, 0.25)
	_thing("bulb", Chapter4Props.bulb(), 1.5, 0.25)
	# 나간 전구 표시: 가지에 가려도 보이는 붉은 깜박임
	var q: QuadMesh = QuadMesh.new()
	q.size = Vector2.ONE * 0.85
	var gm: StandardMaterial3D = Shapes.additive(Shapes.glow_texture(), Color("#ff6a3a"), true)
	gm.no_depth_test = true
	dead_glow = Shapes.put(self, q, gm, place.dead_at)
	dead_glow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	grandma = _actor("grandma") as PersonView
	for n: String in ["jiwoo", "yuna_person", "minjae"]:
		kids.append(_actor(n) as PersonView)
	_people(false)
	timer_bar = TimerBar.new()
	hud.add_child(timer_bar)
	fade_rect = ColorRect.new()
	fade_rect.color = Color(0, 0, 0, 0)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.add_child(fade_rect)


func _people(on: bool) -> void:
	grandma.visible = on
	for k: PersonView in kids:
		k.visible = on


func _build_cameras() -> void:
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.1
	camera.far = 700.0
	add_child(camera)
	camera.current = true
	end_cam = Camera3D.new()
	end_cam.near = 0.1
	end_cam.far = 700.0
	add_child(end_cam)
	photo_vp = SubViewport.new()
	photo_vp.size = PHOTO_SIZE
	photo_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(photo_vp)
	photo_cam = Camera3D.new()
	photo_cam.fov = PHOTO_FOV
	photo_cam.far = 700.0
	photo_vp.add_child(photo_cam)
	photo_cam.current = true
	_photo_view(photo_cam)


## 할머니 사진기 구도(렌즈 바로 앞)
func _photo_view(c: Camera3D) -> void:
	var aim: Vector3 = place.tree.position + Vector3(0, 4.5, 0)
	var d: Vector3 = place.tree.position - place.tripod.position
	c.fov = PHOTO_FOV
	c.look_at_from_position(place.lens() + Vector3(d.x, 0, d.z).normalized() * 0.5, aim)


func _resize() -> void:
	var s: Vector2 = get_viewport().get_visible_rect().size
	aspect = s.x / maxf(s.y, 1.0)


func _unhandled_key_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k == null or not k.pressed or k.echo:
		return
	if k.physical_keycode == KEY_F3:
		colliders_view.visible = not colliders_view.visible
	elif k.physical_keycode == KEY_ESCAPE and intro == "scene":
		_end_intro()


# ───────────── 판정 ─────────────

func _player(id: String) -> Dictionary:
	return JS.find_by(state["players"], "id", id)


func _input_of(i: int, live: bool) -> Dictionary:
	var it: Intent = controls.with_touch(i, keys[i].sample())
	if not live:
		return {"move": {"x": 0.0, "y": 0.0}, "actionDown": false, "actionHeld": false}
	return {"move": {"x": it.move.x, "y": it.move.y}, "actionDown": it.action_down, "actionHeld": it.action_held}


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
	if intro != "":
		for k: KeyState in keys:
			k.sample()  # 시작 장면 중에 누른 키가 놀이로 새지 않게
		controls.hide_hints()
		_draw_intro(frame)
		return
	acc += frame
	var live: bool = not state["complete"]
	var inputs: Dictionary = {}
	for i: int in PLAYERS.size():
		inputs[PLAYERS[i]] = _input_of(i, live)
	inputs = Net.inputs(inputs, live)
	if Net.is_guest():  # 참가자: 판정은 방장 기기에서. 받은 상태로 그리고 받은 사건으로 소리·연출
		while acc >= SIM_DT:
			acc -= SIM_DT
			elapsed += SIM_DT
		state = Net.apply(state)
		for e: Dictionary in Net.take_events():
			_on_event(e)
	while acc >= SIM_DT:
		var r: Dictionary = Chapter4.step(state, _ease_inputs(inputs), SIM_DT)
		state = r["state"]
		for e: Dictionary in r["events"]:
			_on_event(e)
		for id: String in inputs:
			inputs[id] = JS.with_(inputs[id], {"actionDown": false})
		acc -= SIM_DT
		elapsed += SIM_DT
	Net.publish(state)
	quest.show_quest(Quests.ch4(state))
	_draw(frame)


## 사건 → 효과음
static func sound_of(e: Dictionary) -> String:
	match String(e["type"]):
		"pick", "take":
			return "pick"
		"drop", "stow", "boxOpen":
			return "drop"
		"shedOpen":
			return "thud"
		"dug", "cleared":
			return "snowball"
		"joined", "taped", "fuse", "bulb", "plugged":
			return "ok"
		"probe":
			return "charge"
		"switch":
			return "switch"
		"notYet", "needPower", "blocked":
			return "wrong"
		"timeout":
			return "lost"
		"complete":
			return "complete"
	return ""


func _on_event(e: Dictionary) -> void:
	Net.emit(e)
	events.append(e)
	var type: String = e["type"]
	var snd: String = sound_of(e)
	if snd != "":
		sfx.play(snd)
	at_ev[type] = elapsed
	if type in ["pick", "drop", "take", "stow", "plugged", "probe"]:
		act_at[str(e.get("playerId", ""))] = elapsed
	match type:
		"dug":
			var i: int = e["mound"]
			dug_at[i] = elapsed
			_puff(Chapter4.MOUNDS[i], 0.3, 18)
		"shedOpen":
			_puff(Chapter4.SHED_DOOR, 0.4, 14)
		"cleared":
			_puff(Chapter4.OUTLET, 0.9, 10)
		"joined", "taped":
			_sparkle(Chapter4.BREAK, 0.3)
		"fuse":
			_sparkle(Chapter4.PLUG_AT, 0.3)
		"plugged":
			_sparkle(Chapter4.OUTLET, 0.9)
		"bulb":
			fx.sparkle(place.dead_at.x, place.dead_at.y, place.dead_at.z, 14, 0.5, Color("#9fc4ff"))
		"entered":
			reveal = REVEAL_SEC
		"complete":
			if ending < 0.0:
				_begin_ending()


func _puff(p: Dictionary, y: float, n: int) -> void:
	var v: Vector3 = Chapter4Place.lane(p, y)
	fx.puff(v.x, v.y, v.z, n)


func _sparkle(p: Dictionary, y: float) -> void:
	var v: Vector3 = Chapter4Place.lane(p, y)
	fx.sparkle(v.x, v.y, v.z, 12, 0.5, Color("#ffd98a"))


# ───────────── 그리기 ─────────────

func _since(type: String) -> float:
	return elapsed - float(at_ev.get(type, -99.0))


func _ramp(type: String, dur: float) -> float:
	return clampf(_since(type) / dur, 0.0, 1.0)


func _follow(id: String, x: float, z: float, yaw: float, k: float) -> Dictionary:
	var v: Dictionary = shown.get(id, {})
	if v.is_empty() or XZ.hypot(float(v["x"]) - x, float(v["z"]) - z) > 3.0:
		v = {"x": x, "z": z, "yaw": yaw}
		shown[id] = v
		return v
	v["x"] = float(v["x"]) + (x - float(v["x"])) * k
	v["z"] = float(v["z"]) + (z - float(v["z"])) * k
	v["yaw"] = float(v["yaw"]) + wrapf(yaw - float(v["yaw"]), -PI, PI) * k
	return v


func _draw(frame: float) -> void:
	fx.update(frame)
	tracks.update(elapsed)
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	intro_fade = maxf(0.0, intro_fade - frame)
	for p: Dictionary in state["players"]:
		if float(DataLane.to_lane(p)["s"]) > 11.5:
			gate_open = minf(1.0, gate_open + frame * 1.6)
			break
	place.set_gate(gate_open)
	if ending >= 0.0:
		_draw_fixings()
		_draw_ending(frame)
		fader.update([], -end_cam.global_basis.z, frame)
		snow.update(frame, place.tree.position.x, place.tree.position.z, 24.0, 18.0 / vh)
		return
	_draw_play(frame)
	_draw_fixings()
	_draw_camera(frame)
	snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	var pts: Array = []
	for p: Dictionary in state["players"]:
		pts.append(Vector3(p["x"], 0.5 * ELF_SCALE, p["z"]))
		pts.append(Vector3(p["x"], 1.05 * ELF_SCALE, p["z"]))
	fader.update(pts, -camera.global_basis.z, frame)
	fade_rect.color.a = intro_fade / 0.8


## 꾹 누르는 일의 자리(길 좌표)
static func hold_target(kind: String, key: String) -> Dictionary:
	match kind:
		"push":
			return Chapter4.SHED_DOOR
		"dig":
			return Chapter4.MOUNDS[int(key)]
		"grip":
			return Chapter4.CORD_ENDS[key]
		"tape":
			return Chapter4.BREAK
		"fuse":
			return Chapter4.PLUG_AT
		"brush":
			return Chapter4.OUTLET
	return Chapter4.DEAD_BULB


## 지금 할 수 있는 일의 발밑 고리 자리: {x, z, k(크기)} 또는 빈 사전
func _ring_at(a: Dictionary) -> Dictionary:
	var l: Dictionary
	var k: float = 1.0
	match String(a["kind"]):
		"pick":
			var it: Dictionary = JS.find_by(state["items"], "id", a["itemId"])
			return {"x": it["x"], "z": it["z"], "k": 0.8}
		"take":
			return {"x": state["box"]["x"], "z": state["box"]["z"], "k": 0.9}
		"hold":
			l = hold_target(a["hold"], a["key"])
			if a["hold"] == "dig":
				k = 2.0
			elif a["hold"] == "push":
				# 문 앞에 쌓인 눈에 묻히지 않게 앞으로 당긴다
				l = {"s": float(l["s"]) - 0.5, "t": l["t"]}
				k = 1.5
		"plugIn":
			l = Chapter4.PLUG_AT
		"probe":
			l = Chapter4.JUNCTION
		"switch":
			l = Chapter4.SWITCHES[a["id"]]
		_:
			return {}
	var w: Dictionary = DataLane.w(l["s"], l["t"])
	return {"x": w["x"], "z": w["z"], "k": k}


func _draw_play(frame: float) -> void:
	var kf: float = 1.0 - exp(-frame * 22.0)
	var ps_list: Array = state["players"]
	for i: int in ps_list.size():
		var p: Dictionary = ps_list[i]
		var id: String = p["id"]
		var e: LittleElfView = elves[i]
		var ps: Dictionary = _follow(id, p["x"], p["z"], p["facing"], kf)
		var h: Variant = state["hold"].get(id)
		if h != null:
			# 꾹 누르는 동안은 하는 일 쪽을 본다
			var tg: Vector3 = Chapter4Place.lane(hold_target(h["kind"], h["key"]))
			ps["yaw"] = float(ps["yaw"]) + wrapf(atan2(tg.x - float(ps["x"]), tg.z - float(ps["z"])) - float(ps["yaw"]), -PI, PI) * kf
		e.position = Vector3(ps["x"], 0, ps["z"])
		e.rotation = Vector3(0, ps["yaw"], 0)
		var held: Dictionary = JS.find_by(state["items"], "carriedBy", id)
		var since: float = elapsed - float(act_at.get(id, -9.0))
		var pose: Dictionary = {"carry": "none" if held.is_empty() else "light", "act": since / 0.35 if since >= 0.0 and since < 0.35 else 0.0, "tired": false}
		if not held.is_empty():
			pose["span"] = things[held["id"]]["span"]
		e.animate(elapsed, p["moving"], pose)
		if h != null:
			var hc: Array = HOLD_CLIP[h["kind"]]
			e.act(hc[0], {"speed": hc[1]})
		else:
			e.act("")
		tracks.walk(id, ps["x"], ps["z"], false, elapsed)
		# 할 수 있는 일의 고리
		var plan: Dictionary = Chapter4.plan_action(state, id)
		controls.hint(i, ActionIcons.of_ch4(plan))
		var at: Dictionary = _ring_at(plan) if h == null else {}
		rings[i].visible = not at.is_empty()
		if rings[i].visible:
			rings[i].position = Vector3(at["x"], 0.04 + i * 0.005, at["z"])
			rings[i].scale = Vector3.ONE * (float(at["k"]) + sin(elapsed * 6.0) * 0.05)
		# 머리 위 막대(함께 하는 일은 함께 찬 만큼)
		var prog: Variant = Chapter4.hold_progress(state, id)
		bars[i].set_bar((0.0 if prog == null else float(prog)) * 100.0, false, prog != null, BAR_TINT)
		if prog != null:
			bars[i].place(camera.unproject_position(Vector3(ps["x"], 2.2 * ELF_SCALE, ps["z"])), frame)
	_draw_things()
	var left: Variant = Chapter4.timer_left(state)
	timer_bar.visible = left != null
	if left != null:
		timer_bar.left = left
		timer_bar.queue_redraw()


## 들 것: 손 위 / 바닥 / 공구함은 창고 안 → 내려놓은 자리(뚜껑 열림)
func _draw_things() -> void:
	for id: String in things:
		var v: Node3D = things[id]["v"]
		var it: Dictionary = JS.find_by(state["items"], "id", id)
		var idx: int = -1
		if not it.is_empty() and it["carriedBy"] != null:
			idx = PLAYERS.find(str(it["carriedBy"]))
		v.visible = true
		if idx >= 0:
			var ps: Dictionary = shown[PLAYERS[idx]]
			GiftModels.place_on_hands(v, elves[idx].carry_frame(), ps["x"], ps["z"], ps["yaw"], ELF_SCALE)
		elif not it.is_empty():
			GiftModels.place_on_ground(v, it["x"], it["z"])
		elif id == "toolbox" and state["box"] != null:
			GiftModels.place_on_ground(v, state["box"]["x"], state["box"]["z"])
			v.quaternion = Quaternion(Vector3.UP, Chapter4Place.yaw("back") + 0.4)
		elif id == "toolbox" and not state["shed"]["open"]:
			var sd: Dictionary = GameData.get_value("data_chapter4", "SHED")
			v.position = Chapter4Place.at(float(sd["s"]) + 0.15, float(sd["t"]) + 0.25, 0.16)
			v.quaternion = Quaternion(Vector3.UP, Chapter4Place.yaw("back"))
		else:
			v.visible = false
		if not it.is_empty():
			hold_tween.apply(id, v, idx >= 0, elapsed)
	toolbox.set_lid(1.0 - pow(1.0 - _ramp("boxOpen", 0.6), 2) if state["box"] != null else 0.0)


## 어떤 일을 누르는 요정의 id("" = 아무도)
func _holder(kind: String, key: String = "") -> String:
	for id: String in state["hold"]:
		var h: Dictionary = state["hold"][id]
		if h["kind"] == kind and (key == "" or h["key"] == key):
			return id
	return ""


func _prog(id: String) -> float:
	var k: Variant = Chapter4.hold_progress(state, id) if id != "" else null
	return 0.0 if k == null else float(k)


## 고치는 것들: 창고 문·눈더미·연장선·콘센트·이음 상자·전구·스위치
func _draw_fixings() -> void:
	var pushers: int = Chapter4._holders(state, "push").size()
	var shake: float = sin(elapsed * 34.0) if pushers > 0 and pushers < Chapter4.need_for(state) else 0.0
	place.shed.set_state(1.0 - pow(1.0 - _ramp("shedOpen", 0.9), 3) if state["shed"]["open"] else 0.0, float(state["shed"]["push"]) / float(Chapter4.PUSH["sec"]), shake)
	for i: int in place.mounds.size():
		var who: String = _holder("dig", str(i))
		var k: float = 1.0 - clampf((elapsed - dug_at[i]) / 0.45, 0.0, 1.0) if state["mounds"][i] else 1.0 - _prog(who) * 0.35
		place.mounds[i].set_state(k, elapsed if who != "" else 0.0)
	# 연장선: 끊긴 두 끝을 잡으면 다가가고, 맞대면 붙는다 → 플러그는 눈 위 또는 콘센트 구멍
	var join_k: float = 1.0 if state["cord"]["joined"] else float(state["cord"]["grip"]) / float(Chapter4.GRIP["sec"]) * 0.7
	var plug_k: float = _ramp("plugged", 0.5) if state["plugged"] else 0.0
	var ground: Vector3 = Chapter4Place.lane(Chapter4.PLUG_AT, 0.07)
	var pp: Vector3 = ground.lerp(place.socket, plug_k) + Vector3(0, sin(PI * plug_k) * 0.35, 0)
	place.cord.set_state(Chapter4Place.lane(Chapter4.CORD_ENDS["A"], 0.05), Chapter4Place.lane(Chapter4.CORD_ENDS["B"], 0.05), join_k, state["cord"]["taped"], pp)
	place.plug.position = pp - Vector3(0, 0.07, 0)
	var to: Vector3 = Chapter4Place.lane(Chapter4.OUTLET) - ground
	place.plug.rotation = Vector3(0, lerp_angle(atan2(to.x, to.z), Chapter4Place.yaw("back") + 0.35 + PI, plug_k), 0)
	place.plug.set_state(state["fuse"], state["plugged"])
	var brusher: String = _holder("brush")
	place.outlet.set_state(0.0 if state["clear"] else 1.0 - _prog(brusher) * 0.6, elapsed if brusher != "" else 0.0, state["plugged"])
	# 이음 상자·검사기·트리 전구
	var pt: float = _since("probe")
	var probing: bool = pt < 3.6
	place.junction.set_state(state["plugged"], pt if probing else 0.0)
	tester.set_on((1.0 if sin(pt * 18.0) > 0.0 else 0.3) if probing else 0.0)
	var glows: Array = []
	if pt < 4.2 and not state["bulb"]:
		# 검사기 흐름: 빨강·노랑은 끝까지, 파랑은 나간 전구에서 멈춘다
		for l: Array in [["red", 0.0], ["yellow", 1.1], ["blue", 2.2]]:
			var order: Array[int] = place.tree.string_bulbs(l[0])
			var stop: int = order.find(place.dead_i) if l[0] == "blue" else order.size() - 1
			var u: float = (pt - float(l[1])) / 0.9
			if u < 0.0 or u > 1.6:
				continue
			for j: int in mini(stop, int(u * order.size())) + 1:
				glows.append({"i": order[j], "k": maxf(0.0, 1.0 - (u - 1.2) / 0.4) if u > 1.2 and l[0] != "blue" else 0.8})
	var blink: bool = state["found"] and not state["bulb"] and pt > 3.0 and ending < 0.0
	var on: bool = sin(elapsed * 7.0) > 0.0
	if blink:
		glows.append({"i": place.dead_i, "k": 1.0 if on else 0.15, "tint": "#ff5a3a"})
	dead_glow.visible = blink
	(dead_glow.material_override as StandardMaterial3D).albedo_color.a = 0.95 if on else 0.25
	var bulber: String = _holder("bulb")
	if bulber != "":
		glows.append({"i": place.dead_i, "k": _prog(bulber) * 0.6, "tint": "#9fc4ff"})
	place.tree.set_glows(glows)
	place.tree.set_dead(-1 if state["bulb"] else place.dead_i)
	# 새 전구를 끼운 순간 파란 줄이 잠깐 빛난다
	var fb: float = _since("bulb")
	place.tree.set_string("blue", (1.0 - fb / 1.4) * 0.8 if fb < 1.4 else 0.0)
	for id: String in ["A", "B"]:
		(place.switches[id] as Chapter4Props.SwitchPost).set_state(state["switches"][id], Chapter4.powered(state), state["plugged"])


## 앞세워 보여 줄 곳: 정원에 들어서기 전엔 정원문, 들어선 뒤엔 다음 일거리 쪽
func _goal() -> Dictionary:
	if not state["entered"]:
		return DataLane.w(float(Chapter4.GARDEN["front"]) + 2.0, 0)
	if not state["shed"]["open"]:
		return DataLane.w(float(Chapter4.SHED_DOOR["s"]) - 1.5, Chapter4.SHED_DOOR["t"])
	if not state["plugged"]:
		return DataLane.w(29.5, -4.2)
	if not state["bulb"]:
		return DataLane.w(Chapter4.DEAD_BULB["s"], float(Chapter4.DEAD_BULB["t"]) - 1.0)
	return DataLane.w(23.0, 0)


func _draw_camera(frame: float) -> void:
	establish = maxf(0.0, establish - frame)
	reveal = maxf(0.0, reveal - frame)
	var want: Dictionary
	if reveal > 0.0 or establish > 0.0:
		var c: Vector3 = Chapter4Place.at(REVEAL_S if reveal > 0.0 else ESTABLISH_S, 0)
		want = {"x": c.x, "z": c.z, "viewH": WIDE_VIEW_H}
	else:
		var pts: Array = []
		for p: Dictionary in state["players"]:
			pts.append(XZ.of(p["x"], p["z"]))
		var w: Dictionary = Framing.frame_for(pts, _goal(), aspect, CAMERA_YAW, CAMERA_PITCH)
		# 둘이 멀리 떨어지면(스위치) 화면 밖으로 나가지 않게 줄이지 않는다
		var k_view: float = lerpf(VIEW_K_GARDEN, 1.08, smoothstep(9.0, 11.0, float(w["viewH"]))) if state["entered"] else 1.0
		var held: Dictionary = Framing.dead_zone(XZ.of(cam_target.x, cam_target.z), w)
		want = {"x": held["x"], "z": held["z"], "viewH": float(w["viewH"]) * k_view}
	var bd: Dictionary = Chapter4.CH4_BOUNDS
	var tx: float = clampf(want["x"], bd["minX"], bd["maxX"])
	var tz: float = clampf(want["z"], bd["minZ"], bd["maxZ"])
	var vh: float = want["viewH"]
	var k: float = 1.0 if snap_camera else 1.0 - exp(-frame * 3.0)
	var kz: float = 1.0 if snap_camera else 1.0 - exp(-frame * (4.0 if vh > view_h else 1.2))
	snap_camera = false
	cam_target.x += (tx - cam_target.x) * k
	cam_target.z += (tz - cam_target.z) * k
	view_h += (vh - view_h) * kz
	camera.size = view_h
	camera.look_at_from_position(cam_target + cam_offset, cam_target)


# ───────────── 사람 놓기·사진 ─────────────

static func _ez(x: float) -> float:
	var k: float = clampf(x, 0.0, 1.0)
	return k * k * (3.0 - 2.0 * k)


static func _seg(t: float, span: Array) -> float:
	return clampf((t - float(span[0])) / (float(span[1]) - float(span[0])), 0.0, 1.0)


static func _yaw_to(a: Vector2, b: Vector2) -> float:
	var d: Vector3 = Chapter4Place.at(b.x, b.y) - Chapter4Place.at(a.x, a.y)
	return atan2(d.x, d.z)


static func _ps(o: Dictionary = {}) -> Dictionary:
	return JS.with_(PersonView.STAND, o)


func _put(v: PersonView, p: Vector2, yaw: float, pose: Dictionary) -> void:
	v.position = Chapter4Place.at(p.x, p.y)
	v.rotation = Vector3(0, yaw, 0)
	v.pose(pose, elapsed)


static func _lane2(key: String) -> Vector2:
	var d: Dictionary = GameData.get_value("data_chapter4", key)
	return Vector2(d["s"], d["t"])


## 사진기 옆 할머니 자리
static func _by_tripod() -> Vector2:
	return _lane2("TRIPOD") + Vector2(-0.3, 1.1)


## 사진 속 아이 자리(after 0 → 1: 가운데를 한 자리 비워 준다)
static func _kid_spot(i: int, after: float) -> Vector2:
	var l: Dictionary = TreePhoto.PHOTO_LINE
	return Vector2(l["s"], lerpf(l["before"][i], l["after"][i], after))


static func _grandma_spot() -> Vector2:
	return Vector2(TreePhoto.PHOTO_LINE["s"], TreePhoto.PHOTO_LINE["grandma"])


## 이번 프레임을 할머니 사진기로 찍는다(다음 프레임에 _take_photo가 거둔다)
func _shoot(id: String) -> void:
	_grab = id
	photo_vp.render_target_update_mode = SubViewport.UPDATE_ONCE


func _take_photo() -> void:
	if _grab == "":
		return
	var tex: Texture2D = null
	if DisplayServer.get_name() != "headless":
		var img: Image = photo_vp.get_texture().get_image()
		if img != null and not img.is_empty():
			img.generate_mipmaps()
			tex = ImageTexture.create_from_image(img)
	photos[_grab] = tex
	_grab = ""


## 올해 사진 위 색연필 불빛 자리(사진 기준 0~1)
func _marks() -> PackedVector2Array:
	var out: PackedVector2Array = PackedVector2Array()
	for b: Vector3 in place.tree.bulbs():
		if not photo_cam.is_position_behind(b):
			var u: Vector2 = photo_cam.unproject_position(b) / Vector2(PHOTO_SIZE)
			if Rect2(0, 0, 1, 1).has_point(u):
				out.append(u)
	return out


# ───────────── 시작 장면 ─────────────

func _begin_intro() -> void:
	intro = "photos"
	intro_t = 0.0
	for e: LittleElfView in elves:
		e.visible = false
	for r: MeshInstance3D in rings:
		r.visible = false
	fade_rect.color.a = 1.0
	_photo_view(end_cam)
	end_cam.current = true


func _end_intro() -> void:
	if intro == "":
		return
	intro = ""
	if envelope != null:
		envelope.queue_free()
		envelope = null
	if _skip != null:
		_skip.queue_free()
		_skip = null
	_people(false)
	for c: String in ["red", "blue", "yellow"]:
		place.tree.set_string(c, 0.0)
	for e: LittleElfView in elves:
		e.visible = true
	gate_open = 0.0
	intro_fade = 0.8
	establish = ESTABLISH_SEC
	camera.current = true


func _draw_intro(frame: float) -> void:
	elapsed += frame
	intro_t += frame
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	snow.update(frame, end_cam.position.x, end_cam.position.z, 24.0, 18.0 / vh)
	fader.update([], -end_cam.global_basis.z, frame)
	match intro:
		"photos":
			_intro_photos()
		"envelope":
			_grandma_waits()
			if envelope.update(frame):
				if envelope.skipped:
					_end_intro()
					return
				envelope.queue_free()
				envelope = null
				intro = "scene"
				intro_t = 0.0
				_skip = CinemaPlayer.skip_button()
				_skip.pressed.connect(_end_intro)
				hud.add_child(_skip)
		"scene":
			_intro_scene(intro_t)


func _grandma_waits() -> void:
	var g0: Vector2 = _by_tripod()
	_put(grandma, g0, _yaw_to(g0, _lane2("TRIPOD")), _ps())


## 봉투 속 사진 두 장을 찍는다: 작년(불 켜진 트리 + 가족) → 올해(불 꺼진 트리)
func _intro_photos() -> void:
	var step: int = photos.size() + (1 if _grab != "" else 0)
	var things_on: bool = false
	for id: String in things:
		(things[id]["v"] as Node3D).visible = things_on
	_take_photo()
	if step == 0:
		_people(true)
		place.tree.set_dead(-1)
		place.tree.set_lit(1.0)
		for i: int in kids.size():
			var p: Vector2 = _kid_spot(i, 1.0)
			_put(kids[i], p, _yaw_to(p, _lane2("TRIPOD")), _ps())
		var gs: Vector2 = _grandma_spot()
		_put(grandma, gs, _yaw_to(gs, _lane2("TRIPOD")), _ps())
		_shoot("last")
	elif step == 1:
		_people(false)
		place.tree.set_lit(0.0)
		place.tree.set_dead(place.dead_i)
		_shoot("this")
	else:
		grandma.visible = true
		fade_rect.color.a = 0.0
		intro = "envelope"
		envelope = EnvelopeView.new(photos["last"], photos["this"], _marks())
		hud.add_child(envelope)


## 같은 구도의 마당: 할머니가 스위치를 눌러 보고, 고개를 젓고, 대문을 나선다
func _intro_scene(t: float) -> void:
	var I: Dictionary = TreePhoto.TREE_INTRO
	var g0: Vector2 = _by_tripod()
	var sw: Vector2 = Vector2(Chapter4.SWITCHES["A"]["s"], Chapter4.SWITCHES["A"]["t"])
	var by: Vector2 = sw + Vector2(-1.1, 0.4)
	var tree: Vector2 = _lane2("TREE")
	var front: float = GameData.get_value("data_chapter4", "GARDEN_WALL")["s"]
	var leaving: bool = t >= float(I["leave"][0])
	if t < float(I["toSwitch"][0]):
		_put(grandma, g0, _yaw_to(g0, _lane2("TRIPOD")), _ps({"armR": "reach"}))
	elif t < float(I["toSwitch"][1]):
		_put(grandma, g0.lerp(by, _ez(_seg(t, I["toSwitch"]))), _yaw_to(g0, by), _ps({"walk": elapsed}))
	elif not leaving:
		var shaking: bool = t >= float(I["shake"][0])
		var pose: Dictionary = _ps({"armR": "reach" if t < float(I["flicker"][1]) else "down"})
		if shaking:
			pose["turn"] = sin((t - float(I["shake"][0])) * 7.0) * 0.45 * (1.0 - _seg(t, I["shake"]))
		_put(grandma, by, _yaw_to(by, tree if shaking else sw), pose)
	else:
		var out: Vector2 = Vector2(front + 1.2, 0.2).lerp(Vector2(front - 4.5, 0.6), _seg(t, I["leave"]))
		_put(grandma, out, _yaw_to(Vector2(front + 1.0, 0), Vector2.ZERO), _ps({"walk": elapsed}))
	# 스위치를 눌러도 전구가 아주 잠깐 깜박이다 만다
	var ft: float = t - float(I["flicker"][0])
	var fl: float = 0.35 if ft >= 0.0 and t < float(I["flicker"][1]) and sin(ft * 40.0) > 0.3 else 0.0
	for c: String in ["red", "blue", "yellow"]:
		place.tree.set_string(c, fl)
	(place.switches["A"] as Chapter4Props.SwitchPost).set_state(t >= float(I["press"][0]) + 0.2 and t < float(I["flicker"][1]), false, false)
	place.set_gate(clampf((t - float(I["leave"][0]) + 0.4) * 1.5, 0.0, 1.0))
	# 사진기: 사진 구도 → 스위치 앞의 할머니 → 담장길에서 대문을 나서는 할머니
	if t < float(I["press"][0]) - 0.2:
		_photo_view(end_cam)
	elif not leaving:
		end_cam.fov = END_FOV
		var aim: Vector3 = Chapter4Place.at(by.x, by.y).lerp(Chapter4Place.at(tree.x, tree.y), 0.3)
		end_cam.look_at_from_position(Chapter4Place.at(by.x - 7.0, by.y + 2.0, 2.6), aim + Vector3(0, 2.8, 0))
	else:
		end_cam.fov = END_FOV
		end_cam.look_at_from_position(Chapter4Place.at(front - 8.5, 1.6, 2.4), Chapter4Place.at(front, 0, 2.0))
	fade_rect.color.a = _seg(t, I["fadeOut"])
	if t >= float(I["end"]):
		_end_intro()


# ───────────── 끝 장면: 트리에 불 → 가족사진 ─────────────

func _end_at() -> float:
	return float(TreePhoto.TREE_END["end"]) + 0.6


func _begin_ending() -> void:
	ending = 0.0
	var from: Array[Vector2] = []
	for p: Dictionary in state["players"]:
		var l: Dictionary = DataLane.to_lane(shown.get(p["id"], p))
		from.append(Vector2(l["s"], l["t"]))
	# 놀이 화면(정사영)과 같은 크기로 보이는 거리에서 사진기가 움직이기 시작한다
	var dist: float = view_h / (2.0 * tan(deg_to_rad(END_FOV) / 2.0))
	_s0 = {"elves": from, "target": cam_target, "from": cam_target + cam_offset.normalized() * dist}
	for i: int in rings.size():
		rings[i].visible = false
		bars[i].visible = false
	timer_bar.visible = false
	dead_glow.visible = false
	for id: String in things:
		if id != "toolbox":
			(things[id]["v"] as Node3D).visible = false
	end_cam.current = true


func _draw_ending(frame: float) -> void:
	var before: float = ending
	ending += frame
	if before < _end_at() and ending >= _end_at():
		finished.emit()
	var t: float = ending
	var E: Dictionary = TreePhoto.TREE_END
	place.tree.set_lit(_ez(_seg(t, E["lights"])))
	gate_open = maxf(gate_open, _ez(_seg(t, [2.5, 4.0])))
	_end_elves(t)
	_end_people(t)
	# 타이머 등: 누른 뒤 찰칵까지 점점 빨리 깜박
	var tl: float = t - float(E["timer"][1])
	place.tripod.set_lamp(tl >= 0.0 and t < float(E["shutter"]) and sin(tl * (6.0 + tl * 4.0)) > 0.0)
	# 찰칵 → 올해 사진이 화면을 채운다
	if stack == null and t >= float(E["shutter"]):
		if photos.has("final") or _grab == "final":
			_take_photo()
			for e: LittleElfView in elves:
				e.visible = true
			stack = EnvelopeView.PhotoStack.new(photos["final"], photos.get("last"), float(E["overlay"][0]) - float(E["shutter"]), float(E["overlay"][1]) - float(E["overlay"][0]))
			hud.add_child(stack)
			hud.move_child(fade_rect, -1)
			sfx.play("click")
		else:
			for e: LittleElfView in elves:
				e.visible = false
			_shoot("final")
	if stack != null:
		stack.update(t - float(E["shutter"]))
	# 사진기: 지금 화면 → 할머니 사진기 바로 뒤·위(별까지 다 들어오게)
	var k: float = _ez(t / 2.0)
	var tree: Vector3 = place.tree.position
	var back: Vector3 = Vector3(place.tripod.position.x - tree.x, 0, place.tripod.position.z - tree.z).normalized()
	var eye: Vector3 = place.lens() + back * 6.5 + back.cross(Vector3.UP) * 2.2 * END_SIDE + Vector3(0, 4.2, 0)
	var look: Vector3 = tree + Vector3(0, 3.4 + 1.2 * _ez((t - 2.0) / 3.0), 0)
	end_cam.fov = lerpf(END_FOV, 46.0, k)
	end_cam.look_at_from_position((_s0["from"] as Vector3).lerp(eye, k), (_s0["target"] as Vector3).lerp(look, k))
	fade_rect.color.a = smoothstep(_end_at() - 0.8, _end_at(), t)


## 요정들은 트리 뒤로 숨는다(사진에는 할머니와 아이들만)
func _end_elves(t: float) -> void:
	var froms: Array[Vector2] = _s0["elves"]
	var tree: Vector2 = _lane2("TREE")
	var k: float = _ez(_seg(t, TreePhoto.TREE_END["elvesHide"]))
	for i: int in elves.size():
		var side: float = -0.9 if froms[i].y < froms[1 - i].y else 0.9
		var hide: Vector2 = tree + Vector2(3.4, side)
		var p: Vector2 = froms[i].lerp(hide, k)
		# 트리를 뚫지 않게 둘레로 비켜 간다
		var d: Vector2 = p - tree
		if d.length() < 3.0:
			p = tree + (d.normalized() if d.length() > 0.01 else Vector2(0, signf(side))) * 3.0
		elves[i].position = Chapter4Place.at(p.x, p.y)
		elves[i].rotation = Vector3(0, _yaw_to(froms[i], hide) if k < 1.0 else _yaw_to(hide, _lane2("TRIPOD")), 0)
		elves[i].animate(elapsed, k > 0.0 and k < 1.0, {"carry": "none", "act": 0.0, "tired": false, "crouch": k >= 1.0})
		elves[i].act("")


func _end_people(t: float) -> void:
	var E: Dictionary = TreePhoto.TREE_END
	var tri: Vector2 = _lane2("TRIPOD")
	var front: float = GameData.get_value("data_chapter4", "GARDEN_WALL")["s"]
	var make: float = _ez(_seg(t, E["makeRoom"]))
	for i: int in kids.size():
		var door: Vector2 = Vector2(front - 3.5, -0.6 + i * 0.6)
		var spot: Vector2 = _kid_spot(i, 0.0)
		var ki: float = _ez(_seg(t, [float(E["kidsIn"][0]) + i * 0.35, float(E["kidsIn"][1]) - (2 - i) * 0.2]))
		var moving: bool = (ki > 0.0 and ki < 1.0) or (make > 0.0 and make < 1.0)
		var pose: Dictionary = _ps({"walk": elapsed if moving else 0.0})
		if not moving and ki >= 1.0 and t < float(E["makeRoom"][0]):
			pose["armR"] = "wave" if int(t * 1.3 + i) % 3 == 0 else "down"
		var p: Vector2 = door.lerp(spot, ki) if ki < 1.0 else _kid_spot(i, make)
		kids[i].visible = t >= float(E["kidsIn"][0]) - 0.1
		_put(kids[i], p, _yaw_to(door, spot) if ki < 1.0 else _yaw_to(p, tri), pose)
	# 할머니: 뒤따라 들어와 사진기 앞 → 타이머 → 가운데 자리
	var g0: Vector2 = _by_tripod()
	var gs: Vector2 = _grandma_spot()
	var door: Vector2 = Vector2(front - 3.5, 0)
	grandma.visible = t >= float(E["grandmaIn"][0]) - 0.1
	if t < float(E["grandmaIn"][1]):
		_put(grandma, door.lerp(g0, _ez(_seg(t, E["grandmaIn"]))), _yaw_to(door, g0), _ps({"walk": elapsed}))
	elif t < float(E["toSpot"][0]):
		_put(grandma, g0, _yaw_to(g0, tri), _ps({"armR": "reach"}))
	elif t < float(E["toSpot"][1]):
		var k: float = _ez(_seg(t, E["toSpot"]))
		_put(grandma, g0.lerp(gs, k), _yaw_to(g0, gs) if k < 0.85 else _yaw_to(gs, tri), _ps({"walk": elapsed}))
	else:
		_put(grandma, gs, _yaw_to(gs, tri), _ps())


# ───────────── 시험·촬영 ─────────────

func debug_place(id: String, s: float, t: float, facing: float = PI * 1.25) -> void:
	var w: Dictionary = DataLane.w(s, t)
	state = JS.with_(state, {
		"players": (state["players"] as Array).map(func(p: Dictionary) -> Dictionary: return JS.with_(p, {"x": w["x"], "z": w["z"], "facing": facing}) if p["id"] == id else p),
		"items": (state["items"] as Array).map(func(i: Dictionary) -> Dictionary: return JS.with_(i, {"x": w["x"], "z": w["z"]}) if i["carriedBy"] == id else i),
	})
	snap_camera = true
	establish = 0.0
	reveal = 0.0


## 단계 건너뛰기: open(창고·공구함) · dug · fixed(선·퓨즈·눈 털기) · plugged · found · ready(스위치만 남음)
func debug_stage(stage: String) -> void:
	var n: int = ["open", "dug", "fixed", "plugged", "found", "ready"].find(stage)
	var s: Dictionary = JS.with_(state, {"entered": true, "items": [], "shed": {"open": true, "push": Chapter4.PUSH["sec"]}, "box": DataLane.w(28.2, -6.4)})
	if n >= 1:
		s = JS.with_(s, {"mounds": [true, true, true]})
	if n >= 2:
		s = JS.with_(s, {"cord": {"joined": true, "taped": true, "grip": Chapter4.GRIP["sec"]}, "fuse": true, "clear": true})
	if n >= 3:
		s = JS.with_(s, {"plugged": true})
	if n >= 4:
		s = JS.with_(s, {"found": true})
	if n >= 5:
		s = JS.with_(s, {"bulb": true})
	state = s

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	if state["complete"]:
		return
	state = JS.with_(state, {"complete": true})
	_on_event({"type": "complete"})
