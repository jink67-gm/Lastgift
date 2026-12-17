# 0장 놀거리 효과(웹판 src/scene/ch0Play.ts createPlayFx): 눈가루·반짝이·마법 줄기·눈 모으기·날아가는 눈뭉치.
# 짧게 살다 사라진다. 판정과 무관. 무작위는 화면 꾸밈이라 기기마다 달라도 된다(웹판 Math.random과 같다).
# Godot판은 눈가루를 작은 공 대신 부드러운 가루 판으로 그린다: 퍼지며 커지고, 공기에 늦춰지고, 땅에 쌓이기 전에 옅어진다
# (공은 땅에 모여 자갈처럼 뭉쳐 보였다). 반짝이·빛줄기 수도 웹판보다 줄였다.
class_name PlayFx
extends Node3D

## 살아 있는 조각: {o, v, life, age, grav, fade(재질), path(Callable u → Vector3), size, twinkle}
var bits: Array[Dictionary] = []
## 날아가는 것: {o, from, to, sec, t, land, trail, own}
var flies: Array[Dictionary] = []
var _spark_tex: ImageTexture
var _powder_tex: ImageTexture
## 반짝이 수 비율(웹판 수 × 이 값). 많으면 화면이 정신없다
const SPARKLE_K: float = 0.55


func _init() -> void:
	name = "PlayFx"
	var holder: Resource = load("res://scripts/view/play_fx.gd")
	if not holder.has_meta("spark"):
		holder.set_meta("spark", Shapes.radial(64, [[0.0, Color8(255, 250, 220, 255)], [0.3, Color8(255, 214, 120, 204)], [1.0, Color8(255, 200, 90, 0)]]))
	_spark_tex = holder.get_meta("spark")
	if not holder.has_meta("powder"):
		holder.set_meta("powder", Shapes.radial(48, [[0.0, Color(1, 1, 1, 0.95)], [0.4, Color(1, 1, 1, 0.55)], [1.0, Color(1, 1, 1, 0)]]))
	_powder_tex = holder.get_meta("powder")


func _add(b: Dictionary) -> void:
	add_child(b["o"])
	bits.append(b)


func _glint(color: Color, size: float) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = QuadMesh.new()
	var m: StandardMaterial3D = Shapes.additive(_spark_tex, color, true)
	m.render_priority = 21
	mi.material_override = m
	mi.scale = Vector3.ONE * size
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


## 눈가루 한 줌(사진기를 보는 부드러운 판, 알파 섞기). 재질은 옅어지게 하나씩
func _powder(size: float) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = QuadMesh.new()
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.billboard_keep_scale = true
	m.albedo_texture = _powder_tex
	m.albedo_color = Color(0.97, 0.99, 1.0, 0.0)
	m.render_priority = 19
	mi.material_override = m
	mi.scale = Vector3.ONE * size
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


## 마법 줄기: 손끝(from)에서 대상(to)으로 반짝이 하나가 살짝 휘며 날아간다
func dart(from: Vector3, to: Vector3, color: Color = Color("#bfe8ff"), sec: float = 0.32) -> void:
	var size: float = 0.1 + randf() * 0.08
	var o: MeshInstance3D = _glint(color, size)
	var side: Vector3 = Vector3(-(to.z - from.z), 0, to.x - from.x).normalized() * ((randf() - 0.5) * 0.7)
	var lift: float = 0.25 + randf() * 0.35
	o.position = from
	var path: Callable = func(u: float) -> Vector3:
		var p: Vector3 = from.lerp(to, u) + side * sin(PI * u)
		p.y = from.y + (to.y - from.y) * u + sin(PI * u) * lift
		return p
	_add({"o": o, "v": Vector3.ZERO, "life": sec, "age": 0.0, "grav": 0.0, "fade": o.material_override, "size": size, "twinkle": true, "path": path})


