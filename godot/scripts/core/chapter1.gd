# 1장 규칙(웹판 src/core/chapter1.ts를 1:1로 옮김). 방장만 계산한다.
# - 두 요정이 유나의 선물을 하나씩 들고 시작한다. 갈림길 동네에서 유나네 나무 대문을 열고 앞마당에 들어선다.
# - 유나는 창가에서 손전등으로 앞마당을 천천히 좌우로 훑는다(2026-12-21 사용자 결정: 너무 민감해서 보는 곳을 빛으로 보여 준다).
#   빛 안에서 BEAM.seenSec초 넘게 움직이면 들키고, 빛 밖이나 엄폐물 뒤에 앉아 있으면 괜찮다.
#   상태에 "beam": true가 있을 때만(Godot 장면이 켠다). 없으면 웹판과 같은 옛 규칙(움직이면 바로 들킴) — 웹판 기록 대조용
# - 눈더미에서 뭉친 눈뭉치로 초인종·양동이·창문을 맞혀 유나 시선을 돌린다. 현관에 두 선물을 놓고 물러나면 완료.
class_name Chapter1
extends RefCounted

const _D: String = "data_chapter1"
const CAMERA_YAW: float = PI / 4.0
const DOOR_GRACE: float = 0.4
const CAUGHT_PAUSE: float = 1.6
const _CAUGHT_SWAP: float = 0.8
const LOOK_GRACE: float = 0.3
const CROUCH_SPEED: float = 0.5
const SNOW_REACH: float = 0.9
## 유나 손전등(길 좌표 각도, 0 = 창에서 대문 쪽 정면, + = t가 커지는 쪽): 가운데 mid에서 ±amp를 period초마다 한 번 오가며 훑는다.
## half = 빛의 반각. 빛 안에서 seenSec초 넘게 움직이면 들킨다(빛 밖으로 나가면 두 배 빠르게 잊는다)
const BEAM: Dictionary = {"half": 0.4, "mid": -0.05, "amp": 0.85, "period": 9.0, "seenSec": 0.45}

static var BLIND: Dictionary = GameData.get_value(_D, "BLIND")
static var DELIVERY_MAT: Dictionary = GameData.get_value(_D, "DELIVERY_MAT")
static var GIFT_OFFSETS: Array = GameData.get_value(_D, "GIFT_OFFSETS")
static var CH1_BOUNDS: Dictionary = GameData.get_value(_D, "CH1_BOUNDS")
static var CH1_START: Dictionary = GameData.get_value(_D, "CH1_START")
static var COVERS: Array = GameData.get_value(_D, "COVERS")
static var DOORBELL: Dictionary = GameData.get_value(_D, "DOORBELL")
static var BUCKET: Dictionary = GameData.get_value(_D, "BUCKET")
static var DOOR_EYE: Dictionary = GameData.get_value(_D, "DOOR_EYE")
static var DOOR_TRIP: Dictionary = GameData.get_value(_D, "DOOR_TRIP")
static var PEER: Dictionary = GameData.get_value(_D, "PEER")
static var SENSOR_ZONE: float = GameData.num(_D, "SENSOR_ZONE")
static var PORCH_SWITCH: Dictionary = GameData.get_value(_D, "PORCH_SWITCH")
static var WINDOW_TARGET: Dictionary = GameData.get_value(_D, "WINDOW_TARGET")
static var THROW: Dictionary = GameData.get_value(_D, "THROW")
static var OUTSIDE_GATE: Dictionary = GameData.get_value(_D, "OUTSIDE_GATE")
static var PORCH: Dictionary = GameData.get_value(_D, "PORCH")
static var YUNA_EYE: Dictionary = GameData.get_value(_D, "YUNA_EYE")

