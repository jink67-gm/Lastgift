# 2단계: 나머지 캐릭터 GLB 상속 씬(유나·지우·민재 가족·할머니·도토·콩이·루돌프).
# 웹판 src/scene/people.ts·yuna.ts·mitten.ts·characters.ts·miniElf.ts·reindeer.ts와 같은 크기·동작 규칙인지 본다.
extends TestCase

const DT: float = 1.0 / 60.0
const C: String = "res://scenes/characters/%s.tscn"


static func spawn(n: String) -> CharacterView:
	var v: CharacterView = (load(C % n) as PackedScene).instantiate() as CharacterView
	(Engine.get_main_loop() as SceneTree).root.add_child(v)
	if not v.is_node_ready():
		v.call("_ready")
	return v


## 사람: 에셋 키 그대로(웹판은 키를 바꾸지 않는다), 발바닥이 원점
func test_people_heights_and_feet() -> void:
	var want: Dictionary = {"yuna": 3.2, "yuna_person": 3.2, "jiwoo": 3.34, "minjae": 3.3, "minjae_father": 4.27, "minjae_mother": 3.95, "grandma": 3.7, "coat_girl": 2.99, "seamstress": 3.89}
	for n: String in want:
		var v: CharacterView = spawn(n)
		v.step_animation(0.0)
		var b: AABB = v.skinned_bounds(v)
		truthy(absf(b.size.y - want[n]) < 0.12, "%s 키 %.3f (기대 ≈%.2f)" % [n, b.size.y, want[n]])
		truthy(absf(b.position.y) < 0.06, "%s 발바닥 %.3f" % [n, b.position.y])
		truthy(b.get_center().z > -0.5 and b.get_center().z < 0.5, "%s 원점 가운데" % n)
		v.free()


## 자세 → 동작(웹판 people.ts 표)
func test_person_clip_tables() -> void:
	eq(PersonView.minjae_clip({"walk": 1.0}), "Walk", "민재 걷기")
	eq(PersonView.minjae_clip({"armR": "hug"}), "Hug", "민재 안기")
	eq(PersonView.minjae_clip({"crouch": 1.0, "armL": "reach"}), "RollBall", "민재 공 굴리기")
	eq(PersonView.minjae_clip({"crouch": 1.0}), "CrouchBall", "민재 웅크리기")
	eq(PersonView.minjae_clip({"armL": "beckon"}), "Beckon", "민재 손짓")
	eq(PersonView.minjae_clip({"look": 0.5}), "LookDown", "민재 내려다보기")
	eq(PersonView.minjae_clip({}), "Idle", "민재 서 있기")
	eq(PersonView.dad_clip({"crouch": 1.0, "armR": "pet"}), "KneelPet", "아빠 쓰다듬기")
	eq(PersonView.dad_clip({"crouch": 1.0}), "Crouch", "아빠 웅크리기")
	eq(PersonView.mom_clip({"armR": "hold"}), "CarryBowl", "엄마 그릇 들기")
	eq(PersonView.mom_clip({"armR": "reach"}), "OfferBowl", "엄마 그릇 내밀기")
	eq(PersonView.mom_clip({"crouch": 1.0, "armL": "reach"}), "LayBlanket", "엄마 담요")
	eq(PersonView.grandma_clip({"armR": "reach"}), "PressButton", "할머니 단추")
	eq(PersonView.kid_clip({"armL": "wave"}), "Wave", "유나·지우 손 흔들기")


## 한 번만 하는 동작은 끝나면 멈추고, 아빠 쓰다듬기는 무릎 꿇은 가운데만 되풀이한다
func test_person_once_and_loop_window() -> void:
	var m: PersonView = spawn("minjae") as PersonView
	var t: float = 0.0
	for i: int in 400:
		m.pose({"crouch": 1.0}, t)
		t += DT
	eq(m.anim.current_animation if m.anim.is_playing() else "", "", "웅크리기는 한 번만")
	m.free()
	var d: PersonView = spawn("minjae_father") as PersonView
	t = 0.0
	var lo: float = INF
	var hi: float = -INF
	for i: int in 600:
		d.pose({"crouch": 1.0, "armR": "pet"}, t)
		t += DT
		if i > 240:
			lo = minf(lo, d.anim.current_animation_position)
			hi = maxf(hi, d.anim.current_animation_position)
	eq(String(d.anim.current_animation), "KneelPet", "쓰다듬기 중")
	truthy(lo >= 0.89 and hi <= 2.61, "쓰다듬기 구간 [%.2f, %.2f]" % [lo, hi])
	d.free()


