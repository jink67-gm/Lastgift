// 4장 공간 그리기: 눈 덮인 담장길 → 정원 담장·정원문(너머로 불 꺼진 트리 꼭대기) → 할머니네 정원.
// 트리(전구 줄 셋 + 꼭대기 별), 트리 밑동 단자 셋, 도토의 손발전기(바늘·별 표시)·연결판, 전선, 스위치 둘,
// 트리에서 떨어져 눈에 반쯤 묻힌 장식 공, 할머니의 삼각대 사진기. 배치는 src/data/chapter4.ts만 따른다(판정과 같은 값).
import * as THREE from 'three';
import {
  CH4_START,
  GARDEN,
  GARDEN_PROPS,
  GARDEN_WALL,
  GRANDMA_HOUSE,
  LANE_HALF,
  ORNAMENTS,
  PADS,
  SWITCHES,
  TERMINALS,
  TREE,
  TRIPOD,
  W,
  WIRES,
  type SwitchId,
  type WireColor,
  type WireShape,
} from '../data/chapter4';
import { YAW } from '../data/lane';
import { kenneyProp } from './kenney';
import type { Models } from './models';
import { townBench, townLamp } from './plaza';
import { leaningSled } from './chapter3';
import { alleyHouse, berm, contactShadow, footprints, packedPath, roundedBox, type Detail } from './plazaDressing';
import { warmPool } from './winterLight';
import { drawHouseStamp } from '../ui/envelope';
import { glowTexture, rng, snowGeometry, starGeometry, tierGeometry } from './villageTree';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const snowMat = std('#f4f7fc', { roughness: 1 });
export const WIRE_HEX: Record<WireColor, string> = { red: '#e0342f', blue: '#2f6fd0', yellow: '#f0c020' };

const at = (s: number, t: number, y = 0) => {
  const p = W(s, t);
  return new THREE.Vector3(p.x, y, p.z);
};

/** 표시 도형(평면, 원점 가운데, +z를 본다) */
export function shapeMesh(shape: WireShape, size: number, color: string): THREE.Mesh {
  let geo: THREE.BufferGeometry;
  if (shape === 'circle') geo = new THREE.CircleGeometry(size * 0.5, 24);
  else if (shape === 'triangle') geo = new THREE.CircleGeometry(size * 0.6, 3, Math.PI / 2);
  else geo = new THREE.PlaneGeometry(size * 0.85, size * 0.85);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
}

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

export interface Tree {
  group: THREE.Group;
  /** 전구 줄 밝기(0~1, 줄마다) */
  setString(c: WireColor, k: number): void;
  /** 불 켜기 진행(0~1): 아래 가지부터 꼭대기 별까지 */
  setLit(k: number): void;
  /** 전구 자리(월드): 올해 사진 위에 할머니가 노란 색연필로 불빛을 그린 곳 */
  bulbs(): THREE.Vector3[];
}

/**
 * 큰 트리: 광장 트리처럼 가지 끝이 처지는 층(정점 색) + 층 윗면 눈 + 금빛 줄 + 장식 공(꼭지) + 전구 줄 셋(나선) + 꼭대기 별.
 * 불이 꺼져 있을 때도 트리로 읽히게 장식·눈은 늘 보이고, 전구는 어두운 유리알로 있다.
 */
