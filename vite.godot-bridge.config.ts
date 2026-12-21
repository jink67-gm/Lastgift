import { defineConfig } from 'vite';

// Godot 웹판이 쓰는 방 찾기 다리(src/net/godotBridge.ts)를 파일 하나(lastgift-net.js)로 묶는다.
// Firebase 설정값은 웹판과 같이 VITE_FIREBASE_* 환경 값(.env.local 또는 Actions 비밀 값)에서 빌드할 때 넣는다.
// 배포에서는 Godot 내보내기(dist/godot/) 옆에 복사하고, export_presets.cfg의 head_include가 불러온다.
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist-bridge',
    emptyOutDir: true,
    lib: {
      entry: 'src/net/godotBridge.ts',
      formats: ['iife'],
      name: 'LastgiftNetBridge',
      fileName: () => 'lastgift-net.js',
    },
  },
});
