# 배경음악과 소리 크기(자동 로드 Music). 장마다 다른 곡(assets/sounds/codex/bgm_*.wav, Codex로 만든 합성 스크립트로 생성)을
# 장이 바뀌어도 끊기지 않게 천천히 갈아 넣는다(앞 곡이 작아지는 동안 새 곡이 커진다).
#   - 소리 길: 「Music」(배경음악)·「Sfx」(효과음) 두 버스. 크기는 버스마다 따로 조절하고 기기 안(user://sound.json)에 남긴다.
#   - 학생 게임이라 작게 시작한다(음악 기본 60%, 효과음 80%). M 키로 음악을 끄고 켠다.
#   - 영상(장 시작·끝)이 도는 동안은 음악을 낮춘다(duck).
extends Node

const DIR: String = "res://assets/sounds/codex/"
const FADE: float = 1.6
## 곡 자체가 평균 −24 dBFS로 작아서 더 낮추지 않는다(크기는 버스로 조절)
const BASE_DB: float = 0.0
const DUCK_DB: float = -18.0

## 시험은 다른 파일을 쓴다
static var settings_path: String = "user://sound.json"

var music_volume: float = 0.6
var sfx_volume: float = 0.8
var music_on: bool = true
var track: String = ""
var _players: Array[AudioStreamPlayer] = []
var _front: int = 0
var _duck: float = 0.0
var _duck_to: float = 0.0
var _fade: Array[float] = [0.0, 0.0]
var _fade_to: Array[float] = [0.0, 0.0]


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for b: String in ["Music", "Sfx"]:
		if AudioServer.get_bus_index(b) < 0:
			AudioServer.add_bus()
			AudioServer.set_bus_name(AudioServer.bus_count - 1, b)
			AudioServer.set_bus_send(AudioServer.bus_count - 1, "Master")
	for i: int in 2:
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		p.bus = "Music"
		p.volume_db = -80.0
		add_child(p)
		_players.append(p)
	load_settings()


# ───────────── 곡 ─────────────

static func path_of(name_: String) -> String:
	return DIR + "bgm_" + name_ + ".wav"


## 곡 이름(title, ch0 … ch6)으로 튼다. 같은 곡이면 그대로, 파일이 없으면 조용히 멈춘다
func play(name_: String) -> void:
	if name_ == track:
		return
	track = name_
	var old: int = _front
	_fade_to[old] = 0.0
	if not ResourceLoader.exists(path_of(name_)):
		return
	_front = 1 - _front
	var p: AudioStreamPlayer = _players[_front]
	var s: AudioStreamWAV = load(path_of(name_)) as AudioStreamWAV
	if s != null:
		s.loop_mode = AudioStreamWAV.LOOP_FORWARD
		s.loop_begin = 0
		s.loop_end = int(s.get_length() * s.mix_rate)
	p.stream = s
	_fade[_front] = 0.0
	_fade_to[_front] = 1.0
	p.play()


## 장면 박자에 맞춘 곡을 한 번만 튼다(되풀이 없이 처음부터 제 크기로). 앞 곡은 천천히 작아진다.
## from: 곡의 몇 초부터. 이미 울리는 곡이면 그 자리로 옮긴다(화면이 멈칫해 어긋났을 때)
func cue(name_: String, from: float = 0.0) -> void:
	if name_ == track:
		_players[_front].play(from)
		return
	track = name_
	_fade_to[_front] = 0.0
	if not ResourceLoader.exists(path_of(name_)):
		return
	_front = 1 - _front
	var p: AudioStreamPlayer = _players[_front]
	p.stream = load(path_of(name_))
	_fade[_front] = 1.0
	_fade_to[_front] = 1.0
	p.volume_db = BASE_DB + DUCK_DB * _duck
	p.play(from)


func stop() -> void:
	track = ""
	_fade_to[_front] = 0.0


## 영상·큰 연출 동안 음악을 낮춘다
func duck(on: bool) -> void:
	_duck_to = 1.0 if on else 0.0


func _process(delta: float) -> void:
	var k: float = minf(delta, 0.1) / FADE
	_duck = move_toward(_duck, _duck_to, k * 2.0)
	for i: int in 2:
		_fade[i] = move_toward(_fade[i], _fade_to[i], k)
		var p: AudioStreamPlayer = _players[i]
		if _fade[i] <= 0.001:
			if p.playing and _fade_to[i] == 0.0:
				p.stop()
			p.volume_db = -80.0
		else:
			p.volume_db = BASE_DB + linear_to_db(_fade[i]) + DUCK_DB * _duck


func _unhandled_input(event: InputEvent) -> void:
	var e: InputEventKey = event as InputEventKey
	if e != null and e.pressed and not e.echo and e.physical_keycode == KEY_M:
		set_music_on(not music_on)


# ───────────── 크기 ─────────────

func _apply() -> void:
	var m: int = AudioServer.get_bus_index("Music")
	var s: int = AudioServer.get_bus_index("Sfx")
	AudioServer.set_bus_volume_db(m, linear_to_db(maxf(music_volume, 0.0001)))
	AudioServer.set_bus_mute(m, not music_on or music_volume <= 0.001)
	AudioServer.set_bus_volume_db(s, linear_to_db(maxf(sfx_volume, 0.0001)))
	AudioServer.set_bus_mute(s, sfx_volume <= 0.001)


func set_music_volume(v: float) -> void:
	music_volume = clampf(v, 0.0, 1.0)
	_apply()
	save_settings()


func set_sfx_volume(v: float) -> void:
	sfx_volume = clampf(v, 0.0, 1.0)
	_apply()
	save_settings()


func set_music_on(on: bool) -> void:
	music_on = on
	_apply()
	save_settings()


func load_settings() -> void:
	if FileAccess.file_exists(settings_path):
		var v: Variant = JSON.parse_string(FileAccess.get_file_as_string(settings_path))
		if v is Dictionary:
			music_volume = clampf(float(v.get("music", music_volume)), 0.0, 1.0)
			sfx_volume = clampf(float(v.get("sfx", sfx_volume)), 0.0, 1.0)
			music_on = bool(v.get("musicOn", true))
	_apply()


func save_settings() -> void:
	var f: FileAccess = FileAccess.open(settings_path, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify({"music": music_volume, "sfx": sfx_volume, "musicOn": music_on}))


func _exit_tree() -> void:
	for p: AudioStreamPlayer in _players:
		p.stop()
		p.stream = null
