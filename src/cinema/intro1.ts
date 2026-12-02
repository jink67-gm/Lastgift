// 1장 인트로 영상(대사·자막 없음). 미리 렌더해 영상 파일로 쓴다(scripts/render-cinema.mjs).
//   교실 창가 의자: 유나가 몽당 파란 색연필로 고래를 그린다 → 꼬리를 그리려는 순간 연필심이 부러진다 →
//   필통에는 몽당연필뿐, 파란색이 없다 → 스케치북을 넘겨 보면 모든 쪽이 꼬리까지 그린 고래(지금 장이 마지막 장) →
//   유나가 고개를 숙이고, 옆자리 지우가 본다 → 밤, 지우가 산타에게 보낼 카드를 그린다(스케치북·색연필·유나 얼굴) →
//   카드 뒤에 유나네 가는 길 지도 → 봉투·산타 우표 → 눈 오는 저녁 빨간 우체통에 넣고 손을 흔든다 →
//   광장(불시착 뒤): 꼬마 요정이 그 카드를 들여다보고 뒤집어 지도를 보고, 골목 쪽을 바라본다.
import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import type { Models } from '../scene/models';
import { createYuna } from '../scene/yuna';
import { createLittleElf } from '../scene/littleElf';
import { ELF_LOOKS } from '../data/elves';
import { postBox } from '../scene/chapter1';
import { townLamp } from '../scene/plaza';
import { createVillageTree } from '../scene/villageTree';
import { drawWhale, onWhaleArt } from '../ui/storybook';
import { drawJiuMap } from '../ui/mapView';
import { drawPerson, YUNA_2D } from '../ui/people2d';
import { AX, actor, actorFrom, canvasTexture, ease, seg, snowField, toonGradient, toonify, type Actor } from './kit';

export const FPS = 30;
export const WIDTH = 1280;
export const HEIGHT = 720;

const toon = (color: string, extra: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra });
const flat = (map: THREE.Texture, extra: THREE.MeshBasicMaterialParameters = {}) => {
  const m = new THREE.MeshBasicMaterial({ map, ...extra });
  m.userData.outlineParameters = { visible: false };
  return m;
};
function box(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function plane(parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ── 그림들 ─────────────────────────────────────────────
const PAPER = '#fbf4e4';
/** 스케치북 펼친 두 쪽: 오른쪽 쪽에 고래(progress: 1이면 꼬리까지). tail=false면 꼬리 없이 */
function drawSpread(g: CanvasRenderingContext2D, w: number, h: number, p: number, tail: boolean, seed: number): void {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.08)';
  g.fillRect(w / 2 - 3, 0, 6, h);
  // 왼쪽 쪽: 연필로 끄적인 작은 물결·별(지난 그림의 흔적)
  g.strokeStyle = 'rgba(60,90,160,0.35)';
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    for (let x = 40; x < w / 2 - 40; x += 10) g.lineTo(x, h * (0.7 + i * 0.08) + Math.sin(x * 0.08 + seed + i) * 6);
    g.stroke();
  }
  drawWhale(g, w * 0.73, h * 0.55, (w / 512) * 1.05 * (0.9 + (seed % 3) * 0.06), p, '#2f6fd0', tail, 6);
}

/** 지우의 카드 앞면: 빈 스케치북 + 색연필 다발 + 웃는 유나 얼굴(그리는 중이면 p까지) */
function drawCardFront(g: CanvasRenderingContext2D, w: number, h: number, p: number): void {
  g.fillStyle = '#fffdf6';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e0c9a0';
  g.lineWidth = 10;
  g.strokeRect(5, 5, w - 10, h - 10);
  const k = (a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // 스케치북(왼쪽): 선이 차례로 그어진다
  const sb = k(0, 0.35);
  if (sb > 0) {
    g.strokeStyle = '#4a6a8a';
    g.lineWidth = 7;
    const pts: [number, number][] = [[70, 150], [190, 130], [310, 150], [310, 330], [190, 310], [70, 330], [70, 150]];
    const n = Math.max(1, Math.floor(sb * (pts.length - 1) * 10));
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const u = i / 10;
      const a = pts[Math.floor(u)]!, b = pts[Math.min(pts.length - 1, Math.floor(u) + 1)]!;
      const f = u - Math.floor(u);
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    if (sb > 0.8) {
      g.beginPath();
      g.moveTo(190, 130);
      g.lineTo(190, 310);
      g.stroke();
    }
  }
  // 색연필 셋(스케치북 위)
  const pc = k(0.35, 0.55);
  ['#d23a3a', '#2f6fd0', '#f2c230'].forEach((c, i) => {
    if (pc <= i / 3) return;
    g.strokeStyle = c;
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(100 + i * 34, 115);
    g.lineTo(130 + i * 34, 40);
    g.stroke();
  });
  // 유나 얼굴(오른쪽)
  const face = k(0.55, 1);
  if (face > 0) {
    g.save();
    g.globalAlpha = Math.min(1, face * 1.6);
    drawPerson(g, YUNA_2D, 560, 400, 1.25, { mood: 1 });
    g.restore();
  }
}

/** 카드 뒷면: 지우가 그린 유나네 가는 길 지도 */
function drawCardBack(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#fffdf3';
  g.fillRect(0, 0, w, h);
  const mw = 400, mh = 500;
  const s = h / mh;
  g.save();
  g.translate((w - mw * s) / 2, 0);
  g.scale(s, s);
  drawJiuMap(g, mw, mh);
  g.restore();
}

/** 봉투(앞면): 받는 사람 칸은 그림(산타 모자), 오른쪽 위 산타 우표 자리 */
function drawEnvelope(g: CanvasRenderingContext2D, w: number, h: number, stamp: boolean): void {
  g.fillStyle = '#f2ead8';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d8c8a8';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w / 2, h * 0.55);
  g.lineTo(w, 0);
  g.stroke();
  // 산타 모자 그림(받는 사람)
  g.fillStyle = '#d23a3a';
  g.beginPath();
  g.moveTo(w * 0.32, h * 0.8);
  g.lineTo(w * 0.5, h * 0.55);
  g.lineTo(w * 0.62, h * 0.8);
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(w * 0.3, h * 0.78, w * 0.34, h * 0.07);
  g.beginPath();
  g.arc(w * 0.5, h * 0.55, 12, 0, Math.PI * 2);
  g.fill();
  if (stamp) {
    const x = w - 150, y = 24;
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, 120, 140);
    g.fillStyle = '#c8282e';
    g.fillRect(x + 10, y + 10, 100, 120);
    // 산타 얼굴(흰 수염·살구 얼굴·빨간 모자)
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 60, y + 84, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2c4a0';
    g.beginPath();
    g.arc(x + 60, y + 66, 18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8f1a1f';
    g.beginPath();
    g.moveTo(x + 38, y + 56);
    g.lineTo(x + 60, y + 24);
    g.lineTo(x + 82, y + 56);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(x + 36, y + 52, 48, 8);
  }
}

/** 바깥 풍경(창 너머): 낮 = 눈 덮인 운동장, 밤 = 눈 오는 지붕과 별 */
function drawOutside(g: CanvasRenderingContext2D, w: number, h: number, night: boolean): void {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, night ? '#1d2a4d' : '#bcd6ee');
  sky.addColorStop(1, night ? '#3b4a74' : '#eef4fa');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (night) {
    g.fillStyle = '#fff6d0';
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % (h * 0.5), 3, 3);
  }
  g.fillStyle = night ? '#2b3557' : '#7f98b0';
  for (let i = 0; i < 9; i++) {
    const x = (i / 8) * w, hh = h * (0.12 + ((i * 37) % 10) / 60);
    g.beginPath();
    g.moveTo(x - 60, h * 0.62);
    g.lineTo(x, h * 0.62 - hh);
    g.lineTo(x + 60, h * 0.62);
    g.fill();
  }
  g.fillStyle = night ? '#c7d2ea' : '#ffffff';
  g.fillRect(0, h * 0.6, w, h * 0.4);
  if (night) {
    g.fillStyle = '#ffd27a';
    for (let i = 0; i < 6; i++) g.fillRect(40 + i * 150, h * 0.5 - (i % 2) * 20, 18, 14);
  }
}

