// 할머니네 집(직접 만든 모형): 앞으로 박공이 선 한 층 반 오두막.
//  돌 기단 · 붉은 벽돌 벽(줄눈) · 박공은 크림색 회벽에 짙은 나무 뼈대(반목조) · 비늘 기와 가파른 지붕에 두툼한 눈과 고드름 ·
//  벽돌 굴뚝(연기) · 아치 현관문(화환·놋손잡이·부채꼴 유리) · 작은 박공 차양과 나무 기둥 · 나무 현관 마루와 계단 ·
//  덧창(하트 구멍)·꽃상자·눈 얹힌 창턱의 노란 불빛 창 · 둥근 다락 창 · 옆 장작 헛간과 장작더미 · 홈통 · 차양 줄전구.
// 원점은 집 바닥 가운데(현관 마루 제외), 앞(+z)이 정원(사진기) 쪽. 크기는 사람 키(할머니 3.7)에 맞춘 게임 단위.
import * as THREE from 'three';
import { roundedBox } from './plazaDressing';
import { glowTexture, rng } from './villageTree';
import { warmPool } from './winterLight';

/** 집 몸채: 폭·깊이·처마 높이·용마루 높이, 현관 마루 깊이 */
export const GRANDMA_HOUSE_SIZE = { w: 15, d: 11, eave: 6.8, ridge: 14.2, porch: 2.6 } as const;

const PLINTH = 0.7;

// ─── 그림(캔버스) 재질 ───────────────────────────────────────────────

const texCache = new Map<string, THREE.Texture>();
function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const hit = texCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (!g) return null;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

const hsl = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`;

/** 벽돌(엇갈려 쌓기, 줄눈, 벽돌마다 조금씩 다른 붉은 갈색). 그림 한 장 = 가로 1.6 × 세로 1.2(게임 단위) */
function brickTex(): THREE.Texture | null {
  return canvasTex('brick', 256, 192, (g, w, h) => {
    const r = rng(11);
    g.fillStyle = '#cfc4b4';
    g.fillRect(0, 0, w, h);
    const rows = 8, cols = 4, bh = h / rows, bw = w / cols;
    for (let y = 0; y < rows; y++) {
      for (let x = -1; x < cols + 1; x++) {
        const ox = (y % 2) * bw * 0.5;
        const l = 30 + r() * 12, hue = 8 + r() * 10, sat = 42 + r() * 18;
        g.fillStyle = hsl(hue, sat, l);
        g.fillRect(x * bw + ox + 3, y * bh + 3, bw - 6, bh - 6);
        // 벽돌 겉면 얼룩
        for (let k = 0; k < 5; k++) {
          g.fillStyle = `rgba(${r() < 0.5 ? '40,20,15' : '230,170,140'},${0.05 + r() * 0.08})`;
          g.fillRect(x * bw + ox + 3 + r() * (bw - 14), y * bh + 4 + r() * (bh - 12), 4 + r() * 10, 2 + r() * 4);
        }
        // 위 가장자리 밝게(입체감)
        g.fillStyle = 'rgba(255,220,200,0.12)';
        g.fillRect(x * bw + ox + 3, y * bh + 3, bw - 6, 2);
      }
    }
  });
}

/** 기단 돌(크기가 다른 둥근 돌, 짙은 줄눈) */
function stoneTex(): THREE.Texture | null {
  return canvasTex('stone', 256, 128, (g, w, h) => {
    const r = rng(21);
    g.fillStyle = '#4c4a4c';
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rh = 26 + r() * 20;
      let x = -r() * 30;
      while (x < w) {
        const rw = 34 + r() * 40;
        const l = 52 + r() * 16;
        g.fillStyle = hsl(30 + r() * 20, 6 + r() * 6, l);
        g.beginPath();
        g.roundRect(x + 2, y + 2, rw - 4, rh - 4, 8);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.1)';
        g.fillRect(x + 6, y + 4, rw - 14, 3);
        x += rw;
      }
      y += rh;
    }
  });
}

/** 비늘 기와(아래가 둥근 기와가 엇갈려 겹친다). 그림 한 장 = 1.6 × 1.6 */
function shingleTex(): THREE.Texture | null {
  return canvasTex('shingle', 256, 256, (g, w, h) => {
    const r = rng(31);
    g.fillStyle = '#3a1d18';
    g.fillRect(0, 0, w, h);
    const rows = 8, cols = 6, sh = h / rows, sw = w / cols;
    for (let y = 0; y < rows; y++) {
      for (let x = -1; x <= cols; x++) {
        const ox = (y % 2) * sw * 0.5;
        const cx = x * sw + ox + sw / 2, top = y * sh - 2;
        const l = 26 + r() * 9;
        const gr = g.createLinearGradient(0, top, 0, top + sh * 1.3);
        gr.addColorStop(0, hsl(10 + r() * 6, 40 + r() * 10, l - 8));
        gr.addColorStop(1, hsl(10 + r() * 6, 42 + r() * 10, l + 4));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(cx - sw / 2 + 1, top);
        g.lineTo(cx - sw / 2 + 1, top + sh * 0.75);
        g.quadraticCurveTo(cx - sw / 2 + 1, top + sh * 1.3, cx, top + sh * 1.3);
        g.quadraticCurveTo(cx + sw / 2 - 1, top + sh * 1.3, cx + sw / 2 - 1, top + sh * 0.75);
        g.lineTo(cx + sw / 2 - 1, top);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(20,8,6,0.55)';
        g.lineWidth = 2;
        g.stroke();
      }
    }
  });
}

/** 회벽(크림색, 붓자국 얼룩) */
function plasterTex(): THREE.Texture | null {
  return canvasTex('plaster', 128, 128, (g, w, h) => {
    const r = rng(41);
    g.fillStyle = '#efe3cc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(160,130,90,${0.03 + r() * 0.05})` : `rgba(255,255,245,${0.05 + r() * 0.06})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 3 + r() * 10, 2 + r() * 6, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** 나무 판자(세로 결, 판자 사이 홈) — 색은 재질 색으로 곱한다 */
function plankTex(n = 5): THREE.Texture | null {
  return canvasTex(`plank${n}`, 128, 256, (g, w, h) => {
    const r = rng(51 + n);
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, w, h);
    const pw = w / n;
    for (let i = 0; i < n; i++) {
      const l = 78 + r() * 14;
      g.fillStyle = `rgb(${l * 2.4},${l * 2.4},${l * 2.4})`;
      g.fillRect(i * pw + 1, 0, pw - 2, h);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(60,60,60,${0.06 + r() * 0.08})`;
        g.lineWidth = 1;
        g.beginPath();
        const x = i * pw + 3 + r() * (pw - 6);
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (r() - 0.5) * 6, h * 0.3, x + (r() - 0.5) * 6, h * 0.7, x + (r() - 0.5) * 4, h);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(i * pw, 0, 2, h);
    }
  });
}

