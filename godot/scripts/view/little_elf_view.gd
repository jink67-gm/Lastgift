# 꼬마 요정(웹판 src/scene/littleElf.ts). 사용자가 준 에셋 little-elf.glb: 뼈 17개, 동작 Idle·Walk·Carry·CarryWalk·Throw·Catch.
#   - 팀 옷(모자·목도리 = TeamCloth 재질)을 네 요정 색으로 칠하고 모자에 무늬(줄·물방울·별·체크)를 입힌다.
#     원본에 UV가 없어서 머리 축을 중심으로 원통 UV를 만들어 붙인다(같은 형상은 한 번만).
#   - 모델에 없는 연출 동작(손 흔들기·손잡이 돌리기·넘어지기 등)과 고개 숙이기·손 뻗기·지친 손 털기는 뼈를 돌려 만든다.
#   - 원점은 발바닥 중심, 앞은 +z. 모자 끝까지 키 ELF_TOTAL_HEIGHT.
class_name LittleElfView
extends CharacterView

## 모자 끝까지 키(m)
const ELF_TOTAL_HEIGHT: float = 1.42
## 걸음: 모델의 Walk는 보폭이 작아 다리 흔들기를 키우고 실제 이동 속도에 맞춰 동작을 빠르게 한다.
## natural = 흔들기를 키운 뒤 동작 속도 1일 때 땅을 밀고 나가는 속도(m/s, 키 1.42 m 기준)
const GAIT: Dictionary = {
	"walk": {"natural": 0.61 * 2.2, "thigh": 2.2, "shin": 1.7, "arm": 1.4},
	"carryWalk": {"natural": 0.69, "thigh": 1.8, "shin": 1.5, "arm": 1.0},
	"maxRate": 4.5,
}
## 한 걸음 주기(두 걸음)에 나아가는 거리 = 엉덩이 높이 × STRIDE
const STRIDE: float = 2.4
## 가벼운 선물을 들 때 위팔을 내리는 각(라디안)
const CARRY_LOWER: float = 0.45
## 들고 있는 물건 자리를 두 손 가운데에서 앞으로(m, 요정 크기 1 기준)
const CARRY_AHEAD: float = 0.07
const PROCS: Array[String] = [
	"Wave", "Interact", "HitRecieve", "Death", "GetUp", "Sling", "Climb", "ClimbOut", "Push", "Unlock", "Dig",
	"ShovelReady", "HandDig", "ShakePole", "Cast", "Scoop", "Pack", "WindUp", "Pitch",
]
## 열쇠 자세로 만드는 동작(화면이 몸 위치·높이를 같은 박자로 옮긴다)
const KEYED: Array[String] = ["Climb", "ClimbOut", "Push", "Unlock", "Dig", "ShovelReady", "HandDig", "ShakePole", "Cast", "Scoop", "Pack", "WindUp", "Pitch"]
## 자루 메기 걸리는 시간(초)
const SLING_SEC: float = 1.2
## 등에 멘 자루: 자루 목을 오른쪽 어깨에 걸치고 몸통은 등 뒤로(요정 크기 1 기준, 요정 오른쪽 = -x)
const PACK: Dictionary = {"shoulder": Vector3(-0.13, 0.2, -0.02), "dir": Vector3(-0.12, 0.72, 0.62), "neck": 0.8, "scale": 0.6}
## 일어나기 걸리는 시간(초)
const GETUP_SEC: float = 4.8
## 일어나기에서 자리에 맞춰 굽히는 팔다리: [위 마디, 아래 마디, 끝]
const LIMBS: Array = [["thl", "shl", "fol"], ["thr", "shr", "for"], ["ul", "fl", "gl"], ["ur", "fr", "gr"]]
const CLIP_OF_GAIT: Dictionary = {"idle": &"Idle", "walk": &"Walk", "carry": &"Carry", "carryWalk": &"CarryWalk"}

## 팀 모습(웹판 ELF_LOOKS[slot]: hat·pattern·accent)
@export_range(0, 3) var slot: int = 0

var B: Dictionary = {}
var base_y: float = 0.0
## 서 있을 때 엉덩이 자리(뿌리 기준, 모델 원점 → 엉덩이)
var hip_v: Vector3 = Vector3.ZERO
var hip_h: float = 0.0

