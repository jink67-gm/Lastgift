# 0장: 썰매에서 떨어진 선물 나누기(웹판 src/game/chapter0.ts). 한 키보드 두 요정(1P WASD·E, 2P 방향키·Enter).
# 판정은 1단계에서 옮긴 규칙 코어 Sorting(60Hz 고정 간격)을 그대로 쓰고, 이 스크립트는 화면만 그린다.
# 마을 거리 넷이 열린 광장(data_village, 2026-12-10 사용자 「네, 열어 줘」).
#
# 옮긴 것: 광장·거리, 요정 둘(걸음 기울기·발밑 눈가루·손 동작·마법 빛줄기), 선물·부품·재봉틀(손 위·깔개로 미끄러짐·통 튐),
#   놀거리(눈더미 파기·차양 흔들기·축구공·눈뭉치 힘 모아 던지기·얼음판·트리 종), 루돌프 둘(달래기·빛 끈·고삐),
#   산타·도토, 모으는 곳 안내 빛·고리들, 화면 흔들림, 구도(처음 광장 전체 → 두 요정 + 다음 목표), 끝 장면(빛길 따라 유나네 거리로).
# 효과음: Kenney 소리(CC0, scripts/audio/sfx.gd). 사건마다 웹판과 같은 짝.
# 체력·힘 막대와 교대 표시는 화면 위 2D(scripts/view/stamina_bar.gd·swap_sign.gd).
# 프롤로그(밤하늘 비행 → 불시착, 30초)는 scenes/prologue0.gd: 도는 동안 이 장면은 판정·그리기를 멈추고, 끝나면 놀이 시작 자리에서 이어진다.
# 아직: 팀 시간·체크포인트, 터치 단추, 여러 기기.
# F3: 충돌체 선 켜고 끄기(개발 도구).
extends Node3D

## 끝 장면이 다 끝났다(빛길 따라 유나네 거리로 떠난 뒤): 다음 장으로
signal finished

const CAMERA_YAW: float = PI / 4
## 내려다보는 각(웹판 30°)
const CAMERA_PITCH: float = deg_to_rad(30.0)
const CAM_DIST: float = 40.0
## 처음 몇 초 광장 전체를 넓게(배달지 네 곳과 썰매가 한 화면에)
const ESTABLISH: Dictionary = {"x": 0.0, "z": -2.0, "viewH": 26.0, "sec": 3.2}
const SIM_DT: float = 1.0 / 60.0
## 요정 크기: 0장 화면에서 1.2배(판정은 그대로)
const ELF_SCALE: float = 1.2
## 손맛(2026-12-10): 키 입력을 약 0.1초에 걸쳐 붙였다 뗀다
const ACCEL_SEC: float = 0.06
const SHAKE_SEC: float = 0.28
const FROST: Color = Color("#6cc8ff")
const GOLD: Color = Color("#ffc94a")
const LEASH_RED: Color = Color("#ff5a4a")
const MOTION_SEC: Dictionary = {"HandDig": 0.85, "ShakePole": 0.85, "Cast": 0.8, "Scoop": 0.6, "Pack": 0.9}
## 빛줄기 없이 손으로 하는 동작
const NO_LIGHT: Color = Color(1, 1, 1, 0)
## 끝 장면: 집어 들기 → 빛길 켜짐 → 빛을 따라 거리로
const ENDING: Dictionary = {"walk": 1.3, "pick": 1.45, "trail": 2.0, "go": 2.9, "next": 7.2}
## 빛 세기(plaza_walk와 같은 실측 값)
const AMBIENT_K: float = 1.0 / PI
const MOON_K: float = 0.0686
const PLAYERS: Array[String] = ["p0", "p1"]

var sort: Dictionary
var keys: Array[KeyState] = []
var eased: Dictionary = {}
var elves: Array[LittleElfView] = []
var rings: Array[MeshInstance3D] = []
var hand_balls: Array[MeshInstance3D] = []
var aim_rings: Array[MeshInstance3D] = []
## 머리 위 2D: 체력·힘 막대, 교대 표시(카메라가 움직인 뒤 화면 자리를 잡는다)
var hud: CanvasLayer
var controls: ControlsView
var quest: QuestView
var bars: Array[StaminaBar] = []
var swaps: Array[SwapSign] = []
var bar_at: Array[Vector3] = []
var swap_at: Array = []
var gifts: Dictionary = {}  # id → {v, span, base}
var crate: Node3D
var crate_ring: MeshInstance3D
var doto_ring: MeshInstance3D
var part_rings: Array[MeshInstance3D] = []
var rudolph_rings: Array[MeshInstance3D] = []
var leashes: Array[MeshInstance3D] = []
var rd_views: Dictionary = {}  # id → ReindeerView
var rd_shown: Dictionary = {}  # id → {x, z, yaw, moveT, heading}
var santa: Node3D
var doto: Node3D
var markers: Chapter0Props.Markers
var trail: Chapter0Props.GuideTrail
var dig_mound: Chapter0Props.DigMound
var fx: PlayFx
var sfx: Sfx
var tracks: SnowTracks
var snow: Snowfall
var fader: OcclusionFader
var plaza: Node3D
var camera: Camera3D
var colliders_view: MeshInstance3D
var hold_tween: GiftModels.HoldTween = GiftModels.HoldTween.new()
var env: Environment
var skids: Node3D
## 처음에 프롤로그를 보여 줄까(시험은 끈다). add_child 전에 정한다
var with_prologue: bool = true
var prologue: Prologue0 = null

var cam_target: Vector3 = Vector3(ESTABLISH["x"], 0, ESTABLISH["z"])
var cam_offset: Vector3
var view_h: float = ESTABLISH["viewH"]
var establish: float = ESTABLISH["sec"]
var aspect: float = 16.0 / 9.0
var snap_camera: bool = true
var shake_amp: float = 0.0
var shake_t: float = 0.0
var acc: float = 0.0
var elapsed: float = 0.0
var frame_dt: float = SIM_DT
var events: Array = []
## 화면에 보이는 자리(60Hz 판정 자리를 부드럽게 따라간다)
var shown: Dictionary = {}
var gait: Dictionary = {}
var motions: Dictionary = {}
## 던지려고 팔을 젖힌 요정 → 젖히기 시작한 때 / 눈뭉치가 손을 떠날 때(그때까지 손에 보인다)
var winding: Dictionary = {}
var release_at: Dictionary = {}
var act_at: Dictionary = {}
var react: Dictionary = {}
var slide_from: Dictionary = {}
var laters: Array = []
var ending: Dictionary = {}

var D0: Dictionary = {}  # data_chapter0 값들
var RD: Dictionary = {}  # data_rudolph 값들


func _d(key: String) -> Variant:
	return GameData.get_value("data_chapter0", key)


func _ready() -> void:
	for k: String in ["COLLECT", "RUG_Y", "SORT_GIFTS", "DIG", "SHAKE", "PARTS", "SNOW_SOURCES", "ICE", "HOLD", "THROW", "CH0"]:
		D0[k] = _d(k)
	for k: String in ["RUDOLPH_IDS", "RUDOLPH_HITCH", "RUDOLPH_LOST", "RUDOLPH_FOLLOW"]:
		RD[k] = GameData.get_value("data_rudolph", k)
	cam_offset = Vector3(sin(CAMERA_YAW) * cos(CAMERA_PITCH), sin(CAMERA_PITCH), cos(CAMERA_YAW) * cos(CAMERA_PITCH)) * CAM_DIST
	_light()
	plaza = PlazaView.create("normal", true)
	add_child(plaza)
	# 광장의 기본 도형 산타는 숨기고 사람 산타를 세운다
	var plain_santa: Node = plaza.find_child("santa", true, false)
	if plain_santa:
		(plain_santa as Node3D).visible = false
	tracks = SnowTracks.new()
	add_child(tracks)
	snow = Snowfall.new()
	snow.set_count(Quality.snow_count("normal", false) * Snowfall.PLAY_K)
	add_child(snow)
	var col: Dictionary = D0["COLLECT"]
	var mouth: Dictionary = GameData.get_value("data_plaza", "PLAZA_DRESSING")["alleyMouth"]
	markers = Chapter0Props.Markers.new()
	add_child(markers)
	trail = Chapter0Props.GuideTrail.new(Vector2(col["x"], col["z"]), Vector2(mouth["x"], mouth["z"]))
	add_child(trail)
	_skid_trails()
	sort = Sorting.create_sorting(PLAYERS)
	_build_actors()
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.near = 0.1
	camera.far = 300.0
	add_child(camera)
	StaticBatch.create(plaza, PlazaView.MOVING)
	fader = OcclusionFader.create(self)
	var walls: Array = (D0["CH0"] as Dictionary)["walls"]
	colliders_view = ColliderView.build(walls)
	colliders_view.visible = false
	add_child(colliders_view)
	for seat: String in ["p1", "p2"]:
		var k: KeyState = KeyState.new(KeyState.keymap(seat))
		keys.append(k)
		KeyboardHub.attach(k)
	get_viewport().size_changed.connect(_resize)
	_resize()
	_place_crew()
	_draw(0.0)
	if with_prologue:
		prologue = Prologue0.new(self)
		add_child(prologue)


