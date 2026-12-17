# 3장: 축구공 주위를 맴도는 콩이(웹판 src/game/chapter3.ts). 한 키보드 두 요정(1P WASD·E, 2P 방향키·Enter).
# 판정은 1단계에서 옮긴 규칙 코어 Chapter3(60Hz 고정 간격), 이 스크립트는 화면만 그린다.
# 놀이: 공을 들고(리본을 좇는 콩이를 피해) 서로 던져 주며 낮은 울타리를 지그재그로 돌아 → 골목 → 민재네 대문 안쪽 동그라미로.
#   콩이가 리본을 물면 잠깐 잡아당기다 처음부터.
# 시작 영상 intro3. 끝 장면(36초, Adoption 시간표): 콩이가 민재네 식구가 된다. 요정들은 대문 뒤에 숨어 지켜본다.
# 장소는 scripts/view/chapter3_place.gd·minjae_house.gd. 아직: 팀 시간·체크포인트, 터치 단추, 여러 기기.
# F3: 충돌체 선 켜고 끄기(개발 도구).
extends Node3D

signal finished

const CAMERA_YAW: float = PI / 4
const CAMERA_PITCH: float = PI / 6
const CAM_DIST: float = 60.0
const ELF_SCALE: float = 1.2
## 울타리 양쪽(던질 사람과 받을 사람)이 한 화면에 들어오게
const VIEW_K: float = 1.15
const SIM_DT: float = 1.0 / 60.0
const ACCEL_SEC: float = 0.06
## 처음 몇 초: 공방 옆문에서 민재네 대문까지 한 화면
const ESTABLISH_S: float = 17.0
const ESTABLISH_VIEW_H: float = 34.0
const ESTABLISH_SEC: float = 3.2
const HAND_Y: float = 0.95 * ELF_SCALE
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686
const PLAYERS: Array[String] = ["p0", "p1"]
const END_FOV: float = 42.0

## 시작 영상을 틀지(시험은 끈다)
var with_videos: bool = true
var cinema: CinemaPlayer = null

var state: Dictionary
var place: Chapter3Place
var keys: Array[KeyState] = []
var eased: Dictionary = {}
var elves: Array[LittleElfView] = []
var rings: Array[MeshInstance3D] = []
var catch_ring: MeshInstance3D
var ball: Node3D
var ball_span: float = 0.0
var ball_scale: float = 1.0
var ball_shadow: MeshInstance3D
var ribbon: MeshInstance3D
var kongi: DogView
var minjae: PersonView
var mom: PersonView
var dad: PersonView
var blanket: MeshInstance3D
var bowl: Node3D
var wake_sign: Sprite3D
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

var cam_target: Vector3
var cam_offset: Vector3
var view_h: float = ESTABLISH_VIEW_H
var establish: float = ESTABLISH_SEC
var aspect: float = 16.0 / 9.0
var snap_camera: bool = false
var acc: float = 0.0
var elapsed: float = 0.0
var events: Array = []
var shown: Dictionary = {}
var act_at: Dictionary = {}
var clip_until: Dictionary = {}
var woke_at: float = -9.0
var bitten_at: float = -9.0
var bitten_who: int = -1
## 끝 장면 시각(초). -1이면 아직
var ending: float = -1.0
var intro_fade: float = 0.8
## 끝 장면을 시작할 때 기억한 것
var _s0: Dictionary = {}


func _ready() -> void:
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(CAMERA_PITCH), sin(CAMERA_PITCH), cos(CAMERA_YAW) * cos(CAMERA_PITCH)) * CAM_DIST
	cam_target = Chapter3Place.at(ESTABLISH_S, 0)
	_light()
	place = Chapter3Place.new("normal")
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
	state = Chapter3.create_chapter3(PLAYERS)
	_build_actors()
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
	StaticBatch.create(place)
	fader = OcclusionFader.create(self)
	colliders_view = ColliderView.build(Chapter3.ELF_COLLIDERS)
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
		_play("intro3", func(_ok: bool) -> void: intro_fade = 0.8)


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


func _ring(color: Color) -> MeshInstance3D:
	var r: MeshInstance3D = GiftModels.target_ring()
	(r.material_override as StandardMaterial3D).albedo_color = Color(color, 0.9)
	add_child(r)
	return r


