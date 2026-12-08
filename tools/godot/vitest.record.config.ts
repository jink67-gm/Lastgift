// 웹판 단위 시험을 돌리며 코어 함수 호출을 기록한다(godot/tests/fixtures/calls/*.json).
//   npx vitest run --config tools/godot/vitest.record.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], setupFiles: ['tools/godot/record.setup.ts'], environment: 'node' },
});
