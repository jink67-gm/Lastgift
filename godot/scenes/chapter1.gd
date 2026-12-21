# 1장: 유나의 첫 스케치북(웹판 src/game/chapter1.ts). 한 키보드 두 요정(1P WASD·E·C·F, 2P 방향키·Enter·오른쪽 Shift·/).
# 판정은 1단계에서 옮긴 규칙 코어 Chapter1(60Hz 고정 간격)을 그대로 쓰고, 이 스크립트는 화면만 그린다.
# 놀이: 지우의 그림 지도(빈손으로 행동 키)를 보고 유나네를 찾는다 → 대문 빗장을 열고 → 창가에서 늘 밖을 보는 유나에게
#   들키지 않게 엄폐물 뒤에 앉아(C) 다가가 → 눈더미에서 눈뭉치를 뭉쳐 초인종·물통을 맞히면 유나가 현관으로 나간다(창이 빈다)
#   → 선물 둘을 현관 깔개에 놓는다. 들키면 잠깐 깜깜해졌다가 대문 밖에서 다시.
# 장소는 scripts/view/chapter1_place.gd, 지도 그림은 scripts/view/jiu_map.gd.
# 끝 장면(약 9.6초): 성에가 걷히고 사진기가 현관 앞으로 → 유나가 선물을 들여가고 → 창가로 돌아와 다 그린 고래 스케치북을 들어 보인다.
# 시작 영상 intro1, 끝 영상 ch1-ending(끝 장면 1.5초에)은 CinemaPlayer. 끝 영상을 못 틀면 위 3D 끝 장면을 그대로 이어 간다.
# 아직: 팀 시간·체크포인트, 터치 단추, 여러 기기, 화면 밖 요정 표시.
# F3: 충돌체 선 켜고 끄기(개발 도구).
extends Node3D

signal finished

const CAMERA_YAW: float = PI / 4
const CAMERA_PITCH: float = deg_to_rad(30.0)
const CAM_DIST: float = 60.0
const ELF_SCALE: float = 1.2
## 1장 화면 넓이 배율(광장 기준 구도 대비)
const VIEW_K: float = 1.3
const SIM_DT: float = 1.0 / 60.0
## 던지기 동작을 어디서부터(짧게 젖힌 데서) · 던진 뒤 눈뭉치가 손을 떠날 때까지(초)
const PITCH_FROM: float = 0.2
const PITCH_WAIT: float = (LittleElfPoses.PITCH_RELEASE - PITCH_FROM) * LittleElfPoses.PITCH_SEC
const ACCEL_SEC: float = 0.06
const ESTABLISH_LANE: Vector2 = Vector2(19, -2)
const ESTABLISH_VIEW_H: float = 52.0
const ESTABLISH_SEC: float = 3.6
const ENDING_LEN: float = 9.6
## 끝 영상을 트는 때(끝 장면 시각, 초): 사진기가 현관에 닿을 즈음
const ENDING_CLIP_AT: float = 1.5
const YAW_BACK: float = PI / 4
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686
const PLAYERS: Array[String] = ["p0", "p1"]

## 시작·끝 영상을 틀지(시험은 끈다)
var with_videos: bool = true
## 지금 트는 영상(없으면 null). 도는 동안 놀이는 멈춘다
var cinema: CinemaPlayer = null

var state: Dictionary
var place: Chapter1Place
var keys: Array[KeyState] = []
var throw_keys: Array[KeyState] = []
var eased: Dictionary = {}
var elves: Array[LittleElfView] = []
var rings: Array[MeshInstance3D] = []
var hand_balls: Array[MeshInstance3D] = []
var aim_rings: Array[MeshInstance3D] = []
var paper_maps: Array[Node3D] = []
var maps: Array[JiuMap] = []
var flying: Array[MeshInstance3D] = []
var splats: Array = []
var gifts: Dictionary = {}  # id → {v, span, base}
var hold_tween: GiftModels.HoldTween = GiftModels.HoldTween.new()
var tracks: SnowTracks
var snow: Snowfall
var fader: OcclusionFader
var fx: PlayFx
var sfx: Sfx
var camera: Camera3D
var end_cam: Camera3D
var colliders_view: MeshInstance3D
var env: Environment
var hud: CanvasLayer
var controls: ControlsView
var quest: QuestView
var fade_rect: ColorRect
var bang: Sprite3D