func _hat(i: int) -> Color:
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	return Color((looks[i] as Dictionary)["hat"])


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
		rings.append(_ring(_hat(i)))
	catch_ring = _ring(Color.WHITE)
	ball = GiftModels.create("ball")
	ball_scale = GiftModels.gift_scale("ball", ELF_SCALE)
	ball.scale = Vector3.ONE * ball_scale
	add_child(ball)
	ball_span = GiftModels.hold_span(ball, ELF_SCALE)
	var sm: StandardMaterial3D = PropKit.basic(Color(Color("#1b2433"), 0.3)).duplicate() as StandardMaterial3D
	sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ball_shadow = Shapes.put(self, Shapes.cyl(0.3, 0.3, 0.004, 18), sm)
	ball_shadow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ribbon = Shapes.put(self, Shapes.box(0.1, 0.035, 1), Shapes.mat("#e8403a", 0.85, 0.0, "#7a1410", 0.4))
	ribbon.visible = false
	kongi = _actor("kongi") as DogView
	minjae = _actor("minjae") as PersonView
	mom = _actor("minjae_mother") as PersonView
	dad = _actor("minjae_father") as PersonView
	for p: PersonView in [minjae, mom, dad]:
		p.visible = false
	blanket = Shapes.put(self, Shapes.box(1.5, 0.04, 1.1), Shapes.mat("#7a9ad4", 1.0))
	blanket.visible = false
	bowl = Node3D.new()
	Shapes.put(bowl, Shapes.cyl(0.26, 0.2, 0.16, 18), Shapes.mat("#e0342f"), Vector3(0, 0.08, 0))
	Shapes.put(bowl, Shapes.cyl(0.22, 0.22, 0.01, 18), Shapes.mat("#9fd3f0", 0.2), Vector3(0, 0.162, 0))
	bowl.visible = false
	add_child(bowl)
	# 콩이가 깰 때 노란 느낌표
	var img: Image = Shapes.image(128, 128, Color(0, 0, 0, 0))
	Shapes.fill_ellipse(img, 64, 64, 60, 60, Color.WHITE)
	Shapes.fill_ellipse(img, 64, 64, 52, 52, Color("#e0a321"))
	Shapes.fill_rect(img, 56, 24, 16, 52, Color.WHITE)
	Shapes.fill_ellipse(img, 64, 94, 9, 9, Color.WHITE)
	wake_sign = Sprite3D.new()
	wake_sign.texture = Shapes.texture(img)
	wake_sign.pixel_size = 1.0 / 128.0
	wake_sign.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	wake_sign.no_depth_test = true
	wake_sign.render_priority = 30
	wake_sign.visible = false
	add_child(wake_sign)
	fade_rect = ColorRect.new()
	fade_rect.color = Color(0, 0, 0, 0)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.add_child(fade_rect)


func _resize() -> void:
	var s: Vector2 = get_viewport().get_visible_rect().size
	aspect = s.x / maxf(s.y, 1.0)


func _unhandled_key_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k != null and k.pressed and not k.echo and k.physical_keycode == KEY_F3:
		colliders_view.visible = not colliders_view.visible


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


## 영상을 틀고, 끝나면(건너뛰어도) then(끝까지 갔나: 못 틀었으면 false)
func _play(clip: String, then: Callable) -> void:
	var c: CinemaPlayer = CinemaPlayer.new(clip)
	cinema = c
	c.ended.connect(func() -> void:
		cinema = null
		c.queue_free()
		then.call(not c.failed))
	add_child(c)


func _process(delta: float) -> void:
	var frame: float = minf(delta, 0.25)
	if cinema != null:
		for k: KeyState in keys:
			k.sample()  # 영상 중에 누른 키가 놀이로 새지 않게
		controls.hide_hints()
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
		var r: Dictionary = Chapter3.step(state, _ease_inputs(inputs), SIM_DT)
		state = r["state"]
		for e: Dictionary in r["events"]:
			_on_event(e)
		for id: String in inputs:
			inputs[id] = JS.with_(inputs[id], {"actionDown": false})
		acc -= SIM_DT
		elapsed += SIM_DT
	Net.publish(state)
	quest.show_quest(Quests.ch3(state))
	_draw(frame)


## 사건 → 효과음
static func sound_of(e: Dictionary) -> String:
	match String(e["type"]):
		"pick", "catch":
			return "pick"
		"drop":
			return "drop"
		"throw":
			return "throw"
		"wake":
			return "switch"
		"bite":
			return "wrong"
		"restart":
			return "lost"
		"complete":
			return "complete"
	return ""


func _on_event(e: Dictionary) -> void:
	Net.emit(e)
	events.append(e)
	var snd: String = sound_of(e)
	if snd != "":
		sfx.play(snd)
	var pid: String = str(e.get("playerId", ""))
	var i: int = PLAYERS.find(pid)
	match String(e["type"]):
		"pick", "drop":
			act_at[pid] = elapsed
		"throw", "catch":
			if i >= 0 and elves[i].act("Throw" if e["type"] == "throw" else "Catch", {"once": true, "fade": 0.1}):
				clip_until[pid] = elapsed + 0.85
			else:
				act_at[pid] = elapsed
		"wake":
			woke_at = elapsed
		"bite":
			bitten_at = elapsed
			bitten_who = i
			if i >= 0:
				elves[i].act("HitRecieve", {"once": true})
		"restart":
			snap_camera = true
			for id: String in PLAYERS:
				tracks.forget(id)
		"complete":
			if ending < 0.0:
				_begin_ending(maxi(i, 0))


# ───────────── 그리기 ─────────────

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
	place.update(elapsed)
	fx.update(frame)
	tracks.update(elapsed)
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	intro_fade = maxf(0.0, intro_fade - frame)
	if ending >= 0.0:
		_draw_ending(frame)
		fader.update([], -camera.global_basis.z, frame)
		snow.update(frame, end_cam.position.x, end_cam.position.z, 30.0, 18.0 / vh)
		fade_rect.color.a = smoothstep(_end_at() - 0.8, _end_at(), ending)
		return
	_draw_play(frame)
	_draw_camera(frame)
	snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	var pts: Array = []
	for p: Dictionary in state["players"]:
		pts.append(Vector3(p["x"], 0.5 * ELF_SCALE, p["z"]))
		pts.append(Vector3(p["x"], 1.05 * ELF_SCALE, p["z"]))
	pts.append(Vector3(state["kongi"]["x"], 0.4, state["kongi"]["z"]))
	fader.update(pts, -camera.global_basis.z, frame)
	# 다시 시작: 리본을 문 뒤 1.1초부터 어두워졌다가 처음 자리에서 밝아진다
	var bk: float = elapsed - bitten_at
	var dark: float = 0.0
	if bk >= 1.1 and bk < 1.6:
		dark = (bk - 1.1) / 0.5
	elif bk >= 1.6 and bk < 2.2:
		dark = 1.0 - (bk - 1.6) / 0.6
	fade_rect.color.a = maxf(dark, intro_fade / 0.8)


