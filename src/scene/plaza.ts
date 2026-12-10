// 광장 소품. Kenney 모델(CC0)이 있으면 그것으로, 없으면 기본 도형으로 그린다. 배치는 src/data/plaza.ts를 따른다.
// 썰매(scene/sleigh.ts)·눈더미·시계탑은 직접 만든 모형이다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLAZA_BOUNDS, PLAZA_PROPS, PLAZA_R, WORKBENCH, WORKSHOP, type PropKind } from '../data/plaza';

/** 요정을 가리면 잠시 흐려지는 큰 물체(집·공방·창고·나무·시계탑·썰매·산타·가로등) */
const FADEABLE = new Set<PropKind | 'gate'>(['gate', 'cabin', 'workshop', 'shed', 'pine', 'tree', 'clockTower', 'sleigh', 'santa', 'lamp']); // 화단(treeBed)은 낮아서 흐리게 하지 않는다
import { BENCH_SCALE, KENNEY_HOUSE_SCALE, TOWN } from '../data/townScale';
import { VILLAGE_BOUNDS, VILLAGE_PROPS, type VillageProp } from '../data/village';
import { buildCabin, kenneyProp } from './kenney';
import { createShed, createWorkbench, createWorkshopSign } from './workshop';
import { Models } from './models';
import { applySnowSurface, createPlazaDressing, type Detail } from './plazaDressing';
import { warmPool } from './winterLight';
import { createSleigh } from './sleigh';
import { createGrandTree } from './grandTree';
import { VILLAGE_TREE } from './villageTree';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}

function sleigh(): THREE.Group {
  const g = new THREE.Group();
  g.add(createSleigh());
  // 눈에 처박힌 각도(5·6장은 이 각도를 풀어 바로 세운다: game/finale.ts)
  g.rotation.z = 0.28;
  g.position.y = 0.25;
  return g;
}

function snowPile(r: number): THREE.Group {
  const g = new THREE.Group();
  const snow = mat('#f7fbff', { roughness: 1 });
  const big = mesh(new THREE.SphereGeometry(r, 20, 12), snow);
  big.scale.y = 0.38;
  g.add(big);
  for (const [x, z, s] of [[1.4, 0.9, 0.9], [-1.5, 0.6, 0.8], [0.4, -1.5, 1.0]] as const) {
    const lump = mesh(new THREE.SphereGeometry(s, 14, 10), snow, x, 0, z);
    lump.scale.y = 0.45;
    g.add(lump);
  }
  return g;
}

function santa(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.1, 16), mat('#c42b30'), 0, 0.55, 0));
  const belt = mesh(new THREE.TorusGeometry(0.47, 0.06, 6, 20), mat('#2a1d14'), 0, 0.55, 0);
  belt.rotation.x = Math.PI / 2;
  g.add(belt);
  g.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), mat('#f3cfb0'), 0, 1.38, 0));
  const beard = mesh(new THREE.ConeGeometry(0.28, 0.5, 14), mat('#f8f8f8'), 0, 1.15, 0.15);
  beard.rotation.x = Math.PI;
  g.add(beard);
  g.add(mesh(new THREE.ConeGeometry(0.3, 0.55, 16), mat('#c42b30'), 0, 1.8, -0.03));
  g.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), mat('#f8f8f8'), 0, 2.08, -0.05));
  g.rotation.y = -0.9; // 썰매 쪽을 본다
  return g;
}

function house(w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const wallH = KENNEY_HOUSE_SCALE; // 사람 집 벽 높이(문 열린 부분 = 요정 키 × 4.5보다 조금 높다)
  g.add(mesh(new THREE.BoxGeometry(w, wallH, d), mat('#c9a27a'), 0, wallH / 2, 0));
  const roof = mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), mat('#7a3a2e'), 0, wallH * 1.275, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w + 0.6, wallH * 0.55, d + 0.6);
  g.add(roof);
  const snowCap = mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), mat('#f7fbff', { roughness: 1 }), 0, wallH * 1.48, 0);
  snowCap.rotation.y = Math.PI / 4;
  snowCap.scale.set((w + 0.6) * 0.45, wallH * 0.25, (d + 0.6) * 0.45);
  g.add(snowCap);
  // 카메라 쪽(+z, +x) 벽에 문과 창
  g.add(mesh(new THREE.BoxGeometry(TOWN.doorOpening * 0.6, TOWN.doorOpening, 0.06), mat('#5a3620'), -w * 0.2, TOWN.doorOpening / 2, d / 2 + 0.03));
  g.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), mat('#d8b04a'), -w * 0.2 + TOWN.doorOpening * 0.24, TOWN.doorKnob, d / 2 + 0.1)); // 손잡이
  g.add(mesh(new THREE.BoxGeometry(w * 0.22, wallH * 0.28, 0.06), mat('#ffe6a0', { emissive: '#ffcc66', emissiveIntensity: 0.5 }), w * 0.22, wallH * 0.55, d / 2 + 0.03));
  return g;
}

