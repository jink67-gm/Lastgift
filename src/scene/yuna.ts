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

/** 유나 키(게임 단위, 배율 1) */
export const YUNA_HEIGHT = 3.2;

export function createYuna(models: Models): YunaAvatar | null {
  const model = models.clone('yuna');
  if (!model) return null;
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
