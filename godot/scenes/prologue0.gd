# 0장 프롤로그(웹판 src/game/prologue.ts, 시간표는 코어 Prologue = src/core/prologue.ts). 대사·자막 없음, 30초.
#   ① 하늘: 루돌프 둘이 끄는 썰매가 불 켜진 마을 위를 난다 → 썰매 옆(산타는 좌석, 요정들은 선물을 안고 마을을 내려다보고,
#      도토는 맨 앞) → 눈보라에 흔들리다 남쪽 썰매 날 나사가 튀어 나감 → 머리를 숙이며 떨어진다 → 하얗게
#   ② 땅: 아무도 없는 눈보라 광장 → 하늘을 긋는 별빛 → 썰매가 왼쪽에서 들어와 낮게 가로질러 오른쪽 밖으로 → 쿵 →
#      빛 줄기가 끊어진 루돌프 둘이 달아남 → 까맣게 → 눈밭에 누운 요정들 → 하나씩 일어나 두리번 → 물러나며 광장 전체
#      (흩어진 선물이 하나씩 반짝) → 어둡게 → 0장 놀이(모두 놀이 시작 자리)
# 0장 장면(chapter0.gd)의 광장·인물·썰매를 그대로 빌려 쓰고, 도는 동안 0장은 판정·그리기를 멈춘다.
# 끝나거나 건너뛰면(Esc·단추) 빌린 것을 모두 놀이 시작 모습으로 되돌린다. 판정과 무관.
# 웹판과 다른 점(Godot판에서 새로 다듬음): 사진 카드·이름표는 없다(0장 Godot판에 이름표가 없다) → 선물이 반짝여 자리를 알린다.
class_name Prologue0
extends Node

const SKY_R: float = 190.0
const TRAIL_N: int = 40
## 하늘 길(마을 위 28~33 m): 광장 동쪽 높은 데서 남쪽 하늘을 지나 서쪽으로 돌다가 북서쪽으로 기울며 떨어진다
const FLIGHT_PTS: Array[Vector3] = [
	Vector3(56, 31, -4), Vector3(36, 29, 17), Vector3(12, 28, 28), Vector3(-12, 28, 27),
	Vector3(-31, 30, 13), Vector3(-41, 33, -6), Vector3(-38, 30, -26), Vector3(-26, 19, -40),
]
## 썰매 안 자리(썰매 모형 단위, 앞 = +x): 산타 좌석, 요정 발판(선물 상자 위), 도토 맨 앞
const SEAT_SANTA: Vector3 = Vector3(-0.66, 0.72, 0)
## 요정들·도토가 걸터앉는 의자(이 연출에서만 놓는다. 모형 단위: 앞뒤 자리, 윗면 높이). 옆판 위로 윗몸이 보이는 높이
const BENCH_ELF: Vector2 = Vector2(0.36, 0.95)
const BENCH_DOTO: Vector2 = Vector2(0.8, 1.02)
## 앉은 인물의 자리 = 엉덩이 뼈: 의자 윗면에서 살 두께만큼 위
const SEAT_ELF: Vector3 = Vector3(0.34, 1.0, 0)
const SEAT_DOTO: Vector3 = Vector3(0.77, 1.115, 0)
## 땅 장면 고정 사진기: 광장 남쪽 낮은 데서 서북쪽 하늘을 본다
const FIXED_P: Vector3 = Vector3(-2, 1.6, 12)
const FIXED_Q: Vector3 = Vector3(-12, 6.2, -4)
const FIXED_FOV: float = 52.0
## 요정 크기(0장 chapter0.gd ELF_SCALE과 같다)
const ELF_SCALE: float = 1.2
## 끝난 뒤 놀이 화면이 깜깜한 데서 밝아지는 시간(초)
const AFTER_DIM: float = 0.45

## 느린 기기(초당 4장까지)에서도 장면이 실제 시간대로 흐른다: 소리와 어긋나지 않는다. 이보다 더 멈칫하면 그만큼 늦춘다
const SLOWEST: float = 0.25
## 소리 박자: [시각(초), 효과음]. 곡 둘(bgm_intro1·2)도 장면 시각에 맞춰 만들었다(tools/audio/make_intro.py).
## PROLOGUE 시각을 바꾸면 여기와 곡도 함께 맞춘다
const MUSIC_CUES: Array = [[0.0, "intro1"], [22.0, "intro2"]]
const SOUND_CUES: Array = [
	[3.7, "in_bells"], [6.8, "in_blizzard"], [7.8, "in_bolt"], [8.3, "in_rattle"], [9.7, "in_fall"], [13.8, "in_star"],
	[16.2, "in_pass"], [18.4, "in_crash"], [18.45, "in_snap"], [18.6, "in_gallop"], [22.0, "in_daze"],
]
## 일어나는 동안의 소리: [동작 진행(0~1), 효과음]. 구르기 → 손 짚기 → 고개 젓기 → 다시 짚고 → 일어서기
const GETUP_CUES: Array = [[0.21, "in_roll"], [0.34, "in_press"], [0.53, "in_shake"], [0.68, "in_press"], [0.85, "in_stand"]]

var ch: Node3D
var t: float = 0.0
## 연출 중(0장은 멈춰 있다)
var running: bool = true
var hold_at: float = -1.0
var cam: Camera3D
var P: Dictionary
var F: Dictionary
var C: Dictionary

var sky: Node3D
var stars_mat: StandardMaterial3D
var streak: Node3D
var streak_head: MeshInstance3D
var streak_halo: MeshInstance3D
var streak_trail: Array[MeshInstance3D] = []
var bolt: MeshInstance3D
var bolt_v: Vector3 = Vector3.ZERO
var bolt_out: bool = false
var ui: CanvasLayer
var dim_rect: ColorRect
var flash_rect: ColorRect
var skip_btn: Button

