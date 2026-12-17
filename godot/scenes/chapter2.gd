# 2장: 수선집과 빨간 코트(웹판 src/game/chapter2.ts·chapter2Screen.ts). 한 키보드 두 요정(1P WASD·E, 2P 방향키·Enter).
# 판정은 1단계에서 옮긴 규칙 코어 Sewing(60Hz 고정 간격), 이 스크립트는 화면만 그린다.
# 놀이: 둘이 나무 상자를 담 앞으로 밀고 한 명이 밟고 넘는다 → 바깥 요정이 화분 밑 열쇠를 찾아 던져 준다 → 안쪽 요정이 자물쇠를 연다
#   → 재봉틀 상자를 둘이 들고(지치면 교대·쉬기) 좁은 문·지그재그 마당·ㄱ자 통로를 지나 작업실 작업대에 내려놓는다.
# 장소는 scripts/view/chapter2_place.gd. 시작 영상 intro2, 끝 영상 ch2-red-coat(CinemaPlayer).
# 끝 장면(2026-12-09 사용자 결정): 재봉사가 새 재봉틀로 소매를 박고 실을 끊는다 → 소녀가 두 손을 내밀어 본다 → 끝 영상.
# 아직: 팀 시간·체크포인트, 터치 단추, 여러 기기.
# F3: 충돌체 선 켜고 끄기(개발 도구).
extends Node3D

signal finished

const CAMERA_YAW: float = PI / 4
const CAMERA_PITCH: float = 0.6154797  # atan(1/√2)
const CAM_DIST: float = 40.0
const VIEW_HEIGHT: float = 12.0
const SIM_DT: float = 1.0 / 60.0
const ACCEL_SEC: float = 0.06
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686
const PLAYERS: Array[String] = ["p0", "p1"]
## 끝 장면 시간표(초): 까맣게 시작 · 무대 바꿈 · 다시 밝음 · 실 끊기 · 소녀 차례 · 끝 영상 · 끝
const ENDING: Dictionary = {"dark": 1.4, "stage": 1.8, "light": 2.3, "snip": 4.9, "show": 6.7, "clip": 9.6, "end": 10.2}
## Godot판 2장 배치: 웹판 "ch2" + 작업실 두 사람(재봉사·소녀)이 막는 자리. 규칙 기록 대조에 쓰는 "ch2"는 그대로 둔다
const LAYOUT: String = "ch2_shop"

## 시작·끝 영상을 틀지(시험은 끈다)
var with_videos: bool = true
var cinema: CinemaPlayer = null

var sewing: Dictionary
var place: Chapter2Place
var keys: Array[KeyState] = []
var eased: Dictionary = {}
var elves: Array[LittleElfView] = []
var rings: Array[MeshInstance3D] = []
var bars: Array[StaminaBar] = []
var swaps: Array[SwapSign] = []
var bar_at: Array[Vector3] = []
var crate: Node3D
var key: Node3D
var key_glint: MeshInstance3D
var tracks: SnowTracks
var snow: Snowfall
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
var zoom: float = 0.76
var lock_focus: float = 0.0
var crate_h: float = 0.0
var aspect: float = 16.0 / 9.0
var snap_camera: bool = false
var acc: float = 0.0
var elapsed: float = 0.0
var events: Array = []
var acting: Dictionary = {}
var last_key: String = ""
## 끝 장면 시각(초). -1이면 아직
var ending: float = -1.0
var intro_fade: float = 0.8
var _snow_space: String = ""


