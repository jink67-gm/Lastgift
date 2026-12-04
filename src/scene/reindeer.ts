// 루돌프(순록, 인트로·0장·5·6장): Quaternius Stag(CC0, Ultimate Animated Animal Pack). 뿔은 머리 뼈에 붙어 있다.
// 코끝에 빨갛게 빛나는 코를 단다(눈보라·밤에도 어디 있는지 보인다).
// 고삐를 매면(5·6장) 목에 빨간 띠와 금방울을 두르고, 썰매 앞코까지 빨간 고삐 두 줄을 그린다.
// 인트로에서는 끈 대신 금빛 마법 빛 줄기(반짝이가 흐른다)로 썰매와 잇는다.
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

/** 고삐 줄(빨간 가는 원기둥) n개: set(i, 목, 썰매)로 잇고, hide로 숨긴다 */
export function createReins(scene: THREE.Object3D, n: number): { set(i: number, a: THREE.Vector3, b: THREE.Vector3): void; hide(): void; meshes: THREE.Mesh[] } {
  const mat = new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.6 });
  const up = new THREE.Vector3(0, 1, 0);
  const d = new THREE.Vector3();
  const meshes = Array.from({ length: n }, () => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), mat);
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  return {
    meshes,
    set(i, a, b) {
      const m = meshes[i]!;
      m.visible = true;
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.scale.set(1, a.distanceTo(b), 1);
      m.quaternion.setFromUnitVectors(up, d.copy(b).sub(a).normalize());
    },
    hide() {
      for (const m of meshes) m.visible = false;
    },
  };
}

/**
 * 마법 빛 줄기 n개(인트로: 루돌프와 썰매를 잇는다). 금빛 가는 심 + 부드러운 겉빛 + 줄기를 따라 흐르는 반짝이.
 * set(i, 목, 썰매, 시각)으로 잇고, hide로 숨긴다
 */
export function createBeams(scene: THREE.Object3D, n: number): { set(i: number, a: THREE.Vector3, b: THREE.Vector3, t: number): void; hide(i?: number): void } {
  const up = new THREE.Vector3(0, 1, 0);
  const d = new THREE.Vector3();
  const add = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const SPARK = 7;
  const beams = Array.from({ length: n }, () => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1, true), add('#fff3c4', 0.95));
    const soft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 10, 1, true), add('#ffc94a', 0.3));
    const line = new THREE.Group();
    line.add(core, soft);
    const sparks = Array.from({ length: SPARK }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe48a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      g.add(sp);
      return sp;
    });
    g.add(line);
    g.visible = false;
    g.traverse((o) => (o.frustumCulled = false));
    scene.add(g);
    return { g, line, soft, sparks };
  });
  const p = new THREE.Vector3();
  return {
    set(i, a, b, t) {
      const bm = beams[i]!;
      bm.g.visible = true;
      const len = a.distanceTo(b);
      bm.line.position.copy(a).add(b).multiplyScalar(0.5);
      bm.line.scale.set(1 + 0.25 * Math.sin(t * 9 + i), len, 1 + 0.25 * Math.sin(t * 9 + i));
      bm.line.quaternion.setFromUnitVectors(up, d.copy(b).sub(a).normalize());
      (bm.soft.material as THREE.MeshBasicMaterial).opacity = 0.24 + 0.12 * Math.sin(t * 5.3 + i * 2);
      // 반짝이: 썰매 → 루돌프 쪽으로 흘러간다
      bm.sparks.forEach((sp, k) => {
        const u = (t * 0.9 + k / SPARK + i * 0.37) % 1;
        p.copy(b).lerp(a, u);
        p.y += Math.sin((u + k) * 9) * 0.03;
        sp.position.copy(p);
        const f = Math.sin(u * Math.PI);
        sp.scale.setScalar(0.1 + 0.14 * f);
        (sp.material as THREE.SpriteMaterial).opacity = 0.9 * f;
      });
    },
    hide(i) {
      beams.forEach((bm, k) => {
        if (i === undefined || i === k) bm.g.visible = false;
      });
    },
  };
}

