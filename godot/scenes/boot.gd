# 시작 장면. 제목 화면·장 이동은 8단계에서 웹판 그대로 옮긴다.
# 그때까지는 0장으로 바로 넘어간다(직접 해 볼 수 있게). 광장 걷기 시험은 scenes/plaza_walk.tscn.
extends Node


func _ready() -> void:
	get_tree().change_scene_to_file.call_deferred("res://scenes/chapter0.tscn")