var sleigh: Node3D
var sleigh_xf0: Transform3D
var runner_south: Node3D
var runner_rot0: Vector3
var pile: Node3D
var benches: Node3D
var front: float = 1.2
var bottom: float = 0.0
var sk: float = 1.8
var flight_path: PackedVector3Array
var crash_path: PackedVector3Array
var flee: Dictionary = {}
var scales: Dictionary = {}
var gift_xf: Dictionary = {}
var ground_vis: Dictionary = {}
var flight_done: bool = false
var laid_down: bool = false
var impacted: bool = false
var shake: float = 0.0
var after_dim: float = 1.0
var cam_pos: Vector3 = Vector3.ZERO
var cam_tgt: Vector3 = Vector3.ZERO
var flags: Dictionary = {}
## 화면이 멈칫해 장면이 실제 시간보다 늦어진 만큼(초)과, 멈칫하지 않고 이어진 화면 수: 음악을 장면에 맞추는 데 쓴다
var lost: float = 0.0
var steady: int = 0
var clock: int = 0
var last_act: Dictionary = {}


func _init(chapter: Node3D) -> void:
	ch = chapter
	name = "Prologue"
	P = Prologue.PROLOGUE
	F = P["flight"]
	C = P["crash"]


func _ready() -> void:
	cam = Camera3D.new()
	cam.near = 0.1
	cam.far = 500.0
	cam.fov = 46.0
	ch.add_child(cam)
	cam.current = true
	sky = _sky_dome()
	ch.add_child(sky)
	_build_streak()
	bolt = MeshInstance3D.new()
	bolt.mesh = Shapes.sphere(0.07, 10, 8)
	bolt.material_override = Shapes.mat("#e0b64e", 0.3, 0.7)
	bolt.visible = false
	ch.add_child(bolt)
	_build_ui()
	sleigh = ch.plaza.find_child("sleigh", true, false) as Node3D
	sleigh_xf0 = sleigh.transform
	sk = sleigh.scale.x
	runner_south = sleigh.find_child("runnerSouth", true, false) as Node3D
	if runner_south:
		runner_rot0 = runner_south.rotation
	pile = ch.plaza.find_child("snowPile", true, false) as Node3D
	_measure_sleigh()
	_build_benches()
	ch.sfx.warm((SOUND_CUES + GETUP_CUES).map(func(c: Array) -> String: return c[1]))
	flight_path = Shapes.resample(Shapes.catmull(PackedVector3Array(FLIGHT_PTS), 160), 400)
	var end: Vector3 = _sleigh_end().origin
	crash_path = Shapes.resample(Shapes.catmull(PackedVector3Array([Vector3(-52, 24, -2), Vector3(-30, 14, -4), Vector3(-12, 6.5, -4.5), Vector3(-1, 2.2, -5.6), end]), 120), 300)
	for n: Node3D in _cast():
		scales[n] = n.scale
	for id: String in ch.gifts:
		gift_xf[id] = (ch.gifts[id]["v"] as Node3D).transform
	gift_xf["crate"] = ch.crate.transform
	for n: Node3D in [ch.markers, ch.trail, ch.skids]:
		if n != null:
			ground_vis[n] = n.visible
	_hide_play_marks()
	ch.hud.visible = false
	step(0.0)


# ───────────── 꾸밈 만들기 ─────────────

## 밤하늘 둥근 지붕(위 짙은 남색 → 지평선 옅은 청회색) + 별
func _sky_dome() -> Node3D:
	var g: Node3D = Node3D.new()
	g.name = "PrologueSky"
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = SKY_R
	sm.height = SKY_R * 2.0
	sm.radial_segments = 32
	sm.rings = 16
	var arr: Array = sm.get_mesh_arrays()
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var cols: PackedColorArray = PackedColorArray()
	var top: Color = Color("#0b1430")
	var horizon: Color = Color("#5d6f96")
	for v: Vector3 in verts:
		cols.append(horizon.lerp(top, clampf(v.y / SKY_R * 1.6, 0.0, 1.0)))
	arr[Mesh.ARRAY_COLOR] = cols
	var mesh: ArrayMesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.disable_fog = true
	m.render_priority = -10
	var dome: MeshInstance3D = MeshInstance3D.new()
	dome.mesh = mesh
	dome.material_override = m
	dome.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.add_child(dome)
	# 별 260개(사진기를 보는 작은 빛 판)
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2.ONE
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = quad
	mm.instance_count = 260
	var rnd: PlazaDressing.Park = PlazaDressing.Park.new(7)
	for i: int in 260:
		var a: float = rnd.next() * TAU
		var e: float = 0.25 + rnd.next() * 1.1
		var p: Vector3 = Vector3(cos(a) * cos(e), sin(e), sin(a) * cos(e)) * (SKY_R - 10.0)
		var s: float = 0.6 + rnd.next() * 0.7
		mm.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3.ONE * s), p))
	stars_mat = Shapes.additive(Shapes.glow_texture(), Color("#fff7d6"), true)
	stars_mat.disable_fog = true
	stars_mat.render_priority = -9
	var stars: MultiMeshInstance3D = MultiMeshInstance3D.new()
	stars.name = "stars"
	stars.multimesh = mm
	stars.material_override = stars_mat
	stars.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.add_child(stars)
	return g


func _glint(size: float, color: Color) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = QuadMesh.new()
	var m: StandardMaterial3D = Shapes.additive(Shapes.radial(64, [[0.0, Color(1, 1, 1, 1)], [0.35, Color8(255, 226, 140, 217)], [1.0, Color(1, 1, 1, 0)]]), color, true)
	m.disable_fog = true
	mi.material_override = m
	mi.scale = Vector3.ONE * size
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


## 별빛: 머리 + 번짐 + 꼬리 40개
func _build_streak() -> void:
	streak = Node3D.new()
	streak.name = "Streak"
	streak_head = _glint(10.0, Color.WHITE)
	streak.add_child(streak_head)
	streak_halo = _glint(26.0, Color("#ffd98a"))
	streak.add_child(streak_halo)
	for i: int in TRAIL_N:
		var s: MeshInstance3D = _glint(7.5 * (1.0 - float(i) / (TRAIL_N * 1.15)), Color.WHITE)
		streak.add_child(s)
		streak_trail.append(s)
	streak.visible = false
	ch.add_child(streak)