var cam_target: Vector3
var cam_offset: Vector3
var view_h: float = ESTABLISH_VIEW_H
var establish: float = ESTABLISH_SEC
var aspect: float = 16.0 / 9.0
var snap_camera: bool = true
var acc: float = 0.0
var elapsed: float = 0.0
var events: Array = []
var shown: Dictionary = {}
var act_at: Dictionary = {}
## 한 번 하는 동작이 끝나는 때(그 전에 걷기 시작하면 거둔다. 던지기는 걸으면서도 끝까지)
var busy_until: Dictionary = {}
var pitch_at: Dictionary = {}
var rattles: Dictionary = {}
var found_at: float = -1.0
var caught_at: float = -9.0
var caught_who: int = -1
var bell_at: float = -9.0
var gate_k: float = 0.0
## 끝 장면 시각(초). -1이면 아직
var ending: float = -1.0
var _end_from: Vector3
## 들어올 때 검은 화면에서 밝아지기(초, 0.8 → 0): 0장 끝에서 이어질 때 화면이 툭 바뀌지 않게
var intro_fade: float = 0.8
var _snow_ball_mat: StandardMaterial3D
var _ball_mesh: SphereMesh


func _ready() -> void:
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(CAMERA_PITCH), sin(CAMERA_PITCH), cos(CAMERA_YAW) * cos(CAMERA_PITCH)) * CAM_DIST
	var est: Dictionary = DataLane.w(ESTABLISH_LANE.x, ESTABLISH_LANE.y)
	cam_target = Vector3(est["x"], 0, est["z"])
	_light()
	place = Chapter1Place.new("normal")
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
	state = JS.with_(Chapter1.create_chapter1(PLAYERS), {"beam": true})  # 유나 손전등 규칙(Chapter1.BEAM)
	_build_actors()
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.1
	camera.far = 700.0
	add_child(camera)
	camera.current = true
	end_cam = Camera3D.new()
	end_cam.fov = 40.0
	end_cam.near = 0.1
	end_cam.far = 700.0
	add_child(end_cam)
	StaticBatch.create(place)
	fader = OcclusionFader.create(self)
	colliders_view = ColliderView.build(Chapter1.COLLIDERS_SHUT)
	colliders_view.visible = false
	add_child(colliders_view)
	for seat: String in ["p1", "p2"]:
		var k: KeyState = KeyState.new(KeyState.keymap(seat))
		keys.append(k)
		KeyboardHub.attach(k)
		var tk: KeyState = KeyState.new(KeyState.throw_map(seat))
		throw_keys.append(tk)
		KeyboardHub.attach(tk)
	get_viewport().size_changed.connect(_resize)
	_resize()
	_draw(0.0)
	if with_videos:
		_play("intro1", func(_ok: bool) -> void: intro_fade = 0.8)


func _exit_tree() -> void:
	for k: KeyState in keys + throw_keys:
		KeyboardHub.detach(k)


func _light() -> void:
	env = Environment.new()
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


func _ring(color: Color, scale: float) -> MeshInstance3D:
	var r: MeshInstance3D = GiftModels.target_ring()
	(r.material_override as StandardMaterial3D).albedo_color = Color(color, 0.9)
	r.scale = Vector3.ONE * scale
	add_child(r)
	return r


func _build_actors() -> void:
	hud = CanvasLayer.new()
	hud.name = "Hud"
	add_child(hud)
	controls = ControlsView.new()  # 행동 안내·터치
	hud.add_child(controls)
	quest = QuestView.new()  # 왼쪽 위 할 일
	hud.add_child(quest)
	controls.enable_crouch(true)  # 1장: 터치 화면에 앉기 단추
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	var elf_scene: PackedScene = load("res://scenes/characters/little_elf.tscn")
	_snow_ball_mat = Shapes.mat("#fbfdff", 0.9)
	_ball_mesh = Shapes.sphere(0.16, 12, 9)
	for i: int in PLAYERS.size():
		var e: LittleElfView = elf_scene.instantiate() as LittleElfView
		e.slot = i
		e.scale = Vector3.ONE * ELF_SCALE
		add_child(e)
		elves.append(e)
		rings.append(_ring(Color((looks[i] as Dictionary)["hat"]), 1.0))
		var hb: MeshInstance3D = Shapes.put(self, _ball_mesh, _snow_ball_mat)
		hb.visible = false
		hand_balls.append(hb)
		var ar: MeshInstance3D = _ring(Color("#ffd84a"), 1.0)
		ar.name = "AimRing"
		ar.visible = false
		aim_rings.append(ar)
		# 지도를 편 요정의 손에 든 종이 지도(작게 접힌 종이 + 빨간 길)
		var pm: Node3D = Node3D.new()
		var inner: Node3D = Node3D.new()
		inner.rotation.x = -0.6
		Shapes.put(inner, Shapes.box(0.46, 0.012, 0.36), Shapes.mat("#fffdf3", 1.0), Vector3(0, 0.006, 0))
		Shapes.put(inner, Shapes.box(0.06, 0.004, 0.3), PropKit.basic(Color("#e0342f")), Vector3(0, 0.014, 0), Vector3(0, 0.5, 0))
		pm.add_child(inner)
		pm.visible = false
		add_child(pm)
		paper_maps.append(pm)
		var jm: JiuMap = JiuMap.new(i)
		hud.add_child(jm)
		maps.append(jm)
	for it: Dictionary in Chapter1.CH1_START["items"]:
		var v: Node3D = GiftModels.create(it["kind"])
		var base: float = GiftModels.gift_scale(it["kind"], ELF_SCALE)
		v.scale = Vector3.ONE * base
		add_child(v)
		gifts[it["id"]] = {"v": v, "span": GiftModels.hold_span(v, ELF_SCALE), "base": base}
	# 들킴 표시(창 위 빨간 느낌표)
	var img: Image = Shapes.image(128, 128, Color(0, 0, 0, 0))
	Shapes.fill_ellipse(img, 64, 64, 60, 60, Color.WHITE)
	Shapes.fill_ellipse(img, 64, 64, 52, 52, Color("#e0342f"))
	Shapes.fill_rect(img, 56, 24, 16, 52, Color.WHITE)
	Shapes.fill_ellipse(img, 64, 94, 9, 9, Color.WHITE)
	bang = Sprite3D.new()
	bang.texture = Shapes.texture(img)
	bang.pixel_size = 1.6 / 128.0
	bang.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	bang.no_depth_test = true
	bang.render_priority = 30
	bang.visible = false
	add_child(bang)
	# 들킴 암전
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