function bigTree(): Tree {
  const g = new THREE.Group();
  g.name = 'grandmaTree';
  const rand = rng(20261203);
  const H = TREE.height;
  const baseR = 2.45; // 가지 끝까지(단자 2.9 안쪽, 단자 위로 가지가 덮지 않게)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1.6, 10), std('#6a4428', { roughness: 0.9 }));
  trunk.position.y = 0.8;
  g.add(trunk);
  // 가지 층: 아래에서 위로 작아지며 겹친다(꼭대기 = 별 아래)
  const n = 9;
  const raw: { y: number; r: number; h: number }[] = [];
  let y = 0;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const h = 2.1 - u * 0.9;
    raw.push({ y: y + h / 2, r: baseR * (1 - u * 0.8), h });
    y += h * 0.47;
  }
  const bottom0 = 1.35; // 아래 가지 끝(단자 표시판 위)
  const crown0 = raw[n - 1]!.y + raw[n - 1]!.h / 2;
  const sy = (H - 0.55 - bottom0) / crown0; // 별 아래까지 높이를 맞춘다
  const tiers = raw.map((t) => ({ y: bottom0 + t.y * sy, r: t.r, h: t.h * sy }));
  const crown = H - 0.55;
  const greens = ['#24583a', '#276040', '#2b6745', '#2a6443', '#2e6e49', '#31734d', '#357a51', '#387f55', '#3b8458'];
  const tierGeos: THREE.BufferGeometry[] = [];
  const snowGeos: THREE.BufferGeometry[] = [];
  const col = new THREE.Color(), dark = new THREE.Color('#123824'), lit = new THREE.Color();
  tiers.forEach((t, i) => {
    const tips = Math.max(7, Math.round(8 + t.r * 3));
    const tg = tierGeometry(t.r, t.h, tips, rand).toNonIndexed();
    tg.rotateY(i * 0.7);
    tg.translate(0, t.y, 0);
    col.set(greens[i]!);
    const tp = tg.attributes.position!;
    const c = new Float32Array(tp.count * 3);
    for (let k = 0; k < tp.count; k++) {
      const edge = Math.min(1, Math.max(0, (t.h / 2 - (tp.getY(k) - t.y)) / t.h));
      const rr = Math.hypot(tp.getX(k), tp.getZ(k)) / t.r;
      const mix = Math.min(1, 0.25 + edge * 0.5 + rr * 0.35) + (rand() - 0.5) * 0.12;
      lit.copy(dark).lerp(col, Math.min(1, mix));
      c.set([lit.r, lit.g, lit.b], k * 3);
    }
    tg.setAttribute('color', new THREE.BufferAttribute(c, 3));
    tg.deleteAttribute('uv');
    tierGeos.push(tg);
    const sg = snowGeometry(t.r, t.h, tips, rand).toNonIndexed();
    sg.rotateY(i * 0.7);
    sg.translate(0, t.y, 0);
    sg.deleteAttribute('uv');
    snowGeos.push(sg);
  });
  g.add(new THREE.Mesh(mergeGeometries(tierGeos)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })));
  g.add(new THREE.Mesh(mergeGeometries(snowGeos)!, new THREE.MeshStandardMaterial({ color: '#f4f8fd', roughness: 1, side: THREE.DoubleSide, emissive: '#141a26' })));
  const bottomY = tiers[0]!.y - tiers[0]!.h / 2;
  const envR = (yy: number) => Math.max(0.15, baseR * 1.02 * (1 - (yy - bottomY) / (crown - bottomY)));

  // 금빛 반짝이 줄(불 꺼져도 보인다)
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 200; i++) {
      const u = i / 200;
      const yy = bottomY + 0.6 + u * (crown - bottomY - 1.0);
      const a = u * 4.5 * Math.PI * 2 + 1.1;
      const rr = envR(yy) * 0.93 + 0.06;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, yy - 0.2 * Math.abs(Math.sin(a * 2.5)), Math.sin(a) * rr));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.05, 4, false), std('#e7c35a', { roughness: 0.35, metalness: 0.7 })));
  }
  // 장식 공(꼭지 달린, 층 가장자리 가지 끝)
  {
    const max = 40;
    const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0.5 }), max);
    const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.32, 0.3, 8), std('#d9b85a', { roughness: 0.3, metalness: 0.8 }), max);
    const deco = ['#c8333b', '#e0b64e', '#7b3fc4', '#d9dde5', '#c8333b', '#e07a2a'];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    let bi = 0;
    tiers.forEach((t, ti) => {
      const per = Math.max(3, Math.round(t.r * 2.6));
      for (let k = 0; k < per && bi < max; k++) {
        const a = (k / per) * Math.PI * 2 + ti * 0.9 + rand() * 0.3;
        const yy = t.y - t.h / 2 + t.h * (0.12 + rand() * 0.12);
        const rr = envR(yy) * 0.98 + 0.02;
        const sc = 0.13 + rand() * 0.07 + (ti < 2 ? 0.05 : 0);
        const p = new THREE.Vector3(Math.cos(a) * rr, yy - sc * 0.6, Math.sin(a) * rr);
        balls.setMatrixAt(bi, m.compose(p, q, new THREE.Vector3(sc, sc, sc)));
        balls.setColorAt(bi, c.set(deco[bi % deco.length]!));
        caps.setMatrixAt(bi, m.compose(p.clone().setY(p.y + sc * 0.98), q, new THREE.Vector3(sc, sc, sc)));
        bi++;
      }
    });
    balls.count = caps.count = bi;
    g.add(balls, caps);
  }
  // 전구 줄 셋: 서로 어긋난 나선. 아래에서 위로 순서를 기억(불 켜기 진행)
  const bulbs: { mesh: THREE.Mesh; color: WireColor; h: number }[] = [];
  const offCol: Record<WireColor, THREE.Color> = { red: new THREE.Color(), blue: new THREE.Color(), yellow: new THREE.Color() };
  const onCol: Record<WireColor, THREE.Color> = { red: new THREE.Color('#ff6b5e'), blue: new THREE.Color('#7fc8ff'), yellow: new THREE.Color('#ffd36b') };
  for (const w of WIRES) offCol[w.color].set(WIRE_HEX[w.color]).multiplyScalar(0.28);
  const bulbGeo = new THREE.IcosahedronGeometry(0.1, 1);
  WIRES.forEach((w, wi) => {
    const nb = 26;
    for (let i = 0; i < nb; i++) {
      const k = i / (nb - 1);
      const yy = bottomY + 0.3 + k * (crown - bottomY - 0.6);
      const a = k * Math.PI * 7 + (wi * Math.PI * 2) / 3;
      const rr = envR(yy) * 0.97 + 0.08;
      const mesh = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: offCol[w.color] }));
      mesh.position.set(Math.cos(a) * rr, yy - 0.12 * Math.abs(Math.sin(a * 2)), Math.sin(a) * rr);
      g.add(mesh);
      bulbs.push({ mesh, color: w.color, h: k });
    }
  });
  // 전구 빛무리(켜진 만큼만 밝다: 더하기 섞기라 검정 = 안 보임)
  const haloCols = new Float32Array(bulbs.length * 3);
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bulbs.flatMap((b) => [b.mesh.position.x * 1.02, b.mesh.position.y, b.mesh.position.z * 1.02])), 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(haloCols, 3));
  const halo = new THREE.Points(haloGeo, new THREE.PointsMaterial({ size: 0.75, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.name = 'treeBulbGlow';
  g.add(halo);
  // 꼭대기 별 + 후광
  const starMat = new THREE.MeshStandardMaterial({ color: '#b9a462', emissive: '#ffbf2e', emissiveIntensity: 0, roughness: 0.35, metalness: 0.4 });
  const star = new THREE.Mesh(starGeometry(0.62), starMat);
  star.position.y = crown + 0.5;
  star.name = 'treeStar';
  g.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd36b', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  starGlow.scale.setScalar(3.2);
  starGlow.position.y = star.position.y;
  g.add(starGlow);
  const glow = new THREE.PointLight('#ffcf7a', 0, 14, 1.6);
  glow.position.set(0, H * 0.45, 2.8);
  g.add(glow);
  g.add(contactShadow(7, 7, 0.32));
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !((o as THREE.Mesh).material instanceof THREE.MeshBasicMaterial)) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const strings: Record<WireColor, number> = { red: 0, blue: 0, yellow: 0 };
  let litK = 0;
  const tmp = new THREE.Color();
  const apply = () => {
    bulbs.forEach((b, i) => {
      // 아래에서 위로 한 알씩 번져 켜진다(바로 켜지지 않고 조금 차오른다)
      const up = Math.min(1, Math.max(0, (litK * 1.06 - b.h) / 0.06));
      const on = Math.max(strings[b.color], up);
      tmp.copy(offCol[b.color]).lerp(onCol[b.color], on);
      (b.mesh.material as THREE.MeshBasicMaterial).color.copy(tmp);
      tmp.copy(onCol[b.color]).multiplyScalar(on);
      haloCols.set([tmp.r, tmp.g, tmp.b], i * 3);
    });
    haloGeo.attributes.color!.needsUpdate = true;
    const st = Math.min(1, Math.max(0, (litK - 0.94) / 0.06)); // 전구가 다 켜진 뒤 별
    starMat.emissiveIntensity = 2.2 * st;
    starMat.color.set(st > 0 ? '#ffe680' : '#b9a462');
    star.scale.setScalar(1 + 0.25 * Math.sin(Math.PI * st));
    (starGlow.material as THREE.SpriteMaterial).opacity = 0.7 * st;
    glow.intensity = 30 * litK;
  };
  apply();
  return {
    group: g,
    setString(c, k) {
      if (strings[c] === k) return;
      strings[c] = k;
      apply();
    },
    setLit(k) {
      if (litK === k) return;
      litK = k;
      apply();
    },
    bulbs() {
      g.updateMatrixWorld(true);
      return bulbs.map((b) => b.mesh.getWorldPosition(new THREE.Vector3()));
    },
  };
}

/** 트리 밑동 단자: 작은 기둥 + 색·도형 표시 + 꽂는 구멍 */
function terminal(color: WireColor, shape: WireShape): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), std('#3b3f4a'));
  post.position.y = 0.4;
  g.add(post);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.06), std('#f2efe6'));
  plate.position.set(0, 0.55, 0.27);
  g.add(plate);
  const sign = shapeMesh(shape, 0.4, WIRE_HEX[color]);
  sign.position.set(0, 0.55, 0.31);
  g.add(sign);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), std('#111'));
  hole.position.set(0, 0.82, 0);
  g.add(hole);
  const cap = new THREE.Mesh(roundedBox(0.6, 0.1, 0.6), snowMat);
  cap.position.y = 0.86;
  g.add(cap);
  return g;
}

