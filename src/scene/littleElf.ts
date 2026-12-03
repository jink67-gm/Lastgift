// 꼬마 요정: 사용자가 준 에셋(LittleElf.glb, 뼈대 17개, 동작 Idle·Walk·Carry·CarryWalk·Throw·Catch).
//   - 팀 옷(모자·목도리 = TeamCloth 재질)을 네 요정 색으로 칠하고, 모자에 무늬(줄·물방울·별·체크)를 입힌다(색만으로 구분하지 않는다).
//     원본에 UV가 없어서 머리 축을 중심으로 원통 UV를 만들어 붙인다(같은 형상은 한 번만).
//   - 모델에 없는 연출 동작(손 흔들기·손잡이 돌리기·물림·넘어지기)과 고개 숙이기·손 뻗기·지친 손 털기는 뼈를 돌려 만든다.
//   - 원점은 발바닥 중심, 앞은 +z(다른 요정과 같다). 모자 끝까지 키 ELF_TOTAL_HEIGHT.
// 시제품: tools/prototypes/little-elf.html
import * as THREE from 'three';
import type { ElfLook } from '../data/elves';
import { NO_POSE, type ElfPose, type ElfView } from './elf';
import { hatTexture } from './miniElf';
import type { Models } from './models';

/** 모자 끝까지 키(m). 예전 미니 요정(몸 1.1 m + 모자)과 비슷하게 */
export const ELF_TOTAL_HEIGHT = 1.42;

const X = new THREE.Vector3(1, 0, 0);
/**
 * 걸음: 모델의 Walk는 보폭이 작아(약 0.6 m/s) 게임 속도(3.6 m/s)로 움직이면 미끄러져 보인다.
 * 다리 흔들기를 키워(허벅지 ×2.2, 정강이 ×1.7) 꼬마 요정의 종종걸음 뜀으로 만들고, 실제 이동 속도에 맞춰 동작을 빠르게 한다.
 * natural = 흔들기를 키운 뒤 동작 속도 1일 때 땅을 밀고 나가는 속도(m/s, 키 1.42 m 기준).
 * 시제품 little-elf-gait.html로 디딘 발 미끄러짐을 재어 맞췄다(3.6 m/s에서 약 0.03 m/s)
 */
export const GAIT = {
  walk: { natural: 0.61 * 2.2, thigh: 2.2, shin: 1.7, arm: 1.4 },
  // 들고 걷기: 함께 들기(1.6 m/s)에서 디딘 발이 거의 안 미끄러지는 값(0.59 → -0.25 m/s, 0.75 → +0.15 m/s)
  carryWalk: { natural: 0.69, thigh: 1.8, shin: 1.5, arm: 1 },
  /** 가벼운 선물은 3.6 m/s로 들고 뛴다 → 동작을 그만큼 빠르게 할 수 있게 */
  maxRate: 4.5,
};
/**
 * 사람 걸음의 관절 각도(한 주기 0~1, 왼발이 땅에 닿는 순간 0, 라디안). 보행 분석 교과서의 평균 곡선(Winter, Perry)을
 * 몇 점으로 줄인 것: 엉덩이는 닿을 때 앞으로 약 30° → 밀어낼 때 뒤로 약 10°, 무릎은 닿은 뒤 15~20° 굽혀 충격을 받고
 * 발을 떼며 60° 넘게 굽혀 발을 들어 올린다. 꼬마 요정은 종종걸음이라 조금 크게 쓴다.
 */
const DEG = Math.PI / 180;
function gaitCurve(keys: readonly (readonly [number, number])[]) {
  return (u: number) => {
    const x = ((u % 1) + 1) % 1;
    let i = 0;
    while (i < keys.length - 2 && x > keys[i + 1]![0]) i++;
    const [u0, a0] = keys[i]!, [u1, a1] = keys[i + 1]!;
    const f = (x - u0) / (u1 - u0);
    const s = (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, f)))) / 2;
    return (a0 + (a1 - a0) * s) * DEG;
  };
}
const HIP_FLEX = gaitCurve([[0, 32], [0.12, 28], [0.3, 8], [0.5, -14], [0.6, -6], [0.75, 24], [0.88, 36], [1, 32]]);
const KNEE_FLEX = gaitCurve([[0, 6], [0.15, 22], [0.35, 6], [0.5, 10], [0.62, 42], [0.73, 68], [0.85, 40], [0.95, 8], [1, 6]]);
const ARM_SWING = gaitCurve([[0, 24], [0.5, -20], [1, 24]]);
/** 한 걸음 주기(두 걸음)에 나아가는 거리 = 엉덩이 높이 × STRIDE */
const STRIDE = 2.4;
/** 가벼운 선물을 들 때 위팔을 내리는 각(라디안) */
const CARRY_LOWER = 0.45;
/** 들고 있는 물건 자리를 두 손 가운데에서 앞으로(m, 요정 크기 1 기준) */
const CARRY_AHEAD = 0.07;
const Z = new THREE.Vector3(0, 0, 1);
const Y = new THREE.Vector3(0, 1, 0);