## 눈 모으기 마법: 눈더미(c {x, z, r}) 겉에서 눈가루 n개가 떠올라 빙글빙글 돌며 at() 한 점으로 모인다
func gather(c: Dictionary, at: Callable, sec: float = 0.6, n: int = 16) -> void:
	var cx: float = c["x"]
	var cz: float = c["z"]
	for i: int in int(ceil(n * 0.6)):
		var o: MeshInstance3D = _powder(0.1 + randf() * 0.06)
		var a0: float = randf() * TAU
		var r0: float = float(c["r"]) * (0.5 + randf() * 0.5)
		var y0: float = 0.1 + randf() * 0.4
		var spin: float = (-1.0 if randf() < 0.5 else 1.0) * (1.2 + randf())
		var life: float = sec * (0.6 + randf() * 0.4)
		o.position = Vector3(cx + cos(a0) * r0, y0, cz + sin(a0) * r0)
		var path: Callable = func(u: float) -> Vector3:
			var g: Vector3 = at.call()
			var e: float = u * u * (3.0 - 2.0 * u)
			var ang: float = a0 + spin * PI * e
			var rad: float = r0 * (1.0 - e)
			return Vector3(cx + cos(ang) * rad, y0 + sin(PI * u) * 0.5, cz + sin(ang) * rad).lerp(g, e)
		_add({"o": o, "v": Vector3.ZERO, "life": life, "age": 0.0, "grav": 0.0, "size": o.scale.x, "path": path, "powder": 0.85, "fade": o.material_override})


## 눈가루가 퍼진다(파기·맞힘·떨어짐·발걸음): 몇 줌이 부풀며 흩어지고 공기에 늦춰져 옅어진다
func puff(x: float, y: float, z: float, n: int = 10, power: float = 1.6) -> void:
	var k: int = maxi(1, int(round(n * 0.5)))
	for i: int in k:
		var size0: float = (0.14 + randf() * 0.1) * clampf(0.5 + power * 0.35, 0.5, 1.3)
		var o: MeshInstance3D = _powder(size0)
		o.position = Vector3(x, maxf(0.06, y), z)
		var a: float = randf() * TAU
		var out: float = power * (0.35 + randf() * 0.5)
		var v: Vector3 = Vector3(cos(a) * out, power * (0.35 + randf() * 0.45), sin(a) * out)
		_add({"o": o, "v": v, "life": 0.5 + randf() * 0.35 + power * 0.1, "age": 0.0, "grav": 1.2, "drag": 3.2, "size": size0, "grow": 1.8 + power * 0.4, "powder": 0.75, "fade": o.material_override})


## 반짝이가 피어오른다(고침·드러남·종)
func sparkle(x: float, y: float, z: float, n: int = 12, size: float = 0.5, color: Color = Color.WHITE) -> void:
	for i: int in maxi(1, int(round(n * SPARKLE_K))):
		var o: MeshInstance3D = _glint(color, size * (0.6 + randf() * 0.6))
		o.position = Vector3(x + (randf() - 0.5) * 0.6, y + randf() * 0.4, z + (randf() - 0.5) * 0.6)
		var a: float = randf() * TAU
		_add({"o": o, "v": Vector3(cos(a) * 0.5, 0.9 + randf() * 0.9, sin(a) * 0.5), "life": 0.9 + randf() * 0.5, "age": 0.0, "grav": -0.4, "fade": o.material_override})


## 눈뭉치가 from에서 to로 포물선을 그리며 날아가고, 닿으면 land()
func throw_ball(from: Vector3, to: Vector3, sec: float, land: Callable, trail: Variant = null) -> void:
	# 실제로 던진 공처럼: 오래 날수록 높이 솟는다(g t² / 8)
	var arc: float = 9.8 * sec * sec / 8.0
	var o: MeshInstance3D = Chapter0Props.snowball()
	o.position = from
	add_child(o)
	flies.append({"o": o, "from": from, "to": to, "sec": maxf(0.15, sec), "t": 0.0, "land": land, "trail": trail, "own": true, "arc": arc})


