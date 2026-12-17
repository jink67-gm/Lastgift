// 프롤로그(명세서 §4 0장 첫 문단) 시간표와 단체사진 구도. three.js와 무관한 순수 값·계산(단위 시험 대상).
// 2026-11-27 사용자 결정으로 첫 연출을 바꿨다: 5장 단체사진을 먼저 보여 주고 사진 뒷면('한 시간 전, 마을 광장')으로
// 넘어가던 것을 빼고, 밤하늘을 나는 썰매 안에서 시작한다(인물 소개 + 사고 원인).
//   ① 썰매 비행: 루돌프 두 마리가 끄는 썰매가 높은 데서 밤하늘을 가로지른다 → 썰매 옆(산타는 좌석, 요정들은 선물을 안고 마을을 내려다보고,
//      도토는 맨 앞 길잡이) → 눈보라에 흔들리다 썰매 날 나사가 튀어 나감 → 기우뚱 떨어지며 하얀 눈보라 속으로
//   ② 땅: 아무도 없는 눈보라 광장 → 별빛(떨어지는 썰매) → 광장 눈더미에 처박힘 → 마법 빛 줄기가 끊어진 루돌프 둘이 달아남 → 선물·요정이 흩어짐
//      → 눈 구름이 가라앉는 동안 쓰러진 요정들에게 낮게 다가감 → 하나씩 일어나 두리번 → 산타 무사(손 흔들기)
//      → 도토가 눈을 털고 썰매 날을 살핌 → 산타가 썰매 한쪽을 받침 → 흩어진 선물의 그림 이름표 → 0장 플레이
// 대사·자막·글자 없음. 단체사진 구도(5장에서 찍는 사진)는 처음에 정해 저장한다.

/** 구간 [시작, 끝](초) */
export type Span = readonly [number, number];

export const PROLOGUE = {
  flight: {
    /** 높은 데서: 밤하늘을 가로지르는 썰매와 그 아래 불 켜진 마을 */
    wide: [0, 3.8] as Span,
    /** 썰매 옆에서: 산타는 좌석에, 요정들은 선물을 안고 마을을 내려다본다, 도토는 맨 앞 길잡이 */
    ride: [3.8, 7.0] as Span,
    /** 눈보라: 썰매가 흔들리고 */
    gust: [7.0, 9.6] as Span,
    /** 썰매 날 나사가 튀어 나간다 */
    bolt: 7.8,
    /** 기우뚱 → 머리를 숙이며 떨어진다 */
    dive: [9.6, 12.0] as Span,
    /** 눈보라 속으로 하얗게 → 땅의 광장 */
    white: [11.2, 12.6] as Span,
    end: 12.0,
  },
  crash: {
    /** 눈보라 밤하늘 */
    storm: [11.6, 33.0] as Span,
    /** 사진기를 고정한 채 아무도 없는 눈보라 광장(폭풍 전 고요) */
    quiet: [12.0, 14.0] as Span,
    /** 하늘을 가르는 별빛 */
    streak: [13.8, 16.4] as Span,
    /** 썰매가 화면 왼쪽에서 들어와 낮게 가로질러 오른쪽 밖으로(산타·요정·도토를 태운 채) */
    sleigh: [16.2, 18.4] as Span,
    /** 화면 밖에서 쿵: 흔들림 */
    impact: 18.4,
    /** 마법 빛 줄기가 끊어진 루돌프 두 마리가 화면 오른쪽에서 뛰어 들어와 왼쪽(광장 둘레)으로 달아난다 */
    rudolphs: [18.5, 21.0] as Span,
    /** 까맣게 */
    black: [20.6, 21.2] as Span,
    /** 까만 화면이 걷히면 요정들이 광장 눈밭에 누워 있다 */
    wake: [22.2, 23.4] as Span,
    /** 하나씩, 부딪힌 충격에 천천히 일어난다 */
    elfUp: [23.5, 28.8] as Span,
    /** 물러나며 광장을 훑고, 흩어진 선물의 그림 이름표가 하나씩 나타난다 */
    tags: [29.2, 31.6] as Span,
    /** 눈보라가 잦아든다 */
    calm: [19.5, 24.0] as Span,
  },
  /** 0장 플레이 화면으로 넘어가는 어둡게 하기 */
  fadeOut: [32.5, 33.0] as Span,
  end: 33.0,
} as const;

