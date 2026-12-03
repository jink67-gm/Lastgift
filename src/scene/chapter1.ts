// 1장 공간 그리기: 돌 아치 → 우편함 골목(양옆 집·우편함 무늬·화분) → 낮은 담 안 유나네 앞마당·창가.
// 배치는 src/data/chapter1.ts만 따른다(판정과 같은 값). 사람(유나·지우)은 사용자 에셋을 받아 넣는다(지금은 창가에 실루엣 자리만).
import * as THREE from 'three';
import { drawPerson, YUNA_2D } from '../ui/people2d';
import { drawWhale, onWhaleArt } from '../ui/storybook';
import {
  ARCH,
  CH1_HOUSES,
  HOUSE_HALF,
  HOUSE_SCALE,
  YUNA_HOME,
  LANE_HALF,
  LOW_WALL_H,
  W,
  YAW,
  YUNA_WINDOW,
  COVERS,
  YARD_BENCH,
  GARDEN_PATH,
  DOORBELL,
  DELIVERY_MAT,
  GIFT_OFFSETS,
  PORCH,
  PORCH_SWITCH,
  PORCH_CANOPY,
  PORCH_STEPS,
  BUCKET,
  GATES,
  GATE_HALF,
  LANDMARKS,
  LOW_WALLS,
  STREETS,
  STREET_FENCES,
  YUNA_FENCES,
  type YardGate,
  doorOf,
  gateOf,
  mailboxOf,
  potOf,
  type Ch1House,
  type MailSymbol,
  type PotKind,
} from '../data/chapter1';
import { MAILBOX_SCALE, TOWN } from '../data/townScale';
import type { Models } from './models';
import { createYuna, type YunaAvatar } from './yuna';
import { alleyHouse, berm, contactShadow, edgeFence, footprints, packedPath, roundedBox, stoneWall } from './plazaDressing';
import { townLamp } from './plaza';
import { kenneyProp } from './kenney';
import { warmPool } from './winterLight';
import { createVillageTree } from './villageTree';
import type { Detail } from './plazaDressing';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const SNOW = '#f4f7fc';
const snowMat = std(SNOW, { roughness: 1 });

const at = (s: number, t: number, y = 0) => {
  const p = W(s, t);
  return new THREE.Vector3(p.x, y, p.z);
};
/** 문 앞 1.2(문 앞 빛 웅덩이 자리) */
const housePointAhead = (h: Ch1House, d: { s: number; t: number }) => {
  const f = h.faces === 'back' ? { s: -1, t: 0 } : h.faces === 'left' ? { s: 0, t: -1 } : { s: 0, t: 1 };
  return { s: d.s + f.s * 1.2, t: d.t + f.t * 1.2 };
};
const faceYaw = (h: Ch1House) => (h.faces === 'back' ? YAW.back : h.faces === 'left' ? YAW.left : YAW.right);

// ── 우편함 무늬 ──────────────────────────────────────────
function symbol(kind: MailSymbol): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'fish') {
    const m = std('#4a9be8', { roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 10), m);
    body.scale.set(1.5, 1, 0.45);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 3), m);
    tail.rotation.z = Math.PI / 2;
    tail.position.x = 0.45;
    g.add(tail);
  } else if (kind === 'bird') {
    const m = std('#d23a3a', { roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), m);
    body.scale.set(1.3, 1, 0.5);
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), m);
    head.position.set(-0.26, 0.16, 0);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), std('#f2b02a'));
    beak.rotation.z = Math.PI / 2;
    beak.position.set(-0.43, 0.16, 0);
    g.add(beak);
  } else if (kind === 'star') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i + Math.PI / 2;
      const r = i % 2 ? 0.12 : 0.3;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }), std('#f2c230', { roughness: 0.5 }));
    m.position.z = -0.04;
    g.add(m);
  } else {
    const m = std('#8a8f9c');
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), m);
    head.scale.set(1.1, 0.95, 0.5);
    g.add(head);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), m);
      ear.position.set(sx * 0.15, 0.24, 0);
      g.add(ear);
    }
  }
  return g;
}

/** 사람 우편함 + 무늬 깃발. 원점 = 기둥 밑, 앞(+z) = 골목 쪽 */
function mailbox(models: Models, kind: MailSymbol): THREE.Group {
  const g = new THREE.Group();
  const mb = models.clone('ttMailbox');
  if (mb) {
    mb.scale.setScalar(MAILBOX_SCALE);
    g.add(mb);
  } else {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, TOWN.mailbox * 0.7, 0.2), std('#8a5a3a'));
    post.position.y = TOWN.mailbox * 0.35;
    g.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 1.1), std('#e0b33c'));
    box.position.set(0, TOWN.mailbox * 0.78, 0.5);
    g.add(box);
  }
  const k = MAILBOX_SCALE / 0.75;
  const sym = symbol(kind);
  sym.scale.setScalar(k);
  sym.position.set(0, 1.98 * k, 0.35 * k);
  sym.rotation.y = Math.PI / 2; // 골목에서 옆모습이 보이게
  g.add(sym);
  const cap = new THREE.Mesh(roundedBox(0.5 * k, 0.08 * k, 0.72 * k), snowMat);
  cap.position.set(0, 1.66 * k, 0.38 * k);
  g.add(cap);
  g.add(contactShadow(0.9 * k, 1.2 * k, 0.35));
  return g;
}

// ── 화분 ─────────────────────────────────────────────────
/** 화분(집마다 다른 꽃: 지도 단서) */
export interface Pot {
  group: THREE.Group;
  spin?: THREE.Object3D;
}

function pot(kind: PotKind): Pot {
  const g = new THREE.Group();
  const clay = std('#c0623a', { roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.62, 16), clay);
  body.position.y = 0.31;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 18), clay);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.62;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), std(SNOW, { roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.6;
  g.add(soil);
  let spin: THREE.Object3D | undefined;
  if (kind === 'poinsettia') {
    // 포인세티아: 초록 잎 위에 빨간 별 모양 잎(꽃받침) + 가운데 노란 꽃
    const leaf = std('#2f7a3e', { side: THREE.DoubleSide });
    const red = std('#d0283a', { side: THREE.DoubleSide, roughness: 0.7 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.55, 6), leaf);
    stem.position.y = 0.85;
    g.add(stem);
    const star = (n: number, len: number, wid: number, y: number, mat: THREE.Material, tilt: number, turn: number) => {
      for (let i = 0; i < n; i++) {
        const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), mat);
        blade.scale.set(wid, 0.03, len);
        blade.position.z = len * 0.9;
        const arm = new THREE.Group();
        arm.position.y = y;
        arm.rotation.y = turn + (i / n) * Math.PI * 2;
        arm.rotation.x = 0;
        const hinge = new THREE.Group();
        hinge.rotation.x = -tilt;
        hinge.add(blade);
        arm.add(hinge);
        g.add(arm);
      }
    };
    star(6, 0.32, 0.12, 0.95, leaf, 0.15, 0.3);
    star(7, 0.3, 0.12, 1.12, red, 0.35, 0);
    star(5, 0.2, 0.09, 1.18, red, 0.6, 0.45);
    for (const [x, z] of [[0, 0], [0.05, 0.04], [-0.04, 0.03], [0.02, -0.05]] as const) {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), std('#f2c230'));
      bud.position.set(x, 1.22, z);
      g.add(bud);
    }
  } else if (kind === 'tulip') {
    for (const [x, z, h, c] of [[-0.14, 0, 0.75, '#d23a3a'], [0.12, 0.08, 0.95, '#e57ab0'], [0.04, -0.14, 0.62, '#d23a3a']] as const) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, h, 6), std('#2f8a3e'));
      stem.position.set(x, 0.6 + h / 2, z);
      g.add(stem);
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), std(c, { side: THREE.DoubleSide }));
      cup.rotation.x = Math.PI;
      cup.position.set(x, 0.6 + h + 0.1, z);
      g.add(cup);
    }
  } else {
    const green = std('#3f8a4e');
    const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.7, 6, 12), green);
    trunk.position.y = 1.1;
    g.add(trunk);
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 4, 8), green);
      arm.position.set(sx * 0.24, 1.15 + sx * 0.12, 0);
      g.add(arm);
    }
  }
  g.add(contactShadow(1.1, 1.1, 0.3));
  return { group: g, spin };
}

// ── 돌 아치 ──────────────────────────────────────────────
function stoneArch(): THREE.Group {
  const g = new THREE.Group();
  const stone = std('#b9a990', { roughness: 0.95 });
  const dark = std('#9c8d76', { roughness: 0.95 });
  const pillarH = ARCH.height - 1.4;
  for (const sgn of [-1, 1]) {
    let y = 0;
    let i = 0;
    while (y < pillarH) {
      const h = 0.55 + ((i * 37) % 5) * 0.05;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.35 - (i % 2) * 0.12, h, 1.2), i % 3 === 1 ? dark : stone);
      b.position.set(sgn * ARCH.halfSpan, y + h / 2, 0);
      g.add(b);
      y += h + 0.03;
      i++;
    }
  }
  // 둥근 머리: 돌 조각을 반원으로
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a = Math.PI - (i + 0.5) * (Math.PI / N);
    const r = ARCH.halfSpan;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.2), i % 2 ? dark : stone);
    b.position.set(Math.cos(a) * r, pillarH + Math.sin(a) * 1.5, 0);
    b.rotation.z = a - Math.PI / 2;
    g.add(b);
  }
  const cap = new THREE.Mesh(new THREE.TorusGeometry(ARCH.halfSpan, 0.22, 6, 20, Math.PI), snowMat);
  cap.scale.set(1, 1.5 / ARCH.halfSpan + 0.02, 1.6);
  cap.position.y = pillarH + 0.5;
  g.add(cap);
  for (const sgn of [-1, 1]) {
    const sh = contactShadow(1.8, 1.8, 0.35);
    sh.position.set(sgn * ARCH.halfSpan, 0.01, 0);
    g.add(sh);
  }
  return g;
}

// ── 낮은 돌담 ────────────────────────────────────────────
function lowWall(a: { s: number; t: number }, b: { s: number; t: number }): THREE.Group {
  const g = new THREE.Group();
  const pa = at(a.s, a.t);
  const pb = at(b.s, b.t);
  const len = pa.distanceTo(pb);
  const mid = pa.clone().add(pb).multiplyScalar(0.5);
  // 크기·색이 다른 돌을 엇갈려 쌓은 담(예전: 회색 긴 상자 + 줄눈 띠 둘)
  g.add(stoneWall(len, LOW_WALL_H, 0.5, Math.round(len * 7)));
  const cap = new THREE.Mesh(roundedBox(len + 0.1, 0.22, 0.7), snowMat);
  cap.position.y = LOW_WALL_H + 0.08;
  g.add(cap);
  g.position.copy(mid);
  g.rotation.y = Math.atan2(pb.x - pa.x, pb.z - pa.z) - Math.PI / 2;
  g.userData.fadeable = true;
  return g;
}

