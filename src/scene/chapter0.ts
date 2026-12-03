// 0장 화면 소품(직접 제작): 배달지 그림 4종, 썰매 옆 그림 자루·놓는 자리, 골목 입구 길 찾기 표지판, 선물 이름표 카드.
// 그림은 글자 없이 알아보게: 유나네 = 물고기, 수선집 = 단추, 민재네 = 눈사람, 할머니 댁 = 트리 있는 집.
import * as THREE from 'three';
import { warmPool } from './winterLight';
import { COLLECT, type Dest } from '../data/chapter0';

const ACCENT: Record<Dest, string> = { yuna: '#2f6fd0', tailor: '#c8323c', minjae: '#2f9a4a', grandma: '#e0a021' };

/** 배달지 그림을 캔버스에 그린다(가운데 기준, 크기 s) */
export function drawSymbol(g: CanvasRenderingContext2D, dest: Dest, cx: number, cy: number, s: number): void {
  g.save();
  g.translate(cx, cy);
  g.scale(s / 100, s / 100);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#1b2433';
  if (dest === 'yuna') {
    // 물고기: 몸통 + 꼬리 + 눈
    g.fillStyle = '#4a9be8';
    g.beginPath();
    g.ellipse(-6, 0, 30, 19, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(20, 0);
    g.lineTo(42, -18);
    g.lineTo(42, 18);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#1b2433';
    g.beginPath();
    g.arc(-22, -4, 4, 0, 7);
    g.fill();
  } else if (dest === 'tailor') {
    // 단추: 큰 원 + 테두리 + 구멍 넷
    g.fillStyle = '#e0505a';
    g.beginPath();
    g.arc(0, 0, 36, 0, 7);
    g.fill();
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 26, 0, 7);
    g.stroke();
    g.fillStyle = '#1b2433';
    for (const [x, y] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
      g.beginPath();
      g.arc(x!, y!, 5, 0, 7);
      g.fill();
    }
  } else if (dest === 'minjae') {
    // 눈사람: 몸 둘 + 눈 + 코 + 목도리
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(0, 18, 24, 0, 7);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, -20, 17, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#2f9a4a';
    g.fillRect(-18, -6, 36, 8);
    g.fillStyle = '#1b2433';
    for (const x of [-6, 6]) {
      g.beginPath();
      g.arc(x, -23, 3, 0, 7);
      g.fill();
    }
    g.fillStyle = '#f08a24';
    g.beginPath();
    g.moveTo(0, -19);
    g.lineTo(12, -16);
    g.lineTo(0, -14);
    g.fill();
  } else {
    // 트리 있는 집: 지붕 + 벽 + 문 + 옆의 작은 트리
    g.fillStyle = '#d99a4a';
    g.fillRect(-34, -4, 40, 34);
    g.strokeRect(-34, -4, 40, 34);
    g.fillStyle = '#b3402e';
    g.beginPath();
    g.moveTo(-40, -2);
    g.lineTo(-14, -30);
    g.lineTo(12, -2);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#5a3620';
    g.fillRect(-20, 10, 12, 20);
    g.fillStyle = '#2f8a3e';
    g.beginPath();
    g.moveTo(28, -26);
    g.lineTo(44, 14);
    g.lineTo(12, 14);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#ffd84a';
    g.beginPath();
    g.arc(28, -28, 5, 0, 7);
    g.fill();
    g.fillStyle = '#6b4428';
    g.fillRect(25, 14, 6, 14);
  }
  g.restore();
}

