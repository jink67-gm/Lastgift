// 3장 · 축구공 주위를 맴도는 콩이 — 공간(2026-12-02 다시 설계: 넓은 눈밭 골목 하나).
// 길 좌표(data/lane.ts): s = 화면 위쪽으로 길을 따라, t = 화면 오른쪽.
//
//   작업실 옆문(시작, 공은 요정 발치) ─ 넓은 눈밭(엇갈린 낮은 울타리 셋 + 장작·눈사람·썰매·눈더미·콩이 상자)
//   ─ 이웃집 사이 좁은 골목(2026-12-03) ─ 골목 끝 열린 대문 ─ 민재네 앞마당(대문 안쪽 자리에 공을 가져가면 끝)
//
// - 낮은 울타리는 사람 허리 높이: 요정은 넘지 못하고 끝을 돌아가야 한다(지그재그). 공은 위로 던질 수 있다.
// - 콩이는 낮은 울타리 밑으로 빠져 공(리본)을 향해 곧장 달린다 → 요정이 돌아가는 사이 따라잡는다.
// - 단단한 장애물(장작·눈사람·썰매·눈더미·상자·집)은 모두 돌아간다.
import type { Bounds, Collider } from '../core/collision';
import { HOUSE_HALF, HOUSE_SCALE } from './chapter1';
import { W, laneCircle, laneWall, toLane } from './lane';

export { W, toLane };

/** 골목 반폭(양옆 높은 판자 울타리까지) */
export const PATH_HALF = 7;

/**
 * 장애물 코스(넓은 눈밭) 끝 → 이웃집 사이 좁은 골목 → 골목 끝 열린 대문 → 민재네 앞마당.
 * s0: 코스 끝(골목 어귀), s1: 골목 끝(민재네 대문), t: 골목 가운데, half: 골목 반폭.
 */
export const ALLEY = { s0: 31, s1: 44, t: 1.0, half: 2.4 } as const;

/** 민재네 마당 울타리: 골목 끝에 대문(열려 있다, 누구나 지나간다) */
export const FENCES = {
  yard: { s: ALLEY.s1, gate: [ALLEY.t - ALLEY.half, ALLEY.t + ALLEY.half] as const },
} as const;

/** 골목을 가로지르는 낮은 울타리(엇갈려 있어 요정은 끝을 돌아간다): s 자리, t 구간 */
export const LOW_FENCES: readonly { s: number; t: readonly [number, number] }[] = [
  { s: 7.5, t: [-PATH_HALF, 1.4] },
  { s: 15.5, t: [-1.6, PATH_HALF] },
  { s: 23.5, t: [-PATH_HALF, 1.2] },
];

/** 뒤뜰 아래 끝(s)과 왼쪽 옆 공방의 옆문 자리(s) */
export const WORKSHOP = { s: -6, door: -1.5 };
/** 민재네 집(가운데, 앞면이 사진기 쪽) */
export const MINJAE_HOUSE = { s: 55 + HOUSE_HALF.d, t: -0.6, scale: HOUSE_SCALE };
/** 민재네 마당 뒤(집 앞면) */
export const YARD_BACK = MINJAE_HOUSE.s - HOUSE_HALF.d;

/** 민재네 현관문 가운데(길 좌표 t) */
export const MINJAE_DOOR_T = MINJAE_HOUSE.t + 0.8 * HOUSE_SCALE;
/**
 * 민재네 앞 베란다(집 앞면 전체 폭의 나무 마루, 난간)와 현관문 앞 계단.
 * h: 마루 높이(문턱·담요·물그릇 높이), depth: 집 앞면에서 마루 끝까지, stairRun: 계단 세 단 길이, stairHalf: 계단 반폭.
 */
export const MINJAE_PORCH = { h: 0.5, depth: 2.1, stairRun: 1.14, stairHalf: 1.3 } as const;

/** 이 자리(길 좌표)의 바닥 높이: 베란다 위면 마루 높이, 계단이면 오르는 중간 높이(사람·콩이·공을 띄운다) */
export function porchLift(s: number, t: number): number {
  const { h, depth, stairRun, stairHalf } = MINJAE_PORCH;
  const front = YARD_BACK - depth;
  if (s >= front) return Math.abs(t - MINJAE_HOUSE.t) <= HOUSE_HALF.w + 0.15 ? h : 0;
  if (s >= front - stairRun && Math.abs(t - MINJAE_DOOR_T) <= stairHalf) return (h * (s - (front - stairRun))) / stairRun;
  return 0;
}

/** 공을 내려놓는 곳: 열린 대문 안쪽(민재와 콩이가 만나는 자리) */
export const BALL_SPOT = { s: ALLEY.s1 + 3.4, t: ALLEY.t + 1.0, r: 1.5 };

/** 골목의 단단한 장애물(요정·콩이 모두 돌아간다, 공은 위로 넘어간다) */
export const OBSTACLES = [
  { id: 'box', s: 11.2, t: 5.4, r: 0.75 }, // 콩이가 지내는 종이 상자
  { id: 'logs', s: 3.6, t: 3.8, r: 1.1 },
  { id: 'snowman', s: 11.8, t: -3.6, r: 0.8 },
  { id: 'sled', s: 19.6, t: 3.4, r: 0.8 },
  { id: 'drift', s: 20.2, t: -4.2, r: 1.0 },
  { id: 'logs', s: 28.4, t: 4.6, r: 1.1 },
  { id: 'snowman', s: 28.6, t: -2.4, r: 0.8 },
] as const;

