// 0장 · 광장에 떨어진 선물(명세서 §4 0장, §5): 썰매가 떨어지며 흩어진 선물 넷과 재봉틀 상자를 트리 앞 모으는 곳에 모은다.
// (2026-12-02 사용자 결정: 그림 자루·그림 깔개·이름표 없이, 받는 사람별로 나누지 않고 한쪽에 모으기만 한다.
//  재봉틀은 두 요정이 함께 든다. 1장은 자루 없이 두 요정이 유나의 선물을 하나씩 들고 간다.)
// 선물마다 받는 사람(dest)은 다음 장 연출용으로만 남긴다(판정 없음). 골목 입구 그림 표지판은 길 찾기 표시로만 남는다.
import type { Collider } from '../core/collision';
import type { GiftKind } from './gifts';
import { PLAZA_DRESSING, PLAZA_K, SLEIGH, SNOWMAN, TREE_BED } from './plaza';
import { VILLAGE_BOUNDS, VILLAGE_COLLIDERS } from './village';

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

/** 깔개 좌표(a: 긴 쪽, b: 짧은 쪽, b<0이 사진기 쪽) → 광장 좌표 */
export function onRug(a: number, b: number): { x: number; z: number } {
  const sy = Math.sin(COLLECT.yaw), cy = Math.cos(COLLECT.yaw);
  return { x: COLLECT.x + a * sy + b * cy, z: COLLECT.z + a * cy - b * sy };
}
/** 깔개 두께(화면): 깔개 위 물건은 이만큼 띄운다(얇은 스케치북이 깔개 밑으로 묻혔다) */
export const RUG_Y = 0.045;
/**
 * 가지런히(2026-12-04 사용자 결정): 깔개에 놓은 선물은 앞줄(사진기 쪽) 네 자리에 한 줄로 선다.
 * 재봉틀 상자는 뒷줄(트리 쪽) 가운데에 깔개와 나란히 놓인다.
 */
export const RUG_SLOTS: readonly { x: number; z: number }[] = [-1.6, -0.55, 0.55, 1.6].map((a) => onRug(a, -0.62));
export const RUG_CRATE = { ...onRug(0, 0.45), yaw: COLLECT.yaw };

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
  // 눈더미 속(파낸다)
  { id: 'sketchbook', kind: 'sketchbook', dest: 'yuna', x: 10.2, z: 8.4, light: true },
  // 노점 차양 위(흔들어 떨어뜨린다). x·z는 차양 위 자리
  { id: 'pencils', kind: 'pencils', dest: 'yuna', x: PLAZA_DRESSING.stall.x * (1 - 0.35 / Math.hypot(PLAZA_DRESSING.stall.x, PLAZA_DRESSING.stall.z)), z: PLAZA_DRESSING.stall.z * (1 - 0.35 / Math.hypot(PLAZA_DRESSING.stall.x, PLAZA_DRESSING.stall.z)), light: true },
  { id: 'ball', kind: 'ball', dest: 'minjae', x: 7, z: -1.5, light: true },
  // 수리 상자: 트리 뒤(사진기 반대쪽)에 있으면 트리에 가려 안 보였다 → 트리 서쪽 옆, 화면 왼쪽에 보이는 자리
  { id: 'repair', kind: 'repair', dest: 'grandma', x: -7, z: -1.5, light: true },
];

/**
 * 0장 놀거리(2026-12-03 사용자 결정: 선물만 모으고 바로 1장 가니 어색 → 찾기를 다양하게 · 광장 자유 놀이 · 도토 썰매 수리 돕기). 모두 글 없이.
 */
/** 스케치북은 눈더미에 묻혔다: 곁에서 행동을 DIG.need번(둘이 파면 두 배 빠르다) → 드러난다 */
export const DIG = { item: 'sketchbook', x: 10.2, z: 8.4, r: 0.75, reach: 1.5, need: 3, out: { x: 9.0, z: 9.3 } };
/** 노점 앞면 방향(광장 가운데 쪽) */
const STALL = PLAZA_DRESSING.stall;
const STALL_DIR = { x: -STALL.x / Math.hypot(STALL.x, STALL.z), z: -STALL.z / Math.hypot(STALL.x, STALL.z) };
/** 색연필 통은 노점 차양 위에 걸렸다: 노점 앞에서 행동으로 기둥을 SHAKE.need번 흔들면 떨어진다 */
export const SHAKE = {
  item: 'pencils',
  /** 흔드는 자리(노점 앞면 가운데 앞) */
  x: STALL.x + STALL_DIR.x * 1.75,
  z: STALL.z + STALL_DIR.z * 1.75,
  reach: 1.2,
  need: 2,
  /** 차양 위(화면용 높이 y) */
  top: { x: STALL.x + STALL_DIR.x * 0.35, z: STALL.z + STALL_DIR.z * 0.35, y: 2.08 },
  /** 떨어지는 곳 */
  drop: { x: STALL.x + STALL_DIR.x * 2.3, z: STALL.z + STALL_DIR.z * 2.3 },
};
/** 축구공은 요정이 다가오면(FLEE_R) 데굴데굴 굴러 달아난다. ROLL.flees번 달아나면 지쳐 선다. 두 요정이 둘러싸면(다른 요정이 공 corner m 안) 안 달아난다 */
// 2026-12-04 사용자: 「축구공이 눈에 파묻혀서 굴러다니고 난리야. 그냥 굴러다니지말고 바로 집을 수 있게」 → 달아나지 않는다(flees 0)
// 2026-12-10 사용자: 손맛 개선 목록에서 「공 도망가기 켜기」 승인 → 한 번만 짧게 달아난다(공은 늘 눈 위에 바로 선다)
export const ROLL = { item: 'ball', fleeR: 1.7, corner: 2.6, dist: 3.4, sec: 0.85, flees: 1 };