// ── 낮은 담 나무 대문 ────────────────────────────────────
/** 돌기둥 둘 + 나무 살 문짝(경첩 쪽 기둥에 매달려 앞마당 안쪽으로 열린다). leaf: 돌릴 경첩, openSign: 여는 쪽 */
function yardGate(g: YardGate, paint: string): { group: THREE.Group; leaf: THREE.Group; openSign: number } {
  const group = new THREE.Group();
  const stone = std('#9c8d76', { roughness: 0.95 });
  const ends = g.axis === 't' ? [{ s: g.s, t: g.t - GATE_HALF }, { s: g.s, t: g.t + GATE_HALF }] : [{ s: g.s - GATE_HALF, t: g.t }, { s: g.s + GATE_HALF, t: g.t }];
  for (const e of ends) {
    const post = new THREE.Mesh(roundedBox(0.72, LOW_WALL_H + 0.55, 0.72), stone);
    post.position.copy(at(e.s, e.t, (LOW_WALL_H + 0.55) / 2));
    group.add(post);
    const cap = new THREE.Mesh(roundedBox(0.88, 0.22, 0.88), snowMat);
    cap.position.copy(at(e.s, e.t, LOW_WALL_H + 0.66));
    group.add(cap);
    // 기둥 위 작은 등(따뜻한 빛)
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe2a0' }));
    lamp.position.copy(at(e.s, e.t, LOW_WALL_H + 0.92));
    group.add(lamp);
  }
  // 문짝: 경첩(ends[0])에서 다른 기둥 쪽으로 길이 2·GATE_HALF - 0.5
  const hinge = at(ends[0]!.s, ends[0]!.t);
  const other = at(ends[1]!.s, ends[1]!.t);
  const len = GATE_HALF * 2 - 0.5;
  const leaf = new THREE.Group();
  leaf.position.copy(hinge);
  leaf.rotation.y = Math.atan2(other.x - hinge.x, other.z - hinge.z);
  const wood = std(paint, { roughness: 0.85 });
  const dark = std('#5a3a24', { roughness: 0.9 });
  const H = LOW_WALL_H + 0.15;
  const panel = new THREE.Group();
  panel.position.z = 0.25;
  for (const y of [0.3, H - 0.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, len), dark);
    rail.position.set(0, y, len / 2);
    panel.add(rail);
  }
  const n = 7;
  for (let i = 0; i < n; i++) {
    const z = 0.12 + (i * (len - 0.24)) / (n - 1);
    const h = H - 0.05 + Math.sin((i / (n - 1)) * Math.PI) * 0.28; // 가운데가 둥글게 높은 살
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.22), wood);
    picket.position.set(0.05, h / 2 + 0.05, z);
    panel.add(picket);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 4), wood);
    tip.position.set(0.05, h + 0.13, z);
    tip.rotation.y = Math.PI / 4;
    panel.add(tip);
  }
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, Math.hypot(len, H - 0.55)), dark);
  brace.position.set(0.09, H / 2 + 0.02, len / 2);
  brace.rotation.x = Math.atan2(H - 0.55, len);
  panel.add(brace);
  // 빗장(문짝 끝 쪽): 금색 고리
  const latch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), std('#e0b64e', { metalness: 0.6, roughness: 0.35 }));
  latch.position.set(0.12, H * 0.6, len - 0.12);
  latch.rotation.y = Math.PI / 2;
  panel.add(latch);
  const snowTop = new THREE.Mesh(roundedBox(0.16, 0.08, len - 0.1), snowMat);
  snowTop.position.set(0, H - 0.12, len / 2);
  panel.add(snowTop);
  leaf.add(panel);
  group.add(leaf);
  // 여는 쪽: 문짝 끝이 담 안(길의 반대쪽)으로 움직이는 회전 방향
  const inward = g.axis === 't' ? W(-g.out, 0) : W(0, -g.out);
  const tipAt = (yaw: number) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
  const a = tipAt(leaf.rotation.y + 0.3);
  const openSign = a.x * inward.x + a.z * inward.z > 0 ? 1 : -1;
  group.userData.fadeable = true;
  return { group, leaf, openSign };
}

/** 빨간 우체통(갈림길 길잡이): 둥근 머리 기둥형 */
export function postBox(): THREE.Group {
  const g = new THREE.Group();
  const red = std('#c8282e', { roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 2.2, 20), red);
  body.position.y = 1.1;
  g.add(body);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), red);
  dome.position.y = 2.2;
  g.add(dome);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.1, 20), std('#2a2a2e'));
  band.position.y = 2.18;
  g.add(band);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.1), std('#1e1e24'));
  slot.position.set(0, 1.75, 0.5);
  g.add(slot);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.18, 20), std('#3b3f4a'));
  plinth.position.y = 0.09;
  g.add(plinth);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowMat);
  cap.scale.y = 0.45;
  cap.position.y = 2.68;
  g.add(cap);
  g.add(contactShadow(1.6, 1.6, 0.35));
  return g;
}

/** 이 길 좌표가 길(STREETS) 안인가 */
function inStreet(s: number, t: number): boolean {
  return Object.values(STREETS).some((r) => s > r.s0 && s < r.s1 && t > r.t0 && t < r.t1);
}

// ── 유나네 집 ────────────────────────────────────────────
function yunaHouseShell(): { group: THREE.Group; leaf: THREE.Group } {
  const group = new THREE.Group();
  const { halfWidth, halfDepth, wallHeight, doorWidth, doorHeight, stoop } = YUNA_HOME;
  const front = halfDepth;
  const plaster = std('#a6b4c9');
  const stone = std('#8994a5');
  const siding = std('#95a6bd');
  const trim = std('#e4e8e4');
  const roof = std('#924936');
  const wood = std('#265566');
  const panel = std('#326779');
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material | THREE.Material[], parent = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  // 전면 벽체는 문과 창을 둘러 쌓아서 실제 개구부를 남긴다.
  const wall = (left: number, right: number, bottom: number, top: number, material = plaster) => {
    const center = (left + right) / 2;
    box(right - left, top - bottom, 0.37, center, (bottom + top) / 2, front - 0.185, material);
    if (material !== plaster) return;
    for (let seam = 1.15; seam < wallHeight; seam += 0.73) {
      if (seam > bottom + 0.03 && seam < top - 0.03) {
        box(right - left, 0.032, 0.022, center, seam, front + 0.007, siding);
      }
    }
  };
  const winLeft = YUNA_WINDOW.t - YUNA_WINDOW.width / 2;
  const winRight = YUNA_WINDOW.t + YUNA_WINDOW.width / 2;
  const doorHalf = doorWidth / 2;
  wall(-halfWidth, -doorHalf, 0, wallHeight);
  wall(doorHalf, winLeft, 0, wallHeight);
  wall(winRight, halfWidth, 0, wallHeight);
  wall(-doorHalf, doorHalf, 0, stoop, stone);
  wall(-doorHalf, doorHalf, stoop + doorHeight, wallHeight);
  wall(winLeft, winRight, 0, YUNA_WINDOW.sill);
  wall(winLeft, winRight, YUNA_WINDOW.sill + YUNA_WINDOW.height, wallHeight);
  for (const side of [-1, 1]) {
    box(0.36, wallHeight, 2 * halfDepth, side * (halfWidth - 0.18), wallHeight / 2, 0, plaster);
    box(0.43, 0.69, 2 * halfDepth, side * (halfWidth - 0.11), 0.345, 0, stone);
    box(halfWidth - doorHalf, 0.69, 0.13, side * (halfWidth + doorHalf) / 2, 0.345, front, stone);
    box(0.13, 1.85, 2.2, side * halfWidth, 3.68, 0.15, trim);
    box(0.15, 1.56, 1.91, side * (halfWidth + 0.03), 3.68, 0.15, panel);
  }
  box(2 * halfWidth, wallHeight, 0.35, 0, wallHeight / 2, -halfDepth + 0.175, plaster);

  const rise = 2.95, run = halfWidth + 0.45;
  const slope = Math.atan2(rise, run);
  const length = Math.hypot(rise, run);
  const gable = new THREE.Shape();
  gable.moveTo(-run, 0);
  gable.lineTo(run, 0);
  gable.lineTo(0, rise);
  gable.closePath();
  for (const z of [-halfDepth, front - 0.22]) {
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.23, bevelEnabled: false }), plaster);
    mesh.position.set(0, wallHeight, z);
    group.add(mesh);
  }
  box(2 * run, 0.22, 0.18, 0, wallHeight + 0.05, front + 0.02, trim);
  box(1.35, 0.74, 0.14, 0, wallHeight + 0.94, front + 0.02, trim);
  box(1.1, 0.49, 0.15, 0, wallHeight + 0.94, front + 0.05, panel);
  for (const side of [-1, 1]) {
    const eave = box(length + 0.1, 0.27, 2 * halfDepth + 0.88, side * run / 2, wallHeight + rise / 2, 0, roof);
    eave.rotation.z = -side * slope;
    for (let strip = 0; strip < 7; strip++) {
      const across = (strip + 0.55) * run / 7;
      const batten = box(0.1, 0.095, 2 * halfDepth + 0.92, side * across, wallHeight + rise * (1 - across / run) + 0.15, 0, roof);
      batten.rotation.z = -side * slope;
    }
    // 처마 위로 조금씩 흘러내리다 멈춘 눈. 능선에서는 이어지고 가장자리만 굴곡진다.
    const snowGeo = new THREE.PlaneGeometry(1, 1, 13, 44);
    const points = snowGeo.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const across = points.getX(i) + 0.5;
      const along = points.getY(i) + 0.5;
      const z = (along - 0.5) * (2 * halfDepth + 0.66);
      const edge = 0.79 + 0.085 * Math.sin(z * 1.07 + side)
        + 0.047 * Math.cos(z * 2.4 - side) + 0.035 * Math.sin(z * 4.1);
      const x = across * run * edge;
      const taper = 1 - across ** 7;
      const thickness = 0.19 + taper * (0.15 + 0.035 * Math.sin(-side * z * 1.27 + x));
      points.setXYZ(i, side * x, wallHeight + rise * (1 - x / run) + thickness, -side * z);
    }
    snowGeo.computeVertexNormals();
    const snow = new THREE.Mesh(snowGeo, snowMat);
    snow.receiveShadow = true;
    group.add(snow);

  }
  box(0.26, 0.23, 2 * halfDepth + 0.98, 0, wallHeight + rise + 0.18, 0, roof);
  box(0.85, 1.65, 0.95, -2.06, wallHeight + rise * 0.72, -2.8, stone);
  box(1.04, 0.2, 1.14, -2.06, wallHeight + rise * 0.72 + 0.87, -2.8, trim);

  for (const side of [-1, 1]) box(0.16, doorHeight + 0.16, 0.23, side * (doorHalf + 0.06), stoop + doorHeight / 2, front + 0.02, trim);
  box(doorWidth + 0.38, 0.2, 0.26, 0, stoop + doorHeight + 0.08, front + 0.02, trim);
  // 문 앞 눈을 막아 주는 외벽 지지형 처마.
  const { width, depth, wallY, lipY } = PORCH_CANOPY;
  const slopeDepth = Math.hypot(depth, wallY - lipY);
  const canopyAngle = Math.atan2(wallY - lipY, depth);
  const canopy = box(width, 0.17, slopeDepth, 0, (wallY + lipY) / 2, front + depth / 2, roof);
  canopy.rotation.x = canopyAngle;
  const snowCap = new THREE.Mesh(roundedBox(width - 0.4, 0.14, slopeDepth - 0.26), snowMat);
  snowCap.position.set(0, canopy.position.y + 0.13, canopy.position.z - 0.045);
  snowCap.rotation.x = canopyAngle;
  group.add(snowCap);
  box(width + 0.025, 0.21, 0.15, 0, lipY, front + depth, trim);
  const braceDepth = depth * 0.78;
  const braceRise = 0.64;
  for (const side of [-1, 1]) {
    const x = side * 1.48;
    box(0.13, 0.86, 0.1, x, lipY - 0.14, front + 0.043, wood);
    const brace = box(0.13, 0.13, Math.hypot(braceDepth, braceRise), x, lipY - 0.2, front + braceDepth / 2, wood);
    brace.rotation.x = -Math.atan2(braceRise, braceDepth);
  }
  const leaf = new THREE.Group();
  leaf.position.set(-doorHalf, stoop, front - 0.035);
  group.add(leaf);
  box(doorWidth - 0.04, doorHeight - 0.035, 0.12, doorHalf, doorHeight / 2, 0, wood, leaf);
  box(doorWidth * 0.69, doorHeight * 0.31, 0.045, doorHalf, doorHeight * 0.26, 0.08, panel, leaf);
  box(doorWidth * 0.65, doorHeight * 0.32, 0.046, doorHalf, doorHeight * 0.73, 0.08, trim, leaf);
  box(doorWidth * 0.55, doorHeight * 0.28, 0.049, doorHalf, doorHeight * 0.73, 0.103, panel, leaf);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), std('#c69c57', { metalness: 0.35 }));
  knob.position.set(doorWidth - 0.25, 2.12, 0.2);
  leaf.add(knob);
  // 줄눈을 엇갈려 깐 석판. 각 단의 앞코만 받침돌보다 살짝 내민다.
  const bedding = std('#847d73');
  const slabs = ['#bcb3a2', '#c4bba9', '#b8b0a1'].map((color) => std(color, { roughness: 0.95 }));
  PORCH_STEPS.forEach((step, row) => {
    const back = PORCH_STEPS[row + 1]?.depth ?? 0;
    const run = step.depth - back;
    const centerZ = front + back + run / 2;
    const cap = 0.085;
    const baseHeight = step.height - cap;
    box(step.width - 0.06, baseHeight, run - 0.035, 0, baseHeight / 2, centerZ - 0.0175, bedding);
    const cuts = row % 2 ? [0, 0.25, 0.75, 1] : [0, 0.35, 0.68, 1];
    for (let i = 1; i < cuts.length; i++) {
      const left = cuts[i - 1]! * step.width;
      const right = cuts[i]! * step.width;
      const slab = new THREE.Mesh(roundedBox(right - left - 0.018, cap, run), slabs[(row + i) % slabs.length]);
      slab.position.set((left + right - step.width) / 2, step.height - cap / 2, centerZ);
      slab.castShadow = slab.receiveShadow = true;
      group.add(slab);
    }
  });
  return { group, leaf };
}

