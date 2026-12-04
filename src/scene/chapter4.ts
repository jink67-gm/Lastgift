// 4장 공간 그리기: 눈 덮인 담장길 → 정원 담장·정원문(너머로 불 꺼진 트리 꼭대기) → 할머니네 정원.
// 트리(전구 줄 셋 + 꼭대기 별), 공구 창고, 눈에 묻힌 연장선·눈더미·퓨즈 플러그, 집 앞 콘센트, 트리 밑동 이음 상자,
// 스위치 둘(scene/ch4Props.ts), 트리에서 떨어져 눈에 반쯤 묻힌 장식 공, 할머니의 삼각대 사진기.
// 배치는 src/data/chapter4.ts만 따른다(판정과 같은 값).
import * as THREE from 'three';
import {
  CH4_START,
  GARDEN,
  GARDEN_PROPS,
  GARDEN_WALL,
  GRANDMA_HOUSE,
  LANE_HALF,
  BREAK_MOUND,
  CORD_PATH,
  DEAD_BULB,
  JUNCTION,
  MOUNDS,
  ORNAMENTS,
  OUTLET,
  SHED,
  SWITCHES,
  TREE,
  TRIPOD,
  W,
  WIRES,
  type SwitchId,
  type WireColor,
} from '../data/chapter4';
import { YAW } from '../data/lane';
import { kenneyProp } from './kenney';
import type { Models } from './models';
import { townBench, townLamp } from './plaza';
import { leaningSled } from './chapter3';
import { berm, contactShadow, footprints, packedPath, roundedBox, type Detail } from './plazaDressing';
import { warmPool } from './winterLight';
import { drawHouseStamp } from '../ui/envelope';
import { grandmaHouse } from './grandmaHouse';
import { createGrandTree, type GrandTree } from './grandTree';
import { cordView, fusePlug, junctionBox, outletPost, snowMound, switchPost, toolShed, type CordView } from './ch4Props';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const snowMat = std('#f4f7fc', { roughness: 1 });
export const WIRE_HEX: Record<WireColor, string> = { red: '#e0342f', blue: '#2f6fd0', yellow: '#f0c020' };

const at = (s: number, t: number, y = 0) => {
  const p = W(s, t);
  return new THREE.Vector3(p.x, y, p.z);
};

/** 돌담 한 칸(길 좌표 a → b), 높이 h, 위에 눈 */
function stoneWall(a: { s: number; t: number }, b: { s: number; t: number }, h: number, thick = 0.6): THREE.Group {
  const g = new THREE.Group();
  const pa = at(a.s, a.t), pb = at(b.s, b.t);
  const len = pa.distanceTo(pb);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), std('#a9a39a', { roughness: 0.95 }));
  wall.position.y = h / 2;
  g.add(wall);
  // 돌 줄눈(가로 띠)
  for (let y = 0.6; y < h - 0.2; y += 0.7) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.05, thick + 0.02), std('#8d877e'));
    band.position.y = y;
    g.add(band);
  }
  const cap = new THREE.Mesh(roundedBox(len + 0.1, 0.28, thick + 0.3), snowMat);
  cap.position.y = h + 0.1;
  g.add(cap);
  g.position.copy(pa.clone().add(pb).multiplyScalar(0.5));
  g.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x);
  g.userData.fadeable = true;
  return g;
}

/** 생울타리(둥근 덤불 줄) */
function hedge(a: { s: number; t: number }, b: { s: number; t: number }, h = 1.9): THREE.Group {
  const g = new THREE.Group();
  const pa = at(a.s, a.t), pb = at(b.s, b.t);
  const len = pa.distanceTo(pb);
  const body = new THREE.Mesh(roundedBox(len, h, 1.1), std('#3f6a4a', { roughness: 1 }));
  body.position.y = h / 2;
  g.add(body);
  const cap = new THREE.Mesh(roundedBox(len + 0.05, 0.3, 1.2), snowMat);
  cap.position.y = h;
  g.add(cap);
  g.position.copy(pa.clone().add(pb).multiplyScalar(0.5));
  g.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x);
  g.userData.fadeable = true;
  return g;
}

