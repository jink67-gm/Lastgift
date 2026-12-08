# 5장·6장 놀이 규칙(웹판 src/core/finale.ts를 1:1로 옮김). 방장만 계산한다.
# 5장: 출발 준비(방울·썰매 날 눈·고삐·자루) → 빈 양말 들여다보기 → 산타 선물 만들기(조각·포장·리본) → 단체사진.
# 6장: 스노글로브를 든 요정이 산타 앞에서 행동 → 건네기.
class_name Finale
extends RefCounted

const _D: String = "data_finale"
const _R: String = "data_rudolph"
const CAMERA_YAW: float = PI / 4.0
const _GROUP: Array = ["lift", "wrap"]

static var BAG: Dictionary = GameData.get_value(_D, "BAG")
static var BELLS_AT: Dictionary = GameData.get_value(_D, "BELLS_AT")
static var FINALE_BOUNDS: Dictionary = GameData.get_value(_D, "FINALE_BOUNDS")
static var FINALE_COLLIDERS: Array = GameData.get_value(_D, "FINALE_COLLIDERS")
static var FINALE_REACH: Dictionary = GameData.get_value(_D, "FINALE_REACH")
static var GLOBE_SAFE: Dictionary = GameData.get_value(_D, "GLOBE_SAFE")
static var HOOK: Dictionary = GameData.get_value(_D, "HOOK")
static var PHOTO_PLAY: Dictionary = GameData.get_value(_D, "PHOTO_PLAY")
static var PREP_HOLD: Dictionary = GameData.get_value(_D, "PREP_HOLD")
static var RUNNER_SNOW: Array = GameData.get_value(_D, "RUNNER_SNOW")
static var SACK: Dictionary = GameData.get_value(_D, "SACK")
static var CRAFT: Dictionary = GameData.get_value(_D, "CRAFT")
static var GIFT_BOX: Dictionary = GameData.get_value(_D, "GIFT_BOX")
static var SCRAPS: Array = GameData.get_value(_D, "SCRAPS")
static var WRAP_SIDES: Dictionary = GameData.get_value(_D, "WRAP_SIDES")
static var SACK_COLLIDER: Dictionary = GameData.get_value(_D, "SACK_COLLIDER")
static var SANTA_AWAY: Dictionary = GameData.get_value(_D, "SANTA_AWAY")
static var SANTA_SPOT: Dictionary = GameData.get_value(_D, "SANTA_SPOT")
static var STOCKING: Dictionary = GameData.get_value(_D, "STOCKING")
static var RUDOLPH_GRAZE: Dictionary = GameData.get_value(_R, "RUDOLPH_GRAZE")
static var RUDOLPH_HITCH: Dictionary = GameData.get_value(_R, "RUDOLPH_HITCH")
static var RUDOLPH_IDS: Array = GameData.get_value(_R, "RUDOLPH_IDS")
static var RUDOLPH_R: float = GameData.num(_R, "RUDOLPH_R")
static var RUDOLPH_REACH: float = GameData.num(_R, "RUDOLPH_REACH")


static func _xz(p: Dictionary) -> Dictionary:
	return XZ.of(p["x"], p["z"])


static func create_finale(chapter: Variant, players: Array, globe_holder: Variant = null, setup: Variant = null) -> Dictionary:
	if setup == null:
		setup = {"spots": [], "santa": SANTA_SPOT, "tripod": SANTA_SPOT}
	var done: bool = chapter == 6
	var ps: Array = []
	for p: Dictionary in players:
		ps.append(JS.with_(p, {"moving": false, "connected": true}))
	var brushed: Array = []
	if done:
		for r: Dictionary in RUNNER_SNOW:
			brushed.append(r["id"])
	var scraps: Dictionary = {}
	for id: String in SCRAPS:
		scraps[id] = "box" if done else "bag"
	var spots: Array = []
	for p: Dictionary in setup["spots"]:
		spots.append(_xz(p))
	return {
		"chapter": chapter,
		"players": ps,
		"items": [] if done else [{"id": "bells", "x": BELLS_AT["x"], "z": BELLS_AT["z"], "carriedBy": null}],
		"bellsHung": done,
		"brushed": brushed,
		"reined": RUDOLPH_IDS.duplicate() if done else [],
		"sackLoaded": done,
		"lift": 0,
		"hold": {},
		"peeked": [],
		"craft":
		{
			"scraps": scraps,
			"wrap": CRAFT["wrap"] if done else 0,
			"wrinkle": 0,
			"crumpled": false,
			"wrapped": done,
			"pulls": [],
			"pullT": null,
			"bow": "neat" if done else null,
		},
		"opened": done,
		"opener": globe_holder if done else null,
		"spots": spots,
		"santaPhoto": _xz(setup["santa"]),
		"tripod": _xz(setup["tripod"]),
		"timer": null,
		"shot": done,
		"misses": 0,
		"globe": {"holder": globe_holder, "x": GLOBE_SAFE["x"], "z": GLOBE_SAFE["z"]} if done else null,
		"delivered": false,
	}


