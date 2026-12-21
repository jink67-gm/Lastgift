# 친구와 함께(2인): 자동 로드 「Net」. 2026-12-14 사용자 결정: 최대 2명(방장 1 + 참가자 1).
# 연결 길은 둘이고, 그 위의 주고받기(RPC)는 같다.
# - 같은 와이파이(PC 앱): Godot에 든 ENet. 방장이 같은 망에 방 번호를 알린다(아래 「방 찾기」).
# - 인터넷(웹 내보내기, 2026-12-21): Godot에 든 WebRTC(WebRTCMultiplayerPeer)로 기기끼리 직접.
#   처음 소개만 브라우저 쪽 다리 window.LastgiftNet(../src/net/godotBridge.ts)이 웹판과 같은 Firebase 방으로 한다.
#   방장이 방 코드 5자리를 만들고, 참가자가 코드를 넣으면 방장이 연결 제안(offer)을 보낸다.
#   같은 참가자가 다시 들어오면(새로고침 등) 방장이 새로 제안한다. 다른 참가자는 받지 않는다(2인).
#
# 구조(웹판과 같은 「방장이 판정」):
# - 방장(host): 평소처럼 장을 돌린다. 2P 입력만 참가자 기기에서 받은 것으로 바꾼다(inputs).
#   장 상태는 초당 30번 압축해 보내고(publish, 늦은 것은 버려도 되는 길), 장 사건은 빠짐없이 순서대로 보낸다(emit).
# - 참가자(guest): 판정을 돌리지 않는다. 제 기기의 키·터치를 모두 2P 하나로 합쳐 보내고(inputs),
#   받은 상태로 그리며(apply) 받은 사건으로 소리·연출을 낸다(take_events). 장은 방장이 연 장을 따라 연다(page_changed).
# - 방 찾기: 방장이 같은 망에 1초마다 「LASTGIFT1 번호 포트」를 알린다(UDP 알림). 막힌 망이면 방장 화면의 주소를 넣는다.
# - 행동 단추는 「누른 횟수」로 보내 한 번 누른 것이 빠지지 않게 한다.
extends Node

signal peer_joined
signal peer_left
signal joined
signal join_failed
## 방장과 끊겼다(참가자)
signal host_lost
## 방장이 지금 연 장(-1 = 시작 화면)
signal page_changed(n: int)
signal rooms_changed
## 인터넷 방: 방 코드가 나왔다 / 만들지 못했다(fail_reason)
signal room_ready
signal room_failed

const PORT: int = 24790
const FIND_PORT: int = 24791
const MAGIC: String = "LASTGIFT1"
const SNAP_HZ: float = 30.0
const EVENT_TTL: float = 2.0
const ROOM_TTL: float = 4.0
## 인터넷: 코드를 넣고 이만큼 이어지지 않으면 실패(학교 망이 기기끼리 연결을 막는 경우)
const JOIN_TIMEOUT: float = 25.0
## 이만큼 상대 소식이 없으면 끊긴 것으로 본다(창을 갑자기 닫으면 WebRTC 끊김 신호가 늦다)
const GONE_AFTER: float = 6.0
const ICE: Dictionary = {"iceServers": [{"urls": ["stun:stun.l.google.com:19302"]}]}

## "local"(한 기기) · "host" · "guest"
var role: String = "local"
## 방장: 참가자가 들어와 있다 / 참가자: 방장과 이어져 있다
var linked: bool = false
var room_code: int = 0
## 인터넷 방이면 true. 방 코드는 room_name(5자리 글자)
var online: bool = false
var room_name: String = ""
## 실패 까닭: notFound · expired · unavailable · notConfigured · badCode · timeout · noBridge
var fail_reason: String = ""
## 참가자가 찾은 방: 번호 → {ip, port, seen}
var rooms: Dictionary = {}
## 이 기기에서 지금 연 장(boot가 맞춘다)
var page: int = -1
## 참가자: 방장이 연 장
var host_page: int = -1
## 받을 주소(시험은 127.0.0.1: 이 컴퓨터 안에서만)
var bind_ip: String = "*"

