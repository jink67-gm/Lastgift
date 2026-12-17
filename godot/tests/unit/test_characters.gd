# 2단계: 캐릭터 GLB 상속 씬(산타·꼬마 요정). 웹판 src/scene/santa.ts·littleElf.ts와 같은 크기·자세 규칙인지 본다.
extends TestCase

const DT: float = 1.0 / 60.0


static func spawn(path: String) -> CharacterView:
	var v: CharacterView = (load(path) as PackedScene).instantiate() as CharacterView
	(Engine.get_main_loop() as SceneTree).root.add_child(v)
	# 시험 실행기(_initialize)에서는 뿌리가 아직 준비 전이라 _ready가 미뤄진다 → 직접 부른다
	if not v.is_node_ready():
		v.call("_ready")
	return v


## n화면 동안 animate(제자리)
static func run(v: Node3D, t0: float, frames: int, moving: bool = false, pose: Dictionary = {}) -> float:
	var t: float = t0
	for i: int in frames:
		v.call("animate", t, moving, pose)
		t += DT
	return t


func test_santa_scale_bones_shadow() -> void:
	var s: SantaView = spawn("res://scenes/characters/santa.tscn") as SantaView
	near(s.rig.scale.x, 4.3 / 1.66, "산타 배율", 6)
	for k: String in s.B:
		truthy(s.B[k] >= 0, "산타 뼈 %s" % k)
	truthy(s.shadow != null and s.shadow.visible, "발밑 그림자")
	near(s.shadow.mesh.get_aabb().size.x, 2.0 * 0.42 * 4.3 / 1.66, "그림자 지름", 4)
	eq(s.anim.current_animation, "Idle", "처음 동작")
	s.free()


func test_santa_act_names() -> void:
	var s: SantaView = spawn("res://scenes/characters/santa.tscn") as SantaView
	for c: String in ["", "Idle", "ReceiveGift", "Wave", "Sit", "Inspect"]:
		truthy(s.act(c), "act %s" % c)
	truthy(not s.act("Dance"), "없는 동작은 false")
	s.act("ReceiveGift", {"once": true})
	run(s, 0.0, 200)
	eq(s.anim.get_animation("ReceiveGift").loop_mode, Animation.LOOP_NONE, "한 번만")
	truthy(not s.anim.is_playing(), "끝나면 마지막 자세로 멈춤")
	s.free()


## 인물 기준 축: 허벅지를 X로 -돌리면 무릎이 앞(+z)으로 나온다. 뿌리를 돌려도 같은 뜻
func test_turn_uses_character_axes() -> void:
	var s: SantaView = spawn("res://scenes/characters/santa.tscn") as SantaView
	s.rotation.y = 1.1
	var knee: int = s.B["sl"]
	var before: Vector3 = s.to_local(s.bone_world(knee))
	s.turn(s.B["tl"], CharacterView.AX_X, -0.6)
	var after: Vector3 = s.to_local(s.bone_world(knee))
	truthy(after.z > before.z + 0.1, "무릎이 앞으로 (%.3f → %.3f)" % [before.z, after.z])
	s.free()


## 뼈에 더한 회전이 쌓이지 않는다: 손 흔들기를 그친 뒤에는 흔들지 않은 산타와 같은 자세
func test_santa_added_turns_do_not_accumulate() -> void:
	var a: SantaView = spawn("res://scenes/characters/santa.tscn") as SantaView
	var b: SantaView = spawn("res://scenes/characters/santa.tscn") as SantaView
	a.act("Wave")
	var t: float = run(a, 0.0, 90)
	run(b, 0.0, 90)
	a.act("")
	run(a, t, 240)
	run(b, t, 240)
	for k: String in ["ur", "fr", "hr", "spine", "head"]:
		var qa: Quaternion = a.skeleton.get_bone_pose_rotation(a.B[k])
		var qb: Quaternion = b.skeleton.get_bone_pose_rotation(b.B[k])
		truthy(qa.angle_to(qb) < 1e-3, "뼈 %s 차이 %f" % [k, qa.angle_to(qb)])
	a.free()
	b.free()


