// 4장 · 할머니의 트리에 다시 불이 켜지면 — 공간(명세서 §3.2 "눈 덮인 담장길 → 할머니네 정원", §4 4장, §5 4장).
// 길 좌표(data/lane.ts): s = 화면 위쪽으로 길을 따라, t = 화면 오른쪽.
//
//   눈 덮인 담장길(시작) ─ 정원 담장과 정원문(담장 너머로 불 꺼진 트리 꼭대기가 보인다) ─ 할머니네 정원:
//   가운데 큰 트리, 그 뒤 할머니네 집. 왼쪽 울타리 앞 공구 창고, 집 앞 바깥 콘센트에서 트리까지 눈에 묻힌 연장선,
//   트리 양쪽 스위치 둘. 고치는 차례는 아래 "고치는 차례".
import type { Bounds, Collider } from '../core/collision';
import { ELF_SPEED } from '../core/player';
import { W, laneCircle, laneWall, toLane } from './lane';

export { W, toLane };

/** 담장길 반폭 */
export const LANE_HALF = 3.2;
/** 정원 담장(s)과 정원문(t 구간) */
export const GARDEN_WALL = { s: 14, gate: [-1.4, 1.4] as const, height: 2.1 };
/** 정원: 담장 ~ 할머니네 집 앞, 좌우 */
export const GARDEN = { front: 14, back: 35, half: 10.5 };
/** 할머니네 집(정원 뒤, 앞면이 사진기 쪽): 직접 만든 한 층 반 오두막(scene/grandmaHouse.ts, 폭 15·깊이 11). 현관 계단이 정원 끝에 닿는다 */
export const GRANDMA_HOUSE = { s: GARDEN.back + 1.4 + 5.5, t: 3 };

/** 트리(정원 가운데): 줄기·아래 가지 반지름, 높이 */
export const TREE = { s: 25, t: 0, r: 2.0, height: 9.5 };

export type WireColor = 'red' | 'blue' | 'yellow';
/** 트리 전구 줄 셋 */
export const WIRES: readonly { color: WireColor }[] = [{ color: 'red' }, { color: 'blue' }, { color: 'yellow' }];

// ── 고치는 차례(명세서 §4 4장 다시 짜기) ──
// 공구 창고 문(얼어붙음)을 둘이 밀어 연다 → 공구함을 꺼내 일할 곳에 내려놓으면 뚜껑이 열린다(빈손으로 E: 다음에 쓸 공구 하나) →
// 콘센트에서 트리까지 눈에 묻힌 연장선: 눈더미를 파서 끊긴 곳을 찾는다 → 둘이 양 끝을 맞대고(꾹) → 한 명이 테이프로 감는다(꾹) →
// 플러그 퓨즈를 새것으로(꾹) → 콘센트 덮개 눈을 털고(꾹) 꽂는다 → 트리 밑동 이음 상자에 검사기 → 파란 줄의 나간 전구를 찾는다 →
// 새 전구로 갈아 끼운다(꾹) → 트리 양쪽 스위치 둘을 시간 안에.

/** 공구 창고(정원 왼쪽 울타리 앞, 문은 사진기 쪽(-s)을 본다): 가운데, 폭(t 방향)·깊이(s 방향) */
export const SHED = { s: 31.4, t: -8.9, w: 2.6, d: 1.9 } as const;
/** 창고 문 앞(밀기 판정 가운데) */
export const SHED_DOOR = { s: SHED.s - SHED.d / 2, t: SHED.t } as const;
/** 문이 열리면 문턱에 공구함 */
export const TOOLBOX_AT = { s: SHED_DOOR.s - 0.55, t: SHED.t } as const;
/** 밀기: 협동은 둘이 함께, 혼자면 혼자 이만큼 */
export const PUSH = { sec: 1.6, r: 1.5 } as const;
/** 꾹 누르는 손일(눈 파기·테이프·퓨즈·눈 털기·전구 갈기) */
export const HOLD = { sec: 1.6 } as const;
/** 둘이 양 끝을 맞대고 버티는 시간 */
export const GRIP = { sec: 1.0, r: 0.95 } as const;

