# 뼈대 인물(웹판 src/scene/miniElf.ts createRigged): Quaternius Hooded Adventurer(CC0)를 비율·색·소품만 바꿔 쓴다.
# 지금 쓰는 생김새는 도토(썰매 정비공 요정, 0장, 웹판 characters.ts DOTO_BUILD). 같은 뼈대로 만들던 미니 요정·산타는
# 웹판에서도 에셋이 없을 때만 쓰는 대체물이라 옮기지 않았다(꼬마 요정 = LittleElfView, 산타 = SantaView).
# 원점은 발바닥 중심, 앞은 +Z. 판정과 무관.
class_name RiggedView
extends CharacterView

const PREFIX: String = "CharacterArmature|"
## 도토: 꼬마 요정 비율(웹판 elfBuild) 위에 조금 더 크게·통통하게, 주황 작업복 + 비행 모자·콧수염·렌치
const DOTO: Dictionary = {
	"height": 1.2,  # 꼬마 요정들보다 조금 크다(나이 든 정비공)
	"head": 1.62,
	"legs": [1.25, 0.52],
	"feet": [1.35, 0.62],  # 장화를 도톰하게
	"torso": [1.38, 0.88, 1.38],
	"paint": {
		"Medieval_Head": {"Black": "#111111", "Brown": "#2b2522", "White": "#a7a7a7", "Skin": "#eec3a0", "DarkBrown": null},
		# 주황 작업복 + 갈색 공구 허리띠
		"Medieval_Body": {"Black": "#d07a2a", "DarkBrown": "#a85e1f", "LightBrown": "#5a3a1e", "Skin": "#eec3a0", "Gold": "#c9c9c9", "Metal": null},
		"Medieval_Legs": {"Black": "#4b5563"},
		"Medieval_Feet": {"LightBrown": "#d9d2c3", "DarkBrown": "#4b5563"},
	},
	"hat": "aviator",
	"hat_tilt": -0.12,
	"hat_lift": 0.0,
	"ears": true,
	"boots": true,
	"shadow_r": 0.38,
	"extra": "doto",
}
## 서 있는 동작('Idle'은 짝다리로 보였다)
const IDLE_CLIP: String = "Idle_Neutral"
## 자세별 팔 목표(위팔 앞으로 든 각, 아래팔 굽힘)
const ARMS: Dictionary = {"none": [0.0, 0.0], "light": [0.6, 1.0], "grip": [0.45, 0.25], "heavy": [0.7, 0.35]}
## 벌림 각 → 두 손목 사이(요정 크기 1, 위 자세에서 잰 값)
const SPREAD: Array = [[-0.6, 0.186], [-0.4, 0.219], [-0.2, 0.258], [0.0, 0.303], [0.2, 0.351], [0.4, 0.403]]
## 앉을 때 허벅지·정강이 길이 배수
const SIT_THIGH: float = 1.5
const SIT_SHIN: float = 0.72
## 들고 있을 때 몸통 흔들림을 덜어 내는 정도
const STEADY: float = 0.8

@export_enum("doto") var look_name: String = "doto"

var build: Dictionary
var face: AABB
var brow: AABB
var base_y: float = 0.0

var _arm_bones: Array[int] = []
var _rest: Array[Quaternion] = []
var _ul: int = -1
var _ur: int = -1
var _ll: int = -1
var _lr: int = -1
var _chest: int = -1
var _head: int = -1
var _wl: int = -1
var _wr: int = -1
var _chest_rest: Quaternion = Quaternion.IDENTITY
var _hold_w: float = 0.0
var _up: float = 0.0
var _low: float = 0.0
var _spread: float = 0.0
var _last: float = -1.0
var _gait: String = "idle"
var _override: StringName = &""
var _look_down: float = 0.0
## 앉기: [허벅지, 정강이, 발, 서 있을 때 정강이 기준 발 자리, 정강이 길이]. 이 모델의 발 뼈는 다리에 매달려 있지 않아 따로 옮긴다
var _legs: Array = []
var _hip_h: float = 0.0