static func _n_connected(s: Dictionary) -> int:
	var n: int = 0
	for p: Dictionary in s["players"]:
		if p["connected"]:
			n += 1
	return n


static func need_for(s: Dictionary) -> int:
	return 2 if _n_connected(s) >= 2 else 1


static func prep_done(s: Dictionary) -> bool:
	if not s["bellsHung"] or not s["sackLoaded"]:
		return false
	for r: String in RUDOLPH_IDS:
		if not (s["reined"] as Array).has(r):
			return false
	for r: Dictionary in RUNNER_SNOW:
		if not (s["brushed"] as Array).has(r["id"]):
			return false
	return true


static func stocking_checked(s: Dictionary) -> bool:
	return (s["peeked"] as Array).size() >= mini(2, maxi(1, _n_connected(s)))


static func stage_of(s: Dictionary) -> String:
	if s["chapter"] == 6 or s["shot"]:
		return "done"
	if s["opened"]:
		return "photo"
	if prep_done(s) and stocking_checked(s):
		return "craft"
	return "prep"


static func santa_at(s: Dictionary) -> Dictionary:
	if s["chapter"] == 6:
		return SANTA_SPOT
	if s["opened"]:
		return s["santaPhoto"]
	if stocking_checked(s) and s["sackLoaded"]:
		return SANTA_AWAY
	return SANTA_SPOT


static func rudolph_at(s: Dictionary, id: String) -> Dictionary:
	return RUDOLPH_HITCH[id] if (s["reined"] as Array).has(id) else RUDOLPH_GRAZE[id]


static func _world_of(s: Dictionary) -> Dictionary:
	var sa: Dictionary = santa_at(s)
	var colliders: Array = FINALE_COLLIDERS.duplicate()
	colliders.append(Collision.circle(sa["x"], sa["z"], 0.9))
	if not s["sackLoaded"]:
		colliders.append(SACK_COLLIDER)
	for id: String in RUDOLPH_IDS:
		var rd: Dictionary = rudolph_at(s, id)
		colliders.append(Collision.circle(rd["x"], rd["z"], RUDOLPH_R))
	return {"colliders": colliders, "bounds": FINALE_BOUNDS, "cameraYaw": CAMERA_YAW}


static func on_spot(s: Dictionary, i: int) -> bool:
	var spots: Array = s["spots"]
	var players: Array = s["players"]
	if i >= spots.size() or i >= players.size():
		return false
	return XZ.dist(players[i], spots[i]) <= float(PHOTO_PLAY["spotR"])