## 앉기: 엉덩이가 뿌리 높이(좌석 면)까지 내려오고 그림자는 숨는다
func test_santa_sit_lowers_hips_to_root() -> void:
	var s: SantaView = spawn("res://scenes/characters/santa.tscn") as SantaView
	truthy(s.hip_h > 1.0 and s.hip_h < 3.0, "엉덩이 높이 %f" % s.hip_h)
	s.act("Sit")
	run(s, 0.0, 240)
	near(s.rig.position.y, -s.hip_h, "몸 내림", 3)
	truthy(not s.shadow.visible, "앉으면 그림자 숨김")
	s.free()


## 꼬마 요정: Idle 0.3초 자세에서 모자 끝까지 키 1.42, 발바닥이 원점
func test_elf_height_and_feet() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	near(e.anim.current_animation_position, 0.3, "Idle 0.3초", 6)
	var box: AABB = e.skinned_bounds(e)
	near(box.size.y, LittleElfView.ELF_TOTAL_HEIGHT, "키", 5)
	near(box.position.y, 0.0, "발바닥", 5)
	truthy(e.hip_h > 0.2 and e.hip_h < 0.9, "엉덩이 높이 %f" % e.hip_h)
	for k: String in e.B:
		truthy(e.B[k] >= 0, "요정 뼈 %s" % k)
	e.free()


func test_elf_gait_follows_pose() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	var t: float = 0.0
	for i: int in 60:
		e.position.z += 3.6 * DT
		e.animate(t, true)
		t += DT
	eq(e.anim.current_animation, "Walk", "걸으면 Walk")
	truthy(e.anim.speed_scale > 1.0, "빠르게 걸으면 동작도 빠르게 (%f)" % e.anim.speed_scale)
	for i: int in 30:
		e.position.z += 1.6 * DT
		e.animate(t, true, {"carry": "heavy"})
		t += DT
	eq(e.anim.current_animation, "CarryWalk", "들고 걸으면 CarryWalk")
	run(e, t, 30, false, {"carry": "light"})
	eq(e.anim.current_animation, "Carry", "들고 서면 Carry")
	e.free()


## 한 번만 하는 모델 동작(던지기)은 끝나면 서 있기로 저절로 돌아간다
func test_elf_once_clip_returns_to_gait() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	truthy(e.act("Throw", {"once": true}), "Throw")
	run(e, 0.0, 30)
	eq(e.anim.current_animation, "Throw", "던지는 중")
	run(e, 0.5, 60)
	eq(e.anim.current_animation, "Idle", "끝나면 Idle")
	truthy(not e.act("Fly"), "없는 동작은 false")
	e.free()


func test_elf_hands_and_carry_frame() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	run(e, 0.0, 10, false, {"carry": "light"})
	var h: Array[Vector3] = e.hands()
	eq(h.size(), 2, "두 손")
	var f: Dictionary = e.carry_frame()
	var mid: Vector3 = (h[0] + h[1]) * 0.5
	truthy(f["pos"].distance_to(mid) <= LittleElfView.CARRY_AHEAD + 1e-6, "물건 자리는 두 손 가운데에서 조금 앞")
	truthy(f["pos"].y > 0.2 and f["pos"].y < 1.2, "물건 높이 %f" % f["pos"].y)
	e.free()


## 열쇠 자세(삽질)는 몸을 낮추고, 일어나기가 끝나면 다시 똑바로 선다
func test_elf_keyed_and_getup() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	e.act("Dig", {"at": 0.32})
	run(e, 0.0, 6)
	truthy(e.rig.position.y < e.base_y - 0.01, "삽질에 몸을 낮춤")
	e.act("Death", {"once": true})
	var t: float = run(e, 1.0, 60)
	truthy(e.rig.rotation.x < -1.0, "뒤로 넘어짐 %f" % e.rig.rotation.x)
	e.act("GetUp", {"once": true})
	run(e, t, int(LittleElfView.GETUP_SEC * 60.0) + 10)
	near(e.rig.rotation.x, 0.0, "일어선 몸", 3)
	near(e.rig.position.y, e.base_y, "발이 땅에", 3)
	e.free()