## 화면 위: 어둡게 하기 · 하얗게 · 건너뛰기 단추(글자는 단추 이름뿐)
func _build_ui() -> void:
	ui = CanvasLayer.new()
	ui.layer = 20
	ch.add_child(ui)
	dim_rect = ColorRect.new()
	dim_rect.color = Color("#070b16")
	dim_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(dim_rect)
	flash_rect = ColorRect.new()
	flash_rect.color = Color(1, 1, 1, 0)
	flash_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	flash_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(flash_rect)
	skip_btn = Button.new()
	skip_btn.text = "건너뛰기 ▶▶"
	skip_btn.focus_mode = Control.FOCUS_NONE
	skip_btn.add_theme_font_size_override("font_size", 18)
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(27 / 255.0, 36 / 255.0, 51 / 255.0, 0.78)
	sb.border_color = Color.WHITE
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(26)
	sb.content_margin_left = 20
	sb.content_margin_right = 20
	var sh: StyleBoxFlat = sb.duplicate()
	sh.bg_color = Color(0.2, 0.27, 0.38, 0.9)
	skip_btn.add_theme_stylebox_override("normal", sb)
	skip_btn.add_theme_stylebox_override("hover", sh)
	skip_btn.add_theme_stylebox_override("pressed", sh)
	skip_btn.custom_minimum_size = Vector2(132, 52)
	skip_btn.anchor_left = 1.0
	skip_btn.anchor_right = 1.0
	skip_btn.anchor_top = 1.0
	skip_btn.anchor_bottom = 1.0
	skip_btn.offset_left = -16 - 150
	skip_btn.offset_right = -16
	skip_btn.offset_top = -16 - 52
	skip_btn.offset_bottom = -16
	skip_btn.pressed.connect(skip)
	ui.add_child(skip_btn)


## 썰매 앞쪽 의자 둘: 요정들은 나란히 앉는 긴 의자, 도토는 맨 앞 길잡이 자리
func _build_benches() -> void:
	benches = Node3D.new()
	benches.name = "PrologueBenches"
	var wood: StandardMaterial3D = Shapes.mat("#5a3a24", 0.8)
	var velvet: StandardMaterial3D = Shapes.mat("#1f5a3a", 0.95)
	var floor_y: float = SleighModel.BODY_Y + 0.1
	for s: Array in [[BENCH_ELF, SleighModel.HALF_W * 2 - 0.1], [BENCH_DOTO, 0.36]]:
		var x: float = (s[0] as Vector2).x
		var top: float = (s[0] as Vector2).y
		var w: float = s[1]
		Shapes.put(benches, Shapes.rounded_box(0.24, 0.07, w), velvet, Vector3(x, top - 0.035, 0))
		Shapes.put(benches, Shapes.box(0.22, 0.04, w - 0.02), wood, Vector3(x, top - 0.09, 0))
		for z: float in [-1.0, 1.0]:
			Shapes.put(benches, Shapes.box(0.18, top - 0.1 - floor_y, 0.05), wood, Vector3(x, (top - 0.1 + floor_y) / 2, z * (w / 2 - 0.06)))
	Shapes.cast_shadows(benches)
	benches.visible = false
	sleigh.add_child(benches)


## 요정이 의자에 앉는 자리(나란히)
func _elf_seat(i: int) -> Vector3:
	var n: int = ch.elves.size()
	return SEAT_ELF + Vector3(0, 0, lerpf(-0.3, 0.3, float(i) / (n - 1)) if n > 1 else 0.0)


## 썰매 모형 크기(모형 단위): 앞코 x, 바닥 y
func _measure_sleigh() -> void:
	var model: Node3D = sleigh.get_child(0) as Node3D
	var lo: float = INF
	var hi: float = -INF
	for n: Node in model.find_children("*", "MeshInstance3D", true, false):
		var mi: MeshInstance3D = n as MeshInstance3D
		if mi.mesh == null:
			continue  # StaticBatch가 합친 조각(합친 덩어리로 잰다)
		var xf: Transform3D = Mittens.rel(mi, model)
		var ab: AABB = mi.mesh.get_aabb()
		for c: int in 8:
			var p: Vector3 = xf * ab.get_endpoint(c)
			hi = maxf(hi, p.x)
			lo = minf(lo, p.y)
	if is_finite(hi):
		front = hi
		bottom = lo


## 0장 놀이 모습의 썰매 자리(받쳐서 앞이 덜 처박힌)
func _sleigh_end() -> Transform3D:
	var x: Transform3D = sleigh_xf0
	return Transform3D(Basis.from_euler(Vector3(0, sleigh_xf0.basis.get_euler().y, 0.2)).scaled(Vector3.ONE * sk), x.origin)


func _cast() -> Array[Node3D]:
	var out: Array[Node3D] = [ch.santa, ch.doto]
	for e: LittleElfView in ch.elves:
		out.append(e)
	for id: String in ch.rd_views:
		out.append(ch.rd_views[id])
	return out


func _hide_play_marks() -> void:
	for arr: Array in [ch.rings, ch.aim_rings, ch.hand_balls, ch.part_rings, ch.rudolph_rings, ch.leashes]:
		for n: Node3D in arr:
			n.visible = false
	ch.crate_ring.visible = false
	ch.doto_ring.visible = false


func _show_ground(on: bool) -> void:
	for n: Node3D in ground_vis:
		n.visible = on and ground_vis[n]


# ───────────── 흐름 ─────────────

func _process(delta: float) -> void:
	# 엔진은 화면이 느리면 delta를 0.13초쯤에서 자른다 → 실제 시계로 잰다(영상으로 뽑을 때는 엔진 시각 그대로)
	var now: int = Time.get_ticks_usec()
	var real: float = delta if clock == 0 or OS.has_feature("movie") else (now - clock) / 1000000.0
	clock = now
	var dt: float = minf(real, SLOWEST)
	lost += real - dt
	steady = steady + 1 if real < SLOWEST else 0
	if running:
		step(dt)
	else:
		# 놀이 화면이 깜깜한 데서 밝아진다
		after_dim = maxf(0.0, after_dim - dt / AFTER_DIM)
		dim_rect.color.a = after_dim
		if after_dim <= 0.0:
			_dispose()


func _unhandled_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if running and k != null and k.pressed and not k.echo and k.physical_keycode == KEY_ESCAPE:
		skip()
		get_viewport().set_input_as_handled()