/** 창 너머 유나 방(창 무리 기준: x = 길 오른쪽, +z = 바깥, 유리 z 1.5). 바닥은 현관 높이, 앞벽 안쪽 면 z 1.05 */
const ROOM = { x0: -2.36, x1: 2.36, z0: -5.0, z1: 1.05, floor: YUNA_HOME.stoop, ceil: 6.55 };
/** 창가 발판 높이(아이 키라 발판에 올라서서 창밖을 본다) */
const STOOL_H = 0.55;
/** 창가 유나가 서는 자리(창 무리 기준, 발판 위) */
const YUNA_STAND = new THREE.Vector3(0, ROOM.floor + STOOL_H, 0.5);

/** 캔버스 무늬 텍스처 */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  // 고래 그림(이미지)을 늦게 불러오면 다시 그린다
  onWhaleArt(() => {
    draw(c.getContext('2d')!);
    t.needsUpdate = true;
  });
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** 방 안 재질: 등불 빛을 받은 듯 조금 스스로 빛나게(밤 바깥 빛만으로는 어둡다) */
const roomMat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  std(color, { emissive: color, emissiveIntensity: 0.22, roughness: 0.95, ...extra });

/** 유나 방: 벽지·마루·침대·책상·책꽂이·벽에 붙인 고래 그림·천장 등 */
function yunaRoom(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'yunaRoom';
  const { x0, x1, z0, z1, floor, ceil } = ROOM;
  const W_ = x1 - x0, D = z1 - z0, H = ceil - floor;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = g) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  // 마루(나뭇결 판자)
  const planks = canvasTex(256, 256, (x) => {
    x.fillStyle = '#b98656';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      x.fillStyle = ['#c08e5c', '#b07c4c', '#c79766', '#ad7a4b'][i % 4]!;
      x.fillRect(i * 32 + 1, 0, 30, 256);
      x.fillStyle = '#8a5d38';
      x.fillRect(i * 32, ((i * 97) % 256), 32, 2);
    }
  }, [W_ / 2.4, D / 2.4]);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W_, D), roomMat('#ffffff', { map: planks, emissiveMap: planks, emissiveIntensity: 0.3 }));
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(cx, floor + 0.005, cz);
  g.add(floorMesh);
  // 벽지(크림색 바탕 + 하늘색 물방울·작은 별) + 허리 아래 나무 판
  const paper = canvasTex(128, 128, (x) => {
    x.fillStyle = '#f6e7c8';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#b9d3e6';
    for (const [px, py] of [[20, 24], [84, 40], [52, 92], [116, 104], [10, 76]]) {
      x.beginPath();
      x.arc(px!, py!, 4, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#efc46a';
    for (const [px, py] of [[60, 18], [106, 72], [30, 118]]) {
      x.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 2.2 : 5.5;
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        x.lineTo(px! + Math.cos(a) * r, py! + Math.sin(a) * r);
      }
      x.fill();
    }
  }, [1, 1]);
  const wallMat = (len: number) => {
    const t = paper.clone();
    t.repeat.set(len / 1.3, H / 1.3);
    t.needsUpdate = true;
    return roomMat('#ffffff', { map: t, emissiveMap: t, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W_, H), wallMat(W_));
  back.position.set(cx, floor + H / 2, z0);
  g.add(back);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat(D));
    wall.rotation.y = -side * Math.PI / 2;
    wall.position.set(side < 0 ? x0 : x1, floor + H / 2, cz);
    g.add(wall);
  }
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W_, D), roomMat('#f3ead9'));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(cx, ceil, cz);
  g.add(ceiling);
  const wainscot = roomMat('#cfa27a');
  const skirting = roomMat('#8b5e3c');
  box(W_, 1.0, 0.04, cx, floor + 0.5, z0 + 0.02, wainscot);
  box(W_, 0.08, 0.07, cx, floor + 1.02, z0 + 0.04, skirting);
  for (const side of [-1, 1]) {
    const x = side < 0 ? x0 + 0.02 : x1 - 0.02;
    box(0.04, 1.0, D, x, floor + 0.5, cz, wainscot);
    box(0.07, 0.08, D, x + (side < 0 ? 0.02 : -0.02), floor + 1.02, cz, skirting);
  }

  // 둥근 깔개(가운데)
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), roomMat('#ffffff', {
    map: canvasTex(128, 128, (x) => {
      for (const [r, c] of [[64, '#3f6fa8'], [54, '#f2ead8'], [44, '#e58f6f'], [34, '#f2ead8'], [24, '#7fb6d8']] as const) {
        x.fillStyle = c;
        x.beginPath();
        x.arc(64, 64, r, 0, Math.PI * 2);
        x.fill();
      }
    }),
  }));
  rug.rotation.x = -Math.PI / 2;
  rug.scale.y = 0.8;
  rug.position.set(-0.25, floor + 0.012, -1.6);
  g.add(rug);

  // 침대(오른쪽 벽, 머리는 안쪽): 나무 틀 + 하늘색 고래 이불 + 베개 + 고래 인형
  const bedW = 1.85, bedL = 3.6, bedX = x1 - bedW / 2 - 0.05, bedZ = z0 + bedL / 2 + 0.05;
  const frameWood = roomMat('#a2683f');
  box(bedW, 0.5, bedL, bedX, floor + 0.45, bedZ, frameWood);
  for (const [z, hgt] of [[z0 + 0.12, 1.75], [z0 + bedL - 0.02, 1.15]] as const) box(bedW + 0.1, hgt, 0.14, bedX, floor + hgt / 2, z, frameWood);
  box(bedW - 0.1, 0.28, bedL - 0.3, bedX, floor + 0.84, bedZ, roomMat('#f7f2e8'));
  const quilt = canvasTex(128, 128, (x) => {
    x.fillStyle = '#7fb3dd';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#a9cdea';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 32, j * 32, 32, 32);
    drawWhale(x, 64, 70, 0.55, 1, '#2a5f9e', true, 4);
  });
  box(bedW - 0.02, 0.16, bedL * 0.62, bedX, floor + 1.02, bedZ + bedL * 0.17, roomMat('#ffffff', { map: quilt }));
  const pillow = new THREE.Mesh(roundedBox(1.2, 0.26, 0.62), roomMat('#fffaf0'));
  pillow.position.set(bedX, floor + 1.1, z0 + 0.62);
  g.add(pillow);
  // 고래 인형(파란 몸 + 흰 배 + 꼬리)
  const plush = new THREE.Group();
  const blue = roomMat('#3d78c2');
  const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), blue);
  bodyM.scale.set(1.35, 0.85, 1);
  plush.add(bodyM);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), roomMat('#eef3f8'));
  belly.scale.set(1.2, 0.55, 0.9);
  belly.position.set(0.02, -0.12, 0.05);
  plush.add(belly);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 3), blue);
  tail.rotation.z = Math.PI / 2;
  tail.scale.z = 0.35;
  tail.position.x = -0.55;
  plush.add(tail);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#1b1b22' }));
    eye.position.set(0.32, 0.05, s * 0.2);
    plush.add(eye);
  }
  plush.rotation.y = 0.9;
  plush.position.set(bedX - 0.1, floor + 1.32, z0 + 1.35);
  g.add(plush);

  // 책상(왼쪽 벽, 창 가까이) + 의자 + 스탠드 + 색연필 통 + 펼친 스케치북
  const deskX = x0 + 0.55, deskZ = -0.55, deskTop = floor + 1.75;
  const deskWood = roomMat('#b88456');
  box(1.05, 0.1, 2.1, deskX, deskTop, deskZ, deskWood);
  for (const dz of [-0.95, 0.95]) for (const dx of [-0.42, 0.42]) box(0.09, 1.7, 0.09, deskX + dx, floor + 0.85, deskZ + dz, deskWood);
  box(0.9, 0.42, 0.95, deskX, deskTop - 0.27, deskZ + 0.45, roomMat('#a8744a'));
  const chair = new THREE.Group();
  const chairM = roomMat('#d9744f');
  box(0.85, 0.09, 0.85, 0, 1.0, 0, chairM, chair);
  box(0.85, 1.0, 0.09, -0.42, 1.5, 0, chairM, chair).rotation.y = Math.PI / 2;
  for (const dx of [-0.36, 0.36]) for (const dz of [-0.36, 0.36]) box(0.07, 1.0, 0.07, dx, 0.5, dz, chairM, chair);
  chair.position.set(deskX + 0.95, floor, deskZ - 0.35);
  chair.rotation.y = 0.25;
  g.add(chair);
  const lampG = new THREE.Group();
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 14, 1, true), std('#f4c86a', { emissive: '#ffcf7a', emissiveIntensity: 0.8, side: THREE.DoubleSide }));
  shade.position.set(0.12, 0.62, 0);
  shade.rotation.z = -0.35;
  lampG.add(shade);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), std('#3b3f4a'));
  pole.position.y = 0.3;
  lampG.add(pole);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 12), std('#3b3f4a'));
  lampG.add(lampBase);
  lampG.position.set(deskX - 0.2, deskTop + 0.05, deskZ - 0.75);
  g.add(lampG);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.22, 10), roomMat('#e9e2d3'));
  cup.position.set(deskX - 0.25, deskTop + 0.16, deskZ + 0.7);
  g.add(cup);
  ['#d23a3a', '#2f6fd0', '#2f9a4a', '#f2c230'].forEach((c, i) => {
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), std(c));
    pencil.position.set(deskX - 0.25 + (i - 1.5) * 0.03, deskTop + 0.3, deskZ + 0.7 + ((i % 2) - 0.5) * 0.04);
    pencil.rotation.z = (i - 1.5) * 0.12;
    g.add(pencil);
  });
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 92, (x) => {
      x.fillStyle = '#fffdf6';
      x.fillRect(0, 0, 128, 92);
      drawWhale(x, 64, 50, 0.32, 0.6, '#2f6fd0', false, 3);
    }),
  }));
  pad.rotation.set(-Math.PI / 2, 0, 0.3);
  pad.position.set(deskX + 0.05, deskTop + 0.056, deskZ + 0.05);
  g.add(pad);

  // 책꽂이(안쪽 벽 왼쪽): 세 칸에 알록달록한 책
  const shelf = new THREE.Group();
  const shelfWood = roomMat('#9a6a44');
  const sw = 1.6, sh = 3.0, sd = 0.6;
  for (const s of [-1, 1]) box(0.08, sh, sd, s * (sw / 2 - 0.04), sh / 2, 0, shelfWood, shelf);
  box(sw, sh, 0.05, 0, sh / 2, -sd / 2 + 0.025, shelfWood, shelf);
  const colors = ['#d23a3a', '#2f6fd0', '#2f9a4a', '#f2c230', '#7a4ad0', '#e67e22', '#1f8a8a'];
  for (let row = 0; row < 4; row++) {
    const y = row * (sh - 0.08) / 3;
    box(sw - 0.08, 0.07, sd, 0, y + 0.035, 0, shelfWood, shelf);
    if (row === 3) break;
    let x = -sw / 2 + 0.14;
    for (let i = 0; x < sw / 2 - 0.2; i++) {
      const bw = 0.1 + ((i * 7 + row * 3) % 4) * 0.025;
      const bh = 0.55 + ((i * 5 + row) % 3) * 0.1;
      const lean = row === 1 && i === 5 ? 0.3 : 0;
      const b = box(bw, bh, sd * 0.75, x + bw / 2, y + 0.07 + bh / 2, 0.02, roomMat(colors[(i + row * 2) % colors.length]!), shelf);
      b.rotation.z = lean;
      x += bw + 0.015 + lean * 0.4;
    }
  }
  shelf.position.set(x0 + 1.15, floor, z0 + sd / 2 + 0.02);
  g.add(shelf);

  // 안쪽 벽에 핀으로 붙인 고래 그림들(하나는 아직 꼬리가 없다)
  const sketches: [number, number, number, number, number][] = [
    [0.35, floor + 3.6, 0.95, 0.7, 1],
    [1.45, floor + 3.95, 0.75, 0.56, 0.75],
    [0.85, floor + 2.75, 0.72, 0.52, 0.55],
    [-0.5, floor + 4.1, 0.6, 0.6, 0.9],
  ];
  sketches.forEach(([x, y, w, h, p], i) => {
    const tex = canvasTex(128, Math.round((128 * h) / w), (c) => {
      const hh = c.canvas.height;
      c.fillStyle = ['#fffdf6', '#fdf3dc', '#f4f8ff', '#fff7f0'][i]!;
      c.fillRect(0, 0, 128, hh);
      c.fillStyle = '#cfe3f5';
      c.fillRect(0, hh * 0.68, 128, hh * 0.32);
      drawWhale(c, 64, hh * 0.55, 0.42, p, ['#2f6fd0', '#1f57c0', '#3a8ad0', '#2a5f9e'][i]!, p > 0.7, 4);
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: '#f4e2c6' }));
    sheet.position.set(x, y, z0 + 0.03 + i * 0.002);
    sheet.rotation.z = (i % 2 ? 1 : -1) * 0.06;
    g.add(sheet);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), std(['#d23a3a', '#f2c230', '#2f9a4a', '#2f6fd0'][i]!));
    pin.position.set(x, y + h / 2 - 0.06, z0 + 0.06);
    g.add(pin);
  });
  // 안쪽 벽 위 꼬마 전구 줄(늘어진 곡선)
  const bulbs = ['#ffd36b', '#ff8a7a', '#9fe3a0', '#8fc4ff'];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: bulbs[i % 4] }));
    b.position.set(x0 + 0.3 + u * (W_ - 0.6), ceil - 0.45 - Math.sin(u * Math.PI * 2) ** 2 * 0.35, z0 + 0.06);
    g.add(b);
  }

  // 천장 등(줄 + 갓 + 전구)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.75, 4), std('#2b2b2b'));
  cord.position.set(cx, ceil - 0.375, -1.8);
  g.add(cord);
  const pendant = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.36, 18, 1, true), std('#f2b45c', { emissive: '#ffbe6a', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
  pendant.position.set(cx, ceil - 0.9, -1.8);
  g.add(pendant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3c4' }));
  bulb.position.set(cx, ceil - 1.02, -1.8);
  g.add(bulb);
  const light = new THREE.PointLight('#ffcf8a', 9, 9, 1.6);
  light.position.set(cx, ceil - 1.2, -1.2);
  g.add(light);

  // 창가 나무 발판(유나가 올라선다)
  const stoolM = roomMat('#c9925e');
  box(1.3, 0.08, 0.95, 0, floor + STOOL_H - 0.04, 0.5, stoolM);
  for (const sx of [-0.55, 0.55]) box(0.1, STOOL_H - 0.08, 0.85, sx, floor + (STOOL_H - 0.08) / 2, 0.5, stoolM);
  // 창 안쪽 커튼(양옆으로 묶어 둔)
  const curtainM = roomMat('#c8665c', { emissiveIntensity: 0.15 });
  for (const side of [-1, 1]) {
    const cur = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, YUNA_WINDOW.height + 0.5, 10, 1), curtainM);
    cur.scale.z = 0.45;
    cur.position.set(side * (YUNA_WINDOW.width / 2 + 0.12), YUNA_WINDOW.sill + (YUNA_WINDOW.height + 0.5) / 2 - 0.3, z1 - 0.18);
    g.add(cur);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 14), std('#f2c230'));
    tie.rotation.x = Math.PI / 2;
    tie.position.set(cur.position.x, YUNA_WINDOW.sill + 0.9, z1 - 0.18);
    g.add(tie);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, YUNA_WINDOW.width + 1.0, 6), std('#6b4a30'));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, YUNA_WINDOW.sill + YUNA_WINDOW.height + 0.22, z1 - 0.18);
  g.add(rod);
  // 안쪽 창턱(작은 화분 하나)
  box(YUNA_WINDOW.width + 0.2, 0.08, 0.32, 0, YUNA_WINDOW.sill - 0.04, z1 - 0.1, roomMat('#e9e2d6'));
  const potM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 10), roomMat('#c46a43'));
  potM.position.set(1.15, YUNA_WINDOW.sill + 0.1, z1 - 0.1);
  g.add(potM);
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), roomMat('#4f9a55'));
  leaves.position.set(1.15, YUNA_WINDOW.sill + 0.3, z1 - 0.1);
  g.add(leaves);
  return g;
}

