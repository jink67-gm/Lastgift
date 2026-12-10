// 마을 집 꾸밈(2026-12-10 사용자: 「이 마을을 보면 예쁘다, 구경하고 싶다, 둘러보고 싶다 느낌」).
// buildCabin이 조립한 통나무집(집 단위, 원점 = 바닥 가운데, 앞 = +z)에 밤 마을 분위기를 덧붙인다:
//   - 창마다 안쪽 따뜻한 불빛 + 창 밖 은은한 빛 번짐 + 창 아래 눈 위 빛 웅덩이
//   - 처마·앞 박공을 따라 늘어진 색 전구 줄(천천히 반짝인다)
//   - 처마 끝 고드름, 굴뚝에서 피어오르는 연기, 문 옆에 걸린 등불
// 모두 화면 꾸밈이다. 판정(집 충돌 상자)과 무관하고, 집 둘레 바깥으로 거의 나가지 않는다(전구·고드름은 처마 밑, 빛 번짐은 벽에 붙어 있다).
// 실제 빛(PointLight)은 쓰지 않는다: 빛을 받지 않는 재질·더하기 섞기로만 밝게 보여 느린 기기에서도 가볍다.
import * as THREE from 'three';
import { glowTexture } from './villageTree';
import { warmPool } from './winterLight';
import type { Models } from './models';

/** 창 하나: 벽 조각이 놓인 칸 가운데(x, z)와 바깥을 보는 방향(ry) */
export interface CabinWindow {
  x: number;
  z: number;
  ry: number;
}

export interface DressOptions {
  /** 앞뒤 칸 수(집 깊이) */
  depth: number;
  /** 맨 앞·맨 뒤 칸 가운데 z */
  front: number;
  back: number;
  windows: readonly CabinWindow[];
  /** 굴뚝이 있는 지붕 칸 가운데 z(+x 쪽 지붕). 없으면 null */
  chimneyZ: number | null;
  /** 창 불빛 색 */
  warm: string;
  /** 집마다 전구 색 차례·고드름 길이가 다르게 */
  seed: number;
  /** 낮은 품질: 연기·고드름·전구 빛무리를 뺀다 */
  low: boolean;
  models: Models;
}

/** 처마(지붕 맨 아래 끝) 자리: Kenney 지붕 조각을 재서 얻은 값(집 단위) */
const EAVE_X = 1.14;
const EAVE_Y = 0.86;
/** 용마루 높이 */
const RIDGE_Y = 2.33;
/** 지붕이 앞뒤 벽 밖으로 나온 길이 */
const OVERHANG = 0.7;
const BULB_COLORS = ['#ff4b4b', '#ffd34a', '#4bd46a', '#4aa8ff', '#ff8a3d', '#fff1c4'];

function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let smokeTex: THREE.Texture | null = null;
function smokeTexture(): THREE.Texture {
  if (smokeTex) return smokeTex;
  if (typeof document === 'undefined') return (smokeTex = new THREE.Texture());
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(240,244,250,0.9)');
  gr.addColorStop(0.5, 'rgba(225,232,242,0.45)');
  gr.addColorStop(1, 'rgba(220,228,240,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  smokeTex = new THREE.CanvasTexture(cv);
  smokeTex.colorSpace = THREE.SRGBColorSpace;
  return smokeTex;
}

const now = () => (typeof performance === 'undefined' ? 0 : performance.now() / 1000);

/** 창 불빛·빛 번짐·빛 웅덩이 */
function addWindowLight(g: THREE.Group, w: CabinWindow, warmMat: THREE.Material, glowMat: THREE.Material): void {
  const slot = new THREE.Group();
  slot.position.set(w.x, 0, w.z);
  slot.rotation.y = w.ry;
  // 벽 안쪽 바로 뒤에 넓은 불빛 판: 벽에 가려 창 구멍으로만 보인다
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.66), warmMat);
  pane.position.set(0, 0.52, 0.28);
  slot.add(pane);
  // 창 밖 빛 번짐(벽에 붙어 은은하게)
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.85), glowMat);
  glow.position.set(0, 0.52, 0.9);
  glow.renderOrder = 3;
  glow.userData.flat = true;
  slot.add(glow);
  const pool = warmPool(0.5);
  pool.position.set(0, 0.006, 1.15);
  (pool.material as THREE.MeshBasicMaterial).opacity = 0.7;
  slot.add(pool);
  g.add(slot);
}

