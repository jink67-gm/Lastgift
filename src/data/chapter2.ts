// 2장 · 수선집: 뒤뜰 → 덧문을 단 반입 통로 → 작업실 (명세서 §3.2, §5).
// 공간 셋을 한 장면에 이어 붙이고, 카메라 범위와 "공간 확정"만 나눈다.
// 좌표: x 오른쪽, z 카메라 쪽. 위쪽(−z)으로 갈수록 작업실에 가까워진다.
import type { Bounds, Collider } from '../core/collision';

export type SpaceId = 'yard' | 'workshop';

const box = (x: number, z: number, w: number, d: number): Collider => ({ kind: 'box', x, z, hx: w / 2, hz: d / 2 });
const circle = (x: number, z: number, r: number): Collider => ({ kind: 'circle', x, z, r });

/** 수선집 뒷마당 울타리(이 선 바깥 = 뒷골목 출발, 안쪽 = 뒷마당) */
export const FENCE_Z = 18.4;
const FENCE_T = 0.24;
/** 울타리문 반 너비: 재봉틀 상자(폭 0.8)를 세로로 세워야만 지나간다 */
const GATE_HALF = 0.65;

export const CH2 = {
  bounds: { minX: -6, maxX: 6, minZ: -12, maxZ: 26 } as Bounds,

  /** 덧문(뒤뜰과 통로 사이). 2장 새 배치에서는 늘 열려 있다(문틀만 남는다) */
  door: { x: 0, z: 2, halfGap: 0.95 },
  /** 통로 끝 = 작업실 입구. 이 선을 팀원·재봉틀이 모두 넘으면 작업실로 확정 */
  boundaryZ: -2,
  /** 확정 전에 먼저 넘어온 요정이 기다릴 수 있는 곳의 끝(작은 대기 구역) */
  waitZ: -5.6,

  /** 작업대와 빨간 코트. 상자를 긴 쪽이 x축을 따라 놓이게 올려야 한다 */
  bench: { x: 0, z: -9, w: 2.12, d: 1.16, zone: 0.45, yaw: Math.PI / 2, yawTolerance: (20 * Math.PI) / 180 },
  coat: { x: 0, z: -10.7 },

  // 뒷골목: 재봉틀은 가로로 놓여 있다(좁은 울타리문은 세로로 돌려야 지나간다)
  crateStart: { x: 0.3, z: 23.0, yaw: Math.PI / 2 },
  spawns: [
    { x: -1.1, z: 24.5 },
    { x: 1.7, z: 24.5 },
    { x: 0.3, z: 25.2 },
    { x: -2.2, z: 24.9 },
  ],

  /** 공간마다 카메라가 볼 범위(팀 중심을 이 안으로 자른다) */
  camera: {
    yard: { minX: -2.5, maxX: 2.5, minZ: -1.5, maxZ: 23 },
    workshop: { minX: -2.5, maxX: 2.5, minZ: -9.5, maxZ: -3 },
  } as Record<SpaceId, Bounds>,

  // ── 울타리문 열기: ① 둘이 함께 나무 상자를 담 앞으로 밀고 한 명이 밟고 넘는다
  //                  ② 바깥 요정이 화분 밑 열쇠를 찾아 담 너머로 던지고 ③ 안쪽 요정이 자물쇠에 꽂으면 문이 열린다 ──
  fence: { z: FENCE_Z, t: FENCE_T, halfGap: GATE_HALF },
  /** 밀 수 있는 나무 상자(처음 자리, 반 크기) */
  /** 밟고 넘는 나무 상자: 가운데(x,z), 반너비 hx(둘이 나란히 밀 만큼 넓다), 반깊이 hz, 높이 h */
  climbBox: { x: -3.4, z: 21.6, hx: 0.75, hz: 0.45, h: 0.68 },
  /** 상자를 밟고 넘는 데 걸리는 시간(초) */
  climbSec: 1.7,
  /** 문 안쪽 자물쇠(빗장 고리에 걸려 있다). 요정은 (x, standZ)에 서서 +z(문)를 보고 연다 */
  lock: { x: -0.77, y: 0.7, z: FENCE_Z - 0.13, standZ: FENCE_Z - 0.55, range: 0.85 },
  /** 열쇠를 꽂고 돌리는 시간(초). 진행 open에서 자물쇠가 풀려 문이 열린다 */
  unlockSec: 1.4,
  unlockOpen: 0.58,
  /** 바깥 마당 화분(밑에 열쇠가 숨어 있다) */
  keyPot: { x: 3.7, z: 20.4, r: 0.3, range: 0.95 },
  /** 열쇠 던지기: 친구가 조준 방향 ±assist(라디안), min~max m 안에 있으면 그 친구에게, 아니면 free m 앞에 떨어진다 */
  keyThrow: { free: 3.4, min: 0.9, max: 8, assist: 0.85, sec: 0.8, catchR: 1.0, pickR: 0.8 },

  // ── 뒷마당 지그재그: 장작더미(오른쪽) → 빨래 건조대(왼쪽) → 화분들 ──
  woodpile: { x: 2.8, z: 14.6, w: 6.8, d: 0.9 },
  dryingRack: { x: -2.5, z: 10.2, w: 7.0, d: 0.5 },
  pots: [
    { x: -3.7, z: 15.7, r: 0.36 },
    { x: -2.5, z: 16.05, r: 0.32 },
    { x: -4.85, z: 15.9, r: 0.32 },
    { x: 4.6, z: 10.4, r: 0.36 },
  ],
  /** ㄱ자 좁은 통로(폭 2.2 m): 마당 오른쪽에서 위로 → 왼쪽으로 꺾어 → 다시 위로 꺾어 덧문 */
  corridor: { vx0: 1.8, vx1: 4.0, hz0: 2.15, hz1: 4.35, entryZ: 8.0 },

  /** 벽과 장애물(모두에게) */
  walls: [
    // 뒤뜰 뒷벽(덧문 양옆)
    box(-3.475, 2, 5.05, 0.3),
    box(3.475, 2, 5.05, 0.3),
    // 통로 양옆 건물(통로 폭 2.6 m)
    box(-3.65, 0, 4.7, 4),
    box(3.65, 0, 4.7, 4),
    // ㄱ자 통로를 만드는 헛간·담: 안쪽 모퉁이 헛간, 가로 통로 왼쪽 끝 담, 세로 통로 오른쪽 담
    box(-2.1, 6.175, 7.8, 3.65),
    box(-3.6, 3.25, 4.8, 2.2),
    box(5.0, 5.075, 2.0, 5.85),
    // 열쇠 화분(바깥 마당)
    circle(3.7, 20.4, 0.3),
    // 울타리(문 양옆)
    box(-(6.3 + GATE_HALF) / 2, FENCE_Z, 6.3 - GATE_HALF, FENCE_T),
    box((6.3 + GATE_HALF) / 2, FENCE_Z, 6.3 - GATE_HALF, FENCE_T),
    // 뒷마당 장애물
    box(2.8, 14.6, 6.8, 0.9),
    box(-2.5, 10.2, 7.0, 0.5),
    circle(-3.7, 15.7, 0.36),
    circle(-2.5, 16.05, 0.32),
    circle(-4.85, 15.9, 0.32),
    circle(4.6, 10.4, 0.36),
    // 작업실 가구: 옛 재봉틀 탁자, 옷 더미
    box(-4.4, -8.2, 2.0, 1.2),
    box(4.4, -6.8, 1.6, 1.6),
    box(-4.5, -11.33, 2.35, 0.95), // 수선 접수 선반
    box(4.5, -11.2, 2.3, 1.2), // 다림질대
    box(0, -10.79, 1.38, 0.39), // 옷걸이
    box(-5.42, -4.45, 0.75, 1.04), // 옷 바구니
  ] as Collider[],
} as const;