/** 현관문 안쪽 작은 현관(문을 열면 보인다): 마루·벽지·옷걸이·신발. 무리 기준 +z = 바깥, 문 면 z 0 */
function entryHall(): THREE.Group {
  const g = new THREE.Group();
  const w = YUNA_HOME.doorWidth + 0.5, d = 2.6, hgt = YUNA_HOME.doorHeight + 0.6;
  const z0 = -0.4 - d;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roomMat('#b98656'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.004, z0 + d / 2);
  g.add(floor);
  const paper = roomMat('#f2dfbd', { side: THREE.DoubleSide, emissiveIntensity: 0.35 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), paper);
  back.position.set(0, hgt / 2, z0);
  g.add(back);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(d, hgt), paper);
    wall.rotation.y = -side * Math.PI / 2;
    wall.position.set(side * w / 2, hgt / 2, z0 + d / 2);
    g.add(wall);
  }
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roomMat('#efe4d0'));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, hgt, z0 + d / 2);
  g.add(ceiling);
  const wood = roomMat('#8b5e3c');
  const add = (m: THREE.Mesh, x: number, y: number, z: number) => {
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, 0.04), roomMat('#cfa27a')), 0, 0.35, z0 + 0.02);
  // 옷걸이 + 빨간 목도리·노란 외투, 아래에 작은 장화 한 켤레
  add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.08), wood), -0.3, 3.3, z0 + 0.05);
  for (const x of [-0.85, -0.3, 0.25]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 6), wood), x, 3.25, z0 + 0.14).rotation.x = Math.PI / 2;
  add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.22), roomMat('#d9a53a')), -0.85, 2.45, z0 + 0.2);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.08), roomMat('#c8443a')), -0.3, 2.6, z0 + 0.16);
  for (const x of [0.55, 0.85]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.26), roomMat('#c8443a')), x, 0.25, z0 + 0.45);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.5), roomMat('#c8443a')), x, 0.06, z0 + 0.58);
  }
  // 벽에 건 작은 액자(고래)
  const pic = add(new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshBasicMaterial({
    map: canvasTex(112, 80, (x) => {
      x.fillStyle = '#8a5a3a';
      x.fillRect(0, 0, 112, 80);
      x.fillStyle = '#eaf3fb';
      x.fillRect(6, 6, 100, 68);
      drawWhale(x, 56, 44, 0.36, 1, '#2f6fd0', true, 3);
    }),
    color: '#f4e2c6',
  })), 0.75, 3.1, z0 + 0.03);
  pic.rotation.z = 0.03;
  // 천장 등 빛
  const lamp = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3c4' })), 0, hgt - 0.2, z0 + d / 2);
  lamp.scale.y = 0.6;
  return g;
}