export type Tree = GrandTree;

/**
 * 큰 트리: 직접 만든 전나무(scene/grandTree.ts) — 돌려난 가지·솔잎 다발·가지 위 눈·매단 유리 공·사탕 지팡이·리본·금 구슬 줄·전구 줄 셋·입체 별.
 * 불이 꺼져 있을 때도 트리로 읽히게 장식·눈은 늘 보이고, 전구는 어두운 유리알로 있다.
 */
function bigTree(low: boolean): Tree {
  const t = createGrandTree({
    low,
    height: TREE.height,
    baseR: 2.45, // 가지 끝까지(단자 2.9 안쪽)
    bottom: 1.35, // 아래 가지(단자 표시판 위)
    wires: WIRES.map((w) => ({ color: w.color, off: '#' + new THREE.Color(WIRE_HEX[w.color]).multiplyScalar(0.28).getHexString() })),
  });
  t.group.add(contactShadow(7, 7, 0.32));
  return t;
}

/** 트리에서 떨어져 눈에 반쯤 묻힌 장식 공(트리에 달린 공과 같은 크기)(금빛 꼭지·고리·가운데 띠·반짝 하이라이트), 옆으로 기울어 꼭지가 눈 밖으로 */
function buriedOrnament(r: number, color: string, seed: number): THREE.Group {
  const g = new THREE.Group();
  const ball = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.55, envMapIntensity: 1.2 }));
  ball.add(glass);
  const gold = std('#d9b85a', { roughness: 0.28, metalness: 0.85 });
  // 가운데 금빛 띠 + 띠 위아래 가는 줄
  const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * 0.07, 8, 40), gold);
  band.rotation.x = Math.PI / 2;
  ball.add(band);
  for (const k of [-0.32, 0.32]) {
    const rr = Math.sqrt(1 - k * k) * r * 1.005;
    const line = new THREE.Mesh(new THREE.TorusGeometry(rr, r * 0.025, 6, 36), std('#f4f1e8', { roughness: 0.3, metalness: 0.3 }));
    line.rotation.x = Math.PI / 2;
    line.position.y = k * r;
    ball.add(line);
  }
  // 꼭지(골 진 금속 마개) + 고리
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.28, r * 0.28, 12), gold);
  cap.position.y = r * 1.0;
  ball.add(cap);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(r * 0.13, r * 0.035, 6, 16), gold);
  loop.position.y = r * 1.24;
  ball.add(loop);
  // 반짝 하이라이트(밤에도 유리 공으로 읽히게)
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
  shine.scale.set(1, 0.55, 0.3);
  shine.position.set(-r * 0.42, r * 0.55, r * 0.68);
  shine.lookAt(new THREE.Vector3(-r, r * 1.3, r * 1.6));
  ball.add(shine);
  // 떨어져 박힌 듯 기울인다(꼭지는 눈 밖)
  ball.rotation.set(0.25 * Math.sin(seed * 2.1), seed * 1.7, 0.55 + 0.2 * Math.cos(seed));
  ball.position.y = r * 0.4;
  g.add(ball);
  // 둘레 눈 둔덕(부드러운 언덕) + 튀어 오른 눈덩이 몇 개
  const drift = new THREE.Mesh(new THREE.SphereGeometry(r * 1.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), snowMat);
  drift.scale.set(1, 0.36, 1);
  g.add(drift);
  for (let i = 0; i < 4; i++) {
    const a = seed * 3 + i * 1.7;
    const lump = new THREE.Mesh(new THREE.SphereGeometry(r * (0.16 + 0.05 * (i % 2)), 8, 6), snowMat);
    lump.scale.y = 0.6;
    lump.position.set(Math.cos(a) * r * 1.45, r * 0.05, Math.sin(a) * r * 1.45);
    g.add(lump);
  }
  g.add(contactShadow(r * 3.2, r * 3.2, 0.22));
  return g;
}