var _rest_q: Dictionary = {}
var _speed: float = 0.0
var _walk_w: float = 0.0
var _gait_ph: float = 0.0
var _shown_yaw: float = NAN
var _last_pos: Vector3 = Vector3(NAN, 0, 0)
## 일어나기: 다리 길이·서 있을 때 각도(옆에서 본 z-y 평면, 발을 땅에 고정해 푸는 데 쓴다)
var _leg: Dictionary = {}
var _crouch_w: float = 0.0
var _pack: Node3D = null
var _pack_tie: Node3D = null
var _pack_t: float = INF
var _pack_from: Vector3 = Vector3.ZERO
var _pack_from_q: Quaternion = Quaternion.IDENTITY
var _pack_from_s: float = 1.0
var _gait: String = "idle"
var _clip_override: StringName = &""
var _override_once: bool = false
var _proc: String = ""
var _proc_w: float = 0.0
var _proc_fade: float = 0.25
var _proc_t: float = 0.0
var _proc_once: bool = false
## 화면이 진행(at)을 정해 주는 동작: 되풀이하지 않는다
var _proc_at: bool = false
var _proc_speed: float = 1.0
var _last_proc: String = ""
var _look_down: float = 0.0
var _last: float = -1.0
var _reach_w: float = 0.0
var _carry_w: float = 0.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	setup_view()
	rig.rotation_order = EULER_ORDER_XYZ  # 웹판 Object3D.rotation(XYZ)과 같은 순서
	own_materials(0.0, 0.85)
	_paint_team_cloth()
	B = {
		"hips": bone("Hips"), "thl": bone("Thigh.L"), "thr": bone("Thigh.R"), "shl": bone("Shin.L"), "shr": bone("Shin.R"),
		"spine": bone("Spine"), "head": bone("Head"), "ul": bone("UpperArm.L"), "ur": bone("UpperArm.R"),
		"fl": bone("Forearm.L"), "fr": bone("Forearm.R"), "gl": bone("Grip.L"), "gr": bone("Grip.R"),
		"fol": bone("Foot.L"), "for": bone("Foot.R"),
	}
	anim.play(&"Idle")
	anim.advance(0.3)
	# 다리·팔 흔들기를 키우는 기준(서 있을 때 뼈 방향)
	for k: String in ["thl", "thr", "shl", "shr", "ul", "ur"]:
		var b: int = B[k]
		if b >= 0:
			_rest_q[b] = skeleton.get_bone_pose_rotation(b)
	var touched: Array[int] = []
	for k: String in ["ul", "ur", "fl", "fr", "spine", "head", "thl", "thr", "shl", "shr", "fol", "for"]:
		touched.append(B[k])
	keep_clean(touched)
	# 키를 맞추고 발바닥을 원점에
	var box: AABB = skinned_bounds(self)
	var s: float = ELF_TOTAL_HEIGHT / box.size.y * rig.scale.x
	rig.scale = Vector3(s, s, s)
	box = skinned_bounds(self)
	rig.position.y -= box.position.y
	base_y = rig.position.y
	var hb: int = B["hips"]
	if hb >= 0:
		hip_v = to_local(bone_world(hb))
		hip_v.y -= base_y
	else:
		hip_v = Vector3(0, ELF_TOTAL_HEIGHT * 0.45, 0)
	hip_h = hip_v.y
	_measure_legs()
	add_shadow(0.3)


# ── 팀 옷 ──


func _look() -> Dictionary:
	var looks: Array = GameData.get_value("data_elves", "ELF_LOOKS")
	return looks[slot]


## 팀 옷 = 요정 색 + 모자 무늬, 나머지는 원본 색(정점 색) 그대로
func _paint_team_cloth() -> void:
	var look: Dictionary = _look()
	for mi: MeshInstance3D in meshes():
		var has_cloth: bool = false
		for i: int in mi.mesh.get_surface_count():
			var m: Material = mi.mesh.surface_get_material(i)
			if m != null and m.resource_name.begins_with("TeamCloth"):
				has_cloth = true
		if not has_cloth:
			continue
		var overrides: Array[Material] = []
		for i: int in mi.mesh.get_surface_count():
			overrides.append(mi.get_surface_override_material(i))
		mi.mesh = cloth_uv_mesh(mi.mesh)
		for i: int in mi.mesh.get_surface_count():
			var own: Material = overrides[i]
			if own is BaseMaterial3D and own.resource_name.begins_with("TeamCloth"):
				var mat: BaseMaterial3D = own as BaseMaterial3D
				mat.albedo_texture = hat_texture(look["hat"], look["pattern"], look["accent"])
				mat.albedo_color = Color.WHITE
				mat.uv1_scale = Vector3(2, 1.5, 1)
				mat.texture_repeat = true
			mi.set_surface_override_material(i, own)


## 팀 옷 면에 원통 UV(머리 축 기준, 형상 전체 경계 상자로)를 붙인 형상. 같은 형상은 한 번만 만든다
static func cloth_uv_mesh(src: Mesh) -> Mesh:
	# 원본 형상의 메타에 둔다(정적 변수에 두면 끝날 때 자원이 남는다)
	if src.has_meta(&"cloth_uv_mesh"):
		return src.get_meta(&"cloth_uv_mesh")
	var bb: AABB = src.get_aabb()
	var cx: float = bb.position.x + bb.size.x / 2.0
	var cz: float = bb.position.z + bb.size.z / 2.0
	var h: float = bb.size.y if bb.size.y != 0.0 else 1.0
	var out: ArrayMesh = ArrayMesh.new()
	for s: int in src.get_surface_count():
		var arr: Array = src.surface_get_arrays(s)
		var mat: Material = src.surface_get_material(s)
		if mat != null and mat.resource_name.begins_with("TeamCloth") and arr[Mesh.ARRAY_TEX_UV] == null:
			var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			var uv: PackedVector2Array = PackedVector2Array()
			uv.resize(verts.size())
			for i: int in verts.size():
				var p: Vector3 = verts[i]
				uv[i] = Vector2(atan2(p.x - cx, p.z - cz) / TAU + 0.5, (p.y - bb.position.y) / h)
			arr[Mesh.ARRAY_TEX_UV] = uv
		var flags: int = (src as ArrayMesh).surface_get_format(s) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, flags)
		out.surface_set_material(s, mat)
		out.surface_set_name(s, (src as ArrayMesh).surface_get_name(s))
	src.set_meta(&"cloth_uv_mesh", out)
	return out


