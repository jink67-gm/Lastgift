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
| 0 | 프로젝트 뼈대·InputMap(웹판 키 배치)·키 상태(KeyState)·60Hz 고정 간격·시험 실행기 | 완료 |
| 1 | 규칙 코어(`src/core`·`src/data`) → GDScript | 완료: 웹판 단위 시험이 부른 코어 함수 기록 13,108건 일치, 옮기지 않은 함수 0 |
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

## 1단계 확인 방법

`tools/godot/parity.sh` 한 번이면 된다(Node·Godot 필요).

1. 웹판 데이터·상수를 `godot/data/*.json`으로 내보낸다.
2. 웹판 `tests/unit` 전체를 돌리며 `src/core` 함수 호출(인자·결과)을 모두 기록한다(`godot/tests/fixtures/calls`, 커밋하지 않음).
3. Godot에서 같은 인자로 다시 불러 결과를 깊이 비교한다(숫자는 상대 1e-9).
4. 콘솔 에러 0건, 시험 실패 0건, 옮기지 않은 함수 0개, gdlint 통과를 요구한다.

규칙 상태는 웹판과 같은 키의 Dictionary(64비트 실수)로 다룬다. Vector2(32비트)를 쓰면 몇 분 뒤 위치가 어긋나기 때문이다.
