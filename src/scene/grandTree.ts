// 할머니네 큰 트리(직접 만든 모형). 층을 쌓은 원뿔이 아니라 진짜 전나무처럼:
//  줄기에서 돌려나는 가지(층마다 6~16개)가 위로 뻗다 끝이 처지고, 가지마다 양옆으로 솔잎 다발이 난다(끝은 연둣빛 새순).
//  가지 윗면에 눈이 얹히고, 가지 끝에 고리로 매단 유리 공(줄무늬·반짝이)·물방울 장식·사탕 지팡이, 안쪽엔 빨간 리본,
//  금빛 구슬 줄이 가지 끝을 따라 늘어지며 감기고, 전구 줄 셋(빨강·파랑·노랑)이 가지 위에 얹힌다. 꼭대기엔 입체 별, 밑엔 트리 치마.
// 가지·솔잎·눈·장식은 같은 모양끼리 한 번에 그린다(InstancedMesh).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowTexture, rng } from './villageTree';

export type BulbColor = 'red' | 'blue' | 'yellow';

export interface GrandTree {
  group: THREE.Group;
  setString(c: BulbColor, k: number): void;
  setLit(k: number): void;
  bulbs(): THREE.Vector3[];
}

/** 가지 줄기 모양(길이 1): 밑동에서 조금 올라가다 끝이 처진다 */
const stemY = (u: number, droop: number) => 0.16 * u - droop * u * u;

/** 솔잎 다발 하나(+y 방향으로 뻗은 납작한 뿔, 밑동 어둡고 끝은 밝다) */
function sprig(len: number, r: number, dark: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, len, 3, 1, true);
  g.translate(0, len / 2, 0);
  g.scale(1, 1, 0.45); // 납작하게(가지는 평평하게 펼쳐진다)
  const p = g.attributes.position!;
  const c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = p.getY(i) / len;
    col.copy(dark).lerp(light, Math.pow(k, 1.4));
    c.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

/** 가지 하나의 모양(+x로 길이 1). 가운데 줄기 + 양옆 솔잎 다발 + 끝 다발. 위아래 두 겹으로 풍성하게 */
function boughGeometry(droop: number, seed: number, low = false): THREE.BufferGeometry {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const dark = new THREE.Color('#1f4d33'), mid = new THREE.Color('#337f52'), tip = new THREE.Color('#78b86c');
  // 줄기
  const stemPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 4; i++) stemPts.push(new THREE.Vector3(i / 4, stemY(i / 4, droop), 0));
  const stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stemPts), 4, 0.025, 3, false);
  {
    const p = stem.attributes.position!, c = new Float32Array(p.count * 3);
    const brown = new THREE.Color('#4a3524');
    for (let i = 0; i < p.count; i++) c.set([brown.r, brown.g, brown.b], i * 3);
    stem.setAttribute('color', new THREE.BufferAttribute(c, 3));
    stem.deleteAttribute('uv');
  }
  parts.push(stem);
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), e = new THREE.Euler();
  const n = low ? 7 : 10;
  for (let j = 0; j < n; j++) {
    const u = 0.1 + (j / (n - 1)) * 0.84;
    const y = stemY(u, droop);
    const slope = Math.atan(0.16 - 2 * droop * u);
    const len = 0.32 * (1 - u * 0.4) + r() * 0.05;
    const rad = 0.065 * (1 - u * 0.3);
    for (const side of [-1, 1]) {
      for (const layer of low ? [0] : [0, 1]) {
        const g = sprig(len * (layer ? 0.8 : 1), rad, dark, layer ? tip : mid);
        // +y를 앞(+x)·옆(±z)으로 눕히고 조금 아래로
        e.set(side * (0.55 + r() * 0.25) * (layer ? 0.8 : 1), 0, -Math.PI / 2 + slope * 0.8 + 0.5 - (layer ? 0.15 : 0.35) - r() * 0.15, 'YXZ');
        q.setFromEuler(e);
        // 옆으로 벌리기: z축 쪽으로 기울인다
        const spread = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), side * (0.9 + r() * 0.35) * (layer ? 0.75 : 1));
        q.premultiply(spread);
        m.compose(new THREE.Vector3(u, y + (layer ? 0.035 : -0.01), 0), q, new THREE.Vector3(1, 1, 1));
        g.applyMatrix4(m);
        parts.push(g);
      }
    }
  }
  // 끝 다발(앞으로)
  const end = sprig(0.3, 0.08, mid, tip);
  e.set(0, 0, -Math.PI / 2 + Math.atan(0.16 - 2 * droop) * 0.9);
  end.applyMatrix4(m.compose(new THREE.Vector3(0.94, stemY(0.94, droop), 0), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)));
  parts.push(end);
  const geo = mergeGeometries(parts)!;
  geo.computeVertexNormals();
  return geo;
}