/** 집 앞 바깥 콘센트 기둥 */
export const OUTLET = { s: 34.25, t: -4.0 } as const;
/** 콘센트 앞 눈 위에 놓인 연장선 플러그(퓨즈가 든 플러그) */
export const PLUG_AT = { s: 33.45, t: -3.55 } as const;
/** 트리 밑동 이음 상자(전구 줄 셋이 모인다) */
export const JUNCTION = { s: 25.15, t: -2.75 } as const;
/** 연장선이 지나는 길(플러그 → 이음 상자) */
export const CORD_PATH: readonly { s: number; t: number }[] = [
  PLUG_AT,
  { s: 32.6, t: -4.35 },
  { s: 31.4, t: -4.7 },
  { s: 29.0, t: -4.55 },
  { s: 27.6, t: -4.0 },
  { s: 26.6, t: -3.35 },
  JUNCTION,
];
/** 연장선을 덮은 눈더미 셋(가운데 것 아래가 끊긴 곳) */
export const MOUNDS: readonly { s: number; t: number; r: number }[] = [
  { s: 31.4, t: -4.7, r: 0.8 },
  { s: 29.0, t: -4.55, r: 0.85 },
  { s: 26.6, t: -3.35, r: 0.75 },
];
export const BREAK_MOUND = 1;
/** 끊긴 곳과 두 끝(둘이 하나씩 잡는다) */
export const BREAK = { s: 29.0, t: -4.55 } as const;
export const CORD_ENDS = { A: { s: 28.35, t: -4.5 }, B: { s: 29.65, t: -4.6 } } as const;
export type CordEnd = keyof typeof CORD_ENDS;

/** 나간 전구: 트리 앞 낮은 가지(요정 손이 닿는다). 요정이 서는 자리 */
export const DEAD_BULB = { s: 22.75, t: 1.05, y: 1.55 } as const;

/** 손이 닿는 거리(창고 문·콘센트·플러그·이음 상자·전구·스위치) */
export const REACH = 1.3;

/** 트리 양쪽 스위치 */
export const SWITCHES = {
  A: { s: TREE.s, t: TREE.t - 8.2 },
  B: { s: TREE.s, t: TREE.t + 8.2 },
} as const;
export type SwitchId = keyof typeof SWITCHES;

/** 혼자 왕복: 스위치 A → 트리 앞을 돌아 → B → 다시 A(걷는 길이 / 요정 속도) */
export const SOLO_ROUND_TRIP_SEC = (() => {
  const a = SWITCHES.A, b = SWITCHES.B;
  const via = { s: TREE.s - TREE.r - 1.6, t: TREE.t };
  const leg = Math.hypot(a.s - via.s, a.t - via.t) + Math.hypot(b.s - via.s, b.t - via.t);
  return (2 * leg) / ELF_SPEED;
})();
/** 두 스위치를 누르는 제한 시간: 협동 4초, 1인 max(12초, 왕복 + 3초)(명세서 §5 인원별 배정) */
export const SWITCH_WINDOW = { coop: 4, solo: Math.max(12, SOLO_ROUND_TRIP_SEC + 3) };

/** 트리에서 떨어져 눈에 반쯤 묻힌 장식 공: 트리에 달린 공과 같은 크기(반지름 0.2~0.25, 요정이 돌아간다) */
export const ORNAMENTS = [
  { s: 17.0, t: -4.2, r: 0.24, color: '#d23a3a' },
  { s: 18.6, t: 3.0, r: 0.21, color: '#e0b021' },
  { s: 20.2, t: -0.8, r: 0.22, color: '#2f6fd0' },
  { s: 16.6, t: 6.4, r: 0.25, color: '#2f9a4a' },
  { s: 19.2, t: -7.4, r: 0.21, color: '#7a4ad0' },
  { s: 28.8, t: 5.8, r: 0.22, color: '#d23a3a' },
] as const;

/** 할머니네 정원 살림(놀이 길을 막지 않게 둘레에): 종류, 자리, 부딪힘 반지름(0이면 없음) */
export const GARDEN_PROPS: readonly { kind: 'bench' | 'snowman' | 'sled' | 'lantern' | 'snowPile' | 'presents' | 'feeder'; s: number; t: number; r: number; yaw?: number }[] = [
  { kind: 'bench', s: 33.6, t: -7.3, r: 1.0 },
  { kind: 'snowman', s: 31.4, t: 7.6, r: 0.8 },
  { kind: 'sled', s: 22.6, t: 9.7, r: 0.7, yaw: 1.4 },
  { kind: 'lantern', s: 34.2, t: -1.6, r: 0.3 },
  { kind: 'lantern', s: 34.2, t: 5.2, r: 0.3 },
  { kind: 'feeder', s: 20.6, t: -9.6, r: 0.3 },
  { kind: 'snowPile', s: 15.4, t: -8.8, r: 0 },
  { kind: 'snowPile', s: 34.0, t: 9.4, r: 0 },
  { kind: 'presents', s: TREE.s + 1.6, t: TREE.t - 1.4, r: 0 },
  { kind: 'presents', s: TREE.s + 1.9, t: TREE.t + 1.0, r: 0 },
];