/** 팀 옷 형상에 원통 UV(머리 축 기준)를 한 번 만들어 둔다 */
const uvDone = new WeakSet<THREE.BufferGeometry>();
function addClothUv(g: THREE.BufferGeometry): void {
  if (uvDone.has(g) || g.getAttribute('uv')) return;
  uvDone.add(g);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  const h = bb.max.y - bb.min.y || 1;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = Math.atan2(pos.getX(i) - cx, pos.getZ(i) - cz) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = (pos.getY(i) - bb.min.y) / h;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

type Proc = 'Wave' | 'Interact' | 'HitRecieve' | 'Death' | 'GetUp' | 'Sling' | 'Climb' | 'ClimbOut' | 'Push' | 'Unlock' | 'Dig' | 'ShovelReady' | 'HandDig' | 'ShakePole' | 'MakeSnowball';
const PROCS: readonly string[] = ['Wave', 'Interact', 'HitRecieve', 'Death', 'GetUp', 'Sling', 'Climb', 'ClimbOut', 'Push', 'Unlock', 'Dig', 'ShovelReady', 'HandDig', 'ShakePole', 'MakeSnowball'];
/** 열쇠 자세로 만드는 동작(화면이 몸 위치·높이를 같은 박자로 옮긴다) */
const KEYED = new Set(['Climb', 'ClimbOut', 'Push', 'Unlock', 'Dig', 'ShovelReady', 'HandDig', 'ShakePole', 'MakeSnowball']);

/**
 * 열쇠 자세(라디안, 인물 기준 축): 허벅지 tl·tr(-: 앞으로 듦), 정강이 sl·sr(+: 무릎 굽힘), 허리 sp(+: 앞으로 숙임)·spY(비틀기),
 * 위팔 al·ar(-: 앞·위로 듦), 팔 벌리기 az, 아래팔 fa(-: 굽힘), 엉덩이 높이 hy(엉덩이 높이 배, -: 낮춤), 몸 기울기 lean(+: 앞으로)
 */
interface Key { u: number; tl: number; tr: number; sl: number; sr: number; sp: number; spY: number; al: number; ar: number; az: number; fa: number; hy: number; lean: number }
const K0: Omit<Key, 'u'> = { tl: 0, tr: 0, sl: 0, sr: 0, sp: 0, spY: 0, al: 0, ar: 0, az: 0, fa: 0, hy: 0, lean: 0 };
const key = (u: number, k: Partial<Omit<Key, 'u'>>): Key => ({ u, ...K0, ...k });
/**
 * 담 넘기(1.7초, 규칙 climbPose와 같은 박자로 몸 위치·높이가 움직인다). 바깥 → 안:
 * 웅크려 손을 뻗고 → 한 발씩 상자 위로 올라서 → 울타리 앞에서 허리를 숙여 두 손으로 울타리 위를 짚고 →
 * 두 다리를 가슴까지 접어 울타리 위로 넘기고 → 다리를 펴며 내려와 → 무릎을 굽혀 착지 → 일어선다
 */
const CLIMB_SEC = 1.7;
const CLIMB_KEYS: Key[] = [
  key(0, {}),
  key(0.14, { tl: -0.6, tr: -0.6, sl: 1.0, sr: 1.0, sp: 0.3, al: -1.6, ar: -1.6, fa: -0.2, hy: -0.2 }),
  key(0.25, { tl: -1.7, tr: -0.1, sl: 1.7, sr: 0.25, sp: 0.4, al: -1.9, ar: -1.7, fa: -0.3, lean: 0.15 }),
  key(0.36, { tl: -0.5, tr: -1.4, sl: 0.6, sr: 1.7, sp: 0.25, al: -2.1, ar: -2.2, fa: -0.2 }),
  key(0.46, { tl: -0.9, tr: -0.9, sl: 1.3, sr: 1.3, sp: 0.85, al: -1.05, ar: -1.05, fa: -0.15, hy: -0.18, lean: 0.25 }),
  key(0.56, { tl: -1.5, tr: -1.5, sl: 2.0, sr: 2.0, sp: 0.75, al: -0.7, ar: -0.7, fa: -0.1, hy: -0.05, lean: 0.35 }),
  key(0.65, { tl: -1.7, tr: -1.6, sl: 2.1, sr: 2.0, sp: 0.55, al: -0.35, ar: -0.35, az: 0.25, lean: 0.2 }),
  key(0.76, { tl: -0.35, tr: -0.45, sl: 0.35, sr: 0.5, sp: 0.15, al: -2.1, ar: -2.1, az: 0.7, lean: 0.05 }),
  key(0.86, { tl: -1.15, tr: -1.15, sl: 1.85, sr: 1.85, sp: 0.55, al: -1.0, ar: -1.0, az: 0.5, hy: -0.4, fa: -0.4, lean: 0.1 }),
  key(0.94, { tl: -0.4, tr: -0.4, sl: 0.6, sr: 0.6, sp: 0.15, al: -0.4, ar: -0.4, az: 0.2, hy: -0.1 }),
  key(1, {}),
];
/**
 * 안 → 바깥 담 넘기(1.7초): 웅크려 두 팔을 위로 → 아래 가로대에 한 발을 딛고 두 손으로 울타리 위를 잡아 →
 * 끌어올려 두 다리를 접어 넘기고 → 상자 위에 웅크려 내려앉아 → 상자 끝으로 걸어 → 폴짝 뛰어내려 착지
 */
const CLIMB_OUT_KEYS: Key[] = [
  key(0, {}),
  key(0.12, { tl: -0.6, tr: -0.6, sl: 1.1, sr: 1.1, sp: 0.2, al: -2.6, ar: -2.6, fa: -0.1, hy: -0.22 }),
  key(0.28, { tl: -1.2, tr: -0.15, sl: 1.5, sr: 0.3, sp: 0.3, al: -2.3, ar: -2.3, fa: -0.6, lean: 0.12 }),
  key(0.37, { tl: -1.5, tr: -1.2, sl: 1.9, sr: 1.6, sp: 0.7, al: -1.0, ar: -1.0, fa: -0.2, lean: 0.3 }),
  key(0.46, { tl: -1.7, tr: -1.6, sl: 2.1, sr: 2.0, sp: 0.55, al: -0.35, ar: -0.35, az: 0.25, lean: 0.2 }),
  key(0.6, { tl: -1.0, tr: -1.0, sl: 1.6, sr: 1.6, sp: 0.45, al: -1.2, ar: -1.2, az: 0.4, hy: -0.32, fa: -0.3 }),
  key(0.66, { tl: -0.45, tr: 0.15, sl: 0.6, sr: 0.3, sp: 0.15, al: -0.6, ar: -0.6, az: 0.3, hy: -0.08 }),
  key(0.72, { tl: 0.1, tr: -0.5, sl: 0.3, sr: 0.7, sp: 0.15, al: -0.6, ar: -0.6, az: 0.3, hy: -0.1 }),
  key(0.77, { tl: -0.7, tr: -0.7, sl: 1.1, sr: 1.1, sp: 0.35, al: 0.4, ar: 0.4, hy: -0.22 }),
  key(0.81, { tl: -0.5, tr: -0.2, sl: 0.9, sr: 0.5, sp: 0.1, al: -2.3, ar: -2.3, az: 0.6 }),
  key(0.86, { tl: -1.15, tr: -1.15, sl: 1.85, sr: 1.85, sp: 0.55, al: -1.0, ar: -1.0, az: 0.5, hy: -0.4, fa: -0.4, lean: 0.1 }),
  key(0.94, { tl: -0.4, tr: -0.4, sl: 0.6, sr: 0.6, sp: 0.15, al: -0.4, ar: -0.4, az: 0.2, hy: -0.1 }),
  key(1, {}),
];
/**
 * 상자 밀기(0.8초, 규칙 pushPose와 같은 박자): 다가가 두 손을 상자 윗모서리에 대고 몸을 기울여 버티고 →
 * 짧게 두 걸음 내디디며 민다 → 멈춰 몸을 세운다
 */
const PUSH_SEC = 0.8;
const PUSH_BRACE = { tl: -0.55, tr: 0.35, sl: 0.55, sr: 0.25, sp: 0.3, al: -1.5, ar: -1.5, fa: -0.35, hy: -0.1, lean: 0.3 };
const PUSH_KEYS: Key[] = [
  key(0, {}),
  key(0.2, PUSH_BRACE),
  key(0.38, { tl: 0.3, tr: -0.65, sl: 0.25, sr: 0.75, sp: 0.35, al: -1.55, ar: -1.55, fa: -0.2, hy: -0.12, lean: 0.36 }),
  key(0.56, { ...PUSH_BRACE, lean: 0.36, sp: 0.35, fa: -0.2 }),
  key(0.74, { tl: 0.25, tr: -0.5, sl: 0.25, sr: 0.6, sp: 0.3, al: -1.5, ar: -1.5, fa: -0.3, hy: -0.1, lean: 0.3 }),
  key(0.88, { tl: -0.15, tr: -0.1, sl: 0.25, sr: 0.2, sp: 0.15, al: -1.3, ar: -1.3, fa: -0.4, hy: -0.04, lean: 0.12 }),
  key(1, {}),
];
/**
 * 자물쇠 열기(1.4초, 규칙 unlock과 같은 박자. 문 쪽을 보고 선다): 오른손에 든 열쇠를 앞으로 내밀고 →
 * 왼손으로 자물쇠를 받치고 열쇠를 꽂아 → 손목을 돌리듯 몸을 살짝 비튼다 → 자물쇠가 풀리면 움찔 반 걸음 물러섰다가 →
 * 두 팔을 번쩍 든다
 */
const UNLOCK_SEC = 1.4;
const UNLOCK_IN = { tl: -0.15, tr: 0.05, sl: 0.25, sr: 0.1, sp: 0.22, al: -0.95, ar: -1.3, fa: -0.15, lean: 0.08 };
const UNLOCK_KEYS: Key[] = [
  key(0, {}),
  key(0.12, { al: -0.3, ar: -1.0, fa: -0.6, sp: 0.1 }),
  key(0.3, UNLOCK_IN),
  key(0.42, { ...UNLOCK_IN, spY: -0.2 }),
  key(0.55, { ...UNLOCK_IN, spY: -0.22, sp: 0.25 }),
  key(0.64, { tl: 0.2, tr: -0.35, sl: 0.3, sr: 0.45, sp: -0.05, al: -0.5, ar: -0.7, fa: -0.6, lean: -0.08 }),
  key(0.78, { tl: -0.3, tr: -0.3, sl: 0.45, sr: 0.45, al: -2.8, ar: -2.8, az: 0.35, fa: -0.2, hy: 0.04 }),
  key(0.9, { al: -2.5, ar: -2.5, az: 0.3, fa: -0.3 }),
  key(1, {}),
];
/**
 * 삽질 한 번(0.5초): 무릎을 굽히고 허리를 숙여 날을 눈에 꽂고 → 들어 올리며 → 몸을 옆으로 비틀어 눈을 던지고 → 다시 잡는다
 */
const DIG_SEC = 0.5;
const DIG_KEYS: Key[] = [
  key(0, { tl: -0.35, tr: -0.35, sl: 0.5, sr: 0.5, sp: 0.2, al: -0.9, ar: -0.9, fa: -0.6, hy: -0.06 }),
  key(0.32, { tl: -0.8, tr: -0.5, sl: 1.15, sr: 0.8, sp: 0.6, al: -0.55, ar: -0.55, fa: -0.25, hy: -0.2, lean: 0.12 }),
  key(0.58, { tl: -0.4, tr: -0.3, sl: 0.6, sr: 0.45, sp: 0.25, spY: 0.25, al: -1.5, ar: -1.5, fa: -0.7, hy: -0.07 }),
  key(0.78, { tl: -0.2, tr: -0.2, sl: 0.3, sr: 0.3, sp: 0.05, spY: 0.7, al: -2.0, ar: -1.8, fa: -0.4 }),
  key(1, { tl: -0.35, tr: -0.35, sl: 0.5, sr: 0.5, sp: 0.2, al: -0.9, ar: -0.9, fa: -0.6, hy: -0.06 }),
];
/**
 * 0장 눈더미 손으로 파기(0.8초): 무릎 꿇고 앞으로 숙여 → 왼손·오른손 번갈아 눈을 긁어 뒤로 퍼내고 →
 * 마지막에 두 손으로 한 움큼 떠서 옆으로 휙 던진다
 */
const HAND_DIG_SEC = 0.8;
const KNEEL = { tl: -1.15, tr: -1.15, sl: 1.95, sr: 1.95, hy: -0.38, sp: 0.6, lean: 0.12 };
const HAND_DIG_KEYS: Key[] = [
  key(0, {}),
  key(0.14, { ...KNEEL, al: -1.0, ar: -1.0, fa: -0.35 }),
  key(0.3, { ...KNEEL, al: -0.15, ar: -1.25, fa: -0.05, spY: 0.12 }),
  key(0.46, { ...KNEEL, al: -1.25, ar: -0.15, fa: -0.05, spY: -0.12 }),
  key(0.62, { ...KNEEL, al: -0.15, ar: -1.25, fa: -0.05, spY: 0.12 }),
  key(0.74, { ...KNEEL, al: -0.5, ar: -0.5, fa: -0.6, az: -0.1 }),
  key(0.86, { ...KNEEL, sp: 0.35, spY: 0.45, al: -1.9, ar: -1.6, fa: -0.3, hy: -0.3 }),
  key(1, {}),
];
/**
 * 0장 노점 차양 흔들기(0.85초): 두 팔을 높이 뻗어 차양 기둥을 잡고 → 몸을 좌우로 비틀며 앞뒤로 흔든다 → 놓는다
 */
const SHAKE_POLE_SEC = 0.85;
const GRIP_UP = { tl: -0.15, tr: 0.12, sl: 0.3, sr: 0.2, al: -2.55, ar: -2.45, fa: -0.35, az: -0.08 };
const SHAKE_POLE_KEYS: Key[] = [
  key(0, {}),
  key(0.14, GRIP_UP),
  key(0.25, { ...GRIP_UP, spY: 0.28, lean: -0.08, hy: -0.04, ar: -2.2 }),
  key(0.37, { ...GRIP_UP, spY: -0.28, lean: 0.07, al: -2.2 }),
  key(0.49, { ...GRIP_UP, spY: 0.28, lean: -0.08, hy: -0.04, ar: -2.2 }),
  key(0.61, { ...GRIP_UP, spY: -0.28, lean: 0.07, al: -2.2 }),
  key(0.73, { ...GRIP_UP, spY: 0.12, lean: -0.03 }),
  key(0.86, { tl: -0.1, tr: -0.1, sl: 0.15, sr: 0.15, al: -1.0, ar: -1.0, fa: -0.4 }),
  key(1, {}),
];
/**
 * 0장 눈뭉치 만들기(1초): 쪼그려 앉아 두 손으로 눈을 퍼 올리고 → 일어서며 두 손을 가슴 앞에 모아 →
 * 손바닥으로 토닥토닥 굴려 뭉친다 → 오른손에 쥔다
 */
const MAKE_SNOWBALL_SEC = 1.0;
const SQUAT = { tl: -1.2, tr: -1.2, sl: 2.0, sr: 2.0, hy: -0.4, sp: 0.5, lean: 0.08 };
const PAT = { tl: -0.15, tr: -0.15, sl: 0.25, sr: 0.25, hy: -0.04, sp: 0.12, fa: -1.25, az: -0.18 };
const MAKE_SNOWBALL_KEYS: Key[] = [
  key(0, {}),
  key(0.18, { ...SQUAT, al: -0.75, ar: -0.75, fa: -0.2 }),
  key(0.34, { ...SQUAT, al: -0.25, ar: -0.25, fa: -0.05, az: -0.12 }),
  key(0.48, { ...SQUAT, al: -0.9, ar: -0.9, fa: -0.9, az: -0.15, sp: 0.4 }),
  key(0.6, { ...PAT, al: -1.25, ar: -0.95 }),
  key(0.7, { ...PAT, al: -0.95, ar: -1.25 }),
  key(0.8, { ...PAT, al: -1.25, ar: -0.95 }),
  key(0.9, { ...PAT, al: -0.4, ar: -1.0, fa: -1.1, az: 0 }),
  key(1, {}),
];
/** 열쇠 자세 동작의 길이(초): act(…, { at })로 진행을 규칙에 맞출 때 쓴다 */
const KEYED_SEC: Record<string, number> = { Climb: CLIMB_SEC, ClimbOut: CLIMB_SEC, Push: PUSH_SEC, Unlock: UNLOCK_SEC, Dig: DIG_SEC, HandDig: HAND_DIG_SEC, ShakePole: SHAKE_POLE_SEC, MakeSnowball: MAKE_SNOWBALL_SEC };
/** 삽을 들고 서 있을 때(무릎 살짝 굽혀 두 손으로 앞에) */
const SHOVEL_READY = DIG_KEYS[0]!;
/** 열쇠 자세 사이를 부드럽게 */
function sampleKeys(keys: readonly Key[], u: number): Omit<Key, 'u'> {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1]!.u) i++;
  const a = keys[i]!, b = keys[i + 1]!;
  const f0 = Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u)));
  const f = f0 * f0 * (3 - 2 * f0);
  const out = { ...K0 };
  for (const k of Object.keys(K0) as (keyof typeof K0)[]) out[k] = a[k] + (b[k] - a[k]) * f;
  return out;
}
/** 자루 메기(허리 굽혀 두 손으로 잡고 → 머리 위로 → 어깨 너머 등으로) 걸리는 시간(초) */
const SLING_SEC = 1.2;
/**
 * 등에 멘 자루(산타처럼): 묶은 입구(자루 목, 자루 원점에서 neck 높이)를 오른쪽 어깨에 걸쳐 오른손으로 잡고,
 * 몸통은 등 뒤로 늘어진다. shoulder = 등뼈에서 오른쪽 어깨 위(요정 크기 1 기준, 요정 오른쪽 = -x), dir = 몸통 → 목 방향
 */
