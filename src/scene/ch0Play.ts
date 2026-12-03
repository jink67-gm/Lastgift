// 0장 놀거리 화면(판정 없음): 썰매 부품 셋, 스케치북이 묻힌 눈더미, 눈뭉치 더미, 얼음판, 날아가는 눈뭉치·눈가루·반짝이.
// 모두 글 없이 모양과 움직임으로 알린다.
import * as THREE from 'three';
import type { PartKind } from '../data/chapter0';

const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const snowMat = std('#f7fbff', { roughness: 1 });

/** 썰매 부품(원점은 바닥 가운데). 요정 두 손에 얹히는 크기 */
export function createPart(kind: PartKind): THREE.Group {
  const g = new THREE.Group();
  g.name = `part-${kind}`;
  if (kind === 'bolt') {
    // 큰 금빛 너트 + 나사
    const metal = std('#d9b14a', { metalness: 0.7, roughness: 0.35 });
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.13, 6), metal);
    nut.position.y = 0.065;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), std('#5a4a2a'));
    hole.position.y = 0.066;
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 10), std('#b9bec6', { metalness: 0.8, roughness: 0.3 }));
    screw.rotation.z = Math.PI / 2;
    screw.position.set(0.12, 0.08, 0.2);
    g.add(nut, hole, screw);
  } else if (kind === 'lantern') {
    // 썰매 앞에 거는 작은 등(고치면 불이 켜진다)
    const brass = std('#c89a3a', { metalness: 0.6, roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 8), brass);
    base.position.y = 0.03;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 8), std('#ffe9a8', { emissive: '#ffb84a', emissiveIntensity: 0.25, transparent: true, opacity: 0.85 }));
    glass.name = 'glass';
    glass.position.y = 0.19;
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 8), brass);
    top.position.y = 0.39;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), brass);
    ring.position.y = 0.5;
    // 고치면 켜지는 빛 무리
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d')!;
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,240,190,1)');
    r.addColorStop(0.35, 'rgba(255,190,90,0.55)');
    r.addColorStop(1, 'rgba(255,170,60,0)');
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.name = 'halo';
    halo.position.y = 0.2;
    halo.scale.setScalar(1.6);
    halo.visible = false;
    g.add(base, glass, top, ring, halo);
  } else {
    // 썰매 날 조각: 붉은 나무 위 금빛 날, 끝이 말려 있다
    const wood = std('#b2322f');
    const gold = std('#e0b44c', { metalness: 0.6, roughness: 0.35 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.14), wood);
    bar.position.y = 0.1;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 0.1), gold);
    blade.position.y = 0.04;
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12, Math.PI * 1.3), gold);
    curl.position.set(0.38, 0.13, 0);
    g.add(bar, blade, curl);
  }
  g.traverse((o) => ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).castShadow = true)));
  return g;
}

/** 둥근 눈더미(반지름 r): 큰 덩이 + 작은 덩이 셋 */
export function createSnowHeap(r: number): THREE.Group {
  const g = new THREE.Group();
  const big = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10), snowMat);
  big.scale.y = 0.55;
  g.add(big);
  for (const [x, z, s] of [[0.7, 0.4, 0.45], [-0.6, 0.5, 0.4], [0.1, -0.7, 0.5]] as const) {
    const lump = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 8), snowMat);
    lump.position.set(x * r, 0, z * r);
    lump.scale.y = 0.6;
    g.add(lump);
  }
  g.traverse((o) => ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).receiveShadow = true)));
  return g;
}

/** 스케치북이 묻힌 눈더미: 팔수록 낮아지고, 모서리가 살짝 삐져나와 있다 */
export function createDigMound(r: number): { root: THREE.Group; set(left: number, need: number): void } {
  const root = new THREE.Group();
  const heap = createSnowHeap(r);
  root.add(heap);
  // 삐져나온 스케치북 모서리(파랑 표지)
  const corner = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.26), std('#2f6fd0'));
  corner.position.set(0.15, r * 0.5, 0.25);
  corner.rotation.set(0.5, 0.4, 0.3);
  root.add(corner);
  return {
    root,
    set(left, need) {
      const k = need ? left / need : 0;
      heap.scale.set(0.55 + 0.45 * k, 0.25 + 0.75 * k, 0.55 + 0.45 * k);
      corner.visible = left > 0;
      corner.position.y = r * 0.5 * (0.3 + 0.7 * k);
    },
  };
}

