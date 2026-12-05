// 5·6장 소품: 산타 얼굴이 수놓인 빨간 양말, 요정들의 배달 가방, 빛으로 그려지는 선물 넷(스케치북·작은 재봉틀·축구공·별 단 트리),
// 스노글로브(유리 안 눈발 + 유나가 스케치북을 펴는 모습, 받침 위 하얀 뼈다귀는 6장 끝에 처음 보인다).
import * as THREE from 'three';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 수놓은 산타 얼굴(양말 앞면) */
function santaFace(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  g.fillStyle = '#f1c9a5';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(cx, cy + r * 0.55, r * 1.05, r * 0.75, 0, 0, Math.PI);
  g.fill();
  g.fillStyle = '#d23a3a';
  g.beginPath();
  g.moveTo(cx - r * 1.05, cy - r * 0.35);
  g.quadraticCurveTo(cx, cy - r * 2.3, cx + r * 1.2, cy - r * 0.9);
  g.lineTo(cx + r * 1.05, cy - r * 0.35);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(cx - r * 1.1, cy - r * 0.5, r * 2.2, r * 0.32);
  g.beginPath();
  g.arc(cx + r * 1.25, cy - r * 0.95, r * 0.22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1b1b1b';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.arc(cx + sx * r * 0.35, cy - r * 0.05, r * 0.11, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#e7967f';
  g.beginPath();
  g.arc(cx, cy + r * 0.18, r * 0.16, 0, Math.PI * 2);
  g.fill();
  // 바느질 땀(수놓은 느낌)
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.setLineDash([4, 4]);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
}

/**
 * 산타 얼굴이 수놓인 빨간 양말(원점 = 바닥, 앞 = +z, 발끝 = +x). 다리·뒤꿈치·발·흰 발끝과 뒤꿈치 덧댐·폭신한 흰 목·거는 고리,
 * 앞면에 수놓은 얼굴 조각. setOpen: 입구를 벌린다(안은 텅 빈 어둠). mouth: 입구 가운데(보푸라기가 떨어지는 자리)
 */
export function createStocking(): { group: THREE.Group; setOpen(k: number): void; mouth: THREE.Object3D } {
  const g = new THREE.Group();
  const red = std('#c42b30', { roughness: 0.95 });
  const white = std('#f6f3ea', { roughness: 1 });
  const D = 0.6; // 앞뒤로 납작하게
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.72, 20), red);
  leg.scale.z = D;
  leg.position.y = 0.6;
  g.add(leg);
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12), red);
  heel.scale.z = D;
  heel.position.y = 0.25;
  g.add(heel);
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 16), red);
  foot.rotation.z = Math.PI / 2;
  foot.scale.z = D;
  foot.position.set(0.2, 0.18, 0);
  g.add(foot);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), white);
  toe.rotation.z = -Math.PI / 2;
  toe.scale.set(1, 0.8, D * 1.04);
  toe.position.set(0.41, 0.18, 0);
  g.add(toe);
  const heelPatch = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), white);
  heelPatch.rotation.z = Math.PI / 2;
  heelPatch.scale.set(1, 0.55, D * 1.04);
  heelPatch.position.set(-0.04, 0.24, 0);
  g.add(heelPatch);
  // 폭신한 흰 목: 통 + 위아래 둥근 테
  const cuff = new THREE.Group();
  cuff.position.y = 1.04;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.245, 0.2, 22, 1, true), std('#f6f3ea', { roughness: 1, side: THREE.DoubleSide }));
  cuff.add(band);
  for (const y of [-0.1, 0.1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 26), white);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    cuff.add(rim);
  }
  cuff.scale.z = D;
  g.add(cuff);
  // 거는 고리(뒤쪽 목에)
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 6, 14), std('#e9c35a', { metalness: 0.4, roughness: 0.5 }));
  loop.position.set(-0.2, 1.2, 0);
  loop.rotation.y = Math.PI / 2;
  g.add(loop);
  // 수놓은 얼굴(앞면 조각)
  const face = canvasTex(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    santaFace(c, 128, 150, 56);
  });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: face, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
  patch.position.set(0, 0.66, 0.2 * D + 0.012);
  g.add(patch);
  // 입구 안쪽(벌리면 텅 빈 어둠이 보인다)
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.24, 22), new THREE.MeshBasicMaterial({ color: '#1a0709' }));
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 1.1;
  inside.scale.set(1, D, 1);
  g.add(inside);
  const mouth = new THREE.Object3D();
  mouth.position.y = 1.12;
  g.add(mouth);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: '#1b2433', transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.1, 0.01, 0);
  g.add(shadow);
  return {
    group: g,
    mouth,
    setOpen(k) {
      const z = D * (1 + 0.75 * k);
      cuff.scale.set(1 + 0.1 * k, 1, z);
      inside.scale.set(1 + 0.08 * k, z * 0.95, 1);
      shadow.visible = g.position.y < 0.05;
    },
  };
}

