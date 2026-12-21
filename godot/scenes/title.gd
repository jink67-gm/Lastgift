# 시작 화면(웹판 src/game/title.ts): 게임을 켜면 가장 먼저 보이는 화면.
# 뒤: 눈 내리는 밤 광장, 불 켜진 큰 트리 앞을 사진기가 천천히 오간다. 트리 앞에 요정 넷(산타·썰매는 아직 없다).
# 앞: 제목 + 단추(짧은 한국어). 진행은 글 대신 별 일곱 개(0~6장, 규칙 코어 TitleMenu).
#   저장 없음 → 「시작」    저장 있음 → 「이어 하기」 + 「처음부터」(별이 모두 꺼지는 모습으로 한 번 더 묻는다)
#   「소리」: 음악·효과음 크기(자동 로드 Music이 기기에 남긴다)
# 「친구와 함께」(여러 기기)·「관리자」는 7·8단계에서 붙인다.
extends Node3D

## 고른 장(이어 하기면 저장된 장, 시작·처음부터면 0)
signal chosen(chapter: int)
## 관리자 번호를 맞혔다(boot가 관리자 판을 연다)
signal admin_on

const FRONT: float = PI / 4  # 남동(사진기 쪽, 배경 나무를 비워 둔 방향)
const ELF_SCALE: float = 1.2
const GOLD: Color = Color("#ffd86b")
const STAR: String = "★"

var menu: Dictionary
var camera: Camera3D
var snow: Snowfall
var sfx: Sfx
var elves: Array[LittleElfView] = []
var ui: Control
var panel: VBoxContainer
var logo: VBoxContainer
var stars: Array[Label] = []
var buttons: Dictionary = {}  # 이름 → Button(시험용)
var elapsed: float = 0.0
var _wipe: float = -1.0
var _leaving: float = -1.0
var _shade: TextureRect
## 방 찾기 화면이 떠 있다
var _finding: bool = false


func _ready() -> void:
	menu = TitleMenu.title_menu(StorySave.load_save())
	_light()
	var plaza: Node3D = PlazaView.create("normal", true)
	add_child(plaza)
	# 이야기 전의 광장: 산타·썰매는 아직 없다(프롤로그에서 떨어진다)
	for n: String in ["santa", "sleigh"]:
		var o: Node = plaza.find_child(n, true, false)
		if o:
			(o as Node3D).visible = false
	StaticBatch.create(plaza, PlazaView.MOVING)
	var elf_scene: PackedScene = load("res://scenes/characters/little_elf.tscn")
	for i: int in 4:
		var e: LittleElfView = elf_scene.instantiate() as LittleElfView
		e.slot = i
		e.scale = Vector3.ONE * ELF_SCALE
		var a: float = FRONT + (i - 1.5) * 0.2
		var r: float = 4.3 + (i % 2) * 0.35
		e.position = Vector3(sin(a) * r, 0, cos(a) * r)
		e.rotation.y = a + PI + (i - 1.5) * 0.25  # 트리 쪽
		add_child(e)
		elves.append(e)
	snow = Snowfall.new()
	snow.set_count(Quality.snow_count("normal", false))
	add_child(snow)
	camera = Camera3D.new()
	camera.near = 0.1
	camera.far = 400.0
	add_child(camera)
	sfx = Sfx.new()
	add_child(sfx)
	_build_ui()
	get_viewport().size_changed.connect(_resize)
	_resize()
	Net.peer_joined.connect(_net_changed)
	Net.peer_left.connect(_net_changed)
	Net.joined.connect(_net_changed)
	Net.join_failed.connect(_join_failed)
	Net.rooms_changed.connect(_rooms_changed)
	Net.room_ready.connect(_room_ready)
	Net.room_failed.connect(_room_failed)
	if Net.is_guest():
		_guest_wait()
	else:
		_main()
	_process(0.0)


