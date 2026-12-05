// 루돌프(순록 두 마리, 사용자가 붙인 이름). Quaternius Stag(CC0) 모델, 코가 빨갛게 빛난다.
// 인트로: 마법 빛 줄기로 썰매에 이어져 날다가 불시착 때 줄기가 끊어져 광장 둘레로 달아난다.
// 0장: 달아난 두 마리 곁에서 꾹 누르면 달래지고, 계속 누르고 있는 동안 요정 뒤를 천천히 따라 걷는다(떼면 그 자리에 선다) → 썰매 앞까지.
// 5장: 쉬는 동안 광장 동쪽 눈밭에서 풀을 뜯는다 → 고삐를 매면 썰매 앞에 선다. 6장·끝 장면엔 매인 채.
import { SLEIGH } from './plaza';

export type RudolphId = 'a' | 'b';
export const RUDOLPH_IDS: readonly RudolphId[] = ['a', 'b'];

/** 썰매 앞코 너머(눈더미 동쪽) 고삐 자리. 뿔이 넓어 앞뒤로 엇갈려 선다. 동쪽을 본다 */
export const RUDOLPH_HITCH: Record<RudolphId, { x: number; z: number; facing: number }> = {
  a: { x: SLEIGH.x + 6.6, z: SLEIGH.z + 1.2, facing: Math.PI / 2 },
  b: { x: SLEIGH.x + 7.1, z: SLEIGH.z - 1.1, facing: Math.PI / 2 },
};

/** 0장: 불시착 때 달아나 멈춘 곳(2026-12-04 사용자 결정: 썰매에서 떨어진 트리 왼쪽 옆 · 트리 앞, 「처음에 루돌프는 서로 떨어져 있어야지」 → 둘 사이 약 16 m) */
export const RUDOLPH_LOST: Record<RudolphId, { x: number; z: number; facing: number }> = {
  a: { x: -10.0, z: -3.5, facing: -2.0 },
  b: { x: -5.5, z: 12.5, facing: -2.6 },
};

/** 5장: 쉬며 풀을 뜯는 곳(광장 동쪽 눈밭) */
export const RUDOLPH_GRAZE: Record<RudolphId, { x: number; z: number; facing: number }> = {
  a: { x: SLEIGH.x + 6.8, z: SLEIGH.z + 4.6, facing: -2.3 },
  b: { x: SLEIGH.x + 9.0, z: SLEIGH.z + 2.4, facing: -2.9 },
};

/** 판정 반지름 · 손 닿는 거리(몸 가운데에서) */
export const RUDOLPH_R = 1.0;
export const RUDOLPH_REACH = 1.9;
/**
 * 0장(2026-12-04 사용자 결정: E·손 단추를 계속 누르고 있어야 따라온다, 요정과 빠르기가 달라도 천천히 걷는다):
 * (2026-12-05 「끌려간다, 천천히 걸으면서 따라오게」 → 1.3에서 1.0 m/s, 걷기 동작 빠르기를 실제 걸음에 맞춤)
 * 달래기(꾹) 시간 · 따라오는 거리 · 걷는 빠르기 · 고삐 자리에 다 왔다고 보는 거리 · 이보다 멀어지면 놓친다 ·
 * 이끄는 요정의 걷는 빠르기(m/s, 루돌프와 나란히 천천히: 놓치는 것은 손을 떼거나 얼음판에 미끄러질 때)
 */
export const RUDOLPH_FOLLOW = { calm: 1.0, gap: 2.2, speed: 1.0, home: 3.0, lose: 6.0, lead: 1.0 };