/** 요정들의 배달 가방(갈색 가죽 + 덮개 + 띠). setOpen: 덮개가 젖혀지고 안에서 빛이 샌다 */
export function createBag(): { group: THREE.Group; setOpen(k: number): void; mouth: THREE.Object3D } {
  const g = new THREE.Group();
  const leather = std('#8a5a3a');
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.36), leather);
  body.position.y = 0.25;
  g.add(body);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 6, 20, Math.PI), std('#5a3a24'));
  strap.position.y = 0.5;
  g.add(strap);
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.5, -0.18);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.4), std('#7a4a2e'));
  flap.position.set(0, 0, 0.2);
  hinge.add(flap);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.03), std('#e0b021', { metalness: 0.5, roughness: 0.4 }));
  buckle.position.set(0, -0.04, 0.4);
  hinge.add(buckle);
  g.add(hinge);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.3), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.51;
  g.add(glow);
  const mouth = new THREE.Object3D();
  mouth.position.y = 0.55;
  g.add(mouth);
  return {
    group: g,
    mouth,
    setOpen(k) {
      hinge.rotation.x = -k * 2.2;
      glowMat.opacity = 0.9 * k;
    },
  };
}

// ── 선물 모양의 빛 ──────────────────────────────────────

const lightMat = () =>
  new THREE.LineBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });

/** 도형의 모서리를 빛 선으로(그려지는 진행은 drawRange) */
function edges(geo: THREE.BufferGeometry, m: THREE.LineBasicMaterial, at?: THREE.Vector3, rot?: THREE.Euler): THREE.LineSegments {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), m);
  if (at) l.position.copy(at);
  if (rot) l.rotation.copy(rot);
  return l;
}

export type GiftLightKind = 'sketchbook' | 'sewing' | 'ball' | 'tree';

export interface GiftLight {
  group: THREE.Group;
  /** 그려지는 진행(0~1) */
  setDraw(k: number): void;
  /** 밝기(0~1) */
  setGlow(k: number): void;
  /** 스케치북 책장 넘기기(시간) */
  flip(t: number): void;
}