## 키 → 코어 입력. 눈뭉치를 쥐었으면 행동 키(E·Enter)로도 던지기 키(1P F, 2P /)로도 던진다
func _input_of(i: int, live: bool) -> Dictionary:
	var it: Intent = keys[i].sample()
	var th: Intent = throw_keys[i].sample()
	if i == ControlsView.seat:  # 터치 손 단추: 눈뭉치를 쥐었으면 던지기
		var tc: Intent = controls.touch.sample()
		it = Intent.merge([it, tc])
		th = Intent.merge([th, tc])
	if not live:
		return {"move": {"x": 0.0, "y": 0.0}, "actionDown": false, "actionHeld": false, "cancelThrow": true}
	var p: Dictionary = _player(PLAYERS[i])
	var holding_ball: bool = p.get("snowball", false) == true
	var down: bool = it.action_down or (holding_ball and th.action_down)
	var held: bool = it.action_held or (holding_ball and th.action_held)
	return {"move": {"x": it.move.x, "y": it.move.y}, "actionDown": down, "actionHeld": held, "crouch": it.crouch, "cancelThrow": false}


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


func _end_clip_done(ok: bool) -> void:
	if ok:
		ending = ENDING_LEN + 0.001
		intro_fade = 99.0  # 다음 장으로 갈아 끼울 때까지 검게
		finished.emit()


func _process(delta: float) -> void:
	var frame: float = minf(delta, 0.25)
	if cinema != null:
		for k: KeyState in keys + throw_keys:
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
		var r: Dictionary = Chapter1.step(state, _ease_inputs(inputs), SIM_DT)
		state = r["state"]
		for e: Dictionary in r["events"]:
			_on_event(e)
		for id: String in inputs:
			inputs[id] = JS.with_(inputs[id], {"actionDown": false})
		acc -= SIM_DT
		elapsed += SIM_DT
	Net.publish(state)
	quest.show_quest(Quests.ch1(state))
	_draw(frame)


## 사건 → 효과음(웹판 sfxForEvent의 1장 부분)
static func sound_of(e: Dictionary) -> String:
	match String(e["type"]):
		"pick", "snowball":
			return "pick"
		"drop", "splat":
			return "drop"
		"placed", "found", "gateOpened":
			return "ok"
		"blocked", "caught", "gateLocked":
			return "wrong"
		"throw":
			return "throw"
		"map", "doorOpen", "windowTap":
			return "click"
		"porchLight", "porchSwitch":
			return "switch"
		"doorbell":
			return "chime"
		"bucketHit":
			return "bucket"
		"complete":
			return "complete"
	return ""


