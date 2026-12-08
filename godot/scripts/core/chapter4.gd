# 4장 규칙(웹판 src/core/chapter4.ts를 1:1로 옮김). 방장만 계산한다.
# 창고 문 밀기 → 공구함 → 눈더미 파기 → 끊긴 연장선 잇기·테이프 → 퓨즈 → 콘센트 눈 털기·꽂기
# → 검사기로 나간 전구 찾기 → 새 전구 → 트리 양쪽 스위치(제한 시간 안에 둘 다) → 완료.
class_name Chapter4
extends RefCounted

const _D: String = "data_chapter4"
const CAMERA_YAW: float = PI / 4.0
const TOOLS: Array = ["tape", "fuse", "tester", "bulb"]
const _GROUP: Array = ["push", "grip"]

static var BREAK: Dictionary = GameData.get_value(_D, "BREAK")
static var BREAK_MOUND: int = int(GameData.num(_D, "BREAK_MOUND"))
static var CH4_BOUNDS: Dictionary = GameData.get_value(_D, "CH4_BOUNDS")
static var CH4_COLLIDERS: Array = GameData.get_value(_D, "CH4_COLLIDERS")
static var CH4_START: Dictionary = GameData.get_value(_D, "CH4_START")
static var CORD_ENDS: Dictionary = GameData.get_value(_D, "CORD_ENDS")
static var DEAD_BULB: Dictionary = GameData.get_value(_D, "DEAD_BULB")
static var GARDEN: Dictionary = GameData.get_value(_D, "GARDEN")
static var GRIP: Dictionary = GameData.get_value(_D, "GRIP")
static var HOLD: Dictionary = GameData.get_value(_D, "HOLD")
static var JUNCTION: Dictionary = GameData.get_value(_D, "JUNCTION")
static var MOUNDS: Array = GameData.get_value(_D, "MOUNDS")
static var OUTLET: Dictionary = GameData.get_value(_D, "OUTLET")
static var PLUG_AT: Dictionary = GameData.get_value(_D, "PLUG_AT")
static var PUSH: Dictionary = GameData.get_value(_D, "PUSH")
static var REACH: float = GameData.num(_D, "REACH")
static var SHED_DOOR: Dictionary = GameData.get_value(_D, "SHED_DOOR")
static var SOLO_SPAWN: Dictionary = GameData.get_value(_D, "SOLO_SPAWN")
static var SWITCHES: Dictionary = GameData.get_value(_D, "SWITCHES")
static var SWITCH_WINDOW: Dictionary = GameData.get_value(_D, "SWITCH_WINDOW")
static var TOOLBOX_AT: Dictionary = GameData.get_value(_D, "TOOLBOX_AT")
static var WORLD: Dictionary = {"colliders": CH4_COLLIDERS, "bounds": CH4_BOUNDS, "cameraYaw": CAMERA_YAW}


static func near(p: Dictionary, q: Dictionary, r: float) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	return XZ.hypot(float(l["s"]) - float(q["s"]), float(l["t"]) - float(q["t"])) <= r


