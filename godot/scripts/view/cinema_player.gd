# 장 시작·끝 영상(웹판 src/ui/cinemaPlayer.ts). 사용자가 만든 영상(저장소 public/video/*.mp4)을 Ogg Theora로 바꾼
# assets/video/<이름>.ogv를 화면 가득(비율 유지, 남는 곳은 검게) 튼다. 건너뛰기: Esc·단추.
# 파일을 못 읽으면 바로 끝난 것으로 친다(failed = true): 부른 쪽이 원래 장면을 이어 간다.
class_name CinemaPlayer
extends CanvasLayer

signal ended

const DIR: String = "res://assets/video/"
## 이만큼(초) 지나도 첫 장면이 안 나오면 포기한다
const START_WAIT: float = 6.0

var clip: String
var done: bool = false
var failed: bool = false
var video: VideoStreamPlayer
var waited: float = 0.0


static func path_of(name_: String) -> String:
	return DIR + name_ + ".ogv"


func _init(clip_: String = "") -> void:
	clip = clip_
	layer = 30


func _ready() -> void:
	var back: ColorRect = ColorRect.new()
	back.color = Color.BLACK
	back.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(back)
	var box: AspectRatioContainer = AspectRatioContainer.new()
	box.ratio = 16.0 / 9.0
	box.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(box)
	Music.duck(true)  # 영상 동안 배경음악을 낮춘다
	video = VideoStreamPlayer.new()
	video.expand = true
	video.volume_db = linear_to_db(0.8)
	box.add_child(video)
	var btn: Button = skip_button()
	btn.pressed.connect(skip)
	add_child(btn)
	if not ResourceLoader.exists(path_of(clip)):
		_fail()
		return
	video.stream = load(path_of(clip))
	video.finished.connect(_end)
	video.play()


## 「건너뛰기」 단추(오른쪽 아래)
static func skip_button() -> Button:
	var b: Button = Button.new()
	b.text = "건너뛰기 ▶▶"
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 18)
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(27 / 255.0, 36 / 255.0, 51 / 255.0, 0.78)
	sb.border_color = Color.WHITE
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(26)
	sb.content_margin_left = 20
	sb.content_margin_right = 20
	var sh: StyleBoxFlat = sb.duplicate()
	sh.bg_color = Color(0.2, 0.27, 0.38, 0.9)
	b.add_theme_stylebox_override("normal", sb)
	b.add_theme_stylebox_override("hover", sh)
	b.add_theme_stylebox_override("pressed", sh)
	b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	b.offset_left = -166
	b.offset_right = -16
	b.offset_top = -68
	b.offset_bottom = -16
	return b


func _process(delta: float) -> void:
	if done or video.stream_position > 0.0:
		return
	waited += delta
	if waited > START_WAIT:
		_fail()


func _unhandled_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k != null and k.pressed and not k.echo and k.physical_keycode == KEY_ESCAPE:
		get_viewport().set_input_as_handled()
		skip()


func skip() -> void:
	video.stop()
	_end()


func _fail() -> void:
	failed = true
	_end()


func _end() -> void:
	if done:
		return
	done = true
	Music.duck(false)
	ended.emit()


func _exit_tree() -> void:
	Music.duck(false)
