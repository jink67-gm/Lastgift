# 화면 기준 입력(위·아래·좌·우) → 월드 바닥면(x, z) 방향(웹판 src/core/screenSpace.ts).
# 카메라는 고정 회전 쿼터뷰라 카메라 수평 회전값 하나로 정해진다.
class_name ScreenSpace
extends RefCounted


## screen: {x, y}(오른쪽 +, 위쪽 +, 길이 0~1) → 바닥 {x, z}
static func screen_to_ground(screen: Dictionary, camera_yaw: float) -> Dictionary:
	var sx_in: float = screen["x"]
	var sy_in: float = screen["y"]
	var n: float = XZ.hypot(sx_in, sy_in)
	if n == 0.0:
		return XZ.of(0.0, 0.0)
	# 입력 길이는 1을 넘지 않게 자른다(대각선 키 입력이 더 빨라지지 않게).
	var k: float = 1.0 / n if n > 1.0 else 1.0
	var sx: float = sx_in * k
	var sy: float = sy_in * k
	var c: float = cos(camera_yaw)
	var s: float = sin(camera_yaw)
	return XZ.of(sx * c - sy * s, -sx * s - sy * c)


## 역변환: 바닥 방향 → 화면 입력 {x, y}
static func ground_to_screen(g: Dictionary, camera_yaw: float) -> Dictionary:
	var c: float = cos(camera_yaw)
	var s: float = sin(camera_yaw)
	var gx: float = g["x"]
	var gz: float = g["z"]
	return {"x": gx * c - gz * s, "y": -gx * s - gz * c}
