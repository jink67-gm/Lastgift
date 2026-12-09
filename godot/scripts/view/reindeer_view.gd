# 루돌프(순록, 웹판 src/scene/reindeer.ts createReindeer): Quaternius Stag(CC0). 뿔은 머리 뼈에 붙어 있다.
# 모델의 까만 코가 검정에서 붉게 숨 쉬듯 빛난다. 목(Neck2)에 빨간 목 띠·방울(harness)과 금빛 빛의 띠(magicRing)를 단다.
# 두 마리를 함께 걷게 하는 무리(createHerd)·빛 끈(createMagicHarness)은 장면 쪽(3단계)에서 옮긴다. 판정과 무관.
class_name ReindeerView
extends CharacterView

## 머리 꼭대기 약 2.85 m, 뿔 끝 약 3.8 m: 썰매(×1.8)를 끌기에 어울리는 크기(산타보다 크다)
const SCALE: float = 0.68
## Walk 동작 1배일 때 발굽이 뒤로 가는 빠르기(m/s): 몸이 이 빠르기로 가야 발이 안 미끄러진다
const WALK_MPS: float = 1.0
const RING_R: float = 0.36
const SPARKS: int = 6

var collar: Node3D
var bell: MeshInstance3D
var glow_ring: Node3D
var nose_mat: StandardMaterial3D
var nose_glow: MeshInstance3D

var _current: StringName = &""
var _ring_soft: MeshInstance3D
var _ring_sparks: Array[MeshInstance3D] = []
var _ring_t: float = 0.0
var _pulse: float = 0.0
var _glow_r: float = 0.0
var _glow_k: float = 1.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	setup_view()
	own_materials(0.0, 0.9)
	for mi: MeshInstance3D in meshes():
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_ring_t = randf() * 10.0
	_pulse = randf() * 3.0
	_build_collar()
	rig.transform = Transform3D(Basis.from_scale(Vector3.ONE * SCALE)) * rig.transform
	play("Idle")
	step_animation(0.3)
	rig.position.y -= skinned_bounds(self).position.y
	# 목 띠: 목 가운데 뼈(Neck2, 아래쪽 Neck1은 가슴에 묻힌다). 뼈 크기와 상관없이 세계 크기가 같도록 나눈다
	var neck: int = skeleton.find_bone("Neck2")
	if neck < 0:
		neck = skeleton.find_bone("Neck1")
	var holder: Node3D = Node3D.new()
	holder.name = "NeckRig"
	holder.add_child(collar)
	holder.add_child(glow_ring)
	if neck >= 0:
		attachment(neck).add_child(holder)
		var ws: float = (Mittens.rel(skeleton, self) * skeleton.get_bone_global_pose(neck)).basis.x.length()
		holder.scale = Vector3.ONE / maxf(1e-6, ws)
	else:
		holder.position = Vector3(0, 1.3, 0.55)
		add_child(holder)
	_glowing_nose()
	add_shadow(0.5, 0.22, 20)
	shadow.scale = Vector3(0.7, 1.0, 1.6)