func _draw_play(frame: float) -> void:
	var kf: float = 1.0 - exp(-frame * 22.0)
	catch_ring.visible = false
	var ps_list: Array = state["players"]
	var b: Dictionary = state["ball"]
	var kg: Dictionary = state["kongi"]
	for i: int in ps_list.size():
		var p: Dictionary = ps_list[i]
		var id: String = p["id"]
		var e: LittleElfView = elves[i]
		var ps: Dictionary = _follow(id, p["x"], p["z"], p["facing"], kf)
		e.position = Vector3(ps["x"], 0, ps["z"])
		e.rotation = Vector3(0, ps["yaw"], 0)
		var holding: bool = b["carriedBy"] == id
		var since: float = elapsed - float(act_at.get(id, -9.0))
		var pose: Dictionary = {"carry": "light" if holding else "none", "act": since / 0.35 if since >= 0.0 and since < 0.35 else 0.0, "tired": false}
		if holding:
			pose["span"] = ball_span
		e.animate(elapsed, p["moving"], pose)
		if elapsed >= float(clip_until.get(id, -9.0)) and (elapsed - bitten_at > 0.7 or i != bitten_who):
			e.act("")
		tracks.walk(id, ps["x"], ps["z"], false, elapsed)
		var a: Dictionary = Chapter3.plan_action(state, id)
		controls.hint(i, ActionIcons.of_ch3(a))
		rings[i].visible = a["kind"] == "pick"
		rings[i].position = Vector3(b["x"], 0.03 + i * 0.005, b["z"])
		rings[i].scale = Vector3.ONE * (0.8 + sin(elapsed * 6.0) * 0.05)
		if a["kind"] == "throw":
			var to: Dictionary = _player(a["to"])
			catch_ring.visible = true
			(catch_ring.material_override as StandardMaterial3D).albedo_color = Color(_hat(i), 0.9)
			catch_ring.position = Vector3(to["x"], 0.035, to["z"])
			catch_ring.scale = Vector3.ONE * (1.6 + sin(elapsed * 8.0) * 0.12)
	# 공: 손 위 / 포물선 / 땅
	var idx: int = PLAYERS.find(str(b["carriedBy"])) if b["carriedBy"] != null else -1
	ball_shadow.visible = b["flight"] != null
	if idx >= 0:
		var ps2: Dictionary = shown[PLAYERS[idx]]
		GiftModels.place_on_hands(ball, elves[idx].carry_frame(), ps2["x"], ps2["z"], ps2["yaw"], ELF_SCALE)
	elif b["flight"] != null:
		var f: Dictionary = b["flight"]
		var k: float = minf(1.0, float(f["t"]) / float(f["dur"]))
		var d: float = XZ.hypot(float(f["x1"]) - float(f["x0"]), float(f["z1"]) - float(f["z0"]))
		ball.position = Vector3(b["x"], HAND_Y + 4.0 * (1.2 + d * 0.16) * k * (1.0 - k), b["z"])
		ball.rotation = Vector3(k * 9.0, 0, k * 4.0)
		ball_shadow.position = Vector3(b["x"], 0.02, b["z"])
	else:
		GiftModels.place_on_ground(ball, b["x"], b["z"])
	if b["flight"] == null:
		hold_tween.apply("ball", ball, idx >= 0, elapsed)
	# 콩이
	var ks: Dictionary = _follow("kongi", kg["x"], kg["z"], kg["facing"], kf)
	kongi.position = Vector3(ks["x"], 0, ks["z"])
	kongi.rotation = Vector3(0, ks["yaw"], 0)
	var mode: String = kg["mode"]
	if mode == "sleep":
		kongi.play("Idle_2_HeadLow")
	elif mode == "tug":
		kongi.play("Eating", {"speed": 1.8})
	elif kg["moving"]:
		kongi.play("Walk" if mode == "circle" else "Gallop", {"speed": 1.6 if mode == "circle" else 1.2})
	else:
		kongi.play("Idle")
	kongi.wag(0.0 if mode == "sleep" else (1.0 if mode == "tug" else 0.8))
	kongi.nose(0.5 if mode == "chase" and kg["moving"] else 0.0)
	kongi.head(0.0, 0.0)
	kongi.update(frame)
	# 리본: 문 동안 공에서 콩이 입까지 팽팽하게
	ribbon.visible = mode == "tug"
	if ribbon.visible:
		var yaw: float = ks["yaw"]
		var mouth: Vector3 = Vector3(float(ks["x"]) + sin(yaw) * 0.42, 0.45, float(ks["z"]) + cos(yaw) * 0.42)
		var dv: Vector3 = mouth - ball.position
		ribbon.position = (mouth + ball.position) / 2
		ribbon.basis = Basis.looking_at(dv if dv.length() > 0.02 else Vector3.FORWARD) * Basis.from_scale(Vector3(1, 1, maxf(0.05, dv.length())))
	var wk: float = elapsed - woke_at
	wake_sign.visible = wk >= 0.0 and wk < 1.2
	wake_sign.position = Vector3(ks["x"], 1.4 + sin(wk * 12.0) * 0.06, ks["z"])
	place.spot.visible = not state["complete"]


