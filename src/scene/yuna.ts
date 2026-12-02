// 유나(사용자가 준 에셋 custom/yuna.glb): 발바닥 가운데가 원점, +Y 위, +Z 정면, 마을 배율 1에서 키 3.20.
// 동작: Idle·Walk·WindowLook·DrawSeated·ShowSketch. 스케치북·연필은 GLB 안에 있고 동작에 따라 저절로 보이고 숨는다.
// 모델을 못 불러오면 null(장면이 그림책 화풍 세움판으로 대신한다).
import * as THREE from 'three';
import type { Models } from './models';
import { setShadows } from './winterLight';

export type YunaClip = 'Idle' | 'Walk' | 'WindowLook' | 'DrawSeated' | 'ShowSketch';

export interface YunaAvatar {
  root: THREE.Group;
  /** 동작 바꾸기(같은 동작이면 그대로). once: 한 번만 하고 마지막 자세 유지 */
  play(clip: YunaClip, o?: { once?: boolean; fade?: number; speed?: number }): void;
  /** 고개 돌리기(라디안, +는 유나의 왼쪽) · 고개 숙이기(라디안, +는 아래) */
  look(yaw: number, pitch?: number): void;
  update(dt: number): void;
}

/** 유나 키(게임 단위, 배율 1, 다리를 줄인 뒤) */
export const YUNA_HEIGHT = 3.2 - 1.549 * (1 - 0.8);

/** 아이 체형 고치기(2026-12-02 사용자: 어깨가 우람하고 다리가 길다): 다리 길이 비율 · 어깨를 안으로 · 팔 굵기 */
const LEG_K = 0.8;
const SHOULDER_IN = 0.07;
const ARM_THIN = 0.82;
const TORSO_TOP = 0.8;
/** 엉덩이 관절 높이(에셋 원래 값) → 다리를 줄이면 그만큼 몸 전체가 내려온다 */
const HIP_Y = 1.549;
const DROP = HIP_Y * (1 - LEG_K);

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * 메시(묶인 자세 좌표)와 뼈대를 같이 고친다. 메시는 여러 복제가 함께 쓰므로 한 번만, 뼈 위치·묶음 역행렬은 복제마다.
 * 동작 클립의 뼈 이동 값(위치)은 엉덩이·소품 말고는 지워 고친 뼈 길이를 그대로 쓰게 한다(동작은 회전으로만 움직인다).
 */
function childify(model: THREE.Object3D, clips: THREE.AnimationClip[]): void {
  model.updateMatrixWorld(true);
  const bone = (n: string) => model.getObjectByName(n) as THREE.Bone | undefined;
  const rest = new Map<string, THREE.Vector3>();
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) rest.set(o.name, o.getWorldPosition(new THREE.Vector3()));
  });
  const meshes: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh);
  });
  const armChild: Record<string, string> = { UpperArmL: 'ForearmL', ForearmL: 'HandL', UpperArmR: 'ForearmR', ForearmR: 'HandR' };
  const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _ab = new THREE.Vector3(), _c = new THREE.Vector3();
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    if (geo.userData.childified) continue;
    geo.userData.childified = true;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const idx = geo.getAttribute('skinIndex') as THREE.BufferAttribute;
    const wt = geo.getAttribute('skinWeight') as THREE.BufferAttribute;
    const names = mesh.skeleton.bones.map((b) => b.name);
    for (let i = 0; i < pos.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (wt.getComponent(i, k) > wt.getComponent(i, best)) best = k;
      const name = names[idx.getComponent(i, best)] ?? '';
      if (name === 'Sketchbook' || name === 'Pencil') continue; // 소품은 동작이 손에 붙여 준다
      _p.fromBufferAttribute(pos, i);
      const arm = /^(UpperArm|Forearm|Hand)[LR]$/.test(name);
      if (arm) {
        // 팔: 뼈 줄기에서 바깥으로 나온 거리를 줄여 가늘게(손은 덜), 어깨째 안쪽으로
        const a = rest.get(name)!;
        const child = armChild[name];
        if (child) {
          _a.copy(a);
          _ab.copy(rest.get(child)!).sub(a);
          const t = Math.min(1, Math.max(0, _c.copy(_p).sub(_a).dot(_ab) / _ab.lengthSq()));
          _c.copy(_a).addScaledVector(_ab, t);
          _p.sub(_c).multiplyScalar(ARM_THIN).add(_c);
        } else {
          _p.sub(a).multiplyScalar(0.92).add(a);
        }
        _p.x -= Math.sign(_p.x) * SHOULDER_IN;
        _p.y -= DROP;
      } else {
        // 몸: 엉덩이 아래(다리)는 줄이고 위는 그만큼 내린다. 어깨 언저리 몸통은 좁힌다
        if (name !== 'Head') _p.x *= 1 - (1 - TORSO_TOP) * smooth(2.0, 2.42, _p.y);
        _p.y = _p.y < HIP_Y ? _p.y * LEG_K : _p.y - DROP;
      }
      pos.setXYZ(i, _p.x, _p.y, _p.z);
    }
    pos.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  // 뼈: 엉덩이를 내리고 정강이·발 길이를 줄이고 어깨를 안으로
  const hips = bone('Hips');
  if (hips) hips.position.y -= DROP;
  for (const side of ['L', 'R']) {
    const shin = bone(`Shin${side}`), foot = bone(`Foot${side}`), upper = bone(`UpperArm${side}`);
    if (shin) shin.position.y *= LEG_K;
    if (foot) foot.position.y *= LEG_K;
    if (upper) upper.position.x -= Math.sign(upper.position.x) * SHOULDER_IN;
  }
  model.updateMatrixWorld(true);
  for (const mesh of meshes) {
    const sk = mesh.skeleton;
    sk.bones.forEach((b, i) => {
      if (b.name !== 'Sketchbook' && b.name !== 'Pencil') sk.boneInverses[i]!.copy(b.matrixWorld).invert();
    });
  }
  for (const clip of clips) {
    if (clip.userData.childified) continue;
    clip.userData.childified = true;
    clip.tracks = clip.tracks.filter((t) => {
      if (!t.name.endsWith('.position')) return true;
      const node = t.name.slice(0, -'.position'.length);
      if (node === 'Hips' || node === 'Sketchbook' || node === 'Pencil') {
        for (let i = 1; i < t.values.length; i += 3) t.values[i] = t.values[i]! - DROP;
        return true;
      }
      return false;
    });
  }
}