/** 코 둘레 은은한 빛(가운데가 밝고 가장자리로 사라지는 둥근 무늬) */
let glowTex: THREE.Texture | null = null;
function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  r.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** 빛나는 빨간 코: 반들반들한 빨간 공(가운데 하얀 반짝임) + 둥근 빛 번짐. 반지름 r(m) */
function redNose(r = 0.075): THREE.Group & { userData: { glow: THREE.Sprite; ball: THREE.Mesh } } {
  const g = new THREE.Group() as THREE.Group & { userData: { glow: THREE.Sprite; ball: THREE.Mesh } };
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(r, 20, 14),
    new THREE.MeshStandardMaterial({ color: '#ff2414', emissive: '#ff1a0a', emissiveIntensity: 1.3, roughness: 0.18, metalness: 0 }),
  );
  // 반짝임: 위 앞쪽에 작은 흰 점
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe6e0', transparent: true, opacity: 0.85 }));
  shine.position.set(r * 0.25, r * 0.55, r * 0.62);
  ball.add(shine);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff3a24', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.scale.setScalar(r * 7);
  g.add(ball, glow);
  g.name = 'rudolphNose';
  g.userData = { glow, ball };
  return g;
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
    const nose = redNose();
    nose.position.set(0, 1.75, 0.95);
    root.add(nose);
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
  // 빨간 코: 모델의 까만 코끝(발굽과 같은 재질 조각)을 쉬는 자세에서 찾는다 = 몸에서 가장 앞쪽 꼭짓점과 그 둘레.
  // 그 크기보다 조금 크게 둥근 빨간 코를 머리 뼈에 붙여 덮는다
  const head = model.getObjectByName('Head') as THREE.Bone | undefined;
  model.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.SkinnedMesh).skeleton.pose());
  model.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  let dark: THREE.SkinnedMesh | null = null;
  let tipPt: THREE.Vector3 | null = null;
  model.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh || /horn/i.test(sm.name) || /horn/i.test(sm.parent?.name ?? '')) return;
    const pos = sm.geometry.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const v = sm.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(sm.matrixWorld).applyMatrix4(toRoot);
      if (!tipPt || v.z > tipPt.z) {
        tipPt = v;
        dark = sm;
      }
    }
  });
  let nose: ReturnType<typeof redNose> | null = null;
  let pulse = Math.random() * 3;
  if (head && dark && tipPt) {
    const sm = dark as THREE.SkinnedMesh;
    const tp = tipPt as THREE.Vector3;
    const pos = sm.geometry.attributes.position!;
    const tip = new THREE.Box3();
    for (let i = 0; i < pos.count; i++) {
      const v = sm.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(sm.matrixWorld).applyMatrix4(toRoot);
      if (v.distanceTo(tp) < 0.16) tip.expandByPoint(v);
    }
    const size = tip.getSize(new THREE.Vector3());
    const bz = tp.z;
    const r = THREE.MathUtils.clamp(Math.max(size.x, size.y) * 0.52, 0.045, 0.08);
    const c = tip.getCenter(new THREE.Vector3());
    c.z = bz - r * 0.6; // 코끝보다 조금 앞으로 나와 동그랗게
    nose = redNose(r);
    head.add(nose);
    head.updateMatrixWorld(true);
    nose.position.copy(head.worldToLocal(c.applyMatrix4(root.matrixWorld)));
    const ws = new THREE.Vector3();
    head.getWorldScale(ws);
    nose.scale.setScalar(1 / Math.max(1e-6, ws.x));
    play('Idle');
    mixer.update(0.01);
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: '#1b2433', transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.7, 1.6, 1);
  shadow.position.y = 0.01;
  root.add(shadow);
  return {
    root,
    play,
    update: (dt) => {
      mixer.update(dt);
      // 코빛이 천천히 숨 쉬듯
      pulse += dt;
      const n = nose;
      if (n) {
        const k = 0.5 + 0.5 * Math.sin(pulse * 2.6);
        (n.userData.glow.material as THREE.SpriteMaterial).opacity = 0.4 + 0.3 * k;
        (n.userData.ball.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + 0.6 * k;
      }
    },
    harness: (on) => void (collar.visible = on),
    collarWorld: (out) => {
      root.updateMatrixWorld(true);
      return bell.getWorldPosition(out);
    },
  };
}