var _peer: MultiplayerPeer
# 인터넷: 브라우저 다리, 지금 연결, 상대 uid, 이번 연결 시도 표시
var _js: JavaScriptObject
var _pc: WebRTCPeerConnection
var _other: String = ""
var _link: String = ""
var _join_t: float = 0.0
var _heard_t: float = 0.0
var _beat_out_t: float = 0.0
var _beacon: PacketPeerUDP
var _finder: PacketPeerUDP
var _beacon_t: float = 0.0
var _beat_t: float = 0.0
var _snap_t: float = 0.0
var _clock: float = 0.0
var _snap_n: int = 0
var _out_events: Array = []
# 방장이 받은 참가자 입력
var _remote: Dictionary = {}
var _remote_downs: int = 0
var _used_downs: int = 0
# 참가자
var _downs: int = 0
var _was_down: bool = false
var _snap: Variant = null  # {page, n, state}
var _snap_used: int = -1
var _in_events: Array = []  # {page, at, e}
var _toast: Label
var _toast_t: float = 0.0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	multiplayer.peer_connected.connect(_on_peer_connected)
	multiplayer.peer_disconnected.connect(_on_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_connected)
	multiplayer.connection_failed.connect(_on_failed)
	multiplayer.server_disconnected.connect(_on_server_gone)
	var layer: CanvasLayer = CanvasLayer.new()
	layer.layer = 70
	add_child(layer)
	_toast = Label.new()
	_toast.add_theme_font_size_override("font_size", 22)
	_toast.add_theme_color_override("font_color", Color.WHITE)
	_toast.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	_toast.add_theme_constant_override("outline_size", 6)
	_toast.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_toast.position.y = 18
	_toast.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_toast.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast.visible = false
	layer.add_child(_toast)


func is_host() -> bool:
	return role == "host"


func is_guest() -> bool:
	return role == "guest"


## 화면 위에 잠깐 알림
func toast(text: String, sec: float = 3.0) -> void:
	_toast.text = text
	_toast.visible = true
	_toast_t = sec


# ───────────── 방 열기·찾기·들어가기 ─────────────

## 방을 연다(이 기기가 방장, 1P). 실패하면 false
func host() -> bool:
	leave()
	var e: ENetMultiplayerPeer = ENetMultiplayerPeer.new()
	e.set_bind_ip(bind_ip)
	if e.create_server(PORT, 1) != OK:
		return false
	_peer = e
	multiplayer.multiplayer_peer = _peer
	role = "host"
	room_code = randi_range(1000, 9999)
	_beacon = PacketPeerUDP.new()
	_beacon.set_broadcast_enabled(true)
	_beacon_t = 0.0
	return true


## 같은 망의 방을 찾기 시작한다(rooms_changed)
func browse() -> void:
	stop_browse()
	rooms.clear()
	_finder = PacketPeerUDP.new()
	if _finder.bind(FIND_PORT, bind_ip) != OK:
		_finder = null


func stop_browse() -> void:
	if _finder != null:
		_finder.close()
		_finder = null


## 방장 주소로 들어간다(joined 또는 join_failed)
func join(ip: String) -> void:
	leave()
	fail_reason = ""
	var e: ENetMultiplayerPeer = ENetMultiplayerPeer.new()
	if e.create_client(ip.strip_edges(), PORT) != OK:
		join_failed.emit()
		return
	_peer = e
	multiplayer.multiplayer_peer = _peer
	role = "joining"


## 방을 닫거나 나간다(한 기기 놀이로)
func leave() -> void:
	stop_browse()
	if _beacon != null:
		_beacon.close()
		_beacon = null
	if _peer != null:
		_peer.close()
		_peer = null
	if _pc != null:
		_pc.close()
		_pc = null
	if _js != null and online:
		_js.leave()
	online = false
	room_name = ""
	_other = ""
	_link = ""
	multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()
	role = "local"
	linked = false
	host_page = -1
	_snap = null
	_snap_used = -1
	_in_events.clear()
	_out_events.clear()
	_remote.clear()