func _ready() -> void:
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(CAMERA_PITCH), sin(CAMERA_PITCH), cos(CAMERA_YAW) * cos(CAMERA_PITCH)) * CAM_DIST
	cam_target = Vector3(0.3, 0, float(DataCh2.CH2["crateStart"]["z"]))
	_light()
	place = Chapter2Place.new("normal")
	add_child(place)
	tracks = SnowTracks.new()
	tracks.on_snow = _on_snow
	add_child(tracks)
	snow = Snowfall.new()
	add_child(snow)
	fx = PlayFx.new()
	add_child(fx)
	sfx = Sfx.new()
	add_child(sfx)
	sewing = create_state()
	_build_actors()
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.1
	camera.far = 200.0
	add_child(camera)
	camera.current = true
	end_cam = Camera3D.new()
	end_cam.fov = 40.0
	end_cam.near = 0.1
	end_cam.far = 200.0
	add_child(end_cam)
	colliders_view = ColliderView.build(Sewing.layout_of(sewing)["walls"])
	colliders_view.visible = false
	add_child(colliders_view)
	for seat: String in ["p1", "p2"]:
		var k: KeyState = KeyState.new(KeyState.keymap(seat))
		keys.append(k)
		KeyboardHub.attach(k)
	get_viewport().size_changed.connect(_resize)
	_resize()
	_draw(0.0)
	StaticBatch.create(place)
	if with_videos:
		_play("intro2", func(_ok: bool) -> void: intro_fade = 0.8)


## 2장 처음 상태(Godot판 배치)
static func create_state() -> Dictionary:
	if not Sewing.LAYOUTS.has(LAYOUT):
		var lay: Dictionary = (Sewing.LAYOUTS["ch2"] as Dictionary).duplicate()
		var walls: Array = (lay["walls"] as Array).duplicate()
		walls.append(Collision.circle(Chapter2Place.SEAMSTRESS_AT.x, Chapter2Place.SEAMSTRESS_AT.z, 0.5))
		walls.append(Collision.circle(Chapter2Place.GIRL_AT.x, Chapter2Place.GIRL_AT.z, 0.35))
		lay["walls"] = walls
		Sewing.LAYOUTS[LAYOUT] = lay
	return JS.with_(Sewing.create_sewing(PLAYERS), {"layout": LAYOUT})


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
	moon.directional_shadow_max_distance = 80.0
	add_child(moon)
	moon.look_at_from_position(Vector3(-8, 16, 6), Vector3.ZERO)


func _build_actors() -> void:
	hud = CanvasLayer.new()
	hud.name = "Hud"
	add_child(hud)
	controls = ControlsView.new()  # 행동 안내·터치
	hud.add_child(controls)
	quest = QuestView.new()  # 왼쪽 위 할 일
	hud.add_child(quest)
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	var elf_scene: PackedScene = load("res://scenes/characters/little_elf.tscn")
	for i: int in PLAYERS.size():
		var e: LittleElfView = elf_scene.instantiate() as LittleElfView
		e.slot = i
		add_child(e)
		elves.append(e)
		var r: MeshInstance3D = GiftModels.target_ring()
		(r.material_override as StandardMaterial3D).albedo_color = Color(Color((looks[i] as Dictionary)["hat"]), 0.9)
		add_child(r)
		rings.append(r)
		var bar: StaminaBar = StaminaBar.new()
		bar.visible = false
		hud.add_child(bar)
		bars.append(bar)
		var sw: SwapSign = SwapSign.new()
		sw.visible = false
		hud.add_child(sw)
		swaps.append(sw)
		bar_at.append(Vector3.ZERO)
	crate = GiftModels.create("sewing")
	# 한쪽 손잡이에 노란 띠(가로·세로를 알아보기 쉽게)
	Shapes.put(crate, Shapes.cyl(0.045, 0.045, 0.33, 8), Shapes.mat("#ffc65c", 0.85, 0.0, "#77400e"), Vector3(0.79, 0.4, 0), Vector3(PI / 2, 0, 0))
	add_child(crate)
	key = Chapter2Place.key_mesh()
	key.scale = Vector3.ONE * 1.6
	key.visible = false
	add_child(key)
	key_glint = Chapter2Place.sparkle_mesh()
	key_glint.visible = false
	add_child(key_glint)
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