## 처음엔 공방~대문 한 화면 → 요정 둘과 공을 함께
func _draw_camera(frame: float) -> void:
	establish = maxf(0.0, establish - frame)
	var c0: Vector3 = Chapter3Place.at(ESTABLISH_S, 0)
	var want: Dictionary = {"x": c0.x, "z": c0.z, "viewH": ESTABLISH_VIEW_H}
	if establish == 0.0:
		var pts: Array = []
		var far: float = -99.0
		for p: Dictionary in state["players"]:
			pts.append(XZ.of(p["x"], p["z"]))
			far = maxf(far, float(DataLane.to_lane(p)["s"]))
		var f: Variant = state["ball"]["flight"]
		pts.append(XZ.of(f["x1"], f["z1"]) if f != null else XZ.of(state["ball"]["x"], state["ball"]["z"]))
		far = maxf(far, float(DataLane.to_lane(state["ball"])["s"]))
		# 골목에 다가가면 대문 안쪽 공 자리를 앞세워 보여 준다
		var goal: Variant = null
		if far > float(GameData.get_value("data_chapter3", "ALLEY")["s0"]) - 7.0:
			goal = DataLane.w(Chapter3.BALL_SPOT["s"], Chapter3.BALL_SPOT["t"])
		var w: Dictionary = Framing.frame_for(pts, goal, aspect, CAMERA_YAW, CAMERA_PITCH)
		var held: Dictionary = Framing.dead_zone(XZ.of(cam_target.x, cam_target.z), w)
		want = {"x": held["x"], "z": held["z"], "viewH": float(w["viewH"]) * VIEW_K}
	var bd: Dictionary = Chapter3.CH3_BOUNDS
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


# ───────────── 끝 장면: 콩이가 민재네 식구가 된다 ─────────────

func _end_at() -> float:
	return float(Adoption.ADOPTION["end"]) + 0.6


func _begin_ending(glove: int) -> void:
	ending = 0.0
	var from: Array[Vector2] = []
	for p: Dictionary in state["players"]:
		var l: Dictionary = DataLane.to_lane(shown.get(p["id"], p))
		from.append(Vector2(l["s"], l["t"]))
	var bl: Dictionary = DataLane.to_lane(state["ball"])
	# 놀이 화면(정사영)과 같은 크기로 보이는 거리에서 사진기가 내려오기 시작한다
	var dist: float = view_h / (2.0 * tan(deg_to_rad(END_FOV) / 2.0))
	_s0 = {"elves": from, "ball": Vector2(bl["s"], bl["t"]), "glove": glove, "target": cam_target, "from": cam_target + cam_offset.normalized() * dist}
	for r: MeshInstance3D in rings + [catch_ring]:
		r.visible = false
	wake_sign.visible = false
	ribbon.visible = false
	ball_shadow.visible = false
	place.spot.visible = false
	end_cam.current = true


static func _yaw_to(a: Vector2, b: Vector2) -> float:
	var d: Vector3 = Chapter3Place.at(b.x, b.y) - Chapter3Place.at(a.x, a.y)
	return atan2(d.x, d.z)


static func _ez(x: float) -> float:
	return x * x * (3.0 - 2.0 * x)


func _put(o: Node3D, p: Vector2, yaw: float) -> void:
	o.position = Chapter3Place.at(p.x, p.y, Chapter3Place.porch_lift(p.x, p.y))
	o.rotation = Vector3(0, yaw, 0)


## 자세(PersonView.pose): 기본 서기에 덮어쓴다
static func _ps(o: Dictionary = {}) -> Dictionary:
	return JS.with_(PersonView.STAND, o)


func _seek(key: String) -> float:
	return Adoption.at(ending, Adoption.ADOPTION[key])


func _k(key: String) -> float:
	return _ez(_seek(key))


func _kr(a: float, b: float) -> float:
	return _ez(Adoption.at(ending, [a, b]))


func _in(key: String) -> bool:
	var s: Array = Adoption.ADOPTION[key]
	return ending >= float(s[0]) and ending < float(s[1])


func _t0(key: String) -> float:
	return float(Adoption.ADOPTION[key][0])


func _t1(key: String) -> float:
	return float(Adoption.ADOPTION[key][1])


## 대문 문짝 틈을 지나는 길: a → 틈 → b
static func _via(a: Vector2, gap: Vector2, b: Vector2, k: float) -> Vector2:
	return a.lerp(gap, k / 0.55) if k < 0.55 else gap.lerp(b, (k - 0.55) / 0.45)


