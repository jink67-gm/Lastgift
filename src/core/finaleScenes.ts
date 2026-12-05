// 5장 연출 시간표(명세서 §4 5장, 2026-12-04 다시 짬). 대사·글 없이 행동과 소품으로만. three.js 없음.
//
// ① 돌아오기(5장 시작): 마지막 배달을 마치고 골목에서 광장으로 돌아오니 산타가 썰매 옆에서 빈 자루를 혼자 들어 올리려다
//    못 들고 내려놓는다 → 허리를 펴며 썰매를 둘러본다(방울은 떨어져 있고 날에는 눈이 얼어붙었다) → 요정들을 보고 손을 흔든다.
// ② 산타 선물(빈 양말을 본 뒤 산타가 썰매 뒤로 간 사이 요정들이 가방 속 조각으로 만든 상자, 2026-12-05): 다 만든 선물을 본다 → 틈에서 빛 →
//    스케치북 한 권이 빛으로 그려지고 책장이 팔랑 → 작은 재봉틀, 축구공, 꼭대기에 별을 단 트리 모양의 빛이 차례로 →
//    네 빛이 손 위에서 둥글게 포개짐 → 손바닥에 작은 스노글로브(유리 안 눈발 사이로 유나가 스케치북을 펴는 모습) →
//    친구가 빨간 양말을 살짝 들어 보이고, 연 요정은 스노글로브를 등 뒤로 숨긴다(→ 단체사진 놀이).
// ③ 찰칵(단체사진 놀이 끝): 사진 카드가 화면에 → 산타가 요정마다 한 장씩 나눠 준다 → 썰매로 돌아간다(→ 6장: 건네기는 직접).
// 선물 모양의 빛은 여기서 처음 보인다(명세서 §2). 뼈다귀는 보이지 않는다(6장 끝).
import type { Span } from './prologue';

export const CH5_ARRIVE = {
  /** 산타가 빈 자루를 들어 올리려다 → 못 들고 내려놓는다 */
  tug: [0, 2.6] as Span,
  drop: 2.6,
  /** 허리를 펴고 썰매를 둘러본다 */
  look: [3.0, 5.4] as Span,
  /** 요정들이 골목에서 돌아온다 */
  arrive: [2.2, 6.4] as Span,
  /** 요정들을 보고 손을 흔든다 */
  wave: [5.6, 7.4] as Span,
  end: 8.0,
} as const;

export const CH5_SNAP = {
  /** 사진 카드(지금 화면) */
  card: [0.2, 3.2] as Span,
  /** 산타가 한 장씩 나눠 준다 */
  handout: [0.6, 4.4] as Span,
  /** 썰매로 돌아간다 */
  toSleigh: [4.4, 6.4] as Span,
  end: 6.6,
} as const;

/** 단체사진 예약 불빛이 켜져 있는가: 남은 시간이 줄수록 빨리 깜박인다 */
export function timerBlinkOn(left: number): boolean {
  const rate = left > 3 ? 1.2 : left > 1.5 ? 2.4 : 5;
  return (left * rate) % 1 < 0.35;
}

/**
 * 빈 양말(둘이 다 들여다본 순간, 2026-12-05 사용자: 「산타의 양말이 비어있는 연출이 부실해」):
 * 사진기가 양말 앞으로 다가간다 → 한 요정이 두 손으로 들어 올린다(수놓은 산타 얼굴) → 입구를 벌려 들여다보면 텅 빈 어둠 →
 * 거꾸로 들고 흔들어도 보푸라기 몇 올만 내려앉는다 → 친구가 다가와 둘이 눈을 마주친다 → 둘이 썰매 너머 산타를 본다
 * (등을 돌리고 허리를 두드리며 날을 살핀다) → 양말을 제자리에 살며시 내려놓는다.
 */
export const CH5_STOCKING = {
  close: [0, 1.2] as Span,
  lift: [1.0, 2.0] as Span,
  peek: [2.0, 3.5] as Span,
  shake: [3.5, 5.3] as Span,
  eyes: [5.3, 6.7] as Span,
  santa: [6.7, 8.3] as Span,
  back: [8.3, 9.4] as Span,
  end: 9.6,
} as const;

export type StockingBeat = 'close' | 'lift' | 'peek' | 'shake' | 'eyes' | 'santa' | 'back' | 'done';
export function stockingBeat(t: number): StockingBeat {
  const S = CH5_STOCKING;
  if (t >= S.end) return 'done';
  if (t < S.lift[0]) return 'close';
  if (t < S.peek[0]) return 'lift';
  if (t < S.shake[0]) return 'peek';
  if (t < S.eyes[0]) return 'shake';
  if (t < S.santa[0]) return 'eyes';
  if (t < S.back[0]) return 'santa';
  return 'back';
}