## 발자국이 찍히는 눈밭인가(덧문 안쪽·돌 디딤판 위는 아니다)
func _on_snow(x: float, z: float) -> bool:
	var c: Dictionary = DataCh2.CH2["corridor"]
	if z <= float(DataCh2.CH2["door"]["z"]) + 0.2:
		return false
	if absf(x) < 1.0 and z < float(c["hz0"]) + 0.65:
		return false
	if x > -1.0 and x < float(c["vx1"]) + 0.1 and absf(z - (float(c["hz0"]) + float(c["hz1"])) / 2.0) < 1.0:
		return false
	return not (x > float(c["vx0"]) - 0.1 and x < float(c["vx1"]) + 0.1 and z > float(c["hz1"]) - 0.2 and z < float(c["entryZ"]) + 0.95)


# ───────────── 판정 ─────────────

func _player(id: String) -> Dictionary:
	return JS.find_by(sewing["players"], "id", id)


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
	var live: bool = not sewing["delivered"]
	var inputs: Dictionary = {}
	for i: int in PLAYERS.size():
		inputs[PLAYERS[i]] = _input_of(i, live)
	inputs = Net.inputs(inputs, live)
	if Net.is_guest():  # 참가자: 판정은 방장 기기에서. 받은 상태로 그리고 받은 사건으로 소리·연출
		while acc >= SIM_DT:
			acc -= SIM_DT
			elapsed += SIM_DT
		sewing = Net.apply(sewing)
		for e: Dictionary in Net.take_events():
			_on_event(e)
	while acc >= SIM_DT:
		var r: Dictionary = Sewing.step(sewing, _ease_inputs(inputs), SIM_DT)
		sewing = r["state"]
		for e: Dictionary in r["events"]:
			_on_event(e)
		for id: String in inputs:
			inputs[id] = JS.with_(inputs[id], {"actionDown": false})
		acc -= SIM_DT
		elapsed += SIM_DT
	Net.publish(sewing)
	quest.show_quest(Quests.ch2(sewing))
	_draw(frame)


## 사건 → 효과음(웹판 sfxForEvent의 2장 부분)
static func sound_of(e: Dictionary) -> String:
	match String(e["type"]):
		"grab", "lift", "handover", "keyPicked":
			return "pick"
		"release", "keyLanded":
			return "drop"
		"climb", "brace", "unlock":
			return "click"
		"boxPushed":
			return "thud"
		"keyFound", "keyCaught", "gateOpened", "spaceCommitted":
			return "ok"
		"keyThrown":
			return "throw"
		"exhausted":
			return "wrong"
		"delivered":
			return "complete"
	return ""


func _on_event(e: Dictionary) -> void:
	Net.emit(e)
	events.append(e)
	var snd: String = sound_of(e)
	if snd != "":
		sfx.play(snd)
	match String(e["type"]):
		"boxPushed":
			var b: Dictionary = sewing["route"]["box"]
			fx.puff(b["x"], 0.1, b["z"], 8, 1.2)
		"keyFound":
			var kp: Dictionary = DataCh2.CH2["keyPot"]
			fx.sparkle(kp["x"], 0.4, kp["z"], 10, 0.4, Color("#ffe6a0"))
		"delivered":
			ending = 0.0
			var bn: Dictionary = DataCh2.CH2["bench"]
			fx.sparkle(bn["x"], 1.4, bn["z"], 16, 0.5, Color("#ffe6a0"))


# ───────────── 그리기 ─────────────

func _in_corridor(x: float, z: float) -> bool:
	var c: Dictionary = DataCh2.CH2["corridor"]
	var across: bool = z > float(c["hz0"]) - 0.3 and z < float(c["hz1"]) + 0.6 and x > -1.6 and x < float(c["vx1"]) + 0.4
	var along: bool = x > float(c["vx0"]) - 0.6 and x < float(c["vx1"]) + 0.4 and z > float(c["hz0"]) and z < float(c["entryZ"]) + 1.2
	return across or along


