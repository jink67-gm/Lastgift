# 재봉틀(무거운 상자) 함께 운반 규칙 — 2장·0장(웹판 src/core/sewing.ts를 1:1로 옮김). 방장만 계산한다.
# - 상자 손잡이 2개. 두 손잡이가 모두 잡히면 상자가 들린다.
# - 두 운반자가 같은 방향으로 밀면 이동, 한쪽이 멈추고 다른 쪽이 움직이면 멈춘 손잡이를 축으로 회전.
# - 무게를 든 사람만 체력이 준다. 25% 이하면 교대 표시. 0이면 그 자리에 조심히 내려놓는다.
# - 쉬던 요정이 잡힌 손잡이에서 행동하면 한 틱 안에 소유권을 넘긴다(상자는 들린 채).
# - 덧문은 저절로 닫힌다. 걸쇠를 걸거나, 누가 잡고 있거나, 문틀에 사람·상자가 있으면 열려 있다.
# - 팀원(연결 중)과 재봉틀이 모두 통로 끝을 넘으면 작업실을 한 번만 확정한다.
# - 2장 울타리문(route): 둘이 미는 나무 상자·담 넘기·화분 밑 열쇠·던지기·안쪽 자물쇠.
# 상태·입력·사건은 웹판과 같은 키의 Dictionary다(JSON 스냅샷도 그대로 오간다).
class_name Sewing
extends RefCounted

const _M: String = "core_sewing"
static var ELF_R: float = GameData.num(_M, "ELF_R")
static var FREE_SPEED: float = GameData.num(_M, "FREE_SPEED")
static var CARRY_SPEED: float = GameData.num(_M, "CARRY_SPEED")
static var CRATE_HALF_LEN: float = GameData.num(_M, "CRATE_HALF_LEN")
static var CRATE_HALF_WID: float = GameData.num(_M, "CRATE_HALF_WID")
static var GRIP: float = GameData.num(_M, "GRIP")
static var GRAB_RANGE: float = GameData.num(_M, "GRAB_RANGE")
static var DOOR_RANGE: float = GameData.num(_M, "DOOR_RANGE")
static var STAMINA_MAX: float = GameData.num(_M, "STAMINA_MAX")
static var STAMINA_DRAIN: float = GameData.num(_M, "STAMINA_DRAIN")
static var STAMINA_REGEN: float = GameData.num(_M, "STAMINA_REGEN")
static var STAMINA_WARN: float = GameData.num(_M, "STAMINA_WARN")
static var DOOR_OPEN_SEC: float = GameData.num(_M, "DOOR_OPEN_SEC")
static var PUSH_STEP: float = GameData.num(_M, "PUSH_STEP")
static var PUSH_SEC: float = GameData.num(_M, "PUSH_SEC")
static var LAYOUTS: Dictionary = GameData.get_value("data_sewingLayouts", "SEWING_LAYOUTS")

## 담 넘기 몸 높이 기준(웹판 BOX_TOP·VAULT_Y)
static var BOX_TOP: float = float(DataCh2.CH2["climbBox"]["h"])
const VAULT_Y: float = 1.08
## 작업실이 확정된 뒤 다시 들어온 요정이 설 안전 위치(웹판 WORKSHOP_SAFE)
const WORKSHOP_SAFE: Array[Dictionary] = [{"x": -0.8, "z": -3.2}, {"x": 0.8, "z": -3.2}, {"x": -0.8, "z": -4.6}, {"x": 0.8, "z": -4.6}]

# ── 기하 ────────────────────────────────────────────────


static func axis_of(yaw: float) -> Dictionary:
	return XZ.of(sin(yaw), cos(yaw))


static func grip_pos(c: Dictionary, h: int) -> Dictionary:
	var a: Dictionary = axis_of(c["yaw"])
	var s: float = -1.0 if h == 0 else 1.0
	return XZ.of(float(c["x"]) + float(a["x"]) * GRIP * s, float(c["z"]) + float(a["z"]) * GRIP * s)


static func crate_obb(c: Dictionary) -> Dictionary:
	return Collision.obb(c["x"], c["z"], c["yaw"], CRATE_HALF_LEN, CRATE_HALF_WID)


static func _dist(a: Dictionary, b: Dictionary) -> float:
	return XZ.dist(a, b)


static func layout_of(s: Dictionary) -> Dictionary:
	return LAYOUTS[s["layout"]]


## 배치의 bench.inside(0장 모으는 곳: 그려진 직사각형). 없으면 false를 돌려주고 has=false
static func _bench_has_inside(s: Dictionary) -> bool:
	return s["layout"] == "ch0"


static func _bench_inside(p: Dictionary) -> bool:
	return DataCh0.in_collect(p, 0.1)


# ── 생성 ────────────────────────────────────────────────


static func create_sewing(player_ids: Array, layout: String = "ch2") -> Dictionary:
	var ids: Array = player_ids.duplicate()
	ids.sort()
	var lay: Dictionary = LAYOUTS[layout]
	var spawns: Array = lay["spawns"]
	var players: Array = []
	for i: int in ids.size():
		var sp: Dictionary = spawns[i % spawns.size()]
		var p: Dictionary = {"id": ids[i]}
		p.merge(sp, true)
		(
			p
			. merge(
				{
					"facing": PI,
					"moving": false,
					"stamina": STAMINA_MAX,
					"holding": null,
					"connected": true,
				},
				true
			)
		)
		players.append(p)
	var crate: Dictionary = (lay["crateStart"] as Dictionary).duplicate()
	crate.merge({"lifted": false, "place": "ground"}, true)
	var s: Dictionary = {
		"layout": layout,
		"players": players,
		"crate": crate,
		"handles": [null, null],
		"door": {"latched": false, "openTimer": 0.0, "held": false, "open": false},
		"space": "yard",
		"transition": 0.0,
		"delivered": false,
	}
	if layout == "ch2":
		var cb: Dictionary = DataCh2.CH2["climbBox"]
		s["route"] = {
			"box": XZ.of(cb["x"], cb["z"]),
			"gateOpen": false,
			"climb": null,
			"brace": [],
			"push": null,
			"key": {"at": "hidden"},
			"unlock": null,
		}
	return s


# ── 공간별 충돌체 ───────────────────────────────────────


static func _world_colliders(s: Dictionary) -> Array:
	var lay: Dictionary = layout_of(s)
	var out: Array = (lay["walls"] as Array).duplicate()
	if lay.has("door") and not s["door"]["open"]:
		out.append(lay["door"]["closed"])
	if lay.has("spaces") and s["space"] == "yard":
		out.append(lay["spaces"]["waitWall"])
	if s.has("route"):
		if not s["route"]["gateOpen"]:
			out.append(DataCh2.GATE_CLOSED)
	return out


# ── 2장 울타리문 ─────────────────────────────────────────


