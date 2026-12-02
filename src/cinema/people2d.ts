// 2D 손그림 인물(유나·지우): 사용자가 준 참조 그림(유나 설정화, 지우 미리보기)을 따라 그린다.
// 그림책 화풍: 굵은 바깥선 + 가는 안쪽선, 옷은 두 단 명암(셀), 머리는 결과 윤기 띠.
export type Ctx = CanvasRenderingContext2D;
type P = [number, number];

export const INK = '#4a2c20';
export const PAL = {
  skin: '#f8d6bc',
  skinShade: '#efb999',
  skinDeep: '#e2a07f',
  blush: 'rgba(240,128,108,0.42)',
  freckle: 'rgba(176,98,66,0.75)',
  // 유나
  hairY: '#6b3e24',
  hairYMid: '#83502f',
  hairYHi: '#b07a4c',
  bow: '#c2452b',
  bowShade: '#962f1c',
  clip: '#e9a23a',
  knit: '#dca23a',
  knitShade: '#bd8423',
  knitDeep: '#9c6a17',
  cream: '#f7ead0',
  creamShade: '#e3d0ad',
  jeans: '#3f4c6c',
  jeansShade: '#2f3a56',
  cuff: '#a3a8b0',
  boot: '#a85c31',
  bootShade: '#83431f',
  sole: '#5b3420',
  // 지우
  hairJ: '#7b4529',
  hairJMid: '#96582f',
  hairJHi: '#c08250',
  coat: '#2f7d7b',
  coatShade: '#225f5d',
  coatDeep: '#1a4b49',
  toggle: '#c8925a',
  rope: '#efe2c6',
  pants: '#dccaa6',
  pantsShade: '#c3ae88',
};

// ── 선·도형 ──
export function path(g: Ctx, pts: P[], closed = true): void {
  g.beginPath();
  const n = pts.length;
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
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
}
export function shape(g: Ctx, pts: P[], fill: string | CanvasGradient | null, lw = 4, stroke: string | null = INK): void {
  path(g, pts);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke && lw > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.stroke();
  }
}
export function line(g: Ctx, pts: P[], color = INK, lw = 2.5): void {
  path(g, pts, false);
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
}
/** 셀 명암: 도형 안에서 한쪽(dir)을 그늘색으로 또렷하게 나눈다 */
export function cel(g: Ctx, pts: P[], base: string, shade: string, dir: [number, number] = [1, 0.4], at = 0.58, lw = 4): void {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const r = Math.max(x1 - x0, y1 - y0) / 2;
  const gr = g.createLinearGradient(cx - dir[0] * r, cy - dir[1] * r, cx + dir[0] * r, cy + dir[1] * r);
  gr.addColorStop(0, base);
  gr.addColorStop(at, base);
  gr.addColorStop(Math.min(1, at + 0.01), shade);
  gr.addColorStop(1, shade);
  shape(g, pts, gr, lw);
}
export function oval(g: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient | null, lw = 3, rot = 0, stroke: string | null = INK): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke && lw > 0) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}
const mirror = (pts: P[]): P[] => pts.map(([x, y]) => [-x, y]);

// ── 얼굴 ──
export interface Face {
  blink: number; // 0 뜸 ~ 1 감음
  look: [number, number];
  mood: number; // 1 웃음 ~ -1 시무룩
  turn?: number; // 고개를 옆으로(-1~1): 얼굴 속 이목구비만 옮긴다
}
/** 얼굴 바탕(둥근 볼 + 부드러운 턱) */
const FACE: P[] = [[-96, -30], [-94, 30], [-74, 84], [-34, 110], [0, 114], [34, 110], [74, 84], [94, 30], [96, -30], [76, -92], [0, -112], [-76, -92]];