func _exit_tree() -> void:
	for k: KeyState in keys:
		KeyboardHub.detach(k)


## 웹판: 반구광(하늘 #acbfe2) + 달빛 + 짙은 밤하늘(plaza_walk와 같다)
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
	moon.directional_shadow_max_distance = 60.0
	add_child(moon)
	moon.look_at_from_position(Vector3(-8, 16, 6), Vector3.ZERO)


## 썰매에서 떨어진 물건이 미끄러진 자국: 자국 끝에 주울 물건이 있다(차양 위 색연필은 빼고)
func _skid_trails() -> void:
	var sleigh_at: Dictionary = {}
	for p: Dictionary in GameData.get_value("data_plaza", "PLAZA_PROPS"):
		if p["kind"] == "sleigh":
			sleigh_at = p
	var to: Array = []
	for g: Dictionary in D0["SORT_GIFTS"]:
		if g["id"] != (D0["SHAKE"] as Dictionary)["item"]:
			to.append(g)
	to.append_array(D0["PARTS"])
	to.append((D0["CH0"] as Dictionary)["crateStart"])
	skids = Chapter0Props.skid_trails(sleigh_at, to)
	add_child(skids)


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
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	var elf_scene: PackedScene = load("res://scenes/characters/little_elf.tscn")
	for i: int in PLAYERS.size():
		var e: LittleElfView = elf_scene.instantiate() as LittleElfView
		e.slot = i
		e.scale = Vector3.ONE * ELF_SCALE
		add_child(e)
		elves.append(e)
		rings.append(_ring(Color((looks[i] as Dictionary)["hat"]), 1.0))
		var hb: MeshInstance3D = Chapter0Props.snowball()
		hb.visible = false
		add_child(hb)
		hand_balls.append(hb)
		# 눈뭉치 힘 모으는 동안: 떨어질 자리 고리(힘만큼 멀어진다)
		var ar: MeshInstance3D = _ring(Color("#ffd84a"), 1.1)
		ar.name = "AimRing"
		aim_rings.append(ar)
		var bar: StaminaBar = StaminaBar.new()
		bar.visible = false
		hud.add_child(bar)
		bars.append(bar)
		var sw: SwapSign = SwapSign.new()
		sw.visible = false
		hud.add_child(sw)
		swaps.append(sw)
		bar_at.append(Vector3.ZERO)
		swap_at.append(null)
	# 가벼운 선물 넷을 다 모으고 재봉틀만 남으면 재봉틀 둘레에 금빛 고리
	crate_ring = _ring(GOLD, 2.1)
	crate = GiftModels.create("sewing")
	add_child(crate)
	for g: Dictionary in D0["SORT_GIFTS"]:
		var v: Node3D = GiftModels.create(g["kind"])
		v.scale = Vector3.ONE * GiftModels.gift_scale(g["kind"], ELF_SCALE)
		add_child(v)
		gifts[g["id"]] = {"v": v, "span": GiftModels.hold_span(v, ELF_SCALE), "base": v.scale.x}
	# 썰매 부품 셋(도토에게 가져다준다)
	for q: Dictionary in D0["PARTS"]:
		var v: Node3D = Chapter0Props.part(q["kind"])
		v.scale = Vector3.ONE * (ELF_SCALE / 1.2)
		add_child(v)
		gifts[q["id"]] = {"v": v, "span": GiftModels.hold_span(v, ELF_SCALE), "base": v.scale.x}
		part_rings.append(_ring(GOLD, 1.3))
	# 놀거리: 스케치북이 묻힌 눈더미 · 눈뭉치 더미 · 얼음판
	var dig: Dictionary = D0["DIG"]
	dig_mound = Chapter0Props.DigMound.new(0.95)
	dig_mound.position = Vector3(dig["x"], 0, dig["z"])
	add_child(dig_mound)
	var sources: Array = D0["SNOW_SOURCES"]
	for k: int in range(1, sources.size()):
		var h: Node3D = Chapter0Props.snow_heap(sources[k]["r"])
		h.position = Vector3(sources[k]["x"], 0, sources[k]["z"])
		add_child(h)
	var ice: Dictionary = D0["ICE"]
	var patch: MeshInstance3D = Chapter0Props.ice_patch(ice["r"])
	patch.position = Vector3(ice["x"], 0.03, ice["z"])
	add_child(patch)
	fx = PlayFx.new()
	add_child(fx)
	sfx = Sfx.new()
	add_child(sfx)
	doto_ring = _ring(GOLD, 1.8)
	# 산타(썰매 앞쪽을 받친다)·도토(썰매 날을 살핀다)
	santa = (load("res://scenes/characters/santa.tscn") as PackedScene).instantiate()
	santa.set_meta("fadeable", true)
	add_child(santa)
	doto = (load("res://scenes/characters/doto.tscn") as PackedScene).instantiate()
	doto.scale = Vector3.ONE * ELF_SCALE
	add_child(doto)
	# 루돌프 두 마리: 광장 둘레에 숨었다. 달래면 요정을 따라와 썰매 앞에 선다
	var rd_scene: PackedScene = load("res://scenes/characters/rudolph.tscn")
	for id: String in RD["RUDOLPH_IDS"]:
		var v: ReindeerView = rd_scene.instantiate() as ReindeerView
		add_child(v)
		rd_views[id] = v
		var lost: Dictionary = RD["RUDOLPH_LOST"][id]
		rd_shown[id] = {"x": float(lost["x"]), "z": float(lost["z"]), "yaw": float(lost["facing"]), "moveT": 0.0, "heading": float(lost["facing"])}
		rudolph_rings.append(_ring(GOLD, 2.2))
		# 이끄는 동안 요정 ↔ 루돌프 목을 잇는 가는 빛 끈
		var cyl: CylinderMesh = CylinderMesh.new()
		cyl.top_radius = 1.0
		cyl.bottom_radius = 1.0
		cyl.height = 1.0
		cyl.radial_segments = 6
		cyl.cap_top = false
		cyl.cap_bottom = false
		var m: StandardMaterial3D = PropKit.basic(Color(GOLD, 0.9))
		var leash: MeshInstance3D = MeshInstance3D.new()
		leash.mesh = cyl
		leash.material_override = m
		leash.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		leash.visible = false
		add_child(leash)
		leashes.append(leash)


func _place_crew() -> void:
	var ch0: Dictionary = D0["CH0"]
	var sh: Dictionary = ch0["santaHold"]
	var df: Dictionary = ch0["dotoFix"]
	santa.position = Vector3(sh["x"], 0, sh["z"])
	santa.rotation = Vector3(0, sh["facing"], 0)
	doto.position = Vector3(df["x"], 0, df["z"])
	doto.rotation = Vector3(0, df["facing"], 0)
	if doto.has_method("act"):
		doto.call("act", "Interact")
	# 산타가 받친 썰매는 앞이 살짝 들려 있다
	var sleigh: Node = plaza.find_child("sleigh", true, false)
	if sleigh:
		(sleigh as Node3D).rotation.z = 0.2


func _resize() -> void:
	var s: Vector2 = get_viewport().get_visible_rect().size
	aspect = s.x / maxf(s.y, 1.0)


func _unhandled_key_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k != null and k.pressed and not k.echo and k.physical_keycode == KEY_F3:
		colliders_view.visible = not colliders_view.visible


# ───────────── 판정 ─────────────

func _to_input(i: Intent) -> Dictionary:
	var d: Dictionary = {"move": {"x": i.move.x, "y": i.move.y}, "actionDown": i.action_down, "actionHeld": i.action_held, "crouch": i.crouch}
	if i.has_aim():
		d["aimYaw"] = i.aim_yaw
	return d


## 손맛: 판정 틱마다 입력 이동을 부드럽게 따라간다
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


## 프롤로그가 끝났다: 놀이 사진기로 돌아와 처음 광장 전체 구도부터
func _prologue_done() -> void:
	camera.current = true
	establish = ESTABLISH["sec"]
	cam_target = Vector3(ESTABLISH["x"], 0, ESTABLISH["z"])
	view_h = ESTABLISH["viewH"]
	snap_camera = true
	_draw(0.0)