/** 가지 윗면에 얹힌 눈(줄기를 따라 납작한 덩어리 몇 개) */
function boughSnowGeometry(droop: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 3; j++) {
    const u = 0.32 + j * 0.2;
    const s = new THREE.SphereGeometry(1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
    const k = 1.15 - j * 0.15;
    s.scale(0.13 * k, 0.045 * k, 0.17 * k);
    s.translate(u, stemY(u, droop) + 0.045, 0);
    s.deleteAttribute('uv');
    parts.push(s);
  }
  return mergeGeometries(parts)!;
}

/** 줄무늬(금 띠·반짝이 점) 유리 공 무늬. 흰 바탕이라 공 색으로 물든다 */
let stripeTex: THREE.Texture | null = null;
function ballStripeTexture(): THREE.Texture | null {
  if (stripeTex || typeof document === 'undefined') return stripeTex;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#f5d27a';
  g.fillRect(0, 26, 64, 12);
  g.fillStyle = '#fff6d8';
  for (let i = 0; i < 8; i++) g.fillRect(i * 8 + 2, 30, 3, 4);
  g.fillStyle = 'rgba(255,255,255,0.0)';
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 18, 64, 2);
  g.fillRect(0, 44, 64, 2);
  stripeTex = new THREE.CanvasTexture(cv);
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  return stripeTex;
}

/** 사탕 지팡이 줄무늬 */
let caneTex: THREE.Texture | null = null;
function caneTexture(): THREE.Texture | null {
  if (caneTex || typeof document === 'undefined') return caneTex;
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fbf7f2';
  g.fillRect(0, 0, 32, 128);
  g.fillStyle = '#d42a2f';
  for (let y = -32; y < 160; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(32, y + 12);
    g.lineTo(32, y + 19);
    g.lineTo(0, y + 7);
    g.fill();
  }
  caneTex = new THREE.CanvasTexture(cv);
  caneTex.colorSpace = THREE.SRGBColorSpace;
  caneTex.wrapS = caneTex.wrapT = THREE.RepeatWrapping;
  return caneTex;
}