## 나무 상자가 울타리 바깥 면에 붙어 있고 문 자리가 아니다(밟고 넘을 수 있다)
static func box_at_fence(r: Dictionary) -> bool:
	var ch2: Dictionary = DataCh2.CH2
	return (
		absf(float(r["box"]["z"]) - DataCh2.BOX_AT_FENCE_Z) < 0.16
		and absf(float(r["box"]["x"])) > float(ch2["fence"]["halfGap"]) + float(ch2["climbBox"]["hx"]) + 0.1
	)


static func _holds_key(r: Dictionary, id: String) -> bool:
	return r["key"]["at"] == "held" and r["key"]["id"] == id


static func _braced(r: Dictionary, id: String) -> bool:
	for b: Dictionary in r["brace"]:
		if b["id"] == id:
			return true
	return false


## 담을 넘어 내려설 자리(없으면 빈 Dictionary)
static func _climb_target(s: Dictionary, p: Dictionary) -> Dictionary:
	if not s.has("route"):
		return {}
	var r: Dictionary = s["route"]
	if r["climb"] != null or r["push"] != null or not box_at_fence(r) or _holds_key(r, p["id"]) or _braced(r, p["id"]):
		return {}
	var ch2: Dictionary = DataCh2.CH2
	var fz: float = ch2["fence"]["z"]
	var inside: bool = float(p["z"]) < fz
	var hx: float = ch2["climbBox"]["hx"]
	var hz: float = ch2["climbBox"]["hz"]
	var bx: float = r["box"]["x"]
	var bz: float = r["box"]["z"]
	var px: float = p["x"]
	var pz: float = p["z"]
	var x: float = minf(bx + hx - 0.3, maxf(bx - hx + 0.3, px))
	if not inside:
		if pz < bz + hz * 0.5 or absf(px - bx) > hx + 0.15:
			return {}
		if pz - bz > hz + ELF_R + 0.45:
			return {}
		return XZ.of(x, fz - 0.85)
	if absf(px - bx) > hx + 0.2 or absf(pz - (fz - 0.6)) > 0.9:
		return {}
	return XZ.of(x, bz + hz + ELF_R + 0.15)


## 담 넘기 경로(진행 0~1 → 줄 방향 z·발 높이 y)
static func _climb_way(c: Dictionary) -> Array:
	var ch2: Dictionary = DataCh2.CH2
	var f: float = ch2["fence"]["z"]
	var front: float = f + float(ch2["fence"]["t"]) / 2.0 + ELF_R * 0.6
	var cfz: float = c["fz"]
	var cbz: float = c["bz"]
	var ctz: float = c["tz"]
	if not c["out"]:
		return [
			[0.0, cfz, 0.0],
			[0.14, cfz, 0.0],
			[0.36, cbz + 0.05, BOX_TOP],
			[0.46, front, BOX_TOP],
			[0.64, f, VAULT_Y],
			[0.76, f - 0.35, 0.7],
			[0.86, ctz, 0.0],
			[1.0, ctz, 0.0],
		]
	return [
		[0.0, cfz, 0.0],
		[0.12, cfz, 0.0],
		[0.28, f - 0.24, 0.36],
		[0.46, f, VAULT_Y],
		[0.6, front, BOX_TOP],
		[0.72, cbz + 0.12, BOX_TOP],
		[0.86, ctz, 0.0],
		[1.0, ctz, 0.0],
	]


## 담 넘기 중 발 위치(x,z)와 높이(y). 규칙과 화면이 함께 쓴다
static func climb_pose(c: Dictionary) -> Dictionary:
	var way: Array = _climb_way(c)
	var t: float = minf(1.0, maxf(0.0, float(c["t"])))
	var i: int = 0
	while i < way.size() - 2 and t > float(way[i + 1][0]):
		i += 1
	var w0: Array = way[i]
	var w1: Array = way[i + 1]
	var u0: float = w0[0]
	var z0: float = w0[1]
	var y0: float = w0[2]
	var u1: float = w1[0]
	var z1: float = w1[1]
	var y1: float = w1[2]
	var f0: float = minf(1.0, maxf(0.0, (t - u0) / (u1 - u0)))
	var f: float = f0 * f0 * (3.0 - 2.0 * f0)
	var xin: float = minf(1.0, t / 0.36)
	var cfx: float = c["fx"]
	var x: float = cfx + (float(c["bx"]) - cfx) * (xin * xin * (3.0 - 2.0 * xin))
	var outx: float = x + (float(c["tx"]) - x) * minf(1.0, (t - 0.8) / 0.06) if t > 0.8 else x
	return {"x": outx, "z": z0 + (z1 - z0) * f, "y": y0 + (y1 - y0) * f}


## 둘이 한 면에 설 때 옆 자리(면 가운데에서 m)
static func brace_lat(dx: float) -> float:
	return 0.44 if dx == 0.0 else 0.37


## 함께 밀어야 하는 인원(혼자 남았으면 혼자서도 민다)
static func pushers_needed(s: Dictionary) -> int:
	var n: int = 0
	for p: Dictionary in s["players"]:
		if p["connected"]:
			n += 1
	return mini(2, n)


## 상자가 nb 자리에 놓일 수 있는가
static func _box_fits(s: Dictionary, nb: Dictionary, pushers: Array) -> bool:
	var c: Dictionary = DataCh2.box_collider(nb)
	var b: Dictionary = layout_of(s)["bounds"]
	var cb: Dictionary = DataCh2.CH2["climbBox"]
	var hx: float = cb["hx"]
	var hz: float = cb["hz"]
	var nx: float = nb["x"]
	var nz: float = nb["z"]
	if nx - hx < float(b["minX"]) or nx + hx > float(b["maxX"]) or nz - hz < float(b["minZ"]) or nz + hz > float(b["maxZ"]):
		return false
	for w: Dictionary in _world_colliders(s):
		if _collider_overlap(c, w):
			return false
	if Collision.obb_overlaps(crate_obb(s["crate"]), c):
		return false
	for q: Dictionary in s["players"]:
		if q["connected"] and not pushers.has(q["id"]) and Collision.overlaps(q, ELF_R, c):
			return false
	return true


## dir 쪽으로 상자를 한 번 밀면 갈 자리(못 가면 빈 Dictionary)
static func _push_goal(s: Dictionary, dx: float, dz: float, pushers: Array) -> Dictionary:
	var r: Dictionary = s["route"]
	var bx: float = r["box"]["x"]
	var bz: float = r["box"]["z"]
	var d: float = 0.0
	var step: float = 0.02
	while step <= PUSH_STEP + 1e-9:
		if not _box_fits(s, XZ.of(bx + dx * step, bz + dz * step), pushers):
			break
		d = step
		step += 0.02
	var nb: Dictionary = XZ.of(bx + dx * d, bz + dz * d)
	if dz != 0.0 and absf(float(nb["z"]) - DataCh2.BOX_AT_FENCE_Z) < 0.16:
		nb = XZ.of(nb["x"], DataCh2.BOX_AT_FENCE_Z)
	if XZ.hypot(float(nb["x"]) - bx, float(nb["z"]) - bz) < 0.08:
		return {}
	return nb