func _process(delta: float) -> void:
	if prologue != null and prologue.running:
		controls.hide_hints()
		return
	var frame: float = minf(delta, 0.25)
	frame_dt = frame
	acc += frame
	var live: bool = not sort["complete"]
	var inputs: Dictionary = {}
	for i: int in PLAYERS.size():
		inputs[PLAYERS[i]] = _to_input(controls.with_touch(i, keys[i].sample())) if live else {"move": {"x": 0.0, "y": 0.0}, "actionDown": false, "actionHeld": false}
	inputs = Net.inputs(inputs, live)
	if Net.is_guest():  # 참가자: 판정은 방장 기기에서. 받은 상태로 그리고 받은 사건으로 소리·연출
		while acc >= SIM_DT:
			acc -= SIM_DT
			elapsed += SIM_DT
		sort = Net.apply(sort)
		for e: Dictionary in Net.take_events():
			_on_event(e)
	while acc >= SIM_DT:
		var r: Dictionary = Sorting.step(sort, _ease_inputs(inputs), SIM_DT)
		sort = r["state"]
		for e: Dictionary in r["events"]:
			_on_event(e)
		for id: String in inputs:
			inputs[id] = JS.with_(inputs[id], {"actionDown": false})
		acc -= SIM_DT
		elapsed += SIM_DT
	Net.publish(sort)
	quest.show_quest(Quests.ch0(sort))
	_draw(frame)


func _pos(id: String) -> Dictionary:
	for p: Dictionary in sort["sewing"]["players"]:
		if p["id"] == id:
			return p
	return {"x": 0.0, "z": 0.0}


func _index_of(id: String) -> int:
	var ps: Array = sort["sewing"]["players"]
	for i: int in ps.size():
		if ps[i]["id"] == id:
			return i
	return -1


func _item(id: String) -> Dictionary:
	for it: Dictionary in sort["items"]:
		if it["id"] == id:
			return it
	return {}


func _later(sec: float, fn: Callable) -> void:
	laters.append({"at": elapsed + sec, "fn": fn})


func _kick(amp: float) -> void:
	shake_amp = maxf(shake_amp * (shake_t / SHAKE_SEC), amp)
	shake_t = SHAKE_SEC


func _since(k: String) -> float:
	return elapsed - float(react.get(k, -99.0))


## 맞았을 때 통 튀는 높이(0.6초)
func _hop(k: String, h: float = 0.35) -> float:
	var t: float = _since(k)
	return sin((t / 0.6) * PI) * h if t >= 0.0 and t < 0.6 else 0.0


## 흔들림 각도(감쇠, sec초)
func _wobble(k: String, amp: float, sec: float = 0.9, fq: float = 22.0) -> float:
	var t: float = _since(k)
	return sin(t * fq) * amp * (1.0 - t / sec) if t >= 0.0 and t < sec else 0.0


func _nearest_snow(me: Dictionary) -> Dictionary:
	var best: Dictionary = {}
	var bd: float = INF
	for s: Dictionary in D0["SNOW_SOURCES"]:
		var d: float = XZ.hypot(float(s["x"]) - float(me["x"]), float(s["z"]) - float(me["z"]))
		if d < bd:
			bd = d
			best = s
	return best


## 요정 동작: 손 동작 + (color가 있으면) 손끝에서 대상으로 빛줄기. hold: 꾹 누르는 동안(dur초에 걸쳐 한 번)
func _motion(id: String, clip: String, face: Vector3, color: Color, dur: float = NAN, hold: bool = false, u0: float = 0.0) -> void:
	var i: int = _index_of(id)
	var d: float = float(MOTION_SEC[clip]) if is_nan(dur) else dur
	if i >= 0 and not elves[i].act(clip, {"once": true, "fade": 0.15, "speed": float(MOTION_SEC[clip]) / d, "at": u0}):
		act_at[id] = elapsed
	# 이어서 되풀이하는 중이면 이미 대상을 보고 있다
	var again: bool = hold and (motions.get(id, {}) as Dictionary).get("hold", false)
	motions[id] = {"clip": clip, "at": elapsed - u0 * d, "dur": d, "hold": hold, "face": face, "color": color, "again": again}


## 꾹 누르는 동안의 동작: 게이지가 한 번 찰 때마다 처음부터 다시 한다(게이지와 같은 박자)
func _hold_motion(id: String, ch: Dictionary) -> void:
	var sec: float = float(RD["RUDOLPH_FOLLOW"]["calm"]) if ch["kind"] == "calm" else float(D0["HOLD"]["sec"])
	var u: float = clampf(float(ch["t"]) / sec, 0.0, 1.0)
	match String(ch["kind"]):
		"calm":
			var s: Dictionary = rd_shown[ch["key"]]
			_motion(id, "Cast", Vector3(s["x"], 1.5, s["z"]), GOLD, sec, true, u)
		"dig":
			var dig: Dictionary = D0["DIG"]
			_motion(id, "HandDig", Vector3(dig["x"], 0.35, dig["z"]), FROST, sec, true, u)
		"shake":
			var top: Dictionary = D0["SHAKE"]["top"]
			_motion(id, "ShakePole", Vector3(top["x"], top["y"], top["z"]), FROST, sec, true, u)
		_:
			var src: Dictionary = _nearest_snow(_pos(id))
			_motion(id, "Scoop", Vector3(src["x"], 0.3, src["z"]), NO_LIGHT, sec, true, u)
			_later(0.3, func() -> void:
				if not (sort["charge"] as Dictionary).has(id):
					return
				var h: Array[Vector3] = elves[_index_of(id)].hands()
				if not h.is_empty():
					fx.puff((h[0].x + h[1].x) / 2.0, 0.15, (h[0].z + h[1].z) / 2.0, 8, 0.9)
			)


func _on_event(e: Dictionary) -> void:
	Net.emit(e)
	events.append(e)
	sfx.play(Sfx.for_event(e))
	var t: String = e["type"]
	if t == "pick" or t == "drop":
		act_at[e["playerId"]] = elapsed
		react["pop:" + String(e["itemId"])] = elapsed
	if t == "pick":
		var it: Dictionary = _item(e["itemId"])
		if not it.is_empty():
			fx.sparkle(it["x"], 0.3, it["z"], 3, 0.25, FROST)
	if t == "sewing":
		var se: Dictionary = e["event"]
		if se["type"] == "grab" or se["type"] == "release":
			act_at[se["playerId"]] = elapsed
		if se["type"] == "lift":
			for q: Dictionary in sort["sewing"]["players"]:
				if q["holding"] != null:
					act_at[q["id"]] = elapsed
	if t == "sorted":
		markers.flash()
		_kick(0.05)
		react["pop:" + String(e["itemId"])] = elapsed
		var it: Dictionary = _item(e["itemId"])
		if not it.is_empty():
			fx.sparkle(it["x"], 0.4, it["z"], 10, 0.45, GOLD)
		if e.has("from") and e["from"] != null:
			slide_from[e["itemId"]] = e["from"]
			react["sorted:" + String(e["itemId"])] = elapsed
	_play_event(e)
	if t == "complete":
		# 다 모았다: 크게 흔들리고 깔개 위로 금빛이 세 번 터진다
		_kick(0.14)
		var col: Dictionary = D0["COLLECT"]
		for k: int in 3:
			var c: Color = Color.WHITE if k == 1 else GOLD
			_later(0.25 + k * 0.35, func() -> void: fx.sparkle(float(col["x"]) + randf_range(-1, 1), 0.6 + k * 0.4, float(col["z"]) + randf_range(-1, 1), 24, 0.7, c))