func _on_event(e: Dictionary) -> void:
	Net.emit(e)
	events.append(e)
	var snd: String = sound_of(e)
	if snd != "":
		sfx.play(snd)
	var ty: String = e["type"]
	var pid: String = String(e.get("playerId", ""))
	var i: int = PLAYERS.find(pid)
	if ty == "pick" or ty == "drop":
		act_at[pid] = elapsed
	if ty == "found":
		found_at = elapsed
	if ty == "gateLocked":
		rattles[String(e["gateId"])] = elapsed
	if ty == "doorbell":
		bell_at = elapsed
	if ty == "splat":
		_splat(e)
	if ty == "throw" and i >= 0:
		elves[i].act("Pitch", {"once": true, "fade": 0.15, "at": PITCH_FROM})
		busy_until[pid] = elapsed + (1.0 - PITCH_FROM) * LittleElfPoses.PITCH_SEC
		pitch_at[pid] = elapsed
	if (ty == "gateOpened" or ty == "gateLocked" or ty == "porchSwitch") and i >= 0:
		elves[i].act("Interact", {"once": true})
		busy_until[pid] = elapsed + 0.5
	if ty == "snowball" and i >= 0:
		elves[i].act("Pack", {"once": true, "fade": 0.2, "at": 0.0})
		busy_until[pid] = elapsed + LittleElfPoses.PACK_SEC
	if ty == "snowball" and i >= 0:
		fx.puff(elves[i].position.x, 0.1, elves[i].position.z, 4, 0.8)
	if ty == "complete" and ending < 0.0:
		ending = 0.0
		_end_from = camera.global_position
	if ty == "caught" and i >= 0:
		caught_at = elapsed
		caught_who = i
		elves[i].act("HitRecieve", {"once": true})
		tracks.forget(pid)
		shown.erase(pid)


## 맞은 자리 눈자국: 땅이면 납작한 얼룩, 과녁·벽이면 그 높이에 붙은 눈 덩어리(사진기 쪽). 2.5초 뒤 1.5초에 걸쳐 녹는다
func _splat(e: Dictionary) -> void:
	var on_wall: bool = e.get("wall", false) == true and float(e.get("y", 0.0)) > 0.05
	var m: StandardMaterial3D = Shapes.mat("#f6f9ff", 1.0)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var mi: MeshInstance3D
	var x: float = e["x"]
	var z: float = e["z"]
	if on_wall:
		mi = Shapes.put(self, Shapes.sphere(0.2, 10, 8), m, Vector3(x + sin(CAMERA_YAW) * 0.25, float(e["y"]), z + cos(CAMERA_YAW) * 0.25), Vector3(0, CAMERA_YAW, 0), Vector3(1.25, 0.9, 0.45) * 1.35)
	else:
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		mi = Shapes.put(self, Shapes.cyl(0.42, 0.42, 0.01, 14), m, Vector3(x, DataCh1.porch_ground_y(e) + 0.03, z), Vector3.ZERO, Vector3(1.3, 1, 0.8))
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	splats.append({"m": mi, "at": elapsed})
	fx.puff(x, float(e.get("y", 0.1)) if on_wall else 0.1, z, 5, 0.9)


# ───────────── 그리기 ─────────────

func _follow(id: String, x: float, z: float, yaw: float, k: float) -> Dictionary:
	var v: Dictionary = shown.get(id, {})
	if v.is_empty() or XZ.hypot(float(v["x"]) - x, float(v["z"]) - z) > 3.0:
		v = {"x": x, "y": DataCh1.porch_ground_y(XZ.of(x, z)), "z": z, "yaw": yaw}
		shown[id] = v
		return v
	v["x"] = float(v["x"]) + (x - float(v["x"])) * k
	v["z"] = float(v["z"]) + (z - float(v["z"])) * k
	v["y"] = float(v["y"]) + (DataCh1.porch_ground_y(v) - float(v["y"])) * k
	v["yaw"] = float(v["yaw"]) + wrapf(yaw - float(v["yaw"]), -PI, PI) * k
	return v