/** 불 켜진 창 안쪽: 따뜻한 빛 + 양옆 커튼 + 창 아래 화분 실루엣 */
function windowGlowTex(): THREE.Texture | null {
  return canvasTex('winGlow', 128, 160, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.55, 6, w / 2, h * 0.55, h * 0.75);
    gr.addColorStop(0, '#fff1c4');
    gr.addColorStop(0.5, '#ffc777');
    gr.addColorStop(1, '#d9813f');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // 커튼(주름 있는 붉은 천, 묶인 허리)
    for (const side of [0, 1]) {
      g.save();
      if (side) {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      g.fillStyle = '#b8443c';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w * 0.34, 0);
      g.quadraticCurveTo(w * 0.2, h * 0.45, w * 0.12, h * 0.55);
      g.quadraticCurveTo(w * 0.2, h * 0.75, w * 0.26, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(90,20,20,0.5)';
      g.lineWidth = 2;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.moveTo(w * 0.07 * k, 0);
        g.quadraticCurveTo(w * 0.05 * k, h * 0.5, w * 0.06 * k, h);
        g.stroke();
      }
      g.fillStyle = '#e7c35a';
      g.fillRect(w * 0.06, h * 0.53, w * 0.12, 5);
      g.restore();
    }
    // 창턱 안쪽 화분(어두운 실루엣)
    g.fillStyle = 'rgba(80,40,20,0.75)';
    g.fillRect(w * 0.42, h * 0.86, w * 0.16, h * 0.14);
    g.fillStyle = 'rgba(40,70,30,0.8)';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.83, w * 0.13, h * 0.07, 0, 0, Math.PI * 2);
    g.fill();
  });
}

/** 덧창 판(가로 판자 + 하트 구멍) */
function shutterTex(): THREE.Texture | null {
  return canvasTex('shutter', 64, 160, (g, w, h) => {
    g.fillStyle = '#2f5a45';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, y, w, 2);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, y + 2, w, 2);
    }
    g.strokeStyle = '#21402f';
    g.lineWidth = 5;
    g.strokeRect(2, 2, w - 4, h - 4);
    // 하트
    g.fillStyle = '#1a1410';
    const cx = w / 2, cy = h * 0.28, s = 9;
    g.beginPath();
    g.moveTo(cx, cy + s);
    g.bezierCurveTo(cx - s * 1.6, cy - s * 0.2, cx - s * 0.6, cy - s * 1.3, cx, cy - s * 0.35);
    g.bezierCurveTo(cx + s * 0.6, cy - s * 1.3, cx + s * 1.6, cy - s * 0.2, cx, cy + s);
    g.fill();
  });
}

// ─── 도움 함수 ───────────────────────────────────────────────

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

/** 상자 그물의 UV를 면 크기에 맞춰 늘린다(그림 한 장 = tw × th 게임 단위) */
function boxUV(geo: THREE.BufferGeometry, w: number, h: number, d: number, tw: number, th: number): THREE.BufferGeometry {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const per = uv.count / 6;
  const dims: [number, number][] = [
    [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [a, b] = dims[f]!;
    for (let i = f * per; i < (f + 1) * per; i++) uv.setXY(i, (uv.getX(i) * a) / tw, (uv.getY(i) * b) / th);
  }
  return geo;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** 두 점 사이 각목 */
function beam(a: THREE.Vector3, b: THREE.Vector3, t: number, d: number, mat: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.BoxGeometry(t, len, d), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

/** 고드름 줄: from → to 처마 끝을 따라 길이가 다른 고드름 */
function icicles(from: THREE.Vector3, to: THREE.Vector3, n: number, maxLen: number, seed: number, mat: THREE.Material): THREE.InstancedMesh {
  const r = rng(seed);
  const geo = new THREE.ConeGeometry(0.07, 1, 5);
  geo.rotateX(Math.PI);
  geo.translate(0, -0.5, 0);
  const im = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.lerpVectors(from, to, (i + 0.5 + (r() - 0.5) * 0.6) / n);
    const len = maxLen * (0.25 + r() * r() * 0.9);
    s.set(0.7 + r() * 0.8, len, 0.7 + r() * 0.8);
    im.setMatrixAt(i, m.compose(p, q, s));
  }
  return im;
}

// ─── 부분 ───────────────────────────────────────────────

const glassGlow = () => {
  const t = windowGlowTex();
  return new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: t ? 1.05 : 0, roughness: 0.2, ...(t ? {} : { emissive: '#ffbf6a' }) });
};

/**
 * 창: 흰 창틀 + 십자 창살 + 불빛 유리 + 덧창 둘 + 창턱(눈) + (꽃상자).
 * 원점 = 창 아래 가운데, 벽면(+z가 바깥).
 */
