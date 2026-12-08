# 바닥면 단순 충돌: 원(요정) 대 사각형·원·회전 사각형(웹판 src/core/collision.ts).
# 벽에 부딪히면 벽을 따라 미끄러진다. 충돌체·경계는 웹판과 같은 모양의 Dictionary다.
#   box    {kind:"box", x, z, hx, hz}
#   circle {kind:"circle", x, z, r}
#   obb    {kind:"obb", x, z, yaw, ha, hb}   긴 축 a = (sin yaw, cos yaw), 옆 축 b = (cos yaw, -sin yaw)
#   bounds {minX, maxX, minZ, maxZ}
class_name Collision
extends RefCounted


static func box(x: float, z: float, hx: float, hz: float) -> Dictionary:
	return {"kind": "box", "x": x, "z": z, "hx": hx, "hz": hz}


static func circle(x: float, z: float, r: float) -> Dictionary:
	return {"kind": "circle", "x": x, "z": z, "r": r}


static func obb(x: float, z: float, yaw: float, ha: float, hb: float) -> Dictionary:
	return {"kind": "obb", "x": x, "z": z, "yaw": yaw, "ha": ha, "hb": hb}


## 원이 충돌체와 겹친 만큼 밀어낼 벡터. 겹치지 않으면 빈 Dictionary.
static func push_out(px: float, pz: float, radius: float, c: Dictionary) -> Dictionary:
	var kind: String = c["kind"]
	var cx0: float = c["x"]
	var cz0: float = c["z"]
	if kind == "obb":
		var yaw: float = c["yaw"]
		var ax: float = sin(yaw)
		var az: float = cos(yaw)
		var bx: float = cos(yaw)
		var bz: float = -sin(yaw)
		var dx: float = px - cx0
		var dz: float = pz - cz0
		var la: float = dx * ax + dz * az
		var lb: float = dx * bx + dz * bz
		var local: Dictionary = push_out(la, lb, radius, box(0.0, 0.0, c["ha"], c["hb"]))
		if local.is_empty():
			return {}
		var lx: float = local["x"]
		var lz: float = local["z"]
		return XZ.of(lx * ax + lz * bx, lx * az + lz * bz)
	if kind == "circle":
		var dx: float = px - cx0
		var dz: float = pz - cz0
		var d: float = XZ.hypot(dx, dz)
		var mn: float = radius + float(c["r"])
		if d >= mn:
			return {}
		if d == 0.0:
			return XZ.of(mn, 0.0)
		var k: float = (mn - d) / d
		return XZ.of(dx * k, dz * k)
	var hx: float = c["hx"]
	var hz: float = c["hz"]
	var cx: float = maxf(cx0 - hx, minf(px, cx0 + hx))
	var cz: float = maxf(cz0 - hz, minf(pz, cz0 + hz))
	var ddx: float = px - cx
	var ddz: float = pz - cz
	var dd: float = XZ.hypot(ddx, ddz)
	if dd > 0.0:
		if dd >= radius:
			return {}
		var kk: float = (radius - dd) / dd
		return XZ.of(ddx * kk, ddz * kk)
	# 중심이 사각형 안에 들어온 경우: 가장 가까운 변 밖으로 꺼낸다.
	var left: float = px - (cx0 - hx)
	var right: float = cx0 + hx - px
	var back: float = pz - (cz0 - hz)
	var front: float = cz0 + hz - pz
	var m: float = minf(minf(left, right), minf(back, front))
	if m == left:
		return XZ.of(-(left + radius), 0.0)
	if m == right:
		return XZ.of(right + radius, 0.0)
	if m == back:
		return XZ.of(0.0, -(back + radius))
	return XZ.of(0.0, front + radius)


static func overlaps(p: Dictionary, radius: float, c: Dictionary) -> bool:
	return not push_out(p["x"], p["z"], radius, c).is_empty()


static func clamp_to_bounds(px: float, pz: float, radius: float, b: Dictionary) -> Dictionary:
	return XZ.of(
		maxf(float(b["minX"]) + radius, minf(float(b["maxX"]) - radius, px)),
		maxf(float(b["minZ"]) + radius, minf(float(b["maxZ"]) - radius, pz))
	)


