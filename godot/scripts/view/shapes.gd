# 웹판 three.js 기본 도형·곡선·캔버스 그림을 Godot로 옮기는 공용 도구(화면 전용).
# 축: three 원기둥·원뿔은 Y축 세로(Godot CylinderMesh와 같다), three 고리(TorusGeometry)는 XY 면(Godot TorusMesh는 XZ 면).
# 회전은 웹판 Euler(XYZ) 그대로 넣는다.
class_name Shapes
extends RefCounted


## 웹판 mat(color, {roughness, metalness, emissive, emissiveIntensity})
static func mat(color: String, roughness: float = 0.85, metallic: float = 0.0, emissive: String = "", emissive_k: float = 1.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.roughness = roughness
	m.metallic = metallic
	if emissive != "":
		m.emission_enabled = true
		m.emission = Color(emissive)
		m.emission_energy_multiplier = emissive_k
	return m


static func put(parent: Node3D, mesh: Mesh, m: Material, pos: Vector3 = Vector3.ZERO, euler: Vector3 = Vector3.ZERO, scl: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mi: MeshInstance3D = RigProps.part(mesh, m, pos, euler, scl)
	parent.add_child(mi)
	return mi


static func box(w: float, h: float, d: float) -> BoxMesh:
	var b: BoxMesh = BoxMesh.new()
	b.size = Vector3(w, h, d)
	return b


## 웹판 RoundedBoxGeometry: 모서리 반지름이 작아 화면 거리에서는 상자와 같다 → 상자로 둔다
static func rounded_box(w: float, h: float, d: float, _r: float = 0.0) -> BoxMesh:
	return box(w, h, d)


## 웹판 CylinderGeometry(top, bottom, h, seg). 원뿔은 top 0
static func cyl(top: float, bottom: float, h: float, seg: int = 16) -> CylinderMesh:
	return RigProps.cylinder(top, bottom, h, seg)


## 웹판 SphereGeometry(r, w, h[, 0, 2π, 0, θ]). hemi = 위쪽 반구(θ = π/2)
static func sphere(r: float, wseg: int = 16, hseg: int = 12, hemi: bool = false) -> SphereMesh:
	var s: SphereMesh = RigProps.sphere(r, hemi)
	s.radial_segments = wseg
	s.rings = hseg
	return s


## 웹판 TorusGeometry(radius, tube, radialSeg, tubularSeg): XY 면 고리. Godot TorusMesh(XZ 면)를 x축 90° 세워 담는다
static func torus_xy(radius: float, tube: float, rings: int = 16) -> ArrayMesh:
	var t: TorusMesh = RigProps.torus_flat(radius, tube, rings)
	var arr: Array = t.get_mesh_arrays()
	var rot: Basis = Basis(Vector3.RIGHT, PI / 2)
	var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var n: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
	for i: int in v.size():
		v[i] = rot * v[i]
		n[i] = rot * n[i]
	arr[Mesh.ARRAY_VERTEX] = v
	arr[Mesh.ARRAY_NORMAL] = n
	arr[Mesh.ARRAY_TANGENT] = null
	var out: ArrayMesh = ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return out


# ─── 곡선 ─────────────────────────────────────────────────


## 3차 베지어 한 조각을 n칸으로(끝점 포함, 시작점 제외)
static func bezier(p0: Vector3, p1: Vector3, p2: Vector3, p3: Vector3, n: int) -> PackedVector3Array:
	var out: PackedVector3Array = PackedVector3Array()
	for i: int in range(1, n + 1):
		var t: float = float(i) / n
		out.append(p0.bezier_interpolate(p1, p2, p3, t))
	return out


## Catmull-Rom 곡선(웹판 CatmullRomCurve3, tension 0.5 균일형) 위 n + 1점. 끝점은 그대로 지난다
static func catmull(pts: PackedVector3Array, n: int) -> PackedVector3Array:
	var out: PackedVector3Array = PackedVector3Array()
	var seg: int = pts.size() - 1
	for i: int in n + 1:
		var u: float = float(i) / n * seg
		var k: int = mini(int(u), seg - 1)
		var t: float = u - k
		var p0: Vector3 = pts[maxi(k - 1, 0)]
		var p1: Vector3 = pts[k]
		var p2: Vector3 = pts[k + 1]
		var p3: Vector3 = pts[mini(k + 2, seg)]
		if k == 0:
			p0 = p1 * 2.0 - p2
		if k + 2 > seg:
			p3 = p2 * 2.0 - p1
		out.append(p1.cubic_interpolate(p2, p0, p3, t))
	return out


## 점 목록을 같은 간격 n + 1점으로 다시 고른다(웹판 getPointAt: 길이 기준)
static func resample(pts: PackedVector3Array, n: int) -> PackedVector3Array:
	var acc: PackedFloat32Array = PackedFloat32Array([0.0])
	for i: int in range(1, pts.size()):
		acc.append(acc[i - 1] + pts[i].distance_to(pts[i - 1]))
	var total: float = acc[acc.size() - 1]
	var out: PackedVector3Array = PackedVector3Array()
	var j: int = 0
	for i: int in n + 1:
		var s: float = total * i / n
		while j < pts.size() - 2 and acc[j + 1] < s:
			j += 1
		var span: float = maxf(acc[j + 1] - acc[j], 1e-9)
		out.append(pts[j].lerp(pts[j + 1], clampf((s - acc[j]) / span, 0.0, 1.0)))
	return out


## 곡선을 따라가는 관(웹판 TubeGeometry). 단면 radial각, 평행 이동 틀(뒤틀림 없이)
static func tube(path: PackedVector3Array, radius: float, radial: int = 8) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n: int = path.size()
	var tangents: Array[Vector3] = []
	for i: int in n:
		var a: Vector3 = path[maxi(i - 1, 0)]
		var b: Vector3 = path[mini(i + 1, n - 1)]
		tangents.append((b - a).normalized())
	var ref: Vector3 = Vector3.UP if absf(tangents[0].dot(Vector3.UP)) < 0.9 else Vector3.RIGHT
	var normal: Vector3 = tangents[0].cross(ref).normalized()
	var rings: Array[PackedVector3Array] = []
	var norms: Array[PackedVector3Array] = []
	for i: int in n:
		if i > 0:
			var axis: Vector3 = tangents[i - 1].cross(tangents[i])
			if axis.length() > 1e-6:
				normal = normal.rotated(axis.normalized(), tangents[i - 1].angle_to(tangents[i]))
		var bin: Vector3 = tangents[i].cross(normal).normalized()
		var ring: PackedVector3Array = PackedVector3Array()
		var rn: PackedVector3Array = PackedVector3Array()
		for k: int in radial + 1:
			var a2: float = TAU * k / radial
			var d: Vector3 = normal * cos(a2) + bin * sin(a2)
			ring.append(path[i] + d * radius)
			rn.append(d)
		rings.append(ring)
		norms.append(rn)
	for i: int in n - 1:
		for k: int in radial:
			var q: Array = [[i, k], [i + 1, k], [i, k + 1], [i, k + 1], [i + 1, k], [i + 1, k + 1]]
			for e: Array in q:
				st.set_normal(norms[e[0]][e[1]])
				st.set_uv(Vector2(float(e[0]) / (n - 1), float(e[1]) / radial))  # 웹판 TubeGeometry: u = 길이, v = 둘레
				st.add_vertex(rings[e[0]][e[1]])
	return st.commit()


## XY 면 다각형을 +z로 depth만큼 민 판(웹판 ExtrudeGeometry, 모서리 깎기는 bevel만큼 키운 윤곽·두께로 갈음)
static func extrude(poly: PackedVector2Array, depth: float, bevel: float = 0.0) -> ArrayMesh:
	var shape: PackedVector2Array = poly
	if bevel > 0.0:
		var grown: Array[PackedVector2Array] = Geometry2D.offset_polygon(poly, bevel, Geometry2D.JOIN_ROUND)
		if not grown.is_empty():
			shape = grown[0]
	if Geometry2D.is_polygon_clockwise(shape):
		shape.reverse()
	var z0: float = -bevel
	var z1: float = depth + bevel
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var tri: PackedInt32Array = Geometry2D.triangulate_polygon(shape)
	for i: int in range(0, tri.size(), 3):
		# 앞면(+z): 반시계 → 바깥을 본다
		st.set_normal(Vector3.BACK)
		for k: int in [0, 2, 1]:
			var p: Vector2 = shape[tri[i + k]]
			st.add_vertex(Vector3(p.x, p.y, z1))
		st.set_normal(Vector3.FORWARD)
		for k: int in [0, 1, 2]:
			var p: Vector2 = shape[tri[i + k]]
			st.add_vertex(Vector3(p.x, p.y, z0))
	var m: int = shape.size()
	for i: int in m:
		var a: Vector2 = shape[i]
		var b: Vector2 = shape[(i + 1) % m]
		var e: Vector2 = b - a
		var nrm: Vector3 = Vector3(e.y, -e.x, 0).normalized()
		st.set_normal(nrm)
		for p: Vector3 in [Vector3(a.x, a.y, z0), Vector3(b.x, b.y, z1), Vector3(b.x, b.y, z0), Vector3(a.x, a.y, z0), Vector3(a.x, a.y, z1), Vector3(b.x, b.y, z1)]:
			st.add_vertex(p)
	return st.commit()


# ─── 캔버스 그림(웹판 CanvasTexture) ─────────────────────────


static func image(w: int, h: int, bg: Color) -> Image:
	var img: Image = Image.create(w, h, false, Image.FORMAT_RGBA8)
	img.fill(bg)
	return img


static func fill_rect(img: Image, x: float, y: float, w: float, h: float, c: Color) -> void:
	var r: Rect2i = Rect2i(int(round(x)), int(round(y)), int(round(w)), int(round(h))).intersection(Rect2i(0, 0, img.get_width(), img.get_height()))
	if r.size.x > 0 and r.size.y > 0:
		img.fill_rect(r, c)


## 채운 타원(가장자리 반 픽셀 부드럽게)
static func fill_ellipse(img: Image, cx: float, cy: float, rx: float, ry: float, c: Color, rot: float = 0.0) -> void:
	var rr: float = maxf(rx, ry) + 1.0
	for y: int in range(maxi(0, int(cy - rr)), mini(img.get_height(), int(cy + rr) + 1)):
		for x: int in range(maxi(0, int(cx - rr)), mini(img.get_width(), int(cx + rr) + 1)):
			var p: Vector2 = Vector2(x + 0.5 - cx, y + 0.5 - cy).rotated(-rot)
			var d: float = sqrt(pow(p.x / rx, 2) + pow(p.y / ry, 2))
			var a: float = clampf((1.0 - d) * minf(rx, ry) + 0.5, 0.0, 1.0)
			if a > 0.0:
				img.set_pixel(x, y, img.get_pixel(x, y).blend(Color(c, c.a * a)))


## 가운데에서 바깥으로 퍼지는 둥근 그러데이션 그림(stops: [[offset, Color], ...])
static func radial(size: int, stops: Array) -> ImageTexture:
	var g: Gradient = Gradient.new()
	var offs: PackedFloat32Array = PackedFloat32Array()
	var cols: PackedColorArray = PackedColorArray()
	for s: Array in stops:
		offs.append(s[0])
		cols.append(s[1])
	g.offsets = offs
	g.colors = cols
	var img: Image = Image.create(size, size, false, Image.FORMAT_RGBA8)
	var c: float = size / 2.0
	for y: int in size:
		for x: int in size:
			img.set_pixel(x, y, g.sample(clampf(Vector2(x + 0.5 - c, y + 0.5 - c).length() / c, 0.0, 1.0)))
	return ImageTexture.create_from_image(img)


static func texture(img: Image, mipmaps: bool = true) -> ImageTexture:
	if mipmaps:
		img.generate_mipmaps()
	return ImageTexture.create_from_image(img)


## 그림을 쓰는 재질(웹판 MeshStandardMaterial({map}))
static func tex_mat(t: Texture2D, roughness: float = 0.85, repeat: Vector2 = Vector2.ONE, two_sided: bool = false) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_texture = t
	m.roughness = roughness
	m.uv1_scale = Vector3(repeat.x, repeat.y, 1)
	m.texture_repeat = true
	if two_sided:
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


## node 아래 모든 메시가 그림자를 드리운다(웹판 castShadow·receiveShadow)
static func cast_shadows(node: Node, on: bool = true) -> void:
	for n: Node in node.find_children("*", "GeometryInstance3D", true, false):
		var gi: GeometryInstance3D = n as GeometryInstance3D
		if not gi.has_meta("flat"):
			gi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if on else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


## 여러 메시를 각자 변환해 한 메시로(웹판 mergeGeometries). 첫 메시 재질은 쓰지 않는다
static func merge(parts: Array) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for p: Array in parts:
		var m: Mesh = p[0]
		for i: int in m.get_surface_count():
			st.append_from(m, i, p[1])
	return st.commit()


## 웹판 canvas lineTo + stroke(lineCap round): 굵기만큼 점을 찍어 잇는다(불투명 색)
static func stroke(img: Image, a: Vector2, b: Vector2, width: float, c: Color) -> void:
	var w: int = maxi(1, int(round(width)))
	var n: int = maxi(1, int(ceil(a.distance_to(b))))
	var bounds: Rect2i = Rect2i(0, 0, img.get_width(), img.get_height())
	for i: int in n + 1:
		var p: Vector2 = a.lerp(b, float(i) / n)
		var r: Rect2i = Rect2i(int(p.x - w / 2.0), int(p.y - w / 2.0), w, w).intersection(bounds)
		if r.size.x > 0 and r.size.y > 0:
			img.fill_rect(r, c)


## CSS hsl(h, s%, l%)
static func hsl(h: float, s: float, l: float) -> Color:
	s /= 100.0
	l /= 100.0
	var k: Callable = func(n: float) -> float: return fmod(n + h / 30.0, 12.0)
	var a: float = s * minf(l, 1.0 - l)
	var f: Callable = func(n: float) -> float: return l - a * maxf(-1.0, minf(minf(k.call(n) - 3.0, 9.0 - k.call(n)), 1.0))
	return Color(f.call(0.0), f.call(8.0), f.call(4.0))


## 웹판 villageTree.rng(seed): 같은 모양이 나오는 고른 난수(LCG, 32비트)
class Rng:
	var s: int

	func _init(seed_v: int) -> void:
		s = seed_v & 0xFFFFFFFF

	func next() -> float:
		s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
		return s / 4294967296.0


## 빛 번짐 그림(웹판 glowTexture: 가운데 흰빛 → 0.25에서 0.55 → 가장자리 투명)
static func glow_texture() -> ImageTexture:
	return radial(64, [[0.0, Color(1, 1, 1, 1)], [0.25, Color(1, 1, 1, 0.55)], [1.0, Color(1, 1, 1, 0)]])


## 더하기 섞기·빛 안 받는 재질(웹판 AdditiveBlending + depthWrite false)
static func additive(t: Texture2D, c: Color = Color.WHITE, billboard: bool = false) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.albedo_texture = t
	m.albedo_color = c
	if billboard:
		m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		m.billboard_keep_scale = true
	return m