function canvasTexture(draw: (g: CanvasRenderingContext2D, n: number) => void, n = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  draw(c.getContext('2d')!, n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 흰 카드 + 색 테두리 + 그림(이름표·표지판에 같이 쓴다) */
export function symbolCard(dest: Dest): THREE.CanvasTexture {
  return canvasTexture((g, n) => {
    g.fillStyle = '#fffdf6';
    g.strokeStyle = ACCENT[dest];
    g.lineWidth = n * 0.06;
    const r = n * 0.14;
    const m = n * 0.06;
    g.beginPath();
    if (typeof g.roundRect === 'function') g.roundRect(m, m, n - 2 * m, n - 2 * m, r);
    else g.rect(m, m, n - 2 * m, n - 2 * m); // 오래된 브라우저
    g.fill();
    g.stroke();
    drawSymbol(g, dest, n / 2, n / 2, n * 0.62);
  });
}

export interface MarkerView {
  root: THREE.Group;
  /** 선물을 모으는 곳에 놓으면 구역이 잠깐 빛난다 */
  flash(): void;
  /** 모으는 곳 보이기(프롤로그: 썰매가 떨어진 뒤에 나타난다) */
  showMats(on: boolean): void;
  /** 누가 짐(선물·재봉틀)을 들고 있거나 재봉틀만 남았을 때: 테두리 빛이 숨쉬듯 */
  hint(on: boolean): void;
  /** 다 모았다: 깔개가 환해지고 반짝이가 피어오른다 */
  celebrate(): void;
  update(dt: number): void;
}

/** 천 자루(불룩하고 울퉁불퉁 + 묶인 목 위로 벌어진 주름 + 색 끈). 원점은 바닥 가운데, 높이 약 1 m */
export function createSack(accent: string, seed = 1): THREE.Group {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: '#a77a4e', roughness: 1, flatShading: true });
  const geo = new THREE.SphereGeometry(0.45, 14, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const pinch = y > 0.1 ? 1 - Math.min(1, (y - 0.1) / 0.34) * 0.76 : 1;
    const bump = 1 + 0.07 * Math.sin(x * 17 + z * 7 + seed) * Math.cos(z * 13 - y * 9 + seed * 2);
    pos.setXYZ(i, x * pinch * bump, y < -0.32 ? -0.32 - (y + 0.32) * 0.3 : y, z * pinch * bump);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, cloth);
  body.position.y = 0.36;
  g.add(body);
  const ruffle = new THREE.CylinderGeometry(0.17, 0.07, 0.2, 12, 1, true);
  const rp = ruffle.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) if (rp.getY(i) > 0) rp.setY(i, rp.getY(i) + 0.045 * Math.sin(Math.atan2(rp.getZ(i), rp.getX(i)) * 6));
  ruffle.computeVertexNormals();
  const top = new THREE.Mesh(ruffle, new THREE.MeshStandardMaterial({ color: '#a77a4e', roughness: 1, flatShading: true, side: THREE.DoubleSide }));
  top.position.y = 0.9;
  g.add(top);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 6, 14), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.6 }));
  tie.rotation.x = Math.PI / 2;
  tie.name = 'sackTie';
  tie.position.y = 0.79;
  g.add(tie);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/**
 * 트리 앞 모으는 곳: 트리 아래 선물을 두는 **빨간 성탄 깔개**(금빛 두 줄 테두리·작은 별 무늬·짧은 술) + 네 귀퉁이 작은 등불 + 바닥의 따뜻한 빛.
 * 그림·글자 없음. 놓을 때마다 깔개가 잠깐 금빛으로 빛나고, 누가 짐을 들고 있으면 테두리 빛이 숨쉬듯 커졌다 작아진다.
 * 다 모으면 깔개가 금빛으로 환해지고 반짝이가 피어오른다.
 */
