# 0장 모으기 규칙(웹판 src/core/sorting.ts를 1:1로 옮김). 방장만 계산한다.
# - 가벼운 선물 네 개는 혼자 들고 놓는다(Carry). 재봉틀은 두 요정이 양끝을 함께 든다(Sewing, 'ch0' 배치).
# - 트리 앞 모으는 곳에 놓으면 그 자리에 둔다(가지런히 앞줄 자리로).
# - 놀거리: 스케치북 눈더미 파기, 노점 차양 흔들기, 달아나는 축구공, 썰매 부품 셋을 도토에게,
#   루돌프 두 마리 달래서 데려오기, 눈뭉치 던지기, 트리 종, 얼음판.
# - 네 선물과 재봉틀이 모두 모이고 부품 셋을 고치고 루돌프 둘이 썰매 앞에 오면 0장 완료(한 번만).
class_name Sorting
extends RefCounted

const _D: String = "data_chapter0"
static var BELL: Dictionary = GameData.get_value(_D, "BELL")
static var CH0: Dictionary = GameData.get_value(_D, "CH0")
static var DIG: Dictionary = GameData.get_value(_D, "DIG")
static var GIVE_R: float = GameData.num(_D, "GIVE_R")
static var HOLD: Dictionary = GameData.get_value(_D, "HOLD")
static var ICE: Dictionary = GameData.get_value(_D, "ICE")
static var PARTS: Array = GameData.get_value(_D, "PARTS")
static var RUG_CRATE: Dictionary = GameData.get_value(_D, "RUG_CRATE")
static var RUG_SLOTS: Array = GameData.get_value(_D, "RUG_SLOTS")
static var ROLL: Dictionary = GameData.get_value(_D, "ROLL")
static var SHAKE: Dictionary = GameData.get_value(_D, "SHAKE")
static var SNOW_REACH: float = GameData.num(_D, "SNOW_REACH")
static var SNOW_SOURCES: Array = GameData.get_value(_D, "SNOW_SOURCES")
static var SORT_GIFTS: Array = GameData.get_value(_D, "SORT_GIFTS")
static var THROW: Dictionary = GameData.get_value(_D, "THROW")
static var THROW_TARGETS: Array = GameData.get_value(_D, "THROW_TARGETS")
static var PLAZA_R: float = GameData.num("data_plaza", "PLAZA_R")
static var TREE_BED: Dictionary = GameData.get_value("data_plaza", "TREE_BED")
static var RUDOLPH_FOLLOW: Dictionary = GameData.get_value("data_rudolph", "RUDOLPH_FOLLOW")
static var RUDOLPH_HITCH: Dictionary = GameData.get_value("data_rudolph", "RUDOLPH_HITCH")
static var RUDOLPH_IDS: Array = GameData.get_value("data_rudolph", "RUDOLPH_IDS")
static var RUDOLPH_LOST: Dictionary = GameData.get_value("data_rudolph", "RUDOLPH_LOST")
static var RUDOLPH_REACH: float = GameData.num("data_rudolph", "RUDOLPH_REACH")
static var DOTO: Dictionary = CH0["dotoFix"]


static func create_sorting(player_ids: Array) -> Dictionary:
	var items: Array = []
	for g: Dictionary in SORT_GIFTS:
		(
			items
			. append(
				{
					"id": g["id"],
					"x": g["x"],
					"z": g["z"],
					"light": g["light"],
					"carriedBy": null,
					"dest": g["dest"],
					"homeX": g["x"],
					"homeZ": g["z"],
					"sorted": false,
				}
			)
		)
	for q: Dictionary in PARTS:
		(
			items
			. append(
				{
					"id": q["id"],
					"x": q["x"],
					"z": q["z"],
					"light": true,
					"carriedBy": null,
					"dest": "sleigh",
					"part": q["kind"],
					"homeX": q["x"],
					"homeZ": q["z"],
					"sorted": false,
				}
			)
		)
	var rudolphs: Array = []
	for id: String in RUDOLPH_IDS:
		var l: Dictionary = RUDOLPH_LOST[id]
		rudolphs.append({"id": id, "x": l["x"], "z": l["z"], "mode": "lost", "leader": null, "trail": []})
	return {
		"sewing": Sewing.create_sewing(player_ids, "ch0"),
		"items": items,
		"crateSorted": false,
		"complete": false,
		"dig": DIG["need"],
		"shake": SHAKE["need"],
		"ball": {"flees": ROLL["flees"], "roll": null},
		"snowballs": [],
		"bellCool": 0.0,
		"slide": {},
		"charge": {},
		"aim": {},
		"rudolphs": rudolphs,
	}