## 놀거리 사건 → 화면 반응
func _play_event(e: Dictionary) -> void:
	var t: String = e["type"]
	var dig: Dictionary = D0["DIG"]
	var shk: Dictionary = D0["SHAKE"]
	if t == "chargeStop":
		var mo: Dictionary = motions.get(e["playerId"], {})
		if mo.get("hold", false):
			motions.erase(e["playerId"])
			var i: int = _index_of(e["playerId"])
			if i >= 0:
				elves[i].act("", {"fade": 0.2})
	elif t == "dig":
		fx.puff(dig["x"], 0.5, dig["z"], 16, 2.0)
		_kick(0.05)
		fx.sparkle(dig["x"], 0.4, dig["z"], 6, 0.3, FROST)
		react["digHit"] = elapsed
	elif t == "revealed":
		react["revealed"] = elapsed
		fx.sparkle(dig["out"]["x"], 0.4, dig["out"]["z"], 14)
	elif t == "shake":
		react["stall"] = elapsed
		_kick(0.05)
		var top: Dictionary = shk["top"]
		fx.puff(top["x"], float(top["y"]) + 0.1, top["z"], 10, 1.0)
		fx.sparkle(top["x"], float(top["y"]) - 0.2, top["z"], 5, 0.25, FROST)
	elif t == "fell":
		react["fell"] = elapsed
	elif t == "roll":
		var it: Dictionary = _item(e["itemId"])
		fx.puff(it["x"], 0.1, it["z"], 6, 1.0)
	elif t == "fixed":
		react["fixed:" + String(e["itemId"])] = elapsed
		react["doto"] = elapsed
		var df: Dictionary = (D0["CH0"] as Dictionary)["dotoFix"]
		_motion(e["playerId"], "Cast", Vector3(df["x"], 0.8, df["z"]), GOLD)
	elif t == "snowball":
		var me: Dictionary = _pos(e["playerId"])
		var src: Dictionary = _nearest_snow(me)
		# 퍼 올린 눈을 들고 일어나 두 손으로 꾹꾹 뭉친다
		_motion(e["playerId"], "Pack", Vector3(src["x"], 0.3, src["z"]), NO_LIGHT)
	elif t == "throw":
		_throw(e)
	elif t == "calm":
		var s: Dictionary = rd_shown[e["id"]]
		fx.sparkle(s["x"], 1.6, s["z"], 14, 0.6, GOLD)
		react["calm:" + String(e["id"])] = elapsed
	elif t == "rudolphLost":
		if e["far"]:
			fx.sparkle(e["x"], 1.4, e["z"], 12, 0.5, LEASH_RED)
	elif t == "rudolphHome":
		var h: Dictionary = RD["RUDOLPH_HITCH"][e["id"]]
		_later(1.2, func() -> void: fx.sparkle(h["x"], 1.3, h["z"], 16, 0.7, GOLD))
	elif t == "bell":
		# 마법: 금빛 줄기가 트리로 → 트리가 흔들리며 종이 울린다
		var me: Dictionary = _pos(e["playerId"])
		var d: float = maxf(XZ.hypot(me["x"], me["z"]), 0.001)
		_motion(e["playerId"], "Cast", Vector3(float(me["x"]) / d * 1.2, 2.0, float(me["z"]) / d * 1.2), GOLD)
		_later(0.28, func() -> void:
			react["tree"] = elapsed
			for k: int in 3:
				fx.sparkle(cos(k * 2.1) * 1.4, 2.0 + k * 0.7, sin(k * 2.1) * 1.4, 2, 0.35)
		)


func _throw(e: Dictionary) -> void:
	var tg: Variant = e["target"]
	var y: float = 0.06
	if tg == "tree":
		y = 2.4
	elif tg == "santa":
		y = 1.9
	elif tg == "snowman":
		y = 1.2
	elif tg == "doto":
		y = 0.85 * ELF_SCALE
	elif tg == "wall":
		y = 0.8
	elif tg != null:
		y = 0.9 * ELF_SCALE
	# 젖힌 팔을 앞으로 뿌리고(톡 눌렀으면 짧게 젖혔다가), 팔이 앞으로 나온 순간 오른손에서 떠난다
	var id: String = e["playerId"]
	var i: int = _index_of(id)
	var cocked: float = LittleElfPoses.PITCH_COCKED
	var u0: float = cocked * clampf((elapsed - float(winding.get(id, elapsed))) / LittleElfPoses.WIND_UP_SEC, 0.2, 1.0)
	winding.erase(id)
	motions.erase(id)
	if i >= 0:
		elves[i].act("Pitch", {"once": true, "fade": 0.15, "at": u0})
	var wait: float = (LittleElfPoses.PITCH_RELEASE - u0) * LittleElfPoses.PITCH_SEC
	release_at[id] = elapsed + wait
	_later(wait, func() -> void: _launch(e, i, y))


func _launch(e: Dictionary, i: int, y: float) -> void:
	var tg: Variant = e["target"]
	var h: Array[Vector3] = elves[i].hands() if i >= 0 else []
	var from: Vector3 = h[1] if not h.is_empty() else Vector3(e["from"]["x"], 0.95 * ELF_SCALE, e["from"]["z"])
	var to: Vector3 = Vector3(e["to"]["x"], y, e["to"]["z"])
	var power: float = float(e.get("power", 1.0))
	# 세게 던질수록 빠르다
	var sec: float = from.distance_to(to) / (float(D0["THROW"]["speed"]) * (0.75 + 0.45 * power))
	fx.throw_ball(from, to, sec, func() -> void:
		fx.puff(to.x, to.y, to.z, 20 if tg != null else 12, 2.0 if tg != null else 1.4)
		sfx.play("thud" if tg != null else "drop")
		if tg != null:
			_kick(0.07)
		if tg == "tree":
			react["tree"] = elapsed
			sfx.play("chime")
			for k: int in 3:
				fx.puff(randf_range(-1.2, 1.2), 2.6 + k * 0.5, randf_range(-1.2, 1.2), 6, 0.6)
		elif tg is String:
			react[tg] = elapsed
	, Color.WHITE)


# ───────────── 화면 ─────────────

func _follow(id: String, x: float, z: float, yaw: float, k: float, snap: bool = false) -> Dictionary:
	var v: Dictionary = shown.get(id, {})
	if v.is_empty() or snap or XZ.hypot(float(v["x"]) - x, float(v["z"]) - z) > 3.0:
		v = {"x": x, "z": z, "yaw": yaw}
		shown[id] = v
		return v
	v["x"] = float(v["x"]) + (x - float(v["x"])) * k
	v["z"] = float(v["z"]) + (z - float(v["z"])) * k
	var d: float = wrapf(yaw - float(v["yaw"]), -PI, PI)
	v["yaw"] = float(v["yaw"]) + d * k
	return v


func _on_ice(p: Dictionary) -> bool:
	return Sorting.on_ice(p)


func _draw(frame: float) -> void:
	var sw: Dictionary = sort["sewing"]
	var c: Dictionary = sw["crate"]
	var kf: float = 1.0 - exp(-frame * 22.0)
	var cs: Dictionary = _follow("crate", c["x"], c["z"], c["yaw"], kf, not c["lifted"])
	if sort["complete"] and ending.is_empty():
		_start_ending()
	if not ending.is_empty():
		var before: float = ending["clock"]
		ending["clock"] = before + frame
		if before < float(ENDING["next"]) and float(ending["clock"]) >= float(ENDING["next"]):
			finished.emit()
	var hand_y: float = 0.0
	var hand_n: int = 0
	var ps_list: Array = sw["players"]
	for i: int in ps_list.size():
		var p: Dictionary = ps_list[i]
		var held_y: Array = _draw_elf(i, p, c, cs, kf, frame)
		hand_y += held_y[0]
		hand_n += int(held_y[1])
	_draw_crate(c, cs, hand_y, hand_n)
	_draw_items()
	dig_mound.set_left(sort["dig"], (D0["DIG"] as Dictionary)["need"])
	var stall: Node3D = plaza.find_child("stall", true, false) as Node3D
	if stall:
		if not stall.has_meta("yaw0"):
			stall.set_meta("yaw0", stall.rotation.y)
		stall.rotation.y = float(stall.get_meta("yaw0")) + _wobble("stall", 0.05, 0.6, 30.0)
	var snowman: Node3D = plaza.find_child("snowman", true, false) as Node3D
	if snowman:
		snowman.rotation.z = _wobble("snowman", 0.18, 1.2, 14.0)
	var tree: Node3D = plaza.find_child("tree", true, false) as Node3D
	if tree:
		tree.rotation.z = _wobble("tree", 0.035, 1.0, 18.0)
		tree.rotation.x = _wobble("tree", 0.025, 1.0, 13.0)
	_draw_rudolphs(frame)
	if santa.has_method("animate"):
		santa.call("animate", elapsed, false, {})
	santa.position.y = _hop("santa", 0.3)
	if doto.has_method("animate"):
		doto.call("animate", elapsed, false, {})
	doto.position.y = _hop("doto", 0.3)
	doto.rotation.z = _wobble("doto", 0.15, 0.6)
	_draw_hints()
	for k: int in range(laters.size() - 1, -1, -1):
		if elapsed >= float(laters[k]["at"]):
			var l: Dictionary = laters[k]
			laters.remove_at(k)
			(l["fn"] as Callable).call()
	fx.update(frame)
	if sort["complete"]:
		markers.celebrate()
	markers.update(frame)
	trail.update(float(ending["clock"]) - float(ENDING["trail"]) if not ending.is_empty() else -1.0, elapsed)
	_draw_camera(frame)
	_place_hud(frame)
	tracks.update(elapsed)
	var vh: float = maxf(get_viewport().get_visible_rect().size.y, 1.0)
	snow.update(frame, cam_target.x, cam_target.z, camera.size * 1.3, camera.size / vh)
	fader.update(_guard_points(), -camera.global_basis.z, frame)