function eye(g: Ctx, x: number, y: number, r: number, f: Face, side: number): void {
  const sad = Math.max(0, -f.mood);
  const open = (1 - f.blink) * (1 - 0.25 * sad);
  if (open < 0.14) {
    line(g, [[x - r * 0.9, y + 2], [x, y + r * 0.35], [x + r * 0.9, y + 2]], INK, 4);
    return;
  }
  g.save();
  g.beginPath();
  g.ellipse(x, y, r * 0.88, r * 1.05 * open, 0, 0, Math.PI * 2);
  g.clip();
  oval(g, x, y, r * 0.88, r * 1.1, '#fffdf8', 0);
  // 위쪽 눈꺼풀 그늘
  oval(g, x, y - r * 0.9 * open, r, r * 0.45, 'rgba(200,140,110,0.35)', 0);
  const ix = x + f.look[0] * r * 0.24, iy = y + f.look[1] * r * 0.22 + r * 0.1;
  const gr = g.createLinearGradient(ix, iy - r * 0.8, ix, iy + r * 0.8);
  gr.addColorStop(0, '#4a2412');
  gr.addColorStop(0.55, '#7a4220');
  gr.addColorStop(1, '#c28a4c');
  oval(g, ix, iy, r * 0.7, r * 0.82, gr, 2.5, 0, '#3a1c0e');
  oval(g, ix, iy + r * 0.04, r * 0.36, r * 0.42, '#24120a', 0);
  oval(g, ix - r * 0.26, iy - r * 0.32, r * 0.24, r * 0.26, '#ffffff', 0);
  oval(g, ix + r * 0.26, iy + r * 0.3, r * 0.1, r * 0.1, 'rgba(255,255,255,0.9)', 0);
  g.restore();
  // 윗선(굵게) + 바깥 속눈썹 두 가닥 + 아랫선(옅게)
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.lineWidth = 5.5;
  g.beginPath();
  g.ellipse(x, y, r * 0.92, r * 1.06 * open, 0, Math.PI * 1.06, Math.PI * 1.94);
  g.stroke();
  g.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    g.moveTo(x + side * r * (0.8 - k * 0.12), y - r * (0.55 + k * 0.2) * open);
    g.lineTo(x + side * r * (1.05 - k * 0.1), y - r * (0.8 + k * 0.25) * open);
    g.stroke();
  }
  g.strokeStyle = 'rgba(120,70,50,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(x, y, r * 0.8, r * 1.0 * open, 0, Math.PI * 0.25, Math.PI * 0.75);
  g.stroke();
}

export function face(g: Ctx, f: Face, browColor: string): void {
  const tx = (f.turn ?? 0) * 18;
  // 바탕 + 볼 그늘
  const fg = g.createRadialGradient(-10, -10, 30, 0, 10, 130);
  fg.addColorStop(0, PAL.skin);
  fg.addColorStop(0.75, PAL.skin);
  fg.addColorStop(1, PAL.skinShade);
  shape(g, FACE, fg, 4.5);
  oval(g, -52 + tx, 40, 26, 15, PAL.blush, 0);
  oval(g, 52 + tx, 40, 26, 15, PAL.blush, 0);
  // 주근깨(코등·볼)
  g.fillStyle = PAL.freckle;
  for (const [x, y] of [[-48, 28], [-38, 34], [-56, 38], [-44, 42], [48, 28], [38, 34], [56, 38], [44, 42], [-14, 30], [14, 30]] as const) {
    g.beginPath();
    g.arc(x + tx, y, 2.1, 0, Math.PI * 2);
    g.fill();
  }
  eye(g, -38 + tx, 4, 25, f, -1);
  eye(g, 38 + tx, 4, 25, f, 1);
  // 눈썹(가늘고 부드럽게, 시무룩하면 안쪽이 들린다)
  const sad = Math.max(0, -f.mood);
  for (const s of [-1, 1]) line(g, [[s * 20 + tx, -32 - sad * 8], [s * 38 + tx, -40 + sad * 2], [s * 56 + tx, -36 + sad * 6]], browColor, 4);
  // 코(작은 그늘)
  line(g, [[-4 + tx, 40], [0 + tx, 44], [5 + tx, 41]], PAL.skinDeep, 3);
  // 입
  const w = 15 + 3 * Math.abs(f.mood);
  const y = 64;
  if (f.mood > 0.3) {
    // 웃는 입: 아랫입술 쪽이 살짝 열린 곡선
    path(g, [[-w + tx, y - 2], [tx, y + 12 * f.mood], [w + tx, y - 2]], false);
    g.strokeStyle = '#7d3424';
    g.lineWidth = 3.5;
    g.stroke();
  } else line(g, [[-w + tx, y + 4 * -f.mood], [tx, y - 8 * -f.mood + 3], [w + tx, y + 4 * -f.mood]], '#7d3424', 3.5);
}

