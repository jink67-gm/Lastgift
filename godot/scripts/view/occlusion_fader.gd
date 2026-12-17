# 가림 흐리기(웹판 src/scene/occlusionFade.ts): 사람 크기의 집·나무·울타리가 요정(과 짐)을 가리면 그 물체만 잠시 흐리게 한다.
# 사진기 쪽에서 요정 쪽으로 광선을 쏘아 요정보다 앞에서 맞는 물체만 고른다(뒤에 있는 집은 그대로). 판정·충돌과 무관.
# 흐릴 물체는 meta "fadeable"로 표시한다.
# 웹판은 three Raycaster로 삼각형을 맞히고, 흐릴 때 깊이만 쓰는 가림막을 먼저 그려 맨 앞 한 겹만 비치게 한다.
# 여기서는 물체 삼각형을 처음에 월드 좌표로 모아 두고 직접 맞히며(상자로 먼저 거른다),
# 맨 앞 한 겹은 웹판처럼 같은 모양의 깊이 가림막(색 없이 깊이만, 투명 차례 맨 앞)을 흐릴 때만 켜서 낸다.
class_name OcclusionFader
extends RefCounted

const FADED: float = 0.3

## 물체마다: root, box(월드 상자), parts([{box, faces}]), mats([{mat, mode, alpha}]), masks, extras, opacity, hit
## extras: 흐리게 할 수 없는 덧붙임(전구·고드름 MultiMesh, 빛 번짐·연기 판). 흐려지는 동안은 감춘다(공중에 떠 보이지 않게)
var items: Array[Dictionary] = []


## 깊이만 쓰는 가림막 재질(투명 차례에서 먼저 그린다)
static func mask_material() -> ShaderMaterial:
	var holder: Resource = load("res://scripts/view/occlusion_fader.gd")
	if not holder.has_meta("mask"):
		var sh: Shader = Shader.new()
		sh.code = "shader_type spatial;\nrender_mode unshaded, depth_draw_always, cull_back, shadows_disabled;\nvoid fragment() { ALBEDO = vec3(0.0); ALPHA = 0.0; }\n"
		var m: ShaderMaterial = ShaderMaterial.new()
		m.shader = sh
		m.render_priority = -1
		holder.set_meta("mask", m)
	return holder.get_meta("mask")


static func create(scene: Node) -> OcclusionFader:
	var f: OcclusionFader = OcclusionFader.new()
	for n: Node in scene.find_children("*", "Node3D", true, false):
		if n.has_meta("fadeable"):
			f._add(n as Node3D)
	return f


func _add(root: Node3D) -> void:
	var parts: Array = []
	var mats: Array = []
	var box: AABB = AABB()
	var first: bool = true
	var masks: Array = []
	var extras: Array = root.find_children("*", "MultiMeshInstance3D", true, false)
	var meshes: Array = root.find_children("*", "MeshInstance3D", true, false)
	for m: Node in meshes:
		var mi: MeshInstance3D = m
		if mi.mesh != null and mi.has_meta("flat") and not mi.name.begins_with("WarmPool"):
			extras.append(mi)
		if mi.mesh == null or mi.has_meta("flat"):
			continue
		# 모델 복제본은 재질을 나눠 쓰므로, 이 물체만 흐려지게 재질을 따로 만든다
		if mi.material_override != null:
			var own: Material = _own(mi.material_override, mats)
			if own != null:
				mi.material_override = own
		else:
			for s: int in mi.mesh.get_surface_count():
				var own2: Material = _own(mi.get_active_material(s), mats)
				if own2 != null:
					mi.set_surface_override_material(s, own2)
		# 원래 불투명한 조각마다 같은 모양의 깊이 가림막(흐릴 때만 켠다)
		var m0: BaseMaterial3D = (mi.material_override if mi.material_override != null else mi.get_active_material(0)) as BaseMaterial3D
		if m0 != null and m0.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED:
			var mask: MeshInstance3D = MeshInstance3D.new()
			mask.mesh = mi.mesh
			mask.material_override = mask_material()
			mask.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mask.visible = false
			mi.add_child(mask)
			masks.append(mask)
		var xf: Transform3D = mi.global_transform if mi.is_inside_tree() else _local_to(root, mi)
		# 합쳐 그린 덩어리(StaticBatch)는 원래 조각마다 나눠 담는다(상자로 거를 수 있게)
		for part: Dictionary in mi.get_meta("parts", [{"mesh": mi.mesh, "xf": Transform3D.IDENTITY}]):
			var pm: Mesh = part["mesh"]
			var pxf: Transform3D = xf * (part["xf"] as Transform3D)
			var pb: AABB = pxf * pm.get_aabb()
			parts.append({"box": pb, "faces": pxf * pm.get_faces()})
			box = pb if first else box.merge(pb)
			first = false
	if not parts.is_empty():
		items.append({"root": root, "box": box, "parts": parts, "mats": mats, "masks": masks, "extras": extras, "opacity": 1.0, "hit": false})


