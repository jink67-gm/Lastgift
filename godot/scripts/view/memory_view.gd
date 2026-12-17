# 6장 끝: 산타가 들여다보는 스노글로브 속 기억 다섯(웹판 src/ui/memories.ts). 화면 가운데 둥근 유리 안에 차례로 비친다.
# 웹판은 손그림으로 대신했지만, 여기서는 지나온 장의 장소(Chapter1~4Place)와 인물을 작은 화면(SubViewport)에 그대로 다시 세워 찍는다.
# 기억 사이는 눈송이가 쓸고 지나간다. 대사·글자 없음. 장소는 무거우므로 장이 시작할 때(까만 화면) prepare()로 미리 짓는다.
class_name MemoryView
extends Control

const SIZE: int = 720
const LIGHTS: float = 1.0 / PI

var memories: Array
var vp: SubViewport
var cam: Camera3D
var current: String = ""
var _glass: ColorRect
var _mat: ShaderMaterial
var _sets: Dictionary = {}  # 장소 이름 → {root, place, ...인물}
var _last: float = -1.0
var _clock: float = 0.0


func _init(list: Array) -> void:
	memories = list
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	vp = SubViewport.new()
	vp.size = Vector2i(SIZE, SIZE)
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_2X
	vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(vp)
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#17243a")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#acbfe2")
	env.ambient_light_energy = 0.95 * LIGHTS
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	vp.add_child(we)
	var moon: DirectionalLight3D = DirectionalLight3D.new()
	moon.light_color = Color("#c9d8f4")
	moon.light_energy = 1.05 * 0.0686
	moon.shadow_enabled = true
	moon.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	moon.directional_shadow_max_distance = 60.0
	moon.basis = Basis.looking_at(Vector3(8, -16, -6))
	vp.add_child(moon)
	cam = Camera3D.new()
	cam.near = 0.05
	cam.far = 400.0
	vp.add_child(cam)
	var sh: Shader = Shader.new()
	sh.code = """shader_type canvas_item;
uniform sampler2D scene : source_color, filter_linear;
uniform float open = 0.0;
uniform float wipe = -1.0;
uniform float time = 0.0;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r = length(p);
	// 유리구슬: 가장자리로 갈수록 살짝 휘어 보인다
	vec2 uv = 0.5 + p * (0.47 - 0.05 * (1.0 - r * r));
	vec3 c = texture(scene, uv).rgb;
	float snow = 0.0;
	for (int i = 0; i < 48; i++) {
		float n = float(i);
		vec2 q = vec2(hash(n) * 2.0 - 1.0 + sin(time * 0.8 + n) * 0.03, fract(hash(n + 50.0) + time * (0.04 + hash(n + 9.0) * 0.06)) * 2.2 - 1.1);
		float s = 0.004 + 0.008 * hash(n + 20.0);
		snow = max(snow, smoothstep(s, s * 0.3, distance(p, q)) * 0.85);
	}
	c = mix(c, vec3(1.0), snow);
	if (wipe >= 0.0) {
		float d = distance(p, vec2(-1.7 + 3.4 * wipe, 0.25 * sin(wipe * 6.28)));
		c = mix(c, vec3(0.95, 0.97, 1.0), smoothstep(1.25, 0.5, d) * sin(wipe * 3.1416));
	}
	float rim = smoothstep(0.72, 1.0, r);
	c = mix(c, vec3(0.82, 0.91, 1.0), rim * rim * 0.75);
	c += vec3(0.32) * smoothstep(0.5, 0.0, distance(p, vec2(-0.45, -0.5)));
	COLOR = vec4(c, smoothstep(1.0, 0.985, r) * open);
}"""
	_mat = ShaderMaterial.new()
	_mat.shader = sh
	_glass = ColorRect.new()
	_glass.material = _mat
	_glass.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_glass)
	visible = false


func _ready() -> void:
	_mat.set_shader_parameter("scene", vp.get_texture())


# ───────────── 무대 짓기 ─────────────

## 무대 넷을 미리 짓는다(민재네는 두 기억이 같이 쓴다)
func prepare() -> void:
	for id: String in ["yuna", "tailor", "kongi", "tree"]:
		_set_of(id)


func _actor(root: Node3D, path: String) -> Node3D:
	var n: Node3D = (load("res://scenes/characters/%s.tscn" % path) as PackedScene).instantiate() as Node3D
	root.add_child(n)
	return n


