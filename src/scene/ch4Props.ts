// 4장 고치기 소품(모두 코드로 만든다): 공구 창고(얼어붙은 문)·공구함·공구 넷(전기 테이프·유리 퓨즈·검사기·파란 새 전구)·
// 눈에 묻힌 주황 연장선(끊긴 곳·구리선·테이프 감기)·퓨즈 든 플러그·눈더미·집 앞 바깥 콘센트·트리 밑동 이음 상자·스위치 기둥.
// 원점은 바닥 가운데, 앞(문·얼굴)은 +z. 배치·판정은 data/chapter4.ts.
import * as THREE from 'three';
import { contactShadow, roundedBox } from './plazaDressing';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const snowMat = std('#f4f7fc', { roughness: 1 });
const iron = std('#2c2f35', { roughness: 0.55, metalness: 0.6 });
const brass = std('#c9a24a', { roughness: 0.3, metalness: 0.85 });
const copper = std('#d9824a', { roughness: 0.3, metalness: 0.9 });
export const CORD_HEX = '#e8742a';

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
/** 결이 있는 판자 묶음(세로 판자 n장, 색을 조금씩 달리) */
function planks(w: number, h: number, thick: number, n: number, base: string, seed: number): THREE.Group {
  const g = new THREE.Group();
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const c = new THREE.Color(base).offsetHSL(0, 0, (((i * 37 + seed * 13) % 7) - 3) * 0.012);
    const hh = h - (((i * 11 + seed) % 3) * 0.02);
    const p = mesh(new THREE.BoxGeometry(pw - 0.012, hh, thick), std('#' + c.getHexString()), -w / 2 + pw * (i + 0.5), hh / 2, 0);
    g.add(p);
  }
  return g;
}
/** 울퉁불퉁한 눈 덩이(반구를 납작하게, 가장자리 물결) */
function snowLump(r: number, h: number, seed: number, seg = 18): THREE.Mesh {
  const geo = new THREE.SphereGeometry(r, seg, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.09 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2.3) + 0.05 * Math.sin(y * 9 + seed);
    p.setXYZ(i, x * k, (y / r) * h, z * k);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, snowMat);
}