func _ready() -> void:
	if rig != null:
		return  # 이미 준비됨(시험에서 먼저 부른 경우)
	build = DOTO
	setup_view()
	_paint()
	# 비율: 머리 크게, 다리·발 짧게, 몸통 통통하게(동작은 뼈 크기를 건드리지 않는다: 크기 줄이 없다)
	_scale_bone("Head", Vector3.ONE * float(build["head"]))
	for n: String in ["UpperLegL", "UpperLegR", "LowerLegL", "LowerLegR"]:
		_scale_bone(n, Vector3(build["legs"][0], build["legs"][1], build["legs"][0]))
	for n: String in ["FootL", "FootR"]:
		_scale_bone(n, Vector3(build["feet"][0], build["feet"][1], build["feet"][0]))
	_scale_bone("Torso", Vector3(build["torso"][0], build["torso"][1], build["torso"][2]))
	if build.has("abdomen"):
		_scale_bone("Abdomen", Vector3(build["abdomen"][0], build["abdomen"][1], build["abdomen"][2]))
	_ul = bone("UpperArmL")
	_ur = bone("UpperArmR")
	_ll = bone("LowerArmL")
	_lr = bone("LowerArmR")
	_chest = bone("Chest")
	_head = bone("Head")
	_wl = bone("WristL")
	_wr = bone("WristR")
	for b: int in [_ul, _ur, _ll, _lr, bone("ShoulderL"), bone("ShoulderR"), _chest]:
		if b >= 0:
			_arm_bones.append(b)
	var clean: Array[int] = _arm_bones.duplicate()
	clean.append(_head)
	# 앉기가 옮기는 뼈들(동작에 줄이 없으면 앉은 값이 쌓인다)
	for n: String in ["Torso", "UpperLegL", "UpperLegR", "LowerLegL", "LowerLegR", "FootL", "FootR"]:
		if bone(n) >= 0:
			clean.append(bone(n))
	keep_clean(clean)
	_play(StringName(PREFIX + IDLE_CLIP), 0.0)
	step_animation(0.5)
	# 키를 맞추고 발바닥을 원점에
	var box: AABB = skinned_bounds(self)
	var k: float = float(build["height"]) / box.size.y
	rig.transform = Transform3D(Basis.from_scale(Vector3.ONE * k)) * rig.transform
	rig.position.y -= skinned_bounds(self).position.y
	base_y = rig.position.y
	_dress()
	add_shadow(float(build["shadow_r"]), 0.25, 24)
	for b: int in _arm_bones:
		_rest.append(skeleton.get_bone_pose_rotation(b))
	if _chest >= 0:
		_chest_rest = _view_rot(_chest)
	for side: String in ["L", "R"]:
		var l: Array = [bone("UpperLeg" + side), bone("LowerLeg" + side), bone("Foot" + side)]
		if l.min() >= 0:
			_legs.append(l + [skeleton.get_bone_global_pose(l[1]).affine_inverse() * skeleton.get_bone_global_pose(l[2]),
				skeleton.get_bone_global_pose(l[1]).origin.distance_to(skeleton.get_bone_global_pose(l[2]).origin)])
			_hip_h = _bone_x(l[0]).origin.y


func _scale_bone(n: String, s: Vector3) -> void:
	var b: int = bone(n)
	if b >= 0:
		skeleton.set_bone_pose_scale(b, s)


## 부위별 색(메시 이름 → 재질 이름 → 색). null은 숨김. 칼은 숨긴다(숨겨도 키 잴 때는 웹판처럼 넣는다)
func _paint() -> void:
	var hide_mat: ShaderMaterial = ShaderMaterial.new()
	hide_mat.shader = Shader.new()
	# 세모를 한 점으로 접어 아무것도 칠하지 않는다. discard만 쓰면 색을 내보내지 않는 셰이더가 되어 브라우저가 그릴 때마다 GL_INVALID_OPERATION을 낸다
	hide_mat.shader.code = "shader_type spatial;\nrender_mode unshaded, shadows_disabled;\nvoid vertex() { POSITION = vec4(2.0, 2.0, 2.0, 1.0); }\nvoid fragment() { ALBEDO = vec3(0.0); }\n"
	own_materials(0.0, 0.85)
	for mi: MeshInstance3D in meshes():
		if mi.name.contains("Sword"):
			mi.visible = false
			continue
		var table: Dictionary = build["paint"].get(String(mi.name), {})
		for i: int in mi.mesh.get_surface_count():
			var m: BaseMaterial3D = mi.get_surface_override_material(i) as BaseMaterial3D
			if m == null or not table.has(m.resource_name):
				continue
			var col: Variant = table[m.resource_name]
			if col == null:
				mi.set_surface_override_material(i, hide_mat)
				mi.set_meta("hidden_%d" % i, true)
			else:
				m.albedo_color = Color(String(col))