/** 전선 끝(꽂는 머리): 색 원통 + 도형 표시. 원점 = 바닥 */
export function plugMesh(color: WireColor, shape: WireShape): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 12), std(WIRE_HEX[color], { roughness: 0.5 }));
  body.position.y = 0.15;
  g.add(body);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8), std('#c9c9c9', { metalness: 0.6, roughness: 0.3 }));
  pin.position.y = 0.36;
  g.add(pin);
  const tag = shapeMesh(shape, 0.2, '#ffffff');
  tag.position.set(0, 0.16, 0.125);
  g.add(tag);
  return g;
}

/** 도토의 손발전기: 상자 + 돌리는 손잡이 + 바늘 계기(별 표시). 원점 = 바닥 */
export function generatorMesh(): { group: THREE.Group; setCharge(k: number): void; crank: THREE.Object3D } {
  const g = new THREE.Group();
  const box = new THREE.Mesh(roundedBox(0.7, 0.5, 0.5), std('#e07a2a'));
  box.position.y = 0.3;
  g.add(box);
  const crank = new THREE.Group();
  crank.position.set(0.38, 0.32, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.06), std('#3b3f4a'));
  arm.position.y = 0.14;
  crank.add(arm);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), std('#d23a3a'));
  knob.rotation.z = Math.PI / 2;
  knob.position.set(0.08, 0.28, 0);
  crank.add(knob);
  crank.rotation.order = 'ZXY';
  g.add(crank);
  // 계기: 흰 반원 + 오른쪽 끝 노란 별 + 바늘
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
  face.position.set(-0.05, 0.42, 0.26);
  g.add(face);
  const starMark = shapeMesh('circle', 0.08, '#f0b429');
  starMark.position.set(-0.05 + 0.17, 0.43, 0.262);
  g.add(starMark);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.18, 0.01), new THREE.MeshBasicMaterial({ color: '#1b2433' }));
  needle.geometry.translate(0, 0.09, 0);
  needle.position.set(-0.05, 0.42, 0.265);
  g.add(needle);
  g.add(contactShadow(0.9, 0.7, 0.25));
  return {
    group: g,
    crank,
    setCharge(k) {
      needle.rotation.z = Math.PI / 2 - k * Math.PI; // 왼쪽(0) → 오른쪽 별(1)
    },
  };
}