## 모자 무늬 텍스처(웹판 miniElf.ts hatTexture, 256 px 캔버스). three의 flipY에 맞춰 위아래를 뒤집어 둔다
static func hat_texture(base: String, pattern: String, accent: String) -> ImageTexture:
	var n: int = 256
	var img: Image = Image.create_empty(n, n, false, Image.FORMAT_RGBA8)
	img.fill(Color(base))
	var ac: Color = Color(accent)
	match pattern:
		"stripes":
			for y: int in range(0, n, 48):
				img.fill_rect(Rect2i(0, y, n, 18), ac)
		"dots":
			for y: int in range(16, n, 40):
				var x0: int = 20 if fmod(y / 40.0, 2.0) != 0.0 else 0
				for x: int in range(x0, n, 40):
					_fill_poly(img, _circle(Vector2(x, y), 9.0), ac)
		"stars":
			for y: int in range(24, n, 52):
				var x0: int = 30 if fmod(y / 52.0, 2.0) != 0.0 else 4
				for x: int in range(x0, n, 60):
					var pts: PackedVector2Array = PackedVector2Array()
					for i: int in 10:
						var a: float = PI / 5.0 * i - PI / 2.0
						var rr: float = 6.0 if i % 2 == 1 else 14.0
						pts.append(Vector2(x + cos(a) * rr, y + sin(a) * rr))
					_fill_poly(img, pts, ac)
		"checks":
			for y: int in range(0, n, 32):
				var x0: int = 32 if fmod(y / 32.0, 2.0) != 0.0 else 0
				for x: int in range(x0, n, 64):
					img.fill_rect(Rect2i(x, y, 32, 32), ac)
	img.flip_y()
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)


static func _circle(c: Vector2, r: float) -> PackedVector2Array:
	var pts: PackedVector2Array = PackedVector2Array()
	for i: int in 48:
		pts.append(c + Vector2(cos(TAU * i / 48.0), sin(TAU * i / 48.0)) * r)
	return pts


## 다각형 안(픽셀 가운데 기준)을 칠한다
static func _fill_poly(img: Image, pts: PackedVector2Array, col: Color) -> void:
	var lo: Vector2 = pts[0]
	var hi: Vector2 = pts[0]
	for p: Vector2 in pts:
		lo = lo.min(p)
		hi = hi.max(p)
	for y: int in range(maxi(0, floori(lo.y)), mini(img.get_height(), ceili(hi.y) + 1)):
		for x: int in range(maxi(0, floori(lo.x)), mini(img.get_width(), ceili(hi.x) + 1)):
			if Geometry2D.is_point_in_polygon(Vector2(x + 0.5, y + 0.5), pts):
				img.set_pixel(x, y, col)


# ── 동작 ──


func _cross_to(to: StringName, fade: float) -> void:
	if to == &"" or (to == anim.current_animation and anim.is_playing()):
		return
	anim.play(to, fade)


## 동작 고르기. name ""(웹판 null) = 연출을 멈추고 걷기·서 있기로. o: once·speed·fade·at
func act(clip: String, o: Dictionary = {}) -> bool:
	if clip == "":
		if _clip_override != &"":
			_cross_to(CLIP_OF_GAIT[_gait], o.get("fade", 0.25))
		_clip_override = &""
		_proc = ""
		_proc_fade = o.get("fade", 0.25)
		return true
	if clip in PROCS:
		if o.has("at"):
			_proc_t = float(o["at"]) * float(LittleElfPoses.KEYED_SEC.get(clip, 1.0))
		elif _proc != clip:
			_proc_t = 0.0
		_proc = clip
		_last_proc = clip
		_proc_fade = o.get("fade", 0.25)
		_proc_once = o.get("once", false)
		_proc_speed = o.get("speed", 1.0)
		_proc_at = o.has("at")
		return true
	if not anim.has_animation(clip):
		return false
	var next: StringName = StringName(clip)
	if next == _clip_override:
		return true
	anim.get_animation(next).loop_mode = Animation.LOOP_NONE if o.get("once", false) else Animation.LOOP_LINEAR
	_override_once = o.get("once", false)
	anim.play(next, o.get("fade", 0.2), o.get("speed", 1.0))
	_clip_override = next
	return true


func look(down: float) -> void:
	_look_down = clampf(down, 0.0, 1.0)


## 두 손(Grip) 자리(월드). 손 뼈가 없으면 빈 배열
func hands() -> Array[Vector3]:
	if B["gl"] < 0 or B["gr"] < 0:
		return []
	return [bone_world(B["gl"]), bone_world(B["gr"])]


## 들고 있는 물건 자리·방향(월드): {pos, quat}. 손 뼈가 없으면 빈 사전
func carry_frame() -> Dictionary:
	var h: Array[Vector3] = hands()
	if h.is_empty():
		return {}
	var l: Vector3 = h[0]
	var r: Vector3 = h[1]
	var pos: Vector3 = (l + r) * 0.5
	# 방향: 요정이 보는 쪽(두 손 높이 차이만큼 옆으로 기운다)
	var quat: Quaternion = global_basis.get_rotation_quaternion()
	var side: Vector3 = l - r
	var tilt: float = atan2(side.y, Vector2(side.x, side.z).length()) if side.length_squared() > 1e-8 else 0.0
	quat = quat * Quaternion(AX_Z, -tilt)
	# 팔이 짧은 모델: 물건 자리를 두 손 가운데에서 조금 앞으로
	var me: Vector3 = global_position
	var ahead: Vector3 = Vector3(pos.x - me.x, 0, pos.z - me.z)
	if ahead.length_squared() > 1e-6:
		var sc: float = global_basis.get_scale().y
		pos += ahead.normalized() * CARRY_AHEAD * (sc if sc != 0.0 else 1.0)
	return {"pos": pos, "quat": quat}