## 0장과 같은 밤빛(반구광 + 달빛)
func _light() -> void:
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#17243a")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#acbfe2")
	env.ambient_light_energy = 0.85 / PI
	env.fog_enabled = true
	env.fog_light_color = Color("#2a3a5a")
	env.fog_density = 0.006
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var moon: DirectionalLight3D = DirectionalLight3D.new()
	moon.light_color = Color("#c9d8f4")
	moon.light_energy = 1.05 * 0.0686
	moon.shadow_enabled = true
	moon.directional_shadow_max_distance = 50.0
	add_child(moon)
	moon.look_at_from_position(Vector3(-8, 16, 6), Vector3.ZERO)


# ───────────── 화면 앞(제목·단추) ─────────────

static func font(names: Array, weight: int, italic: bool = false) -> Font:
	return Fonts.ui(names, weight, italic)


func _build_ui() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	add_child(layer)
	ui = Control.new()
	ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	layer.add_child(ui)
	# 왼쪽(가로 화면)·위아래(세로 화면)를 어둡게: 글이 잘 읽히게
	_shade = TextureRect.new()
	_shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	_shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_shade.stretch_mode = TextureRect.STRETCH_SCALE
	ui.add_child(_shade)
	logo = VBoxContainer.new()
	logo.add_theme_constant_override("separation", 2)
	ui.add_child(logo)
	var star: Label = _label(STAR, font(["Segoe UI Symbol", "sans-serif"], 400), 40, GOLD)
	star.name = "LogoStar"
	logo.add_child(star)
	var big: Label = _label("마지막 선물", font(["Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK KR", "sans-serif"], 900), 76, Color("#ffe7b0"))
	big.add_theme_color_override("font_outline_color", Color("#9a5a22"))
	big.add_theme_constant_override("outline_size", 6)
	big.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.6))
	big.add_theme_constant_override("shadow_offset_y", 6)
	logo.add_child(big)
	var en: Label = _label("Last  Gift", font(["Georgia", "Times New Roman", "serif"], 400, true), 30, Color("#f3d998"))
	en.name = "En"
	logo.add_child(en)
	panel = VBoxContainer.new()
	panel.add_theme_constant_override("separation", 12)
	ui.add_child(panel)
	var fade: ColorRect = ColorRect.new()
	fade.name = "Fade"
	fade.color = Color("#070b16")
	fade.set_anchors_preset(Control.PRESET_FULL_RECT)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(fade)


func _label(text: String, f: Font, size: int, color: Color) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_override("font", f)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	return l


