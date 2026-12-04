// 루돌프(순록 두 마리, 사용자가 붙인 이름). Quaternius Stag(CC0) 모델, 코가 빨갛게 빛난다.
// 인트로: 마법 빛 줄기로 썰매에 이어져 날다가 불시착 때 줄기가 끊어져 광장 둘레로 달아난다.
// 0장: 달아난 두 마리를 찾아 달래고(꾹) 썰매 앞까지 데려온다(요정 뒤를 따라 걷는다).
// 5장: 쉬는 동안 광장 동쪽 눈밭에서 풀을 뜯는다 → 고삐를 매면 썰매 앞에 선다. 6장·끝 장면엔 매인 채.
import { SLEIGH } from './plaza';

export type RudolphId = 'a' | 'b';
export const RUDOLPH_IDS: readonly RudolphId[] = ['a', 'b'];

/** 썰매 앞코 너머(눈더미 동쪽) 고삐 자리. 뿔이 넓어 앞뒤로 엇갈려 선다. 동쪽을 본다 */
export const RUDOLPH_HITCH: Record<RudolphId, { x: number; z: number; facing: number }> = {
  a: { x: SLEIGH.x + 5.8, z: SLEIGH.z + 0.9, facing: Math.PI / 2 },
  b: { x: SLEIGH.x + 6.2, z: SLEIGH.z - 0.8, facing: Math.PI / 2 },
};

/** 0장: 불시착 때 달아나 숨은 곳(a = 서쪽 눈사람 너머, b = 북쪽 공방 옆) */
export const RUDOLPH_LOST: Record<RudolphId, { x: number; z: number; facing: number }> = {
  a: { x: -12.4, z: -5.6, facing: -2.2 },
  b: { x: -1.2, z: -12.6, facing: 2.6 },
};

/** 5장: 쉬며 풀을 뜯는 곳(광장 동쪽 눈밭) */
export const RUDOLPH_GRAZE: Record<RudolphId, { x: number; z: number; facing: number }> = {
  a: { x: SLEIGH.x + 6.6, z: SLEIGH.z + 4.0, facing: -2.3 },
  b: { x: SLEIGH.x + 8.2, z: SLEIGH.z + 2.3, facing: -2.9 },
};

/** 판정 반지름 · 손 닿는 거리(몸 가운데에서) */
export const RUDOLPH_R = 0.8;
export const RUDOLPH_REACH = 1.6;
/** 0장: 달래기(꾹) 시간 · 따라오는 거리 · 빠르기 · 고삐 자리에 다 왔다고 보는 거리 */
export const RUDOLPH_FOLLOW = { calm: 1.8, gap: 1.7, speed: 3.4, home: 2.6 };
