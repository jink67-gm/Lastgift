// 재봉틀 운반 규칙(core/sewing.ts)이 쓰는 배치. 장마다 하나씩 선언한다.
//   ch2: 뒷골목 → 울타리문(밀기·넘기·빗장·삽질) → 지그재그 뒷마당 → ㄱ자 통로 → 작업실(공간 확정)
//   ch0: 광장(처음 모으기): 문·공간 없이, 트리 앞 모으는 곳이 내려놓을 자리
import type { Bounds, Collider } from '../core/collision';
import { BENCH_COLLIDER, CH2, WAIT_WALL } from './chapter2';
import { CH0, inCollect } from './chapter0';

export type SewingLayoutId = 'ch2' | 'ch0';

export interface SewingLayout {
  bounds: Bounds;
  walls: readonly Collider[];
  crateStart: { x: number; z: number; yaw: number };
  spawns: readonly { x: number; z: number }[];
  /** 내려놓으면 배달이 끝나는 자리. yawTolerance가 π면 방향 상관없음 */
  /** inside: 있으면 원 대신 이 모양으로 판정(0장 모으는 곳: 그려진 직사각형 그대로) */
  bench: { x: number; z: number; zone: number; yaw: number; yawTolerance: number; inside?: (p: { x: number; z: number }) => boolean };
  /** 맨몸 요정만 막는 목적지 가구(없으면 null) */
  benchCollider: Collider | null;
  /** 저절로 닫히는 덧문·걸쇠(2장만) */
  door?: { x: number; z: number; halfGap: number; closed: Collider };
  latch?: { x: number; z: number; range: number };
  /** 쉼터 받침대(2장만) */
  stand?: { x: number; z: number; zone: number };
  /** 공간 확정 경계와, 확정 전 대기 구역의 보이지 않는 벽(2장만) */
  spaces?: { boundaryZ: number; waitWall: Collider };
}

export const SEWING_LAYOUTS: Record<SewingLayoutId, SewingLayout> = {
  ch2: {
    bounds: CH2.bounds,
    walls: CH2.walls,
    crateStart: CH2.crateStart,
    spawns: CH2.spawns,
    bench: CH2.bench,
    benchCollider: BENCH_COLLIDER,
    spaces: { boundaryZ: CH2.boundaryZ, waitWall: WAIT_WALL },
  },
  ch0: {
    bounds: CH0.bounds,
    walls: CH0.walls,
    crateStart: CH0.crateStart,
    spawns: CH0.spawns,
    // 재봉틀도 가벼운 선물처럼 그려진 모으는 곳 안이면 된다(전에는 가운데 1.4 m 원이라, 구역 끝에 놓으면 아무 일도 없었다)
    bench: { ...CH0.crateZone, yaw: 0, yawTolerance: Math.PI, inside: (p) => inCollect(p, 0.1) },
    benchCollider: null,
  },
};