// ── 인물 자세(동작 위에 뼈를 더 돌린다) ─────────────────────
/** 지우 앉기: 엉덩이를 seatY에, 허벅지를 앞으로, 정강이를 아래로 */
function sitPose(a: Actor, seatY: number, k: number, knee = 1.6): void {
  const hips = a.bone('Hips');
  if (!hips || k <= 0) return;
  hips.position.y += (seatY - hips.position.y) * k;
  for (const s of ['L', 'R']) {
    a.turn(`Thigh${s}`, AX.x, -knee * k);
    a.turn(`Shin${s}`, AX.x, knee * k);
  }
}
/** 앉은 지우 팔(무릎 위에 손): 시험 주소 &arm=up,fore,in 으로 바꿔 볼 수 있다 */
const ARM = (() => {
  const q = new URLSearchParams(location.search).get('arm')?.split(',').map(Number);
  return { up: q?.[0] ?? -0.12, fore: q?.[1] ?? 0, in: q?.[2] ?? 0.04 };
})();

// ── 영상 ───────────────────────────────────────────────
interface Shot {
  at: number;
  set: THREE.Group;
  /** 사진기(지난 초 u, 0~len) */
  cam(u: number, len: number): { p: THREE.Vector3; q: THREE.Vector3; fov: number };
  /** 이 컷이 시작될 때 */
  enter?(): void;
  /** 매 프레임(u: 컷 안의 초) */
  tick?(u: number, dt: number): void;
}

export interface Intro1 {
  duration: number;
  /** 처음부터 다시 */
  reset(): void;
  /** 한 프레임 진행해 그린다. capture면 JPEG data URL을 돌려준다 */
  step(capture?: boolean): string | null;
  /** 지금 시각(초) */
  time(): number;
}

const DESK = (() => {
  const q = new URLSearchParams(location.search).get('desk')?.split(',').map(Number);
  return { up: q?.[0] ?? -1.2, fore: q?.[1] ?? 0, in: q?.[2] ?? 0.1 };
})();
const CARD_DROP = Number(new URLSearchParams(location.search).get('drop') ?? 0.6);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

