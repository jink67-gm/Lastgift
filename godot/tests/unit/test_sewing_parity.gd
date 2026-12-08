# 재봉틀 운반 정답 기록(sewing.json) 대조: 같은 입력 → 같은 사건(매 틱)·상태(10틱마다).
extends TestCase


func test_parity_sewing_runs() -> void:
	var runs: Array = fixture("sewing")["runs"]
	for run: Dictionary in runs:
		var tag: String = "%s·%d명" % [run["layout"], (run["ids"] as Array).size()]
		var s: Dictionary = Sewing.create_sewing(run["ids"], run["layout"])
		var t: int = 0
		for tick: Dictionary in run["trace"]:
			for op: Dictionary in tick["ops"]:
				if op["op"] == "left":
					var o: Dictionary = Sewing.player_left(s, op["id"])
					s = o["state"]
					if not close_deep(o["events"], op["events"], "%s 틱%d 나감 사건" % [tag, t]):
						return
				else:
					s = Sewing.player_rejoined(s, op["id"])
			var r: Dictionary = Sewing.step(s, tick["inputs"], 1.0 / 60.0)
			s = r["state"]
			if not close_deep(r["events"], tick["events"], "%s 틱%d 사건" % [tag, t]):
				return
			if tick.has("state") and not close_deep(s, tick["state"], "%s 틱%d 상태" % [tag, t]):
				return
			t += 1