// ── 유나 머리 ──
export function yunaHead(g: Ctx, f: Face, t: number): void {
  const sway = Math.sin(t * 2.1) * 0.04;
  // 뒷머리(뒤로 묶어 귀 뒤로 넘어간다: 얼굴 옆으로는 거의 안 보인다)
  shape(g, [[-104, -10], [-114, -74], [-90, -132], [-30, -158], [30, -158], [90, -132], [114, -74], [104, -10], [80, 10], [-80, 10]], PAL.hairY, 4.5);
  // 낮은 양 갈래: 귀 뒤 턱 높이에서 묶여 바깥 아래로 도톰하게(끝이 살짝 말린다)
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 100, 46);
    g.rotate(s * (0.5 + sway));
    const tail: P[] = [[-18, -6], [20, -8], [38, 18], [40, 50], [28, 76], [8, 86], [-10, 78], [-24, 50], [-28, 18]];
    cel(g, tail, PAL.hairYMid, PAL.hairY, [s, 0.4], 0.5, 4.5);
    line(g, [[-2, 6], [10, 40], [6, 72]], PAL.hairYHi, 3);
    line(g, [[-14, 18], [-12, 50], [-2, 74]], PAL.hairY, 2.5);
    line(g, [[16, 10], [26, 40], [20, 66]], PAL.hairY, 2.5);
    // 리본: 고리 둘 + 매듭 + 꼬리 둘
    g.translate(0, -6);
    for (const d of [-1, 1]) {
      cel(g, [[0, 0], [d * 32, -22], [d * 40, 2], [d * 30, 18]], PAL.bow, PAL.bowShade, [0, 1], 0.55, 3.5);
      line(g, [[d * 8, 0], [d * 24, -6]], PAL.bowShade, 2.5);
    }
    shape(g, [[-8, 6], [-16, 32], [-6, 28]], PAL.bow, 3);
    shape(g, [[8, 6], [18, 30], [8, 28]], PAL.bow, 3);
    oval(g, 0, 2, 10, 11, PAL.bowShade, 3.5);
    g.restore();
  }
  // 귀
  for (const s of [-1, 1]) {
    oval(g, s * 96, 4, 16, 22, PAL.skin, 4);
    line(g, [[s * 94, -6], [s * 100, 4], [s * 94, 14]], PAL.skinDeep, 2.5);
  }
  face(g, f, '#8a5634');
  // 앞머리: 유나 오른쪽(화면 왼쪽) 가르마에서 이마를 가로질러 쓸어 넘김
  const fringe: P[] = [[-104, -20], [-108, -78], [-70, -130], [-10, -150], [56, -144], [100, -110], [110, -60], [104, -16], [90, -58], [70, -86], [40, -96], [8, -82], [-24, -66], [-52, -46], [-80, -26]];
  const hg = g.createLinearGradient(0, -150, 0, -20);
  hg.addColorStop(0, PAL.hairYMid);
  hg.addColorStop(1, PAL.hairY);
  shape(g, fringe, hg, 4.5);
  // 결·윤기
  for (const pts of [[[-70, -120], [-46, -96], [-30, -66]], [[-30, -140], [0, -112], [12, -84]], [[20, -142], [52, -114], [72, -84]], [[66, -128], [90, -96], [98, -64]]] as P[][]) line(g, pts, PAL.hairY, 2.5);
  path(g, [[-62, -118], [-20, -136], [30, -134], [70, -116]], false);
  g.strokeStyle = 'rgba(214,160,110,0.75)';
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.stroke();
  // 머리핀 둘(유나 왼쪽 관자놀이 = 화면 오른쪽)
  for (let i = 0; i < 2; i++) {
    g.save();
    g.translate(64, -104 + i * 18);
    g.rotate(-0.45);
    shape(g, [[-22, -5], [22, -5], [22, 5], [-22, 5]], PAL.clip, 3);
    line(g, [[-16, 0], [16, 0]], '#c27f1f', 2);
    g.restore();
  }
}