func _draw_ending(frame: float) -> void:
	var before: float = ending
	ending += frame
	if before < _end_at() and ending >= _end_at():
		finished.emit()
	var t: float = ending
	# 자리(길 좌표 s, t)
	var D: Vector2 = place.door_lane
	var start: Vector2 = _s0["ball"]
	var b0: Vector2 = Vector2(maxf(start.x, float(Chapter3.BALL_SPOT["s"]) + 0.8), start.y)
	var al: Dictionary = GameData.get_value("data_chapter3", "ALLEY")
	var gs: float = al["s1"]
	var gt: float = al["t"]
	var hide: Array[Vector2] = [Vector2(gs - 0.35, gt - 2.0), Vector2(gs - 0.35, gt + 2.0)]
	var gi: int = _s0["glove"]
	var glove: Vector2 = hide[gi]
	var spots: Dictionary = {
		"D": D, "start": start, "b0": b0, "br": b0 + Vector2(-0.45, 0), "M": b0 + Vector2(1.15, 0), "K": b0 + Vector2(-1.35, 0),
		"near_door": D + Vector2(-1.5, -0.8), "bowl": D + Vector2(-0.25, -0.55), "blanket": D + Vector2(-0.3, 0.25), "ball_door": D + Vector2(-0.15, 0.3),
		"gap": Vector2(gs + 0.95, gt), "glove": glove, "by_elf": glove + Vector2(0.2, 1.05 if glove.y < gt else -1.05),
	}
	var ball_pos: Vector2 = _end_ball(t, spots)
	_end_elves(t, spots, hide, gi)
	place.set_door(_k("door"))
	place.set_gate(0.9 * _k("gateShut"))
	_end_minjae(t, spots)
	_end_parents(t, spots)
	_end_props(t, spots)
	_end_kongi(t, spots, ball_pos, gi, frame)
	_end_camera(t, spots, gi)


## 요정: 대문 밖으로 물러나 문짝을 거의 닫고 그 뒤에 쪼그려 숨는다(식구들에게 들키지 않게)
func _end_elves(t: float, P: Dictionary, hide: Array[Vector2], gi: int) -> void:
	var D: Vector2 = P["D"]
	var froms: Array[Vector2] = _s0["elves"]
	for i: int in elves.size():
		var e: LittleElfView = elves[i]
		var home: Vector2 = hide[i]
		var pos: Vector2 = froms[i].lerp(home, _k("elvesBack"))
		var walking: bool = _in("elvesBack")
		var back_to: bool = i == gi and t >= _t1("toElf") - 0.3 and t < _t0("toMinjae") + 0.4
		var yaw: float = _yaw_to(froms[i], home) if walking else _yaw_to(home, D)
		if t >= _t0("turnBack") and not back_to:
			yaw = _yaw_to(home, Vector2(28, home.y))
		if back_to:
			yaw = _yaw_to(P["glove"], P["by_elf"])
		if t >= _t0("hug"):
			yaw = _yaw_to(pos, P["near_door"])
		_put(e, pos, yaw)
		var rub: bool = i == gi and _in("rub")
		var pose: Dictionary = {"carry": "light" if rub else "none", "act": 0.0, "tired": false, "crouch": t >= _t1("gateShut") - 0.2}
		if rub:
			pose["span"] = 0.3
		e.animate(elapsed, walking, pose)
		if _in("gateShut") or (i == gi and _in("scratch")):
			e.act("Interact")
		elif t >= _t0("wave") + 0.4:
			e.act("Wave")
		else:
			e.act("")


func _end_minjae(t: float, P: Dictionary) -> void:
	var D: Vector2 = P["D"]
	var M: Vector2 = P["M"]
	var nd: Vector2 = P["near_door"]
	var glove: Vector2 = P["glove"]
	var pos: Vector2 = D + Vector2(0.6, 0)
	var yaw: float = _yaw_to(D, P["b0"])
	var pose: Dictionary = _ps()
	var step: float = elapsed * 1.6
	if t < _t0("minjaeOut"):
		pass
	elif t < _t1("minjaeOut"):
		pos = (D + Vector2(0.4, 0)).lerp(M, _k("minjaeOut"))
		pose = _ps({"walk": step})
	elif t < _t1("beckon"):
		pos = M
		yaw = _yaw_to(M, P["K"])
		var cr: float = 0.0
		if t >= _t0("crouch"):
			cr = _k("crouch") if t < _t1("nudge") else 1.0 - _kr(_t1("nudge"), _t0("beckon"))
		var reach: bool = _in("roll") or (t >= _t1("crouch") and t < _t0("roll"))
		pose = _ps({"crouch": cr * 0.9, "look": 0.35 + 0.2 * _k("lookUp") if t < _t1("lookUp") else 0.4, "armR": "reach" if reach else "down"})
		if _in("beckon"):
			yaw = _yaw_to(M, D)
			pose = _ps({"armR": "beckon"})
	elif t < _t0("bowlPlace"):
		# 문 옆으로 가서 엄마에게 물그릇을 받는다
		var kk: float = _kr(_t1("beckon"), _t1("familyOut"))
		pos = M.lerp(nd, kk)
		yaw = _yaw_to(M, nd) if kk < 1.0 else _yaw_to(nd, P["b0"])
		pose = _ps({"walk": step if kk > 0.0 and kk < 1.0 else 0.0, "armR": "hold" if t >= _t0("bowlGive") + 0.3 else "down"})
		if _in("bowlGive"):
			pose["armR"] = "reach"
	elif t < _t1("bowlPlace"):
		# 물그릇을 문 안쪽에 놓는다
		var kk: float = _seek("bowlPlace")
		var down: float = sin(minf(1.0, kk * 1.4) * PI)
		var bo: Vector2 = P["bowl"]
		pos = nd.lerp(bo + Vector2(-0.7, -0.2), sin(kk * PI))
		yaw = _yaw_to(pos, bo)
		pose = _ps({"crouch": down, "look": 0.5 * down, "armR": "reach"})
	elif t < _t0("hug"):
		pos = nd
		yaw = _yaw_to(nd, glove) if t >= _t0("turnBack") else _yaw_to(nd, D + Vector2(0, 1))
		pose = _ps({"armL": "reach"})  # 문을 잡아 준다
	else:
		# 콩이를 안고, 콩이가 다녀온 대문 쪽을 갸웃 본다(아무도 없다)
		pos = nd
		yaw = _yaw_to(nd, glove)
		pose = _ps({"crouch": 0.75 * _k("hug"), "armL": "hug", "look": -0.15, "turn": 0.25 * sin(minf(1.0, _seek("wave") * 2.0) * PI) if t >= _t0("wave") else 0.0})
	minjae.visible = t >= _t0("minjaeOut") - 0.2
	_put(minjae, pos, yaw)
	minjae.pose(pose, elapsed)