/** 할머니가 삼각대에 올려 둔 사진기(정원문 안쪽, 트리를 본다) */
export const TRIPOD = { s: 16.2, t: 1.9 };

/** 시작: 담장길 아래쪽 */
export const CH4_START = {
  spawns: [W(-2.4, -1.2), W(-2.4, 1.2), W(-3.8, -1.8), W(-3.8, 1.8)],
  /** 다 쓴 수리 상자(봉투가 묶였던 자리) */
  box: W(-3.4, 0),
};

/** 1인 연습 시작: 정원문 안쪽(바로 연습할 수 있게) */
export const SOLO_SPAWN = W(15.6, -0.8);

const T = 0.4;
function walls(): Collider[] {
  const c: Collider[] = [];
  // 담장길 양옆(왼쪽 돌담, 오른쪽 생울타리)과 아래 끝
  c.push(laneWall({ s: -6, t: -LANE_HALF }, { s: GARDEN_WALL.s, t: -LANE_HALF }, T));
  c.push(laneWall({ s: -6, t: LANE_HALF }, { s: GARDEN_WALL.s, t: LANE_HALF }, T));
  c.push(laneWall({ s: -6, t: -LANE_HALF }, { s: -6, t: LANE_HALF }, T));
  // 정원 담장(정원문만 비운다)
  c.push(laneWall({ s: GARDEN_WALL.s, t: -GARDEN.half }, { s: GARDEN_WALL.s, t: GARDEN_WALL.gate[0] }, T));
  c.push(laneWall({ s: GARDEN_WALL.s, t: GARDEN_WALL.gate[1] }, { s: GARDEN_WALL.s, t: GARDEN.half }, T));
  // 정원 양옆·뒤(집 앞)
  c.push(laneWall({ s: GARDEN.front, t: -GARDEN.half }, { s: GARDEN.back, t: -GARDEN.half }, T));
  c.push(laneWall({ s: GARDEN.front, t: GARDEN.half }, { s: GARDEN.back, t: GARDEN.half }, T));
  c.push(laneWall({ s: GARDEN.back, t: -GARDEN.half }, { s: GARDEN.back, t: GARDEN.half }, T));
  // 트리, 장식, 삼각대, 스위치 기둥
  c.push(laneCircle(TREE.s, TREE.t, TREE.r));
  for (const o of ORNAMENTS) c.push(laneCircle(o.s, o.t, o.r * 1.3));
  c.push(laneCircle(TRIPOD.s, TRIPOD.t, 0.35));
  for (const g of GARDEN_PROPS) if (g.r > 0) c.push(laneCircle(g.s, g.t, g.r));
  for (const sw of Object.values(SWITCHES)) c.push(laneCircle(sw.s, sw.t, 0.32));
  // 공구 창고(상자), 콘센트 기둥, 이음 상자
  c.push(laneWall({ s: SHED.s, t: SHED.t - SHED.w / 2 }, { s: SHED.s, t: SHED.t + SHED.w / 2 }, SHED.d));
  c.push(laneCircle(OUTLET.s, OUTLET.t, 0.28));
  c.push(laneCircle(JUNCTION.s, JUNCTION.t, 0.22));
  return c;
}
export const CH4_COLLIDERS: readonly Collider[] = walls();

export const CH4_BOUNDS: Bounds = (() => {
  const pts = [W(-7, -GARDEN.half - 2), W(-7, GARDEN.half + 2), W(GARDEN.back + 2, -GARDEN.half - 2), W(GARDEN.back + 2, GARDEN.half + 2)];
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minZ: Math.min(...pts.map((p) => p.z)),
    maxZ: Math.max(...pts.map((p) => p.z)),
  };
})();

export const near = (p: { x: number; z: number }, q: { s: number; t: number }, r: number) => {
  const l = toLane(p);
  return Math.hypot(l.s - q.s, l.t - q.t) <= r;
};

/** 정원 안(정원문을 지났다) */
export function inGarden(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  return s > GARDEN.front + 0.4 && s < GARDEN.back && Math.abs(t) < GARDEN.half;
}
