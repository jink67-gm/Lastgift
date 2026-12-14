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


func test_boot_plays_chapter_music() -> void:
	var b: Node = (load("res://scenes/boot.tscn") as PackedScene).instantiate()
	Engine.get_main_loop().root.add_child(b)
	eq(_music().track, "title", "시작 화면 곡")
	b.start(2)
	eq(_music().track, "ch2", "2장 곡")
	b.free()
	_music().stop()