## 시험용: 루돌프 둘을 이미 썰매 앞에 데려온 것으로
static func home_rudolphs(s: Dictionary) -> Dictionary:
	var out: Array = []
	for r: Dictionary in s["rudolphs"]:
		var h: Dictionary = RUDOLPH_HITCH[r["id"]]
		out.append(JS.with_(r, {"mode": "home", "leader": null, "trail": [], "x": h["x"], "z": h["z"]}))
	return JS.with_(s, {"rudolphs": out})


## 시험·연습용: 묻힌·걸린·달아나는 선물을 모두 바로 집을 수 있게
static func reveal_all(s: Dictionary) -> Dictionary:
	var items: Array = []
	for i: Dictionary in s["items"]:
		if i["id"] == DIG["item"]:
			var o: Dictionary = DIG["out"]
			items.append(JS.with_(i, {"x": o["x"], "z": o["z"], "homeX": o["x"], "homeZ": o["z"]}))
		elif i["id"] == SHAKE["item"]:
			var d: Dictionary = SHAKE["drop"]
			items.append(JS.with_(i, {"x": d["x"], "z": d["z"], "homeX": d["x"], "homeZ": d["z"]}))
		else:
			items.append(i)
	return JS.with_(s, {"dig": 0.0, "shake": 0.0, "ball": {"flees": 0.0, "roll": null}, "items": items})


## 시험용: 부품 셋을 이미 고친 것으로
static func fix_all_parts(s: Dictionary) -> Dictionary:
	var items: Array = []
	for i: Dictionary in s["items"]:
		items.append(JS.with_(i, {"sorted": true, "carriedBy": null}) if _has_part(i) else i)
	return JS.with_(s, {"items": items})


static func _has_part(i: Dictionary) -> bool:
	return i.has("part") and i["part"] != null and str(i["part"]) != ""


static func _pickable_item(s: Dictionary, i: Dictionary) -> bool:
	if i["sorted"]:
		return false
	if i["id"] == DIG["item"] and float(s["dig"]) > 0.0:
		return false
	if i["id"] == SHAKE["item"] and float(s["shake"]) > 0.0:
		return false
	if i["id"] == ROLL["item"] and s["ball"]["roll"] != null:
		return false
	return true


static func _near(p: Dictionary, q: Dictionary, r: float) -> bool:
	return XZ.dist(p, q) <= r


static func near_snow(p: Dictionary) -> bool:
	for q: Dictionary in SNOW_SOURCES:
		if _near(p, q, float(q["r"]) + SNOW_REACH):
			return true
	return false


static func on_ice(p: Dictionary) -> bool:
	return _near(p, ICE, ICE["r"])


static func _drop_colliders(s: Dictionary) -> Array:
	var out: Array = (Sewing.layout_of(s["sewing"])["walls"] as Array).duplicate()
	out.append(Sewing.crate_obb(s["sewing"]["crate"]))
	return out


static func _drop_plan(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["sewing"]["players"], "id", player_id)
	return Carry.plan_action(player_id, p, s["items"], _drop_colliders(s), Sewing.layout_of(s["sewing"])["bounds"])


