// 1장 인트로 2D 손그림 애니메이션 시안(?cinema=intro2d): 3D 에셋 없이 캔버스에 그림책 화풍으로 그린다.
// 같은 렌더 스크립트(scripts/render-cinema.mjs intro2d)로 프레임을 받아 영상으로 만든다.
import { drawWhale } from '../ui/storybook';

const W = 1280;
const H = 720;
const FPS = 30;

// ── 색 ──
const C = {
  line: '#4a2e22',
  skin: '#f7d3b5',
  skinShade: '#eab394',
  blush: 'rgba(240,130,110,0.45)',
  hairY: '#6e4128',
  hairYHi: '#9a6640',
  bow: '#c0452c',
  clip: '#e8a33a',
  sweater: '#dba63f',
  sweaterShade: '#c08a2a',
  cream: '#f6e8c8',
  jeans: '#3e4b6a',
  jeansShade: '#323d58',
  cuff: '#9aa0a8',
  boot: '#a35a30',
  bootDark: '#6e3a1e',
  hairJ: '#7a4628',
  hairJHi: '#a8673e',
  coat: '#2f7a78',
  coatShade: '#25625f',
  toggle: '#e9d7b0',
  pants: '#d9c6a3',
};

// 흔들리는 손그림 선: 점들을 부드럽게 잇고 아주 살짝 떨림
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function blob(g: CanvasRenderingContext2D, pts: [number, number][], fill: string | CanvasGradient | null, stroke: string | null = C.line, lw = 3.2, closed = true): void {
  g.beginPath();
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    const m0 = mid(pts[n - 1]!, pts[0]!);
    g.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i]!, m = mid(p, pts[(i + 1) % n]!);
      g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    g.closePath();
  } else {
    g.moveTo(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < n - 1; i++) {
      const m = mid(pts[i]!, pts[i + 1]!);
      g.quadraticCurveTo(pts[i]![0], pts[i]![1], m[0], m[1]);
    }
    g.lineTo(pts[n - 1]![0], pts[n - 1]![1]);
  }
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke();
  }
}
/** 모서리가 살짝 둥근 다각형(상자·책·의자처럼 각진 것) */
function poly(g: CanvasRenderingContext2D, pts: [number, number][], fill: string | CanvasGradient | null, stroke: string | null = C.line, lw = 3.2, round = 6): void {
  g.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n]!, b = pts[i]!, c = pts[(i + 1) % n]!;
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const k1 = Math.min(round, d1 / 2) / d1, k2 = Math.min(round, d2 / 2) / d2;
    const p1: [number, number] = [b[0] + (a[0] - b[0]) * k1, b[1] + (a[1] - b[1]) * k1];
    const p2: [number, number] = [b[0] + (c[0] - b[0]) * k2, b[1] + (c[1] - b[1]) * k2];
    if (i === 0) g.moveTo(p1[0], p1[1]);
    else g.lineTo(p1[0], p1[1]);
    g.quadraticCurveTo(b[0], b[1], p2[0], p2[1]);
  }
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.stroke();
  }
}
const ell = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | null, stroke: string | null = C.line, lw = 3, rot = 0) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
};
const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ── 얼굴(공통) ──
interface Face {
  blink: number; // 0 뜸 ~ 1 감음
  look: [number, number]; // 눈동자 방향(-1~1)
  mood: number; // 1 웃음 ~ -1 시무룩
  freckles?: boolean;
}
function eyes(g: CanvasRenderingContext2D, f: Face, gap: number, y: number, r: number): void {
  for (const s of [-1, 1]) {
    const x = s * gap;
    const open = (1 - f.blink) * (1 - 0.22 * Math.max(0, -f.mood));
    if (open < 0.15) {
      g.strokeStyle = C.line;
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(x, y - 2, r * 0.9, 0.2 * Math.PI, 0.8 * Math.PI);
      g.stroke();
      continue;
    }
    g.save();
    g.beginPath();
    g.ellipse(x, y, r * 0.86, r * open, 0, 0, Math.PI * 2);
    g.clip();
    ell(g, x, y, r * 0.86, r, '#fffaf2', null);
    const ix = x + f.look[0] * r * 0.22, iy = y + f.look[1] * r * 0.25 + r * 0.08;
    const grd = g.createRadialGradient(ix, iy + r * 0.2, r * 0.1, ix, iy, r * 0.72);
    grd.addColorStop(0, '#b0743c');
    grd.addColorStop(1, '#5a301a');
    ell(g, ix, iy, r * 0.68, r * 0.76, null, null);
    g.fillStyle = grd;
    g.fill();
    ell(g, ix, iy + r * 0.05, r * 0.34, r * 0.4, '#2a1710', null);
    ell(g, ix - r * 0.25, iy - r * 0.3, r * 0.2, r * 0.22, '#ffffff', null);
    ell(g, ix + r * 0.22, iy + r * 0.28, r * 0.09, r * 0.09, '#ffffff', null);
    g.restore();
    // 윗눈꺼풀·속눈썹
    g.strokeStyle = C.line;
    g.lineWidth = 4.5;
    g.beginPath();
    g.ellipse(x, y, r * 0.9, r * open * 1.02, 0, Math.PI * 1.08, Math.PI * 1.92);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + s * r * 0.85, y - r * 0.35 * open);
    g.lineTo(x + s * r * 1.08, y - r * 0.55 * open);
    g.stroke();
  }
}
function faceFeatures(g: CanvasRenderingContext2D, f: Face, r: number): void {
  // 볼터치·주근깨
  ell(g, -r * 0.52, r * 0.22, r * 0.2, r * 0.12, C.blush, null);
  ell(g, r * 0.52, r * 0.22, r * 0.2, r * 0.12, C.blush, null);
  if (f.freckles !== false) {
    g.fillStyle = 'rgba(170,100,70,0.7)';
    for (const s of [-1, 1]) for (const [dx, dy] of [[0.45, 0.1], [0.55, 0.14], [0.5, 0.2], [0.6, 0.06]]) {
      g.beginPath();
      g.arc(s * r * dx!, r * dy!, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  eyes(g, f, r * 0.36, -r * 0.05, r * 0.24);
  // 눈썹: 시무룩하면 안쪽이 올라간다
  g.strokeStyle = '#6a3e24';
  g.lineWidth = 4.5;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const sad = Math.max(0, -f.mood);
    g.beginPath();
    g.moveTo(s * r * 0.2, -r * 0.42 - sad * r * 0.08);
    g.quadraticCurveTo(s * r * 0.36, -r * 0.5 + sad * r * 0.1, s * r * 0.52, -r * 0.4 + sad * r * 0.06);
    g.stroke();
  }
  // 코
  g.strokeStyle = C.skinShade;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, r * 0.18, r * 0.05, 0.1 * Math.PI, 0.9 * Math.PI);
  g.stroke();
  // 입: mood에 따라 웃음 ↔ 시무룩
  g.strokeStyle = '#8a3a2a';
  g.lineWidth = 3.5;
  g.beginPath();
  const w = r * (0.16 + 0.04 * Math.abs(f.mood));
  const y = r * 0.36;
  g.moveTo(-w, y - f.mood * r * 0.02);
  g.quadraticCurveTo(0, y + f.mood * r * 0.12, w, y - f.mood * r * 0.02);
  g.stroke();
}

// ── 유나(앉아서 무릎 위 스케치북에 그린다) ──
interface YunaPose {
  t: number;
  face: Face;
  headTilt: number; // 라디안
  headDrop: number; // 고개 숙임(픽셀)
  draw: number; // 그리는 손 움직임 크기(0~1)
  broke: boolean;
}
function yuna(g: CanvasRenderingContext2D, p: YunaPose): void {
  const breathe = Math.sin(p.t * 2.2) * 2;
  // 다리(남색 청바지·회색 접단·갈색 부츠)
  for (const s of [-1, 1]) {
    blob(g, [[s * 18, -10], [s * 62, -12], [s * 70, 60], [s * 66, 120], [s * 30, 122], [s * 26, 60]], C.jeans);
    poly(g, [[s * 26, 112], [s * 70, 110], [s * 72, 132], [s * 24, 134]], C.cuff, C.line, 3, 5);
    blob(g, [[s * 22, 132], [s * 72, 130], [s * 80, 172], [s * 92, 186], [s * 14, 188], [s * 16, 150]], C.boot);
    g.strokeStyle = C.cream;
    g.lineWidth = 2.5;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(s * 34, 142 + k * 11);
      g.lineTo(s * 58, 140 + k * 11);
      g.stroke();
    }
    poly(g, [[s * 12, 184], [s * 94, 182], [s * 94, 194], [s * 12, 196]], C.bootDark, C.line, 2.5, 4);
  }
  // 몸통(겨자색 스웨터)
  const sw = g.createLinearGradient(-90, -200, 90, 0);
  sw.addColorStop(0, C.sweater);
  sw.addColorStop(1, C.sweaterShade);
  blob(g, [[-86, -150 + breathe], [-96, -60], [-92, 6], [92, 6], [96, -60], [86, -150 + breathe], [40, -178 + breathe], [-40, -178 + breathe]], sw);
  // 꽈배기 무늬(세로 결)
  g.strokeStyle = 'rgba(150,100,20,0.35)';
  g.lineWidth = 2.5;
  for (let x = -70; x <= 70; x += 20) {
    g.beginPath();
    for (let y = -150; y < 0; y += 10) g.lineTo(x + Math.sin(y * 0.2) * 3, y);
    g.stroke();
  }
  // 고무뜨개 아랫단
  poly(g, [[-92, -12], [92, -12], [94, 10], [-94, 10]], C.sweaterShade, C.line, 3, 6);
  // 마름모 띠
  g.fillStyle = C.cream;
  for (let x = -66; x <= 66; x += 22) {
    g.beginPath();
    g.moveTo(x, -150 + breathe);
    g.lineTo(x + 7, -141 + breathe);
    g.lineTo(x, -132 + breathe);
    g.lineTo(x - 7, -141 + breathe);
    g.fill();
  }
  // 가슴 주머니 + 색연필
  ['#c8402e', '#3f8a46', '#7a4a2a'].forEach((c, i) => poly(g, [[-62 + i * 11, -114], [-55 + i * 11, -114], [-55 + i * 11, -88], [-62 + i * 11, -88]], c, C.line, 2, 2));
  poly(g, [[-72, -98], [-34, -98], [-36, -62], [-70, -62]], C.sweaterShade, C.line, 3, 6);
  // 동그란 깃
  for (const s of [-1, 1]) blob(g, [[0, -176 + breathe], [s * 44, -184 + breathe], [s * 50, -160 + breathe], [s * 18, -150 + breathe]], C.cream, C.line, 3);
  // 무릎 위 스케치북(유나 쪽으로 기울여 든다)
  g.save();
  g.translate(0, -18);
  poly(g, [[-118, -8], [118, -8], [128, 52], [-128, 52]], '#b5402e', C.line, 3, 4);
  poly(g, [[-112, -14], [0, -8], [112, -14], [120, 44], [0, 48], [-120, 44]], '#fffaf0', C.line, 3, 3);
  g.strokeStyle = 'rgba(120,90,60,0.4)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -6);
  g.lineTo(0, 50);
  g.stroke();
  g.save();
  g.transform(1, 0.02, 0, 0.55, 0, 0);
  drawWhale(g, 56, 30, 0.55, 0.78, '#2f6fd0', false, 3);
  g.restore();
  g.restore();
  // 팔: 왼팔은 스케치북 모서리를 잡고, 오른팔은 그린다(그릴 때 손이 작게 움직인다)
  const hx = -40 + Math.sin(p.t * 9) * 10 * p.draw, hy = -24 + Math.cos(p.t * 7) * 5 * p.draw;
  blob(g, [[-84, -146], [-104, -90], [-80, -40], [hx - 6, hy - 14], [hx + 6, hy + 4], [-62, -30], [-74, -96]], C.sweater);
  ell(g, hx, hy, 15, 13, C.skin);
  // 몽당 파란 색연필
  g.save();
  g.translate(hx + 4, hy - 4);
  g.rotate(0.5);
  poly(g, [[-5, -26], [5, -26], [5, 0], [-5, 0]], '#2f6fd0', C.line, 2.5, 2);
  poly(g, [[-5, 0], [5, 0], [0, p.broke ? 6 : 12]], '#e8c79a', C.line, 2, 1);
  g.restore();
  blob(g, [[84, -146], [104, -90], [110, -30], [96, -24], [84, -80], [74, -110]], C.sweater);
  ell(g, 104, -26, 15, 13, C.skin);
  // 머리
  g.save();
  g.translate(0, -186 + p.headDrop + breathe);
  g.rotate(p.headTilt);
  // 양 갈래(머리 뒤)
  for (const s of [-1, 1]) {
    blob(g, [[s * 92, -78], [s * 140, -40], [s * 146, 6], [s * 120, 30], [s * 96, 0], [s * 88, -40]], C.hairY);
    g.strokeStyle = C.hairYHi;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s * 112, -40);
    g.quadraticCurveTo(s * 132, -10, s * 118, 18);
    g.stroke();
    // 붉은 리본
    blob(g, [[s * 98, -86], [s * 74, -110], [s * 70, -72]], C.bow, C.line, 3);
    blob(g, [[s * 98, -86], [s * 126, -112], [s * 130, -70]], C.bow, C.line, 3);
    ell(g, s * 98, -88, 10, 10, '#a8381f', C.line, 3);
  }
  // 얼굴
  ell(g, 0, -96, 100, 92, C.skin);
  ell(g, -96, -90, 14, 20, C.skin);
  ell(g, 96, -90, 14, 20, C.skin);
  // 머리카락(정수리 + 옆으로 쓸어 넘긴 앞머리)
  const hg = g.createLinearGradient(0, -200, 0, -100);
  hg.addColorStop(0, C.hairYHi);
  hg.addColorStop(1, C.hairY);
  blob(g, [[-104, -96], [-108, -150], [-60, -196], [10, -204], [74, -190], [108, -146], [104, -96], [90, -128], [40, -150], [-20, -132], [-66, -120], [-92, -104]], hg);
  g.strokeStyle = C.hairYHi;
  g.lineWidth = 3;
  for (const [a, b] of [[-60, -180], [-10, -190], [40, -184]] as const) {
    g.beginPath();
    g.moveTo(a, b);
    g.quadraticCurveTo(a + 26, b + 20, a + 50, b + 40);
    g.stroke();
  }
  // 머리핀(왼쪽 = 화면 오른쪽)
  for (let i = 0; i < 2; i++) blob(g, [[48, -152 + i * 14], [84, -160 + i * 14], [86, -152 + i * 14], [50, -144 + i * 14]], C.clip, C.line, 2.5);
  g.translate(0, -84);
  faceFeatures(g, p.face, 92);
  g.restore();
}

