// 0장 · 광장에 떨어진 선물(명세서 §4 0장, §5): 썰매가 떨어지며 흩어진 선물 넷과 재봉틀 상자를 트리 앞 모으는 곳에 모은다.
// (2026-12-02 사용자 결정: 그림 자루·그림 깔개·이름표 없이, 받는 사람별로 나누지 않고 한쪽에 모으기만 한다.
//  재봉틀은 두 요정이 함께 든다. 1장은 자루 없이 두 요정이 유나의 선물을 하나씩 들고 간다.)
// 선물마다 받는 사람(dest)은 다음 장 연출용으로만 남긴다(판정 없음). 골목 입구 그림 표지판은 길 찾기 표시로만 남는다.
import type { Collider } from '../core/collision';
import type { GiftKind } from './gifts';
import { ALLEYS, PLAZA_BOUNDS, PLAZA_COLLIDERS, SLEIGH } from './plaza';

export type Dest = 'yuna' | 'tailor' | 'minjae' | 'grandma';

/**
 * 모으는 곳(2026-12-02 사용자 결정: 자루·그림 표식 없이 트리 앞 광장 한쪽에 모두 모은다).
 * 트리 남동쪽(사진기 쪽) 눈밭의 점선 구역 하나. 긴 쪽이 사진기와 수직(오른쪽 위 ↔ 왼쪽 아래)이라 화면에서 가로로 길게 보인다.
 * 가벼운 선물은 놓는 점이 구역 안이면 그 자리에 둔다(다시 집지 않는다), 재봉틀은 가운데가 구역 안이면 된다.
 */
export const COLLECT = { x: 3.5, z: 3.5, yaw: (3 * Math.PI) / 4, ha: 2.4, hb: 1.25 };

/** 이 점이 모으는 곳 안인가(구역 가장자리에서 margin m 안쪽까지) */
export function inCollect(p: { x: number; z: number }, margin = 0): boolean {
  const dx = p.x - COLLECT.x, dz = p.z - COLLECT.z;
  const a = dx * Math.sin(COLLECT.yaw) + dz * Math.cos(COLLECT.yaw);
  const b = dx * Math.cos(COLLECT.yaw) - dz * Math.sin(COLLECT.yaw);
  return Math.abs(a) <= COLLECT.ha - margin && Math.abs(b) <= COLLECT.hb - margin;
}

/** 길 찾기: 그 장으로 가는 골목 입구 그림 표지판(판정 없음, data/plaza ALLEYS) */
export const ALLEY_SIGNS: readonly { dest: Dest; x: number; z: number }[] = ALLEYS.map((a) => {
  const c = Math.cos((a.deg * Math.PI) / 180), s = Math.sin((a.deg * Math.PI) / 180);
  return { dest: a.dest, x: c * 14.8, z: s * 14.8 };
});

export interface SortGiftDef {
  id: string;
  kind: GiftKind;
  dest: Dest;
  x: number;
  z: number;
  light: boolean;
}

/** 광장에 흩어진 다섯 물건(자리는 시험 광장과 같다) */
/** 광장에 흩어진 물건(트리 둘레 눈밭, 썰매에서 튕겨 나온 쪽) */
export const SORT_GIFTS: readonly SortGiftDef[] = [
  { id: 'sketchbook', kind: 'sketchbook', dest: 'yuna', x: 6, z: 5.5, light: true },
  { id: 'pencils', kind: 'pencils', dest: 'yuna', x: -4.5, z: 6, light: true },
  { id: 'ball', kind: 'ball', dest: 'minjae', x: 7, z: -1.5, light: true },
  { id: 'repair', kind: 'repair', dest: 'grandma', x: -4.5, z: -4.5, light: true },
];

/** 골목 표지판 기둥 */
const signs: Collider[] = ALLEY_SIGNS.map((m): Collider => ({ kind: 'circle', x: m.x, z: m.z, r: 0.18 }));

/** 썰매를 받치는 산타(광장 산타 자리 그대로, 썰매 앞쪽 모서리를 본다) */
const SANTA_HOLD = { x: SLEIGH.x + 2.6, z: SLEIGH.z + 2.3, facing: Math.PI * 0.95 };
/** 썰매 날(남쪽 뒤쪽)을 살피는 도토 */
const DOTO_FIX = { x: SLEIGH.x - 1.4, z: SLEIGH.z + 1.85, facing: Math.PI };

export const CH0 = {
  bounds: PLAZA_BOUNDS,
  walls: [...PLAZA_COLLIDERS, ...signs, { kind: 'circle', x: DOTO_FIX.x, z: DOTO_FIX.z, r: 0.4 }] as readonly Collider[],
  santaHold: SANTA_HOLD,
  dotoFix: DOTO_FIX,
  /** 재봉틀 상자(무거움, 두 요정이 양끝을 함께 든다). 0장은 첫 함께 들기 연습: 썰매 남쪽 눈밭에 떨어져 모으는 곳까지 약 4 m */
  crateStart: { x: 7.2, z: 1.2, yaw: Math.PI / 2 },
  /** 재봉틀을 내려놓으면 되는 곳(모으는 곳 가운데 둘레) */
  crateZone: { x: COLLECT.x, z: COLLECT.z, zone: 1.4 },
  // 트리 남쪽(사진기 쪽), 재봉틀 상자 바로 뒤
  spawns: [
    { x: -1.5, z: 8 },
    { x: 1.5, z: 8 },
    { x: -3, z: 9.5 },
    { x: 3, z: 9.5 },
  ],
};