## 시각을 dt만큼 넘기고 장면을 놓는다(시험은 직접 부른다)
func step(dt: float) -> void:
	if not running:
		return
	if hold_at >= 0.0 and t + dt > hold_at:
		dt = maxf(0.0, hold_at - t)
	t += dt
	if t >= float(P["end"]):
		finish()
		return
	_pose(dt)
	_sound_cues()
	ch.fx.update(dt)
	ch.fader.update([], -cam.global_basis.z, dt)  # 놀이 화면에서 흐려 둔 것을 되돌린다
	shake = maxf(0.0, shake - dt * 1.8)
	var sh: float = shake * shake * 0.35
	var j: Vector3 = Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * sh
	cam.look_at_from_position(cam_pos + j, cam_tgt, Vector3.UP)
	var base_y: float = maxf(0.0, minf(cam_pos.y, cam_tgt.y) - 6.0) if t < float(F["end"]) else 0.0
	ch.snow.update(dt, cam_tgt.x, cam_tgt.z, 16.0, 0.012, base_y)


## 인물 동작 시계(인물 화면은 앞 시각과의 차이로 동작을 넘긴다. 0장 시계로 넘길 때 finish가 되돌린다)
func _at() -> float:
	return t + 1.0


func skip() -> void:
	if running:
		finish()


## 시각이 된 곡·효과음을 한 번씩 낸다
func _sound_cues() -> void:
	for c: Array in MUSIC_CUES:
		# 장면을 막 열어 화면이 멈칫하는 동안에는 기다렸다가, 지금 시각에 맞는 자리부터 튼다
		var late: float = t - float(c[0])
		if late < 0.0 or ch.sfx.muted or (steady < 3 and late < 0.5):
			continue
		if _once("music " + c[1]):
			Music.cue(c[1], late)
			lost = 0.0
		elif lost > 0.5 and steady >= 3 and Music.track == c[1]:
			lost = 0.0
			if late < 18.0:
				Music.cue(c[1], late)
	for c: Array in SOUND_CUES:
		if t >= float(c[0]) and _once("sound " + c[1]):
			ch.sfx.play(c[1])


func _seg(s: Variant) -> float:
	return Prologue.seg(t, s)


func _ease(x: float) -> float:
	return Prologue.ease(x)


## 눈보라 세기(0~1): 눈송이 수·크기·바람, 안개
func _storm(k: float) -> void:
	ch.snow.set_count(lerpf(220.0, 600.0, k))
	ch.snow.set_storm(k)
	var env: Environment = ch.env
	env.fog_enabled = k > 0.01
	# 지평선 색과 같게: 먼 땅 끝이 하늘에 녹아든다(밝으면 마을이 하얗게 바랜다)
	env.fog_light_color = Color("#4a5a7e")
	env.fog_density = (0.006 if t < float(F["end"]) else 0.0) + 0.02 * k
	env.fog_sky_affect = 0.0


func _act(n: Node3D, clip: String, o: Dictionary = {}) -> void:
	var key: String = clip + ("!" if o.get("once", false) else "")
	if last_act.get(n, "?") == key:
		return
	last_act[n] = key
	n.call("act", clip, o)


func _once(key: String) -> bool:
	if flags.has(key):
		return false
	flags[key] = true
	return true


## 썰매 자리·방향(yaw·끄덕임·굴림, 웹판 YZX 순서)
func _set_sleigh(p: Vector3, roll: float, yaw: float, nose: float) -> void:
	var b: Basis = Basis(Vector3.UP, yaw) * Basis(Vector3.BACK, nose) * Basis(Vector3.RIGHT, roll)
	sleigh.transform = Transform3D(b.scaled_local(Vector3.ONE * sk), p)


func _sleigh_rot() -> Basis:
	return sleigh.global_basis.orthonormalized()


## 썰매에 태운다: 모형 단위 자리 → 월드, 썰매 방향 + 인물 방향(앞 +z → 썰매 앞 +x) + yaw
func _ride(n: Node3D, local: Vector3, yaw: float = 0.0) -> void:
	var b: Basis = _sleigh_rot() * Basis(Vector3.UP, PI / 2 + yaw)
	n.global_transform = Transform3D(b.scaled_local(scales[n]), sleigh.global_transform * local)


func _place(n: Node3D, x: float, y: float, z: float, yaw: float) -> void:
	n.transform = Transform3D(Basis(Vector3.UP, yaw).scaled_local(scales[n]), Vector3(x, y, z))


## 마법 빛 줄기(루돌프 목 ↔ 썰매 앞코): 0장 빛 끈을 빌려 쓴다
func _beam(k: int, a: Variant, b: Vector3 = Vector3.ZERO) -> void:
	var mi: MeshInstance3D = ch.leashes[k]
	mi.visible = a != null
	if a == null:
		return
	var av: Vector3 = a
	var len: float = av.distance_to(b)
	var up: Vector3 = (b - av).normalized()
	var basis: Basis = Basis(Quaternion(Vector3.UP, up)) if up.cross(Vector3.UP).length() > 1e-4 else Basis.IDENTITY
	var w: float = 0.035 * (1.0 + 0.25 * sin(t * 18.0 + k))
	mi.transform = Transform3D(basis.scaled_local(Vector3(w, len, w)), (av + b) / 2.0)
	(mi.material_override as StandardMaterial3D).albedo_color = Color(Color("#ffc94a"), 0.85)


## 루돌프를 썰매 앞에 매어 함께 난다
func _pull(dt: float) -> void:
	var ids: Array = ch.rd_views.keys()
	for k: int in ids.size():
		var v: ReindeerView = ch.rd_views[ids[k]]
		var side: float = 1.2 if k == 0 else -1.2
		v.visible = true
		var local: Vector3 = Vector3(front + 2.5 / sk, bottom + 0.15 / sk, side / sk)
		var b: Basis = _sleigh_rot() * Basis(Vector3.UP, PI / 2)
		v.global_transform = Transform3D(b.scaled_local(scales[v]), sleigh.global_transform * local)
		v.play("Gallop", {"speed": 1.1})
		v.harness(true)
		v.magic_ring(true)
		v.update(dt)
		_beam(k, v.collar_world(), sleigh.global_transform * Vector3(front - 0.05, 0.5, 0.42 * signf(side)))


func _hide_herd() -> void:
	for k: int in ch.rd_views.size():
		(ch.rd_views.values()[k] as Node3D).visible = false
		_beam(k, null)


