# 6장: 마지막 배달(웹판 src/game/finale.ts의 6장). 5장과 같은 광장에서, 스노글로브를 든 요정이 산타 앞에서 행동 키로 직접 건넨다.
# 끝 장면(FinaleScenes.CH6_END, 41초): 건네기 → 산타가 들여다본다 → 유리 속 기억 다섯(MemoryView)
#   → 썰매 앞자리에 내려놓는다 → 손을 떼면 받침 위 하얀 뼈다귀 → 요정이 제 장갑을 내려다본다.
# 다 끝나면 「다시 보기」「처음부터」 단추. 화면의 바탕은 5장(chapter5.gd)을 그대로 쓴다.
extends "res://scenes/chapter5.gd"

## 「처음부터」: boot가 0장을 다시 띄운다
signal restart

## 썰매 앞자리(스노글로브를 내려놓는 곳): 썰매 가운데에서
const SEAT_OFF: Vector3 = Vector3(0.6, 1.6, 0.25)
const SANTA_GLOBE: float = ELF_SCALE * 1.3
## 산타가 두 손으로 받친 자리(발밑에서 앞으로·위로)
const HOLD_FWD: float = 1.0
const HOLD_Y: float = 2.35
## 시작할 때 까만 막이 걷히는 시간
const OPEN_SEC: float = 0.9

var memory: MemoryView
var giver: int = 0
var end_buttons: Array[Button] = []
var _open_t: float = 0.0
var _shown_mem: String = ""
var _last_t: float = -1.0
var _ended: bool = false


func _first_state() -> Dictionary:
	var ps: Array = []
	for i: int in PLAYERS.size():
		var s: Dictionary = photo["elves"][i]
		ps.append({"id": PLAYERS[i], "x": s["x"], "z": s["z"], "facing": PI})
	return Finale.create_finale(6, ps, carried_by, _photo_setup())


func _opening() -> void:
	for id: String in Finale.RUDOLPH_IDS:
		herd_at[id] = _spot(Finale.RUDOLPH_HITCH[id])
	memory = MemoryView.new(FinaleScenes.CH6_END["memories"])
	hud.add_child(memory)
	hud.move_child(fade_rect, -1)
	for a: Array in [["다시 보기 ↺", _replay], ["처음부터 ↺", func() -> void: restart.emit()]]:
		var b: Button = CinemaPlayer.skip_button()
		b.text = a[0]
		b.offset_left -= 170.0 * end_buttons.size()
		b.offset_right -= 170.0 * end_buttons.size()
		b.pressed.connect(a[1])
		b.visible = false
		hud.add_child(b)
		end_buttons.append(b)
	# 썰매 앞자리 좌석
	Shapes.put(self, Shapes.rounded_box(0.9, 0.16, 2.1), Shapes.mat("#1f5a3a", 0.95), Vector3(_sleigh.x + SEAT_OFF.x, SEAT_OFF.y - 0.08, _sleigh.y))
	fade_rect.color.a = 1.0
	# 장소를 다시 짓는 동안 화면이 멈추므로 까만 화면에서 미리 짓는다
	if with_videos:
		memory.prepare.call_deferred()


func skip() -> void:
	if cut == "deliver":
		cut_t = maxf(cut_t, float(FinaleScenes.CH6_END["end"]))


func _replay() -> void:
	cut_t = FinaleScenes.CH6_END["look"][0]


func _process(delta: float) -> void:
	if _open_t < OPEN_SEC:
		_open_t += minf(delta, 0.1)
		fade_rect.color.a = 1.0 - smoothstep(0.3, OPEN_SEC, _open_t)
	super(delta)


func _on_event(e: Dictionary) -> void:
	super(e)
	if e["type"] == "take":
		sfx.play("pick")
	elif e["type"] == "deliver":
		giver = maxi(0, PLAYERS.find(str(e["playerId"])))
		sfx.play("ok")
		_start_cut("deliver")
		_add_skip()
		_skip.visible = true


func _draw_play(frame: float) -> void:
	super(frame)
	# 아무도 안 들었으면 안전한 자리 바닥에
	var g: Dictionary = state["globe"]
	if g["holder"] == null:
		globe.visible = true
		globe.position = Vector3(g["x"], 0, g["z"])
		globe.rotation = Vector3.ZERO
		globe.scale = Vector3.ONE * GLOBE_SCALE