/** 입체 별(다섯 뿔, 뿔마다 가운데가 솟은 각진 면) */
function facetedStar(r: number, depth: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const outer: THREE.Vector3[] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.42;
    outer.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0));
  }
  for (const z of [depth, -depth]) {
    const c = new THREE.Vector3(0, 0, z);
    for (let i = 0; i < 10; i++) {
      const a = outer[i]!, b = outer[(i + 1) % 10]!;
      if (z > 0) pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z);
      else pos.push(c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const ON: Record<BulbColor, THREE.Color> = { red: new THREE.Color('#ff6b5e'), blue: new THREE.Color('#7fc8ff'), yellow: new THREE.Color('#ffd36b') };

/**
 * opts.height: 별 아래까지 높이, baseR: 맨 아래 가지 끝 반지름, bottom: 맨 아래 가지 높이,
 * wires: 전구 줄 셋의 색과 꺼진 색(줄 색을 어둡게)
 */
export function createGrandTree(opts: { height: number; baseR: number; bottom: number; wires: { color: BulbColor; off: string }[]; low?: boolean }): GrandTree {
  const low = !!opts.low; // 저사양: 가지 층·솔잎 수를 줄인다
  const g = new THREE.Group();
  g.name = 'grandmaTree';
  const rand = rng(20261204);
  const top = opts.height - 0.5; // 가지 꼭대기
  const bottom = opts.bottom;
  const envR = (y: number) => {
    const k = Math.min(1, Math.max(0, (top - y) / (top - bottom)));
    return Math.max(0.12, opts.baseR * Math.pow(k, 0.92));
  };

  // 줄기(아래 가지 밑으로 보인다) + 속 그늘(가지 사이로 하늘이 비치지 않게)
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.36, top + 0.3, 10), new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.95 })));
  g.children[0]!.position.y = (top + 0.3) / 2;
  const core = new THREE.Mesh(new THREE.ConeGeometry(opts.baseR * 0.66, top - bottom + 0.6, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#08180f', side: THREE.DoubleSide }));
  core.position.y = bottom + (top - bottom + 0.6) / 2 - 0.4;
  g.add(core);

  // 가지: 층(돌려나기)마다 여러 개. 아래 가지는 더 처지고 위 가지는 위로 뻗는다
  const droops = [0.22, 0.34, 0.46];
  const boughGeos = droops.map((d, i) => boughGeometry(d, 100 + i, low));
  const snowGeos = droops.map((d) => boughSnowGeometry(d));
  type Bough = { m: THREE.Matrix4; kind: number; y: number; yaw: number; len: number };
  const boughs: Bough[] = [];
  const whorls = low ? 16 : 20;
  for (let w = 0; w < whorls; w++) {
    const k = w / (whorls - 1);
    const y = bottom + Math.pow(k, 0.92) * (top - bottom - 0.25);
    const R = envR(y);
    const n = Math.max(6, Math.round(7 + 10 * (R / opts.baseR)));
    const off = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const yaw = off + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const kind = k < 0.35 ? 2 : k < 0.7 ? 1 : 0;
      const len = R * (0.92 + rand() * 0.14) + 0.12;
      const lift = (k < 0.35 ? 0.06 : k < 0.7 ? 0.16 : 0.42) + (rand() - 0.5) * 0.12; // 위로 들린 각
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -yaw, lift, 'YXZ'));
      // 가지 자체를 조금 비튼다(납작한 면이 다 같은 방향이 아니게)
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (rand() - 0.5) * 0.5));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(yaw) * 0.12, y + (rand() - 0.5) * 0.12, Math.sin(yaw) * 0.12), q, new THREE.Vector3(len, len * 0.9, len * (0.85 + rand() * 0.3)));
      boughs.push({ m, kind, y, yaw, len });
    }
  }
  const tint = new THREE.Color();
  droops.forEach((_, kind) => {
    const list = boughs.filter((b) => b.kind === kind);
    const im = new THREE.InstancedMesh(boughGeos[kind]!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, emissive: '#0b1d12' }), list.length);
    const sm = new THREE.InstancedMesh(snowGeos[kind]!, new THREE.MeshStandardMaterial({ color: '#f5f8fd', roughness: 1, emissive: '#151b27' }), list.length);
    let ns = 0;
    list.forEach((b, i) => {
      im.setMatrixAt(i, b.m);
      im.setColorAt(i, tint.setHSL(0.36 + (rand() - 0.5) * 0.03, 0.9, 0.85 + rand() * 0.3));
      if (rand() < 0.62) sm.setMatrixAt(ns++, b.m);
    });
    sm.count = ns;
    im.receiveShadow = true; // 그림자는 밑동 둥근 그늘로(가지 수만큼 그림자를 그리면 느리다)
    g.add(im, sm);
  });

  /** 가지 위의 점(u: 줄기를 따라 0~1, 월드 대신 트리 기준) */
  const onBough = (b: Bough, u: number, dy = 0) => new THREE.Vector3(u, stemY(u, droops[b.kind]!) + dy, 0).applyMatrix4(b.m);
  // 바깥쪽 가지(가지 끝이 바깥 껍질 근처)만 장식 자리로
  const outerB = boughs.filter((b) => b.len > envR(b.y) * 0.95);
  const used = new Set<Bough>();
  const pick = (want: (b: Bough) => boolean) => {
    const pool = outerB.filter((b) => !used.has(b) && want(b));
    const b = pool[Math.floor(rand() * pool.length)];
    if (b) used.add(b);
    return b;
  };

  // 유리 공: 매끈(금속 광택)·줄무늬 두 가지, 크기 셋. 고리(금 꼭지) + 가는 걸이줄
  const deco = ['#b3122a', '#c9962e', '#dfe3ea', '#7a1428', '#1f5a8a', '#b3122a', '#c9962e', '#2f6b4a'];
  const nBall = low ? 64 : 96;
  const plain = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.12, metalness: 0.65 }), nBall);
  const st = ballStripeTexture();
  const striped = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', map: st, roughness: 0.2, metalness: 0.45 }), nBall);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.34, 0.32, 8), new THREE.MeshStandardMaterial({ color: '#d8b55a', roughness: 0.3, metalness: 0.85 }), nBall * 2);
  const hooks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 3), new THREE.MeshStandardMaterial({ color: '#c8c8c8', metalness: 0.8, roughness: 0.3 }), nBall * 2 + 20);
  let np = 0, ns = 0, nc = 0, nh = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color();
  const hang = (at: THREE.Vector3, drop: number) => {
    hooks.setMatrixAt(nh++, M.compose(at.clone().setY(at.y - drop / 2), Q, new THREE.Vector3(1, drop, 1)));
    return at.clone().setY(at.y - drop);
  };
  for (let i = 0; i < nBall; i++) {
    const b = pick(() => true);
    if (!b) break;
    const u = 0.72 + rand() * 0.2;
    const sc = (rand() < 0.25 ? 0.22 : rand() < 0.6 ? 0.17 : 0.13) * Math.min(1.2, 0.75 + b.len / opts.baseR * 0.4);
    const capAt = hang(onBough(b, u, -0.02), 0.08 + rand() * 0.06);
    const center = capAt.clone().setY(capAt.y - sc * 1.05);
    const stripe = rand() < 0.35;
    const im = stripe ? striped : plain;
    const idx = stripe ? ns++ : np++;
    im.setMatrixAt(idx, M.compose(center, Q.identity(), new THREE.Vector3(sc, sc, sc)));
    im.setColorAt(idx, C.set(deco[Math.floor(rand() * deco.length)]!));
    caps.setMatrixAt(nc++, M.compose(capAt.clone().setY(capAt.y - sc * 0.05), Q, new THREE.Vector3(sc * 0.7, sc * 0.7, sc * 0.7)));
  }
  // 물방울 장식(길쭉한 유리, 아래 끝이 뾰족)
  const dropPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const rr = Math.sin(Math.PI * Math.pow(t, 0.7)) * (0.5 - 0.3 * t) + 0.001;
    dropPts.push(new THREE.Vector2(rr, -t * 2.2));
  }
  const nDrop = 16;
  const drops = new THREE.InstancedMesh(new THREE.LatheGeometry(dropPts, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, metalness: 0.7 }), nDrop);
  let nd = 0;
  for (let i = 0; i < nDrop; i++) {
    const b = pick((bb) => bb.kind < 2);
    if (!b) break;
    const capAt = hang(onBough(b, 0.62 + rand() * 0.2, -0.02), 0.1);
    const sc = 0.13 + rand() * 0.04;
    drops.setMatrixAt(nd, M.compose(capAt.clone().setY(capAt.y - 0.02), Q.identity(), new THREE.Vector3(sc, sc, sc)));
    drops.setColorAt(nd++, C.set(['#c9962e', '#b3122a', '#dfe3ea', '#1f5a8a'][i % 4]!));
    caps.setMatrixAt(nc++, M.compose(capAt.clone().setY(capAt.y + 0.02), Q, new THREE.Vector3(sc * 0.4, sc * 0.4, sc * 0.4)));
  }
  drops.count = nd;
  // 사탕 지팡이(가지에 걸친 J 모양)
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      if (t < 0.6) pts.push(new THREE.Vector3(0, -0.9 + (t / 0.6) * 0.9, 0));
      else {
        const a = ((t - 0.6) / 0.4) * Math.PI;
        pts.push(new THREE.Vector3(0.18 - Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0));
      }
    }
    const caneGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.04, 6, false);
    const ct = caneTexture();
    if (ct) ct.repeat.set(1, 3);
    const nCane = 12;
    const canes = new THREE.InstancedMesh(caneGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', map: ct, roughness: 0.35 }), nCane);
    let n = 0;
    for (let i = 0; i < nCane; i++) {
      const b = pick((bb) => bb.kind > 0);
      if (!b) break;
      const at = onBough(b, 0.55 + rand() * 0.2, 0.02);
      const rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.yaw + Math.PI / 2);
      canes.setMatrixAt(n++, M.compose(at.setY(at.y - 0.17), rq, new THREE.Vector3(0.9, 0.9, 0.9)));
    }
    canes.count = n;
    g.add(canes);
  }
  // 빨간 리본(가지 사이 안쪽)
  {
    const loop = new THREE.TorusGeometry(0.1, 0.035, 6, 12);
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const l = loop.clone();
      l.scale(1.25, 0.8, 0.5);
      l.translate(s * 0.11, 0.02, 0);
      parts.push(l);
      const tail = new THREE.BoxGeometry(0.06, 0.24, 0.02);
      tail.rotateZ(s * 0.35);
      tail.translate(s * 0.07, -0.13, 0);
      parts.push(tail);
    }
    parts.push(new THREE.SphereGeometry(0.05, 8, 6));
    for (const p of parts) p.deleteAttribute('uv');
    const bowGeo = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
    const nBow = 14;
    const bows = new THREE.InstancedMesh(bowGeo, new THREE.MeshStandardMaterial({ color: '#b51d2a', roughness: 0.55 }), nBow);
    let n = 0;
    for (let i = 0; i < nBow; i++) {
      const b = boughs[Math.floor(rand() * boughs.length)]!;
      if (b.y > top - 0.8) continue;
      const at = onBough(b, 0.78, 0.04);
      const rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.yaw + Math.PI / 2);
      bows.setMatrixAt(n++, M.compose(at, rq, new THREE.Vector3(1.3, 1.3, 1.3)));
    }
    bows.count = n;
    g.add(bows);
  }
  plain.count = np;
  striped.count = ns;
  caps.count = nc;
  hooks.count = nh;
  g.add(plain, striped, caps, hooks, drops);

  // 금빛 구슬 줄: 가지 끝을 잇는 늘어진 고리(위에서 아래로 감기며 내려온다)
  {
    const beads: THREE.Vector3[] = [];
    const turns = 3.2, anchors = 30;
    const anchor = (i: number) => {
      const k = i / anchors;
      const y = top - 0.9 - k * (top - bottom - 1.2);
      const a = k * turns * Math.PI * 2 + 0.6;
      const rr = envR(y) * 1.0 + 0.04;
      return new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    };
    for (let i = 0; i < anchors; i++) {
      const a = anchor(i), b = anchor(i + 1);
      const len = a.distanceTo(b);
      const sag = 0.12 + len * 0.18;
      const nb = Math.max(4, Math.round(len / 0.085));
      for (let k = 0; k < nb; k++) {
        const t = k / nb;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        // 처진 만큼 바깥으로도 조금(가지 위에 얹혀 늘어진다)
        const out = Math.hypot(p.x, p.z);
        const R = Math.max(out, envR(p.y) + 0.05);
        p.x *= R / out;
        p.z *= R / out;
        p.y -= sag * 4 * t * (1 - t);
        beads.push(p);
      }
    }
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.038, 0), new THREE.MeshStandardMaterial({ color: '#e9c35c', roughness: 0.25, metalness: 0.9 }), beads.length);
    beads.forEach((p, i) => im.setMatrixAt(i, M.compose(p, Q, new THREE.Vector3(1, 1, 1))));
    g.add(im);
  }

  // 전구 줄 셋: 가지 위(끝에서 조금 안쪽)에 얹힌 전구 알 + 초록 소켓. 아래에서 위로 순서를 기억(불 켜기 진행)
  const bulbs: { color: BulbColor; h: number; idx: number; p: THREE.Vector3 }[] = [];
  const perString = 34;
  const offCol = {} as Record<BulbColor, THREE.Color>;
  const bulbGeo = new THREE.SphereGeometry(0.07, 8, 6);
  bulbGeo.scale(1, 1.55, 1);
  const allB = boughs.filter((b) => b.len > envR(b.y) * 0.85);
  const taken = new Set<Bough>();
  opts.wires.forEach((w, wi) => {
    offCol[w.color] = new THREE.Color(w.off);
    for (let i = 0; i < perString; i++) {
      const k = i / (perString - 1);
      const y = bottom + 0.15 + k * (top - bottom - 0.5);
      const a = k * Math.PI * 2 * 4.2 + (wi * Math.PI * 2) / 3;
      // 그 높이·방향에 가장 가까운 비어 있는 가지
      let best: Bough | undefined, bd = Infinity;
      for (const b of allB) {
        if (taken.has(b)) continue;
        const dy = (b.y - y) / (top - bottom);
        const da = Math.atan2(Math.sin(b.yaw - a), Math.cos(b.yaw - a));
        const d = dy * dy * 40 + da * da;
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
      if (!best) continue;
      taken.add(best);
      const p = onBough(best, 0.8, 0.07);
      bulbs.push({ color: w.color, h: (p.y - bottom) / (top - bottom), idx: bulbs.length, p });
    }
  });
  const bulbMesh = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbs.length);
  const sockets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.035, 0.06, 6), new THREE.MeshStandardMaterial({ color: '#1d3a26', roughness: 0.6 }), bulbs.length);
  bulbs.forEach((b, i) => {
    bulbMesh.setMatrixAt(i, M.compose(b.p, Q, new THREE.Vector3(1, 1, 1)));
    sockets.setMatrixAt(i, M.compose(b.p.clone().setY(b.p.y - 0.09), Q, new THREE.Vector3(1, 1, 1)));
  });
  g.add(bulbMesh, sockets);
  const haloCols = new Float32Array(bulbs.length * 3);
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bulbs.flatMap((b) => [b.p.x * 1.02, b.p.y, b.p.z * 1.02])), 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(haloCols, 3));
  const halo = new THREE.Points(haloGeo, new THREE.PointsMaterial({ size: 0.85, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.name = 'treeBulbGlow';
  g.add(halo);

  // 꼭대기: 뾰족한 끝순 + 입체 별(금) + 안쪽 작은 별 + 후광
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#2b6a45', roughness: 0.9 }));
  spire.position.y = top + 0.3;
  g.add(spire);
  const starMat = new THREE.MeshStandardMaterial({ color: '#c9a64a', emissive: '#ffbf2e', emissiveIntensity: 0, roughness: 0.25, metalness: 0.75, flatShading: true });
  const star = new THREE.Group();
  star.name = 'treeStar';
  star.position.y = top + 0.95;
  star.add(new THREE.Mesh(facetedStar(0.62, 0.17), starMat));
  const inner = new THREE.Mesh(facetedStar(0.3, 0.2), new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffe08a', emissiveIntensity: 0, roughness: 0.2, metalness: 0.5, flatShading: true }));
  star.add(inner);
  g.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd36b', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  starGlow.scale.setScalar(3.4);
  starGlow.position.y = star.position.y;
  g.add(starGlow);

  // 트리 치마(붉은 천 + 흰 털 테두리, 주름진 가장자리)
  {
    const skirtR = opts.baseR * 1.0;
    const sk = new THREE.CircleGeometry(skirtR, 48);
    const p = sk.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), rr = Math.hypot(x, y);
      if (rr > 0.01) {
        const a = Math.atan2(y, x);
        const f = 1 + 0.04 * Math.sin(a * 12);
        p.setXY(i, x * f, y * f);
      }
    }
    sk.rotateX(-Math.PI / 2);
    const skirt = new THREE.Mesh(sk, new THREE.MeshStandardMaterial({ color: '#8f1c24', roughness: 0.9 }));
    skirt.position.y = 0.03;
    skirt.receiveShadow = true;
    g.add(skirt);
    const fur = new THREE.Mesh(new THREE.TorusGeometry(skirtR, 0.12, 6, 48), new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 1 }));
    fur.rotation.x = Math.PI / 2;
    fur.position.y = 0.06;
    g.add(fur);
  }

  const glow = new THREE.PointLight('#ffcf7a', 0, 14, 1.6);
  glow.position.set(0, opts.height * 0.45, 2.8);
  g.add(glow);

  const strings: Record<BulbColor, number> = { red: 0, blue: 0, yellow: 0 };
  let litK = 0;
  const tmp = new THREE.Color();
  const apply = () => {
    bulbs.forEach((b, i) => {
      // 아래에서 위로 한 알씩 번져 켜진다
      const up = Math.min(1, Math.max(0, (litK * 1.06 - b.h) / 0.06));
      const on = Math.max(strings[b.color], up);
      tmp.copy(offCol[b.color]).lerp(ON[b.color], on);
      bulbMesh.setColorAt(i, tmp);
      tmp.copy(ON[b.color]).multiplyScalar(on);
      haloCols.set([tmp.r, tmp.g, tmp.b], i * 3);
    });
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
    haloGeo.attributes.color!.needsUpdate = true;
    const s = Math.min(1, Math.max(0, (litK - 0.94) / 0.06)); // 전구가 다 켜진 뒤 별
    starMat.emissiveIntensity = 1.6 * s;
    (inner.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.4 * s;
    star.scale.setScalar(1 + 0.25 * Math.sin(Math.PI * s));
    (starGlow.material as THREE.SpriteMaterial).opacity = 0.75 * s;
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
      return bulbs.map((b) => b.p.clone().applyMatrix4(g.matrixWorld));
    },
  };
}