function houseWindow(w: number, h: number, o: { shutters?: boolean; box?: boolean; arch?: boolean } = {}): THREE.Group {
  const g = new THREE.Group();
  const frame = std('#f3ede2', { roughness: 0.6 });
  const snow = std('#f6f9fd', { roughness: 1, emissive: '#151b27' });
  const t = 0.18;
  // 유리(불빛)
  const glass = mesh(new THREE.PlaneGeometry(w, h), glassGlow(), 0, h / 2, 0.02);
  g.add(glass);
  // 창틀(바깥 테두리, 깊이 있게)
  g.add(mesh(new THREE.BoxGeometry(w + t * 2, t, 0.3), frame, 0, h + t / 2, 0.08));
  g.add(mesh(new THREE.BoxGeometry(t, h, 0.3), frame, -w / 2 - t / 2, h / 2, 0.08));
  g.add(mesh(new THREE.BoxGeometry(t, h, 0.3), frame, w / 2 + t / 2, h / 2, 0.08));
  // 창살(십자 + 위쪽 가로 하나 더)
  const bar = 0.07;
  g.add(mesh(new THREE.BoxGeometry(bar, h, 0.08), frame, 0, h / 2, 0.06));
  g.add(mesh(new THREE.BoxGeometry(w, bar, 0.08), frame, 0, h * 0.52, 0.06));
  g.add(mesh(new THREE.BoxGeometry(w, bar, 0.08), frame, 0, h * 0.78, 0.06));
  // 위 쐐기돌(벽돌 아치 느낌의 상인방)
  const lintel = mesh(new THREE.BoxGeometry(w + 0.7, 0.32, 0.22), std('#8e8378', { roughness: 0.95 }), 0, h + t + 0.16, 0.06);
  g.add(lintel);
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.42, 0.26), std('#a49888', { roughness: 0.95 }), 0, h + t + 0.2, 0.08));
  // 창턱 + 눈
  g.add(mesh(new THREE.BoxGeometry(w + 0.7, 0.16, 0.5), frame, 0, -0.08, 0.2));
  g.add(mesh(roundedBox(w + 0.6, 0.14, 0.42), snow, 0, 0.06, 0.22));
  // 덧창(양옆, 조금 열린 채)
  if (o.shutters !== false) {
    const tex = shutterTex();
    const sm = std('#ffffff', { map: tex, roughness: 0.8 });
    if (!tex) sm.color.set('#2f5a45');
    for (const s of [-1, 1]) {
      const sh = mesh(new THREE.BoxGeometry(w * 0.52, h + 0.2, 0.08), sm);
      sh.position.set(s * (w / 2 + t + w * 0.27), h / 2, 0.12);
      sh.rotation.y = s * -0.12;
      g.add(sh);
      // 경첩
      for (const yy of [0.2, h - 0.2]) g.add(mesh(new THREE.BoxGeometry(0.28, 0.06, 0.04), std('#2a2522', { metalness: 0.6, roughness: 0.4 }), s * (w / 2 + t + 0.1), yy, 0.17));
    }
  }
  // 꽃상자(눈 덮인 상록 가지 + 빨간 열매)
  if (o.box) {
    const bx = new THREE.Group();
    bx.position.set(0, -0.5, 0.45);
    bx.add(mesh(new THREE.BoxGeometry(w + 0.2, 0.5, 0.55), std('#7a4a2a', { map: plankTex(3) })));
    const r = rng(Math.round(w * 100));
    const leaf = std('#2c5e3c', { roughness: 0.9 });
    const berry = std('#c4232c', { roughness: 0.4 });
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6 + r() * 0.3, 5), leaf);
      c.position.set(-w / 2 + 0.2 + (i / 8) * w, 0.45, (r() - 0.5) * 0.25);
      c.rotation.z = (r() - 0.5) * 0.7;
      bx.add(c);
      if (i % 2 === 0) bx.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), berry, c.position.x + 0.1, 0.36, 0.22));
    }
    bx.add(mesh(roundedBox(w + 0.1, 0.12, 0.5), snow, 0, 0.3, 0));
    g.add(bx);
  }
  return g;
}

