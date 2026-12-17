# 효과음(웹판 src/audio/sfx.ts의 소리 이름·사건 짝을 따른다). 웹판은 Web Audio로 그 자리에서 합성했고,
# Godot판은 Kenney 소리(CC0, godot/assets/sounds/kenney, 2026-12-10 사용자 허락)와
# Codex(OpenAI)로 만든 합성 스크립트(tools/audio/make_sounds.py)로 생성한 소리(godot/assets/sounds/codex, 2026-12-14 사용자 허락)를 쓴다.
#   - 대사는 없다. 효과음은 행동이 됐는지 알려 주는 짧은 소리, 다 나누면 짧은 징글 하나.
#   - 배경음악은 따로(자동 로드 Music). 효과음은 「Sfx」 버스로 내보내 크기를 따로 조절한다.
#   - 같은 이름 소리를 아주 짧은 사이(GAP초)에 겹쳐 내지 않는다. 변형이 여럿이면 돌아가며 고른다(같은 소리 반복이 덜 거슬린다).
#   - 높낮이를 조금씩 흔든다(발소리·집기가 기계처럼 들리지 않게).
class_name Sfx
extends Node

const DIR: String = "res://assets/sounds/kenney/"
const GAP: float = 0.05
const VOICES: int = 12

## 이름 → {files, db(소리 크기), pitch(흔들 폭)}
const BANK: Dictionary = {
	"step": {"files": ["impact/footstep_snow_000", "impact/footstep_snow_001", "impact/footstep_snow_002", "impact/footstep_snow_003", "impact/footstep_snow_004"], "db": -16.0, "pitch": 0.08},
	"pick": {"files": ["interface/pluck_001", "interface/pluck_002"], "db": -6.0, "pitch": 0.06},
	"drop": {"files": ["impact/impactSoft_medium_000", "impact/impactSoft_medium_001", "impact/impactSoft_medium_002"], "db": -6.0, "pitch": 0.08},
	"ok": {"files": ["interface/confirmation_002"], "db": -6.0, "pitch": 0.0},
	"wrong": {"files": ["interface/error_006"], "db": -10.0, "pitch": 0.0},
	"throw": {"files": ["interface/minimize_002"], "db": -8.0, "pitch": 0.1},
	"thud": {"files": ["impact/impactSoft_heavy_000", "impact/impactSoft_heavy_001", "impact/impactSoft_heavy_002"], "db": -4.0, "pitch": 0.08},
	"chime": {"files": ["impact/impactBell_heavy_000"], "db": -12.0, "pitch": 0.05},
	"charge": {"files": ["interface/maximize_003"], "db": -12.0, "pitch": 0.0},
	"crank": {"files": ["impact/impactPlank_medium_000", "impact/impactPlank_medium_001", "impact/impactPlank_medium_002"], "db": -8.0, "pitch": 0.08},
	"snowball": {"files": ["interface/glass_002"], "db": -10.0, "pitch": 0.08},
	"lost": {"files": ["interface/back_003"], "db": -10.0, "pitch": 0.0},
	"calm": {"files": ["interface/select_005"], "db": -8.0, "pitch": 0.0},
	"complete": {"files": ["jingles/jingles_PIZZI07"], "db": -4.0, "pitch": 0.0},
	# 1장: 대문·지도·창문 톡(나무 딸깍), 센서등·벽 스위치, 물통 맞힘
	"click": {"files": ["impact/impactWood_light_000", "impact/impactWood_light_001", "impact/impactWood_light_002"], "db": -8.0, "pitch": 0.08},
	"switch": {"files": ["interface/confirmation_001"], "db": -10.0, "pitch": 0.0},
	"bucket": {"files": ["interface/drop_002"], "db": -6.0, "pitch": 0.06},
	# Codex 합성(codex/…, .wav): 반짝·휙·톡·부드러운 종, 시작 화면 단추
	"sparkle": {"files": ["codex/sfx_sparkle"], "db": -8.0, "pitch": 0.03},
	"whoosh": {"files": ["codex/sfx_whoosh"], "db": -10.0, "pitch": 0.05},
	"pop": {"files": ["codex/sfx_pop"], "db": -8.0, "pitch": 0.08},
	"bell_soft": {"files": ["codex/sfx_bell_soft"], "db": -8.0, "pitch": 0.0},
	"ui_click": {"files": ["codex/sfx_ui_click"], "db": -8.0, "pitch": 0.04},
	"ui_start": {"files": ["codex/sfx_ui_start"], "db": -6.0, "pitch": 0.0},
	# 인트로(tools/audio/make_intro.py)
	"in_bells": {"files": ["codex/sfx_in_bells"], "db": -4.0, "pitch": 0.0},
	"in_blizzard": {"files": ["codex/sfx_in_blizzard"], "db": -3.0, "pitch": 0.0},
	"in_bolt": {"files": ["codex/sfx_in_bolt"], "db": -4.0, "pitch": 0.0},
	"in_rattle": {"files": ["codex/sfx_in_rattle"], "db": -8.0, "pitch": 0.03},
	"in_fall": {"files": ["codex/sfx_in_fall"], "db": -5.0, "pitch": 0.0},
	"in_star": {"files": ["codex/sfx_in_star"], "db": -6.0, "pitch": 0.0},
	"in_pass": {"files": ["codex/sfx_in_pass"], "db": -4.0, "pitch": 0.0},
	"in_crash": {"files": ["codex/sfx_in_crash"], "db": -2.0, "pitch": 0.0},
	"in_snap": {"files": ["codex/sfx_in_snap"], "db": -8.0, "pitch": 0.0},
	"in_gallop": {"files": ["codex/sfx_in_gallop"], "db": -5.0, "pitch": 0.0},
	"in_daze": {"files": ["codex/sfx_in_daze"], "db": 0.0, "pitch": 0.0},
	"in_roll": {"files": ["codex/sfx_in_roll"], "db": -7.0, "pitch": 0.06},
	"in_press": {"files": ["codex/sfx_in_press"], "db": -7.0, "pitch": 0.08},
	"in_stand": {"files": ["codex/sfx_in_stand"], "db": -6.0, "pitch": 0.06},
	"in_shake": {"files": ["codex/sfx_in_shake"], "db": 0.0, "pitch": 0.08},
}