export function startIntro1(models: Models, host: HTMLElement = document.body): Intro1 {
  const renderer = new THREE.WebGLRenderer({ antialias: !new URLSearchParams(location.search).has('noaa'), preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !new URLSearchParams(location.search).has('noshadow');
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = 'width:100vw;height:56.25vw;max-height:100vh;max-width:177.78vh;display:block;margin:auto;background:#000';
  document.body.style.cssText = 'margin:0;background:#000;display:grid;place-items:center;height:100vh';
  host.appendChild(renderer.domElement);
  const outline = new OutlineEffect(renderer, { defaultThickness: 0.0032, defaultColor: [0.12, 0.09, 0.08], defaultAlpha: 0.85 });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, WIDTH / HEIGHT, 0.05, 200);
  scene.add(camera);
  // 검은 화면 넘기기: 그린 뒤 밝기만 낮춘다(받을 때는 픽셀에, 미리 보기는 캔버스 위 검은 막으로).
  // (사진기 앞에 깊이 검사 없는 판을 두면 소프트웨어 렌더에서 다음 프레임들이 깨졌다)
  let fadeNow = 0;
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none';
  host.appendChild(veil);

  // ═══ 1. 교실 창가 의자(오후) ═══
  const classroom = new THREE.Group();
  scene.add(classroom);
  {
    const hemi = new THREE.HemisphereLight('#fff1dc', '#9a8070', 1.3);
    classroom.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe2b8', 2.2);
    sun.position.set(3, 6, 5);
    sun.target.position.set(0, 0.6, -0.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
    sun.shadow.camera.right = sun.shadow.camera.top = 4;
    sun.shadow.bias = -0.0008;
    classroom.add(sun, sun.target);
    const rim = new THREE.DirectionalLight('#cfe4ff', 1.2);
    rim.position.set(-1, 3, -6);
    classroom.add(rim);
    const planks = canvasTexture(256, 256, (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = ['#c79a68', '#be9060', '#cfa474', '#b98b5c'][i % 4]!;
        g.fillRect(0, i * 32, 256, 31);
        g.fillStyle = '#9c7048';
        g.fillRect((i * 83) % 256, i * 32, 2, 32);
      }
    });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
    planks.repeat.set(5, 4);
    plane(classroom, 14, 10, toon('#ffffff', { map: planks }), 0, 0, 1.5, -Math.PI / 2);
    // 뒷벽(창 둘레) + 창 너머
    const wall = toon('#f3e3c6');
    const wz = -0.95;
    box(classroom, 14, 1.3, 0.2, wall, 0, 0.65, wz);
    box(classroom, 14, 2.4, 0.2, wall, 0, 5.4, wz);
    box(classroom, 4.4, 2.9, 0.2, wall, -4.9, 2.75, wz);
    box(classroom, 4.4, 2.9, 0.2, wall, 4.9, 2.75, wz);
    box(classroom, 14, 0.9, 0.24, toon('#b98a5e'), 0, 0.45, wz + 0.03); // 허리 나무 판
    const frame = toon('#ffffff');
    for (const x of [-2.7, -0.9, 0.9, 2.7]) box(classroom, 0.12, 2.9, 0.14, frame, x, 2.75, wz + 0.05);
    for (const y of [1.3, 2.75, 4.2]) box(classroom, 5.5, 0.12, 0.14, frame, 0, y, wz + 0.05);
    plane(classroom, 7, 3.4, flat(canvasTexture(1024, 512, (g, w, h) => drawOutside(g, w, h, false))), 0, 2.75, -2.6);
    // 창에 붙인 종이 눈송이
    const flake = canvasTexture(128, 128, (g) => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 8;
      g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath();
        g.moveTo(64, 64);
        g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
        g.stroke();
      }
    });
    for (const [x, y] of [[-1.8, 3.7], [1.7, 3.5], [-0.1, 3.85]] as const) plane(classroom, 0.45, 0.45, flat(flake, { transparent: true }), x, y, wz + 0.13);
    // 색종이 고리 사슬(창 위)
    const chainCols = ['#d23a3a', '#2f9a4a', '#f2c230', '#2f6fd0'];
    for (let i = 0; i < 28; i++) {
      const u = i / 27;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), toon(chainCols[i % 4]!));
      ring.position.set(-2.7 + u * 5.4, 4.45 - Math.sin(u * Math.PI) * 0.3, wz + 0.16);
      ring.rotation.y = i % 2 ? Math.PI / 2 : 0;
      classroom.add(ring);
    }
    // 낮은 창가 의자(긴 나무 의자)
    const bench = toon('#a8744a');
    box(classroom, 4.6, 0.1, 0.72, bench, 0, 0.45, -0.45);
    for (const x of [-2.1, 0, 2.1]) box(classroom, 0.12, 0.4, 0.6, bench, x, 0.2, -0.45);
    // 옆벽 칠판(멀리, 흐릿한 배경)
    box(classroom, 0.2, 6, 10, wall, -6.5, 3, 1.5);
    box(classroom, 0.06, 1.8, 3.4, toon('#2f4a3e'), -6.38, 2.6, 1.5);
    // 교실 구석 작은 트리
    const tree = createVillageTree({ lights: true });
    tree.scale.setScalar(0.32);
    tree.position.set(4.2, 0, 0.2);
    classroom.add(tree);
  }
  // 유나(체형을 고친 에셋) + 지우
  const yunaView = createYuna(models)!;
  const yuna = actorFrom(yunaView.root.children[0]!, models.animations('yuna'));
  yuna.root.position.set(-0.7, 0, -0.42);
  classroom.add(yuna.root);
  const jiwoo = actor(models, 'jiwoo')!;
  jiwoo.root.position.set(0.72, 0, -0.42);
  classroom.add(jiwoo.root);
  // 유나 스케치북: 펼친 두 쪽에 꼬리 없는 고래(에셋 안 스케치북 재질을 바꾼다)
  const spreadNow = canvasTexture(1280, 732, (g, w, h) => drawSpread(g, w, h, 0.78, false, 0));
  spreadNow.flipY = false;
  yuna.model.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m && !Array.isArray(m) && m.name === 'Whale in coloured pencil') {
      m.map = spreadNow;
      m.needsUpdate = true;
    }
  });
  // 몽당 파란 색연필(에셋 연필은 숨기고 손에 이것을 쥔다) + 부러지는 연필심
  const stub = new THREE.Group();
  const stubBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 6), toon('#2f6fd0'));
  stub.add(stubBody);
  const wood = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.04, 6), toon('#e8c79a'));
  wood.position.y = -0.085;
  wood.rotation.x = Math.PI;
  stub.add(wood);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.022, 6), toon('#1f4fb0'));
  tip.rotation.x = Math.PI;
  // 똑! 부러질 때 작은 별 터짐
  const burst = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flat(canvasTexture(128, 128, (g) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9;
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26);
      g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
      g.stroke();
    }
  }), { transparent: true, depthWrite: false }));
  burst.renderOrder = 50;
  burst.visible = false;
  classroom.add(stub, tip, burst);
  // 필통(의자 위, 유나 오른쪽): 몽당연필만, 파란 칸은 비었다
  const caseG = new THREE.Group();
  {
    const tin = toon('#e9d3b0');
    box(caseG, 0.62, 0.06, 0.24, tin, 0, 0.03, 0);
    for (const s of [-1, 1]) box(caseG, 0.62, 0.06, 0.02, tin, 0, 0.06, s * 0.11);
    for (const s of [-1, 1]) box(caseG, 0.02, 0.06, 0.24, tin, s * 0.3, 0.06, 0);
    const lid = box(caseG, 0.62, 0.02, 0.24, toon('#7fb6d8'), 0, 0.18, -0.2);
    lid.rotation.x = -1.2;
    ['#d23a3a', '#f2c230', '#2f9a4a', '#8a5a3a', null, '#e57ab0'].forEach((c, i) => {
      const y = 0.075, z = -0.075 + (i % 2) * 0.05, x = -0.2 + i * 0.075;
      if (!c) {
        // 빈 칸: 파란 색연필 자국만(가루)
        const dust = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.12), toon('#9fc0ee'));
        dust.rotation.x = -Math.PI / 2;
        dust.position.set(x, 0.062, 0);
        caseG.add(dust);
        return;
      }
      const len = 0.06 + ((i * 7) % 4) * 0.012;
      const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, len, 6), toon(c));
      pc.rotation.x = Math.PI / 2;
      pc.position.set(x, y, z);
      caseG.add(pc);
    });
  }
  caseG.position.set(-1.75, 0.5, -0.45);
  classroom.add(caseG);
  // 넘겨 보는 스케치북(따로 찍는 끼움 컷): 왼쪽 쪽 + 넘어가는 장 셋 + 오른쪽 쪽
  const flipBook = new THREE.Group();
  const pages: { pivot: THREE.Group; front: THREE.Mesh; back: THREE.Mesh }[] = [];
  {
    const pw = 0.62, ph = 0.44;
    const pageTex = (p: number, tail: boolean, seed: number) => canvasTexture(512, 366, (g, w, h) => {
      g.fillStyle = PAPER;
      g.fillRect(0, 0, w, h);
      drawWhale(g, w * 0.48, h * 0.55, (w / 512) * 1.6 * (0.85 + (seed % 3) * 0.07), p, '#2f6fd0', tail, 6);
    });
    box(flipBook, pw * 2 + 0.06, 0.02, ph + 0.06, toon('#c8443a'), 0, -0.012, 0); // 표지
    const left = plane(flipBook, pw, ph, flat(pageTex(1, true, 7)), -pw / 2, 0.003, 0, -Math.PI / 2);
    left.name = 'leftPage';
    // 오른쪽(지금 장): 꼬리 없는 고래
    plane(flipBook, pw, ph, flat(pageTex(0.78, false, 0)), pw / 2, 0.002, 0, -Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.position.y = 0.004 + i * 0.0015;
      const front = plane(pivot, pw, ph, flat(pageTex(1, true, i + 1)), -pw / 2, 0, 0, -Math.PI / 2);
      const back = plane(pivot, pw, ph, flat(pageTex(1, true, i + 4)), -pw / 2, -0.0007, 0, Math.PI / 2);
      back.rotation.z = Math.PI;
      flipBook.add(pivot);
      pages.push({ pivot, front, back });
    }
  }
  const insert = new THREE.Group();
  {
    insert.add(new THREE.HemisphereLight('#fff1dc', '#9a8070', 1.6));
    const key = new THREE.DirectionalLight('#ffe2b8', 1.8);
    key.position.set(1, 4, 2);
    insert.add(key);
    plane(insert, 4, 3, toon('#a8744a'), 0, 0, 0, -Math.PI / 2);
    flipBook.position.set(0, 0.03, 0);
    insert.add(flipBook);
    insert.position.set(30, 0, 0);
    scene.add(insert);
  }

  // ═══ 2. 지우 방(밤) ═══
  const room = new THREE.Group();
  room.position.set(-30, 0, 0);
  scene.add(room);
  const lampLight = new THREE.PointLight('#ffc87a', 14, 7, 1.5);
  const cardDraw = canvasTexture(700, 500, (g, w, h) => drawCardFront(g, w, h, 0));
  let cardDrawn = -1;
  const deskCard = new THREE.Group();
  {
    room.add(new THREE.HemisphereLight('#8ea0d0', '#3a2f40', 0.9));
    const moon = new THREE.DirectionalLight('#9fb6ff', 0.8);
    moon.position.set(-3, 5, -4);
    room.add(moon);
    lampLight.position.set(-0.75, 2.5, 0.75);
    lampLight.castShadow = true;
    room.add(lampLight);
    plane(room, 10, 8, toon('#8a6a50'), 0, 0, 1, -Math.PI / 2);
    const wallM = toon('#c9b8d8');
    box(room, 10, 7, 0.2, wallM, 0, 3.5, -1.6);
    box(room, 0.2, 7, 8, wallM, -3.2, 3.5, 1.5);
    box(room, 0.2, 7, 8, wallM, 3.4, 3.5, 1.5);
    // 창(밤, 눈)
    plane(room, 2.2, 1.7, flat(canvasTexture(512, 400, (g, w, h) => drawOutside(g, w, h, true))), 1.4, 3.3, -1.48);
    const frame = toon('#f4efe6');
    for (const x of [0.3, 1.4, 2.5]) box(room, 0.1, 1.8, 0.1, frame, x, 3.3, -1.45);
    for (const y of [2.45, 4.15]) box(room, 2.3, 0.1, 0.1, frame, 1.4, y, -1.45);
    // 책상·의자(지우가 앉는다: 책상은 앞, 지우는 사진기 쪽을 본다)
    const deskM = toon('#d9a56b');
    box(room, 2.4, 0.1, 1.0, deskM, 0, 1.45, 0.75);
    for (const [x, z] of [[-1.1, 0.35], [1.1, 0.35], [-1.1, 1.15], [1.1, 1.15]] as const) box(room, 0.1, 1.4, 0.1, deskM, x, 0.7, z);
    const chair = toon('#6d8fc0');
    box(room, 0.8, 0.08, 0.8, chair, 0, 0.58, -0.05);
    box(room, 0.8, 1.0, 0.08, chair, 0, 1.1, -0.45);
    for (const [x, z] of [[-0.35, -0.4], [0.35, -0.4], [-0.35, 0.3], [0.35, 0.3]] as const) box(room, 0.07, 0.58, 0.07, chair, x, 0.29, z);
    // 스탠드
    const lampM = toon('#f4c86a', { emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0.6 });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 16, 1, true), lampM);
    shade.position.set(-0.75, 2.3, 0.75);
    room.add(shade);
    box(room, 0.04, 0.8, 0.04, toon('#3b3f4a'), -0.75, 1.88, 0.75);
    // 색연필 통 + 흩어진 색연필
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.24, 12), toon('#e57ab0'));
    cup.position.set(0.75, 1.62, 0.6);
    room.add(cup);
    ['#d23a3a', '#2f6fd0', '#f2c230', '#2f9a4a'].forEach((c, i) => {
      const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), toon(c));
      pc.position.set(0.72 + (i - 1.5) * 0.03, 1.8, 0.6);
      pc.rotation.z = (i - 1.5) * 0.15;
      room.add(pc);
    });
    // 책상 위 카드(그리는 중)
    const front = plane(deskCard, 0.7, 0.5, flat(cardDraw), 0, 0.003, 0, -Math.PI / 2);
    front.name = 'cardFront';
    const back = plane(deskCard, 0.7, 0.5, flat(canvasTexture(700, 500, drawCardBack)), 0, -0.001, 0, Math.PI / 2);
    back.rotation.z = Math.PI;
    deskCard.position.set(0, 1.505, 0.62);
    room.add(deskCard);
    // 벽: 별 모양 꼬마 전구, 그림 두 장
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ffd36b', '#ff8a7a', '#9fe3a0', '#8fc4ff'][i % 4] }));
      b.material.userData.outlineParameters = { visible: false };
      b.position.set(-2.6 + i * 0.35, 5.2 - Math.sin((i / 11) * Math.PI) * 0.4, -1.45);
      room.add(b);
    }
  }
  const jiwooRoom = actor(models, 'jiwoo')!;
  room.add(jiwooRoom.root);
  const envelope = new THREE.Group();
  const envTex = canvasTexture(560, 380, (g, w, h) => drawEnvelope(g, w, h, false));
  const envStampTex = canvasTexture(560, 380, (g, w, h) => drawEnvelope(g, w, h, true));
  const envFront = plane(envelope, 0.76, 0.52, flat(envTex), 0, 0, 0, -Math.PI / 2);
  envelope.position.set(0, 1.508, 0.62);
  envelope.visible = false;
  room.add(envelope);

  // ═══ 3. 눈 오는 저녁 거리, 빨간 우체통 ═══
  const street = new THREE.Group();
  street.position.set(0, 0, 40);
  scene.add(street);
  const jiwooStreet = actor(models, 'jiwoo')!;
  const handEnvelope = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.29), flat(envStampTex, { side: THREE.DoubleSide }));
  const snowStreet = snowField(900, new THREE.Box3(v(-8, 0, -6), v(8, 7, 6)), 0.06);
  {
    street.add(new THREE.HemisphereLight('#a8b8e8', '#4a5470', 1.2));
    const moon = new THREE.DirectionalLight('#c8d4ff', 1.0);
    moon.position.set(-4, 7, 5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.camera.left = moon.shadow.camera.bottom = -6;
    moon.shadow.camera.right = moon.shadow.camera.top = 6;
    street.add(moon);
    plane(street, 40, 30, toon('#eef2fa'), 0, 0, 0, -Math.PI / 2);
    // 뒤 집들(창에 불)
    const houseCols = ['#b5703f', '#7f9fc4', '#5f8f5a', '#c9a46a'];
    for (let i = 0; i < 5; i++) {
      const x = -9 + i * 4.4;
      const hh = 4.5 + (i % 2) * 1.2;
      box(street, 4, hh, 3, toon(houseCols[i % 4]!), x, hh / 2, -5.5);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.8, 4), toon('#eef4ff'));
      roof.rotation.y = Math.PI / 4;
      roof.position.set(x, hh + 0.9, -5.5);
      street.add(roof);
      for (const wx of [-0.9, 0.9]) {
        const win = plane(street, 0.8, 0.9, flat(canvasTexture(8, 8, (g) => ((g.fillStyle = '#ffd27a'), g.fillRect(0, 0, 8, 8)))), x + wx, hh * 0.55, -3.99);
        win.name = 'win';
      }
    }
    const pb = postBox();
    pb.scale.setScalar(1.1);
    pb.position.set(-1.25, 0, 0);
    pb.rotation.y = Math.PI / 2; // 투입구가 지우 쪽(+x)
    street.add(pb);
    const lamp = townLamp();
    lamp.position.set(2.8, 0, -1.6);
    street.add(lamp);
    const glow = new THREE.PointLight('#ffd599', 10, 9, 1.6);
    glow.position.set(2.8, 7.4, -1.6);
    street.add(glow);
    street.add(jiwooStreet.root);
    street.add(snowStreet.points);
    street.add(handEnvelope);
  }

  // ═══ 4. 광장(불시착 뒤, 밤): 꼬마 요정이 카드를 본다 ═══
  const plaza = new THREE.Group();
  plaza.position.set(0, 0, -40);
  scene.add(plaza);
  const elf = createLittleElf(models, ELF_LOOKS[0]!)!;
  const elfCard = new THREE.Group();
  const elfFront = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), flat(canvasTexture(700, 500, (g, w, h) => drawCardFront(g, w, h, 1))));
  const elfBack = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), flat(canvasTexture(700, 500, drawCardBack)));
  elfCard.add(elfFront, elfBack);
  const snowPlaza = snowField(700, new THREE.Box3(v(-6, 0, -6), v(6, 6, 6)), 0.05);
  {
    plaza.add(new THREE.HemisphereLight('#9fb0e0', '#3c4664', 1.1));
    const moon = new THREE.DirectionalLight('#c8d4ff', 0.9);
    moon.position.set(3, 6, 4);
    plaza.add(moon);
    plane(plaza, 40, 30, toon('#e8eef8'), 0, 0, 0, -Math.PI / 2);
    const tree = createVillageTree({ lights: true });
    tree.scale.setScalar(0.55);
    tree.position.set(-4.2, 0, -3.2);
    plaza.add(tree);
    const warm = new THREE.PointLight('#ffcf8a', 8, 10, 1.4);
    warm.position.set(-3, 2.5, -3);
    plaza.add(warm);
    const lamp = townLamp();
    lamp.position.set(1.6, 0, -7.2);
    plaza.add(lamp);
    // 골목 입구(두 집 사이로 불빛)
    // 요정이 바라볼 골목 입구(두 집 사이, 창마다 불빛)
    const lit = flat(canvasTexture(8, 8, (g) => ((g.fillStyle = '#ffd27a'), g.fillRect(0, 0, 8, 8))));
    for (const [x, c] of [[-3.4, '#7f9fc4'], [3.4, '#b5703f'], [-3.6, '#5f8f5a'], [3.6, '#c9a46a']] as const) {
      const z = c === '#5f8f5a' || c === '#c9a46a' ? -14 : -9.5;
      box(plaza, 4, 5.5, 3.6, toon(c), x, 2.75, z);
      for (const wx of [-0.9, 0.9]) plane(plaza, 0.8, 0.9, lit, x + wx, 3.2, z + 1.81);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.8, 4), toon('#eef4ff'));
      roof.rotation.y = Math.PI / 4;
      roof.position.set(x, 6.4, z);
      plaza.add(roof);
    }
    elf.root.scale.setScalar(1.25);
    plaza.add(elf.root);
    plaza.add(elfCard);
    plaza.add(snowPlaza.points);
  }

  toonify(scene);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m as THREE.SkinnedMesh).isSkinnedMesh) {
      m.castShadow = true;
      m.frustumCulled = false;
    }
  });

  // ── 컷 ─────────────────────────────────────────────
  const tmp = new THREE.Vector3();
  let broke = -1; // 연필심이 부러진 시각(컷 안 초)
  const tipVel = new THREE.Vector3();
  /** 유나: 그리기 동작 위에 고개 숙이기(sad 0~1), 연필 숨기기·몽당연필 쥐기 */
  const yunaPose = (sad: number) => {
    if (cur !== 1) burst.visible = false;
    yuna.turn('Spine', AX.x, 0.22 * sad);
    yuna.turn('Head', AX.x, 0.35 * sad);
    const pencil = yuna.bone('Pencil');
    if (pencil) {
      pencil.updateMatrixWorld(true);
      pencil.matrixWorld.decompose(stub.position, stub.quaternion, tmp);
      stub.position.sub(classroom.position);
      pencil.scale.setScalar(1e-8); // 묶음 자세 배율이 1e-5라 그보다 훨씬 작게(크게 두면 거꾸로 커진다)
      pencil.updateMatrixWorld(true);
    }
  };
  const jiwooSit = (lookAtYuna: number, nod: number) => {
    sitPose(jiwoo, 0.64, 1, 1.55);
    for (const s of ['L', 'R'] as const) {
      jiwoo.turn(`UpperArm${s}`, AX.x, ARM.up);
      jiwoo.turn(`Forearm${s}`, AX.x, ARM.fore);
      jiwoo.turn(`UpperArm${s}`, AX.z, (s === 'L' ? -1 : 1) * ARM.in);
    }
    jiwoo.turn('Spine', AX.y, -0.15 * lookAtYuna);
    jiwoo.turn('Head', AX.y, -0.55 * lookAtYuna);
    jiwoo.turn('Head', AX.x, 0.18 * lookAtYuna + 0.18 * Math.sin(nod * Math.PI));
  };

  const shots: Shot[] = [];
  const add = (len: number, s: Omit<Shot, 'at'>) => {
    const at = shots.length ? shots[shots.length - 1]!.at + (shots[shots.length - 1] as Shot & { len: number }).len : 0;
    shots.push(Object.assign({ at, len }, s));
  };
  // A. 교실 창가: 둘이 나란히 앉아 있다. 유나는 무릎 위 스케치북에 열심히 그린다
  add(4.2, {
    set: classroom,
    enter() {
      yuna.play('DrawSeated', { fade: 0 });
      jiwoo.play('Idle', { fade: 0 });
      broke = -1;
      tip.visible = true;
    },
    cam: (u, l) => ({ p: lerpV(v(0.9, 2.4, 6.4), v(0.3, 1.8, 4.6), ease(u / l)), q: v(-0.1, 1.1, -0.4), fov: 34 }),
    tick: () => {
      yunaPose(0);
      jiwooSit(0.15, 0);
    },
  });
  // B. 손 가까이: 꼬리를 그리려는 순간 연필심이 똑
  add(3.8, {
    set: classroom,
    cam: (u) => ({ p: v(-0.45, 1.55, 1.15), q: v(-0.72, 0.86, 0.12), fov: 30 - u * 0.6 }),
    tick: (u, dt) => {
      if (u > 2.3 && broke < 0) {
        broke = u;
        yuna.play('DrawSeated', { speed: 0.0001, at: 0.9 });
        tipVel.set(0.25, 0.9, 0.35);
      }
      yunaPose(0);
      jiwooSit(0.1, 0);
      const since = broke < 0 ? -1 : u - broke;
      burst.visible = since >= 0 && since < 0.25;
      if (burst.visible) {
        burst.position.copy(stub.localToWorld(v(0, -0.115, 0)));
        burst.quaternion.copy(camera.quaternion);
        burst.scale.setScalar(0.6 + since * 3);
      }
      if (broke < 0) {
        tip.position.copy(stub.localToWorld(v(0, -0.115, 0))).sub(classroom.position);
        tip.quaternion.copy(stub.quaternion);
      } else {
        tipVel.y -= 3.2 * dt;
        tip.position.addScaledVector(tipVel, dt);
        if (tip.position.y < 0.5) {
          tip.position.y = 0.5;
          tipVel.set(0, 0, 0);
        }
        tip.rotation.x += dt * 9;
      }
    },
  });
  // C. 유나 얼굴: 부러진 연필을 내려다본다
  add(2.0, {
    set: classroom,
    cam: (u, l) => ({ p: lerpV(v(-0.45, 1.42, 1.75), v(-0.5, 1.4, 1.5), u / l), q: v(-0.72, 1.45, -0.3), fov: 30 }),
    tick: (u) => {
      yunaPose(0.55 * ease(u / 1.2));
      jiwooSit(0.1, 0);
    },
  });
  // D. 필통: 몽당연필뿐, 파란 칸은 비었다
  add(2.4, {
    set: classroom,
    cam: (u, l) => ({ p: lerpV(v(-1.55, 1.35, 0.45), v(-1.62, 1.12, 0.12), ease(u / l)), q: v(-1.75, 0.5, -0.45), fov: 30 }),
    tick: () => {
      yunaPose(0.3);
      jiwooSit(0.1, 0);
    },
  });
  // E. 스케치북을 넘겨 보면: 모든 쪽이 꼬리까지 그린 고래(지금 장이 마지막 장)
  add(3.4, {
    set: insert,
    enter() {
      for (const p of pages) p.pivot.rotation.z = 0;
    },
    cam: (u, l) => ({ p: lerpV(v(0.05, 1.25, 0.75), v(0.0, 1.05, 0.62), ease(u / l)), q: v(0, 0, 0.0), fov: 34 }),
    tick: (u) => {
      // 앞쪽으로 넘겨 본 뒤(오른쪽 → 왼쪽 쪽이 넘어간다) 다시 마지막 장으로 돌아온다
      pages.forEach((p, i) => {
        const open = ease(seg(u, 0.2 + i * 0.35, 0.55 + i * 0.35));
        const back = ease(seg(u, 2.2 + (3 - i) * 0.12, 2.55 + (3 - i) * 0.12));
        p.pivot.rotation.z = -Math.PI * (open - back) * 0.999;
      });
    },
  });
  // F. 둘: 유나가 고개를 떨군다. 지우가 고개를 돌려 본다
  add(4.0, {
    set: classroom,
    cam: (u, l) => ({ p: lerpV(v(0.0, 1.45, 3.2), v(0.0, 1.4, 2.8), ease(u / l)), q: v(0.0, 1.15, -0.4), fov: 34 }),
    tick: (u) => {
      yunaPose(0.3 + 0.7 * ease(seg(u, 0.3, 1.5)));
      jiwooSit(ease(seg(u, 1.4, 2.4)), 0);
    },
  });
  // G. 지우: 잠깐 생각하고, 고개를 끄덕인다
  add(2.6, {
    set: classroom,
    cam: (u, l) => ({ p: lerpV(v(1.15, 1.7, 1.75), v(1.05, 1.68, 1.5), u / l), q: v(0.72, 1.55, -0.4), fov: 30 }),
    tick: (u) => {
      yunaPose(1);
      jiwooSit(1 - 0.6 * ease(seg(u, 0.6, 1.2)), seg(u, 1.5, 2.2));
    },
  });
  // H. 밤, 지우 방: 책상에서 카드를 그린다
  add(3.0, {
    set: room,
    enter() {
      jiwooRoom.play('Idle', { fade: 0 });
      jiwooRoom.root.position.set(0, 0, -0.2);
      jiwooRoom.root.rotation.y = 0;
      deskCard.visible = true;
      envelope.visible = false;
    },
    cam: (u, l) => ({ p: lerpV(v(-1.2, 2.9, 4.4), v(-0.8, 2.6, 3.4), ease(u / l)), q: v(0, 1.7, 0.4), fov: 36 }),
    tick: (u) => {
      sitPose(jiwooRoom, 0.7, 1);
      deskPose(u);
      setCard(ease(seg(u, 0.3, 3.0)) * 0.6);
    },
  });
  // H2. 카드 가까이: 스케치북·색연필·유나 얼굴이 그려진다
  add(2.6, {
    set: room,
    cam: () => ({ p: v(0.05, 2.15, 2.4), q: v(0.0, 1.75, 0.45), fov: 26 }),
    tick: (u) => {
      sitPose(jiwooRoom, 0.7, 1);
      deskPose(u + 3);
      setCard(0.6 + 0.4 * ease(seg(u, 0, 2.2)));
    },
  });
  // I. 다 그린 카드를 들어 보이며 웃는다
  add(2.8, {
    set: room,
    enter() {
      jiwooRoom.play('ShowCard', { fade: 0, once: true });
      jiwooRoom.root.position.set(1.7, 0, 1.6);
      jiwooRoom.root.rotation.y = -0.35;
      deskCard.visible = false;
    },
    cam: (u, l) => ({ p: lerpV(v(0.5, 2.45, 4.9), v(0.7, 2.45, 4.4), ease(u / l)), q: v(1.68, 2.2, 1.6), fov: 34 }),
    tick: () => {
      // 카드가 얼굴을 가리지 않게 가슴 앞으로 조금 내린다
      const card = jiwooRoom.bone('Card');
      if (card) {
        card.position.y -= CARD_DROP;
        card.updateMatrixWorld(true);
      }
    },
  });
  // J. 카드 뒷면에 지도 → 봉투에 넣고 산타 우표
  add(3.0, {
    set: room,
    enter() {
      jiwooRoom.root.position.set(0, 0, -6); // 화면 밖
      deskCard.visible = true;
      deskCard.rotation.set(0, 0, 0);
      deskCard.position.set(0, 1.505, 0.62);
      envelope.visible = false;
      (envFront.material as THREE.MeshBasicMaterial).map = envTex;
    },
    cam: () => ({ p: v(0.05, 2.75, 1.75), q: v(0, 1.5, 0.66), fov: 30 }),
    tick: (u) => {
      // 뒤집기(0.2~0.8초) → 지도 보기 → 봉투가 덮는다(1.6~2.1) → 우표 쿵(2.4)
      const flip = ease(seg(u, 0.2, 0.8));
      deskCard.rotation.set(0, 0, Math.PI * flip);
      deskCard.position.y = 1.505 + Math.sin(flip * Math.PI) * 0.2;
      const cover = ease(seg(u, 1.6, 2.1));
      envelope.visible = cover > 0;
      envelope.position.set(0.9 * (1 - cover), 1.512, 0.62);
      (envFront.material as THREE.MeshBasicMaterial).map = u > 2.4 ? envStampTex : envTex;
      envelope.scale.setScalar(u > 2.4 && u < 2.55 ? 1.03 : 1);
    },
  });
  // K. 눈 오는 저녁: 우체통까지 걸어와 봉투를 넣고 손을 흔든다
  add(5.6, {
    set: street,
    enter() {
      jiwooStreet.play('Walk', { fade: 0 });
      handEnvelope.visible = true;
    },
    cam: (u, l) => ({ p: lerpV(v(1.2, 2.2, 7.2), v(0.2, 2.0, 5.6), ease(u / l)), q: v(-0.4, 1.8, 0), fov: 38 }),
    tick: (u) => {
      snowStreet.update(u + 20);
      // 걸어오기(0~2.2초): +x에서 우체통 옆까지
      const walk = seg(u, 0, 2.2);
      jiwooStreet.root.position.set(4.6 - 4.6 * walk, 0, 0.25 * (1 - walk));
      if (u < 2.2) jiwooStreet.root.rotation.y = -Math.PI / 2;
      else jiwooStreet.root.rotation.y = -Math.PI / 2 * (1 - ease(seg(u, 2.2, 2.6)));
      if (u >= 2.2 && u < 2.25) jiwooStreet.play('Idle', { fade: 0.25 });
      if (u >= 2.6 && u < 2.65) jiwooStreet.play('Point', { fade: 0.35, once: true });
      if (u >= 4.2 && u < 4.25) jiwooStreet.play('Wave', { fade: 0.35 });
      // 봉투: 오른손에 → 투입구로 쏙(3.4초)
      const hand = jiwooStreet.at('HandR', tmp).sub(street.position);
      const slot = v(-1.25 + 0.6, 2.38, 0);
      const into = ease(seg(u, 3.3, 3.7));
      handEnvelope.position.copy(hand).lerp(slot, into);
      handEnvelope.rotation.set(0, Math.PI / 2, 0.2 * (1 - into));
      handEnvelope.scale.set(1, 1 - into * 0.9, 1);
      handEnvelope.visible = u < 3.75;
    },
  });
  // L. 광장(불시착 뒤): 꼬마 요정이 카드를 들여다보고, 뒤집어 지도를 보고, 골목 쪽을 바라본다
  add(6.4, {
    set: plaza,
    enter() {
      elf.act?.(null, { fade: 0 });
    },
    // 요정은 골목 쪽(-z)을 보고 섰다. 사진기는 어깨 너머로 카드를 보다가(앞면 → 뒤집어 지도) 올라가며 골목을 보여 준다
    cam: (u) => {
      const a = ease(seg(u, 0, 2.6));
      const b = ease(seg(u, 3.4, 6.0));
      const p = lerpV(lerpV(v(0.95, 2.75, 1.0), v(0.8, 2.7, 0.75), a), v(0.4, 3.4, 3.2), b);
      const q = lerpV(v(-0.05, 0.85, -0.5), v(0, 2.3, -10), b);
      return { p, q, fov: 36 };
    },
    tick: (u) => {
      snowPlaza.update(u + 40);
      const up = ease(seg(u, 3.4, 4.4)); // 고개를 들어 골목을 본다
      elf.root.rotation.y = Math.PI;
      elf.animate(u, false, { carry: 'light', act: 0, tired: false, span: 0.5 });
      elf.look?.(0.5 * (1 - up));
      // 카드: 요정 가슴 앞에 비스듬히(앞면 유나 그림이 요정 쪽) → 뒤집어 지도가 요정 쪽 → 고개를 들며 조금 내린다
      // 뒤집기: 가로로 좁아졌다가 넓어지며 앞면 → 뒷면(지도)
      const flip = seg(u, 1.6, 2.3);
      elfFront.visible = flip < 0.5;
      elfBack.visible = flip >= 0.5;
      elfCard.position.set(0.22, 1.08 - 0.15 * up, -0.42);
      elfCard.rotation.set(-0.95 + 0.35 * up, 0, 0);
      elfCard.scale.set(Math.max(0.02, Math.abs(Math.cos(flip * Math.PI))), 1, 1);
    },
  });

  /** 책상에서 그리는 손(앉은 지우): 두 팔을 책상 위로, 오른손은 작게 움직인다 */
  function deskPose(u: number): void {
    for (const s of ['L', 'R'] as const) {
      jiwooRoom.turn(`UpperArm${s}`, AX.x, DESK.up);
      jiwooRoom.turn(`Forearm${s}`, AX.x, DESK.fore);
      jiwooRoom.turn(`UpperArm${s}`, AX.z, (s === 'L' ? -1 : 1) * DESK.in);
    }
    jiwooRoom.turn('UpperArmR', AX.y, Math.sin(u * 7) * 0.06);
    jiwooRoom.turn('ForearmR', AX.z, Math.sin(u * 9 + 1) * 0.08);
    jiwooRoom.turn('Spine', AX.x, 0.12);
    jiwooRoom.turn('Head', AX.x, 0.3);
  }
  function setCard(p: number): void {
    if (Math.abs(p - cardDrawn) < 0.01) return;
    cardDrawn = p;
    const g = (cardDraw.image as HTMLCanvasElement).getContext('2d')!;
    drawCardFront(g, 700, 500, p);
    cardDraw.needsUpdate = true;
  }
  onWhaleArt(() => {
    for (const t of [spreadNow]) {
      const c = t.image as HTMLCanvasElement;
      drawSpread(c.getContext('2d')!, c.width, c.height, 0.78, false, 0);
      t.needsUpdate = true;
    }
  });

  const total = (shots[shots.length - 1]! as Shot & { len: number }).at + (shots[shots.length - 1]! as Shot & { len: number }).len;
  let t = 0;
  let cur = -1;
  const sets = [classroom, insert, room, street, plaza];
  const actors = [yuna, jiwoo, jiwooRoom, jiwooStreet];
  function reset(): void {
    t = 0;
    cur = -1;
    for (const a of actors) a.reset();
  }
  // 프레임 받기: 그린 직후 픽셀을 바로 읽는다(캔버스 toDataURL은 소프트웨어 렌더에서 몇 프레임 늦은 그림을 줄 때가 있었다)
  const grabCanvas = document.createElement('canvas');
  grabCanvas.width = WIDTH;
  grabCanvas.height = HEIGHT;
  const grabCtx = grabCanvas.getContext('2d')!;
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  const image = grabCtx.createImageData(WIDTH, HEIGHT);
  function grab(): string {
    const gl = renderer.getContext();
    gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const row = WIDTH * 4;
    for (let y = 0; y < HEIGHT; y++) image.data.set(pixels.subarray((HEIGHT - 1 - y) * row, (HEIGHT - y) * row), y * row);
    if (fadeNow > 0) {
      const k = 1 - fadeNow;
      const d = image.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = d[i]! * k;
        d[i + 1] = d[i + 1]! * k;
        d[i + 2] = d[i + 2]! * k;
      }
    }
    grabCtx.putImageData(image, 0, 0);
    return grabCanvas.toDataURL('image/jpeg', 0.93);
  }
  function step(capture = false, draw = true): string | null {
    const dt = 1 / FPS;
    let i = shots.length - 1;
    while (i > 0 && shots[i]!.at > t) i--;
    const shot = shots[i]! as Shot & { len: number };
    if (i !== cur) {
      cur = i;
      shot.enter?.();
    }
    for (const s of sets) s.visible = s === shot.set;
    const u = t - shot.at;
    for (const a of actors) if (a.root.parent?.visible) a.update(dt);
    shot.tick?.(u, dt);
    const c = shot.cam(u, shot.len);
    // 사진기 자리는 장면(무대) 기준 좌표
    camera.position.copy(c.p).add(shot.set.position);
    camera.lookAt(c.q.clone().add(shot.set.position));
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
    // 넘기기: 컷 경계마다 짧게 어두워지고(지우 방으로 갈 때·끝은 길게)
    const edge = (at: number, w: number) => 1 - Math.min(1, Math.abs(t - at) / w);
    const night = shots[7]!.at;
    let fade = Math.max(edge(night, 0.6), seg(t, total - 1.0, total - 0.1), 1 - seg(t, 0, 0.6));
    for (const s of shots) if (s.at > 0 && s.at !== night) fade = Math.max(fade, edge(s.at, 0.12) * 0.6);
    fadeNow = fade;
    veil.style.opacity = String(fade);
    if (draw) {
      // 매 프레임 깨끗이 지우고 그린다(소프트웨어 렌더에서 지움이 빠져 앞 프레임이 남던 문제)
      renderer.setRenderTarget(null);
      renderer.state.buffers.color.setMask(true);
      renderer.state.buffers.depth.setMask(true);
      renderer.state.buffers.depth.setTest(true);
      renderer.setClearColor(shot.set === plaza || shot.set === street ? 0x1c2747 : 0x000000, 1);
      renderer.clear(true, true, true);
      outline.render(scene, camera);
    }
    t += dt;
    return capture ? grab() : null;
  }
  reset();
  const api: Intro1 = { duration: total, reset, step, time: () => t };
  (window as unknown as Record<string, unknown>).__cinemaDbg = () => ({ t, fade: fadeNow, cur, camY: camera.position.y, yuna: ['Hips', 'Spine', 'Head', 'HandR', 'Sketchbook'].map((n) => yuna.at(n).toArray().map((x) => +x.toFixed(2))), autoClear: renderer.autoClear, rt: renderer.getRenderTarget() ? 'rt' : null, vp: renderer.getViewport(new THREE.Vector4()).toArray(), sc: renderer.getScissorTest(), xr: renderer.xr.isPresenting, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, progs: renderer.info.programs?.length, near: camera.near, far: camera.far, sets: sets.map((x) => x.visible), clsPos: classroom.position.toArray(), camPos: camera.position.toArray().map((x) => +x.toFixed(2)) });
  (window as unknown as Record<string, unknown>).__cinema = api;
  // 미리 보기: 주소에 &t=초면 그 시각까지 돌려 멈추고, &drive면 밖(렌더 스크립트)에서 진행, 아니면 실시간으로 재생
  const q = new URLSearchParams(location.search);
  const still = q.get('t');
  if (still !== null) {
    const target = Number(still);
    while (t < target - 1 / FPS) step(false, false);
    step();
    (window as unknown as Record<string, unknown>).__cinemaReady = true;
  } else if (!q.has('drive')) {
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      acc += (now - last) / 1000;
      last = now;
      while (acc >= 1 / FPS) {
        acc -= 1 / FPS;
        step();
        if (t >= total) reset();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } else (window as unknown as Record<string, unknown>).__cinemaReady = true;
  return api;
}