## 머리 위 막대·교대 표시를 화면 자리에(카메라를 옮긴 뒤)
func _place_hud(frame: float) -> void:
	for i: int in bars.size():
		var bar: StaminaBar = bars[i]
		var behind: bool = camera.is_position_behind(bar_at[i])
		if bar.visible and not behind:
			bar.place(camera.unproject_position(bar_at[i]), frame)
		var sw: SwapSign = swaps[i]
		sw.visible = swap_at[i] != null
		if sw.visible:
			# 막대 바로 위에 꼬리가 오게(지친 요정을 가리킨다. 웹판은 손잡이 위였는데 머리·막대와 겹쳐 올렸다)
			sw.place(camera.unproject_position(bar_at[i]) + Vector2(0, -StaminaBar.H / 2.0 - 3.0))


## 요정 하나. 돌려줌: [재봉틀 든 손 높이 합, 든 손 수]
func _draw_elf(i: int, p: Dictionary, c: Dictionary, cs: Dictionary, kf: float, frame: float) -> Array:
	var e: LittleElfView = elves[i]
	var id: String = p["id"]
	var ps: Dictionary = _follow(id, p["x"], p["z"], p["facing"], kf)
	e.position = Vector3(ps["x"], 0, ps["z"])
	e.rotation = Vector3(0, ps["yaw"], 0)
	# 꾹 누르는 동안은 동작을 되풀이하고, 눈뭉치 힘을 모으는 동안은 팔을 젖히고 있는다
	var mo: Dictionary = motions.get(id, {})
	var charging: Dictionary = (sort["charge"] as Dictionary).get(id, {})
	if not charging.is_empty() and ending.is_empty() and (mo.is_empty() or not mo["hold"] or elapsed - float(mo["at"]) >= float(mo["dur"])):
		_hold_motion(id, charging)
		mo = motions[id]
	if (sort["aim"] as Dictionary).has(id) and (sort["snowballs"] as Array).has(id):
		if not winding.has(id):
			winding[id] = elapsed
			motions.erase(id)
			mo = {}
			e.act("WindUp", {"fade": 0.15})
	elif winding.has(id):
		winding.erase(id)
		e.act("")
	if not mo.is_empty() and ending.is_empty():
		var t: float = elapsed - float(mo["at"])
		if t > float(mo["dur"]) or (p["moving"] and t > 0.15 and not mo["hold"]):
			motions.erase(id)
			if p["moving"]:
				e.act("", {"fade": 0.15})
		else:
			# 손끝에서 대상으로 빛줄기(꾹 누를수록 굵게)
			var u: float = t / float(mo["dur"])
			var rate: float = 4.0 + 10.0 * u if mo["hold"] else 10.0  # 초당 빛 수(웹판 절반 남짓. 많으면 정신없다)
			var on: bool = u > 0.08 if mo["hold"] else (u > 0.22 and u < 0.6)
			var h: Array[Vector3] = e.hands()
			if on and (mo["color"] as Color).a > 0.0 and not h.is_empty():
				var want_n: float = frame * rate
				var n: int = int(ceil(want_n)) if randf() < want_n - floorf(want_n) else int(floorf(want_n))
				for k: int in n:
					fx.dart(h[1], mo["face"], mo["color"])
					if mo["clip"] == "ShakePole":
						fx.dart(h[0], mo["face"], mo["color"])
			# 대상 쪽으로 돌아선다(보이는 몸만)
			var face: Vector3 = mo["face"]
			var want: float = atan2(face.x - float(ps["x"]), face.z - float(ps["z"]))
			var d: float = wrapf(want - float(ps["yaw"]), -PI, PI)
			e.rotation.y = float(ps["yaw"]) + d * (1.0 if mo["again"] else minf(1.0, t / 0.12)) * (1.0 if not charging.is_empty() else 1.0 - clampf((t - float(mo["dur"]) + 0.12) / 0.12, 0.0, 1.0))
	if not ending.is_empty():
		_draw_ending_elf(i, e, ps)
		rings[i].visible = false
		hand_balls[i].visible = false
		aim_rings[i].visible = false
		bars[i].visible = false
		swap_at[i] = null
		return [0.0, 0]
	# 눈뭉치에 맞으면 통 튀고, 얼음판 위를 걸으면 휘청인다
	e.position.y = _hop("elf:" + id, 0.25)
	# 걸음 손맛: 빨라질 때 앞으로 기울었다 서면 살짝 뒤로, 걸은 거리마다 발밑 눈가루
	var gt: Dictionary = gait.get(id, {"dist": 0.0, "px": ps["x"], "pz": ps["z"], "lean": 0.0})
	var step: float = XZ.hypot(float(ps["x"]) - float(gt["px"]), float(ps["z"]) - float(gt["pz"]))
	var v: float = step / frame if frame > 0.0 else 0.0
	var lean_want: float = minf(0.11, (v / 2.8) * 0.11)
	gt["lean"] = float(gt["lean"]) + (lean_want - float(gt["lean"])) * minf(1.0, frame * (14.0 if lean_want > float(gt["lean"]) else 9.0))
	if step < 1.0:
		gt["dist"] = float(gt["dist"]) + step
		if float(gt["dist"]) > 0.55:
			gt["dist"] = 0.0
			if not _on_ice(p):
				fx.puff(float(ps["x"]) - sin(ps["yaw"]) * 0.15, 0.04, float(ps["z"]) - cos(ps["yaw"]) * 0.15, 2, 0.45)
			sfx.play("step")
	gt["px"] = ps["x"]
	gt["pz"] = ps["z"]
	gait[id] = gt
	e.rotation.x = gt["lean"]
	e.rotation.z = sin(elapsed * 9.0 + i) * 0.13 if _on_ice(p) and p["moving"] else _wobble("elf:" + id, 0.2, 0.6)
	var held: Dictionary = JS.find_by(sort["items"], "carriedBy", id)
	var since_act: float = elapsed - float(act_at.get(id, -9.0))
	var carry: String = "none"
	if p["holding"] != null:
		carry = "heavy" if c["lifted"] else "grip"
	elif not held.is_empty():
		carry = "light"
	var pose: Dictionary = {"carry": carry, "act": since_act / 0.35 if since_act >= 0.0 and since_act < 0.35 else 0.0, "tired": Sewing.needs_swap(sort["sewing"], p)}
	if not held.is_empty():
		pose["span"] = gifts[held["id"]]["span"]
	e.animate(elapsed, p["moving"], pose)
	tracks.walk(id, ps["x"], ps["z"], false, elapsed)
	var out: Array = [0.0, 0]
	var h: Array[Vector3] = e.hands()
	if p["holding"] != null and c["lifted"] and not h.is_empty():
		out = [(h[0].y + h[1].y) / 2.0, 1]
	# 쥔 눈뭉치: 오른손에(뭉치는 중이면 두 손 사이에서 커지다가 오른손으로). 던지면 팔이 앞으로 나올 때까지 손에 있다
	var hb: MeshInstance3D = hand_balls[i]
	hb.visible = (sort["snowballs"] as Array).has(id) or elapsed < float(release_at.get(id, -1.0))
	hb.scale = Vector3.ONE
	if hb.visible:
		hb.position = h[1] if not h.is_empty() else Vector3(float(ps["x"]) + sin(ps["yaw"]) * 0.35, 0.75 * ELF_SCALE, float(ps["z"]) + cos(ps["yaw"]) * 0.35)
		if motions.has(id) and mo.get("clip", "") == "Pack" and not h.is_empty():
			var u: float = (elapsed - float(mo["at"])) / float(mo["dur"])
			hb.position = ((h[0] + h[1]) / 2.0).lerp(h[1], smoothstep(0.78, 0.95, u))
			hb.scale = Vector3.ONE * lerpf(0.55, 1.0, smoothstep(0.1, 0.75, u))
	# 눈뭉치 힘 모으기: 떨어질 자리 고리(맞을 것이 있으면 초록)
	var am: Variant = (sort["aim"] as Dictionary).get(id)
	var ar: MeshInstance3D = aim_rings[i]
	ar.visible = am != null and (sort["snowballs"] as Array).has(id)
	if ar.visible:
		var path: Dictionary = Sorting.throw_path(sort, id, float(am))
		ar.position = Vector3(path["to"]["x"], 0.06, path["to"]["z"])
		ar.scale = Vector3.ONE * (0.9 + sin(elapsed * 10.0) * 0.08) * 1.1
		var hit: bool = path["target"] != null and path["target"] != "wall"
		(ar.material_override as StandardMaterial3D).albedo_color = Color(Color("#7ee08a") if hit else Color("#ffd84a"), 0.85)
	# 머리 위 막대: 꾹 누르는 중이면 힘 모으기(마법: 하늘색, 눈뭉치 힘: 노랑), 아니면 체력(들었거나 덜 찼을 때만)
	bar_at[i] = Vector3(ps["x"], 2.2 * ELF_SCALE, ps["z"])
	var ch: Dictionary = (sort["charge"] as Dictionary).get(id, {})
	var tired: bool = Sewing.needs_swap(sort["sewing"], p)
	if not ch.is_empty():
		bars[i].set_bar(float(ch["t"]) / float(D0["HOLD"]["sec"]) * 100.0, false, true, FROST)
	elif am != null:
		bars[i].set_bar(float(am) * 100.0, false, true, Color("#ffd84a"))
	else:
		bars[i].set_bar(float(p["stamina"]), tired, p["holding"] != null or float(p["stamina"]) < 100.0)
	swap_at[i] = true if tired else null
	# 대상 고리: 지금 행동하면 무엇을 하는지
	var a: Dictionary = Sorting.plan_action(sort, id)
	controls.hint(i, ActionIcons.of_ch0(a) if not sort["complete"] else "none")
	var at: Variant = null
	if a["kind"] == "pick":
		at = _item(a["itemId"])
	elif a["kind"] == "sewing" and (a["sub"]["kind"] == "grab" or a["sub"]["kind"] == "handover"):
		at = Sewing.grip_pos(c, a["sub"]["handle"])
	elif a["kind"] == "calm":
		at = rd_shown[a["id"]]
	var ring: MeshInstance3D = rings[i]
	ring.visible = at != null
	if at != null:
		ring.position = Vector3(at["x"], 0.03 + i * 0.005, at["z"])
	ring.scale = Vector3.ONE * (0.8 + sin(elapsed * 6.0) * 0.05)
	return out


