// 2장 수선집 장면(직접 제작 기본 도형): 뒤뜰 · 덧문 · 반입 통로 · 작업실 · 작업대와 빨간 코트.
// 판정은 src/core/sewing.ts가 한다. 여기서는 그 상태를 그리기만 한다.
import * as THREE from 'three';
import type { Models } from './models';
import { kenneyProp } from './kenney';
import { CH2, FENCE_Z } from '../data/chapter2';
import { alleyHouse, berm, ribbon, edgeFence, roundedBox, stoneWall } from './plazaDressing';
import { createVillageTree } from './villageTree';
import { townLamp } from './plaza';
import { warmPool } from './winterLight';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}

export interface Chapter2View {
  root: THREE.Group;
  /** 덧문 열림(0 닫힘 ~ 1 열림)을 부드럽게 따라간다 */
  update(
    dt: number,
    s: {
      reveal: 'hidden' | 'glimpse' | 'open'; delivered: boolean; timeSec: number; seeThrough: boolean; benchReady: boolean;
      /** 울타리문: 열림·나무 상자 자리, 화분 밑 열쇠를 찾았나, 자물쇠 열기 진행(-1 아직, 0~1 여는 중, 1 끝) */
      gateOpen: boolean; box: { x: number; z: number } | null; keyFound: boolean; unlock: number;
      /** 문 안쪽에서 자물쇠를 여는 동안 문짝을 반투명하게(뒤의 요정 손이 보이게) */
      gateFade: boolean;
      /** ㄱ자 통로 앞 헛간을 반투명하게(통로 안 팀원이 보이게) */
      shedFade: boolean;
    },
  ): void;
}

