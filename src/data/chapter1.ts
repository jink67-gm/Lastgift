// 1장 · 유나의 첫 스케치북 — 공간(명세서 §3.2 "광장 → 우편함 골목 → 유나네 앞마당", §5 1장).
// 고정 사진기(남동쪽 위)에서 보기 좋게 길을 "화면 위쪽"으로 낸다.
// 갈림길 동네(2026-11-28 사용자: "유나네 찾기가 더 복잡하면 좋겠다, 입구 찾기도 어색하다"):
//   돌 아치 → 우편함 골목(M) → 왼쪽 막다른 갈래(D, 끝에 가짜 집 A) → 빨간 우체통이 선 갈림길(X)
//   → 왼쪽 끝에서 위로(LU) → 큰 트리 모퉁이에서 오른쪽 윗길(U): 이웃집 C, 그 옆이 유나네.
//   X 오른쪽 끝에서 위로(RU) 가면 막다른 끝에 가짜 집 B.
//   낮은 담 + 나무 대문이 있는 집이 넷(A·B·C·유나네). 지도 단서(물고기 우편함이 대문 왼쪽, 포인세티아 화분이 문 오른쪽)가
//   모두 맞는 집은 유나네 하나. 유나네 대문은 E로 빗장을 풀어 연다(한 번 열면 계속 열림). 가짜 집 대문은 덜컹거릴 뿐 열리지 않는다.
//   유나네 앞마당(담 안)·창가·엄폐물·망보는 자리 좌표는 그대로다(04-4b).
// 좌표: 골목 기준(s = 화면 위쪽으로 골목을 따라, t = 화면 오른쪽) → 월드(x, z). 판정은 이 값만 쓴다.
import type { Bounds, Collider } from '../core/collision';
import { ELF_H, TT_HOUSE_SCALE, TOWN } from './townScale';

import { W, YAW, laneWall, toLane } from './lane';

export { W, YAW, toLane };

export type MailSymbol = 'fish' | 'bird' | 'star' | 'cat';
export type PotKind = 'poinsettia' | 'tulip' | 'cactus';

export interface Ch1House {
  id: string;
  /** 집 가운데(골목 좌표) */
  s: number;
  t: number;
  /** 집 앞면이 보는 방향 */
  faces: 'left' | 'right' | 'back';
  /** 우편함 무늬와 자리(집을 마주 보고 선 사람 기준 대문 왼쪽·오른쪽) */
  mail: MailSymbol;
  mailSide: 'left' | 'right';
  /** 현관 옆 화분과 자리(집을 마주 보고 문 왼쪽·오른쪽) */
  pot: PotKind;
  potSide: 'left' | 'right';
  /** 낮은 돌담 + 나무 대문으로 둘러싼 앞마당(유나네·가짜 집 A·B·C). 대문 id = 집 id */
  lowWall?: boolean;
  yuna?: boolean;
}

/** Tiny Treats 집: 폭 5.9 · 깊이 6.0(모델 단위). 문은 앞면 가운데에서 오른쪽(+x)으로 0.8 */
export const HOUSE_SCALE = TT_HOUSE_SCALE;
export const HOUSE_HALF = { w: (5.9 * HOUSE_SCALE) / 2, d: (6.0 * HOUSE_SCALE) / 2 };
/** 문: 집 모델 기준 +x(집을 마주 본 사람의 오른쪽)로 0.8 */
const DOOR_OFF = 0.8 * HOUSE_SCALE;
/** 유나네 단층 집. 치수는 사람용 현관문을 기준으로 잡는다. */
export const YUNA_HOME = { halfWidth: 6.45, halfDepth: 6.53, wallHeight: 7.15, stoop: 0.6, doorWidth: 2.25, doorHeight: TOWN.doorOpening };
const YUNA_HALF = { w: YUNA_HOME.halfWidth, d: YUNA_HOME.halfDepth };
/** 유나네 앞마당 깊이(담 ~ 집 앞면) */
const YUNA_YARD_DEPTH = 17;
/** 유나네 집 가운데(골목 좌표 s) */
const YUNA_S = 42.5 + YUNA_YARD_DEPTH + YUNA_HALF.d;