/** 현관문: 아치 문짝(판자) + 부채꼴 유리 + 놋 손잡이·우편 구멍 + 문틀 + 화환 */
function frontDoor(w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const r = w / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-r, 0);
  sh.lineTo(-r, h - r);
  sh.absarc(0, h - r, r, Math.PI, 0, true);
  sh.lineTo(r, 0);
  sh.closePath();
  // 문틀(돌)
  const outer = new THREE.Shape();
  const R = r + 0.35;
  outer.moveTo(-R, 0);
  outer.lineTo(-R, h - r);
  outer.absarc(0, h - r, R, Math.PI, 0, true);
  outer.lineTo(R, 0);
  outer.closePath();
  outer.holes.push(sh);
  const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 16 }), std('#b8ad9c', { roughness: 0.95 }));
  fr.position.z = -0.05;
  g.add(fr);
  // 문짝(판자 무늬, 짙은 빨강)
  const leafGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false, curveSegments: 16 });
  const uv = leafGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + r) / w, uv.getY(i) / h);
  const leaf = new THREE.Mesh(leafGeo, std('#8e2b26', { map: plankTex(5), roughness: 0.7 }));
  leaf.position.z = -0.02;
  g.add(leaf);
  // 부채꼴 유리(불빛)
  const fan = new THREE.Mesh(new THREE.CircleGeometry(r * 0.72, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd28a' }));
  fan.position.set(0, h - r + 0.05, 0.13);
  g.add(fan);
  for (let i = 1; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const s = mesh(new THREE.BoxGeometry(0.05, r * 0.72, 0.04), std('#8e2b26'), Math.cos(a) * r * 0.36, h - r + 0.05 + Math.sin(a) * r * 0.36, 0.15);
    s.rotation.z = a - Math.PI / 2;
    g.add(s);
  }
  // 가로 띠(문짝 보강)
  for (const yy of [0.7, h * 0.45]) g.add(mesh(new THREE.BoxGeometry(w * 0.98, 0.14, 0.05), std('#6e1f1b', { roughness: 0.7 }), 0, yy, 0.14));
  const brass = std('#d4a548', { metalness: 0.85, roughness: 0.3 });
  const knob = mesh(new THREE.SphereGeometry(0.11, 12, 8), brass, r - 0.32, h * 0.42, 0.22);
  g.add(knob);
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.12, 0.04), brass, 0, h * 0.33, 0.15));
  // 화환: 상록 고리 + 빨간 열매 + 리본
  const wreath = new THREE.Group();
  wreath.position.set(0, h * 0.66, 0.2);
  wreath.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.17, 8, 24), std('#245236', { roughness: 0.95 })));
  const rr = rng(77);
  const needle = std('#2f6a43', { roughness: 0.95 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 4), needle);
    c.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.08);
    c.rotation.z = a + (rr() - 0.5) * 0.8;
    wreath.add(c);
  }
  const red = std('#c62a30', { roughness: 0.45 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    wreath.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), red, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.2));
  }
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 12), red);
    loop.position.set(s * 0.18, -0.48, 0.22);
    loop.scale.set(1.2, 0.8, 0.6);
    wreath.add(loop);
    const tail = mesh(new THREE.BoxGeometry(0.1, 0.45, 0.03), red, s * 0.12, -0.75, 0.22);
    tail.rotation.z = s * 0.3;
    wreath.add(tail);
  }
  wreath.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), red, 0, -0.48, 0.25));
  g.add(wreath);
  return g;
}

/** 벽등(검은 쇠 등 + 노란 불) */
function wallLantern(): THREE.Group {
  const g = new THREE.Group();
  const iron = std('#1e1d1f', { metalness: 0.6, roughness: 0.45 });
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), iron, 0, 0, 0.05));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), iron, 0, 0.18, 0.25));
  const cage = new THREE.Group();
  cage.position.set(0, -0.05, 0.45);
  cage.add(mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), new THREE.MeshBasicMaterial({ color: '#ffd089' })));
  cage.add(mesh(new THREE.ConeGeometry(0.3, 0.22, 4), iron, 0, 0.32, 0));
  (cage.children[1] as THREE.Mesh).rotation.y = Math.PI / 4;
  cage.add(mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), iron, 0, -0.22, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) cage.add(mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), iron, x * 0.17, 0, z * 0.17));
  g.add(cage);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffbf70', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.copy(cage.position);
  glow.scale.setScalar(1.6);
  g.add(glow);
  return g;
}

/** 박공 지붕 한쪽 비탈: 기와판 + 그 위 눈판(처마 끝은 기와가 조금 보이고 눈이 둥글게 말려 내려온다) */
function roofSide(len: number, depth: number, pitch: number, side: 1 | -1, shingleMat: THREE.Material, snowMat: THREE.Material): THREE.Group {
  // 원점 = 용마루 가운데, 비탈은 side 쪽(+x/-x)으로 내려간다
  const g = new THREE.Group();
  const th = 0.32;
  const slab = new THREE.Mesh(boxUV(new THREE.BoxGeometry(len, th, depth), len, th, depth, 1.6, 1.6), shingleMat);
  slab.position.set((side * len) / 2, -th / 2, 0);
  const pivot = new THREE.Group();
  pivot.rotation.z = -side * pitch;
  pivot.add(slab);
  // 눈(처마 쪽 0.5는 비워 기와가 보이게, 두께 0.45, 둥근 모서리)
  const sl = len - 0.55;
  const snow = new THREE.Mesh(roundedBox(sl, 0.5, depth + 0.1), snowMat);
  snow.position.set((side * sl) / 2 + side * 0.05, 0.18, 0);
  pivot.add(snow);
  // 처마 끝 눈 말림
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, depth + 0.05, 10), snowMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.set(side * (sl - 0.05), 0.08, 0);
  pivot.add(lip);
  g.add(pivot);
  return g;
}

/** 박공 지붕(용마루 높이 ridgeY, 처마 높이 eaveY, 반폭 half, 깊이 depth, 처마·박공 내밈) */
function gableRoof(half: number, eaveY: number, ridgeY: number, depth: number, over: number, overEnd: number, mats: { shingle: THREE.Material; snow: THREE.Material; trim: THREE.Material }): { group: THREE.Group; edges: [THREE.Vector3, THREE.Vector3][] } {
  const g = new THREE.Group();
  const rise = ridgeY - eaveY;
  const pitch = Math.atan2(rise, half);
  const len = Math.hypot(half, rise) + over;
  const d = depth + overEnd * 2;
  for (const side of [1, -1] as const) {
    const s = roofSide(len, d, pitch, side, mats.shingle, mats.snow);
    s.position.y = ridgeY + 0.3;
    g.add(s);
  }
  // 용마루 눈(둥근 등성이)
  const ridgeSnow = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, d + 0.1, 12), mats.snow);
  ridgeSnow.rotation.x = Math.PI / 2;
  ridgeSnow.position.y = ridgeY + 0.55;
  g.add(ridgeSnow);
  // 박공 널(앞·뒤 지붕 가장자리 장식판)
  for (const z of [d / 2, -d / 2]) {
    for (const side of [1, -1]) {
      const a = new THREE.Vector3(0, ridgeY + 0.25, z);
      const b = new THREE.Vector3(side * (half + over * Math.cos(pitch)), ridgeY + 0.25 - (len) * Math.sin(pitch), z);
      g.add(beam(a, b, 0.55, 0.22, mats.trim));
    }
  }
  // 처마 끝선(고드름 자리): 양쪽 처마
  const eaveDrop = ridgeY + 0.3 - len * Math.sin(pitch) - 0.3;
  const ex = half + over * Math.cos(pitch);
  const edges: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(ex, eaveDrop, -d / 2 + 0.2), new THREE.Vector3(ex, eaveDrop, d / 2 - 0.2)],
    [new THREE.Vector3(-ex, eaveDrop, -d / 2 + 0.2), new THREE.Vector3(-ex, eaveDrop, d / 2 - 0.2)],
  ];
  return { group: g, edges };
}