/** 연결판: 나무판 + 구멍 셋 + 가운데 전기 표시 */
export function boardMesh(): THREE.Group {
  const g = new THREE.Group();
  const plank = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.5), std('#b5703f'));
  plank.position.y = 0.2;
  g.add(plank);
  for (const [x, z] of [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), std('#7a4a2a'));
    leg.position.set(x!, 0.1, z!);
    g.add(leg);
  }
  WIRES.forEach((w, i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), std(WIRE_HEX[w.color]));
    s.position.set(-0.25 + i * 0.25, 0.25, 0.1);
    g.add(s);
  });
  const bolt = shapeMesh('triangle', 0.18, '#f0b429');
  bolt.rotation.x = -Math.PI / 2;
  bolt.position.set(0, 0.246, -0.12);
  g.add(bolt);
  g.add(contactShadow(1.0, 0.7, 0.22));
  return g;
}

/** 스위치 기둥: 큰 둥근 버튼 + 작은 등 */
function switchPost(): { group: THREE.Group; set(on: boolean, ready: boolean): void } {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), std('#3b3f4a'));
  post.position.y = 0.6;
  g.add(post);
  const box = new THREE.Mesh(roundedBox(0.7, 0.55, 0.35), std('#f2efe6'));
  box.position.set(0, 1.2, 0.05);
  g.add(box);
  const btnMat = new THREE.MeshStandardMaterial({ color: '#d23a3a', emissive: '#ff4a3a', emissiveIntensity: 0, roughness: 0.4 });
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 18), btnMat);
  btn.rotation.x = Math.PI / 2;
  btn.position.set(0, 1.2, 0.25);
  g.add(btn);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#555', emissive: '#7cff7a', emissiveIntensity: 0 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), lampMat);
  lamp.position.set(0, 1.55, 0.05);
  g.add(lamp);
  const cap = new THREE.Mesh(roundedBox(0.8, 0.12, 0.45), snowMat);
  cap.position.y = 1.52;
  g.add(cap);
  g.add(contactShadow(0.9, 0.9, 0.25));
  return {
    group: g,
    set(on, ready) {
      btn.position.z = on ? 0.2 : 0.25;
      btnMat.emissiveIntensity = on ? 1.4 : ready ? 0.35 : 0;
      lampMat.emissiveIntensity = on ? 1.6 : 0;
      lampMat.color.set(on ? '#7cff7a' : '#555');
    },
  };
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
  setSwitch(id: SwitchId, on: boolean, ready: boolean): void;
  /** 트리 앞 자리(발전기·연결판 놓는 곳) 표시 */
  pads: Record<'generator' | 'board', THREE.Object3D>;
  /** 연결판에서 전선이 나가는 곳(월드) */
  boardOut: Record<WireColor, THREE.Vector3>;
  /** 단자 구멍(월드) */
  socket: Record<WireColor, THREE.Vector3>;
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
  const hc = at(GRANDMA_HOUSE.s, GRANDMA_HOUSE.t);
  root.add(alleyHouse(models, { x: hc.x, z: hc.z, rotY: YAW.back, scale: GRANDMA_HOUSE.scale }));
  const porch = warmPool(3.2);
  porch.position.copy(at(GARDEN.back - 1.2, GRANDMA_HOUSE.t + 0.8 * GRANDMA_HOUSE.scale, 0.006));
  root.add(porch);

  // 트리 + 단자 + 자리 표시
  const tree = bigTree();
  tree.group.position.copy(at(TREE.s, TREE.t));
  root.add(tree.group);
  const socket = {} as Record<WireColor, THREE.Vector3>;
  for (const w of WIRES) {
    const tm = terminal(w.color, w.shape);
    const p = TERMINALS[w.color];
    tm.position.copy(at(p.s, p.t));
    // 표시판은 늘 사진기 쪽을 본다(옆 단자도 읽히게)
    tm.rotation.y = YAW.back;
    tm.scale.setScalar(1.35);
    root.add(tm);
    socket[w.color] = at(p.s, p.t, 0.84 * 1.35);
  }
  const pads = {} as Record<'generator' | 'board', THREE.Object3D>;
  for (const k of ['generator', 'board'] as const) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(PADS[k].r - 0.16, PADS[k].r, 32), new THREE.MeshBasicMaterial({ color: k === 'generator' ? '#e07a2a' : '#b5703f', transparent: true, opacity: 0.6, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(at(PADS[k].s, PADS[k].t, 0.02));
    ring.userData.flat = true;
    root.add(ring);
    pads[k] = ring;
  }
  const boardOut = {} as Record<WireColor, THREE.Vector3>;
  WIRES.forEach((w, i) => (boardOut[w.color] = at(PADS.board.s, PADS.board.t - 0.25 + i * 0.25, 0.26)));

  // 스위치 둘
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

  return {
    root,
    tree,
    pads,
    boardOut,
    socket,
    tripod: at(TRIPOD.s, TRIPOD.t, 2.45),
    setTimerLamp(on) {
      const m = tri.getObjectByName('timerLamp') as THREE.Mesh;
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.4 : 0;
    },
    setGate(open) {
      leaves.forEach((h, i) => (h.rotation.y = YAW.back + (i === 0 ? open * 1.5 : Math.PI - open * 1.5)));
    },
    setSwitch(id, on, ready) {
      sw[id].set(on, ready);
    },
    update() {},
  };
}