const PACK = { shoulder: { x: -0.13, y: 0.2, z: -0.02 }, dir: { x: -0.12, y: 0.72, z: 0.62 }, neck: 0.8, scale: 0.6 } as const;
/** 일어나기(뒤로 쓰러진 자세 → 앉기 → 쪼그려 앉기 → 서기) 걸리는 시간(초) */
const GETUP_SEC = 1.6;

export function createLittleElf(models: Models, look: ElfLook): ElfView | null {
  const model = models.clone('littleElf');
  if (!model) return null;
  const root = new THREE.Group();
  root.add(model);

  // 칠하기: 팀 옷 = 요정 색 + 모자 무늬, 나머지는 원본 색(정점 색) 그대로
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = false;
    m.frustumCulled = false; // 뼈로 움직이는 모델: 처음 경계 상자로 잘려 사라지지 않게
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    m.material = mat;
    if (mat.name.startsWith('TeamCloth')) {
      addClothUv(m.geometry);
      const tex = hatTexture(look.hat, look.pattern, look.accent);
      tex.repeat.set(2, 1.5);
      mat.map = tex;
      mat.color.set('#ffffff');
    }
    mat.metalness = 0;
    mat.roughness = 0.85;
  });

  const bone = (n: string) => {
    let b: THREE.Bone | null = null;
    const want = n.replace(/\./g, '');
    model.traverse((o) => {
      if (!b && (o as THREE.Bone).isBone && o.name.replace(/\./g, '') === want) b = o as THREE.Bone;
    });
    return b as THREE.Bone | null;
  };
  const B = {
    hips: bone('Hips'),
    thl: bone('Thigh.L'),
    thr: bone('Thigh.R'),
    shl: bone('Shin.L'),
    shr: bone('Shin.R'),
    spine: bone('Spine'),
    head: bone('Head'),
    ul: bone('UpperArm.L'),
    ur: bone('UpperArm.R'),
    fl: bone('Forearm.L'),
    fr: bone('Forearm.R'),
    gl: bone('Grip.L'),
    gr: bone('Grip.R'),
  };

  const mixer = new THREE.AnimationMixer(model);
  const clips = new Map(models.animations('littleElf').map((c) => [c.name, c] as const));
  const action = (n: string) => {
    const c = clips.get(n);
    return c ? mixer.clipAction(c) : null;
  };
  const A = { idle: action('Idle'), walk: action('Walk'), carry: action('Carry'), carryWalk: action('CarryWalk'), throw: action('Throw'), catch: action('Catch') };
  A.idle?.play();
  mixer.update(0.3);
  model.updateMatrixWorld(true);

  // 다리·팔 흔들기를 키우는 기준(서 있을 때 뼈 방향)
  const restQ = new Map<THREE.Bone, THREE.Quaternion>();
  for (const b of [B.thl, B.thr, B.shl, B.shr, B.ul, B.ur]) if (b) restQ.set(b, b.quaternion.clone());
  const _ax = new THREE.Vector3();
  // 애니메이션 믹서는 값이 바뀌지 않은 뼈를 다시 쓰지 않는다(들고 서 있기처럼 팔이 멈춘 동작).
  // 그러면 매 화면 더한 회전이 쌓여 팔이 점점 올라간다 → 더하기 전의 깨끗한 값을 두고, 믹서 전에 되돌리고 믹서 뒤에 다시 잰다
  const touched = [B.ul, B.ur, B.fl, B.fr, B.spine, B.head, B.thl, B.thr, B.shl, B.shr].filter((b): b is THREE.Bone => !!b);
  const clean = touched.map((b) => b.quaternion.clone());
  let speed = 0;
  /** 걷기 세기(0~1): 서고 걷기 사이를 부드럽게(몸 들썩임·기울기·엉덩이 흔들기) */
  let walkW = 0;
  /** 걸음 주기(0~1, 왼발이 땅에 닿는 순간 0) */
  let gaitPh = 0;
  const _jq = new THREE.Quaternion();
  /** 뼈를 서 있는 자세에서 X축으로 angle만큼(옆 벌림 side는 axis2 축) 돌린 자세로, 세기 w만큼 옮긴다 */
  const setJoint = (b: THREE.Bone | null, angle: number, w: number, axis2?: THREE.Vector3, side = 0) => {
    const r0 = b && restQ.get(b);
    if (!b || !r0) return;
    _jq.copy(b.quaternion);
    b.quaternion.copy(r0);
    turn(b, X, angle);
    if (axis2 && side) turn(b, axis2, side);
    const target = b.quaternion.clone();
    b.quaternion.copy(_jq).slerp(target, Math.min(1, w));
  };
  /** 보이는 방향(라디안): 판정 방향이 8방향으로 툭 바뀌어도 몸은 빠르게 돌아선다 */
  let shownYaw = NaN;
  const lastPos = new THREE.Vector3(NaN, 0, 0);
  const _wp = new THREE.Vector3();

  // 키를 맞추고 발바닥을 원점에
  let box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar((ELF_TOTAL_HEIGHT / (box.max.y - box.min.y)) * model.scale.x);
  model.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  const baseY = model.position.y;
  // 엉덩이 자리(모델 원점 → 엉덩이, 서 있을 때). 일어나기는 엉덩이를 축으로 몸을 세운다
  const hipV = new THREE.Vector3();
  if (B.hips) {
    model.updateMatrixWorld(true);
    root.updateMatrixWorld(true);
    root.worldToLocal(B.hips.getWorldPosition(hipV));
    hipV.y -= baseY;
  } else hipV.set(0, ELF_TOTAL_HEIGHT * 0.45, 0);
  const hipH = hipV.y;
  /** 일어나기 열쇠 자세: 몸 기울기(rot, 뒤로 -)·엉덩이 자리(앞 +z)·허벅지(-: 앞으로)·정강이(+: 뒤로 접기)·허리·팔 */
  const GETUP_KEYS = [
    { u: 0, rot: -1.45, hz: -0.99 * hipH, hy: 0.12 + 0.12 * hipH, thigh: 0, shin: 0, spine: 0, armX: 0, armZ: 0.9 },
    { u: 0.34, rot: -0.08, hz: -0.88 * hipH, hy: 0.16, thigh: -1.45, shin: 0.05, spine: 0.3, armX: -0.35, armZ: 0.35 },
    { u: 0.66, rot: 0.3, hz: -0.32 * hipH, hy: 0.48 * hipH, thigh: -1.75, shin: 2.0, spine: 0.35, armX: -0.7, armZ: 0.15 },
    { u: 1, rot: 0, hz: 0, hy: hipH, thigh: 0, shin: 0, spine: 0, armX: 0, armZ: 0 },
  ] as const;
  const _hip = new THREE.Vector3(), _eul = new THREE.Euler();
  let crouchW = 0;
  // 등에 멘 자루
  let pack: THREE.Object3D | null = null;
  let packTie: THREE.Object3D | null = null;
  let packT = Infinity; // 메기 시작부터 흐른 시간(Infinity = 이미 멤)
  const packFrom = new THREE.Vector3();
  const packFromQ = new THREE.Quaternion();
  let packFromS = 1;
  const _sp = new THREE.Vector3(), _pk = new THREE.Vector3(), _c1 = new THREE.Vector3(), _pq = new THREE.Quaternion();

  // 발밑 그림자
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: '#1b2433', transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  // 인물 기준 축으로 뼈를 돌린다(뼈마다 축 방향이 달라도 같은 뜻: X = 앞으로 들기, Z = 옆으로 벌리기, Y = 비틀기)
  const _r = new THREE.Quaternion(), _p = new THREE.Quaternion(), _q = new THREE.Quaternion(), _a = new THREE.Vector3();
  const turn = (b: THREE.Object3D | null, axis: THREE.Vector3, angle: number) => {
    if (!b?.parent || Math.abs(angle) < 1e-5) return;
    model.getWorldQuaternion(_r);
    b.parent.getWorldQuaternion(_p);
    _a.copy(axis).applyQuaternion(_r).applyQuaternion(_p.invert());
    b.quaternion.premultiply(_q.setFromAxisAngle(_a, angle));
  };

  type Gait = 'idle' | 'walk' | 'carry' | 'carryWalk';
  let gait: Gait = 'idle';
  const actionOf = (g: Gait) => A[g] ?? A.idle;
  let clipOverride: THREE.AnimationAction | null = null;
  // 뼈로 만드는 연출 동작: 세기(0~1)를 부드럽게 올리고 내린다
  let proc: Proc | null = null;
  let procW = 0;
  let procFade = 0.25;
  let procT = 0;
  let procOnce = false;
  let procSpeed = 1;
  let lastProc: Proc | null = null;
  let lookDown = 0;
  let last = -1;
  let reachW = 0;
  let carryW = 0;

  const crossTo = (to: THREE.AnimationAction | null, from: THREE.AnimationAction | null, fade: number) => {
    if (!to || to === from) return;
    to.reset().play();
    if (from) from.crossFadeTo(to, fade, false);
  };

  const _l = new THREE.Vector3(), _rr = new THREE.Vector3();
  return {
    root,
    act(name, o = {}) {
      if (name === null) {
        if (clipOverride) crossTo(actionOf(gait), clipOverride, o.fade ?? 0.25);
        clipOverride = null;
        proc = null;
        procFade = o.fade ?? 0.25;
        return true;
      }
      if (PROCS.includes(name)) {
        if (o.at !== undefined) procT = o.at * (KEYED_SEC[name] ?? 1);
        else if (proc !== name) procT = 0;
        proc = name as Proc;
        lastProc = proc;
        procFade = o.fade ?? 0.25;
        procOnce = !!o.once;
        procSpeed = o.speed ?? 1;
        return true;
      }
      const next = action(name);
      if (!next) return false;
      if (next === clipOverride) return true;
      next.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      next.clampWhenFinished = true;
      next.timeScale = o.speed ?? 1;
      crossTo(next, clipOverride ?? actionOf(gait), o.fade ?? 0.2);
      clipOverride = next;
      return true;
    },
    look(down) {
      lookDown = Math.max(0, Math.min(1, down));
    },
    backpack(obj, o = {}) {
      if (obj === null) {
        const old = pack;
        if (old) {
          old.parent?.remove(old);
          pack = null;
          packTie = null;
        }
        return old;
      }
      // 지금 자리(월드)를 기억해 두고 요정에게 붙인다
      root.updateMatrixWorld(true);
      obj.updateMatrixWorld(true);
      obj.getWorldPosition(_pk);
      packFrom.copy(root.worldToLocal(_pk.clone()));
      obj.getWorldQuaternion(packFromQ);
      packFromQ.premultiply(root.getWorldQuaternion(_pq).invert());
      packFromS = obj.getWorldScale(_pk).y / (root.getWorldScale(_c1).y || 1);
      root.add(obj);
      pack = obj;
      packTie = obj.getObjectByName('sackTie') ?? null;
      packT = o.sling ? 0 : Infinity;
      if (o.sling) {
        procT = 0;
        proc = 'Sling';
        lastProc = proc;
        procFade = 0.3;
        procOnce = true;
        procSpeed = 1;
      }
      return obj;
    },
    hands(l, r) {
      if (!B.gl || !B.gr) return false;
      B.gl.getWorldPosition(l);
      B.gr.getWorldPosition(r);
      return true;
    },
    carryFrame(pos, quat) {
      if (!B.gl || !B.gr) return false;
      B.gl.getWorldPosition(_l);
      B.gr.getWorldPosition(_rr);
      pos.addVectors(_l, _rr).multiplyScalar(0.5);
      // 방향: 요정이 보는 쪽(두 손 높이 차이만큼 옆으로 기운다)
      root.getWorldQuaternion(quat);
      const side = _a.subVectors(_l, _rr);
      const tilt = side.lengthSq() > 1e-8 ? Math.atan2(side.y, Math.hypot(side.x, side.z)) : 0;
      quat.multiply(_q.setFromAxisAngle(Z, -tilt));
      // 팔이 짧은 모델: 물건 자리를 두 손 가운데에서 조금 앞으로(큰 공도 배에 붙지 않게). 앞 = 몸 → 두 손 방향(땅과 나란히)
      root.getWorldPosition(_l);
      _a.set(pos.x - _l.x, 0, pos.z - _l.z);
      if (_a.lengthSq() > 1e-6) pos.addScaledVector(_a.normalize(), CARRY_AHEAD * (root.getWorldScale(_l).y || 1));
      return true;
    },
    animate(timeSec, moving, pose: ElfPose = NO_POSE) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, timeSec - last));
      last = timeSec;
      const holding = pose.carry !== 'none';
      const want: Gait = holding ? (moving ? 'carryWalk' : 'carry') : moving ? 'walk' : 'idle';
      if (want !== gait) {
        if (!clipOverride) crossTo(actionOf(want), actionOf(gait), 0.18);
        gait = want;
      }
      // 실제로 땅 위를 움직인 빠르기(m/s, 부드럽게). 요정 크기(장마다 ELF_SCALE)만큼 보폭도 크다
      root.getWorldPosition(_wp);
      if (dt > 0 && Number.isFinite(lastPos.x)) {
        const v = Math.hypot(_wp.x - lastPos.x, _wp.z - lastPos.z) / dt;
        speed += (Math.min(v, 8) - speed) * (1 - Math.exp(-dt * 10));
      }
      lastPos.copy(_wp);
      const scale = root.getWorldScale(_ax).y || 1;
      const scale0 = scale;
      const g = gait === 'carryWalk' ? GAIT.carryWalk : GAIT.walk;
      // 막혀서 제자리걸음일 때는 천천히(속도 1)
      const rate = moving ? Math.min(GAIT.maxRate, Math.max(1, speed / scale / g.natural)) : 1;
      if (A.walk) A.walk.timeScale = rate;
      if (A.carryWalk) A.carryWalk.timeScale = rate;
      touched.forEach((b, i) => b.quaternion.copy(clean[i]!));
      mixer.update(dt);
      touched.forEach((b, i) => clean[i]!.copy(b.quaternion));
      // 한 번만 하는 모델 동작(던지기·받기)은 끝나면 걷기·서 있기로 저절로 돌아간다
      if (clipOverride && clipOverride.loop === THREE.LoopOnce && clipOverride.time >= clipOverride.getClip().duration - 1e-3) {
        crossTo(actionOf(gait), clipOverride, 0.25);
        clipOverride = null;
      }
      // 걸음: 모델의 짧은 Walk를 키우면 무릎이 거의 안 굽어 목각 인형 같았다 →
      // 사람 걸음 관절 각도 곡선(보행 분석 자료의 엉덩이·무릎 굽힘, 한 걸음 주기)으로 다리를 직접 움직이고 팔은 반대로 흔든다.
      // 주기는 실제로 간 거리로 나아간다(발이 미끄러져 보이지 않게, 한 주기 = 두 걸음 = 엉덩이 높이의 STRIDE배)
      gaitPh = (gaitPh + (speed * dt) / Math.max(0.05, hipH * scale * STRIDE)) % 1;
      if (walkW > 0.01 && !clipOverride && (gait === 'walk' || gait === 'carryWalk')) {
        const heavy = gait === 'carryWalk';
        const amp = heavy ? 0.65 : 1;
        const legs: [THREE.Bone | null, THREE.Bone | null, number][] = [
          [B.thl, B.shl, gaitPh],
          [B.thr, B.shr, (gaitPh + 0.5) % 1],
        ];
        for (const [th, sh, ph] of legs) {
          setJoint(th, -HIP_FLEX(ph) * amp, walkW);
          setJoint(sh, KNEE_FLEX(ph) * amp, walkW);
        }
        if (!heavy) {
          // 팔: 반대쪽 다리와 함께 앞으로(왼팔 ↔ 오른다리)
          setJoint(B.ul, -ARM_SWING(gaitPh + 0.5), walkW, Z, 0.12);
          setJoint(B.ur, -ARM_SWING(gaitPh), walkW, Z, -0.12);
        }
      }

      // ── 뼈로 더하는 동작 ──
      // 연출 동작 세기: 일정한 빠르기로 올리고(0.3초) 내린 뒤(fade) 부드러운 곡선을 씌운다(첫 화면에 팔이 튀지 않게)
      procW = proc ? Math.min(1, procW + dt / (proc && KEYED.has(proc) ? 0.08 : 0.3)) : Math.max(0, procW - dt / Math.max(0.05, procFade));
      procT += dt * procSpeed;
      const w = procW * procW * (3 - 2 * procW);
      const kind = proc ?? lastProc;
      model.rotation.x = 0;
      model.rotation.z = 0;
      model.position.y = baseY;
      model.position.z = 0;
      // ── 자연스러운 걸음(목각 인형처럼 딱딱하지 않게) ──
      // 1) 돌아설 때 몸이 툭 꺾이지 않고 빠르게 돌아선다(판정·발자국은 그대로, 보이는 몸만)
      const rootYaw = _eul.setFromQuaternion(root.getWorldQuaternion(_q), 'YXZ').y;
      if (!Number.isFinite(shownYaw) || dt === 0 || Math.abs(_eul.x) > 0.3 || Math.abs(_eul.z) > 0.3) shownYaw = rootYaw;
      let dy = rootYaw - shownYaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      shownYaw += dy * (1 - Math.exp(-dt * 16));
      const lag = Math.atan2(Math.sin(shownYaw - rootYaw), Math.cos(shownYaw - rootYaw));
      model.rotation.y = Math.abs(lag) < 1.2 ? lag : 0;
      // 2) 걷기 세기: 걷기 시작·멈춤이 부드럽게
      const walking = moving && !clipOverride && (gait === 'walk' || gait === 'carryWalk');
      walkW += ((walking ? Math.min(1, speed / Math.max(0.3, scale0 * 1.2)) : 0) - walkW) * (1 - Math.exp(-dt * 10));
      // 3) 발을 디딜 때마다 몸이 살짝 들썩이고, 앞으로 조금 기울고, 엉덩이가 좌우로 흔들리며 윗몸·고개는 반대로 비튼다
      if (walkW > 0.01) {
        const ph = gaitPh * Math.PI * 2;
        const heavy = gait === 'carryWalk';
        // 몸은 한 발로 디디고 선 순간(주기 30%·80%)에 가장 높고, 발을 내딛는 순간에 가장 낮다
        model.position.y += (heavy ? 0.018 : 0.035) * (0.5 + 0.5 * Math.cos(4 * Math.PI * (gaitPh - 0.3))) * walkW - (heavy ? 0.01 : 0.02) * walkW;
        model.rotation.x = (heavy ? 0.03 : 0.1) * walkW;
        model.rotation.z = (heavy ? 0.03 : 0.06) * Math.sin(ph) * walkW;
        turn(B.spine, Y, (heavy ? 0.04 : 0.14) * Math.sin(ph) * walkW);
        turn(B.head, Y, -0.1 * Math.sin(ph) * walkW);
        turn(B.head, X, -0.06 * walkW);
      }
      if (w > 0.002 && kind) {
        if (kind === 'Wave') {
          // 오른팔을 옆으로 높이 들고 아래팔을 흔든다
          turn(B.ur, Z, -2.5 * w);
          turn(B.fr, Z, (-0.5 + Math.sin(procT * 9) * 0.45) * w);
        } else if (kind === 'Interact') {
          // 두 손을 앞으로 내밀어 손잡이를 돌리듯(빙글)
          const s = Math.sin(procT * 8), c = Math.cos(procT * 8);
          turn(B.ul, X, (-1.15 + s * 0.25) * w);
          turn(B.ur, X, (-1.15 + c * 0.25) * w);
          turn(B.fl, X, -0.5 * w);
          turn(B.fr, X, -0.5 * w);
          turn(B.spine, X, 0.12 * w);
        } else if (kind === 'HitRecieve') {
          // 깜짝: 몸을 뒤로 젖히고 두 팔을 살짝 든다(한 번)
          const k = procOnce ? Math.sin(Math.min(1, procT / 0.55) * Math.PI) : 1;
          turn(B.spine, X, -0.45 * w * k);
          turn(B.ul, Z, 0.6 * w * k);
          turn(B.ur, Z, -0.6 * w * k);
          if (procOnce && procT > 0.55) proc = null;
        } else if (kind === 'Sling') {
          // 허리 굽혀 두 손으로 자루 목을 잡고(0~0.35) → 머리 위로 들어(~0.7) → 어깨 너머 등으로 넘기고 끈을 잡는다(~1)
          const u = Math.min(1, procT / SLING_SEC);
          const sm = (a: number, b: number) => {
            const x = Math.min(1, Math.max(0, (u - a) / (b - a)));
            return x * x * (3 - 2 * x);
          };
          const bend = sm(0, 0.25) * (1 - sm(0.3, 0.55));
          const lift = sm(0.3, 0.62) * (1 - sm(0.72, 1));
          const hold = sm(0.72, 1);
          turn(B.spine, X, (0.55 * bend - 0.12 * lift + 0.12 * hold) * w);
          // 두 손으로 들어 올리고, 끝에는 왼손은 내리고 오른손은 어깨 위 자루 목을 잡는다(등에 멘 자루 쪽에서)
          const armX = -0.9 * bend - 2.5 * lift;
          turn(B.ul, X, armX * w);
          turn(B.ur, X, armX * w);
          turn(B.fl, X, -0.4 * lift * w);
          turn(B.fr, X, -0.4 * lift * w);
          void hold;
          if (procOnce && u >= 1) proc = null;
        } else if (kind === 'GetUp') {
          // 뒤로 쓰러진 자세(Death 끝)에서: 상체를 일으켜 앉고 → 무릎을 당겨 쪼그려 앉고 → 선다. 엉덩이를 축으로(판자처럼 서지 않게)
          const u = Math.min(1, procT / GETUP_SEC);
          let i = 0;
          while (i < GETUP_KEYS.length - 2 && u > GETUP_KEYS[i + 1]!.u) i++;
          const a0 = GETUP_KEYS[i]!, a1 = GETUP_KEYS[i + 1]!;
          const f0 = (u - a0.u) / (a1.u - a0.u);
          const f = f0 * f0 * (3 - 2 * f0);
          const L = (k: 'rot' | 'hz' | 'hy' | 'thigh' | 'shin' | 'spine' | 'armX' | 'armZ') => a0[k] + (a1[k] - a0[k]) * f;
          const rot = L('rot');
          model.rotation.x = rot;
          // 엉덩이가 (0, hy, hz)에 오도록 모델 원점을 옮긴다
          _hip.copy(hipV).applyEuler(_eul.set(rot, 0, 0));
          model.position.set(0, baseY + L('hy') - _hip.y, hipV.z + L('hz') - _hip.z);
          turn(B.thl, X, L('thigh'));
          turn(B.thr, X, L('thigh'));
          turn(B.shl, X, L('shin'));
          turn(B.shr, X, L('shin'));
          turn(B.spine, X, L('spine'));
          turn(B.ul, X, L('armX'));
          turn(B.ur, X, L('armX'));
          turn(B.ul, Z, L('armZ'));
          turn(B.ur, Z, -L('armZ'));
          if (procOnce && u >= 1) {
            proc = null;
            procW = 0;
          }
        } else if (KEYED.has(kind)) {
          const dur = KEYED_SEC[kind] ?? DIG_SEC;
          const u = Math.min(1, procT / dur);
          const keys = kind === 'Climb' ? CLIMB_KEYS : kind === 'ClimbOut' ? CLIMB_OUT_KEYS : kind === 'Push' ? PUSH_KEYS : kind === 'Unlock' ? UNLOCK_KEYS : kind === 'HandDig' ? HAND_DIG_KEYS : kind === 'ShakePole' ? SHAKE_POLE_KEYS : kind === 'MakeSnowball' ? MAKE_SNOWBALL_KEYS : DIG_KEYS;
          const k = kind === 'ShovelReady' ? SHOVEL_READY : sampleKeys(keys, u);
          model.rotation.x = k.lean * w;
          model.position.y = baseY + k.hy * hipH * w;
          turn(B.thl, X, k.tl * w);
          turn(B.thr, X, k.tr * w);
          turn(B.shl, X, k.sl * w);
          turn(B.shr, X, k.sr * w);
          turn(B.spine, X, k.sp * w);
          turn(B.spine, Y, k.spY * w);
          turn(B.ul, X, k.al * w);
          turn(B.ur, X, k.ar * w);
          turn(B.ul, Z, k.az * w);
          turn(B.ur, Z, -k.az * w);
          turn(B.fl, X, k.fa * w);
          turn(B.fr, X, k.fa * w);
          if (procOnce && u >= 1) proc = null;
        } else if (kind === 'Death') {
          // 뒤로 털썩 넘어진다(일어날 때는 세기가 천천히 줄며 일어선다)
          const k = procOnce ? Math.min(1, procT / 0.45) : 1;
          model.rotation.x = -1.45 * w * k;
          model.position.y = baseY + 0.12 * w * k;
          turn(B.ul, Z, 0.9 * w * k);
          turn(B.ur, Z, -0.9 * w * k);
        }
      }
      // 가벼운 선물: 모델의 Carry는 가슴 높이로 들어 큰 머리 앞을 가린다 → 팔을 배 높이로 내린다(아래팔은 수평 유지)
      carryW += ((pose.carry === 'light' ? 1 : 0) - carryW) * (1 - Math.exp(-dt * 12));
      if (carryW > 0.01) {
        // 들고 걷기(CarryWalk)는 손이 조금 더 높아 더 내린다
        const lower = (CARRY_LOWER + (moving ? 0.3 : 0)) * carryW;
        turn(B.ul, X, lower);
        turn(B.ur, X, lower);
        const keep = moving ? 0.5 : 1.05; // 아래팔을 얼마나 앞으로 되돌리나(선물이 배에 붙지 않게)
        turn(B.fl, X, -lower * keep);
        turn(B.fr, X, -lower * keep);
      }
      // 집기·놓기: 아래 앞으로 손을 뻗는다
      reachW += (Math.sin(Math.PI * pose.act) - reachW) * (1 - Math.exp(-dt * 20));
      if (reachW > 0.01 && !holding) {
        turn(B.ul, X, -0.8 * reachW);
        turn(B.ur, X, -0.8 * reachW);
        turn(B.spine, X, 0.18 * reachW);
      }
      // 지쳐서 손을 턴다
      if (pose.tired) {
        const sh = Math.sin(timeSec * 34) * 0.16;
        turn(B.ul, Z, sh);
        turn(B.ur, Z, -sh);
      }
      // 앉기(숨기): 엉덩이를 낮추고 무릎을 굽혀 앞으로 숙인다(걸으면 쪼그려 걷기)
      crouchW += ((pose.crouch ? 1 : 0) - crouchW) * (1 - Math.exp(-dt * 14));
      if (crouchW > 0.01) {
        const c = crouchW;
        model.position.y -= hipH * 0.4 * c;
        const stepK = moving ? Math.sin(timeSec * 10) * 0.25 : 0;
        turn(B.thl, X, (-1.25 + stepK) * c);
        turn(B.thr, X, (-1.25 - stepK) * c);
        turn(B.shl, X, 1.7 * c);
        turn(B.shr, X, 1.7 * c);
        turn(B.spine, X, 0.45 * c);
        turn(B.head, X, -0.3 * c);
      }
      // 고개 숙이기(0 = 앞, 1 = 발밑)
      if (lookDown > 0.001) turn(B.head, X, 0.75 * lookDown);
      // 등에 멘 자루: 자루 목을 오른쪽 어깨에 걸치고(오른손으로 잡음) 몸통은 등 뒤로. 걸을 때 조금 출렁.
      // 메는 중이면 땅 → 머리 위 → 어깨로 호를 그린다
      if (pack && B.spine) {
        root.updateMatrixWorld(true);
        B.spine.getWorldPosition(_sp);
        root.worldToLocal(_sp);
        _sp.x += PACK.shoulder.x;
        _sp.y += PACK.shoulder.y;
        _sp.z += PACK.shoulder.z;
        const sway = moving ? Math.sin(timeSec * 9) * 0.06 : 0;
        _pk.set(PACK.dir.x, PACK.dir.y, PACK.dir.z + sway).normalize();
        _pq.setFromUnitVectors(_c1.set(0, 1, 0), _pk);
        // 자루 원점(바닥) = 어깨 - 목 방향 × 목 높이
        const neck = PACK.neck * PACK.scale;
        const tx = _sp.x - _pk.x * neck, ty = _sp.y - _pk.y * neck, tz = _sp.z - _pk.z * neck;
        packT += dt;
        const u = Math.min(1, packT / SLING_SEC);
        if (u < 1) {
          // 잡을 때까지(0.3)는 제자리, 그다음 머리 위(앞 조금)를 지나 어깨로
          const k = Math.max(0, (u - 0.3) / 0.7);
          const e = k * k * (3 - 2 * k);
          _c1.set(0, ELF_TOTAL_HEIGHT * 1.15, 0.2);
          const v = 1 - e;
          pack.position.set(v * v * packFrom.x + 2 * v * e * _c1.x + e * e * tx, v * v * packFrom.y + 2 * v * e * _c1.y + e * e * ty, v * v * packFrom.z + 2 * v * e * _c1.z + e * e * tz);
          pack.quaternion.copy(packFromQ).slerp(_pq, e);
          pack.scale.setScalar(packFromS + (PACK.scale - packFromS) * e);
        } else {
          pack.position.set(tx, ty, tz);
          pack.quaternion.copy(_pq);
          pack.scale.setScalar(PACK.scale);
        }
        // 오른손: 어깨 위 자루 목을 잡는다(위팔을 앞위로, 아래팔을 뒤로 접어 손이 어깨에). 메는 동작 끝부분부터 섞는다
        const grip = u < 1 ? Math.max(0, (u - 0.75) / 0.25) : 1;
        if (grip > 0) {
          turn(B.ur, X, -1.35 * grip);
          turn(B.ur, Z, -0.35 * grip);
          turn(B.fr, X, -2.0 * grip);
          // Match the visible knot to the animated palm after the arm pose and sack scale are final.
          if (B.gr && packTie) {
            root.worldToLocal(B.gr.getWorldPosition(_sp));
            root.worldToLocal(packTie.getWorldPosition(_pk));
            pack.position.addScaledVector(_sp.sub(_pk), grip);
          }
        }
      }
    },
  };
}