/** 정원 살림 하나(Kenney 모형이 없으면 단순한 모양) */
function gardenProp(models: Models, kind: (typeof GARDEN_PROPS)[number]['kind'], seed: number): THREE.Object3D | null {
  switch (kind) {
    case 'bench': {
      const g = new THREE.Group();
      const b = townBench(models);
      g.add(b);
      const snow = new THREE.Mesh(roundedBox(1.9, 0.1, 0.5), snowMat);
      snow.position.y = 0.95;
      g.add(snow);
      g.add(contactShadow(2.4, 1.2, 0.25));
      return g;
    }
    case 'snowman':
      return kenneyProp(models, 'snowman', 2.6);
    case 'sled':
      return leaningSled();
    case 'snowPile':
      return kenneyProp(models, 'snowPile', 3.0);
    case 'lantern': {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8), std('#3a3530'));
      post.position.y = 0.55;
      g.add(post);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb84a', emissiveIntensity: 1.3 }));
      box.position.y = 1.3;
      g.add(box);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 4), std('#3a3530'));
      roof.position.y = 1.62;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.12, 4), snowMat);
      cap.position.y = 1.7;
      cap.rotation.y = Math.PI / 4;
      g.add(cap);
      const pool = warmPool(1.6);
      pool.position.y = 0.006;
      g.add(pool);
      return g;
    }
    case 'feeder': {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 8), std('#6a4a32'));
      post.position.y = 0.8;
      g.add(post);
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.42), std('#b5703f'));
      house.position.y = 1.75;
      g.add(house);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.3, 4), std('#a33a32'));
      roof.position.y = 2.08;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      const snow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.14, 4), snowMat);
      snow.position.y = 2.2;
      snow.rotation.y = Math.PI / 4;
      g.add(snow);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), std('#2a1d14'));
      hole.position.set(0, 1.78, 0.215);
      g.add(hole);
      return g;
    }
    case 'presents': {
      const g = new THREE.Group();
      const names = ['presentA', 'presentRound', 'presentB'] as const;
      names.forEach((n, i) => {
        const o = kenneyProp(models, n, 1.4 + 0.3 * ((i + seed) % 2));
        if (!o) return;
        const a = i * 2.1 + seed;
        o.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
        o.rotation.y = a;
        g.add(o);
      });
      return g;
    }
  }
}

/** 할머니의 삼각대 사진기(타이머 등이 깜박인다) */
export function tripodCamera(): THREE.Group {
  const g = new THREE.Group();
  const lampMat = new THREE.MeshStandardMaterial({ color: '#552222', emissive: '#ff3a2a', emissiveIntensity: 0 });
  const timerLamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), lampMat);
  timerLamp.position.set(-0.18, 2.62, 0.18);
  timerLamp.name = 'timerLamp';
  g.add(timerLamp);
  const legM = std('#3b3f4a');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), legM);
    leg.position.set(Math.cos(a) * 0.35, 1.15, Math.sin(a) * 0.35);
    leg.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
    g.add(leg);
  }
  const body = new THREE.Mesh(roundedBox(0.6, 0.42, 0.34), std('#2a2d35'));
  body.position.y = 2.45;
  g.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 14), std('#15171c'));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 2.45, 0.26);
  g.add(lens);
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.06), std('#f2f2f2'));
  flash.position.set(0.16, 2.7, 0.05);
  g.add(flash);
  return g;
}