/** 앞마당 깊이(집 앞면 ~ 골목 울타리). 사람 집 지붕이 골목을 덮지 않게 넉넉히 */
export const YARD_DEPTH = 5;
/** 골목 반폭(울타리까지) */
export const LANE_HALF = 3.4;
/** 돌 아치(골목 입구) */
export const ARCH = { s: -6, halfSpan: 3.2, height: 6.2 };

/** 길(골목 좌표 사각형: s0~s1, t0~t1). 울타리는 STREET_FENCES */
export const STREETS = {
  /** 아치 ~ 갈림길: 우편함 골목 */
  M: { s0: ARCH.s, s1: 16, t0: -LANE_HALF, t1: LANE_HALF },
  /** 골목 왼쪽 막다른 갈래(끝에 가짜 집 A) */
  D: { s0: 5.6, s1: 11.6, t0: -17.5, t1: -LANE_HALF },
  /** 빨간 우체통 갈림길(옆으로 긴 길) */
  X: { s0: 16, s1: 22, t0: -28, t1: 25 },
  /** 갈림길 왼쪽 끝에서 위로 */
  LU: { s0: 22, s1: 34, t0: -28, t1: -22 },
  /** 갈림길 오른쪽 끝에서 위로(끝에 가짜 집 B) */
  RU: { s0: 22, s1: 36, t0: 19, t1: 25 },
  /** 윗길: 이웃집 C와 유나네 담 앞 */
  U: { s0: 34, s1: 42.5, t0: -28, t1: 12.7 },
} as const;

/** 대문 반폭(기둥 사이 2.6) */
export const GATE_HALF = 1.3;
/** 대문 앞에서 행동 버튼이 닿는 거리 */
export const GATE_REACH = 1.9;

/** 낮은 담 대문: 가운데(s, t), 담이 뻗은 방향 axis('t' = s가 같은 가로 담, 's' = t가 같은 세로 담), out = 길 쪽(담 밖) 방향 부호 */
export interface YardGate {
  id: string;
  s: number;
  t: number;
  axis: 's' | 't';
  /** 담 밖(길 쪽)이 s(또는 t)가 작아지는 쪽이면 -1 */
  out: -1 | 1;
}

/** 유나네 앞마당: 낮은 담(사람 허리, 요정 키보다 높다) 앞면 s=front, 왼쪽 t=left ~ 오른쪽 t=right, 나무 대문 t=gate */
export const YARD = { front: 42.5, back: YUNA_S - YUNA_HALF.d, left: -11, right: 15, gate: [7.3, 9.9] as const };
export const LOW_WALL_H = 1.6 * ELF_H;

export const GATES: readonly YardGate[] = [
  { id: 'yuna', s: YARD.front, t: (YARD.gate[0] + YARD.gate[1]) / 2, axis: 't', out: -1 },
  { id: 'A', s: 8.6, t: STREETS.D.t0, axis: 's', out: 1 },
  { id: 'B', s: STREETS.RU.s1, t: 22, axis: 't', out: -1 },
  { id: 'C', s: YARD.front, t: -18, axis: 't', out: -1 },
];
export const gateById = (id: string): YardGate => GATES.find((g) => g.id === id)!;

/** 대문 문짝이 닫혀 있을 때 막는 벽 */
export function gateCollider(g: YardGate): Collider {
  return g.axis === 't' ? laneWall({ s: g.s, t: g.t - GATE_HALF }, { s: g.s, t: g.t + GATE_HALF }, 0.3) : laneWall({ s: g.s - GATE_HALF, t: g.t }, { s: g.s + GATE_HALF, t: g.t }, 0.3);
}

