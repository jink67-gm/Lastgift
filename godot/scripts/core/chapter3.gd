# 3장 규칙(웹판 src/core/chapter3.ts를 1:1로 옮김). 방장만 계산한다.
# - 공은 하나. 빈손 요정이 들고, 든 요정은 가장 가까운 친구에게 던진다(늘 받는다). 친구가 없으면 앞에 내려놓는다.
# - 콩이는 공을 쫓아 리본을 물면 모두 처음부터. 공을 든 채 민재네 대문 안쪽 자리에 들어가면 완료.
class_name Chapter3
extends RefCounted

const _D: String = "data_chapter3"
const CAMERA_YAW: float = PI / 4.0
const PASS: Dictionary = {"min": 0.8, "max": 9.5, "base": 0.5, "per": 0.04}
const CARRY_SPEED: float = 0.85
const KONGI: Dictionary = {"speed": 3.0, "wake": 8.0, "bite": 0.7, "look": 0.5, "tugSec": 1.6, "circleR": 1.1, "radius": 0.32}

static var BALL_SPOT: Dictionary = GameData.get_value(_D, "BALL_SPOT")
static var CH3_BOUNDS: Dictionary = GameData.get_value(_D, "CH3_BOUNDS")
static var CH3_START: Dictionary = GameData.get_value(_D, "CH3_START")
static var ELF_COLLIDERS: Array = GameData.get_value(_D, "ELF_COLLIDERS")
static var KONGI_COLLIDERS: Array = GameData.get_value(_D, "KONGI_COLLIDERS")
static var KONGI_DEN: Dictionary = GameData.get_value(_D, "KONGI_DEN")
static var ELF_WORLD: Dictionary = {"colliders": ELF_COLLIDERS, "bounds": CH3_BOUNDS, "cameraYaw": CAMERA_YAW}


static func _start_players(ids: Array, prev: Array = []) -> Array:
	var spawns: Array = CH3_START["spawns"]
	var out: Array = []
	for i: int in ids.size():
		var sp: Dictionary = spawns[i % spawns.size()]
		var was: Dictionary = JS.find_by(prev, "id", ids[i])
		(
			out
			. append(
				{
					"id": ids[i],
					"x": sp["x"],
					"z": sp["z"],
					"facing": PI + PI / 4.0,
					"moving": false,
					"connected": was["connected"] if not was.is_empty() else true,
					"handUp": false,
				}
			)
		)
	return out


static func _sleeping_kongi() -> Dictionary:
	return {
		"x": KONGI_DEN["x"],
		"z": KONGI_DEN["z"],
		"facing": PI / 4.0,
		"mode": "sleep",
		"left": 0,
		"biting": null,
		"spin": 0,
		"moving": false,
	}


static func _start_ball() -> Dictionary:
	return {"x": CH3_START["ball"]["x"], "z": CH3_START["ball"]["z"], "carriedBy": null, "flight": null}


static func create_chapter3(player_ids: Array, seed: float = 1.0) -> Dictionary:
	return {
		"players": _start_players(player_ids),
		"ball": _start_ball(),
		"kongi": _sleeping_kongi(),
		"time": 0,
		"seed": seed,
		"complete": false,
		"passes": 0,
		"restarts": 0,
	}


static func in_ball_spot(p: Dictionary) -> bool:
	var l: Dictionary = DataLane.to_lane(p)
	return XZ.hypot(float(l["s"]) - float(BALL_SPOT["s"]), float(l["t"]) - float(BALL_SPOT["t"])) <= float(BALL_SPOT["r"])


## 공을 든 요정이 지금 던질 친구(없으면 null)
static func pass_target(s: Dictionary, from: Dictionary) -> Variant:
	var best: Variant = null
	var bd: float = INF
	for q: Dictionary in s["players"]:
		if q["id"] == from["id"] or not q["connected"]:
			continue
		var d: float = XZ.dist(q, from)
		if d < PASS["min"] or d > PASS["max"]:
			continue
		if d < bd:
			bd = d
			best = q
	return best


static func _free_spot(p: Dictionary) -> bool:
	for c: Dictionary in ELF_COLLIDERS:
		if Collision.overlaps(p, 0.22, c):
			return false
	return true


static func plan_action(s: Dictionary, player_id: String) -> Dictionary:
	var p: Dictionary = JS.find_by(s["players"], "id", player_id)
	if p.is_empty() or not p["connected"] or s["complete"]:
		return {"kind": "none"}
	var b: Dictionary = s["ball"]
	if b["carriedBy"] == player_id:
		if s["kongi"]["mode"] == "tug":
			return {"kind": "held"}
		var to: Variant = pass_target(s, p)
		if to != null:
			return {"kind": "throw", "to": to["id"]}
		return {"kind": "drop"} if _free_spot(Carry.drop_point(p)) else {"kind": "none"}
	if s["kongi"]["mode"] == "tug":
		return {"kind": "none"}
	if b["carriedBy"] == null and b["flight"] == null and XZ.dist(p, b) <= Carry.PICK_RANGE:
		return {"kind": "pick"}
	return {"kind": "none"}


