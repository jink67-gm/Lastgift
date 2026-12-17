# 배경 합쳐 그리기(렉 줄이기, 2026-12-17): 집·담·나무 같은 안 움직이는 조각 수백 개를 재질별로 한 덩어리로 합쳐 그린다.
# 모양·색·그림자는 그대로다. 무늬 없는 재질은 색을 꼭짓점에 구워 한 재질로 모은다.
# 원래 조각 노드는 mesh만 비운 채 남는다. 조각을 나중에 움직이거나 숨기거나 색을 바꾸면 그 덩어리를 풀어 원래대로 그린다(_process가 조금씩 살핀다).
# 흐려지는 물체(meta "fadeable")는 물체마다 따로 합쳐 가림 흐리기가 그대로 된다.
# 움직일 만한 것(배경 스크립트가 변수로 쥐고 있는 노드, moving에 적은 이름)은 그 노드 아래끼리만 합쳐, 통째로 움직이고 숨겨도 그대로다.
class_name StaticBatch
extends Node3D

## 흐려지지 않는 소품은 이 크기(m) 칸마다 합친다(화면 밖 칸은 그리지 않게)
const CELL: float = 14.0
## 한 화면에 살필 원래 조각 수
const WATCH: int = 40

## 덩어리: {"mi": MeshInstance3D, "src": [{mi, mesh, xf, mats, color, mat}]}
var groups: Array[Dictionary] = []
## 풀린 까닭(시험·살피기용): 움직인 조각 경로
var broken: Array[String] = []
var merged: int = 0
## 움직일 만한 노드
var _own: Dictionary = {}
var _g: int = 0
var _i: int = 0


## root 아래의 안 움직이는 조각을 합친다. root는 장면 트리 안에 있어야 한다. 가림 흐리기(OcclusionFader)보다 먼저 부른다
static func create(root: Node3D, moving: Array[String] = []) -> StaticBatch:
	var b: StaticBatch = StaticBatch.new()
	b.name = "StaticBatch"
	root.add_child(b)
	for n: String in moving:
		var o: Node = root.find_child(n, true, false)
		if o != null:
			b._own[o] = true
	b._held(root)
	for o: Node in root.find_children("*", "Node3D", true, false):
		b._held(o)
	b._collect(root)
	b._own.clear()
	return b


## 스크립트 변수로 쥐고 있는 노드들(문짝·불·스위치처럼 나중에 움직일 것)을 모은다
func _held(o: Node) -> void:
	if o.get_script() == null:
		return
	for p: Dictionary in o.get_property_list():
		if int(p["usage"]) & PROPERTY_USAGE_SCRIPT_VARIABLE:
			_note(o.get(p["name"]), 0)


func _note(v: Variant, depth: int) -> void:
	if depth > 3:
		return
	if v is Object:
		if is_instance_valid(v) and v is Node3D:
			_own[v] = true
	elif v is Dictionary:
		for x: Variant in (v as Dictionary).values():
			_note(x, depth + 1)
	elif v is Array:
		for x: Variant in v as Array:
			_note(x, depth + 1)


func _collect(root: Node3D) -> void:
	var buckets: Dictionary = {}
	_walk(root, root, root, buckets)
	for key: String in buckets:
		var b: Dictionary = buckets[key]
		if (b["src"] as Array).size() > 1:
			_build(b)


func _walk(n: Node, unit: Node3D, root: Node3D, buckets: Dictionary) -> void:
	for c: Node in n.get_children():
		if c == self or c is Skeleton3D or c is AnimationPlayer:
			continue
		var d: Node3D = c as Node3D
		if d == null or not d.visible or (d.get_script() != null and d is MeshInstance3D):
			continue
		var u: Node3D = d if d.has_meta("fadeable") or _own.has(d) else unit
		var mi: MeshInstance3D = d as MeshInstance3D
		if mi != null:
			_take(mi, u, root, buckets)
		_walk(d, u, root, buckets)


static func _plain(b: BaseMaterial3D) -> bool:
	return b != null and b.get_script() == null and b.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED and b.billboard_mode == BaseMaterial3D.BILLBOARD_DISABLED \
		and b.next_pass == null and not b.uv1_triplanar and not b.normal_enabled and not b.grow and not b.heightmap_enabled and not b.detail_enabled and not b.ao_enabled \
		and not b.no_depth_test and not b.rim_enabled and not b.clearcoat_enabled and not b.vertex_color_use_as_albedo and b.render_priority == 0