func _draw(frame: float) -> void:
	var kf: float = 1.0 - exp(-frame * 22.0)
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	var vp: Vector2 = get_viewport().get_visible_rect().size
	var ps_list: Array = state["players"]
	for i: int in ps_list.size():
		_draw_elf(i, ps_list[i], kf, looks)
		maps[i].set_open(ps_list[i]["mapOpen"] and ending < 0.0, Color((looks[i] as Dictionary)["hat"]))
		maps[i].update(frame, vp)
	_draw_items()
	var me_has_gift: bool = false
	for it: Dictionary in state["items"]:
		if it["carriedBy"] != null:
			me_has_gift = true
	place.mark_delivery(state["found"] and (state["placed"] as Array).size() < (state["items"] as Array).size() and me_has_gift)
	place.update(elapsed)
	gate_k = minf(1.0, gate_k + frame / 0.7) if state["gateOpen"] else 0.0
	place.set_gate_open(gate_k * gate_k * (3.0 - 2.0 * gate_k))
	for id: String in rattles.keys():
		var rk: float = (elapsed - float(rattles[id])) / 0.5
		place.rattle_gate(id, minf(1.0, rk))
		if rk >= 1.0:
			rattles.erase(id)
	place.ring_bell(minf(1.0, (elapsed - bell_at) / 1.2))
	place.set_porch_light(1.0 if float(state.get("lightOn", 0.0)) > 0.0 else 0.0, ceilf(float(state.get("switchOff", 0.0))) > 0.0)
	_draw_balls()
	for k: int in range(splats.size() - 1, -1, -1):
		var sp: Dictionary = splats[k]
		var age: float = elapsed - float(sp["at"])
		var mi: MeshInstance3D = sp["m"]
		(mi.material_override as StandardMaterial3D).albedo_color.a = maxf(0.0, 0.92 * minf(1.0, 1.0 - (age - 2.5) / 1.5))
		if age > 4.0:
			mi.queue_free()
			splats.remove_at(k)
	var gz: Dictionary = Chapter1.gaze_of(state)
	if ending < 0.0:
		place.set_gaze(gz["phase"], gz["k"], elapsed)
		# 손전등 빛: 보는 쪽 + 들키기 직전일수록 빨갛게
		var alarm: float = 0.0
		for v: Variant in (state.get("seen", {}) as Dictionary).values():
			alarm = maxf(alarm, float(v) / float(Chapter1.BEAM["seenSec"]))
		place.set_beam(Chapter1.beam_angle(state) if not bool(state["complete"]) and float(state["caughtPause"]) <= 0.0 else null, alarm)
	else:
		place.set_beam(null)
		if gz["phase"] == "door":
			var at_door: float = Chapter1.DOOR_TRIP["atDoor"]
			var sec: float = float(gz["k"]) * at_door
			var op: float = minf(1.0, minf(sec / 0.3, (at_door - sec) / 0.3))
			place.set_door(op, round(sin(sec * 2.4)))
		else:
			place.set_door(0.0, null)
	# 들킴: 창 위 빨간 느낌표
	var bk: float = elapsed - caught_at
	bang.visible = bk >= 0.0 and bk < 1.3
	if bang.visible:
		bang.position = place.window_center + Vector3(0, 2.0 + sin(bk * 12.0) * 0.08, 0)
	# 찾았을 때: 유나네 창가가 따뜻하게 한 번 숨쉰다
	if found_at >= 0.0:
		var fk: float = maxf(0.0, 1.0 - (elapsed - found_at) / 1.6)
		place.sil.scale = Vector3.ONE * (1.0 + 0.08 * sin(fk * PI * 3.0) * fk)
	fx.update(frame)
	tracks.update(elapsed)
	if ending >= 0.0:
		_draw_ending(frame)
	else:
		_draw_camera(frame)
	var vh: float = maxf(vp.y, 1.0)
	snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	fader.update(_guard_points() if ending < 0.0 else [], -camera.global_basis.z, frame)
	# 들킴 암전: 어두워짐(0.5초) → 깜깜(이때 대문 앞으로) → 밝아짐
	var cp: float = Chapter1.CAUGHT_PAUSE
	var ct: float = cp - float(state["caughtPause"]) if float(state["caughtPause"]) > 0.0 else -1.0
	var op2: float = 0.0
	if ct >= 0.0:
		op2 = ct / 0.5 if ct < 0.5 else (1.0 if ct < 0.9 else maxf(0.0, (cp - ct) / (cp - 0.9)))
	intro_fade = maxf(0.0, intro_fade - frame)
	fade_rect.color.a = maxf(op2 if ending < 0.0 else 0.0, intro_fade / 0.8)


