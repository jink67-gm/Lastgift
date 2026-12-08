# 팀 시도(run) 상태(웹판 src/core/run.ts를 1:1로 옮김): 팀 시계, 장 전이, 기억, 체크포인트, 재시도, 산타 전달.
# 방장만 이 리듀서를 돌린다. 모든 명령은 방장이 받은 시각(at, ms)을 달고 들어온다.
class_name Run
extends RefCounted

const SCHEMA_VERSION: int = 1
const _SEEN_LIMIT: int = 256

## 시간 제한(기본 꺼짐). 웹판 주소 &timelimit에 해당한다
static var time_limit_on: bool = false
static var RUN_MS: float = GameData.num("data_chapters", "RUN_MS")
static var CHAPTERS: Array = GameData.get_value("data_chapters", "CHAPTERS")


static func chapter(id: Variant) -> Dictionary:
	return CHAPTERS[int(id)]


static func _includes(arr: Array, v: Variant) -> bool:
	for x: Variant in arr:
		if typeof(x) == typeof(v) or (x is float or x is int) and (v is float or v is int):
			if x == v:
				return true
	return false


static func _cat(arr: Array, v: Variant) -> Array:
	var o: Array = arr.duplicate()
	o.append(v)
	return o


# ── 시계 ────────────────────────────────────────────────


static func remaining_at(s: Dictionary, at: float) -> float:
	var r: float = s["remainingMs"] if s["runningSince"] == null else float(s["remainingMs"]) - (at - float(s["runningSince"]))
	return maxf(0.0, r)


static func deadline(s: Dictionary) -> Variant:
	return null if s["runningSince"] == null else float(s["runningSince"]) + float(s["remainingMs"])


static func _freeze(s: Dictionary, at: float) -> Dictionary:
	if s["runningSince"] == null:
		return s
	return JS.with_(s, {"remainingMs": remaining_at(s, at), "runningSince": null})


static func _maybe_run(s: Dictionary, at: float) -> Dictionary:
	var can_run: bool = s["phase"] == "play" and (s["pauseReasons"] as Array).is_empty() and s["resumeAt"] == null
	if not can_run or s["runningSince"] != null:
		return s
	return JS.with_(s, {"runningSince": at})


static func _advance_to(s: Dictionary, at: float, fx: Array) -> Dictionary:
	if s["resumeAt"] != null and (s["pauseReasons"] as Array).is_empty() and at >= float(s["resumeAt"]):
		var resume_at: float = s["resumeAt"]
		s = _maybe_run(JS.with_(s, {"resumeAt": null}), resume_at)
	var end: Variant = deadline(s)
	if time_limit_on and s["phase"] == "play" and end != null and at > float(end):
		s = JS.with_(s, {"phase": "timeout", "remainingMs": 0, "runningSince": null})
		fx.append({"type": "timeout", "chapterId": s["chapterId"]})
	return s


# ── 생성·체크포인트 ─────────────────────────────────────


static func create_run(run_id: String, room_id: String, seed: float) -> Dictionary:
	return {
		"schemaVersion": SCHEMA_VERSION,
		"runId": run_id,
		"roomId": room_id,
		"seed": seed,
		"epoch": 0,
		"phase": "lobby",
		"cutscene": null,
		"introPending": true,
		"chapterId": 0,
		"remainingMs": RUN_MS,
		"runningSince": null,
		"savedRemainingMs": maxf(RUN_MS, float(chapter(0)["floorMs"])),
		"completedChapters": [],
		"memories": [],
		"timeAssistMs": 0,
		"retryCount": 0,
		"progress": {},
		"snowglobe": null,
		"pauseReasons": [],
		"resumeAt": null,
		"seen": [],
		"outcome": null,
		"photo": null,
	}


static func to_checkpoint(s: Dictionary) -> Dictionary:
	var cp: Dictionary = {
		"schemaVersion": s["schemaVersion"],
		"runId": s["runId"],
		"roomId": s["roomId"],
		"chapterId": s["chapterId"],
		"savedRemainingMs": maxf(0.0, XZ.js_round(s["savedRemainingMs"])),
		"completedChapters": (s["completedChapters"] as Array).duplicate(),
		"memories": (s["memories"] as Array).duplicate(),
		"timeAssistMs": maxf(0.0, XZ.js_round(s["timeAssistMs"])),
		"retryCount": s["retryCount"],
		"seed": s["seed"],
	}
	if s["photo"] != null:
		cp["photo"] = s["photo"]
	return cp


static func from_checkpoint(cp: Dictionary) -> Dictionary:
	var base: Dictionary = create_run(cp["runId"], cp["roomId"], cp["seed"])
	return (
		JS
		. with_(
			base,
			{
				"introPending": false,
				"chapterId": cp["chapterId"],
				"remainingMs": cp["savedRemainingMs"],
				"savedRemainingMs": cp["savedRemainingMs"],
				"completedChapters": (cp["completedChapters"] as Array).duplicate(),
				"memories": (cp["memories"] as Array).duplicate(),
				"timeAssistMs": cp["timeAssistMs"],
				"retryCount": cp["retryCount"],
				"snowglobe": {"holder": null} if _includes(cp["completedChapters"], 5) else null,
				"photo": cp.get("photo"),
			}
		)
	)