// ── 지우(옆에 앉아 창밖을 보다가 유나를 본다) ──
function jiwoo(g: CanvasRenderingContext2D, t: number, face: Face, turn: number): void {
  const breathe = Math.sin(t * 2.0 + 1) * 2;
  for (const s of [-1, 1]) {
    blob(g, [[s * 18, -10], [s * 62, -12], [s * 66, 120], [s * 26, 122]], C.pants);
    blob(g, [[s * 20, 116], [s * 70, 114], [s * 82, 170], [s * 92, 186], [s * 14, 188], [s * 16, 150]], C.boot);
  }
  const cg = g.createLinearGradient(-90, -200, 90, 20);
  cg.addColorStop(0, C.coat);
  cg.addColorStop(1, C.coatShade);
  blob(g, [[-90, -150 + breathe], [-104, -40], [-100, 30], [100, 30], [104, -40], [90, -150 + breathe], [40, -180 + breathe], [-40, -180 + breathe]], cg);
  g.strokeStyle = C.line;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(0, -170);
  g.lineTo(0, 28);
  g.stroke();
  for (let i = 0; i < 3; i++) {
    poly(g, [[-24, -130 + i * 44], [24, -130 + i * 44], [24, -122 + i * 44], [-24, -122 + i * 44]], C.toggle, C.line, 2, 4);
    ell(g, 0, -126 + i * 44, 7, 5, '#c08a4a', C.line, 2);
  }
  for (const s of [-1, 1]) {
    blob(g, [[s * 90, -146], [s * 110, -80], [s * 108, -10], [s * 88, -8], [s * 80, -80]], C.coat);
    ell(g, s * 98, -6, 14, 12, C.skin);
  }
  blob(g, [[-48, -184 + breathe], [48, -184 + breathe], [36, -160 + breathe], [-36, -160 + breathe]], '#f1e6d0', C.line, 3); // 목폴라
  g.save();
  g.translate(-turn * 10, -192 + breathe);
  ell(g, 0, -96, 98, 92, C.skin);
  // 단발(턱선까지)
  const hg = g.createLinearGradient(0, -200, 0, -30);
  hg.addColorStop(0, C.hairJHi);
  hg.addColorStop(1, C.hairJ);
  blob(g, [[-112, -40], [-118, -130], [-70, -196], [10, -206], [80, -192], [118, -130], [112, -40], [92, -30], [96, -110], [50, -150], [-10, -136], [-60, -150], [-96, -110], [-92, -30]], hg);
  g.translate(-turn * 14, -84);
  faceFeatures(g, { ...face, look: [face.look[0] - turn * 0.8, face.look[1]] }, 90);
  g.restore();
}