/** 스케치북 펼친 두 쪽: 사용자가 준 고래 그림(2026-12-02)으로 바꾼다. 재질은 복제끼리 같이 쓰므로 한 번만 */
let sketchTex: THREE.Texture | null = null;
function useWhaleSketch(model: THREE.Object3D): void {
  model.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || Array.isArray(m) || m.name !== 'Whale in coloured pencil' || m.userData.whale) return;
    m.userData.whale = true;
    if (!sketchTex) {
      sketchTex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/custom/yuna-sketchbook.jpg`, (t) => {
        t.needsUpdate = true;
      });
      sketchTex.flipY = false; // glTF 텍스처 좌표
      sketchTex.colorSpace = THREE.SRGBColorSpace;
      sketchTex.anisotropy = 4;
    }
    m.map = sketchTex;
    m.needsUpdate = true;
  });
}

export function createYuna(models: Models): YunaAvatar | null {
  const model = models.clone('yuna');
  if (!model) return null;
  childify(model, models.animations('yuna'));
  useWhaleSketch(model);
  const root = new THREE.Group();
  root.name = 'yuna';
  root.add(model);
  setShadows(model, true, false);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(models.animations('yuna').map((c) => [c.name, mixer.clipAction(c)]));
  let current: THREE.AnimationAction | undefined;
  let currentName = '';
  const head = model.getObjectByName('Head') ?? null;
  const spine = model.getObjectByName('Spine') ?? null;
  let yawWant = 0, pitchWant = 0, yawNow = 0, pitchNow = 0;
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();

  const play: YunaAvatar['play'] = (clip, o = {}) => {
    const a = actions.get(clip);
    if (!a || clip === currentName) return;
    a.reset();
    a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = !!o.once;
    a.timeScale = o.speed ?? 1;
    a.play();
    if (current) a.crossFadeFrom(current, o.fade ?? 0.35, false);
    current = a;
    currentName = clip;
  };
  play('Idle');

  return {
    root,
    play,
    look(yaw, pitch = 0) {
      yawWant = yaw;
      pitchWant = pitch;
    },
    update(dt) {
      mixer.update(dt);
      // 고개·윗몸을 동작 위에 살짝 더 돌린다(두리번거리기·내려다보기)
      const k = 1 - Math.exp(-dt * 6);
      yawNow += (yawWant - yawNow) * k;
      pitchNow += (pitchWant - pitchNow) * k;
      if (spine && Math.abs(yawNow) > 1e-3) spine.quaternion.multiply(_q.setFromEuler(_e.set(0, yawNow * 0.35, 0)));
      if (head && (Math.abs(yawNow) > 1e-3 || Math.abs(pitchNow) > 1e-3)) head.quaternion.multiply(_q.setFromEuler(_e.set(pitchNow, yawNow * 0.65, 0)));
    },
  };
}