/** 전면 벽체의 개구부: 창틀·유리·성에 + 창 너머 유나 방 + 창가에 선 유나(에셋이 없으면 그림책 화풍 세움판) */
function yunaRoomWindow(yuna3d: YunaAvatar | null): { group: THREE.Group; seat: THREE.Vector3; silhouette: THREE.Group; frost: THREE.Mesh } {
  const g = new THREE.Group();
  const w = YUNA_WINDOW.width;
  const sill = YUNA_WINDOW.sill;
  const h = YUNA_WINDOW.height;
  const depth = 1.5;
  const frame = std('#dbe5ed', { roughness: 0.76 });
  g.add(yunaRoom());
  // 창 홈(앞벽 두께) 안쪽 면
  const reveal = std('#e9e2d6');
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(roundedBox(0.21, h + 0.18, 0.22), frame);
    jamb.position.set(side * w / 2, sill + h / 2, depth);
    g.add(jamb);
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, depth - ROOM.z1), reveal);
    recess.position.set(side * (w / 2 + 0.03), sill + h / 2, (depth + ROOM.z1) / 2);
    g.add(recess);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, depth - ROOM.z1), reveal);
  head.position.set(0, sill + h + 0.03, (depth + ROOM.z1) / 2);
  g.add(head);
  // 유나: 창 바로 안쪽에 서서 바깥을 본다
  const yuna = new THREE.Group();
  yuna.name = 'yunaPlaceholder';
  if (yuna3d) {
    yuna.add(yuna3d.root);
    yuna3d.play('WindowLook');
  } else {
    // 그림책 화풍 유나(ui/people2d): 앞모습·뒷모습 판을 등지게 붙여 돌리면 "몸 돌리기"가 보인다
    const card = (back: boolean) => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      drawPerson(c.getContext('2d')!, YUNA_2D, 128, 256, 1.05, { back, mood: 1 });
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.73, 1.73), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
      m.position.y = 0.8;
      return m;
    };
    const front = card(false);
    front.position.z = 0.01;
    yuna.add(front);
    const backSide = card(true);
    backSide.rotation.y = Math.PI;
    backSide.position.z = -0.01;
    yuna.add(backSide);
  }
  const seat = yuna3d ? YUNA_STAND.clone() : new THREE.Vector3(0, sill + 0.12, depth * 0.45);
  yuna.position.copy(seat);
  g.add(yuna);
  // 유리(아주 옅게) + 가운데 창살
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#cfe3ff', transparent: true, opacity: 0.14, roughness: 0.1, depthWrite: false }));
  glass.position.set(0, sill + h / 2, depth);
  g.add(glass);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.1), frame);
  bar.position.set(0, sill + h / 2, depth);
  g.add(bar);
  const rail = new THREE.Mesh(roundedBox(w + 0.58, 0.19, 0.33), frame);
  rail.position.set(0, sill + 0.02, depth + 0.02);
  g.add(rail);
  const upperRail = rail.clone();
  upperRail.scale.set(0.89, 0.65, 0.65);
  upperRail.position.y = sill + h - 0.04;
  g.add(upperRail);
  // 성에: 멀리(큰 화면)서는 유리가 뿌옇게 보여 유나가 어디를 보는지 모른다. 망보는 자리의 작은 화면(층 0만)에서는 보이지 않는다
  const frost = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), new THREE.MeshBasicMaterial({ map: frostTexture(), transparent: true, opacity: FROST_OPACITY, depthWrite: false }));
  frost.position.set(0, sill + h / 2, depth + 0.03);
  frost.layers.set(FROST_LAYER);
  frost.renderOrder = 4;
  g.add(frost);
  // 창 아래 눈 위 따뜻한 빛
  const pool = warmPool(2.6);
  pool.position.set(0, 0.006, depth + 1.4);
  g.add(pool);
  return { group: g, seat, silhouette: yuna, frost };
}

/** 성에 무늬(희뿌연 바탕 + 얼음 잎맥) */
function frostTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const bg = g.createRadialGradient(128, 128, 20, 128, 128, 180);
  bg.addColorStop(0, 'rgba(235,244,255,0.78)');
  bg.addColorStop(1, 'rgba(250,252,255,0.95)');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  let r = 11;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = 'rgba(170,200,235,0.8)';
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    let x = rnd() * 256, y = rnd() * 256, a = rnd() * Math.PI * 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += Math.cos(a) * 12;
      y += Math.sin(a) * 12;
      g.lineTo(x, y);
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a + 0.8) * 7, y + Math.sin(a + 0.8) * 7);
      g.moveTo(x, y);
      a += (rnd() - 0.5) * 0.6;
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 창 성에 진하기: 옅게(유나가 일어나 돌아서는 모습은 누구나 보인다) */
export const FROST_OPACITY = 0.3;
/** 큰 화면에만 보이는 층(창 성에) */
export const FROST_LAYER = 1;

// ── 앞마당 엄폐물 ────────────────────────────────────────
/** 모델을 높이 h에 맞춰 줄이고 바닥을 0에 */
function fitHeight(o: THREE.Object3D, h: number): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(o);
  const k = h / Math.max(0.01, box.max.y - box.min.y);
  o.scale.multiplyScalar(k);
  o.position.y -= box.min.y * k;
  const g = new THREE.Group();
  g.add(o);
  return g;
}

/** 유나가 만든 눈사람(Kenney CC0 모자 쓴 눈사람, 요정 키의 두 배쯤) + 빨간 목도리 */
function gardenSnowman(models: Models): THREE.Group {
  const m = models.clone('snowman');
  const g = new THREE.Group();
  if (m) g.add(fitHeight(m, 2.7));
  else {
    const white = std('#f8fbff', { roughness: 1 });
    for (const [y, r] of [[0.72, 0.78], [1.72, 0.56], [2.45, 0.4]] as const) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), white);
      b.position.y = y;
      g.add(b);
    }
  }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 8, 20), std('#d23a3a', { roughness: 0.9 }));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.62;
  g.add(scarf);
  const tail = new THREE.Mesh(roundedBox(0.16, 0.5, 0.05), std('#d23a3a', { roughness: 0.9 }));
  tail.position.set(0.22, 1.35, 0.3);
  tail.rotation.z = 0.2;
  g.add(tail);
  g.add(contactShadow(1.9, 1.9, 0.32));
  return g;
}

function gardenTree(models: Models): THREE.Group {
  const m = models.clone('treeDecorated');
  const g = new THREE.Group();
  if (m) g.add(fitHeight(m, 3.4));
  else {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0, 3.0, 10), std('#2f6a47'));
    cone.position.y = 1.7;
    g.add(cone);
  }
  g.add(contactShadow(2.2, 2.2, 0.32));
  return g;
}

/** 둥글게 다듬은 상록 덤불: 울퉁불퉁한 공 몇 개 + 그 위 눈 + 빨간 열매 */
function gardenBush(): THREE.Group {
  const g = new THREE.Group();
  const leaf = std('#2f5e40', { roughness: 0.95 });
  const leaf2 = std('#3a7150', { roughness: 0.95 });
  const snow = std('#f8fbff', { roughness: 1 });
  let r0 = 5;
  const rnd = () => ((r0 = (r0 * 16807) % 2147483647) / 2147483647);
  const lump = (r: number) => {
    const geo = new THREE.IcosahedronGeometry(r, 3);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = 1 + 0.07 * Math.sin(v.x * 9 + v.y * 5) * Math.cos(v.z * 8 - v.y * 4);
      v.multiplyScalar(n);
      if (v.y < -r * 0.35) v.y = -r * 0.35; // 바닥은 평평하게
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const parts: [number, number, number, number][] = [[0, 0, 0.95, 0], [0.62, 0.3, 0.68, 1], [-0.6, 0.22, 0.7, 1], [0.08, -0.52, 0.66, 0], [0.1, 0.55, 0.6, 0]];
  for (const [x, z, r, k] of parts) {
    const b = new THREE.Mesh(lump(r), k ? leaf2 : leaf);
    b.position.set(x, r * 0.35 + 0.02, z);
    g.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), snow);
    cap.position.set(x, r * 0.35 + r * 0.2, z);
    g.add(cap);
  }
  const berry = std('#c8282e', { roughness: 0.4 });
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, y = 0.35 + rnd() * 0.5;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), berry);
    b.position.set(Math.cos(a) * 1.0, y, Math.sin(a) * 0.9);
    g.add(b);
  }
  g.add(contactShadow(2.4, 2.2, 0.3));
  return g;
}

/** 정원길 디딤돌: 납작하고 모서리가 둥근 돌, 위에 눈이 살짝 */
function steppingStones(points: readonly { s: number; t: number }[]): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points.map((p) => at(p.s, p.t)), false, 'centripetal');
  const len = curve.getLength();
  const n = Math.max(2, Math.round(len / 0.95));
  const tones = ['#a99c88', '#9a8e7b', '#b4a893'].map((c) => std(c, { roughness: 0.95 }));
  let r0 = 3;
  const rnd = () => ((r0 = (r0 * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.38 + rnd() * 0.1, 0.42 + rnd() * 0.1, 0.08, 9), tones[i % 3]!);
    st.scale.set(1.25, 1, 0.9);
    st.rotation.y = rnd() * Math.PI;
    st.position.set(p.x + (rnd() - 0.5) * 0.15, 0.03, p.z + (rnd() - 0.5) * 0.15);
    st.receiveShadow = true;
    g.add(st);
  }
  return g;
}