func _in_passage(z: float) -> bool:
	return z < float(DataCh2.CH2["door"]["z"]) + 0.7 and z > float(DataCh2.CH2["boundaryZ"]) - 2.0


func _draw(frame: float) -> void:
	var r: Dictionary = sewing["route"]
	var c: Dictionary = sewing["crate"]
	_key_acts(r["key"])
	var want_h: float = 0.0
	if c["lifted"]:
		want_h = 0.35
	elif c["place"] == "stand":
		want_h = 0.47
	elif c["place"] == "bench":
		want_h = 0.855
	crate_h += (want_h - crate_h) * (1.0 - exp(-frame * 13.0))
	crate.position = Vector3(c["x"], crate_h, c["z"])
	crate.rotation.y = float(c["yaw"]) - PI / 2
	key.visible = false
	key_glint.visible = false
	for i: int in PLAYERS.size():
		_draw_elf(i, sewing["players"][i], r, c)
	_draw_key(r["key"])
	# 통로·작업실 입구에 누가 있으면 앞을 가리는 벽을, ㄱ자 통로에 있으면 헛간을 반투명하게
	var through: bool = _in_passage(c["z"])
	var shed: bool = _in_corridor(c["x"], c["z"])
	for p: Dictionary in sewing["players"]:
		through = through or _in_passage(p["z"])
		shed = shed or _in_corridor(p["x"], p["z"])
	var gate_fade: bool = r["unlock"] != null
	if r["key"]["at"] == "held" and not r["gateOpen"]:
		var h: Dictionary = _player(r["key"]["id"])
		var lk: Dictionary = DataCh2.CH2["lock"]
		gate_fade = gate_fade or (float(h["z"]) < Chapter2Place.FENCE_Z and XZ.hypot(float(h["x"]) - float(lk["x"]), float(h["z"]) - float(lk["standZ"])) < 1.6)
	place.update(frame, {
		"reveal": "open" if sewing["space"] == "workshop" else ("glimpse" if through else "hidden"),
		"see_through": through,
		"bench_ready": c["lifted"] and Sewing.bench_alignment(sewing) == "ready",
		"gate_open": r["gateOpen"],
		"box": r["box"],
		"key_found": r["key"]["at"] != "hidden",
		"unlock": float(r["unlock"]["t"]) if r["unlock"] != null else -1.0,
		"gate_fade": gate_fade,
		"shed_fade": shed,
		"t": elapsed,
	})
	fx.update(frame)
	tracks.update(elapsed)
	_draw_camera(frame, r)
	var dark: float = 0.0
	if ending >= 0.0:
		dark = _draw_ending(frame)
	if _snow_space != sewing["space"]:
		_snow_space = sewing["space"]
		snow.set_count(Quality.snow_count("normal", false) * Snowfall.PLAY_K if _snow_space == "yard" else 0.0)
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	intro_fade = maxf(0.0, intro_fade - frame)
	fade_rect.color.a = maxf(dark, minf(1.0, intro_fade / 0.8))
	for i: int in bars.size():
		if bars[i].visible:
			bars[i].place(camera.unproject_position(bar_at[i]), frame)
		if swaps[i].visible:
			swaps[i].place(camera.unproject_position(bar_at[i]) + Vector2(0, -StaminaBar.H / 2.0 - 3.0))


## 열쇠 상태가 바뀐 순간: 던지기·받기 동작을 한 번
func _key_acts(k: Dictionary) -> void:
	var tag: String = String(k["at"])
	if tag == "held":
		tag += ":" + String(k["id"])
	elif tag == "flying":
		tag += ":" + String(k["by"])
	if tag == last_key:
		return
	if tag.begins_with("flying"):
		var e: LittleElfView = elves[PLAYERS.find(k["by"])]
		if not e.act("Throw", {"once": true, "fade": 0.1}):
			e.act("Interact", {"once": true})
	elif tag.begins_with("held"):
		elves[PLAYERS.find(k["id"])].act("Interact", {"once": true, "speed": 1.6 if last_key.begins_with("flying") else 1.0})
	last_key = tag