static var YUNA_AWAY: float = float(DOOR_TRIP["toDoor"]) + float(DOOR_TRIP["atDoor"]) + float(DOOR_TRIP["back"])
static var TARGETS: Array = [
	JS.with_({"id": "doorbell"}, DOORBELL), JS.with_({"id": "bucket"}, BUCKET), JS.with_({"id": "window"}, WINDOW_TARGET)
]
static var COLLIDERS_SHUT: Array = DataCh1.ch1_colliders(false)
static var COLLIDERS_OPEN: Array = DataCh1.ch1_colliders(true)
static var WORLD_SHUT: Dictionary = {"colliders": COLLIDERS_SHUT, "bounds": CH1_BOUNDS, "cameraYaw": CAMERA_YAW}
static var WORLD_OPEN: Dictionary = {"colliders": COLLIDERS_OPEN, "bounds": CH1_BOUNDS, "cameraYaw": CAMERA_YAW}


static func _num(v: Variant, dflt: float = 0.0) -> float:
	return dflt if v == null else float(v)


static func _truthy(v: Variant) -> bool:
	if v == null:
		return false
	if v is bool:
		return v
	if v is float or v is int:
		return v != 0
	if v is String:
		return v != ""
	return true


static func _colliders_of(s: Dictionary) -> Array:
	return COLLIDERS_OPEN if s["gateOpen"] else COLLIDERS_SHUT


## 던지면 떨어질 곳(조준한 쪽 과녁 → 가는 길의 벽 → 앞 눈밭)
static func aim_throw(s: Dictionary, p: Dictionary) -> Dictionary:
	var yaw: float = _num(p.get("aimYaw"), p["facing"])
	var px: float = p["x"]
	var pz: float = p["z"]
	var best: float = THROW["assist"]
	var pick: Dictionary = {}
	for tg: Dictionary in TARGETS:
		var c: Dictionary = DataLane.w(tg["s"], tg["t"])
		var d: float = XZ.hypot(float(c["x"]) - px, float(c["z"]) - pz)
		if d < float(THROW["min"]) or d > float(THROW["max"]):
			continue
		var to_c: float = atan2(float(c["x"]) - px, float(c["z"]) - pz)
		var a: float = absf(atan2(sin(to_c - yaw), cos(to_c - yaw)))
		if a < best:
			best = a
			pick = tg
	if not pick.is_empty():
		var c: Dictionary = DataLane.w(pick["s"], pick["t"])
		return {
			"x": c["x"],
			"z": c["z"],
			"y": pick["y"],
			"dist": XZ.hypot(float(c["x"]) - px, float(c["z"]) - pz),
			"target": pick["id"],
			"wall": false,
		}
	var walls: Array = COLLIDERS_OPEN if s["gateOpen"] else COLLIDERS_SHUT
	var dx: float = sin(yaw)
	var dz: float = cos(yaw)
	var free: float = THROW["free"]
	var d2: float = 0.7
	while d2 <= free:
		var q: Dictionary = XZ.of(px + dx * d2, pz + dz * d2)
		for w: Dictionary in walls:
			if Collision.overlaps(q, 0.08, w):
				var back: float = maxf(0.5, d2 - 0.12)
				return {"x": px + dx * back, "z": pz + dz * back, "y": 0.9, "dist": back, "target": null, "wall": true}
		d2 += 0.15
	return {"x": px + dx * free, "z": pz + dz * free, "y": 0, "dist": free, "target": null, "wall": false}


static func target_at(p: Dictionary) -> Variant:
	for tg: Dictionary in TARGETS:
		var c: Dictionary = DataLane.w(tg["s"], tg["t"])
		if XZ.hypot(float(p["x"]) - float(c["x"]), float(p["z"]) - float(c["z"])) <= float(tg["r"]):
			return tg["id"]
	return null


## 창가의 유나는 늘 창밖을 본다
static func gaze_at(t: float, _seed: Variant) -> Dictionary:
	var span: float = 1000.0
	var u: float = maxf(0.0, t)
	return {"phase": "look", "k": u / (u + span), "left": span}