## 원래 재질 이름(보이는 면만)
func _surface_is(mi: MeshInstance3D, s: int, names: Array) -> bool:
	if mi.has_meta("hidden_%d" % s) or not mi.visible:
		return false
	var m: Material = mi.mesh.surface_get_material(s)
	return m != null and m.resource_name in names


## 지금 자세에서 뼈의 인물 기준 회전
func _view_rot(b: int) -> Quaternion:
	return (Mittens.rel(skeleton, self) * skeleton.get_bone_global_pose(b)).basis.get_rotation_quaternion()


func _bone_x(b: int) -> Transform3D:
	return Mittens.rel(skeleton, self) * skeleton.get_bone_global_pose(b)


## obj를 뼈에 붙이되, 인물 기준 위치 pos·회전 euler(XYZ)로 보이게 한다. 크기는 m 그대로(뼈 크기를 나눈다)
func attach(b: int, obj: Node3D, pos: Vector3, euler: Vector3 = Vector3.ZERO) -> void:
	var want: Transform3D = Transform3D(Basis.from_euler(euler, EULER_ORDER_XYZ).scaled_local(obj.scale), pos)
	attachment(b).add_child(obj)
	obj.transform = _bone_x(b).affine_inverse() * want


## 얼굴 앞 가운데(인물 기준)
func face_front(up: float, inset: float = 0.0) -> Vector3:
	return Vector3(face.get_center().x, face.position.y + face.size.y * up, face.end.z - inset)


## 모자·귀·장화·덧붙이기: 눈썹과 머리 크기를 실제로 재서 붙인다(서 있는 자세)
func _dress() -> void:
	if _head >= 0:
		brow = skinned_bounds(self, func(mi: MeshInstance3D, s: int) -> bool: return mi.name == "Medieval_Head" and _surface_is(mi, s, ["Brown"]))
		face = skinned_bounds(self, func(mi: MeshInstance3D, s: int) -> bool: return mi.name == "Medieval_Head" and _surface_is(mi, s, ["Skin", "White"]))
		var size: Vector3 = face.size
		var hp: Vector3 = _bone_x(_head).origin
		var hat_k: float = (maxf(size.x, size.z) / 2.0 * 1.02) / 0.158
		if build["hat"] == "aviator":
			var hat: Node3D = RigProps.aviator_cap()
			hat.name = "elfHat"
			hat.scale = Vector3.ONE * hat_k
			var y: float = brow.end.y + 0.005 + 0.035 * hat_k + float(build["hat_lift"]) * size.y
			attach(_head, hat, Vector3(hp.x, y, face.get_center().z - 0.01), Vector3(build["hat_tilt"], 0, 0))
		if build["ears"]:
			var skin: StandardMaterial3D = RigProps.std("#f1c9a5")
			for sx: float in [-1.0, 1.0]:
				var ear: MeshInstance3D = RigProps.part(RigProps.cylinder(0.0, 0.028, 0.12, 10), skin)
				ear.name = "Ear" + ("L" if sx > 0 else "R")
				attach(_head, ear, Vector3(hp.x + sx * 0.15, hp.y + (face.end.y - hp.y) * 0.35 - 0.05, hp.z), Vector3(0, 0, -sx * 1.2))
		if build["extra"] == "doto":
			_doto_extra()
	# 요정 장화: 발 뼈에 붙여 걸음을 따라간다(발목 아래, 바닥에 닿게)
	if build["boots"]:
		for side: String in ["L", "R"]:
			var foot: int = bone("Foot" + side)
			if foot < 0:
				continue
			var fp: Vector3 = _bone_x(foot).origin
			var boot: Node3D = RigProps.elf_boot()
			boot.name = "ElfBoot" + side
			attach(foot, boot, Vector3(fp.x, 0, fp.z + 0.035))