## 물건 하나를 from에서 to로 마법처럼 띄워 보낸다(반짝이 꼬리). 닿으면 land()
func float_to(o: Node3D, from: Vector3, to: Vector3, sec: float, land: Callable, trail: Color = Color("#ffe6a0")) -> void:
	o.position = from
	flies.append({"o": o, "from": from, "to": to, "sec": maxf(0.15, sec), "t": 0.0, "land": land, "trail": trail, "own": false, "arc": 0.5 + from.distance_to(to) * 0.12})


func count() -> int:
	return bits.size() + flies.size()


func update(dt: float) -> void:
	for i: int in range(flies.size() - 1, -1, -1):
		var f: Dictionary = flies[i]
		f["t"] = float(f["t"]) + dt / float(f["sec"])
		var k: float = minf(1.0, f["t"])
		var from: Vector3 = f["from"]
		var to: Vector3 = f["to"]
		var o: Node3D = f["o"]
		o.position = from.lerp(to, k)
		o.position.y += 4.0 * k * (1.0 - k) * float(f["arc"])
		if f["trail"] != null and randf() < dt * 18.0:
			var g: MeshInstance3D = _glint(f["trail"], 0.16 + randf() * 0.1)
			g.position = o.position + Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * 0.12
			_add({"o": g, "v": Vector3(0, 0.2, 0), "life": 0.35, "age": 0.0, "grav": 0.0, "fade": g.material_override})
		if float(f["t"]) >= 1.0:
			if f["own"]:
				o.queue_free()
			flies.remove_at(i)
			(f["land"] as Callable).call()
	for i: int in range(bits.size() - 1, -1, -1):
		var b: Dictionary = bits[i]
		b["age"] = float(b["age"]) + dt
		var o: Node3D = b["o"]
		var age: float = b["age"]
		var life: float = b["life"]
		var u: float = minf(1.0, age / life)
		var has_path: bool = b.has("path")
		if has_path:
			o.position = (b["path"] as Callable).call(u)
		else:
			var v: Vector3 = b["v"]
			v.y -= float(b["grav"]) * dt
			v *= exp(-float(b.get("drag", 0.0)) * dt)
			b["v"] = v
			o.position += v * dt
		if b.get("twinkle", false):
			# 살짝 숨 쉬듯(빠르게 깜박이면 정신없다)
			o.scale = Vector3.ONE * float(b["size"]) * (0.85 + 0.15 * sin(age * 14.0 + float(b["size"]) * 50.0))
		var fade: StandardMaterial3D = b.get("fade")
		if b.has("powder"):
			# 눈가루: 퍼지며 커지고, 들어올 때 잠깐 짙어졌다가 옅어진다. 땅에 닿으면 미끄러지듯 멈춘다
			if not has_path:
				o.scale = Vector3.ONE * float(b["size"]) * (1.0 + float(b["grow"]) * (1.0 - (1.0 - u) * (1.0 - u)))
				if o.position.y < 0.06:
					o.position.y = 0.06
					var vv: Vector3 = b["v"]
					b["v"] = Vector3(vv.x * 0.5, 0.0, vv.z * 0.5)
			fade.albedo_color.a = float(b["powder"]) * minf(1.0, u / 0.12) * (1.0 - u) * (1.0 - u * 0.3)
		else:
			if not has_path and o.position.y < 0.02 and float(b["grav"]) > 0.0:
				o.position.y = 0.02
				b["v"] = Vector3.ZERO
			if fade != null:
				# 은은하게(과하지 않게)
				fade.albedo_color.a = 0.6 * (minf(1.0, 3.0 * (1.0 - u)) if has_path else maxf(0.0, 1.0 - u))
			elif not has_path:
				o.scale = Vector3.ONE * maxf(0.01, 1.0 - u)
		if age >= life:
			o.queue_free()
			bits.remove_at(i)