func _draw_crate(c: Dictionary, cs: Dictionary, hand_y: float, hand_n: int) -> void:
	var rug_y: float = D0["RUG_Y"]
	# 들었으면 두 요정의 손 높이에 손잡이(상자 안 높이 0.38)가 오게
	var lift: float = 0.0
	if c["lifted"]:
		lift = clampf(hand_y / hand_n - 0.38, 0.12, 0.6) if hand_n > 0 else 0.35
	crate.position = Vector3(cs["x"], lift, cs["z"])
	crate.rotation = Vector3(0, float(cs["yaw"]) - PI / 2, 0)
	if not c["lifted"] and DataCh0.in_collect(cs, -0.3):
		crate.position.y = rug_y
	# 모은 재봉틀: 놓은 자리에서 깔개 뒷줄 가운데로 미끄러져 바르게 선다
	var f: Dictionary = slide_from.get("sewing", {})
	var t: float = _since("sorted:sewing")
	if not f.is_empty() and t >= 0.0 and t < 0.55:
		var k: float = t / 0.55
		var e2: float = k * k * (3.0 - 2.0 * k)
		var fy: float = float(f.get("yaw", cs["yaw"]))
		var dy: float = wrapf(float(cs["yaw"]) - fy, -PI, PI)
		crate.position = Vector3(float(f["x"]) + (float(cs["x"]) - float(f["x"])) * e2, rug_y + sin(k * PI) * 0.12, float(f["z"]) + (float(cs["z"]) - float(f["z"])) * e2)
		crate.rotation.y = fy + dy * e2 - PI / 2


func _draw_items() -> void:
	var rug_y: float = D0["RUG_Y"]
	var col: Dictionary = D0["COLLECT"]
	var ps_list: Array = sort["sewing"]["players"]
	for it: Dictionary in sort["items"]:
		var g: Dictionary = gifts[it["id"]]
		var v: Node3D = g["v"]
		var base: float = g["base"]
		v.scale = Vector3.ONE * base
		var idx: int = _index_of(it["carriedBy"]) if it["carriedBy"] != null else -1
		# 끝 장면: 유나의 선물 둘은 그 선물을 집은 요정의 손에
		var end_holder: int = -1
		if not ending.is_empty() and float(ending["clock"]) >= float(ENDING["pick"]):
			for c: Dictionary in ending["carry"]:
				if c["item"] == it["id"]:
					end_holder = c["elf"]
		var hi: int = end_holder if end_holder >= 0 else idx
		if hi >= 0:
			var e: LittleElfView = elves[hi]
			var at: Dictionary = shown.get(ps_list[hi]["id"], {"x": e.position.x, "z": e.position.z, "yaw": e.rotation.y})
			if end_holder >= 0:
				at = {"x": e.position.x, "z": e.position.z, "yaw": e.rotation.y}
			GiftModels.place_on_hands(v, e.carry_frame(), at["x"], at["z"], at["yaw"], ELF_SCALE)
		else:
			GiftModels.place_on_ground(v, it["x"], it["z"])
			# 깔개 위: 깔개 두께만큼 띄우고, 모은 선물은 깔개와 나란히 선다
			if DataCh0.in_collect(it, -0.3):
				v.position.y = rug_y
			if it["sorted"] and not it.has("part"):
				v.rotation.y = col["yaw"]
				var f: Dictionary = slide_from.get(it["id"], {})
				var t: float = _since("sorted:" + String(it["id"]))
				if not f.is_empty() and t >= 0.0 and t < 0.45:
					var k: float = t / 0.45
					var e2: float = k * k * (3.0 - 2.0 * k)
					v.position = Vector3(float(f["x"]) + (float(it["x"]) - float(f["x"])) * e2, rug_y + sin(k * PI) * 0.25, float(f["z"]) + (float(it["z"]) - float(f["z"])) * e2)
		v.visible = true
		if hi < 0:
			_place_special(it, v)
		hold_tween.apply(it["id"], v, hi >= 0, elapsed)
		# 집기·놓기·모으기: 납작해졌다 통 튀어 늘어나며 제 크기로(0.32초)
		var tp: float = _since("pop:" + String(it["id"]))
		if tp >= 0.0 and tp < 0.32:
			var a: float = sin((tp / 0.32) * TAU) * 0.22 * (1.0 - tp / 0.32)
			v.scale = Vector3(base * (1.0 + a * 0.6), base * (1.0 - a), base * (1.0 + a * 0.6))


## 땅에 있는 물건 중 특별한 자리: 눈더미 속·차양 위·떨어지는 중·튀어나온 순간·썰매에 단 부품
func _place_special(it: Dictionary, v: Node3D) -> void:
	var dig: Dictionary = D0["DIG"]
	var shk: Dictionary = D0["SHAKE"]
	if it["id"] == dig["item"]:
		if int(sort["dig"]) > 0:
			v.visible = false
		else:
			var t: float = _since("revealed")
			if t >= 0.0 and t < 0.5:
				var k: float = t / 0.5
				var out: Dictionary = dig["out"]
				v.position = Vector3(float(dig["x"]) + (float(out["x"]) - float(dig["x"])) * k, sin(k * PI) * 0.8, float(dig["z"]) + (float(out["z"]) - float(dig["z"])) * k)
				v.rotation.x = (1.0 - k) * 2.5
	elif it["id"] == shk["item"]:
		var top: Dictionary = shk["top"]
		if int(sort["shake"]) > 0:
			v.position = Vector3(top["x"], float(top["y"]) + absf(_wobble("stall", 0.06, 0.6, 30.0)), top["z"])
			v.rotation.z = 0.15 + _wobble("stall", 0.3, 0.6, 30.0)
		else:
			var t: float = _since("fell")
			if t >= 0.0 and t < 0.55:
				var k: float = t / 0.55
				var drop: Dictionary = shk["drop"]
				v.position = Vector3(float(top["x"]) + (float(drop["x"]) - float(top["x"])) * k, float(top["y"]) * (1.0 - k * k) + sin(k * PI) * 0.4, float(top["z"]) + (float(drop["z"]) - float(top["z"])) * k)
				v.rotation.z = k * 4.0
				if k > 0.9 and float(react.get("fellLanded", -100.0)) < float(react.get("fell", -99.0)):
					react["fellLanded"] = elapsed
					fx.puff(drop["x"], 0.1, drop["z"], 10, 1.2)
	elif it["id"] == "ball":
		v.rotation = Vector3(0, v.rotation.y, 0)
	elif it.has("part") and it["sorted"]:
		# 건넨 부품: 도토가 마법으로 띄워 보내면 썰매 옆 눈밭에 나란히 내려앉는다(1초)
		var q: Dictionary = JS.find_by(D0["PARTS"], "id", it["id"])
		var mount: Dictionary = q["mount"]
		var t: float = _since("fixed:" + String(it["id"]))
		var k: float = clampf(t / 1.0, 0.0, 1.0)
		var e2: float = k * k * (3.0 - 2.0 * k)
		var df: Dictionary = (D0["CH0"] as Dictionary)["dotoFix"]
		var from: Vector3 = Vector3(df["x"], 0.7, df["z"])
		v.position = Vector3(from.x + (float(mount["x"]) - from.x) * e2, from.y + (float(mount["y"]) - from.y) * k + sin(k * PI) * 1.3, from.z + (float(mount["z"]) - from.z) * e2)
		v.rotation.y = k * TAU
		if k > 0.0 and k < 1.0 and randf() < frame_dt * 12.0:
			fx.sparkle(v.position.x, v.position.y, v.position.z, 1, 0.2, GOLD)
		var mk: String = "mounted:" + String(it["id"])
		if t >= 1.0 and not react.has(mk):
			react[mk] = elapsed
			fx.sparkle(mount["x"], float(mount["y"]) + 0.2, mount["z"], 16, 0.6)
			fx.puff(mount["x"], 0.1, mount["z"], 8, 0.9)


