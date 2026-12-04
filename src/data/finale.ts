// 5장 · 빈 양말 하나 / 6장 · 마지막 배달 — 공간(명세서 §4 5·6장, §5 5·6장). 처음의 광장(0장과 같은 곳).
// 썰매는 도토가 고쳐 바로 서 있다(앞코 = 동쪽, 카메라 쪽 옆면 = 남쪽 z ≈ -5.2). 산타는 썰매 앞 오른쪽에 서 있다.
// 5장 출발 준비(2026-12-04 다시 짬): 남쪽 옆면을 따라 서쪽부터 빈 자루(그 뒤에 빨간 양말이 가려 있다) · 썰매 날 눈덩이 A ·
// 방울 고리, 썰매 꼬리(서쪽) 끝에 눈덩이 B. 방울 꾸러미는 트리 화단 동쪽 눈 위에 떨어져 있다. 순록은 동쪽 눈밭에서 고삐를 기다린다.
// 단체사진 자리는 프롤로그와 같다(core/prologue PHOTO_SPOT, 사진기 삼각대는 그 남쪽).
import type { Collider } from '../core/collision';
import { PLAZA_BOUNDS, PLAZA_COLLIDERS, SLEIGH } from './plaza';

/** 썰매 앞면(남쪽) z */
const SLEIGH_FRONT = SLEIGH.z + 1.4;

/** 산타 얼굴이 수놓인 빨간 양말: 썰매 옆면 서쪽에 기대어 있다(빈 자루를 실어야 보인다) */
export const STOCKING = { x: SLEIGH.x - 2.3, z: SLEIGH_FRONT + 0.35, r: 0.3 };
/** 빈 자루(산타가 혼자 실으려다 못 했다): 양말 앞을 가린다. 함께 꾹 누르면 썰매 뒤칸으로 */
export const SACK = { x: STOCKING.x + 0.3, z: STOCKING.z + 0.75, r: 0.6 };
/** 방울 꾸러미가 떨어져 있는 곳(트리 화단 동쪽 눈 위) */
export const BELLS_AT = { x: 4.6, z: -0.4 };
/** 방울을 거는 고리(썰매 옆면 가운데, 금색 고리) */
export const HOOK = { x: SLEIGH.x + 0.5, z: SLEIGH_FRONT + 0.15 };
/** 썰매 날에 얼어붙은 눈덩이: A = 옆면(양말과 고리 사이), B = 꼬리 끝(서쪽) */
export const RUNNER_SNOW = [
  { id: 'A', x: SLEIGH.x - 0.9, z: SLEIGH_FRONT + 0.1 },
  { id: 'B', x: SLEIGH.x - 3.05, z: SLEIGH.z + 0.5 },
] as const;
export type RunnerId = (typeof RUNNER_SNOW)[number]['id'];
/** 순록(Quaternius Stag, CC0): 돌아와 보면 광장 동쪽 눈밭에서 풀을 뜯고 있다. 고삐를 매면(꾹) 썰매 앞코 너머로 걸어가 선다(동쪽을 본다) */
export const REINDEER_LOOSE = { x: SLEIGH.x + 6.6, z: SLEIGH.z + 4.0, facing: -2.3 };
export const REINDEER_HITCH = { x: SLEIGH.x + 5.5, z: SLEIGH.z + 0.1, facing: Math.PI / 2 };
/** 순록 판정 반지름 · 고삐 손 닿는 거리(몸 가운데에서) */
export const REINDEER_R = 0.8;
/** 꾹 누르는 시간: 방울 걸기·눈 털기·고삐 매기(혼자) / 자루 싣기(함께) */
export const PREP_HOLD = { hang: 1.0, brush: 1.2, rein: 1.4, lift: 1.6 };
/** 요정들의 배달 가방(양말과 산타 사이 앞쪽 눈 위). 서쪽에 두면 가운데 트리 화단에 붙어 연출 사진기가 트리 가지 속에 들어간다 */
export const BAG = { x: SLEIGH.x + 0.4, z: SLEIGH_FRONT + 2.4, r: 0.35 };
/** 산타(출발 준비 동안·6장: 썰매 앞 오른쪽에 선다) */
export const SANTA_SPOT = { x: SLEIGH.x + 2.2, z: SLEIGH_FRONT + 1.0, facing: -0.55 };
/** 빈 양말을 본 뒤 산타는 썰매 앞코 너머(북동쪽 눈더미 뒤)로 가서 등을 돌리고 날을 살핀다: 가방 쪽은 보지 못한다 */
export const SANTA_AWAY = { x: SLEIGH.x + 4.6, z: SLEIGH.z - 1.7, facing: (3 * Math.PI) / 4 };
/** 단체사진: 삼각대 단추 손 닿는 거리, 자리 반지름, 예약 시간(초) */
export const PHOTO_PLAY = { reach: 1.3, spotR: 0.75, timer: 7 };
/** 스노글로브가 남는 안전 지점(들고 있던 요정이 나가면) */
export const GLOBE_SAFE = { x: BAG.x + 0.6, z: BAG.z + 0.5 };

/** 들여다보기·가방 열기·건네기 손 닿는 거리 */
export const FINALE_REACH = { stocking: 1.2, bag: 1.2, santa: 1.8, globe: 1.1, bells: 1.0, hook: 1.1, runner: 1.0, sack: 1.0, reindeer: 1.6 };

/** 늘 있는 것(산타는 서 있는 자리에 따라 core/finale이 더한다) */
export const FINALE_COLLIDERS: readonly Collider[] = [...PLAZA_COLLIDERS, { kind: 'circle', x: STOCKING.x, z: STOCKING.z, r: STOCKING.r }];
/** 아직 싣지 않은 빈 자루 */
export const SACK_COLLIDER: Collider = { kind: 'circle', x: SACK.x, z: SACK.z, r: SACK.r * 0.8 };
export const FINALE_BOUNDS = PLAZA_BOUNDS;