export function createGiftLight(kind: GiftLightKind): GiftLight {
  const g = new THREE.Group();
  const m = lightMat();
  const lines: THREE.LineSegments[] = [];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  let page: THREE.Object3D | null = null;
  if (kind === 'sketchbook') {
    lines.push(edges(new THREE.BoxGeometry(0.5, 0.03, 0.36), m, V(-0.26, 0, 0)));
    lines.push(edges(new THREE.BoxGeometry(0.5, 0.03, 0.36), m, V(0.26, 0, 0)));
    // 넘어가는 책장(가운데 등을 축으로)
    const hinge = new THREE.Group();
    const leaf = edges(new THREE.PlaneGeometry(0.48, 0.34), m, V(0.25, 0.02, 0), new THREE.Euler(-Math.PI / 2, 0, 0));
    hinge.add(leaf);
    g.add(hinge);
    page = hinge;
    // 고래 낙서(작은 곡선)
    const curve = new THREE.EllipseCurve(0, 0, 0.12, 0.06, 0, Math.PI * 1.7, false, 0);
    const pts = curve.getPoints(24).map((p) => V(-0.26 + p.x, 0.03, p.y));
    lines.push(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.flatMap((p, i) => (i ? [pts[i - 1]!, p] : []))), m));
  } else if (kind === 'sewing') {
    lines.push(edges(new THREE.BoxGeometry(0.6, 0.1, 0.3), m, V(0, 0.05, 0)));
    lines.push(edges(new THREE.BoxGeometry(0.12, 0.34, 0.2), m, V(0.2, 0.27, 0)));
    lines.push(edges(new THREE.BoxGeometry(0.46, 0.1, 0.18), m, V(0.02, 0.44, 0)));
    lines.push(edges(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), m, V(-0.18, 0.31, 0)));
    lines.push(edges(new THREE.TorusGeometry(0.09, 0.012, 4, 14), m, V(0.29, 0.32, 0), new THREE.Euler(0, Math.PI / 2, 0)));
  } else if (kind === 'ball') {
    lines.push(edges(new THREE.IcosahedronGeometry(0.24, 1), m, V(0, 0.24, 0)));
    lines.push(edges(new THREE.TorusGeometry(0.25, 0.01, 4, 24), m, V(0, 0.24, 0), new THREE.Euler(Math.PI / 2, 0, 0)));
  } else {
    for (const [y, r, h] of [[0.1, 0.32, 0.36], [0.32, 0.25, 0.32], [0.52, 0.17, 0.28]] as const) lines.push(edges(new THREE.ConeGeometry(r, h, 8), m, V(0, y + h / 2, 0)));
    lines.push(edges(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 6), m, V(0, 0.05, 0)));
    // 꼭대기 별
    const star: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.04 : 0.09;
      star.push(V(Math.cos(a) * r, 0.86 + Math.sin(a) * r, 0));
    }
    lines.push(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(star.flatMap((p, i) => (i ? [star[i - 1]!, p] : []))), m));
  }
  for (const l of lines) g.add(l);
  // 반짝이 가루
  const dots: number[] = [];
  for (let i = 0; i < 40; i++) dots.push((Math.random() - 0.5) * 0.8, Math.random() * 0.8, (Math.random() - 0.5) * 0.6);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
  const pm = new THREE.PointsMaterial({ color: '#fff6c8', size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  g.add(new THREE.Points(pg, pm));
  const counts = lines.map((l) => l.geometry.attributes.position!.count);
  return {
    group: g,
    setDraw(k) {
      lines.forEach((l, i) => l.geometry.setDrawRange(0, Math.floor(counts[i]! * Math.min(1, Math.max(0, k)))));
      if (page) page.visible = k > 0.95;
    },
    setGlow(k) {
      m.opacity = k;
      pm.opacity = 0.8 * k;
    },
    flip(t) {
      if (page) page.rotation.z = Math.PI * (0.5 - 0.5 * Math.cos(t * 5.5)) * 0.95;
    },
  };
}

// ── 스노글로브 ──────────────────────────────────────────

export interface Snowglobe {
  group: THREE.Group;
  /** 유리 안 눈(시간), 유나 모습 보이기(0~1) */
  update(t: number, glimpse: number): void;
  /** 받침 위 하얀 뼈다귀(6장 끝에 처음 보인다) */
  bone: THREE.Object3D;
  /** 유리 안 그림 바꾸기(6장 회상): 그리는 함수 */
  setInside(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): void;
}

/** 손바닥 크기 스노글로브(원점 = 받침 바닥, 키 약 0.42) */
export function createSnowglobe(): Snowglobe {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.1, 24), std('#7a4a2e', { roughness: 0.6 }));
  base.position.y = 0.05;
  g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 6, 24), std('#e0b021', { metalness: 0.6, roughness: 0.35 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.1;
  g.add(rim);
  // 유리 안 그림(바라보는 쪽을 향한다)
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.14, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
  inside.position.y = 0.26;
  g.add(inside);
  const snowCount = 60;
  const sp: number[] = [];
  for (let i = 0; i < snowCount; i++) sp.push(0, 0, 0);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.018, transparent: true, opacity: 0.95, depthWrite: false }));
  snow.position.y = 0.26;
  g.add(snow);
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 28, 20),
    new THREE.MeshStandardMaterial({ color: '#dff0ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  );
  glass.position.y = 0.26;
  g.add(glass);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }));
  shine.position.set(-0.07, 0.35, 0.11);
  g.add(shine);
  // 받침 위 하얀 뼈다귀(처음엔 숨김)
  const bone = new THREE.Group();
  const white = std('#f6f3ea', { roughness: 0.6 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), white);
  shaft.rotation.z = Math.PI / 2;
  bone.add(shaft);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), white);
      knob.position.set(sx * 0.042, 0, sz * 0.01);
      bone.add(knob);
    }
  bone.position.set(0.09, 0.115, 0.1);
  bone.rotation.y = 0.6;
  bone.visible = false;
  g.add(bone);
  let drawn = false;
  const r = (i: number) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
  return {
    group: g,
    bone,
    setInside(draw) {
      const c = cv.getContext('2d')!;
      c.clearRect(0, 0, 256, 256);
      draw(c, 256, 256);
      tex.needsUpdate = true;
      drawn = true;
    },
    update(t, glimpse) {
      const p = sg.attributes.position! as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        const fall = (r(i) * 0.3 - t * (0.04 + r(i + 7) * 0.04)) % 0.3;
        const y = 0.13 - ((fall + 0.3) % 0.3);
        const a = r(i + 3) * Math.PI * 2 + t * 0.4;
        const rr = r(i + 5) * 0.13;
        p.setXYZ(i, Math.cos(a) * rr, y + 0.02, Math.sin(a) * rr);
      }
      p.needsUpdate = true;
      (inside.material as THREE.MeshBasicMaterial).opacity = drawn ? glimpse : 0;
    },
  };
}

