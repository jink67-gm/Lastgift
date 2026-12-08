// Godot 이식용 내보내기(웹판 코드 → JSON). 게임 시험과 섞이지 않게 따로 돈다.
//   npx vitest run --config tools/godot/vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tools/godot/**/*.gen.ts'], environment: 'node' },
});