export const CH1_HOUSES: readonly Ch1House[] = [
  // 우편함 골목 양옆(울타리 너머, 대문 없는 배경 집): 무늬가 달라 쉽게 아니다
  { id: 'L1', s: -1.5, t: -(LANE_HALF + YARD_DEPTH + HOUSE_HALF.d), faces: 'right', mail: 'star', mailSide: 'left', pot: 'cactus', potSide: 'right' },
  { id: 'R1', s: 4, t: LANE_HALF + YARD_DEPTH + HOUSE_HALF.d, faces: 'left', mail: 'bird', mailSide: 'left', pot: 'tulip', potSide: 'right' },
  // 가짜 집 A(막다른 갈래 끝): 물고기 우편함인데 대문 오른쪽, 포인세티아 화분 → 아니다
  { id: 'A', s: 8.6, t: STREETS.D.t0 - 3 - HOUSE_HALF.d, faces: 'right', mail: 'fish', mailSide: 'right', pot: 'poinsettia', potSide: 'right', lowWall: true },
  // 가짜 집 B(오른쪽 윗길 끝): 물고기 우편함·대문 왼쪽(맞다)인데 튤립 화분 → 아니다
  { id: 'B', s: STREETS.RU.s1 + 3 + HOUSE_HALF.d, t: 22, faces: 'back', mail: 'fish', mailSide: 'left', pot: 'tulip', potSide: 'right', lowWall: true },
  // 이웃집 C(유나네 왼쪽 옆): 포인세티아 화분·문 오른쪽(맞다)인데 새 우편함 → 아니다
  { id: 'C', s: YARD.front + 3 + HOUSE_HALF.d, t: -18, faces: 'back', mail: 'bird', mailSide: 'left', pot: 'poinsettia', potSide: 'right', lowWall: true },
  // 유나네: 물고기 우편함 대문 왼쪽, 포인세티아 화분 문 오른쪽, 낮은 담 + 나무 대문
  { id: 'yuna', s: YUNA_S, t: 0, faces: 'back', mail: 'fish', mailSide: 'left', pot: 'poinsettia', potSide: 'right', lowWall: true, yuna: true },
];

/** 집 배율·반 크기·문 위치(유나네만 크다) */

export const halfOf = (h: Ch1House): { w: number; d: number } => (h.yuna ? YUNA_HALF : HOUSE_HALF);
// house_door spans -1.62 to 0 around its +0.81 pivot. The door itself is centered.
const doorOff = (h: Ch1House): number => h.yuna ? 0 : DOOR_OFF;

export function houseById(id: string): Ch1House {
  return CH1_HOUSES.find((h) => h.id === id)!;
}

/** 집 기준 좌표(앞으로 along, 마주 본 사람 기준 오른쪽으로 side) → 골목 좌표 */
export function housePoint(h: Ch1House, ahead: number, side: number): { s: number; t: number } {
  // 앞면이 보는 방향(골목 좌표 단위 벡터)과, 집을 마주 본 사람의 오른쪽
  const face = h.faces === 'back' ? { s: -1, t: 0 } : h.faces === 'left' ? { s: 0, t: -1 } : { s: 0, t: 1 };
  // 집을 마주 보는 사람은 -face를 본다. 그 사람의 오른쪽 = 바라보는 방향을 시계 방향으로 90°(골목 좌표: s 위, t 오른쪽)
  const look = { s: -face.s, t: -face.t };
  const right = { s: -look.t, t: look.s };
  return { s: h.s + face.s * ahead + right.s * side, t: h.t + face.t * ahead + right.t * side };
}

/** 집 앞면 바로 앞, 문 가운데(골목 좌표) */
export function doorOf(h: Ch1House): { s: number; t: number } {
  return housePoint(h, halfOf(h).d, doorOff(h));
}

/** 대문 가운데: 낮은 담 집은 담의 나무 대문, 아니면 골목 울타리의 작은 대문 */
export function gateOf(h: Ch1House): { s: number; t: number } {
  if (h.lowWall) {
    const g = gateById(h.id);
    return { s: g.s, t: g.t };
  }
  return housePoint(h, HOUSE_HALF.d + YARD_DEPTH, DOOR_OFF);
}

/** 우편함 자리(골목 좌표): 대문 바깥(길 쪽) 왼쪽·오른쪽 */
export function mailboxOf(h: Ch1House): { s: number; t: number } {
  if (h.lowWall) {
    const g = gateById(h.id);
    // 대문을 마주 본(담 밖에서 집 쪽을 보는) 사람의 왼쪽·오른쪽
    const side = h.mailSide === 'left' ? -1 : 1;
    const off = (GATE_HALF + 0.9) * side;
    const look = g.axis === 't' ? { s: -g.out, t: 0 } : { s: 0, t: -g.out };
    const right = { s: -look.t, t: look.s };
    return { s: g.s + right.s * off + (g.axis === 't' ? g.out * 0.55 : 0), t: g.t + right.t * off + (g.axis === 's' ? g.out * 0.55 : 0) };
  }
  return housePoint(h, HOUSE_HALF.d + YARD_DEPTH + 0.5, DOOR_OFF + (h.mailSide === 'left' ? -1.9 : 1.9));
}