func _take(mi: MeshInstance3D, unit: Node3D, root: Node3D, buckets: Dictionary) -> void:
	if mi.mesh == null or mi.skin != null or mi.has_meta("flat") or mi.material_overlay != null or mi.transparency > 0.0 or mi.get_blend_shape_count() > 0 or mi.layers != 1:
		return
	if mi.visibility_range_end > 0.0 or mi.visibility_range_begin > 0.0:
		return
	# 면마다 재질이 다르면 모든 면을 합칠 수 있을 때만
	var mats: Array[BaseMaterial3D] = []
	for s: int in mi.mesh.get_surface_count():
		var m: BaseMaterial3D = mi.get_active_material(s) as BaseMaterial3D
		if not _plain(m):
			return
		if mi.mesh is ArrayMesh and (mi.mesh as ArrayMesh).surface_get_primitive_type(s) != Mesh.PRIMITIVE_TRIANGLES:
			return
		mats.append(m)
	if mats.is_empty():
		return
	var xf: Transform3D = unit.global_transform.affine_inverse() * mi.global_transform
	if xf.basis.determinant() <= 1e-9:
		return
	var cell: String = ""
	if unit == root:
		var at: Vector3 = xf * mi.mesh.get_aabb().get_center()
		cell = "%d,%d" % [floori(at.x / CELL), floori(at.z / CELL)]
		if mi.mesh.get_aabb().size.length() * xf.basis.get_scale().x > CELL * 1.5:
			return  # 땅처럼 큰 것은 그대로
	var key: String = "%d|%s|%d" % [unit.get_instance_id(), cell, mi.cast_shadow]
	var bk: Dictionary = buckets.get_or_add(key, {"unit": unit, "shadow": mi.cast_shadow, "src": []})
	(bk["src"] as Array).append({"mi": mi, "mesh": mi.mesh, "xf": xf, "mats": mats, "color": mats[0].albedo_color, "lit": mats[0].emission_enabled, "mo": mi.material_override})


## 한 면으로 모을 수 있는 재질끼리 같은 열쇠. 빛나는 재질은 나중에 깜박일 수 있어 같은 재질끼리만
static func _mat_key(m: BaseMaterial3D) -> String:
	if m.emission_enabled:
		return "e%d" % m.get_instance_id()
	var tex: Array[int] = []
	for t: Texture2D in [m.albedo_texture, m.roughness_texture, m.metallic_texture]:
		tex.append(t.get_instance_id() if t != null else 0)
	var uv: String = "%s%s" % [m.uv1_scale, m.uv1_offset] if tex != [0, 0, 0] else ""
	return "%s|%s|%d|%d|%d|%d|%d|%d" % [tex, uv, roundi(m.roughness * 8.0), roundi(m.metallic * 8.0), roundi(m.metallic_specular * 8.0), m.cull_mode, m.shading_mode, m.texture_filter]


## 모으는 중인 한 면
class Surf:
	var mat: BaseMaterial3D
	var v: PackedVector3Array = PackedVector3Array()
	var n: PackedVector3Array = PackedVector3Array()
	var uv: PackedVector2Array = PackedVector2Array()
	var c: PackedColorArray = PackedColorArray()
	var i: PackedInt32Array = PackedInt32Array()