/** 굴뚝 연기 몇 덩이(위로 갈수록 크고 옅게) */
function chimneySmoke(): { group: THREE.Group; update(dt: number): void } {
  const g = new THREE.Group();
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#c9d2e0', transparent: true, opacity: 0, depthWrite: false }));
    g.add(s);
    puffs.push(s);
  }
  let t = 0;
  const update = (dt: number) => {
    t += dt;
    puffs.forEach((s, i) => {
      const k = ((t * 0.18 + i / puffs.length) % 1 + 1) % 1;
      s.position.set(Math.sin(k * 4 + i) * 0.3 + k * 1.2, k * 5, k * 0.4);
      s.scale.setScalar(1 + k * 3.2);
      (s.material as THREE.SpriteMaterial).opacity = 0.5 * Math.sin(Math.PI * k);
    });
  };
  update(0);
  return { group: g, update };
}

/** 장작 헛간(옆벽에 기댄 외쪽 지붕) + 쌓인 장작 */
function woodShed(len: number, depth: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const wood = std('#6b4428', { map: plankTex(4), roughness: 0.9 });
  const snow = std('#f6f9fd', { roughness: 1, emissive: '#151b27' });
  for (const z of [-len / 2 + 0.2, len / 2 - 0.2]) g.add(mesh(new THREE.BoxGeometry(0.25, h - 0.8, 0.25), wood, depth - 0.2, (h - 0.8) / 2, z));
  const roof = new THREE.Group();
  roof.position.set(0, h, 0);
  roof.rotation.z = -0.32;
  roof.add(mesh(new THREE.BoxGeometry(depth + 0.9, 0.18, len + 0.4), wood, (depth + 0.9) / 2 - 0.2, 0, 0));
  roof.add(mesh(roundedBox(depth + 0.6, 0.4, len + 0.4), snow, (depth + 0.6) / 2 - 0.1, 0.25, 0));
  g.add(roof);
  // 장작(통나무 단면이 보이게 쌓기)
  const r = rng(91);
  const log = new THREE.CylinderGeometry(0.2, 0.2, depth - 0.5, 8);
  log.rotateZ(Math.PI / 2);
  const logs = new THREE.InstancedMesh(log, std('#8a5a34', { roughness: 0.95 }), 80);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  let n = 0;
  for (let row = 0; row < 8; row++) {
    for (let k = 0; k < 10 && n < 80; k++) {
      const z = -len / 2 + 0.6 + k * 0.41 + (row % 2) * 0.2;
      if (z > len / 2 - 0.5) continue;
      logs.setMatrixAt(n, m.compose(new THREE.Vector3((depth - 0.5) / 2 + 0.05, 0.22 + row * 0.36, z), q, new THREE.Vector3(1, 0.9 + r() * 0.2, 0.9 + r() * 0.2)));
      logs.setColorAt(n, c.setHSL(0.07 + r() * 0.03, 0.4, 0.32 + r() * 0.14));
      n++;
    }
  }
  logs.count = n;
  g.add(logs);
  // 통나무 단면(밝은 나이테 원판)을 바깥쪽에
  const ends = new THREE.InstancedMesh(new THREE.CircleGeometry(0.19, 10), std('#d9b07a', { roughness: 0.95 }), n);
  const e = new THREE.Matrix4(), rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  for (let i = 0; i < n; i++) {
    logs.getMatrixAt(i, e);
    const p = new THREE.Vector3().setFromMatrixPosition(e);
    ends.setMatrixAt(i, m.compose(p.setX(depth - 0.2 + 0.01), rq, new THREE.Vector3(1, 1, 1)));
  }
  g.add(ends);
  g.add(mesh(roundedBox(0.6, 0.3, len - 0.6), snow, (depth - 0.5) / 2 + 0.05, 0.22 + 8 * 0.36, 0));
  // 도끼 박힌 그루터기
  const stump = mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 10), std('#7a5030'), depth + 0.9, 0.35, len / 2 - 0.6);
  g.add(stump);
  g.add(mesh(new THREE.CircleGeometry(0.4, 12), std('#d9b07a'), depth + 0.9, 0.71, len / 2 - 0.6));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.x = -Math.PI / 2;
  const axe = new THREE.Group();
  axe.position.set(depth + 0.9, 0.75, len / 2 - 0.6);
  axe.rotation.z = 0.5;
  axe.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), std('#a0723e'), 0, 0.6, 0));
  axe.add(mesh(new THREE.BoxGeometry(0.35, 0.22, 0.06), std('#8d949c', { metalness: 0.7, roughness: 0.35 }), 0.12, 0.05, 0));
  g.add(axe);
  return g;
}

/** 줄전구(점 a → b로 처지는 줄 + 여러 색 작은 전구) */
function fairyLights(a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    pts.push(new THREE.Vector3().lerpVectors(a, b, u).add(new THREE.Vector3(0, -sag * 4 * u * (1 - u), 0)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.025, 4, false), std('#1d2a20')));
  const cols = ['#ffcf6a', '#ff7a6a', '#8fd0ff', '#a8f08a', '#ffcf6a'];
  const geo = new THREE.SphereGeometry(0.08, 6, 5);
  geo.scale(1, 1.4, 1);
  for (let i = 0; i < n; i++) {
    const p = curve.getPoint((i + 0.5) / n);
    g.add(mesh(geo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }), p.x, p.y - 0.1, p.z));
  }
  return g;
}