## 도토: 회색 콧수염(덥수룩하게) + 오른손에 렌치
func _doto_extra() -> void:
	var w: float = maxf(face.size.x, 0.1)
	var gray: StandardMaterial3D = RigProps.std("#d6d6d6", 1.0)
	for sx: float in [-1.0, 1.0]:
		var cap: CapsuleMesh = CapsuleMesh.new()
		cap.radius = w * 0.045
		cap.height = w * 0.16 + 2.0 * w * 0.045  # 웹판 길이는 가운데 원통만
		cap.radial_segments = 8
		cap.rings = 4
		var m: MeshInstance3D = RigProps.part(cap, gray)
		m.name = "Mustache" + ("L" if sx > 0 else "R")
		attach(_head, m, face_front(0.24, -w * 0.02) + Vector3(sx * w * 0.1, 0, 0), Vector3(0, 0, sx * 1.25))
	if _wr >= 0:
		# 주먹 가운데(손목보다 조금 아래)가 자루 가운데를 쥔다. 물림쇠는 아래쪽(다리 옆으로 늘어뜨린다)
		attach(_wr, RigProps.wrench(), _bone_x(_wr).origin + Vector3(0, -0.06, 0.02), Vector3(PI, 0, 0))


func _anim_of(g: String) -> StringName:
	if g == "run":
		return StringName(PREFIX + "Run")
	if g == "walk":
		return StringName(PREFIX + "Walk")
	return StringName(PREFIX + IDLE_CLIP)


func _play(n: StringName, fade: float, speed: float = 1.0) -> void:
	# 무거운 짐: 보폭은 그대로, 발을 천천히(웹판 walk.timeScale 0.65)
	if n == StringName(PREFIX + "Walk") and _override == &"":
		speed = 0.65
	anim.play(n, fade, speed)


## 이름 있는 동작(예: Interact). ""면 연출을 멈추고 걷기·서 있기로. o: once·speed·fade
func act(clip: String, o: Dictionary = {}) -> bool:
	var next: StringName = StringName(PREFIX + clip) if clip != "" else &""
	if clip != "" and not anim.has_animation(next):
		return false
	if next != &"" and next == _override:
		return true
	var from: StringName = _override if _override != &"" else _anim_of(_gait)
	var to: StringName = next if next != &"" else _anim_of(_gait)
	_override = next
	if next != &"":
		anim.get_animation(next).loop_mode = Animation.LOOP_NONE if o.get("once", false) else Animation.LOOP_LINEAR
	var speed: float = float(o.get("speed", 1.0)) if next != &"" else 1.0
	if to != from:
		_play(to, float(o.get("fade", 0.25)), speed)
	elif next != &"":
		_play(to, 0.0, speed)
		anim.seek(0.0, true)
	return true


func look(down: float) -> void:
	_look_down = clampf(down, 0.0, 1.0)


## 두 손목(월드). 뼈가 없으면 빈 배열
func hands() -> Array[Vector3]:
	if _wl < 0 or _wr < 0:
		return []
	return [bone_world(_wl), bone_world(_wr)]


## 손에 든 물건 자리·방향(월드): {pos, quat}. 못 구하면 빈 사전
func carry_frame() -> Dictionary:
	if _wl < 0 or _wr < 0:
		return {}
	var l: Vector3 = bone_world(_wl)
	var r: Vector3 = bone_world(_wr)
	var q_root: Quaternion = global_basis.get_rotation_quaternion()
	var z: Vector3 = Vector3(0, 0, 1)
	if _chest >= 0:
		z = (_view_rot(_chest) * _chest_rest.inverse()) * z  # 요정 기준 가슴의 움직임
	z = q_root * z
	var x: Vector3 = l - r
	if x.length_squared() < 1e-8:
		return {}
	x = x.normalized()
	z = (z - x * z.dot(x)).normalized()
	var y: Vector3 = z.cross(x)
	if y.y < 0.0:
		x = -x
		y = -y
	return {"pos": (l + r) * 0.5, "quat": Basis(x, y, z).get_rotation_quaternion()}


