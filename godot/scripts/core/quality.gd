# 그래픽 품질(웹판 src/core/quality.ts). 설정은 자동·낮음·보통. 자동이면 프레임 시간을 보고 한 번만 낮음으로 내린다.
class_name Quality
extends RefCounted

static var AUTO_QUALITY: Dictionary = GameData.get_value("core_quality", "AUTO_QUALITY")


## 자동 판단기: 한 프레임 시간(초)을 넣으면 판단이 날 때 한 번만 품질을 돌려준다
class AutoQuality:
	extends RefCounted
	var _t: float = 0.0
	var _sum: float = 0.0
	var _n: int = 0
	var result: Variant = null

	func feed(frame_sec: float) -> Variant:
		if result != null:
			return null
		_t += frame_sec
		if _t <= float(Quality.AUTO_QUALITY["warmupSec"]):
			return null
		_sum += frame_sec
		_n += 1
		if _sum < float(Quality.AUTO_QUALITY["windowSec"]):
			return null
		var fps: float = _n / _sum
		result = "low" if fps < float(Quality.AUTO_QUALITY["minFps"]) else "normal"
		return result


static func effective_quality(setting: String, auto: Variant) -> String:
	if setting == "auto":
		return "normal" if auto == null else String(auto)
	return setting


static func snow_count(q: String, reduced_snow: bool) -> float:
	var base: float = 160.0 if q == "low" else 520.0
	return XZ.js_round(base * 0.3) if reduced_snow else base