## 고개 돌리기는 동작 위에 얹고 쌓이지 않는다
func test_person_head_turn() -> void:
	var a: PersonView = spawn("grandma") as PersonView
	var b: PersonView = spawn("grandma") as PersonView
	var t: float = 0.0
	for i: int in 120:
		a.pose({"turn": 0.6}, t)
		b.pose({}, t)
		t += DT
	var h: int = a.bone("Head")
	var ang: float = a.skeleton.get_bone_pose_rotation(h).angle_to(b.skeleton.get_bone_pose_rotation(h))
	truthy(absf(ang - 0.6) < 0.05, "고개 0.6 돌림 (%.3f)" % ang)
	for i: int in 240:
		a.pose({}, t)
		b.pose({}, t)
		t += DT
	ang = a.skeleton.get_bone_pose_rotation(h).angle_to(b.skeleton.get_bone_pose_rotation(h))
	truthy(ang < 0.01, "돌아온 뒤 같은 자세 (%.4f)" % ang)
	truthy(a.hand("R").distance_to(a.global_position) > 0.3, "오른손 자리")
	a.free()
	b.free()


## 지우: 두 손에 민재 장갑(장갑·엄지·소맷부리)을 베이지로, 손 흔들기 손목은 140° 비튼다
func test_jiwoo_mittens() -> void:
	var j: PersonView = spawn("jiwoo") as PersonView
	for side: String in ["L", "R"]:
		var g: Node = j.find_child("mitten" + side, true, false)
		truthy(g != null, "장갑 %s" % side)
		if g == null:
			continue
		eq(g.get_child_count(), 3, "장갑 %s 조각" % side)
		truthy(g.get_parent() is BoneAttachment3D, "장갑 %s 손 뼈에" % side)
		# 장갑이 손목 가까이(모델 키의 6% 안)
		var p: Vector3 = j.node_xform(g.get_child(0) as Node3D).origin
		var wrist: Vector3 = j.bone_world(j.bone("Hand." + side))
		truthy(p.distance_to(wrist) < 3.34 * 0.06, "장갑 %s 손목 가까이 (%.3f)" % [side, p.distance_to(wrist)])
	var raw: Node = (load("res://assets/models/custom/jiwoo.glb") as PackedScene).instantiate()
	var src: Animation = (raw.get_node("AnimationPlayer") as AnimationPlayer).get_animation(&"Wave")
	var mine: Animation = j.anim.get_animation(&"Wave")
	var found: bool = false
	for t: int in src.get_track_count():
		var path: String = str(src.track_get_path(t))
		if src.track_get_type(t) == Animation.TYPE_ROTATION_3D and (path.ends_with("HandR") or path.ends_with("Hand.R")):
			var q0: Quaternion = src.track_get_key_value(t, 0)
			var q1: Quaternion = mine.track_get_key_value(t, 0)
			near(q0.angle_to(q1), deg_to_rad(140.0), "오른손 비틀기", 3)
			found = true
	truthy(found, "손 흔들기 오른손 줄")
	raw.free()
	j.free()


## 유나: 스케치북 면이 고래 그림, 고개는 왼쪽(+)으로 돌고 다시 돌아온다
func test_yuna_sketch_and_look() -> void:
	var y: YunaView = spawn("yuna") as YunaView
	var swapped: bool = false
	for mi: MeshInstance3D in y.meshes():
		for i: int in mi.mesh.get_surface_count():
			var m: BaseMaterial3D = mi.get_surface_override_material(i) as BaseMaterial3D
			if m != null and m.resource_name == YunaView.SKETCH_MATERIAL:
				swapped = m.albedo_texture != null and m.albedo_texture.resource_path.ends_with("yuna-sketchbook.jpg")
	truthy(swapped, "고래 그림")
	var h: int = y.bone("Head")
	var before: Vector3 = y.skeleton.get_bone_global_pose(h).basis.z
	y.look(0.8)
	for i: int in 120:
		y.update(DT)
	var after: Vector3 = y.skeleton.get_bone_global_pose(h).basis.z
	truthy(after.x > before.x + 0.2, "고개가 왼쪽(+x)으로 (%.2f → %.2f)" % [before.x, after.x])
	y.play("Wave", {"once": true})
	eq(String(y.anim.current_animation), "Wave", "손 흔들기")
	y.free()


