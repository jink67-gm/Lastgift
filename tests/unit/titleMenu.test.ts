import { describe, expect, it } from 'vitest';
import { titleMenu } from '../../src/core/titleMenu';

describe('시작 화면 메뉴', () => {
  it('저장이 없으면 「시작」만(별 없음)', () => {
    const m = titleMenu(null);
    expect(m.canContinue).toBe(false);
    expect(m.chapterId).toBe(0);
    expect(m.stars.every((s) => s === 'todo')).toBe(true);
  });
  it('0장 첫 자리 저장(아무것도 안 마침)은 「시작」과 같다', () => {
    expect(titleMenu({ chapterId: 0, completedChapters: [] }).canContinue).toBe(false);
  });
  it('3장까지 왔으면 「이어 하기」: 0~2장 별은 채우고 3장 별은 반짝인다', () => {
    const m = titleMenu({ chapterId: 3, completedChapters: [0, 1, 2] });
    expect(m.canContinue).toBe(true);
    expect(m.chapterId).toBe(3);
    expect(m.stars).toEqual(['done', 'done', 'done', 'now', 'todo', 'todo', 'todo']);
  });
});
