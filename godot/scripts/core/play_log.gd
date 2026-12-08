# 플레이 기록(웹판 src/core/playLog.ts): 장마다 한 줄. 이 기기에만 저장한다.
class_name PlayLog
extends RefCounted

static var LOG_LIMIT: int = int(GameData.num("core_playLog", "LOG_LIMIT"))
const _ROLE: Dictionary = {"local": "한 기기", "host": "방장", "guest": "참가자"}


## FPS 모으기: 1~120 FPS 칸에 센다
class FrameStats:
	extends RefCounted
	var _bins: PackedInt32Array = PackedInt32Array()
	var count: int = 0
	var _sum: float = 0.0

	func _init() -> void:
		_bins.resize(121)

	func add(frame_sec: float) -> void:
		if not (frame_sec > 0.0) or frame_sec > 1.0:
			return
		var fps: int = int(maxf(1.0, minf(120.0, XZ.js_round(1.0 / frame_sec))))
		_bins[fps] += 1
		count += 1
		_sum += frame_sec

	func avg() -> float:
		return count / _sum if count else 0.0

	func low(p: float = 0.05) -> int:
		if not count:
			return 0
		var target: int = maxi(1, ceili(count * p))
		var seen: int = 0
		for f: int in range(1, 121):
			seen += _bins[f]
			if seen >= target:
				return f
		return 120


static func _has(ua: String, pat: String) -> bool:
	return RegEx.create_from_string(pat).search(ua) != null


static func short_ua(ua: String) -> String:
	var os: String = "?"
	for pair: Array in [
		["Windows", "Windows"],
		["CrOS", "ChromeOS"],
		["iPad|iPhone|Macintosh.*Mobile", "iPadOS"],
		["Android", "Android"],
		["Mac OS X", "macOS"],
		["Linux", "Linux"],
	]:
		if _has(ua, pair[0]):
			os = pair[1]
			break
	var br: String = "?"
	for pair: Array in [
		["Whale/", "Whale"],
		["Edg/", "Edge"],
		["SamsungBrowser/", "Samsung"],
		["Firefox/", "Firefox"],
		["Chrome/", "Chrome"],
		["Safari/", "Safari"],
	]:
		if _has(ua, pair[0]):
			br = pair[1]
			break
	var key: String = "Edg" if br == "Edge" else ("SamsungBrowser" if br == "Samsung" else br)
	var m: RegExMatch = RegEx.create_from_string("%s/(\\d+)" % key.replace("?", "\\?")).search(ua)
	var ver: String = m.get_string(1) if m != null else ""
	return "%s%s · %s" % [br, (" " + ver) if ver != "" else "", os]


static func upsert_log(list: Array, e: Dictionary) -> Array:
	var i: int = -1
	for k: int in list.size():
		var q: Dictionary = list[k]
		if q["runId"] == e["runId"] and q["chapterId"] == e["chapterId"] and q["role"] == e["role"]:
			i = k
			break
	var out: Array = list.duplicate()
	if i >= 0:
		out[i] = e
	else:
		out.append(e)
	return out.slice(maxi(0, out.size() - LOG_LIMIT))


static func is_chapter_log(v: Variant) -> bool:
	if not (v is Dictionary):
		return false
	var o: Dictionary = v
	return (
		o.get("runId") is String
		and (o.get("chapterId") is float or o.get("chapterId") is int)
		and (o.get("playSec") is float or o.get("playSec") is int)
		and o.get("device") is Dictionary
	)


static func _two(n: int) -> String:
	return "%02d" % n


static func _mmss(sec: float) -> String:
	return "%d:%s" % [floori(sec / 60.0), _two(int(XZ.js_round(fmod(sec, 60.0))))]


static func _num_str(v: Variant) -> String:
	var f: float = v
	return str(int(f)) if f == floorf(f) else str(f)


static func format_log(list: Array) -> String:
	var head: Array = ["날짜", "시각", "장", "역할", "인원", "놀이", "연출", "대기", "평균FPS", "느린5%", "품질", "재시도", "마침", "화면", "터치", "브라우저"]
	var lines: PackedStringArray = ["\t".join(PackedStringArray(head))]
	var bias_sec: int = int(Time.get_time_zone_from_system()["bias"]) * 60
	for e: Dictionary in list:
		var d: Dictionary = Time.get_datetime_dict_from_unix_time(floori(float(e["startedAt"]) / 1000.0) + bias_sec)
		var dev: Dictionary = e["device"]
		var row: Array = [
			"%d-%s-%s" % [d["year"], _two(d["month"]), _two(d["day"])],
			"%s:%s" % [_two(d["hour"]), _two(d["minute"])],
			"%s장" % _num_str(e["chapterId"]),
			_ROLE[e["role"]],
			_num_str(e["players"]),
			_mmss(e["playSec"]),
			_mmss(e["cutSec"]),
			_mmss(e["waitSec"]),
			str(int(XZ.js_round(e["fpsAvg"]))),
			str(int(XZ.js_round(e["fpsLow"]))),
			"낮음" if e["quality"] == "low" else "보통",
			_num_str(e["retries"]),
			"O" if e["done"] else "-",
			"%s×%s@%s" % [_num_str(dev["w"]), _num_str(dev["h"]), _num_str(dev["dpr"])],
			"O" if dev["touch"] else "-",
			dev["ua"],
		]
		lines.append("\t".join(PackedStringArray(row)))
	return "\n".join(lines)