## 빈손 요정이 상자 한 면 앞에 서 있으면 → 그 면과 비어 있는 옆 자리(없으면 빈 Dictionary)
static func _brace_spot(s: Dictionary, p: Dictionary) -> Dictionary:
	if not s.has("route"):
		return {}
	var r: Dictionary = s["route"]
	if r["climb"] != null or r["push"] != null or r["unlock"] != null or p["holding"] != null or _holds_key(r, p["id"]):
		return {}
	if _braced(r, p["id"]):
		return {}
	var cb: Dictionary = DataCh2.CH2["climbBox"]
	var hx: float = cb["hx"]
	var hz: float = cb["hz"]
	var tox: float = float(r["box"]["x"]) - float(p["x"])
	var toz: float = float(r["box"]["z"]) - float(p["z"])
	var along_x: bool = absf(tox) - hx > absf(toz) - hz
	var main: float = tox if along_x else toz
	var minor: float = toz if along_x else tox
	if absf(main) > (hx if along_x else hz) + ELF_R + 0.45 or absf(minor) > (hz if along_x else hx) + 0.35:
		return {}
	var dx: float = signf(main) if along_x else 0.0
	var dz: float = 0.0 if along_x else signf(main)
	var mates: Array = []
	for b: Dictionary in r["brace"]:
		if float(b["dx"]) == dx and float(b["dz"]) == dz:
			mates.append(b)
	var need: int = pushers_needed(s)
	if mates.size() >= need:
		return {}
	var ids: Array = [p["id"]]
	for b: Dictionary in mates:
		ids.append(b["id"])
	if _push_goal(s, dx, dz, ids).is_empty():
		return {}
	if need < 2:
		return {"id": p["id"], "dx": dx, "dz": dz, "lat": 0.0}
	var side: float = 1.0 if -minor >= 0.0 else -1.0
	var l0: float = brace_lat(dx)
	var taken: bool = false
	for b: Dictionary in mates:
		if signf(float(b["lat"])) == side:
			taken = true
	var lat: float = -side * l0 if taken else side * l0
	return {"id": p["id"], "dx": dx, "dz": dz, "lat": lat}


## 면 위 자리(상자에 두 손을 댄 요정의 발 위치)
static func brace_spot_pos(box: Dictionary, b: Dictionary) -> Dictionary:
	var cb: Dictionary = DataCh2.CH2["climbBox"]
	var bdx: float = b["dx"]
	var bdz: float = b["dz"]
	var gap: float = (float(cb["hx"]) if bdx != 0.0 else float(cb["hz"])) + ELF_R + 0.25
	var px: float = bdz
	var pz: float = bdx
	var lat: float = b["lat"]
	return XZ.of(float(box["x"]) - bdx * gap + px * lat, float(box["z"]) - bdz * gap + pz * lat)


## 함께 밀기 진행(0~1) → 상자 위치와 미는 요정들 위치
static func push_pose(ps: Dictionary) -> Dictionary:
	var t: float = minf(1.0, maxf(0.0, float(ps["t"])))
	var f0: float = minf(1.0, maxf(0.0, (t - 0.2) / 0.65))
	var f: float = f0 * f0 * (3.0 - 2.0 * f0)
	var bx: float = ps["bx"]
	var bz: float = ps["bz"]
	var box: Dictionary = XZ.of(bx + (float(ps["nbx"]) - bx) * f, bz + (float(ps["nbz"]) - bz) * f)
	var elves: Array = []
	for w: Dictionary in ps["who"]:
		var at: Dictionary = brace_spot_pos(box, {"dx": ps["dx"], "dz": ps["dz"], "lat": w["lat"]})
		elves.append({"id": w["id"], "x": at["x"], "z": at["z"]})
	return {"box": box, "elves": elves}


# ── 2장 열쇠 ──


## 열쇠를 던지면: 조준(없으면 바라보는) 방향 ±assist 안의 친구에게, 아니면 free m 앞 빈 땅에
static func key_aim(s: Dictionary, p: Dictionary, aim_yaw: Variant = null) -> Dictionary:
	var kt: Dictionary = DataCh2.CH2["keyThrow"]
	var yaw: float = float(aim_yaw) if aim_yaw != null else float(p["facing"])
	var best: float = kt["assist"]
	var catcher: Dictionary = {}
	for q: Dictionary in s["players"]:
		if q["id"] == p["id"] or not q["connected"] or q["holding"] != null:
			continue
		var d: float = XZ.dist(q, p)
		if d < float(kt["min"]) or d > float(kt["max"]):
			continue
		var da: float = JS.angle_delta(atan2(float(q["x"]) - float(p["x"]), float(q["z"]) - float(p["z"])), yaw)
		if absf(da) < best:
			best = absf(da)
			catcher = q
	if not catcher.is_empty():
		return {"x": catcher["x"], "z": catcher["z"], "catcher": catcher["id"]}
	var spot: Dictionary = _free_ground(s, p, yaw, kt["free"])
	return {"x": spot["x"], "z": spot["z"], "catcher": null}


## 던진 방향으로 d m 앞(벽·상자 안이면 조금씩 당겨 빈 땅으로)
static func _free_ground(s: Dictionary, from: Dictionary, yaw: float, d0: float) -> Dictionary:
	var b: Dictionary = layout_of(s)["bounds"]
	var blockers: Array = _world_colliders(s)
	if s.has("route"):
		blockers.append(DataCh2.box_collider(s["route"]["box"]))
	var fx: float = from["x"]
	var fz: float = from["z"]
	var d: float = d0
	while d > 0.3:
		var x: float = fx + sin(yaw) * d
		var z: float = fz + cos(yaw) * d
		var out_of: bool = (
			x < float(b["minX"]) + 0.2 or x > float(b["maxX"]) - 0.2 or z < float(b["minZ"]) + 0.2 or z > float(b["maxZ"]) - 0.2
		)
		if not out_of:
			var hit: bool = false
			for c: Dictionary in blockers:
				if Collision.overlaps(XZ.of(x, z), 0.15, c):
					hit = true
					break
			if not hit:
				return XZ.of(x, z)
		d -= 0.1
	return XZ.of(fx, fz)


## 날아가는 열쇠 위치(포물선)
static func key_flight(k: Dictionary) -> Dictionary:
	var t: float = minf(1.0, maxf(0.0, float(k["t"])))
	var end: float = 0.85 if k["catcher"] != null else 0.03
	var fx: float = k["fx"]
	var fz: float = k["fz"]
	return {
		"x": fx + (float(k["tx"]) - fx) * t,
		"z": fz + (float(k["tz"]) - fz) * t,
		"y": 1.0 + (end - 1.0) * t + 4.0 * 1.5 * t * (1.0 - t),
	}


