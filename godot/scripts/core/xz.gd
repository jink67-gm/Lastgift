# 바닥면 점·벡터 {x, z}(웹판 Ground). 웹판과 같은 64비트 실수로 계산하려고 Vector2(32비트)를 쓰지 않는다.
class_name XZ
extends RefCounted


static func of(x: float, z: float) -> Dictionary:
	return {"x": x, "z": z}


static func hypot(a: float, b: float) -> float:
	return sqrt(a * a + b * b)


static func dist(a: Dictionary, b: Dictionary) -> float:
	return hypot(float(a["x"]) - float(b["x"]), float(a["z"]) - float(b["z"]))


## 웹판 Math.round(반올림, .5는 +무한대 쪽)
static func js_round(v: float) -> float:
	return floorf(v + 0.5)