export function createChapter2(models: Models): Chapter2View {
  const root = new THREE.Group();

  const staticBoxes = new Map<THREE.Material, THREE.Mesh[]>();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent = root) => {
    const part = mesh(unitBox, m, x, y, z);
    part.scale.set(w, h, d);
    if (parent === root && !m.transparent) {
      const parts = staticBoxes.get(m) ?? [];
      parts.push(part);
      staticBoxes.set(m, parts);
    } else parent.add(part);
    return part;
  };
  const snow = mat('#ebf1fb');
  const timber = mat('#67463b');
  const iron = mat('#303d44');
  const plaster = mat('#bf9276');
  /** 헛간 재질: 통로를 지나는 동안 반투명 */
  const shedMats: THREE.MeshStandardMaterial[] = [];
  const fadeableShed = (color: string) => {
    const m = mat(color, { transparent: true });
    shedMats.push(m);
    return m;
  };

  const ground = mesh(new THREE.PlaneGeometry(140, 140), snow, 0, -0.012);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // The houses share a street frontage. Footpaths join each door to the plaza road.
  const laneCanvas = document.createElement('canvas');
  laneCanvas.width = 128; laneCanvas.height = 256;
  const paint = laneCanvas.getContext('2d')!;
  const packed = paint.createLinearGradient(0, 0, 128, 0);
  for (const [position, alpha] of [[0, 0], [0.1, 0.55], [0.24, 0.94], [0.76, 0.94], [0.9, 0.55], [1, 0]] as const) {
    packed.addColorStop(position, `rgba(153,170,188,${alpha})`);
  }
  paint.fillStyle = packed; paint.fillRect(0, 0, 128, 256);
  for (const x of [34, 92]) {
    paint.fillStyle = 'rgba(111,130,152,0.38)'; paint.fillRect(x, 0, 2, 256);
    paint.fillStyle = 'rgba(237,241,245,0.44)'; paint.fillRect(x + 2, 0, 1, 256);
  }
  const laneTexture = new THREE.CanvasTexture(laneCanvas);
  laneTexture.colorSpace = THREE.SRGBColorSpace;
  laneTexture.wrapT = THREE.RepeatWrapping;
  const laneSurface = mat('#ffffff', { map: laneTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const road = (width: number, ...points: [number, number][]) => {
    const surface = mesh(ribbon(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), width, 8, 0.006), laneSurface);
    root.add(surface);
  };
  road(5.1, [-31, 25], [-17, 25], [-7.4, 25.5], [1, 26], [8, 28], [13, 34]);
  road(3.3, [-7.4, 25.5], [-7.1, 18], [-7.2, 10], [-7.5, 2], [-12, -8]);
  for (const z of [4, 13, 21.5]) {
    root.add(alleyHouse(models, { x: -11.8, z, rotY: Math.PI / 2, scale: 0.94 }));
    road(1.7, [-9.1, z], [-8.2, z], [-7.2, z + 0.2]);
    root.add(edgeFence(models, { x: -8.5, z: z - 3.7 }, { x: -8.5, z: z - 1 }, 0.55));
  }
  road(2.2, [8, 28], [9, 20], [12, 14], [14, 5], [18, -2]);
  // Tree clusters follow the outside bank of the forest road.
  for (let i = 0; i < 24; i++) {
    const z = -13 + (i % 12) * 3.65 + Math.sin(i * 2);
    const x = 13.8 + (27 - z) * 0.21 + Math.floor(i / 12) * 4.1 + Math.sin(i * 1.7);
    const tree = kenneyProp(models, i % 3 ? 'treeSnowA' : 'treeSnowB', 2.0 + 0.85 * (1 + Math.sin(i * 5)));
    if (tree) { tree.position.set(x, 0, z); root.add(tree); }
  }
  // 뒷골목에서 울타리문까지 다진 눈길
  road(2.6, [0.3, 27.5], [0.3, 22], [0, FENCE_Z + 0.6]);
  for (const x of [-6.65, 6.65]) {
    const wall = stoneWall(10.6, 0.42, 0.35, x > 0 ? 17 : 19);
    wall.position.set(x, 0, -6.3);
    wall.rotation.y = Math.PI / 2;
    root.add(wall);
  }

  // 돌 디딤판: 덧문 문턱 → ㄱ자 통로(가로) → ㄱ자 통로(세로) → 마당 쪽 입구
  const pavers = ['#9c9ca3', '#a8a5a4', '#b4b1ad'].map((color) => mat(color));
  const C = CH2.corridor;
  const paverAt = (x: number, z: number, i: number) =>
    (box(0.61, 0.028, 0.63, pavers[i % pavers.length]!, x + 0.06 * Math.sin(i * 2.7), 0.003, z).rotation.y = Math.sin(i * 2.3) * 0.06);
  let pi = 0;
  for (let z = -1.78; z < C.hz0 + 0.3; z += 0.68) for (const dx of [-0.65, 0, 0.65]) paverAt(dx, z, pi++);
  for (let x = -0.65; x < C.vx1 - 0.3; x += 0.68) for (const dz of [-0.65, 0, 0.65]) paverAt(x, (C.hz0 + C.hz1) / 2 + dz, pi++);
  for (let z = C.hz1 + 0.2; z < C.entryZ + 0.6; z += 0.68) for (const dx of [-0.65, 0, 0.65]) paverAt((C.vx0 + C.vx1) / 2 + dx, z, pi++);

  // 울타리 기둥 위 등불 두 개(뒷골목 쪽을 비춘다)
  for (const x of [-5.9, 5.9]) {
    const lamp = townLamp();
    lamp.scale.setScalar(0.53);
    lamp.position.set(x, 0, FENCE_Z + 0.35);
    root.add(lamp);
  }
  // Repeat the lit plaza tree at the bend, beyond the walkable verge.
  const plazaTree = createVillageTree();
  plazaTree.scale.setScalar(0.47);
  plazaTree.position.set(-4.7, 0, 26.8);
  root.add(plazaTree);

  // ── 울타리 + 울타리문 ──
  // 자물쇠를 여는 동안 울타리·문기둥·문짝을 반투명하게 한다(뒤에서 여는 손이 보이게)
  const picket = mat('#8c6950', { transparent: true }), rail = mat('#67463b', { transparent: true }), gatePost = mat('#67463b', { transparent: true });
  const G = CH2.fence;
  for (const side of [-1, 1]) {
    const x0 = side * G.halfGap, x1 = side * 6.3;
    const len = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    for (const y of [0.35, 0.95]) box(len, 0.1, 0.08, rail, cx, y, FENCE_Z - 0.05);
    for (let x = x0 + side * 0.12; Math.abs(x) < 6.3; x += side * 0.2) {
      box(0.13, 1.25, 0.06, picket, x, 0.62, FENCE_Z + 0.02);
      box(0.15, 0.06, 0.1, snow, x, 1.27, FENCE_Z + 0.02);
    }
    // 문기둥
    box(0.18, 1.5, 0.18, gatePost, side * (G.halfGap + 0.09), 0.75, FENCE_Z);
    box(0.24, 0.08, 0.24, snow, side * (G.halfGap + 0.09), 1.53, FENCE_Z);
  }
  // 울타리문(오른쪽 기둥에 경첩, 안쪽으로 열린다) + 안쪽 빗장
  const gate = new THREE.Group();
  gate.position.set(G.halfGap, 0, FENCE_Z);
  const gateWood = mat('#a5774d', { transparent: true });
  const gateRail = mat('#67463b', { transparent: true });
  for (let x = -0.12; x > -G.halfGap * 2; x -= 0.19) box(0.15, 1.15, 0.06, gateWood, x, 0.62, 0, gate);
  for (const y of [0.32, 0.92]) box(G.halfGap * 2 - 0.06, 0.11, 0.08, gateRail, -G.halfGap, y, -0.06, gate);
  box(0.09, 0.95, 0.07, gateRail, -G.halfGap, 0.62, -0.06, gate).rotation.z = 0.95;
  const boltMetal = mat('#d8a34e', { metalness: 0.4, roughness: 0.4 });
  const boltBar = mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), boltMetal, -G.halfGap * 2 + 0.05, 0.78, -0.12);
  gate.add(boltBar);
  box(0.1, 0.14, 0.05, iron, -G.halfGap * 2 + 0.2, 0.78, -0.11, gate);
  root.add(gate);
  box(0.1, 0.14, 0.06, iron, -G.halfGap - 0.12, 0.78, FENCE_Z - 0.12); // 기둥 쪽 걸쇠 고리

  // 안쪽 자물쇠: 기둥 쪽 걸쇠 고리에 걸려 있다. 열쇠를 꽂아 돌리면 고리가 튀어 오르고 자물쇠가 떨어진다
  const L = CH2.lock;
  const padlock = new THREE.Group();
  const lockBrass = mat('#d6a03a', { metalness: 0.55, roughness: 0.35 });
  const steel = mat('#c4ccd6', { metalness: 0.7, roughness: 0.3 });
  const lockBody = mesh(new THREE.BoxGeometry(0.15, 0.13, 0.06), lockBrass, 0, 0, 0);
  padlock.add(lockBody);
  const keyhole = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 10), iron, 0, -0.01, -0.032);
  keyhole.rotation.x = Math.PI / 2;
  padlock.add(keyhole);
  const shackle = mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 14, Math.PI), steel, 0, 0.065, 0);
  padlock.add(shackle);
  const keyInLock = createKeyMesh();
  keyInLock.rotation.set(Math.PI / 2, 0, 0); // 끝이 자물쇠 안(+z), 고리가 요정 쪽(-z)
  keyInLock.position.set(0, -0.01, -0.07);
  keyInLock.scale.setScalar(1.4);
  keyInLock.visible = false;
  padlock.add(keyInLock);
  padlock.position.set(L.x, L.y, L.z);
  root.add(padlock);

  // 바깥 마당 열쇠 화분(밑에 열쇠가 숨어 있다) + 반짝임
  const KP = CH2.keyPot;
  const keyPotG = new THREE.Group();
  keyPotG.add(mesh(new THREE.CylinderGeometry(KP.r, KP.r * 0.72, KP.r * 1.5, 14), mat('#c9744a'), 0, KP.r * 0.75, 0));
  keyPotG.add(mesh(new THREE.CylinderGeometry(KP.r * 1.06, KP.r * 1.06, 0.06, 14), mat('#a4532f'), 0, KP.r * 1.5, 0));
  keyPotG.add(mesh(new THREE.IcosahedronGeometry(KP.r * 0.95, 0), mat('#3f6a4c', { flatShading: true }), 0, KP.r * 1.95, 0));
  keyPotG.add(mesh(new THREE.SphereGeometry(KP.r * 0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), snow, 0, KP.r * 2.25, 0));
  keyPotG.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  keyPotG.position.set(KP.x, 0, KP.z);
  root.add(keyPotG);
  // 화분 밑으로 살짝 삐져나온 열쇠 끝(가까이 가면 보인다)
  const keyPeek = createKeyMesh();
  keyPeek.position.set(KP.x - KP.r * 0.55, 0.02, KP.z + KP.r * 0.75);
  keyPeek.rotation.set(-Math.PI / 2, 0, 0.9);
  root.add(keyPeek);
  const sparkle = createSparkle();
  sparkle.position.set(KP.x - KP.r * 0.6, 0.35, KP.z + KP.r * 0.8);
  root.add(sparkle);
  let potTilt = 0;

  // 밀 수 있는 나무 상자: 둘이 나란히 손을 댈 만큼 넓고 낮다(판자 무늬 + 모서리 띠 + 양옆 손잡이)
  const crateBox = new THREE.Group();
  const { hx: CX, hz: CZ, h: CH } = CH2.climbBox;
  const plank = mat('#b48c69'), band = mat('#7a5638');
  const body = mesh(new THREE.BoxGeometry(CX * 2 - 0.02, CH - 0.02, CZ * 2 - 0.02), plank, 0, CH / 2, 0);
  body.castShadow = body.receiveShadow = true;
  crateBox.add(body);
  // 판자 이음매(가로 줄)
  for (const y of [CH * 0.36, CH * 0.68]) crateBox.add(mesh(new THREE.BoxGeometry(CX * 2, 0.02, CZ * 2), band, 0, y, 0));
  // 위아래 테두리 띠
  for (const y of [0.08, CH - 0.08]) for (const [dx, dz, w, d] of [[0, CZ, CX * 2 + 0.02, 0.05], [0, -CZ, CX * 2 + 0.02, 0.05], [CX, 0, 0.05, CZ * 2 + 0.02], [-CX, 0, 0.05, CZ * 2 + 0.02]] as const)
    crateBox.add(mesh(new THREE.BoxGeometry(w, 0.08, d), band, dx, y, dz));
  // 앞뒤 넓은 면: 모서리 세로 띠 + 대각선 버팀목
  for (const dz of [-1, 1]) {
    for (const dx of [-1, 0, 1]) crateBox.add(mesh(new THREE.BoxGeometry(0.06, CH - 0.1, 0.03), band, dx * (CX - 0.05), CH / 2, dz * (CZ + 0.01)));
    for (const sx of [-1, 1]) {
      const brace = mesh(new THREE.BoxGeometry(Math.hypot(CX, CH - 0.16) - 0.06, 0.05, 0.025), band, sx * CX / 2, CH / 2, dz * (CZ + 0.012));
      brace.rotation.z = sx * Math.atan2(CH - 0.16, CX);
      crateBox.add(brace);
    }
  }
  // 옆면 손잡이 홈
  for (const dx of [-1, 1]) crateBox.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.26), mat('#4a3324'), dx * (CX + 0.002), CH * 0.72, 0));
  crateBox.add(mesh(new THREE.BoxGeometry(CX * 2 + 0.04, 0.05, CZ * 2 + 0.04), snow, 0, CH + 0.01, 0));
  crateBox.position.set(CH2.climbBox.x, 0, CH2.climbBox.z);
  root.add(crateBox);

  // 눈 위 끌린 자국: 누군가 상자를 앞뒤로 조금 밀어 본 듯 눈이 밀려 얇아졌다(밀 수 있다는 힌트).
  // 밀고 나면 처음 자리에서 상자까지 같은 자국이 이어진다
  const scuffTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d')!;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // 가운데는 눈이 쓸려 푸르스름하게 얇고, 양 끝(판자 모서리)에는 눈이 밀려 쌓인 줄
    for (let i = 0; i < 70; i++) {
      const x = 10 + rnd() * 108, w = 2 + rnd() * 7, y0 = rnd() * 40, y1 = 216 + rnd() * 40;
      g.fillStyle = `rgba(${95 + rnd() * 35 | 0},${110 + rnd() * 30 | 0},${140 + rnd() * 25 | 0},${0.22 + rnd() * 0.3})`;
      g.fillRect(x, y0, w, y1 - y0);
    }
    for (const x of [14, 114]) {
      g.fillStyle = 'rgba(80,92,120,0.7)';
      g.fillRect(x - 3, 8, 6, 240);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(x + (x < 64 ? -9 : 4), 4, 5, 248);
    }
    // 앞뒤 끝은 흐리게
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.18, 'rgba(0,0,0,1)');
    fade.addColorStop(0.82, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const scuffMat = new THREE.MeshStandardMaterial({ map: scuffTex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const scuffGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // 처음 자리: 상자 앞뒤로 0.6m씩 밀렸다 돌아온 자국
  const scuffStart = new THREE.Mesh(scuffGeo, scuffMat);
  scuffStart.scale.set(CX * 2 + 0.22, 1, CZ * 2 + 1.3);
  scuffStart.position.set(CH2.climbBox.x, 0.004, CH2.climbBox.z);
  scuffStart.receiveShadow = true;
  root.add(scuffStart);
  // 밀고 간 길
  const scuffTrail = new THREE.Mesh(scuffGeo, scuffMat);
  scuffTrail.receiveShadow = true;
  scuffTrail.visible = false;
  root.add(scuffTrail);
  const placeTrail = (bx: number, bz: number) => {
    const dx = bx - CH2.climbBox.x, dz = bz - CH2.climbBox.z;
    const len = Math.hypot(dx, dz);
    scuffTrail.visible = len > 0.3;
    if (!scuffTrail.visible) return;
    const alongZ = Math.abs(dz) >= Math.abs(dx);
    scuffTrail.rotation.y = Math.atan2(dx, dz);
    scuffTrail.scale.set((alongZ ? CX : CZ) * 2 + 0.16, 1, len + 0.4);
    scuffTrail.position.set(CH2.climbBox.x + dx / 2, 0.005, CH2.climbBox.z + dz / 2);
  };

  // ── 뒷마당 지그재그: 장작더미 · 빨래 건조대 · 화분 ──
  const W = CH2.woodpile;
  const logGeo = new THREE.CylinderGeometry(0.15, 0.15, W.d, 9);
  logGeo.rotateX(Math.PI / 2);
  const logs: THREE.Matrix4[] = [];
  const mtx = new THREE.Matrix4();
  for (let row = 0; row < 3; row++) {
    for (let x = W.x - W.w / 2 + 0.16 + (row % 2) * 0.15; x < W.x + W.w / 2 - 0.12; x += 0.3) {
      logs.push(mtx.clone().makeRotationZ(Math.sin(x * 7 + row) * 0.3).setPosition(x, 0.15 + row * 0.27, W.z + Math.sin(x * 3) * 0.04));
    }
  }
  const logMesh = new THREE.InstancedMesh(logGeo, mat('#8b5e3c'), logs.length);
  logs.forEach((m, i) => logMesh.setMatrixAt(i, m));
  root.add(logMesh);
  const cutFace = mat('#d9b48a');
  const faceGeo = new THREE.CircleGeometry(0.13, 9);
  const faces = new THREE.InstancedMesh(faceGeo, cutFace, logs.length);
  logs.forEach((m, i) => faces.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, W.d / 2 + 0.005))));
  root.add(faces);
  box(W.w + 0.1, 0.1, W.d + 0.1, snow, W.x, 0.86, W.z);
  for (const x of [W.x - W.w / 2 - 0.05, W.x + W.w / 2 + 0.05]) box(0.1, 0.9, W.d + 0.1, timber, x, 0.45, W.z);

  for (const p of CH2.pots) {
    const pot = mesh(new THREE.CylinderGeometry(p.r, p.r * 0.72, p.r * 1.5, 14), mat('#b8643f'), p.x, p.r * 0.75, p.z);
    root.add(pot);
    root.add(mesh(new THREE.CylinderGeometry(p.r * 1.06, p.r * 1.06, 0.06, 14), mat('#a4532f'), p.x, p.r * 1.5, p.z));
    const shrub = mesh(new THREE.IcosahedronGeometry(p.r * 0.95, 0), mat('#3f6a4c', { flatShading: true }), p.x, p.r * 1.95, p.z);
    root.add(shrub);
    root.add(mesh(new THREE.SphereGeometry(p.r * 0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), snow, p.x, p.r * 2.25, p.z));
  }

  // ── ㄱ자 통로: 안쪽 모퉁이 헛간(지나는 동안 반투명), 가로 통로 끝 창고, 세로 통로 오른쪽 낮은 돌담 ──
  const shedWall = fadeableShed('#8f6a52'), shedRoof = fadeableShed('#5d4a44'), shedSnow = fadeableShed('#e5edf7');
  {
    const x0 = -6, x1 = C.vx0, z0 = C.hz1, z1 = C.entryZ;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    box(w, 2.1, d, shedWall, cx, 1.05, cz);
    for (let x = x0 + 0.4; x < x1; x += 0.42) box(0.04, 2.0, 0.03, shedRoof, x, 1.0, z1 + 0.01);
    box(w + 0.3, 0.16, d + 0.3, shedRoof, cx, 2.18, cz);
    box(w + 0.2, 0.14, d + 0.2, shedSnow, cx, 2.31, cz);
    box(1.0, 1.4, 0.05, shedRoof, cx + 1.5, 0.75, z1 + 0.03); // 헛간 문
  }
  {
    const x0 = -6, x1 = -1.2, z0 = C.hz0, z1 = C.hz1;
    box(x1 - x0, 2.4, z1 - z0, plaster, (x0 + x1) / 2, 1.2, (z0 + z1) / 2);
    box(x1 - x0 + 0.2, 0.14, z1 - z0 + 0.2, snow, (x0 + x1) / 2, 2.45, (z0 + z1) / 2);
  }
  const lowWall = stoneWall(C.entryZ - C.hz0, 0.85, 0.5, 41);
  lowWall.position.set(C.vx1 + 0.25, 0, (C.hz0 + C.entryZ) / 2);
  lowWall.rotation.y = Math.PI / 2;
  root.add(lowWall);
  root.add(berm([{ x: C.vx1 + 1.1, z: C.hz0 + 0.4 }, { x: C.vx1 + 1.2, z: C.entryZ - 0.3 }], 1.5, 0.5, 43));

  // Staggered floorboards and a low foundation tie the workroom to the passage.
  const floor = ['#ab7955', '#b4845e', '#bc8b66', '#a87450'].map((color) => mat(color));
  box(12, 0.12, 10, timber, 0, -0.059, -7);
  for (let row = 0; row < 19; row++) {
    const z = -11.737 + row * (10 / 19);
    const joints = row % 2 ? [-6, -4, -0.15, 3.7, 6] : [-6, -2.1, 1.95, 6];
    for (let i = 1; i < joints.length; i++) {
      const left = joints[i - 1]!, right = joints[i]!;
      box(right - left - 0.016, 0.025, 0.51, floor[(row + i) % floor.length]!, (left + right) / 2, 0, z);
    }
  }

  const occluders: THREE.MeshStandardMaterial[] = [];
  const fadeable = (color: string) => {
    const material = mat(color, { transparent: true });
    occluders.push(material);
    return material;
  };
  const siding = mat('#a47b68');
  const frontPlaster = fadeable('#bf9276');
  const frontSiding = fadeable('#a47b68');
  const frontTrim = fadeable('#67463b');
  const frontGlass = fadeable('#ffd399');
  frontGlass.emissive.set('#ffad64');
  frontGlass.emissiveIntensity = 0.7;

  for (const side of [-1, 1]) {
    const x = side * 3.475;
    box(5.05, 3.45, 0.3, frontPlaster, x, 1.725, 2);
    box(5.05, 0.38, 0.37, frontSiding, x, 0.19, 2);
    box(5.05, 0.13, 0.39, frontTrim, x, 3.39, 2);
    box(0.18, 3.45, 0.38, frontTrim, side * 5.9, 1.725, 2);
    const wx = side * 3.25;
    box(1.62, 1.43, 0.08, frontTrim, wx, 2.07, 2.18);
    box(1.39, 1.2, 0.06, frontGlass, wx, 2.07, 2.23);
    box(0.065, 1.2, 0.075, frontTrim, wx, 2.07, 2.25);
    box(1.42, 0.07, 0.075, frontTrim, wx, 2.08, 2.25);
    box(1.77, 0.12, 0.24, frontSiding, wx, 1.33, 2.22);

    // The enclosed side bays match the collision footprints beside the passage.
    // Interior view cuts the service bays at the sill while preserving their footprint.
    box(4.7, 0.42, 4, siding, side * 3.65, 0.21, 0);
    box(4.7, 3.03, 4, frontPlaster, side * 3.65, 1.935, 0);
    box(4.62, 0.036, 3.94, floor[1]!, side * 3.65, 0.43, 0);
    box(0.22, side > 0 ? 0.6 : 2.75, 10, siding, side * 5.89, side > 0 ? 0.3 : 1.375, -7);
    if (side > 0) box(0.22, 2.15, 10, frontPlaster, 5.89, 1.675, -7);
  }
  box(12, 2.75, 0.24, plaster, 0, 1.375, -11.88);
  box(12, 0.22, 0.29, timber, 0, 0.13, -11.83);
  box(12.05, 0.1, 0.29, timber, 0, 2.76, -11.86);
  for (const x of [-2.6, 2.6]) {
    const pane = mat('#546881', { emissive: '#1d3152', emissiveIntensity: 0.5 });
    box(1.68, 1.19, 0.1, timber, x, 1.95, -11.72);
    box(1.48, 0.99, 0.12, pane, x, 1.95, -11.66);
    box(0.051, 1.01, 0.13, timber, x, 1.95, -11.62);
    box(1.5, 0.056, 0.13, timber, x, 1.94, -11.62);
    box(1.78, 0.09, 0.22, timber, x, 1.38, -11.63);
  }
  box(CH2.door.halfGap * 2, 1.1, 0.31, frontPlaster, 0, 2.9, 2);

  // 뒷마당 양옆 울타리
  for (const x of [-6.45, 6.45]) {
    for (const y of [0.48, 0.9]) box(0.12, 0.15, FENCE_Z - C.entryZ, timber, x, y, (FENCE_Z + C.entryZ) / 2);
    for (let z = C.entryZ; z <= FENCE_Z; z += 1.25) {
      box(0.23, 1.35, 0.23, timber, x, 0.67, z);
      box(0.3, 0.09, 0.3, snow, x, 1.37, z);
    }
    root.add(berm([{ x: x * 1.07, z: C.entryZ + 0.5 }, { x: x * 1.07, z: FENCE_Z - 0.3 }], 2.2, 0.42, x > 0 ? 6 : 9));
  }
  const dryer = CH2.dryingRack;
  const enamel = mat('#53776e');
  for (const side of [-1, 0, 1]) {
    const x = dryer.x + side * (dryer.w / 2 - 0.09);
    box(0.12, 1.43, 0.12, enamel, x, 0.75, dryer.z);
    box(0.19, 0.13, dryer.d, enamel, x, 0.1, dryer.z);
  }
  box(dryer.w, 0.08, 0.09, enamel, dryer.x, 1.45, dryer.z);
  const planks = mat('#b48c69');
  for (let n = 0; n < 7; n++) {
    const x = dryer.x + (n - 3) * 0.95;
    const textile = mat(['#ae8575', '#818fa4', '#b9b59d'][n % 3]!, { side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(0.78, 0.85 + 0.11 * (n % 2), 12, 5);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.06 * Math.cos(pos.getX(i) * 19 + n));
    geo.computeVertexNormals();
    root.add(mesh(geo, textile, x, 1.06, dryer.z + 0.06));
    for (const offset of [-0.28, 0.28]) box(0.046, 0.14, 0.09, planks, x + offset, 1.45, dryer.z + 0.06);
  }

  // The left leaf stays propped open. The right leaf carries the floor bolt and pull handle.
  const panelW = CH2.door.halfGap;
  const hinges = [-1, 1].map(side => {
    const hinge = new THREE.Group();
    hinge.position.set(side * panelW, 0, CH2.door.z);
    const x = -side * panelW / 2;
    box(panelW - 0.03, 2.1, 0.11, mat('#648159'), x, 1.05, 0, hinge);
    for (const y of [0.46, 1.65]) box(panelW - 0.065, 0.115, 0.15, mat('#4f6b45'), x, y, 0, hinge);
    hinge.rotation.y = side < 0 ? 1.58 : 1.52;
    root.add(hinge);
    return hinge;
  });
  const movingLeaf = hinges[1]!;
  const frameMat = mat('#4a3324');
  for (const side of [-1, 1]) box(0.12, 2.4, 0.4, frameMat, side * (panelW + 0.06), 1.2, CH2.door.z);
  box(panelW * 2 + 0.26, 0.15, 0.4, frameMat, 0, 2.35, CH2.door.z);

  // 작업실: 작업대 + 빨간 코트 걸이 + 기다리는 옷들 + 따뜻한 불빛
  const b = CH2.bench;
  const bench = new THREE.Group();
  bench.position.set(b.x, 0, b.z);
  const varnish = mat('#bd8658', { roughness: 0.65 });
  const drawer = mat('#9a684c');
  const brass = mat('#c39853', { metalness: 0.55, roughness: 0.38 });
  bench.add(mesh(roundedBox(b.w, 0.1, b.d), varnish, 0, 0.72, 0));
  box(b.w - 0.14, 0.22, b.d - 0.16, timber, 0, 0.57, 0, bench);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = mesh(roundedBox(0.12, 0.64, 0.12), timber, sx * (b.w / 2 - 0.11), 0.32, sz * (b.d / 2 - 0.11));
      leg.rotation.z = sx * 0.045;
      bench.add(leg);
    }
    box(0.54, 0.15, 0.065, drawer, sx * 0.31, 0.58, b.d / 2 - 0.044, bench);
    bench.add(mesh(new THREE.TorusGeometry(0.046, 0.009, 7, 12), brass, sx * 0.31, 0.568, b.d / 2));
  }
  box(b.w - 0.18, 0.095, 0.11, timber, 0, 0.22, -0.29, bench);
  root.add(bench);
  // Two felt-lined wooden supports mark where the crate should sit.
  const pad = mat('#355558');
  const guide = mat('#547972');
  const cleat = mat('#d4a674');
  for (const x of [-0.51, 0.51]) {
    box(0.24, 0.067, 0.92, cleat, x, 0.803, 0, bench);
    box(0.21, 0.016, 0.75, pad, x, 0.844, 0, bench);
    for (const z of [-0.424, 0.424]) box(0.26, 0.048, 0.082, guide, x, 0.847, z, bench);
  }

  const rack = new THREE.Group();
  rack.position.set(CH2.coat.x, 0, CH2.coat.z);
  rack.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), mat('#3b3f4a'), -0.7, 0.95, 0));
  rack.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), mat('#3b3f4a'), 0.7, 0.95, 0));
  const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), mat('#3b3f4a'), 0, 1.85, 0);
  bar.rotation.z = Math.PI / 2;
  rack.add(bar);
  // 빨간 코트(소매가 긴 아이 코트): 몸통 + 긴 소매 둘
  const coatMat = mat('#d0282e', { emissive: '#5a0a0c', emissiveIntensity: 0.3 });
  const coat = new THREE.Group();
  const coatShape = new THREE.Shape();
  coatShape.moveTo(-0.17, 0.39);
  coatShape.quadraticCurveTo(0, 0.28, 0.17, 0.39);
  coatShape.lineTo(0.33, 0.27);
  coatShape.lineTo(0.31, 0.02);
  coatShape.lineTo(0.4, -0.41);
  coatShape.quadraticCurveTo(0, -0.48, -0.4, -0.41);
  coatShape.lineTo(-0.31, 0.02);
  coatShape.lineTo(-0.33, 0.27);
  coatShape.closePath();
  coat.add(mesh(new THREE.ExtrudeGeometry(coatShape, { depth: 0.092, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2 }), coatMat, 0, 1.36, -0.04));
  const seam = mat('#992d34');
  const cuff = mat('#ae3136');
  for (const sx of [-1, 1]) {
    const sleeve = mesh(roundedBox(0.21, 0.72, 0.16), coatMat, sx * 0.385, 1.33, 0);
    sleeve.rotation.z = sx * 0.23;
    coat.add(sleeve);
    const hem = mesh(roundedBox(0.198, 0.072, 0.162), cuff, sx * 0.461, 1.015, 0);
    hem.rotation.z = sleeve.rotation.z;
    coat.add(hem);
    const pocket = mesh(roundedBox(0.13, 0.035, 0.018), seam, sx * 0.22, 1.19, 0.077);
    pocket.rotation.z = sx * 0.36;
    coat.add(pocket);
  }
  coat.add(mesh(new THREE.BoxGeometry(0.028, 0.68, 0.018), seam, 0, 1.37, 0.062));
  for (const y of [1.16, 1.33, 1.5]) {
    coat.add(mesh(new THREE.SphereGeometry(0.024, 8, 6), brass, 0.038, y, 0.079));
  }
  coat.add(mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 12, Math.PI * 1.55), iron, 0, 1.79, 0));
  rack.add(coat);
  // 차례를 기다리는 옷: 바지·점퍼
  const denim = mat('#3d5a8a');
  for (const x of [-0.57, -0.72]) rack.add(mesh(roundedBox(0.15, 0.71, 0.075), denim, x, 1.31, -0.09));
  rack.add(mesh(roundedBox(0.33, 0.62, 0.12), mat('#6b8f5e'), 0.61, 1.43, -0.09));
  root.add(rack);

  const warm = new THREE.PointLight('#ffcf8a', 0, 10, 1.4);
  warm.position.set(0, 2.6, -8.5);
  root.add(warm);
  const lamp = mesh(new THREE.SphereGeometry(0.18, 12, 10), mat('#fff1c2', { emissive: '#ffd98a', emissiveIntensity: 0 }), 0, 2.6, -8.5);
  root.add(lamp);
  const shade = mesh(new THREE.ConeGeometry(0.39, 0.23, 16, 1, true), mat('#526f69', { side: THREE.DoubleSide }), 0, 2.76, -8.5);
  root.add(shade);
  box(0.09, 0.09, 3.35, iron, 0, 2.84, -10.17);
  box(0.27, 0.25, 0.09, timber, 0, 2.63, -11.71);
  box(0.085, 0.31, 0.09, iron, 0, 2.73, -11.63);

  const shelfY = 1.62;
  box(2.34, 0.1, 0.42, timber, -3.58, shelfY, -11.55);
  for (const x of [-4.48, -2.68]) box(0.11, 0.26, 0.29, timber, x, shelfY - 0.15, -11.6);
  for (const [i, color] of ['#a65456', '#536c82', '#d5ad70', '#719085', '#a79a99'].entries()) {
    const spool = mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.26, 14), mat(color), -4.51 + i * 0.43, shelfY + 0.18, -11.47);
    root.add(spool);
    for (const offset of [-0.13, 0.13]) {
      root.add(mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.027, 14), timber, spool.position.x, spool.position.y + offset, spool.position.z));
    }
  }

  // Lamp over the delivery door. The pool spills into the yard.
  box(0.55, 0.12, 0.62, frontTrim, 0, 3.12, 2.47);
  box(0.29, 0.29, 0.29, frontGlass, 0, 2.93, 2.59);
  const entryLight = new THREE.PointLight('#ffd097', 15, 8, 2);
  entryLight.position.set(0, 2.67, 2.74);
  root.add(entryLight);
  const spill = warmPool(2.4);
  spill.position.set(0, 0.023, 3.02);
  root.add(spill);

  const roof = new THREE.Group();
  const roofMat = mat('#694841', { transparent: true });
  const roofSnow = mat('#dce5f0', { transparent: true });
  const run = 6.35, rise = 2.07;
  for (const side of [-1, 1]) {
    const slope = -side * Math.atan2(rise, run);
    box(Math.hypot(run, rise), 0.27, 14.85, roofMat, side * run / 2, 3.49 + rise / 2, -4.91, roof).rotation.z = slope;
    for (let strip = 0; strip < 7; strip++) {
      const z = -11.5 + strip * 2.06;
      const width = 5.05 + 0.56 * Math.sin(strip * 2.17 + side);
      const snowLayer = box(width, 0.17, 2.28, roofSnow, side * width * 0.47, 5.71 - width * 0.153, z, roof);
      snowLayer.rotation.z = slope;
    }
  }
  const gable = new THREE.Shape();
  gable.moveTo(-6.05, 3.42);
  gable.lineTo(6.05, 3.42);
  gable.lineTo(0, 5.52);
  gable.closePath();
  roof.add(mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.18, bevelEnabled: false }), roofMat, 0, 0, 2.04));
  root.add(roof);

  // Old machine, thread and folded fabric occupy the two existing furniture footprints.
  box(2, 0.12, 1.2, timber, -4.4, 0.78, -8.2);
  for (const x of [-5.28, -3.52]) box(0.16, 0.72, 0.94, timber, x, 0.36, -8.2);
  // Cast iron body, flywheel, needle, spool and cloth on the old sewing machine.
  root.add(mesh(roundedBox(1.28, 0.14, 0.55), iron, -4.51, 0.91, -8.26));
  root.add(mesh(roundedBox(0.31, 0.66, 0.37), iron, -4.94, 1.2, -8.26));
  root.add(mesh(roundedBox(1.03, 0.25, 0.36), iron, -4.57, 1.52, -8.26));
  root.add(mesh(roundedBox(0.23, 0.31, 0.3), iron, -4.15, 1.38, -8.26));
  const wheel = mesh(new THREE.TorusGeometry(0.18, 0.038, 8, 18), brass, -5.115, 1.42, -8.26);
  wheel.rotation.y = Math.PI / 2;
  root.add(wheel);
  for (let i = 0; i < 3; i++) {
    box(0.045, 0.31, 0.026, iron, -5.115, 1.42, -8.26).rotation.x = i * Math.PI / 3;
  }
  box(0.018, 0.23, 0.018, brass, -4.15, 1.14, -8.26);
  box(0.13, 0.023, 0.19, brass, -4.15, 1.018, -8.26);
  const redThread = mat('#a6534a');
  root.add(mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.16, 12), redThread, -4.82, 1.72, -8.27));
  for (const y of [1.64, 1.805]) root.add(mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.019, 12), brass, -4.82, y, -8.27));
  const fabric = mesh(roundedBox(0.39, 0.038, 0.49), redThread, -4.13, 0.993, -8.1);
  fabric.rotation.y = -0.15;
  root.add(fabric);

  box(1.6, 1.12, 1.6, timber, 4.4, 0.56, -6.8);
  root.add(mesh(roundedBox(1.68, 0.09, 1.67), varnish, 4.4, 1.14, -6.8));
  for (const y of [0.28, 0.57, 0.86]) {
    root.add(mesh(roundedBox(1.44, 0.24, 0.072), drawer, 4.4, y, -5.978));
    root.add(mesh(new THREE.TorusGeometry(0.067, 0.014, 7, 14), brass, 4.4, y, -5.924));
  }
  for (const [row, color] of ['#b06058', '#607b7d', '#d4b587'].entries()) {
    const folded = mat(color);
    for (let layer = 0; layer < 2; layer++) {
      const linen = mesh(roundedBox(1.17 - row * 0.17, 0.072, 0.83 - row * 0.083), folded,
        4.39 + row * 0.04, 1.22 + (2 * row + layer) * 0.061, -6.8 + layer * 0.04);
      linen.rotation.y = (row - 1) * 0.095;
      root.add(linen);
    }
  }
  const foldColors = ['#935359', '#d9b283', '#6a7f96', '#899381', '#b58c78'].map(color => mat(color));
  const foldedPile = (x: number, y: number, z: number, count: number, seed: number) => {
    for (let i = 0; i < count; i++) {
      const cloth = mesh(roundedBox(0.68 - i * 0.042, 0.088, 0.45 - i * 0.024),
        foldColors[(seed + i) % foldColors.length]!, x + Math.sin(i + seed) * 0.037, y + i * 0.079 + 0.041, z);
      cloth.rotation.y = Math.sin(i * 2 + seed) * 0.15;
      root.add(cloth);
      box(0.37 - i * 0.022, 0.008, 0.028, foldColors[(seed + i + 1) % foldColors.length]!, x, y + i * 0.079 + 0.04, z + 0.223 - i * 0.01);
    }
  };

  // Open intake cubbies, with tagged garment stacks waiting for repairs.
  for (const y of [0.13, 0.7, 1.28]) box(2.33, 0.105, 0.87, varnish, -4.5, y, -11.35);
  for (const x of [-5.62, -4.5, -3.38]) box(0.11, 1.31, 0.86, timber, x, 0.67, -11.35);
  for (const [i, x] of [-5.06, -3.94].entries()) {
    foldedPile(x, 0.183, -11.28, 3, i);
    foldedPile(x, 0.753, -11.27, 4, i + 2);
    foldedPile(x, 1.333, -11.3, 2 + i, i + 1);
    box(0.16, 0.095, 0.014, mat('#e6d2a6'), x + 0.15, 1.45, -11.04).rotation.z = -0.18;
  }

  // Ironing board, folded pressing cloth, and a laundry hamper by the entry.
  const board = mesh(roundedBox(2.15, 0.14, 0.81), mat('#648b85'), 4.5, 1.09, -11.17);
  root.add(board);
  for (const side of [-1, 1]) {
    box(0.11, 1.25, 0.13, iron, 4.5, 0.53, -11.17 + side * 0.25).rotation.z = side * 0.52;
  }
  foldedPile(4.89, 1.16, -11.12, 2, 3);
  box(0.46, 0.055, 0.26, iron, 3.87, 1.19, -11.16);
  root.add(mesh(roundedBox(0.38, 0.12, 0.24), mat('#7b9b9d'), 3.87, 1.25, -11.16));
  box(0.22, 0.07, 0.08, iron, 3.87, 1.36, -11.16);
  const basket = mesh(new THREE.CylinderGeometry(0.37, 0.28, 0.54, 14), mat('#a27c55'), -5.42, 0.29, -4.45);
  root.add(basket);
  const rim = mesh(new THREE.TorusGeometry(0.36, 0.036, 7, 16), timber, -5.42, 0.56, -4.45);
  rim.rotation.x = Math.PI / 2;
  root.add(rim);
  foldedPile(-5.42, 0.49, -4.45, 2, 0);
  foldedPile(4.4, 1.54, -6.8, 2, 2);

  const rug = mat('#834d44');
  box(5.25, 0.02, 3.9, rug, 0, 0.024, -7.6);
  for (const x of [-2.44, 2.44]) box(0.065, 0.006, 3.75, cleat, x, 0.037, -7.6);
  for (const z of [-9.4, -5.8]) box(5, 0.006, 0.065, cleat, 0, 0.037, z);

  for (const [material, parts] of staticBoxes) {
    const batch = new THREE.InstancedMesh(unitBox, material, parts.length);
    parts.forEach((part, i) => {
      part.updateMatrix();
      batch.setMatrixAt(i, part.matrix);
    });
    batch.instanceMatrix.needsUpdate = true;
    root.add(batch);
  }

  let doorT = 0;
  return {
    root,
    update(dt, s) {
      // 덧문은 늘 열려 있다
      doorT += (1 - doorT) * (1 - Math.exp(-dt * 8));
      movingLeaf.rotation.y = doorT * 1.52;
      // 울타리문: 열쇠를 꽂아 돌리면 → 고리가 튀어 오르고 자물쇠가 떨어진 뒤 → 빗장이 빠지고 → 안쪽으로 열린다
      const u = s.gateOpen && s.unlock < 0 ? 1 : s.unlock;
      const seg = (a: number, b: number) => Math.min(1, Math.max(0, (u - a) / (b - a)));
      const sm = (x: number) => x * x * (3 - 2 * x);
      keyInLock.visible = u >= 0.28;
      keyInLock.position.z = -0.07 - 0.08 * (1 - sm(seg(0.28, 0.36)));
      keyInLock.rotation.y = (Math.PI / 2) * sm(seg(0.38, 0.52));
      shackle.position.y = 0.065 + 0.05 * sm(seg(0.54, 0.6));
      const fall = seg(0.6, 0.74);
      padlock.position.set(L.x - 0.12 * fall, L.y + (0.06 - L.y) * fall * fall + 0.08 * Math.sin(Math.PI * fall) * (1 - fall), L.z - 0.18 * fall);
      padlock.rotation.set(-1.3 * fall, 0, 0.9 * fall);
      const slide = sm(seg(0.6, 0.68));
      boltBar.position.x = -G.halfGap * 2 + 0.05 + 0.25 * slide;
      // 자물쇠가 떨어진 뒤에 문이 열린다(규칙상 열림 = unlockOpen)
      gate.rotation.y += ((s.gateOpen && u >= 0.66 ? -1.55 : 0) - gate.rotation.y) * (1 - Math.exp(-dt * 5));
      for (const m of [gateWood, gateRail, picket, rail, gatePost]) {
        m.opacity += ((s.gateFade ? 0.25 : 1) - m.opacity) * (1 - Math.exp(-dt * 8));
        m.depthWrite = m.opacity > 0.95;
      }
      // 열쇠를 찾으면 화분이 기울어진 채로 남고, 반짝임이 사라진다
      potTilt += ((s.keyFound ? 1 : 0) - potTilt) * (1 - Math.exp(-dt * 8));
      keyPotG.rotation.z = 0.28 * potTilt;
      keyPotG.position.x = KP.x + 0.08 * potTilt;
      keyPeek.visible = !s.keyFound;
      sparkle.visible = !s.keyFound;
      sparkle.material.rotation = s.timeSec * 1.5;
      sparkle.scale.setScalar(0.45 + 0.12 * Math.sin(s.timeSec * 5));
      if (s.box) {
        crateBox.position.set(s.box.x, 0, s.box.z);
        placeTrail(s.box.x, s.box.z);
      }
      const shedTo = s.shedFade ? 0.22 : 1;
      for (const m of shedMats) {
        m.opacity += (shedTo - m.opacity) * (1 - Math.exp(-dt * 8));
        m.depthWrite = m.opacity > 0.95;
      }
      guide.color.set(s.benchReady ? '#9ce0ae' : '#547972');
      const want = s.reveal === 'open' ? 0 : s.seeThrough ? 0.14 : 1;
      roofMat.opacity += (want - roofMat.opacity) * (1 - Math.exp(-dt * 4));
      roofSnow.opacity = roofMat.opacity;
      roofMat.depthWrite = roofSnow.depthWrite = roofMat.opacity > 0.95;
      roof.visible = roofMat.opacity > 0.02;
      const lit = s.reveal === 'hidden' ? 0 : 1;
      warm.intensity += (lit * 9 - warm.intensity) * (1 - Math.exp(-dt * 4));
      (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = warm.intensity / 7;
      coatMat.emissiveIntensity = s.delivered ? 0.6 + Math.sin(s.timeSec * 3) * 0.2 : 0.3;
      const wantWall = s.reveal === 'open' ? 0 : s.seeThrough ? 0.17 : 1;
      for (const m of occluders) {
        m.opacity += (wantWall - m.opacity) * (1 - Math.exp(-dt * 8));
        m.depthWrite = m.opacity > 0.95;
        m.visible = m.opacity > 0.02;
      }
    },
  };
}