export const CH5_LIGHTS = {
  /** 다 만든 선물을 본다(반듯한 나비면 고개를 끄덕, 망쳤으면 둘이 마주 보고 어깨를 늘어뜨린다) */
  look: [0, 2.2] as Span,
  /** 포장 틈에서 금빛이 새고, 뚜껑이 들리며 리본이 풀린다 */
  glow: [2.2, 3.0] as Span,
  /** 선물 모양의 빛이 차례로 그려지며 떠오른다(스케치북은 책장이 팔랑) */
  sketchbook: [3.0, 5.6] as Span,
  sewing: [5.1, 7.3] as Span,
  ball: [6.8, 9.0] as Span,
  tree: [8.5, 10.8] as Span,
  /** 네 빛이 손 위에서 둥글게 돌며 포개진다(상자는 빛 속으로 사라진다) */
  merge: [11.2, 13.6] as Span,
  /** 빛이 잦아들고 손바닥에 스노글로브 */
  globe: [13.4, 14.4] as Span,
  /** 유리 안 눈발 사이로 유나가 스케치북을 편다 */
  glimpse: [14.6, 17.0] as Span,
  /** 친구는 빨간 양말을 살짝 들어 보이고, 든 요정은 스노글로브를 받쳐 든다 */
  stocking: [17.0, 18.6] as Span,
  /** 든 요정이 스노글로브를 등 뒤로 숨기고 둘이 고개를 끄덕인다 */
  hide: [18.6, 20.0] as Span,
  end: 20.4,
} as const;


export type LightsBeat = 'look' | 'glow' | 'gifts' | 'merge' | 'globe' | 'glimpse' | 'stocking' | 'hide' | 'done';
export function lightsBeat(t: number): LightsBeat {
  const L = CH5_LIGHTS;
  if (t >= L.end) return 'done';
  if (t < L.glow[0]) return 'look';
  if (t < L.sketchbook[0]) return 'glow';
  if (t < L.merge[0]) return 'gifts';
  if (t < L.globe[0]) return 'merge';
  if (t < L.glimpse[0]) return 'globe';
  if (t < L.stocking[0]) return 'glimpse';
  if (t < L.hide[0]) return 'stocking';
  return 'hide';
}

// ③ 6장 끝(명세서 §4 6장): 요정들이 스노글로브를 산타 손에 직접 건넨다 → 산타가 유리 안을 들여다보면 기억이 차례로 비친다
//    (유나의 고래 꼬리 → 수선집 창가의 빨간 코트 → 콩이와 민재 → 트리 앞에 다 같이 선 할머니와 아이들 → 콩이가 요정 장갑에 볼을 비비고 돌아와
//    민재 무릎에 턱을 괴면 눈이 잦아든다) → 산타가 스노글로브를 썰매 앞자리에 내려놓고 손을 떼는 순간 받침 위 하얀 뼈다귀가
//    처음 보인다 → 요정 하나가 제 장갑의 볼 닿았던 자리를 엄지로 쓸며 웃는다. 다시 보기·건너뛰기는 결과를 바꾸지 않는다.
export const CH6_END = {
  give: [0, 1.6] as Span,
  look: [1.6, 3.4] as Span,
  /** 유리 안 기억 다섯(파일 이름은 docs/VIDEO_PROMPTS.md와 같다) */
  memories: [
    { id: 'yuna', file: 'ch6-memory-1-yuna.mp4', span: [3.4, 8.6] as Span },
    { id: 'tailor', file: 'ch6-memory-2-tailor.mp4', span: [8.6, 13.8] as Span },
    { id: 'kongi', file: 'ch6-memory-3-kongi.mp4', span: [13.8, 19.0] as Span },
    { id: 'tree', file: 'ch6-memory-4-tree.mp4', span: [19.0, 24.2] as Span },
    { id: 'glove', file: 'ch6-memory-5-glove.mp4', span: [24.2, 30.4] as Span },
  ],
  /** 눈이 잦아들고 다시 산타 */
  settle: [30.4, 31.6] as Span,
  /** 썰매 앞자리에 내려놓는다 → 손을 떼는 순간 뼈다귀 */
  place: [31.6, 34.0] as Span,
  boneReveal: 33.6,
  bone: [34.0, 36.6] as Span,
  /** 요정이 장갑의 볼 닿았던 자리를 엄지로 쓸며 웃는다 */
  thumb: [36.6, 40.0] as Span,
  end: 41.0,
} as const;

export type EndingBeat = 'give' | 'look' | `memory:${string}` | 'settle' | 'place' | 'bone' | 'thumb' | 'done';
export function endingBeat(t: number): EndingBeat {
  const E = CH6_END;
  if (t >= E.end) return 'done';
  if (t < E.look[0]) return 'give';
  if (t < E.memories[0]!.span[0]) return 'look';
  for (const m of E.memories) if (t < m.span[1]) return `memory:${m.id}`;
  if (t < E.place[0]) return 'settle';
  if (t < E.bone[0]) return 'place';
  if (t < E.thumb[0]) return 'bone';
  return 'thumb';
}
