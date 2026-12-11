# 시작 장면. 제목 화면은 8단계에서 웹판 그대로 옮긴다.
# 그때까지는 0장부터 바로 시작하고, 장이 끝나면(finished) 다음 장으로 갈아 끼운다(0장 → 1장 → 2장 → 3장 → 4장 → 5장 → 6장).
# 광장 걷기 시험은 scenes/plaza_walk.tscn.
extends Node

const CHAPTERS: Array[String] = ["res://scenes/chapter0.tscn", "res://scenes/chapter1.tscn", "res://scenes/chapter2.tscn", "res://scenes/chapter3.tscn", "res://scenes/chapter4.tscn", "res://scenes/chapter5.tscn", "res://scenes/chapter6.tscn"]

var current: Node = null
var index: int = -1


func _ready() -> void:
	start(0)


## n장을 띄운다(앞 장은 지운다). 없는 장이면 그대로 둔다
func start(n: int) -> void:
	if n < 0 or n >= CHAPTERS.size():
		return
	if current != null:
		current.queue_free()
	index = n
	current = (load(CHAPTERS[n]) as PackedScene).instantiate()
	add_child(current)
	if current.has_signal("finished"):
		current.finished.connect(func() -> void: start.call_deferred(index + 1), CONNECT_ONE_SHOT)
	# 6장이 끝나고 「처음부터」
	if current.has_signal("restart"):
		current.restart.connect(func() -> void: start.call_deferred(0), CONNECT_ONE_SHOT)