/** 가운데 트리 둘레 화단: 크기·색이 조금씩 다른 둥근 돌 테두리(위에 눈) + 눈 덮인 흙 둔덕 + 트리 밑 선물 상자 */
function treeBed(r: number, models: Models): THREE.Group {
  const g = new THREE.Group();
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // 돌: 각진 공을 납작하게 눌러 바퀴처럼 둘러 놓는다(한 덩어리, 돌마다 색)
  const n = 26;
  const stones: THREE.BufferGeometry[] = [];
  const caps: THREE.BufferGeometry[] = [];
  const tones = [new THREE.Color('#8f877b'), new THREE.Color('#a29a8c'), new THREE.Color('#7f786f'), new THREE.Color('#9b8f7d')];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.05;
    const len = ((Math.PI * 2 * (r - 0.3)) / n) * (0.62 + rand() * 0.08);
    const h = 0.26 + rand() * 0.1;
    const geo = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    const sc = new THREE.Vector3(0.3 + rand() * 0.05, h, len);
    q.setFromEuler(new THREE.Euler(rand() * 0.2, -a + (rand() - 0.5) * 0.25, rand() * 0.2));
    geo.applyMatrix4(m4.compose(new THREE.Vector3(Math.cos(a) * (r - 0.3), h * 0.55, Math.sin(a) * (r - 0.3)), q, sc));
    const tone = tones[i % tones.length]!;
    const col = new Float32Array(geo.attributes.position!.count * 3);
    for (let k = 0; k < col.length; k += 3) {
      col[k] = tone.r;
      col[k + 1] = tone.g;
      col[k + 2] = tone.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    stones.push(geo);
    const cap = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.applyMatrix4(m4.compose(new THREE.Vector3(Math.cos(a) * (r - 0.3), h * 1.25, Math.sin(a) * (r - 0.3)), q, new THREE.Vector3(sc.x * 0.95, 0.09, sc.z * 0.9)));
    caps.push(cap);
  }
  const stoneMesh = new THREE.Mesh(mergeGeometries(stones)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  const snow = new THREE.MeshStandardMaterial({ color: '#f6f8fc', roughness: 1 });
  const capMesh = new THREE.Mesh(mergeGeometries(caps)!, snow);
  g.add(stoneMesh, capMesh);
  // 흙 위로 소복이 쌓인 눈 둔덕(가운데가 조금 높다)
  const mound = new THREE.Mesh(new THREE.SphereGeometry(r - 0.4, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2), snow);
  mound.scale.y = 0.55 / (r - 0.4);
  mound.position.y = 0.02;
  g.add(mound);
  // 트리 밑 선물 상자(Kenney CC0): 아래 가지 밑으로 보이게 줄기 둘레에
  const presents: [string, number, number, number, number][] = [
    ['presentA', 1.35, 0.4, 0.75, 0.3], ['presentRound', 1.6, 1.25, 0.7, 0], ['presentB', 1.3, 2.3, 0.85, -0.4], ['presentLong', 1.7, 3.2, 0.8, 0.9],
    ['presentA', 1.45, 4.1, 0.65, 0.2], ['presentB', 1.75, 5.0, 0.7, -0.2], ['presentRound', 1.3, 5.75, 0.6, 0],
  ];
  for (const [name, rr, a, k, rot] of presents) {
    const p = models.clone(name as 'presentA');
    if (!p) continue;
    p.scale.setScalar(k * 1.4);
    p.position.set(Math.cos(a) * rr, 0.32, Math.sin(a) * rr);
    p.rotation.y = rot + a;
    g.add(p);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function bench(w: number, d: number, seat = 0.45): THREE.Group {
  const g = new THREE.Group();
  const wood = mat('#7d5233');
  g.add(mesh(new THREE.BoxGeometry(w, 0.12, d), wood, 0, seat, 0));
  g.add(mesh(new THREE.BoxGeometry(w, seat * 0.9, 0.1), wood, 0, seat * 1.6, -d / 2 + 0.05));
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) g.add(mesh(new THREE.BoxGeometry(0.12, seat, d * 0.9), mat('#2f3340'), x, seat / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(w, 0.08, d), mat('#f7fbff', { roughness: 1 }), 0, seat + 0.1, 0)); // 소복한 눈
  return g;
}

function clockTower(): THREE.Group {
  // 광장 시계탑(랜드마크): 돌 기둥 + 시계 네 면 + 눈 덮인 뾰족 지붕
  const g = new THREE.Group();
  const stone = mat('#b9a38a');
  g.add(mesh(new THREE.BoxGeometry(2.2, 6.4, 2.2), stone, 0, 3.2, 0));
  g.add(mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), mat('#8a7560'), 0, 6.5, 0));
  const face = mat('#fff8e6', { emissive: '#ffe9b0', emissiveIntensity: 0.4 });
  const hand = mat('#2a2522');
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const f = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 24), face, Math.sin(a) * 1.12, 5.4, Math.cos(a) * 1.12);
    f.rotation.set(Math.PI / 2, a, 0, 'YXZ'); // 원판 축을 바깥(sin a, 0, cos a)으로
    g.add(f);
    const h1 = mesh(new THREE.BoxGeometry(0.06, 0.45, 0.04), hand, Math.sin(a) * 1.17, 5.55, Math.cos(a) * 1.17);
    h1.rotation.y = a;
    g.add(h1);
    const h2 = mesh(new THREE.BoxGeometry(0.32, 0.06, 0.04), hand, Math.sin(a) * 1.17 + Math.cos(a) * 0.14, 5.4, Math.cos(a) * 1.17 - Math.sin(a) * 0.14);
    h2.rotation.y = a;
    g.add(h2);
  }
  const roof = mesh(new THREE.ConeGeometry(1.9, 2.2, 4), mat('#7a3a2e'), 0, 7.75, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  const cap = mesh(new THREE.ConeGeometry(1.2, 1.2, 4), mat('#f7fbff', { roughness: 1 }), 0, 8.25, 0);
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  return g;
}