func _end_parents(t: float, P: Dictionary) -> void:
	var D: Vector2 = P["D"]
	var b0: Vector2 = P["b0"]
	var K: Vector2 = P["K"]
	var glove: Vector2 = P["glove"]
	var out: bool = t >= _t0("familyOut") - 0.2
	# 아빠
	var dad_at: Vector2 = b0 + Vector2(-0.8, -1.45)
	var dad_end: Vector2 = D + Vector2(-3.4, -2.4)  # 계단 왼쪽 마당(베란다 난간을 뚫고 올라가지 않게)
	var pos: Vector2 = dad_at
	var yaw: float = _yaw_to(dad_at, K)
	var pose: Dictionary
	if t < _t1("familyOut"):
		pos = (D + Vector2(0.5, -0.3)).lerp(dad_at, _k("familyOut"))
		yaw = _yaw_to(D, dad_at)
		pose = _ps({"walk": elapsed * 1.4})
	elif t < _t0("ballIn"):
		pose = _ps({"crouch": _k("familyCrouch"), "look": 0.5, "armR": "pet" if t > _t1("familyCrouch") else "down"})
	else:
		var kk: float = _kr(_t0("ballIn"), _t0("ballIn") + 2.2)
		pos = dad_at.lerp(dad_end, kk)
		yaw = _yaw_to(dad_at, dad_end) if kk < 1.0 else _yaw_to(dad_end, glove)
		pose = _ps({"walk": elapsed * 1.4 if kk > 0.0 and kk < 1.0 else 0.0})
	dad.visible = out
	_put(dad, pos, yaw)
	dad.pose(pose, elapsed)
	# 엄마
	var mom_at: Vector2 = b0 + Vector2(-0.2, 1.35)
	var mom_end: Vector2 = D + Vector2(-0.9, 1.3)
	var inside: Vector2 = D + Vector2(0.6, 0.2)
	var by_door: Vector2 = D + Vector2(-0.9, 0.6)
	pos = mom_at
	yaw = _yaw_to(mom_at, K)
	mom.visible = out
	if t < _t1("familyOut"):
		pos = (D + Vector2(0.5, 0.4)).lerp(mom_at, _k("familyOut"))
		yaw = _yaw_to(D, mom_at)
		pose = _ps({"walk": elapsed * 1.5})
	elif t < _t0("momIn"):
		pose = _ps({"crouch": _k("familyCrouch"), "look": 0.5})
	elif t < _t1("momIn"):
		pos = mom_at.lerp(inside, _k("momIn"))
		yaw = _yaw_to(mom_at, D)
		pose = _ps({"walk": elapsed * 1.5})
	elif t < _t0("momBack"):
		mom.visible = false  # 집 안
		pos = inside
		pose = _ps()
	elif t < _t1("blanket"):
		var kk: float = _k("momBack")
		pos = inside.lerp(by_door, kk)
		yaw = _yaw_to(D, b0) if kk < 1.0 else _yaw_to(pos, P["blanket"])
		pose = _ps({"walk": elapsed * 1.5 if kk > 0.0 and kk < 1.0 else 0.0, "armL": "hold", "armR": "hold"})
		if _in("blanket"):
			pose = _ps({"crouch": sin(_seek("blanket") * PI), "look": 0.6, "armL": "reach", "armR": "hold"})
	elif t < _t1("bowlGive"):
		pos = by_door
		yaw = _yaw_to(by_door, P["near_door"])
		pose = _ps({"armR": "reach"})
	else:
		var kk: float = _kr(_t1("bowlGive"), _t1("bowlGive") + 1.6)
		pos = by_door.lerp(mom_end, kk)
		yaw = _yaw_to(pos, glove)
		pose = _ps({"walk": elapsed * 1.5 if kk > 0.0 and kk < 1.0 else 0.0})
	_put(mom, pos, yaw)
	mom.pose(pose, elapsed)


## 담요: 엄마 팔에 접혀 있다가 문간에 펴진다 / 물그릇: 엄마 손 → 민재 손 → 문간 바닥
func _end_props(t: float, P: Dictionary) -> void:
	var ph: float = GameData.get_value("data_chapter3", "MINJAE_PORCH")["h"]
	blanket.visible = t >= _t0("momBack")
	if t < _t0("blanket"):
		blanket.position = mom.hand("L") + Vector3(0, 0.1, 0)
		blanket.rotation = Vector3(0, mom.rotation.y, 0)
		blanket.scale = Vector3(0.45, 6, 0.45)
	else:
		var sp: Vector2 = P["blanket"]
		var k: float = 0.45 + 0.55 * _k("blanket")
		blanket.position = Chapter3Place.at(sp.x, sp.y, ph + 0.03)
		blanket.rotation = Vector3(0, PI / 4, 0)
		blanket.scale = Vector3(k, 1, k)
	bowl.visible = t >= _t0("momBack")
	if t < _t0("bowlGive") + 0.4:
		bowl.position = mom.hand("R") + Vector3(0, -0.05, 0)
	elif t < lerpf(_t0("bowlPlace"), _t1("bowlPlace"), 0.55):
		bowl.position = minjae.hand("R") + Vector3(0, -0.05, 0)
	else:
		var bo: Vector2 = P["bowl"]
		bowl.position = Chapter3Place.at(bo.x, bo.y, ph)


