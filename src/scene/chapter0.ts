// 0장 화면 소품(직접 제작): 배달지 그림 4종, 썰매 옆 그림 자루·놓는 자리, 골목 입구 길 찾기 표지판, 선물 이름표 카드.
// 그림은 글자 없이 알아보게: 유나네 = 물고기, 수선집 = 단추, 민재네 = 눈사람, 할머니 댁 = 트리 있는 집.
import * as THREE from 'three';
import { ALLEY_SIGNS, COLLECT, type Dest } from '../data/chapter0';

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
  /** 모으는 곳·골목 표지판 보이기(프롤로그: 썰매가 떨어진 뒤에 나타난다) */
  showMats(on: boolean): void;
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
 * 트리 앞 모으는 곳: 눈 위에 점선으로 둘린 둥근 모서리 직사각형(안쪽은 다진 눈처럼 살짝 밝게). 그림·글자 없음.
 * 놓을 때마다 테두리가 잠깐 금빛으로 빛난다. 골목 입구 그림 표지판(길 찾기)도 여기서 만든다.
 */
export function createMarkers(): MarkerView {
  const root = new THREE.Group();
  const mats: THREE.Object3D[] = [];
  const W = COLLECT.ha * 2, D = COLLECT.hb * 2;
  const tex = canvasTexture((g, n) => {
    const h = n * (D / W);
    const y0 = (n - h) / 2;
    const r = h * 0.28;
    const rr = (inset: number) => {
      g.beginPath();
      g.roundRect(inset, y0 + inset, n - inset * 2, h - inset * 2, r);
    };
    g.fillStyle = 'rgba(255,253,246,0.35)';
    rr(n * 0.02);
    g.fill();
    g.strokeStyle = 'rgba(255,214,120,0.95)';
    g.lineWidth = n * 0.018;
    g.setLineDash([n * 0.05, n * 0.032]);
    rr(n * 0.025);
    g.stroke();
  }, 512);
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  zone.rotation.x = -Math.PI / 2;
  zone.rotation.z = COLLECT.yaw - Math.PI / 2;
  zone.position.set(COLLECT.x, 0.016, COLLECT.z);
  root.add(zone);
  mats.push(zone);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.2, D + 0.2), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.rotation.z = COLLECT.yaw - Math.PI / 2;
  glow.position.set(COLLECT.x, 0.02, COLLECT.z);
  root.add(glow);
  let flashT = 0;
  // 길 찾기: 골목 입구 그림 표지판(기둥 + 그림판, 판정 없음)
  for (const a of ALLEY_SIGNS) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 8), new THREE.MeshStandardMaterial({ color: '#6b4428', roughness: 0.9 }));
    pole.position.set(a.x, 0.95, a.z);
    root.add(pole);
    const board = new THREE.Sprite(new THREE.SpriteMaterial({ map: symbolCard(a.dest) }));
    board.scale.set(1.15, 1.15, 1);
    board.position.set(a.x, 2.25, a.z);
    root.add(board);
    mats.push(pole, board);
  }
  return {
    root,
    flash() {
      flashT = 1.1;
    },
    showMats(on) {
      for (const o of mats) o.visible = on;
      glow.visible = on;
    },
    update(dt) {
      flashT = Math.max(0, flashT - dt);
      glowMat.opacity = flashT > 0 ? 0.18 + 0.22 * Math.abs(Math.sin(flashT * 7)) : 0;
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