func _draw_cut(_name: String, t: float, _frame_sec: float) -> void:
	var E: Dictionary = FinaleScenes.CH6_END
	var beat: String = FinaleScenes.ending_beat(t)
	var done: bool = t >= float(E["end"])
	_skip.visible = not done
	for b: Button in end_buttons:
		b.visible = done
	if done and not _ended:
		_ended = true
		finished.emit()
	var santa_spot: Vector2 = _v2(Finale.SANTA_SPOT)
	var place: float = E["place"][0]
	var reveal: float = E["boneReveal"]
	var thumb: float = E["thumb"][0]
	# 요정들: 그 자리에서 산타를 올려다본다. 장갑 요정(첫 요정)은 끝에 제 장갑을 내려다본다
	for i: int in PLAYERS.size():
		var p: Vector2 = _v2(state["players"][i])
		var thumbing: bool = i == 0 and t >= thumb
		var handing: bool = i == giver and t < float(E["give"][1]) * 0.6
		elves[i].visible = beat == "give" or t >= thumb
		_pose_elf(i, p, PI / 2 - 0.2 if thumbing else _yaw_to(p, santa_spot), false, handing or thumbing, 0.15 if thumbing else 0.4, 0.45 + 0.1 * sin(elapsed * 2.2) if thumbing else 0.0)
	# 산타: 받아 들고 → 들여다본다 → 썰매 앞자리 곁으로 가서 내려놓는다
	var seat: Vector3 = Vector3(_sleigh.x, 0, _sleigh.y) + SEAT_OFF
	var seat2: Vector2 = Vector2(seat.x, seat.z)
	var to_seat: float = _ez(_seg(t, [place, reveal - 0.7]))
	var sp: Vector2 = santa_spot.lerp(seat2 + Vector2(1.5, 1.35), to_seat)
	var yaw: float = _yaw_to(santa_spot, _v2(state["players"][giver]))
	if t >= place:
		yaw = lerp_angle(yaw, _yaw_to(sp, seat2), _ez((t - place) / 0.6))
	var looking: bool = beat == "look" or beat.begins_with("memory") or beat == "settle"
	santa.act("")
	santa.look(0.6 if looking else (0.4 if t >= place and t < thumb else 0.2))
	var holding: bool = t >= float(E["give"][0]) + 0.4 and t < reveal
	_put_santa(sp, yaw, to_seat > 0.0 and to_seat < 1.0, "cradle" if holding else "none")
	# 스노글로브: 요정 손 → 산타 두 손 → 썰매 앞자리
	var fwd: Vector3 = Vector3(sin(yaw), 0, cos(yaw))
	var hands: Vector3 = santa.position + fwd * HOLD_FWD + Vector3(0, HOLD_Y, 0)
	var gp: Vector3 = elves[giver].position + Vector3(0, 1.0, 0)
	var f: Dictionary = elves[giver].carry_frame()
	if not f.is_empty():
		gp = f["pos"]
	gp = gp.lerp(hands, _ez(_seg(t, [0.4, E["give"][1]])))
	var put: float = _ez(_seg(t, [place + 0.9, reveal - 0.1]))
	if t >= place:
		gp = hands.lerp(seat, put) + Vector3(0, sin(put * PI) * 0.25, 0)
	globe.visible = true
	globe.position = gp
	globe.rotation = Vector3(0, yaw if t < place else lerp_angle(yaw, 0.0, put), 0)
	globe.scale = Vector3.ONE * lerpf(GLOBE_SCALE, SANTA_GLOBE, _ez(_seg(t, E["give"])))
	globe.update(elapsed, 0.0)
	# 손을 떼는 순간 받침 위 하얀 뼈다귀가 처음 보인다
	globe.bone.visible = t >= reveal
	# 유리 속 기억
	var first: float = E["memories"][0]["span"][0]
	var last: float = E["memories"][-1]["span"][1]
	var open: float = _ez(_seg(t, [first - 0.6, first])) * (1.0 - _ez(_seg(t, [last, last + 0.9])))
	memory.update(t, open)
	var mem: String = memory.current if open > 0.5 else ""
	if mem != _shown_mem:
		_shown_mem = mem
		if mem != "":
			sfx.play("sparkle")
	# 기억 사이를 눈송이가 쓸고 지나갈 때 휙, 손을 떼면 뼈다귀와 함께 부드러운 종
	for m: Dictionary in (E["memories"] as Array).slice(0, -1):
		if _crossed(float(m["span"][1]) - 0.45, t):
			sfx.play("whoosh")
	if _crossed(reveal, t):
		sfx.play("bell_soft")
	_last_t = t
	# 사진기
	if beat == "give":
		var gv: Vector2 = _v2(state["players"][giver])
		var mid: Vector2 = (gv + santa_spot) / 2.0
		cine.fov = 46.0
		cine.look_at_from_position(Vector3(mid.x - 3.4, 2.2, mid.y + 5.0), Vector3(mid.x, 2.1, mid.y))
	elif looking:
		# 산타 앞 비스듬히: 두 손의 스노글로브와 그것을 내려다보는 얼굴
		var k: float = _ez(_seg(t, E["look"]))
		var side: Vector3 = Vector3(fwd.z, 0, -fwd.x)
		cine.fov = 46.0 - 6.0 * k
		cine.look_at_from_position(hands + fwd * (3.8 - 0.8 * k) + side * 1.3 + Vector3(0, 0.9, 0), hands + Vector3(0, 0.75, 0))
	elif t < reveal - 0.2 and beat == "place":
		cine.fov = 46.0
		cine.look_at_from_position(seat + Vector3(-2.2, 1.6, 5.4), seat + Vector3(0.6, 0.7, 0.3))
	elif beat == "place" or beat == "bone":
		var k: float = _ez(_seg(t, [reveal - 0.2, E["bone"][1]]))
		cine.fov = 38.0 - 12.0 * k
		cine.look_at_from_position(seat + Vector3(-0.5 + 0.6 * k, 0.9 - 0.15 * k, 2.4 - 0.5 * k), seat + Vector3(0.02, 0.28, 0))
	else:
		var p: Vector3 = elves[0].position
		cine.fov = 40.0
		cine.look_at_from_position(p + Vector3(2.3, 1.05, 0.5), p + Vector3(0, 0.95, 0))


func _crossed(at: float, t: float) -> bool:
	return _last_t < at and t >= at


## 시험·촬영: 산타 앞에 선다
func debug_deliver() -> void:
	debug_place(str(state["globe"]["holder"]), float(Finale.SANTA_SPOT["x"]) - 0.3, float(Finale.SANTA_SPOT["z"]) + 1.6)

## 관리자·시험: 지금 장을 바로 끝낸다(끝 장면 보기, 웹판 debugWin)
func debug_win() -> void:
	# 6장: 건네기 → 끝 장면
	if cut == "deliver":
		return
	_on_event({"type": "deliver", "playerId": str(state["globe"]["holder"] if state["globe"]["holder"] != null else PLAYERS[0])})