/** 화분 자리: 문 왼쪽·오른쪽 1.7, 앞면에서 0.7 앞 */
export function potOf(h: Ch1House): { s: number; t: number } {
  // 유나네: 큰 계단 오른쪽 아래 앞쪽(벽의 초인종과 겹치지 않게)
  return housePoint(h, halfOf(h).d + (h.yuna ? 2.4 : 0.7), doorOff(h) + (h.potSide === 'left' ? -1.7 : 1.7) * (h.yuna ? 2.0 : 1));
}

/** 유나 창가: 집 오른쪽(대문 쪽)에서 마당을 내려다본다(2026-11-28 사용자: "감시하는 인물이 집 오른편에") */
export const YUNA_WINDOW = { s: YUNA_S - YUNA_HALF.d, t: 3.86, width: 3.28, sill: 2.75, height: 2.85 };

/** 길잡이: 갈림길의 빨간 우체통(울타리 앞), 윗길 모퉁이의 큰 트리(빈 땅 안) */
export const LANDMARKS = {
  postBox: { s: 21.3, t: -4.8 }, // 갈림길 위쪽 울타리 앞(골목에서 올라오면 왼쪽 앞에 보인다: "여기서 왼쪽"). 길 한가운데는 비운다
  cornerTree: { s: 30.5, t: -18.5 },
};

/** 눈더미 뒤에서 현관 초인종까지 닿는 눈뭉치 사거리. */
/** 눈뭉치: 과녁을 맞혀 주는 거리(min~max)·조준 각 여유(라디안), 과녁이 없을 때 떨어지는 거리. 힘 모으기는 없앴다(2026-12-02) */
export const THROW = { min: 2.5, max: 18, assist: 0.45, free: 7 };

/** 시작: 아치 아래쪽 눈길(광장에서 걸어 들어온 자리). 두 선물은 요정 발치에 */
export const CH1_START = {
  spawns: [W(-11, -1.1), W(-11, 1.1), W(-12.6, -1.6), W(-12.6, 1.6)],
  items: [
    { id: 'sketchbook', kind: 'sketchbook' as const, ...W(-10.2, -1.4) },
    { id: 'pencils', kind: 'pencils' as const, ...W(-10.2, 1.4) },
  ],
};

/** 앞마당에 들어선 것으로 보는 선(대문 안쪽) */
export function inYunasYard(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  return s > YARD.front + 0.4 && s < YARD.back && t > YARD.left && t < YARD.right;
}

/** 이 요정이 손 닿는 대문(없으면 null): 담 안·밖 어느 쪽에서든 */
export function gateNear(p: { x: number; z: number }): YardGate | null {
  const { s, t } = toLane(p);
  let best: YardGate | null = null;
  let bd = GATE_REACH;
  for (const g of GATES) {
    const d = Math.hypot(s - g.s, t - g.t);
    if (d < bd) {
      bd = d;
      best = g;
    }
  }
  return best;
}

const wall = laneWall;
type LP = { s: number; t: number };
const P = (s: number, t: number): LP => ({ s, t });

/** 집 몸통(회전 사각형) */
function houseBox(h: Ch1House): Collider {
  const c = W(h.s, h.t);
  const yaw = h.faces === 'back' ? YAW.back : h.faces === 'left' ? YAW.left : YAW.right;
  return { kind: 'obb', x: c.x, z: c.z, yaw, ha: halfOf(h).d + 0.2, hb: halfOf(h).w + 0.2 };
}

