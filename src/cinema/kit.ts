// 영상(미리 렌더하는 애니메이션) 공용 도구: 셀 셰이딩 재질, 인물(뼈대 모델) 다루기, 그림 텍스처.
// 영상은 한 프레임씩 같은 간격(1/FPS초)으로 진행해 그린다. 그래서 같은 순서로 그리면 늘 같은 그림이 나온다.
import * as THREE from 'three';
import type { Models, ModelName } from '../scene/models';

/** 3단 명암(애니메이션 느낌) */
let gradient: THREE.DataTexture | null = null;
export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const toonCache = new WeakMap<THREE.Material, THREE.Material>();
/** 장면의 표준 재질을 셀 셰이딩 재질로 바꾼다(색·텍스처·스스로 빛남은 그대로). Basic 재질은 그대로 둔다 */
export function toonify(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const conv = (m: THREE.Material): THREE.Material => {
      const s = m as THREE.MeshStandardMaterial;
      if (!s.isMeshStandardMaterial && !(m as THREE.MeshLambertMaterial).isMeshLambertMaterial) return m;
      const hit = toonCache.get(m);
      if (hit) return hit;
      const t = new THREE.MeshToonMaterial({
        name: s.name,
        color: s.color,
        map: s.map,
        emissive: s.emissive,
        emissiveMap: s.emissiveMap,
        emissiveIntensity: s.emissiveIntensity,
        transparent: s.transparent,
        opacity: s.opacity,
        side: s.side,
        alphaTest: s.alphaTest,
        depthWrite: s.depthWrite,
        vertexColors: s.vertexColors,
        gradientMap: toonGradient(),
      });
      t.userData = { ...s.userData };
      toonCache.set(m, t);
      return t;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(conv) : conv(mesh.material);
  });
}

/** 캔버스 그림 텍스처 */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const _q = new THREE.Quaternion();
const _p = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _a = new THREE.Vector3();

/** 뼈대 인물(유나·지우 등): 동작 하나를 틀고, 뼈를 인물 기준 축으로 더 돌릴 수 있다 */
export interface Actor {
  root: THREE.Group;
  model: THREE.Object3D;
  play(clip: string, o?: { once?: boolean; fade?: number; speed?: number; at?: number }): void;
  update(dt: number): void;
  /** 처음 상태로(동작을 모두 멈춘다) */
  reset(): void;
  bone(name: string): THREE.Object3D | undefined;
  /** 뼈를 인물 기준 축(axis)으로 angle만큼 더 돌린다(동작 위에 얹는다: update 뒤에 부른다) */
  turn(name: string, axis: THREE.Vector3, angle: number): void;
  /** 뼈 월드 위치 */
  at(name: string, out?: THREE.Vector3): THREE.Vector3;
}

export const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

/** 이미 복제한 모델로 인물을 만든다(유나는 scene/yuna.ts가 체형을 고친 것을 넘긴다) */
export function actorFrom(model: THREE.Object3D, clips: THREE.AnimationClip[], root = new THREE.Group()): Actor {
  if (model.parent !== root) root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)]));
  let current: THREE.AnimationAction | undefined;
  let name = '';
  const bones = new Map<string, THREE.Object3D>();
  model.traverse((o) => bones.set(o.name, o));
  const bone = (n: string) => bones.get(n) ?? bones.get(n.replace('.', ''));
  return {
    root,
    model,
    play(clip, o = {}) {
      const a = actions.get(clip);
      if (!a || (clip === name && o.at === undefined)) return;
      a.reset();
      a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = !!o.once;
      a.timeScale = o.speed ?? 1;
      if (o.at !== undefined) a.time = o.at;
      a.play();
      if (current && current !== a && (o.fade ?? 0.3) > 0) a.crossFadeFrom(current, o.fade ?? 0.3, false);
      else if (current && current !== a) current.stop();
      current = a;
      name = clip;
    },
    reset() {
      mixer.stopAllAction();
      current = undefined;
      name = '';
    },
    update(dt) {
      mixer.update(dt);
      root.updateMatrixWorld(true);
    },
    bone,
    turn(n, axis, angle) {
      const b = bone(n);
      if (!b?.parent || angle === 0) return;
      model.getWorldQuaternion(_r);
      b.parent.getWorldQuaternion(_p);
      _a.copy(axis).applyQuaternion(_r).applyQuaternion(_p.invert());
      _q.setFromAxisAngle(_a, angle);
      b.quaternion.premultiply(_q);
      b.updateMatrixWorld(true);
    },
    at(n, out = new THREE.Vector3()) {
      const b = bone(n);
      return b ? b.getWorldPosition(out) : out.set(0, 0, 0);
    },
  };
}

export function actor(models: Models, n: ModelName): Actor | null {
  const m = models.clone(n);
  return m ? actorFrom(m, models.animations(n)) : null;
}

/** 부드러운 0~1 */
export const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
/** a~b 사이 진행(0~1) */
export const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** 눈 내리기(같은 순서로 그리면 같은 자리: 씨앗 고정) */
export function snowField(count: number, box: THREE.Box3, size = 0.09): { points: THREE.Points; update(t: number): void } {
  const geo = new THREE.BufferGeometry();
  const base = new Float32Array(count * 3);
  const pos = new Float32Array(count * 3);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const s = box.getSize(new THREE.Vector3());
  for (let i = 0; i < count; i++) {
    base[i * 3] = box.min.x + rnd() * s.x;
    base[i * 3 + 1] = rnd();
    base[i * 3 + 2] = box.min.z + rnd() * s.z;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = canvasTexture(32, 32, (g) => {
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.6, 'rgba(255,255,255,0.8)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
  });
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: tex, transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  return {
    points,
    update(t) {
      for (let i = 0; i < count; i++) {
        const fall = (base[i * 3 + 1]! - t * 0.12 * (0.7 + (i % 5) * 0.08)) % 1;
        const y = box.min.y + ((fall + 1) % 1) * s.y;
        pos[i * 3] = base[i * 3]! + Math.sin(t * 0.8 + i) * 0.25;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = base[i * 3 + 2]! + Math.cos(t * 0.6 + i * 1.3) * 0.2;
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
}