function pine(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 8), mat('#6b4428'), 0, 0.3, 0));
  [[1.0, 1.4, 1.0], [0.75, 1.2, 1.9], [0.45, 1.0, 2.7]].forEach(([r, h, y]) => g.add(mesh(new THREE.ConeGeometry(r!, h!, 10), mat('#2f6b4a'), 0, y!, 0)));
  return g;
}

/**
 * 사람 가로등: 눈 바닥 ~ 등불 가운데 = 요정 키 × 7. 기둥은 굵기를 따로(지름 = 요정 키 × 0.2) 정해 가늘고 높게.
 * 받침 · 가는 기둥 · 장식 고리 · 등불 상자(빛나는 유리) · 눈 얹힌 갓
 */
export function townLamp(): THREE.Group {
  const g = new THREE.Group();
  const iron = mat('#2f3340', { roughness: 0.6, metalness: 0.3 });
  const top = TOWN.lampLight;
  const r = TOWN.lampPoleDiameter / 2;
  g.add(mesh(new THREE.CylinderGeometry(r * 2.2, r * 2.8, 0.55, 12), iron, 0, 0.275, 0)); // 받침
  g.add(mesh(new THREE.CylinderGeometry(r * 0.8, r, top - 0.9, 10), iron, 0, 0.55 + (top - 0.9 - 0.55) / 2 + 0.275, 0));
  const ring = mesh(new THREE.TorusGeometry(r * 2, r * 0.35, 6, 14), iron, 0, top - 0.75, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const glass = mat('#fff1c2', { emissive: '#ffd98a', emissiveIntensity: 1.3 });
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.62, 0.42), glass, 0, top, 0));
  for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), iron, x, top, z));
  const cap = mesh(new THREE.ConeGeometry(0.42, 0.34, 4), iron, 0, top + 0.5, 0);
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  const snow = mesh(new THREE.ConeGeometry(0.3, 0.16, 4), mat('#f7fbff', { roughness: 1 }), 0, top + 0.62, 0);
  snow.rotation.y = Math.PI / 4;
  g.add(snow);
  const pool = warmPool(3.4);
  pool.position.y = 0.025;
  g.add(pool);
  return g;
}

/**
 * 가운데 큰 마을 트리: 4장 할머니네 트리와 같은 방식(scene/grandTree.ts)으로 다시 지었다(2026-12-04 사용자 결정) —
 * 돌려난 가지·솔잎 다발·가지 위 눈·유리 공·사탕 지팡이·리본·금 구슬 줄·전구 줄 셋·입체 별. 광장 트리는 처음부터 불이 켜져 있다.
 */