/** 얼음판: 옅은 푸른 반들반들한 원 + 금 몇 줄 */
export function createIcePatch(r: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(214,238,255,0.95)');
  grad.addColorStop(0.8, 'rgba(176,214,245,0.9)');
  grad.addColorStop(1, 'rgba(176,214,245,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(128, 128, 126, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 3;
  for (const [a, b, d] of [[40, 70, 60], [150, 60, 50], [90, 190, 70], [190, 170, 40]] as const) {
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(a + d * 0.6, b + d * 0.3);
    g.lineTo(a + d, b + d * 0.1);
    g.stroke();
  }
  // 반짝 하이라이트
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.ellipse(95, 85, 30, 9, -0.5, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.08, metalness: 0.15, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = 2;
  m.receiveShadow = true;
  m.name = 'icePatch';
  return m;
}

/** 손에 쥔 눈뭉치 하나 */
export function createSnowball(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), snowMat);
  m.castShadow = true;
  return m;
}

/** 눈가루·반짝이·날아가는 눈뭉치(짧게 살다 사라진다) */
export function createPlayFx(scene: THREE.Scene) {
  const flakeGeo = new THREE.SphereGeometry(0.05, 6, 4);
  const sparkTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,250,220,1)');
    r.addColorStop(0.3, 'rgba(255,214,120,0.8)');
    r.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  type Bit = { o: THREE.Object3D; v: THREE.Vector3; life: number; age: number; grav: number; fade?: THREE.Material & { opacity: number } };
  const bits: Bit[] = [];
  type Fly = { o: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; sec: number; t: number; land: () => void };
  const flies: Fly[] = [];
  const add = (b: Bit) => {
    scene.add(b.o);
    bits.push(b);
  };
  return {
    /** 눈가루가 퍼진다(파기·맞힘·떨어짐) */
    puff(x: number, y: number, z: number, n = 10, power = 1.6) {
      for (let i = 0; i < n; i++) {
        const o = new THREE.Mesh(flakeGeo, snowMat);
        o.position.set(x, y, z);
        const a = Math.random() * Math.PI * 2;
        const v = new THREE.Vector3(Math.cos(a) * power * (0.4 + Math.random() * 0.6), power * (0.8 + Math.random() * 0.8), Math.sin(a) * power * (0.4 + Math.random() * 0.6));
        add({ o, v, life: 0.7 + Math.random() * 0.3, age: 0, grav: 6 });
      }
    },
    /** 금빛 반짝이가 피어오른다(고침·드러남·종) */
    sparkle(x: number, y: number, z: number, n = 12, size = 0.5) {
      for (let i = 0; i < n; i++) {
        const m = new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const o = new THREE.Sprite(m);
        o.scale.setScalar(size * (0.6 + Math.random() * 0.6));
        o.position.set(x + (Math.random() - 0.5) * 0.6, y + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.6);
        o.renderOrder = 21;
        const a = Math.random() * Math.PI * 2;
        add({ o, v: new THREE.Vector3(Math.cos(a) * 0.5, 0.9 + Math.random() * 0.9, Math.sin(a) * 0.5), life: 0.9 + Math.random() * 0.5, age: 0, grav: -0.4, fade: m });
      }
    },
    /** 눈뭉치가 from에서 to로 포물선을 그리며 날아가고, 닿으면 land() */
    throwBall(from: THREE.Vector3, to: THREE.Vector3, sec: number, land: () => void) {
      const o = createSnowball();
      o.position.copy(from);
      scene.add(o);
      flies.push({ o, from: from.clone(), to: to.clone(), sec: Math.max(0.15, sec), t: 0, land });
    },
    update(dt: number) {
      for (let i = flies.length - 1; i >= 0; i--) {
        const f = flies[i]!;
        f.t += dt / f.sec;
        const k = Math.min(1, f.t);
        f.o.position.lerpVectors(f.from, f.to, k);
        f.o.position.y += Math.sin(Math.PI * k) * (0.5 + f.from.distanceTo(f.to) * 0.12);
        if (f.t >= 1) {
          scene.remove(f.o);
          flies.splice(i, 1);
          f.land();
        }
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.age += dt;
        b.v.y -= b.grav * dt;
        b.o.position.addScaledVector(b.v, dt);
        if (b.o.position.y < 0.02 && b.grav > 0) {
          b.o.position.y = 0.02;
          b.v.set(0, 0, 0);
        }
        if (b.fade) b.fade.opacity = Math.max(0, 1 - b.age / b.life);
        else b.o.scale.setScalar(Math.max(0.01, 1 - b.age / b.life));
        if (b.age >= b.life) {
          scene.remove(b.o);
          b.fade?.dispose();
          bits.splice(i, 1);
        }
      }
    },
  };
}