## 꾹 누르는 동안(4·5장): 동작 한 번보다 오래 눌러도 멈추지 않고 되풀이한다
func test_elf_hold_loops() -> void:
	for clip: String in ["HandDig", "Push", "Unlock"]:
		var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
		e.act(clip)
		var t: float = run(e, 0.0, 150)
		var seen: float = 0.0
		for i: int in 60:
			e.act(clip)
			t = run(e, t, 1)
			var k: Dictionary = LittleElfPoses.sample(LittleElfPoses.keys_of(clip), LittleElfPoses.loop_u(clip, e._proc_t / float(LittleElfPoses.KEYED_SEC[clip])))
			seen = maxf(seen, absf(k["ar"]))
		truthy(seen > 0.5, "%s: 2.5초 뒤에도 팔을 쓴다 %.2f" % [clip, seen])
		e.free()


## 일어나기: 발을 딛고 일어서는 동안 미끄러지지 않고, 자세가 갑자기 튀지 않고, 끝이 서 있는 자세와 이어진다
func test_elf_getup_smooth() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	e.animate(0.0, false)
	e.act("GetUp", {"once": true})
	var foot0: Vector3 = Vector3.INF
	var slide: float = 0.0
	var head0: Vector3 = Vector3.INF
	var jump: float = 0.0
	var hand: float = 0.0
	for i: int in int(LittleElfView.GETUP_SEC * 60.0) + 10:
		e.animate((i + 1) / 60.0, false)
		var u: float = (i + 1) / 60.0 / LittleElfView.GETUP_SEC
		var head: Vector3 = e.bone_world(e.B["head"])
		if head0.is_finite():
			jump = maxf(jump, head.distance_to(head0))
		head0 = head
		if u >= 0.78:
			var foot: Vector3 = e.bone_world(e.B["for"])  # 디디는 발(짝수 요정은 오른발)
			if not foot0.is_finite():
				foot0 = foot
			slide = maxf(slide, foot.distance_to(foot0))
		# 윗몸을 밀어 올리고 허리를 돌리는 동안 짚은 손은 눈 위에 있다
		if u >= 0.43 and u <= 0.75:
			hand = maxf(hand, e.bone_world(e.B["gl"]).y)
	truthy(hand < 0.12, "짚은 손이 눈에서 뜬 높이 %f" % hand)
	truthy(slide < 0.015, "디딘 발이 미끄러진 거리 %f" % slide)
	truthy(jump < 0.04, "한 화면 사이 머리가 움직인 거리 %f" % jump)
	e.free()


## 팀 옷: 원통 UV를 붙이고 모자 무늬 텍스처를 입힌다(위아래는 three flipY에 맞춰 뒤집힘)
func test_elf_team_cloth() -> void:
	var e: LittleElfView = spawn("res://scenes/characters/little_elf.tscn") as LittleElfView
	var found: bool = false
	for mi: MeshInstance3D in e.meshes():
		for i: int in mi.mesh.get_surface_count():
			var m: Material = mi.get_surface_override_material(i)
			if m != null and m.resource_name.begins_with("TeamCloth"):
				found = true
				var bm: BaseMaterial3D = m as BaseMaterial3D
				truthy(bm.albedo_texture != null, "모자 무늬 텍스처")
				eq(bm.uv1_scale, Vector3(2, 1.5, 1), "무늬 반복")
				truthy(mi.mesh.surface_get_arrays(i)[Mesh.ARRAY_TEX_UV] != null, "원통 UV")
			elif m is BaseMaterial3D:
				near((m as BaseMaterial3D).roughness, 0.85, "거칠기", 4)
				near((m as BaseMaterial3D).metallic, 0.0, "금속성", 4)
	truthy(found, "TeamCloth 재질")
	var img: Image = LittleElfView.hat_texture("#d23a3a", "stripes", "#ffffff").get_image()
	truthy(img.get_pixel(0, 255).is_equal_approx(Color.WHITE), "캔버스 맨 위 줄(뒤집힌 뒤 맨 아래)은 줄무늬")
	truthy(img.get_pixel(0, 20).is_equal_approx(Color("#d23a3a")), "줄 사이는 모자 색")
	e.free()
