// 마을 거리(2026-12-10 사용자 B안 「골목 거리」): 광장 골목 넷을 집이 늘어선 거리로 넓혀 요정이 걸어 들어가 둘러본다.
// 유나네(1장)·수선집(2장)·민재네(3장)·할머니 댁(4장) 골목. 거리 끝은 그 장으로 가는 닫힌 대문까지다
// (2장 수선집 장면·에셋은 건드리지 않는다).
// 0장(2026-12-10 사용자: 「네, 열어 줘」)과 Godot 광장 걷기(godot/scenes/plaza_walk)가 이 값을 쓴다.
// 5·6장 판정(PLAZA_*)은 그대로다.
// 거리 좌표: u = 광장 둘레(골목 입구)에서 거리를 따라 안쪽으로, v = 옆(streetSide 쪽이 +).
// 카메라(남동쪽 위)에 가까운 쪽(cameraSide)에는 낮은 것만, 사람 집은 먼 쪽에만 둔다.
import type { Bounds, Collider } from '../core/collision';
import { ALLEYS, PLAZA_BOUNDS, PLAZA_COLLIDERS, PLAZA_PROPS, PLAZA_R, type AlleyDest, type Prop, type PropKind } from './plaza';
import { KENNEY_HOUSE_SCALE } from './townScale';

export interface Street {
  dest: AlleyDest;
  /** 거리 방향(도, 골목과 같다) */
  deg: number;
  /** 입구 ~ 끝 대문 길이 */
  len: number;
  /** 걸을 수 있는 반폭(양옆 앞마당 울타리까지) */
  half: number;
  /** 먼 쪽 집 가운데 u(집 길이 약 14.9 m) */
  houses: readonly number[];
  /** 집 꾸밈 시드 시작값(집마다 +1) */
  seed: number;
}

const degOf = (dest: AlleyDest) => ALLEYS.find((a) => a.dest === dest)!.deg;
/**
 * 유나네는 입구 옆에 시계탑(광장 것)이 서 있어 첫 집을 뒤로 물린다.
 * 나머지는 입구 가까이부터 집 두 채.
 */
export const STREETS: readonly Street[] = [
  { dest: 'yuna', deg: degOf('yuna'), len: 46, half: 4.2, houses: [17, 34], seed: 21 },
  { dest: 'tailor', deg: degOf('tailor'), len: 44, half: 4.2, houses: [9.5, 27], seed: 31 },
  { dest: 'minjae', deg: degOf('minjae'), len: 44, half: 4.2, houses: [9.5, 27], seed: 41 },
  { dest: 'grandma', deg: degOf('grandma'), len: 44, half: 4.2, houses: [9.5, 27], seed: 51 },
];

const rad = (deg: number) => (deg * Math.PI) / 180;
/** 거리 앞 방향 */
export const streetDir = (st: Street) => ({ x: Math.cos(rad(st.deg)), z: Math.sin(rad(st.deg)) });
/** 거리 옆 방향(+v): 앞 방향을 시계 반대로 90° */
export const streetSide = (st: Street) => {
  const d = streetDir(st);
  return { x: -d.z, z: d.x };
};
/** 카메라(남동쪽 위, +x·+z 쪽)에 가까운 옆: +1이면 +v 쪽 */
export const cameraSide = (st: Street): 1 | -1 => {
  const s = streetSide(st);
  return s.x + s.z > 0 ? 1 : -1;
};
/** 거리 좌표 → 월드 */
export function streetPoint(st: Street, u: number, v: number): { x: number; z: number } {
  const d = streetDir(st);
  const s = streetSide(st);
  const r = PLAZA_R + u;
  return { x: d.x * r + s.x * v, z: d.z * r + s.z * v };
}
/** 월드 → 거리 좌표 */
export function toStreet(st: Street, p: { x: number; z: number }): { u: number; v: number } {
  const d = streetDir(st);
  const s = streetSide(st);
  return { u: p.x * d.x + p.z * d.z - PLAZA_R, v: p.x * s.x + p.z * s.z };
}
/** 월드 방향(x, z)을 바라보는 각(앞 = +z 모델의 rotY) */
const yawOf = (x: number, z: number) => Math.atan2(x, z);

/** 거리에 놓는 것: 광장 소품 종류 + 끝 대문(그 장으로 가는 길, 아직 닫혀 있다). 소나무는 r(가지 반지름)로 크기를 정한다(광장 것 2.9) */
export interface VillageProp extends Omit<Prop, 'kind'> {
  kind: PropKind | 'gate';
  /** 집 꾸밈 시드(창 모양·굴뚝·전구 차례) */
  seed?: number;
}

/** 사람 집 한 채(2 × 2칸 통나무집)의 바깥 둘레 반 */
export const HOUSE_HALF = 1.2 * KENNEY_HOUSE_SCALE;
/** 집 앞마당 깊이(거리 울타리 ~ 집 앞벽) */
const YARD = 2.2;