// ── 배경: 교실 창가(오후, 눈) ──
function classroom(g: CanvasRenderingContext2D, t: number): void {
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#f6e2c0');
  wall.addColorStop(1, '#e9cfa6');
  g.fillStyle = wall;
  g.fillRect(-400, -300, W + 800, H + 600);
  // 창
  const wx = 170, wy = 60, ww = 940, wh = 330;
  const sky = g.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#bcd8f0');
  sky.addColorStop(1, '#eef5fb');
  g.fillStyle = sky;
  g.fillRect(wx, wy, ww, wh);
  g.fillStyle = '#9fb6cc';
  for (let i = 0; i < 9; i++) {
    const x = wx + 40 + i * 110, h = 70 + ((i * 37) % 50);
    g.beginPath();
    g.moveTo(x - 46, wy + wh - 60);
    g.lineTo(x, wy + wh - 60 - h);
    g.lineTo(x + 46, wy + wh - 60);
    g.fill();
  }
  g.fillStyle = '#ffffff';
  g.fillRect(wx, wy + wh - 64, ww, 64);
  // 눈송이
  seed = 7;
  g.fillStyle = 'rgba(255,255,255,0.95)';
  for (let i = 0; i < 70; i++) {
    const x0 = wx + rnd() * ww, sp = 20 + rnd() * 30, r = 2 + rnd() * 3;
    const y = wy + ((rnd() * wh + t * sp) % wh);
    g.beginPath();
    g.arc(x0 + Math.sin(t + i) * 8, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#fffaf2';
  g.lineWidth = 16;
  g.strokeRect(wx, wy, ww, wh);
  g.lineWidth = 10;
  for (const x of [wx + ww / 3, wx + (2 * ww) / 3]) {
    g.beginPath();
    g.moveTo(x, wy);
    g.lineTo(x, wy + wh);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(wx, wy + wh / 2);
  g.lineTo(wx + ww, wy + wh / 2);
  g.stroke();
  // 색종이 고리 사슬
  ['#d23a3a', '#2f9a4a', '#f2c230', '#2f6fd0'].forEach((c, k) => {
    for (let i = k; i < 30; i += 4) {
      const u = i / 29;
      ell(g, wx + u * ww, wy + 14 + Math.sin(u * Math.PI) * 40, 10, 7, null, c, 4, (i % 2) * 1.2);
    }
  });
  // 햇살
  const sun = g.createLinearGradient(wx, wy, wx + 400, H);
  sun.addColorStop(0, 'rgba(255,240,200,0.35)');
  sun.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = sun;
  g.beginPath();
  g.moveTo(wx + 200, wy);
  g.lineTo(wx + 600, wy);
  g.lineTo(wx + 820, H);
  g.lineTo(wx + 280, H);
  g.fill();
  // 허리 판·바닥·긴 의자
  g.fillStyle = '#c99a68';
  g.fillRect(-400, 420, W + 800, 90);
  g.fillStyle = '#b98455';
  g.fillRect(-400, 510, W + 800, 400);
  g.strokeStyle = 'rgba(120,80,40,0.35)';
  g.lineWidth = 2;
  for (let y = 530; y < H + 200; y += 34) {
    g.beginPath();
    g.moveTo(-400, y);
    g.lineTo(W + 400, y);
    g.stroke();
  }
  for (const x of [240, 640, 1040]) poly(g, [[x - 12, 570], [x + 12, 570], [x + 12, 700], [x - 12, 700]], '#8f5f38', C.line, 3, 3);
  poly(g, [[190, 544], [1090, 544], [1094, 578], [186, 578]], '#a8744a', C.line, 3.2, 6);
  g.strokeStyle = 'rgba(255,230,190,0.5)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(200, 552);
  g.lineTo(1080, 552);
  g.stroke();
}

/** 종이 결(그림책 느낌): 한 번 만들어 두고 매 프레임 살짝 덮는다 */
function paperGrain(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  seed = 99;
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 200 + rnd() * 55;
    img.data[i] = v;
    img.data[i + 1] = v * 0.97;
    img.data[i + 2] = v * 0.9;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** 손 클로즈업: 스케치북 위 고래(꼬리 없음) + 몽당연필이 꼬리를 그리려다 똑 */
function handCloseup(g: CanvasRenderingContext2D, u: number): void {
  g.fillStyle = '#c99a68';
  g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, H / 2 + 30);
  g.rotate(-0.05);
  poly(g, [[-570, -296], [570, -296], [590, 316], [-590, 316]], '#b5402e', C.line, 5, 14);
  poly(g, [[-548, -312], [0, -292], [548, -312], [566, 292], [0, 304], [-566, 292]], '#fffaf0', C.line, 5, 8);
  // 종이 결: 쪽마다 옅은 그림자
  const shade = g.createLinearGradient(-60, 0, 60, 0);
  shade.addColorStop(0, 'rgba(120,90,60,0)');
  shade.addColorStop(0.5, 'rgba(120,90,60,0.18)');
  shade.addColorStop(1, 'rgba(120,90,60,0)');
  g.fillStyle = shade;
  g.fillRect(-60, -292, 120, 596);
  g.strokeStyle = 'rgba(120,90,60,0.35)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, -290);
  g.lineTo(0, 300);
  g.stroke();
  drawWhale(g, 220, 30, 2.6, 0.78, '#2f6fd0', false, 7);
  // 그리던 손 + 몽당연필: 꼬리 자리로 다가가 → 2.3초에 똑
  const broke = u > 2.3;
  const approach = ease(seg(u, 0, 2.2));
  const wig = broke ? 0 : Math.sin(u * 14) * 8;
  const px = lerp(260, 420, approach) + wig, py = lerp(60, -10, approach) + Math.cos(u * 11) * 5 * (broke ? 0 : 1);
  const jolt = broke ? Math.max(0, 1 - (u - 2.3) * 5) * 12 : 0;
  g.save();
  g.translate(px + jolt, py - jolt);
  g.rotate(0.55);
  // 몽당연필(손가락 사이로 짧게 나온다)
  poly(g, [[-14, -70], [14, -70], [14, 0], [-14, 0]], '#2f6fd0', C.line, 4, 3);
  poly(g, [[-14, 0], [14, 0], [0, broke ? 14 : 34]], '#e8c79a', C.line, 3, 2);
  if (!broke) poly(g, [[-5, 22], [5, 22], [0, 34]], '#1f4fb0', null, 0, 1);
  // 손: 소매(꽈배기 니트) → 손등 → 연필을 감싼 손가락 셋 + 엄지
  poly(g, [[-120, -330], [70, -350], [86, -190], [-110, -170]], C.sweater, C.line, 4, 20);
  g.strokeStyle = 'rgba(150,100,20,0.4)';
  g.lineWidth = 4;
  for (let x = -90; x < 70; x += 26) {
    g.beginPath();
    g.moveTo(x, -330);
    g.quadraticCurveTo(x + 8, -260, x + 4, -185);
    g.stroke();
  }
  poly(g, [[-110, -196], [82, -214], [86, -178], [-106, -160]], C.sweaterShade, C.line, 4, 8);
  blob(g, [[-86, -168], [60, -184], [80, -120], [58, -70], [-10, -50], [-70, -80], [-96, -130]], C.skin, C.line, 4);
  blob(g, [[30, -96], [64, -110], [76, -80], [52, -60], [26, -70]], C.skin, C.line, 3.5); // 엄지
  for (const [x, y] of [[-46, -64], [-22, -52], [2, -46]] as const) ell(g, x, y, 20, 15, C.skin, C.line, 3.5, 0.3);
  ell(g, -40, -120, 26, 10, 'rgba(234,179,148,0.6)', null, 0, -0.1); // 손등 그늘
  g.restore();
  if (broke) {
    const k = u - 2.3;
    // 똑! 별 터짐 + 튀는 연필심
    if (k < 0.35) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 7;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r0 = 30 + k * 160, r1 = 60 + k * 220;
        g.beginPath();
        g.moveTo(px + 30 + Math.cos(a) * r0, py + 40 + Math.sin(a) * r0);
        g.lineTo(px + 30 + Math.cos(a) * r1, py + 40 + Math.sin(a) * r1);
        g.stroke();
      }
    }
    const tx = px + 40 + k * 380, ty = py + 40 - 420 * k + 900 * k * k;
    g.save();
    g.translate(tx, Math.min(ty, 260));
    g.rotate(k * 14);
    blob(g, [[-6, -10], [6, -10], [0, 12]], '#1f4fb0', C.line, 3);
    g.restore();
  }
  g.restore();
}

export interface Intro2d {
  duration: number;
  reset(): void;
  step(capture?: boolean): string | null;
  time(): number;
}

export function startIntro2d(): Intro2d {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.style.cssText = 'width:100vw;height:56.25vw;max-height:100vh;max-width:177.78vh;display:block;margin:auto';
  document.body.style.cssText = 'margin:0;background:#000;display:grid;place-items:center;height:100vh';
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d')!;
  const grain = paperGrain();
  const shots = [4.5, 3.6, 4.0];
  const total = shots.reduce((a, b) => a + b, 0);
  let t = 0;
  const blinkAt = (tt: number, phase: number) => {
    const k = (tt + phase) % 3.1;
    return k < 0.12 ? Math.sin((k / 0.12) * Math.PI) : 0;
  };
  function draw(): void {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    if (t < shots[0]!) {
      // ① 교실 창가: 둘이 나란히. 천천히 다가간다
      const u = t;
      const z = lerp(1.0, 1.12, ease(u / shots[0]!));
      g.translate(W / 2, H / 2);
      g.scale(z, z);
      g.translate(-W / 2, -H / 2 + 10 * (z - 1) * 10);
      classroom(g, t);
      g.save();
      g.translate(500, 548);
      g.scale(0.82, 0.82);
      yuna(g, { t, face: { blink: blinkAt(t, 0), look: [0.1, 0.8], mood: 0.8 }, headTilt: 0.06, headDrop: 10, draw: 1, broke: false });
      g.restore();
      g.save();
      g.translate(800, 548);
      g.scale(0.86, 0.86);
      jiwoo(g, t, { blink: blinkAt(t, 1.3), look: [0.6, -0.4], mood: 0.6, freckles: true }, ease(seg(u, 2.8, 3.6)) * 0.6 - 0.3);
      g.restore();
    } else if (t < shots[0]! + shots[1]!) {
      // ② 손 가까이: 꼬리 직전에 연필심이 똑
      handCloseup(g, t - shots[0]!);
    } else {
      // ③ 유나 얼굴: 웃음이 사라지고 고개가 숙여진다
      const u = t - shots[0]! - shots[1]!;
      const sad = ease(seg(u, 0.6, 2.2));
      classroom(g, t);
      g.save();
      g.translate(W / 2 + 40, H / 2 + 520);
      g.scale(2.3, 2.3);
      yuna(g, { t, face: { blink: blinkAt(t, 0.4) || (u > 2.6 && u < 2.75 ? 1 : 0), look: [0.15, 0.9], mood: lerp(0.6, -0.9, sad) }, headTilt: 0.04 + 0.08 * sad, headDrop: 6 + 14 * sad, draw: 0, broke: true });
      g.restore();
    }
    // 종이 결 + 가장자리 어둡게
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.18;
    g.drawImage(grain, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(60,30,10,0)');
    vg.addColorStop(1, 'rgba(60,30,10,0.28)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    // 컷 넘김: 잠깐 어둡게
    let fade = Math.max(1 - seg(t, 0, 0.5), seg(t, total - 0.6, total));
    for (const at of [shots[0]!, shots[0]! + shots[1]!]) fade = Math.max(fade, 0.6 * (1 - Math.min(1, Math.abs(t - at) / 0.12)));
    if (fade > 0) {
      g.fillStyle = `rgba(0,0,0,${fade})`;
      g.fillRect(0, 0, W, H);
    }
  }
  const api: Intro2d = {
    duration: total,
    reset() {
      t = 0;
    },
    step(capture = false) {
      draw();
      t += 1 / FPS;
      return capture ? canvas.toDataURL('image/jpeg', 0.93) : null;
    },
    time: () => t,
  };
  (window as unknown as Record<string, unknown>).__cinema = api;
  const q = new URLSearchParams(location.search);
  const still = q.get('t');
  if (still !== null) {
    t = Number(still);
    draw();
    (window as unknown as Record<string, unknown>).__cinemaReady = true;
  } else if (q.has('drive')) (window as unknown as Record<string, unknown>).__cinemaReady = true;
  else {
    let last = performance.now();
    const loop = (now: number) => {
      t += (now - last) / 1000;
      last = now;
      if (t >= total) t = 0;
      draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  return api;
}