static func _finish(s: Dictionary, fx: Array) -> Dictionary:
	var spot: Dictionary = DataLane.w(BALL_SPOT["s"], BALL_SPOT["t"])
	var e: Dictionary = {"type": "complete"}
	if s["ball"]["carriedBy"] != null:
		e["playerId"] = s["ball"]["carriedBy"]
	fx.append(e)
	var k: Dictionary = s["kongi"]
	return (
		JS
		. with_(
			s,
			{
				"complete": true,
				"ball": {"x": spot["x"], "z": spot["z"], "carriedBy": null, "flight": null},
				"kongi":
				(
					JS
					. with_(
						k,
						{
							"mode": "circle",
							"biting": null,
							"left": 0,
							"spin": atan2(float(k["x"]) - float(spot["x"]), float(k["z"]) - float(spot["z"])),
						}
					)
				),
			}
		)
	)


static func step(state: Dictionary, inputs: Dictionary, dt: float) -> Dictionary:
	var fx: Array = []
	var s: Dictionary = JS.with_(state, {"time": float(state["time"]) + dt})

	# 1) 행동
	for p: Dictionary in s["players"]:
		var pid: Variant = p["id"]
		var inp: Variant = inputs.get(pid)
		if inp == null or inp.get("actionDown") != true:
			continue
		var a: Dictionary = plan_action(s, pid)
		var me: Dictionary = JS.find_by(s["players"], "id", pid)
		if a["kind"] == "pick":
			s = JS.with_(s, {"ball": JS.with_(s["ball"], {"carriedBy": pid})})
			fx.append({"type": "pick", "playerId": pid})
		elif a["kind"] == "drop":
			var d: Dictionary = Carry.drop_point(me)
			s = JS.with_(s, {"ball": {"x": d["x"], "z": d["z"], "carriedBy": null, "flight": null}})
			fx.append({"type": "drop", "playerId": pid})
		elif a["kind"] == "throw":
			var to: Dictionary = JS.find_by(s["players"], "id", a["to"])
			var dd: float = XZ.dist(me, to)
			var flight: Dictionary = {
				"x0": me["x"],
				"z0": me["z"],
				"x1": to["x"],
				"z1": to["z"],
				"t": 0,
				"dur": float(PASS["base"]) + float(PASS["per"]) * dd,
				"from": pid,
				"to": to["id"],
			}
			s = JS.with_(s, {"passes": int(s["passes"]) + 1, "ball": {"x": me["x"], "z": me["z"], "carriedBy": null, "flight": flight}})
			if s["kongi"]["mode"] == "chase":
				s = JS.with_(s, {"kongi": JS.with_(s["kongi"], {"mode": "look", "left": KONGI["look"], "moving": false})})
			fx.append({"type": "throw", "playerId": pid, "to": to["id"]})

	# 2) 이동
	var frozen: bool = s["kongi"]["mode"] == "tug"
	var players: Array = []
	for p: Dictionary in s["players"]:
		var inp: Variant = inputs.get(p["id"])
		if not p["connected"] or inp == null or frozen:
			players.append(JS.with_(p, {"moving": false}) if p["moving"] else p)
			continue
		var k: float = CARRY_SPEED if s["ball"]["carriedBy"] == p["id"] else 1.0
		var mv: Dictionary = {"x": float(inp["move"]["x"]) * k, "y": float(inp["move"]["y"]) * k}
		players.append(JS.with_(p, Player.step_player(p, mv, dt, ELF_WORLD)))
	s = JS.with_(s, {"players": players})

	# 3) 공
	var b: Dictionary = s["ball"]
	if b["carriedBy"] != null:
		var cp: Dictionary = JS.find_by(s["players"], "id", b["carriedBy"])
		s = JS.with_(s, {"ball": JS.with_(b, {"x": cp["x"], "z": cp["z"]})})
	elif b["flight"] != null:
		var fl: Dictionary = b["flight"]
		var to: Dictionary = JS.find_by(s["players"], "id", fl["to"])
		var live: bool = not to.is_empty() and to["connected"]
		var f: Dictionary = JS.with_(
			fl, {"x1": to["x"] if live else fl["x1"], "z1": to["z"] if live else fl["z1"], "t": float(fl["t"]) + dt}
		)
		if float(f["t"]) < float(f["dur"]):
			var k: float = float(f["t"]) / float(f["dur"])
			s = (
				JS
				. with_(
					s,
					{
						"ball":
						(
							JS
							. with_(
								b,
								{
									"x": float(f["x0"]) + (float(f["x1"]) - float(f["x0"])) * k,
									"z": float(f["z0"]) + (float(f["z1"]) - float(f["z0"])) * k,
									"flight": f,
								}
							)
						)
					}
				)
			)
		elif live:
			s = JS.with_(s, {"ball": {"x": to["x"], "z": to["z"], "carriedBy": to["id"], "flight": null}})
			fx.append({"type": "catch", "playerId": to["id"]})
		else:
			s = JS.with_(s, {"ball": {"x": f["x1"], "z": f["z1"], "carriedBy": null, "flight": null}})
	if not s["complete"] and s["ball"]["carriedBy"] != null and s["kongi"]["mode"] != "tug":
		var c: Dictionary = JS.find_by(s["players"], "id", s["ball"]["carriedBy"])
		if in_ball_spot(c):
			s = _finish(s, fx)

	# 4) 콩이
	s = _step_kongi(s, dt, fx)
	return {"state": s, "events": fx}