## 등에 멜 자루를 붙인다(null이면 떼어 돌려준다). o.sling = 땅에서 메는 동작부터
func backpack(obj: Node3D, o: Dictionary = {}) -> Node3D:
	if obj == null:
		var old: Node3D = _pack
		if old != null:
			if old.get_parent() != null:
				old.get_parent().remove_child(old)
			_pack = null
			_pack_tie = null
		return old
	# 지금 자리(월드)를 기억해 두고 요정에게 붙인다
	var gt: Transform3D = obj.global_transform if obj.is_inside_tree() else obj.transform
	_pack_from = to_local(gt.origin)
	_pack_from_q = global_basis.get_rotation_quaternion().inverse() * gt.basis.get_rotation_quaternion()
	var my_s: float = global_basis.get_scale().y
	_pack_from_s = gt.basis.get_scale().y / (my_s if my_s != 0.0 else 1.0)
	if obj.get_parent() != null:
		obj.get_parent().remove_child(obj)
	add_child(obj)
	_pack = obj
	_pack_tie = obj.find_child("sackTie", true, false) as Node3D
	_pack_t = 0.0 if o.get("sling", false) else INF
	if o.get("sling", false):
		_proc_t = 0.0
		_proc = "Sling"
		_last_proc = _proc
		_proc_fade = 0.3
		_proc_once = true
		_proc_speed = 1.0
	return obj


## 뼈를 서 있는 자세에서 X축으로 angle만큼(옆 벌림 side는 axis2 축) 돌린 자세로, 세기 w만큼 옮긴다
func _set_joint(b: int, angle: float, w: float, axis2: Vector3 = Vector3.ZERO, side: float = 0.0) -> void:
	if b < 0 or not _rest_q.has(b):
		return
	var now: Quaternion = skeleton.get_bone_pose_rotation(b)
	skeleton.set_bone_pose_rotation(b, _rest_q[b])
	_turn(b, AX_X, angle)
	if axis2 != Vector3.ZERO and side != 0.0:
		_turn(b, axis2, side)
	var target: Quaternion = skeleton.get_bone_pose_rotation(b)
	skeleton.set_bone_pose_rotation(b, now.slerp(target, minf(1.0, w)))


func _turn(b: int, axis: Vector3, angle: float) -> void:
	turn(b, axis, angle, 1e-5)


## 화면마다: time_sec 흐른 시간(초), moving 걷는 중, pose {carry: none|light|grip|heavy, act, tired, crouch}
func animate(time_sec: float, moving: bool, pose: Dictionary = {}) -> void:
	var dt: float = 0.0 if _last < 0.0 else minf(0.1, maxf(0.0, time_sec - _last))
	_last = time_sec
	var carry: String = pose.get("carry", "none")
	var holding: bool = carry != "none"
	var want: String = ("carryWalk" if moving else "carry") if holding else ("walk" if moving else "idle")
	if want != _gait:
		if _clip_override == &"":
			_cross_to(CLIP_OF_GAIT[want], 0.18)
		_gait = want
	# 실제로 땅 위를 움직인 빠르기(m/s, 부드럽게)
	var wp: Vector3 = global_position
	if dt > 0.0 and is_finite(_last_pos.x):
		var v: float = Vector2(wp.x - _last_pos.x, wp.z - _last_pos.z).length() / dt
		_speed += (minf(v, 8.0) - _speed) * (1.0 - exp(-dt * 10.0))
	_last_pos = wp
	var scale_y: float = global_basis.get_scale().y
	if scale_y == 0.0:
		scale_y = 1.0
	var g: Dictionary = GAIT["carryWalk"] if _gait == "carryWalk" else GAIT["walk"]
	# 막혀서 제자리걸음일 때는 천천히(속도 1)
	var rate: float = minf(GAIT["maxRate"], maxf(1.0, _speed / scale_y / float(g["natural"]))) if moving else 1.0
	var playing: StringName = StringName(anim.current_animation)
	anim.speed_scale = rate if playing == &"Walk" or playing == &"CarryWalk" else 1.0
	step_animation(dt)
	# 한 번만 하는 모델 동작(던지기·받기)은 끝나면 걷기·서 있기로 저절로 돌아간다
	if _clip_override != &"" and _override_once and (not anim.is_playing() or clip_done()):
		_cross_to(CLIP_OF_GAIT[_gait], 0.25)
		_clip_override = &""
	_gait_ph = fmod(_gait_ph + (_speed * dt) / maxf(0.05, hip_h * scale_y * STRIDE), 1.0)
	_walk_legs()
	_body_pose(dt, moving)
	_proc_pose(dt)
	_hold_and_extras(dt, time_sec, moving, pose, holding)
	_pack_pose(dt, time_sec, moving)