## 원을 delta만큼 옮기고 충돌을 풀어 최종 위치를 돌려준다.
## 한 번에 반지름의 절반 이상 움직이지 않도록 쪼개서 얇은 충돌체를 뚫지 않게 한다.
static func move_circle(
	from: Dictionary, delta: Dictionary, radius: float, colliders: Array, bounds: Dictionary
) -> Dictionary:
	var dlx: float = delta["x"]
	var dlz: float = delta["z"]
	var dist: float = XZ.hypot(dlx, dlz)
	var steps: int = maxi(1, ceili(dist / (radius * 0.5)))
	var px: float = from["x"]
	var pz: float = from["z"]
	for _s: int in steps:
		px = px + dlx / steps
		pz = pz + dlz / steps
		for _iter: int in 4:
			var moved: bool = false
			for c: Dictionary in colliders:
				var push: Dictionary = push_out(px, pz, radius, c)
				if not push.is_empty():
					px = px + float(push["x"])
					pz = pz + float(push["z"])
					moved = true
			var cl: Dictionary = clamp_to_bounds(px, pz, radius, bounds)
			px = cl["x"]
			pz = cl["z"]
			if not moved:
				break
	return XZ.of(px, pz)


# ── 사각형끼리 겹침(분리축 검사) ─────────────────────────


static func _rect_of(c: Dictionary) -> Dictionary:
	if c["kind"] == "box":
		return {
			"x": c["x"], "z": c["z"], "ax": [1.0, 0.0], "bx": [0.0, 1.0], "ha": c["hx"], "hb": c["hz"]
		}
	var yaw: float = c["yaw"]
	return {
		"x": c["x"],
		"z": c["z"],
		"ax": [sin(yaw), cos(yaw)],
		"bx": [cos(yaw), -sin(yaw)],
		"ha": c["ha"],
		"hb": c["hb"],
	}


static func _rects_overlap(p: Dictionary, q: Dictionary) -> bool:
	var dx: float = float(q["x"]) - float(p["x"])
	var dz: float = float(q["z"]) - float(p["z"])
	var pa: Array = p["ax"]
	var pb: Array = p["bx"]
	var qa: Array = q["ax"]
	var qb: Array = q["bx"]
	var pha: float = p["ha"]
	var phb: float = p["hb"]
	var qha: float = q["ha"]
	var qhb: float = q["hb"]
	for axis: Array in [pa, pb, qa, qb]:
		var nx: float = axis[0]
		var nz: float = axis[1]
		var rp: float = (
			pha * absf(float(pa[0]) * nx + float(pa[1]) * nz)
			+ phb * absf(float(pb[0]) * nx + float(pb[1]) * nz)
		)
		var rq: float = (
			qha * absf(float(qa[0]) * nx + float(qa[1]) * nz)
			+ qhb * absf(float(qb[0]) * nx + float(qb[1]) * nz)
		)
		if absf(dx * nx + dz * nz) >= rp + rq:
			return false
	return true


## 회전한 사각형(운반 상자)이 충돌체와 겹치는가
static func obb_overlaps(o: Dictionary, c: Dictionary) -> bool:
	if c["kind"] == "circle":
		return not push_out(c["x"], c["z"], c["r"], o).is_empty()
	return _rects_overlap(_rect_of(o), _rect_of(c))


## 회전한 사각형의 네 꼭짓점
static func obb_corners(o: Dictionary) -> Array[Dictionary]:
	var yaw: float = o["yaw"]
	var ha: float = o["ha"]
	var hb: float = o["hb"]
	var x: float = o["x"]
	var z: float = o["z"]
	var ax: float = sin(yaw) * ha
	var az: float = cos(yaw) * ha
	var bx: float = cos(yaw) * hb
	var bz: float = -sin(yaw) * hb
	return [
		XZ.of(x + ax + bx, z + az + bz),
		XZ.of(x + ax - bx, z + az - bz),
		XZ.of(x - ax + bx, z - az + bz),
		XZ.of(x - ax - bx, z - az - bz),
	]