// ── 지우 머리(바깥으로 살짝 뻗친 단발) ──
export function jiwooHead(g: Ctx, f: Face, t: number): void {
  const sway = Math.sin(t * 1.8 + 1) * 2;
  const back: P[] = [[-124, 60], [-130, -40], [-104, -128], [-36, -164], [36, -164], [104, -128], [130, -40], [124, 60], [138, 86 + sway], [104, 92], [-104, 92], [-138, 86 + sway]];
  cel(g, back, PAL.hairJMid, PAL.hairJ, [1, 0.6], 0.55, 4.5);
  for (const s of [-1, 1]) line(g, [[s * 108, -40], [s * 118, 20], [s * 128, 76]], PAL.hairJ, 2.5);
  for (const s of [-1, 1]) oval(g, s * 96, 6, 15, 20, PAL.skin, 4);
  face(g, f, '#8d5532');
  // 앞머리: 이마를 덮고 한쪽으로 갈라진 결
  const bang: P[] = [[-112, -6], [-116, -80], [-74, -138], [0, -156], [74, -138], [116, -80], [112, -6], [96, -40], [80, -70], [56, -62], [30, -80], [6, -56], [-22, -72], [-50, -56], [-78, -70], [-96, -40]];
  const hg = g.createLinearGradient(0, -156, 0, -40);
  hg.addColorStop(0, PAL.hairJMid);
  hg.addColorStop(1, PAL.hairJ);
  shape(g, bang, hg, 4.5);
  for (const pts of [[[-60, -126], [-58, -92], [-50, -60]], [[-10, -146], [-2, -110], [6, -60]], [[40, -140], [46, -104], [56, -64]], [[86, -112], [92, -84], [96, -44]]] as P[][]) line(g, pts, PAL.hairJ, 2.5);
  path(g, [[-80, -112], [-30, -138], [30, -138], [80, -112]], false);
  g.strokeStyle = 'rgba(222,168,118,0.7)';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.stroke();
}

// ── 몸(앉은 자세, 정면 3/4) ──
export interface Arms {
  /** 오른손(화면 왼쪽) 위치(몸 기준) */
  r: P;
  /** 왼손(화면 오른쪽) */
  l: P;
}
function arm(g: Ctx, sh: P, hand: P, base: string, shade: string, cuff: string, side: number, lw = 4): void {
  const el: P = [(sh[0] + hand[0]) / 2 + side * 26, (sh[1] + hand[1]) / 2 + 6];
  const w = 24;
  const pts: P[] = [[sh[0] - w, sh[1]], [el[0] - w, el[1]], [hand[0] - w * 0.8, hand[1] - 8], [hand[0] + w * 0.8, hand[1] - 8], [el[0] + w, el[1]], [sh[0] + w, sh[1]]];
  cel(g, pts, base, shade, [side, 0.2], 0.55, lw);
  // 소맷부리(고무뜨개)
  shape(g, [[hand[0] - 20, hand[1] - 22], [hand[0] + 20, hand[1] - 22], [hand[0] + 19, hand[1] - 6], [hand[0] - 19, hand[1] - 6]], cuff, 3);
  for (let k = -12; k <= 12; k += 6) line(g, [[hand[0] + k, hand[1] - 20], [hand[0] + k, hand[1] - 8]], 'rgba(0,0,0,0.18)', 2);
}
export function hand(g: Ctx, x: number, y: number, s = 1, rot = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  shape(g, [[-15, -6], [14, -8], [18, 8], [10, 18], [-10, 18], [-18, 8]], PAL.skin, 3.5);
  line(g, [[-6, 6], [-6, 14]], PAL.skinDeep, 2);
  line(g, [[2, 6], [2, 15]], PAL.skinDeep, 2);
  shape(g, [[12, -4], [24, 0], [22, 10], [14, 8]], PAL.skin, 3);
  g.restore();
}

