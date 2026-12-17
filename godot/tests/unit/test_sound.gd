# 배경음악·소리 크기(자동 로드 Music)와 Codex로 만든 소리 파일.
extends TestCase


func _music() -> Node:
	return Engine.get_main_loop().root.get_node("Music")


func test_files_exist() -> void:
	for n: String in ["title", "ch0", "ch1", "ch2", "ch3", "ch4", "ch5", "ch6"]:
		truthy(ResourceLoader.exists("res://assets/sounds/codex/bgm_%s.wav" % n), "배경음악 %s" % n)
	for n: String in ["sparkle", "whoosh", "pop", "bell_soft", "ui_click", "ui_start"]:
		truthy(ResourceLoader.exists("res://assets/sounds/codex/sfx_%s.wav" % n), "효과음 %s" % n)
		truthy(Sfx.BANK.has(n), "효과음 이름 %s" % n)


func test_music_switch_and_volume() -> void:
	var m: Node = _music()
	truthy(AudioServer.get_bus_index("Music") >= 0 and AudioServer.get_bus_index("Sfx") >= 0, "버스 둘")
	m.play("ch3")
	eq(m.track, "ch3", "곡")
	var s: AudioStreamWAV = m._players[m._front].stream
	truthy(s != null and s.loop_mode == AudioStreamWAV.LOOP_FORWARD, "되풀이")
	m.play("ch4")
	eq(m._fade_to, [1.0, 0.0] if m._front == 0 else [0.0, 1.0], "앞 곡은 작아지고 새 곡이 커진다")
	m.set_music_on(false)
	truthy(AudioServer.is_bus_mute(AudioServer.get_bus_index("Music")), "음악 끄기")
	m.set_music_on(true)
	m.set_sfx_volume(0.5)
	near(db_to_linear(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("Sfx"))), 0.5, "효과음 크기")
	var saved: Variant = JSON.parse_string(FileAccess.get_file_as_string(m.settings_path))
	near(float(saved["sfx"]), 0.5, "기기에 남는다")
	m.set_sfx_volume(0.8)
	m.duck(true)
	eq(m._duck_to, 1.0, "영상 동안 낮춘다")
	m.duck(false)
	m.stop()


## 인트로: 곡 둘과 효과음이 장면 순서대로 한 번씩 나고, 끝나면 0장 곡으로 이어진다
func test_intro_sounds() -> void:
	for c: Array in Prologue0.MUSIC_CUES:
		truthy(ResourceLoader.exists("res://assets/sounds/codex/bgm_%s.wav" % c[1]), "인트로 곡 %s" % c[1])
	for c: Array in Prologue0.SOUND_CUES + Prologue0.GETUP_CUES:
		truthy(Sfx.BANK.has(c[1]) and ResourceLoader.exists("res://assets/sounds/" + Sfx.BANK[c[1]]["files"][0] + ".wav"), "인트로 효과음 %s" % c[1])
	var s: Node3D = (load("res://scenes/chapter0.tscn") as PackedScene).instantiate() as Node3D
	Engine.get_main_loop().root.add_child(s)
	var p: Prologue0 = s.prologue
	while p.t < 12.0:
		p.step(0.05)
	eq(_music().track, "intro1", "날 때 곡")
	while p.t < 21.0:
		p.step(0.05)
	eq(s.sfx.played, Prologue0.SOUND_CUES.slice(0, -1).map(func(c: Array) -> String: return c[1]), "효과음 순서")
	while p.running:
		p.step(0.05)
		if p.running and p.t > 23.0:
			eq(_music().track, "intro2", "깨어날 때 곡")
	truthy(s.sfx.played.has("in_stand") and s.sfx.played.has("in_press"), "일어나는 소리")
	eq(_music().track, "ch0", "놀이 곡으로 이어진다")
	s.free()
	_music().stop()


func test_boot_plays_chapter_music() -> void:
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	eq(_music().track, "title", "시작 화면 곡")
	b.start(2)
	eq(_music().track, "ch2", "2장 곡")
	b.free()
	_music().stop()