// ── 공구 창고 ────────────────────────────────────────────────────────────────
/** 판자 창고: 박공 지붕(눈·고드름), 공구 그림 나무 간판, 서리 낀 쇠 빗장, 안쪽으로 열리는 문(꽉 끼어 덜컹). 폭 w(x)·깊이 d(z) */
export function toolShed(w: number, d: number): { group: THREE.Group; set(open: number, push: number, shake: number): void } {
  const g = new THREE.Group();
  g.name = 'toolShed';
  const H = 2.05, doorW = 1.0, doorH = 1.72;
  const wood = '#8a5a3a';
  // 돌 받침
  g.add(mesh(new THREE.BoxGeometry(w + 0.12, 0.16, d + 0.12), std('#8f8a82'), 0, 0.08, 0));
  // 뒤·옆 벽
  const back = planks(w, H, 0.07, 11, wood, 1);
  back.position.set(0, 0.16, -d / 2 + 0.035);
  g.add(back);
  for (const sx of [-1, 1]) {
    const side = planks(d, H, 0.07, 8, wood, sx + 3);
    side.rotation.y = Math.PI / 2;
    side.position.set((sx * w) / 2 - sx * 0.035, 0.16, 0);
    g.add(side);
  }
  // 앞벽: 문 구멍 양옆 + 문 위
  const sideW = (w - doorW) / 2;
  for (const sx of [-1, 1]) {
    const f = planks(sideW, H, 0.07, 4, wood, sx + 7);
    f.position.set(sx * (doorW / 2 + sideW / 2), 0.16, d / 2 - 0.035);
    g.add(f);
  }
  const lintel = planks(doorW, H - doorH, 0.07, 4, wood, 9);
  lintel.position.set(0, 0.16 + doorH, d / 2 - 0.035);
  g.add(lintel);
  // 모서리 기둥·문틀(진한 나무)
  const dark = std('#5b3a26');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.add(mesh(new THREE.BoxGeometry(0.12, H, 0.12), dark, (x * w) / 2, 0.16 + H / 2, (z * d) / 2));
  for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.08, doorH + 0.06, 0.1), dark, sx * (doorW / 2 + 0.04), 0.16 + doorH / 2, d / 2 + 0.01));
  g.add(mesh(new THREE.BoxGeometry(doorW + 0.24, 0.09, 0.1), dark, 0, 0.16 + doorH + 0.04, d / 2 + 0.01));
  // 안쪽 어둠 + 선반(문이 열리면 보인다)
  g.add(mesh(new THREE.BoxGeometry(w - 0.16, H - 0.05, 0.02), std('#1c1712', { roughness: 1 }), 0, 0.16 + H / 2, -d / 2 + 0.09));
  const shelf = std('#6e4a30');
  for (const y of [0.95, 1.45]) {
    g.add(mesh(new THREE.BoxGeometry(w - 0.3, 0.04, 0.32), shelf, 0, y, -d / 2 + 0.28));
    for (let i = 0; i < 4; i++) {
      const can = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), std(['#3f6fb5', '#c9a24a', '#7a8a3a', '#b5463a'][(i + (y > 1 ? 2 : 0)) % 4]!, { roughness: 0.5, metalness: 0.4 }), -0.8 + i * 0.5, y + 0.1, -d / 2 + 0.28);
      g.add(can);
    }
  }
  const rake = new THREE.Group();
  rake.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), std('#b58a5a'), 0, 0.75, 0));
  rake.add(mesh(new THREE.BoxGeometry(0.36, 0.05, 0.04), iron, 0, 0.02, 0));
  rake.position.set(w / 2 - 0.3, 0.16, -d / 2 + 0.25);
  rake.rotation.z = 0.12;
  g.add(rake);
  // 옆 창(서리 낀 유리, 십자 창살)
  {
    const win = new THREE.Group();
    win.add(mesh(new THREE.BoxGeometry(0.62, 0.5, 0.06), dark));
    win.add(mesh(new THREE.PlaneGeometry(0.52, 0.4), std('#cfe4f2', { roughness: 0.2, metalness: 0.1, emissive: '#2a3a4a', emissiveIntensity: 0.4 }), 0, 0, 0.035));
    win.add(mesh(new THREE.BoxGeometry(0.035, 0.42, 0.03), dark, 0, 0, 0.05));
    win.add(mesh(new THREE.BoxGeometry(0.54, 0.035, 0.03), dark, 0, 0, 0.05));
    win.add(mesh(new THREE.BoxGeometry(0.7, 0.06, 0.12), snowMat, 0, 0.28, 0.02));
    win.rotation.y = -Math.PI / 2;
    win.position.set(-w / 2 - 0.02, 1.35, 0.1);
    g.add(win);
  }
  // 박공 지붕: 앞뒤로 기운 두 판(너와), 처마가 튀어나온다. 위에 눈
  const ridgeY = H + 0.16 + 0.75, eaveY = H + 0.16, over = 0.28;
  const slope = Math.hypot(d / 2 + over, ridgeY - eaveY);
  const ang = Math.atan2(ridgeY - eaveY, d / 2 + over);
  const roofM = std('#5a3b2e', { roughness: 0.9 });
  for (const sz of [-1, 1]) {
    const half = new THREE.Group();
    half.position.set(0, ridgeY, 0);
    half.rotation.x = sz * ang;
    const panel = mesh(new THREE.BoxGeometry(w + over * 2, 0.07, slope), roofM, 0, 0, (sz * slope) / 2);
    half.add(panel);
    // 너와 줄(가로 줄무늬)
    for (let i = 1; i < 5; i++) half.add(mesh(new THREE.BoxGeometry(w + over * 2, 0.025, 0.05), std('#4a2f24'), 0, 0.045, (sz * slope * i) / 5));
    const snow = mesh(roundedBox(w + over * 2 + 0.06, 0.16, slope + 0.04), snowMat, 0, 0.1, (sz * slope) / 2);
    half.add(snow);
    g.add(half);
  }
  // 박공 삼각 벽(앞뒤)
  {
    // 지붕이 앞뒤(±z)로 기울었으니 박공은 옆(±x)에 선다
    for (const sx of [-1, 1]) {
      const sh = new THREE.Shape();
      sh.moveTo(-d / 2, 0);
      sh.lineTo(d / 2, 0);
      sh.lineTo(0, ridgeY - eaveY);
      sh.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), std(wood, { side: THREE.DoubleSide }));
      m.rotation.y = Math.PI / 2;
      m.position.set((sx * w) / 2, eaveY, 0);
      g.add(m);
    }
  }
  // 앞 처마 고드름
  for (let i = 0; i < 9; i++) {
    const len = 0.12 + ((i * 7) % 5) * 0.05;
    const ic = mesh(new THREE.ConeGeometry(0.025, len, 5), std('#dff1fb', { roughness: 0.1, transparent: true, opacity: 0.85 }), -w / 2 + 0.15 + (i * (w - 0.3)) / 8, eaveY - Math.sin(ang) * over - len / 2 + 0.01, d / 2 + over * 0.92);
    ic.rotation.x = Math.PI;
    g.add(ic);
  }
  // 문 위 나무 간판: 망치·스패너 그림
  {
    const sign = new THREE.Group();
    sign.add(mesh(roundedBox(0.62, 0.3, 0.05), std('#c99a62')));
    const paint = std('#3b3f4a');
    const hHandle = mesh(new THREE.BoxGeometry(0.04, 0.22, 0.01), paint, -0.1, -0.01, 0.03);
    hHandle.rotation.z = 0.6;
    sign.add(hHandle);
    const hHead = mesh(new THREE.BoxGeometry(0.13, 0.05, 0.01), paint, -0.04, 0.07, 0.03);
    hHead.rotation.z = 0.6;
    sign.add(hHead);
    const wr = mesh(new THREE.BoxGeometry(0.035, 0.22, 0.01), paint, 0.1, -0.01, 0.03);
    wr.rotation.z = -0.6;
    sign.add(wr);
    const jaw = mesh(new THREE.TorusGeometry(0.035, 0.014, 6, 12, Math.PI * 1.5), paint, 0.165, 0.075, 0.03);
    jaw.rotation.z = -0.6 + 1.9;
    sign.add(jaw);
    sign.add(mesh(new THREE.BoxGeometry(0.66, 0.05, 0.08), snowMat, 0, 0.17, 0));
    sign.position.set(0, 0.16 + doorH + 0.24, d / 2 + 0.06);
    g.add(sign);
  }
  // 문: 안쪽으로 열리는 판자 문(Z자 띠·쇠 경첩·손잡이·서리 낀 빗장)
  const hinge = new THREE.Group();
  hinge.position.set(-doorW / 2, 0.17, d / 2 - 0.02);
  g.add(hinge);
  const door = planks(doorW - 0.04, doorH - 0.04, 0.06, 5, '#9a6a44', 11);
  door.position.set(doorW / 2, 0, 0);
  hinge.add(door);
  const brace = std('#6e4a30');
  for (const y of [0.3, doorH - 0.36]) hinge.add(mesh(new THREE.BoxGeometry(doorW - 0.1, 0.1, 0.035), brace, doorW / 2, y, 0.045));
  {
    const diag = Math.hypot(doorW - 0.2, doorH - 0.76);
    const dm = mesh(new THREE.BoxGeometry(0.09, diag, 0.03), brace, doorW / 2, doorH / 2 - 0.03, 0.045);
    dm.rotation.z = Math.atan2(doorW - 0.2, doorH - 0.76);
    hinge.add(dm);
  }
  for (const y of [0.3, doorH - 0.36]) {
    hinge.add(mesh(new THREE.BoxGeometry(0.42, 0.05, 0.015), iron, 0.2, y, 0.07));
    hinge.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), iron, 0, y, 0.04));
  }
  const ring = mesh(new THREE.TorusGeometry(0.06, 0.013, 6, 14), iron, doorW - 0.16, doorH * 0.52, 0.08);
  hinge.add(ring);
  // 빗장: 문틀에 걸린 쇠막대, 하얗게 얼어 있다(열리면 서리가 녹아 쇠 색)
  const frost = std('#e6f4fb', { roughness: 0.35, transparent: true, opacity: 0.9 });
  const latch = new THREE.Group();
  latch.add(mesh(new THREE.BoxGeometry(0.34, 0.05, 0.04), iron, 0, 0, 0));
  const ice = mesh(roundedBox(0.4, 0.1, 0.08), frost);
  latch.add(ice);
  latch.position.set(doorW / 2 + 0.06, 0.17 + doorH * 0.52, d / 2 + 0.07);
  g.add(latch);
  // 문 앞 쌓인 눈(문이 열리면 안쪽으로 밀린다)
  const drift = snowLump(0.55, 0.22, 4);
  drift.scale.set(1.2, 1, 0.7);
  drift.position.set(0, 0.0, d / 2 + 0.25);
  g.add(drift);
  // 창고 둘레 눈 쌓임
  for (const [x, z, r] of [[-w / 2 - 0.1, -d / 2, 0.6], [w / 2 + 0.1, -d / 2 + 0.3, 0.5], [w / 2 + 0.05, d / 2, 0.45], [-w / 2 - 0.05, d / 2 - 0.2, 0.4]] as const) {
    const l = snowLump(r, r * 0.45, x * 3 + z);
    l.position.set(x, 0, z);
    g.add(l);
  }
  g.add(contactShadow(w + 1.2, d + 1.2, 0.3));
  return {
    group: g,
    set(open, push, shake) {
      // 밀리는 동안 조금씩 들어가고(push), 혼자 밀면 덜컹(shake), 열리면 안쪽으로 젖혀진다
      const k = open > 0 ? open : push * 0.08;
      hinge.rotation.y = k * 1.75 + shake * 0.04;
      drift.position.z = d / 2 + 0.25 - open * 0.3;
      drift.scale.y = 1 - open * 0.5;
      latch.rotation.z = open * -1.3;
      latch.position.x = doorW / 2 + 0.06 + open * 0.08;
      frost.opacity = 0.9 * (1 - open);
      ice.visible = open < 0.99;
    },
  };
}