/** 길 둘레 울타리(그리기·판정 공용): [시작, 끝, 바깥 방향 부호(울타리 바깥 눈둑)] */
const { M, D, X, LU, RU, U } = STREETS;
export const STREET_FENCES: readonly [LP, LP][] = [
  // 우편함 골목 왼쪽(막다른 갈래 입구는 열림), 오른쪽
  [P(ARCH.s, M.t0), P(D.s0, M.t0)],
  [P(D.s1, M.t0), P(X.s0, M.t0)],
  [P(ARCH.s, M.t1), P(X.s0, M.t1)],
  // 막다른 갈래 아래·위
  [P(D.s0, M.t0), P(D.s0, D.t0)],
  [P(D.s1, M.t0), P(D.s1, D.t0)],
  // 갈림길 아래(골목 입구 양옆), 위(왼쪽 윗길 ~ 오른쪽 윗길 사이)
  [P(X.s0, X.t0), P(X.s0, M.t0)],
  [P(X.s0, M.t1), P(X.s0, X.t1)],
  [P(X.s1, LU.t1), P(X.s1, RU.t0)],
  // 왼쪽 끝: 갈림길 ~ 윗길까지 한 줄
  [P(X.s0, X.t0), P(U.s1, X.t0)],
  // 왼쪽 윗길 오른쪽, 윗길 아래
  [P(LU.s0, LU.t1), P(LU.s1, LU.t1)],
  [P(U.s0, LU.t1), P(U.s0, U.t1)],
  // 윗길 오른쪽 끝
  [P(U.s0, U.t1), P(U.s1, U.t1)],
  // 오른쪽 끝: 갈림길 ~ 가짜 집 B 담까지, 오른쪽 윗길 왼쪽
  [P(X.s0, X.t1), P(RU.s1, X.t1)],
  [P(RU.s0, RU.t0), P(RU.s1, RU.t0)],
  // 윗길 위쪽: 이웃집 C 담과 유나네 담 사이, 유나네 담 오른쪽 끝 ~ 윗길 끝
  [P(U.s1, -12), P(U.s1, YARD.left)],
  // (유나네 담이 윗길 오른쪽 끝보다 넓어 담 오른쪽 ~ 윗길 끝 사이 울타리는 없다)
];

// 앞마당과 집 양옆 사이의 짧은 나무 울타리.
export const YUNA_FENCES: readonly [LP, LP][] = [
  [P(YARD.back, YARD.left), P(YARD.back, -YUNA_HALF.w)],
  [P(YARD.back, YUNA_HALF.w), P(YARD.back, YARD.right)],
];

/** 낮은 돌담 조각(대문 자리는 비운다): [시작, 끝] */
export const LOW_WALLS: readonly [LP, LP][] = (() => {
  const g = (id: string) => gateById(id);
  const w: [LP, LP][] = [];
  // 유나네: 대문 양옆에서 집 뒤 모서리까지 이어지는 돌담.
  const rear = YUNA_S + YUNA_HALF.d + 2;
  w.push([P(YARD.front, YARD.left), P(YARD.front, g('yuna').t - GATE_HALF)]);
  w.push([P(YARD.front, g('yuna').t + GATE_HALF), P(YARD.front, YARD.right)]);
  w.push([P(YARD.front, YARD.left), P(rear, YARD.left)]);
  w.push([P(YARD.front, YARD.right), P(rear, YARD.right)]);
  w.push([P(rear, YARD.left), P(rear, YARD.right)]);
  // 가짜 집 A: 막다른 갈래 끝을 가로지르는 세로 담
  w.push([P(D.s0, D.t0), P(g('A').s - GATE_HALF, D.t0)]);
  w.push([P(g('A').s + GATE_HALF, D.t0), P(D.s1, D.t0)]);
  // 가짜 집 B: 오른쪽 윗길 끝
  w.push([P(RU.s1, RU.t0), P(RU.s1, g('B').t - GATE_HALF)]);
  w.push([P(RU.s1, g('B').t + GATE_HALF), P(RU.s1, RU.t1)]);
  // 이웃집 C: 윗길 위쪽 왼편
  w.push([P(U.s1, U.t0), P(U.s1, g('C').t - GATE_HALF)]);
  w.push([P(U.s1, g('C').t + GATE_HALF), P(U.s1, -12)]);
  return w;
})();