/** 유나 앉은 몸(무릎 위 스케치북). drawArm: 그리는 손 위치 */
export function yunaBody(g: Ctx, t: number, arms: Arms, book: (g: Ctx) => void): void {
  const br = Math.sin(t * 2.2) * 2;
  // 다리: 남색 청바지(무릎 → 발), 회색 접단, 갈색 끈 부츠
  for (const s of [-1, 1]) {
    cel(g, [[s * 14, -14], [s * 66, -16], [s * 70, 40], [s * 66, 118], [s * 22, 120], [s * 20, 40]], PAL.jeans, PAL.jeansShade, [s, 0.2], 0.62);
    line(g, [[s * 44, 0], [s * 46, 100]], 'rgba(0,0,0,0.15)', 2);
    cel(g, [[s * 18, 110], [s * 70, 108], [s * 72, 134], [s * 18, 136]], PAL.cuff, '#868b94', [0, 1], 0.6, 3.5);
    cel(g, [[s * 16, 134], [s * 72, 132], [s * 80, 170], [s * 96, 184], [s * 96, 194], [s * 10, 196], [s * 12, 160]], PAL.boot, PAL.bootShade, [s, 0.5], 0.62);
    for (let k = 0; k < 3; k++) line(g, [[s * 30, 146 + k * 10], [s * 56, 144 + k * 10]], PAL.cream, 3);
    shape(g, [[s * 8, 190], [s * 98, 188], [s * 98, 200], [s * 8, 202]], PAL.sole, 3);
  }
  // 몸통: 겨자색 꽈배기 니트
  const torso: P[] = [[-88, -152 + br], [-100, -70], [-96, 4], [96, 4], [100, -70], [88, -152 + br], [42, -180 + br], [-42, -180 + br]];
  cel(g, torso, PAL.knit, PAL.knitShade, [1, 0.25], 0.66, 4.5);
  for (let x = -64; x <= 64; x += 26) {
    // 꽈배기 결: 꼬인 두 줄
    path(g, Array.from({ length: 14 }, (_, i): P => [x + Math.sin(i * 1.1) * 4, -128 + i * 9]), false);
    g.strokeStyle = 'rgba(140,90,20,0.38)';
    g.lineWidth = 2.5;
    g.stroke();
  }
  // 마름모 띠 + 점
  for (let x = -66; x <= 66; x += 22) {
    shape(g, [[x, -158 + br], [x + 8, -148 + br], [x, -138 + br], [x - 8, -148 + br]], PAL.cream, 0);
    oval(g, x + 11, -148 + br, 2, 2, PAL.cream, 0);
  }
  // 고무뜨개 아랫단
  cel(g, [[-96, -16], [96, -16], [98, 10], [-98, 10]], PAL.knitShade, PAL.knitDeep, [1, 0], 0.7, 4);
  for (let x = -90; x <= 90; x += 9) line(g, [[x, -12], [x, 7]], 'rgba(0,0,0,0.16)', 2);
  // 가슴 주머니(유나 오른쪽) + 색연필 셋
  ['#c8402e', '#3f8a46', '#7a4a2a'].forEach((c, i) => {
    shape(g, [[-64 + i * 11, -118], [-56 + i * 11, -118], [-56 + i * 11, -92], [-64 + i * 11, -92]], c, 2.5);
    shape(g, [[-64 + i * 11, -118], [-56 + i * 11, -118], [-60 + i * 11, -126]], '#f0d2a0', 2);
  });
  cel(g, [[-74, -100], [-34, -100], [-36, -62], [-72, -62]], PAL.knitShade, PAL.knitDeep, [1, 0.3], 0.7, 3.5);
  line(g, [[-72, -94], [-36, -94]], 'rgba(0,0,0,0.2)', 2);
  // 동그란 깃(크림)
  for (const s of [-1, 1]) cel(g, s < 0 ? [[0, -178 + br], [-46, -186 + br], [-54, -162 + br], [-22, -148 + br], [-4, -160 + br]] : mirror([[0, -178 + br], [-46, -186 + br], [-54, -162 + br], [-22, -148 + br], [-4, -160 + br]]), PAL.cream, PAL.creamShade, [0, 1], 0.7, 3.5);
  book(g);
  arm(g, [-84, -150 + br], arms.r, PAL.knit, PAL.knitShade, PAL.knitShade, -1);
  arm(g, [84, -150 + br], arms.l, PAL.knit, PAL.knitShade, PAL.knitShade, 1);
}