## 달아나 숨은 곳에서 풀 뜯기·두리번
func _herd_at_lost(dt: float) -> void:
	var ids: Array = ch.rd_views.keys()
	for k: int in ids.size():
		var id: String = ids[k]
		var v: ReindeerView = ch.rd_views[id]
		var lost: Dictionary = ch.RD["RUDOLPH_LOST"][id]
		v.visible = true
		_place(v, lost["x"], 0.0, lost["z"], lost["facing"])
		v.play(ReindeerView.graze_clip(t, id))
		v.harness(false)
		v.magic_ring(false)
		v.update(dt)
		_beam(k, null)


func _along(path: PackedVector3Array, u: float) -> Vector3:
	var f: float = clampf(u, 0.0, 1.0) * (path.size() - 1)
	var i: int = mini(int(f), path.size() - 2)
	return path[i].lerp(path[i + 1], f - i)


func _tangent(path: PackedVector3Array, u: float) -> Vector3:
	var a: Vector3 = _along(path, maxf(0.0, u - 0.003))
	var b: Vector3 = _along(path, minf(1.0, u + 0.003))
	return (b - a).normalized()


# ───────────── ① 하늘 ─────────────

func _flight(dt: float) -> void:
	_show_ground(false)
	var gust_k: float = _ease(Prologue.seg(t, [float(F["gust"][0]) - 0.6, float(F["gust"][0]) + 0.8]))
	_storm(0.72 + 0.28 * gust_k)
	stars_mat.albedo_color.a = 0.85 - 0.5 * gust_k
	var u: float = clampf(t / float(F["end"]), 0.0, 0.999)
	var p: Vector3 = _along(flight_path, u)
	var tan: Vector3 = _tangent(flight_path, u)
	var h: float = Vector2(tan.x, tan.z).length()
	var yaw: float = atan2(-tan.z, tan.x)
	var ahead: Vector3 = _tangent(flight_path, minf(0.999, u + 0.04))
	var turn: float = atan2(ahead.x * tan.z - ahead.z * tan.x, ahead.x * tan.x + ahead.z * tan.z)
	var dive: float = _ease(_seg(F["dive"]))
	var shake_k: float = gust_k * (1.0 - dive * 0.3)
	var roll: float = clampf(-turn * 3.0, -0.5, 0.5) + sin(t * 11.0) * 0.12 * shake_k + sin(t * 4.3) * 0.08 * shake_k + dive * sin(t * 5.0) * 0.3
	var nose: float = atan2(tan.y, h) * 0.8 + sin(t * 7.7) * 0.06 * shake_k - dive * 0.35
	sleigh.visible = true
	_set_sleigh(p + Vector3(0, sin(t * 1.6) * 0.3, 0), roll, yaw, nose)
	if pile:
		pile.visible = false
	_pull(dt)
	# 산타: 좌석에 앉아 앞을 본다(눈보라에 고개를 움츠린다)
	var santa: Node3D = ch.santa
	santa.visible = true
	_act(santa, "Sit")
	_ride(santa, SEAT_SANTA)
	santa.call("look", 0.15 * gust_k)
	santa.call("animate", _at(), false, {})
	# 요정들: 긴 의자에 나란히 걸터앉아 선물을 안고 마을을 내려다본다 → 눈보라에 움찔 → 떨어질 때 선물을 안고 움츠린다
	benches.visible = true
	var n: int = ch.elves.size()
	var brace: float = maxf(0.35 * gust_k, _ease(Prologue.seg(t, [float(F["dive"][0]) - 0.2, float(F["dive"][0]) + 0.5])))
	var lean: float = clampf(-roll * 0.6, -0.3, 0.3)  # 썰매가 기울면 윗몸은 반대로 버틴다
	var gift_ids: Array = []
	for g: Dictionary in ch.D0["SORT_GIFTS"]:
		gift_ids.append(g["id"])
	for id: String in ch.gifts:
		(ch.gifts[id]["v"] as Node3D).visible = false
	ch.crate.visible = false
	for i: int in n:
		var e: LittleElfView = ch.elves[i]
		e.visible = true
		_ride(e, _elf_seat(i))
		# 서로 다른 때에 좌우를 둘러본다
		var gaze: float = sin(t * 0.9 + i * 2.1) * 0.5 * (1.0 - gust_k)
		e.look(0.25 * (1.0 - gust_k))
		if t >= float(F["gust"][0]) and _once("startled%d" % i):
			e.act("HitRecieve", {"once": true})
		e.animate(_at(), false, {"carry": "light", "sit": 1.0, "lean": lean, "turn": gaze, "brace": brace})
		if i < gift_ids.size():
			var gv: Node3D = ch.gifts[gift_ids[i]]["v"]
			gv.visible = true
			GiftModels.place_on_hands(gv, e.carry_frame(), e.global_position.x, e.global_position.z, 0.0, ELF_SCALE)
	# 도토: 맨 앞 길잡이 → 나사가 튀어 나가면 뒤쪽 아래 날을 돌아본다
	var doto: Node3D = ch.doto
	doto.visible = true
	var look_back: float = _ease(Prologue.seg(t, [float(F["bolt"]), float(F["bolt"]) + 0.5]))
	_ride(doto, SEAT_DOTO, -0.5 * look_back)
	doto.call("look", 0.35 * look_back)
	_act(doto, "")
	doto.call("animate", _at(), false, {"sit": 1.0, "lean": lean, "turn": lerpf(sin(t * 0.7) * 0.25, -1.7, look_back), "brace": brace * (1.0 - 0.5 * look_back)})
	# 나사: 남쪽 날 가운데에서 튀어 나가 뒤로 떨어진다(반짝), 그 뒤로 그 날이 덜컹거린다
	if t >= float(F["bolt"]):
		if not bolt_out:
			bolt_out = true
			bolt.visible = true
			bolt.global_position = sleigh.global_transform * Vector3(-0.2, 0.06, 0.62)
			bolt_v = _sleigh_rot() * Vector3(-6, 3, 2.5)
			ch.fx.sparkle(bolt.global_position.x, bolt.global_position.y, bolt.global_position.z, 8, 0.4)
		bolt_v.y -= 9.8 * dt
		bolt.global_position += bolt_v * dt
		bolt.rotation.x += dt * 20.0
		if runner_south:
			runner_south.rotation = Vector3(runner_rot0.x + sin(t * 38.0) * 0.06, runner_rot0.y, runner_rot0.z + sin(t * 29.0) * 0.05)
	# 화면: 처음 검은 데서 밝아지고, 끝에 하얀 눈보라 속으로
	dim_rect.color.a = 1.0 - _ease(Prologue.seg(t, [0.0, 0.8]))
	flash_rect.color.a = _ease(Prologue.seg(t, [float(F["white"][0]), float(F["end"])]))
	# 사진기(구간마다 한 컷). 썰매 기준 자리는 방향(yaw)만 따른다(기울기·흔들림은 따라가지 않아 화면이 안정)
	var sp: Vector3 = sleigh.position
	var yf: Callable = func(lx: float, ly: float, lz: float) -> Vector3:
		var c: float = cos(yaw)
		var s: float = sin(yaw)
		return Vector3(sp.x + (lx * c + lz * s) * sk, sp.y + ly * sk, sp.z + (-lx * s + lz * c) * sk)
	var fov: float = 44.0
	if t < float(F["wide"][1]):
		# 높은 데서: 썰매가 밤하늘을 가로지르고 아래로 불 켜진 마을
		var k: float = _ease(_seg(F["wide"]))
		cam_pos = Vector3(16, 39, 50)
		cam_tgt = Vector3(42 - 20 * k, 28 - 2 * k, 4 + 16 * k)
		fov = 46.0
	elif t < float(F["ride"][1]):
		# 썰매 옆(바깥쪽)에서: 앞코 너머 루돌프 둘까지, 아래로 마을. 조금씩 앞으로 밀며
		var k: float = _ease(_seg(F["ride"]))
		cam_pos = yf.call(2.2 - 0.7 * k, 2.9 - 0.2 * k, -5.0 + 0.5 * k)
		cam_tgt = yf.call(1.6 - 0.4 * k, 0.65 + 0.2 * k, 0.2)
		fov = 42.0
	elif t < float(F["gust"][1]):
		# 눈보라: 마을 쪽 썰매 날 가까이 낮게(나사가 튀어 나가는 것이 보이게), 흔들린다
		cam_pos = yf.call(0.5, 0.15, 3.6) + Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * 0.06
		cam_tgt = yf.call(-0.3, 0.3, 0.6)
		fov = 46.0
	else:
		# 떨어진다: 뒤 위에서 머리를 숙인 썰매를 따라간다
		cam_pos = yf.call(-4.4, 2.6, -1.2)
		cam_tgt = yf.call(3.0, -1.2, 0.2)
		fov = 50.0
	cam.fov = fov