// ── 공구함·공구 ───────────────────────────────────────────────────────────────
/** 빨간 쇠 공구함: 손잡이·잠금쇠 둘·뒤 경첩 뚜껑, 안에 칸막이와 공구 머리들 */
export function toolboxMesh(): { group: THREE.Group; setLid(k: number): void } {
  const g = new THREE.Group();
  const red = std('#c8322b', { roughness: 0.4, metalness: 0.35 });
  const W0 = 0.6, H0 = 0.26, D0 = 0.3;
  g.add(mesh(roundedBox(W0, H0, D0), red, 0, H0 / 2 + 0.02, 0));
  // 바닥 띠·모서리 쇠
  g.add(mesh(new THREE.BoxGeometry(W0 + 0.01, 0.03, D0 + 0.01), iron, 0, 0.03, 0));
  // 안쪽(뚜껑이 열리면): 어두운 속 + 칸막이 + 공구 머리
  const inner = new THREE.Group();
  inner.add(mesh(new THREE.BoxGeometry(W0 - 0.05, 0.02, D0 - 0.05), std('#2a1a18'), 0, H0 + 0.015, 0));
  inner.add(mesh(new THREE.BoxGeometry(0.02, 0.06, D0 - 0.06), red, 0.05, H0 + 0.04, 0));
  inner.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), std('#e0b021'), -0.15, H0 + 0.06, 0.04));
  inner.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), std('#2f6fd0'), -0.08, H0 + 0.06, -0.05));
  const tapeRoll = mesh(new THREE.TorusGeometry(0.045, 0.022, 8, 16), std('#1a1a1a', { roughness: 0.4 }), 0.17, H0 + 0.05, 0);
  tapeRoll.rotation.x = Math.PI / 2;
  inner.add(tapeRoll);
  g.add(inner);
  // 뚜껑(뒤 경첩)
  const lidHinge = new THREE.Group();
  lidHinge.position.set(0, H0 + 0.02, -D0 / 2);
  const lid = mesh(roundedBox(W0 + 0.02, 0.06, D0 + 0.02), red, 0, 0.03, D0 / 2);
  lidHinge.add(lid);
  // 손잡이(뚜껑 위)
  const handle = mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 20, Math.PI), iron, 0, 0.065, D0 / 2);
  lidHinge.add(handle);
  for (const sx of [-1, 1]) lidHinge.add(mesh(new THREE.BoxGeometry(0.04, 0.03, 0.05), iron, sx * 0.1, 0.07, D0 / 2));
  g.add(lidHinge);
  // 잠금쇠(앞)
  for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 0.02), std('#c9c9c9', { metalness: 0.8, roughness: 0.3 }), sx * 0.19, H0 - 0.02, D0 / 2 + 0.005));
  g.add(contactShadow(0.8, 0.5, 0.28));
  return {
    group: g,
    setLid(k) {
      lidHinge.rotation.x = -k * 1.9;
    },
  };
}

