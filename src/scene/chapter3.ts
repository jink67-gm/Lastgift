// 3장 공간 그리기: 요정 공방 옆문 → 낮은 울타리 샛길(쪽문 셋) → 열린 대문 → 민재네 마당.
// 배치는 src/data/chapter3.ts만 따른다(판정과 같은 값). 사람(민재·식구)은 사용자 에셋을 받아 넣는다(05b).
import * as THREE from 'three';
import {
  BALL_SPOT,
  FENCES,
  LOW_FENCES,
  MINJAE_HOUSE,
  OBSTACLES,
  PATH_HALF,
  WORKSHOP,
  YARD_BACK,
  W,
} from '../data/chapter3';
import { YAW } from '../data/lane';
import { WORKSHOP as PLAZA_WORKSHOP } from '../data/plaza';
import { FENCE_SCALE, TOWN } from '../data/townScale';
import { buildCabin, kenneyProp } from './kenney';
import type { Models } from './models';
import { townLamp } from './plaza';
import { alleyHouse, berm, contactShadow, edgeFence, footprints, packedPath, roundedBox, type Detail } from './plazaDressing';
import { createWorkshopSign } from './workshop';
import { warmPool } from './winterLight';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const snowMat = std('#f4f7fc', { roughness: 1 });
const wood = std('#7a4a2a', { roughness: 0.9 });
const plank = std('#b5703f', { roughness: 0.9 });

const at = (s: number, t: number, y = 0) => {
  const p = W(s, t);
  return new THREE.Vector3(p.x, y, p.z);
};

/** 장작 더미 */
function logs(): THREE.Group {
  const g = new THREE.Group();
  const bark = std('#8a5a3a');
  const cut = std('#d9b27a');
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4 - row; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 10), [bark, cut, cut]);
      l.rotation.z = Math.PI / 2;
      l.position.set(0, 0.22 + row * 0.38, (i - (3 - row) / 2) * 0.46);
      g.add(l);
    }
  const cap = new THREE.Mesh(roundedBox(1.9, 0.16, 1.2), snowMat);
  cap.position.y = 1.15;
  g.add(cap);
  g.add(contactShadow(2.4, 2.2, 0.28));
  return g;
}

/** 콩이가 지내는 종이 상자(옆으로 누운 상자 + 낡은 담요) */
function dogBox(): THREE.Group {
  const g = new THREE.Group();
  const card = std('#c79a62', { roughness: 1 });
  const w = 1.2, h = 0.85, d = 1.0;
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, card);
    m.position.set(x, y, z);
    g.add(m);
  };
  add(new THREE.BoxGeometry(w, 0.05, d), 0, 0.025, 0);
  add(new THREE.BoxGeometry(w, 0.05, d), 0, h, 0);
  add(new THREE.BoxGeometry(0.05, h, d), -w / 2, h / 2, 0);
  add(new THREE.BoxGeometry(0.05, h, d), w / 2, h / 2, 0);
  add(new THREE.BoxGeometry(w, h, 0.05), 0, h / 2, -d / 2);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.45), card);
  flap.position.set(0, h + 0.1, d / 2 + 0.15);
  flap.rotation.x = 0.5;
  g.add(flap);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.08, d * 0.8), std('#6a8cc4', { roughness: 1 }));
  blanket.position.set(0, 0.09, 0.05);
  g.add(blanket);
  const snow = new THREE.Mesh(roundedBox(w + 0.1, 0.1, d + 0.1), snowMat);
  snow.position.y = h + 0.06;
  g.add(snow);
  g.add(contactShadow(1.6, 1.4, 0.3));
  return g;
}

/** 울타리에 기대 놓은 작은 썰매 */
function leaningSled(): THREE.Group {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.5), std('#c43a30'));
  deck.position.set(0, 0.75, 0);
  deck.rotation.x = -1.0;
  g.add(deck);
  for (const sx of [-1, 1]) {
    const run = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 6, 16, Math.PI * 0.6), std('#c9a24a', { metalness: 0.4, roughness: 0.4 }));
    run.position.set(sx * 0.32, 0.75, -0.08);
    run.rotation.set(0, Math.PI / 2, -0.7);
    g.add(run);
  }
  g.add(contactShadow(1.2, 1.4, 0.25));
  return g;
}