func _set_of(id: String) -> Dictionary:
	var key: String = "kongi" if id == "glove" else id
	if _sets.has(key):
		return _sets[key]
	var root: Node3D = Node3D.new()
	root.visible = false
	vp.add_child(root)
	var s: Dictionary = {"root": root}
	match key:
		"yuna":
			s["place"] = Chapter1Place.new("normal")
			root.add_child(s["place"])
			s["place"].frost.visible = false
			s["place"].set_door(0.0, null)
		"tailor":
			s["place"] = Chapter2Place.new("normal")
			root.add_child(s["place"])
			s["place"].set_stage(true)
		"kongi":
			s["place"] = Chapter3Place.new("normal")
			root.add_child(s["place"])
			s["place"].spot.visible = false
			s["minjae"] = _actor(root, "minjae")
			s["kongi"] = _actor(root, "kongi")
			s["ball"] = GiftModels.create("ball")
			root.add_child(s["ball"])
			s["elf"] = _actor(root, "little_elf")
			s["elf"].scale = Vector3.ONE * 1.2
		_:
			s["place"] = Chapter4Place.new("normal")
			root.add_child(s["place"])
			s["place"].tree.set_lit(1.0)
			s["place"].tripod.visible = false
			s["kids"] = [_actor(root, "jiwoo"), _actor(root, "yuna_person"), _actor(root, "minjae")]
			s["grandma"] = _actor(root, "grandma")
	_sets[key] = s
	return s


# ───────────── 화면마다 ─────────────

## t 끝 장면 시각, open 유리가 열린 만큼(0~1)
func update(t: float, open: float) -> void:
	visible = open > 0.001
	var dt: float = 0.0 if _last < 0.0 else clampf(t - _last, 0.0, 0.1)
	_last = t
	_clock += dt
	var m: Dictionary = {}
	for q: Dictionary in memories:
		if t >= float(q["span"][0]) and t < float(q["span"][1]):
			m = q
	# 열리고 닫히는 동안에는 처음·마지막 기억을 비춘다
	if m.is_empty() and visible:
		m = memories[0] if t < float(memories[0]["span"][0]) else memories[-1]
	var id: String = m.get("id", "")
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS if visible else SubViewport.UPDATE_DISABLED
	if id != current:
		current = id
		for s: Dictionary in _sets.values():
			(s["root"] as Node3D).visible = false
		if id != "":
			(_set_of(id)["root"] as Node3D).visible = true
	if id == "":
		return
	var d: float = float(m["span"][1]) - float(m["span"][0])
	var k: float = clampf((t - float(m["span"][0])) / d, 0.0, 1.0)
	call("_draw_" + id, _set_of(id), k, dt)
	# 유리: 화면 높이의 82%
	var view: Vector2 = get_viewport_rect().size
	var ease_open: float = Prologue.ease(open)
	var px: float = minf(view.x, view.y) * 0.84 * (0.25 + 0.75 * ease_open)
	_glass.size = Vector2.ONE * px
	_glass.position = (view - _glass.size) / 2.0
	_mat.set_shader_parameter("open", ease_open)
	_mat.set_shader_parameter("time", _clock)
	var wipe: float = -1.0
	for q: Dictionary in memories.slice(0, -1):
		var w: float = t - float(q["span"][1])
		if absf(w) < 0.5:
			wipe = w + 0.5
	_mat.set_shader_parameter("wipe", wipe)


static func _ez(x: float) -> float:
	return Prologue.ease(x)


static func _ps(o: Dictionary = {}) -> Dictionary:
	return JS.with_(PersonView.STAND, o)


## 유나가 창가에서 고래를 다 그린 스케치북을 번쩍 들어 보인다
func _draw_yuna(s: Dictionary, k: float, _dt: float) -> void:
	var p: Chapter1Place = s["place"]
	p.set_gaze("look" if k < 0.2 else "show", 0.0, _clock)
	p.update(_clock)
	var w: Vector3 = p.window_center
	var l: Dictionary = DataLane.to_lane(XZ.of(w.x, w.z))
	var f: Dictionary = DataLane.w(float(l["s"]) - lerpf(5.2, 4.2, _ez(k)), float(l["t"]) + 1.7)
	cam.fov = 40.0
	cam.look_at_from_position(Vector3(f["x"], w.y + 0.5, f["z"]), w + Vector3(0, -0.2, 0))