/** t가 구간 안에서 어디쯤인가(0~1로 자른다) */
export function seg(t: number, s: Span): number {
  if (s[1] <= s[0]) return t >= s[1] ? 1 : 0;
  return Math.min(1, Math.max(0, (t - s[0]) / (s[1] - s[0])));
}

/** 부드럽게 시작하고 멈추기 */
export function ease(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** 지금 장면 이름(화면 확인·시험용) */
export type PrologueBeat = 'flight' | 'storm' | 'crash' | 'aftermath' | 'done';
export function beatAt(t: number): PrologueBeat {
  if (t >= PROLOGUE.end) return 'done';
  if (t < PROLOGUE.flight.end) return 'flight';
  if (t < PROLOGUE.crash.sleigh[0]) return 'storm';
  if (t < PROLOGUE.crash.impact + 0.6) return 'crash';
  return 'aftermath';
}

// ── 단체사진 구도(5장에서 같은 컷을 다시 찍는다) ──────────────

export interface PhotoSetup {
  version: 1;
  /** 사진에 선 요정(참가자 자리 번호 = 모자) */
  elves: { slot: number; x: number; z: number; facing: number }[];
  santa: { x: number; z: number; facing: number };
  /** 사진기(원근) 위치·보는 점·세로 화각(도) */
  camera: { x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number };
}

/** 사진 찍는 자리: 썰매 앞(남쪽) 눈길. 산타가 가운데, 요정들은 산타 앞 양옆으로 번갈아 선다 */
/**
 * 단체사진 자리: 큰 트리 남남동(배경 왼쪽에 트리), 사진기는 남쪽 조금 서쪽(docs/PLAZA_PLAN.md).
 * 예전(트리 바로 남쪽 0, 4.6)에는 트리가 산타 머리 바로 위에 겹쳐 "트리를 쓴 산타"처럼 보였고, 화단 턱이 발 뒤에 받침대처럼 보였다.
 */
export const PHOTO_SPOT = { x: 2.2, z: 6.0 };

/**
 * 참가 요정 자리 번호(모자)로 단체사진 구도를 정한다. 같은 참가자면 언제나 같은 구도(5장 재현).
 * 사진기는 요정 눈높이쯤의 삼각대(요정들이 맞춘 예약 셔터)라 산타를 조금 올려다본다.
 */
export function photoLineup(slots: readonly number[]): PhotoSetup {
  const order = [...slots].sort((a, b) => a - b);
  // 사진기: 조금 뒤로 물러 낮게(요정 눈높이 삼각대) → 트리 꼭대기 별과 요정 발끝이 함께 들어온다
  const camera = { x: PHOTO_SPOT.x - 1.2, y: 1.2, z: PHOTO_SPOT.z + 9.0, tx: PHOTO_SPOT.x - 0.6, ty: 2.8, tz: PHOTO_SPOT.z, fov: 46 };
  // 모두 사진기를 본다
  const face = (x: number, z: number) => Math.atan2(camera.x - x, camera.z - z);
  const elves = order.map((slot, i) => {
    // 산타 왼쪽·오른쪽을 번갈아(1·2번째가 가장 가깝게)
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const x = PHOTO_SPOT.x + side * (1.0 + rank * 0.95);
    const z = PHOTO_SPOT.z + 1.7 + rank * 0.3;
    return { slot, x, z, facing: face(x, z) };
  });
  const santa = { x: PHOTO_SPOT.x, z: PHOTO_SPOT.z - 0.35 };
  return { version: 1, elves, santa: { ...santa, facing: face(santa.x, santa.z) }, camera };
}

/** 저장해 둔 값이 사진 구도인지(체크포인트 읽기 검사) */
export function isPhotoSetup(v: unknown): v is PhotoSetup {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
  const cam = p.camera as Record<string, unknown> | undefined;
  const santa = p.santa as Record<string, unknown> | undefined;
  return (
    p.version === 1 &&
    Array.isArray(p.elves) &&
    p.elves.length >= 1 &&
    p.elves.length <= 4 &&
    p.elves.every((e: Record<string, unknown>) => Number.isInteger(e.slot) && num(e.x) && num(e.z) && num(e.facing)) &&
    !!santa &&
    num(santa.x) &&
    num(santa.z) &&
    num(santa.facing) &&
    !!cam &&
    ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov'].every((k) => num(cam[k]))
  );
}