/** 검은 전기 테이프 두루마리(끝이 살짝 풀렸다) */
export function tapeMesh(): THREE.Group {
  const g = new THREE.Group();
  const roll = mesh(new THREE.TorusGeometry(0.075, 0.035, 10, 24), std('#16181c', { roughness: 0.35 }), 0, 0.08, 0);
  roll.scale.z = 1.4;
  g.add(roll);
  const core = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 16, 1, true), std('#e9e2d0', { side: THREE.DoubleSide }), 0, 0.08, 0);
  core.rotation.x = Math.PI / 2;
  g.add(core);
  const tail = mesh(new THREE.BoxGeometry(0.06, 0.004, 0.08), std('#16181c'), 0.1, 0.01, 0);
  tail.rotation.z = -0.4;
  g.add(tail);
  return g;
}

/** 유리관 퓨즈(쇠 마개 둘, 안에 가는 선): 손에 잘 보이게 크게 */
export function fuseMesh(burnt = false): THREE.Group {
  const g = new THREE.Group();
  const glass = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 14), new THREE.MeshStandardMaterial({ color: burnt ? '#3a3330' : '#dff3ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: burnt ? 0.85 : 0.45 }), 0, 0, 0);
  glass.rotation.z = Math.PI / 2;
  g.add(glass);
  for (const sx of [-1, 1]) {
    const cap = mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.06, 14), std('#d0d4da', { metalness: 0.9, roughness: 0.25 }), sx * 0.12, 0, 0);
    cap.rotation.z = Math.PI / 2;
    g.add(cap);
  }
  const wire = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5), new THREE.MeshBasicMaterial({ color: burnt ? '#1a1410' : '#ffe9a8' }));
  wire.rotation.z = Math.PI / 2;
  g.add(wire);
  g.position.y = 0.06;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