/** 울타리·담·집·우편함·길잡이 + 가짜 집 대문(늘 닫힘). 유나네 대문은 따로(열리면 빠진다) */
function buildWalls(): Collider[] {
  const c: Collider[] = [];
  for (const [a, b] of [...STREET_FENCES, ...YUNA_FENCES]) c.push(wall(a, b, 0.3));
  for (const [a, b] of LOW_WALLS) c.push(wall(a, b, 0.5));
  for (const g of GATES) if (g.id !== 'yuna') c.push(gateCollider(g));
  // 대문 기둥
  for (const g of GATES) {
    for (const k of [-1, 1]) {
      const p = g.axis === 't' ? W(g.s, g.t + k * GATE_HALF) : W(g.s + k * GATE_HALF, g.t);
      c.push({ kind: 'circle', x: p.x, z: p.z, r: 0.42 });
    }
  }
  // 아치 기둥
  for (const sgn of [-1, 1]) {
    const p = W(ARCH.s, sgn * ARCH.halfSpan);
    c.push({ kind: 'circle', x: p.x, z: p.z, r: 0.75 });
  }
  // 아치 아래쪽(시작) 막기: 뒤로 돌아 나가지 않게
  c.push(wall({ s: -15, t: -LANE_HALF - 1 }, { s: -15, t: LANE_HALF + 1 }, 0.3));
  c.push(wall({ s: -15, t: -LANE_HALF - 1 }, { s: ARCH.s, t: -LANE_HALF }, 0.3));
  c.push(wall({ s: -15, t: LANE_HALF + 1 }, { s: ARCH.s, t: LANE_HALF }, 0.3));
  // 유나네 집, 우편함 기둥, 빨간 우체통
  c.push(houseBox(CH1_HOUSES.find((h) => h.yuna)!));
  for (const h of CH1_HOUSES) {
    const m = mailboxOf(h);
    const p = W(m.s, m.t);
    c.push({ kind: 'circle', x: p.x, z: p.z, r: 0.35 });
  }
  const pb = W(LANDMARKS.postBox.s, LANDMARKS.postBox.t);
  c.push({ kind: 'circle', x: pb.x, z: pb.z, r: 0.6 });
  return c;
}

export const CH1_WALLS: readonly Collider[] = buildWalls();
const YUNA_GATE_COLLIDER = gateCollider(gateById('yuna'));
/** 충돌: 울타리·담·집 + 앞마당 엄폐물 (+ 유나네 대문이 닫혀 있으면 문짝) */
export function ch1Colliders(gateOpen = false): readonly Collider[] {
  return gateOpen ? [...CH1_WALLS, ...COVER_COLLIDERS, BUCKET_COLLIDER] : [...CH1_WALLS, ...COVER_COLLIDERS, BUCKET_COLLIDER, YUNA_GATE_COLLIDER];
}

/** 월드 경계(넉넉하게): 실제 움직임은 울타리·담이 막는다 */
export const CH1_BOUNDS: Bounds = (() => {
  const pts = [W(-16, -32), W(-16, 29), W(YUNA_S + 8, -32), W(YUNA_S + 8, 29)];
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minZ: Math.min(...pts.map((p) => p.z)),
    maxZ: Math.max(...pts.map((p) => p.z)),
  };
})();

/** 지도에 그린 것(지우의 그림 지도): 아치 → 골목 → 빨간 우체통에서 왼쪽 → 큰 트리 모퉁이에서 위·오른쪽 → 물고기 우편함(대문 왼쪽)·포인세티아 화분(문 오른쪽)인 집 */
export const MAP_FEATURES = { mail: 'fish' as MailSymbol, mailSide: 'left' as const, pot: 'poinsettia' as PotKind, potSide: 'right' as const, lowWall: true };

/** 사람 마을 치수 재확인(우편함·담 높이) */
export const CH1_SIZES = { mailbox: TOWN.mailbox, lowWall: LOW_WALL_H, fence: TOWN.fence };

// ── 04-4b: 망보기·현관 배달 ────────────────────────────────

/** 유나 눈 자리(창 앞면 가운데, 골목 좌표) */
export const YUNA_EYE = { s: YARD.back + 0.2, t: YUNA_WINDOW.t };

export const BUCKET = { s: 52, t: 12, y: 0.65, r: 1.25, snowRadius: 3 };
/** 현관의 넓은 첫 디딤판부터 매트가 놓이는 윗단까지. */
export const PORCH_STEPS = [
  { width: 4.4, depth: 3.32, height: YUNA_HOME.stoop / 3 },
  { width: 4.4, depth: 2.57, height: YUNA_HOME.stoop * 2 / 3 },
  { width: 4.4, depth: 1.82, height: YUNA_HOME.stoop },
] as const;