function snowbank(): THREE.Group {
  const g = new THREE.Group();
  // Overlapping shovel loads share one surface. The shallow apron sinks into the yard.
  const geo = new THREE.PlaneGeometry(3.9, 2.95, 32, 24);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const colors: number[] = [];
  const packed = new THREE.Color('#ccd8e3'), fresh = new THREE.Color('#fffdf8');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const ridge = z - 0.16 * Math.sin(2.6 * x);
    const load = (dx: number, dz: number, width: number, depth: number) =>
      Math.exp(-((dx / width) ** 2 + (dz / depth) ** 2));
    const h = 0.97 * load(x + 0.47, ridge + 0.08, 0.84, 0.62)
      + 0.74 * load(x - 0.62, ridge - 0.1, 0.65, 0.55)
      + 0.33 * load(x + 0.1, z - 0.57, 0.86, 0.42);
    const grain = Math.sin(8 * x + 3 * z) * Math.cos(6 * z - x);
    pos.setY(i, h * (1 + 0.055 * grain) - 0.065);
    const color = packed.clone().lerp(fresh, THREE.MathUtils.clamp(0.32 + h * 0.7 + grain * 0.04, 0, 1));
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mound = new THREE.Mesh(geo, std('#ffffff', { vertexColors: true, roughness: 1 }));
  mound.receiveShadow = true;
  g.add(mound, contactShadow(3.2, 2.1, 0.15));
  return g;
}

function gardenBench(): THREE.Group {
  const group = new THREE.Group();
  const { width, depth, height } = YARD_BENCH;
  const frame = std('#373f46', { roughness: 0.7 });
  const wood = [std('#805137'), std('#9c6747')];
  const plank = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(roundedBox(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.2);
    plank(0.16, 0.62, 0.17, x, 0.31, depth / 2 - 0.14, frame);
    plank(0.16, height - 0.07, 0.17, x, (height - 0.07) / 2, -depth / 2 + 0.16, frame);
  }
  for (let slat = 0; slat < 3; slat++) {
    plank(width, 0.12, 0.3, 0, 0.63, -0.25 + 0.32 * slat, wood[slat % 2]!);
  }
  for (let slat = 0; slat < 4; slat++) {
    plank(width, 0.183, 0.15, 0, 0.76 + 0.198 * slat, -depth / 2 + 0.1, wood[slat % 2]!);
  }
  group.add(contactShadow(width + 0.45, depth + 0.4, 0.28));
  return group;
}

function logs(): THREE.Group {
  const g = new THREE.Group();
  const bark = std('#70492f'), cut = std('#c69566');
  // Staggered ends and nested rows leave the wood visible below the snow line.
  const radius = 0.27;
  for (let row = 0; row < 4; row++) {
    const count = 4 - row;
    for (let col = 0; col < count; col++) {
      const x = (col - (count - 1) / 2) * 0.53;
      const y = radius + row * 0.455;
      const seed = row * 7 + col;
      const length = 1.48 + 0.14 * Math.cos(seed * 2);
      const z = 0.095 * Math.sin(seed * 4);
      const log = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), [bark, cut, cut]);
      log.rotation.x = Math.PI / 2;
      log.position.set(x, y, z);
      g.add(log);
      if (col > 0 && col < count - 1) continue;
      // Snow settles on the crown and outward-facing shoulders, thinning into the bark at the edges.
      const cap = new THREE.PlaneGeometry(2, 2, 12, 18);
      const pos = cap.getAttribute('position');
      const tilt = count === 1 ? 0.04 : Math.sign(x) * 0.72;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i), v = pos.getY(i);
        const angle = tilt + u * (1.06 + 0.13 * Math.sin(4 * v + seed));
        const taper = Math.max(0, 1 - u * u) * Math.max(0, 1 - v ** 6);
        const thickness = (count === 1 ? 0.17 : 0.105) * taper * (1 + 0.17 * Math.sin(5 * v + seed));
        const r = radius - 0.013 + thickness;
        pos.setXYZ(i, x + r * Math.sin(angle), y + r * Math.cos(angle),
          z - v * (length * 0.48 - 0.025 * Math.cos(u * 3 + seed)));
      }
      cap.computeVertexNormals();
      g.add(new THREE.Mesh(cap, snowMat));
    }
  }
  g.add(contactShadow(2.4, 1.8, 0.3));
  return g;
}

/** 초인종: 금색 판 + 빨간 단추 + 위에 작은 종 그림, 아래 작은 등. press(k): 눌린 뒤 지난 비율(단추가 빛난다) */
function doorbellPlate(): { group: THREE.Group; press(k: number): void } {
  const g = new THREE.Group();
  const gold = std('#e0b64e', { roughness: 0.3, metalness: 0.75 });
  const plate = new THREE.Mesh(roundedBox(0.8, 1.05, 0.1), gold);
  g.add(plate);
  const buttonMat = new THREE.MeshStandardMaterial({ color: '#c8282e', roughness: 0.4, emissive: '#ff3b30', emissiveIntensity: 0 });
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.12, 20), buttonMat);
  button.rotation.x = Math.PI / 2;
  button.position.set(0, -0.12, 0.08);
  g.add(button);
  // 위: 작은 종 그림(금색 반구 + 추)
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#f2c230', { roughness: 0.3, metalness: 0.6 }));
  bell.position.set(0, 0.26, 0.07);
  g.add(bell);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), std('#5a3620'));
  knob.position.set(0, 0.25, 0.1);
  g.add(knob);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0, depthWrite: false }));
  glow.position.z = 0.14;
  g.add(glow);
  return {
    group: g,
    press(k) {
      const on = k >= 0 && k < 1 ? 1 - k : 0;
      buttonMat.emissiveIntensity = 1.2 * on;
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.7 * on;
      button.position.z = 0.08 - 0.05 * on;
    },
  };
}

function porchSwitchBox() {
  const group = new THREE.Group();
  const metal = std('#495868', { roughness: 0.75 });
  const inset = std('#263441');
  const cap = std('#b6c3c7');
  const amber = new THREE.MeshBasicMaterial({ color: '#ffca70' });
  const pipeLength = PORCH_SWITCH.y - 0.22;
  const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, pipeLength, 8), metal);
  conduit.position.set(0, -pipeLength / 2, -0.045);
  const body = new THREE.Mesh(roundedBox(0.63, 0.76, 0.23), metal);
  const hood = new THREE.Mesh(roundedBox(0.72, 0.09, 0.33), cap);
  hood.position.set(0, 0.385, 0.04);
  const seal = new THREE.Mesh(roundedBox(0.32, 0.36, 0.06), inset);
  seal.position.set(0, -0.075, 0.13);
  const lever = new THREE.Mesh(roundedBox(0.18, 0.22, 0.1), cap);
  lever.position.set(0, -0.03, 0.19);
  const status = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), amber);
  status.position.set(0, 0.2, 0.127);
  group.add(conduit, body, hood, seal, lever, status);
  return {
    group,
    setOff(off: boolean) {
      lever.rotation.x = off ? 0.53 : -0.53;
      amber.color.set(off ? '#35464d' : '#ffca70');
    },
  };
}

/** 현관 센서등: 문 위 둥근 등(등 안에 감지기가 들어 있다: 따로 달린 감지 상자는 없앴다, 2026-12-02). 끄는 건 벽 스위치로만 */
function porchSensor() {
  const lamp = new THREE.Group();
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd36b', emissiveIntensity: 0.05, roughness: 0.4 });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), lampMat);
  lamp.add(globe);
  const spill = new THREE.PointLight('#ffd599', 0, 9, 2);
  spill.position.y = -0.32;
  lamp.add(spill);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.16, 16), std('#3b3f4a', { roughness: 0.5, metalness: 0.5 }));
  cap.position.y = 0.32;
  lamp.add(cap);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.19, 10), std('#3b3f4a'));
  arm.position.y = 0.45;
  lamp.add(arm);
  const pool = warmPool(4.2);
  (pool.material as THREE.MeshBasicMaterial).opacity = 0;
  return {
    lamp,
    set(on: number, cutPower: boolean) {
      lampMat.color.set(cutPower ? '#6d737d' : '#fff3c4');
      lampMat.emissiveIntensity = cutPower ? 0 : 0.05 + 2.2 * on;
      spill.intensity = cutPower ? 0 : 17 * on;
      (pool.material as THREE.MeshBasicMaterial).opacity = cutPower ? 0 : 0.75 * on;
    },
    pool,
  };
}

/** 현관에 나온 유나: 3D 에셋이면 서서 두리번(고개·윗몸), 없으면 그림책 화풍 세움판 세 장 */
function doorYuna(yuna3d: YunaAvatar | null): { group: THREE.Group; look(i: number, smile?: boolean): void } {
  const g = new THREE.Group();
  if (yuna3d) {
    g.add(yuna3d.root);
    yuna3d.play('Idle');
    return {
      group: g,
      // smile: 문 앞 선물을 내려다본다
      look(i, smile) {
        yuna3d.look(smile ? 0 : -i * 0.6, smile ? 0.45 : 0);
      },
    };
  }
  // 두리번(왼·가운데·오른쪽) 셋 + 선물을 발견해 웃는 얼굴 하나
  const mats = [[-1, 0], [0, 0], [1, 0], [0, 1]].map(([look, mood]) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const x = c.getContext('2d')!;
    // 아래: 바지·신발(스웨터 아래로 이어진다)
    x.fillStyle = '#2b3a67';
    x.fillRect(84, 250, 40, 200);
    x.fillRect(132, 250, 40, 200);
    x.fillStyle = '#5a3620';
    x.beginPath();
    x.ellipse(100, 460, 30, 14, 0, 0, Math.PI * 2);
    x.ellipse(156, 460, 30, 14, 0, 0, Math.PI * 2);
    x.fill();
    // 몸통(스웨터 아랫단)
    x.fillStyle = YUNA_2D.sweater;
    x.fillRect(70, 230, 116, 40);
    drawPerson(x, YUNA_2D, 128, 260, 0.95, { mood, look });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5 });
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.6), mats[1]);
  m.position.y = 1.8;
  g.add(m);
  return {
    group: g,
    look(i, smile) {
      m.material = smile ? mats[3]! : mats[Math.max(0, Math.min(2, i + 1))]!;
    },
  };
}