function plazaTree(detail: Detail): THREE.Object3D {
  const t = createGrandTree({
    low: detail === 'low',
    height: VILLAGE_TREE.height,
    baseR: VILLAGE_TREE.baseR,
    bottom: 1.2,
    wires: [
      { color: 'yellow', off: '#4a3d1e' },
      { color: 'red', off: '#4a1f1c' },
      { color: 'blue', off: '#1f3347' },
    ],
  });
  t.setLit(1);
  // 광장은 가로등·창 불빛이 이미 밝다: 트리 앞 따뜻한 빛은 은은하게
  t.group.traverse((o) => {
    const l = o as THREE.PointLight;
    if (l.isPointLight) l.intensity = detail === 'low' ? 0 : 10;
  });
  t.group.name = 'villageTree';
  return t.group;
}

/** 마을 거리 끝 대문(그 장으로 가는 길, 닫혀 있다): 돌기둥 둘·돌 아치·나무 문 두 짝. 겉모습은 Godot판이 본(웹판은 놀이 확인용) */
function streetGate(w: number): THREE.Group {
  const g = new THREE.Group();
  const stone = mat('#a7a198', { roughness: 0.95 });
  const wood = mat('#7a4a2a', { roughness: 0.9 });
  const snow = mat('#f6f8fc', { roughness: 1 });
  const half = w / 2;
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(1.1, 4.6, 1.1), stone, s * (half - 0.55), 2.3, 0));
    g.add(mesh(new THREE.BoxGeometry(1.25, 0.25, 1.25), snow, s * (half - 0.55), 4.72, 0));
  }
  // 반원 아치(돌 조각 11개)
  const r = half - 0.55;
  for (let i = 0; i <= 10; i++) {
    const a = (Math.PI * i) / 10;
    const b = mesh(new THREE.BoxGeometry(0.9, 0.7, 1.0), stone, Math.cos(a) * r, 4.6 + Math.sin(a) * r * 0.55, 0);
    b.rotation.z = a - Math.PI / 2;
    g.add(b);
  }
  for (const s of [-1, 1]) {
    const leaf = mesh(new THREE.BoxGeometry(r - 0.05, 3.6, 0.18), wood, s * (r / 2), 1.8, 0);
    g.add(leaf);
  }
  return g;
}