func _draw_elf(i: int, p: Dictionary, kf: float, looks: Array) -> void:
	var e: LittleElfView = elves[i]
	var id: String = p["id"]
	var ps: Dictionary = _follow(id, p["x"], p["z"], p["facing"], kf)
	var crouch: bool = p.get("crouching", false) == true
	if p["connected"] and float(ps["y"]) <= 0.001:
		tracks.walk(id, ps["x"], ps["z"], crouch, elapsed)
	e.position = Vector3(ps["x"], ps["y"], ps["z"])
	e.rotation = Vector3(0, ps["yaw"], 0)
	var held: Dictionary = JS.find_by(state["items"], "carriedBy", id)
	var since: float = elapsed - float(act_at.get(id, -9.0))
	var pose: Dictionary = {
		"carry": "light" if not held.is_empty() or p["mapOpen"] else "none",
		"act": since / 0.35 if since >= 0.0 and since < 0.35 else 0.0,
		"tired": false,
		"crouch": crouch,
	}
	if not held.is_empty():
		pose["span"] = gifts[held["id"]]["span"]
	elif p["mapOpen"]:
		pose["span"] = 0.42 / ELF_SCALE
	e.animate(elapsed, p["moving"], pose)
	if elapsed - caught_at > 0.7 or i != caught_who:
		var busy: bool = elapsed < float(busy_until.get(id, -1.0))
		if ending < 0.0 and (not busy or (p["moving"] and not _pitching(id))):
			busy_until.erase(id)
			e.act("")
	# 지도: 편 요정 손 위 종이
	var pm: Node3D = paper_maps[i]
	pm.visible = p["mapOpen"]
	if pm.visible:
		GiftModels.place_on_hands(pm, e.carry_frame(), ps["x"], ps["z"], ps["yaw"], ELF_SCALE)
	# 대상 고리: 지금 행동하면 집을 선물
	var a: Dictionary = Chapter1.plan_action(state, id) if ending < 0.0 else {"kind": "none"}
	var icon: String = ActionIcons.of_ch1(a)
	controls.hint(i, icon)
	if i == 0:  # 앉기 안내: 유나네를 찾은 뒤(앞마당에서 숨을 때). 2P는 오른쪽 Shift
		controls.crouch_hint(state["found"] and ending < 0.0, p.get("crouching", false) == true, "C · ⇧")
	var ring: MeshInstance3D = rings[i]
	var tgt: Dictionary = JS.find_by(state["items"], "id", a["itemId"]) if a["kind"] == "pick" else {}
	ring.visible = not tgt.is_empty()
	if ring.visible:
		ring.position = Vector3(tgt["x"], DataCh1.porch_ground_y(tgt) + 0.03 + i * 0.005, tgt["z"])
	ring.scale = Vector3.ONE * (0.8 + sin(elapsed * 6.0) * 0.05)
	# 쥔 눈뭉치(오른손) + 떨어질 곳(과녁이면 초록, 과녁·벽에는 세워서)
	var hb: MeshInstance3D = hand_balls[i]
	hb.visible = p.get("snowball", false) == true or elapsed - float(pitch_at.get(id, -9.0)) < PITCH_WAIT
	if hb.visible:
		var h: Array[Vector3] = e.hands()
		hb.position = h[1] if not h.is_empty() else Vector3(ps["x"], float(ps["y"]) + 1.2 * ELF_SCALE, ps["z"])
	var ar: MeshInstance3D = aim_rings[i]
	ar.visible = p.get("snowball", false) == true and ending < 0.0
	if ar.visible:
		var tg: Dictionary = Chapter1.aim_throw(state, p)
		var upright: bool = tg["target"] != null or tg["wall"] == true
		ar.basis = Basis(Vector3.UP, CAMERA_YAW) * Basis(Vector3.RIGHT, PI / 2) if upright else Basis.IDENTITY
		ar.position = Vector3(tg["x"], float(tg["y"]) if upright else DataCh1.porch_ground_y(tg) + 0.04, tg["z"])
		ar.scale = Vector3.ONE * ((0.95 if tg["target"] != null else 0.7) + sin(elapsed * 10.0) * 0.08)
		(ar.material_override as StandardMaterial3D).albedo_color = Color(Color("#7ee08a") if tg["target"] != null else Color("#ffd84a"), 0.85)


func _draw_items() -> void:
	var ps_list: Array = state["players"]
	var start_items: Array = Chapter1.CH1_START["items"]
	for it: Dictionary in state["items"]:
		var g: Dictionary = gifts[it["id"]]
		var v: Node3D = g["v"]
		var idx: int = PLAYERS.find(String(it["carriedBy"])) if it["carriedBy"] != null else -1
		if idx >= 0 and ending < 0.0:
			var e: LittleElfView = elves[idx]
			var ps: Dictionary = shown.get(ps_list[idx]["id"], ps_list[idx])
			GiftModels.place_on_hands(v, e.carry_frame(), ps["x"], ps["z"], ps["yaw"], ELF_SCALE)
		elif (state["placed"] as Array).has(it["id"]):
			# 현관에 놓은 선물: 계단 윗단, 문 바로 앞
			var k: int = maxi(0, start_items.map(func(q: Dictionary) -> String: return q["id"]).find(it["id"]))
			var d: Vector3 = place.doorstep[k]
			GiftModels.place_on_ground(v, d.x, d.z)
			v.position.y = d.y
			v.rotation.y = YAW_BACK + (-0.25 if k else 0.2)
		else:
			GiftModels.place_on_ground(v, it["x"], it["z"])
			v.position.y = DataCh1.porch_ground_y(it)
		hold_tween.apply(it["id"], v, idx >= 0, elapsed)


func _pitching(id: String) -> bool:
	return elapsed - float(pitch_at.get(id, -9.0)) < (1.0 - PITCH_FROM) * LittleElfPoses.PITCH_SEC