var muted: bool = false
## 시험·점검용: 낸 소리 이름(최근 50)
var played: Array[String] = []
var _streams: Dictionary = {}
var _turn: Dictionary = {}
var _last: Dictionary = {}
var _players: Array[AudioStreamPlayer] = []
var _next: int = 0


func _ready() -> void:
	name = "Sfx"
	for i: int in VOICES:
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		p.bus = "Sfx" if AudioServer.get_bus_index("Sfx") >= 0 else "Master"
		add_child(p)
		_players.append(p)


func _stream(path: String) -> AudioStream:
	if not _streams.has(path):
		var f: String = "res://assets/sounds/" + path + ".wav" if path.begins_with("codex/") else DIR + path + ".ogg"
		_streams[path] = load(f) if ResourceLoader.exists(f) else null
	return _streams[path]


## 미리 읽어 둔다(연출 도중에 멈칫하지 않게)
func warm(names: Array) -> void:
	for n: String in names:
		for f: String in BANK[n]["files"]:
			_stream(f)


## 울리고 있는 소리를 모두 그친다(연출을 건너뛸 때)
func hush() -> void:
	for p: AudioStreamPlayer in _players:
		p.stop()


## 소리 하나. 같은 소리를 GAP초 안에 또 부르면 건너뛴다
func play(sound: String) -> void:
	if not BANK.has(sound):
		return
	var now: float = Time.get_ticks_msec() / 1000.0
	if now - float(_last.get(sound, -9.0)) < GAP:
		return
	_last[sound] = now
	played.append(sound)
	if played.size() > 50:
		played.pop_front()
	if muted or _players.is_empty():
		return
	var b: Dictionary = BANK[sound]
	var files: Array = b["files"]
	var k: int = int(_turn.get(sound, 0))
	_turn[sound] = (k + 1) % files.size()
	var p: AudioStreamPlayer = _players[_next]
	_next = (_next + 1) % _players.size()
	p.stream = _stream(files[k])
	p.volume_db = b["db"]
	var w: float = b["pitch"]
	p.pitch_scale = 1.0 + randf_range(-w, w)
	p.play()


## 사건 → 소리 이름(웹판 sfxForEvent의 0장 부분). 소리가 없는 사건이면 ""
static func for_event(e: Dictionary) -> String:
	match String(e["type"]):
		"pick", "grab", "lift":
			return "pick"
		"drop", "release":
			return "drop"
		"sorted", "revealed", "fell", "fixed", "rudolphHome":
			return "ok"
		"blocked":
			return "wrong"
		"throw", "roll":
			return "throw"
		"dig", "shake":
			return "crank"
		"snowball":
			return "snowball"
		"charge":
			return "charge"
		"bell":
			return "chime"
		"calm":
			return "calm"
		"rudolphLost":
			return "lost" if e.get("far", false) else ""
		"complete":
			return "complete"
		"sewing":
			return for_event(e["event"]) if e.has("event") else ""
	return ""