# ── 리듀서 ──────────────────────────────────────────────


static func _reject(s: Dictionary, cmd: Dictionary, reason: String, fx: Array) -> Dictionary:
	fx.append({"type": "rejected", "command": cmd["type"], "reason": reason})
	return s


static func _check_client(s: Dictionary, m: Dictionary) -> String:
	if m.has("runId") and m["runId"] != s["runId"]:
		return "otherRun"
	if m.has("eventId") and _includes(s["seen"], m["eventId"]):
		return "duplicate"
	if m.has("epoch") and m["epoch"] != s["epoch"]:
		return "staleEpoch"
	return ""


static func _mark_seen(s: Dictionary, m: Dictionary) -> Dictionary:
	if not m.has("eventId"):
		return s
	var seen: Array = _cat(s["seen"], m["eventId"])
	return JS.with_(s, {"seen": seen.slice(seen.size() - _SEEN_LIMIT) if seen.size() > _SEEN_LIMIT else seen})


static func _complete_chapter(s: Dictionary, at: float, id: Variant, fx: Array) -> Dictionary:
	s = _freeze(s, at)
	var def: Dictionary = chapter(id)
	var completed: Array = _cat(s["completedChapters"], id)
	var memories: Array = s["memories"]
	var added: bool = false
	if def["memory"] != null and not _includes(s["memories"], def["memory"]):
		memories = _cat(s["memories"], def["memory"])
		added = true
	fx.append({"type": "chapterComplete", "chapterId": id})
	if added:
		fx.append({"type": "memory", "memory": def["memory"]})
	var nxt: int = int(id) + 1
	var floor_ms: float = chapter(nxt)["floorMs"]
	var saved: float = maxf(float(s["remainingMs"]), floor_ms)
	s = (
		JS
		. with_(
			s,
			{
				"completedChapters": completed,
				"memories": memories,
				"chapterId": nxt,
				"epoch": int(s["epoch"]) + 1,
				"remainingMs": saved,
				"savedRemainingMs": saved,
				"timeAssistMs": float(s["timeAssistMs"]) + (saved - float(s["remainingMs"])),
				"progress": {},
				"phase": "cutscene",
				"cutscene": "chapter%dEnd" % int(id),
			}
		)
	)
	fx.append({"type": "cutscene", "id": s["cutscene"]})
	fx.append({"type": "save", "checkpoint": to_checkpoint(s)})
	return s