## 날아가는 눈뭉치: 던진 손에서(팔이 앞으로 나온 순간부터) 과녁 높이(빗나가면 땅)까지 포물선
func _draw_balls() -> void:
	var balls: Array = state.get("balls", [])
	while flying.size() < balls.size():
		flying.append(Shapes.put(self, _ball_mesh, _snow_ball_mat))
	var db: Dictionary = Chapter1.DOORBELL
	var wt: Dictionary = Chapter1.WINDOW_TARGET
	var bu: Dictionary = Chapter1.BUCKET
	for k: int in flying.size():
		var m: MeshInstance3D = flying[k]
		m.visible = k < balls.size()
		if not m.visible:
			continue
		var b: Dictionary = balls[k]
		var fly: float = maxf(0.05, float(b["dur"]) - PITCH_WAIT)
		var u: float = minf(1.0, (float(b["t"]) - PITCH_WAIT) / fly)
		if u < 0.0:
			m.visible = false
			continue
		var x0: float = b["x0"]
		var z0: float = b["z0"]
		var x1: float = b["x1"]
		var z1: float = b["z1"]
		# 손은 몸보다 조금 앞에 나와 있다
		var dist: float = maxf(0.01, XZ.hypot(x1 - x0, z1 - z0))
		var ahead: float = minf(0.35, dist * 0.5) / dist
		x0 += (x1 - x0) * ahead
		z0 += (z1 - z0) * ahead
		var tgt: Variant = b.get("target")
		var end_y: float = DataCh1.porch_ground_y(XZ.of(x1, z1))
		if b.get("y1") != null and (tgt != null or b.get("wall", false) == true):
			end_y = float(b["y1"])
		elif tgt == "doorbell":
			end_y = db["y"]
		elif tgt == "window":
			end_y = wt["y"]
		elif tgt == "bucket":
			end_y = bu["y"]
		var start_y: float = DataCh1.porch_ground_y(XZ.of(x0, z0)) + 0.95 * ELF_SCALE
		m.position = Vector3(x0 + (x1 - x0) * u, start_y * (1.0 - u) + end_y * u + 4.0 * (9.8 * fly * fly / 8.0) * u * (1.0 - u), z0 + (z1 - z0) * u)


## 앞세워 보여 줄 곳: 찾았으면 유나 창가(무궁화 꽃: 창가가 늘 화면에), 아니면 없음(어느 집인지 화면이 알려 주면 안 된다)
func _goal() -> Variant:
	if state["found"]:
		var yard: Dictionary = DataCh1.YARD
		var yw: Dictionary = GameData.get_value("data_chapter1", "YUNA_WINDOW")
		return DataLane.w(float(yard["back"]) + 2.2, float(yw["t"]) - 3.0)
	return null


func _draw_camera(frame: float) -> void:
	establish = maxf(0.0, establish - frame)
	var est: Dictionary = DataLane.w(ESTABLISH_LANE.x, ESTABLISH_LANE.y)
	var want: Dictionary = {"x": est["x"], "z": est["z"], "viewH": ESTABLISH_VIEW_H}
	if establish == 0.0:
		var yard: Dictionary = DataCh1.YARD
		var yw: Dictionary = GameData.get_value("data_chapter1", "YUNA_WINDOW")
		var live: Array = (state["players"] as Array).filter(func(p: Dictionary) -> bool: return p["connected"])
		var near: bool = state["found"] and live.any(func(p: Dictionary) -> bool: return float(DataLane.to_lane(p)["s"]) > float(yard["front"]) - 8.0)
		var pts: Array = live.duplicate()
		if near:
			pts.append(DataLane.w(float(yard["back"]) + 11.0, float(yw["t"]) + 1.0))
			pts.append(DataLane.w(float(yard["back"]) + 11.0, float(Chapter1.PORCH["t"]) - 1.0))
		want = Framing.frame_for(pts, null if near else _goal(), aspect, CAMERA_YAW, CAMERA_PITCH)
		var held: Dictionary = Framing.dead_zone({"x": cam_target.x, "z": cam_target.z}, want)
		want = {"x": held["x"], "z": held["z"], "viewH": float(want["viewH"]) * VIEW_K}
	var b: Dictionary = Chapter1.CH1_BOUNDS
	var tx: float = clampf(float(want["x"]), float(b["minX"]), float(b["maxX"]))
	var tz: float = clampf(float(want["z"]), float(b["minZ"]), float(b["maxZ"]))
	var k: float = 1.0 if snap_camera else 1.0 - exp(-frame * 3.0)
	var kz: float = 1.0 if snap_camera else 1.0 - exp(-frame * (4.0 if float(want["viewH"]) > view_h else 1.2))
	snap_camera = false
	cam_target.x += (tx - cam_target.x) * k
	cam_target.z += (tz - cam_target.z) * k
	view_h += (float(want["viewH"]) - view_h) * kz
	camera.size = view_h
	camera.look_at_from_position(cam_target + cam_offset, cam_target)