static func _ball_goal(s: Dictionary) -> Dictionary:
	var f: Variant = s["ball"]["flight"]
	return XZ.of(f["x1"], f["z1"]) if f != null else XZ.of(s["ball"]["x"], s["ball"]["z"])


static func _move_kongi(k: Dictionary, to: Dictionary, speed: float, dt: float, stop_at: float = 0.0) -> Dictionary:
	var dx: float = float(to["x"]) - float(k["x"])
	var dz: float = float(to["z"]) - float(k["z"])
	var d: float = XZ.hypot(dx, dz)
	if d <= stop_at + 1e-3:
		return JS.with_(k, {"moving": false})
	var st: float = minf(speed * dt, d - stop_at)
	var n: Dictionary = Collision.move_circle(
		XZ.of(k["x"], k["z"]), XZ.of((dx / d) * st, (dz / d) * st), KONGI["radius"], KONGI_COLLIDERS, CH3_BOUNDS
	)
	return JS.with_(k, {"x": n["x"], "z": n["z"], "facing": atan2(dx, dz), "moving": true})


static func _step_kongi(s: Dictionary, dt: float, fx: Array) -> Dictionary:
	var k: Dictionary = s["kongi"]
	var goal: Dictionary = _ball_goal(s)
	var mode: String = k["mode"]
	if mode == "sleep":
		if not s["complete"] and XZ.dist(k, goal) <= float(KONGI["wake"]):
			k = JS.with_(k, {"mode": "chase"})
			fx.append({"type": "wake"})
	elif mode == "look":
		k = (
			JS
			. with_(
				k,
				{
					"left": float(k["left"]) - dt,
					"moving": false,
					"facing": atan2(float(goal["x"]) - float(k["x"]), float(goal["z"]) - float(k["z"])),
				}
			)
		)
		if float(k["left"]) <= 0.0:
			k = JS.with_(k, {"mode": "chase"})
	elif mode == "chase":
		var carrier: Dictionary = {}
		if s["ball"]["carriedBy"] != null:
			carrier = JS.find_by(s["players"], "id", s["ball"]["carriedBy"])
		var on_ground: bool = carrier.is_empty() and s["ball"]["flight"] == null
		var bite: float = KONGI["bite"]
		if (not carrier.is_empty() and XZ.dist(k, carrier) <= bite) or (on_ground and XZ.dist(k, goal) <= bite):
			var who: Variant = carrier["id"] if not carrier.is_empty() else null
			k = (
				JS
				. with_(
					k,
					{
						"mode": "tug",
						"left": KONGI["tugSec"],
						"biting": who,
						"moving": false,
						"facing": atan2(float(goal["x"]) - float(k["x"]), float(goal["z"]) - float(k["z"])),
					}
				)
			)
			fx.append({"type": "bite", "playerId": who})
		else:
			k = _move_kongi(k, goal, KONGI["speed"], dt, bite * 0.6)
	elif mode == "tug":
		var fc: float = k["facing"]
		k = (
			JS
			. with_(
				k,
				{
					"left": float(k["left"]) - dt,
					"x": float(k["x"]) - sin(fc) * 0.35 * dt,
					"z": float(k["z"]) - cos(fc) * 0.35 * dt,
				}
			)
		)
		if float(k["left"]) <= 0.0:
			fx.append({"type": "restart"})
			var ids: Array = []
			for q: Dictionary in s["players"]:
				ids.append(q["id"])
			return (
				JS
				. with_(
					s,
					{
						"players": _start_players(ids, s["players"]),
						"ball": _start_ball(),
						"kongi": _sleeping_kongi(),
						"restarts": int(s["restarts"]) + 1,
					}
				)
			)
	elif mode == "circle":
		var cr: float = KONGI["circleR"]
		var spin: float = float(k["spin"]) + (float(KONGI["speed"]) * 0.5 * dt) / cr
		var want: Dictionary = XZ.of(float(goal["x"]) + sin(spin) * cr, float(goal["z"]) + cos(spin) * cr)
		var n: Dictionary = _move_kongi(k, want, KONGI["speed"], dt)
		k = JS.with_(n, {"spin": spin, "facing": atan2(cos(spin), -sin(spin))})
	return JS.with_(s, {"kongi": k})