/** 노란 전압 검사기: 둥근 몸통 + 검은 끝 + 빨간 불(켜면 빛난다) */
export function testerMesh(): { group: THREE.Group; set(on: number): void } {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.add(mesh(roundedBox(0.11, 0.26, 0.06), std('#f0c020', { roughness: 0.45 }), 0, 0.13, 0));
  body.add(mesh(new THREE.BoxGeometry(0.08, 0.07, 0.01), std('#2a3038', { roughness: 0.2 }), 0, 0.17, 0.031));
  body.add(mesh(new THREE.ConeGeometry(0.025, 0.12, 8), std('#1b1d22'), 0, 0.32, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4), std('#d0d4da', { metalness: 0.9 }), 0, 0.39, 0));
  const ledMat = new THREE.MeshStandardMaterial({ color: '#5a1a14', emissive: '#ff3a2a', emissiveIntensity: 0 });
  body.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), ledMat, 0, 0.235, 0.03));
  const screenMat = new THREE.MeshBasicMaterial({ color: '#3d5a3a' });
  body.add(mesh(new THREE.PlaneGeometry(0.06, 0.04), screenMat, 0, 0.17, 0.037));
  body.rotation.z = -0.25;
  g.add(body);
  return {
    group: g,
    set(on) {
      ledMat.emissiveIntensity = 2.2 * on;
      screenMat.color.set(on > 0.1 ? '#9cff8a' : '#3d5a3a');
    },
  };
}

/** 파란 새 전구(C7 모양, 초록 소켓): 트리 전구와 같은 꼴, 손에 보이게 크게 */
export function bulbMesh(): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    const r = 0.055 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * 0.35) + (k > 0.9 ? 0 : 0.004);
    pts.push(new THREE.Vector2(Math.max(0.001, r), k * 0.17));
  }
  const glass = mesh(new THREE.LatheGeometry(pts, 16), std('#3a7ae0', { roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.9, emissive: '#2f6fd0', emissiveIntensity: 0.25 }), 0, 0.07, 0);
  g.add(glass);
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.07, 10), std('#2a6a3a', { roughness: 0.5 }), 0, 0.04, 0));
  return g;
}

// ── 연장선·플러그·눈더미 ──────────────────────────────────────────────────────
export interface CordView {
  group: THREE.Group;
  /** 끊긴 두 끝(월드), 맞대어졌는가, 감겼는가, 플러그 끝(월드) */
  set(o: { endA: THREE.Vector3; endB: THREE.Vector3; joined: number; taped: boolean; plug: THREE.Vector3 }): void;
}
/**
 * 주황 바깥 연장선: 플러그 → (눈더미 밑) → 끊긴 곳 → 트리 밑동 이음 상자. 끊긴 두 끝은 껍질이 벗겨져 구리선이 삐죽하다.
 * path: 플러그 쪽부터 이음 상자까지(월드, 끊긴 곳은 breakIdx 번째 점).
 */