/** 두 점 사이를 늘어진 줄로 잇는 점들(끝점 제외, 마지막 구간만 끝점 포함) */
function sagLine(a: THREE.Vector3, b: THREE.Vector3, step: number, sag: number, out: THREE.Vector3[]): void {
  const len = a.distanceTo(b);
  const supports = Math.max(1, Math.round(len / 0.5));
  for (let k = 0; k < supports; k++) {
    const p0 = a.clone().lerp(b, k / supports);
    const p1 = a.clone().lerp(b, (k + 1) / supports);
    const n = Math.max(2, Math.round(p0.distanceTo(p1) / step));
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const p = p0.clone().lerp(p1, u);
      p.y -= Math.sin(Math.PI * u) * sag;
      out.push(p);
    }
  }
  out.push(b.clone());
}

/** 처마·앞 박공을 따라 늘어진 색 전구 줄 */
function addLights(g: THREE.Group, o: DressOptions, rnd: () => number): void {
  const zF = o.front + 0.5 + OVERHANG - 0.04;
  const zB = o.back - 0.5 - OVERHANG + 0.04;
  const y = EAVE_Y - 0.04;
  const runs: THREE.Vector3[][] = [];
  for (const sx of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    sagLine(new THREE.Vector3(sx * (EAVE_X + 0.02), y, zB), new THREE.Vector3(sx * (EAVE_X + 0.02), y, zF), 0.14, 0.07, pts);
    runs.push(pts);
    // 앞 박공 비탈(처마 끝 → 용마루)
    const slope: THREE.Vector3[] = [];
    sagLine(new THREE.Vector3(sx * (EAVE_X + 0.02), y, zF + 0.02), new THREE.Vector3(0, RIDGE_Y - 0.1, zF + 0.02), 0.14, 0.05, slope);
    runs.push(slope);
  }
  const all = runs.flat();
  // 전선(짙은 초록 가는 줄)
  for (const r of runs) {
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(r.map((p) => p.clone().setY(p.y + 0.02))), new THREE.LineBasicMaterial({ color: '#1f3a26' }));
    wire.userData.flat = true;
    wire.raycast = () => {};
    g.add(wire);
  }
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), all.length);
  bulbs.name = 'houseLights';
  bulbs.userData.flat = true;
  const halo = o.low ? null : new THREE.InstancedMesh(new THREE.SphereGeometry(0.052, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), all.length);
  const m = new THREE.Matrix4();
  const base: THREE.Color[] = [];
  const shift = Math.floor(rnd() * BULB_COLORS.length);
  all.forEach((p, i) => {
    m.makeTranslation(p.x, p.y, p.z);
    bulbs.setMatrixAt(i, m);
    halo?.setMatrixAt(i, m);
    const c = new THREE.Color(BULB_COLORS[(i + shift) % BULB_COLORS.length]!);
    base.push(c);
    bulbs.setColorAt(i, c);
    halo?.setColorAt(i, c);
  });
  g.add(bulbs);
  if (halo) {
    halo.userData.flat = true;
    halo.renderOrder = 4;
    halo.raycast = () => {};
    g.add(halo);
  }
  // 천천히 반짝: 전구마다 다른 박자로 밝아졌다 어두워진다(초당 15번만 바꾼다)
  const phase = base.map(() => rnd() * Math.PI * 2);
  const tmp = new THREE.Color();
  let last = -1;
  bulbs.onBeforeRender = () => {
    const t = now();
    if (t - last < 1 / 15) return;
    last = t;
    base.forEach((c, i) => {
      const k = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.6 + phase[i]!));
      bulbs.setColorAt(i, tmp.copy(c).multiplyScalar(0.45 + 0.55 * k));
      halo?.setColorAt(i, tmp.copy(c).multiplyScalar(k));
    });
    bulbs.instanceColor!.needsUpdate = true;
    if (halo) halo.instanceColor!.needsUpdate = true;
  };
}