## 수선집: 빨간 코트 소녀가 두 손을 내밀자 줄인 소매 밖으로 손이 쏙
func _draw_tailor(s: Dictionary, k: float, dt: float) -> void:
	var p: Chapter2Place = s["place"]
	p.girl_clip = "BeforeRepair" if k < 0.2 else "ShowHands"
	p.seamstress_clip = "SnipThread" if k < 0.35 else "Idle"
	var st: Dictionary = {"reveal": "open", "see_through": false, "bench_ready": true, "gate_open": true, "unlock": -1.0, "box": {"x": -20.0, "z": 20.0}, "key_found": true, "gate_fade": false, "shed_fade": false, "t": _clock}
	p.update(1.0 if dt == 0.0 or k < 0.05 else dt, st)
	var a: Vector3 = Vector3(2.0, 2.2, -4.6).lerp(Vector3(2.0, 2.0, -5.4), _ez(k))
	cam.fov = 44.0
	cam.look_at_from_position(a, Vector3(0.9, 1.45, -9.8))


func _lane_yaw(a: Vector2, b: Vector2) -> float:
	var d: Vector3 = Chapter3Place.at(b.x, b.y) - Chapter3Place.at(a.x, a.y)
	return atan2(d.x, d.z)


func _put3(o: Node3D, p: Vector2, yaw: float) -> void:
	o.position = Chapter3Place.at(p.x, p.y, Chapter3Place.porch_lift(p.x, p.y))
	o.rotation = Vector3(0, yaw, 0)


func _put_ball(b: Node3D, p: Vector2, spin: float) -> void:
	var sc: float = float(GiftModels.GIFT_SCALE["ball"])
	var c: Vector3 = Vector3(0, 0.2 * sc, 0)
	var q: Quaternion = Quaternion(Vector3.UP.cross(Chapter3Place.at(1, 0)).normalized(), spin)
	b.scale = Vector3.ONE * sc
	b.quaternion = q
	b.position = Chapter3Place.at(p.x, p.y, Chapter3Place.porch_lift(p.x, p.y)) + c - q * c


func _yard() -> Vector2:
	return Vector2(float(Chapter3.BALL_SPOT["s"]) + 0.8, Chapter3.BALL_SPOT["t"])


## 콩이가 새 축구공을 코로 밀어 주고, 민재가 털썩 앉아 맞는다
func _draw_kongi(s: Dictionary, k: float, dt: float) -> void:
	(s["elf"] as Node3D).visible = false
	var p: Chapter3Place = s["place"]
	p.set_door(1.0)
	p.set_gate(0.0)
	p.update(_clock)
	var c: Vector2 = _yard()
	var M: Vector2 = c + Vector2(1.25, 0)
	var push: float = _ez((k - 0.08) / 0.3)
	var ball: Vector2 = (c + Vector2(-0.75, 0)).lerp(c + Vector2(0.45, 0), push)
	_put_ball(s["ball"], ball, (ball.x - c.x) / 0.25)
	var dog: DogView = s["kongi"]
	var bend: float = sin(clampf((k - 0.04) / 0.2, 0.0, 1.0) * PI)
	_put3(dog, (c + Vector2(-1.6, 0)).lerp(c + Vector2(-0.7, 0), push), _lane_yaw(c, M))
	dog.play("Walk" if push > 0.0 and push < 1.0 else "Idle", {"speed": 1.2})
	dog.wag(1.0)
	dog.nose(0.0)
	dog.head(0.9 * bend - 0.45 * _ez((k - 0.4) / 0.15), 0.35 * sin(_clock * 2.2) * _ez((k - 0.5) / 0.1))
	dog.update(dt)
	var mj: PersonView = s["minjae"]
	_put3(mj, M, _lane_yaw(M, c))
	mj.pose(_ps({"crouch": 0.9 if k > 0.16 else 0.0, "look": 0.4, "armR": "reach" if k > 0.36 else "down"}), _clock)
	cam.fov = 48.0
	cam.look_at_from_position(Chapter3Place.at(c.x - 0.6, c.y - lerpf(5.4, 4.6, _ez(k)), 1.5), Chapter3Place.at(c.x + 0.2, c.y, 1.2))