static func spread_for(span: float) -> float:
	var want: float = span * 0.75
	if want <= SPREAD[0][1]:
		return SPREAD[0][0]
	for i: int in range(1, SPREAD.size()):
		var a0: float = SPREAD[i - 1][0]
		var w0: float = SPREAD[i - 1][1]
		var a1: float = SPREAD[i][0]
		var w1: float = SPREAD[i][1]
		if want <= w1:
			return a0 + ((want - w0) / (w1 - w0)) * (a1 - a0)
	return SPREAD[SPREAD.size() - 1][0]


func _post(b: int, axis: Vector3, a: float) -> void:
	if b >= 0 and a != 0.0:
		skeleton.set_bone_pose_rotation(b, skeleton.get_bone_pose_rotation(b) * Quaternion(axis, a))


## pose: {carry: none·light·grip·heavy, act 0~1, tired, span}
func animate(time_sec: float, moving: bool, pose: Dictionary = {}) -> void:
	var dt: float = 0.0 if _last < 0.0 else minf(0.1, maxf(0.0, time_sec - _last))
	_last = time_sec
	var carry: String = pose.get("carry", "none")
	# 걸음: 빈손·가벼운 짐은 달리기, 무거운 짐을 함께 들면 느린 걸음
	var want: String = "idle" if not moving else ("walk" if carry == "heavy" else "run")
	if _override != &"":
		_gait = want  # 연출 동작 중에는 걷기를 바꾸지 않는다
	elif want != _gait:
		_play(_anim_of(want), 0.2)
		_gait = want
	step_animation(dt)
	# 들고 있으면 팔을 흔들지 않는다(손이 물건에 붙어 있게)
	_hold_w += ((0.0 if carry == "none" else 1.0) - _hold_w) * (1.0 - exp(-dt * 12.0))
	if _hold_w > 0.001:
		for i: int in _arm_bones.size():
			var b: int = _arm_bones[i]
			skeleton.set_bone_pose_rotation(b, skeleton.get_bone_pose_rotation(b).slerp(_rest[i], _hold_w))
	# 들고 있으면 가슴을 서 있을 때 방향 쪽으로 되돌린다(요정 기준 방향으로)
	if _chest >= 0 and _hold_w > 0.001:
		var cur: Quaternion = _view_rot(_chest).slerp(_chest_rest, _hold_w * STEADY)
		var par: Quaternion = _view_rot(skeleton.get_bone_parent(_chest))
		skeleton.set_bone_pose_rotation(_chest, par.inverse() * cur)
	# 팔: 목표 자세로 부드럽게(동작 값 위에 더한다). 위팔을 Z축으로 돌리면 앞으로 든다(왼쪽 -, 오른쪽 +)
	var arms: Array = ARMS.get(carry, ARMS["none"])
	var ts: float = spread_for(float(pose["span"])) if carry == "light" and float(pose.get("span", 0.0)) > 0.0 else 0.0
	var k: float = 1.0 - exp(-dt * 10.0)
	_up += (float(arms[0]) - _up) * k
	_low += (float(arms[1]) - _low) * k
	var reach: float = sin(PI * float(pose.get("act", 0.0)))  # 집기·놓기: 아래 앞으로 손을 뻗는다
	var shake: float = sin(time_sec * 34.0) * 0.18 if pose.get("tired", false) else 0.0  # 지쳐서 손을 턴다
	var u: float = _up * (1.0 - reach) + 0.9 * reach
	_post(_ul, AX_Z, -(u + shake))
	_post(_ur, AX_Z, u - shake)
	_post(_ll, AX_Z, -_low)
	_post(_lr, AX_Z, _low)
	# 두 손 사이를 물건 폭에 맞춘다(든 뒤의 위팔 Y축: + 벌리기, - 모으기)
	_spread += (ts - _spread) * k
	if absf(_spread) > 1e-4:
		_post(_ul, AX_Y, -_spread)
		_post(_ur, AX_Y, _spread)
	# 고개 숙이기: 인물의 왼쪽(+x) 축으로 앞을 아래로
	if _head >= 0 and _look_down > 0.001:
		turn_world(_head, global_basis.get_rotation_quaternion() * AX_X, _look_down * 0.75)
	# 집을 때 살짝 웅크린다, 무거운 짐을 들면 몸이 조금 낮아진다
	rig.position.y = base_y - reach * 0.09 - (0.03 if carry == "heavy" else 0.0)
	_ride_pose(time_sec, pose)


