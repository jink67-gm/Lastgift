# 여러 기기: 한 요정의 연결이 끊기거나 다시 들어왔을 때 장 상태를 고친다(웹판 src/core/presence.ts).
class_name Presence
extends RefCounted


static func _is_sewing(v: Variant) -> bool:
	return v is Dictionary and v.get("players") is Array and v.get("crate") is Dictionary and v.get("handles") is Array


static func _drop_at(o: Dictionary, key: String, id: String, at: Dictionary) -> Dictionary:
	if o.get(key) != id or not o.has(key):
		return o
	var patch: Dictionary = {key: null}
	if o.has("x"):
		patch["x"] = at["x"]
		patch["z"] = at["z"]
	return JS.with_(o, patch)


static func player_gone(state: Variant, id: String) -> Variant:
	if _is_sewing(state):
		return Sewing.player_left(state, id)["state"]
	if not (state is Dictionary):
		return state
	var s: Dictionary = state
	var players: Array = s["players"] if s.get("players") is Array else []
	var me: Dictionary = JS.find_by(players, "id", id)
	if me.is_empty() and _is_sewing(s.get("sewing")):
		me = JS.find_by(s["sewing"]["players"], "id", id)
	if me.is_empty():
		return state
	var at: Dictionary = XZ.of(me["x"], me["z"])
	var out: Dictionary = s.duplicate()
	if players.size() > 0:
		var ps: Array = []
		for p: Dictionary in players:
			if p["id"] != id:
				ps.append(p)
				continue
			var patch: Dictionary = {"connected": false, "moving": false}
			if p.has("handUp"):
				patch["handUp"] = false
			if p.has("mapOpen"):
				patch["mapOpen"] = false
			ps.append(JS.with_(p, patch))
		out["players"] = ps
	if s.get("items") is Array:
		var items: Array = []
		for it: Dictionary in s["items"]:
			items.append(_drop_at(it, "carriedBy", id, at))
		out["items"] = items
	if s.get("ball") is Dictionary:
		out["ball"] = _drop_at(s["ball"], "carriedBy", id, at)
	if s.get("globe") is Dictionary:
		out["globe"] = _drop_at(s["globe"], "holder", id, at)
	if s.has("cranking") and s["cranking"] == id:
		out["cranking"] = null
	if s.get("hold") is Dictionary and (s["hold"] as Dictionary).has(id):
		var hold: Dictionary = (s["hold"] as Dictionary).duplicate()
		hold.erase(id)
		out["hold"] = hold
	if _is_sewing(s.get("sewing")):
		out["sewing"] = Sewing.player_left(s["sewing"], id)["state"]
	return out


static func player_back(state: Variant, id: String) -> Variant:
	if _is_sewing(state):
		return Sewing.player_rejoined(state, id)
	if not (state is Dictionary):
		return state
	var s: Dictionary = state
	var out: Dictionary = s.duplicate()
	if s.get("players") is Array:
		var ps: Array = []
		for p: Dictionary in s["players"]:
			ps.append(JS.with_(p, {"connected": true, "moving": false}) if p["id"] == id else p)
		out["players"] = ps
	if _is_sewing(s.get("sewing")):
		out["sewing"] = Sewing.player_rejoined(s["sewing"], id)
	return out