func _draw_elf(i: int, p: Dictionary, r: Dictionary, c: Dictionary) -> void:
	var e: LittleElfView = elves[i]
	var id: String = p["id"]
	var pos: Vector3 = Vector3(p["x"], 0, p["z"])
	# 담 넘기·상자 밀기·자물쇠 열기: 규칙과 같은 경로·진행에 몸과 자세를 맞춘다
	var want: String = ""
	var o: Dictionary = {}
	if r["climb"] != null and r["climb"]["id"] == id:
		var cp: Dictionary = Sewing.climb_pose(r["climb"])
		pos = Vector3(cp["x"], cp["y"], cp["z"])
		want = "ClimbOut" if r["climb"]["out"] else "Climb"
		o = {"once": true, "at": r["climb"]["t"]}
	elif r["unlock"] != null and r["unlock"]["id"] == id:
		want = "Unlock"
		o = {"once": true, "at": r["unlock"]["t"]}
	elif r["push"] != null and not JS.find_by(r["push"]["who"], "id", id).is_empty():
		var w: Dictionary = JS.find_by(Sewing.push_pose(r["push"])["elves"], "id", id)
		pos = Vector3(w["x"], 0, w["z"])
		want = "Push"
		o = {"once": true, "at": r["push"]["t"]}
	else:
		var br: Dictionary = JS.find_by(r["brace"], "id", id)
		if not br.is_empty():
			var bp: Dictionary = Sewing.brace_spot_pos(r["box"], br)
			pos = Vector3(bp["x"], 0, bp["z"])
			want = "Push"
			o = {"once": false, "at": 0.2}
	e.position = pos
	e.rotation.y = p["facing"]
	if want != "":
		e.act(want, o)
	elif acting.get(id, "") != "":
		e.act("")
	acting[id] = want
	var tired: bool = Sewing.needs_swap(sewing, p)
	var carry: String = "none"
	if p["holding"] != null:
		carry = "heavy" if c["lifted"] else "grip"
	e.animate(elapsed, p["moving"] and want == "", {"carry": carry, "act": 0.0, "tired": tired})
	if pos.y < 0.02:
		tracks.walk(id, pos.x, pos.z, false, elapsed)
	else:
		tracks.forget(id)
	bar_at[i] = Vector3(pos.x, pos.y + 2.05, pos.z)
	var live: bool = ending < 0.0
	bars[i].set_bar(float(p["stamina"]), tired, live and (p["holding"] != null or float(p["stamina"]) < 100.0))
	swaps[i].visible = tired and live
	# 대상 고리: 지금 행동하면 무엇을 하는지
	var a: Dictionary = Sewing.plan_action(sewing, id) if live else {"kind": "none"}
	controls.hint(i, ActionIcons.sewing_icon(a["kind"]))
	var at: Variant = null
	match String(a["kind"]):
		"grab", "handover":
			at = Sewing.grip_pos(c, a["handle"])
		"search":
			at = DataCh2.CH2["keyPot"]
		"pickKey":
			at = r["key"]
		"unlock":
			at = XZ.of(DataCh2.CH2["lock"]["x"], float(DataCh2.CH2["lock"]["z"]) - 0.1)
		"throwKey":
			at = Sewing.key_aim(sewing, p)
		"push", "climb":
			at = r["box"]
	var ring: MeshInstance3D = rings[i]
	ring.visible = at != null
	if at != null:
		ring.position = Vector3(at["x"], 0.03 + i * 0.005, at["z"])
	ring.scale = Vector3.ONE * (0.8 + sin(elapsed * 6.0) * 0.05)
	# 손에 든 열쇠
	var unlocking: bool = r["unlock"] != null and r["unlock"]["id"] == id and float(r["unlock"]["t"]) < 0.28
	if unlocking or (r["key"]["at"] == "held" and r["key"]["id"] == id):
		var h: Array[Vector3] = e.hands()
		key.visible = true
		key.position = h[1] if not h.is_empty() else pos + Vector3(0, 0.8, 0)
		key.rotation = Vector3(0.4, e.rotation.y, -0.5)


