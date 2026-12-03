// 시작 화면에 무엇을 보일지(three.js·DOM 없음). 저장이 없으면 「시작」, 있으면 「이어 하기」 + 「처음부터」.
// 진행은 글 대신 별 일곱 개(0~6장)로: 마친 장은 채운 별, 지금 장은 반짝이는 별.
import type { Checkpoint } from './run';

export const TITLE_CHAPTERS = 7;

export interface TitleMenu {
  /** 저장이 있어 이어 할 수 있다 */
  canContinue: boolean;
  /** 이어 하면 열리는 장 */
  chapterId: number;
  /** 별 일곱 개: 'done' 마친 장 · 'now' 이어 할 장 · 'todo' 아직 */
  stars: ('done' | 'now' | 'todo')[];
}

export function titleMenu(cp: Pick<Checkpoint, 'chapterId' | 'completedChapters'> | null): TitleMenu {
  // 0장 첫 자리에서 아무것도 마치지 않은 저장은 「시작」과 같다
  const canContinue = !!cp && (cp.chapterId > 0 || cp.completedChapters.length > 0);
  const chapterId = canContinue ? cp!.chapterId : 0;
  const done = new Set<number>(canContinue ? cp!.completedChapters : []);
  const stars = Array.from({ length: TITLE_CHAPTERS }, (_, i) => (done.has(i) ? 'done' : canContinue && i === chapterId ? 'now' : 'todo') as TitleMenu['stars'][number]);
  return { canContinue, chapterId, stars };
}
