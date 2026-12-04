// 4장 05c: 담장길 → 정원문 → 할머니네 정원. 실제 키로 창고 문 둘이 밀기·공구함·눈더미 파기·연장선 맞대고 감기·
// 꽂기·검사기·전구 갈기, 스위치 둘(협동 4초·시간 초과), 1인 연습(제한 시간 12초 이상, 저장은 본편과 따로).
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 640, height: 360 } });

type Hook = {
  ch4(): {
    mode: string;
    items: { id: string; carriedBy: string | null }[];
    shed: { open: boolean };
    box: unknown;
    mounds: boolean[];
    cord: { joined: boolean; taped: boolean };
    fuse: boolean;
    plugged: boolean;
    found: boolean;
    bulb: boolean;
    switches: { A: boolean; B: boolean };
    window: number;
    complete: boolean;
  };
  ch4Events(): { type: string }[];
  run(): { phase: string; chapterId: number; memories: number[]; progress: Record<string, unknown>; roomId: string };
  ending(): number;
  endBeat(): string | null;
  seekEnding(t: number): void;
  seenByFamily(): boolean[];
  seenByCamera(): boolean[];
  intro(): { envelope: number | null; t: number; photos: boolean };
  skipIntro(): void;
  timer(): number | null;
  debugPlace(id: string, s: number, t: number, f?: number): void;
  debugStage(stage: 'open' | 'dug' | 'fixed' | 'plugged' | 'found' | 'ready'): void;
};
const H = <T>(page: Page, fn: (h: Hook) => T) => page.evaluate((f) => new Function('h', `return (${f})(h)`)((window as unknown as { __lastgift: Hook }).__lastgift), fn.toString()) as Promise<T>;
const FWD = Math.PI * 1.25; // 길 앞쪽(화면 위)
const place = (page: Page, id: string, s: number, t: number, f = FWD) =>
  page.evaluate(([id, s, t, f]) => (window as unknown as { __lastgift: Hook }).__lastgift.debugPlace(id, s, t, f), [id, s, t, f] as const);
async function open(page: Page, q = '') {
  await page.goto(`/?chapter=4&test&noshadow&noestablish${q}`);
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { ch4?: unknown } }).__lastgift?.ch4, null, { timeout: 30_000 });
  await page.waitForTimeout(400);
}

const held = async (page: Page, id: string) => (await H(page, (h) => h.ch4())).items.find((i) => i.carriedBy === id)?.id;
/** 키를 누른 채 조건이 될 때까지 */
async function holdUntil(page: Page, keys: string[], cond: string, timeout = 8000) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForFunction(new Function(`const s = window.__lastgift.ch4(); return ${cond};`) as () => boolean, null, { timeout });
  for (const k of keys) await page.keyboard.up(k);
  await page.waitForTimeout(150);
}

test('4장: 창고 문을 둘이 밀어 열고, 공구함을 내려놓아 테이프를 꺼내고, 눈더미를 파 끊긴 연장선을 둘이 맞대고 감는다', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await place(page, 'p0', 29.6, -9.4);
  await place(page, 'p1', 29.6, -8.4);
  await page.waitForTimeout(300);
  // 혼자 밀면 안 열린다
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(2200);
  expect((await H(page, (h) => h.ch4())).shed.open).toBe(false);
  // 둘이 함께
  await holdUntil(page, ['Enter'], 's.shed.open');
  await page.keyboard.up('KeyE');
  // 공구함을 들어 일할 곳에 내려놓는다 → 테이프
  await place(page, 'p0', 29.4, -8.9);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect(await held(page, 'p0')).toBe('toolbox');
  await place(page, 'p0', 28.0, -7.2);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect((await H(page, (h) => h.ch4())).box).not.toBeNull();
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect(await held(page, 'p0')).toBe('tape');
  // 가운데 눈더미를 2P가 꾹 눌러 판다
  await place(page, 'p1', 29.0, -5.7);
  await page.waitForTimeout(250);
  await holdUntil(page, ['Enter'], 's.mounds[1]');
  // 양 끝을 둘이 하나씩(1P는 테이프를 잠시 내려놓는다)
  await place(page, 'p0', 28.0, -6.2);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  await place(page, 'p0', 28.0, -5.2);
  await place(page, 'p1', 30.0, -5.3);
  await page.waitForTimeout(250);
  await holdUntil(page, ['KeyE', 'Enter'], 's.cord.joined');
  // 테이프를 다시 들고 감는다
  await place(page, 'p0', 28.0, -5.9);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect(await held(page, 'p0')).toBe('tape');
  await place(page, 'p0', 29.0, -5.6);
  await page.waitForTimeout(250);
  await holdUntil(page, ['KeyE'], 's.cord.taped');
  expect((await H(page, (h) => h.run())).progress).toMatchObject({ fixed: 5, powered: false });
  expect(errors).toEqual([]);
});

test('4장: 꽂고 → 검사기로 나간 전구를 찾고 → 새 전구로 갈면 스위치에 전기가 온다', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await H(page, (h) => h.debugStage('fixed'));
  await place(page, 'p0', 33.3, -4.6);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect((await H(page, (h) => h.ch4())).plugged).toBe(true);
  // 공구함(28.2, -6.4)에서 검사기
  await place(page, 'p0', 28.2, -5.7);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect(await held(page, 'p0')).toBe('tester');
  await place(page, 'p0', 24.2, -3.2);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect((await H(page, (h) => h.ch4())).found).toBe(true);
  // 검사기를 도로 넣고 새 전구
  await place(page, 'p0', 28.2, -5.7);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  expect(await held(page, 'p0')).toBe('bulb');
  await place(page, 'p0', 22.75, 1.05);
  await page.waitForTimeout(250);
  await holdUntil(page, ['KeyE'], 's.bulb');
  expect((await H(page, (h) => h.run())).progress).toMatchObject({ fixed: 10, powered: true });
});