/** 처마 끝 고드름(길이 제각각) */
function addIcicles(g: THREE.Group, o: DressOptions, rnd: () => number): void {
  const zF = o.front + 0.5 + OVERHANG - 0.05;
  const zB = o.back - 0.5 - OVERHANG + 0.05;
  const spots: { x: number; z: number; h: number }[] = [];
  for (const sx of [-1, 1])
    for (let z = zB; z <= zF; z += 0.085) {
      if (rnd() < 0.35) continue;
      spots.push({ x: sx * (EAVE_X - 0.02), z: z + (rnd() - 0.5) * 0.03, h: 0.05 + rnd() * rnd() * 0.22 });
    }
  const geo = new THREE.ConeGeometry(0.02, 1, 5);
  geo.rotateX(Math.PI); // 끝이 아래로
  geo.translate(0, -0.5, 0); // 원점 = 뿌리
  const ice = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#e6f4ff', emissive: '#9cc6ea', emissiveIntensity: 0.3, roughness: 0.2 }), spots.length);
  ice.name = 'icicles';
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => {
    m.makeScale(1, s.h, 1).setPosition(s.x, EAVE_Y + 0.01, s.z);
    ice.setMatrixAt(i, m);
  });
  ice.userData.flat = true;
  g.add(ice);
}

/** 굴뚝 연기: 몇 덩이가 차례로 피어올라 바람 쪽(+x)으로 흩어진다 */
function addSmoke(g: THREE.Group, chimneyZ: number, rnd: () => number): void {
  const top = new THREE.Vector3(0.704, 2.32, chimneyZ);
  const N = 9;
  const life = 4.2;
  const offset = rnd() * life;
  for (let i = 0; i < N; i++) {
    const mat = new THREE.SpriteMaterial({ map: smokeTexture(), transparent: true, depthWrite: false, opacity: 0 });
    const sp = new THREE.Sprite(mat);
    sp.name = 'chimneySmoke';
    sp.renderOrder = 6;
    const wob = rnd() * Math.PI * 2;
    sp.onBeforeRender = () => {
      const u = (((now() + offset) / life + i / N) % 1 + 1) % 1;
      sp.position.set(top.x + u * 0.55 + Math.sin(u * 5 + wob) * 0.06, top.y + u * 1.5, top.z + Math.cos(u * 4 + wob) * 0.05);
      const s = 0.22 + u * 0.7;
      sp.scale.set(s, s, 1);
      mat.opacity = 0.5 * Math.min(1, u * 6) * (1 - u);
    };
    sp.position.copy(top);
    g.add(sp);
  }
}

/** 문 옆에 걸린 등불(+ 빛 번짐, 발밑 빛 웅덩이) */
function addDoorLantern(g: THREE.Group, o: DressOptions, glowMat: THREE.SpriteMaterial): void {
  const edge = o.front + 0.5;
  const l = o.models.clone('lanternHanging');
  if (!l) return;
  l.scale.setScalar(0.7);
  l.position.set(-0.06, 0.95, edge + 0.12);
  g.add(l);
  const glow = new THREE.Sprite(glowMat);
  glow.position.set(-0.06, 0.74, edge + 0.4);
  glow.scale.set(0.6, 0.6, 1);
  glow.renderOrder = 5;
  g.add(glow);
}

export function dressCabin(g: THREE.Group, o: DressOptions): void {
  const rnd = rng(o.seed);
  const warmMat = new THREE.MeshBasicMaterial({ color: o.warm });
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: o.warm, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const w of o.windows) addWindowLight(g, w, warmMat, glowMat);
  addLights(g, o, rnd);
  if (o.low) return;
  addIcicles(g, o, rnd);
  if (o.chimneyZ !== null) addSmoke(g, o.chimneyZ, rnd);
  addDoorLantern(g, o, new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffc46a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
}