## 걸음: 사람 걸음 관절 각도 곡선으로 다리를 직접 움직이고 팔은 반대로 흔든다
func _walk_legs() -> void:
	if not (_walk_w > 0.01 and _clip_override == &"" and (_gait == "walk" or _gait == "carryWalk")):
		return
	var heavy: bool = _gait == "carryWalk"
	var amp: float = 0.65 if heavy else 1.0
	var legs: Array = [[B["thl"], B["shl"], _gait_ph], [B["thr"], B["shr"], fmod(_gait_ph + 0.5, 1.0)]]
	for leg: Array in legs:
		_set_joint(leg[0], -LittleElfPoses.hip_flex(leg[2]) * amp, _walk_w)
		_set_joint(leg[1], LittleElfPoses.knee_flex(leg[2]) * amp, _walk_w)
	if not heavy:
		# 팔: 반대쪽 다리와 함께 앞으로(왼팔 ↔ 오른다리)
		_set_joint(B["ul"], -LittleElfPoses.arm_swing(_gait_ph + 0.5), _walk_w, AX_Z, 0.12)
		_set_joint(B["ur"], -LittleElfPoses.arm_swing(_gait_ph), _walk_w, AX_Z, -0.12)


## 돌아설 때 몸이 빠르게 돌아서고, 걷기 세기에 따라 몸이 들썩이고 기울고 엉덩이가 흔들린다
func _body_pose(dt: float, moving: bool) -> void:
	_proc_w = minf(1.0, _proc_w + dt / (0.08 if _proc in KEYED else 0.3)) if _proc != "" else maxf(0.0, _proc_w - dt / maxf(0.05, _proc_fade))
	_proc_t += dt * _proc_speed
	rig.rotation.x = 0.0
	rig.rotation.z = 0.0
	rig.position = Vector3(0, base_y, 0)
	var e: Vector3 = global_basis.get_rotation_quaternion().get_euler(EULER_ORDER_YXZ)
	var root_yaw: float = e.y
	if not is_finite(_shown_yaw) or dt == 0.0 or absf(e.x) > 0.3 or absf(e.z) > 0.3:
		_shown_yaw = root_yaw
	var dy: float = root_yaw - _shown_yaw
	dy = atan2(sin(dy), cos(dy))
	_shown_yaw += dy * (1.0 - exp(-dt * 16.0))
	var lag: float = atan2(sin(_shown_yaw - root_yaw), cos(_shown_yaw - root_yaw))
	rig.rotation.y = lag if absf(lag) < 1.2 else 0.0
	var walking: bool = moving and _clip_override == &"" and (_gait == "walk" or _gait == "carryWalk")
	var scale0: float = global_basis.get_scale().y
	if scale0 == 0.0:
		scale0 = 1.0
	var target: float = minf(1.0, _speed / maxf(0.3, scale0 * 1.2)) if walking else 0.0
	_walk_w += (target - _walk_w) * (1.0 - exp(-dt * 10.0))
	if _walk_w > 0.01:
		var ph: float = _gait_ph * TAU
		var heavy: bool = _gait == "carryWalk"
		# 몸은 한 발로 디디고 선 순간(주기 30%·80%)에 가장 높고, 발을 내딛는 순간에 가장 낮다
		var bob: float = 0.5 + 0.5 * cos(4.0 * PI * (_gait_ph - 0.3))
		rig.position.y += (0.018 if heavy else 0.035) * bob * _walk_w - (0.01 if heavy else 0.02) * _walk_w
		rig.rotation.x = (0.03 if heavy else 0.1) * _walk_w
		rig.rotation.z = (0.03 if heavy else 0.06) * sin(ph) * _walk_w
		_turn(B["spine"], AX_Y, (0.04 if heavy else 0.14) * sin(ph) * _walk_w)
		_turn(B["head"], AX_Y, -0.1 * sin(ph) * _walk_w)
		_turn(B["head"], AX_X, -0.06 * _walk_w)


## 뼈로 더하는 연출 동작
func _proc_pose(_dt: float) -> void:
	var w: float = _proc_w * _proc_w * (3.0 - 2.0 * _proc_w)
	var kind: String = _proc if _proc != "" else _last_proc
	if w <= 0.002 or kind == "":
		return
	if kind == "Wave":
		# 오른팔을 옆으로 높이 들고 아래팔을 흔든다
		_turn(B["ur"], AX_Z, -2.5 * w)
		_turn(B["fr"], AX_Z, (-0.5 + sin(_proc_t * 9.0) * 0.45) * w)
	elif kind == "Interact":
		# 두 손을 앞으로 내밀어 손잡이를 돌리듯(빙글)
		var s: float = sin(_proc_t * 8.0)
		var c: float = cos(_proc_t * 8.0)
		_turn(B["ul"], AX_X, (-1.15 + s * 0.25) * w)
		_turn(B["ur"], AX_X, (-1.15 + c * 0.25) * w)
		_turn(B["fl"], AX_X, -0.5 * w)
		_turn(B["fr"], AX_X, -0.5 * w)
		_turn(B["spine"], AX_X, 0.12 * w)
	elif kind == "HitRecieve":
		# 깜짝: 몸을 뒤로 젖히고 두 팔을 살짝 든다(한 번)
		var k: float = sin(minf(1.0, _proc_t / 0.55) * PI) if _proc_once else 1.0
		_turn(B["spine"], AX_X, -0.45 * w * k)
		_turn(B["ul"], AX_Z, 0.6 * w * k)
		_turn(B["ur"], AX_Z, -0.6 * w * k)
		if _proc_once and _proc_t > 0.55:
			_proc = ""
	elif kind == "Sling":
		_sling_pose(w)
	elif kind == "GetUp":
		_getup_pose()
	elif kind in KEYED:
		var dur: float = LittleElfPoses.KEYED_SEC.get(kind, LittleElfPoses.DIG_SEC)
		var u: float = minf(1.0, _proc_t / dur) if _proc_once or _proc_at else LittleElfPoses.loop_u(kind, _proc_t / dur)
		var k: Dictionary = LittleElfPoses.shovel_ready() if kind == "ShovelReady" else LittleElfPoses.sample(LittleElfPoses.keys_of(kind), u)
		rig.rotation.x = k["lean"] * w
		rig.position.y = base_y + k["hy"] * hip_h * w
		_turn(B["thl"], AX_X, k["tl"] * w)
		_turn(B["thr"], AX_X, k["tr"] * w)
		_turn(B["shl"], AX_X, k["sl"] * w)
		_turn(B["shr"], AX_X, k["sr"] * w)
		_turn(B["spine"], AX_X, k["sp"] * w)
		_turn(B["spine"], AX_Y, k["spY"] * w)
		_turn(B["ul"], AX_X, k["al"] * w)
		_turn(B["ur"], AX_X, k["ar"] * w)
		_turn(B["ul"], AX_Z, k["az"] * w)
		_turn(B["ur"], AX_Z, -k["az"] * w)
		_turn(B["fl"], AX_X, k["fa"] * w)
		_turn(B["fr"], AX_X, k["fa"] * w)
		if _proc_once and u >= 1.0:
			_proc = ""
	elif kind == "Death":
		# 뒤로 털썩 넘어진다(일어날 때는 세기가 천천히 줄며 일어선다)
		var k: float = minf(1.0, _proc_t / 0.45) if _proc_once else 1.0
		rig.rotation.x = -1.45 * w * k
		rig.position.y = base_y + 0.12 * w * k
		_turn(B["ul"], AX_Z, 0.9 * w * k)
		_turn(B["ur"], AX_Z, -0.9 * w * k)