export function createMarkers(): MarkerView {
  const root = new THREE.Group();
  const mats: THREE.Object3D[] = [];
  const W = COLLECT.ha * 2, D = COLLECT.hb * 2;
  // 모으는 곳 좌표계: 긴 변(a)이 COLLECT.yaw 쪽
  const zone = new THREE.Group();
  zone.position.set(COLLECT.x, 0, COLLECT.z);
  zone.rotation.y = COLLECT.yaw - Math.PI / 2;
  root.add(zone);

  // 깔개(정사각 캔버스에 가로로 긴 깔개를 그려 W×W 판에 붙인다)
  const tex = canvasTexture((g, n) => {
    const h = n * (D / W);
    const y0 = (n - h) / 2;
    const fr = n * 0.03; // 술 길이
    const x0 = fr, x1 = n - fr;
    // 술(짧은 변)
    g.strokeStyle = '#e9d39a';
    g.lineWidth = n * 0.004;
    for (let y = y0 + h * 0.08; y < y0 + h * 0.92; y += n * 0.012) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(x0 + 2, y); g.stroke();
      g.beginPath(); g.moveTo(n, y); g.lineTo(x1 - 2, y); g.stroke();
    }
    // 바탕: 짙은 빨강 + 가운데가 조금 밝게
    const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.5);
    grad.addColorStop(0, '#b52a2a');
    grad.addColorStop(1, '#801b1e');
    g.fillStyle = grad;
    g.beginPath(); g.roundRect(x0, y0, x1 - x0, h, n * 0.02); g.fill();
    // 금빛 두 줄 테두리
    g.strokeStyle = '#f2c55c';
    g.lineWidth = n * 0.012;
    g.beginPath(); g.roundRect(x0 + n * 0.025, y0 + n * 0.025, x1 - x0 - n * 0.05, h - n * 0.05, n * 0.015); g.stroke();
    g.lineWidth = n * 0.005;
    g.beginPath(); g.roundRect(x0 + n * 0.05, y0 + n * 0.05, x1 - x0 - n * 0.1, h - n * 0.1, n * 0.01); g.stroke();
    // 작은 별 무늬(엇갈려)
    const star = (cx: number, cy: number, r: number) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.45 : r;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    g.fillStyle = 'rgba(242,197,92,0.55)';
    const cols = 9, rows = 4;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if ((r + c) % 2) continue;
        star(x0 + n * 0.09 + ((x1 - x0 - n * 0.18) * c) / (cols - 1), y0 + n * 0.085 + ((h - n * 0.17) * r) / (rows - 1), n * 0.012);
      }
  }, 1024);
  tex.anisotropy = 4;
  const rugMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22, depthWrite: false,
    // 바닥 돌판 얼룩(polygonOffset -1)이 비스듬한 사진기에서 깔개 위로 비치지 않게 더 앞으로
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.3, W + 0.3), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.034; // 다진 눈 얼룩(바닥 무늬)보다 위
  rug.renderOrder = 4;
  zone.add(rug);
  mats.push(rug);

  // 바닥 빛(깔개 둘레를 따뜻하게)
  const pool = warmPool(1);
  pool.scale.set(W * 0.75, D * 1.05, 1);
  pool.position.y = 0.012;
  (pool.material as THREE.MeshBasicMaterial).opacity = 0.75;
  zone.add(pool);
  mats.push(pool);

  // 테두리 빛(짐을 들고 있으면 숨쉬듯) · 놓을 때 번쩍
  const edgeTex = canvasTexture((g, n) => {
    const h = n * ((D + 0.5) / (W + 0.5));
    const y0 = (n - h) / 2;
    g.strokeStyle = 'rgba(255,220,120,1)';
    g.lineWidth = n * 0.03;
    g.shadowColor = 'rgba(255,210,110,1)';
    g.shadowBlur = n * 0.03;
    g.beginPath(); g.roundRect(n * 0.03, y0 + n * 0.03, n * 0.94, h - n * 0.06, n * 0.05); g.stroke();
  }, 512);
  const edgeMat = new THREE.MeshBasicMaterial({ map: edgeTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.5, W + 0.5), edgeMat);
  edge.rotation.x = -Math.PI / 2;
  edge.position.y = 0.04;
  edge.renderOrder = 5;
  zone.add(edge);
  mats.push(edge);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W, D), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.042;
  glow.renderOrder = 5;
  zone.add(glow);
  mats.push(glow);

  // 네 귀퉁이 작은 등불(눈 위에 놓인 유리 등, 충돌 없음)
  const lampGlass = new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffc964', emissiveIntensity: 1.1, roughness: 0.4 });
  const lampFrame = new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.6, metalness: 0.3 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const l = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), lampFrame);
      base.position.y = 0.02;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), lampGlass);
      glass.position.y = 0.14;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.09, 4), lampFrame);
      cap.position.y = 0.285;
      cap.rotation.y = Math.PI / 4;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12), lampFrame);
      ring.position.y = 0.34;
      l.add(base, glass, cap, ring);
      const lp = warmPool(0.55);
      lp.position.y = 0.014;
      l.add(lp);
      l.position.set(sx * (W / 2 + 0.28), 0, sz * (D / 2 + 0.22));
      zone.add(l);
      mats.push(l);
    }

  // 다 모았을 때 피어오르는 반짝이
  const SP = 40;
  const spPos = new Float32Array(SP * 3);
  const spSeed = Array.from({ length: SP }, (_, i) => ({ x: ((i * 37) % 97) / 97 - 0.5, z: ((i * 61) % 89) / 89 - 0.5, t: ((i * 13) % 29) / 29 }));
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparkles = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: '#ffe9a8', size: 0.12, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparkles.frustumCulled = false;
  zone.add(sparkles);

  let flashT = 0;
  let hintOn = false;
  let hintK = 0;
  let done = 0; // 0 → 1: 다 모음
  let clock = 0;
  return {
    root,
    flash() {
      flashT = 1.1;
    },
    hint(on) {
      hintOn = on;
    },
    celebrate() {
      if (done === 0) done = 0.001;
    },
    showMats(on) {
      for (const o of mats) o.visible = on;
      sparkles.visible = on;
    },
    update(dt) {
      clock += dt;
      flashT = Math.max(0, flashT - dt);
      hintK += ((hintOn ? 1 : 0) - hintK) * Math.min(1, dt * 4);
      if (done > 0) done = Math.min(1, done + dt / 1.2);
      const breathe = 0.5 + 0.5 * Math.sin(clock * 3.2);
      edgeMat.opacity = Math.max(0.28 + 0.12 * Math.sin(clock * 1.3), hintK * (0.45 + 0.5 * breathe), done * (0.8 + 0.2 * breathe));
      glowMat.opacity = Math.max(flashT > 0 ? 0.16 + 0.2 * Math.abs(Math.sin(flashT * 7)) : 0, done * 0.22);
      rugMat.emissiveIntensity = 0.22 + done * 0.35;
      lampGlass.emissiveIntensity = 1.1 + 0.15 * Math.sin(clock * 2.1) + done * 0.8;
      const sm = sparkles.material as THREE.PointsMaterial;
      sm.opacity = done * 0.95;
      if (done > 0) {
        for (let i = 0; i < SP; i++) {
          const q = spSeed[i]!;
          const u = (q.t + clock * 0.35) % 1;
          spPos[i * 3] = q.x * W * 0.9 + Math.sin(clock * 2 + i) * 0.05;
          spPos[i * 3 + 1] = 0.1 + u * 1.6;
          spPos[i * 3 + 2] = q.z * D * 0.9;
        }
        spGeo.attributes.position!.needsUpdate = true;
      }
    },
  };
}