## 공: 콩이가 안쪽으로 굴려 둠 → 민재가 굴림 → 콩이가 돌려줌 → 코로 밀어 문 안으로. 돌려줌: 공 자리(길 좌표)
func _end_ball(t: float, P: Dictionary) -> Vector2:
	var b0: Vector2 = P["b0"]
	var br: Vector2 = P["br"]
	var start: Vector2 = P["start"]
	var pos: Vector2 = b0
	if t < _t1("settleRoll"):
		pos = start.lerp(b0, _k("settleRoll"))
	elif _in("roll"):
		pos = b0.lerp(br, _k("roll"))
	elif t >= _t1("roll") and t < _t0("nudge"):
		pos = br
	elif _in("nudge"):
		pos = br.lerp(b0, _ez(maxf(0.0, (_seek("nudge") - 0.35) / 0.65)))
	elif t >= _t0("ballIn"):
		pos = b0.lerp(P["ball_door"], _k("ballIn"))
	# 구르기: 공 가운데를 축으로, 길을 따라 굴러간 만큼 돈다
	var r: float = 0.2 * ball_scale
	var spin: float = (pos.x - start.x) / maxf(r, 0.05)
	var dir: Vector3 = Chapter3Place.at(1, 0).normalized()
	var q: Quaternion = Quaternion(Vector3.UP.cross(dir).normalized(), spin)
	var c: Vector3 = Vector3(0, r, 0)
	GiftModels.place_on_ground(ball, 0, 0)
	ball.quaternion = q
	ball.scale = Vector3.ONE * ball_scale
	ball.position = Chapter3Place.at(pos.x, pos.y, Chapter3Place.porch_lift(pos.x, pos.y)) + c - q * c
	ball.visible = t < _t1("ballIn") + 0.6
	return pos


func _end_kongi(t: float, P: Dictionary, ball_pos: Vector2, gi: int, frame: float) -> void:
	var M: Vector2 = P["M"]
	var K: Vector2 = P["K"]
	var gap: Vector2 = P["gap"]
	var by_elf: Vector2 = P["by_elf"]
	var bd: Vector2 = P["ball_door"]
	var stop: Vector2 = bd + Vector2(-0.9, 0)
	var pos: Vector2 = K
	var yaw: float = _yaw_to(K, M)
	var clip: String = "Idle"
	var sp: float = 1.0
	var hd: float = 0.0
	var side: float = 0.0
	var pitch: float = 0.0
	if t < _t0("bow"):
		# 공 둘레를 빙빙 → 멈추고 민재 쪽 자리로
		var a: float = elapsed * 1.6
		var around: Vector2 = ball_pos + Vector2(cos(a), sin(a)) * 1.1
		var kk: float = _kr(_t1("minjaeOut") - 1.2, _t0("bow"))
		pos = around.lerp(K, kk)
		yaw = _yaw_to(pos, M) if kk > 0.5 else _yaw_to(around, ball_pos + Vector2(cos(a + 0.3), sin(a + 0.3)) * 1.1)
		clip = "Idle" if kk > 0.95 else "Walk"
		sp = 1.6
	elif t < _t0("crouch"):
		# 앞발을 쭉 뻗어 인사하고 얼굴을 올려다본다
		var bow: float = sin(_seek("bow") * PI)
		pitch = 0.5 * bow
		hd = 0.2 * bow if t < _t0("lookUp") else -_k("lookUp")
	elif t < _t0("ballIn"):
		hd = -0.6
		if _in("nudge"):
			var kk: float = _seek("nudge")
			var br: Vector2 = P["br"]
			pos = K.lerp(br + Vector2(-0.75, 0), sin(minf(1.0, kk * 1.6) * PI))
			hd = 0.9 * sin(kk * PI)
		if t >= _t1("familyCrouch"):
			hd = -0.3
			side = 0.4 * sin(elapsed * 2.2)
	elif t < _t0("turnBack"):
		# 공을 코로 밀며 문 안으로
		pos = K.lerp(ball_pos + Vector2(-0.9, 0), Adoption.at(t, [_t0("ballIn") - 0.4, _t0("ballIn") + 0.6]))
		yaw = _yaw_to(pos, bd)
		clip = "Walk"
		sp = 1.2
		hd = 0.9
	elif t < _t0("toElf"):
		# 문간에서 돌아선다
		pos = stop
		yaw = lerp_angle(_yaw_to(stop, bd), _yaw_to(stop, by_elf), _k("turnBack"))
	elif t < _t0("rub"):
		var kk: float = _k("toElf")
		pos = _via(stop, gap, by_elf, kk)
		yaw = _yaw_to(stop, gap) if kk < 0.55 else _yaw_to(gap, by_elf)
		clip = "Gallop"
		sp = 1.1
	elif t < _t0("toMinjae"):
		# 장갑에 볼을 한 번 꾹 비빈다 → 귀 뒤를 긁어 주자 고개를 기울인다
		pos = by_elf
		yaw = _yaw_to(by_elf, P["glove"])
		var s: float = 1.0 if gi % 2 == 0 else -1.0
		if _in("rub"):
			var r: float = sin(_seek("rub") * PI)
			yaw += 0.22 * r
			side = s * 0.9 * r
			hd = -0.4 * r
			pitch = 0.08 * r
		else:
			side = -s * 0.55
			hd = -0.2
	else:
		# 민재에게 달려가 안긴다
		var nd: Vector2 = P["near_door"]
		var by: Vector2 = nd + Vector2(-0.35, 0.65)
		var kk: float = _k("toMinjae")
		pos = _via(by_elf, gap, by, kk)
		if t < _t1("toMinjae"):
			yaw = _yaw_to(by_elf, gap) if kk < 0.55 else _yaw_to(gap, by)
			clip = "Gallop"
		else:
			yaw = _yaw_to(by, P["glove"])
		hd = -0.5 if t >= _t0("hug") else 0.0
	_put(kongi, pos, yaw)
	kongi.rotate_object_local(Vector3.RIGHT, pitch)
	kongi.play(clip, {"speed": sp})
	kongi.wag(1.0)
	kongi.nose(0.0)
	kongi.head(hd, side)
	kongi.update(frame)