test('4장 스위치(협동): 첫 스위치에 시간 막대, 4초가 지나면 스위치만 풀린다 → 다시 둘을 시간 안에 누르면 트리 점등·기억 4', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await H(page, (h) => h.debugStage('ready'));
  await place(page, 'p0', 24.0, -8.2);
  await place(page, 'p1', 24.0, 8.2);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  expect(await H(page, (h) => h.timer())).toBeGreaterThan(0.5);
  await expect(page.locator('#switch-timer')).toBeVisible();
  // 시간 초과: 스위치 쌍만 풀린다
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ch4Events().some((e) => e.type === 'timeout'), null, { timeout: 8_000 });
  let s = await H(page, (h) => h.ch4());
  expect(s.switches).toEqual({ A: false, B: false });
  expect(s.bulb).toBe(true);
  expect((await H(page, (h) => h.run())).progress).toEqual({ fixed: 10, powered: true });
  // 다시: 둘이 하나씩
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ending() > 1, null, { timeout: 10_000 });
  s = await H(page, (h) => h.ch4());
  expect(s.complete).toBe(true);
  expect(await H(page, (h) => h.run())).toMatchObject({ phase: 'cutscene', chapterId: 5, memories: [1, 2, 3, 4] });
});

test('4장 1인 연습: 정원에서 바로, 제한 시간 12초 이상, 혼자 두 스위치를 눌러 점등. 저장은 본편과 따로', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '&solo');
  let s = await H(page, (h) => h.ch4());
  expect(s.mode).toBe('solo');
  expect(s.window).toBeGreaterThanOrEqual(12);
  expect(s.shed.open).toBe(false);
  expect((await H(page, (h) => h.run())).roomId).toBe('practice-ch4');
  await H(page, (h) => h.debugStage('ready'));
  await place(page, 'p0', 24.0, -8.2);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  // 혼자 B로 가서 누른다(시험은 자리만 옮긴다: 실제 걸어가는 왕복은 단위 시험)
  await page.waitForTimeout(5000);
  await place(page, 'p0', 24.0, 8.2);
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ch4().complete, null, { timeout: 5_000 });
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('cp')));
  expect(keys.some((k) => k.includes('practice-ch4'))).toBe(true);
  expect(keys.some((k) => k.includes('dev-ch4'))).toBe(false);
  s = await H(page, (h) => h.ch4());
  expect(s.complete).toBe(true);
});

test('4장 시작: 봉투를 펼치면(E) 사진 두 장 → 한 번 더 누르면 내리고 할머니 장면 → 놀이. 그동안 시계는 멈춰 있다', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '&intro');
  await expect(page.locator('#envelope')).toBeVisible();
  expect((await H(page, (h) => h.intro())).envelope).toBe(0);
  expect((await H(page, (h) => h.run())).phase).toBe('lobby');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.intro().envelope === 2, null, { timeout: 10_000 });
  expect((await H(page, (h) => h.intro())).photos).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.intro().t > 1, null, { timeout: 15_000 });
  await expect(page.locator('#envelope')).toHaveCount(0);
  expect((await H(page, (h) => h.run())).phase).toBe('lobby');
  // 건너뛰기 → 바로 놀이
  await page.locator('#env-skip').click();
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.run().phase === 'play', null, { timeout: 5_000 });
  await expect(page.locator('#env-skip')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('4장 끝: 지우·유나·민재와 할머니가 트리 앞에 나란히 → 찰칵 → 올해 사진에 작년 사진이 포개진다(오류 없이)', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await H(page, (h) => h.debugStage('ready'));
  // 검사가 제대로 보는지: 사진기 바로 앞 요정은 찍힌다
  await place(page, 'p0', 18.5, 1.9);
  await page.waitForTimeout(300);
  expect((await H(page, (h) => h.seenByCamera()))[0]).toBe(true);
  await place(page, 'p0', 24.0, -8.2);
  await place(page, 'p1', 24.0, 8.2);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ending() > 0.3, null, { timeout: 10_000 });
  const beats: string[] = [];
  const seen: string[] = [];
  for (const t of [2, 3.6, 4.6, 6, 7, 8.8, 10, 11, 12.4, 13.05, 13.5, 16]) {
    // 장면 단계는 옮긴 바로 그 시각으로 읽는다(느린 그림 틀에서 짧은 단계를 지나쳐 버리지 않게)
    beats.push((await page.evaluate((t) => {
      const h = (window as unknown as { __lastgift: Hook }).__lastgift;
      h.seekEnding(t);
      return h.endBeat();
    }, t))!);
    await page.waitForTimeout(200);
    // 들키지 않기: 아이들·할머니가 들어온 뒤로는 누구 눈에도, 할머니 사진기에도 요정이 보이지 않는다
    const r = await H(page, (h) => ({ f: h.seenByFamily(), c: h.seenByCamera() }));
    if (r.f.some(Boolean)) seen.push(`${t}: 사람 ${JSON.stringify(r.f)}`);
    if (t >= 3.6 && r.c.some(Boolean)) seen.push(`${t}: 사진기 ${JSON.stringify(r.c)}`);
  }
  expect([...new Set(beats)]).toEqual(['lights', 'kids', 'grandma', 'timer', 'pose', 'photo', 'overlay']);
  expect(seen).toEqual([]);
  await expect(page.locator('#photo-stack')).toHaveCount(1);
  expect(errors).toEqual([]);
});