export function porchGroundY(position: { x: number; z: number }): number {
  const { s, t } = toLane(position);
  const depth = YARD.back - s;
  const side = Math.abs(t - PORCH.t);
  if (depth < 0 || depth > PORCH_STEPS[0].depth || side > PORCH_STEPS[0].width / 2) return 0;
  let height = 0;
  for (const step of PORCH_STEPS) {
    if (depth <= step.depth && side <= step.width / 2) height = step.height;
  }
  return height;
}

export const GARDEN_PATH = [
  P(YARD.front - 0.4, 8.6), P(45.8, 9.4), P(49, 7.4), P(52.5, 3.2), P(55.2, 1.3), P(YARD.back - PORCH_STEPS[0].depth - 0.15, 0),
];

/** 엄폐물 생김새 */
export type CoverKind = 'snowman' | 'tree' | 'bush' | 'logs' | 'snowbank' | 'bench';
export const YARD_BENCH = { width: 2.28, depth: 1.16, height: 1.46 };
/**
 * 앞마당 엄폐물(골목 좌표, 반지름): 길 모퉁이·갈래 끝·담 밑에(길 위는 비운다). 그 뒤에서 **앉아야** 숨는다.
 */
export const COVERS: readonly { id: string; kind: CoverKind; s: number; t: number; r: number }[] = [
  // 눈뭉치를 뭉치는 큰 눈더미: 대문 앞에서 마당 가운데 쪽으로 옮겼다(2026-12-02)
  { id: 'entrySnow', kind: 'snowbank', s: 48.2, t: 3.6, r: 1.2 },
  { id: 'snowman', kind: 'snowman', s: 54.9, t: -7.3, r: 0.85 },
  { id: 'treeA', kind: 'tree', s: 50.6, t: 13.7, r: 0.95 }, // 창가 앞 틈 옆
  { id: 'westDrift', kind: 'snowbank', s: 57.7, t: -9.3, r: 0.98 },
  { id: 'eastDrift', kind: 'snowbank', s: 57.6, t: 12.4, r: 1.45 },
  { id: 'bushB', kind: 'bush', s: 57.3, t: 8.8, r: 0.9 }, // 창빛이 비치는 자리에서 벗어난 오른쪽 울타리 앞
  { id: 'logs', kind: 'logs', s: 52.4, t: 5.6, r: 1.1 }, // 열린 마당의 두 번째 엄폐물
  { id: 'westBench', kind: 'bench', s: 50.9, t: -4.8, r: 0.96 },
];

/**
 * 대문 → 첫 눈더미(entrySnow) 앞까지 앉아서 가는 곳(2026-12-03 사용자 결정, 2026-12-04 넓힘): 여기서는 앉아 있으면 창에서 안 보인다.
 * 유나가 늘 창밖을 보니, 이 곳이 없으면 대문으로 들어서자마자 들킨다.
 * 2026-12-04 사용자: 「1 플레이어든 2플레이어든 눈더미 앞까진 앉아서 갈 수 있어야지」 → 대문 → 눈더미를 잇는 가는 띠(반지름 1.45)였는데
 * 대문에서 곧장 들어서면 1~2 m 만에 띠를 벗어나 들켰다. 대문 폭 전체 ~ 눈더미 앞까지 사다리꼴 마당 한 귀퉁이 전체로 넓혔다(골목 좌표).
 */
export const ENTRY_CRAWL = {
  /** 대문 쪽 변(앞 담 안쪽, 대문 양옆 여유 포함) */
  gate: { s: YARD.front, t0: YARD.gate[0] - 1.6, t1: YARD.gate[1] + 1.4 },
  /** 눈더미 쪽 변(눈더미 앞면까지, 눈더미 폭 + 여유) */
  snow: { s: 48.2 + 0.2, t0: 3.6 - 1.2 - 0.9, t1: (YARD.gate[0] + YARD.gate[1]) / 2 },
};
export function inEntryCrawl(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  const { gate: g, snow: n } = ENTRY_CRAWL;
  if (s < g.s || s > n.s) return false;
  const u = (s - g.s) / (n.s - g.s);
  return t >= g.t0 + (n.t0 - g.t0) * u && t <= g.t1 + (n.t1 - g.t1) * u;
}

/** 창 바로 아래(유나가 내려다보지 못하는 곳) */
export const BLIND = { s0: YARD.back - 1.5, t0: YUNA_WINDOW.t - 2.0, t1: YUNA_WINDOW.t + 2.0 };