export function cordView(path: readonly THREE.Vector3[], breakIdx: number): CordView {
  const g = new THREE.Group();
  g.name = 'cord';
  const mat = std(CORD_HEX, { roughness: 0.55 });
  const a = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  const b = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  g.add(a, b);
  const R = 0.04;
  // 끊긴 끝: 검은 고무 테 + 구리선 다발(셋, 벌어져 있다)
  const tip = () => {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(R * 1.05, R * 1.05, 0.03, 10), std('#1b1d22'), 0, 0, 0));
    for (let i = 0; i < 3; i++) {
      const w = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 5), copper, Math.cos(i * 2.1) * 0.02, 0.045, Math.sin(i * 2.1) * 0.02);
      w.rotation.set(Math.sin(i * 2.1) * 0.35, 0, -Math.cos(i * 2.1) * 0.35);
      t.add(w);
    }
    return t;
  };
  const tipA = tip(), tipB = tip();
  g.add(tipA, tipB);
  // 테이프 감은 자리: 검은 띠를 여러 번 겹친 꼴
  const tape = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const band = mesh(new THREE.CylinderGeometry(R * 1.35, R * 1.35, 0.05, 12), std('#16181c', { roughness: 0.35 }), 0, -0.075 + i * 0.05, 0);
    band.rotation.z = 0.12 * (i % 2 ? 1 : -1);
    tape.add(band);
  }
  tape.visible = false;
  g.add(tape);
  const up = new THREE.Vector3(0, 1, 0);
  const orient = (o: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3) => {
    o.position.copy(at);
    o.quaternion.setFromUnitVectors(up, dir.clone().normalize());
  };
  let key = '';
  return {
    group: g,
    set({ endA, endB, joined, taped, plug }) {
      const k = [endA, endB, plug].map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`).join('|') + joined.toFixed(2) + taped;
      if (k === key) return;
      key = k;
      const mid = endA.clone().lerp(endB, 0.5);
      const ea = endA.clone().lerp(mid, joined);
      const eb = endB.clone().lerp(mid, joined);
      // 플러그 쪽 반: plug … breakIdx 전까지 → endB
      const pa = [plug, ...path.slice(1, breakIdx), eb];
      // 이음 상자 쪽 반: endA → breakIdx 뒤 … 끝
      const pb = [ea, ...path.slice(breakIdx + 1)];
      const tube = (pts: THREE.Vector3[]) => {
        const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3);
        return new THREE.TubeGeometry(c, Math.max(12, pts.length * 10), R, 8, false);
      };
      a.geometry.dispose();
      a.geometry = tube(pa);
      b.geometry.dispose();
      b.geometry = tube(pb);
      const dirB = eb.clone().sub(pa[pa.length - 2]!);
      const dirA = ea.clone().sub(pb[1]!);
      orient(tipB, eb, dirB);
      orient(tipA, ea, dirA);
      tipA.visible = tipB.visible = !taped;
      tape.visible = taped;
      if (taped) orient(tape, mid, endB.clone().sub(endA));
    },
  };
}

/** 퓨즈 든 플러그: 주황 몸통 + 검은 손잡이 + 갈래 둘 + 옆 퓨즈 칸(뚜껑이 열려 탄 퓨즈가 보인다 → 새 퓨즈를 넣으면 닫힌다) */
export function fusePlug(): { group: THREE.Group; set(fixed: boolean, live: boolean): void } {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.add(mesh(roundedBox(0.22, 0.12, 0.3), std(CORD_HEX, { roughness: 0.5 }), 0, 0, 0));
  body.add(mesh(roundedBox(0.16, 0.1, 0.12), std('#1b1d22', { roughness: 0.5 }), 0, 0, -0.18));
  for (const sx of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.02, 0.05, 0.12), std('#d0d4da', { metalness: 0.9, roughness: 0.25 }), sx * 0.05, 0, 0.2));
  // 퓨즈 칸(위): 탄 퓨즈 → 새 퓨즈, 뚜껑
  const old = fuseMesh(true);
  old.scale.setScalar(0.7);
  old.position.set(0, 0.03, 0);
  body.add(old);
  const fresh = fuseMesh(false);
  fresh.scale.setScalar(0.7);
  fresh.position.set(0, 0.03, 0);
  fresh.visible = false;
  body.add(fresh);
  const lidH = new THREE.Group();
  lidH.position.set(-0.11, 0.06, 0);
  const lid = mesh(new THREE.BoxGeometry(0.2, 0.02, 0.2), std('#c25f20', { roughness: 0.5 }), 0.1, 0, 0);
  lidH.add(lid);
  body.add(lidH);
  const ledMat = new THREE.MeshStandardMaterial({ color: '#244a24', emissive: '#7cff7a', emissiveIntensity: 0 });
  body.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), ledMat, 0.08, 0.06, -0.1));
  body.position.y = 0.07;
  g.add(body);
  return {
    group: g,
    set(fixed, live) {
      old.visible = !fixed;
      fresh.visible = fixed;
      lidH.rotation.z = fixed ? 0 : 1.9;
      ledMat.emissiveIntensity = live ? 1.8 : 0;
    },
  };
}

/** 눈더미(연장선을 덮었다): k = 남은 양(1 → 0, 파면 둘레로 흩어진 눈만 남는다), dig = 파는 중 흔들림 */
export function snowMound(r: number, seed: number): { group: THREE.Group; set(k: number, dig: number): void } {
  const g = new THREE.Group();
  const main = snowLump(r, r * 0.62, seed, 22);
  g.add(main);
  const bits: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const l = snowLump(r * 0.38, r * 0.3, seed + i * 3);
    const a = seed + i * 1.7;
    l.position.set(Math.cos(a) * r * 0.75, 0, Math.sin(a) * r * 0.75);
    g.add(l);
    bits.push(l);
  }
  // 파낸 눈(둘레로 흩어진 작은 덩이들)
  const spill = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = seed * 0.7 + (i / 7) * Math.PI * 2;
    const rr = r * (0.95 + 0.25 * Math.sin(i * 2.7 + seed));
    const l = snowLump(r * (0.2 + 0.08 * ((i * 5) % 3)), r * 0.14, seed + i);
    l.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    spill.add(l);
  }
  spill.visible = false;
  g.add(spill);
  return {
    group: g,
    set(k, dig) {
      const h = Math.max(0.001, k);
      main.scale.set(0.6 + 0.4 * h, h, 0.6 + 0.4 * h);
      main.position.x = Math.sin(dig * 40) * 0.02 * (dig > 0 ? 1 : 0);
      main.visible = k > 0.02;
      for (const b of bits) {
        b.scale.setScalar(Math.max(0.001, h));
        b.visible = k > 0.02;
      }
      spill.visible = k < 1;
      spill.scale.setScalar(1 - k * 0.6);
    },
  };
}

// ── 콘센트·이음 상자 ─────────────────────────────────────────────────────────
/**
 * 집 앞 바깥 콘센트: 나무 기둥 + 회색 방수 상자(아래로 여닫는 뚜껑, 위에 눈이 소복) + 꽂는 구멍 둘 + 전기 표시등.
 * snow 1(덮임) → 0(털었다: 뚜껑이 열린다), socket(): 플러그가 꽂히는 자리(로컬)
 */
export function outletPost(): { group: THREE.Group; socket: THREE.Vector3; set(snow: number, brushing: number, live: boolean): void } {
  const g = new THREE.Group();
  g.name = 'outlet';
  g.add(mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), std('#7a5236'), 0, 0.525, -0.05));
  g.add(mesh(roundedBox(0.22, 0.08, 0.22), snowMat, 0, 1.08, -0.05));
  // 땅속으로 들어가는 쇠 관
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), std('#8a8f96', { metalness: 0.6, roughness: 0.4 }), 0.05, 0.3, -0.15));
  const box = new THREE.Group();
  box.position.set(0, 0.72, 0.07);
  g.add(box);
  box.add(mesh(roundedBox(0.3, 0.38, 0.12), std('#9aa1a8', { roughness: 0.5, metalness: 0.2 })));
  box.add(mesh(new THREE.BoxGeometry(0.22, 0.28, 0.01), std('#f1ece0', { roughness: 0.5 }), 0, -0.01, 0.062));
  for (const y of [0.06, -0.08]) {
    for (const sx of [-1, 1]) box.add(mesh(new THREE.BoxGeometry(0.014, 0.04, 0.01), std('#1b1d22'), sx * 0.03, y, 0.067));
  }
  const ledMat = new THREE.MeshStandardMaterial({ color: '#4a2a10', emissive: '#ffb02e', emissiveIntensity: 0 });
  box.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), ledMat, 0.09, 0.15, 0.065));
  // 뚜껑(위 경첩, 아래로 덮는다) + 뚜껑 위 눈
  const lidH = new THREE.Group();
  lidH.position.set(0, 0.2, 0.08);
  box.add(lidH);
  lidH.add(mesh(new THREE.BoxGeometry(0.32, 0.4, 0.03), std('#aeb5bc', { roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.92 }), 0, -0.2, 0.03));
  const cap = snowLump(0.24, 0.16, 2);
  cap.scale.set(1, 1, 0.75);
  cap.position.set(0, 0.0, 0.02);
  box.add(cap);
  const face = snowLump(0.2, 0.1, 5);
  face.rotation.x = Math.PI / 2;
  face.scale.set(0.9, 1, 1.3);
  face.position.set(0, -0.1, 0.1);
  lidH.add(face);
  const socket = new THREE.Vector3(0, 0.72 + 0.06, 0.07 + 0.09);
  return {
    group: g,
    socket,
    set(snow, brushing, live) {
      cap.scale.set(Math.max(0.001, snow), Math.max(0.001, snow), 0.75 * Math.max(0.001, snow));
      cap.visible = snow > 0.02;
      face.visible = snow > 0.02;
      face.scale.setScalar(Math.max(0.001, snow));
      lidH.rotation.x = snow > 0.02 ? Math.sin(brushing * 30) * 0.03 * (brushing > 0 ? 1 : 0) : -1.75;
      ledMat.emissiveIntensity = live ? 1.6 : 0;
    },
  };
}

/** 트리 밑동 이음 상자: 짙은 초록 상자에 전구 줄 셋(빨강·파랑·노랑)이 모여 줄기로 올라간다. 검사기를 대면 불이 깜박 */
export function junctionBox(colors: readonly string[]): { group: THREE.Group; set(live: boolean, probe: number): void } {
  const g = new THREE.Group();
  g.name = 'junction';
  g.add(mesh(roundedBox(0.36, 0.26, 0.22), std('#2d5a3a', { roughness: 0.5, metalness: 0.2 }), 0, 0.13, 0));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.02, 0.01), std('#c9c9c9', { metalness: 0.7 }), 0, 0.2, 0.111));
  g.add(mesh(roundedBox(0.42, 0.07, 0.28), snowMat, 0, 0.28, 0));
  colors.forEach((c, i) => {
    const x = -0.1 + i * 0.1;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.24, -0.06), new THREE.Vector3(x * 0.6, 0.6, -0.3), new THREE.Vector3(x * 0.3, 1.3, -0.45)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.016, 6, false), std(c, { roughness: 0.5 })));
  });
  const ledMat = new THREE.MeshStandardMaterial({ color: '#244a24', emissive: '#7cff7a', emissiveIntensity: 0 });
  g.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), ledMat, 0.13, 0.15, 0.115));
  g.add(contactShadow(0.6, 0.45, 0.25));
  return {
    group: g,
    set(live, probe) {
      ledMat.emissiveIntensity = probe > 0 ? (Math.sin(probe * 20) > 0 ? 2.2 : 0.2) : live ? 1.2 : 0;
    },
  };
}

// ── 스위치 기둥 ───────────────────────────────────────────────────────────────
/**
 * 정원 스위치: 눈 덮인 돌 받침 + 짙은 초록 쇠 기둥(꼭지 장식) + 크림색 법랑 상자(놋쇠 테, 작은 비 가리개)
 * + 큰 젖히는 손잡이(빨간 머리) + 철망 안 표시등(전기가 오면 호박색, 켜면 초록). 땅으로 내려간 관이 트리 쪽으로 이어진다.
 */
export function switchPost(): { group: THREE.Group; set(on: boolean, ready: boolean, live: boolean): void } {
  const g = new THREE.Group();
  const green = std('#244a38', { roughness: 0.45, metalness: 0.5 });
  // 받침
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.18, 12), std('#8f8a82'), 0, 0.09, 0));
  const ring = snowLump(0.32, 0.1, 7);
  ring.position.y = 0.12;
  g.add(ring);
  // 기둥: 아래가 굵은 쇠관 + 고리 장식 + 꼭지 공
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.05, 12), green, 0, 0.7, -0.02));
  for (const y of [0.32, 1.2]) g.add(mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 16), brass, 0, y, -0.02).rotateX(Math.PI / 2));
  g.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), brass, 0, 1.3, -0.02));
  g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowMat, 0, 1.34, -0.02));
  // 상자
  const box = new THREE.Group();
  box.position.set(0, 0.88, 0.1);
  g.add(box);
  box.add(mesh(roundedBox(0.34, 0.42, 0.14), std('#efe6d2', { roughness: 0.3, metalness: 0.05 })));
  const bezel = mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 24), brass, 0, -0.01, 0.075);
  box.add(bezel);
  box.add(mesh(new THREE.CircleGeometry(0.1, 24), std('#2a2d35', { roughness: 0.4 }), 0, -0.01, 0.072));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) box.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 6), brass, sx * 0.13, sy * 0.17, 0.072).rotateX(Math.PI / 2));
  // 비 가리개 + 눈
  box.add(mesh(new THREE.BoxGeometry(0.42, 0.025, 0.24), green, 0, 0.23, 0.04).rotateX(0.18));
  box.add(mesh(roundedBox(0.44, 0.07, 0.24), snowMat, 0, 0.27, 0.03));
  // 젖히는 손잡이(축은 판 가운데): 위 = 켜짐
  const lever = new THREE.Group();
  lever.position.set(0, -0.01, 0.085);
  lever.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 10), brass).rotateZ(Math.PI / 2));
  lever.add(mesh(roundedBox(0.04, 0.16, 0.04), std('#d0d4da', { metalness: 0.85, roughness: 0.25 }), 0, 0.07, 0.02));
  const knobMat = std('#c8322b', { roughness: 0.35, emissive: '#ff4a3a', emissiveIntensity: 0 });
  lever.add(mesh(new THREE.SphereGeometry(0.04, 12, 10), knobMat, 0, 0.16, 0.03));
  box.add(lever);
  // 표시등(철망)
  const lampMat = new THREE.MeshStandardMaterial({ color: '#5a4a2a', emissive: '#ffb02e', emissiveIntensity: 0, roughness: 0.2 });
  const lamp = mesh(new THREE.SphereGeometry(0.045, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), lampMat, 0, 0.13, 0.08);
  lamp.rotation.x = Math.PI / 2;
  box.add(lamp);
  for (let i = 0; i < 3; i++) {
    const w = mesh(new THREE.TorusGeometry(0.05, 0.004, 4, 12, Math.PI), iron, 0, 0.13, 0.08);
    w.rotation.y = (i / 3) * Math.PI;
    box.add(w);
  }
  const glow = new THREE.PointLight('#ffb02e', 0, 2.2, 2);
  glow.position.set(0, 1.05, 0.3);
  g.add(glow);
  g.add(contactShadow(0.9, 0.9, 0.25));
  return {
    group: g,
    set(on, ready, live) {
      lever.rotation.x = on ? -0.55 : 0.55;
      knobMat.emissiveIntensity = !on && ready ? 0.35 : 0;
      lampMat.emissive.set(on ? '#7cff7a' : '#ffb02e');
      lampMat.emissiveIntensity = on ? 2.2 : live ? 1.1 : 0;
      glow.color.set(on ? '#7cff7a' : '#ffb02e');
      glow.intensity = on ? 1.4 : live ? 0.6 : 0;
    },
  };
}