/** 유리 안: 눈 내리는 창가에서 유나가 스케치북을 펴는 모습(노란 소매, 사람 에셋이 오기 전 그림) */
export function drawYunaGlimpse(g: CanvasRenderingContext2D, w: number, h: number, open: number): void {
  const grd = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,236,190,0.95)');
  grd.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // 유나(동그란 얼굴·노란 소매)
  g.fillStyle = '#f1c9a5';
  g.beginPath();
  g.arc(w * 0.5, h * 0.36, w * 0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3a2418';
  g.beginPath();
  g.arc(w * 0.5, h * 0.33, w * 0.105, Math.PI, 0);
  g.fill();
  g.fillStyle = '#f0c020';
  g.fillRect(w * 0.36, h * 0.47, w * 0.28, h * 0.22);
  // 스케치북(펼쳐진다)
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#d23a3a';
  g.lineWidth = 4;
  const bw = w * 0.2;
  g.fillRect(w * 0.5 - bw * open, h * 0.6, bw * open, h * 0.14);
  g.fillRect(w * 0.5, h * 0.6, bw, h * 0.14);
  g.strokeRect(w * 0.5 - bw * open, h * 0.6, bw * (1 + open), h * 0.14);
}

// ── 5장 출발 준비 소품(2026-12-04) ──────────────────────────────────────────
/**
 * 썰매 방울 꾸러미: 붉은 가죽 띠에 금방울 다섯. 바닥에 둘 때는 둥글게 말려 있고, 걸면 띠가 펴져 늘어진다.
 * 원점 = 띠 가운데. setHung(k): 0 말림(바닥) → 1 펴짐(고리에 걸림), ring(t): 흔들림
 */
export function createBells(): { group: THREE.Group; setHung(k: number): void; ring(t: number, amp: number): void } {
  const g = new THREE.Group();
  const leather = std('#8e2a2a', { roughness: 0.7 });
  const gold = std('#e2b83a', { metalness: 0.75, roughness: 0.28 });
  const dark = new THREE.MeshBasicMaterial({ color: '#3a2a10' });
  const n = 5;
  const parts: { strap: THREE.Mesh; bell: THREE.Group }[] = [];
  for (let i = 0; i < n; i++) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.07), leather);
    g.add(strap);
    const bell = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), gold);
    bell.add(ball);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.02), dark);
    slit.position.set(0, -0.03, 0.068);
    bell.add(slit);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.03, 8), gold);
    cap.position.y = 0.08;
    bell.add(cap);
    g.add(bell);
    parts.push({ strap, bell });
  }
  let hungK = 0;
  const place = (t: number, amp: number) => {
    parts.forEach(({ strap, bell }, i) => {
      const u = i / (n - 1) - 0.5;
      // 말림: 바닥에 둥글게 / 걸림: 고리 양쪽으로 살짝 늘어진 줄
      const a = u * Math.PI * 1.6;
      const coil = new THREE.Vector3(Math.sin(a) * 0.22, 0.04, Math.cos(a) * 0.22 - 0.1);
      const hang = new THREE.Vector3(u * 0.95, -0.18 * (1 - 4 * u * u) - 0.02, 0);
      const p = coil.lerp(hang, hungK);
      const sw = Math.sin(t * 9 + i * 1.3) * amp;
      strap.position.copy(p);
      strap.rotation.set(0, (1 - hungK) * (a + Math.PI / 2), hungK * (-u * 0.6));
      bell.position.set(p.x + sw * 0.03, p.y - 0.06 * hungK - 0.03 * (1 - hungK), p.z + 0.04 * hungK);
      bell.rotation.z = sw * 0.5;
    });
  };
  place(0, 0);
  return {
    group: g,
    setHung(k) {
      hungK = k;
      place(0, 0);
    },
    ring(t, amp) {
      place(t, amp);
    },
  };
}