## 루돌프: 서 있으면 풀을 뜯다 두리번, 달래는 요정을 보고, 누르고 있는 요정을 천천히 따라 걷고, 썰매 앞에 오면 고삐를 맨다
func _draw_rudolphs(frame: float) -> void:
	var sw: Dictionary = sort["sewing"]
	var only_rudolph: bool = sort["crateSorted"] and (sort["items"] as Array).all(func(q: Dictionary) -> bool: return q["sorted"])
	var follow: Dictionary = RD["RUDOLPH_FOLLOW"]
	var rds: Array = sort["rudolphs"]
	for k: int in rds.size():
		var r: Dictionary = rds[k]
		var id: String = r["id"]
		var calmer: Variant = null
		for pid: String in sort["charge"]:
			var h: Dictionary = sort["charge"][pid]
			if h["kind"] == "calm" and h.get("key") == id:
				calmer = _pos(pid)
		var leader: Variant = _pos(r["leader"]) if r["leader"] != null else null
		var home: bool = r["mode"] == "home"
		var lost: Dictionary = RD["RUDOLPH_LOST"][id]
		var at_start: bool = XZ.hypot(float(r["x"]) - float(lost["x"]), float(r["z"]) - float(lost["z"])) < 0.1
		var facing: Variant = float(RD["RUDOLPH_HITCH"][id]["facing"]) if home else (float(lost["facing"]) if at_start else null)
		var face: Variant = calmer if calmer != null else leader
		var idle: String = "Idle"
		if calmer == null and leader == null and not home:
			idle = "Idle" if int(floorf((elapsed + (2.0 if id == "a" else 4.5)) / 5.0)) % 3 == 1 else "Eating"
		var speed: float = float(follow["speed"]) * 1.05 if r["mode"] == "follow" else 1.6
		var moving: bool = _herd_walk(id, r, frame, speed, facing, face, idle)
		var view: ReindeerView = rd_views[id]
		view.harness(home)
		view.magic_ring(not home and r["mode"] == "follow" and leader != null)
		var leash: MeshInstance3D = leashes[k]
		leash.visible = r["mode"] == "follow" and leader != null
		if leash.visible:
			var a: Vector3 = Vector3(leader["x"], 0.75 * ELF_SCALE, leader["z"])
			var b: Vector3 = view.collar_world()
			var len: float = a.distance_to(b)
			# 팽팽함 0(가까움)~1(곧 끊김)
			var taut: float = clampf((XZ.hypot(float(r["x"]) - float(leader["x"]), float(r["z"]) - float(leader["z"])) - float(follow["gap"]) - 1.2) / (float(follow["lose"]) - float(follow["gap"]) - 1.2), 0.0, 1.0)
			var w: float = (0.07 - 0.035 * taut) * (1.0 + 0.2 * sin(elapsed * (8.0 + 20.0 * taut)))
			var up: Vector3 = (b - a).normalized()
			var basis: Basis = Basis(Quaternion(Vector3.UP, up)) if up.cross(Vector3.UP).length() > 1e-4 else Basis.IDENTITY
			leash.transform = Transform3D(basis.scaled_local(Vector3(w, len, w)), (a + b) / 2.0)
			var m: StandardMaterial3D = leash.material_override
			m.albedo_color = Color(GOLD.lerp(LEASH_RED, taut), 0.95 - 0.4 * taut * (0.5 + 0.5 * sin(elapsed * 25.0)))
		var ring: MeshInstance3D = rudolph_rings[k]
		ring.visible = only_rudolph and r["mode"] == "lost" and not sort["complete"]
		if ring.visible:
			ring.position = Vector3(r["x"], 0.03, r["z"])
			(ring.material_override as StandardMaterial3D).albedo_color.a = 0.45 + 0.4 * absf(sin(elapsed * 3.0))
		view.update(frame)
	if sw.is_empty():
		return


## 웹판 createHerd().walk: 목표를 일정한 빠르기로 따라가고, 걷기·서기 동작을 고른다
func _herd_walk(id: String, to: Dictionary, frame: float, speed: float, facing: Variant, face: Variant, idle: String) -> bool:
	var s: Dictionary = rd_shown[id]
	var dx: float = float(to["x"]) - float(s["x"])
	var dz: float = float(to["z"]) - float(s["z"])
	var d: float = XZ.hypot(dx, dz)
	var snap: float = 12.0
	if d > snap:
		s["x"] = to["x"]
		s["z"] = to["z"]
	elif d > 0.02:
		var k: float = minf(d, frame * speed)
		s["x"] = float(s["x"]) + dx / d * k
		s["z"] = float(s["z"]) + dz / d * k
	var stepping: bool = d > 0.05 and d <= snap
	s["moveT"] = 0.35 if stepping else maxf(0.0, float(s["moveT"]) - frame)
	var moving: bool = float(s["moveT"]) > 0.0
	if stepping:
		s["heading"] = atan2(dx, dz)
	var want: float = float(s["yaw"])
	if moving:
		want = s["heading"]
	elif face != null:
		want = atan2(float(face["x"]) - float(s["x"]), float(face["z"]) - float(s["z"]))
	elif facing != null:
		want = facing
	var dy: float = wrapf(want - float(s["yaw"]), -PI, PI)
	s["yaw"] = float(s["yaw"]) + dy * minf(1.0, frame * (2.2 if moving else 3.0))
	var v: ReindeerView = rd_views[id]
	v.position = Vector3(s["x"], 0, s["z"])
	v.rotation = Vector3(0, s["yaw"], 0)
	if moving:
		v.play("Walk", {"speed": clampf(speed / ReindeerView.WALK_MPS, 0.5, 1.6)})
	else:
		v.play(idle)
	return moving


## 안내 빛: 모으는 곳 테두리·도토 발밑·남은 부품·재봉틀 둘레
func _draw_hints() -> void:
	var items: Array = sort["items"]
	var gifts_only: Array = items.filter(func(q: Dictionary) -> bool: return not q.has("part"))
	var only_crate: bool = not sort["crateSorted"] and gifts_only.all(func(q: Dictionary) -> bool: return q["sorted"])
	var carrying: bool = gifts_only.any(func(q: Dictionary) -> bool: return q["carriedBy"] != null)
	var handles: bool = (sort["sewing"]["handles"] as Array).any(func(h: Variant) -> bool: return h != null)
	markers.hint(not sort["complete"] and (only_crate or carrying or handles))
	var pulse: float = 0.45 + 0.4 * absf(sin(elapsed * 3.0))
	var df: Dictionary = (D0["CH0"] as Dictionary)["dotoFix"]
	doto_ring.visible = not sort["complete"] and items.any(func(q: Dictionary) -> bool: return q.has("part") and q["carriedBy"] != null)
	if doto_ring.visible:
		doto_ring.position = Vector3(df["x"], 0.03, df["z"])
		(doto_ring.material_override as StandardMaterial3D).albedo_color.a = pulse
	var only_parts: bool = sort["crateSorted"] and gifts_only.all(func(q: Dictionary) -> bool: return q["sorted"])
	var parts: Array = D0["PARTS"]
	for k: int in parts.size():
		var it: Dictionary = _item(parts[k]["id"])
		var r: MeshInstance3D = part_rings[k]
		r.visible = only_parts and not it["sorted"] and it["carriedBy"] == null
		if r.visible:
			r.position = Vector3(it["x"], 0.03, it["z"])
			(r.material_override as StandardMaterial3D).albedo_color.a = pulse
	var c: Dictionary = sort["sewing"]["crate"]
	crate_ring.visible = only_crate and not c["lifted"]
	if crate_ring.visible:
		var cs: Dictionary = shown["crate"]
		crate_ring.position = Vector3(cs["x"], 0.03, cs["z"])
		(crate_ring.material_override as StandardMaterial3D).albedo_color.a = pulse