/** 확정 전에만 있는 보이지 않는 벽: 먼저 넘은 요정은 대기 구역 안에서만 움직인다 */
export const WAIT_WALL: Collider = { kind: 'box', x: 0, z: CH2.waitZ - 0.1, hx: 6, hz: 0.1 };

/** 닫힌 덧문(옛 배치·시험용) */
export const DOOR_CLOSED: Collider = { kind: 'box', x: CH2.door.x, z: CH2.door.z, hx: CH2.door.halfGap, hz: 0.12 };

/** 작업대: 맨몸 요정만 막는다(운반 중인 상자와 운반자는 상판 위로 손을 뻗는다) */
export const BENCH_COLLIDER: Collider = box(CH2.bench.x, CH2.bench.z, CH2.bench.w, CH2.bench.d);

/** 닫힌 울타리문 */
export const GATE_CLOSED: Collider = box(0, FENCE_Z, GATE_HALF * 2, FENCE_T);
/** 나무 상자 */
export const boxCollider = (b: { x: number; z: number }): Collider => box(b.x, b.z, CH2.climbBox.hx * 2, CH2.climbBox.hz * 2);
/** 상자가 울타리 바깥 면에 붙어 있으면 이 z(가운데) */
export const BOX_AT_FENCE_Z = FENCE_Z + FENCE_T / 2 + CH2.climbBox.hz;