# ───────────── 인터넷 방(웹) ─────────────

## 이 브라우저에서 인터넷 방을 쓸 수 있나(웹 내보내기 + 다리 스크립트)
static func can_online() -> bool:
	return OS.has_feature("web") and JavaScriptBridge.get_interface("LastgiftNet") != null


func _bridge() -> bool:
	if _js == null and OS.has_feature("web"):
		_js = JavaScriptBridge.get_interface("LastgiftNet")
	return _js != null


## 인터넷 방을 연다(이 기기가 방장, 1P) → room_ready(room_name) 또는 room_failed(fail_reason)
func host_online() -> void:
	leave()
	fail_reason = ""
	if not _bridge():
		fail_reason = "noBridge"
		room_failed.emit.call_deferred()
		return
	var rtc: WebRTCMultiplayerPeer = WebRTCMultiplayerPeer.new()
	rtc.create_server()
	_peer = rtc
	multiplayer.multiplayer_peer = rtc
	role = "host"
	online = true
	_js.host()


## 방 코드로 들어간다 → joined 또는 join_failed(fail_reason)
func join_online(code: String) -> void:
	leave()
	fail_reason = ""
	code = normalize_code(code)
	if not is_room_code(code):
		fail_reason = "badCode"
		join_failed.emit.call_deferred()
		return
	if not _bridge():
		fail_reason = "noBridge"
		join_failed.emit.call_deferred()
		return
	var rtc: WebRTCMultiplayerPeer = WebRTCMultiplayerPeer.new()
	rtc.create_client(2)
	_peer = rtc
	multiplayer.multiplayer_peer = rtc
	role = "joining"
	online = true
	room_name = code
	_join_t = JOIN_TIMEOUT
	_js.join(code)


## 사람이 넣은 코드 정리(소문자·빈칸·붙임표). 웹판 normalizeRoomCode와 같다
static func normalize_code(s: String) -> String:
	return s.to_upper().replace(" ", "").replace("-", "").strip_edges()


## 웹판 isRoomCode와 같다(0·1·I·O 없는 5자리)
static func is_room_code(s: String) -> bool:
	if s.length() != 5:
		return false
	for c: String in s:
		if not "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".contains(c):
			return false
	return true


## 터치 기기: 브라우저 입력 창으로 코드를 받는다(웹이 아니면 "")
func ask_code(text: String) -> String:
	return String(_js.ask(text)) if _bridge() else ""


func _poll_bridge() -> void:
	if _js == null or not online:
		return
	var raw: Variant = JSON.parse_string(String(_js.poll()))
	if not raw is Array:
		return
	for ev: Variant in raw:
		if ev is Dictionary and online:
			_on_bridge(ev)


func _on_bridge(ev: Dictionary) -> void:
	match String(ev.get("t", "")):
		"room":
			room_name = String(ev["code"])
			room_ready.emit()
		"member":
			# 방장: 처음 온 참가자를 받는다. 같은 참가자가 다시 오면 새로 잇는다. 다른 사람은 2인이라 받지 않는다
			var uid: String = String(ev["uid"])
			if role == "host" and (_other == "" or uid == _other or not linked):
				_other = uid
				_offer()
		"joined":
			_other = String(ev["host"])
		"signal":
			_on_signal(ev)
		"error":
			fail_reason = String(ev.get("code", "unavailable"))
			if role == "host" and room_name == "":
				leave()
				room_failed.emit()
			elif role == "joining":
				leave()
				join_failed.emit()


func _new_pc() -> WebRTCPeerConnection:
	var pc: WebRTCPeerConnection = WebRTCPeerConnection.new()
	pc.initialize(ICE)
	var to: String = _other
	var link: String = _link
	pc.session_description_created.connect(func(type: String, sdp: String) -> void:
		pc.set_local_description(type, sdp)
		if _js != null and _link == link:
			_js.send(to, type, link, sdp))
	pc.ice_candidate_created.connect(func(media: String, index: int, cand: String) -> void:
		if _js != null and _link == link:
			_js.send(to, "ice", link, JSON.stringify({"m": media, "i": index, "n": cand})))
	return pc