## 자루 메기: 허리 굽혀 두 손으로 자루 목을 잡고(0~0.35) → 머리 위로 들어(~0.7) → 어깨 너머 등으로 넘긴다(~1)
func _sling_pose(w: float) -> void:
	var u: float = minf(1.0, _proc_t / SLING_SEC)
	var bend: float = _sm(u, 0.0, 0.25) * (1.0 - _sm(u, 0.3, 0.55))
	var lift: float = _sm(u, 0.3, 0.62) * (1.0 - _sm(u, 0.72, 1.0))
	var hold: float = _sm(u, 0.72, 1.0)
	_turn(B["spine"], AX_X, (0.55 * bend - 0.12 * lift + 0.12 * hold) * w)
	var arm_x: float = -0.9 * bend - 2.5 * lift
	_turn(B["ul"], AX_X, arm_x * w)
	_turn(B["ur"], AX_X, arm_x * w)
	_turn(B["fl"], AX_X, -0.4 * lift * w)
	_turn(B["fr"], AX_X, -0.4 * lift * w)
	if _proc_once and u >= 1.0:
		_proc = ""


static func _sm(u: float, a: float, b: float) -> float:
	var x: float = clampf((u - a) / (b - a), 0.0, 1.0)
	return x * x * (3.0 - 2.0 * x)


## 팔다리 뼈 길이와 서 있을 때 발 방향을 잰다
func _measure_legs() -> void:
	for l: Array in LIMBS:
		if B[l[0]] < 0 or B[l[1]] < 0 or B[l[2]] < 0:
			_leg.clear()
			return
		_leg[l[0]] = [_at(B[l[0]]).distance_to(_at(B[l[1]])), _at(B[l[1]]).distance_to(_at(B[l[2]]))]
	for f: String in ["fol", "for"]:
		_leg[f] = _facing(B[f])


## 뼈 자리·방향(인물 노드 기준)
func _at(b: int) -> Vector3:
	return to_local(bone_world(b))


func _facing(b: int) -> Quaternion:
	return global_basis.get_rotation_quaternion().inverse() * (skeleton.global_basis * skeleton.get_bone_global_pose(b).basis).get_rotation_quaternion()


## 뼈를 인물 노드 기준 회전 q만큼 더 돌린다(k: 세기)
func _swing(b: int, q: Quaternion, k: float = 1.0) -> void:
	var angle: float = q.get_angle()
	if angle > PI:
		angle -= TAU
	if absf(angle) < 1e-4:
		return
	_turn(b, rig.basis.get_rotation_quaternion().inverse() * q.get_axis(), angle * k)


## 두 마디(root → mid → tip)를 target에 닿게 굽힌다. pole: 굽는 쪽(무릎·팔꿈치가 나갈 방향), k: 세기
func _reach_to(l: Array, target: Vector3, pole: Vector3, k: float = 1.0) -> void:
	if k < 0.005:
		return
	var root: Vector3 = _at(B[l[0]])
	var l1: float = _leg[l[0]][0]
	var l2: float = _leg[l[0]][1]
	var d: Vector3 = target - root
	var dist: float = clampf(d.length(), absf(l1 - l2) + 1e-3, (l1 + l2) * 0.998)
	var dir: Vector3 = d.normalized()
	var along: float = (l1 * l1 + dist * dist - l2 * l2) / (2.0 * dist)
	var out: Vector3 = (pole - dir * pole.dot(dir)).normalized()
	var mid: Vector3 = root + dir * along + out * sqrt(maxf(0.0, l1 * l1 - along * along))
	_swing(B[l[0]], Quaternion((_at(B[l[1]]) - root).normalized(), (mid - root).normalized()), k)
	var elbow: Vector3 = _at(B[l[1]])
	var goal: Vector3 = root + dir * dist
	_swing(B[l[1]], Quaternion((_at(B[l[2]]) - elbow).normalized(), (goal - elbow).normalized()), k)