## 하늘 장면이 끝났다: 땅 장면을 위해 거둔다(불시착 장면이 다시 놓는다)
func _end_flight() -> void:
	flight_done = true
	bolt.visible = false
	if runner_south:
		runner_south.rotation = runner_rot0
	if pile:
		pile.visible = true
	for n: Node3D in [ch.santa, ch.doto]:
		_act(n, "")
		n.visible = false
	for e: LittleElfView in ch.elves:
		e.act("")
		e.look(0.0)
		e.visible = false
	for id: String in ch.gifts:
		(ch.gifts[id]["v"] as Node3D).visible = false
	ch.crate.visible = false
	sleigh.visible = false
	_hide_herd()


# ───────────── ② 땅 ─────────────

## 까만 화면 동안: 모두 놀이 시작 자리에(요정들은 눈밭에 쓰러진 채, 산타는 썰매를 받치고, 도토는 썰매 날 앞)
func _lay_down() -> void:
	laid_down = true
	sleigh.visible = true
	benches.visible = false
	sleigh.transform = _sleigh_end()
	_restore_gifts()
	var ps: Array = ch.sort["sewing"]["players"]
	for i: int in ch.elves.size():
		var e: LittleElfView = ch.elves[i]
		e.visible = true
		# 사진기(남동쪽) 쪽으로 조금씩 돌아 쓰러져 있다
		_place(e, ps[i]["x"], 0.0, ps[i]["z"], 0.35 + (0.4 if i % 2 == 1 else -0.35))
		e.look(0.0)
		e.act("GetUp", {"once": true, "speed": 0.0})  # 일어나기의 첫 자세로 멈춰 있는다
	var ch0: Dictionary = ch.D0["CH0"]
	ch.santa.visible = true
	_place(ch.santa, ch0["santaHold"]["x"], 0.0, ch0["santaHold"]["z"], ch0["santaHold"]["facing"])
	_act(ch.santa, "")
	ch.doto.visible = true
	_place(ch.doto, ch0["dotoFix"]["x"], 0.0, ch0["dotoFix"]["z"], ch0["dotoFix"]["facing"])
	_act(ch.doto, "Interact")


func _restore_gifts() -> void:
	for id: String in ch.gifts:
		var v: Node3D = ch.gifts[id]["v"]
		v.visible = true
		v.transform = gift_xf[id]
	ch.crate.visible = true
	ch.crate.transform = gift_xf["crate"]


func _elf_mid() -> Vector3:
	var m: Vector3 = Vector3.ZERO
	var ps: Array = ch.sort["sewing"]["players"]
	for p: Dictionary in ps:
		m += Vector3(p["x"], 0, p["z"])
	return m / maxf(1.0, ps.size())


func _pose(dt: float) -> void:
	if t < float(F["end"]):
		_flight(dt)
		return
	if not flight_done:
		_end_flight()
	var impact: float = C["impact"]
	# 하얀 눈보라가 걷히며 땅의 광장. 부딪힌 뒤 까맣게 → 쓰러진 요정들에게서 밝아진다 → 끝에 어둡게
	if t < impact:
		flash_rect.color.a = 1.0 - _ease(Prologue.seg(t, [float(F["end"]), float(F["white"][1])]))
	else:
		flash_rect.color.a = 0.35 * (1.0 - _ease(Prologue.seg(t, [impact, impact + 0.5])))
	var black: float = _ease(_seg(C["black"])) if t < float(C["wake"][0]) else 1.0 - _ease(_seg(C["wake"]))
	dim_rect.color.a = maxf(black, _ease(_seg(P["fadeOut"])))
	var storm: float = 1.0 if t < float(C["calm"][0]) else 1.0 - 0.85 * _ease(_seg(C["calm"]))
	_storm(storm)
	stars_mat.albedo_color.a = 0.25 + 0.6 * (1.0 - storm)
	_show_ground(t >= float(C["tags"][0]))
	_draw_streak()
	if t < float(C["black"][1]):
		_crash(dt)
	else:
		if not laid_down:
			_lay_down()
		_aftermath(dt)
	_gift_glints()
	_shot()