## 장면 트리 밖에서 만들 때(시험): root를 기준으로 한 변환
static func _local_to(root: Node3D, n: Node3D) -> Transform3D:
	var xf: Transform3D = Transform3D.IDENTITY
	var cur: Node3D = n
	while cur != null and cur != root.get_parent():
		xf = cur.transform * xf
		cur = cur.get_parent() as Node3D
	return xf


var _turn: bool = false


static func _own(m: Material, mats: Array) -> Material:
	var b: BaseMaterial3D = m as BaseMaterial3D
	if b == null:
		return null
	var own: BaseMaterial3D = b.duplicate() as BaseMaterial3D
	mats.append({"mat": own, "mode": own.transparency, "alpha": own.albedo_color.a, "depth": own.depth_draw_mode})
	return own


## 선분(from → to 바로 앞)이 이 물체를 맞히는가
static func _hits(it: Dictionary, from: Vector3, dir: Vector3, far: float) -> bool:
	if not (it["box"] as AABB).intersects_segment(from, from + dir * far):
		return false
	for p: Dictionary in it["parts"]:
		if not (p["box"] as AABB).intersects_segment(from, from + dir * far):
			continue
		var f: PackedVector3Array = p["faces"]
		for i: int in range(0, f.size(), 3):
			var hit: Variant = Geometry3D.ray_intersects_triangle(from, dir, f[i], f[i + 1], f[i + 2])
			if hit != null and from.distance_to(hit) <= far:
				return true
	return false


## points: 가려지면 안 되는 점(요정 머리·몸통, 짐). dir: 사진기가 보는 방향
func update(points: Array, dir: Vector3, dt: float) -> void:
	# 가렸는지는 두 프레임에 한 번만 잰다(흐려지는 움직임은 매 프레임)
	_turn = not _turn
	if _turn or points.is_empty():
		for it: Dictionary in items:
			it["hit"] = false
	for p: Vector3 in points if _turn else []:
		# 직교 사진기: 요정 점에서 사진기 쪽으로 멀리 물러난 곳에서 요정을 향해 쏜다
		var from: Vector3 = p - dir * 80.0
		for it: Dictionary in items:
			if not it["hit"] and _hits(it, from, dir, 80.0 - 0.25):
				it["hit"] = true
	var k: float = 1.0 - exp(-dt * 8.0)
	for it: Dictionary in items:
		var target: float = FADED if it["hit"] else 1.0
		var o: float = it["opacity"]
		if absf(o - target) < 0.005:
			continue
		o += (target - o) * k
		if absf(o - target) < 0.01:
			o = target
		it["opacity"] = o
		var see: bool = o < 0.999
		for mk: MeshInstance3D in it["masks"]:
			mk.visible = see
		for ex: GeometryInstance3D in it["extras"]:
			ex.visible = o > 0.75
		for m: Dictionary in it["mats"]:
			var mat: BaseMaterial3D = m["mat"]
			var orig_mode: int = m["mode"]
			# 흐린 조각은 가림막 다음에 그려 맨 앞면만 남긴다(깊이는 쓰지 않는다)
			if see and orig_mode != BaseMaterial3D.TRANSPARENCY_ALPHA:
				mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
				mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
				mat.render_priority = 1
			elif not see:
				mat.transparency = orig_mode
				mat.depth_draw_mode = m["depth"]
				mat.render_priority = 0
			mat.albedo_color = Color(mat.albedo_color, float(m["alpha"]) * o)


## 시험용: 지금 흐려진 물체 이름
func faded() -> Array[String]:
	var out: Array[String] = []
	for it: Dictionary in items:
		if float(it["opacity"]) < 0.999:
			out.append(String((it["root"] as Node).name))
	return out