function build(p: VillageProp, models: Models, lampLights: { n: number; max: number }, detail: Detail): THREE.Object3D {
  switch (p.kind) {
    case 'gate': return streetGate(p.w ?? 10);
    case 'sleigh': return scaled(sleigh(), 1.8); // 산타 썰매: 산타(사람 어른)가 앉을 크기
    case 'snowPile': return scaled(snowPile(2.2), ((p.r ?? 2.2) / 2.2) * 1.25); // 썰매 앞이 처박힌 눈둑
    case 'santa': return scaled(santa(), 2.05); // 사람 어른: 요정 키의 약 4배
    case 'clockTower': return scaled(clockTower(), 2.5); // 집(약 12)보다 높은 랜드마크
    case 'tree': return plazaTree(detail); // 가운데 큰 마을 트리 약 9.6(공방 지붕보다 높게, 4장 트리와 같은 방식)
    case 'treeBed': return treeBed(p.r ?? 3.2, models); // 트리 둘레 돌 턱 화단
    // 마을 거리의 작은 소나무는 r로 크기를 줄인다(광장 것 r 2.9 = 5.4배)
    case 'pine': return kenneyProp(models, p.x + p.z > 0 ? 'treeSnowB' : 'treeSnowA', (5.4 * (p.r ?? 2.9)) / 2.9) ?? scaled(pine(), (3.4 * (p.r ?? 2.9)) / 2.9);
    case 'cabin': {
      // 집 모양은 회전 전 기준(앞 = +z)으로 만들고, 배치 때 rotY로 돌린다. 통나무는 중간 밝기 갈색으로
      const cells = p.cells ?? 2;
      // 마을 꾸밈: 집마다 창 모양·굴뚝 자리·전구 차례·통나무 색이 조금씩 다르다(이름으로 정해 늘 같다)
      const seed = p.seed ?? [...p.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
      const tint = ['#d8c2ad', '#e2c6a8', '#cdb9a8', '#dcbfa2'][seed % 4]!;
      return buildCabin(models, { depth: cells, wreath: true, scale: KENNEY_HOUSE_SCALE, tint, village: { seed, low: detail === 'low' } }) ?? house(2 * KENNEY_HOUSE_SCALE, cells * KENNEY_HOUSE_SCALE);
    }
    case 'bench': return townBench(models);
    case 'workshop': {
      // 요정 공방: 요정 크기 통나무집(문 = 요정 키의 약 2.1배), 창은 따뜻한 노랑, 통나무는 중간 밝기 갈색
      const ws = buildCabin(models, { depth: 2, wreath: true, scale: WORKSHOP.scale, knob: WORKSHOP.knob, warm: '#ffd463', tint: '#dcc4ae', village: { seed: 11, low: detail === 'low' } }) ?? house(2 * WORKSHOP.scale, 2 * WORKSHOP.scale);
      const sign = createWorkshopSign();
      sign.position.set(-WORKSHOP.scale / 2, WORKSHOP.scale * 0.93, 1.2 * WORKSHOP.scale + 0.25);
      const g = new THREE.Group();
      g.add(ws, sign);
      return g;
    }
    case 'workbench': {
      const g = createWorkbench(WORKBENCH.w, WORKBENCH.d, WORKBENCH.h);
      return g;
    }
    case 'shed': return createShed(p.w ?? 3.4, p.d ?? 2.4);
    case 'snowman': return kenneyProp(models, 'snowman', 1.5) ?? snowPile(0.5); // 요정 키보다 조금 크게
    case 'candyCane': return kenneyProp(models, 'candyCane', 2.6) ?? new THREE.Group(); // 요정 키쯤
    case 'lamp': {
      const g = townLamp();
      // 빛은 세 개까지만, 낮음 품질에서는 없음(점광원이 0장 낮음 FPS를 가장 많이 깎았다: 5.9 → 11.4). 바닥 빛 웅덩이는 남긴다
      if (lampLights.n++ < lampLights.max) {
        const light = new THREE.PointLight('#ffd98a', 14, 13, 1.6);
        light.position.y = TOWN.lampLight;
        g.add(light);
      }
      return g;
    }
  }
}

/** 사람 벤치: 앉는 면 = 요정 어깨~정수리, 폭 = 요정 키 × 3.6(폭과 높이 배율을 따로) */
export function townBench(models: Models): THREE.Object3D {
  const k = models.clone('bench');
  if (!k) return bench(TOWN.benchWidth, 0.64 * BENCH_SCALE.z, TOWN.benchSeat);
  k.scale.set(BENCH_SCALE.x, BENCH_SCALE.y, BENCH_SCALE.z);
  return k;
}

function scaled<T extends THREE.Object3D>(o: T, k: number): T {
  o.scale.multiplyScalar(k);
  return o;
}

/** village: 마을 거리 넷을 연 광장(0장, data/village). 아니면 옛 광장(5·6장·제목 화면) */
export function createPlaza(models: Models = Models.none(), detail: Detail = 'normal', village = false): THREE.Group {
  const root = new THREE.Group();
  const B = village ? VILLAGE_BOUNDS : PLAZA_BOUNDS;
  const w = B.maxX - B.minX;
  const d = B.maxZ - B.minZ;

  // 다져진 광장 바닥(밝은 크림빛 눈)과 그 바깥의 푹 쌓인 눈밭(조금 더 푸르다): 화면 끝에 빈 공간이 보이지 않게
  const groundMat = mat('#fbf8f2', { roughness: 0.95 });
  // 둥근 광장 바닥(돌 포장 위 다져진 눈)
  const ground = mesh(new THREE.CylinderGeometry(PLAZA_R + 0.2, PLAZA_R + 0.2, 0.4, 72), groundMat, 0, -0.2, 0);
  ground.userData.flat = true;
  root.add(ground);
  const apronMat = mat('#e6edf6', { roughness: 1 });
  const apron = mesh(new THREE.PlaneGeometry(w + 80, d + 80), apronMat, (B.maxX + B.minX) / 2, 0.001, (B.maxZ + B.minZ) / 2);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.userData.flat = true;
  root.add(apron);

  // 둘레 눈둑은 plazaDressing(골목 입구는 비운다)

  // 눈결(Poly Haven Snow 02)은 불러오는 대로 입힌다. 실패하면 단색 그대로
  void applySnowSurface([{ mat: groundMat, w, d }, { mat: apronMat, w: w + 80, d: d + 80 }], import.meta.env.BASE_URL, detail);
  root.add(createPlazaDressing(models, import.meta.env.BASE_URL, detail, village));

  const lampLights = { n: 0, max: detail === 'low' ? 0 : 3 };
  for (const p of village ? VILLAGE_PROPS : PLAZA_PROPS) {
    const o = build(p, models, lampLights, detail);
    o.position.x = p.x;
    o.position.z = p.z;
    if (p.rotY) o.rotation.y += p.rotY;
    o.name = p.id;
    // 사람 크기의 큰 물체: 요정을 가리면 잠시 흐리게(game/occlusionFade)
    if (FADEABLE.has(p.kind)) o.userData.fadeable = true;
    root.add(o);
  }
  return root;
}