static func _std(color: String, metallic: float = 0.0, roughness: float = 1.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.metallic = metallic
	m.roughness = roughness
	return m


## 더하기 섞기 빛 재질(웹판 MeshBasicMaterial + AdditiveBlending)
static func _additive(color: String, opacity: float) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.no_depth_test = false
	m.albedo_color = Color(Color(color), opacity)
	return m


## 웹판 TorusGeometry(radius, tube): 고리는 뼈의 XZ 면(웹판은 XY 고리를 x축으로 90° 눕힌다)
static func _torus(radius: float, tube: float, rings: int, mat: Material) -> MeshInstance3D:
	var t: TorusMesh = TorusMesh.new()
	t.inner_radius = radius - tube
	t.outer_radius = radius + tube
	t.rings = rings
	t.ring_segments = 8
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = t
	mi.material_override = mat
	return mi


func _build_collar() -> void:
	collar = Node3D.new()
	collar.name = "Collar"
	collar.add_child(_torus(0.2, 0.045, 20, _std("#c0392b", 0.0, 0.6)))
	bell = MeshInstance3D.new()
	var s: SphereMesh = SphereMesh.new()
	s.radius = 0.06
	s.height = 0.12
	bell.mesh = s
	bell.material_override = _std("#e2b83a", 0.7, 0.3)
	bell.position = Vector3(0, 0, 0.36)  # 빛의 띠 앞쪽(빛 끈이 나오는 자리)
	collar.add_child(bell)
	collar.visible = false
	# 빛의 띠: 밝은 금빛 심 + 넓게 번지는 겉빛 + 띠를 따라 도는 반짝이
	glow_ring = Node3D.new()
	glow_ring.name = "GlowRing"
	var core: MeshInstance3D = _torus(RING_R, 0.028, 40, _additive("#fff1bd", 0.95))
	_ring_soft = _torus(RING_R, 0.085, 40, _additive("#ffc94a", 0.3))
	for mi: MeshInstance3D in [core, _ring_soft]:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.extra_cull_margin = 4.0
		glow_ring.add_child(mi)
	for k: int in SPARKS:
		var sp: MeshInstance3D = glow_quad(Color("#ffe48a"), 1.0)
		glow_ring.add_child(sp)
		_ring_sparks.append(sp)
	glow_ring.visible = false


## 모델의 까만 코끝(몸에서 가장 앞쪽 꼭짓점 둘레, 0.16 안)의 삼각형만 따로 떼어 「검은 바탕 + 붉은 빛」 재질을 준다
func _glowing_nose() -> void:
	var head: int = skeleton.find_bone("Head")
	if head < 0:
		return
	var saved: Array[Transform3D] = []
	for b: int in skeleton.get_bone_count():
		saved.append(skeleton.get_bone_pose(b))
	skeleton.reset_bone_poses()  # 웹판 skeleton.pose(): 쉬는 자세(묶을 때 자세)
	var to_root: Transform3D = Mittens.rel(skeleton, self)
	var dark: MeshInstance3D = null
	var dark_s: int = -1
	var tip: Vector3 = Vector3(0, 0, -INF)
	var cache: Dictionary = {}
	for mi: MeshInstance3D in meshes():
		if mi.skin == null or mi.name.to_lower().contains("horn"):
			continue
		for s: int in mi.mesh.get_surface_count():
			var pos: PackedVector3Array = Mittens.skin_positions(skeleton, mi, s, to_root)
			cache[[mi, s]] = pos
			for v: Vector3 in pos:
				if v.z > tip.z:
					tip = v
					dark = mi
					dark_s = s
	if dark != null:
		var pos: PackedVector3Array = cache[[dark, dark_s]]
		var in_tip: PackedByteArray = PackedByteArray()
		in_tip.resize(pos.size())
		var lo: Vector3 = Vector3(INF, INF, INF)
		var hi: Vector3 = Vector3(-INF, -INF, -INF)
		for i: int in pos.size():
			in_tip[i] = 1 if pos[i].distance_to(tip) < 0.16 else 0
			if in_tip[i] == 1:
				lo = lo.min(pos[i])
				hi = hi.max(pos[i])
		nose_mat = StandardMaterial3D.new()
		nose_mat.albedo_color = Color("#0a0303")
		nose_mat.emission_enabled = true
		nose_mat.emission = Color("#ff1a0a")
		nose_mat.emission_energy_multiplier = 0.3
		nose_mat.roughness = 0.3
		nose_mat.metallic = 0.0
		if not _split_nose(dark, dark_s, in_tip):
			nose_mat = null
		# 코끝 앞 빛 번짐(머리 뼈에 붙어 따라간다)
		var size: Vector3 = hi - lo
		_glow_r = clampf(maxf(size.x, size.y) * 0.5, 0.04, 0.08)
		nose_glow = glow_quad(Color("#ff3018"), 0.0)
		nose_glow.name = "NoseGlow"
		var c: Vector3 = (lo + hi) * 0.5
		c.z = tip.z + _glow_r * 0.2
		var head_x: Transform3D = to_root * skeleton.get_bone_global_pose(head)
		nose_glow.position = head_x.affine_inverse() * c
		_glow_k = 1.0 / maxf(1e-6, head_x.basis.x.length())
		attachment(head).add_child(nose_glow)
	for b: int in skeleton.get_bone_count():
		skeleton.set_bone_pose(b, saved[b])
	anim.advance(0.01)


## 한 면의 삼각형을 「코 아닌 것」·「코」 두 면으로 나눈 이 루돌프만의 형상으로 바꾼다(두 마리가 원본을 함께 쓰므로)
func _split_nose(mi: MeshInstance3D, surf: int, in_tip: PackedByteArray) -> bool:
	var src: ArrayMesh = mi.mesh as ArrayMesh
	var arr: Array = src.surface_get_arrays(surf)
	var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
	if idx.is_empty():
		idx.resize((arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).size())
		for i: int in idx.size():
			idx[i] = i
	var rest: PackedInt32Array = PackedInt32Array()
	var nose_tri: PackedInt32Array = PackedInt32Array()
	for i: int in range(0, idx.size(), 3):
		var all_in: bool = in_tip[idx[i]] == 1 and in_tip[idx[i + 1]] == 1 and in_tip[idx[i + 2]] == 1
		(nose_tri if all_in else rest).append_array([idx[i], idx[i + 1], idx[i + 2]])
	if nose_tri.is_empty():
		return false
	var out: ArrayMesh = ArrayMesh.new()
	var flags: int = src.surface_get_format(surf) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
	var nose_surface: int = -1
	for s: int in src.get_surface_count():
		var a: Array = src.surface_get_arrays(s)
		var f: int = src.surface_get_format(s) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
		if s == surf:
			a[Mesh.ARRAY_INDEX] = rest
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, f)
		out.surface_set_material(s, src.surface_get_material(s))
		out.surface_set_name(s, src.surface_get_name(s))
	arr[Mesh.ARRAY_INDEX] = nose_tri
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, flags)
	nose_surface = out.get_surface_count() - 1
	out.surface_set_name(nose_surface, "RudolphNose")
	# 이 인스턴스가 이미 덮어 둔 재질(own_materials)을 그대로 옮긴다
	var overrides: Array[Material] = []
	for s: int in src.get_surface_count():
		overrides.append(mi.get_surface_override_material(s))
	mi.mesh = out
	for s: int in overrides.size():
		mi.set_surface_override_material(s, overrides[s])
	mi.set_surface_override_material(nose_surface, nose_mat)
	return true