static func plan_action(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["players"], "id", player_id)
	if p.is_empty() or not p["connected"] or s["delivered"]:
		return {"kind": "none"}
	if s["chapter"] == 5:
		var stage: String = stage_of(s)
		if stage == "done":
			return {"kind": "none"}
		if stage == "photo":
			if s["timer"] == null and XZ.dist(p, s["tripod"]) <= float(PHOTO_PLAY["reach"]):
				return {"kind": "timer"}
			return {"kind": "none"}
		var held: Dictionary = JS.find_by(s["items"], "carriedBy", player_id)
		if not held.is_empty():
			if XZ.dist(p, HOOK) <= float(FINALE_REACH["hook"]):
				return {"kind": "hold", "hold": "hang", "key": "hook"}
			return {"kind": "drop"}
		for i: Dictionary in s["items"]:
			if i["carriedBy"] == null and XZ.dist(p, i) <= float(FINALE_REACH["bells"]):
				return {"kind": "pick"}
		for r: Dictionary in RUNNER_SNOW:
			if not (s["brushed"] as Array).has(r["id"]) and XZ.dist(p, r) <= float(FINALE_REACH["runner"]):
				return {"kind": "hold", "hold": "brush", "key": r["id"]}
		var rd: Variant = null
		var rd_d: float = INF
		for id: String in RUDOLPH_IDS:
			if (s["reined"] as Array).has(id):
				continue
			var d: float = XZ.dist(p, RUDOLPH_GRAZE[id])
			if d <= RUDOLPH_REACH and d < rd_d:
				rd_d = d
				rd = id
		if rd != null:
			return {"kind": "hold", "hold": "rein", "key": rd}
		if not s["sackLoaded"] and XZ.dist(p, SACK) <= float(FINALE_REACH["sack"]) + float(SACK["r"]):
			return {"kind": "hold", "hold": "lift", "key": "sack"}
		if (
			s["sackLoaded"]
			and XZ.dist(p, STOCKING) <= float(FINALE_REACH["stocking"]) + float(STOCKING["r"])
			and not (s["peeked"] as Array).has(player_id)
		):
			return {"kind": "peek"}
		if stage == "craft":
			return _plan_craft(s, p)
		if XZ.dist(p, BAG) <= float(FINALE_REACH["bag"]) + float(BAG["r"]):
			return {"kind": "notYet"}
		return {"kind": "none"}
	var g: Variant = s["globe"]
	if g == null:
		return {"kind": "none"}
	if g["holder"] == player_id:
		return {"kind": "deliver"} if XZ.dist(p, SANTA_SPOT) <= float(FINALE_REACH["santa"]) else {"kind": "none"}
	if g["holder"] == null and XZ.dist(p, g) <= float(FINALE_REACH["globe"]):
		return {"kind": "take"}
	return {"kind": "none"}


static func _any_scrap(c: Dictionary, pred: Callable) -> bool:
	for id: String in SCRAPS:
		if pred.call(c["scraps"][id]):
			return true
	return false


static func _plan_craft(s: Dictionary, p: Dictionary) -> Dictionary:
	var c: Dictionary = s["craft"]
	var pid: Variant = p["id"]
	if _any_scrap(c, func(v: Variant) -> bool: return v == pid):
		return {"kind": "putScrap"} if XZ.dist(p, GIFT_BOX) <= float(FINALE_REACH["box"]) + float(GIFT_BOX["r"]) else {"kind": "none"}
	if _any_scrap(c, func(v: Variant) -> bool: return v == "bag") and XZ.dist(p, BAG) <= float(FINALE_REACH["bag"]) + float(BAG["r"]):
		return {"kind": "takeScrap"}
	var side: Variant = _near_side(p)
	if side == null:
		return {"kind": "none"}
	if _any_scrap(c, func(v: Variant) -> bool: return v != "box"):
		return {"kind": "notYet"}
	if not c["wrapped"]:
		return {"kind": "hold", "hold": "wrap", "key": side}
	if c["bow"] == null and not (c["pulls"] as Array).has(pid):
		return {"kind": "pull", "side": side}
	return {"kind": "none"}


static func _near_side(p: Dictionary) -> Variant:
	for k: String in ["L", "R"]:
		if XZ.dist(p, WRAP_SIDES[k]) <= float(FINALE_REACH["side"]):
			return k
	return null


static func _same_hold(a: Dictionary, h: Dictionary) -> bool:
	return a["kind"] == "hold" and a["hold"] == h["kind"] and a["key"] == h["key"]


static func hold_progress(s: Dictionary, player_id: String) -> Variant:
	var h: Variant = s["hold"].get(player_id)
	if h == null:
		return null
	if h["kind"] == "lift":
		return minf(1.0, float(s["lift"]) / float(PREP_HOLD["lift"]))
	if h["kind"] == "wrap":
		return minf(1.0, float(s["craft"]["wrap"]) / float(CRAFT["wrap"]))
	return minf(1.0, float(h["t"]) / float(PREP_HOLD[h["kind"]]))