## 일어나기: 모로 굴러 옆으로 손을 짚고 → 윗몸을 밀어 올려 앉고 → 짚은 손에 기대 허리를 돌리며 한쪽 무릎을 꿇고 → 일어선다.
## 열쇠 자세(LittleElfPoses.GETUP_ROWS)에는 엉덩이·두 발·두 손의 자리만 있고, 무릎과 팔꿈치는 거기에 맞춘다
func _getup_pose() -> void:
	var u: float = minf(1.0, _proc_t / GETUP_SEC)
	var k: Dictionary = LittleElfPoses.getup(u)
	var m: float = -1.0 if slot % 2 == 1 else 1.0  # 홀수 요정은 오른쪽으로 짚는다
	var body: Basis = Basis(AX_Z, -k["tilt"] * m) * Basis(AX_X, k["pitch"]) * Basis(AX_Y, k["roll"] * m)
	rig.rotation = body.get_euler(EULER_ORDER_XYZ)
	# 엉덩이가 정한 자리에 오도록 모델 원점을 옮긴다
	rig.position = _spot(k, "h", m) - body * hip_v
	_turn(B["spine"], AX_X, k["spine"])
	_turn(B["spine"], AX_Y, k["twist"] * m)
	_turn(B["head"], AX_X, k["head"])
	_turn(B["head"], AX_Y, k["headY"] * m)
	if not _leg.is_empty():
		var front: Vector3 = body.z
		for n: Array in [["n", "l" if m > 0.0 else "r", 1.0], ["f", "r" if m > 0.0 else "l", -1.0]]:
			var s: String = n[1]
			_reach_to(["th" + s, "sh" + s, "fo" + s] if s == "l" else ["thr", "shr", "for"], _spot(k, n[0], m), front + Vector3.UP * 0.35)
			# 발바닥: 몸이 돌아간 쪽을 조금 따라간다
			var foot: int = B["fol" if s == "l" else "for"]
			var want: Quaternion = Quaternion(AX_Y, k["roll"] * m * 0.5) * Quaternion(AX_X, k[n[0] + "p"]) * (_leg["fol" if s == "l" else "for"] as Quaternion)
			_swing(foot, want * _facing(foot).inverse())
			# 손: 팔꿈치는 바깥 뒤로
			var h: String = "a" if n[0] == "n" else "b"
			_reach_to(["u" + s, "f" + s, "g" + s], _spot(k, h, m), body * Vector3(0.7 * m * float(n[2]), 0.0, -1.0), k[h + "w"])
	if _proc_once and u >= 1.0:
		_proc = ""
		_proc_w = 0.0


## 열쇠 자세의 자리(엉덩이 높이 배수)를 인물 노드 기준으로
func _spot(k: Dictionary, what: String, m: float) -> Vector3:
	return Vector3(float(k[what + "x"]) * m, float(k[what + "y"]), k[what + "z"]) * hip_h + Vector3(0, base_y, 0)


## 가벼운 선물 들기·집기·지쳐 손 털기·앉기·고개 숙이기
func _hold_and_extras(dt: float, time_sec: float, moving: bool, pose: Dictionary, holding: bool) -> void:
	# 가벼운 선물: 모델의 Carry는 가슴 높이로 들어 큰 머리 앞을 가린다 → 팔을 배 높이로 내린다(아래팔은 수평 유지)
	var light: float = 1.0 if pose.get("carry", "none") == "light" else 0.0
	_carry_w += (light - _carry_w) * (1.0 - exp(-dt * 12.0))
	if _carry_w > 0.01:
		var lower: float = (CARRY_LOWER + (0.3 if moving else 0.0)) * _carry_w
		_turn(B["ul"], AX_X, lower)
		_turn(B["ur"], AX_X, lower)
		var keep: float = 0.5 if moving else 1.05
		_turn(B["fl"], AX_X, -lower * keep)
		_turn(B["fr"], AX_X, -lower * keep)
	# 집기·놓기: 아래 앞으로 손을 뻗는다
	_reach_w += (sin(PI * float(pose.get("act", 0.0))) - _reach_w) * (1.0 - exp(-dt * 20.0))
	if _reach_w > 0.01 and not holding:
		_turn(B["ul"], AX_X, -0.8 * _reach_w)
		_turn(B["ur"], AX_X, -0.8 * _reach_w)
		_turn(B["spine"], AX_X, 0.18 * _reach_w)
	# 지쳐서 손을 턴다
	if pose.get("tired", false):
		var sh: float = sin(time_sec * 34.0) * 0.16
		_turn(B["ul"], AX_Z, sh)
		_turn(B["ur"], AX_Z, -sh)
	# 앉기(숨기): 엉덩이를 낮추고 무릎을 굽혀 앞으로 숙인다(걸으면 쪼그려 걷기)
	_crouch_w += ((1.0 if pose.get("crouch", false) else 0.0) - _crouch_w) * (1.0 - exp(-dt * 14.0))
	if _crouch_w > 0.01:
		var c: float = _crouch_w
		rig.position.y -= hip_h * 0.4 * c
		var step_k: float = sin(time_sec * 10.0) * 0.25 if moving else 0.0
		_turn(B["thl"], AX_X, (-1.25 + step_k) * c)
		_turn(B["thr"], AX_X, (-1.25 - step_k) * c)
		_turn(B["shl"], AX_X, 1.7 * c)
		_turn(B["shr"], AX_X, 1.7 * c)
		_turn(B["spine"], AX_X, 0.45 * c)
		_turn(B["head"], AX_X, -0.3 * c)
	_ride_pose(time_sec, pose)
	# 고개 숙이기(0 = 앞, 1 = 발밑)
	if _look_down > 0.001:
		_turn(B["head"], AX_X, 0.75 * _look_down)