/** 거리 한쪽 집: 앞면이 거리를 본다. 판정은 거리 방향으로 돌린 사각형 */
function streetHouse(st: Street, id: string, u: number, side: 1 | -1, seed: number): VillageProp {
  const v = side * (st.half + YARD + HOUSE_HALF);
  const p = streetPoint(st, u, v);
  const s = streetSide(st);
  const d = streetDir(st);
  // 앞면(+z)이 거리 가운데 선을 본다: 집 → 거리 = -side 방향
  const rotY = yawOf(-s.x * side, -s.z * side);
  return {
    id, kind: 'cabin', x: p.x, z: p.z, w: 2 * HOUSE_HALF, d: 2 * HOUSE_HALF, rotY, cells: 2, seed,
    collider: { kind: 'obb', x: p.x, z: p.z, yaw: yawOf(d.x, d.z), ha: HOUSE_HALF, hb: HOUSE_HALF },
  };
}

function streetLamp(st: Street, id: string, u: number, side: 1 | -1): VillageProp {
  const p = streetPoint(st, u, side * (st.half - 0.5));
  return { id, kind: 'lamp', ...p, r: 0.25, collider: { kind: 'circle', ...p, r: 0.25 } };
}

/**
 * 거리 하나:
 * - 먼 쪽: 집 두 채가 거리를 본다(유나네는 입구 옆 시계탑 뒤로).
 * - 카메라 쪽: 거리를 가리지 않게 낮은 것만(앞마당 울타리·헛간·작은 소나무·눈사람). 사람 집(지붕 약 14 m)을 두면
 *   흐려져도 화면 절반을 덮어(2026-12-10 화면 확인) 집은 먼 쪽에만 둔다.
 * - 거리 안: 가로등(양쪽 번갈아 7.6 m마다), 먼 쪽 벤치, 카메라 쪽 눈더미.
 * - 끝: 그 장으로 가는 돌 아치 대문(닫혀 있다).
 */
function buildStreet(st: Street): VillageProp[] {
  const cs = cameraSide(st);
  const far = -cs as 1 | -1;
  const tag = `street-${st.dest}`;
  const out: VillageProp[] = st.houses.map((u, i) => streetHouse(st, `${tag}-far${i + 1}`, u, far, st.seed + i));
  for (let i = 0, u = 6; u <= st.len - 1.5; i++, u += 7.6) out.push(streetLamp(st, `${tag}-lamp${i}`, u, i % 2 === 0 ? cs : far));
  const d = streetDir(st);
  const along = yawOf(d.x, d.z);
  const s = streetSide(st);
  const toward = (side: number) => yawOf(-s.x * side, -s.z * side); // 그 쪽에서 거리 가운데를 본다
  // 카메라 쪽 앞마당: 헛간·작은 소나무(요정 키의 3배쯤)·눈사람(울타리 밖이라 판정 없음)
  const shed = streetPoint(st, 12, cs * (st.half + 3.4));
  out.push({ id: `${tag}-shed`, kind: 'shed', ...shed, w: 3.4, d: 2.4, rotY: toward(cs), collider: null });
  for (const [i, u, v] of [[0, 19, 2.4], [1, 22, 4.6], [2, 33, 2.6], [3, 39, 3.8], [4, 4, 3.0]] as const) {
    if (u > st.len - 2) continue;
    out.push({ id: `${tag}-pine${i}`, kind: 'pine', ...streetPoint(st, u, cs * (st.half + v)), r: 1.2, collider: null });
  }
  const sm = streetPoint(st, 28, cs * (st.half + 2.2));
  out.push({ id: `${tag}-snowman`, kind: 'snowman', ...sm, r: 0.7, rotY: toward(cs), collider: null });
  // 거리 안 벤치(먼 쪽 울타리 앞, 두 집 사이에서 거리를 본다)
  const bench = streetPoint(st, (st.houses[0]! + st.houses[1]!) / 2 - 2, far * (st.half - 0.9));
  out.push({ id: `${tag}-bench`, kind: 'bench', ...bench, w: 3.96, d: 1.2, rotY: toward(far), collider: { kind: 'obb', ...bench, yaw: along, ha: 2.0, hb: 0.6 } });
  // 쌓인 눈더미(카메라 쪽 길 가장자리)
  const pile = streetPoint(st, 30, cs * (st.half - 1.2));
  out.push({ id: `${tag}-pile`, kind: 'snowPile', ...pile, r: 1.0, collider: { kind: 'circle', ...pile, r: 1.0 } });
  // 끝 대문
  const gate = streetPoint(st, st.len, 0);
  out.push({ id: `${tag}-gate`, kind: 'gate', ...gate, w: 2 * st.half + 2, d: 1.2, rotY: yawOf(-d.x, -d.z), collider: { kind: 'obb', ...gate, yaw: yawOf(s.x, s.z), ha: st.half + 1.5, hb: 0.6 } });
  return out;
}

const STREET_PROPS: readonly VillageProp[] = STREETS.flatMap(buildStreet);