## 장면마다 사진기 자리: [시작 시각, 자리, 보는 곳, 화각]
func _shots(P: Dictionary, gi: int) -> Array:
	var D: Vector2 = P["D"]
	var b0: Vector2 = P["b0"]
	var glove: Vector2 = P["glove"]
	var nd: Vector2 = P["near_door"]
	var al: Dictionary = GameData.get_value("data_chapter3", "ALLEY")
	var gs: float = al["s1"]
	var gt: float = al["t"]
	var v: Callable = Chapter3Place.at
	return [
		# 대문 바로 안쪽에서 현관 쪽: 공 둘레를 도는 콩이, 민재가 나온다
		[0.0, v.call(gs + 0.8, b0.y - 4.6, 3.0), v.call(b0.x + 3.0, b0.y - 0.6, 1.4), 46.0],
		# 옆에서 낮게: 인사·올려다보기·공 주고받기
		[_t0("bow") - 0.4, v.call(b0.x - 0.3, b0.y - 5.6, 1.5), v.call(b0.x, b0.y, 1.1), 38.0],
		# 마당에서 현관 쪽 넓게: 손짓·식구·담요·물그릇
		[_t0("beckon"), v.call(b0.x - 4.0, b0.y + 1.6, 4.0), v.call(b0.x + 2.6, b0.y - 0.4, 0.9), 58.0],
		# 공이 문 안으로
		[_t0("ballIn"), v.call(D.x - 7.6, D.y + 1.6, 4.0), v.call(D.x - 1.0, D.y + 0.4, 0.9), 46.0],
		# 장갑에 볼 비비기: 요정 눈높이에서 가까이
		[_t0("toElf") + 0.2, v.call(glove.x - 2.1, glove.y + (2.1 if gi % 2 == 0 else -2.1), 1.2), v.call(glove.x + 0.1, glove.y + (0.35 if gi % 2 == 0 else -0.35), 0.65), 42.0],
		# 요정들 뒤에서: 콩이를 안은 민재
		[_t0("toMinjae"), v.call(gs - 5.8, gt + 0.4, 3.0), v.call(nd.x - 0.4, nd.y + 0.3, 1.6), 38.0],
	]


func _end_camera(t: float, P: Dictionary, gi: int) -> void:
	var shots: Array = _shots(P, gi)
	var i: int = 0
	while i + 1 < shots.size() and t >= float(shots[i + 1][0]):
		i += 1
	var cur: Array = shots[i]
	var prev: Array = [0.0, _s0["from"], _s0["target"], END_FOV] if i == 0 else shots[i - 1]
	var e: float = _ez(minf(1.0, (t - float(cur[0])) / (2.2 if i == 0 else 0.9)))
	end_cam.fov = lerpf(prev[3], cur[3], e)
	end_cam.look_at_from_position((prev[1] as Vector3).lerp(cur[1], e), (prev[2] as Vector3).lerp(cur[2], e))


# ───────────── 시험·촬영 ─────────────

func debug_place(id: String, s: float, t: float, facing: float = 0.0) -> void:
	var w: Dictionary = DataLane.w(s, t)
	var ps: Array = (state["players"] as Array).map(func(p: Dictionary) -> Dictionary: return JS.with_(p, {"x": w["x"], "z": w["z"], "facing": facing}) if p["id"] == id else p)
	state = JS.with_(state, {"players": ps})
	if state["ball"]["carriedBy"] == id:
		state = JS.with_(state, {"ball": JS.with_(state["ball"], {"x": w["x"], "z": w["z"]})})
	snap_camera = true
	establish = 0.0


func debug_hold(id: String) -> void:
	state = JS.with_(state, {"ball": JS.with_(state["ball"], {"carriedBy": id, "flight": null})})
	var p: Dictionary = _player(id)
	state = JS.with_(state, {"ball": JS.with_(state["ball"], {"x": p["x"], "z": p["z"]})})


func debug_kongi(s: float, t: float, mode: String = "sleep") -> void:
	var w: Dictionary = DataLane.w(s, t)
	state = JS.with_(state, {"kongi": JS.with_(state["kongi"], {"x": w["x"], "z": w["z"], "mode": mode, "biting": null, "left": 0.0})})

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	if state["complete"]:
		return
	state = JS.with_(state, {"complete": true})
	_on_event({"type": "complete"})