## 상자(축 정렬) 하나와 다른 충돌체가 겹치는가
static func _collider_overlap(a: Dictionary, b: Dictionary) -> bool:
	if a["kind"] != "box":
		return false
	if b["kind"] == "circle":
		return Collision.overlaps(b, b["r"], a)
	return Collision.obb_overlaps(Collision.obb(a["x"], a["z"], 0.0, a["hz"], a["hx"]), b)


# ── 미리보기와 실제 판정이 함께 쓰는 행동 선택 ─────────────


static func plan_action(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["players"], "id", player_id)
	if p.is_empty() or not p["connected"] or s["delivered"]:
		return {"kind": "none"}
	if p["holding"] != null:
		return {"kind": "release"}
	var has_r: bool = s.has("route")
	var r: Dictionary = s["route"] if has_r else {}
	if has_r:
		var busy: bool = (
			(r["climb"] != null and r["climb"]["id"] == p["id"])
			or (r["unlock"] != null and r["unlock"]["id"] == p["id"])
			or _braced(r, p["id"])
		)
		if r["push"] != null:
			for w: Dictionary in r["push"]["who"]:
				if w["id"] == p["id"]:
					busy = true
		if busy:
			return {"kind": "none"}
	var ch2: Dictionary = DataCh2.CH2
	if has_r and _holds_key(r, p["id"]):
		var lock: Dictionary = ch2["lock"]
		var at_lock: bool = (
			not r["gateOpen"]
			and float(p["z"]) < float(ch2["fence"]["z"])
			and _dist(p, XZ.of(lock["x"], lock["standZ"])) <= float(lock["range"])
		)
		return {"kind": "unlock"} if at_lock else {"kind": "throwKey"}
	var options: Array = []
	for h: int in [0, 1]:
		var d: float = _dist(p, grip_pos(s["crate"], h))
		if d > GRAB_RANGE:
			continue
		if s["handles"][h] == null:
			options.append({"d": d, "a": {"kind": "grab", "handle": h}})
		else:
			options.append({"d": d + 0.01, "a": {"kind": "handover", "handle": h}})
	var lay: Dictionary = layout_of(s)
	if has_r and not r["gateOpen"]:
		var pot: Dictionary = ch2["keyPot"]
		if r["key"]["at"] == "hidden" and float(p["z"]) > float(ch2["fence"]["z"]) and _dist(p, pot) <= float(pot["range"]):
			options.append({"d": _dist(p, pot), "a": {"kind": "search"}})
		if r["key"]["at"] == "ground" and _dist(p, r["key"]) <= float(ch2["keyThrow"]["pickR"]):
			options.append({"d": _dist(p, r["key"]) - 0.2, "a": {"kind": "pickKey"}})
		if not _climb_target(s, p).is_empty():
			options.append({"d": 0.5, "a": {"kind": "climb"}})
	if has_r and not _brace_spot(s, p).is_empty():
		options.append({"d": 0.55, "a": {"kind": "push"}})
	if not has_r and lay.has("door") and lay.has("latch") and not s["door"]["latched"]:
		var dl: float = _dist(p, lay["latch"])
		if dl <= float(lay["latch"]["range"]):
			options.append({"d": dl, "a": {"kind": "latch"}})
		var dd: float = _dist(p, lay["door"])
		if dd <= DOOR_RANGE:
			options.append({"d": dd + 0.05, "a": {"kind": "door"}})
	options = JS.stable_sort_by(options, "d")
	return options[0]["a"] if options.size() > 0 else {"kind": "none"}


# ── 상자 내려놓기 ───────────────────────────────────────


static func _angle_diff_mod(a: float, b: float, period: float) -> float:
	var d: float = fmod(a - b, period)
	if d < 0.0:
		d += period
	return minf(d, period - d)


static func bench_alignment(s: Dictionary) -> String:
	var lay: Dictionary = layout_of(s)
	var bench: Dictionary = lay["bench"]
	if lay.has("spaces") and s["space"] != "workshop":
		return "blocked"
	var crate: Dictionary = s["crate"]
	var away: bool = not _bench_inside(crate) if _bench_has_inside(s) else _dist(crate, bench) > float(bench["zone"])
	if away:
		return "approach"
	if _angle_diff_mod(crate["yaw"], bench["yaw"], PI) > float(bench["yawTolerance"]):
		return "turn"
	return "ready"


static func _place_for(s: Dictionary) -> String:
	var lay: Dictionary = layout_of(s)
	if bench_alignment(s) == "ready":
		return "bench"
	if lay.has("stand") and _dist(s["crate"], lay["stand"]) <= float(lay["stand"]["zone"]):
		return "stand"
	return "ground"


## 운반자 한 명이 손을 놓는다. 들려 있었다면 그 자리에 내려놓는다
static func _release_holder(s: Dictionary, p: Dictionary, fx: Array) -> Dictionary:
	if p["holding"] == null:
		return s
	var handles: Array = (s["handles"] as Array).duplicate()
	handles[int(p["holding"])] = null
	var place: String = _place_for(s)
	var crate: Dictionary = JS.with_(s["crate"], {"lifted": false, "place": place})
	var players: Array = []
	for q: Dictionary in s["players"]:
		players.append(JS.with_(q, {"holding": null}) if q["id"] == p["id"] else q)
	fx.append({"type": "release", "playerId": p["id"], "place": place})
	var delivered: bool = s["delivered"]
	if place == "bench":
		var all_free: Array = []
		for q: Dictionary in players:
			all_free.append(JS.with_(q, {"holding": null}))
		players = all_free
		handles[0] = null
		handles[1] = null
		var b: Dictionary = layout_of(s)["bench"]
		if float(b["yawTolerance"]) < PI:
			crate = JS.with_(crate, {"x": b["x"], "z": b["z"], "yaw": b["yaw"]})
		delivered = true
		fx.append({"type": "delivered"})
	return JS.with_(s, {"players": players, "handles": handles, "crate": crate, "delivered": delivered})


# ── 운반 이동 ───────────────────────────────────────────