func _build(b: Dictionary) -> void:
	var sets: Dictionary = {}
	for s: Dictionary in b["src"]:
		var mesh: Mesh = s["mesh"]
		var xf: Transform3D = s["xf"]
		var nb: Basis = xf.basis.inverse().transposed()
		for i: int in mesh.get_surface_count():
			var m: BaseMaterial3D = s["mats"][i]
			var mk: String = _mat_key(m)
			if not sets.has(mk):
				sets[mk] = Surf.new()
				(sets[mk] as Surf).mat = m
			var st: Surf = sets[mk]
			var arr: Array = mesh.surface_get_arrays(i)
			var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
			var from: int = st.v.size()
			st.v.append_array(xf * v)
			var n: PackedVector3Array = arr[Mesh.ARRAY_NORMAL] if arr[Mesh.ARRAY_NORMAL] != null else PackedVector3Array()
			n = Transform3D(nb, Vector3.ZERO) * n
			n.resize(v.size())
			st.n.append_array(n)
			var uv: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV] if arr[Mesh.ARRAY_TEX_UV] != null else PackedVector2Array()
			uv.resize(v.size())
			st.uv.append_array(uv)
			var c: PackedColorArray = PackedColorArray()
			c.resize(v.size())
			c.fill(Color(m.albedo_color, 1.0))
			st.c.append_array(c)
			var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX] if arr[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(v.size()))
			for k: int in idx.size():
				idx[k] += from
			st.i.append_array(idx)
	var out: ArrayMesh = ArrayMesh.new()
	for key: String in sets:
		var st: Surf = sets[key]
		var arr: Array = []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = st.v
		# 늘인 조각의 법선 길이를 고른다
		var ns: PackedVector3Array = st.n
		for k: int in ns.size():
			ns[k] = ns[k].normalized()
		arr[Mesh.ARRAY_NORMAL] = ns
		arr[Mesh.ARRAY_TEX_UV] = st.uv
		arr[Mesh.ARRAY_INDEX] = st.i
		var m: BaseMaterial3D = st.mat
		if not m.emission_enabled:
			arr[Mesh.ARRAY_COLOR] = st.c
			m = m.duplicate()
			m.albedo_color = Color.WHITE
			m.vertex_color_use_as_albedo = true
			m.vertex_color_is_srgb = true
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		out.surface_set_material(out.get_surface_count() - 1, m)
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.name = "Merged"
	mi.mesh = out
	mi.cast_shadow = b["shadow"]
	# 가림 흐리기가 조각마다 상자로 거를 수 있게
	var parts: Array = []
	for s: Dictionary in b["src"]:
		parts.append({"mesh": s["mesh"], "xf": s["xf"]})
		var o: MeshInstance3D = s["mi"]
		var ov: Array[Material] = []
		for i: int in o.get_surface_override_material_count():
			ov.append(o.get_surface_override_material(i))
		s["over"] = ov
		o.mesh = null
	mi.set_meta("parts", parts)
	(b["unit"] as Node3D).add_child(mi)
	merged += (b["src"] as Array).size()
	groups.append({"mi": mi, "unit": b["unit"], "src": b["src"]})


func _process(_delta: float) -> void:
	watch(WATCH)


## 원래 조각 n개를 살펴, 달라진 것이 있으면 그 덩어리를 푼다
func watch(n: int) -> void:
	for k: int in n:
		if groups.is_empty():
			return
		if _g >= groups.size():
			_g = 0
			_i = 0
		var g: Dictionary = groups[_g]
		var src: Array = g["src"]
		if not is_instance_valid(g["mi"]):
			groups.remove_at(_g)
			_i = 0
			continue
		if _changed(g, src[_i]):
			_break(g, src[_i])
			groups.remove_at(_g)
			_i = 0
			continue
		_i += 1
		if _i >= src.size():
			_i = 0
			_g += 1


static func _changed(g: Dictionary, s: Dictionary) -> bool:
	if not is_instance_valid(s["mi"]):
		return true
	var o: MeshInstance3D = s["mi"]
	var unit: Node3D = g["unit"]
	if not o.is_inside_tree() or o.mesh != null or o.is_visible_in_tree() != unit.is_visible_in_tree():
		return true
	var m: BaseMaterial3D = s["mats"][0]
	if m.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED or m.emission_enabled != s["lit"] or (not m.emission_enabled and not m.albedo_color.is_equal_approx(s["color"])):
		return true
	if o.material_override != s["mo"]:
		return true
	var xf: Transform3D = unit.global_transform.affine_inverse() * o.global_transform
	var was: Transform3D = s["xf"]
	return xf.origin.distance_squared_to(was.origin) > 1e-5 or xf.basis.x.distance_squared_to(was.basis.x) > 1e-5 or xf.basis.y.distance_squared_to(was.basis.y) > 1e-5


func _break(g: Dictionary, why: Dictionary) -> void:
	broken.append(str(get_parent().get_path_to(why["mi"])) if is_instance_valid(why["mi"]) and (why["mi"] as Node).is_inside_tree() else "(없어진 조각)")
	for s: Dictionary in g["src"]:
		if is_instance_valid(s["mi"]) and (s["mi"] as MeshInstance3D).mesh == null:
			var o: MeshInstance3D = s["mi"]
			o.mesh = s["mesh"]
			for i: int in (s["over"] as Array).size():
				o.set_surface_override_material(i, s["over"][i])
	(g["mi"] as Node).queue_free()