static func plan_action(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["sewing"]["players"], "id", player_id)
	if p.is_empty() or not p["connected"] or s["complete"]:
		return {"kind": "none"}
	if (s["snowballs"] as Array).has(player_id):
		return {"kind": "throw"}
	var held: Dictionary = JS.find_by(s["items"], "carriedBy", player_id)
	if not held.is_empty() or p["holding"] != null:
		if p["holding"] != null:
			return {"kind": "sewing", "sub": Sewing.plan_action(s["sewing"], player_id)}
		if _has_part(held) and _near(p, DOTO, GIVE_R):
			return {"kind": "give", "itemId": held["id"]}
		var a: Dictionary = _drop_plan(s, player_id)
		return {"kind": "drop", "itemId": a["itemId"]} if a["kind"] == "drop" else {"kind": "blocked", "itemId": held["id"]}
	var pickable: Array = []
	for i: Dictionary in s["items"]:
		if _pickable_item(s, i):
			pickable.append(i)
	var item: Variant = Carry.choose_target(p, pickable)
	var sew: Dictionary = {"kind": "none"} if s["crateSorted"] else Sewing.plan_action(s["sewing"], player_id)
	var item_d: float = XZ.dist(p, item) if item != null else INF
	var sew_d: float = INF
	if sew["kind"] == "grab" or sew["kind"] == "handover":
		sew_d = XZ.dist(p, Sewing.grip_pos(s["sewing"]["crate"], int(sew["handle"])))
	if item != null and item_d <= Carry.PICK_RANGE and item_d <= sew_d:
		return {"kind": "pick", "itemId": item["id"]}
	if sew_d < INF:
		return {"kind": "sewing", "sub": sew}
	var lost: Array = []
	for r: Dictionary in s["rudolphs"]:
		if r["mode"] == "lost" and _near(p, r, RUDOLPH_REACH):
			lost.append({"d": XZ.dist(p, r), "r": r})
	if lost.size() > 0:
		return {"kind": "calm", "id": JS.stable_sort_by(lost, "d")[0]["r"]["id"]}
	if float(s["dig"]) > 0.0 and _near(p, DIG, DIG["reach"]):
		return {"kind": "dig"}
	if float(s["shake"]) > 0.0 and _near(p, SHAKE, SHAKE["reach"]):
		return {"kind": "shake"}
	if near_snow(p):
		return {"kind": "snowball"}
	if _near(p, TREE_BED, BELL["reach"]):
		return {"kind": "bell"}
	return {"kind": "none"}


static func throw_range(power: float) -> float:
	var mn: float = THROW["min"]
	return mn + (float(THROW["range"]) - mn) * maxf(0.0, minf(1.0, power))


## 눈뭉치가 날아가 처음 닿는 것(없으면 사거리 끝 눈밭)
static func throw_path(s: Dictionary, player_id: String, power: float = 1.0) -> Dictionary:
	var rng: float = throw_range(power)
	var p: Dictionary = JS.find_by(s["sewing"]["players"], "id", player_id)
	var fx: float = sin(float(p["facing"]))
	var fz: float = cos(float(p["facing"]))
	var from: Dictionary = XZ.of(float(p["x"]) + fx * 0.45, float(p["z"]) + fz * 0.45)
	var walls: Array = Sewing.layout_of(s["sewing"])["walls"]
	var elves: Array = []
	for q: Dictionary in s["sewing"]["players"]:
		if q["connected"] and q["id"] != player_id:
			elves.append(q)
	var d: float = 0.15
	while d <= rng:
		var at: Dictionary = XZ.of(float(from["x"]) + fx * d, float(from["z"]) + fz * d)
		for q: Dictionary in elves:
			if _near(at, q, 0.45):
				return {"from": from, "to": XZ.of(q["x"], q["z"]), "target": "elf:%s" % q["id"]}
		if _near(at, DOTO, 0.55):
			return {"from": from, "to": XZ.of(DOTO["x"], DOTO["z"]), "target": "doto"}
		if _near(at, CH0["santaHold"], 1.3):
			return {"from": from, "to": at, "target": "santa"}
		for t: Dictionary in THROW_TARGETS:
			if _near(at, t, t["r"]):
				return {"from": from, "to": at, "target": t["id"]}
		for w: Dictionary in walls:
			if Collision.overlaps(at, 0.08, w):
				return {"from": from, "to": at, "target": "wall"}
		d += 0.15
	return {"from": from, "to": XZ.of(float(from["x"]) + fx * rng, float(from["z"]) + fz * rng), "target": null}


## 선물 하나를 놓은 뒤: 모으는 곳 안이면 가지런히 앞줄 자리로
static func _settle_item(s: Dictionary, item_id: String, fx: Array) -> Dictionary:
	var it: Dictionary = JS.find_by(s["items"], "id", item_id)
	if _has_part(it) or it["dest"] == "sleigh" or not DataCh0.in_collect(it):
		return s
	var used: Array = []
	for i: Dictionary in s["items"]:
		if i.has("slot"):
			used.append(int(i["slot"]))
	var slot: int = -1
	for k: int in RUG_SLOTS.size():
		var q: Dictionary = RUG_SLOTS[k]
		if not used.has(k) and (slot < 0 or XZ.dist(q, it) < XZ.dist(RUG_SLOTS[slot], it)):
			slot = k
	var at: Dictionary = RUG_SLOTS[slot] if slot >= 0 else XZ.of(it["x"], it["z"])
	fx.append({"type": "sorted", "itemId": item_id, "dest": it["dest"], "from": XZ.of(it["x"], it["z"])})
	var items: Array = []
	for i: Dictionary in s["items"]:
		if i["id"] == item_id:
			var patch: Dictionary = {"sorted": true, "x": at["x"], "z": at["z"], "homeX": at["x"], "homeZ": at["z"]}
			if slot >= 0:
				patch["slot"] = slot
			items.append(JS.with_(i, patch))
		else:
			items.append(i)
	return JS.with_(s, {"items": items})


