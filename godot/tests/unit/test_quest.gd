# 왼쪽 위 퀘스트 창: 장 상태 → 할 일 단계, 보일 줄(최대 3줄), 끝 장면에서는 없음.
extends TestCase


func _texts(q: Dictionary) -> Array:
	return (q["steps"] as Array).map(func(s: Dictionary) -> String: return s["text"])


func test_window() -> void:
	var st: Array = []
	for i: int in 8:
		st.append({"text": str(i), "done": i < 3})
	var w: Dictionary = Quests.window(st)
	eq([w["from"], w["to"], w["current"]], [2, 5, 3], "지난 일 하나 + 지금 + 다음")
	w = Quests.window([{"text": "a", "done": false}, {"text": "b", "done": false}])
	eq([w["from"], w["to"], w["current"]], [0, 2, 0], "처음")


func test_chapters() -> void:
	var s0: Dictionary = Sorting.create_sorting(["p0", "p1"])
	var q0: Dictionary = Quests.ch0(s0)
	eq(q0["steps"][0]["count"], "0/%d" % (s0["items"].filter(func(i: Dictionary) -> bool: return not i.has("part")).size() + 1), "0장 선물 수(재봉틀 상자 포함)")
	eq(Quests.ch0(JS.with_(s0, {"complete": true})), {}, "0장 끝나면 없음")
	var s4: Dictionary = Chapter4.create_chapter4(["p0", "p1"])
	eq(Quests.window(Quests.ch4(s4)["steps"])["current"], 0, "4장 처음: 창고 문")
	s4 = JS.with_(s4, {"shed": JS.with_(s4["shed"], {"open": true})})
	eq(Quests.window(Quests.ch4(s4)["steps"])["current"], 1, "창고 문을 열면 다음: 공구함")
	eq(_texts(Quests.ch1(Chapter1.create_chapter1(["p0", "p1"])))[0], "지도를 보고 유나네 집 찾기", "1장")
	truthy(not Quests.ch3(Chapter3.create_chapter3(["p0", "p1"])).is_empty(), "3장")
	var s5: Dictionary = Finale.create_finale(5, [{"id": "p0", "x": 0.0, "z": 0.0, "facing": 0.0}, {"id": "p1", "x": 1.0, "z": 0.0, "facing": 0.0}])
	eq(Quests.finale(s5)["title"], Quests.TITLES[5], "5장")
	eq(Quests.finale(Finale.create_finale(6, [{"id": "p0", "x": 0.0, "z": 0.0, "facing": 0.0}, {"id": "p1", "x": 1.0, "z": 0.0, "facing": 0.0}], "p0"))["title"], Quests.TITLES[6], "6장")


func test_view_hides_when_not_updated() -> void:
	var v: QuestView = QuestView.new()
	Engine.get_main_loop().root.add_child(v)
	v.show_quest({"title": "t", "steps": [{"text": "a", "done": false}]})
	for i: int in 10:
		v._process(0.05)
		v.show_quest({"title": "t", "steps": [{"text": "a", "done": false}]})
	truthy(v.visible and v.modulate.a > 0.9, "부르는 동안 보인다")
	eq(v._rows[0].text, "▶ a", "지금 할 일")
	for i: int in 20:
		v._process(0.05)
	truthy(not v.visible, "안 부르면(연출) 사라진다")
	v.free()