static func _crate_fits(s: Dictionary, c: Dictionary, carriers: Array) -> bool:
	var world: Array = _world_colliders(s)
	var o: Dictionary = crate_obb(c)
	for w: Dictionary in world:
		if Collision.obb_overlaps(o, w):
			return false
	if s.has("route") and Collision.obb_overlaps(o, DataCh2.box_collider(s["route"]["box"])):
		return false
	var free: Array = []
	for q: Dictionary in s["players"]:
		if q["connected"] and q["holding"] == null:
			free.append(q)
	for q: Dictionary in free:
		if Collision.obb_overlaps(o, Collision.circle(q["x"], q["z"], ELF_R)):
			return false
	var b: Dictionary = layout_of(s)["bounds"]
	var mnx: float = b["minX"]
	var mxx: float = b["maxX"]
	var mnz: float = b["minZ"]
	var mxz: float = b["maxZ"]
	for corner: Dictionary in Collision.obb_corners(o):
		var cx: float = corner["x"]
		var cz: float = corner["z"]
		if cx < mnx or cx > mxx or cz < mnz or cz > mxz:
			return false
	for h: int in [0, 1]:
		if carriers[h] == null or str(carriers[h]) == "":
			continue
		var g: Dictionary = grip_pos(c, h)
		var gx: float = g["x"]
		var gz: float = g["z"]
		if gx - ELF_R < mnx or gx + ELF_R > mxx or gz - ELF_R < mnz or gz + ELF_R > mxz:
			return false
		for w: Dictionary in world:
			if Collision.overlaps(g, ELF_R, w):
				return false
		if s.has("route") and Collision.overlaps(g, ELF_R, DataCh2.box_collider(s["route"]["box"])):
			return false
		for q: Dictionary in free:
			if XZ.hypot(float(q["x"]) - gx, float(q["z"]) - gz) < ELF_R * 2.0:
				return false
	return true


static func _input_move(inputs: Dictionary, id: Variant) -> Dictionary:
	var inp: Dictionary = inputs.get(id, {})
	return inp.get("move", {"x": 0.0, "y": 0.0})


