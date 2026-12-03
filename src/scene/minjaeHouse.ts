// 3장 민재네 집: 코드로 직접 짓는다(1장 유나네와 다른 모양).
// - 유나네: 파란 회벽·앞으로 솟은 박공·작은 외벽 처마·돌계단.
// - 민재네: 겨자색 판자벽(가로 비늘판)·옆으로 긴 초록 슬레이트 지붕(지붕창·벽돌 굴뚝·고드름)·
//   집 앞 전체 폭 나무 베란다(난간·세 단 나무 계단)·빨간 현관문(채광창·화환)·커튼 친 돌출 창·덧문 달린 거실 창·처마 전구줄.
// - 거실 창과 현관은 벽을 실제로 뚫고, 안에 불 켜진 방(거실·복도·계단)을 지어 들여다보인다.
// - 현관 안쪽 복도에는 민재가 그린 강아지 그림이 붙어 있다(강아지를 바라던 아이).
// 좌표(집 기준): x = 길 오른쪽(t), +z = 집 앞(사진기 쪽), y 위. 앞면 z = HOUSE_HALF.d. 바깥에서 YAW.back으로 돌려 놓는다.
import * as THREE from 'three';
import { HOUSE_HALF } from '../data/chapter1';
import { MINJAE_DOOR_T, MINJAE_HOUSE, MINJAE_PORCH } from '../data/chapter3';
import { TOWN } from '../data/townScale';
import { contactShadow, roundedBox } from './plazaDressing';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

/** 캔버스 그림 텍스처 */
function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** 불 켜진 창 안쪽: 따뜻한 방빛 + 양옆 커튼 (+ 그림) */
function windowGlass(w: number, h: number, curtain: string, extra?: (g: CanvasRenderingContext2D, W: number, H: number) => void): THREE.MeshStandardMaterial {
  const W = 256;
  const H = Math.round((256 * h) / w);
  const map = tex(W, H, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#ffe7a8');
    grd.addColorStop(1, '#f0a94f');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // 안쪽 벽·천장 경계
    g.fillStyle = 'rgba(160,90,40,0.18)';
    g.fillRect(0, H * 0.72, W, H * 0.28);
    extra?.(g, W, H);
    // 커튼(양옆, 끈으로 묶인 곡선)
    g.fillStyle = curtain;
    for (const side of [0, 1]) {
      g.beginPath();
      const x0 = side ? W : 0;
      const dir = side ? -1 : 1;
      g.moveTo(x0, 0);
      g.lineTo(x0 + dir * W * 0.22, 0);
      g.quadraticCurveTo(x0 + dir * W * 0.08, H * 0.45, x0 + dir * W * 0.16, H);
      g.lineTo(x0, H);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 3;
    for (const x of [W * 0.06, W * 0.12, W * 0.94, W * 0.88]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
  });
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.85, roughness: 0.4 });
}

/**
 * 벽·울타리 밑에 바람에 몰려 쌓인 눈: 벽 쪽이 높고 바깥으로 오목하게 낮아진다. 길이 방향으로 높낮이·폭이 들쭉날쭉, 양끝은 잦아든다.
 * 지역 좌표: x = 길이(가운데 0), +z = 벽에서 멀어지는 쪽(벽 쪽 끝은 조금 파묻힌다), y 위.
 */
export function snowDrift(length: number, height: number, reach: number, seed = 0): THREE.Mesh {
  const nx = Math.max(8, Math.round(length * 3)), nz = 9;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx;
    const x = (u - 0.5) * length;
    const end = Math.min(1, Math.min(u, 1 - u) / Math.min(0.5, 0.9 / length + 0.06));
    const taper = end * end * (3 - 2 * end);
    const hh = height * taper * (0.78 + 0.16 * Math.sin(x * 1.1 + seed) + 0.08 * Math.sin(x * 2.9 + seed * 1.7));
    const rr = reach * (0.75 + 0.18 * Math.sin(x * 0.7 + seed * 2.3) + 0.07 * Math.cos(x * 2.2 + seed)) * (0.35 + 0.65 * taper);
    for (let j = 0; j <= nz; j++) {
      const v = j / nz;
      const y = hh * Math.pow(1 - v, 1.8) * (1 + 0.05 * Math.sin(v * 9 + x * 3 + seed));
      pos.push(x, Math.max(0.004, y), -0.06 + v * (rr + 0.06));
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a0 = i * (nz + 1) + j, b0 = a0 + nz + 1;
    idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, driftMat);
  m.receiveShadow = true;
  return m;
}
const driftMat = new THREE.MeshStandardMaterial({ color: '#f4f7fc', roughness: 1, side: THREE.DoubleSide });

/** 주름진 천(커튼): 가로로 물결진 판. 뒤에서 불빛이 비치는 듯 은은하게 빛난다 */
function curtain(w: number, h: number, color: string, glow: string, glowK: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, Math.max(8, Math.round(w * 30)), 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, 0.05 * Math.sin((x / 0.2) * Math.PI) + 0.015 * Math.sin((x / 0.07) * Math.PI));
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: glowK, roughness: 0.9, side: THREE.DoubleSide }));
}