/** 눈더미 */
function drift(r: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), snowMat);
  m.scale.set(1.25, 0.6, 1);
  return m;
}

/** 대문 안쪽 공 자리: 눈 위에 그린 동그라미 + 작은 축구공 그림 */
function ballSpot(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(BALL_SPOT.r - 0.18, BALL_SPOT.r, 40), new THREE.MeshBasicMaterial({ color: '#2f9a4a', transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
  dot.rotation.x = -Math.PI / 2;
  dot.position.y = 0.021;
  g.add(dot);
  g.userData.flat = true;
  return g;
}

export interface Ch3Scene {
  root: THREE.Group;
  /** 민재네 현관문 앞(월드): 05b 사람 장면 */
  porch: THREE.Vector3;
  /** 공 자리 표시(완료하면 끈다) */
  spot: THREE.Object3D;
  /** 현관문 열림(0 닫힘 ~ 1 활짝, 바깥으로) */
  setDoor(open: number): void;
  /** 현관 문간 가운데(길 좌표 s, t): 사람이 드나드는 곳 */
  doorLane: { s: number; t: number };
  update(t: number): void;
}

export function createChapter3Scene(models: Models, base: string, detail: Detail): Ch3Scene {
  const root = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std('#eef2f8', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.copy(at(20, 0, -0.01));
  ground.userData.flat = true;
  root.add(ground);

  // 요정이 다니는 다진 눈길: 옆문 → 낮은 울타리 끝을 지그재그로 돌아 → 대문 → 공 자리
  const gy = (FENCES.yard.gate[0] + FENCES.yard.gate[1]) / 2;
  root.add(
    packedPath(base, detail, {
      width: 1.8,
      points: [W(WORKSHOP.door, -PATH_HALF + 0.6), W(2, 0), W(6.5, 3.6), W(9, 3.4), W(13.5, -1), W(15.5, -4.2), W(18, -3), W(22, 3.2), W(25.5, 3.4), W(30, 1.6), W(32, gy), W(BALL_SPOT.s, BALL_SPOT.t)],
    }),
  );
  root.add(footprints([W(WORKSHOP.door, -PATH_HALF + 0.8), W(-1.6, -2.6), W(-1.8, -0.8)]));

  // 요정 공방(통나무집 2×2칸): 뒤뜰 왼쪽 옆에 서서 앞면(옆문)이 뒤뜰을 본다. 시작 자리 = 옆문 앞
  const ws = buildCabin(models, { depth: 2, wreath: false, scale: PLAZA_WORKSHOP.scale, knob: PLAZA_WORKSHOP.knob, warm: '#ffd463', tint: '#dcc4ae' });
  const half = 1.2 * PLAZA_WORKSHOP.scale;
  const wsg = new THREE.Group();
  if (ws) wsg.add(ws);
  else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(2 * half, half, 2 * half), std('#9a6a48'));
    box.position.y = half / 2;
    wsg.add(box);
  }
  // 앞면이 오른쪽(+t)을 보면 모델의 +x는 길 앞쪽(+s): 문(모델 x = -scale/2)이 s = WORKSHOP.door 에 오게
  wsg.position.copy(at(WORKSHOP.door + PLAZA_WORKSHOP.scale / 2, -PATH_HALF - half));
  wsg.rotation.y = YAW.right;
  wsg.userData.fadeable = true;
  root.add(wsg);
  const sign = createWorkshopSign();
  sign.position.copy(at(WORKSHOP.door + 1.6, -PATH_HALF + 0.3, PLAZA_WORKSHOP.scale * 0.9));
  sign.rotation.y = YAW.right;
  root.add(sign);
  const glow = warmPool(2.4);
  glow.position.copy(at(WORKSHOP.door, -PATH_HALF + 1.2, 0.006));
  root.add(glow);
  const wsEnd = WORKSHOP.door + PLAZA_WORKSHOP.scale / 2 + half;
  // 뒤뜰 아래(사진기 쪽) 낮은 울타리
  root.add(edgeFence(models, W(WORKSHOP.s, -PATH_HALF), W(WORKSHOP.s, PATH_HALF), undefined, { x: Math.SQRT1_2, z: Math.SQRT1_2 }));

  // 양옆 높은 판자 울타리(요정 키의 두 배 가까이): 샛길의 테두리
  const tall = FENCE_SCALE * 1.35;
  const lw = { x: -Math.SQRT1_2, z: Math.SQRT1_2 };
  const rw = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
  root.add(edgeFence(models, W(wsEnd, -PATH_HALF), W(YARD_BACK, -PATH_HALF), tall, lw));
  root.add(edgeFence(models, W(WORKSHOP.s, PATH_HALF), W(YARD_BACK, PATH_HALF), tall, rw));

  // 골목을 엇갈려 가로지르는 낮은 울타리(요정은 끝을 돌아가고, 콩이는 밑으로 빠진다) + 민재네 마당 울타리(대문 자리는 비운다)
  const fwd = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
  for (const f of LOW_FENCES) root.add(edgeFence(models, W(f.s, f.t[0]), W(f.s, f.t[1]), undefined, fwd));
  root.add(edgeFence(models, W(FENCES.yard.s, -PATH_HALF), W(FENCES.yard.s, FENCES.yard.gate[0]), undefined, fwd));
  root.add(edgeFence(models, W(FENCES.yard.s, FENCES.yard.gate[1]), W(FENCES.yard.s, PATH_HALF), undefined, fwd));

  // 민재네 대문(열려 있다): 기둥 둘 + 활짝 젖힌 문 두 짝
  for (const [i, t] of FENCES.yard.gate.entries()) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, TOWN.fence + 0.9, 0.4), wood);
    post.position.copy(at(FENCES.yard.s, t, (TOWN.fence + 0.9) / 2));
    root.add(post);
    const cap = new THREE.Mesh(roundedBox(0.55, 0.16, 0.55), snowMat);
    cap.position.copy(at(FENCES.yard.s, t, TOWN.fence + 0.98));
    root.add(cap);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, TOWN.fence * 0.85, 0.08), plank);
    const dir = i === 0 ? 1 : -1;
    // 마당 안쪽으로 젖혀 울타리와 나란히
    leaf.position.copy(at(FENCES.yard.s + 0.8, t + dir * 0.05, TOWN.fence * 0.45));
    leaf.rotation.y = YAW.forward + Math.PI / 2;
    root.add(leaf);
  }

  // 민재네 집 + 현관 발판 + 문 앞 불빛
  const hc = at(MINJAE_HOUSE.s, MINJAE_HOUSE.t);
  root.add(alleyHouse(models, { x: hc.x, z: hc.z, rotY: YAW.back, scale: MINJAE_HOUSE.scale }));
  const doorT = MINJAE_HOUSE.t + 0.8 * MINJAE_HOUSE.scale;
  const porch = at(YARD_BACK - 0.6, doorT);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), std('#2f6a4a', { roughness: 1 }));
  mat.rotation.set(-Math.PI / 2, 0, -YAW.back);
  mat.position.copy(at(YARD_BACK - 0.7, doorT, 0.012));
  mat.userData.flat = true;
  root.add(mat);
  // 여닫는 현관문(모델 문 위에 덧댄다): 열리면 뒤에 따뜻한 불빛 문간이 드러난다(05b 입양 장면)
  const DOOR = { w: 2.2, h: TOWN.doorOpening };
  const doorway = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), new THREE.MeshBasicMaterial({ color: '#ffcf7a' }));
  doorway.position.copy(at(YARD_BACK - 0.04, doorT, DOOR.h / 2));
  doorway.rotation.y = YAW.back;
  root.add(doorway);
  const doorHinge = new THREE.Group();
  // 경첩: 문을 마주 본 사람의 왼쪽 끝(길 좌표 t가 작은 쪽)
  doorHinge.position.copy(at(YARD_BACK - 0.08, doorT - DOOR.w / 2));
  doorHinge.rotation.y = YAW.back;
  const leafMesh = new THREE.Mesh(new THREE.BoxGeometry(DOOR.w, DOOR.h, 0.1), std('#3f6f9a', { roughness: 0.7 }));
  leafMesh.position.set(DOOR.w / 2, DOOR.h / 2, 0);
  doorHinge.add(leafMesh);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), std('#e0b021', { metalness: 0.5, roughness: 0.4 }));
  knob.position.set(DOOR.w - 0.3, TOWN.doorKnob, 0.1);
  doorHinge.add(knob);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 20), std('#2f7a3f'));
  wreath.position.set(DOOR.w / 2, DOOR.h * 0.72, 0.12);
  doorHinge.add(wreath);
  root.add(doorHinge);
  const pool = warmPool(3.0);
  pool.position.copy(at(YARD_BACK - 1.6, doorT, 0.006));
  root.add(pool);
  // 마당에 굴러다니는 낡은 축구공 골대(민재가 공을 좋아한다): 작은 그물 없는 골대
  const goal = new THREE.Group();
  const white = std('#f2f2f2');
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), white);
    post.position.set(sx * 1.4, 0.75, 0);
    goal.add(post);
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8), white);
  top.rotation.z = Math.PI / 2;
  top.position.y = 1.5;
  goal.add(top);
  goal.position.copy(at(40.5, -3.4));
  goal.rotation.y = YAW.right;
  goal.userData.fadeable = true;
  root.add(goal);

  const spot = ballSpot();
  spot.position.copy(at(BALL_SPOT.s, BALL_SPOT.t));
  root.add(spot);

  // 장애물
  for (const o of OBSTACLES) {
    const obj = o.id === 'logs' ? logs() : o.id === 'box' ? dogBox() : o.id === 'sled' ? leaningSled() : o.id === 'snowman' ? (kenneyProp(models, 'snowman', 1.5) ?? drift(o.r)) : drift(o.r);
    obj.position.copy(at(o.s, o.t));
    obj.rotation.y = YAW.back + (o.id === 'box' ? 0.5 : o.id === 'logs' ? 0.3 : 0);
    obj.userData.fadeable = true;
    root.add(obj);
  }

  // 울타리 너머 바깥: 나무(샛길을 덮지 않게 멀리, 조금 작게)
  for (const [s, t, n] of [[-4, 11, 'treeSnowB'], [14, -11.5, 'treeSnowA'], [24, 11.5, 'treeSnowB'], [40, -11, 'treeSnowA'], [46, 11, 'treeSnowB']] as const) {
    const tr = kenneyProp(models, n, 4.2);
    if (!tr) continue;
    tr.position.copy(at(s, t));
    tr.userData.fadeable = true;
    root.add(tr);
  }
  for (const [s, t] of [[8, PATH_HALF + 1.0], [27, -PATH_HALF - 1.0], [35, PATH_HALF + 1.0]] as const) {
    const l = townLamp();
    l.position.copy(at(s, t));
    l.userData.fadeable = true;
    root.add(l);
  }
  root.add(berm([W(WORKSHOP.s - 1.5, -PATH_HALF - 3), W(WORKSHOP.s - 2, 0), W(WORKSHOP.s - 1.5, PATH_HALF + 3)], 3, 0.7, 5));

  return {
    root,
    porch,
    spot,
    doorLane: { s: YARD_BACK, t: doorT },
    setDoor(open) {
      doorHinge.rotation.y = YAW.back - Math.max(0, Math.min(1, open)) * 1.75;
    },
    update() {},
  };
}
