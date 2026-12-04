// 순록(5·6장): Quaternius Stag(CC0, Ultimate Animated Animal Pack). 뿔은 머리 뼈에 붙어 있다.
// 고삐를 매면 목에 빨간 띠와 금방울을 두르고, 썰매 앞코까지 빨간 고삐 두 줄을 그린다.
// 모델을 못 불러오면 갈색 몸통 + 나뭇가지 뿔 기본 도형으로 대신 그린다(판정과 무관).
import * as THREE from 'three';
import type { Models } from './models';

export interface ReindeerView {
  root: THREE.Group;
  /** 동작 이름(Idle·Idle_2·Eating·Walk·Gallop …). 없으면 false */
  play(name: string, o?: { speed?: number; fade?: number }): boolean;
  update(dt: number): void;
  /** 고삐 띠(목)·방울 보이기 */
  harness(on: boolean): void;
  /** 고삐가 닿는 목 앞쪽(세계 좌표) */
  collarWorld(out: THREE.Vector3): THREE.Vector3;
}

/** 머리 꼭대기 약 2.1 m, 뿔 끝 약 2.8 m(요정 1.32의 두 배쯤, 산타와 비슷하다) */
const SCALE = 0.5;

export function createReindeer(models: Models): ReindeerView {
  const root = new THREE.Group();
  const model = models.clone('reindeer');
  const collar = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 20), new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.6 }));
  band.rotation.x = Math.PI / 2;
  collar.add(band);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: '#e2b83a', metalness: 0.7, roughness: 0.3 }));
  bell.position.set(0, 0, 0.24);
  collar.add(bell);
  collar.visible = false;

  if (!model) {
    const brown = new THREE.MeshStandardMaterial({ color: '#7a5634', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.8, 6, 12), brown);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.95;
    root.add(body);
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 6, 10), new THREE.MeshStandardMaterial({ color: '#cbbba2', roughness: 0.9 }));
    neck.position.set(0, 1.35, 0.55);
    neck.rotation.x = 0.6;
    root.add(neck);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.8, 6), brown);
        leg.position.set(sx * 0.16, 0.4, sz * 0.45);
        root.add(leg);
      }
      const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 5), new THREE.MeshStandardMaterial({ color: '#3a2a1c' }));
      antler.position.set(sx * 0.15, 1.95, 0.7);
      antler.rotation.z = -sx * 0.5;
      root.add(antler);
    }
    collar.position.set(0, 1.3, 0.55);
    root.add(collar);
    return {
      root,
      play: () => false,
      update() {},
      harness: (on) => void (collar.visible = on),
      collarWorld: (out) => collar.getWorldPosition(out),
    };
  }

  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const fix = (mat: THREE.Material) => {
      const c = (mat as THREE.MeshStandardMaterial).clone();
      c.metalness = 0;
      c.roughness = 0.9;
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(fix) : fix(m.material);
    m.castShadow = true;
  });
  model.scale.multiplyScalar(SCALE);
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const clips = new Map(models.animations('reindeer').map((c) => [c.name.replace(/^.*\|/, ''), c] as const));
  let cur: THREE.AnimationAction | null = null;
  const play = (name: string, o: { speed?: number; fade?: number } = {}) => {
    const c = clips.get(name);
    if (!c) return false;
    const a = mixer.clipAction(c);
    a.timeScale = o.speed ?? 1;
    if (a === cur) return true;
    a.reset().play();
    if (cur) cur.crossFadeTo(a, o.fade ?? 0.35, false);
    cur = a;
    return true;
  };
  play('Idle');
  mixer.update(0.3);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  // 목 띠: 목 아래쪽 뼈에 붙인다(뼈는 자기 y축을 따라 뻗는다). 뼈 크기와 상관없이 세계 크기가 같도록 나눈다
  const neck = (model.getObjectByName('Neck1') ?? model.getObjectByName('Neck2')) as THREE.Bone | undefined;
  if (neck) {
    neck.add(collar);
    model.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    neck.getWorldScale(ws);
    collar.scale.setScalar(1 / Math.max(1e-6, ws.x));
  } else {
    collar.position.set(0, 1.3, 0.55);
    root.add(collar);
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: '#1b2433', transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.7, 1.6, 1);
  shadow.position.y = 0.01;
  root.add(shadow);
  return {
    root,
    play,
    update: (dt) => mixer.update(dt),
    harness: (on) => void (collar.visible = on),
    collarWorld: (out) => {
      root.updateMatrixWorld(true);
      return bell.getWorldPosition(out);
    },
  };
}