## 축구공: 다가오는 요정을 피해 굴러갈 곳(없으면 빈 Dictionary)
static func _roll_target(s: Dictionary, ball: Dictionary, from: Dictionary) -> Dictionary:
	var bx: float = ball["x"]
	var bz: float = ball["z"]
	var base: float = atan2(bx - float(from["x"]), bz - float(from["z"]))
	var walls: Array = _drop_colliders(s)
	for turn: float in [0.0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]:
		var a: float = base + turn
		var tx: float = bx + sin(a) * float(ROLL["dist"])
		var tz: float = bz + cos(a) * float(ROLL["dist"])
		if XZ.hypot(tx, tz) > PLAZA_R - 2.2:
			continue
		var ok: bool = true
		var k: float = 0.1
		while k <= 1.0001 and ok:
			var q: Dictionary = XZ.of(bx + (tx - bx) * k, bz + (tz - bz) * k)
			for w: Dictionary in walls:
				if Collision.overlaps(q, 0.35, w):
					ok = false
					break
			k += 0.1
		if ok:
			return XZ.of(tx, tz)
	return {}


static func _update_ball(s: Dictionary, dt: float, fx: Array) -> Dictionary:
	var it: Dictionary = JS.find_by(s["items"], "id", ROLL["item"])
	var r: Variant = s["ball"]["roll"]
	if r != null:
		var t: float = minf(1.0, float(r["t"]) + dt / float(ROLL["sec"]))
		var e: float = 1.0 - (1.0 - t) * (1.0 - t)
		var x: float = float(r["fx"]) + (float(r["tx"]) - float(r["fx"])) * e
		var z: float = float(r["fz"]) + (float(r["tz"]) - float(r["fz"])) * e
		var items: Array = []
		for i: Dictionary in s["items"]:
			if i["id"] == ROLL["item"]:
				var hx: Variant = x if t >= 1.0 else i["homeX"]
				var hz: Variant = z if t >= 1.0 else i["homeZ"]
				items.append(JS.with_(i, {"x": x, "z": z, "homeX": hx, "homeZ": hz}))
			else:
				items.append(i)
		var roll: Variant = null if t >= 1.0 else JS.with_(r, {"t": t})
		return JS.with_(s, {"ball": JS.with_(s["ball"], {"roll": roll}), "items": items})
	if float(s["ball"]["flees"]) <= 0.0 or it["carriedBy"] != null or it["sorted"]:
		return s
	var elves: Array = []
	for p: Dictionary in s["sewing"]["players"]:
		if p["connected"]:
			elves.append(p)
	var chasers: Array = []
	for p: Dictionary in elves:
		if _near(p, it, ROLL["fleeR"]):
			chasers.append({"d": XZ.dist(p, it), "p": p})
	if chasers.is_empty():
		return s
	var chaser: Dictionary = JS.stable_sort_by(chasers, "d")[0]["p"]
	for p: Dictionary in elves:
		if p["id"] != chaser["id"] and _near(p, it, ROLL["corner"]):
			return s
	var to: Dictionary = _roll_target(s, it, chaser)
	if to.is_empty():
		return s
	fx.append({"type": "roll", "itemId": it["id"]})
	var roll2: Dictionary = {"fx": it["x"], "fz": it["z"], "tx": to["x"], "tz": to["z"], "t": 0.0}
	return JS.with_(s, {"ball": {"flees": float(s["ball"]["flees"]) - 1.0, "roll": roll2}})