func _draw_key(k: Dictionary) -> void:
	if k["at"] == "flying":
		var f: Dictionary = Sewing.key_flight(k)
		key.visible = true
		key.position = Vector3(f["x"], f["y"], f["z"])
		key.rotation = Vector3(elapsed * 14.0, atan2(float(k["tx"]) - float(k["fx"]), float(k["tz"]) - float(k["fz"])), 0.3)
	elif k["at"] == "ground":
		key.visible = true
		key.position = Vector3(k["x"], 0.025, k["z"])
		key.rotation = Vector3(-PI / 2, 0, 0.6)
		key_glint.visible = true
		key_glint.position = Vector3(k["x"], 0.18, k["z"])
		key_glint.scale = Vector3.ONE * (0.35 + 0.1 * sin(elapsed * 5.0))


func _draw_camera(frame: float, r: Dictionary) -> void:
	var cx: float = 0.0
	var cz: float = 0.0
	for p: Dictionary in sewing["players"]:
		cx += float(p["x"]) / PLAYERS.size()
		cz += float(p["z"]) / PLAYERS.size()
	var lim: Dictionary = DataCh2.CH2["camera"][sewing["space"]]
	var lk: Dictionary = DataCh2.CH2["lock"]
	# 자물쇠를 여는 동안 조금 당겨 본다
	lock_focus += ((1.0 if r["unlock"] != null else 0.0) - lock_focus) * (1.0 - exp(-frame * 3.0))
	var inside: float = smoothstep(3.6, 8.2, -cz) if sewing["space"] == "workshop" else 0.0
	var tx: float = lerpf(clampf(cx, lim["minX"], lim["maxX"]), lk["x"], 0.75 * lock_focus)
	var tz: float = lerpf(clampf(cz - inside * 0.62, lim["minZ"], lim["maxZ"]), float(lk["z"]) - 0.2, 0.75 * lock_focus)
	var k: float = 1.0 if snap_camera else 1.0 - exp(-frame * 4.0)
	snap_camera = false
	cam_target.x += (tx - cam_target.x) * k
	cam_target.z += (tz - cam_target.z) * k
	zoom = lerpf(zoom, (1.0 + inside * 0.13 - 0.24 * smoothstep(12.0, 22.0, cz)) * (1.0 + 0.45 * lock_focus), k)
	camera.size = (VIEW_HEIGHT if aspect >= 1.0 else VIEW_HEIGHT / maxf(aspect, 0.6)) / zoom
	camera.look_at_from_position(cam_target + cam_offset, cam_target)


## 끝 장면. 돌려줌: 화면 어둡기(0~1)
func _draw_ending(frame: float) -> float:
	var before: float = ending
	ending += frame
	var t: float = ending
	var hit: Callable = func(k: String) -> bool: return before < float(ENDING[k]) and t >= float(ENDING[k])
	if hit.call("stage"):
		place.set_stage(true)
	if t >= float(ENDING["stage"]):
		_draw_stage(t, before)
	if hit.call("show"):
		sfx.play("ok")
		fx.sparkle(Chapter2Place.STAGE_GIRL.x, 1.1, Chapter2Place.STAGE_GIRL.z + 0.4, 12, 0.35, Color("#ffe6a0"))
	if hit.call("clip") and with_videos:
		_play("ch2-red-coat", _end_clip_done)
	if hit.call("end"):
		finished.emit()
	if t >= float(ENDING["end"]):
		return 1.0
	if t < float(ENDING["stage"]):
		return smoothstep(float(ENDING["dark"]), float(ENDING["stage"]), t)
	return 1.0 - smoothstep(float(ENDING["stage"]) + 0.1, float(ENDING["light"]), t)