## 환한 트리 앞: 지우·유나·할머니·민재가 나란히, 할머니 쪽으로 한 걸음씩 붙어 선다
func _draw_tree(s: Dictionary, k: float, _dt: float) -> void:
	var p: Chapter4Place = s["place"]
	var l: Dictionary = TreePhoto.PHOTO_LINE
	var close: float = 0.22 * _ez((k - 0.15) / 0.35)
	var walking: bool = k > 0.17 and k < 0.48
	var tri: Vector3 = p.tripod.position
	for i: int in 4:
		var v: PersonView = s["grandma"] if i == 3 else s["kids"][i]
		var t: float = l["grandma"] if i == 3 else lerpf(l["after"][i], l["grandma"], close)
		v.position = Chapter4Place.at(l["s"], t)
		v.rotation = Vector3(0, atan2(tri.x - v.position.x, tri.z - v.position.z), 0)
		v.pose(_ps({"walk": _clock if walking and i < 3 else 0.0}), _clock)
	var eye: Vector3 = p.lens()
	var mid: Vector3 = ((s["kids"][0] as Node3D).position + (s["kids"][2] as Node3D).position) / 2.0
	cam.fov = 62.0
	cam.look_at_from_position(eye.lerp(Vector3(mid.x, eye.y, mid.z), -0.12 + 0.17 * _ez(k)), p.tree.position.lerp(mid, 0.6) + Vector3(0, 3.5 - 0.7 * _ez(k), 0))


## 콩이가 대문 밖 요정의 장갑에 볼을 꾹 비비고, 민재에게 돌아와 안긴다
func _draw_glove(s: Dictionary, k: float, dt: float) -> void:
	var p: Chapter3Place = s["place"]
	p.set_door(1.0)
	p.set_gate(0.0)
	p.update(_clock)
	var al: Dictionary = GameData.get_value("data_chapter3", "ALLEY")
	var g: Vector2 = Vector2(float(al["s1"]) - 0.35, float(al["t"]) - 2.0)
	var by_elf: Vector2 = g + Vector2(0.1, 1.08)
	var gap: Vector2 = Vector2(float(al["s1"]) + 0.95, al["t"])
	var home: Vector2 = _yard() + Vector2(0.1, 0)
	var M: Vector2 = _yard() + Vector2(1.25, 0)
	var rub: float = sin(clampf((k - 0.3) / 0.2, 0.0, 1.0) * PI)
	var e: LittleElfView = s["elf"]
	e.visible = true
	_put3(e, g, _lane_yaw(g, by_elf))
	e.act("Interact" if k > 0.5 and k < 0.58 else "")
	e.look(0.35)
	e.animate(_clock, false, {"carry": "light" if k < 0.5 else "none", "act": 0.0, "tired": false, "span": 0.3})
	var dog: DogView = s["kongi"]
	var pos: Vector2
	var yaw: float
	var moving: bool = false
	var go: float = _ez(k / 0.3)
	var back: float = _ez((k - 0.58) / 0.24)
	if back > 0.0:
		pos = by_elf.lerp(gap, back * 2.0) if back < 0.5 else gap.lerp(home, back * 2.0 - 1.0)
		yaw = _lane_yaw(by_elf, gap) if back < 0.5 else _lane_yaw(gap, home)
		moving = back < 1.0
	else:
		var from: Vector2 = gap + Vector2(2.2, 0.4)
		pos = from.lerp(gap, go * 2.0) if go < 0.5 else gap.lerp(by_elf, go * 2.0 - 1.0)
		yaw = _lane_yaw(from, gap) if go < 0.5 else _lane_yaw(gap, by_elf)
		moving = go < 1.0
		if not moving:
			yaw = _lane_yaw(by_elf, g) + 0.22 * rub
	_put3(dog, pos, yaw)
	dog.play("Gallop" if moving else "Idle", {"speed": 1.1})
	dog.wag(1.0)
	dog.nose(0.0)
	dog.head(0.3 * rub - (0.4 if back >= 1.0 else 0.0), 0.9 * rub)
	dog.update(dt)
	_put_ball(s["ball"], M + Vector2(0.2, 0.9), 0.4)
	var mj: PersonView = s["minjae"]
	_put3(mj, M, _lane_yaw(M, home))
	mj.pose(_ps({"crouch": 0.9, "armR": "reach" if back >= 0.9 else "down", "look": 0.4}), _clock)
	if k < 0.66:
		cam.fov = 40.0
		cam.look_at_from_position(Chapter3Place.at(g.x - 2.6, g.y + 1.9, 1.4), Chapter3Place.at(g.x + 0.1, g.y + 0.6, 0.95))
	else:
		var z: float = _ez((k - 0.66) / 0.34)
		cam.fov = 48.0
		cam.look_at_from_position(Chapter3Place.at(M.x - 1.0, M.y - lerpf(5.4, 4.4, z), 1.5), Chapter3Place.at(M.x - 0.4, M.y, 1.3))
