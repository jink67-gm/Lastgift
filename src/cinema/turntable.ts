// 개발용: 인물 모델 돌려 보기(?cinema=turntable) — 정면·옆·뒤·앉아서 그리기를 한 화면에(참조 그림과 견주기)
import * as THREE from 'three';
import type { Models } from '../scene/models';
import { createYuna, type YunaClip } from '../scene/yuna';
import { toonify } from './kit';

export function startTurntable(models: Models): void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1536, 1024, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.style.cssText = 'margin:0;background:#c9d4e2';
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c9d4e2');
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8f9a', 1.6));
  const sun = new THREE.DirectionalLight('#fff3e2', 2.2);
  sun.position.set(2, 5, 6);
  scene.add(sun);
  const views: [number, YunaClip, number][] = [[0, 'Idle', -4], [Math.PI / 2, 'Walk', -2.4], [0, 'Wave', -0.8], [Math.PI, 'WindowLook', 0.8], [0.35, 'DrawSeated', 2.4], [0, 'ShowSketch', 4]];
  const ys = views.map(([rot, clip, x]) => {
    const y = createYuna(models)!;
    y.root.rotation.y = rot;
    y.root.position.x = x;
    y.play(clip, { fade: 0, once: clip === 'ShowSketch' });
    scene.add(y.root);
    return y;
  });
  if (new URLSearchParams(location.search).has('toon')) toonify(scene);
  const cam = new THREE.PerspectiveCamera(30, 1.5, 0.1, 100);
  cam.position.set(0, 1.7, 15.5);
  cam.lookAt(0, 1.45, 0);
  for (let i = 0; i < 75; i++) for (const y of ys) y.update(1 / 30);
  // 스케치북 텍스처는 따로 불러오므로 잠깐 더 그린 뒤 준비 완료
  const t0 = performance.now();
  const loop = () => {
    renderer.render(scene, cam);
    if (performance.now() - t0 < 1500) requestAnimationFrame(loop);
    else (window as unknown as Record<string, unknown>).__cinemaReady = true;
  };
  loop();
}