## 별빛: 하늘 멀리서 썰매 길 처음까지 살짝 휘며 → 썰매가 들어오면 썰매를 따라가다 사라진다
func _streak_at(k: float) -> Vector3:
	var from: Vector3 = Vector3(-26, 52, -84)
	var to: Vector3 = crash_path[0]
	var u: float = clampf(k, 0.0, 1.0)
	var p: Vector3 = from.lerp(to, _ease(u))
	p.y += sin(u * PI) * 8.0
	return p


func _draw_streak() -> void:
	var ks: float = _seg(C["streak"])
	var s0: float = float(C["sleigh"][0])
	streak.visible = ks > 0.0 and t < s0 + 0.6
	if not streak.visible:
		return
	var sp: Vector3 = _streak_at(ks) if t < s0 else sleigh.global_position + Vector3(0, 1.2, 0)
	streak_head.global_position = sp
	streak_halo.global_position = sp
	var dur: float = float(C["streak"][1]) - float(C["streak"][0])
	var fade: float = minf(1.0, ks * 6.0) if t < s0 else 1.0 - Prologue.seg(t, [s0, s0 + 0.6])
	(streak_head.material_override as StandardMaterial3D).albedo_color.a = fade
	(streak_halo.material_override as StandardMaterial3D).albedo_color.a = 0.35 * fade
	for i: int in TRAIL_N:
		var s: MeshInstance3D = streak_trail[i]
		s.global_position = _streak_at(ks - (i + 1) * (0.012 / dur) * 6.0)
		(s.material_override as StandardMaterial3D).albedo_color.a = 0.75 * (1.0 - float(i) / TRAIL_N) * fade * (1.0 if float(i) / TRAIL_N < ks * 4.0 else 0.0)


## 떨어지는 썰매(멀리서 보이는 실루엣) → 화면 밖에서 쿵 → 루돌프가 달아난다
func _crash(dt: float) -> void:
	var impact: float = C["impact"]
	var on: bool = t >= float(C["sleigh"][0]) and t < impact + 0.3
	sleigh.visible = on
	benches.visible = on
	ch.santa.visible = on
	ch.doto.visible = on
	for e: LittleElfView in ch.elves:
		e.visible = on
	if on:
		var u: float = minf(1.0, 1.0 - pow(1.0 - _seg(C["sleigh"]), 1.4))
		var tan: Vector3 = _tangent(crash_path, minf(0.999, u))
		var h: float = Vector2(tan.x, tan.z).length()
		_set_sleigh(_along(crash_path, minf(0.999, u)), sin(t * 17.0) * 0.14, atan2(-tan.z, tan.x), atan2(tan.y, h) * 0.8 - 0.15)
		_act(ch.santa, "Sit")
		_ride(ch.santa, SEAT_SANTA)
		ch.santa.call("animate", _at(), false, {})
		for i: int in ch.elves.size():
			var e: LittleElfView = ch.elves[i]
			_ride(e, _elf_seat(i))
			e.animate(_at(), false, {"sit": 1.0, "brace": 1.0, "grip": 1.0})
		_ride(ch.doto, SEAT_DOTO)
		_act(ch.doto, "")
		ch.doto.call("animate", _at(), false, {"sit": 1.0, "brace": 1.0})
	# 루돌프: 썰매를 끌고 낮게 → 부딪히는 순간 빛 줄기가 반짝 흩어지며 끊어져 화면을 가로질러 달아난다
	if on and t < impact:
		_pull(dt)
	elif t >= impact:
		if flee.is_empty():
			if not (ch.rd_views.values()[0] as Node3D).visible:
				# 건너뛴 시각에서 시작했으면 썰매 끝 자리 앞에서
				sleigh.transform = _sleigh_end()
				_pull(0.0)
			var ids: Array = ch.rd_views.keys()
			for k: int in ids.size():
				var id: String = ids[k]
				var v: ReindeerView = ch.rd_views[id]
				var st: Vector3 = Vector3(v.global_position.x, 0, v.global_position.z)
				var lost: Dictionary = ch.RD["RUDOLPH_LOST"][id]
				var end: Vector3 = Vector3(lost["x"], 0, lost["z"])
				var pts: PackedVector3Array
				if k == 0:
					pts = PackedVector3Array([st, Vector3(9.5, 0, 1.5), Vector3(3.0, 0, 5.8), Vector3(-3.5, 0, 6.2), Vector3(-8.0, 0, 1.0), end])
				else:
					pts = PackedVector3Array([st, Vector3(10.5, 0, 0.2), Vector3(5.0, 0, 3.0), Vector3(-0.5, 0, 8.5), end])
				flee[id] = Shapes.resample(Shapes.catmull(pts, 120), 240)
				# 빛 줄기가 끊어지며 금빛 가루로 흩어진다
				var c: Vector3 = v.collar_world()
				ch.fx.sparkle(c.x, c.y, c.z, 10, 0.45, Color("#ffc94a"))
				v.harness(false)
				v.magic_ring(false)
				_beam(k, null)
		var kr: float = _seg(C["rudolphs"])
		var ids2: Array = ch.rd_views.keys()
		for k: int in ids2.size():
			var id: String = ids2[k]
			var v: ReindeerView = ch.rd_views[id]
			var u: float = minf(1.0, kr * (1.05 if k == 0 else 0.95))
			v.visible = kr < 1.0
			var p: Vector3 = _along(flee[id], minf(0.999, u))
			var tn: Vector3 = _tangent(flee[id], minf(0.999, u))
			p.y = absf(sin(u * 40.0)) * 0.15  # 껑충껑충
			_place(v, p.x, p.y, p.z, atan2(tn.x, tn.z))
			v.play("Gallop", {"speed": 1.5})
			v.update(dt)
	else:
		_hide_herd()
	if not impacted and t >= impact:
		# 화면 밖(오른쪽)에서 쿵: 사진기가 흔들리고 눈보라가 하얗게 인다
		impacted = true
		shake = 1.3
		var at: Vector3 = _sleigh_end().origin
		ch.fx.puff(at.x + 2.0, 0.5, at.z, 30, 3.0)


