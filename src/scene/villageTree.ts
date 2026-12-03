// 광장 가운데 큰 마을 트리(직접 만든 모형). 높이 약 9.6(요정 키의 약 7배), 맨 아래 가지 반지름 약 2.3.
// 원판을 쌓은 느낌을 없애려고: 층마다 가지 끝이 들쭉날쭉 처지고, 층 윗면에 눈이 얹히고,
// 나선으로 감긴 전구 줄·장식 공·꼭대기 별을 단다. 전구·공은 한 번에 그리는 묶음(InstancedMesh).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const VILLAGE_TREE = { height: 9.6, baseR: 2.3 } as const; // 가지 끝·장식 공이 화단 판정(반지름 3.2) 안에 들게

/** 고른 난수(같은 모양이 나오게) */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 가지 층 하나: 위는 뾰족, 아래 가장자리는 가지 끝이 번갈아 처지고 튀어나온다 */
export function tierGeometry(r: number, h: number, tips: number, rand: () => number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(r, h, tips * 4, 5, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.z, v.x);
    // 가지 끝(1)과 사이 골(0)을 부드럽게: 각도에 따라 물결
    const wave = Math.pow(0.5 + 0.5 * Math.cos((a + Math.PI) * tips), 1.6); // 가지 끝은 뾰족하게, 골은 넓게
    const edge = (h / 2 - v.y) / h; // 0 = 꼭대기, 1 = 아래 가장자리
    if (edge > 0.2) {
      const w = (edge - 0.2) / 0.8;
      const out = 1 + (0.22 * wave - 0.1 * (1 - wave)) * w + (rand() - 0.5) * 0.05 * w;
      v.x *= out;
      v.z *= out;
      if (edge > 0.99) v.y -= h * (0.2 * wave - 0.05 + rand() * 0.04); // 가지 끝이 처진다
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 층 윗면에 얹힌 눈: 층 가장자리 쪽 띠(위 층에 가려지지 않는 부분)에 얹힌다. 층 표면의 물결(가지 끝·골)을 그대로 따라가고,
 * 아래 가장자리는 가지 끝에서 조금 더 흘러내린다
 */
export function snowGeometry(r: number, h: number, tips: number, rand: () => number): THREE.BufferGeometry {
  const e0 = 0.6, e1 = 0.84; // 꼭대기에서 잰 띠의 위·아래(층 높이 비율)
  const geo = new THREE.CylinderGeometry(r * e0, r * e1, h * (e1 - e0), tips * 4, 3, true);
  geo.translate(0, h / 2 - h * (e0 + e1) / 2, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const wave = Math.pow(0.5 + 0.5 * Math.cos((a + Math.PI) * tips), 1.6);
    const edge = (h / 2 - y) / h;
    const w = Math.max(0, (edge - 0.2) / 0.8);
    const out = (1 + (0.22 * wave - 0.1 * (1 - wave)) * w) * 1.045;
    x *= out;
    z *= out;
    if (edge > e1 - 0.01) y -= h * (0.07 * wave + rand() * 0.03); // 가지 끝에서 흘러내린다
    else if (edge < e0 + 0.01) y -= h * 0.16 * (1 - wave) * (1 - wave); // 골에서는 눈이 거의 없고 가지 끝 위에만 소복이
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 둥근 빛 번짐 무늬(전구 빛무리·별 후광). 한 번만 만든다 */
let glowTex: THREE.Texture | null = null;
export function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  if (typeof document === 'undefined') return (glowTex = new THREE.Texture()); // 시험(노드) 환경
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const x = cv.getContext('2d')!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(cv);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** 꼭대기 별(다섯 뿔, 두께 있게) */
export function starGeometry(r: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: r * 0.22, bevelEnabled: true, bevelThickness: r * 0.1, bevelSize: r * 0.08, bevelSegments: 2 });
  geo.center();
  return geo;
}

export function createVillageTree(opts: { lights?: boolean } = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = 'villageTree';
  const rand = rng(20261127);

  // 줄기(아래 가지 밑으로 조금 보인다)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.3, 10), new THREE.MeshStandardMaterial({ color: '#6b4428', roughness: 0.9 }));
  trunk.position.y = 0.65;
  g.add(trunk);

  // 가지 층: 아래에서 위로 작아지며 겹친다
  const greens = ['#24583a', '#276040', '#2b6745', '#2a6443', '#2e6e49', '#31734d', '#357a51', '#387f55', '#3b8458'];
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f4f8fd', roughness: 1, side: THREE.DoubleSide, emissive: '#141a26' }); // 밤에도 눈이 회색으로 죽지 않게
  const tiers: { y: number; r: number; h: number }[] = [];
  const n = 9;
  let y = 1.05;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const r = VILLAGE_TREE.baseR * (1 - u * 0.78);
    const h = 2.0 - u * 0.85;
    tiers.push({ y: y + h / 2, r, h });
    y += h * 0.47;
  }
  const top = tiers[n - 1]!;
  const crown = top.y + top.h / 2; // 별 아래
  // 층·눈을 각각 한 덩어리로(그리기 호출 2번). 층마다 초록을 조금씩 달리(정점 색)
  const tierGeos: THREE.BufferGeometry[] = [];
  const snowGeos: THREE.BufferGeometry[] = [];
  const col = new THREE.Color();
  tiers.forEach((t, i) => {
    const tips = Math.max(7, Math.round(8 + t.r * 3));
    const tg = tierGeometry(t.r, t.h, tips, rand).toNonIndexed();
    tg.rotateY(i * 0.7);
    tg.translate(0, t.y, 0);
    // 색: 층 안쪽·윗부분은 진한 초록, 가지 끝으로 갈수록 밝게(층마다 조금씩 다른 초록 + 잔 얼룩)
    col.set(greens[i]!);
    const n = tg.attributes.position!.count;
    const c = new Float32Array(n * 3);
    const tp = tg.attributes.position!;
    const dark = new THREE.Color('#123824');
    const lit = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const yy = tp.getY(k) - t.y;
      const edge = Math.min(1, Math.max(0, (t.h / 2 - yy) / t.h));
      const rr = Math.hypot(tp.getX(k), tp.getZ(k)) / t.r;
      const mix = Math.min(1, 0.25 + edge * 0.5 + rr * 0.35) + (rand() - 0.5) * 0.12;
      lit.copy(dark).lerp(col, Math.min(1, mix)).offsetHSL(0, 0, edge > 0.9 ? 0.03 : 0);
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
  const tierMesh = new THREE.Mesh(mergeGeometries(tierGeos)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
  g.add(tierMesh);
  g.add(new THREE.Mesh(mergeGeometries(snowGeos)!, snowMat));


  // 겉면 반지름(높이 y에서): 층 가장자리를 잇는 원뿔 근사
  const bottomY = tiers[0]!.y - tiers[0]!.h / 2;
  const envR = (yy: number) => Math.max(0.15, VILLAGE_TREE.baseR * 1.02 * (1 - (yy - bottomY) / (crown - bottomY)));

  // 나선 금빛 줄(반짝이)과 그 위 전구
  const turns = 5.5;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 220; i++) {
    const u = i / 220;
    const yy = bottomY + 0.5 + u * (crown - bottomY - 0.9);
    const a = u * turns * Math.PI * 2;
    const rr = envR(yy) * 0.93 + 0.06;
    pts.push(new THREE.Vector3(Math.cos(a) * rr, yy - 0.18 * Math.abs(Math.sin(a * 2.5)), Math.sin(a) * rr));
  }
  const spiral = new THREE.CatmullRomCurve3(pts);
  const garland = new THREE.Mesh(new THREE.TubeGeometry(spiral, 180, 0.05, 4, false), new THREE.MeshStandardMaterial({ color: '#e7c35a', roughness: 0.35, metalness: 0.7 }));
  g.add(garland);

  const bulbCount = 110;
  const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbCount); // 빛나는 전구: 조명과 무관하게 제 색(묶음마다 색). 면 8개(소프트웨어 그리기에서 트리가 가장 무거웠다)
  const bulbColors = ['#ffd36b', '#ff6b5e', '#7fc8ff', '#a6f08a', '#ffd36b'];
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (let i = 0; i < bulbCount; i++) {
    const p = spiral.getPointAt((i + 0.5) / bulbCount);
    m.makeTranslation(p.x * 1.02, p.y - 0.06, p.z * 1.02);
    bulbs.setMatrixAt(i, m);
    bulbs.setColorAt(i, c.set(bulbColors[i % bulbColors.length]!));
  }
  bulbs.name = 'treeBulbs';
  g.add(bulbs);
  // 전구 빛무리: 전구마다 같은 색의 작은 빛 번짐(점 하나로 그린다, 은은하게)
  {
    const pos = new Float32Array(bulbCount * 3);
    const cols = new Float32Array(bulbCount * 3);
    const mm = new THREE.Matrix4();
    const pp = new THREE.Vector3();
    for (let i = 0; i < bulbCount; i++) {
      bulbs.getMatrixAt(i, mm);
      pp.setFromMatrixPosition(mm);
      pos.set([pp.x * 1.01, pp.y, pp.z * 1.01], i * 3);
      c.set(bulbColors[i % bulbColors.length]!);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const halo = new THREE.Points(gg, new THREE.PointsMaterial({ size: 0.55, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    halo.name = 'treeBulbGlow';
    g.add(halo);
    if (opts.lights === false) halo.visible = false;
  }

  // 장식 공: 층 가장자리 가지 끝에 매달린다
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0.5 }), 46);
  const ballColors = ['#c8333b', '#e0b64e', '#3f6fd1', '#d9dde5', '#c8333b', '#7b3fc4'];
  let bi = 0;
  tiers.forEach((t, ti) => {
    const per = Math.max(3, Math.round(t.r * 3.2));
    for (let k = 0; k < per && bi < 46; k++) {
      const a = (k / per) * Math.PI * 2 + ti * 0.9 + rand() * 0.3;
      const yy = t.y - t.h / 2 + t.h * (0.12 + rand() * 0.12);
      const rr = envR(yy) * 0.98 + 0.02;
      const s = 0.12 + rand() * 0.07 + (ti < 2 ? 0.05 : 0);
      m.compose(new THREE.Vector3(Math.cos(a) * rr, yy - s * 0.6, Math.sin(a) * rr), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      balls.setMatrixAt(bi, m);
      balls.setColorAt(bi, c.set(ballColors[bi % ballColors.length]!));
      bi++;
    }
  });
  balls.count = bi;
  g.add(balls);
  // 장식 공 꼭지(금빛 작은 고리)
  {
    const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.32, 0.3, 8), new THREE.MeshStandardMaterial({ color: '#d9b85a', roughness: 0.3, metalness: 0.8 }), bi);
    const mm = new THREE.Matrix4();
    const pp = new THREE.Vector3(), qq = new THREE.Quaternion(), ss = new THREE.Vector3();
    for (let k = 0; k < bi; k++) {
      balls.getMatrixAt(k, mm);
      mm.decompose(pp, qq, ss);
      pp.y += ss.y * 0.98;
      mm.compose(pp, qq, ss);
      caps.setMatrixAt(k, mm);
    }
    g.add(caps);
  }

  // 꼭대기 별(빛나는 금색)
  const star = new THREE.Mesh(starGeometry(0.55), new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffbf2e', emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.4 }));
  star.position.y = crown + 0.45;
  star.name = 'treeStar';
  g.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd36b', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  starGlow.scale.setScalar(2.4);
  starGlow.position.y = star.position.y;
  starGlow.name = 'treeStarGlow';
  g.add(starGlow);

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = o !== bulbs;
      o.receiveShadow = true;
    }
  });
  if (opts.lights === false) bulbs.visible = false;
  return g;
}