## 콩이: 0.37배, 발바닥이 바닥, 머리 꼭대기 약 1.15. 코 숙이면 머리가 내려가고 꼬리를 흔든다
func test_kongi() -> void:
	var d: DogView = spawn("kongi") as DogView
	near(d.rig.scale.x, 0.37, "배율", 4)
	var b: AABB = d.skinned_bounds(d)
	truthy(absf(b.position.y) < 0.01, "발바닥 %.4f" % b.position.y)
	truthy(b.end.y > 0.9 and b.end.y < 1.4, "머리 꼭대기 %.3f" % b.end.y)
	truthy(d.play("Walk") and not d.play("Fly"), "동작 이름(앞 이름 뗌)")
	d.play("Idle")
	var head: int = d.skeleton.find_bone("Head")
	for i: int in 10:
		d.update(DT)
	var y0: float = d.bone_world(head).y
	d.nose(1.0)
	for i: int in 10:
		d.update(DT)
	truthy(d.bone_world(head).y < y0 - 0.05, "코 숙이기 (%.3f → %.3f)" % [y0, d.bone_world(head).y])
	d.nose(0.0)
	var tail: int = d.skeleton.find_bone("Tail1")
	var q0: Quaternion = d.skeleton.get_bone_pose_rotation(tail)
	d.wag(1.0)
	d.update(0.05)
	truthy(d.skeleton.get_bone_pose_rotation(tail).angle_to(q0) > 0.05, "꼬리 흔들기")
	near(d.shadow.scale.z / d.shadow.scale.x, 1.25 / 0.6, "그림자 길쭉", 3)
	d.free()


## 루돌프: 0.68배, 뿔 끝 약 3.8, 코는 따로 떼어 빛나고, 목 띠는 목에서 따라간다
func test_rudolph() -> void:
	var r: ReindeerView = spawn("rudolph") as ReindeerView
	var b: AABB = r.skinned_bounds(r)
	truthy(absf(b.position.y) < 0.03, "발굽 %.4f" % b.position.y)
	truthy(b.end.y > 3.3 and b.end.y < 4.3, "뿔 끝 %.3f" % b.end.y)
	truthy(r.nose_mat != null, "코 재질")
	var named: bool = false
	for mi: MeshInstance3D in r.meshes():
		for s: int in mi.mesh.get_surface_count():
			if mi.mesh.surface_get_name(s) == "RudolphNose":
				named = mi.get_surface_override_material(s) == r.nose_mat
	truthy(named, "코 면")
	truthy(r.nose_glow != null, "코 빛 번짐")
	var seen: PackedFloat32Array = PackedFloat32Array()
	for i: int in 200:
		r.update(DT)
		seen.append(r.nose_mat.emission_energy_multiplier)
	truthy(seen[seen.size() - 1] != seen[0] or Array(seen).max() - Array(seen).min() > 0.5, "숨 쉬듯 빛남")
	r.harness(true)
	r.magic_ring(true)
	r.update(DT)
	var c: Vector3 = r.collar_world()
	truthy(c.y > 1.5 and c.y < 3.2 and c.z > 0.3, "목 띠 방울 자리 %s" % str(c))
	r.rotation.y = PI / 2
	var c2: Vector3 = r.collar_world()
	truthy(c2.x > 0.3, "몸을 돌리면 방울도 (%s)" % str(c2))
	eq(ReindeerView.graze_clip(0.0, "a"), "Eating", "풀 뜯기 a")
	eq(ReindeerView.graze_clip(4.0, "a"), "Idle", "둘러보기 a")
	eq(ReindeerView.graze_clip(0.0, "b"), "Eating", "풀 뜯기 b")
	r.free()


## 도토: 키 1.2(모자 빼고), 발바닥 원점, 비행 모자·귀·장화·콧수염·렌치, 동작 이름
func test_doto() -> void:
	var d: RiggedView = spawn("doto") as RiggedView
	var b: AABB = d.skinned_bounds(d)
	truthy(absf(b.size.y - 1.2) < 0.01, "키 %.4f" % b.size.y)
	truthy(absf(b.position.y) < 0.005, "발바닥 %.4f" % b.position.y)
	for n: String in ["elfHat", "dotoWrench"]:
		truthy(d.find_child(n, true, false) != null, n)
	var ears: int = 0
	var boots: int = 0
	var stache: int = 0
	for n: Node in d.find_children("*", "", true, false):
		ears += 1 if n.name.begins_with("Ear") else 0
		boots += 1 if n.name.begins_with("ElfBoot") else 0
		stache += 1 if n.name.begins_with("Mustache") else 0
	eq([ears, boots, stache], [2, 2, 2], "귀·장화·콧수염")
	# 얼굴·눈썹만 잰다(숨긴 칼 상자는 빼고): 얼굴은 머리 크기, 눈썹은 얼굴 위쪽 얇은 띠
	truthy(d.face.size.y < 0.4 and d.face.position.y > 0.7, "얼굴 상자 %s" % str(d.face))
	truthy(d.brow.size.y < 0.08 and d.brow.position.y > d.face.position.y, "눈썹 상자 %s" % str(d.brow))
	var hat_s: float = d.node_xform(d.find_child("elfHat", true, false) as Node3D).basis.get_scale().x
	truthy(hat_s > 0.8 and hat_s < 1.4, "모자 크기 %.3f" % hat_s)
	# 모자는 머리 위(눈썹 위), 장화는 바닥에
	var hat: Vector3 = d.node_xform(d.find_child("elfHat", true, false) as Node3D).origin
	truthy(hat.y > d.brow.end.y and hat.y < 1.25, "모자 높이 %.3f" % hat.y)
	for n: Node in d.find_children("ElfBoot*", "", true, false):
		truthy(absf(d.node_xform(n as Node3D).origin.y) < 0.02, "장화 바닥 %.3f" % d.node_xform(n as Node3D).origin.y)
	truthy(d.act("Interact") and not d.act("Dance"), "동작 이름")
	truthy(d.act(""), "연출 멈춤")
	# 무거운 짐: 조금 낮아진다
	var t: float = 0.0
	for i: int in 30:
		d.animate(t, false, {"carry": "heavy"})
		t += DT
	near(d.rig.position.y, d.base_y - 0.03, "무거운 짐", 4)
	eq(d.hands().size(), 2, "두 손")
	truthy(not d.carry_frame().is_empty(), "든 물건 자리")
	# 고개 숙이기: 머리에 붙은 모자가 앞(+z)으로 나온다
	var cap: Node3D = d.find_child("elfHat", true, false) as Node3D
	var z0: float = d.node_xform(cap).origin.z
	d.look(1.0)
	d.animate(t, false, {})
	var z1: float = d.node_xform(cap).origin.z
	truthy(z1 > z0 + 0.03, "고개 숙임 (%.3f → %.3f)" % [z0, z1])
	d.free()