## 눈밭에서 하나씩 일어나 두리번거린다 → 놀이 시작 방향으로 돈다. 산타는 무사(손 흔들기), 도토는 썰매 날을 살핀다
func _aftermath(dt: float) -> void:
	var ps: Array = ch.sort["sewing"]["players"]
	var up0: float = C["elfUp"][0]
	var up1: float = C["elfUp"][1]
	var tags0: float = C["tags"][0]
	for i: int in ch.elves.size():
		var e: LittleElfView = ch.elves[i]
		var rise: float = up0 - 0.25 + i * 0.6
		var lie: float = 0.35 + (0.4 if i % 2 == 1 else -0.35)
		var yaw: float = lie
		if t >= rise:
			if _once("rose%d" % i):
				e.act("GetUp", {"once": true})
			for c: Array in GETUP_CUES:
				if t >= rise + float(c[0]) * LittleElfView.GETUP_SEC and _once("getup%d %s" % [i, c]):
					ch.sfx.play(c[1])
			# 다 일어선 뒤에야 놀이 시작 방향으로 돌아선다(일어나는 동안은 발을 딛고 그대로)
			yaw = lie + (float(ps[i]["facing"]) - lie) * _ease(Prologue.seg(t, [rise + LittleElfView.GETUP_SEC, tags0 + 0.9]))
		e.rotation = Vector3(0, yaw, 0)
		e.animate(_at(), false)
	# 산타: 다 일어나면 손을 흔든다(무사해요)
	if t >= up1 - 0.4 and t < up1 + 1.6:
		_act(ch.santa, "Wave")
	else:
		_act(ch.santa, "")
	ch.santa.call("animate", _at(), false, {})
	ch.doto.call("animate", _at(), false, {})
	_herd_at_lost(dt)


## 광장을 훑을 때 흩어진 선물(과 부품·재봉틀)이 하나씩 반짝
func _gift_glints() -> void:
	var tags0: float = C["tags"][0]
	var ids: Array = ch.gifts.keys()
	ids.append("crate")
	for i: int in ids.size():
		if t >= tags0 + i * 0.3 and _once("glint%d" % i):
			var v: Node3D = ch.crate if ids[i] == "crate" else ch.gifts[ids[i]]["v"]
			ch.fx.sparkle(v.global_position.x, 0.5, v.global_position.z, 12, 0.5, Color("#ffc94a"))
			ch.sfx.play("sparkle")


## 사진기: ① 고정(빈 광장 → 별빛 → 썰매) ② 누운 요정들 곁에 낮게 → 일어나면 물러나 머리끝까지 ③ 물러나며 광장 전체
func _shot() -> void:
	var wake0: float = C["wake"][0]
	if t < wake0:
		cam_pos = FIXED_P
		cam_tgt = FIXED_Q
		cam.fov = FIXED_FOV
		return
	var m: Vector3 = _elf_mid()
	var low: Callable = func(tt: float) -> Array:
		var k: float = _ease(Prologue.seg(tt, [wake0, float(C["elfUp"][1])]))
		var up: float = _ease(Prologue.seg(tt, C["elfUp"]))
		var p: Vector3 = m + Vector3(1.6, 0.5, 3.2).lerp(Vector3(1.0, 0.5, 2.3), k) + Vector3(0.4, 0.4, 1.6) * up
		return [p, m + Vector3(0, 0.25 + 0.55 * up, 0), 40.0]
	var wide: Callable = func(tt: float) -> Array:
		var k: float = _ease(Prologue.seg(tt, [float(C["tags"][0]), float(P["fadeOut"][1])]))
		return [Vector3(10.5, 5.5, 9.5).lerp(Vector3(12.5, 11, 12.5), k), Vector3(3, 1.2, -2.5).lerp(Vector3(2.5, 0.6, -2.2), k), 44.0]
	var at: float = float(C["tags"][0]) - 0.6
	var a: Array = low.call(t)
	if t < at:
		cam_pos = a[0]
		cam_tgt = a[1]
		cam.fov = a[2]
		return
	var b: Array = wide.call(t)
	var k: float = _ease(Prologue.seg(t, [at, at + 1.6]))
	cam_pos = (a[0] as Vector3).lerp(b[0], k)
	cam_tgt = (a[1] as Vector3).lerp(b[1], k)
	cam.fov = lerpf(a[2], b[2], k)


# ───────────── 끝 ─────────────

## 끝 모습(놀이 시작 자리)으로 놓고 0장에 돌려준다. 화면은 깜깜한 데서 밝아진다
func finish() -> void:
	if not running:
		return
	if not flight_done:
		_end_flight()
	if t < float(P["end"]):
		ch.sfx.hush()  # 건너뛰었다
	if Music.track.begins_with("intro"):
		Music.play("ch0")
	running = false
	t = float(P["end"])
	sleigh.visible = true
	benches.visible = false
	sleigh.transform = sleigh_xf0
	if pile:
		pile.visible = true
	_restore_gifts()
	for n: Node3D in _cast():
		n.visible = true
		n.scale = scales[n]
	for e: LittleElfView in ch.elves:
		e.act("")
		e.look(0.0)
		e.set("_last", -1.0)  # 0장 시계(0부터)로 이어 받게
	ch.santa.set("_last_t", NAN)
	ch.doto.set("_last", -1.0)
	ch.santa.call("act", "")
	ch.santa.call("look", 0.0)
	ch.doto.call("act", "")
	ch.doto.call("look", 0.0)
	ch.call("_place_crew")
	for k: int in ch.leashes.size():
		_beam(k, null)
	_show_ground(true)
	streak.visible = false
	ch.snow.set_storm(0.0)
	ch.snow.set_count(Quality.snow_count("normal", false) * Snowfall.PLAY_K)
	ch.env.fog_enabled = false
	sky.visible = false
	flash_rect.color.a = 0.0
	dim_rect.color.a = 1.0
	skip_btn.visible = false
	after_dim = 1.0
	ch.hud.visible = true
	ch.call("_prologue_done")


func _dispose() -> void:
	for n: Node in [cam, sky, streak, bolt, ui]:
		if is_instance_valid(n):
			n.queue_free()
	if ch.get("prologue") == self:
		ch.set("prologue", null)
	queue_free()
