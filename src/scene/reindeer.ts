// 루돌프(순록, 인트로·0장·5·6장): Quaternius Stag(CC0, Ultimate Animated Animal Pack). 뿔은 머리 뼈에 붙어 있다.
// 모델의 까만 코가 검정에서 붉게 숨 쉬듯 빛난다(눈보라·밤에도 어디 있는지 보인다).
// 썰매와는 끈 대신 목의 금빛 고리에서 등 위로 가볍게 떠 넘어가는 빛 줄기(반짝이가 흐른다)로 잇는다.
// 엉덩이·몸 옆에 끈을 매지 않는다.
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
  /** 마법 목걸이(금빛 고리) 보이기 */
  magicRing(on: boolean): void;
  /** 고삐가 닿는 목 앞쪽(세계 좌표) */
  collarWorld(out: THREE.Vector3): THREE.Vector3;
}

/**
 * 마법 빛 마구(인트로): 두 마리 목의 금빛 고리를 늘어진 빛 멍에로 잇고, 두 마리 바깥 어깨에서 썰매 앞코 양쪽까지
 * 빛 끈 두 줄이 몸 옆을 따라 살짝 처져 이어진다. 금빛 가는 심 + 부드러운 겉빛 + 끈을 따라 흐르는 반짝이.
 */
export function createMagicHarness(scene: THREE.Object3D): { set(path: THREE.Vector3[][], t: number): void; hide(): void } {
  const add = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const coreMat = add('#fff1bd', 0.95);
  const softMat = add('#ffc94a', 0.28);
  const g = new THREE.Group();
  g.visible = false;
  scene.add(g);
  const SPARK = 8;
  const strands = Array.from({ length: 3 }, () => {
    const core = new THREE.Mesh(new THREE.BufferGeometry(), coreMat);
    const soft = new THREE.Mesh(new THREE.BufferGeometry(), softMat);
    const sparks = Array.from({ length: SPARK }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe48a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      g.add(sp);
      return sp;
    });
    g.add(core, soft);
    return { core, soft, sparks };
  });
  g.traverse((o) => (o.frustumCulled = false));
  const p = new THREE.Vector3();
  return {
    set(paths, t) {
      g.visible = true;
      softMat.opacity = 0.22 + 0.1 * Math.sin(t * 5.3);
      strands.forEach((st, i) => {
        const pts = paths[i];
        const on = !!pts && pts.length >= 2;
        st.core.visible = st.soft.visible = on;
        st.sparks.forEach((sp) => (sp.visible = on));
        if (!on) return;
        const curve = new THREE.CatmullRomCurve3(pts!);
        st.core.geometry.dispose();
        st.soft.geometry.dispose();
        st.core.geometry = new THREE.TubeGeometry(curve, 20, 0.014, 5);
        st.soft.geometry = new THREE.TubeGeometry(curve, 20, 0.055, 8);
        // 반짝이: 끈을 따라 흐른다(멍에는 가운데서 양쪽으로)
        st.sparks.forEach((sp, k) => {
          let u = (((t * 0.8 + k / SPARK + i * 0.31) % 1) + 1) % 1;
          if (i === 2) u = k % 2 ? 0.5 + 0.5 * u : 0.5 - 0.5 * u;
          curve.getPointAt(u, p);
          sp.position.copy(p);
          const f = i === 2 ? 1 - Math.abs(u - 0.5) * 1.6 : Math.sin(u * Math.PI);
          sp.scale.setScalar(0.08 + 0.12 * Math.max(0, f));
          (sp.material as THREE.SpriteMaterial).opacity = 0.9 * Math.max(0, f);
        });
      });
    },
    hide() {
      g.visible = false;
    },
  };
}

/**
 * 목 → 썰매 빛 끈 한 줄: 목걸이에서 살짝 바깥·위로 떠올라 등보다 높이 둥글게 넘어가 썰매 앞코에 내려앉는다.
 * 몸 옆이나 엉덩이를 지나지 않게 끈 가운데가 몸 위로 뜬다. side: 바깥쪽(수평 단위 벡터, 길이로 벌어짐 조절)
 */