## 2장 수선집 두 사람(2026-12-09 받은 에셋): 자세·연출 동작 표, 한 번만 하는 동작은 마지막 자세로 멈춘다, 손 자리
func test_tailor_shop_pair() -> void:
	eq(PersonView.coat_girl_clip({"armR": "hold"}), "ReceiveCoat", "소녀 코트 받기")
	eq(PersonView.coat_girl_clip({"armL": "reach", "armR": "reach"}), "ShowHands", "소녀 손 내밀기")
	eq(PersonView.coat_girl_clip({"walk": 1.0}), "Walk", "소녀 걷기")
	eq(PersonView.seamstress_clip({"armR": "reach"}), "SewSleeve", "재봉사 소매 박기")
	eq(PersonView.seamstress_clip({"armR": "hold"}), "OfferCoat", "재봉사 코트 건네기")
	eq(PersonView.seamstress_clip({}), "Idle", "재봉사 서 있기")
	var g: PersonView = spawn("coat_girl") as PersonView
	var w: PersonView = spawn("seamstress") as PersonView
	var t: float = 0.0
	for i: int in 30:
		g.pose({"clip": "BeforeRepair"}, t)
		w.pose({"clip": "SnipThread"}, t)
		t += DT
	eq(String(g.anim.current_animation), "BeforeRepair", "연출 동작 바로 틀기")
	eq(String(w.anim.current_animation), "SnipThread", "실 끊기")
	g.pose({"clip": "Nope"}, t)
	eq(String(g.anim.current_animation), "Idle", "없는 동작이면 자세 표대로")
	for i: int in 240:
		g.pose({"armL": "reach", "armR": "reach"}, t)
		w.pose({"clip": "SnipThread"}, t)
		t += DT
	truthy(not g.anim.is_playing(), "손 내밀기는 한 번 하고 멈춤")
	truthy(not w.anim.is_playing(), "실 끊기는 한 번 하고 멈춤")
	truthy(g.hand("R").y > 0.8 and g.hand("R").z > 0.0, "소녀 오른손이 앞으로 (%s)" % str(g.hand("R")))
	for i: int in 60:
		w.pose({"armR": "reach"}, t)
		t += DT
	eq(String(w.anim.current_animation), "SewSleeve", "소매 박기")
	truthy(w.anim.is_playing(), "소매 박기는 되풀이")
	g.free()
	w.free()


## 정점 색이 있는 면은 모두 정점 색을 쓴다(웹판 GLTFLoader vertexColors. 꺼지면 요정·민재·지우·유나 몸이 하얗게 나왔다)
func test_vertex_colors_on() -> void:
	for f: String in DirAccess.get_files_at("res://scenes/characters"):
		if not f.ends_with(".tscn"):
			continue
		var e: Node = (load("res://scenes/characters/" + f) as PackedScene).instantiate()
		Engine.get_main_loop().root.add_child(e)
		var off: int = 0
		# 모델에 원래 있던 메시만(덧붙인 소품·장갑은 웹판도 정점 색을 끈다)
		for mi: MeshInstance3D in (e as CharacterView).meshes():
			for i: int in mi.mesh.get_surface_count():
				var m: BaseMaterial3D = mi.get_active_material(i) as BaseMaterial3D
				if m != null and (mi.mesh.surface_get_format(i) & Mesh.ARRAY_FORMAT_COLOR) != 0 and not m.vertex_color_use_as_albedo:
					off += 1
		eq(off, 0, "%s 정점 색 꺼진 면" % f)
		e.free()