func _swap_pc(id: int) -> void:
	var rtc: WebRTCMultiplayerPeer = _peer as WebRTCMultiplayerPeer
	if rtc.has_peer(id):
		rtc.remove_peer(id)
	if _pc != null:
		_pc.close()
	_pc = _new_pc()
	rtc.add_peer(_pc, id)


## 방장: 참가자에게 연결 제안
func _offer() -> void:
	_link = "%d-%d" % [Time.get_ticks_msec(), randi() % 100000]
	_swap_pc(2)
	_pc.create_offer()


func _on_signal(ev: Dictionary) -> void:
	if String(ev.get("from", "")) != _other:
		return
	var kind: String = String(ev.get("kind", ""))
	var link: String = String(ev.get("link", ""))
	var data: String = String(ev.get("data", ""))
	if kind == "offer" and role != "host":
		_link = link  # 방장이 새로 잇자고 하면 앞 연결은 버린다
		_swap_pc(1)
		_pc.set_remote_description("offer", data)
		return
	if link != _link or _pc == null:
		return
	if kind == "answer" and role == "host":
		_pc.set_remote_description("answer", data)
	elif kind == "ice":
		var c: Variant = JSON.parse_string(data)
		if c is Dictionary:
			_pc.add_ice_candidate(String(c.get("m", "")), int(c.get("i", 0)), String(c.get("n", "")))


## 이 기기의 같은 망 주소(방장 화면에 보여 준다)
static func local_address() -> String:
	for a: String in IP.get_local_addresses():
		if a.begins_with("192.168.") or a.begins_with("10.") or a.begins_with("172."):
			return a
	return "127.0.0.1"


func _on_peer_connected(_id: int) -> void:
	if role == "host":
		linked = true
		_remote.clear()
		_remote_downs = 0
		_used_downs = 0
		toast("친구가 들어왔어요 (2P)")
		_heard_t = 0.0
		peer_joined.emit()
		_beat_t = 0.0


## 방장(인터넷): 참가자가 오래 조용하면 그 연결을 버리고 다시 기다린다(같은 사람이 다시 오면 새로 잇는다)
func _drop_guest() -> void:
	var rtc: WebRTCMultiplayerPeer = _peer as WebRTCMultiplayerPeer
	if rtc != null and rtc.has_peer(2):
		rtc.remove_peer(2)
	if _pc != null:
		_pc.close()
		_pc = null
	_link = ""
	if linked:
		_on_peer_disconnected(2)


func _on_peer_disconnected(_id: int) -> void:
	if role == "host":
		linked = false
		_remote.clear()
		toast("친구 연결이 끊겼어요. 2P는 이 기기 키로 움직여요", 4.0)
		peer_left.emit()


func _on_connected() -> void:
	role = "guest"
	linked = true
	_downs = 0
	_heard_t = 0.0
	stop_browse()
	toast("방에 들어왔어요 (2P)")
	joined.emit()


func _on_failed() -> void:
	leave()
	join_failed.emit()


func _on_server_gone() -> void:
	leave()
	toast("방장과 연결이 끊겼어요", 4.0)
	host_lost.emit()


# ───────────── 장에서 부르는 것 ─────────────

## 장이 바뀔 때(boot)
func set_page(n: int) -> void:
	page = n
	_snap_used = -1
	_in_events = _in_events.filter(func(x: Dictionary) -> bool: return x["page"] == n)
	_beat_t = 0.0


## 판정에 들어갈 입력. 방장: 2P를 참가자 입력으로 바꾼다. 참가자: 제 기기 입력을 모두 합쳐 보낸다
func inputs(src: Dictionary, live: bool = true) -> Dictionary:
	if role == "host" and linked and src.has("p1"):
		var out: Dictionary = src.duplicate()
		out["p1"] = remote_input(live)
		return out
	if role == "guest" and linked:
		send_input(merge_inputs(src.values()))
	return src