## 끝 장면: 성에가 걷히고 사진기가 현관 앞으로(유나가 선물을 들여간다) → 창 앞으로 → 다 그린 고래 스케치북을 들어 보인다
func _draw_ending(frame: float) -> void:
	ending += frame
	if ending > ENDING_LEN and ending - frame <= ENDING_LEN:
		finished.emit()
	if with_videos and ending >= ENDING_CLIP_AT and ending - frame < ENDING_CLIP_AT:
		_play("ch1-ending", _end_clip_done)
	var t: float = ending
	var sg: Callable = func(a: float, b2: float) -> float: return clampf((t - a) / (b2 - a), 0.0, 1.0)
	var ez: Callable = func(x: float) -> float: return x * x * (3.0 - 2.0 * x)
	(place.frost.material_override as StandardMaterial3D).albedo_color.a = Chapter1Place.FROST_OPACITY * (1.0 - float(sg.call(0.0, 1.2)))
	place.set_door(1.0 if t < 2.0 else maxf(0.0, 1.0 - (t - 2.0) / 0.4), 0.0 if t < 2.0 else null, t > 0.5, true)
	var take: float = sg.call(0.9, 1.7)
	for id: String in gifts:
		var v: Node3D = gifts[id]["v"]
		v.scale = Vector3.ONE * maxf(0.001, (1.0 - take) * float(gifts[id]["base"]))
	place.set_gaze("door" if t < 2.4 else ("look" if t < 4.0 else "show"), 0.0, t)
	for e: LittleElfView in elves:
		e.act("")
	# 사진기: 지금 자리에서 현관 앞으로 → 2.2~3.2초에 창 앞으로
	var k: float = ez.call(sg.call(0.0, 1.4))
	var to_win: float = ez.call(sg.call(2.2, 3.2))
	var look: Vector3 = place.door_center.lerp(place.window_center, to_win)
	var lane: Dictionary = DataLane.to_lane(XZ.of(look.x, look.z))
	var front: Dictionary = DataLane.w(float(lane["s"]) - 7.5 - 1.5 * (1.0 - to_win), float(lane["t"]) + 0.6)
	var from: Vector3 = _end_from
	var pos: Vector3 = Vector3(from.x + (float(front["x"]) - from.x) * k, from.y + (3.4 + 0.6 * (1.0 - to_win) - from.y) * k, from.z + (float(front["z"]) - from.z) * k)
	end_cam.current = true
	end_cam.look_at_from_position(pos, Vector3(look.x, look.y - 0.3 * k, look.z))
	camera.global_position = end_cam.global_position  # 눈 내림·흐리기 기준


func _guard_points() -> Array:
	var pts: Array = []
	for e: LittleElfView in elves:
		pts.append(Vector3(e.position.x, e.position.y + 0.5 * ELF_SCALE, e.position.z))
		pts.append(Vector3(e.position.x, e.position.y + 1.05 * ELF_SCALE, e.position.z))
	return pts


# ───────────── 시험·촬영 ─────────────

## 요정을 길 좌표 자리로 바로 옮긴다(사진기도 바로 따라간다)
func debug_place(id: String, s: float, t: float, facing: float = 0.0) -> void:
	var p: Dictionary = DataLane.w(s, t)
	var players: Array = []
	for q: Dictionary in state["players"]:
		players.append(JS.with_(q, {"x": p["x"], "z": p["z"], "facing": facing}) if q["id"] == id else q)
	state = JS.with_(state, {"players": players})
	shown.erase(id)
	snap_camera = true
	establish = 0.0


func debug_found() -> void:
	state = JS.with_(state, {"found": true, "gateOpen": true})


## 초인종을 맞힌 것으로(유나가 현관으로 나온다)
func hit_doorbell() -> void:
	var c: Dictionary = DataLane.w(Chapter1.DOORBELL["s"], Chapter1.DOORBELL["t"])
	var balls: Array = (state.get("balls", []) as Array).duplicate()
	balls.append({"from": "p1", "x0": c["x"], "z0": c["z"], "x1": c["x"], "z1": c["z"], "t": 0, "dur": 0.01, "target": "doorbell"})
	state = JS.with_(state, {"balls": balls})

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	if state["complete"]:
		return
	state = JS.with_(state, {"complete": true})
	_on_event({"type": "complete"})