static func _move_crate(s: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var id0: Variant = s["handles"][0]
	var id1: Variant = s["handles"][1]
	if id0 == null or id1 == null or not s["crate"]["lifted"]:
		return s
	var step: float = CARRY_SPEED * dt
	var u: Array[Dictionary] = []
	for id: Variant in [id0, id1]:
		var m: Dictionary = _input_move(inputs, id)
		var g: Dictionary = ScreenSpace.screen_to_ground(m, PI / 4.0)
		u.append({"x": float(g["x"]) * step, "z": float(g["z"]) * step, "len": XZ.hypot(g["x"], g["z"])})
	var u0: Dictionary = u[0]
	var u1: Dictionary = u[1]
	if float(u0["len"]) < 1e-3 and float(u1["len"]) < 1e-3:
		return s
	var cur: Dictionary = s["crate"]
	var h0: Dictionary = grip_pos(cur, 0)
	var h1: Dictionary = grip_pos(cur, 1)
	var carriers: Array = [id0, id1]
	var cx0: float = cur["x"]
	var cz0: float = cur["z"]
	var cyaw: float = cur["yaw"]

	if float(u0["len"]) < 1e-3 or float(u1["len"]) < 1e-3:
		# 한쪽이 멈춤 → 멈춘 손잡이를 축으로 돈다
		var pivot_is0: bool = float(u0["len"]) < 1e-3
		var pivot: Dictionary = h0 if pivot_is0 else h1
		var mover: Dictionary = (
			XZ.of(float(h1["x"]) + float(u1["x"]), float(h1["z"]) + float(u1["z"]))
			if pivot_is0
			else XZ.of(float(h0["x"]) + float(u0["x"]), float(h0["z"]) + float(u0["z"]))
		)
		var tx: float = float(mover["x"]) - float(pivot["x"]) if pivot_is0 else float(pivot["x"]) - float(mover["x"])
		var tz: float = float(mover["z"]) - float(pivot["z"]) if pivot_is0 else float(pivot["z"]) - float(mover["z"])
		var target: float = atan2(tx, tz)
		var sgn: float = 1.0 if pivot_is0 else -1.0
		var d: float = JS.angle_delta(target, cyaw)
		for k: float in [1.0, 0.5, 0.25, 0.125]:
			var yaw: float = cyaw + d * k
			var a: Dictionary = axis_of(yaw)
			var t: Dictionary = {
				"x": float(pivot["x"]) + float(a["x"]) * GRIP * sgn,
				"z": float(pivot["z"]) + float(a["z"]) * GRIP * sgn,
				"yaw": yaw,
			}
			if _fits(s, cur, t, carriers):
				return _done(s, cur, t)
		return s

	# 둘 다 움직임 → 두 손잡이 목표의 가운데·방향으로 맞춘다
	var p0x: float = float(h0["x"]) + float(u0["x"])
	var p0z: float = float(h0["z"]) + float(u0["z"])
	var p1x: float = float(h1["x"]) + float(u1["x"])
	var p1z: float = float(h1["z"]) + float(u1["z"])
	var cx: float = (p0x + p1x) / 2.0
	var cz: float = (p0z + p1z) / 2.0
	var ttx: float = p1x - p0x
	var ttz: float = p1z - p0z
	var l: float = XZ.hypot(ttx, ttz)
	var nyaw: float = atan2(ttx, ttz) if l > 1e-6 else cyaw
	var tries: Array[Dictionary] = [
		{"x": cx, "z": cz, "yaw": nyaw},
		{"x": cx, "z": cz0, "yaw": cyaw},
		{"x": cx0, "z": cz, "yaw": cyaw},
		{"x": cx0, "z": cz0, "yaw": nyaw},
	]
	var kk: float = 0.5
	while kk > 0.05:
		tries.append({"x": cx0 + (cx - cx0) * kk, "z": cz0 + (cz - cz0) * kk, "yaw": cyaw + JS.angle_delta(nyaw, cyaw) * kk})
		kk /= 2.0
	for t: Dictionary in tries:
		if _fits(s, cur, t, carriers):
			return _done(s, cur, t)
	return s


static func _fits(s: Dictionary, cur: Dictionary, t: Dictionary, carriers: Array) -> bool:
	if float(t["x"]) == float(cur["x"]) and float(t["z"]) == float(cur["z"]) and float(t["yaw"]) == float(cur["yaw"]):
		return false
	return _crate_fits(s, t, carriers)


static func _done(s: Dictionary, cur: Dictionary, t: Dictionary) -> Dictionary:
	var crate: Dictionary = JS.with_(cur, t)
	crate["place"] = "ground"
	return JS.with_(s, {"crate": crate})


## 운반자를 손잡이 위치에 붙이고 상자 쪽을 보게 한다
static func _snap_carriers(s: Dictionary, before: Dictionary) -> Dictionary:
	var c: Dictionary = s["crate"]
	var moved: bool = float(before["x"]) != float(c["x"]) or float(before["z"]) != float(c["z"]) or float(before["yaw"]) != float(c["yaw"])
	var players: Array = []
	for p: Dictionary in s["players"]:
		if p["holding"] == null:
			players.append(p)
			continue
		var g: Dictionary = grip_pos(c, int(p["holding"]))
		(
			players
			. append(
				(
					JS
					. with_(
						p,
						{
							"x": g["x"],
							"z": g["z"],
							"facing": atan2(float(c["x"]) - float(g["x"]), float(c["z"]) - float(g["z"])),
							"moving": moved and _dist(p, g) > 1e-6,
						}
					)
				)
			)
		)
	return JS.with_(s, {"players": players})


static func _map_player(s: Dictionary, id: Variant, patch: Dictionary) -> Array:
	var out: Array = []
	for q: Dictionary in s["players"]:
		out.append(JS.with_(q, patch) if q["id"] == id else q)
	return out


# ── 한 틱 ───────────────────────────────────────────────


## inputs: { playerId: {move:{x,y}, actionDown, actionHeld, aimYaw?} } → {state, events}
static func step(state: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var fx: Array = []
	var s: Dictionary = state

	# 1) 행동: 플레이어 ID 순서로 하나씩, 매번 현재 상태로 다시 검사한다.
	var changed: Dictionary = {}
	for p0: Dictionary in state["players"]:
		var inp: Dictionary = inputs.get(p0["id"], {})
		if not inp.get("actionDown", false):
			continue
		var p: Dictionary = JS.find_by(s["players"], "id", p0["id"])
		var a: Dictionary = plan_action(s, p["id"])
		var kind: String = a["kind"]
		if (kind == "grab" or kind == "handover") and changed.has(int(a["handle"])):
			continue
		if kind == "grab" or kind == "handover":
			changed[int(a["handle"])] = true
		if kind == "grab":
			var h: int = a["handle"]
			var g: Dictionary = grip_pos(s["crate"], h)
			var handles: Array = (s["handles"] as Array).duplicate()
			handles[h] = p["id"]
			s = JS.with_(s, {"handles": handles, "players": _map_player(s, p["id"], {"holding": h, "x": g["x"], "z": g["z"]})})
			fx.append({"type": "grab", "playerId": p["id"], "handle": h})
		elif kind == "handover":
			var h: int = a["handle"]
			var from_id: Variant = s["handles"][h]
			var g: Dictionary = grip_pos(s["crate"], h)
			var handles: Array = (s["handles"] as Array).duplicate()
			handles[h] = p["id"]
			var players: Array = []
			for q: Dictionary in s["players"]:
				if q["id"] == p["id"]:
					players.append(JS.with_(q, {"holding": h, "x": g["x"], "z": g["z"]}))
				elif q["id"] == from_id:
					players.append(JS.with_(q, {"holding": null, "x": p["x"], "z": p["z"]}))
				else:
					players.append(q)
			s = JS.with_(s, {"handles": handles, "players": players})
			fx.append({"type": "handover", "from": from_id, "to": p["id"], "handle": h})
		elif kind == "release":
			s = _release_holder(s, p, fx)
		elif kind == "climb" and s.has("route"):
			var to: Dictionary = _climb_target(s, p)
			var b: Dictionary = s["route"]["box"]
			var climb: Dictionary = {
				"id": p["id"],
				"t": 0.0,
				"fx": p["x"],
				"fz": p["z"],
				"tx": to["x"],
				"tz": to["z"],
				"bx": to["x"],
				"bz": b["z"],
				"out": float(p["z"]) < float(DataCh2.CH2["fence"]["z"]),
			}
			s = JS.with_(s, {"route": JS.with_(s["route"], {"climb": climb})})
			fx.append({"type": "climb", "playerId": p["id"]})
		elif kind == "push" and s.has("route"):
			var b: Dictionary = _brace_spot(s, p)
			var at: Dictionary = brace_spot_pos(s["route"]["box"], b)
			var brace: Array = (s["route"]["brace"] as Array).duplicate()
			brace.append(b)
			s = (
				JS
				. with_(
					s,
					{
						"route": JS.with_(s["route"], {"brace": brace}),
						"players":
						_map_player(s, p["id"], {"x": at["x"], "z": at["z"], "facing": atan2(b["dx"], b["dz"]), "moving": false}),
					}
				)
			)
			fx.append({"type": "brace", "playerId": p["id"]})
		elif kind == "search" and s.has("route"):
			s = JS.with_(s, {"route": JS.with_(s["route"], {"key": {"at": "held", "id": p["id"]}})})
			fx.append({"type": "keyFound", "playerId": p["id"]})
		elif kind == "pickKey" and s.has("route"):
			s = JS.with_(s, {"route": JS.with_(s["route"], {"key": {"at": "held", "id": p["id"]}})})
			fx.append({"type": "keyPicked", "playerId": p["id"]})
		elif kind == "throwKey" and s.has("route"):
			var aim: Dictionary = key_aim(s, p, inp.get("aimYaw"))
			var yaw: float = atan2(float(aim["x"]) - float(p["x"]), float(aim["z"]) - float(p["z"]))
			var key: Dictionary = {
				"at": "flying",
				"by": p["id"],
				"fx": p["x"],
				"fz": p["z"],
				"tx": aim["x"],
				"tz": aim["z"],
				"t": 0.0,
				"catcher": aim["catcher"],
			}
			s = JS.with_(s, {"route": JS.with_(s["route"], {"key": key}), "players": _map_player(s, p["id"], {"facing": yaw})})
			fx.append({"type": "keyThrown", "playerId": p["id"]})
		elif kind == "unlock" and s.has("route"):
			var lock: Dictionary = DataCh2.CH2["lock"]
			s = (
				JS
				. with_(
					s,
					{
						"route": JS.with_(s["route"], {"key": {"at": "lock"}, "unlock": {"id": p["id"], "t": 0.0}}),
						"players": _map_player(s, p["id"], {"x": lock["x"], "z": lock["standZ"], "facing": 0.0, "moving": false}),
					}
				)
			)
			fx.append({"type": "unlock", "playerId": p["id"]})
		elif kind == "latch":
			s = JS.with_(s, {"door": JS.with_(s["door"], {"latched": true})})
			fx.append({"type": "latched", "playerId": p["id"]})
		elif kind == "door":
			s = JS.with_(s, {"door": JS.with_(s["door"], {"openTimer": DOOR_OPEN_SEC})})

	# 1-1) 2장 울타리문: 함께 밀기 · 담 넘기 · 열쇠 날기 · 자물쇠 열기
	if s.has("route"):
		s = _step_route(s, dt, fx)

	# 2) 두 손잡이가 다 잡히면 든다(작업대에 놓인 뒤에는 들지 않는다)
	if s["handles"][0] != null and s["handles"][1] != null and not s["crate"]["lifted"] and not s["delivered"]:
		var tired: bool = false
		for p: Dictionary in s["players"]:
			if p["holding"] != null and float(p["stamina"]) <= 0.0:
				tired = true
		if not tired:
			s = JS.with_(s, {"crate": JS.with_(s["crate"], {"lifted": true})})
			fx.append({"type": "lift"})

	# 3) 운반
	var before: Dictionary = s["crate"]
	s = _move_crate(s, inputs, dt)
	s = _snap_carriers(s, before)

	# 4) 맨몸 요정 이동
	s = _move_free(s, inputs, dt)

	# 5) 체력: 무게를 든 사람만 준다. 0이면 그 자리에 내려놓는다
	var lifted: bool = s["crate"]["lifted"]
	var players: Array = []
	for p: Dictionary in s["players"]:
		var bearing: bool = p["holding"] != null and lifted
		var st: float = p["stamina"]
		var stamina: float = maxf(0.0, st - STAMINA_DRAIN * dt) if bearing else minf(STAMINA_MAX, st + STAMINA_REGEN * dt)
		players.append(p if stamina == st else JS.with_(p, {"stamina": stamina}))
	s = JS.with_(s, {"players": players})
	for p: Dictionary in players:
		if p["holding"] != null and s["crate"]["lifted"] and float(p["stamina"]) <= 0.0:
			fx.append({"type": "exhausted", "playerId": p["id"]})
			s = _release_holder(s, p, fx)

	# 6) 덧문
	s = _update_door(s, inputs, dt, fx)

	# 7) 공간 확정(한 번만)
	s = _maybe_commit(s, fx)
	return {"state": s, "events": fx}


static func _step_route(s: Dictionary, dt: float, fx: Array) -> Dictionary:
	var ch2: Dictionary = DataCh2.CH2
	var r: Dictionary = s["route"]
	# 같은 면에 손을 댄 요정이 다 모이면 함께 민다
	if r["push"] == null and (r["brace"] as Array).size() > 0:
		var need: int = pushers_needed(s)
		for b: Dictionary in r["brace"]:
			var team: Array = []
			for q: Dictionary in r["brace"]:
				if float(q["dx"]) == float(b["dx"]) and float(q["dz"]) == float(b["dz"]):
					team.append(q)
			if team.size() < need:
				continue
			var ids: Array = []
			for q: Dictionary in team:
				ids.append(q["id"])
			var goal: Dictionary = _push_goal(s, b["dx"], b["dz"], ids)
			if goal.is_empty():
				continue
			var rest: Array = []
			for q: Dictionary in r["brace"]:
				if not team.has(q):
					rest.append(q)
			var who: Array = []
			for q: Dictionary in team:
				who.append({"id": q["id"], "lat": q["lat"]})
			var push: Dictionary = {
				"t": 0.0,
				"bx": r["box"]["x"],
				"bz": r["box"]["z"],
				"nbx": goal["x"],
				"nbz": goal["z"],
				"dx": b["dx"],
				"dz": b["dz"],
				"who": who,
			}
			r = JS.with_(r, {"brace": rest, "push": push})
			fx.append({"type": "boxPushed"})
			break
	if r["climb"] != null:
		var c: Dictionary = r["climb"]
		var t: float = float(c["t"]) + dt / float(ch2["climbSec"])
		var cp: Dictionary = climb_pose(JS.with_(c, {"t": t}))
		var facing: float = 0.0 if c["out"] else PI
		s = JS.with_(s, {"players": _map_player(s, c["id"], {"x": cp["x"], "z": cp["z"], "facing": facing, "moving": false})})
		r = JS.with_(r, {"climb": null if t >= 1.0 else JS.with_(c, {"t": t})})
	if r["push"] != null:
		var ps: Dictionary = r["push"]
		var t: float = float(ps["t"]) + dt / PUSH_SEC
		var pp: Dictionary = push_pose(JS.with_(ps, {"t": t}))
		var ids: Array = []
		for w: Dictionary in ps["who"]:
			ids.append(w["id"])
		var blocked: bool = false
		var bc: Dictionary = DataCh2.box_collider(pp["box"])
		for q: Dictionary in s["players"]:
			if q["connected"] and not ids.has(q["id"]) and Collision.overlaps(q, ELF_R, bc):
				blocked = true
		var now: Dictionary = pp
		if blocked:
			var bx: Variant = r["box"]["x"]
			var bz: Variant = r["box"]["z"]
			now = push_pose(JS.with_(ps, {"nbx": bx, "nbz": bz, "bx": bx, "bz": bz, "t": 1.0}))
		var facing: float = atan2(ps["dx"], ps["dz"])
		var players: Array = []
		for q: Dictionary in s["players"]:
			var e: Dictionary = JS.find_by(now["elves"], "id", q["id"])
			players.append(q if e.is_empty() else JS.with_(q, {"x": e["x"], "z": e["z"], "facing": facing, "moving": false}))
		s = JS.with_(s, {"players": players})
		r = JS.with_(r, {"box": now["box"], "push": null if (t >= 1.0 or blocked) else JS.with_(ps, {"t": t})})
	# 손을 댄 채 기다리는 요정: 친구가 나가면(연결 끊김) 손을 뗀다
	if (r["brace"] as Array).size() > 0:
		var live: Array = []
		for b: Dictionary in r["brace"]:
			var q: Dictionary = JS.find_by(s["players"], "id", b["id"])
			if not q.is_empty() and q["connected"]:
				live.append(b)
		if live.size() != (r["brace"] as Array).size():
			r = JS.with_(r, {"brace": live})
	if r["key"]["at"] == "flying":
		var k: Dictionary = r["key"]
		var kt: Dictionary = ch2["keyThrow"]
		var t: float = float(k["t"]) + dt / float(kt["sec"])
		var c: Dictionary = {}
		if k["catcher"] != null:
			var q: Dictionary = JS.find_by(s["players"], "id", k["catcher"])
			if not q.is_empty() and q["connected"]:
				c = q
		var tx: float = float(c["x"]) if not c.is_empty() else float(k["tx"])
		var tz: float = float(c["z"]) if not c.is_empty() else float(k["tz"])
		if t < 1.0:
			r = JS.with_(r, {"key": JS.with_(k, {"t": t, "tx": tx, "tz": tz})})
		elif (
			not c.is_empty()
			and c["holding"] == null
			and r["climb"] == null
			and XZ.hypot(float(c["x"]) - tx, float(c["z"]) - tz) <= float(kt["catchR"])
		):
			r = JS.with_(r, {"key": {"at": "held", "id": c["id"]}})
			fx.append({"type": "keyCaught", "playerId": c["id"]})
		else:
			var kfx: float = k["fx"]
			var kfz: float = k["fz"]
			var g: Dictionary = _free_ground(s, XZ.of(kfx, kfz), atan2(tx - kfx, tz - kfz), XZ.hypot(tx - kfx, tz - kfz))
			r = JS.with_(r, {"key": {"at": "ground", "x": g["x"], "z": g["z"]}})
			fx.append({"type": "keyLanded"})
	if r["unlock"] != null:
		var u: Dictionary = r["unlock"]
		var t: float = float(u["t"]) + dt / float(ch2["unlockSec"])
		if not r["gateOpen"] and t >= float(ch2["unlockOpen"]):
			r = JS.with_(r, {"gateOpen": true})
			fx.append({"type": "gateOpened"})
		r = JS.with_(r, {"unlock": null if t >= 1.0 else JS.with_(u, {"t": t})})
	return JS.with_(s, {"route": r})


## 맨몸 요정 이동(상자·운반자·작업대·닫힌 문에 막힌다)
static func _move_free(s: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var lay: Dictionary = layout_of(s)
	var free_blockers: Array = _world_colliders(s)
	if lay.get("benchCollider") != null:
		free_blockers.append(lay["benchCollider"])
	free_blockers.append(crate_obb(s["crate"]))
	for c: Dictionary in s["players"]:
		if c["holding"] != null:
			free_blockers.append(Collision.circle(c["x"], c["z"], ELF_R))
	var busy: Array = []
	var braced: Array = []
	if s.has("route"):
		var r: Dictionary = s["route"]
		if r["climb"] != null:
			busy.append(r["climb"]["id"])
		if r["unlock"] != null:
			busy.append(r["unlock"]["id"])
		if r["push"] != null:
			for w: Dictionary in r["push"]["who"]:
				busy.append(w["id"])
		for b: Dictionary in r["brace"]:
			braced.append(b["id"])
	var moved: Array = []
	for p: Dictionary in s["players"]:
		if p["holding"] != null or not p["connected"] or busy.has(p["id"]):
			moved.append(p)
			continue
		var m: Dictionary = _input_move(inputs, p["id"])
		var g: Dictionary = ScreenSpace.screen_to_ground(m, PI / 4.0)
		var gx: float = g["x"]
		var gz: float = g["z"]
		if XZ.hypot(gx, gz) == 0.0:
			moved.append(JS.with_(p, {"moving": false}) if p["moving"] else p)
			continue
		if braced.has(p["id"]) and s.has("route"):
			var keep: Array = []
			for b: Dictionary in s["route"]["brace"]:
				if b["id"] != p["id"]:
					keep.append(b)
			s = JS.with_(s, {"route": JS.with_(s["route"], {"brace": keep})})
		var blockers: Array = free_blockers
		if s.has("route"):
			blockers = free_blockers.duplicate()
			blockers.append(DataCh2.box_collider(s["route"]["box"]))
		var nxt: Dictionary = Collision.move_circle(p, XZ.of(gx * FREE_SPEED * dt, gz * FREE_SPEED * dt), ELF_R, blockers, lay["bounds"])
		moved.append(JS.with_(p, {"x": nxt["x"], "z": nxt["z"], "facing": atan2(gx, gz), "moving": true}))
	return JS.with_(s, {"players": moved})


static func _update_door(s: Dictionary, inputs: Dictionary, dt: float, fx: Array) -> Dictionary:
	var lay: Dictionary = layout_of(s)
	if not lay.has("door") or s.has("route"):
		return s
	var door: Dictionary = lay["door"]
	var held: bool = false
	for p: Dictionary in s["players"]:
		var inp: Dictionary = inputs.get(p["id"], {})
		if p["connected"] and p["holding"] == null and inp.get("actionHeld", false) and _dist(p, door) <= DOOR_RANGE:
			held = true
	var open_timer: float = maxf(0.0, float(s["door"]["openTimer"]) - dt)
	var frame: Dictionary = Collision.box(door["x"], door["z"], float(door["halfGap"]) + 0.2, 0.7)
	var occupied: bool = Collision.obb_overlaps(crate_obb(s["crate"]), frame)
	for p: Dictionary in s["players"]:
		if p["connected"] and Collision.overlaps(p, ELF_R, frame):
			occupied = true
	var open: bool = s["door"]["latched"] or held or open_timer > 0.0 or (s["door"]["open"] and occupied)
	if open != bool(s["door"]["open"]):
		fx.append({"type": "doorOpened" if open else "doorClosed"})
	return JS.with_(s, {"door": JS.with_(s["door"], {"openTimer": open_timer, "held": held, "open": open})})


## 연결 중인 팀원 전원과 재봉틀이 통로 끝을 넘었는가
static func all_passed(s: Dictionary) -> bool:
	var lay: Dictionary = layout_of(s)
	if not lay.has("spaces"):
		return false
	var z: float = lay["spaces"]["boundaryZ"]
	var people: Array = []
	for p: Dictionary in s["players"]:
		if p["connected"]:
			people.append(p)
	if people.is_empty():
		return false
	for p: Dictionary in people:
		if float(p["z"]) >= z:
			return false
	for c: Dictionary in Collision.obb_corners(crate_obb(s["crate"])):
		if float(c["z"]) >= z:
			return false
	return true


static func _maybe_commit(s: Dictionary, fx: Array) -> Dictionary:
	if s["space"] != "yard" or not all_passed(s):
		return s
	var transition: float = float(s["transition"]) + 1.0
	fx.append({"type": "spaceCommitted", "space": "workshop", "transition": transition})
	return JS.with_(s, {"space": "workshop", "transition": transition})


## 연결이 끊긴 요정: 손잡이를 놓고(상자는 그 자리에) 공간 판정에서 뺀다
static func player_left(s: Dictionary, player_id: String) -> Dictionary:
	var fx: Array = []
	var p: Dictionary = JS.find_by(s["players"], "id", player_id)
	if p.is_empty():
		return {"state": s, "events": fx}
	var nxt: Dictionary = _release_holder(s, p, fx)
	nxt = JS.with_(nxt, {"players": _map_player(nxt, player_id, {"connected": false, "holding": null})})
	nxt = _maybe_commit(nxt, fx)
	return {"state": nxt, "events": fx}


## 체력 25% 이하로 무게를 든 운반자(교대 표시 대상)
static func needs_swap(s: Dictionary, p: Dictionary) -> bool:
	return p["holding"] != null and s["crate"]["lifted"] and float(p["stamina"]) <= STAMINA_WARN


## 연결이 끊겼던 요정이 다시 들어왔다
static func player_rejoined(s: Dictionary, player_id: String) -> Dictionary:
	var i: int = JS.index_by(s["players"], "id", player_id)
	if i < 0:
		return s
	var p: Dictionary = s["players"][i]
	if p["connected"]:
		return s
	var pos: Dictionary = XZ.of(p["x"], p["z"])
	var lay: Dictionary = layout_of(s)
	if lay.has("spaces") and s["space"] == "workshop" and float(p["z"]) >= float(lay["spaces"]["boundaryZ"]):
		pos = WORKSHOP_SAFE[i % WORKSHOP_SAFE.size()]
	var patch: Dictionary = {"x": pos["x"], "z": pos["z"], "connected": true, "holding": null, "moving": false}
	return JS.with_(s, {"players": _map_player(s, player_id, patch)})
