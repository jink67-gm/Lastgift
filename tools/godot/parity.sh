#!/usr/bin/env bash
# Godot 이식 1:1 확인 한 번에: 웹판 데이터 내보내기 → 정답 기록 만들기 → 웹판 시험 호출 기록 → Godot 가져오기·시험.
# 사용: tools/godot/parity.sh   (GODOT 환경 변수로 실행 파일 경로를 바꿀 수 있다)
set -euo pipefail
cd "$(dirname "$0")/../.."
GODOT="${GODOT:-godot}"
npx vitest run --config tools/godot/vitest.config.ts --reporter=dot
rm -rf godot/tests/fixtures/calls
npx vitest run --config tools/godot/vitest.record.config.ts --reporter=dot
"$GODOT" --headless --path godot --import >/dev/null 2>&1
"$GODOT" --headless --path godot -s res://tests/run_tests.gd 2>&1 | tee /tmp/godot-tests.log | grep -v '^  ok'
# 콘솔 에러 0건 확인(스크립트 오류·리소스 없음 등)
if grep -E 'SCRIPT ERROR|ERROR:|Parse Error' /tmp/godot-tests.log; then echo '콘솔 에러 있음'; exit 1; fi
grep -q '실패 0' /tmp/godot-tests.log
# 1단계 끝: 웹판 시험이 부른 코어 함수는 모두 옮겨져 있어야 한다
if grep -q '아직 옮기지 않은 함수' /tmp/godot-tests.log; then echo '옮기지 않은 코어 함수 있음'; exit 1; fi
(cd godot && gdlint scripts tests >/dev/null)
