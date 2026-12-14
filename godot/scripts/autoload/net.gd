# 친구와 함께(같은 와이파이, 2인): 자동 로드 「Net」. Godot에 든 ENet만 쓴다(외부 서버·라이브러리 없음).
# 2026-12-14 사용자 결정: 최대 2명, 같은 와이파이로. 웹판(src/net, Firebase + WebRTC 4인)과 달리 방장 1 + 참가자 1.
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

const PORT: int = 24790
const FIND_PORT: int = 24791
const MAGIC: String = "LASTGIFT1"
const SNAP_HZ: float = 30.0
const EVENT_TTL: float = 2.0
const ROOM_TTL: float = 4.0

## "local"(한 기기) · "host" · "guest"
var role: String = "local"
## 방장: 참가자가 들어와 있다 / 참가자: 방장과 이어져 있다
var linked: bool = false
var room_code: int = 0
## 참가자가 찾은 방: 번호 → {ip, port, seen}
var rooms: Dictionary = {}
## 이 기기에서 지금 연 장(boot가 맞춘다)
var page: int = -1
## 참가자: 방장이 연 장
var host_page: int = -1
## 받을 주소(시험은 127.0.0.1: 이 컴퓨터 안에서만)
var bind_ip: String = "*"

var _peer: ENetMultiplayerPeer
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
	_peer = ENetMultiplayerPeer.new()
	_peer.set_bind_ip(bind_ip)
	if _peer.create_server(PORT, 1) != OK:
		_peer = null
		return false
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
	_peer = ENetMultiplayerPeer.new()
	if _peer.create_client(ip.strip_edges(), PORT) != OK:
		_peer = null
		join_failed.emit()
		return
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
	multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()
	role = "local"
	linked = false
	host_page = -1
	_snap = null
	_snap_used = -1
	_in_events.clear()
	_out_events.clear()
	_remote.clear()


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
		peer_joined.emit()
		_beat_t = 0.0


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
	_remote = msg
	_remote_downs = maxi(_remote_downs, int(msg.get("downs", 0)))


@rpc("authority", "call_remote", "unreliable_ordered")
func _rpc_snap(pg: int, n: int, size: int, data: PackedByteArray) -> void:
	if role != "guest" or size <= 0 or size > 4_000_000:
		return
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
		_set_host_page(pg)


func _set_host_page(pg: int) -> void:
	if pg != host_page:
		host_page = pg
		page_changed.emit(pg)


func _process(delta: float) -> void:
	_clock += delta
	_snap_t -= delta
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