/** 지우 앉은 몸: 청록 더플코트(세운 깃·나무 토글과 끈·덮개 주머니), 크림 목폴라, 베이지 바지 */
export function jiwooBody(g: Ctx, t: number, arms: Arms): void {
  const br = Math.sin(t * 2.0 + 1) * 2;
  for (const s of [-1, 1]) {
    cel(g, [[s * 16, -10], [s * 64, -12], [s * 68, 118], [s * 22, 120]], PAL.pants, PAL.pantsShade, [s, 0.2], 0.62);
    cel(g, [[s * 18, 110], [s * 70, 108], [s * 72, 128], [s * 18, 130]], PAL.pants, PAL.pantsShade, [0, 1], 0.5, 3.5);
    cel(g, [[s * 16, 128], [s * 72, 126], [s * 80, 166], [s * 96, 182], [s * 96, 192], [s * 10, 194], [s * 12, 156]], PAL.boot, PAL.bootShade, [s, 0.5], 0.62);
    shape(g, [[s * 8, 188], [s * 98, 186], [s * 98, 198], [s * 8, 200]], PAL.sole, 3);
  }
  const coat: P[] = [[-92, -150 + br], [-108, -40], [-104, 34], [104, 34], [108, -40], [92, -150 + br], [46, -184 + br], [-46, -184 + br]];
  cel(g, coat, PAL.coat, PAL.coatShade, [1, 0.25], 0.64, 4.5);
  line(g, [[0, -168], [0, 32]], PAL.coatDeep, 3);
  // 덮개 주머니 둘
  for (const s of [-1, 1]) {
    cel(g, [[s * 30, -30], [s * 86, -32], [s * 86, 22], [s * 30, 22]], PAL.coat, PAL.coatShade, [s, 0.3], 0.6, 3.5);
    shape(g, [[s * 28, -36], [s * 88, -38], [s * 88, -24], [s * 28, -22]], PAL.coatShade, 3);
  }
  // 나무 토글 셋(가로) + 크림 끈 고리
  for (let i = 0; i < 3; i++) {
    const y = -128 + i * 42;
    for (const s of [-1, 1]) line(g, [[s * 6, y], [s * 22, y - 6], [s * 34, y]], PAL.rope, 3.5);
    g.save();
    g.translate(0, y);
    shape(g, [[-22, -6], [22, -6], [24, 0], [22, 6], [-22, 6], [-24, 0]], PAL.toggle, 3);
    line(g, [[-16, -1], [16, -1]], 'rgba(255,240,210,0.6)', 2);
    g.restore();
  }
  // 크림 목폴라 + 세운 깃(양쪽으로 벌어진다)
  cel(g, [[-36, -194 + br], [36, -194 + br], [34, -168 + br], [-34, -168 + br]], PAL.cream, PAL.creamShade, [0, 1], 0.6, 3.5);
  for (let x = -30; x <= 30; x += 8) line(g, [[x, -190 + br], [x, -172 + br]], 'rgba(0,0,0,0.14)', 2);
  for (const s of [-1, 1]) cel(g, [[s * 34, -196 + br], [s * 62, -210 + br], [s * 74, -170 + br], [s * 40, -150 + br]], PAL.coat, PAL.coatDeep, [s, 0], 0.55, 4);
  arm(g, [-88, -148 + br], arms.r, PAL.coat, PAL.coatShade, PAL.cream, -1);
  arm(g, [88, -148 + br], arms.l, PAL.coat, PAL.coatShade, PAL.cream, 1);
}