## 이 기기의 여러 입력을 하나로(참가자 = 2P 한 명)
static func merge_inputs(list: Array) -> Dictionary:
	var m: Vector2 = Vector2.ZERO
	var out: Dictionary = {"actionDown": false, "actionHeld": false, "crouch": false, "cancelThrow": false}
	for v: Dictionary in list:
		m += Vector2(v["move"]["x"], v["move"]["y"])
		for k: String in ["actionDown", "actionHeld", "crouch"]:
			out[k] = out[k] or v.get(k, false) == true
		out["cancelThrow"] = out["cancelThrow"] or v.get("cancelThrow", false) == true
		if v.has("aimYaw"):
			out["aimYaw"] = v["aimYaw"]
	if m.length() > 1.0:
		m = m.normalized()
	out["move"] = {"x": m.x, "y": m.y}
	return out


func send_input(d: Dictionary) -> void:
	var down: bool = d["actionDown"]
	if down and not _was_down:
		_downs += 1
	_was_down = down
	var msg: Dictionary = {"mx": d["move"]["x"], "my": d["move"]["y"], "held": d["actionHeld"], "downs": _downs, "crouch": d["crouch"], "cancel": d["cancelThrow"]}
	if d.has("aimYaw"):
		msg["aim"] = d["aimYaw"]
	if _peer != null and linked and role == "guest":
		_rpc_input.rpc_id(1, msg)


## 방장: 참가자 입력 → 판정 입력 하나(누른 횟수가 늘었으면 이번에 새로 눌렀다)
func remote_input(live: bool = true) -> Dictionary:
	var r: Dictionary = _remote
	if not live or r.is_empty():
		return {"move": {"x": 0.0, "y": 0.0}, "actionDown": false, "actionHeld": false, "crouch": false, "cancelThrow": not live}
	var down: bool = _remote_downs > _used_downs
	_used_downs = _remote_downs
	var d: Dictionary = {"move": {"x": clampf(r["mx"], -1, 1), "y": clampf(r["my"], -1, 1)}, "actionDown": down, "actionHeld": r["held"] == true, "crouch": r["crouch"] == true, "cancelThrow": r["cancel"] == true}
	if r.has("aim") and absf(r["aim"]) <= PI:
		d["aimYaw"] = r["aim"]
	return d


## 방장: 장 상태를 보낸다(초당 30번까지). 참가자에게는 아무 일 없음
func publish(st: Dictionary) -> void:
	if role != "host" or not linked or _snap_t > 0.0:
		return
	_snap_t = 1.0 / SNAP_HZ
	_snap_n += 1
	var raw: PackedByteArray = var_to_bytes(st)
	_rpc_snap.rpc(page, _snap_n, raw.size(), raw.compress(FileAccess.COMPRESSION_DEFLATE))


## 참가자: 받은 최신 상태(이 장 것). 없으면 그대로
func apply(st: Dictionary) -> Dictionary:
	if role != "guest" or _snap == null or int(_snap["page"]) != page:
		return st
	var n: int = _snap["n"]
	if n == _snap_used:
		return _snap["state"]
	_snap_used = n
	return _snap["state"]


## 방장: 장 사건을 참가자에게(순서대로, 빠짐없이)
func emit(e: Dictionary) -> void:
	if role == "host" and linked:
		_out_events.append(e)


## 참가자: 이 장의 받은 사건(오래된 것은 버린다: 영상 동안 쌓인 소리가 한꺼번에 나지 않게)
func take_events() -> Array:
	if _in_events.is_empty():
		return []
	var out: Array = []
	for x: Dictionary in _in_events:
		if x["page"] == page and _clock - float(x["at"]) <= EVENT_TTL:
			out.append(x["e"])
	_in_events.clear()
	return out


# ───────────── 주고받기 ─────────────

@rpc("any_peer", "call_remote", "unreliable_ordered")
func _rpc_input(msg: Dictionary) -> void:
	if role != "host" or not linked:
		return
	_heard_t = 0.0
	_remote = msg
	_remote_downs = maxi(_remote_downs, int(msg.get("downs", 0)))