/** 현관 발판(선물을 놓는 곳): 문 앞 */
export const PORCH = { s: YARD.back - 1.9, t: doorOff(houseById('yuna')), hs: 1.2, ht: 1.8 };

/** 매트 중앙과 두 선물 자리. 현관 계단의 가장 높은 단에 놓는다. */
export const DELIVERY_MAT = { s: YARD.back - 0.88, t: PORCH.t, width: 2.3, depth: 0.92 };
export const GIFT_OFFSETS = [-0.55, 0.55] as const;

/** 초인종: 현관문 오른쪽 벽(창가 쪽), 버튼 높이 y. 눈뭉치가 떨어질 곳이 반지름 r 안이면 맞힌다 */
/** 사람 1 m = 게임 단위(문 열린 높이 2 m = TOWN.doorOpening) */
const HUMAN_M = TOWN.doorOpening / 2;
/** 현관 계단 윗단 높이(유나네 집 모델에서 잰 값, 문간 바닥) */
const STOOP_Y = YUNA_HOME.stoop;
/** 초인종: 현관문 테두리(돌기둥) 오른쪽 벽, 창가와의 사이(문짝이 아니라 벽에 단다). 높이는 사람 기준 문간 바닥에서 1.4 m */
export const DOORBELL = { s: YARD.back - 0.1, t: PORCH.t + 1.68, y: STOOP_Y + 1.15 * HUMAN_M, r: 1.1 };
export const PORCH_CANOPY = { width: 3.55, depth: 1.64, wallY: 7.02, lipY: 6.42 };
/** 현관 센서등(처마 아래 둥근 등): 요정이 현관 가까이(SENSOR_ZONE) 오면 켜지고 유나가 곧장 창밖을 본다. 끄려면 벽 스위치(PORCH_SWITCH) */
export const SENSOR_ZONE = 4.0;
/** 왼쪽 외벽의 방수 스위치. 지면에서 손이 닿고, 출입문 조작 범위와 떨어져 있다. */
export const PORCH_SWITCH = { s: YARD.back - 0.13, t: -5.05, y: 1.28, reach: 2.25, offSec: 12 };
/** 유나 방 창문(눈뭉치로 톡): 유나가 PEER.sec초 동안 창 쪽(골목 좌표 t > PEER.sideT)만 본다 */
export const WINDOW_TARGET = { s: YARD.back - 0.08, t: YUNA_WINDOW.t, y: YUNA_WINDOW.sill + YUNA_WINDOW.height / 2, r: 1.5 };
export const PEER = { sec: 4.4, sideT: 2.0 };
/** 현관에서 자루를 열어 두 선물을 꺼내는 데 행동 버튼을 누르고 있어야 하는 초 */
export const UNPACK_SEC = 2.0;
/** 현관에 나온 유나의 눈(문간): 두리번거릴 때 여기서 마당을 본다 */
export const DOOR_EYE = { s: YARD.back - 1.2, t: PORCH.t };
/** 초인종에 유나가 나왔다 들어가는 시간표(초): 현관으로 걸어감 → 문 열고 두리번 → 문 닫고 창가로 */
export const DOOR_TRIP = { toDoor: 2.5, atDoor: 3.5, back: 3.5 };

/** 들킨 요정이 돌아가는 곳: 엄폐물에 숨은 적이 없으면 대문 밖 */
export const OUTSIDE_GATE = { s: YARD.front - 1.4, t: (YARD.gate[0] + YARD.gate[1]) / 2 };

export function inPorch(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  return Math.abs(s - PORCH.s) <= PORCH.hs && Math.abs(t - PORCH.t) <= PORCH.ht;
}

/** 엄폐물 충돌(요정이 지나가지 못한다) */
export const COVER_COLLIDERS: readonly Collider[] = COVERS.map((c) => {
  const p = W(c.s, c.t);
  if (c.kind === 'bench') {
    return { kind: 'obb', ...p, yaw: YAW.forward, ha: YARD_BENCH.depth / 2, hb: YARD_BENCH.width / 2 };
  }
  return { kind: 'circle', x: p.x, z: p.z, r: c.r * 0.8 };
});
const BUCKET_COLLIDER: Collider = { kind: 'circle', ...W(BUCKET.s, BUCKET.t), r: 0.55 };