## 얼음판: 위에 있는 요정은 미끄러진다. 재봉틀 손잡이를 쥐었으면 빼고
static func _apply_ice(before: Dictionary, s: Dictionary, dt: float) -> Dictionary:
	var walls: Array = _drop_colliders(s)
	var slide: Dictionary = {}
	var players: Array = []
	for p: Dictionary in s["sewing"]["players"]:
		var b: Dictionary = JS.find_by(before["sewing"]["players"], "id", p["id"])
		if not p["connected"] or p["holding"] != null or not on_ice(b):
			players.append(p)
			continue
		var want: Dictionary = {"vx": (float(p["x"]) - float(b["x"])) / dt, "vz": (float(p["z"]) - float(b["z"])) / dt}
		var v0: Dictionary = before["slide"].get(p["id"], want)
		var k: float = 1.0 - exp(-dt * 1.6)
		var vx: float = float(v0["vx"]) + (float(want["vx"]) - float(v0["vx"])) * k
		var vz: float = float(v0["vz"]) + (float(want["vz"]) - float(v0["vz"])) * k
		var nx: float = float(b["x"]) + vx * dt
		var nz: float = float(b["z"]) + vz * dt
		var hit: bool = false
		for w: Dictionary in walls:
			if Collision.overlaps(XZ.of(nx, nz), 0.35, w):
				hit = true
				break
		if hit:
			players.append(p)
			continue
		slide[p["id"]] = {"vx": vx, "vz": vz}
		players.append(JS.with_(p, {"x": nx, "z": nz, "moving": XZ.hypot(vx, vz) > 0.3}))
	return JS.with_(s, {"slide": slide, "sewing": JS.with_(s["sewing"], {"players": players})})


static func _check_complete(s: Dictionary, fx: Array) -> Dictionary:
	if s["complete"] or not s["crateSorted"]:
		return s
	for i: Dictionary in s["items"]:
		if not i["sorted"]:
			return s
	for r: Dictionary in s["rudolphs"]:
		if r["mode"] != "home":
			return s
	fx.append({"type": "complete"})
	return JS.with_(s, {"complete": true})


static func _map_items(s: Dictionary, id: Variant, patch: Dictionary) -> Array:
	var out: Array = []
	for i: Dictionary in s["items"]:
		out.append(JS.with_(i, patch) if i["id"] == id else i)
	return out


## 꾹 누르기가 다 찼다: 마법 동작 한 번
static func _apply_hold(s: Dictionary, player_id: String, kind: String, fx: Array, key: Variant = null) -> Dictionary:
	if kind == "calm":
		var r: Dictionary = {}
		for q: Dictionary in s["rudolphs"]:
			if q["id"] == key and q["mode"] == "lost":
				r = q
				break
		if r.is_empty():
			return s
		var rs: Array = []
		for q: Dictionary in s["rudolphs"]:
			rs.append(JS.with_(q, {"mode": "follow", "leader": player_id, "trail": []}) if q["id"] == r["id"] else q)
		s = JS.with_(s, {"rudolphs": rs})
		fx.append({"type": "calm", "playerId": player_id, "id": r["id"]})
	elif kind == "dig":
		var left: float = float(s["dig"]) - 1.0
		s = JS.with_(s, {"dig": left})
		fx.append({"type": "dig", "playerId": player_id, "left": left})
		if left == 0.0:
			var o: Dictionary = DIG["out"]
			s = JS.with_(s, {"items": _map_items(s, DIG["item"], {"x": o["x"], "z": o["z"], "homeX": o["x"], "homeZ": o["z"]})})
			fx.append({"type": "revealed", "itemId": DIG["item"]})
	elif kind == "shake":
		var left: float = float(s["shake"]) - 1.0
		s = JS.with_(s, {"shake": left})
		fx.append({"type": "shake", "playerId": player_id, "left": left})
		if left == 0.0:
			var d: Dictionary = SHAKE["drop"]
			s = JS.with_(s, {"items": _map_items(s, SHAKE["item"], {"x": d["x"], "z": d["z"], "homeX": d["x"], "homeZ": d["z"]})})
			fx.append({"type": "fell", "itemId": SHAKE["item"]})
	else:
		var sb: Array = (s["snowballs"] as Array).duplicate()
		sb.append(player_id)
		s = JS.with_(s, {"snowballs": sb})
		fx.append({"type": "snowball", "playerId": player_id})
	return s


static func _without(d: Dictionary, key: Variant) -> Dictionary:
	var o: Dictionary = d.duplicate()
	o.erase(key)
	return o


static func _with_key(d: Dictionary, key: Variant, v: Variant) -> Dictionary:
	var o: Dictionary = d.duplicate()
	o[key] = v
	return o