/** 거리 자리와 겹치는 광장 쪽 것: 골목 양옆 옛 집·거리 한가운데 소나무 */
function inStreet(p: { x: number; z: number }, margin: number): boolean {
  return STREETS.some((st) => {
    const q = toStreet(st, p);
    return q.u > -2 && q.u < st.len + margin && Math.abs(q.v) < st.half + margin;
  });
}
/** 새 거리 집 자리(집 둘레 + 3 m)에 걸리는지: 광장 큰 소나무가 집 안에 서지 않게 */
const nearStreetHouse = (p: { x: number; z: number }) =>
  STREET_PROPS.some((h) => h.kind === 'cabin' && Math.hypot(h.x - p.x, h.z - p.z) < HOUSE_HALF * Math.SQRT2 + 3);
const REPLACED = new Set(
  PLAZA_PROPS.filter((p) => (p.kind === 'cabin' && p.id.startsWith('house-')) || p.kind === 'pine')
    .filter((p) => inStreet(p, 9) || (p.kind === 'pine' && nearStreetHouse(p)))
    .map((p) => p.id),
);

export const VILLAGE_PROPS: readonly VillageProp[] = [...PLAZA_PROPS.filter((p) => !REPLACED.has(p.id)), ...STREET_PROPS];

/** 거리 양옆 울타리(앞마당 경계)·끝 판정 */
function streetWalls(st: Street): Collider[] {
  const d = streetDir(st);
  const out: Collider[] = [];
  for (const side of [-1, 1] as const) {
    const a = streetPoint(st, st.len / 2, side * (st.half + 0.3));
    out.push({ kind: 'obb', ...a, yaw: yawOf(d.x, d.z), ha: st.len / 2 + 0.9, hb: 0.3 });
  }
  return out;
}

/** 둘레 벽 중 거리 입구에 걸린 원 조각(반지름 0.9)은 뺀다 */
const isRingPiece = (c: Collider) => c.kind === 'circle' && c.r === 0.9 && Math.abs(Math.hypot(c.x, c.z) - (PLAZA_R + 0.6)) < 1e-6;
function opensStreet(c: Collider): boolean {
  if (!isRingPiece(c) || c.kind !== 'circle') return false;
  return STREETS.some((st) => {
    const q = toStreet(st, c);
    return q.u > -3 && Math.abs(q.v) < st.half + 0.3;
  });
}
const replacedColliders = new Set(PLAZA_PROPS.filter((p) => REPLACED.has(p.id) && p.collider).map((p) => p.collider));

export const VILLAGE_COLLIDERS: readonly Collider[] = [
  ...PLAZA_COLLIDERS.filter((c) => !opensStreet(c) && !replacedColliders.has(c)),
  ...VILLAGE_PROPS.filter((p) => !PLAZA_PROPS.includes(p as Prop) && p.collider).map((p) => p.collider!),
  ...STREETS.flatMap(streetWalls),
];

/** 걸을 수 있는 바깥 경계: 광장 + 거리 끝까지 */
export const VILLAGE_BOUNDS: Bounds = (() => {
  const b = { ...PLAZA_BOUNDS };
  for (const st of STREETS)
    for (const u of [0, st.len + 1])
      for (const v of [-st.half - 1, st.half + 1]) {
        const p = streetPoint(st, u, v);
        b.minX = Math.min(b.minX, p.x);
        b.maxX = Math.max(b.maxX, p.x);
        b.minZ = Math.min(b.minZ, p.z);
        b.maxZ = Math.max(b.maxZ, p.z);
      }
  return b;
})();

/** 화면 꾸밈: 거리 바닥(다진 눈길), 카메라 쪽 앞마당 울타리, 먼 마을 지붕을 비울 자리 */
export const VILLAGE_DRESSING = {
  streets: STREETS.map((st) => ({
    dest: st.dest,
    half: st.half,
    /** 다진 눈길(가운데 선, 입구 → 대문) */
    path: { width: 2 * st.half - 1.2, points: [streetPoint(st, -4, 0), streetPoint(st, st.len / 2, 0), streetPoint(st, st.len - 0.8, 0)] },
    /** 앞마당 울타리(카메라 쪽만: 먼 쪽은 집 앞벽이 보인다). 헛간 앞 틈은 비운다 */
    fences: [[1.5, 9], [15.5, 27], [31, st.len - 1.5]].map(([a, b]) => {
      const v = cameraSide(st) * (st.half + 0.3);
      return { from: streetPoint(st, a!, v), to: streetPoint(st, b!, v) };
    }),
    /** 둘레 눈둑·돌담이 비울 입구 폭(골목 폭 대신) */
    mouthWidth: 2 * st.half + 0.6,
  })),
  /** 먼 마을 지붕이 거리를 덮지 않게 비울 띠: 거리 가운데 선에서 이만큼 */
  clearHalf: 24,
};

/** 화면용: 이 점이 거리 자리(가운데 선에서 margin 안)에 있는지 */
export function nearStreet(x: number, z: number, margin: number): boolean {
  return inStreet({ x, z }, margin);
}

/** 확인용: 광장 둘레 원 조각 수(거리 입구만큼 줄었는지) */
export const RING_PIECES_OPEN = PLAZA_COLLIDERS.filter(opensStreet).length;
