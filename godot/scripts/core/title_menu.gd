# 시작 화면에 무엇을 보일지(웹판 src/core/titleMenu.ts). 진행은 별 일곱 개(0~6장).
class_name TitleMenu
extends RefCounted

const TITLE_CHAPTERS: int = 7


static func title_menu(cp: Variant) -> Dictionary:
	var can_continue: bool = cp != null and (float(cp["chapterId"]) > 0.0 or (cp["completedChapters"] as Array).size() > 0)
	var chapter_id: Variant = cp["chapterId"] if can_continue else 0
	var done: Array = []
	if can_continue:
		for c: Variant in cp["completedChapters"]:
			done.append(int(c))
	var stars: Array = []
	for i: int in TITLE_CHAPTERS:
		if done.has(i):
			stars.append("done")
		elif can_continue and i == int(chapter_id):
			stars.append("now")
		else:
			stars.append("todo")
	return {"canContinue": can_continue, "chapterId": chapter_id, "stars": stars}
