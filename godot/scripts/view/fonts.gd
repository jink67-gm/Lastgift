# 글꼴. 컴퓨터(윈도우)에서는 기기 글꼴(맑은 고딕 등)을 그대로 쓰고,
# 웹(웨일북 브라우저)에서는 기기 글꼴을 빌릴 수 없어 게임에 넣은 갈무리11(SIL OFL 1.1, assets/fonts/galmuri)로 그린다.
class_name Fonts
extends RefCounted

const REGULAR: String = "res://assets/fonts/galmuri/Galmuri11.ttf"
const BOLD: String = "res://assets/fonts/galmuri/Galmuri11-Bold.ttf"


## 웹: 기본 글꼴을 갈무리로(Label·Button 등 글꼴을 따로 정하지 않은 곳 모두). boot가 처음에 부른다
static func setup() -> void:
	if OS.has_feature("web"):
		ThemeDB.fallback_font = load(REGULAR)
		# 기본 테마에는 한글이 없는 글꼴이 이미 정해져 있어, 예비 글꼴만 바꾸면 단추·이름표가 네모로 깨진다
		ThemeDB.get_default_theme().default_font = load(REGULAR)


## 이름 목록의 기기 글꼴(웹에서는 갈무리: 굵기 700 이상이면 굵은 갈무리)
static func ui(names: Array, weight: int = 400, italic: bool = false) -> Font:
	if OS.has_feature("web"):
		return load(BOLD if weight >= 700 else REGULAR)
	var f: SystemFont = SystemFont.new()
	f.font_names = PackedStringArray(names)
	f.font_weight = weight
	f.font_italic = italic
	f.fallbacks = [load(REGULAR)]
	return f