function lightTether(c: THREE.Vector3, e: THREE.Vector3, side: THREE.Vector3): THREE.Vector3[] {
  const lift = Math.max(0, c.y - e.y) * 0.5 + 0.8;
  const at = (u: number, up: number, out: number) => c.clone().lerp(e, u).addScaledVector(side, out).add(new THREE.Vector3(0, up, 0));
  // 목에서 먼저 위로 솟고(등에 가리지 않게), 등 높이 위로 둥글게 넘어가 썰매로 내려간다
  return [c, at(0.04, 0.45, 0.2), at(0.3, lift, 0.3), at(0.65, lift * 0.75, 0.2), at(0.9, 0.2, 0.05), e];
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

/** 머리 꼭대기 약 2.85 m, 뿔 끝 약 3.8 m: 썰매(×1.8)를 끌기에 어울리는 크기(산타보다 크다) */
const SCALE = 0.68;
/** Walk 동작 1배일 때 땅을 딛는 발굽이 뒤로 가는 빠르기(m/s, 이 크기에서 잰 값): 몸이 이 빠르기로 가야 발이 안 미끄러진다 */
const WALK_MPS = 1.0;

export function createReindeer(models: Models): ReindeerView {
  const root = new THREE.Group();
  const model = models.clone('reindeer');
  const collar = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 20), new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.6 }));
  band.rotation.x = Math.PI / 2;
  collar.add(band);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: '#e2b83a', metalness: 0.7, roughness: 0.3 }));
  bell.position.set(0, 0, 0.36); // 빛의 띠 앞쪽(빛 끈이 나오는 자리)
  collar.add(bell);
  collar.visible = false;
  // 빛의 띠(목걸이): 썰매와 잇는 빛 끈이 여기서 나온다. 밝은 금빛 심 + 넓게 번지는 겉빛 + 띠를 따라 도는 반짝이
  const RING_R = 0.36;
  const glowRing = new THREE.Group();
  const additive = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const ringCore = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.028, 8, 40), additive('#fff1bd', 0.95));
  const ringSoft = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.085, 10, 40), additive('#ffc94a', 0.3));
  const ringSparks = Array.from({ length: 6 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe48a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glowRing.add(sp);
    return sp;
  });
  ringCore.rotation.x = ringSoft.rotation.x = Math.PI / 2;
  glowRing.add(ringCore, ringSoft);
  glowRing.traverse((o) => (o.frustumCulled = false));
  glowRing.visible = false;
  let ringT = Math.random() * 10;
  const ringTick = (dt: number) => {
    if (!glowRing.visible) return;
    ringT += dt;
    (ringSoft.material as THREE.MeshBasicMaterial).opacity = 0.24 + 0.12 * Math.sin(ringT * 4.1);
    ringSparks.forEach((sp, k) => {
      const a = ringT * 1.6 + (k / ringSparks.length) * Math.PI * 2;
      sp.position.set(Math.cos(a) * RING_R, 0.02 * Math.sin(a * 3), Math.sin(a) * RING_R);
      const f = 0.5 + 0.5 * Math.sin(ringT * 5 + k * 1.7);
      sp.scale.setScalar(0.07 + 0.08 * f);
      (sp.material as THREE.SpriteMaterial).opacity = 0.5 + 0.45 * f;
    });
  };
  const rig = new THREE.Group();
  rig.add(collar, glowRing);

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
      update: (dt) => ringTick(dt),
      harness: (on) => void (collar.visible = on),
      magicRing: (on) => void (glowRing.visible = on),
      collarWorld: (out) => bell.getWorldPosition(out),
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
  // 목 띠: 목 가운데 뼈(Neck2, 아래쪽 Neck1은 가슴에 묻힌다)에 붙인다(뼈는 자기 y축을 따라 뻗는다). 뼈 크기와 상관없이 세계 크기가 같도록 나눈다
  const neck = (model.getObjectByName('Neck2') ?? model.getObjectByName('Neck1')) as THREE.Bone | undefined;
  if (neck) {
    neck.add(rig);
    model.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    neck.getWorldScale(ws);
    rig.scale.setScalar(1 / Math.max(1e-6, ws.x));
  } else {
    rig.position.set(0, 1.3, 0.55);
    root.add(rig);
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
  let pulse = Math.random() * 3;
  // 모델의 까만 코 그 자체를 빛나게 한다: 코끝 둘레 삼각형만 따로 떼어 「검은 바탕 + 붉은 빛(emissive)」 재질을 준다.
  // 빛은 검정에서 붉게 천천히 숨 쉬듯 밝아졌다 어두워지고, 코끝 앞에 둥근 붉은 빛 번짐이 함께 커졌다 작아진다
  let noseMat: THREE.MeshStandardMaterial | null = null;
  let noseGlow: THREE.Sprite | null = null;
  if (head && dark && tipPt) {
    const sm = dark as THREE.SkinnedMesh;
    const tp = tipPt as THREE.Vector3;
    sm.geometry = sm.geometry.clone(); // 두 마리가 모델 꼭짓점을 함께 쓰므로 이 루돌프 것만 나눈다
    const geo = sm.geometry;
    const pos = geo.attributes.position!;
    const inTip: boolean[] = [];
    const tip = new THREE.Box3();
    for (let i = 0; i < pos.count; i++) {
      const v = sm.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(sm.matrixWorld).applyMatrix4(toRoot);
      inTip[i] = v.distanceTo(tp) < 0.16;
      if (inTip[i]) tip.expandByPoint(v);
    }
    // 삼각형 순서를 「코 아닌 것 → 코」로 다시 늘어놓고 재질 두 칸으로 나눈다
    const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: pos.count }, (_, i) => i);
    const rest: number[] = [], noseTri: number[] = [];
    for (let i = 0; i < idx.length; i += 3) {
      const tri = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
      (tri.every((k) => inTip[k]) ? noseTri : rest).push(...tri);
    }
    if (noseTri.length) {
      geo.setIndex([...rest, ...noseTri]);
      geo.clearGroups();
      geo.addGroup(0, rest.length, 0);
      geo.addGroup(rest.length, noseTri.length, 1);
      noseMat = new THREE.MeshStandardMaterial({ color: '#0a0303', emissive: '#ff1a0a', emissiveIntensity: 0.3, roughness: 0.3, metalness: 0 });
      sm.material = [sm.material as THREE.Material, noseMat];
    }
    // 코끝 앞 빛 번짐(머리 뼈에 붙어 따라간다)
    const size = tip.getSize(new THREE.Vector3());
    const r = THREE.MathUtils.clamp(Math.max(size.x, size.y) * 0.5, 0.04, 0.08);
    noseGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff3018', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    noseGlow.userData.r = r;
    head.add(noseGlow);
    head.updateMatrixWorld(true);
    const c = tip.getCenter(new THREE.Vector3());
    c.z = tp.z + r * 0.2;
    noseGlow.position.copy(head.worldToLocal(c.applyMatrix4(root.matrixWorld)));
    const ws = new THREE.Vector3();
    head.getWorldScale(ws);
    noseGlow.userData.k = 1 / Math.max(1e-6, ws.x);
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
      ringTick(dt);
      // 코빛이 천천히 숨 쉬듯
      pulse += dt;
      // 검정 → 붉은 빛: 천천히 밝아졌다(조금 머문다) 어두워진다
      const w = 0.5 + 0.5 * Math.sin(pulse * 2.2);
      const k = w * w * (3 - 2 * w);
      if (noseMat) noseMat.emissiveIntensity = 0.03 + 2.4 * k;
      if (noseGlow) {
        (noseGlow.material as THREE.SpriteMaterial).opacity = 0.75 * k;
        noseGlow.scale.setScalar(noseGlow.userData.r * (4 + 5 * k) * noseGlow.userData.k);
      }
    },
    harness: (on) => void (collar.visible = on),
    magicRing: (on) => void (glowRing.visible = on),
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
  walk(id: HerdId, to: { x: number; z: number }, frame: number, o?: { speed?: number; facing?: number; face?: { x: number; z: number }; idle?: string; snap?: number; anim?: number }): boolean;
  /** 고삐: 매였으면 목 띠 + 썰매 앞코(nose)까지 줄 */
  tie(id: HerdId, on: boolean, nose?: THREE.Vector3): void;
  /** 인트로 마법 빛 마구: 두 마리를 금빛 멍에로 엮고 썰매 앞코 양쪽(ends)까지 빛 끈. ends 없으면 끈다 */
  magic(ends?: Record<HerdId, THREE.Vector3>): void;
  update(frame: number): void;
}