# ───────────── 끝 장면 ─────────────

## 다 나누면: 앞의 두 요정이 유나의 선물(스케치북·색연필)을 하나씩 집어 들고 → 빛길을 따라 유나네 거리로
func _start_ending() -> void:
	var carry: Array = []
	var ps_list: Array = sort["sewing"]["players"]
	var picks: Array = ["sketchbook", "pencils"]
	for k: int in picks.size():
		var i: int = mini(k, ps_list.size() - 1)
		var b: Dictionary = shown.get(ps_list[i]["id"], ps_list[i])
		carry.append({"elf": i, "item": picks[k], "from": {"x": float(b["x"]), "z": float(b["z"])}})
	ending = {"clock": 0.0, "carry": carry}


func _draw_ending_elf(i: int, e: LittleElfView, ps: Dictionary) -> void:
	var t: float = ending["clock"]
	var mine: Dictionary = {}
	var order: int = 0
	for k: int in (ending["carry"] as Array).size():
		if ending["carry"][k]["elf"] == i:
			mine = ending["carry"][k]
			order = k
			break
	var walking: bool = false
	var holding: bool = false
	if not mine.is_empty():
		# 선물 앞(선물에서 요정 쪽으로 0.7 m)까지 걸어가 → 허리 굽혀 집어 들고 → 빛길을 따라
		var it: Dictionary = _item(mine["item"])
		var f: Dictionary = mine["from"]
		var d: float = maxf(XZ.hypot(float(f["x"]) - float(it["x"]), float(f["z"]) - float(it["z"])), 0.001)
		var gx: float = float(it["x"]) + (float(f["x"]) - float(it["x"])) / d * 0.7
		var gz: float = float(it["z"]) + (float(f["z"]) - float(it["z"])) / d * 0.7
		var k: float = minf(1.0, t / float(ENDING["walk"]))
		var e2: float = k * k * (3.0 - 2.0 * k)
		var x: float = float(f["x"]) + (gx - float(f["x"])) * e2
		var z: float = float(f["z"]) + (gz - float(f["z"])) * e2
		walking = k < 1.0 and XZ.hypot(gx - float(f["x"]), gz - float(f["z"])) > 0.2
		var yaw: float = atan2(float(it["x"]) - x, float(it["z"]) - z)
		holding = t >= float(ENDING["pick"])
		if t >= float(ENDING["go"]):
			var dist: float = maxf(0.0, (t - float(ENDING["go"])) * 2.1 - order * 0.9)
			var p: Vector2 = trail.at(dist)
			var join: float = minf(1.0, (t - float(ENDING["go"])) / 0.8)
			var nx: float = gx + (p.x - gx) * join
			var nz: float = gz + (p.y - gz) * join
			if XZ.hypot(nx - x, nz - z) > 1e-3:
				yaw = atan2(nx - x, nz - z)
			x = nx
			z = nz
			walking = dist < trail.length
		e.position = Vector3(x, 0, z)
		e.rotation = Vector3(0, yaw, 0)
	else:
		var mouth: Dictionary = GameData.get_value("data_plaza", "PLAZA_DRESSING")["alleyMouth"]
		e.rotation.y = float(ps["yaw"]) if t < float(ENDING["go"]) else atan2(float(mouth["x"]) - float(ps["x"]), float(mouth["z"]) - float(ps["z"]))
	var reach: float = minf(1.0, (t - float(ENDING["walk"])) / 0.35) if t > float(ENDING["walk"]) and t < float(ENDING["go"]) else 0.0
	e.animate(elapsed, walking, {"carry": "light" if holding else "none", "act": reach if not mine.is_empty() and not holding else 0.0, "tired": false})
	tracks.walk(String(sort["sewing"]["players"][i]["id"]), e.position.x, e.position.z, false, elapsed)


# ───────────── 사진기 ─────────────

## 지금 들고 가는 짐의 목적지(없으면 null)
func _goal() -> Variant:
	var mouth: Dictionary = GameData.get_value("data_plaza", "PLAZA_DRESSING")["alleyMouth"]
	if sort["complete"]:
		return mouth
	var held: Dictionary = {}
	for it: Dictionary in sort["items"]:
		if it["carriedBy"] != null:
			held = it
	var ch0: Dictionary = D0["CH0"]
	if not held.is_empty() and held.has("part"):
		return ch0["dotoFix"]
	for r: Dictionary in sort["rudolphs"]:
		if r["mode"] == "follow":
			return RD["RUDOLPH_HITCH"][r["id"]]
	if not held.is_empty():
		return D0["COLLECT"]
	if not sort["crateSorted"] and (sort["sewing"]["handles"] as Array).any(func(h: Variant) -> bool: return h != null):
		return D0["COLLECT"]
	for p: Dictionary in sort["sewing"]["players"]:
		if p["connected"] and XZ.hypot(float(p["x"]) - float(mouth["x"]), float(p["z"]) - float(mouth["z"])) < 12.0:
			return mouth
	return null


func _draw_camera(frame: float) -> void:
	establish = maxf(0.0, establish - frame)
	var want: Dictionary = {"x": ESTABLISH["x"], "z": ESTABLISH["z"], "viewH": ESTABLISH["viewH"]}
	if establish == 0.0:
		var live: Array = (sort["sewing"]["players"] as Array).filter(func(p: Dictionary) -> bool: return p["connected"])
		want = Framing.frame_for(live, _goal(), aspect, CAMERA_YAW, CAMERA_PITCH)
		var held: Dictionary = Framing.dead_zone({"x": cam_target.x, "z": cam_target.z}, want)
		want["x"] = held["x"]
		want["z"] = held["z"]
		if not ending.is_empty():
			# 끝 장면: 선물을 드는 요정들을 가까이, 빛이 켜지면 거리 쪽으로 조금 물러난다
			var cr: Vector3 = elves[int(ending["carry"][0]["elf"])].position
			var mouth: Dictionary = GameData.get_value("data_plaza", "PLAZA_DRESSING")["alleyMouth"]
			var k: float = clampf((float(ending["clock"]) - float(ENDING["trail"])) / 1.6, 0.0, 1.0)
			var mx: float = cr.x * 0.6 + float(mouth["x"]) * 0.4
			var mz: float = cr.z * 0.6 + float(mouth["z"]) * 0.4
			want = {"x": cr.x + (mx - cr.x) * k, "z": cr.z + (mz - cr.z) * k, "viewH": 7.0 + 5.0 * k}
	# 거리 끝 대문까지 따라간다(마을 경계 안)
	var b: Dictionary = (D0["CH0"] as Dictionary)["bounds"]
	var tx: float = clampf(float(want["x"]), float(b["minX"]) + 2.0, float(b["maxX"]) - 2.0)
	var tz: float = clampf(float(want["z"]), float(b["minZ"]), float(b["maxZ"]) - 2.0)
	var k: float = 1.0 if snap_camera else 1.0 - exp(-frame * 3.0)
	# 넓히기는 빨리(친구가 화면 밖으로 나가지 않게), 좁히기는 천천히
	var kz: float = 1.0 if snap_camera else 1.0 - exp(-frame * (4.0 if float(want["viewH"]) > view_h else 1.2))
	snap_camera = false
	cam_target.x += (tx - cam_target.x) * k
	cam_target.z += (tz - cam_target.z) * k
	view_h += (float(want["viewH"]) - view_h) * kz
	camera.size = view_h
	var jolt: Vector3 = Vector3.ZERO
	if shake_t > 0.0:
		shake_t = maxf(0.0, shake_t - frame)
		var a: float = shake_amp * (shake_t / SHAKE_SEC)
		jolt = Vector3(randf_range(-a, a), randf_range(-a, a) * 0.5, randf_range(-a, a))
	camera.look_at_from_position(cam_target + cam_offset + jolt, cam_target + jolt)


## 가려지면 안 되는 점: 요정 몸통·머리, 들고 있는 선물
func _guard_points() -> Array:
	var pts: Array = []
	for e: LittleElfView in elves:
		pts.append(Vector3(e.position.x, 0.5 * ELF_SCALE, e.position.z))
		pts.append(Vector3(e.position.x, 1.05 * ELF_SCALE, e.position.z))
	for it: Dictionary in sort["items"]:
		if it["carriedBy"] != null:
			pts.append((gifts[it["id"]]["v"] as Node3D).global_position)
	return pts

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	if sort["complete"]:
		return
	sort = JS.with_(sort, {"complete": true})
	_on_event({"type": "complete"})