export interface Ch4Scene {
  root: THREE.Group;
  tree: Tree;
  /** 정원문(0 닫힘 ~ 1 열림) */
  setGate(open: number): void;
  /** 스위치: 켜짐, 누를 수 있음(전기가 왔다), 표시등(콘센트에 꽂혔다) */
  setSwitch(id: SwitchId, on: boolean, ready: boolean, live?: boolean): void;
  shed: ReturnType<typeof toolShed>;
  cord: CordView;
  /** 연장선이 지나는 길(월드, 플러그 → 이음 상자) */
  cordPath: THREE.Vector3[];
  plug: ReturnType<typeof fusePlug>;
  mounds: ReturnType<typeof snowMound>[];
  outlet: ReturnType<typeof outletPost>;
  /** 콘센트 꽂는 구멍(월드) */
  socket: THREE.Vector3;
  junction: ReturnType<typeof junctionBox>;
  /** 나간 전구 번호와 자리(월드) */
  deadBulb: { i: number; p: THREE.Vector3 };
  /** 할머니 사진기(월드, 05d 사진 장면) */
  tripod: THREE.Vector3;
  /** 삼각대 사진기 타이머 등 */
  setTimerLamp(on: boolean): void;
  update(t: number): void;
}

export function createChapter4Scene(models: Models, base: string, detail: Detail): Ch4Scene {
  const root = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), std('#eef2f8', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.copy(at(16, 0, -0.01));
  ground.userData.flat = true;
  root.add(ground);

  // 다진 눈길: 담장길 → 정원문 → 트리 앞
  root.add(packedPath(base, detail, { width: 2.2, points: [W(-5, 0), W(6, 0.3), W(GARDEN_WALL.s, 0), W(17.5, -1.8), W(TREE.s - 4.6, 0)] }));
  root.add(footprints([W(-4.5, -0.4), W(-2, 0.3), W(2, -0.2)]));

  // 담장길: 왼쪽 돌담, 오른쪽 생울타리
  root.add(stoneWall({ s: -6, t: -LANE_HALF - 0.3 }, { s: GARDEN_WALL.s, t: -LANE_HALF - 0.3 }, 2.0));
  root.add(hedge({ s: -6, t: LANE_HALF + 0.5 }, { s: GARDEN_WALL.s, t: LANE_HALF + 0.5 }));
  root.add(berm([W(-6.6, -LANE_HALF - 1), W(-7, 0), W(-6.6, LANE_HALF + 1)], 2.6, 0.6, 9));

  // 정원 담장(사람 키 가까이, 요정보다 훨씬 높다) + 정원문(나무 두 짝, 안쪽으로 열린다)
  const gw = GARDEN_WALL;
  root.add(stoneWall({ s: gw.s, t: -GARDEN.half }, { s: gw.s, t: gw.gate[0] }, gw.height));
  root.add(stoneWall({ s: gw.s, t: gw.gate[1] }, { s: gw.s, t: GARDEN.half }, gw.height));
  const leaves: THREE.Group[] = [];
  for (const [i, t] of gw.gate.entries()) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, gw.height + 0.6, 0.7), std('#9c8d76'));
    post.position.copy(at(gw.s, t + (i === 0 ? -0.35 : 0.35), (gw.height + 0.6) / 2));
    root.add(post);
    const cap = new THREE.Mesh(roundedBox(0.85, 0.2, 0.85), snowMat);
    cap.position.copy(at(gw.s, t + (i === 0 ? -0.35 : 0.35), gw.height + 0.7));
    root.add(cap);
    const hinge = new THREE.Group();
    hinge.position.copy(at(gw.s, t));
    // 왼쪽 문짝은 +t로, 오른쪽 문짝은 -t로 뻗는다(닫힘). 열면 정원 안쪽(+s)으로 젖혀진다
    hinge.rotation.y = YAW.back + (i === 0 ? 0 : Math.PI);
    const w = (gw.gate[1] - gw.gate[0]) / 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, gw.height * 0.8, 0.1), std('#7a4a2a'));
    leaf.position.set(w / 2, gw.height * 0.42, 0);
    hinge.add(leaf);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12), std('#c9a24a', { metalness: 0.5 }));
    ring.position.set(w - 0.2, gw.height * 0.45, 0.07);
    hinge.add(ring);
    root.add(hinge);
    leaves.push(hinge);
  }
  // 정원 양옆 생울타리, 뒤 할머니네 집
  root.add(hedge({ s: GARDEN.front, t: -GARDEN.half - 0.4 }, { s: GARDEN.back, t: -GARDEN.half - 0.4 }, 2.3));
  root.add(hedge({ s: GARDEN.front, t: GARDEN.half + 0.4 }, { s: GARDEN.back, t: GARDEN.half + 0.4 }, 2.3));
  const house = grandmaHouse();
  house.group.position.copy(at(GRANDMA_HOUSE.s, GRANDMA_HOUSE.t));
  house.group.rotation.y = YAW.back;
  house.group.userData.fadeable = true;
  root.add(house.group);

  // 트리 + 단자 + 자리 표시
  const tree = bigTree(detail === 'low');
  tree.group.position.copy(at(TREE.s, TREE.t));
  // 꼭대기 별이 할머니 사진기를 정면으로 본다(옆에서 보면 얇은 판으로 보인다)
  {
    const d = at(TRIPOD.s, TRIPOD.t).sub(at(TREE.s, TREE.t));
    tree.group.rotation.y = Math.atan2(d.x, d.z);
  }
  root.add(tree.group);
  // 공구 창고(문은 사진기 쪽을 본다)
  const shed = toolShed(SHED.w, SHED.d);
  shed.group.position.copy(at(SHED.s, SHED.t));
  shed.group.rotation.y = YAW.back;
  root.add(shed.group);
  // 집 앞 바깥 콘센트(얼굴은 트리·사진기 쪽)
  const outlet = outletPost();
  outlet.group.position.copy(at(OUTLET.s, OUTLET.t));
  outlet.group.rotation.y = YAW.back + 0.35;
  root.add(outlet.group);
  outlet.group.updateMatrixWorld(true);
  const socket = outlet.socket.clone().applyMatrix4(outlet.group.matrixWorld);
  // 트리 밑동 이음 상자(줄기 쪽을 등진다)
  const junction = junctionBox(WIRES.map((w) => WIRE_HEX[w.color]));
  junction.group.position.copy(at(JUNCTION.s, JUNCTION.t));
  {
    const d = at(JUNCTION.s, JUNCTION.t).sub(at(TREE.s, TREE.t));
    junction.group.rotation.y = Math.atan2(d.x, d.z);
  }
  root.add(junction.group);
  // 연장선·플러그·눈더미
  const cordPath = CORD_PATH.map((p, i) => at(p.s, p.t, i === CORD_PATH.length - 1 ? 0.12 : 0.04));
  const cord = cordView(cordPath, CORD_PATH.findIndex((p) => p.s === MOUNDS[BREAK_MOUND]!.s && p.t === MOUNDS[BREAK_MOUND]!.t));
  root.add(cord.group);
  const plug = fusePlug();
  root.add(plug.group);
  const mounds = MOUNDS.map((m, i) => {
    const v = snowMound(m.r, i * 2.3 + 1);
    v.group.position.copy(at(m.s, m.t));
    root.add(v.group);
    return v;
  });
  // 나간 전구: 요정이 서는 자리 앞 낮은 가지의 파란 전구
  tree.group.updateMatrixWorld(true);
  const deadI = tree.nearestBulb('blue', at(DEAD_BULB.s + 0.9, DEAD_BULB.t - 0.2, DEAD_BULB.y), 2.4);
  tree.setDead(deadI);
  const deadBulb = { i: deadI, p: tree.bulbAt(deadI) };

  // 스위치 둘(땅속 관이 트리 쪽으로)
  const sw = {} as Record<SwitchId, ReturnType<typeof switchPost>>;
  for (const id of ['A', 'B'] as SwitchId[]) {
    const p = switchPost();
    p.group.position.copy(at(SWITCHES[id].s, SWITCHES[id].t));
    p.group.rotation.y = YAW.back;
    p.group.scale.setScalar(1.3);
    root.add(p.group);
    sw[id] = p;
  }

  // 반쯤 묻힌 장식, 삼각대 사진기, 다 쓴 수리 상자
  ORNAMENTS.forEach((o, i) => {
    const m = buriedOrnament(o.r, o.color, i + 1);
    m.position.copy(at(o.s, o.t));
    root.add(m);
  });
  const tri = tripodCamera();
  tri.position.copy(at(TRIPOD.s, TRIPOD.t));
  const look = at(TREE.s, TREE.t).sub(at(TRIPOD.s, TRIPOD.t));
  tri.rotation.y = Math.atan2(look.x, look.z);
  root.add(tri);
  const box = new THREE.Group();
  const boxBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.6), std('#2f9a4a'));
  boxBody.position.y = 0.25;
  box.add(boxBody);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.6), std('#2f9a4a'));
  lid.position.set(0, 0.6, -0.3);
  lid.rotation.x = -1.2;
  box.add(lid);
  // 상자 앞면: 봉투와 같은 집 그림 도장
  const stampCv = document.createElement('canvas');
  stampCv.width = stampCv.height = 96;
  const sg = stampCv.getContext('2d');
  if (sg) {
    sg.fillStyle = '#2f9a4a';
    sg.fillRect(0, 0, 96, 96);
    drawHouseStamp(sg, 48, 48, 1.15, '#f6ead8');
  }
  const stampTex = new THREE.CanvasTexture(stampCv);
  stampTex.colorSpace = THREE.SRGBColorSpace;
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: stampTex }));
  stamp.position.set(0, 0.26, 0.305);
  box.add(stamp);
  box.position.set(CH4_START.box.x, 0, CH4_START.box.z);
  box.rotation.y = YAW.back + 0.3;
  root.add(box);

  // 정원 살림: 벤치·눈사람·썰매·등·새 모이통·눈 더미·트리 뒤 선물
  for (const gp of GARDEN_PROPS) {
    const o = gardenProp(models, gp.kind, gp.s);
    if (!o) continue;
    o.position.add(at(gp.s, gp.t));
    o.rotation.y += YAW.back + (gp.yaw ?? 0);
    root.add(o);
  }

  // 바깥: 나무·가로등
  for (const [s, t, n] of [[-2, -8, 'treeSnowA'], [6, 8, 'treeSnowB'], [20, -14, 'treeSnowB'], [30, 14, 'treeSnowA'], [36, -13, 'treeSnowA']] as const) {
    const tr = kenneyProp(models, n, 4.2);
    if (!tr) continue;
    tr.position.copy(at(s, t));
    tr.userData.fadeable = true;
    root.add(tr);
  }
  for (const [s, t] of [[4, LANE_HALF + 1.6], [7, -LANE_HALF - 1.2]] as const) {
    const l = townLamp();
    l.position.copy(at(s, t));
    l.userData.fadeable = true;
    root.add(l);
  }

  let lastT = 0;
  return {
    root,
    tree,
    shed,
    cord,
    cordPath,
    plug,
    mounds,
    outlet,
    socket,
    junction,
    deadBulb,
    tripod: at(TRIPOD.s, TRIPOD.t, 2.45),
    setTimerLamp(on) {
      const m = tri.getObjectByName('timerLamp') as THREE.Mesh;
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.4 : 0;
    },
    setGate(open) {
      leaves.forEach((h, i) => (h.rotation.y = YAW.back + (i === 0 ? open * 1.5 : Math.PI - open * 1.5)));
    },
    setSwitch(id, on, ready, live = ready) {
      sw[id].set(on, ready, live);
    },
    update(t) {
      house.update(Math.max(0, t - lastT));
      lastT = t;
    },
  };
}
