# 렉 줄이기(Graphics)의 규칙: 멈칫한 화면은 세지 않는다, 재질은 값싼 빛으로, 바닥은 한 번만 칠한다
extends TestCase


func _graphics() -> Node:
	var g: Node = (load("res://scripts/autoload/graphics.gd") as GDScript).new()
	(Engine.get_main_loop() as SceneTree).root.add_child(g)
	g.set("auto", true)
	return g


## sec초 동안 fps로 그린다
func _feed(g: Node, fps: float, sec: float) -> void:
	for i: int in int(sec * fps):
		g.call("_judge", 1.0 / fps)


func test_hitch_is_not_slow() -> void:
	var g: Node = _graphics()
	for i: int in 12:
		_feed(g, 50.0, 1.0)
		g.call("_judge", 3.0)  # 셰이더를 만드느라 한 번씩 3초 멈춤
	eq(g.get("level"), 0, "멈칫한 화면만으로는 화질을 낮추지 않는다")
	g.free()


func test_slow_lowers() -> void:
	var g: Node = _graphics()
	_feed(g, 20.0, 6.0)
	eq(g.get("level"), 1, "꾸준히 느리면 한 단계 낮춘다")
	g.call("set_level", 0)
	_feed(g, 2.0, 8.0)
	truthy(int(g.get("level")) >= 1, "아주 느린 기기(초당 2번)도 낮춘다")
	g.call("set_level", 0)
	g.free()


func test_lighten() -> void:
	var gd: GDScript = load("res://scripts/autoload/graphics.gd")
	var snow: StandardMaterial3D = Shapes.mat("#ffffff", 1.0)
	gd.call("lighten", snow)
	eq(snow.specular_mode, BaseMaterial3D.SPECULAR_DISABLED, "눈은 반짝임을 계산하지 않는다")
	var gold: StandardMaterial3D = Shapes.mat("#e0b64e", 0.3, 0.7)
	gd.call("lighten", gold)
	eq(gold.specular_mode, BaseMaterial3D.SPECULAR_SCHLICK_GGX, "금속은 반짝임을 둔다")


func test_ground_painted_once() -> void:
	var plaza: Node3D = PlazaView.create("normal", true)
	for n: String in ["Ground", "Apron"]:
		var mi: MeshInstance3D = plaza.find_child(n, true, false) as MeshInstance3D
		var m: StandardMaterial3D = mi.material_override as StandardMaterial3D
		truthy(not m.uv1_triplanar and m.albedo_texture != null, n + ": 무늬를 한 번만 칠한다")
		var arr: Array = mi.mesh.surface_get_arrays(0)
		var p: Vector3 = mi.transform * (arr[Mesh.ARRAY_VERTEX][0] as Vector3)
		near((arr[Mesh.ARRAY_TEX_UV][0] as Vector2).x, p.x / 3.5, n + ": 3.5 m마다 한 장")
	plaza.free()
