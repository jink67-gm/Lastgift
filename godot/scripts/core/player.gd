# 요정 한 명의 이동 규칙(웹판 src/core/player.ts). 화면 기준 의도 → 바닥 방향 → 충돌 처리.
# 상태 {x, z, facing, moving}. facing 0이면 +z(화면 아래쪽 카메라 방향)를 본다.
# world {colliders, bounds, cameraYaw}
class_name Player
extends RefCounted

static var ELF_RADIUS: float = GameData.num("core_player", "ELF_RADIUS")
static var ELF_SPEED: float = GameData.num("core_player", "ELF_SPEED")


static func step_player(p: Dictionary, mx: float, my: float, dt_sec: float, world: Dictionary) -> Dictionary:
	var dir: Dictionary = ScreenSpace.screen_to_ground(mx, my, world["cameraYaw"])
	var dx: float = dir["x"]
	var dz: float = dir["z"]
	var speed: float = XZ.hypot(dx, dz)
	if speed == 0.0:
		if p["moving"]:
			var q: Dictionary = p.duplicate()
			q["moving"] = false
			return q
		return p
	var nxt: Dictionary = Collision.move_circle(
		XZ.of(p["x"], p["z"]),
		XZ.of(dx * ELF_SPEED * dt_sec, dz * ELF_SPEED * dt_sec),
		ELF_RADIUS,
		world["colliders"],
		world["bounds"]
	)
	return {"x": nxt["x"], "z": nxt["z"], "facing": atan2(dx, dz), "moving": true}