export interface Ch1Scene {
  root: THREE.Group;
  /** 매 프레임(창가·현관 유나 동작) */
  update(t: number): void;
  /** 창가 유나 자리(월드). 사용자 에셋으로 사람을 세울 곳 */
  yunaSeat: THREE.Vector3;
  yunaPlaceholder: THREE.Object3D;
  /** 창 성에(끝 장면에서 걷는다) */
  frost: THREE.Object3D;
  /** 창가 유나 자리 모습(사용자 에셋이 오기 전 실루엣): 유나 시선 단계 */
  setGaze(phase: 'away' | 'turn' | 'look' | 'back' | 'gone' | 'door' | 'peer' | 'peerLeft' | 'show', k: number, t: number): void;
  /** 창가 유나가 3D 에셋인가(그렇다면 끝 장면 스케치북도 에셋 안의 것을 쓴다: setGaze 'show') */
  yunaModel: boolean;
  /** 창 가운데(월드, 망보는 작은 화면이 보는 곳) */
  windowCenter: THREE.Vector3;
  /** 현관 계단 위 선물 두 자리(월드) */
  doorstep: THREE.Vector3[];
  markDelivery(active: boolean): void;
  /** 초인종이 눌린 뒤 지난 비율(0~1, 단추가 빛난다) */
  ringBell(k: number): void;
  /** 현관 센서등: on 0~1(켜짐), cover 0~1(눈에 덮인 정도) */
  setPorchLight(on: number, cutPower: boolean): void;
  /** 현관문 가운데(월드, 끝 장면 사진기가 먼저 보는 곳) */
  doorCenter: THREE.Vector3;
  /** 현관문: open 0(닫힘)~1(열림), yunaLook: 문간 유나가 보는 쪽(-1·0·1), null이면 유나 없음 */
  /** sill: 선물을 발견하는 끝 장면(문턱에 서서 매트의 선물을 앞에 둔다) */
  setDoor(open: number, yunaLook: number | null, smile?: boolean, sill?: boolean): void;
  /** 유나네 대문 열림 정도(0 닫힘 ~ 1 활짝) */
  setGateOpen(k: number): void;
  /** 잠긴 대문 덜컹(k: 0~1, 지난 비율) */
  rattleGate(id: string, k: number): void;
}

