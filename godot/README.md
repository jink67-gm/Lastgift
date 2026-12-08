# Godot 4 이식본

기존 웹판(`../src`, three.js)을 Godot 4.7+ 정적 타이핑 GDScript로 1:1 옮기는 곳입니다. 웹판 파일은 건드리지 않습니다.

## 실행

```sh
godot --headless --path godot --import          # 처음 한 번: 클래스 목록·리소스 가져오기
godot --headless --path godot -s res://tests/run_tests.gd   # 단위 시험(웹판 tests/unit과 같은 기대값)
godot --path godot                              # 실행
```

## 단계

| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 프로젝트 뼈대·InputMap(웹판 키 배치)·키 상태(KeyState)·60Hz 고정 간격·시험 실행기 | 완료(Godot 실행 검증 대기) |
| 1 | 규칙 코어(`src/core`·`src/data`) → GDScript | |
| 2 | 캐릭터 GLB 상속 씬 | |
| 3 | 배경·소품 GLB + 충돌 데이터 | |
| 4 | 광장 + 0장(카메라 구도) | |
| 5 | 1~4장 | |
| 6 | 5·6장·연출·소리 | |
| 7 | 네트워크(Firebase 신호 + WebRTC 채널 2개, 같은 JSON) | |
| 8 | UI·터치·내보내기 | |

## 0단계에서 웹판과 맞춘 것

- 키: `project.godot` InputMap `all_* / p1_* / p2_*`(+ `p1_throw` F, `p2_throw` / · Numpad+, `skip` Esc).
  물리 키 자리(`physical_keycode`)와 좌우(`location`)로 판정 → 한글 입력 상태에서도 같은 키. 오른쪽/왼쪽 Shift 구분.
- `KeyState`: 반복 keydown 무시, 행동 down/up은 한 번 읽으면 사라짐, 대각선 길이 1, 반대 방향은 0.
- `KeyboardHub`(자동 로드): 글 입력 칸 포커스 때 keydown 무시, 버튼 포커스 때 Enter·Space는 버튼 몫, 창 포커스를 잃으면 모든 키 해제.
- 규칙 계산: `physics_ticks_per_second=60`(웹판 SIM_DT 1/60), 한 화면에 최대 15번(웹판 프레임 상한 0.25초), jitter_fix 0.
- 렌더러: 웹 내보내기를 위해 Compatibility.