/** 콩이가 처음 있는 자리(상자 옆에 웅크림) */
export const KONGI_DEN = W(11.8, 4.2);

/** 시작: 작업실 옆문 앞. 공은 요정 발치 */
export const CH3_START = {
  spawns: [W(-1.5, -3.6), W(-0.2, -2.4), W(-3, -3), W(-1.8, -1.2)],
  ball: W(-0.4, -3.9),
};

const HALF = PATH_HALF;
const T = 0.3;

/** 낮은 울타리(요정은 못 넘고, 콩이는 밑으로, 공은 위로) + 민재네 마당 울타리(대문 자리는 비운다) */
function lowFences(): Collider[] {
  const c: Collider[] = [];
  for (const f of LOW_FENCES) c.push(laneWall({ s: f.s, t: f.t[0] }, { s: f.s, t: f.t[1] }, T));
  const y = FENCES.yard;
  c.push(laneWall({ s: y.s, t: -HALF }, { s: y.s, t: y.gate[0] }, T));
  c.push(laneWall({ s: y.s, t: y.gate[1] }, { s: y.s, t: HALF }, T));
  return c;
}

/** 바깥 테두리(작업실 벽·양옆 높은 판자 울타리·민재네 집)와 장애물: 모두(콩이 포함) 막는다 */
function outer(): Collider[] {
  const c: Collider[] = [];
  c.push(laneWall({ s: WORKSHOP.s, t: -HALF - 1 }, { s: WORKSHOP.s, t: HALF + 1 }, 0.6));
  // 코스 양옆 → 코스 끝 가로벽(골목 어귀만 비운다) → 골목 양옆 벽 → 앞마당 양옆
  c.push(laneWall({ s: WORKSHOP.s, t: -HALF }, { s: ALLEY.s0, t: -HALF }, 0.4));
  c.push(laneWall({ s: WORKSHOP.s, t: HALF }, { s: ALLEY.s0, t: HALF }, 0.4));
  const aL = ALLEY.t - ALLEY.half, aR = ALLEY.t + ALLEY.half;
  c.push(laneWall({ s: ALLEY.s0, t: -HALF }, { s: ALLEY.s0, t: aL }, 0.4));
  c.push(laneWall({ s: ALLEY.s0, t: aR }, { s: ALLEY.s0, t: HALF }, 0.4));
  c.push(laneWall({ s: ALLEY.s0, t: aL }, { s: ALLEY.s1, t: aL }, 0.4));
  c.push(laneWall({ s: ALLEY.s0, t: aR }, { s: ALLEY.s1, t: aR }, 0.4));
  c.push(laneWall({ s: ALLEY.s1, t: -HALF }, { s: YARD_BACK + 1, t: -HALF }, 0.4));
  c.push(laneWall({ s: ALLEY.s1, t: HALF }, { s: YARD_BACK + 1, t: HALF }, 0.4));
  // 민재네 집 몸통
  const h = W(MINJAE_HOUSE.s, MINJAE_HOUSE.t);
  c.push({ kind: 'obb', x: h.x, z: h.z, yaw: Math.PI / 4, ha: HOUSE_HALF.d + 0.2, hb: HOUSE_HALF.w + 0.2 });
  c.push(laneWall({ s: YARD_BACK, t: -HALF }, { s: YARD_BACK, t: HALF }, 0.4));
  // 앞 베란다와 계단(요정·콩이는 오르지 않는다)
  const pd = MINJAE_PORCH.depth + MINJAE_PORCH.stairRun;
  const ps = YARD_BACK - pd / 2;
  c.push(laneWall({ s: ps, t: MINJAE_HOUSE.t - HOUSE_HALF.w - 0.15 }, { s: ps, t: MINJAE_HOUSE.t + HOUSE_HALF.w + 0.15 }, pd));
  for (const o of OBSTACLES) c.push(laneCircle(o.s, o.t, o.r * 0.85));
  return c;
}

export const OUTER_COLLIDERS: readonly Collider[] = outer();
export const LOW_FENCE_COLLIDERS: readonly Collider[] = lowFences();

/** 요정: 바깥 + 낮은 울타리 */
export const ELF_COLLIDERS: readonly Collider[] = [...OUTER_COLLIDERS, ...LOW_FENCE_COLLIDERS];
/** 콩이: 낮은 울타리 밑으로 빠진다(바깥·장애물만) */
export const KONGI_COLLIDERS: readonly Collider[] = OUTER_COLLIDERS;

export const CH3_BOUNDS: Bounds = (() => {
  const pts = [W(-8, -HALF - 2), W(-8, HALF + 2), W(YARD_BACK + 2, -HALF - 2), W(YARD_BACK + 2, HALF + 2)];
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minZ: Math.min(...pts.map((p) => p.z)),
    maxZ: Math.max(...pts.map((p) => p.z)),
  };
})();

export function inBallSpot(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  return Math.hypot(s - BALL_SPOT.s, t - BALL_SPOT.t) <= BALL_SPOT.r;
}