static func step(state: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var fx: Array = []
	var s: Dictionary = state
	var sew_inputs: Dictionary = {}

	# 1) 행동 나누기: 가벼운 선물 쪽이면 여기서 처리하고, 재봉틀 쪽이면 운반 규칙으로 넘긴다
	for p: Dictionary in state["sewing"]["players"]:
		var pid: String = p["id"]
		var has_inp: bool = inputs.has(pid) and inputs[pid] != null
		var inp: Dictionary = inputs[pid] if has_inp else {}
		sew_inputs[pid] = (
			JS.with_(inp, {"actionDown": false}) if has_inp else {"move": {"x": 0.0, "y": 0.0}, "actionDown": false, "actionHeld": false}
		)
		var held_now: bool = inp.get("actionHeld", false) == true
		var down_now: bool = inp.get("actionDown", false) == true
		# 눈뭉치 힘 모으기
		if (s["aim"] as Dictionary).has(pid):
			if held_now and (s["snowballs"] as Array).has(pid):
				s = JS.with_(s, {"aim": _with_key(s["aim"], pid, minf(1.0, float(s["aim"][pid]) + dt / float(THROW["charge"])))})
				continue
			var power: float = s["aim"][pid]
			s = JS.with_(s, {"aim": _without(s["aim"], pid)})
			if not (s["snowballs"] as Array).has(pid):
				continue
			var path: Dictionary = throw_path(s, pid, power)
			var sb: Array = []
			for id: Variant in s["snowballs"]:
				if id != pid:
					sb.append(id)
			s = JS.with_(s, {"snowballs": sb})
			fx.append({"type": "throw", "playerId": pid, "from": path["from"], "to": path["to"], "target": path["target"], "power": power})
			continue
		# 꾹 누르는 마법 동작: HOLD.sec초를 채우면 한 번. 떼거나 자리를 벗어나면 처음부터
		var ch: Variant = s["charge"].get(pid)
		if ch != null and not down_now:
			var now: Dictionary = plan_action(s, pid)
			var still: bool = held_now and now["kind"] == ch["kind"] and (now["kind"] != "calm" or now["id"] == ch.get("key"))
			if not still:
				s = JS.with_(s, {"charge": _without(s["charge"], pid)})
				fx.append({"type": "chargeStop", "playerId": pid})
				continue
			var t: float = float(ch["t"]) + dt
			var need: float = float(RUDOLPH_FOLLOW["calm"]) if ch["kind"] == "calm" else float(HOLD["sec"])
			if t < need:
				s = JS.with_(s, {"charge": _with_key(s["charge"], pid, JS.with_(ch, {"t": t}))})
				continue
			s = JS.with_(s, {"charge": _with_key(s["charge"], pid, JS.with_(ch, {"t": 0.0}))})
			s = _apply_hold(s, pid, ch["kind"], fx, ch.get("key"))
			var k: String = ch["kind"]
			if k == "snowball" or k == "calm" or (k == "dig" and float(s["dig"]) <= 0.0) or (k == "shake" and float(s["shake"]) <= 0.0):
				s = JS.with_(s, {"charge": _without(s["charge"], pid)})
			continue
		if not down_now:
			continue
		var a: Dictionary = plan_action(s, pid)
		var kind: String = a["kind"]
		if kind == "pick":
			s = JS.with_(s, {"items": Carry.apply_action(pid, s["items"], {"kind": "pick", "itemId": a["itemId"]})})
			if a["itemId"] == ROLL["item"]:
				s = JS.with_(s, {"ball": {"flees": 0.0, "roll": null}})
			fx.append({"type": "pick", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "drop":
			var plan: Dictionary = _drop_plan(s, pid)
			if plan["kind"] == "drop":
				s = JS.with_(s, {"items": Carry.apply_action(pid, s["items"], plan)})
				fx.append({"type": "drop", "playerId": pid, "itemId": a["itemId"]})
				s = _settle_item(s, a["itemId"], fx)
		elif kind == "blocked":
			fx.append({"type": "blocked", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "give":
			s = JS.with_(s, {"items": _map_items(s, a["itemId"], {"carriedBy": null, "sorted": true, "x": DOTO["x"], "z": DOTO["z"]})})
			var it: Dictionary = JS.find_by(s["items"], "id", a["itemId"])
			var left: float = 0.0
			for i: Dictionary in s["items"]:
				if _has_part(i) and not i["sorted"]:
					left += 1.0
			fx.append({"type": "fixed", "playerId": pid, "itemId": a["itemId"], "part": it["part"], "left": left})
		elif kind == "dig" or kind == "shake" or kind == "snowball":
			s = JS.with_(s, {"charge": _with_key(s["charge"], pid, {"kind": kind, "t": 0.0})})
			fx.append({"type": "charge", "playerId": pid, "kind": kind})
		elif kind == "calm":
			s = JS.with_(s, {"charge": _with_key(s["charge"], pid, {"kind": "calm", "t": 0.0, "key": a["id"]})})
			fx.append({"type": "charge", "playerId": pid, "kind": "calm"})
		elif kind == "throw":
			s = JS.with_(s, {"aim": _with_key(s["aim"], pid, 0.0)})
			fx.append({"type": "aim", "playerId": pid})
		elif kind == "bell":
			if float(s["bellCool"]) <= 0.0:
				s = JS.with_(s, {"bellCool": BELL["cool"]})
				fx.append({"type": "bell", "playerId": pid})
		elif kind == "sewing":
			sew_inputs[pid] = JS.with_(sew_inputs[pid], {"actionDown": true})

	# 루돌프를 이끄는 요정은 루돌프 걸음에 맞춰 천천히 걷는다
	for rd: Dictionary in s["rudolphs"]:
		if rd["mode"] == "follow" and rd["leader"] != null and sew_inputs.has(rd["leader"]):
			var li: Dictionary = sew_inputs[rd["leader"]]
			var k: float = float(RUDOLPH_FOLLOW["lead"]) / Sewing.FREE_SPEED
			sew_inputs[rd["leader"]] = JS.with_(li, {"move": {"x": float(li["move"]["x"]) * k, "y": float(li["move"]["y"]) * k}})

	# 2) 재봉틀 운반과 모든 요정의 이동
	var before: Dictionary = s
	var r: Dictionary = Sewing.step(s["sewing"], sew_inputs, dt)
	s = JS.with_(s, {"sewing": r["state"], "bellCool": maxf(0.0, float(s["bellCool"]) - dt)})
	s = _apply_ice(before, s, dt)
	for e: Dictionary in r["events"]:
		fx.append({"type": "sewing", "event": e})
		if e["type"] == "delivered" and not s["crateSorted"]:
			var c: Dictionary = s["sewing"]["crate"]
			var flip: float = PI if cos(float(c["yaw"]) - float(RUG_CRATE["yaw"])) < 0.0 else 0.0
			var crate: Dictionary = JS.with_(c, {"x": RUG_CRATE["x"], "z": RUG_CRATE["z"], "yaw": float(RUG_CRATE["yaw"]) + flip})
			s = JS.with_(
				s,
				{
					"crateSorted": true,
					"sewing": JS.with_(s["sewing"], {"crate": crate, "players": _push_out(s["sewing"]["players"], crate)})
				}
			)
			fx.append({"type": "sorted", "itemId": "sewing", "dest": "tailor", "from": {"x": c["x"], "z": c["z"], "yaw": c["yaw"]}})

	# 3) 들고 있는 선물은 든 요정을 따라다닌다
	var items: Array = []
	for i: Dictionary in s["items"]:
		if i["carriedBy"] == null:
			items.append(i)
			continue
		var p: Dictionary = JS.find_by(s["sewing"]["players"], "id", i["carriedBy"])
		items.append(JS.with_(i, {"x": p["x"], "z": p["z"]}) if not p.is_empty() else i)
	s = JS.with_(s, {"items": items})
	s = _update_ball(s, dt, fx)
	s = _update_rudolphs(s, inputs, dt, fx)
	return {"state": _check_complete(s, fx), "events": fx}


## 루돌프: 이끄는 요정이 누르고 있는 동안만, 그 요정이 지나온 자리를 따라 천천히 걷는다
static func _update_rudolphs(s: Dictionary, inputs: Dictionary, dt: float, fx: Array) -> Dictionary:
	var any: bool = false
	for r: Dictionary in s["rudolphs"]:
		if r["mode"] == "follow":
			any = true
	if not any:
		return s
	var f: Dictionary = RUDOLPH_FOLLOW
	var gap: float = f["gap"]
	var out: Array = []
	for r: Dictionary in s["rudolphs"]:
		if r["mode"] != "follow":
			out.append(r)
			continue
		var p: Dictionary = JS.find_by(s["sewing"]["players"], "id", r["leader"])
		var inp: Dictionary = inputs.get(p.get("id", ""), {}) if not p.is_empty() else {}
		if p.is_empty() or not p["connected"] or not inp.get("actionHeld", false) or XZ.dist(r, p) > float(f["lose"]):
			var far: bool = not p.is_empty() and XZ.dist(r, p) > float(f["lose"])
			var mx: float = (float(r["x"]) + float(p["x"])) / 2.0 if not p.is_empty() else float(r["x"])
			var mz: float = (float(r["z"]) + float(p["z"])) / 2.0 if not p.is_empty() else float(r["z"])
			fx.append({"type": "rudolphLost", "id": r["id"], "far": far, "x": mx, "z": mz})
			out.append(JS.with_(r, {"mode": "lost", "leader": null, "trail": []}))
			continue
		var trail: Array = r["trail"]
		if trail.is_empty() or XZ.dist(trail[trail.size() - 1], p) > 0.4:
			trail = trail.duplicate()
			trail.append(XZ.of(p["x"], p["z"]))
			if trail.size() > 40:
				trail = trail.slice(trail.size() - 40)
		var x: float = r["x"]
		var z: float = r["z"]
		if XZ.dist(r, p) > gap:
			var budget: float = float(f["speed"]) * dt
			while budget > 0.0 and trail.size() > 0 and XZ.dist(XZ.of(x, z), p) > gap:
				var q: Dictionary = trail[0]
				var d: float = XZ.dist(XZ.of(x, z), q)
				if d <= budget:
					x = q["x"]
					z = q["z"]
					budget -= d
					trail = trail.slice(1)
				else:
					x += ((float(q["x"]) - x) / d) * budget
					z += ((float(q["z"]) - z) / d) * budget
					budget = 0.0
		var hitch: Dictionary = RUDOLPH_HITCH[r["id"]]
		if XZ.dist(XZ.of(x, z), hitch) <= float(f["home"]):
			fx.append({"type": "rudolphHome", "id": r["id"], "playerId": p["id"]})
			out.append(JS.with_(r, {"mode": "home", "leader": null, "trail": [], "x": hitch["x"], "z": hitch["z"]}))
			continue
		out.append(JS.with_(r, {"x": x, "z": z, "trail": trail}))
	return JS.with_(s, {"rudolphs": out})


## 상자가 자리를 옮긴 뒤 상자 안에 들어간 요정은 바깥으로 밀어낸다
static func _push_out(players: Array, crate: Dictionary) -> Array:
	var box: Dictionary = Sewing.crate_obb(crate)
	var yaw: float = crate["yaw"]
	var ax: Dictionary = XZ.of(sin(yaw), cos(yaw))
	var bx: Dictionary = XZ.of(ax["z"], -float(ax["x"]))
	var out: Array = []
	for p: Dictionary in players:
		if not Collision.overlaps(p, 0.36, box):
			out.append(p)
			continue
		var dx: float = float(p["x"]) - float(crate["x"])
		var dz: float = float(p["z"]) - float(crate["z"])
		var a: float = dx * float(ax["x"]) + dz * float(ax["z"])
		var b: float = dx * float(bx["x"]) + dz * float(bx["z"])
		var ha: float = box["ha"]
		var hb: float = box["hb"]
		var out_a: float = ha + 0.4 - absf(a)
		var out_b: float = hb + 0.4 - absf(b)
		var qa: float = a
		var qb: float = b
		if out_a < out_b:
			qa = signf(a if a != 0.0 else 1.0) * (ha + 0.4)
		else:
			qb = signf(b if b != 0.0 else 1.0) * (hb + 0.4)
		(
			out
			. append(
				(
					JS
					. with_(
						p,
						{
							"x": float(crate["x"]) + float(ax["x"]) * qa + float(bx["x"]) * qb,
							"z": float(crate["z"]) + float(ax["z"]) * qa + float(bx["z"]) * qb,
						}
					)
				)
			)
		)
	return out


## 연결이 끊긴 요정: 들고 있던 선물은 원래 자리로
static func drop_all_of(s: Dictionary, player_id: String) -> Dictionary:
	var rudolphs: Array = []
	for r: Dictionary in s["rudolphs"]:
		rudolphs.append(JS.with_(r, {"mode": "lost", "leader": null, "trail": []}) if r["leader"] == player_id else r)
	var sb: Array = []
	for id: Variant in s["snowballs"]:
		if id != player_id:
			sb.append(id)
	var items: Array = []
	for i: Dictionary in s["items"]:
		items.append(JS.with_(i, {"carriedBy": null, "x": i["homeX"], "z": i["homeZ"]}) if i["carriedBy"] == player_id else i)
	return (
		JS
		. with_(
			s,
			{
				"charge": _without(s["charge"], player_id),
				"aim": _without(s["aim"], player_id),
				"rudolphs": rudolphs,
				"snowballs": sb,
				"items": items,
			}
		)
	)