/**
 * 빈 자루(산타의 큰 배달 자루, 비어서 납작하게 주저앉았다): 원점 = 바닥 가운데.
 * set(lift, sag): lift 0~1 들어 올려지며 흔들림(함께 싣기 진행), sag 0 주저앉음 → 1 실려서 둥글게
 */
export function createSack(): { group: THREE.Group; set(lift: number, full: number): void } {
  const g = new THREE.Group();
  const cloth = std('#8a6440', { roughness: 1, flatShading: true });
  const inner = new THREE.Group();
  g.add(inner);
  // 몸통: 울퉁불퉁한 큰 공(천 주름) → 비면 옆으로 퍼져 주저앉는다
  const geo = new THREE.SphereGeometry(0.62, 18, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + 0.06 * Math.sin(x * 9 + z * 5) + 0.05 * Math.cos(y * 11 + x * 3);
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, cloth);
  inner.add(body);
  // 묶은 목: 끈 위로 천이 접혀 나온다
  const top = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.26, 10), cloth);
  neck.position.y = 0.13;
  top.add(neck);
  const frill = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.22, 9, 1, true), std('#7a5636', { roughness: 1, side: THREE.DoubleSide, flatShading: true }));
  frill.rotation.x = Math.PI;
  frill.position.y = 0.33;
  top.add(frill);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 14), std('#c9a35a'));
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 0.22;
  top.add(tie);
  inner.add(top);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 18), new THREE.MeshBasicMaterial({ color: '#1b2433', transparent: true, opacity: 0.2, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  g.add(shadow);
  return {
    group: g,
    set(lift, full) {
      const sy = 0.62 + 0.38 * full; // 빈 자루는 낮고 넓다
      const sx = 1.25 - 0.3 * full;
      body.scale.set(sx, sy, sx * 0.9);
      body.position.y = 0.62 * sy;
      top.position.set(0.18 * (1 - full), 1.2 * sy - 0.02, 0);
      top.rotation.z = -0.9 * (1 - full);
      // 함께 들면 들썩
      inner.position.y = Math.max(0, Math.sin(lift * 30)) * 0.08 * lift;
      inner.rotation.z = Math.sin(lift * 40) * 0.05 * lift;
      shadow.visible = lift < 0.99;
    },
  };
}

/**
 * 가방 속 오늘 배달의 조각(원점 = 가운데): 파란 색연필 도막 · 빨간 코트 천 자투리 · 빨간 공 리본 · 여분 전구.
 */
export function createScrap(id: 'crayon' | 'cloth' | 'ribbon' | 'bulb'): THREE.Group {
  const g = new THREE.Group();
  if (id === 'crayon') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 10), std('#2f6fd6', { roughness: 0.6 }));
    body.rotation.z = Math.PI / 2;
    g.add(body);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.08, 10), std('#f2ead8'));
    wrap.rotation.z = Math.PI / 2;
    wrap.position.x = -0.02;
    g.add(wrap);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 10), std('#2f6fd6', { roughness: 0.6 }));
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.11;
    g.add(tip);
  } else if (id === 'cloth') {
    const geo = new THREE.PlaneGeometry(0.22, 0.16, 6, 4);
    const pos = geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 22) * 0.015 + Math.cos(pos.getY(i) * 30) * 0.01);
    geo.computeVertexNormals();
    const cloth = new THREE.Mesh(geo, std('#b8262c', { roughness: 1, side: THREE.DoubleSide }));
    cloth.rotation.x = -Math.PI / 2.4;
    g.add(cloth);
    const thread = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 4, 16, Math.PI * 1.5), std('#e33b3b'));
    thread.position.set(0.06, 0.03, 0);
    g.add(thread);
  } else if (id === 'ribbon') {
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 6, 14), std('#d8313a', { roughness: 0.5 }));
      loop.scale.set(1, 0.6, 1);
      loop.position.x = s * 0.05;
      g.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), std('#d8313a', { roughness: 0.5 }));
    g.add(knot);
  } else {
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: '#ffe9a0', emissive: '#ffcf4a', emissiveIntensity: 0.6, roughness: 0.3 }));
    glass.scale.y = 1.25;
    glass.position.y = 0.03;
    g.add(glass);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), std('#b9b9b9', { metalness: 0.6, roughness: 0.4 }));
    base.position.y = -0.06;
    g.add(base);
  }
  return g;
}