// ─── 집 ───────────────────────────────────────────────

export function grandmaHouse(): { group: THREE.Group; update(dt: number): void } {
  const S = GRANDMA_HOUSE_SIZE;
  const g = new THREE.Group();
  g.name = 'grandmaHouse';
  const hw = S.w / 2, hd = S.d / 2;

  const bt = brickTex(), st = stoneTex(), sht = shingleTex(), pt = plasterTex();
  const brick = std(bt ? '#ffffff' : '#9a4a38', { map: bt, roughness: 0.92 });
  const stone = std(st ? '#ffffff' : '#7b7672', { map: st, roughness: 0.95 });
  const shingle = std(sht ? '#ffffff' : '#5a2a22', { map: sht, roughness: 0.8 });
  const plaster = std(pt ? '#ffffff' : '#efe3cc', { map: pt, roughness: 0.95 });
  const timber = std('#4a3020', { roughness: 0.85 });
  const trim = std('#f3ede2', { roughness: 0.6 });
  const snow = std('#f6f9fd', { roughness: 1, emissive: '#151b27' });
  const ice = new THREE.MeshStandardMaterial({ color: '#dff0ff', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85, emissive: '#1a2a3a' });

  // 돌 기단 + 기단 위 눈 띠
  g.add(mesh(boxUV(new THREE.BoxGeometry(S.w + 0.5, PLINTH, S.d + 0.5), S.w + 0.5, PLINTH, S.d + 0.5, 2.4, 1.2), stone, 0, PLINTH / 2, 0));
  // 벽돌 몸채
  const wallH = S.eave - PLINTH;
  g.add(mesh(boxUV(new THREE.BoxGeometry(S.w, wallH, S.d), S.w, wallH, S.d, 1.6, 1.2), brick, 0, PLINTH + wallH / 2, 0));
  // 모서리 돌(퀸)
  const quoin = std('#cfc5b3', { roughness: 0.95 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const big = i % 2 === 0;
        const y = PLINTH + 0.35 + i * 0.68;
        if (y > S.eave - 0.3) continue;
        g.add(mesh(new THREE.BoxGeometry(big ? 0.9 : 0.55, 0.6, 0.12), quoin, sx * (hw - (big ? 0.45 : 0.27)), y, sz * (hd + 0.06)));
        g.add(mesh(new THREE.BoxGeometry(0.12, 0.6, big ? 0.55 : 0.9), quoin, sx * (hw + 0.06), y, sz * (hd - (big ? 0.27 : 0.45))));
      }
    }
  }
  // 처마 아래 띠(흰 나무 처마 돌림)
  g.add(mesh(new THREE.BoxGeometry(S.w + 0.3, 0.35, S.d + 0.3), trim, 0, S.eave - 0.15, 0));

  // 앞·뒤 박공(회벽 세모 기둥)
  const tri = new THREE.Shape();
  tri.moveTo(-hw, 0);
  tri.lineTo(hw, 0);
  tri.lineTo(0, S.ridge - S.eave);
  tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: S.d, bevelEnabled: false });
  gable.translate(0, 0, -hd);
  const guv = gable.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) / 3, guv.getY(i) / 3);
  g.add(mesh(gable, plaster, 0, S.eave, 0));

  // 앞 박공의 반목조 뼈대(짙은 나무): 밑 가로대, 가운데 기둥, 비스듬한 버팀, 다락 창 둘레
  const fz = hd + 0.06;
  const gy = S.eave, gh = S.ridge - S.eave;
  const P = (x: number, y: number) => new THREE.Vector3(x, gy + y, fz);
  const halfAt = (y: number) => hw * (1 - y / gh);
  const timbers: [THREE.Vector3, THREE.Vector3][] = [
    [P(-hw + 0.2, 0.2), P(hw - 0.2, 0.2)],
    [P(-halfAt(2.6) + 0.1, 2.6), P(halfAt(2.6) - 0.1, 2.6)],
    [P(-halfAt(4.9) + 0.1, 4.9), P(halfAt(4.9) - 0.1, 4.9)],
    [P(0, 4.9), P(0, gh - 0.5)],
    [P(-2.4, 0.2), P(-2.4, 2.6)],
    [P(2.4, 0.2), P(2.4, 2.6)],
    [P(-5.2, 0.2), P(-3.6, 2.6)],
    [P(5.2, 0.2), P(3.6, 2.6)],
    [P(-halfAt(2.6) + 0.3, 2.6), P(-1.2, 4.9)],
    [P(halfAt(2.6) - 0.3, 2.6), P(1.2, 4.9)],
  ];
  for (const [a, b] of timbers) g.add(beam(a, b, 0.28, 0.14, timber));
  // 앞 박공 창(위층 창 + 둥근 다락 창)
  const upWin = houseWindow(2.8, 1.9, { shutters: true, box: true });
  upWin.position.set(0, gy + 0.55, fz + 0.02);
  g.add(upWin);
  {
    const ocR = 0.7;
    const oc = new THREE.Group();
    oc.position.set(0, gy + 5.95, fz + 0.04);
    oc.add(new THREE.Mesh(new THREE.CircleGeometry(ocR, 24), new THREE.MeshBasicMaterial({ color: '#ffcb7c' })));
    oc.add(mesh(new THREE.TorusGeometry(ocR + 0.08, 0.13, 8, 28), trim, 0, 0, 0.05));
    oc.add(mesh(new THREE.BoxGeometry(ocR * 2, 0.06, 0.05), trim, 0, 0, 0.05));
    oc.add(mesh(new THREE.BoxGeometry(0.06, ocR * 2, 0.05), trim, 0, 0, 0.05));
    g.add(oc);
  }

  // 지붕
  const roof = gableRoof(hw, S.eave, S.ridge, S.d, 1.0, 0.7, { shingle, snow, trim: std('#3d2a1f', { roughness: 0.8 }) });
  g.add(roof.group);
  // 고드름(양쪽 처마 + 앞 박공 끝)
  roof.edges.forEach(([a, b], i) => g.add(icicles(a, b, 34, 1.1, 300 + i, ice)));
  // 홈통 세로관(앞 모서리 둘)
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, S.eave - 0.2, 8), std('#5b5f66', { metalness: 0.6, roughness: 0.4 }), sx * (hw + 0.35), (S.eave - 0.2) / 2, hd + 0.2));
    g.add(mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.35, 8), std('#5b5f66', { metalness: 0.6, roughness: 0.4 }), sx * (hw + 0.35), 0.18, hd + 0.3));
  }

  // 굴뚝(오른쪽 비탈, 용마루보다 높게) + 연기
  const chimney = new THREE.Group();
  chimney.position.set(hw * 0.5, 0, -hd * 0.25);
  const chH = S.ridge + 2.2 - (S.eave + (S.ridge - S.eave) * 0.5) + 2;
  const chBase = S.eave + (S.ridge - S.eave) * 0.5 - 2;
  chimney.add(mesh(boxUV(new THREE.BoxGeometry(1.7, chH, 1.7), 1.7, chH, 1.7, 1.6, 1.2), brick, 0, chBase + chH / 2, 0));
  chimney.add(mesh(new THREE.BoxGeometry(2.0, 0.3, 2.0), std('#8e8378'), 0, chBase + chH + 0.15, 0));
  chimney.add(mesh(roundedBox(1.9, 0.35, 1.9), snow, 0, chBase + chH + 0.42, 0));
  for (const x of [-0.4, 0.4]) chimney.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10), std('#7a4a38'), x, chBase + chH + 0.75, 0));
  const smoke = chimneySmoke();
  smoke.group.position.set(0.4, chBase + chH + 1.2, 0);
  chimney.add(smoke.group);
  g.add(chimney);

  // 앞벽(1층): 가운데 현관문, 양옆 큰 창
  const DOOR_W = 2.5, DOOR_H = 4.9;
  const door = frontDoor(DOOR_W, DOOR_H);
  door.position.set(0, PLINTH + 0.25, hd + 0.02);
  g.add(door);
  for (const sx of [-1, 1]) {
    const w = houseWindow(2.6, 2.9, { shutters: true, box: true });
    w.position.set(sx * 4.6, PLINTH + 1.9, hd + 0.02);
    g.add(w);
    const lamp = wallLantern();
    lamp.position.set(sx * 1.85, PLINTH + 3.5, hd + 0.02);
    g.add(lamp);
  }
  // 옆벽 창(사진기 쪽에서 비스듬히 보인다)
  for (const sx of [-1, 1]) {
    for (const z of [-2.4, 2.4]) {
      const w = houseWindow(2.2, 2.6, { shutters: true, box: false });
      w.position.set(sx * (hw + 0.02), PLINTH + 2.0, z);
      w.rotation.y = (sx * Math.PI) / 2;
      g.add(w);
    }
  }

  // 현관 마루(나무) + 계단 둘 + 차양(작은 박공, 기둥 둘) + 줄전구
  const porch = new THREE.Group();
  porch.position.set(0, 0, hd);
  const deckW = 5.4, deckD = S.porch;
  const deck = std('#8a5a36', { map: plankTex(6), roughness: 0.8 });
  const deckTop = PLINTH + 0.2;
  porch.add(mesh(new THREE.BoxGeometry(deckW, deckTop, deckD), deck, 0, deckTop / 2, deckD / 2));
  for (let i = 0; i < 2; i++) {
    const h = deckTop * (1 - (i + 1) / 3);
    porch.add(mesh(new THREE.BoxGeometry(deckW - 1.2 - i * 0.4, h, 0.55), deck, 0, h / 2, deckD + 0.27 + i * 0.55));
    porch.add(mesh(roundedBox(0.7, 0.14, 0.45), snow, -(deckW - 1.2 - i * 0.4) / 2 + 0.35, h + 0.05, deckD + 0.27 + i * 0.55));
    porch.add(mesh(roundedBox(0.7, 0.14, 0.45), snow, (deckW - 1.2 - i * 0.4) / 2 - 0.35, h + 0.05, deckD + 0.27 + i * 0.55));
  }
  // 발판(매트)
  porch.add(mesh(new THREE.BoxGeometry(1.8, 0.04, 1.0), std('#7a3326', { roughness: 1 }), 0, deckTop + 0.02, 0.8));
  // 기둥 + 난간 끝 장식
  const postH = 5.2;
  for (const sx of [-1, 1]) {
    const post = mesh(new THREE.CylinderGeometry(0.17, 0.2, postH, 10), trim, sx * (deckW / 2 - 0.35), deckTop + postH / 2, deckD - 0.3);
    porch.add(post);
    porch.add(mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), trim, sx * (deckW / 2 - 0.35), deckTop + 0.12, deckD - 0.3));
    // 기둥에 감긴 빨강·흰 리본(사탕 지팡이처럼)
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, a = u * Math.PI * 2 * 6;
      pts.push(new THREE.Vector3(sx * (deckW / 2 - 0.35) + Math.cos(a) * 0.2, deckTop + 0.4 + u * (postH - 0.8), deckD - 0.3 + Math.sin(a) * 0.2));
    }
    porch.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.05, 5, false), std('#c62a30', { roughness: 0.5 })));
    // 화분 속 작은 전나무(리본)
    const pot = new THREE.Group();
    pot.position.set(sx * (deckW / 2 - 1.15), deckTop, deckD - 0.55);
    pot.add(mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.6, 12), std('#a9532f', { roughness: 0.8 }), 0, 0.3, 0));
    for (let k = 0; k < 4; k++) pot.add(mesh(new THREE.ConeGeometry(0.62 - k * 0.12, 0.7, 9), std(k % 2 ? '#2d6a45' : '#265c3b', { roughness: 0.9 }), 0, 0.85 + k * 0.38, 0));
    pot.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), std('#ffd36b', { emissive: '#ffbf2e', emissiveIntensity: 0.8 }), 0, 2.15, 0));
    porch.add(pot);
  }
  // 차양 지붕
  const canopyY = deckTop + postH;
  const cRoof = gableRoof(deckW / 2 + 0.2, canopyY, canopyY + 1.6, deckD, 0.5, 0.15, { shingle, snow, trim: std('#3d2a1f') });
  cRoof.group.position.z = deckD / 2;
  porch.add(cRoof.group);
  // 차양 앞 박공(흰 널 + 하트)
  const ctri = new THREE.Shape();
  ctri.moveTo(-deckW / 2 - 0.1, 0);
  ctri.lineTo(deckW / 2 + 0.1, 0);
  ctri.lineTo(0, 1.55);
  ctri.closePath();
  porch.add(mesh(new THREE.ExtrudeGeometry(ctri, { depth: 0.15, bevelEnabled: false }), trim, 0, canopyY, deckD + 0.1));
  {
    const heart = new THREE.Shape();
    const s = 0.28;
    heart.moveTo(0, -s);
    heart.bezierCurveTo(-s * 1.6, s * 0.2, -s * 0.6, s * 1.3, 0, s * 0.35);
    heart.bezierCurveTo(s * 0.6, s * 1.3, s * 1.6, s * 0.2, 0, -s);
    porch.add(mesh(new THREE.ExtrudeGeometry(heart, { depth: 0.06, bevelEnabled: false }), std('#c62a30', { roughness: 0.5 }), 0, canopyY + 0.6, deckD + 0.26));
  }
  porch.add(mesh(new THREE.BoxGeometry(deckW + 0.3, 0.3, 0.3), trim, 0, canopyY - 0.1, deckD - 0.3));
  // 차양 처마를 따라 상록 줄 장식 + 줄전구
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const x = -deckW / 2 + u * deckW;
      pts.push(new THREE.Vector3(x, canopyY - 0.35 - 0.45 * Math.abs(Math.sin(u * Math.PI * 3)), deckD - 0.1));
    }
    porch.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.16, 6, false), std('#265c3b', { roughness: 0.95 })));
    const red = std('#c62a30', { roughness: 0.5 });
    for (const u of [0, 1 / 3, 2 / 3, 1]) {
      const x = -deckW / 2 + u * deckW;
      porch.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), red, x, canopyY - 0.36, deckD - 0.02));
    }
    porch.add(fairyLights(new THREE.Vector3(-deckW / 2, canopyY - 0.2, deckD + 0.05), new THREE.Vector3(deckW / 2, canopyY - 0.2, deckD + 0.05), 14, 0.35));
  }
  // 차양 아래 빛(문 앞 마루를 밝힌다)
  const pool = warmPool(2.6);
  pool.position.set(0, deckTop + 0.01, 1.2);
  porch.add(pool);
  // 현관 옆 눈 치운 삽 + 썰매 대신 장화 한 켤레
  const shovel = new THREE.Group();
  shovel.position.set(-deckW / 2 + 0.5, deckTop, 0.35);
  shovel.rotation.set(-0.2, 0.3, 0.1);
  shovel.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), std('#a0723e'), 0, 1.4, 0));
  shovel.add(mesh(new THREE.BoxGeometry(0.75, 0.6, 0.06), std('#c33b33', { roughness: 0.6 }), 0, 0.2, 0.04));
  porch.add(shovel);
  for (const x of [deckW / 2 - 0.9, deckW / 2 - 0.55]) {
    const boot = new THREE.Group();
    boot.position.set(x, deckTop, 0.5);
    boot.add(mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.55, 10), std('#3a5a8a', { roughness: 0.6 }), 0, 0.28, 0));
    boot.add(mesh(roundedBox(0.3, 0.18, 0.5), std('#3a5a8a', { roughness: 0.6 }), 0, 0.09, 0.1));
    porch.add(boot);
  }
  g.add(porch);

  // 옆(왼쪽) 장작 헛간
  const shed = woodShed(5.5, 2.4, 4.4);
  shed.position.set(-hw - 0.02, 0, -1.2);
  shed.rotation.y = Math.PI;
  g.add(shed);

  // 집 둘레 눈 더미(벽 아래 쌓인 눈, 바닥과 이음)
  const r = rng(7);
  const drift = std('#f2f6fb', { roughness: 1, emissive: '#11161f' });
  for (const [x, z, sx, sz] of [[-hw + 1.6, hd + 0.4, 2.8, 0.9], [hw - 1.6, hd + 0.4, 2.8, 0.9], [hw + 0.4, 0, 0.9, S.d - 1], [-hw - 0.3, hd - 1.5, 0.8, 2]] as const) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), drift);
    b.scale.set(sx, 0.45 + r() * 0.2, sz);
    b.position.set(x, 0, z);
    g.add(b);
  }
  // 창 앞 따뜻한 빛 웅덩이
  for (const sx of [-1, 1]) {
    const p = warmPool(2.4);
    (p.material as THREE.MeshBasicMaterial).opacity = 0.7;
    p.position.set(sx * 4.6, 0.012, hd + 1.4);
    g.add(p);
  }

  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material instanceof THREE.MeshBasicMaterial) && !m.userData.flat) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return { group: g, update: smoke.update };
}