static func gaze_of(s: Dictionary) -> Dictionary:
	var peer: float = _num(s.get("peer"))
	var away: float = s["yunaAway"]
	if away <= 0.0 and peer > 0.0:
		return {"phase": "peerLeft" if s.get("focus") == "doorbell" else "peer", "k": 1.0 - peer / float(PEER["sec"]), "left": peer}
	if away > 0.0:
		var u: float = YUNA_AWAY - away
		var to_door: float = DOOR_TRIP["toDoor"]
		var at_door: float = DOOR_TRIP["atDoor"]
		if u >= to_door and u < to_door + at_door:
			return {"phase": "door", "k": (u - to_door) / at_door, "left": to_door + at_door - u}
		return {"phase": "gone", "k": 1.0 - away / YUNA_AWAY, "left": away}
	return gaze_at(float(s["time"]) - _num(s.get("gazeShift")), s.get("seed"))


static func _to_next_away(s: Dictionary) -> float:
	return s["time"]


static func _to_next_look(s: Dictionary) -> float:
	var t: float = s["time"]
	return t - (t - float(s["gazeShift"]))


## 지금 손전등이 향한 각도(길 좌표). 문 쪽으로 간 동안은 null
static func beam_angle(s: Dictionary) -> Variant:
	var g: Dictionary = gaze_of(s)
	if g["phase"] == "peer":
		return 0.55  # 양동이·창문 쪽을 내다본다
	if g["phase"] == "peerLeft":
		return -0.65  # 초인종 쪽을 내다본다
	if g["phase"] != "look" or not _truthy(s.get("beam")):
		return null
	var u: float = float(s["time"]) - _num(s.get("gazeShift"))
	return float(BEAM["mid"]) + float(BEAM["amp"]) * sin(TAU * u / float(BEAM["period"]))


## 길 좌표 각도 a로 비춘 손전등 빛 안에 있는가
static func in_beam(p: Dictionary, a: float) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	var ds: float = float(l["s"]) - float(YUNA_EYE["s"])
	var dt: float = float(l["t"]) - float(YUNA_EYE["t"])
	return absf(angle_difference(a, atan2(dt, -ds))) <= float(BEAM["half"])


