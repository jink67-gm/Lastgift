# 시작 장면. 먼저 시작 화면(scenes/title)을 띄우고, 고른 장부터 시작한다.
# 장이 끝나면(finished) 다음 장으로 갈아 끼운다(0장 → 1장 → 2장 → 3장 → 4장 → 5장 → 6장).
# 지금 장·마친 장은 이야기 저장 칸(StorySave)에 남아 다음에 「이어 하기」로 그 장부터 연다.
# 광장 걷기 시험은 scenes/plaza_walk.tscn.
extends Node

const TITLE: String = "res://scenes/title.tscn"
const CHAPTERS: Array[String] = ["res://scenes/chapter0.tscn", "res://scenes/chapter1.tscn", "res://scenes/chapter2.tscn", "res://scenes/chapter3.tscn", "res://scenes/chapter4.tscn", "res://scenes/chapter5.tscn", "res://scenes/chapter6.tscn"]

## 시험: 시작 화면 없이 바로 0장
var with_title: bool = true
var current: Node = null
## 지금 장(시작 화면이면 -1)
var index: int = -1
## 관리자 판(관리자 모드일 때만 보인다)
var admin: AdminPanel


func _ready() -> void:
	Fonts.setup()
	admin = AdminPanel.new(self)
	add_child(admin)
	Net.page_changed.connect(_follow_host)
	Net.host_lost.connect(func() -> void: show_title.call_deferred())
	if with_title:
		show_title()
	else:
		start(0)


func _swap(n: Node) -> void:
	if current != null:
		current.queue_free()
	current = n
	add_child(n)


func show_title() -> void:
	index = -1
	Net.set_page(-1)
	Music.play("title")
	var t: Node = (load(TITLE) as PackedScene).instantiate()
	t.chosen.connect(func(n: int) -> void: start.call_deferred(n), CONNECT_ONE_SHOT)
	if t.has_signal("admin_on"):
		t.admin_on.connect(func() -> void:
			AdminPanel.on = true
			admin.refresh()
			admin.panel.visible = true)
	_swap(t)
	if admin != null:
		admin.refresh()


## n장을 띄운다(앞 장은 지운다). 없는 장이면 그대로 둔다
func start(n: int) -> void:
	if n < 0 or n >= CHAPTERS.size():
		return
	index = n
	Net.set_page(n)
	if not Net.is_guest():  # 참가자는 방장 저장을 따른다(제 기기에 남기지 않는다)
		StorySave.enter(n)
	Music.play("ch%d" % n)
	# 6장: 5장에서 스노글로브를 든 요정이 이어 든다(5장을 건너 이어 해도)
	if n == 6:
		var c5: GDScript = load("res://scenes/chapter5.gd")
		var sv: Variant = StorySave.load_save()
		c5.carried_by = sv["globeHolder"] if sv != null else "p0"
	_swap((load(CHAPTERS[n]) as PackedScene).instantiate())
	if admin != null:
		admin.refresh()
	if current.has_signal("finished"):
		current.finished.connect(_finished.bind(n), CONNECT_ONE_SHOT)
	# 6장이 끝나고 「처음부터」: 저장을 지우고 시작 화면으로
	if current.has_signal("restart"):
		current.restart.connect(_restart, CONNECT_ONE_SHOT)


## 참가자: 방장이 연 장을 따라 연다(-1 = 시작 화면)
func _follow_host(n: int) -> void:
	if not Net.is_guest() or n == index:
		return
	if n < 0:
		show_title.call_deferred()
	else:
		start.call_deferred(n)


func _restart() -> void:
	StorySave.clear()
	show_title()


func _finished(n: int) -> void:
	if Net.is_guest():  # 참가자: 다음 장은 방장이 열면 따라 연다
		return
	StorySave.complete(n, CHAPTERS.size() - 1)
	if n == 5:
		StorySave.set_globe_holder((load("res://scenes/chapter5.gd") as GDScript).carried_by)
	start.call_deferred(n + 1)