static func reduce(state: Dictionary, cmd: Dictionary) -> Dictionary:
	var fx: Array = []
	var at: float = cmd["at"]
	var s: Dictionary = _advance_to(state, at, fx)
	var t: String = cmd["type"]
	match t:
		"tick":
			pass
		"start":
			if s["phase"] != "lobby":
				s = _reject(s, cmd, "notInLobby", fx)
			elif s["introPending"]:
				s = JS.with_(s, {"introPending": false, "phase": "cutscene", "cutscene": "intro"})
				fx.append({"type": "cutscene", "id": "intro"})
				fx.append({"type": "save", "checkpoint": to_checkpoint(s)})
			else:
				s = _maybe_run(JS.with_(s, {"phase": "play"}), at)
		"savePhoto":
			if s["phase"] != "cutscene":
				s = _reject(s, cmd, "noCutscene", fx)
			elif s["photo"] == null:
				s = JS.with_(s, {"photo": cmd["photo"]})
				fx.append({"type": "save", "checkpoint": to_checkpoint(s)})
		"cutsceneDone":
			if s["phase"] != "cutscene":
				s = _reject(s, cmd, "noCutscene", fx)
			else:
				s = _maybe_run(JS.with_(s, {"phase": "play", "cutscene": null}), at)
		"setProgress":
			if s["phase"] != "play":
				s = _reject(s, cmd, "notPlaying", fx)
			else:
				s = JS.with_(s, {"progress": JS.with_(s["progress"], {cmd["key"]: cmd.get("value")})})
		"lightFail":
			if s["phase"] != "play":
				s = _reject(s, cmd, "notPlaying", fx)
			else:
				var progress: Dictionary = (s["progress"] as Dictionary).duplicate()
				for k: Variant in chapter(s["chapterId"])["lightResetKeys"]:
					progress.erase(k)
				s = JS.with_(s, {"progress": progress})
		"completeChapter":
			var bad: String = _check_client(s, cmd)
			if bad != "":
				return {"state": _reject(s, cmd, bad, fx), "effects": fx}
			s = _mark_seen(s, cmd)
			if s["phase"] != "play":
				s = _reject(s, cmd, "notPlaying", fx)
			elif cmd["chapterId"] != s["chapterId"] or _includes(s["completedChapters"], cmd["chapterId"]):
				s = _reject(s, cmd, "notCurrentChapter", fx)
			elif cmd["chapterId"] == 5 or cmd["chapterId"] == 6:
				s = _reject(s, cmd, "useSpecificAction", fx)
			else:
				s = _complete_chapter(s, at, cmd["chapterId"], fx)
		"retry":
			var bad: String = _check_client(s, cmd)
			if bad != "":
				return {"state": _reject(s, cmd, bad, fx), "effects": fx}
			s = _mark_seen(s, cmd)
			if s["phase"] != "timeout":
				s = _reject(s, cmd, "notTimedOut", fx)
			else:
				s = (
					JS
					. with_(
						s,
						{
							"phase": "play",
							"epoch": int(s["epoch"]) + 1,
							"retryCount": int(s["retryCount"]) + 1,
							"remainingMs": s["savedRemainingMs"],
							"runningSince": null,
							"progress": {},
							"snowglobe": {"holder": null} if _includes(s["completedChapters"], 5) else null,
						}
					)
				)
				s = _maybe_run(s, at)
				fx.append({"type": "retry", "chapterId": s["chapterId"]})
				fx.append({"type": "save", "checkpoint": to_checkpoint(s)})
		"openBag":
			var bad: String = _check_client(s, cmd)
			if bad != "":
				return {"state": _reject(s, cmd, bad, fx), "effects": fx}
			s = _mark_seen(s, cmd)
			if s["phase"] != "play" or s["chapterId"] != 5:
				s = _reject(s, cmd, "notChapter5", fx)
			elif s["snowglobe"] != null:
				s = _reject(s, cmd, "alreadyMade", fx)
			else:
				s = JS.with_(s, {"snowglobe": {"holder": cmd["playerId"]}})
				s = _complete_chapter(s, at, 5, fx)
		"takeSnowglobe":
			var bad: String = _check_client(s, cmd)
			if bad != "":
				return {"state": _reject(s, cmd, bad, fx), "effects": fx}
			s = _mark_seen(s, cmd)
			if s["phase"] != "play" or s["snowglobe"] == null or s["snowglobe"]["holder"] != null:
				s = _reject(s, cmd, "notAvailable", fx)
			else:
				s = JS.with_(s, {"snowglobe": {"holder": cmd["playerId"]}})
		"deliver":
			var bad: String = _check_client(s, cmd)
			if bad != "":
				return {"state": _reject(s, cmd, bad, fx), "effects": fx}
			s = _mark_seen(s, cmd)
			var holder: Variant = s["snowglobe"]["holder"] if s["snowglobe"] != null else null
			if s["phase"] != "play" or s["chapterId"] != 6:
				s = _reject(s, cmd, "notPlaying", fx)
			elif holder == null or holder != cmd["playerId"]:
				s = _reject(s, cmd, "notHolder", fx)
			else:
				s = _freeze(s, at)
				s = (
					JS
					. with_(
						s,
						{
							"phase": "ending",
							"outcome": "win",
							"completedChapters": _cat(s["completedChapters"], 6),
							"epoch": int(s["epoch"]) + 1,
						}
					)
				)
				fx.append({"type": "ending", "outcome": "win"})
				fx.append({"type": "save", "checkpoint": to_checkpoint(s)})
		"pause":
			if not _includes(s["pauseReasons"], cmd["reason"]):
				s = _freeze(s, at)
				s = JS.with_(s, {"pauseReasons": _cat(s["pauseReasons"], cmd["reason"]), "resumeAt": null})
				fx.append({"type": "paused", "reasons": s["pauseReasons"]})
		"resume":
			if _includes(s["pauseReasons"], cmd["reason"]):
				var reasons: Array = []
				for r: Variant in s["pauseReasons"]:
					if r != cmd["reason"]:
						reasons.append(r)
				s = JS.with_(s, {"pauseReasons": reasons})
				if reasons.is_empty():
					var resume_at: float = maxf(float(cmd["resumeAt"]), at)
					s = JS.with_(s, {"resumeAt": resume_at})
					fx.append({"type": "resumeAt", "at": resume_at})
					s = _advance_to(s, at, fx)
		"playerLeft":
			if s["snowglobe"] != null and s["snowglobe"]["holder"] == cmd["playerId"]:
				s = JS.with_(s, {"snowglobe": {"holder": null}})
	return {"state": s, "effects": fx}


static func reduce_all(state: Dictionary, cmds: Array) -> Dictionary:
	var effects: Array = []
	var s: Dictionary = state
	for c: Dictionary in cmds:
		var r: Dictionary = reduce(s, c)
		s = r["state"]
		effects.append_array(r["effects"])
	return {"state": s, "effects": effects}