static func near_sensor(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	return XZ.hypot(float(l["s"]) - float(PORCH["s"]), float(l["t"]) - float(PORCH["t"])) <= SENSOR_ZONE


static func hidden_from_window(p: Dictionary) -> bool:
	if not DataCh1.in_yunas_yard(p):
		return true
	var l: Dictionary = DataLane.to_lane(p)
	var s: float = l["s"]
	var t: float = l["t"]
	if s >= float(BLIND["s0"]) and t >= float(BLIND["t0"]) and t <= float(BLIND["t1"]):
		return true
	var crouching: bool = _truthy(p.get("crouching"))
	if crouching and DataCh1.in_entry_crawl(p):
		return true
	return _behind_cover(s, t, YUNA_EYE, crouching)


static func hidden_from_door(p: Dictionary) -> bool:
	if not DataCh1.in_yunas_yard(p):
		return true
	var l: Dictionary = DataLane.to_lane(p)
	return _behind_cover(l["s"], l["t"], DOOR_EYE, _truthy(p.get("crouching")))


static func _behind_cover(s: float, t: float, eye: Dictionary, crouching: bool) -> bool:
	if not crouching:
		return false
	var es: float = eye["s"]
	var et: float = eye["t"]
	var ds: float = s - es
	var dt: float = t - et
	var len2: float = ds * ds + dt * dt
	for c: Dictionary in COVERS:
		var cs: float = c["s"]
		var ct: float = c["t"]
		var u: float = ((cs - es) * ds + (ct - et) * dt) / len2
		if u <= 0.0 or u >= 1.0:
			continue
		var px: float = es + ds * u - cs
		var pt: float = et + dt * u - ct
		var behind: float = XZ.hypot(s - cs, t - ct)
		if XZ.hypot(px, pt) < float(c["r"]) and behind < float(c["r"]) + 1.9:
			return true
	return false


static func create_chapter1(player_ids: Array, seed: float = 1.0) -> Dictionary:
	var spawns: Array = CH1_START["spawns"]
	var players: Array = []
	for i: int in player_ids.size():
		var sp: Dictionary = spawns[i % spawns.size()]
		(
			players
			. append(
				{
					"id": player_ids[i],
					"x": sp["x"],
					"z": sp["z"],
					"facing": PI + PI / 4.0,
					"moving": false,
					"connected": true,
					"mapOpen": false,
				}
			)
		)
	var items: Array = []
	var start_items: Array = CH1_START["items"]
	for k: int in start_items.size():
		var it: Dictionary = start_items[k]
		var holder: Variant = player_ids[k] if k < player_ids.size() else null
		var sp: Dictionary = spawns[k % spawns.size()]
		(
			items
			. append(
				{
					"id": it["id"],
					"x": sp["x"] if holder != null else it["x"],
					"z": sp["z"] if holder != null else it["z"],
					"light": true,
					"carriedBy": holder,
				}
			)
		)
	return {
		"players": players,
		"items": items,
		"found": false,
		"time": 0,
		"seed": seed,
		"placed": [],
		"complete": false,
		"gateOpen": false,
		"gazeShift": 0,
		"yunaAway": 0,
		"caughtPause": 0,
		"caughtIds": [],
		"balls": [],
		"switchOff": 0,
		"lightOn": 0,
		"lightCool": 0,
		"peer": 0,
	}


## 잠깐 내려놓을 자리: 앞이 막히면 옆·뒤(없으면 빈 Dictionary)
static func _drop_around(s: Dictionary, p: Dictionary) -> Dictionary:
	for turn: float in [0.0, PI / 2.0, -PI / 2.0, PI]:
		var q: Dictionary = JS.with_(p, {"facing": float(p["facing"]) + turn})
		var a: Dictionary = Carry.plan_action(p["id"], q, s["items"], _colliders_of(s), CH1_BOUNDS)
		if a["kind"] == "drop":
			return XZ.of(a["x"], a["z"])
	return {}


static func near_snow_pile(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	for c: Dictionary in COVERS:
		if c["kind"] == "snowbank" and XZ.hypot(float(l["s"]) - float(c["s"]), float(l["t"]) - float(c["t"])) <= float(c["r"]) + SNOW_REACH:
			return true
	return false


static func plan_action(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["players"], "id", player_id)
	if p.is_empty() or not p["connected"] or s["complete"] or float(s["caughtPause"]) > 0.0:
		return {"kind": "none"}
	if p["mapOpen"]:
		return {"kind": "map", "open": false}
	var gate: Dictionary = DataCh1.gate_near(p)
	if not gate.is_empty() and not (gate["id"] == "yuna" and s["gateOpen"]):
		return {"kind": "gate", "gateId": gate["id"]}
	if _truthy(p.get("snowball")):
		return {"kind": "throw"}
	var yard: bool = DataCh1.in_yunas_yard(p)
	var l: Dictionary = DataLane.to_lane(p)
	if (
		yard
		and XZ.hypot(float(l["s"]) - float(PORCH_SWITCH["s"]), float(l["t"]) - float(PORCH_SWITCH["t"])) <= float(PORCH_SWITCH["reach"])
	):
		return {"kind": "porchSwitch"}
	var held: Dictionary = JS.find_by(s["items"], "carriedBy", player_id)
	if not held.is_empty():
		var on_stoop: bool = DataCh1.porch_ground_y(p) > 0.0 and absf(float(l["t"]) - float(PORCH["t"])) <= float(PORCH["ht"])
		if DataCh1.in_porch(p) or DataCh1.in_porch(Carry.drop_point(p)) or on_stoop:
			return {"kind": "place", "itemId": held["id"]}
		if not _drop_around(s, p).is_empty():
			return {"kind": "drop", "itemId": held["id"]}
		return {"kind": "blocked", "itemId": held["id"]}
	var cands: Array = []
	for i: Dictionary in s["items"]:
		if not (s["placed"] as Array).has(i["id"]):
			cands.append(i)
	var t: Variant = Carry.choose_target(p, cands)
	if t != null and XZ.dist(t, p) <= Carry.PICK_RANGE:
		return {"kind": "pick", "itemId": t["id"]}
	if yard:
		return {"kind": "snowball"} if near_snow_pile(p) else {"kind": "none"}
	return {"kind": "map", "open": true}


static func _map_players(s: Dictionary, id: Variant, patch: Dictionary) -> Array:
	var out: Array = []
	for q: Dictionary in s["players"]:
		out.append(JS.with_(q, patch) if q["id"] == id else q)
	return out


static func _map_items(s: Dictionary, id: Variant, patch: Dictionary) -> Array:
	var out: Array = []
	for i: Dictionary in s["items"]:
		out.append(JS.with_(i, patch) if i["id"] == id else i)
	return out


static func _erase(d: Dictionary, keys: Array) -> Dictionary:
	var o: Dictionary = d.duplicate()
	for k: String in keys:
		o.erase(k)
	return o


static func _catch(s: Dictionary, fx: Array, caught: Array, patch: Dictionary) -> Dictionary:
	for id: Variant in caught:
		fx.append({"type": "caught", "playerId": id})
	s = JS.with_(s, JS.with_({"caughtPause": CAUGHT_PAUSE, "caughtIds": caught}, patch))
	return JS.with_(s, {"gazeShift": _to_next_away(s)})


static func step(state: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var fx: Array = []
	var s: Dictionary = state
	# 0) 들킴 암전
	if float(s["caughtPause"]) > 0.0:
		var before: float = s["caughtPause"]
		var left: float = maxf(0.0, before - dt)
		s = JS.with_(s, {"caughtPause": left, "time": float(s["time"]) + dt, "gazeShift": float(s["gazeShift"]) + dt})
		if before > _CAUGHT_SWAP and left <= _CAUGHT_SWAP:
			var ids: Array = s["caughtIds"]
			var players: Array = []
			for p: Dictionary in s["players"]:
				var k: int = ids.find(p["id"])
				if k < 0:
					players.append(p)
					continue
				var side: float = 1.0 if k % 2 != 0 else -1.0
				var to: Dictionary = DataLane.w(float(OUTSIDE_GATE["s"]) - 0.3 * k, float(OUTSIDE_GATE["t"]) + side * 0.7 * ceilf(k / 2.0))
				var np: Dictionary = JS.with_(p, {"x": to["x"], "z": to["z"], "moving": false, "mapOpen": false, "facing": PI + PI / 4.0})
				players.append(_erase(np, ["charge", "aimYaw"]))
			s = JS.with_(s, {"players": players})
			var items: Array = []
			for i: Dictionary in s["items"]:
				if _truthy(i["carriedBy"]):
					var hp: Dictionary = JS.find_by(s["players"], "id", i["carriedBy"])
					items.append(JS.with_(i, XZ.of(hp["x"], hp["z"])))
				else:
					items.append(i)
			s = JS.with_(s, {"items": items})
		if left == 0.0:
			s = JS.with_(s, {"caughtIds": []})
		var still: Array = []
		for p: Dictionary in s["players"]:
			still.append(JS.with_(p, {"moving": false}) if p["moving"] else p)
		return {"state": JS.with_(s, {"players": still}), "events": fx}
	# 1) 행동
	for p: Dictionary in s["players"]:
		var pid: Variant = p["id"]
		var inp: Variant = inputs.get(pid)
		if inp == null or not _truthy(inp.get("actionDown")) or _truthy(inp.get("cancelThrow")):
			continue
		var a: Dictionary = plan_action(s, pid)
		var kind: String = a["kind"]
		if kind == "pick":
			s = JS.with_(s, {"items": Carry.apply_action(pid, s["items"], {"kind": "pick", "itemId": a["itemId"]})})
			fx.append({"type": "pick", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "place":
			var k: int = maxi(0, JS.index_by(CH1_START["items"], "id", a["itemId"]))
			var at: Dictionary = DataLane.w(DELIVERY_MAT["s"], float(DELIVERY_MAT["t"]) + float(GIFT_OFFSETS[k]))
			s = JS.with_(s, {"items": _map_items(s, a["itemId"], JS.with_(at, {"carriedBy": null}))})
			fx.append({"type": "drop", "playerId": pid, "itemId": a["itemId"]})
			if not (s["placed"] as Array).has(a["itemId"]):
				var placed: Array = (s["placed"] as Array).duplicate()
				placed.append(a["itemId"])
				s = JS.with_(s, {"placed": placed})
				fx.append({"type": "placed", "itemId": a["itemId"]})
		elif kind == "drop":
			var me: Dictionary = JS.find_by(s["players"], "id", pid)
			var at2: Dictionary = _drop_around(s, me)
			if not at2.is_empty():
				s = JS.with_(s, {"items": _map_items(s, a["itemId"], JS.with_(at2, {"carriedBy": null}))})
				fx.append({"type": "drop", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "gate":
			if a["gateId"] == "yuna":
				s = JS.with_(s, {"gateOpen": true})
				fx.append({"type": "gateOpened", "playerId": pid})
			else:
				fx.append({"type": "gateLocked", "playerId": pid, "gateId": a["gateId"]})
		elif kind == "porchSwitch":
			if _num(s.get("switchOff")) <= 0.0:
				s = JS.with_(s, {"switchOff": PORCH_SWITCH["offSec"], "lightOn": 0})
				fx.append({"type": "porchSwitch", "playerId": pid})
		elif kind == "snowball":
			s = JS.with_(s, {"players": _map_players(s, pid, {"snowball": true, "mapOpen": false})})
			fx.append({"type": "snowball", "playerId": pid})
		elif kind == "throw":
			var aim_yaw: float = _num(inp.get("aimYaw"), p["facing"])
			var tg: Dictionary = aim_throw(s, JS.with_(p, {"aimYaw": aim_yaw}))
			var players2: Array = []
			for q: Dictionary in s["players"]:
				if q["id"] == pid:
					players2.append(_erase(JS.with_(q, {"facing": aim_yaw, "snowball": false}), ["charge", "aimYaw"]))
				else:
					players2.append(q)
			var balls: Array = (s.get("balls", []) as Array).duplicate()
			(
				balls
				. append(
					{
						"from": pid,
						"x0": p["x"],
						"z0": p["z"],
						"x1": tg["x"],
						"z1": tg["z"],
						"t": 0,
						"dur": 0.4 + float(tg["dist"]) * 0.04,
						"target": tg["target"],
						"y1": tg["y"],
						"wall": tg["wall"],
					}
				)
			)
			s = JS.with_(s, {"players": players2, "balls": balls})
			fx.append({"type": "throw", "playerId": pid, "power": minf(1.0, float(tg["dist"]) / float(THROW["max"]))})
		elif kind == "blocked":
			fx.append({"type": "blocked", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "map":
			s = JS.with_(s, {"players": _map_players(s, pid, {"mapOpen": a["open"], "moving": false})})
			fx.append({"type": "map", "playerId": pid, "open": a["open"]})
	# 2) 이동
	var world: Dictionary = WORLD_OPEN if s["gateOpen"] else WORLD_SHUT
	var moved: Array = []
	for p: Dictionary in s["players"]:
		var inp: Variant = inputs.get(p["id"])
		if not p["connected"] or p["mapOpen"] or inp == null:
			moved.append(JS.with_(p, {"moving": false}) if p["moving"] else p)
			continue
		var crouching: bool = _truthy(inp.get("crouch"))
		var mv: Dictionary = inp["move"]
		if crouching:
			mv = {"x": float(mv["x"]) * CROUCH_SPEED, "y": float(mv["y"]) * CROUCH_SPEED}
		moved.append(JS.with_(JS.with_(p, Player.step_player(p, mv, dt, world)), {"crouching": crouching}))
	s = JS.with_(s, {"players": moved})
	# 2-2) 날아가는 눈뭉치
	if s.has("balls") and (s["balls"] as Array).size() > 0:
		var flying: Array = []
		for b: Dictionary in s["balls"]:
			var n: Dictionary = JS.with_(b, {"t": float(b["t"]) + dt})
			if float(n["t"]) < float(n["dur"]):
				flying.append(n)
				continue
			var land: Dictionary = DataLane.to_lane(XZ.of(n["x1"], n["z1"]))
			var target: Variant = n.get("target")
			(
				fx
				. append(
					{
						"type": "splat",
						"x": n["x1"],
						"z": n["z1"],
						"y": _num(n.get("y1")),
						"wall": _truthy(n.get("wall")) or _truthy(target),
					}
				)
			)
			var near_bucket: bool = (
				not _truthy(target)
				and XZ.hypot(float(land["s"]) - float(BUCKET["s"]), float(land["t"]) - float(BUCKET["t"])) <= float(BUCKET["snowRadius"])
			)
			if target == "doorbell" or target == "bucket" or near_bucket:
				var bell: bool = target == "doorbell"
				if not s["complete"] and not _truthy(s["yunaAway"]):
					if bell and (s["placed"] as Array).size() == (CH1_START["items"] as Array).size():
						s = JS.with_(s, {"yunaAway": YUNA_AWAY, "peer": 0})
					else:
						s = JS.with_(s, {"peer": 1.6 if near_bucket else PEER["sec"], "focus": "doorbell" if bell else "bucket"})
					s = JS.with_(s, {"gazeShift": _to_next_away(s)})
				if not near_bucket:
					fx.append({"type": "doorbell" if bell else "bucketHit", "playerId": n["from"]})
			elif target == "window":
				if not _truthy(s["yunaAway"]) and not s["complete"]:
					s = JS.with_(s, {"peer": PEER["sec"], "focus": "window"})
					s = JS.with_(s, {"gazeShift": _to_next_away(s)})
				fx.append({"type": "windowTap", "playerId": n["from"]})
		s = JS.with_(s, {"balls": flying})
	# 3) 든 선물은 든 요정을 따라간다
	var items2: Array = []
	for i: Dictionary in s["items"]:
		if not _truthy(i["carriedBy"]):
			items2.append(i)
			continue
		var hp: Dictionary = JS.find_by(s["players"], "id", i["carriedBy"])
		items2.append(JS.with_(i, {"x": hp["x"], "z": hp["z"]}) if not hp.is_empty() else i)
	s = JS.with_(s, {"items": items2})
	# 4) 앞마당에 처음 들어섰다
	if not s["found"]:
		for p: Dictionary in s["players"]:
			if p["connected"] and DataCh1.in_yunas_yard(p):
				s = JS.with_(s, {"found": true})
				fx.append({"type": "found", "playerId": p["id"]})
				break
	# 5) 유나 시선
	s = JS.with_(s, {"time": float(s["time"]) + dt})
	s = (
		JS
		. with_(
			s,
			{
				"switchOff": maxf(0.0, _num(s.get("switchOff")) - dt),
				"lightOn": maxf(0.0, _num(s.get("lightOn")) - dt),
				"lightCool": maxf(0.0, _num(s.get("lightCool")) - dt),
			}
		)
	)
	var n_gifts: int = (CH1_START["items"] as Array).size()
	if not s["complete"] and not _truthy(s["yunaAway"]) and not _truthy(s["caughtPause"]) and (s["placed"] as Array).size() == n_gifts:
		var all_out: bool = true
		for p: Dictionary in s["players"]:
			if p["connected"] and DataCh1.in_yunas_yard(p):
				all_out = false
		if all_out:
			s = JS.with_(s, {"yunaAway": YUNA_AWAY, "peer": 0})
	# 5-0) 현관 센서등
	if (
		not s["complete"]
		and not _truthy(s["yunaAway"])
		and not _truthy(s["peer"])
		and not _truthy(s["switchOff"])
		and not _truthy(s["lightCool"])
	):
		for p: Dictionary in s["players"]:
			if p["connected"] and DataCh1.in_yunas_yard(p) and near_sensor(p):
				s = JS.with_(s, {"lightOn": 3, "lightCool": 5, "peer": 0})
				s = JS.with_(s, {"gazeShift": _to_next_look(s)})
				fx.append({"type": "porchLight", "playerId": p["id"]})
				break
	if float(s["yunaAway"]) > 0.0:
		var g_before: Dictionary = gaze_of(s)
		s = JS.with_(s, {"yunaAway": maxf(0.0, float(s["yunaAway"]) - dt), "gazeShift": float(s["gazeShift"]) + dt})
		var now: Dictionary = gaze_of(s)
		if now["phase"] == "door" and g_before["phase"] != "door" and not s["complete"]:
			var found: bool = (s["placed"] as Array).size() == n_gifts
			fx.append({"type": "doorOpen", "found": found})
			if found:
				s = JS.with_(s, {"complete": true})
				fx.append({"type": "complete"})
		if now["phase"] == "door" and not s["complete"] and float(now["k"]) * float(DOOR_TRIP["atDoor"]) >= DOOR_GRACE:
			var caught: Array = []
			for p: Dictionary in s["players"]:
				if p["connected"] and not hidden_from_door(p):
					caught.append(p["id"])
			if caught.size() > 0:
				s = _catch(s, fx, caught, {"yunaAway": 0})
	elif not s["complete"] and _num(s.get("peer")) > 0.0:
		var g0: Dictionary = gaze_of(s)
		s = JS.with_(s, {"peer": maxf(0.0, float(s["peer"]) - dt), "gazeShift": float(s["gazeShift"]) + dt})
		var since: float = float(g0["k"]) * float(PEER["sec"])
		if since >= LOOK_GRACE:
			var caught: Array = []
			var focus: Variant = s.get("focus")
			for p: Dictionary in s["players"]:
				var t: float = DataLane.to_lane(p)["t"]
				var watched: bool
				if focus == "doorbell":
					watched = t < float(PEER["sideT"])
				else:
					var edge: float = float(BUCKET["t"]) - float(BUCKET["snowRadius"]) if focus == "bucket" else float(PEER["sideT"])
					watched = t > edge
				if p["connected"] and p["moving"] and watched and not hidden_from_window(p):
					caught.append(p["id"])
			if caught.size() > 0:
				s = _catch(s, fx, caught, {"peer": 0})
	elif not s["complete"]:
		var gaze: Dictionary = gaze_of(s)
		if gaze["phase"] == "look":
			var since: float = (float(gaze["k"]) / maxf(1e-6, 1.0 - float(gaze["k"]))) * float(gaze["left"])
			if since >= LOOK_GRACE and not _truthy(s.get("beam")):
				var caught: Array = []
				for p: Dictionary in s["players"]:
					if p["connected"] and p["moving"] and not hidden_from_window(p):
						caught.append(p["id"])
				if caught.size() > 0:
					s = _catch(s, fx, caught, {})
			elif since >= LOOK_GRACE:
				var a: float = beam_angle(s)
				var seen: Dictionary = (s.get("seen", {}) as Dictionary).duplicate()
				var caught: Array = []
				for p: Dictionary in s["players"]:
					var v: float = _num(seen.get(p["id"]))
					if p["connected"] and p["moving"] and in_beam(p, a) and not hidden_from_window(p):
						v += dt
					else:
						v = maxf(0.0, v - dt * 2.0)
					seen[p["id"]] = v
					if v >= float(BEAM["seenSec"]):
						caught.append(p["id"])
				s = JS.with_(s, {"seen": seen})
				if caught.size() > 0:
					s = _catch(s, fx, caught, {"seen": {}})
	return {"state": s, "events": fx}