func _box(bg: Color, border: Color, width: int, radius: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(width)
	s.set_corner_radius_all(radius)
	s.content_margin_left = 20
	s.content_margin_right = 20
	return s


## kind: go(빨강, 가장 먼저) · warn(지우기) · 그냥
func _button(id: String, text: String, kind: String, fn: Callable) -> Button:
	var b: Button = Button.new()
	b.name = id
	b.text = text
	b.custom_minimum_size = Vector2(380, 64 if kind == "go" else 56)
	b.add_theme_font_override("font", font(["Malgun Gothic", "Apple SD Gothic Neo", "sans-serif"], 800))
	b.add_theme_font_size_override("font_size", 24 if kind == "go" else 21)
	for c: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(c, Color.WHITE)
	var bg: Color = Color("#c8452f") if kind == "go" else (Color("#b23a2a") if kind == "warn" else Color(27 / 255.0, 36 / 255.0, 51 / 255.0, 0.55))
	var border: Color = Color("#ffe7b0") if kind == "go" else Color.WHITE
	var normal: StyleBoxFlat = _box(bg, border, 3, 18)
	var hover: StyleBoxFlat = _box(bg.lightened(0.12), border, 3, 18)
	var focus: StyleBoxFlat = _box(Color(0, 0, 0, 0), Color("#ffd84a"), 4, 22)
	focus.expand_margin_left = 6
	focus.expand_margin_right = 6
	focus.expand_margin_top = 6
	focus.expand_margin_bottom = 6
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", hover)
	b.add_theme_stylebox_override("focus", focus)
	b.pressed.connect(fn)
	panel.add_child(b)
	buttons[id] = b
	return b


func _clear_panel() -> void:
	for c: Node in panel.get_children():
		panel.remove_child(c)
		c.queue_free()
	buttons.clear()
	stars.clear()
	_finding = false


func _stars() -> void:
	if not menu["canContinue"]:
		return
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	panel.add_child(row)
	var f: Font = font(["Segoe UI Symbol", "sans-serif"], 400)
	for s: String in menu["stars"]:
		var l: Label = _label(STAR, f, 30, GOLD if s != "todo" else Color(1, 1, 1, 0.35))
		l.set_meta("state", s)
		row.add_child(l)
		stars.append(l)


func _main() -> void:
	_clear_panel()
	_wipe = -1.0
	_stars()
	if menu["canContinue"]:
		_button("continue", "이어 하기", "go", _finish.bind(int(menu["chapterId"])))
		_button("restart", "처음부터", "", _confirm_restart)
	else:
		_button("start", "시작", "go", _finish.bind(0))
	# 브라우저: 같은 와이파이 연결(ENet)은 못 하고 인터넷 방(WebRTC)만 된다
	if not OS.has_feature("web") or _online():
		_button("friends", "친구와 함께" if not Net.is_host() else "친구와 함께 · 방 %s" % _room_text(), "", _friends)
	if Net.is_host():
		panel.add_child(_note("친구가 들어왔어요(2P). 시작하면 함께 해요" if Net.linked else "친구를 기다리는 중… (혼자 먼저 시작해도 돼요)"))
	var small: HBoxContainer = HBoxContainer.new()
	small.add_theme_constant_override("separation", 10)
	panel.add_child(small)
	for a: Array in [["sound", "소리", _sound], ["admin", "관리자", _admin]]:
		var sb2: Button = _button(a[0], a[1], "", a[2])
		sb2.custom_minimum_size = Vector2(120, 46)
		sb2.add_theme_font_size_override("font_size", 16)
		sb2.modulate.a = 0.85
		sb2.reparent(small)
	_focus_first()


## 처음부터: 별이 모두 꺼지는 모습으로 「지금까지 한 것이 사라진다」를 보여 주고 한 번 더 누르게 한다
func _confirm_restart() -> void:
	sfx.play("ui_click")
	_clear_panel()
	_stars()
	_wipe = 0.0
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	panel.add_child(row)
	var yes: Button = _button("yes", "처음부터", "warn", func() -> void:
		StorySave.clear()
		_finish(0))
	var no: Button = _button("no", "취소", "", func() -> void:
		sfx.play("ui_click")
		_main())
	for b: Button in [yes, no]:
		b.custom_minimum_size.x = 185
		b.reparent(row)
	_focus.call_deferred(no)


## 소리: 음악·효과음 크기 막대 둘 + 뒤로
func _sound() -> void:
	sfx.play("ui_click")
	_clear_panel()
	for a: Array in [["music", "음악", Music.music_volume, Music.set_music_volume], ["sfx", "효과음", Music.sfx_volume, Music.set_sfx_volume]]:
		var row: HBoxContainer = HBoxContainer.new()
		row.add_theme_constant_override("separation", 14)
		panel.add_child(row)
		var l: Label = _label(a[1], font(["Malgun Gothic", "sans-serif"], 800), 21, Color.WHITE)
		l.custom_minimum_size.x = 90
		row.add_child(l)
		var sl: HSlider = HSlider.new()
		sl.name = a[0]
		sl.min_value = 0.0
		sl.max_value = 1.0
		sl.step = 0.05
		sl.value = a[2]
		sl.custom_minimum_size = Vector2(270, 40)
		sl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var fn: Callable = a[3]
		sl.value_changed.connect(func(v: float) -> void:
			fn.call(v)
			if a[0] == "sfx":
				sfx.play("pop"))
		row.add_child(sl)
		buttons[a[0]] = sl
	_button("back", "뒤로", "", func() -> void:
		sfx.play("ui_click")
		_main())
	_focus.call_deferred(buttons["music"])
	_resize()


# ───────────── 친구와 함께(같은 와이파이, 2인) ─────────────

func _note(text: String, color: Color = Color("#ffe7b0")) -> Label:
	var l: Label = _label(text, font(["Malgun Gothic", "Apple SD Gothic Neo", "sans-serif"], 700), 19, color)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 380
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	l.add_theme_constant_override("outline_size", 5)
	return l


## 인터넷 방(웹 내보내기)을 쓴다. 시험은 force_online으로 켠다
static var force_online: bool = false


func _online() -> bool:
	return force_online or Net.can_online()


func _room_text() -> String:
	return Net.room_name if Net.online else str(Net.room_code)


## 친구와 함께: 방 만들기(이 기기가 1P) · 방 찾기 또는 코드 넣기(2P로 들어가기)
func _friends() -> void:
	sfx.play("ui_click")
	if Net.is_host():
		_host_room()
		return
	_clear_panel()
	if _online():
		panel.add_child(_note("기기 두 대로 함께 해요(최대 2명). 한 기기가 방을 만들고, 다른 기기가 방 코드를 넣어요"))
		_button("make", "방 만들기 (1P)", "go", _make_room)
		_button("find", "코드로 들어가기 (2P)", "", _code_entry)
	else:
		panel.add_child(_note("같은 와이파이에 있는 기기 두 대로 함께 해요(최대 2명)"))
		_button("make", "방 만들기 (1P)", "go", _make_room)
		_button("find", "방 찾기 (2P)", "", _find_rooms)
	_back()
	_focus_first()
	_resize()


func _back(fn: Callable = Callable()) -> void:
	_button("back", "뒤로", "", func() -> void:
		sfx.play("ui_click")
		if fn.is_valid():
			fn.call()
		_main())


func _make_room() -> void:
	if _online():
		sfx.play("ui_click")
		Net.host_online()
		_clear_panel()
		panel.add_child(_note("방을 만드는 중…"))
		_waiting_room = true
		_back(func() -> void:
			_waiting_room = false
			Net.leave())
		_resize()
		return
	if not Net.host():
		sfx.play("wrong")
		_clear_panel()
		panel.add_child(_note("방을 열지 못했어요. 이 프로그램이 이미 방을 열었거나 방화벽이 막고 있어요.", Color("#ffb0a0")))
		_back()
		_resize()
		return
	sfx.play("chime")
	_host_room()


var _waiting_room: bool = false


func _room_ready() -> void:
	if _waiting_room:
		_waiting_room = false
		sfx.play("chime")
		_host_room()


func _room_failed() -> void:
	if not _waiting_room:
		return
	_waiting_room = false
	sfx.play("wrong")
	_clear_panel()
	panel.add_child(_note("방을 만들지 못했어요. " + reason_text(Net.fail_reason), Color("#ffb0a0")))
	_back()
	_resize()


## 인터넷 방이 안 된 까닭을 쉬운 말로
static func reason_text(code: String) -> String:
	match code:
		"notFound":
			return "그 코드의 방이 없어요. 방장 화면의 코드를 다시 봐 주세요."
		"expired":
			return "방이 닫혔어요(3시간이 지났어요). 방장이 새로 만들어 주세요."
		"badCode":
			return "방 코드는 글자와 숫자 5자리예요."
		"timeout":
			return "이어지지 않았어요. 두 기기 모두 인터넷에 이어져 있는지 봐 주세요. 학교 망이 기기끼리 연결을 막으면 안 될 수 있어요."
		"notConfigured":
			return "이 게임 주소에는 친구 연결 설정이 없어요."
		"noBridge":
			return "이 브라우저에서는 친구 연결을 쓸 수 없어요."
	return "인터넷 연결을 확인하고 다시 해 봐요."


## 방장: 방 번호(코드)·주소와 친구 상태
func _host_room() -> void:
	_clear_panel()
	var code: Label = _label("방 %s" % _room_text(), font(["Malgun Gothic", "sans-serif"], 900), 44, GOLD)
	code.name = "room"
	panel.add_child(code)
	if Net.online:
		panel.add_child(_note("친구가 들어왔어요(2P)!" if Net.linked else "친구 기기에서 이 게임을 열고 「친구와 함께 → 코드로 들어가기」에 이 코드를 넣어요"))
	else:
		panel.add_child(_note("주소 %s" % Net.local_address(), Color("#d8e4ff")))
		panel.add_child(_note("친구가 들어왔어요(2P)!" if Net.linked else "친구 기기에서 「친구와 함께 → 방 찾기」를 눌러요"))
	_button("ok", "좋아요", "go", func() -> void:
		sfx.play("ui_click")
		_main())
	_button("close", "방 닫기", "", func() -> void:
		sfx.play("ui_click")
		Net.leave()
		_main())
	_focus_first()
	_resize()


## 참가자: 같은 망의 방 목록 + 주소로 들어가기
func _find_rooms() -> void:
	sfx.play("ui_click")
	Net.browse()
	_finding = true
	_rooms_changed()


func _rooms_changed() -> void:
	if not _finding:
		return
	_clear_panel()
	_finding = true
	panel.add_child(_note("같은 와이파이의 방을 찾는 중…" if Net.rooms.is_empty() else "들어갈 방을 골라요"))
	var codes: Array = Net.rooms.keys()
	codes.sort()
	for code: int in codes:
		var ip: String = Net.rooms[code]["ip"]
		_button("room_%d" % code, "방 %d 들어가기" % code, "go", _join.bind(ip))
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	panel.add_child(row)
	var addr: LineEdit = LineEdit.new()
	addr.name = "addr"
	addr.placeholder_text = "방장 화면의 주소"
	addr.custom_minimum_size = Vector2(250, 52)
	addr.add_theme_font_size_override("font_size", 20)
	addr.text_submitted.connect(func(t: String) -> void: _join(t))
	row.add_child(addr)
	buttons["addr"] = addr
	var go: Button = _button("join_addr", "들어가기", "", func() -> void: _join(addr.text))
	go.custom_minimum_size.x = 120
	go.reparent(row)
	_back(Net.stop_browse)
	if not codes.is_empty():
		_focus_first()
	_resize()


## 참가자(인터넷): 방 코드 넣기. 터치 기기는 브라우저 입력 창을 띄운다(화면 자판이 없어서)
func _code_entry() -> void:
	sfx.play("ui_click")
	_clear_panel()
	panel.add_child(_note("방장 화면에 나온 방 코드 5자리를 넣어요"))
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	panel.add_child(row)
	var box: LineEdit = LineEdit.new()
	box.name = "code"
	box.placeholder_text = "예: K7M2Q"
	box.max_length = 7
	box.custom_minimum_size = Vector2(220, 56)
	box.add_theme_font_size_override("font_size", 28)
	box.alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.text_submitted.connect(func(t: String) -> void: _join_code(t))
	if DisplayServer.is_touchscreen_available():
		box.focus_entered.connect(func() -> void:
			var t: String = Net.ask_code("방 코드 5자리")
			if t != "":
				box.text = Net.normalize_code(t)
			box.release_focus.call_deferred())
	row.add_child(box)
	buttons["code"] = box
	var go: Button = _button("join_code", "들어가기", "go", func() -> void: _join_code(box.text))
	go.custom_minimum_size.x = 140
	go.reparent(row)
	_back()
	_resize()
	if not DisplayServer.is_touchscreen_available():
		_focus.call_deferred(box)


func _join_code(t: String) -> void:
	if not Net.is_room_code(Net.normalize_code(t)):
		sfx.play("wrong")
		if buttons.has("code"):
			(buttons["code"] as LineEdit).placeholder_text = "5자리를 넣어요"
		return
	sfx.play("ui_click")
	Net.join_online(t)
	_clear_panel()
	panel.add_child(_note("방 %s에 들어가는 중…" % Net.room_name))
	_back(Net.leave)
	_resize()


func _join(ip: String) -> void:
	if ip.strip_edges() == "":
		sfx.play("wrong")
		return
	sfx.play("ui_click")
	Net.join(ip)
	_clear_panel()
	panel.add_child(_note("들어가는 중…"))
	_resize()


func _join_failed() -> void:
	sfx.play("wrong")
	_clear_panel()
	if Net.fail_reason != "":
		panel.add_child(_note("방에 들어가지 못했어요. " + reason_text(Net.fail_reason), Color("#ffb0a0")))
		_button("again", "다시 넣기", "go", _code_entry)
	else:
		panel.add_child(_note("방에 들어가지 못했어요. 같은 와이파이인지, 방이 열려 있는지 봐 주세요.", Color("#ffb0a0")))
		_button("again", "다시 찾기", "go", _find_rooms)
	_back()
	_resize()


## 참가자: 방장이 장을 열기를 기다린다
func _guest_wait() -> void:
	_clear_panel()
	_stars()
	panel.add_child(_note("방에 들어왔어요(2P). 방장이 시작하기를 기다리는 중…"))
	_button("leave", "나가기", "", func() -> void:
		sfx.play("ui_click")
		Net.leave()
		_main())
	_resize()


func _net_changed() -> void:
	if Net.is_guest():
		sfx.play("chime")
		_guest_wait()
	elif Net.is_host():
		if buttons.has("close"):
			_host_room()
		elif buttons.has("friends"):
			_main()


## 관리자: 번호를 맞히면 관리자 판이 열린다(교사·개발자 점검용)
func _admin() -> void:
	sfx.play("ui_click")
	_clear_panel()
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	panel.add_child(row)
	var pin: LineEdit = LineEdit.new()
	pin.name = "pin"
	pin.secret = true
	pin.max_length = 8
	pin.placeholder_text = "번호"
	pin.virtual_keyboard_type = LineEdit.KEYBOARD_TYPE_NUMBER
	pin.custom_minimum_size = Vector2(250, 56)
	pin.alignment = HORIZONTAL_ALIGNMENT_CENTER
	pin.add_theme_font_size_override("font_size", 24)
	row.add_child(pin)
	buttons["pin"] = pin
	var ok: Button = _button("ok", "확인", "", _check_pin)
	ok.custom_minimum_size.x = 120
	ok.reparent(row)
	pin.text_submitted.connect(func(_t: String) -> void: _check_pin())
	_button("back", "뒤로", "", func() -> void:
		sfx.play("ui_click")
		_main())
	_focus.call_deferred(pin)
	_resize()


func _check_pin() -> void:
	var pin: LineEdit = buttons["pin"]
	if pin.text.strip_edges() == AdminPanel.ADMIN_PIN:
		sfx.play("chime")
		admin_on.emit()
		_main()
		return
	sfx.play("wrong")
	pin.text = ""
	_focus(pin)


func _focus_first() -> void:
	for b: Control in buttons.values():
		_focus.call_deferred(b)
		return


## 트리에 붙은 뒤에만(시험은 붙기 전에 지우기도 한다)
func _focus(b: Control) -> void:
	if is_instance_valid(b) and b.is_inside_tree():
		b.grab_focus()


func _finish(chapter: int) -> void:
	if _leaving >= 0.0:
		return
	sfx.play("ui_start")
	_leaving = 0.0
	for b: Control in buttons.values():
		if b is Button:
			(b as Button).disabled = true
	await get_tree().create_timer(0.7).timeout
	chosen.emit(chapter)


# ───────────── 자리·사진기 ─────────────

func _resize() -> void:
	var v: Vector2 = get_viewport().get_visible_rect().size
	var wide: bool = v.x / v.y >= 1.1
	var k: float = clampf(v.y / 720.0, 0.6, 1.6)
	ui.scale = Vector2.ONE  # 글 크기는 그대로, 자리만 비율로
	var g: Gradient = Gradient.new()
	var tex: GradientTexture2D = GradientTexture2D.new()
	if wide:
		g.offsets = PackedFloat32Array([0.0, 0.38, 0.58])
		g.colors = PackedColorArray([Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0.72), Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0.35), Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0)])
		tex.fill_to = Vector2(1, 0)
	else:
		g.offsets = PackedFloat32Array([0.0, 0.34, 0.52, 1.0])
		g.colors = PackedColorArray([Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0.55), Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0), Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0), Color(10 / 255.0, 16 / 255.0, 32 / 255.0, 0.78)])
		tex.fill_to = Vector2(0, 1)
	tex.gradient = g
	_shade.texture = tex
	var left: float = maxf(v.x * 0.06, 24.0)
	for c: Control in [logo, panel]:
		c.reset_size()
	logo.alignment = BoxContainer.ALIGNMENT_BEGIN
	for l: Label in [logo.get_child(0), logo.get_child(1), logo.get_child(2)]:
		(l as Label).horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT if wide else HORIZONTAL_ALIGNMENT_CENTER
	var lh: float = logo.get_combined_minimum_size().y
	var ph: float = panel.get_combined_minimum_size().y
	if wide:
		var top: float = (v.y - lh - ph - v.y * 0.06) / 2.0
		logo.position = Vector2(left, top)
		panel.position = Vector2(left, top + lh + v.y * 0.06)
	else:
		logo.size.x = v.x
		logo.position = Vector2(0, v.y * 0.06)
		panel.position = Vector2((v.x - 380) / 2.0, v.y - ph - 28 * k)
	var stars_row: Node = panel.get_child(0) if panel.get_child_count() > 0 else null
	if stars_row is HBoxContainer:
		(stars_row as HBoxContainer).alignment = BoxContainer.ALIGNMENT_BEGIN if wide else BoxContainer.ALIGNMENT_CENTER
	camera.set_meta("wide", wide)