func _end_clip_done(ok: bool) -> void:
	if ok:
		ending = float(ENDING["end"]) + 0.001
		fade_rect.color.a = 1.0
		finished.emit()


## 끝 장면 무대: 재봉사가 새 재봉틀로 빨간 소매를 박고 실을 끊는다 → 소녀가 손이 나온 소매를 내밀어 본다. 요정 둘은 앞에서 지켜보다 손을 흔든다
func _draw_stage(t: float, before: float) -> void:
	crate.visible = false
	var sewing_now: bool = t < float(ENDING["snip"])
	place.seamstress_clip = "SewSleeve" if sewing_now else "SnipThread"
	place.girl_clip = "BeforeRepair" if t < float(ENDING["show"]) else "ShowHands"
	# 박는 동안 새 재봉틀이 달달 떨린다
	place.new_machine.position.y = 0.86 + (absf(sin(t * 40.0)) * 0.008 if sewing_now else 0.0)
	if sewing_now and int(t / 0.3) != int(before / 0.3):
		sfx.play("click")
	var spots: Array[Vector3] = [Vector3(-1.55, 0, -9.0), Vector3(2.9, 0, -8.5)]
	for i: int in elves.size():
		var e: LittleElfView = elves[i]
		var d: Vector3 = Vector3(0.8, 0, -9.7) - spots[i]
		e.position = spots[i]
		e.rotation.y = atan2(d.x, d.z)
		e.act("Wave" if t > float(ENDING["show"]) + 0.6 else "")
		e.animate(elapsed, false, {"carry": "none"})
	var k: float = smoothstep(float(ENDING["show"]) - 0.5, float(ENDING["show"]) + 0.9, t)
	var pos: Vector3 = Vector3(1.6, 2.4, -4.7).lerp(Vector3(2.3, 1.9, -5.9), k)
	end_cam.current = true
	end_cam.look_at_from_position(pos, Vector3(0.6, 1.0, -9.6).lerp(Vector3(1.35, 1.1, -9.7), k))


# ───────────── 시험·촬영 ─────────────

func debug_place(id: String, x: float, z: float, facing: float = 0.0) -> void:
	var ps: Array = (sewing["players"] as Array).map(func(p: Dictionary) -> Dictionary: return JS.with_(p, {"x": x, "z": z, "facing": facing}) if p["id"] == id else p)
	sewing = JS.with_(sewing, {"players": ps})
	snap_camera = true


func debug_route(patch: Dictionary) -> void:
	sewing = JS.with_(sewing, {"route": JS.with_(sewing["route"], patch)})


## 재봉틀 상자를 그 자리에(들린 채면 두 요정이 양 손잡이를 쥔다)
func debug_crate(x: float, z: float, yaw: float, lifted: bool) -> void:
	var c: Dictionary = JS.with_(sewing["crate"], {"x": x, "z": z, "yaw": yaw, "lifted": lifted, "place": "ground"})
	var handles: Array = [null, null]
	if lifted:
		handles = ["p0", "p1"]
	sewing = JS.with_(sewing, {"crate": c, "handles": handles})
	var ps: Array = []
	for i: int in PLAYERS.size():
		var p: Dictionary = sewing["players"][i]
		if lifted:
			var g: Dictionary = Sewing.grip_pos(c, i)
			p = JS.with_(p, {"holding": i, "x": g["x"], "z": g["z"], "facing": atan2(x - float(g["x"]), z - float(g["z"]))})
		else:
			p = JS.with_(p, {"holding": null})
		ps.append(p)
	sewing = JS.with_(sewing, {"players": ps})
	snap_camera = true

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	if sewing["delivered"]:
		return
	sewing = JS.with_(sewing, {"delivered": true})
	_on_event({"type": "delivered"})