/** 선물 위에 떠 있는 그림 이름표 */
export function createTag(dest: Dest): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: symbolCard(dest), depthTest: false }));
  s.scale.set(0.72, 0.72, 1);
  s.renderOrder = 5;
  return s;
}

/**
 * 썰매에서 떨어진 물건이 눈 위를 튕기며 미끄러진 자국(연출 가이드 §4·§7).
 * 썰매 쪽은 깊게 파였다가 물건 쪽으로 갈수록 얕아진다 → 자국 끝을 보면 주울 물건이 있다.
 */
export function createSkidTrails(from: { x: number; z: number }, to: readonly { x: number; z: number }[]): THREE.Group {
  const root = new THREE.Group();
  const tex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 32;
    const g = c.getContext('2d')!;
    // 가로 = 자국 길이(왼쪽 = 썰매 쪽). 튕긴 자리(타원 홈) 사이를 가는 긁힌 줄이 잇는다
    for (let i = 0; i < 7; i++) {
      const u = 14 + i * 34 + (i % 2) * 6;
      const a = 0.85 - i * 0.09;
      g.fillStyle = `rgba(120,140,175,${a.toFixed(2)})`;
      g.beginPath();
      g.ellipse(u, 16 + ((i * 5) % 7) - 3, 11 - i * 0.8, 7 - i * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(120,140,175,0.45)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(8, 14);
    g.lineTo(250, 17);
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  for (const p of to) {
    const dx = p.x - from.x, dz = p.z - from.z, d = Math.hypot(dx, dz);
    const start = 1.8; // 썰매 몸체 밑에서 시작하지 않게
    const len = d - start - 0.6;
    if (len < 1) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(dz, dx); // 평면의 +x를 (dx, dz) 쪽으로
    const mid = start + len / 2;
    m.position.set(from.x + (dx / d) * mid, 0.008, from.z + (dz / d) * mid);
    m.userData.flat = true;
    root.add(m);
  }
  return root;
}