export function createChapter1Scene(models: Models, base: string, detail: Detail): Ch1Scene {
  const root = new THREE.Group();
  // 바닥: 넓은 눈밭
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), std('#eef2f8', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.userData.flat = true;
  root.add(ground);
  const g0 = W(24, -2);
  ground.position.x = g0.x;
  ground.position.z = g0.z;

  // 다진 눈길: 길마다 가운데 줄(맞는 길만 다져 있으면 답이 보인다). 대문 → 현관은 앞마당 안 발자국 길
  const { M, D, X, LU, RU, U } = STREETS;
  const mid = (a: number, b: number) => (a + b) / 2;
  const roads: { s: number; t: number }[][] = [
    [{ s: -14, t: 0 }, { s: ARCH.s, t: 0 }, { s: 10, t: 0.3 }, { s: mid(X.s0, X.s1), t: 0 }],
    [{ s: mid(D.s0, D.s1), t: M.t0 + 0.5 }, { s: mid(D.s0, D.s1), t: D.t0 + 1 }],
    [{ s: mid(X.s0, X.s1), t: X.t0 + 3 }, { s: mid(X.s0, X.s1) + 0.3, t: 0 }, { s: mid(X.s0, X.s1), t: X.t1 - 3 }],
    [{ s: mid(X.s0, X.s1), t: mid(LU.t0, LU.t1) }, { s: mid(U.s0, U.s1), t: mid(LU.t0, LU.t1) }],
    [{ s: mid(X.s0, X.s1), t: mid(RU.t0, RU.t1) }, { s: RU.s1 - 1, t: mid(RU.t0, RU.t1) }],
    [{ s: mid(U.s0, U.s1), t: U.t0 + 3 }, { s: mid(U.s0, U.s1) + 0.4, t: -8 }, { s: mid(U.s0, U.s1), t: U.t1 - 2.5 }],
  ];
  for (const r of roads) root.add(packedPath(base, detail, { width: 3.0, points: r.map((p) => W(p.s, p.t)) }));

  // 돌 아치
  const arch = stoneArch();
  arch.position.copy(at(ARCH.s, 0));
  arch.rotation.y = YAW.back; // 아치 면이 사진기 쪽
  arch.userData.fadeable = true;
  root.add(arch);

  // 길 둘레 울타리(바깥쪽에 눈둑): 선분 가운데에서 양옆 중 길이 아닌 쪽이 바깥
  for (const [a, b] of STREET_FENCES) {
    const ms = mid(a.s, b.s), mt = mid(a.t, b.t);
    const ns = a.t === b.t ? 1 : 0, nt = a.t === b.t ? 0 : 1; // 선분에 수직인 골목 좌표 방향
    const sign = inStreet(ms + ns * 0.8, mt + nt * 0.8) ? -1 : 1;
    const o = W(ns * sign, nt * sign);
    root.add(edgeFence(models, W(a.s, a.t), W(b.s, b.t), undefined, o));
  }
  for (const [a, b] of YUNA_FENCES) {
    const start = at(a.s, a.t), end = at(b.s, b.t);
    const length = start.distanceTo(end);
    // Fit whole fence panels between the stone wall and house corners.
    const panels = Math.max(1, Math.round(length / 2.7));
    root.add(edgeFence(models, start, end, length / (2.5 * panels) - 0.000001));
  }
  // 아치 아래쪽 눈둑(시작 자리 뒤)
  root.add(berm([W(-15, -4.5), W(-15.5, 0), W(-15, 4.5)], 3, 0.7, 3));

  // 집·우편함·화분
  const pots: Pot[] = [];
  const home = yunaHouseShell();
  for (const h of CH1_HOUSES) {
    const c = at(h.s, h.t);
    const house = h.yuna ? home.group : alleyHouse(models, { x: c.x, z: c.z, rotY: faceYaw(h), scale: HOUSE_SCALE });
    if (h.yuna) {
      house.position.copy(c);
      house.rotation.y = YAW.back;
    } else house.userData.fadeable = true;
    root.add(house);
    const m = mailboxOf(h);
    const mb = mailbox(models, h.mail);
    mb.position.copy(at(m.s, m.t));
    // 우편함 앞(+z)이 골목·대문 바깥쪽을 보게
    mb.rotation.y = h.faces === 'back' ? YAW.back : h.faces === 'left' ? YAW.left : YAW.right;
    root.add(mb);
    const p = pot(h.pot);
    const pp = potOf(h);
    p.group.position.copy(at(pp.s, pp.t));
    p.group.rotation.y = faceYaw(h);
    root.add(p.group);
    pots.push(p);

    // 문 앞 발판
    const d = doorOf(h);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), std('#8c4a3a', { roughness: 1 }));
    mat.rotation.set(-Math.PI / 2, 0, -faceYaw(h));
    mat.position.copy(at(d.s, d.t, 0.012));
    mat.userData.flat = true;
    root.add(mat);
    // 골목 울타리의 작은 나무 대문(배경 집: 들어갈 수 없다)
    if (!h.lowWall) {
      const gt = gateOf(h);
      const gate = new THREE.Group();
      const wood = std('#7a4a2a', { roughness: 0.9 });
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, TOWN.fence + 0.55, 0.28), wood);
        post.position.set(sx * 1.25, (TOWN.fence + 0.55) / 2, 0);
        gate.add(post);
        const cap = new THREE.Mesh(roundedBox(0.4, 0.14, 0.4), snowMat);
        cap.position.set(sx * 1.25, TOWN.fence + 0.6, 0);
        gate.add(cap);
      }
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.2, TOWN.fence * 0.85, 0.12), std('#b5703f', { roughness: 0.9 }));
      panel.position.y = TOWN.fence * 0.5;
      gate.add(panel);
      for (const y of [0.35, 0.75]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.08, 0.16), wood);
        slat.position.y = TOWN.fence * y;
        gate.add(slat);
      }
      gate.position.copy(at(gt.s, gt.t));
      gate.rotation.y = faceYaw(h);
      root.add(gate);
    } else {
      // 낮은 담 집: 문 앞 따뜻한 빛(네 집 모두 같게: 불빛으로는 못 고른다)
      const glow = warmPool(2.8);
      const dd = housePointAhead(h, d);
      glow.position.copy(at(dd.s, dd.t, 0.006));
      root.add(glow);
    }
  }
  void HOUSE_HALF;

  // 낮은 돌담(대문 자리는 비운다) + 나무 대문 넷(칠이 서로 다르다)
  for (const [a, b] of LOW_WALLS) root.add(lowWall(a, b));
  const PAINT: Record<string, string> = { yuna: '#f1ece2', A: '#5f8f5a', B: '#b5703f', C: '#7f9fc4' };
  const gates = new Map<string, { leaf: THREE.Group; base: number; openSign: number }>();
  for (const g of GATES) {
    const yg = yardGate(g, PAINT[g.id] ?? '#b5703f');
    root.add(yg.group);
    gates.set(g.id, { leaf: yg.leaf, base: yg.leaf.rotation.y, openSign: yg.openSign });
  }

  // 길잡이: 갈림길의 빨간 우체통(골목에서 올라오면 정면), 윗길 모퉁이의 큰 장식 트리
  const pb = postBox();
  pb.position.copy(at(LANDMARKS.postBox.s, LANDMARKS.postBox.t));
  pb.rotation.y = YAW.back;
  root.add(pb);
  const ct = createVillageTree({ lights: true });
  ct.scale.setScalar(0.62);
  ct.position.copy(at(LANDMARKS.cornerTree.s, LANDMARKS.cornerTree.t));
  ct.userData.fadeable = true;
  root.add(ct);

  // 유나네 창가
  const windowYuna = createYuna(models);
  const win = yunaRoomWindow(windowYuna);
  win.group.position.copy(at(YUNA_WINDOW.s + 1.42, YUNA_WINDOW.t));
  win.group.rotation.y = YAW.back;
  root.add(win.group);
  win.group.updateMatrixWorld(true);
  const yunaSeat = win.group.localToWorld(win.seat.clone());

  // 가로등(길가), 나무(길 사이 빈 땅·바깥). 길 안은 비운다
  for (const [ls, lt] of [[2, LANE_HALF + 1.2], [14, -LANE_HALF - 1.2], [X.s1 + 1.2, -10], [X.s1 + 1.2, 12], [LU.s0 + 6, LU.t0 - 1.2], [U.s0 - 1.2, -4], [RU.s0 + 7, RU.t1 + 1.2]] as const) {
    const l = townLamp();
    l.position.copy(at(ls, lt));
    l.userData.fadeable = true;
    root.add(l);
  }
  const trees: [number, number, 'treeSnowA' | 'treeSnowB'][] = [
    [-9, -7, 'treeSnowA'], [-10, 7.5, 'treeSnowB'],
    // 갈림길 위 빈 땅(우체통 뒤): 윗길 바로 아래는 비운다(큰 나무가 윗길의 요정을 가렸다)
    [25.2, -14, 'treeSnowB'], [25.4, -6, 'treeSnowA'], [25.2, 6, 'treeSnowB'], [25.6, 15.6, 'treeSnowA'],
    // 골목 오른쪽 집 위, 갈래 사이
    [12.5, 8, 'treeSnowA'], [12, 15, 'treeSnowB'], [13.5, -8, 'treeSnowA'],
    // 바깥 둘레
    [20, -32, 'treeSnowB'], [36, -32, 'treeSnowA'], [8, 29, 'treeSnowA'], [24, 29, 'treeSnowB'], [-3, -9, 'treeSnowB'],
  ];
  for (const [ts, tt, n] of trees) {
    const tr = kenneyProp(models, n, ts > 20 && ts < 34 ? 4.2 : 5.4);
    if (!tr) continue;
    tr.position.copy(at(ts, tt));
    tr.userData.fadeable = true;
    root.add(tr);
  }

  const bucket = new THREE.Group();
  const metal = std('#7299a2', { metalness: 0.35, roughness: 0.48, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.46, 0.95, 16, 1, true), metal);
  body.position.y = 0.48;
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 16), snowMat);
  snow.position.y = 0.86;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.055, 8, 18, Math.PI), metal);
  handle.position.y = 0.83;
  bucket.add(body, snow, handle);
  bucket.position.copy(at(BUCKET.s, BUCKET.t));
  bucket.rotation.y = YAW.back;
  root.add(bucket);
  root.add(steppingStones(GARDEN_PATH));
  const makers = { bench: gardenBench, snowbank, snowman: () => gardenSnowman(models), tree: () => gardenTree(models), bush: gardenBush, logs } as const;
  for (const c of COVERS) {
    const o = makers[c.kind]();
    o.position.copy(at(c.s, c.t));
    o.rotation.y = YAW.back + (c.kind === 'snowman' ? -0.5 : 0);
    if (c.kind === 'snowbank') {
      o.scale.setScalar(c.r / 1.2);
      o.rotation.y += (c.t - 6.5) * 0.21;
    }
    o.userData.fadeable = true;
    root.add(o);
  }
  const door = doorOf(CH1_HOUSES.find((h) => h.yuna)!);
  const { s: matS, t: matT, width, depth } = DELIVERY_MAT;
  const matY = YUNA_HOME.stoop;
  const doorstep = GIFT_OFFSETS.map((offset) => at(matS, matT + offset, matY + 0.046));
  const mat = new THREE.Group();
  const trim = std('#e4b574', { emissive: '#ec9b3a', emissiveIntensity: 0 });
  mat.add(new THREE.Mesh(roundedBox(width, 0.04, depth), trim));
  const field = new THREE.Mesh(roundedBox(width - 0.13, 0.034, depth - 0.13), std('#963d32'));
  field.position.y = 0.01;
  mat.add(field);
  // 리본과 상자 실루엣을 매트에 짜 넣은 듯한 문양.
  const patch = (x: number, z: number, w: number, d: number, color: THREE.Material) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, d), color);
    piece.position.set(x, 0.033, z);
    mat.add(piece);
  };
  patch(0, 0.08, 0.47, 0.3, trim);
  patch(0, -0.095, 0.52, 0.055, trim);
  patch(-0.09, -0.17, 0.15, 0.045, trim);
  patch(0.09, -0.17, 0.15, 0.045, trim);
  patch(0, 0.08, 0.055, 0.3, field.material);
  mat.position.copy(at(matS, matT, matY + 0.01));
  mat.rotation.y = YAW.back;
  root.add(mat);
  // 초인종(문 오른쪽 벽, 창가 쪽)
  const bellPlate = doorbellPlate();
  bellPlate.group.scale.setScalar(0.58);
  bellPlate.group.position.copy(at(DOORBELL.s - 0.06, DOORBELL.t, DOORBELL.y));
  bellPlate.group.rotation.y = YAW.back;
  root.add(bellPlate.group);
  // 현관문이 열리면: 문간에 따뜻한 방 빛 + 문간에 선 유나(두리번)
  const stoopY = YUNA_HOME.stoop;
  const doorway = entryHall();
  doorway.position.copy(at(door.s, PORCH.t, stoopY));
  doorway.rotation.y = YAW.back;
  root.add(doorway);
  const porchYuna = createYuna(models);
  const dy = doorYuna(porchYuna);
  // 두리번: 문을 열고 계단 윗단 앞쪽에 나와 선다(현관 지붕에 머리가 가리지 않게).
  // 발견: 매트의 선물을 밟지 않게 문턱에 서서 앞에 놓인 선물을 내려다본다.
  const doorYunaOut = at(door.s - 1.3, PORCH.t, stoopY);
  const doorYunaSill = at(door.s - 0.05, PORCH.t, stoopY);
  dy.group.position.copy(doorYunaOut);
  dy.group.rotation.y = YAW.back;
  dy.group.visible = false;
  root.add(dy.group);
  // 처마 아래에 조명과 감지기를 고정한다.
  const ps = porchSensor();
  const wallSwitch = porchSwitchBox();
  wallSwitch.group.position.copy(at(PORCH_SWITCH.s, PORCH_SWITCH.t, PORCH_SWITCH.y));
  wallSwitch.group.rotation.y = YAW.back;
  root.add(wallSwitch.group);
  root.add(footprints([W(53.3, -8.1), W(55.35, -6.15), W(57.6, -5.2)]));
  ps.lamp.position.copy(at(door.s - PORCH_CANOPY.depth + 0.35, PORCH.t, PORCH_CANOPY.lipY - 0.44));
  ps.lamp.rotation.y = YAW.back;
  root.add(ps.lamp);
  ps.pool.position.copy(at(door.s - 2.0, PORCH.t, 0.02));
  root.add(ps.pool);
  const windowCenter = win.group.localToWorld(new THREE.Vector3(0, YUNA_WINDOW.sill + YUNA_WINDOW.height / 2, 1.5));
  const sil = win.silhouette;
  const baseY = sil.position.y;
  const baseX = sil.position.x;
  let lastT: number | null = null;
  /** 창가 3D 유나: 단계마다 동작·몸 방향·자리 */
  const gaze3d = (y: YunaAvatar, phase: Parameters<Ch1Scene['setGaze']>[0], k: number) => {
    sil.visible = true;
    sil.position.set(baseX, baseY, win.seat.z);
    sil.rotation.y = 0;
    if (phase === 'gone') {
      // 초인종: 몸을 돌려 현관 쪽(왼쪽)으로 걸어 나가 창이 빈다 → 끝에 걸어 돌아온다
      const out = Math.min(1, k / 0.1, (1 - k) / 0.1);
      const leaving = k < 0.5;
      sil.position.x = baseX - out * 2.3;
      sil.position.y = baseY - STOOL_H * Math.min(1, out * 2.5); // 발판에서 내려와 걷는다
      sil.rotation.y = leaving ? -Math.PI / 2 : Math.PI / 2;
      sil.visible = out < 0.98;
      if (out < 0.02) {
        sil.rotation.y = 0;
        y.play('WindowLook');
      } else y.play('Walk', { fade: 0.2 });
      return;
    }
    if (phase === 'peer' || phase === 'peerLeft') {
      const side = phase === 'peerLeft' ? -1 : 1;
      const lean = Math.min(1, (1 - k) * 6);
      sil.rotation.y = side * 0.55 * lean;
      sil.position.x = baseX + side * 0.55 * lean;
      sil.position.z = win.seat.z + 0.2 * lean;
      y.play('WindowLook');
      return;
    }
    if (phase === 'show') {
      // 끝: 다 그린 고래 스케치북을 머리 위로 들어 보인다(마지막 자세 유지)
      y.play('ShowSketch', { once: true, fade: 0.3 });
      return;
    }
    const e = k * k * (3 - 2 * k);
    const turn = phase === 'away' ? 0 : phase === 'turn' ? e : phase === 'back' ? 1 - e : 1;
    sil.rotation.y = Math.PI * (1 - turn);
    y.play(turn > 0.5 ? 'WindowLook' : 'Idle');
  };
  return {
    root,
    doorstep,
    markDelivery(active) {
      trim.emissiveIntensity = active ? 0.9 : 0;
    },
    doorCenter: at(door.s, PORCH.t, stoopY + 2.0),
    ringBell(k) {
      bellPlate.press(k);
    },
    setPorchLight(on, cutPower) {
      ps.set(on, cutPower);
      wallSwitch.setOff(cutPower);
    },
    setDoor(open, yunaLook, smile, sill) {
      home.leaf.rotation.y = 1.53 * open;
      dy.group.visible = yunaLook !== null && open > 0.3;
      dy.group.position.copy(sill ? doorYunaSill : doorYunaOut);
      if (yunaLook !== null) dy.look(Math.round(yunaLook), smile);
    },
    yunaSeat,
    yunaPlaceholder: sil,
    frost: win.frost,
    windowCenter,
    yunaModel: !!windowYuna,
    setGaze(phase, k, t) {
      // door: 현관에 나가 있다(창은 비어 있다)
      if (phase === 'door') {
        sil.visible = false;
        return;
      }
      if (windowYuna) {
        gaze3d(windowYuna, phase, k);
        return;
      }
      // gone: 초인종에 일어나 옆으로 걸어 나가 창이 빈다(처음 0.08·끝 0.08 동안 나가고 들어온다)
      if (phase === 'gone') {
        const out = Math.min(1, k / 0.08, (1 - k) / 0.08);
        sil.rotation.y = Math.PI * 0.5;
        sil.position.x = baseX + out * YUNA_WINDOW.width * 0.8;
        sil.position.y = baseY;
        sil.visible = out < 0.98;
        return;
      }
      sil.visible = true;
      sil.position.x = baseX;
      // peer: 창문 톡 소리에 창에 바짝 붙어 창 쪽(오른쪽)을 내다본다
      if (phase === 'peer' || phase === 'peerLeft') {
        const side = phase === 'peerLeft' ? -1 : 1;
        const lean = Math.min(1, (1 - k) * 6);
        sil.rotation.y = side * 0.68 * lean;
        sil.position.x = baseX + side * 0.58 * lean;
        sil.position.y = baseY + 0.16 * lean;
        return;
      }
      // away: 등을 보이고 고개 숙여 그림(살짝 들썩) / turn: 일어나며 돌아선다 / look·show: 창밖을 본다 / back: 다시 돌아앉는다
      const e = k * k * (3 - 2 * k);
      const turn = phase === 'away' ? 0 : phase === 'turn' ? e : phase === 'back' ? 1 - e : 1;
      sil.rotation.y = Math.PI * (1 - turn);
      sil.position.y = baseY - 0.28 * (1 - turn) + (phase === 'away' ? Math.abs(Math.sin(t * 5)) * 0.03 : 0);
    },
    update(t) {
      for (const p of pots) if (p.spin) p.spin.rotation.z = -t * 2.2;
      const dt = lastT === null ? 0 : Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      windowYuna?.update(dt);
      if (porchYuna && dy.group.visible) porchYuna.update(dt);
    },
    setGateOpen(k) {
      const g = gates.get('yuna');
      if (g) g.leaf.rotation.y = g.base + g.openSign * 1.75 * k;
    },
    rattleGate(id, k) {
      const g = gates.get(id);
      if (g) g.leaf.rotation.y = g.base + g.openSign * Math.sin(k * Math.PI * 6) * 0.06 * (1 - k);
    },
  };
}
