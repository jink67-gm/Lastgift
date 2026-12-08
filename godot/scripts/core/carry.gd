# 가벼운 물건 들기·놓기(웹판 src/core/carry.ts). 가까운 대상 하나를 고르는 규칙은 미리보기와 실제 행동이 같은 함수를 쓴다.
# 물건 {id, x, z, light, carriedBy(null=바닥), reach?}
class_name Carry
extends RefCounted

const _M: String = "core_carry"
static var PICK_RANGE: float = GameData.num(_M, "PICK_RANGE")
static var PICK_CLOSE: float = GameData.num(_M, "PICK_CLOSE")
static var PICK_CONE: float = GameData.num(_M, "PICK_CONE")
static var DROP_AHEAD: float = GameData.num(_M, "DROP_AHEAD")
const ITEM_RADIUS: float = 0.25


static func _angle_diff(a: float, b: float) -> float:
	return absf(JS.angle_delta(a, b))


## 바라보는 방향과 거리로 가까운 대상 하나를 고른다. 없으면 null
static func choose_target(p: Dictionary, items: Array) -> Variant:
	var best: Variant = null
	var best_score: float = INF
	var px: float = p["x"]
	var pz: float = p["z"]
	for it: Dictionary in items:
		if it["carriedBy"] != null:
			continue
		var dx: float = float(it["x"]) - px
		var dz: float = float(it["z"]) - pz
		var center: float = XZ.hypot(dx, dz)
		var d: float = maxf(0.0, center - float(it.get("reach", 0.0)))
		if d > PICK_RANGE:
			continue
		var ang: float = 0.0 if center < 1e-6 else _angle_diff(atan2(dx, dz), p["facing"])
		if ang > PICK_CONE and d > PICK_CLOSE:
			continue
		var score: float = d + ang * 0.6
		if score < best_score:
			best_score = score
			best = it
	return best


static func drop_point(p: Dictionary) -> Dictionary:
	var f: float = p["facing"]
	return XZ.of(float(p["x"]) + sin(f) * DROP_AHEAD, float(p["z"]) + cos(f) * DROP_AHEAD)


## 지금 행동 버튼을 누르면 일어날 일(미리보기와 실제 판정에 같이 쓴다)
static func plan_action(player_id: String, p: Dictionary, items: Array, colliders: Array, bounds: Dictionary) -> Dictionary:
	var held: Dictionary = JS.find_by(items, "carriedBy", player_id)
	if not held.is_empty():
		var at: Dictionary = drop_point(p)
		var ax: float = at["x"]
		var az: float = at["z"]
		var inside: bool = (
			ax - ITEM_RADIUS >= float(bounds["minX"])
			and ax + ITEM_RADIUS <= float(bounds["maxX"])
			and az - ITEM_RADIUS >= float(bounds["minZ"])
			and az + ITEM_RADIUS <= float(bounds["maxZ"])
		)
		var hit: bool = false
		if inside:
			for c: Dictionary in colliders:
				if Collision.overlaps(at, ITEM_RADIUS, c):
					hit = true
					break
		if not inside or hit:
			return {"kind": "blocked", "itemId": held["id"]}
		return {"kind": "drop", "itemId": held["id"], "x": ax, "z": az}
	var target: Variant = choose_target(p, items)
	if target == null:
		return {"kind": "none"}
	if not target["light"]:
		return {"kind": "tooHeavy", "itemId": target["id"]}
	return {"kind": "pick", "itemId": target["id"]}


## 행동을 적용한 새 물건 목록. 바뀐 것이 없으면 같은 배열을 돌려준다.
static func apply_action(player_id: String, items: Array, a: Dictionary) -> Array:
	if a["kind"] == "pick":
		if not JS.find_by(items, "carriedBy", player_id).is_empty():
			return items
		var t: Dictionary = JS.find_by(items, "id", a["itemId"])
		if t.is_empty() or t["carriedBy"] != null or not t["light"]:
			return items
		var out: Array = []
		for i: Dictionary in items:
			out.append(JS.with_(i, {"carriedBy": player_id}) if i["id"] == a["itemId"] else i)
		return out
	if a["kind"] == "drop":
		var t: Dictionary = JS.find_by(items, "id", a["itemId"])
		if t.is_empty() or t["carriedBy"] != player_id:
			return items
		var out: Array = []
		for i: Dictionary in items:
			out.append(JS.with_(i, {"carriedBy": null, "x": a["x"], "z": a["z"]}) if i["id"] == a["itemId"] else i)
		return out
	return items
