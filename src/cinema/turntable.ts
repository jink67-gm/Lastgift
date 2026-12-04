// 개발용: 인물 모델 돌려 보기(?cinema=turntable) — 정면·옆·뒤·앉아서 그리기를 한 화면에(참조 그림과 견주기)
import * as THREE from 'three';
import type { Models } from '../scene/models';
import { createYuna, type YunaClip } from '../scene/yuna';
import { createPerson, STAND, type PersonPose } from '../scene/people';
import { toonify } from './kit';
import { mittenTune } from '../scene/mitten';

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
  // ?who=jiwoo: 지우 장갑을 민재 장갑과 견주기. &side=0~3(정면·왼옆·뒤·오른옆), &hand=L|R(그 손 가까이), &bare(장갑 없이)
  if (new URLSearchParams(location.search).get('who') === 'jiwoo') {
    const q = new URLSearchParams(location.search);
    const rot = (Number(q.get('side') ?? 0) * Math.PI) / 2;
    const pose: PersonPose = q.get('pose') === 'wave' ? { ...STAND, armR: 'wave' } : STAND;
    if (q.has('roll')) mittenTune.roll = Number(q.get('roll'));
    if (q.has('wave')) mittenTune.wave = Number(q.get('wave'));
    if (q.has('tuck')) mittenTune.tuck = Number(q.get('tuck'));
    const ps = (['jiwoo', 'minjae'] as const).map((role, i) => {
      const v = createPerson(models, role);
      v.root.position.x = (i - 0.5) * 2.4;
      v.root.rotation.y = rot;
      scene.add(v.root);
      if (q.has('bare')) v.root.traverse((o) => o.name.startsWith('mitten') && (o.visible = false));
      return v;
    });
    const T = Number(q.get('t') ?? 1.2);
    for (let i = 0; i <= Math.round(T * 30); i++) for (const v of ps) v.pose(pose, i / 30);
    const cam = new THREE.PerspectiveCamera(30, 1.5, 0.1, 100);
    const hs = q.get('hand') as 'L' | 'R' | null;
    if (hs) {
      // 두 사람의 같은 손을 나란히: 두 손 사이 가운데를 가까이서
      // &of=minjae면 민재 손, 아니면 지우 손을 가까이(&d=거리)
      const who = ps[q.get('of') === 'minjae' ? 1 : 0]!.root;
      who.updateMatrixWorld(true);
      const c = (who.getObjectByName(`Hand${hs}`) ?? who).getWorldPosition(new THREE.Vector3());
      const d = Number(q.get('d') ?? 1.6);
      cam.position.set(c.x, c.y + 0.15, c.z + d);
      cam.lookAt(c);
    } else {
      cam.position.set(0, 2.2, 11);
      cam.lookAt(0, 1.6, 0);
    }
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
