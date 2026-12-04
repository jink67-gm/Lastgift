// 개발용: 인물 모델 돌려 보기(?cinema=turntable) — 정면·옆·뒤·앉아서 그리기를 한 화면에(참조 그림과 견주기)
import * as THREE from 'three';
import type { Models } from '../scene/models';
import { createYuna, type YunaClip } from '../scene/yuna';
import { createPerson, STAND, type PersonPose } from '../scene/people';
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
  // ?who=jiwoo: 지우 장갑 확인(정면·옆·손 흔들기·걷기, 손 가까이)
  if (new URLSearchParams(location.search).get('who') === 'jiwoo') {
    const poses: [PersonPose, number][] = [[STAND, 0], [STAND, Math.PI / 2], [STAND, -Math.PI / 2], [{ ...STAND, armR: 'wave' }, 0], [{ ...STAND, walk: 1 }, 0.4]];
    const ps = poses.map(([p, rot], i) => {
      const v = createPerson(models, 'jiwoo');
      v.root.position.x = (i - 2) * 1.9;
      v.root.rotation.y = rot;
      scene.add(v.root);
      return { v, p };
    });
    const cam = new THREE.PerspectiveCamera(30, 1.5, 0.1, 100);
    const zoom = new URLSearchParams(location.search).has('hands');
    cam.position.set(0, zoom ? 1.5 : 2.2, zoom ? 9 : 16);
    cam.lookAt(0, zoom ? 1.3 : 1.6, 0);
    const T = Number(new URLSearchParams(location.search).get('t') ?? 1.2);
    for (let i = 0; i <= Math.round(T * 30); i++) for (const { v, p } of ps) v.pose({ ...p, walk: p.walk ? i / 30 : 0 }, i / 30);
    renderer.render(scene, cam);
    (window as unknown as Record<string, unknown>).__cinemaReady = true;
    return;
  }
  // ?who=minjae: 민재 동작 아홉 가지(자세 → 동작)
  if (new URLSearchParams(location.search).get('who') === 'minjae') {
    const poses: PersonPose[] = [
      STAND, { ...STAND, walk: 1 }, { ...STAND, armR: 'wave' }, { ...STAND, look: 0.5 }, { ...STAND, crouch: 1 },
      { ...STAND, crouch: 1, armR: 'reach' }, { ...STAND, armR: 'beckon' }, { ...STAND, armR: 'reach' }, { ...STAND, crouch: 0.75, armL: 'hug', armR: 'wave' },
    ];
    const side = new URLSearchParams(location.search).has('side');
    // 뒤에 아빠·엄마 동작(아빠: 서기·걷기·쪼그리기·쓰다듬기, 엄마: 서기·걷기·쪼그리기·들기·건네기·담요 펴기·손 흔들기)
    const parents: [('dad' | 'mom'), PersonPose][] = [
      ['dad', STAND], ['dad', { ...STAND, walk: 1 }], ['dad', { ...STAND, crouch: 1 }], ['dad', { ...STAND, crouch: 1, armR: 'pet' }],
      ['mom', STAND], ['mom', { ...STAND, walk: 1 }], ['mom', { ...STAND, crouch: 1 }], ['mom', { ...STAND, armL: 'hold', armR: 'hold' }],
      ['mom', { ...STAND, armR: 'reach' }], ['mom', { ...STAND, crouch: 1, armL: 'reach' }], ['mom', { ...STAND, armL: 'wave' }],
    ];
    const back = parents.map(([role, p], i) => {
      const v = createPerson(models, role);
      v.root.position.set((i - 5) * 1.55, 0, -5);
      v.root.rotation.y = side ? Math.PI / 2 : 0;
      scene.add(v.root);
      return { v, p };
    });
    const ps = poses.map((p, i) => {
      const v = createPerson(models, 'minjae');
      v.root.position.x = (i - 4) * 1.7;
      v.root.rotation.y = side ? Math.PI / 2 : 0;
      scene.add(v.root);
      return { v, p };
    });
    const cam = new THREE.PerspectiveCamera(30, 1.5, 0.1, 100);
    cam.position.set(0, 3.2, 26);
    cam.lookAt(0, 1.6, -2.5);
    const T = Number(new URLSearchParams(location.search).get('t') ?? 1.2);
    for (let i = 0; i <= Math.round(T * 30); i++) for (const { v, p } of [...ps, ...back]) v.pose({ ...p, walk: p.walk ? i / 30 : 0 }, i / 30);
    renderer.render(scene, cam);
    (window as unknown as Record<string, unknown>).__cinemaReady = true;
    return;
  }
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