/** 민재가 크레파스로 그린 강아지: 옆모습, 늘어진 귀·긴 주둥이·내민 혀·흔드는 꼬리·빨간 목줄, 옆에 뼈다귀·축구공·하트 */
function dogDrawing(): THREE.CanvasTexture {
  return tex(256, 192, (g) => {
    g.fillStyle = '#fffdf6';
    g.fillRect(0, 0, 256, 192);
    g.lineCap = g.lineJoin = 'round';
    // 바닥 풀
    g.strokeStyle = '#7cc46a';
    g.lineWidth = 4;
    g.beginPath();
    for (let x = 8; x < 250; x += 12) { g.moveTo(x, 172); g.lineTo(x + 4, 162); }
    g.stroke();
    const fur = '#e39a4c', dark = '#a8622a';
    g.fillStyle = fur;
    g.strokeStyle = dark;
    g.lineWidth = 4;
    // 몸통
    g.beginPath(); g.ellipse(118, 112, 52, 28, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // 다리 넷(발 둥글게)
    for (const x of [82, 100, 136, 154]) {
      g.beginPath(); g.moveTo(x, 128); g.lineTo(x, 160); g.stroke();
      g.fillStyle = fur; g.fillRect(x - 6, 128, 12, 30);
      g.beginPath(); g.ellipse(x + 3, 162, 9, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // 꼬리(위로 휘어 흔든다) + 흔들림 선
    g.lineWidth = 9; g.strokeStyle = fur;
    g.beginPath(); g.moveTo(68, 104); g.quadraticCurveTo(46, 90, 52, 64); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#888';
    for (const [x0, y0] of [[34, 60], [30, 74], [38, 48]]) { g.beginPath(); g.moveTo(x0!, y0!); g.lineTo(x0! - 10, y0! - 2); g.stroke(); }
    // 머리(둥글게) + 긴 주둥이 + 검은 코
    g.strokeStyle = dark; g.lineWidth = 4; g.fillStyle = fur;
    g.beginPath(); g.arc(180, 76, 28, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(210, 88, 22, 14, 0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff3e0';
    g.beginPath(); g.ellipse(212, 94, 14, 7, 0.15, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#222';
    g.beginPath(); g.ellipse(230, 84, 7, 6, 0, 0, Math.PI * 2); g.fill();
    // 혀
    g.fillStyle = '#ef6f86';
    g.beginPath(); g.ellipse(214, 108, 6, 10, 0.2, 0, Math.PI * 2); g.fill();
    // 눈(웃는 눈)
    g.strokeStyle = '#222'; g.lineWidth = 3;
    g.beginPath(); g.arc(188, 68, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    // 늘어진 귀(갈색, 아래로)
    g.fillStyle = dark;
    g.beginPath(); g.ellipse(162, 82, 11, 22, 0.35, 0, Math.PI * 2); g.fill();
    // 빨간 목줄 + 노란 방울
    g.strokeStyle = '#d8342c'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(160, 100); g.quadraticCurveTo(172, 112, 190, 104); g.stroke();
    g.fillStyle = '#f2c230';
    g.beginPath(); g.arc(174, 114, 5, 0, Math.PI * 2); g.fill();
    // 점박이 무늬
    g.fillStyle = '#c9772f';
    for (const [x, y, r] of [[104, 100, 9], [134, 118, 7], [122, 96, 5]]) { g.beginPath(); g.arc(x!, y!, r!, 0, Math.PI * 2); g.fill(); }
    // 뼈다귀
    g.fillStyle = '#ffffff'; g.strokeStyle = '#999'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(26, 150, 34, 9, 4); g.fill(); g.stroke();
    for (const [x, y] of [[26, 150], [26, 159], [60, 150], [60, 159]]) { g.beginPath(); g.arc(x!, y!, 6, 0, Math.PI * 2); g.fill(); g.stroke(); }
    // 축구공
    g.fillStyle = '#fff'; g.strokeStyle = '#333'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(236, 156, 13, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#333';
    g.beginPath(); g.arc(236, 156, 4.5, 0, Math.PI * 2); g.fill();
    // 하트 둘
    g.fillStyle = '#e2453c';
    for (const [hx, hy, k] of [[212, 26, 1], [236, 44, 0.7]]) {
      g.save(); g.translate(hx!, hy!); g.scale(k!, k!);
      g.beginPath(); g.arc(-6, 0, 7, 0, Math.PI * 2); g.arc(6, 0, 7, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(-13, 2); g.lineTo(0, 16); g.lineTo(13, 2); g.fill();
      g.restore();
    }
  });
}

export interface MinjaeHouse {
  group: THREE.Group;
  /** 현관문 경첩(0 닫힘 ~ 1 활짝, 바깥으로) */
  setDoor(open: number): void;
  /** 처마 전구 반짝임 */
  update(t: number): void;
}

export function buildMinjaeHouse(): MinjaeHouse {
  const group = new THREE.Group();
  const hw = HOUSE_HALF.w;
  const hd = HOUSE_HALF.d;
  const P = MINJAE_PORCH;
  const wallH = 6.6;
  const doorX = MINJAE_DOOR_T - MINJAE_HOUSE.t;
  const DOOR = { w: 2.2, h: TOWN.doorOpening };
  const doorL = doorX - DOOR.w / 2;
  const doorR = doorX + DOOR.w / 2;
  const doorTop = P.h + DOOR.h;

  const siding = std('#e2b04f');
  const lap = std('#c79440');
  const trim = std('#f3eee2');
  const roofMat = std('#3e544d');
  const roofEdge = std('#2f413b');
  const snow = std('#f4f7fc', { roughness: 1 });
  const snowDS = std('#f4f7fc', { roughness: 1, side: THREE.DoubleSide });
  const brick = new THREE.MeshStandardMaterial({
    roughness: 0.95,
    map: tex(128, 64, (g) => {
      g.fillStyle = '#d8cfc4';
      g.fillRect(0, 0, 128, 64);
      for (let r = 0; r < 4; r++) {
        for (let c = -1; c < 4; c++) {
          g.fillStyle = ['#9b4a3a', '#a85544', '#8f4234'][(r + c + 3) % 3]!;
          g.fillRect(c * 32 + (r % 2) * 16 + 2, r * 16 + 2, 28, 12);
        }
      }
    }, [2, 1]),
  });
  const deckWood = std('#a87a50');
  const deckDark = std('#7b5537');
  const shutter = std('#2f5d4a');
  const slat = std('#264d3d');

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // ── 벽: 앞면은 현관과 거실 창 자리를 실제로 비우고 쌓는다 ──
  const T = 0.3;
  const fz = hd - T / 2;
  /** 거실 창(현관 오른쪽): 뚫린 자리 */
  const WIN = { x: 4.25, w: 1.45, y0: P.h + 1.3, h: 2.45 };
  const wx0 = WIN.x - WIN.w / 2, wx1 = WIN.x + WIN.w / 2, wy1 = WIN.y0 + WIN.h;
  box(doorL + hw, wallH, T, (-hw + doorL) / 2, wallH / 2, fz, siding);
  box(wx0 - doorR, wallH, T, (doorR + wx0) / 2, wallH / 2, fz, siding);
  box(hw - wx1, wallH, T, (wx1 + hw) / 2, wallH / 2, fz, siding);
  box(WIN.w, WIN.y0, T, WIN.x, WIN.y0 / 2, fz, siding);
  box(WIN.w, wallH - wy1, T, WIN.x, (wy1 + wallH) / 2, fz, siding);
  box(DOOR.w, wallH - doorTop, T, doorX, (doorTop + wallH) / 2, fz, siding);
  box(DOOR.w, P.h, T, doorX, P.h / 2, fz, siding);
  box(2 * hw, wallH, T, 0, wallH / 2, -hd + T / 2, siding);
  for (const side of [-1, 1]) box(T, wallH, 2 * hd, side * (hw - T / 2), wallH / 2, 0, siding);
  // 가로 비늘판(앞·양옆): 문·창 자리는 끊는다
  for (let y = 0.95; y < wallH - 0.1; y += 0.42) {
    const holes: [number, number][] = [];
    if (y < doorTop + 0.05) holes.push([doorL - 0.12, doorR + 0.12]);
    if (y > WIN.y0 - 0.25 && y < wy1 + 0.25) holes.push([wx0 - 0.62, wx1 + 0.62]); // 창 + 양옆 덧문 자리
    let x = -hw;
    for (const [h0, h1] of [...holes, [hw, hw] as [number, number]]) {
      if (h0 - x > 0.05) box(h0 - x, 0.07, 0.05, (x + h0) / 2, y, hd + 0.02, lap);
      x = h1;
    }
    for (const side of [-1, 1]) box(0.05, 0.07, 2 * hd, side * (hw + 0.02), y, 0, lap);
  }
  // 모서리 판·벽돌 기초
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.34, wallH, 0.34, sx * (hw - 0.1), wallH / 2, sz * (hd - 0.1), trim);
  for (const side of [-1, 1]) box(0.12, 0.75, 2 * hd + 0.12, side * (hw + 0.05), 0.375, 0, brick);
  box(2 * hw + 0.12, 0.75, 0.12, 0, 0.375, -hd - 0.05, brick);

  // ── 지붕: 옆으로 긴 박공(용마루가 x축), 앞뒤로 흘러내린다 ──
  const R = 3.3;
  const ov = 0.75;
  const alpha = Math.atan2(R, hd);
  const slopeY = (z: number) => wallH + R * (1 - Math.abs(z) / hd);
  const reach = hd + ov;
  const L = reach / Math.cos(alpha);
  const nrm = (sz: number) => new THREE.Vector3(0, Math.cos(alpha), sz * Math.sin(alpha));
  for (const sz of [-1, 1]) {
    const slab = box(2 * hw + 1.0, 0.28, L, 0, 0, 0, roofMat);
    slab.position.set(0, slopeY(reach / 2) + 0.14 * Math.cos(alpha), sz * (reach / 2 + 0.14 * Math.sin(alpha)));
    slab.rotation.x = sz * alpha;
    // 슬레이트 줄(처마 쪽: 눈 아래로 보인다)
    for (let k = 0; k < 5; k++) {
      const z = reach - 0.25 - k * 0.42;
      const strip = box(2 * hw + 1.0 - (k % 2) * 0.2, 0.06, 0.4, 0, slopeY(z) + 0.31, sz * z, roofEdge);
      strip.rotation.x = sz * alpha;
    }
    // 처마 끝 흰 판(전구줄이 매달린다)
    const fascia = box(2 * hw + 1.05, 0.32, 0.1, 0, slopeY(reach) + 0.02, sz * (reach + 0.07), trim);
    fascia.rotation.x = 0;
  }
  // 용마루
  box(2 * hw + 1.1, 0.24, 0.42, 0, wallH + R + 0.32, 0, roofEdge);
  // 박공벽(양옆 삼각형)
  const gable = new THREE.Shape();
  gable.moveTo(-hd, 0);
  gable.lineTo(hd, 0);
  gable.lineTo(0, R);
  gable.closePath();
  for (const side of [-1, 1]) {
    const g = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: T, bevelEnabled: false }), siding);
    g.rotation.y = Math.PI / 2;
    g.position.set(side > 0 ? hw - T : -hw, wallH, 0);
    group.add(g);
    // 다락 둥근 환기창
    const vent = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), std('#4a3a2c'));
    vent.rotation.y = side * Math.PI / 2;
    vent.position.set(side * (hw + 0.01), wallH + R * 0.45, 0);
    group.add(vent);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 20), trim);
    ring.rotation.y = side * Math.PI / 2;
    ring.position.copy(vent.position);
    group.add(ring);
  }
  // 지붕 눈(앞·뒤): 용마루에서 이어져 처마 앞에서 굴곡지게 멈춘다
  for (const sz of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(1, 1, 40, 14);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5;
      const v = pos.getY(i) + 0.5; // 0 용마루 → 1 끝
      const x = (u - 0.5) * (2 * hw + 0.9);
      const edge = 0.85 + 0.045 * Math.sin(x * 0.8 + sz) + 0.025 * Math.cos(x * 1.7 - sz * 2);
      const z = v * reach * edge;
      const th = 0.36 + 0.14 * (1 - v ** 6) + 0.03 * Math.sin(x * 2.1 + v * 4);
      const n = nrm(sz);
      pos.setXYZ(i, x, slopeY(z) + 0.14 * Math.cos(alpha) + n.y * th * 0.6, sz * z + n.z * th * 0.6 * sz);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, snowDS);
    m.receiveShadow = true;
    group.add(m);
  }
  // 용마루 눈
  const ridgeSnow = new THREE.Mesh(roundedBox(2 * hw + 0.9, 0.3, 0.8), snow);
  ridgeSnow.position.set(0, wallH + R + 0.5, 0);
  group.add(ridgeSnow);

  // 지붕창(앞 지붕 왼쪽, 돌출 창 위)
  {
    const dx = -2.7;
    const zd = hd * 0.5;
    const ys = slopeY(zd);
    const dw = 2.3, dd = 2.8, dh = 1.75;
    box(dw, dh + 0.5, dd, dx, ys - 0.25 + (dh + 0.5) / 2, zd - dd / 2, siding);
    for (let y = ys + 0.15; y < ys + dh; y += 0.42) box(dw + 0.02, 0.06, 0.04, dx, y, zd + 0.01, lap);
    const gw = 1.0, gh = 1.05;
    box(gw + 0.24, gh + 0.24, 0.08, dx, ys + 0.85, zd + 0.04, trim);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ color: '#f6c27a' }));
    glow.position.set(dx, ys + 0.85, zd + 0.05);
    group.add(glow);
    for (const sx of [-1, 1]) {
      const c = curtain(gw * 0.42, gh, '#3f7a5c', '#ffb46a', 0.35);
      c.position.set(dx + sx * gw * 0.29, ys + 0.85, zd + 0.07);
      group.add(c);
    }
    box(0.06, gh, 0.04, dx, ys + 0.85, zd + 0.11, trim);
    box(gw, 0.06, 0.04, dx, ys + 0.85, zd + 0.11, trim);
    const rr = 0.85, rl = Math.hypot(rr + 0.5 * dw / 2, 1) * 1.0;
    for (const sx of [-1, 1]) {
      const s = box(rl, 0.18, dd + 0.5, dx + sx * (dw / 4 + 0.1), ys + dh + rr / 2 - 0.05, zd - dd / 2 + 0.25, roofMat);
      s.rotation.z = -sx * Math.atan2(rr, dw / 2 + 0.2);
      const sn = new THREE.Mesh(roundedBox(rl * 0.95, 0.16, dd + 0.4), snow);
      sn.position.set(s.position.x, s.position.y + 0.15, s.position.z);
      sn.rotation.z = s.rotation.z;
      group.add(sn);
    }
    const tri = new THREE.Shape();
    tri.moveTo(-dw / 2, 0);
    tri.lineTo(dw / 2, 0);
    tri.lineTo(0, rr);
    tri.closePath();
    const tg = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), trim);
    tg.position.set(dx, ys + dh - 0.05, zd - 0.06);
    group.add(tg);
  }

  // 벽돌 굴뚝(오른쪽 뒤)
  {
    const cx = 3.7, cz = -1.6;
    const top = wallH + R + 1.5;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.1, top - wallH, 1.1), brick);
    ch.position.set(cx, (wallH + top) / 2, cz);
    ch.castShadow = true;
    group.add(ch);
    box(1.35, 0.2, 1.35, cx, top + 0.1, cz, std('#6e6a66'));
    const cap = new THREE.Mesh(roundedBox(1.25, 0.22, 1.25), snow);
    cap.position.set(cx, top + 0.3, cz);
    group.add(cap);
  }

  // ── 고드름: 앞 처마 끝 ──
  {
    const ice = std('#e4f3ff', { roughness: 0.25, metalness: 0.05 });
    const eaveY = slopeY(reach) - 0.12;
    for (let x = -hw - 0.3; x <= hw + 0.3; x += 0.38) {
      const len = 0.22 + 0.45 * Math.abs(Math.sin(x * 2.7) * Math.cos(x * 1.3));
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, len, 6), ice);
      c.rotation.x = Math.PI;
      c.position.set(x, eaveY - len / 2, reach + 0.08);
      group.add(c);
    }
  }

  // ── 처마 전구줄(빨강·초록·금색·파랑): 늘어진 줄 여러 개 ──
  const bulbMats = ['#ff4b3e', '#3fd16a', '#ffd23f', '#4aa3ff'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const bulbBase = bulbMats.map((m) => m.color.clone());
  {
    const y0 = slopeY(reach) - 0.25;
    const x0 = -hw - 0.4, x1 = hw + 0.4;
    const swags = 7;
    const pts: THREE.Vector3[] = [];
    const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
    let n = 0;
    for (let x = x0; x <= x1 + 1e-6; x += 0.12) {
      const f = ((x - x0) / (x1 - x0)) * swags;
      const sag = 0.32 * Math.sin(Math.PI * (f - Math.floor(f)));
      const p = new THREE.Vector3(x, y0 - sag, reach + 0.12);
      pts.push(p);
      if (Math.round((x - x0) / 0.12) % 4 === 0) {
        const b = new THREE.Mesh(bulbGeo, bulbMats[n % 4]!);
        b.scale.set(1, 1.35, 1);
        b.position.set(x, p.y - 0.1, p.z);
        group.add(b);
        n++;
      }
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#2a3a2a' })));
  }

  // ── 현관: 문틀·채광창·문짝(경첩)·등 ──
  for (const sx of [-1, 1]) box(0.22, DOOR.h + 0.2, 0.16, doorX + sx * (DOOR.w / 2 + 0.11), P.h + DOOR.h / 2 + 0.05, hd + 0.06, trim);
  box(DOOR.w + 0.7, 0.24, 0.2, doorX, doorTop + 0.12, hd + 0.07, trim);
  box(DOOR.w + 0.9, 0.12, 0.34, doorX, doorTop + 0.86, hd + 0.12, trim);
  {
    const tw = DOOR.w - 0.2, th = 0.48;
    const transom = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), windowGlass(tw, th, 'rgba(0,0,0,0)'));
    transom.position.set(doorX, doorTop + 0.5, hd + 0.03);
    group.add(transom);
    for (let i = 1; i < 4; i++) box(0.05, th, 0.04, doorX - tw / 2 + (tw * i) / 4, doorTop + 0.5, hd + 0.05, trim);
  }
  const hinge = new THREE.Group();
  hinge.position.set(doorL, P.h, hd - 0.02);
  group.add(hinge);
  const red = std('#a8352e', { roughness: 0.6 });
  const redDark = std('#8a2a25', { roughness: 0.6 });
  box(DOOR.w - 0.04, DOOR.h - 0.03, 0.11, DOOR.w / 2, DOOR.h / 2, 0, red, hinge);
  for (const [px, py, pw, ph] of [[0.55, 0.85, 0.62, 1.15], [1.65, 0.85, 0.62, 1.15], [0.55, 2.35, 0.62, 1.35], [1.65, 2.35, 0.62, 1.35]] as const) {
    box(pw, ph, 0.04, px, py, 0.075, redDark, hinge);
    box(pw - 0.14, ph - 0.14, 0.03, px, py, 0.095, red, hinge);
  }
  // 반달 유리창(문 위쪽)
  {
    const half = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20, 0, Math.PI), windowGlass(1.1, 0.55, 'rgba(0,0,0,0)'));
    half.position.set(DOOR.w / 2, 3.55, 0.08);
    hinge.add(half);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 20, Math.PI), trim);
    arc.position.copy(half.position);
    hinge.add(arc);
    box(1.22, 0.08, 0.06, DOOR.w / 2, 3.55, 0.08, trim, hinge);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), std('#e0b021', { metalness: 0.5, roughness: 0.4 }));
  knob.position.set(DOOR.w - 0.3, TOWN.doorKnob, 0.12);
  hinge.add(knob);
  {
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.13, 8, 22), std('#2f7a3f'));
    wreath.position.set(DOOR.w / 2, 2.95, 0.16);
    hinge.add(wreath);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), std('#d23a30'));
      berry.position.set(DOOR.w / 2 + Math.cos(a) * 0.4, 2.95 + Math.sin(a) * 0.4, 0.27);
      hinge.add(berry);
    }
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 4), std('#d23a30'));
    bow.position.set(DOOR.w / 2, 2.58, 0.22);
    hinge.add(bow);
  }
  // 문 양옆 벽등
  const lampGlow = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
  for (const sx of [-1]) {
    const lx = doorX + sx * (DOOR.w / 2 + 0.6);
    const iron = std('#2a2a2a');
    box(0.08, 0.5, 0.25, lx, P.h + 3.75, hd + 0.12, iron);
    box(0.3, 0.44, 0.3, lx, P.h + 3.55, hd + 0.33, lampGlow);
    box(0.36, 0.07, 0.36, lx, P.h + 3.31, hd + 0.33, iron);
    box(0.42, 0.08, 0.42, lx, P.h + 3.8, hd + 0.33, iron);
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) box(0.04, 0.44, 0.04, lx + cx * 0.16, P.h + 3.55, hd + 0.33 + cz * 0.16, iron);
  }

  // ── 현관 안쪽 복도(문이 열리면 보인다): 마루·러너·징두리 판벽·벽지·천장등·올라가는 계단·콘솔·코트걸이·강아지 그림 ──
  const glowStd = (color: string, k = 0.45, extra: THREE.MeshStandardMaterialParameters = {}) => std(color, { emissive: color, emissiveIntensity: k, ...extra });
  const wallpaper = (base: string, stripe: string) => {
    const m = new THREE.MeshStandardMaterial({
      roughness: 0.95,
      emissive: '#ffffff',
      emissiveIntensity: 0.5,
      map: tex(128, 128, (g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = stripe;
        for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 12, 0, 8, 128);
        g.fillStyle = 'rgba(255,255,255,0.25)';
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(i * 32 + 2, j * 32 + 16, 2.5, 0, Math.PI * 2); g.fill(); }
      }, [2, 2]),
    });
    m.emissiveMap = m.map;
    return m;
  };
  const floorMat = (() => {
    const m = new THREE.MeshStandardMaterial({
      roughness: 0.7,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
      map: tex(128, 128, (g) => {
        for (let i = 0; i < 8; i++) {
          g.fillStyle = ['#9c6a40', '#a87548', '#8f5f39'][i % 3]!;
          g.fillRect(0, i * 16, 128, 16);
          g.fillStyle = 'rgba(60,35,20,0.6)';
          g.fillRect(0, i * 16, 128, 1.5);
          g.fillRect(((i * 47) % 128), i * 16, 1.5, 16);
        }
      }, [2, 2]),
    });
    m.emissiveMap = m.map;
    return m;
  })();
  const wainscot = glowStd('#efe8da', 0.4);
  {
    const hall = new THREE.Group();
    const hwid = DOOR.w + 1.0, hdep = 3.4;
    const zb = hd - T - hdep;
    const zc = hd - T - hdep / 2;
    const hx0 = doorX - hwid / 2, hx1 = doorX + hwid / 2;
    const ceil = P.h + DOOR.h + 0.7;
    const paper = wallpaper('#f2dcae', 'rgba(196,150,90,0.25)');
    box(hwid, 0.06, hdep, doorX, P.h - 0.03, zc, floorMat, hall);
    box(hwid, ceil - P.h, 0.1, doorX, (P.h + ceil) / 2, zb, paper, hall);
    for (const x of [hx0, hx1]) box(0.1, ceil - P.h, hdep, x, (P.h + ceil) / 2, zc, paper, hall);
    box(hwid, 0.1, hdep, doorX, ceil, zc, glowStd('#f7efe0', 0.5), hall);
    // 징두리 판벽 + 위 띠
    box(hwid - 0.02, 1.35, 0.04, doorX, P.h + 0.675, zb + 0.07, wainscot, hall);
    box(hwid - 0.02, 0.08, 0.08, doorX, P.h + 1.38, zb + 0.08, glowStd('#d9cdb6', 0.35), hall);
    box(0.04, 1.35, hdep, hx1 - 0.07, P.h + 0.675, zc, wainscot, hall);
    box(0.08, 0.08, hdep, hx1 - 0.08, P.h + 1.38, zc, glowStd('#d9cdb6', 0.35), hall);
    // 러너(문에서 안쪽으로 깐 긴 깔개)
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.0, hdep - 0.3), new THREE.MeshStandardMaterial({
      roughness: 1,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
      map: tex(32, 128, (g) => {
        g.fillStyle = '#9a2f2a'; g.fillRect(0, 0, 32, 128);
        g.fillStyle = '#e0b85a'; g.fillRect(3, 0, 2, 128); g.fillRect(27, 0, 2, 128);
        g.fillStyle = '#2f5d4a'; for (let y = 8; y < 128; y += 20) g.fillRect(12, y, 8, 8);
      }),
    }));
    (runner.material as THREE.MeshStandardMaterial).emissiveMap = (runner.material as THREE.MeshStandardMaterial).map;
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(doorX + 0.25, P.h + 0.01, zc + 0.1);
    hall.add(runner);
    // 천장등(둥근 유리갓)
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff1c8' }));
    shade.rotation.x = Math.PI;
    shade.position.set(doorX, ceil - 0.06, zc);
    hall.add(shade);
    // 왼쪽 벽을 따라 2층으로 올라가는 계단(디딤판·챌판·난간)
    const stairW = 1.0;
    const sx0 = hx0 + 0.05 + stairW / 2;
    const steps = 9;
    const rise = 0.46, run = (hdep - 0.5) / steps;
    const tread = glowStd('#8a5a36', 0.35), riser = glowStd('#f2ece0', 0.35);
    for (let i = 0; i < steps; i++) {
      const y = P.h + rise * (i + 1);
      const z = hd - T - 0.4 - run * (i + 0.5);
      box(stairW, 0.06, run + 0.03, sx0, y, z, tread, hall);
      box(stairW, rise, 0.03, sx0, y - rise / 2, z + run / 2, riser, hall);
      box(stairW, y - P.h - 0.03, run, sx0, P.h + (y - P.h) / 2 - 0.03, z, glowStd('#e6dccb', 0.3), hall);
      // 난간동자
      box(0.05, 1.3, 0.05, sx0 + stairW / 2 - 0.08, y + 0.65, z, glowStd('#f7f2e8', 0.35), hall);
    }
    const railLen = Math.hypot(rise * steps, run * steps);
    const rail = box(0.09, 0.09, railLen, sx0 + stairW / 2 - 0.08, P.h + rise * steps / 2 + 1.35, hd - T - 0.4 - (run * steps) / 2, glowStd('#7a4a2a', 0.3), hall);
    rail.rotation.x = Math.atan2(rise * steps, run * steps);
    box(0.14, 1.6, 0.14, sx0 + stairW / 2 - 0.08, P.h + 0.8 + rise, hd - T - 0.4 - run * 0.5, glowStd('#7a4a2a', 0.3), hall);
    // 콘솔(오른쪽 벽): 작은 스탠드·열쇠 그릇
    box(0.42, 0.06, 1.1, hx1 - 0.3, P.h + 1.6, zb + 1.0, glowStd('#7a4a2a', 0.3), hall);
    for (const dz of [-0.45, 0.45]) box(0.05, 1.6, 0.05, hx1 - 0.15 - 0.2, P.h + 0.8, zb + 1.0 + dz, glowStd('#7a4a2a', 0.3), hall);
    box(0.08, 0.5, 0.08, hx1 - 0.3, P.h + 1.88, zb + 0.75, glowStd('#c9a24a', 0.3), hall);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.3, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe0a0', side: THREE.DoubleSide }));
    lampShade.position.set(hx1 - 0.3, P.h + 2.25, zb + 0.75);
    hall.add(lampShade);
    box(0.25, 0.06, 0.25, hx1 - 0.3, P.h + 1.66, zb + 1.25, glowStd('#3f6f9a', 0.3), hall);
    // 강아지 그림: 아이 눈높이, 테이프로 붙였다
    const drawing = dogDrawing();
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.01), new THREE.MeshStandardMaterial({ map: drawing, emissive: '#ffffff', emissiveMap: drawing, emissiveIntensity: 0.6 }));
    pic.position.set(doorX + 0.35, P.h + 2.55, zb + 0.07);
    pic.rotation.z = -0.03;
    hall.add(pic);
    for (const sx of [-1, 1]) {
      const tape = box(0.28, 0.08, 0.01, doorX + 0.35 + sx * 0.62, P.h + 3.03 + sx * 0.02, zb + 0.08, std('#f2e6b0', { transparent: true, opacity: 0.85 }), hall);
      tape.rotation.z = sx * 0.5;
    }
    // 코트걸이(오른쪽 벽, 문 가까이): 파란 점퍼·노란 털모자
    const rackZ = hd - T - 0.75;
    box(0.06, 0.12, 1.2, hx1 - 0.08, P.h + 3.1, rackZ, glowStd('#7a4a2a', 0.3), hall);
    const coat = new THREE.Mesh(roundedBox(0.3, 1.1, 0.6), glowStd('#2f5fae', 0.25));
    coat.position.set(hx1 - 0.25, P.h + 2.5, rackZ - 0.25);
    hall.add(coat);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), glowStd('#e7b52c', 0.3));
    hat.position.set(hx1 - 0.2, P.h + 2.95, rackZ + 0.35);
    hat.rotation.z = Math.PI / 2;
    hall.add(hat);
    // 문 앞 신발 두 켤레
    for (const [x, c] of [[-0.35, '#3a3a3a'], [0.05, '#c94036']] as const) {
      for (const dx of [-0.1, 0.1]) box(0.16, 0.14, 0.42, doorX + x + dx, P.h + 0.07, hd - T - 0.45, glowStd(c, 0.2), hall);
    }
    group.add(hall);
  }

  // ── 돌출 창(왼쪽, 베란다 위로 나와 있다): 커튼을 쳤다(안의 불빛이 천 너머로 은은하게) ──
  const glassMat = new THREE.MeshStandardMaterial({ color: '#d6e6ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false });
  {
    const bx = -2.7, bw = 3.0, bp = 0.75;
    const y0 = P.h + 0.9, gh = 2.5;
    const zf = hd + bp;
    const yc = y0 + gh / 2 + 0.06;
    box(bw + 0.2, 0.9, bp, bx, P.h + 0.45, hd + bp / 2, siding);
    box(bw + 0.3, 0.12, bp + 0.15, bx, y0, hd + bp / 2 + 0.05, trim);
    // 뒤 불빛 + 앞 커튼 두 폭(가운데가 살짝 벌어져 불빛 줄) + 위 주름 장식
    const light = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.2, gh), new THREE.MeshBasicMaterial({ color: '#ffcf86' }));
    light.position.set(bx, yc, hd + 0.07);
    group.add(light);
    for (const sx of [-1, 1]) {
      const c = curtain((bw - 0.3) / 2, gh - 0.15, '#8f2622', '#ff7a3a', 0.16);
      c.position.set(bx + sx * ((bw - 0.3) / 4 + 0.04), yc - 0.05, zf - 0.22);
      group.add(c);
    }
    const valance = curtain(bw - 0.2, 0.32, '#7a201c', '#ff7a3a', 0.12);
    valance.position.set(bx, y0 + gh - 0.12, zf - 0.16);
    group.add(valance);
    // 옆 창도 커튼
    for (const sx of [-1, 1]) {
      const c = curtain(bp - 0.25, gh - 0.15, '#8f2622', '#ff7a3a', 0.16);
      c.rotation.y = sx * Math.PI / 2;
      c.position.set(bx + sx * (bw / 2 - 0.22), yc - 0.05, hd + bp / 2);
      group.add(c);
    }
    // 유리(앞·옆) + 창틀
    const front = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.2, gh), glassMat);
    front.position.set(bx, yc, zf - 0.02);
    group.add(front);
    for (const sx of [-1, 1]) {
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(bp - 0.1, gh), glassMat);
      sg.rotation.y = sx * Math.PI / 2;
      sg.position.set(bx + sx * (bw / 2 - 0.02), yc, hd + bp / 2);
      group.add(sg);
      box(0.16, gh + 0.1, 0.16, bx + sx * (bw / 2 - 0.05), yc, zf - 0.05, trim);
    }
    for (const fx of [-1 / 3, 1 / 3]) box(0.1, gh, 0.08, bx + fx * (bw - 0.2), yc, zf, trim);
    box(bw - 0.2, 0.08, 0.06, bx, y0 + gh * 0.68, zf, trim);
    box(bw + 0.2, 0.16, 0.16, bx, y0 + gh + 0.12, zf - 0.05, trim);
    // 작은 지붕 + 눈
    const lid = box(bw + 0.5, 0.16, bp + 0.45, bx, y0 + gh + 0.35, hd + bp / 2 + 0.05, roofMat);
    lid.rotation.x = 0.28;
    const lidSnow = new THREE.Mesh(roundedBox(bw + 0.3, 0.16, bp + 0.3), snow);
    lidSnow.position.set(bx, y0 + gh + 0.5, hd + bp / 2 + 0.03);
    lidSnow.rotation.x = 0.28;
    group.add(lidSnow);
  }

  // ── 거실 창(현관 오른쪽): 벽을 뚫은 창 + 6칸 창살 + 창턱 눈 + 가지런한 초록 덧문(살창) + 창 화분, 안에 불 켜진 거실 ──
  {
    const { x: wx, w: ww, y0: sill, h: wh } = WIN;
    const yc = sill + wh / 2;
    // 창틀(바깥 테) + 창턱
    for (const sx of [-1, 1]) box(0.12, wh + 0.24, 0.12, wx + sx * (ww / 2 + 0.06), yc, hd + 0.04, trim);
    box(ww + 0.36, 0.16, 0.14, wx, wy1 + 0.1, hd + 0.05, trim);
    box(ww + 0.4, 0.1, 0.34, wx, sill - 0.04, hd + 0.12, trim);
    const sillSnow = new THREE.Mesh(roundedBox(ww + 0.3, 0.09, 0.26), snow);
    sillSnow.position.set(wx, sill + 0.04, hd + 0.14);
    group.add(sillSnow);
    // 유리 + 창살(가로 셋·세로 둘 = 6칸)
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), glassMat);
    glass.position.set(wx, yc, hd - 0.12);
    group.add(glass);
    box(0.05, wh, 0.05, wx, yc, hd - 0.1, trim);
    for (const fy of [1 / 3, 2 / 3]) box(ww, 0.05, 0.05, wx, sill + wh * fy, hd - 0.1, trim);
    box(ww, 0.08, 0.06, wx, sill + wh * 0.5, hd - 0.09, trim);
    // 덧문: 창 양옆에 똑바로 붙인다(테·가운데 띠·위아래 살창)
    const swid = 0.46, sh = wh + 0.2;
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(wx + sx * (ww / 2 + 0.12 + swid / 2), yc, hd + 0.04);
      group.add(g);
      box(swid, sh, 0.03, 0, 0, -0.015, slat, g);
      for (const ex of [-1, 1]) box(0.08, sh, 0.06, ex * (swid / 2 - 0.04), 0, 0.01, shutter, g);
      for (const ey of [-1, 0, 1]) box(swid, 0.1, 0.06, 0, ey * (sh / 2 - 0.05) * (ey === 0 ? 0 : 1), 0.01, shutter, g);
      const louver = sh / 2 - 0.15;
      for (const half of [-1, 1]) {
        const n = Math.floor(louver / 0.13);
        for (let k = 0; k < n; k++) {
          const y = half * 0.05 + half * (0.1 + k * 0.13);
          const l = box(swid - 0.16, 0.025, 0.1, 0, y, 0.0, shutter, g);
          l.rotation.x = 0.55;
        }
      }
      // 덧문 걸쇠
      box(0.04, 0.12, 0.06, sx * (swid / 2 + 0.04), -sh / 2 + 0.3, 0.02, std('#2a2a2a'), g);
    }
    // 창 화분: 눈 + 상록 가지 + 빨간 열매
    box(ww + 0.3, 0.36, 0.4, wx, sill - 0.32, hd + 0.26, std('#6e4428'));
    for (let i = 0; i < 7; i++) {
      const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 6), std('#2f6b46'));
      sprig.position.set(wx - ww / 2 + 0.05 + i * ((ww - 0.1) / 6), sill - 0.02, hd + 0.24 + ((i * 5) % 3) * 0.04 - 0.04);
      sprig.rotation.z = ((i % 3) - 1) * 0.35;
      group.add(sprig);
    }
    const boxSnow = new THREE.Mesh(roundedBox(ww + 0.26, 0.1, 0.36), snow);
    boxSnow.position.set(wx, sill - 0.12, hd + 0.26);
    group.add(boxSnow);
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), std('#d23a30'));
      b.position.set(wx - ww / 2 + 0.12 + i * ((ww - 0.2) / 7), sill + 0.08 + (i % 2) * 0.08, hd + 0.3 + ((i * 7) % 3) * 0.04 - 0.04);
      group.add(b);
    }

    // 거실(창 너머): 벽지·징두리·마루·깔개·소파의자·협탁(머그)·스탠드 불빛·책장·액자·선반(축구공·트로피)·창 안쪽 묶은 커튼
    const room = new THREE.Group();
    const rx0 = doorX + (DOOR.w + 1.0) / 2 + 0.08, rx1 = hw - T;
    const rdep = 4.2;
    const rz0 = hd - T, rzb = rz0 - rdep, rzc = rz0 - rdep / 2;
    const rcx = (rx0 + rx1) / 2, rw = rx1 - rx0;
    const ceilY = P.h + 5.4;
    const paper = wallpaper('#e9dcc0', 'rgba(110,150,120,0.28)');
    box(rw, 0.06, rdep, rcx, P.h - 0.03, rzc, floorMat, room);
    box(rw, ceilY - P.h, 0.1, rcx, (P.h + ceilY) / 2, rzb, paper, room);
    for (const x of [rx0, rx1]) box(0.1, ceilY - P.h, rdep, x, (P.h + ceilY) / 2, rzc, paper, room);
    box(rw, 0.1, rdep, rcx, ceilY, rzc, glowStd('#f4ecdc', 0.45), room);
    box(rw - 0.02, 1.2, 0.04, rcx, P.h + 0.6, rzb + 0.07, wainscot, room);
    box(0.04, 1.2, rdep, rx1 - 0.07, P.h + 0.6, rzc, wainscot, room);
    box(0.04, 1.2, rdep, rx0 + 0.07, P.h + 0.6, rzc, wainscot, room);
    // 둥근 깔개
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), new THREE.MeshStandardMaterial({
      roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.3,
      map: tex(64, 64, (g) => {
        for (let r = 32; r > 0; r -= 6) { g.fillStyle = ['#b8503f', '#e2c48a', '#5a7f6a'][(r / 6) % 3 | 0]!; g.beginPath(); g.arc(32, 32, r, 0, Math.PI * 2); g.fill(); }
      }),
    }));
    (rug.material as THREE.MeshStandardMaterial).emissiveMap = (rug.material as THREE.MeshStandardMaterial).map;
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(1, 0.75, 1);
    rug.position.set(rcx, P.h + 0.01, rzc + 0.4);
    room.add(rug);
    // 소파의자(창 쪽에서 비스듬히 보이게 안쪽 벽을 등진다)
    const fabric = glowStd('#5f86b0', 0.28);
    const chair = new THREE.Group();
    box(1.3, 0.5, 1.0, 0, 0.55, 0, fabric, chair);
    box(1.3, 1.2, 0.25, 0, 1.0, -0.42, fabric, chair);
    for (const ex of [-1, 1]) box(0.22, 0.75, 1.0, ex * 0.6, 0.72, 0, fabric, chair);
    const cush = new THREE.Mesh(roundedBox(0.5, 0.42, 0.14), glowStd('#e7b52c', 0.3));
    cush.position.set(0.25, 1.05, -0.24);
    cush.rotation.z = 0.2;
    chair.add(cush);
    for (const ex of [-0.55, 0.55]) for (const ez of [-0.42, 0.42]) box(0.08, 0.3, 0.08, ex, 0.15, ez, glowStd('#4a3020', 0.2), chair);
    chair.position.set(rcx + 0.1, P.h, rzb + 1.0);
    chair.rotation.y = -0.25;
    room.add(chair);
    // 협탁 + 머그
    box(0.5, 0.05, 0.5, rx0 + 0.45, P.h + 0.95, rzb + 1.0, glowStd('#7a4a2a', 0.3), room);
    box(0.08, 0.95, 0.08, rx0 + 0.45, P.h + 0.47, rzb + 1.0, glowStd('#7a4a2a', 0.3), room);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), glowStd('#d8342c', 0.3));
    mug.position.set(rx0 + 0.4, P.h + 1.06, rzb + 0.95);
    room.add(mug);
    // 스탠드: 기둥 + 불 켜진 갓 + 벽에 번진 불빛
    box(0.05, 2.6, 0.05, rx0 + 0.4, P.h + 1.3, rzb + 0.4, glowStd('#2a2a2a', 0.1), room);
    const ls = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe2a8', side: THREE.DoubleSide }));
    ls.position.set(rx0 + 0.4, P.h + 2.7, rzb + 0.4);
    room.add(ls);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false,
      map: tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,220,150,0.75)'); r.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }),
    }));
    halo.position.set(rx0 + 0.5, P.h + 2.8, rzb + 0.06);
    room.add(halo);
    // 책장(오른쪽 벽): 칸마다 색색 책
    const shelfX = rx1 - 0.25;
    const shelfWood = glowStd('#7a4a2a', 0.3);
    box(0.45, 3.4, 0.06, shelfX, P.h + 1.7, rzc + 0.3 - 0.7, shelfWood, room);
    box(0.45, 3.4, 0.06, shelfX, P.h + 1.7, rzc + 0.3 + 0.7, shelfWood, room);
    const bookCols = ['#c0392b', '#2e86c1', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22', '#ecf0f1'];
    for (let r = 0; r < 4; r++) {
      const y = P.h + 0.3 + r * 0.85;
      box(0.45, 0.05, 1.4, shelfX, y, rzc + 0.3, shelfWood, room);
      let z = rzc + 0.3 - 0.62;
      let k = r * 3;
      while (z < rzc + 0.3 + 0.55) {
        const bwid = 0.08 + ((k * 13) % 5) * 0.015, bh = 0.5 + ((k * 7) % 4) * 0.06;
        box(0.32, bh, bwid, shelfX - 0.02, y + 0.03 + bh / 2, z + bwid / 2, glowStd(bookCols[k % bookCols.length]!, 0.3), room);
        z += bwid + 0.01;
        k++;
      }
    }
    // 뒤 벽: 가족 액자 + 선반(축구공·작은 트로피)
    const photo = tex(96, 72, (g) => {
      g.fillStyle = '#bfe0f5'; g.fillRect(0, 0, 96, 72);
      g.fillStyle = '#9fd18a'; g.fillRect(0, 50, 96, 22);
      for (const [x, h, c] of [[28, 34, '#3b5ba5'], [50, 38, '#2f7a4a'], [70, 26, '#b8403a']] as const) {
        g.fillStyle = c; g.fillRect(x - 6, 62 - h + 10, 12, h - 10);
        g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(x, 62 - h + 4, 6, 0, Math.PI * 2); g.fill();
      }
    });
    const frame = box(0.95, 0.75, 0.05, rcx + 0.3, P.h + 3.3, rzb + 0.08, glowStd('#5a3a22', 0.3), room);
    frame.rotation.z = 0;
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshStandardMaterial({ map: photo, emissive: '#ffffff', emissiveMap: photo, emissiveIntensity: 0.5 }));
    ph.position.set(rcx + 0.3, P.h + 3.3, rzb + 0.11);
    room.add(ph);
    box(1.2, 0.05, 0.3, rcx - 0.2, P.h + 2.35, rzb + 0.2, shelfWood, room);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({
      roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.35,
      map: tex(64, 32, (g) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#222'; for (const [x, y] of [[10, 10], [32, 18], [54, 8], [20, 26], [44, 28]]) { g.beginPath(); g.arc(x!, y!, 4.5, 0, Math.PI * 2); g.fill(); } }),
    }));
    (ball.material as THREE.MeshStandardMaterial).emissiveMap = (ball.material as THREE.MeshStandardMaterial).map;
    ball.position.set(rcx - 0.5, P.h + 2.55, rzb + 0.22);
    room.add(ball);
    box(0.1, 0.3, 0.1, rcx + 0.1, P.h + 2.53, rzb + 0.22, glowStd('#d4a52a', 0.45, { metalness: 0.4 }), room);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.06, 0.18, 10), glowStd('#d4a52a', 0.45, { metalness: 0.4 }));
    cup.position.set(rcx + 0.1, P.h + 2.77, rzb + 0.22);
    room.add(cup);
    // 창 안쪽: 묶어 둔 커튼 두 폭(초록) + 커튼봉
    for (const sx of [-1, 1]) {
      const c = curtain(0.34, wh + 0.3, '#2f6b4c', '#ffb46a', 0.06);
      c.position.set(wx + sx * (ww / 2 - 0.05), yc + 0.05, hd - T - 0.12);
      room.add(c);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), glowStd('#c9a24a', 0.15));
      tie.position.set(wx + sx * (ww / 2 - 0.05), yc - 0.3, hd - T - 0.1);
      room.add(tie);
    }
    box(ww + 0.6, 0.05, 0.05, wx, wy1 + 0.12, hd - T - 0.08, glowStd('#7a4a2a', 0.3), room);
    group.add(room);
  }

  // ── 베란다: 나무 마루·앞판·난간(계단 자리는 비운다)·세 단 나무 계단·눈 ──
  const deckFront = hd + P.depth;
  const deckW = 2 * hw + 0.3;
  {
    const planks = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: tex(256, 64, (g) => {
        for (let i = 0; i < 8; i++) {
          g.fillStyle = ['#ab7c52', '#a37349', '#b2845a'][i % 3]!;
          g.fillRect(i * 32, 0, 32, 64);
          g.fillStyle = '#6a4a30';
          g.fillRect(i * 32, 0, 2, 64);
        }
      }, [deckW / 2.4, 1]),
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.14, P.depth), [deckWood, deckWood, planks, deckWood, deckWood, deckWood]);
    top.position.set(0, P.h - 0.07, hd + P.depth / 2);
    top.receiveShadow = true;
    group.add(top);
    box(deckW + 0.06, 0.2, 0.1, 0, P.h - 0.1, deckFront + 0.02, deckDark);
    // 마루 밑 격자 가림판
    const lattice = new THREE.MeshStandardMaterial({
      roughness: 1,
      map: tex(64, 64, (g) => {
        g.fillStyle = '#4a3324';
        g.fillRect(0, 0, 64, 64);
        g.strokeStyle = '#c9a57a';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(-8, 72); g.lineTo(72, -8);
        g.moveTo(-8, -8); g.lineTo(72, 72);
        g.stroke();
      }, [deckW / 0.6, 1]),
    });
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(deckW, P.h - 0.2), lattice);
    skirt.position.set(0, (P.h - 0.2) / 2, deckFront + 0.03);
    group.add(skirt);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(P.depth, P.h - 0.2), lattice);
      side.rotation.y = sx * Math.PI / 2;
      side.position.set(sx * deckW / 2, (P.h - 0.2) / 2, hd + P.depth / 2);
      group.add(side);
    }
    // 난간
    const railH = 1.9;
    const stairL = doorX - P.stairHalf, stairR = doorX + P.stairHalf;
    const rail = (a: THREE.Vector3, b: THREE.Vector3) => {
      const len = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const holder = new THREE.Group();
      holder.position.copy(mid);
      holder.rotation.y = yaw;
      group.add(holder);
      box(0.16, 0.12, len + 0.1, 0, railH, 0, trim, holder);
      box(0.1, 0.08, len, 0, 0.35, 0, trim, holder);
      const cap = new THREE.Mesh(roundedBox(0.2, 0.1, len), snow);
      cap.position.set(0, railH + 0.1, 0);
      holder.add(cap);
      const nB = Math.max(1, Math.floor(len / 0.3));
      for (let i = 1; i < nB; i++) box(0.07, railH - 0.35, 0.07, 0, 0.35 + (railH - 0.35) / 2, -len / 2 + (i * len) / nB, trim, holder);
      for (const end of [-1, 1]) {
        box(0.22, railH + 0.2, 0.22, 0, (railH + 0.2) / 2, (end * len) / 2, trim, holder);
        const pc = new THREE.Mesh(roundedBox(0.28, 0.12, 0.28), snow);
        pc.position.set(0, railH + 0.27, (end * len) / 2);
        holder.add(pc);
      }
    };
    const rz = deckFront - 0.1;
    const yb = P.h;
    const lx = -deckW / 2 + 0.1, rx = deckW / 2 - 0.1;
    // 앞쪽(계단 양옆에서 끊는다)
    const midL = (lx + stairL) / 2;
    rail(new THREE.Vector3(lx, yb, rz), new THREE.Vector3(midL, yb, rz));
    rail(new THREE.Vector3(midL, yb, rz), new THREE.Vector3(stairL, yb, rz));
    rail(new THREE.Vector3(stairR, yb, rz), new THREE.Vector3(rx, yb, rz));
    // 옆(집 벽까지)
    for (const x of [lx, rx]) rail(new THREE.Vector3(x, yb, hd + 0.2), new THREE.Vector3(x, yb, rz));
    // 계단(세 단): 마루에서 내려온다
    const tread = P.stairRun / 3;
    for (let i = 0; i < 3; i++) {
      const h = (P.h * (3 - i)) / 4;
      const z = deckFront + tread * (i + 0.5);
      box(2 * P.stairHalf, 0.1, tread + 0.04, doorX, h - 0.05, z, deckWood);
      box(2 * P.stairHalf - 0.1, h - 0.1, 0.06, doorX, (h - 0.1) / 2, z + tread / 2 - 0.03, deckDark);
      // 계단 끝 양쪽에 쌓인 눈(가운데는 비질했다)
      for (const sx of [-1, 1]) {
        const s = new THREE.Mesh(roundedBox(0.45, 0.1, tread * 0.9), snow);
        s.position.set(doorX + sx * (P.stairHalf - 0.25), h + 0.03, z);
        group.add(s);
      }
    }
    for (const sx of [-1, 1]) {
      const sl = box(0.12, 0.3, P.stairRun / Math.cos(Math.atan2(P.h, P.stairRun)) + 0.1, doorX + sx * P.stairHalf, P.h / 2 - 0.05, deckFront + P.stairRun / 2, deckDark);
      sl.rotation.x = Math.atan2(P.h, P.stairRun);
    }
    // 마루 위 눈: 난간 밑으로 들이친 눈이 얕게 쌓였다(문 앞 길은 쓸었다)
    const drift = (len: number, h: number, reach: number, seed: number, x: number, y: number, z: number, rotY: number) => {
      const d = snowDrift(len, h, reach, seed);
      d.position.set(x, y, z);
      d.rotation.y = rotY;
      group.add(d);
    };
    drift(stairL - lx - 0.3, 0.22, 0.6, 1, (lx + stairL) / 2, P.h, rz - 0.02, Math.PI);
    drift(rx - stairR - 0.3, 0.2, 0.55, 2, (stairR + rx) / 2, P.h, rz - 0.02, Math.PI);
    // 베란다 앞(격자 가림판 밑)·집 옆벽 밑: 바람에 몰린 눈
    drift(stairL + deckW / 2 - 0.2, 0.42, 1.3, 3, (-deckW / 2 + stairL) / 2 - 0.1, 0, deckFront + 0.02, 0);
    drift(deckW / 2 - stairR - 0.2, 0.36, 1.1, 4, (stairR + deckW / 2) / 2 + 0.1, 0, deckFront + 0.02, 0);
    for (const sx of [-1, 1]) {
      drift(2 * hd + P.depth - 0.4, 0.5, 1.4, 5 + sx, sx * (deckW / 2 + 0.02), 0, (P.depth - 0.2) / 2, (sx * Math.PI) / 2);
    }
    // 마루 위: 눈삽 하나, 장화 한 켤레
    const shovel = new THREE.Group();
    box(0.06, 1.9, 0.06, 0, 0.95, 0, std('#7a4a2a'), shovel);
    box(0.55, 0.55, 0.05, 0, 0.1, 0.03, std('#c94036'), shovel);
    shovel.position.set(doorX + P.stairHalf + 0.55, P.h, deckFront - 0.35);
    shovel.rotation.set(-0.2, 0.3, 0.12);
    group.add(shovel);
    for (const sx of [0, 0.4]) {
      const boot = new THREE.Group();
      box(0.26, 0.55, 0.26, 0, 0.275, 0, std('#e7b52c'), boot);
      box(0.26, 0.18, 0.45, 0, 0.09, 0.1, std('#e7b52c'), boot);
      boot.position.set(doorR + 0.6 + sx, P.h, hd + 0.4);
      group.add(boot);
    }
  }

  const shade = contactShadow(2 * hw + 2.0, 2 * hd + P.depth + 2.4, 0.3);
  shade.position.z = (P.depth + 0.6) / 2;
  group.add(shade);

  return {
    group,
    setDoor(open) {
      hinge.rotation.y = -Math.max(0, Math.min(1, open)) * 1.75;
    },
    update(t) {
      // 전구: 네 색이 차례로 은은하게 숨쉰다
      for (let k = 0; k < 4; k++) {
        const v = 0.7 + 0.3 * Math.sin(t * 2.2 + k * 1.57);
        bulbMats[k]!.color.copy(bulbBase[k]!).multiplyScalar(v);
      }
    },
  };
}