export type HerdId = 'a' | 'b';
/** 루돌프 두 마리를 함께 다루는 도우미(5장·0장·인트로가 같이 쓴다): 걸어가기·동작 고르기·고삐 */
export interface Herd {
  views: Record<HerdId, ReindeerView>;
  /** 보이는 자리(판정 자리를 걸어서 따라간다) */
  shown: Record<HerdId, { x: number; z: number; yaw: number }>;
  /** 바로 그 자리에 놓는다 */
  place(id: HerdId, x: number, z: number, yaw: number): void;
  /**
   * to까지 걸어간다(먼 곳은 snap 거리 넘으면 바로). 멈춰 있으면 face 쪽(점) 또는 facing(각)을 본다.
   * idle: 멈춰 있을 때 동작(없으면 Idle). 반환: 걷는 중인가
   */
  walk(id: HerdId, to: { x: number; z: number }, frame: number, o?: { speed?: number; facing?: number; face?: { x: number; z: number }; idle?: string; snap?: number }): boolean;
  /** 고삐: 매였으면 목 띠 + 썰매 앞코(nose)까지 줄. magic이면 끈 대신 마법 빛 줄기(인트로, 목 띠 없음) */
  tie(id: HerdId, on: boolean, nose?: THREE.Vector3, magic?: boolean): void;
  update(frame: number): void;
}

export function createHerd(models: Models, scene: THREE.Object3D, at: Record<HerdId, { x: number; z: number; facing: number }>): Herd {
  const ids: HerdId[] = ['a', 'b'];
  const views = { a: createReindeer(models), b: createReindeer(models) };
  const shown = { a: { x: at.a.x, z: at.a.z, yaw: at.a.facing }, b: { x: at.b.x, z: at.b.z, yaw: at.b.facing } };
  const reins = createReins(scene, 2);
  const beams = createBeams(scene, 2);
  let clock = 0;
  const tmp = new THREE.Vector3();
  for (const id of ids) scene.add(views[id].root);
  const apply = (id: HerdId) => {
    const v = views[id], s = shown[id];
    v.root.position.set(s.x, 0, s.z);
    v.root.rotation.set(0, s.yaw, 0);
  };
  ids.forEach(apply);
  return {
    views,
    shown,
    place(id, x, z, yaw) {
      shown[id].x = x;
      shown[id].z = z;
      shown[id].yaw = yaw;
      apply(id);
    },
    walk(id, to, frame, o = {}) {
      const s = shown[id];
      const dx = to.x - s.x, dz = to.z - s.z;
      const d = Math.hypot(dx, dz);
      const speed = o.speed ?? 1.3;
      if (d > (o.snap ?? 8)) {
        s.x = to.x;
        s.z = to.z;
      } else if (d > 0.02) {
        const k = Math.min(d, frame * speed);
        s.x += (dx / d) * k;
        s.z += (dz / d) * k;
      }
      const moving = d > 0.05 && d <= (o.snap ?? 8);
      const want = moving ? Math.atan2(dx, dz) : o.face ? Math.atan2(o.face.x - s.x, o.face.z - s.z) : (o.facing ?? s.yaw);
      const dy = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
      s.yaw += dy * Math.min(1, frame * 3);
      apply(id);
      if (moving) views[id].play(speed > 2.4 && d > 1.2 ? 'Gallop' : 'Walk', { speed: 0.9 });
      else views[id].play(o.idle ?? 'Idle');
      return moving;
    },
    tie(id, on, nose, magic) {
      const v = views[id];
      v.harness(on && !magic);
      const i = id === 'a' ? 0 : 1;
      if (!on || !nose || magic) reins.meshes[i]!.visible = false;
      if (!on || !nose || !magic) beams.hide(i);
      if (!on || !nose) return;
      v.collarWorld(tmp);
      if (magic) beams.set(i, tmp, nose, clock);
      else reins.set(i, tmp, nose);
    },
    update(frame) {
      clock += frame;
      for (const id of ids) views[id].update(frame);
    },
  };
}

/** 풀 뜯기와 둘러보기를 번갈아(5초마다, 마리마다 박자가 다르다) */
export function grazeClip(t: number, id: HerdId): string {
  const k = Math.floor((t + (id === 'a' ? 2 : 4.5)) / 5) % 3;
  return k === 1 ? 'Idle' : 'Eating';
}