export type GiftBoxLook = {
  /** 포장 진행(0~1): 포장지가 아래에서 위로 덮인다 */
  wrap: number;
  crumpled: boolean;
  bow: 'neat' | 'lopsided' | null;
  /** 리본 끝을 당기는 중(0~1): 띠가 상자에 감긴다 */
  ribbon: number;
  /** 틈에서 새는 빛(0~1) · 뚜껑이 들린 정도(0~1) */
  glow: number;
  lid: number;
};

/**
 * 산타 선물 상자(원점 = 바닥 가운데): 빈 골판지 상자 → 포장지(초록 바탕에 금빛 별) → 빨간 띠 + 나비.
 * 구겨지면 포장지가 비뚤고 주름진다. 나비가 한쪽만 크면(lopsided) 한 고리가 처지고 끈 끝이 늘어진다.
 * glow: 포장 틈에서 금빛이 샌다, lid: 뚜껑이 들리며 띠가 풀린다(→ 네 빛이 올라온다). mouth: 빛이 나오는 자리
 */
export function createGiftBox(): { group: THREE.Group; mouth: THREE.Object3D; set(look: GiftBoxLook): void } {
  const root = new THREE.Group();
  /** 망치면 상자 전체가 비뚤게 눌린다 */
  const g = new THREE.Group();
  root.add(g);
  const W = 0.5, H = 0.36, L = 0.42;
  const card = std('#c79a62');
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), card);
  body.position.y = H / 2;
  g.add(body);
  // 안쪽 어둠(뚜껑이 없을 때 보인다)
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.92, L * 0.92), new THREE.MeshBasicMaterial({ color: '#4a2e18' }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = H + 0.002;
  g.add(hole);
  const paperTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#2f7a4a';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#f3d36b';
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const cx = x * 64 + (y % 2) * 32 + 16, cy = y * 64 + 32;
        c.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const r = k % 2 ? 6 : 14;
          c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        c.fill();
      }
  });
  const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.7 });
  // 포장지: 아래에서 위로 덮는다(옆면 통) + 뚜껑 덮개
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 1, L + 0.02), paperMat);
  g.add(sleeve);
  const lid = new THREE.Group();
  lid.position.y = H;
  g.add(lid);
  const lidPaper = new THREE.Mesh(new THREE.BoxGeometry(W + 0.05, 0.05, L + 0.05), paperMat);
  lidPaper.position.y = 0.025;
  lid.add(lidPaper);
  // 주름(구겨짐): 비뚤게 접힌 종이 조각 몇
  const creases = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.09), paperMat);
    c.position.set((i % 2 ? 1 : -1) * (W / 2 + 0.01), 0.1 + i * 0.06, (i - 1.5) * 0.08);
    c.rotation.set(0.4 * (i - 1.5), 0.3, (i % 2 ? -1 : 1) * 1.2);
    creases.add(c);
  }
  g.add(creases);
  // 망침: 들뜬 포장지 귀퉁이 + 덕지덕지 붙인 테이프
  const flapGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 0, 0), new THREE.Vector3(0, 0, 0.2)]);
  flapGeo.computeVertexNormals();
  const flap = new THREE.Mesh(flapGeo, new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.7, side: THREE.DoubleSide }));
  flap.position.set(W / 2 - 0.02, H + 0.05, L / 2 - 0.02);
  flap.rotation.set(-0.9, Math.PI, 0.5);
  g.add(flap);
  const tapeMat = new THREE.MeshStandardMaterial({ color: '#f4efdc', transparent: true, opacity: 0.75, roughness: 0.4 });
  const tapes = [
    [W / 2 + 0.012, 0.16, 0.05, 0, Math.PI / 2, 0.7],
    [-0.1, H + 0.056, -0.08, -Math.PI / 2, 0, -0.5],
    [0.12, 0.08, L / 2 + 0.012, 0, 0, 1.1],
  ].map(([x, y, z, rx, ry, rz]) => {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), tapeMat);
    t.position.set(x!, y!, z!);
    t.rotation.set(rx!, ry!, rz!);
    g.add(t);
    return t;
  });
  // 빨간 띠(십자) + 나비
  const red = std('#d8313a', { roughness: 0.45 });
  const bandA = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, H + 0.08, 0.06), red);
  bandA.position.y = (H + 0.05) / 2;
  const bandB = new THREE.Mesh(new THREE.BoxGeometry(0.06, H + 0.08, L + 0.06), red);
  bandB.position.y = (H + 0.05) / 2;
  g.add(bandA, bandB);
  const bow = new THREE.Group();
  bow.position.y = 0.06;
  lid.add(bow);
  const loops = [-1, 1].map((s) => {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 18), red);
    loop.position.x = s * 0.08;
    loop.rotation.set(0, 0, s * 0.5);
    bow.add(loop);
    return loop;
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), red);
  bow.add(knot);
  // 한쪽만 큰 나비: 끈 끝이 상자 옆으로 길게 늘어진다
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.42), red);
  tail.position.set(0.12, -0.12, 0.22);
  tail.rotation.set(1.0, 0.5, 0);
  bow.add(tail);
  // 틈에서 새는 빛
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.09, 0.03, L + 0.09), glowMat);
  seam.position.y = H;
  g.add(seam);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd97a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.y = H * 0.8;
  g.add(halo);
  const mouth = new THREE.Object3D();
  mouth.position.y = H + 0.05;
  g.add(mouth);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshBasicMaterial({ color: '#1b2433', transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);
  return {
    group: root,
    mouth,
    set(o) {
      const w = Math.max(0, Math.min(1, o.wrap));
      sleeve.visible = w > 0.01;
      sleeve.scale.y = Math.max(0.001, (H + 0.01) * w);
      sleeve.position.y = sleeve.scale.y / 2;
      // 구겨지면 포장지가 비뚤게
      sleeve.rotation.set(o.crumpled ? 0.06 : 0, o.crumpled ? 0.12 : 0, o.crumpled ? -0.05 : 0);
      creases.visible = o.crumpled && w > 0.3;
      const covered = w >= 0.999;
      // 망침: 상자째 비뚤고 눌렸다, 귀퉁이가 들뜨고 테이프가 덕지덕지
      g.rotation.set(o.crumpled ? 0.07 : 0, 0, o.crumpled ? 0.13 : 0);
      g.scale.set(1, o.crumpled ? 0.88 : 1, 1);
      flap.visible = o.crumpled && covered && o.lid < 0.3;
      for (const t of tapes) t.visible = o.crumpled && covered;
      hole.visible = !covered || o.lid > 0.05;
      lidPaper.visible = covered;
      lidPaper.rotation.set(o.crumpled ? 0.12 : 0, o.crumpled ? -0.2 : 0, o.crumpled ? 0.1 : 0);
      const r = Math.max(0, Math.min(1, o.ribbon));
      const tied = !!o.bow;
      bandA.visible = bandB.visible = covered && (r > 0 || tied) && o.lid < 0.5;
      bandA.scale.set(1, tied ? 1 : 0.2 + 0.8 * r, 1);
      bandB.scale.copy(bandA.scale);
      bow.visible = covered && tied && o.lid < 0.6;
      const lop = o.bow === 'lopsided';
      loops[0]!.scale.setScalar(lop ? 0.45 : 1);
      loops[1]!.scale.setScalar(lop ? 1.7 : 1);
      loops[1]!.rotation.z = lop ? 1.6 : 0.5;
      loops[1]!.position.set(lop ? 0.15 : 0.08, lop ? -0.05 : 0, 0);
      bow.rotation.z = lop ? -0.35 : 0;
      tail.visible = lop;
      // 빛·뚜껑
      glowMat.opacity = 0.9 * o.glow * (1 - o.lid * 0.6);
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.35 * o.glow;
      halo.scale.setScalar(0.6 + 0.6 * o.glow);
      lid.position.y = H + o.lid * 0.35;
      lid.rotation.set(-o.lid * 0.9, 0, o.lid * 0.3);
      lid.visible = covered;
    },
  };
}