func _process(delta: float) -> void:
	var dt: float = minf(delta, 0.1)
	elapsed += dt
	var t: float = elapsed
	var v: Vector2 = get_viewport().get_visible_rect().size
	var aspect: float = v.x / v.y
	# 정면을 가운데로 좌우 ±0.35rad를 아주 천천히 오간다(뒤쪽 빈 하늘·집 뒷면은 보이지 않게)
	var a: float = FRONT + sin(t * 0.05) * 0.35
	var r: float = 19.0 if aspect < 1.0 else 15.5
	var fov: float = 58.0 if aspect < 1.0 else 42.0
	camera.look_at_from_position(Vector3(sin(a) * r, 2.6 + sin(t * 0.13) * 0.25, cos(a) * r), Vector3(0, 4.0, 0))
	# 가로 화면: 트리를 화면 오른쪽 3분의 2 자리로(왼쪽은 제목·단추 자리)
	var size: float = 2.0 * camera.near * tan(deg_to_rad(fov) / 2.0)
	camera.set_frustum(size, Vector2(-0.2 * size * aspect if aspect >= 1.1 else 0.0, 0), camera.near, camera.far)
	for i: int in elves.size():
		elves[i].animate(t + 0.37 + i * 0.6, false)
	snow.update(dt, camera.position.x * 0.5, camera.position.z * 0.5, 16.0, size / v.y * 20.0)
	# 별 반짝임, 처음부터를 물을 때 별이 꺼진다
	(logo.get_child(0) as Label).modulate.a = 0.85 + 0.15 * sin(t * 2.0)
	if _wipe >= 0.0:
		_wipe = minf(1.0, _wipe + dt / 0.5)
	for l: Label in stars:
		var s: String = l.get_meta("state")
		var on: Color = GOLD if s != "todo" else Color(1, 1, 1, 0.35)
		if s == "now":
			on.a = 0.7 + 0.3 * sin(t * 4.0)
		l.add_theme_color_override("font_color", on.lerp(Color(1, 1, 1, 0.35), maxf(_wipe, 0.0)))
	# 처음 밝아지기·떠나며 어두워지기
	var fade: ColorRect = ui.get_node("Fade")
	fade.color.a = 1.0 - smoothstep(0.0, 1.2, t) if _leaving < 0.0 else smoothstep(0.0, 0.6, _leaving)
	if _leaving >= 0.0:
		_leaving += dt
		logo.modulate.a = 1.0 - smoothstep(0.0, 0.5, _leaving)
		panel.modulate.a = logo.modulate.a