@rpc("authority", "call_remote", "unreliable_ordered")
func _rpc_snap(pg: int, n: int, size: int, data: PackedByteArray) -> void:
	if role != "guest" or size <= 0 or size > 4_000_000:
		return
	_heard_t = 0.0
	if _snap != null and int(_snap["page"]) == pg and n <= int(_snap["n"]):
		return
	var v: Variant = bytes_to_var(data.decompress(size, FileAccess.COMPRESSION_DEFLATE))
	if v is Dictionary:
		_snap = {"page": pg, "n": n, "state": v}
	_set_host_page(pg)


@rpc("authority", "call_remote", "reliable")
func _rpc_events(pg: int, list: Array) -> void:
	if role != "guest":
		return
	for e: Variant in list:
		if e is Dictionary:
			_in_events.append({"page": pg, "at": _clock, "e": e})


@rpc("authority", "call_remote", "reliable")
func _rpc_page(pg: int) -> void:
	if role == "guest":
		_heard_t = 0.0
		_set_host_page(pg)


## 참가자 → 방장: 살아 있다(시작 화면처럼 입력을 안 보낼 때도)
@rpc("any_peer", "call_remote", "unreliable")
func _rpc_beat() -> void:
	if role == "host":
		_heard_t = 0.0


func _set_host_page(pg: int) -> void:
	if pg != host_page:
		host_page = pg
		page_changed.emit(pg)


func _process(delta: float) -> void:
	_clock += delta
	_snap_t -= delta
	_poll_bridge()
	if role == "joining" and online:
		_join_t -= delta
		if _join_t <= 0.0:
			leave()
			fail_reason = "timeout"
			join_failed.emit()
			return
	if online and linked:
		# 탭이 잠깐 멈췄다 돌아오면 delta가 커진다: 멈춘 동안은 세지 않는다(서로 멈췄을 수 있다)
		_heard_t += minf(delta, 0.25)
		if role == "guest":
			_beat_out_t -= delta
			if _beat_out_t <= 0.0:
				_beat_out_t = 0.5
				_rpc_beat.rpc_id(1)
		if _heard_t > GONE_AFTER:
			_heard_t = 0.0
			if role == "host":
				_drop_guest()
			else:
				_on_server_gone()
			return
	if _toast_t > 0.0:
		_toast_t -= delta
		_toast.visible = _toast_t > 0.0
	if role == "host":
		_beacon_t -= delta
		if _beacon != null and not linked and _beacon_t <= 0.0:
			_beacon_t = 1.0
			var msg: PackedByteArray = ("%s %d %d" % [MAGIC, room_code, PORT]).to_utf8_buffer()
			for dest: String in ["255.255.255.255", "127.0.0.1"]:
				_beacon.set_dest_address(dest, FIND_PORT)
				_beacon.put_packet(msg)
		if linked:
			if not _out_events.is_empty():
				_rpc_events.rpc(page, _out_events.duplicate())
				_out_events.clear()
			_beat_t -= delta
			if _beat_t <= 0.0:
				_beat_t = 0.5
				_rpc_page.rpc(page)
	if _finder != null:
		var changed: bool = false
		while _finder.get_available_packet_count() > 0:
			var pkt: PackedByteArray = _finder.get_packet()
			var ip: String = _finder.get_packet_ip()
			var parts: PackedStringArray = pkt.get_string_from_utf8().split(" ")
			if parts.size() == 3 and parts[0] == MAGIC and parts[1].is_valid_int():
				var code: int = parts[1].to_int()
				if rooms.has(code) and ip == "127.0.0.1" and rooms[code]["ip"] != ip:
					ip = rooms[code]["ip"]  # 같은 컴퓨터 알림보다 망 주소를 쓴다
				if not rooms.has(code) or rooms[code]["ip"] != ip:
					changed = true
				rooms[code] = {"ip": ip, "port": parts[2].to_int(), "seen": _clock}
		for code: int in rooms.keys():
			if _clock - float(rooms[code]["seen"]) > ROOM_TTL:
				rooms.erase(code)
				changed = true
		if changed:
			rooms_changed.emit()