## 썰매 의자에 걸터앉기. 엉덩이가 인물 원점에 온다. pose: {sit 0~1, lean 옆으로 기울기(+ = 제 왼쪽이 위로), turn 고개 돌리기, brace 움츠려 버티기 0~1, grip 의자 잡기 0~1}
func _ride_pose(time_sec: float, pose: Dictionary) -> void:
	var k: float = pose.get("sit", 0.0)
	shadow.visible = k < 0.5
	if k <= 0.001:
		return
	var brace: float = pose.get("brace", 0.0)
	rig.position.y -= hip_h * k
	# 발이 바닥에 닿지 않아 정강이를 번갈아 흔든다(버틸 때는 발을 모아 당긴다)
	var swing: float = sin(time_sec * 2.6 + slot * 1.7) * 0.2 * (1.0 - brace)
	_turn(B["thl"], AX_X, (-1.4 - 0.2 * brace) * k)
	_turn(B["thr"], AX_X, (-1.4 - 0.2 * brace) * k)
	_turn(B["shl"], AX_X, (1.2 + 0.35 * brace + swing) * k)
	_turn(B["shr"], AX_X, (1.2 + 0.35 * brace - swing) * k)
	var lean: float = pose.get("lean", 0.0)
	_turn(B["spine"], AX_X, (0.04 + 0.4 * brace) * k)
	_turn(B["spine"], AX_Z, lean * k)
	_turn(B["head"], AX_Z, -0.4 * lean * k)
	_turn(B["head"], AX_X, -0.2 * brace * k)
	_turn(B["head"], AX_Y, float(pose.get("turn", 0.0)) * k)
	# 두 손으로 엉덩이 옆 의자 끝을 잡는다
	var grip: float = pose.get("grip", 0.0)
	if grip > 0.001 and not _leg.is_empty():
		for s: Array in [["ul", "fl", "gl", 1.0], ["ur", "fr", "gr", -1.0]]:
			_reach_to(s, Vector3(0.2 * float(s[3]), -0.03, 0.06), Vector3(0.8 * float(s[3]), 0.0, -1.0), grip * k)


## 등에 멘 자루: 자루 목을 오른쪽 어깨에 걸치고(오른손으로 잡음) 몸통은 등 뒤로. 걸을 때 조금 출렁.
## 메는 중이면 땅 → 머리 위 → 어깨로 호를 그린다
func _pack_pose(dt: float, time_sec: float, moving: bool) -> void:
	if _pack == null or B["spine"] < 0:
		return
	var sp: Vector3 = to_local(bone_world(B["spine"])) + PACK["shoulder"]
	var sway: float = sin(time_sec * 9.0) * 0.06 if moving else 0.0
	var d: Vector3 = PACK["dir"] + Vector3(0, 0, sway)
	d = d.normalized()
	var pq: Quaternion = Quaternion(Vector3.UP, d)
	# 자루 원점(바닥) = 어깨 - 목 방향 × 목 높이
	var neck: float = PACK["neck"] * PACK["scale"]
	var t: Vector3 = sp - d * neck
	_pack_t += dt
	var u: float = minf(1.0, _pack_t / SLING_SEC)
	if u < 1.0:
		# 잡을 때까지(0.3)는 제자리, 그다음 머리 위(앞 조금)를 지나 어깨로
		var k: float = maxf(0.0, (u - 0.3) / 0.7)
		var e: float = k * k * (3.0 - 2.0 * k)
		var c1: Vector3 = Vector3(0, ELF_TOTAL_HEIGHT * 1.15, 0.2)
		var v: float = 1.0 - e
		_pack.position = v * v * _pack_from + 2.0 * v * e * c1 + e * e * t
		_pack.quaternion = _pack_from_q.slerp(pq, e)
		var s: float = _pack_from_s + (float(PACK["scale"]) - _pack_from_s) * e
		_pack.scale = Vector3(s, s, s)
	else:
		_pack.position = t
		_pack.quaternion = pq
		_pack.scale = Vector3.ONE * float(PACK["scale"])
	# 오른손: 어깨 위 자루 목을 잡는다. 메는 동작 끝부분부터 섞는다
	var grip: float = maxf(0.0, (u - 0.75) / 0.25) if u < 1.0 else 1.0
	if grip > 0.0:
		_turn(B["ur"], AX_X, -1.35 * grip)
		_turn(B["ur"], AX_Z, -0.35 * grip)
		_turn(B["fr"], AX_X, -2.0 * grip)
		# 오른손 자세가 정해진 뒤 보이는 매듭을 손바닥에 맞춘다
		if B["gr"] >= 0 and _pack_tie != null:
			var hand: Vector3 = to_local(bone_world(B["gr"]))
			var tie: Vector3 = to_local(_pack_tie.global_position)
			_pack.position += (hand - tie) * grip