/** 체력 막대(운반자 머리 위) */
/** 둥근 막대 모양(가로 w, 세로 h) */
function pill(w: number, h: number): THREE.ShapeGeometry {
  const r = h / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2 + r, -r);
  sh.lineTo(w / 2 - r, -r);
  sh.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  sh.lineTo(-w / 2 + r, r);
  sh.absarc(-w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return new THREE.ShapeGeometry(sh, 10);
}

/**
 * 체력 막대: 흰 테두리 + 짙은 바깥선 + 짙은 남색 속 → 눈밭·나무·지붕 어느 배경에서도 보인다.
 * 초록 → 절반 아래 노랑 → 25% 아래 주황빨강(깜빡임). 항상 카메라를 본다(호출 쪽에서 회전 복사).
 */
export function createStaminaBar(): { group: THREE.Group; set(v: number, warn: boolean, visible: boolean, tint?: string): void } {
  const group = new THREE.Group();
  const W = 0.95, H = 0.2;
  const ui = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false });
  const outline = new THREE.Mesh(pill(W + 0.1, H + 0.1), ui('#0e1420', 0.85));
  const rim = new THREE.Mesh(pill(W + 0.05, H + 0.05), ui('#ffffff'));
  const bg = new THREE.Mesh(pill(W - 0.02, H - 0.04), ui('#1b2433'));
  const fillMat = ui('#5fd36a');
  const fill = new THREE.Mesh(pill(W - 0.06, H - 0.08), fillMat);
  [outline, rim, bg, fill].forEach((m, i) => {
    m.renderOrder = 10 + i;
    m.position.z = i * 0.001;
    group.add(m);
  });
  const fw = W - 0.06;
  return {
    group,
    set(v, warn, visible, tint) {
      group.visible = visible;
      const k = Math.max(0.04, v / 100);
      fill.scale.x = k;
      fill.position.x = (-fw / 2) * (1 - k);
      // 힘 모으기 막대(0장 꾹 누르기·눈뭉치 힘): 정한 색 그대로, 깜박이지 않는다
      if (tint) {
        fillMat.color.set(tint);
        fillMat.opacity = 1;
        return;
      }
      const low = warn || v <= 25;
      fillMat.color.set(low ? '#ff6a3d' : v <= 50 ? '#ffd84a' : '#5fd36a');
      fillMat.opacity = low ? 0.65 + 0.35 * Math.abs(Math.sin(performance.now() / 160)) : 1;
    },
  };
}

