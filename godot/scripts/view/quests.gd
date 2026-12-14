# 퀘스트 창에 띄울 「지금 할 일」(2026-12-14 사용자 요청: 왼쪽 위에 간단하게).
# 장 상태(판정 코어의 상태)만 읽어 단계 목록을 만든다. 규칙은 바꾸지 않는다.
# 돌려주는 값: {"title": 장 이름, "steps": [{"text", "done", "count"(선택: "1/2")}]}. 놀 일이 없으면(끝 장면) 빈 사전.
class_name Quests
extends RefCounted

const TITLES: Array[String] = [
	"0장 · 광장에 떨어진 선물",
	"1장 · 유나의 첫 스케치북",
	"2장 · 수선집에 온 재봉틀",
	"3장 · 콩이와 축구공",
	"4장 · 할머니의 트리",
	"5장 · 빈 양말 하나",
	"6장 · 마지막 배달",
]


static func _step(text: String, done: bool, have: int = -1, need: int = -1) -> Dictionary:
	var d: Dictionary = {"text": text, "done": done}
	if need > 0:
		d["count"] = "%d/%d" % [mini(have, need), need]
	return d


## 0장: 선물·재봉틀 상자 모으기, 썰매 부품, 루돌프(다 하면 끝 장면 → 유나네 골목)
static func ch0(s: Dictionary) -> Dictionary:
	if s["complete"]:
		return {}
	var gifts: int = 0
	var gifts_in: int = 0
	var parts: int = 0
	var parts_in: int = 0
	for it: Dictionary in s["items"]:
		if it.has("part"):
			parts += 1
			parts_in += 1 if it["sorted"] else 0
		else:
			gifts += 1
			gifts_in += 1 if it["sorted"] else 0
	gifts += 1  # 재봉틀 상자(둘이 함께 든다)
	gifts_in += 1 if s["crateSorted"] else 0
	var home: int = (s["rudolphs"] as Array).filter(func(r: Dictionary) -> bool: return r["mode"] == "home").size()
	var n_rd: int = (s["rudolphs"] as Array).size()
	var steps: Array = [
		_step("선물을 트리 앞에 모으기", gifts_in >= gifts, gifts_in, gifts),
		_step("썰매 부품을 도토에게", parts_in >= parts, parts_in, parts),
	]
	if n_rd > 0:
		steps.append(_step("달아난 루돌프 데려오기", home >= n_rd, home, n_rd))
	return {"title": TITLES[0], "steps": steps}


## 1장: 집 찾기 → 들키지 않고 선물 놓기 → 초인종
static func ch1(s: Dictionary) -> Dictionary:
	if s["complete"]:
		return {}
	var n: int = (s["items"] as Array).size()
	var placed: int = (s["placed"] as Array).size()
	return {"title": TITLES[1], "steps": [
		_step("지도를 보고 유나네 집 찾기", s["found"] or s.get("gateOpen", false) == true),
		_step("들키지 않게 현관에 선물 놓기", placed >= n, placed, n),
		_step("눈뭉치로 초인종 울리기", false),
	]}


## 2장: 재봉틀 상자를 둘이 들고 수선집까지
static func ch2(s: Dictionary) -> Dictionary:
	if s["delivered"]:
		return {}
	return {"title": TITLES[2], "steps": [
		_step("재봉틀 상자를 둘이 들고 수선집까지", false),
		_step("힘이 빠지면 손잡이를 바꿔 잡기", false),
	]}


## 3장: 공 주고받기 → 민재네 마당
static func ch3(s: Dictionary) -> Dictionary:
	if s["complete"]:
		return {}
	return {"title": TITLES[3], "steps": [
		_step("손을 들고 공 주고받기", int(s["passes"]) > 0),
		_step("민재네 대문 안 동그라미에 공 놓기", false),
	]}


## 4장: 트리 고치기 차례
static func ch4(s: Dictionary) -> Dictionary:
	if s["complete"]:
		return {}
	var mound: bool = (s["mounds"] as Array)[Chapter4.BREAK_MOUND] == true
	return {"title": TITLES[4], "steps": [
		_step("공구 창고 문 둘이 열기", s["shed"]["open"]),
		_step("공구함 꺼내기", s["box"] != null),
		_step("눈더미를 파서 끊긴 연장선 찾기", mound),
		_step("연장선 잇고 테이프 감기", s["cord"]["joined"] and s["cord"]["taped"]),
		_step("퓨즈 끼우기", s["fuse"]),
		_step("콘센트 눈 털고 플러그 꽂기", s["clear"] and s["plugged"]),
		_step("검사기로 찾아 새 전구 끼우기", s["found"] and s["bulb"]),
		_step("트리 양쪽 스위치 함께 누르기", false),
	]}


## 5장: 출발 준비 → 양말 → 가방 → 단체사진. 6장: 스노글로브 건네기
static func finale(s: Dictionary) -> Dictionary:
	if int(s["chapter"]) == 6:
		var held: bool = s["globe"]["holder"] != null
		return {"title": TITLES[6], "steps": [
			_step("스노글로브 들기", held),
			_step("산타에게 스노글로브 건네기", false),
		]}
	if s["shot"]:
		return {}
	var brushed: int = (s["brushed"] as Array).size()
	var n_snow: int = Finale.RUNNER_SNOW.size()
	var reined: int = (s["reined"] as Array).size()
	var n_rd: int = Finale.RUDOLPH_IDS.size()
	return {"title": TITLES[5], "steps": [
		_step("방울을 썰매 고리에 걸기", s["bellsHung"]),
		_step("썰매 날 눈 털기", brushed >= n_snow, brushed, n_snow),
		_step("루돌프 고삐 매기", reined >= n_rd, reined, n_rd),
		_step("빈 자루 둘이 함께 싣기", s["sackLoaded"]),
		_step("빨간 양말 들여다보기", Finale.stocking_checked(s)),
		_step("배달 가방 열기", s["opened"]),
		_step("모두 제 자리에 서서 단체사진", false),
	]}


## 보일 줄: 지난 일 하나 + 지금 할 일 + 다음 일(최대 3줄). 지금 할 일의 번호도 돌려준다
static func window(steps: Array) -> Dictionary:
	var cur: int = steps.size() - 1
	for i: int in steps.size():
		if not steps[i]["done"]:
			cur = i
			break
	var from: int = maxi(0, cur - 1)
	var to: int = mini(steps.size(), from + 3)
	from = maxi(0, to - 3)
	return {"from": from, "to": to, "current": cur}