## 동작 이름(Idle·Idle_2·Eating·Walk·Gallop …). 없으면 false
func play(clip: String, o: Dictionary = {}) -> bool:
	var c: StringName = StringName(clip)
	if not anim.has_animation(c):
		return false
	anim.speed_scale = float(o.get("speed", 1.0))
	if c == _current:
		return true
	anim.play(c, 0.0 if _current == &"" else float(o.get("fade", 0.35)))
	_current = c
	return true


## 고삐 띠(목)·방울 보이기
func harness(on: bool) -> void:
	collar.visible = on


## 마법 목걸이(금빛 고리) 보이기
func magic_ring(on: bool) -> void:
	glow_ring.visible = on


## 고삐가 닿는 목 앞쪽(세계 좌표)
func collar_world() -> Vector3:
	return node_xform(bell).origin


func _ring_tick(dt: float) -> void:
	if not glow_ring.visible:
		return
	_ring_t += dt
	glow_set(_ring_soft, 0.24 + 0.12 * sin(_ring_t * 4.1))
	for k: int in _ring_sparks.size():
		var sp: MeshInstance3D = _ring_sparks[k]
		var a: float = _ring_t * 1.6 + (float(k) / _ring_sparks.size()) * TAU
		sp.position = Vector3(cos(a) * RING_R, 0.02 * sin(a * 3.0), sin(a) * RING_R)
		var f: float = 0.5 + 0.5 * sin(_ring_t * 5.0 + k * 1.7)
		sp.scale = Vector3.ONE * (0.07 + 0.08 * f)
		glow_set(sp, 0.5 + 0.45 * f)


func update(dt: float) -> void:
	step_animation(dt)
	_ring_tick(dt)
	# 코빛: 검정 → 붉은 빛으로 천천히 밝아졌다(조금 머문다) 어두워진다
	_pulse += dt
	var w: float = 0.5 + 0.5 * sin(_pulse * 2.2)
	var k: float = w * w * (3.0 - 2.0 * w)
	if nose_mat != null:
		nose_mat.emission_energy_multiplier = 0.03 + 2.4 * k
	if nose_glow != null:
		glow_set(nose_glow, 0.75 * k)
		nose_glow.scale = Vector3.ONE * (_glow_r * (4.0 + 5.0 * k) * _glow_k)


## 풀 뜯기와 둘러보기를 번갈아(5초마다, 마리마다 박자가 다르다). id: "a"·"b"
static func graze_clip(t: float, id: String) -> String:
	var k: int = int(floor((t + (2.0 if id == "a" else 4.5)) / 5.0)) % 3
	return "Idle" if k == 1 else "Eating"