/** 벙어리장갑 하나(캔버스, 가운데 기준) */
function mitten(g: CanvasRenderingContext2D, x: number, y: number, s: number, body: string, cuff: string, flip: boolean): void {
  g.save();
  g.translate(x, y);
  g.scale(flip ? -s : s, s);
  g.lineWidth = 3;
  g.strokeStyle = '#1b2433';
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, -4, 12, 15, 0, 0, Math.PI * 2); // 손바닥
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(-11, 0, 5, 8, -0.6, 0, Math.PI * 2); // 엄지
  g.fill();
  g.stroke();
  g.fillStyle = cuff;
  g.fillRect(-11, 9, 22, 8);
  g.strokeRect(-11, 9, 22, 8);
  g.restore();
}

/** 교대 표시: 손잡이 옆에서 두 손(장갑)이 화살표를 따라 자리를 바꾸는 그림(체력 25% 이하). 흰 둥근 판 + 짙은 테두리 */
export function createSwapSign(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  // 판: 바깥 짙은 선 + 흰 바탕 + 노란 안쪽 테
  g.fillStyle = '#1b2433';
  g.beginPath();
  g.arc(80, 76, 70, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(80, 76, 63, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ffd84a';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(80, 76, 56, 0, Math.PI * 2);
  g.stroke();
  // 판 아래 꼬리(손잡이를 가리킨다)
  g.fillStyle = '#1b2433';
  g.beginPath();
  g.moveTo(68, 140);
  g.lineTo(92, 140);
  g.lineTo(80, 158);
  g.fill();
  // 두 장갑: 지친 손(빨강) ↔ 새 손(초록)
  mitten(g, 54, 82, 1.15, '#e0505a', '#f7f7f7', false);
  mitten(g, 106, 82, 1.15, '#3fae5a', '#f7f7f7', true);
  // 두 장갑 위·아래를 도는 화살표
  g.strokeStyle = '#2f6fd0';
  g.lineWidth = 7;
  g.lineCap = 'round';
  const arrow = (a0: number, a1: number, tip: [number, number], dir: number) => {
    g.beginPath();
    g.arc(80, 78, 40, a0, a1);
    g.stroke();
    g.fillStyle = '#2f6fd0';
    g.beginPath();
    g.moveTo(tip[0], tip[1]);
    g.lineTo(tip[0] - 10 * dir, tip[1] - 9);
    g.lineTo(tip[0] - 10 * dir, tip[1] + 9);
    g.fill();
  };
  arrow(Math.PI * 1.2, Math.PI * 1.8, [118, 50], 1);
  arrow(Math.PI * 0.2, Math.PI * 0.8, [42, 106], -1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sp.center.set(0.5, 0.05); // 꼬리 끝이 기준점(손잡이 위)
  sp.scale.set(0.85, 0.85, 1);
  sp.renderOrder = 14;
  sp.visible = false;
  // 살짝 커졌다 작아지며 눈에 띄게
  sp.onBeforeRender = () => {
    const t = performance.now() / 1000;
    const k = 0.85 * (1 + 0.06 * Math.sin(t * 6));
    sp.scale.set(k, k, 1);
    sp.material.rotation = Math.sin(t * 3) * 0.04;
  };
  return sp;
}

/** 열쇠(원점은 고리와 자루 사이, 자루는 +y로 뻗는다, 길이 약 0.2 m) */
export function createKeyMesh(): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#f0c24a', metalness: 0.6, roughness: 0.3, emissive: '#5a3c08', emissiveIntensity: 0.35 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), gold);
  ring.position.y = -0.035;
  g.add(ring);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6), gold);
  shaft.position.y = 0.07;
  g.add(shaft);
  for (const [y, w] of [[0.115, 0.04], [0.135, 0.028]] as const) {
    const bit = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, 0.01), gold);
    bit.position.set(w / 2, y, 0);
    g.add(bit);
  }
  return g;
}

/** 반짝이는 별(더하기 혼합 그림) */
export function createSparkle(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const grd = x.createRadialGradient(32, 32, 0, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,250,215,1)');
  grd.addColorStop(0.25, 'rgba(255,220,120,0.55)');
  grd.addColorStop(1, 'rgba(255,200,80,0)');
  x.fillStyle = grd;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,252,230,0.95)';
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = i % 2 ? 6 : 30;
    x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  x.fill();
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const sp = new THREE.Sprite(m);
  sp.scale.setScalar(0.35);
  return sp;
}
