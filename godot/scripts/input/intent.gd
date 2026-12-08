# 입력 장치와 무관한 한 프레임의 플레이어 의도(웹판 src/input/intent.ts).
# 키보드와 터치가 모두 이 형태를 만들고, 게임 규칙은 어느 장치에서 왔는지 모른다.
class_name Intent
extends RefCounted

## 화면 기준 이동. x: 오른쪽 +, y: 위쪽 +. 길이 0~1.
var move: Vector2 = Vector2.ZERO
## 이번 샘플에서 새로 눌렸다(한 번만 참이 된다)
var action_down: bool = false
## 누르고 있는 중
var action_held: bool = false
## 이번 샘플에서 떼어졌다
var action_up: bool = false
## 앉기(누르고 있는 동안). 1장: 엄폐물 뒤에서 앉으면 숨는다
var crouch: bool = false
## 눈뭉치 조준 방향(월드 yaw, 라디안). 없으면 NAN
var aim_yaw: float = NAN
var cancel_throw: bool = false


static func idle() -> Intent:
	return Intent.new()


func has_aim() -> bool:
	return not is_nan(aim_yaw)