## 뼈를 뼈대 기준 자리로 옮긴다(회전·크기는 그대로)
func _put_bone(b: int, at: Vector3) -> void:
	var par: int = skeleton.get_bone_parent(b)
	skeleton.set_bone_pose_position(b, skeleton.get_bone_global_pose(par).affine_inverse() * at if par >= 0 else at)


## 썰매 의자에 걸터앉기. 엉덩이가 인물 원점에 온다. pose: {sit 0~1, lean 옆으로 기울기, turn 몸통·고개 돌리기, brace 움츠려 버티기 0~1}
func _ride_pose(time_sec: float, pose: Dictionary) -> void:
	var k: float = pose.get("sit", 0.0)
	shadow.visible = k < 0.5
	if k <= 0.001 or _legs.is_empty():
		return
	rig.position.y -= _hip_h * k
	var q: Quaternion = global_basis.get_rotation_quaternion()
	var brace: float = pose.get("brace", 0.0)
	var lean: float = pose.get("lean", 0.0)
	var turn: float = pose.get("turn", 0.0)
	var swing: float = sin(time_sec * 2.2) * 0.14 * (1.0 - brace)
	for i: int in _legs.size():
		var l: Array = _legs[i]
		turn_world(l[0], q * AX_X, -1.4 * k)
		# 다리 뼈 비율(허벅지 짧고 정강이 김)대로 굽히면 정강이가 늘어나 보인다 → 무릎은 앞으로, 발은 당겨 둘을 비슷하게
		var hip: Vector3 = skeleton.get_bone_global_pose(l[0]).origin
		var knee: Vector3 = skeleton.get_bone_global_pose(l[1]).origin
		_put_bone(l[1], hip + (knee - hip) * lerpf(1.0, SIT_THIGH, k))
		turn_world(l[1], q * AX_X, (1.15 + 0.3 * brace + (swing if i == 0 else -swing)) * k)
		var rel: Transform3D = l[3]
		var shin: Transform3D = skeleton.get_bone_global_pose(l[1])
		# 길이는 잰 값으로(허벅지 뼈 크기가 축마다 달라, 그대로 쓰면 굽힌 각에 따라 길이가 변한다)
		_put_bone(l[2], shin.origin + (shin.basis * rel.origin).normalized() * float(l[4]) * lerpf(1.0, SIT_SHIN, k))
		var par: int = skeleton.get_bone_parent(l[2])
		var up: Quaternion = skeleton.get_bone_global_pose(par).basis.get_rotation_quaternion() if par >= 0 else Quaternion.IDENTITY
		skeleton.set_bone_pose_rotation(l[2], up.inverse() * (shin.basis * rel.basis).get_rotation_quaternion())
	var torso: int = bone("Torso")
	turn_world(torso, q * AX_X, 0.35 * brace * k)
	turn_world(torso, q * AX_Z, lean * k)
	turn_world(torso, q * AX_Y, turn * 0.5 * k)
	turn_world(_head, q * AX_Y, turn * 0.5 * k)
	# 손: 무릎 위에 얹는다(몸통이 돌아간 쪽을 기준으로)
	var side: Vector3 = q * (Quaternion(AX_Y, turn * 0.5 * k) * AX_X)
	for b: int in [_ul, _ur]:
		turn_world(b, side, -0.1 * k)
	for b: int in [_ll, _lr]:
		turn_world(b, side, -0.85 * k)