/**
 * 썰매 부품(도토에게 가져다주면 마법으로 날아가 썰매 옆 눈밭에 나란히 놓인다, 2026-12-04 사용자 결정).
 * mount: 놓이는 자리(썰매 앞쪽(사진기 쪽) 옆 눈밭, 도토와 산타 사이 한 줄, y 높이는 화면용)
 */
export type PartKind = 'bolt' | 'lantern' | 'runner';
export interface PartDef { id: string; kind: PartKind; x: number; z: number; mount: { x: number; z: number; y: number } }
export const PARTS: readonly PartDef[] = [
  { id: 'bolt', kind: 'bolt', x: 11.2 * PLAZA_K, z: 3.6 * PLAZA_K, mount: { x: SLEIGH.x - 0.6, z: SLEIGH.z + 2.05, y: 0 } },
  { id: 'lantern', kind: 'lantern', x: -11.2 * PLAZA_K, z: -2.6 * PLAZA_K, mount: { x: SLEIGH.x, z: SLEIGH.z + 2.05, y: 0 } },
  { id: 'runner', kind: 'runner', x: -2.2 * PLAZA_K, z: 12.2 * PLAZA_K, mount: { x: SLEIGH.x + 0.6, z: SLEIGH.z + 2.05, y: 0 } },
];

/** 눈뭉치를 뭉치는 눈더미(썰매 앞 눈둑 + 트리 서남쪽 작은 더미). reach: 가장자리에서 */
export const SNOW_SOURCES: readonly { x: number; z: number; r: number }[] = [
  { x: SLEIGH.x + 3.1, z: SLEIGH.z + 0.1, r: 1.2 },
  { x: -7.2, z: 7.0, r: 0.8 },
];
export const SNOW_REACH = 0.9;
/** 눈뭉치: 꾹 누른 만큼(charge초에 가득) 멀리. 거리 min~range m, 빠르기 */
export const THROW = { min: 2.2, range: 9, speed: 11, charge: 1.1 };
/**
 * 마법 동작(눈더미 파기·차양 흔들기·눈뭉치 만들기)은 꾹 눌러야 한 번 된다(2026-12-04 사용자 결정: 「2초 정도 꾹」).
 * 2026-12-10 사용자: 손맛 개선 → 기다림이 길어 1.8초에서 0.6초로. 한 번 될 때마다 눈이 튀고 화면이 살짝 흔들린다.
 * 누르는 동안 손끝 빛이 모이고, sec초가 차면 동작 한 번. 계속 누르고 있으면 다시 모인다
 */
export const HOLD = { sec: 0.6 };
/** 맞힐 수 있는 것(원, 판정 벽보다 조금 크게: 벽에 먼저 닿지 않게). 트리는 화단 턱까지(가지가 화단 위로 뻗었다) */
export const THROW_TARGETS: readonly { id: 'snowman' | 'tree'; x: number; z: number; r: number }[] = [
  { id: 'snowman', x: SNOWMAN.x, z: SNOWMAN.z, r: 0.95 },
  { id: 'tree', x: TREE_BED.x, z: TREE_BED.z, r: TREE_BED.r + 0.2 },
];
/** 트리 종: 화단 곁에서 행동하면 종이 울린다(다시 울리기까지 BELL.cool초) */
export const BELL = { reach: TREE_BED.r + 0.9, cool: 0.8 };
/** 얼음판: 위에서는 미끄러진다(멈추기·돌기가 느리다) */
export const ICE = { x: 10.2, z: -1.2, r: 1.7 };
/** 도토에게 부품을 건넬 수 있는 거리 */
export const GIVE_R = 2.0;

/** 썰매를 받치는 산타(광장 산타 자리 그대로, 썰매 앞쪽 모서리를 본다) */
const SANTA_HOLD = { x: SLEIGH.x + 2.6, z: SLEIGH.z + 2.3, facing: Math.PI * 0.95 };
/** 썰매 날(남쪽 뒤쪽)을 살피는 도토 */
const DOTO_FIX = { x: SLEIGH.x - 1.4, z: SLEIGH.z + 1.85, facing: Math.PI };

export const CH0 = {
  // 2026-12-10 사용자: 0장에서도 마을 거리 넷을 열어 요정이 거리 끝 대문까지 둘러본다(data/village)
  bounds: VILLAGE_BOUNDS,
  walls: [
    ...VILLAGE_COLLIDERS,
    { kind: 'circle', x: DOTO_FIX.x, z: DOTO_FIX.z, r: 0.4 },
    // 스케치북이 묻힌 눈더미·트리 서남쪽 작은 눈더미
    { kind: 'circle', x: DIG.x, z: DIG.z, r: DIG.r },
    { kind: 'circle', x: -7.2, z: 7.0, r: 0.8 },
  ] as readonly Collider[],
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