static func timer_left(s: Dictionary) -> Variant:
	return null if s["timer"] == null else maxf(0.0, float(s["timer"]) / float(PHOTO_PLAY["timer"]))


static func _stop_hold(s: Dictionary, id: Variant, fx: Array) -> Dictionary:
	var hold: Dictionary = (s["hold"] as Dictionary).duplicate()
	hold.erase(id)
	fx.append({"type": "chargeStop", "playerId": id})
	return JS.with_(s, {"hold": hold})


static func _stop_kind(s: Dictionary, kind: Variant, fx: Array) -> Dictionary:
	var hold: Dictionary = s["hold"]
	for id: Variant in hold.keys():
		if kind == null or hold[id]["kind"] == kind:
			s = _stop_hold(s, id, fx)
	return s


static func _hold_keys(s: Dictionary, kind: String) -> Array:
	var out: Array = []
	for h: Dictionary in (s["hold"] as Dictionary).values():
		if h["kind"] == kind:
			out.append(h["key"])
	return out


## 리본을 묶었다 → 선물 완성 → 묶은 요정이 스노글로브를 든다
static func _tie(s: Dictionary, fx: Array, neat: bool, by: Variant) -> Dictionary:
	var p: Dictionary = JS.find_by(s["players"], "id", by)
	if p.is_empty():
		p = s["players"][0]
	s = (
		JS
		. with_(
			s,
			{
				"craft": JS.with_(s["craft"], {"bow": "neat" if neat else "lopsided"}),
				"opened": true,
				"opener": p["id"],
				"globe": {"holder": p["id"], "x": p["x"], "z": p["z"]},
			}
		)
	)
	s = _stop_kind(s, null, fx)
	fx.append({"type": "tied", "neat": neat})
	fx.append({"type": "opened", "playerId": p["id"]})
	return s