static func in_garden(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	var s: float = l["s"]
	return s > float(GARDEN["front"]) + 0.4 and s < float(GARDEN["back"]) and absf(float(l["t"])) < float(GARDEN["half"])


static func create_chapter4(player_ids: Array, mode: Variant = null) -> Dictionary:
	if mode == null:
		mode = "coop" if player_ids.size() > 1 else "solo"
	var solo: bool = mode == "solo"
	var spawns: Array = CH4_START["spawns"]
	var players: Array = []
	for i: int in player_ids.size():
		var sp: Dictionary = SOLO_SPAWN if solo else spawns[i % spawns.size()]
		players.append({"id": player_ids[i], "x": sp["x"], "z": sp["z"], "facing": PI + PI / 4.0, "moving": false, "connected": true})
	var mounds: Array = []
	for _m: Variant in MOUNDS:
		mounds.append(false)
	return {
		"mode": mode,
		"players": players,
		"items": [],
		"shed": {"open": false, "push": 0},
		"box": null,
		"mounds": mounds,
		"cord": {"joined": false, "taped": false, "grip": 0},
		"fuse": false,
		"clear": false,
		"plugged": false,
		"found": false,
		"bulb": false,
		"hold": {},
		"switches": {"A": false, "B": false},
		"timerAt": null,
		"window": SWITCH_WINDOW[mode],
		"entered": solo,
		"time": 0,
		"complete": false,
	}


static func create_practice(player_id: String = "p0") -> Dictionary:
	return create_chapter4([player_id], "solo")


static func powered(s: Dictionary) -> bool:
	return s["plugged"] and s["bulb"]


static func need_for(s: Dictionary) -> int:
	if s["mode"] == "solo":
		return 1
	var n: int = 0
	for p: Dictionary in s["players"]:
		if p["connected"]:
			n += 1
	return 2 if n >= 2 else 1


static func next_tool(s: Dictionary) -> Variant:
	var out: Array = []
	for i: Dictionary in s["items"]:
		out.append(i["id"])
	var want: Array = [
		["tape", not s["cord"]["taped"]],
		["fuse", not s["fuse"]],
		["tester", not s["found"]],
		["bulb", s["found"] and not s["bulb"]],
	]
	for w: Array in want:
		if w[1] and not out.has(w[0]):
			return w[0]
	return null


static func _end_at(p: Dictionary) -> Variant:
	var best: Variant = null
	var bd: float = INF
	for k: String in ["A", "B"]:
		var e: Dictionary = CORD_ENDS[k]
		var w: Dictionary = DataLane.w(e["s"], e["t"])
		var d: float = XZ.dist(w, p)
		if d <= float(GRIP["r"]) and d < bd:
			bd = d
			best = k
	return best


static func _switch_act(s: Dictionary, id: String) -> Dictionary:
	if not powered(s):
		return {"kind": "needPower", "id": id}
	if s["switches"][id]:
		return {"kind": "none"}
	return {"kind": "switch", "id": id}


static func plan_action(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["players"], "id", player_id)
	if p.is_empty() or not p["connected"] or s["complete"]:
		return {"kind": "none"}
	var held: Dictionary = JS.find_by(s["items"], "carriedBy", player_id)
	var box: Variant = s["box"]
	var at_box: bool = box != null and XZ.dist(box, p) <= Carry.PICK_RANGE
	var sw: Variant = null
	for id: String in ["A", "B"]:
		if near(p, SWITCHES[id], REACH):
			sw = id
			break
	var cord: Dictionary = s["cord"]
	if not held.is_empty():
		var id: String = held["id"]
		if id == "tape" and cord["joined"] and not cord["taped"] and near(p, BREAK, REACH):
			return {"kind": "hold", "hold": "tape", "key": ""}
		if id == "fuse" and not s["fuse"] and near(p, PLUG_AT, REACH):
			return {"kind": "hold", "hold": "fuse", "key": ""}
		if id == "tester" and not s["found"] and near(p, JUNCTION, REACH):
			return {"kind": "probe"} if s["plugged"] else {"kind": "notYet"}
		if id == "bulb" and s["found"] and not s["bulb"] and near(p, DEAD_BULB, REACH):
			return {"kind": "hold", "hold": "bulb", "key": ""}
		if at_box and TOOLS.has(id):
			return {"kind": "stow", "tool": id}
		if sw != null:
			return _switch_act(s, sw)
		var a: Dictionary = Carry.plan_action(player_id, p, s["items"], CH4_COLLIDERS, CH4_BOUNDS)
		return {"kind": "drop", "itemId": id} if a["kind"] == "drop" else {"kind": "blocked"}
	var t: Variant = Carry.choose_target(p, s["items"])
	if t != null and XZ.dist(t, p) <= Carry.PICK_RANGE:
		return {"kind": "pick", "itemId": t["id"]}
	if not s["shed"]["open"] and near(p, SHED_DOOR, PUSH["r"]):
		return {"kind": "hold", "hold": "push", "key": ""}
	for i: int in MOUNDS.size():
		var q: Dictionary = MOUNDS[i]
		if not s["mounds"][i] and near(p, q, float(q["r"]) + 0.55):
			return {"kind": "hold", "hold": "dig", "key": str(i)}
	if s["mounds"][BREAK_MOUND] and not cord["joined"]:
		var e: Variant = _end_at(p)
		if e != null:
			return {"kind": "hold", "hold": "grip", "key": e}
	if not s["clear"] and near(p, OUTLET, REACH + 0.1):
		return {"kind": "hold", "hold": "brush", "key": ""}
	if at_box:
		var tool: Variant = next_tool(s)
		if tool != null:
			return {"kind": "take", "tool": tool}
	if not s["plugged"] and (near(p, OUTLET, REACH + 0.1) or near(p, PLUG_AT, REACH)):
		return {"kind": "plugIn"} if s["clear"] and s["fuse"] and cord["taped"] else {"kind": "notYet"}
	if sw != null:
		return _switch_act(s, sw)
	return {"kind": "none"}


static func _same_hold(a: Dictionary, h: Dictionary) -> bool:
	return a["kind"] == "hold" and a["hold"] == h["kind"] and a["key"] == h["key"]


static func _without_item(s: Dictionary, id: String) -> Array:
	var out: Array = []
	for i: Dictionary in s["items"]:
		if i["id"] != id:
			out.append(i)
	return out


static func _finish_hold(s: Dictionary, player_id: String, kind: String, key: String, fx: Array) -> Dictionary:
	if kind == "dig":
		var m: int = int(key)
		var mounds: Array = []
		for i: int in (s["mounds"] as Array).size():
			mounds.append(s["mounds"][i] or i == m)
		s = JS.with_(s, {"mounds": mounds})
		fx.append({"type": "dug", "playerId": player_id, "mound": m, "found": m == BREAK_MOUND})
	elif kind == "tape":
		s = JS.with_(s, {"items": _without_item(s, "tape"), "cord": JS.with_(s["cord"], {"taped": true})})
		fx.append({"type": "taped", "playerId": player_id})
	elif kind == "fuse":
		s = JS.with_(s, {"items": _without_item(s, "fuse"), "fuse": true})
		fx.append({"type": "fuse", "playerId": player_id})
	elif kind == "brush":
		s = JS.with_(s, {"clear": true})
		fx.append({"type": "cleared", "playerId": player_id})
	elif kind == "bulb":
		s = JS.with_(s, {"items": _without_item(s, "bulb"), "bulb": true})
		fx.append({"type": "bulb", "playerId": player_id})
	return s


static func _stop_hold(s: Dictionary, id: Variant, fx: Array) -> Dictionary:
	var hold: Dictionary = (s["hold"] as Dictionary).duplicate()
	hold.erase(id)
	fx.append({"type": "chargeStop", "playerId": id})
	return JS.with_(s, {"hold": hold})


static func _holders(s: Dictionary, k: String) -> Array:
	var out: Array = []
	for h: Dictionary in (s["hold"] as Dictionary).values():
		if h["kind"] == k:
			out.append(h)
	return out


static func _stop_kind(s: Dictionary, kind: String, fx: Array) -> Dictionary:
	var hold: Dictionary = s["hold"]
	for id: Variant in hold.keys():
		if hold[id]["kind"] == kind:
			s = _stop_hold(s, id, fx)
	return s


static func step(state: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var fx: Array = []
	var s: Dictionary = JS.with_(state, {"time": float(state["time"]) + dt})

	# 1) 꾹 누르는 중
	for p: Dictionary in s["players"]:
		var pid: Variant = p["id"]
		var h: Variant = s["hold"].get(pid)
		if h == null:
			continue
		var inp: Variant = inputs.get(pid)
		if not p["connected"] or inp == null or inp.get("actionHeld") != true or not _same_hold(plan_action(s, pid), h):
			s = _stop_hold(s, pid, fx)
			continue
		var t: float = float(h["t"]) + dt
		if _GROUP.has(h["kind"]) or t < float(HOLD["sec"]):
			var hold: Dictionary = (s["hold"] as Dictionary).duplicate()
			hold[pid] = JS.with_(h, {"t": t})
			s = JS.with_(s, {"hold": hold})
			continue
		s = _finish_hold(s, pid, h["kind"], h["key"], fx)
		s = _stop_hold(s, pid, fx)
	# 함께 하는 일
	var need: int = need_for(s)
	if not s["shed"]["open"]:
		var n: int = _holders(s, "push").size()
		var push: float = float(s["shed"]["push"]) + dt if n >= need else maxf(0.0, float(s["shed"]["push"]) - dt * 2.0)
		s = JS.with_(s, {"shed": JS.with_(s["shed"], {"push": push})})
		if push >= float(PUSH["sec"]):
			var items: Array = (s["items"] as Array).duplicate()
			var at: Dictionary = DataLane.w(TOOLBOX_AT["s"], TOOLBOX_AT["t"])
			items.append({"id": "toolbox", "x": at["x"], "z": at["z"], "light": true, "carriedBy": null})
			s = JS.with_(s, {"shed": {"open": true, "push": PUSH["sec"]}, "items": items})
			s = _stop_kind(s, "push", fx)
			fx.append({"type": "shedOpen"})
	if not s["cord"]["joined"] and s["mounds"][BREAK_MOUND]:
		var ends: Dictionary = {}
		for h: Dictionary in _holders(s, "grip"):
			ends[h["key"]] = true
		var grip: float = float(s["cord"]["grip"]) + dt if ends.size() >= need else maxf(0.0, float(s["cord"]["grip"]) - dt * 2.0)
		s = JS.with_(s, {"cord": JS.with_(s["cord"], {"grip": grip})})
		if grip >= float(GRIP["sec"]):
			s = JS.with_(s, {"cord": JS.with_(s["cord"], {"joined": true, "grip": GRIP["sec"]})})
			s = _stop_kind(s, "grip", fx)
			fx.append({"type": "joined"})

	# 2) 누르는 행동
	for p: Dictionary in s["players"]:
		var pid: Variant = p["id"]
		var inp: Variant = inputs.get(pid)
		if inp == null or inp.get("actionDown") != true or s["hold"].has(pid):
			continue
		var a: Dictionary = plan_action(s, pid)
		var me: Dictionary = JS.find_by(s["players"], "id", pid)
		var kind: String = a["kind"]
		if kind == "pick":
			s = JS.with_(s, {"items": Carry.apply_action(pid, s["items"], {"kind": "pick", "itemId": a["itemId"]})})
			fx.append({"type": "pick", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "drop":
			var plan: Dictionary = Carry.plan_action(pid, me, s["items"], CH4_COLLIDERS, CH4_BOUNDS)
			if plan["kind"] != "drop":
				continue
			if a["itemId"] == "toolbox":
				s = JS.with_(s, {"items": _without_item(s, "toolbox"), "box": XZ.of(plan["x"], plan["z"])})
				fx.append({"type": "drop", "playerId": pid, "itemId": "toolbox"})
				fx.append({"type": "boxOpen", "playerId": pid})
			else:
				s = JS.with_(s, {"items": Carry.apply_action(pid, s["items"], plan)})
				fx.append({"type": "drop", "playerId": pid, "itemId": a["itemId"]})
		elif kind == "take":
			var items2: Array = (s["items"] as Array).duplicate()
			items2.append({"id": a["tool"], "x": me["x"], "z": me["z"], "light": true, "carriedBy": pid})
			s = JS.with_(s, {"items": items2})
			fx.append({"type": "take", "playerId": pid, "itemId": a["tool"]})
		elif kind == "stow":
			s = JS.with_(s, {"items": _without_item(s, a["tool"])})
			fx.append({"type": "stow", "playerId": pid, "itemId": a["tool"]})
		elif kind == "hold":
			var hold2: Dictionary = (s["hold"] as Dictionary).duplicate()
			hold2[pid] = {"kind": a["hold"], "key": a["key"], "t": 0}
			s = JS.with_(s, {"hold": hold2})
			fx.append({"type": "charge", "playerId": pid, "kind": a["hold"], "key": a["key"]})
		elif kind == "plugIn":
			s = JS.with_(s, {"plugged": true})
			fx.append({"type": "plugged", "playerId": pid})
		elif kind == "probe":
			s = JS.with_(s, {"found": true})
			fx.append({"type": "probe", "playerId": pid})
		elif kind == "notYet":
			fx.append({"type": "notYet", "playerId": pid})
		elif kind == "switch":
			var first: bool = s["timerAt"] == null
			s = JS.with_(s, {"switches": JS.with_(s["switches"], {a["id"]: true}), "timerAt": s["time"] if first else s["timerAt"]})
			fx.append({"type": "switch", "id": a["id"], "playerId": pid, "first": first})
			if s["switches"]["A"] and s["switches"]["B"] and not s["complete"]:
				s = JS.with_(s, {"complete": true})
				fx.append({"type": "complete"})
		elif kind == "needPower":
			fx.append({"type": "needPower", "playerId": pid})
		elif kind == "blocked":
			fx.append({"type": "blocked", "playerId": pid})

	# 3) 이동
	var players: Array = []
	for p: Dictionary in s["players"]:
		var inp: Variant = inputs.get(p["id"])
		if not p["connected"] or inp == null or s["hold"].has(p["id"]):
			players.append(JS.with_(p, {"moving": false}) if p["moving"] else p)
			continue
		players.append(JS.with_(p, Player.step_player(p, inp["move"], dt, WORLD)))
	s = JS.with_(s, {"players": players})
	var items3: Array = []
	for i: Dictionary in s["items"]:
		if i["carriedBy"] == null:
			items3.append(i)
			continue
		var hp: Dictionary = JS.find_by(s["players"], "id", i["carriedBy"])
		items3.append(JS.with_(i, {"x": hp["x"], "z": hp["z"]}) if not hp.is_empty() else i)
	s = JS.with_(s, {"items": items3})

	# 4) 정원문을 처음 지났다
	if not s["entered"]:
		for p: Dictionary in s["players"]:
			if p["connected"] and in_garden(p):
				s = JS.with_(s, {"entered": true})
				fx.append({"type": "entered", "playerId": p["id"]})
				break

	# 5) 스위치 시간 막대
	if not s["complete"] and s["timerAt"] != null and float(s["time"]) - float(s["timerAt"]) > float(s["window"]):
		s = JS.with_(s, {"switches": {"A": false, "B": false}, "timerAt": null})
		fx.append({"type": "timeout"})
	return {"state": s, "events": fx}


static func timer_left(s: Dictionary) -> Variant:
	if s["timerAt"] == null or s["complete"]:
		return null
	return maxf(0.0, 1.0 - (float(s["time"]) - float(s["timerAt"])) / float(s["window"]))


static func hold_progress(s: Dictionary, player_id: String) -> Variant:
	var h: Variant = s["hold"].get(player_id)
	if h == null:
		return null
	if h["kind"] == "push":
		return float(s["shed"]["push"]) / float(PUSH["sec"])
	if h["kind"] == "grip":
		return float(s["cord"]["grip"]) / float(GRIP["sec"])
	return minf(1.0, float(h["t"]) / float(HOLD["sec"]))


static func steps_done(s: Dictionary) -> int:
	var flags: Array = [
		s["shed"]["open"],
		s["box"] != null,
		s["mounds"][BREAK_MOUND],
		s["cord"]["joined"],
		s["cord"]["taped"],
		s["fuse"],
		s["clear"],
		s["plugged"],
		s["found"],
		s["bulb"],
	]
	return flags.count(true)


static func progress_of(s: Dictionary) -> Dictionary:
	var p: Dictionary = {"fixed": steps_done(s), "powered": powered(s)}
	if s["switches"]["A"]:
		p["switchA"] = true
	if s["switches"]["B"]:
		p["switchB"] = true
	if s["timerAt"] != null:
		p["switchTimerAt"] = s["timerAt"]
	return p