export function createHerd(models: Models, scene: THREE.Object3D, at: Record<HerdId, { x: number; z: number; facing: number }>): Herd {
  const ids: HerdId[] = ['a', 'b'];
  const views = { a: createReindeer(models), b: createReindeer(models) };
  const shown = { a: { x: at.a.x, z: at.a.z, yaw: at.a.facing }, b: { x: at.b.x, z: at.b.z, yaw: at.b.facing } };
  const moveT = { a: 0, b: 0 };
  const heading = { a: at.a.facing, b: at.b.facing };
  const harness = createMagicHarness(scene);
  const tieGlow = { a: createMagicHarness(scene), b: createMagicHarness(scene) };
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
      // 조금씩 끊겨 오는 목표를 따라갈 때 걷기·서기가 번갈아 깜박이지 않게: 한 번 걸으면 잠깐은 걷는 것으로 본다
      const stepping = d > 0.05 && d <= (o.snap ?? 8);
      if (stepping) moveT[id] = 0.35;
      else moveT[id] = Math.max(0, moveT[id] - frame);
      const moving = moveT[id] > 0;
      if (stepping) heading[id] = Math.atan2(dx, dz);
      const want = moving ? heading[id] : o.face ? Math.atan2(o.face.x - s.x, o.face.z - s.z) : (o.facing ?? s.yaw);
      const dy = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
      s.yaw += dy * Math.min(1, frame * (moving ? 2.2 : 3));
      apply(id);
      // 걷기 빠르기에 맞춰 다리를 놀린다(발굽이 미끄러지면 끌려가는 것처럼 보인다): Walk 1배 = 약 1.0 m/s
      const gallop = speed > 2.4 && d > 1.2;
      if (moving) views[id].play(gallop ? 'Gallop' : 'Walk', { speed: o.anim ?? (gallop ? 0.9 : Math.min(1.6, Math.max(0.5, speed / WALK_MPS))) });
      else views[id].play(o.idle ?? 'Idle');
      return moving;
    },
    tie(id, on, nose) {
      const v = views[id];
      v.harness(false); // 빨간 목 띠 대신 빛의 띠
      v.magicRing(on);
      if (!on || !nose) {
        tieGlow[id].hide();
        return;
      }
      const c = v.collarWorld(tmp).clone();
      const side = new THREE.Vector3(id === 'a' ? -1 : 1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), shown[id].yaw);
      tieGlow[id].set([lightTether(c, nose, side)], clock);
    },
    magic(ends) {
      for (const id of ids) views[id].magicRing(!!ends);
      if (!ends) {
        harness.hide();
        return;
      }
      const ca = views.a.collarWorld(new THREE.Vector3());
      const cb = views.b.collarWorld(new THREE.Vector3());
      const across = cb.clone().sub(ca);
      const mid = ca.clone().add(cb).multiplyScalar(0.5);
      // 멍에: 두 목걸이 사이로 살짝 처진 빛
      const yoke = [ca, mid.clone().add(new THREE.Vector3(0, -0.14, 0)), cb];
      // 끈: 목걸이에서 등 위로 가볍게 떠올라 썰매 앞코로 내려앉는 빛 한 줄(몸·엉덩이에 닿지 않는다)
      const out = across.clone().setY(0).normalize();
      const trace = (id: HerdId, c: THREE.Vector3, side: number) => lightTether(c, ends[id], out.clone().multiplyScalar(side));
      harness.set([trace('a', ca, -1), trace('b', cb, 1), yoke], clock);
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