static func step(state: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var fx: Array = []
	var s: Dictionary = state
	var was_ready: bool = prep_done(s)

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
		if _GROUP.has(h["kind"]) or t < float(PREP_HOLD[h["kind"]]):
			var hold: Dictionary = (s["hold"] as Dictionary).duplicate()
			hold[pid] = JS.with_(h, {"t": t})
			s = JS.with_(s, {"hold": hold})
			continue
		if h["kind"] == "hang":
			var items: Array = []
			for i: Dictionary in s["items"]:
				if i["carriedBy"] != pid:
					items.append(i)
			s = JS.with_(s, {"items": items, "bellsHung": true})
			fx.append({"type": "hung", "playerId": pid})
		elif h["kind"] == "brush":
			var br: Array = (s["brushed"] as Array).duplicate()
			br.append(h["key"])
			s = JS.with_(s, {"brushed": br})
			fx.append({"type": "brushed", "playerId": pid, "id": h["key"]})
		elif h["kind"] == "rein":
			var id: Variant = h["key"]
			if not (s["reined"] as Array).has(id):
				var rn: Array = (s["reined"] as Array).duplicate()
				rn.append(id)
				s = JS.with_(s, {"reined": rn})
			fx.append({"type": "reined", "playerId": pid, "id": id})
		s = _stop_hold(s, pid, fx)
	# 함께 싣기
	if not s["sackLoaded"]:
		var n: int = _hold_keys(s, "lift").size()
		var lift: float = float(s["lift"]) + dt if n >= need_for(s) else maxf(0.0, float(s["lift"]) - dt * 2.0)
		s = JS.with_(s, {"lift": lift})
		if lift >= float(PREP_HOLD["lift"]):
			s = JS.with_(s, {"sackLoaded": true, "lift": PREP_HOLD["lift"]})
			s = _stop_kind(s, "lift", fx)
			fx.append({"type": "loaded"})

	# 포장
	if stage_of(s) == "craft" and not s["craft"]["wrapped"]:
		var sides: Dictionary = {}
		for k: Variant in _hold_keys(s, "wrap"):
			sides[k] = true
		var c: Dictionary = s["craft"]
		if sides.size() >= need_for(s):
			c = JS.with_(c, {"wrap": float(c["wrap"]) + dt})
		elif sides.size() > 0:
			c = JS.with_(c, {"wrinkle": float(c["wrinkle"]) + dt})
			if float(c["wrinkle"]) >= float(CRAFT["wrinkle"]) and not c["crumpled"]:
				c = JS.with_(c, {"crumpled": true})
				fx.append({"type": "crumpled"})
		s = JS.with_(s, {"craft": c})
		if float(c["wrap"]) >= float(CRAFT["wrap"]):
			s = JS.with_(s, {"craft": JS.with_(c, {"wrap": CRAFT["wrap"], "wrapped": true})})
			s = _stop_kind(s, "wrap", fx)
			fx.append({"type": "wrapped"})
	# 리본: 늦으면 한쪽만 큰 나비
	if s["craft"]["pullT"] != null and s["craft"]["bow"] == null:
		var pull_t: float = float(s["craft"]["pullT"]) + dt
		s = JS.with_(s, {"craft": JS.with_(s["craft"], {"pullT": pull_t})})
		if pull_t > float(CRAFT["bow"]):
			var pulls: Array = s["craft"]["pulls"]
			s = _tie(s, fx, false, pulls[pulls.size() - 1])

	# 2) 누르는 행동
	for p: Dictionary in s["players"]:
		var pid: Variant = p["id"]
		var inp: Variant = inputs.get(pid)
		if inp == null or inp.get("actionDown") != true or s["hold"].has(pid):
			continue
		var a: Dictionary = plan_action(s, pid)
		var kind: String = a["kind"]
		if kind == "pick":
			var items: Array = (s["items"] as Array).duplicate()
			for k: int in items.size():
				var it: Dictionary = items[k]
				if it["carriedBy"] == null and XZ.dist(p, it) <= float(FINALE_REACH["bells"]):
					items[k] = JS.with_(it, {"carriedBy": pid})
					break
			s = JS.with_(s, {"items": items})
			fx.append({"type": "pick", "playerId": pid, "itemId": "bells"})
		elif kind == "drop":
			var items2: Array = []
			for i: Dictionary in s["items"]:
				items2.append(JS.with_(i, {"carriedBy": null, "x": p["x"], "z": p["z"]}) if i["carriedBy"] == pid else i)
			s = JS.with_(s, {"items": items2})
			fx.append({"type": "drop", "playerId": pid, "itemId": "bells"})
		elif kind == "hold":
			var hold2: Dictionary = (s["hold"] as Dictionary).duplicate()
			hold2[pid] = {"kind": a["hold"], "key": a["key"], "t": 0}
			s = JS.with_(s, {"hold": hold2})
			fx.append({"type": "charge", "playerId": pid, "kind": a["hold"], "key": a["key"]})
		elif kind == "peek":
			var was: bool = stocking_checked(s)
			var pk: Array = (s["peeked"] as Array).duplicate()
			pk.append(pid)
			s = JS.with_(s, {"peeked": pk})
			fx.append({"type": "peek", "playerId": pid, "first": pk.size() == 1})
			if not was and stocking_checked(s):
				fx.append({"type": "stockingChecked"})
		elif kind == "takeScrap" or kind == "putScrap":
			var from: Variant = "bag" if kind == "takeScrap" else pid
			var sc: Dictionary = s["craft"]["scraps"]
			var id: String = ""
			for k: String in SCRAPS:
				if sc[k] == from:
					id = k
					break
			var to: Variant = pid if kind == "takeScrap" else "box"
			s = JS.with_(s, {"craft": JS.with_(s["craft"], {"scraps": JS.with_(sc, {id: to})})})
			fx.append({"type": "scrapTaken" if kind == "takeScrap" else "scrapIn", "playerId": pid, "scrap": id})
		elif kind == "pull":
			var pulls2: Array = (s["craft"]["pulls"] as Array).duplicate()
			pulls2.append(pid)
			var pt: Variant = s["craft"]["pullT"]
			s = JS.with_(s, {"craft": JS.with_(s["craft"], {"pulls": pulls2, "pullT": 0 if pt == null else pt})})
			fx.append({"type": "pull", "playerId": pid, "side": a["side"]})
			if pulls2.size() >= need_for(s):
				s = _tie(s, fx, true, pid)
		elif kind == "timer":
			s = JS.with_(s, {"timer": PHOTO_PLAY["timer"]})
			fx.append({"type": "timerSet", "playerId": pid})
		elif kind == "take":
			s = JS.with_(s, {"globe": JS.with_(s["globe"], {"holder": pid})})
			fx.append({"type": "take", "playerId": pid})
		elif kind == "deliver":
			s = JS.with_(s, {"delivered": true})
			fx.append({"type": "deliver", "playerId": pid})
		elif kind == "notYet":
			fx.append({"type": "notYet", "playerId": pid})
	if not was_ready and prep_done(s):
		fx.append({"type": "ready"})

	# 3) 단체사진 예약
	if s["timer"] != null and not s["shot"]:
		var timer: float = float(s["timer"]) - dt
		if timer > 0.0:
			s = JS.with_(s, {"timer": timer})
		else:
			var all_on: bool = true
			var players: Array = s["players"]
			for i: int in players.size():
				if players[i]["connected"] and not on_spot(s, i):
					all_on = false
					break
			if all_on:
				s = JS.with_(s, {"timer": null, "shot": true})
				s = _stop_kind(s, null, fx)
				fx.append({"type": "shot"})
			else:
				s = JS.with_(s, {"timer": null, "misses": int(s["misses"]) + 1})
				fx.append({"type": "miss"})

	# 4) 이동
	var frozen: bool = (s["chapter"] == 5 and s["shot"]) or s["delivered"]
	var world: Dictionary = _world_of(s)
	var moved: Array = []
	for p: Dictionary in s["players"]:
		var inp: Variant = inputs.get(p["id"])
		if frozen or not p["connected"] or inp == null or s["hold"].has(p["id"]):
			moved.append(JS.with_(p, {"moving": false}) if p["moving"] else p)
			continue
		moved.append(JS.with_(p, Player.step_player(p, inp["move"], dt, world)))
	s = JS.with_(s, {"players": moved})
	var items3: Array = []
	for i: Dictionary in s["items"]:
		var h: Dictionary = {}
		if i["carriedBy"] != null:
			h = JS.find_by(s["players"], "id", i["carriedBy"])
		items3.append(JS.with_(i, {"x": h["x"], "z": h["z"]}) if not h.is_empty() else i)
	s = JS.with_(s, {"items": items3})
	var g: Variant = s["globe"]
	if g != null and g["holder"] != null and str(g["holder"]) != "":
		var gh: Dictionary = JS.find_by(s["players"], "id", g["holder"])
		if not gh.is_empty():
			s = JS.with_(s, {"globe": JS.with_(g, {"x": gh["x"], "z": gh["z"]})})
	return {"state": s, "events": fx}


## 요정이 나갔다: 스노글로브는 안전 지점에, 방울은 그 자리에, 든 조각은 가방으로
static func leave(s: Dictionary, player_id: String) -> Dictionary:
	var me: Dictionary = JS.find_by(s["players"], "id", player_id)
	var players: Array = []
	for p: Dictionary in s["players"]:
		players.append(JS.with_(p, {"connected": false, "moving": false}) if p["id"] == player_id else p)
	var globe: Variant = s["globe"]
	if globe != null and globe["holder"] == player_id:
		globe = {"holder": null, "x": GLOBE_SAFE["x"], "z": GLOBE_SAFE["z"]}
	var items: Array = []
	for i: Dictionary in s["items"]:
		if i["carriedBy"] == player_id:
			items.append(
				JS.with_(
					i, {"carriedBy": null, "x": me["x"] if not me.is_empty() else i["x"], "z": me["z"] if not me.is_empty() else i["z"]}
				)
			)
		else:
			items.append(i)
	var hold: Dictionary = (s["hold"] as Dictionary).duplicate()
	hold.erase(player_id)
	var scraps: Dictionary = {}
	var sc: Dictionary = s["craft"]["scraps"]
	for k: Variant in sc:
		scraps[k] = "bag" if sc[k] == player_id else sc[k]
	return JS.with_(
		s, {"players": players, "globe": globe, "items": items, "hold": hold, "craft": JS.with_(s["craft"], {"scraps": scraps})}
	)
