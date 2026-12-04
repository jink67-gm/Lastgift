// 3장(2026-12-02 다시 설계): 넓은 눈밭 골목. 실제 키로 공 들기·가장 가까운 친구에게 던지기(늘 받는다), 콩이가 리본을 물면 처음부터, 공을 든 채 대문 안쪽 자리에 들어가면 기억 3.
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 640, height: 360 } });

type Hook = {
  ch3(): {
    players: { id: string; x: number; z: number }[];
    ball: { x: number; z: number; carriedBy: string | null; flight: unknown };
    kongi: { mode: string; biting: string | null };
    complete: boolean;
    passes: number;
  };
  ch3Events(): { type: string; playerId?: string }[];
  run(): { phase: string; chapterId: number; memories: number[]; cutscene: string | null };
  ending(): number;
  adoption(): { t: number; beat: string | null };
  seekEnding(t: number): void;
  seenByFamily(): boolean[];
  restarts(): number;
  lane(x: number, z: number): { s: number; t: number };
  debugPlace(id: string, s: number, t: number, f: number): void;
  debugKongi(s: number, t: number, mode: string): void;
};
const H = <T>(page: Page, fn: (h: Hook) => T) => page.evaluate((f) => new Function('h', `return (${f})(h)`)((window as unknown as { __lastgift: Hook }).__lastgift), fn.toString()) as Promise<T>;
const place = (page: Page, id: string, s: number, t: number, f = Math.PI * 1.25) =>
  page.evaluate(([id, s, t, f]) => (window as unknown as { __lastgift: Hook }).__lastgift.debugPlace(id, s, t, f), [id, s, t, f] as const);
const dog = (page: Page, s: number, t: number, mode: string) =>
  page.evaluate(([s, t, mode]) => (window as unknown as { __lastgift: Hook }).__lastgift.debugKongi(s, t, mode), [s, t, mode] as const);
async function hold(page: Page, keys: string[], ms: number) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
}
async function open(page: Page) {
  await page.goto('/?chapter=3&test&noshadow&noestablish');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { ch3?: unknown } }).__lastgift?.ch3, null, { timeout: 30_000 });
  await page.waitForTimeout(400);
}

test('3장: 공을 들고 E로 가장 가까운 친구에게 던지면 친구가 받는다(울타리 너머로도)', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await dog(page, 60, 0, 'sleep'); // 콩이는 멀리
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  expect((await H(page, (h) => h.ch3())).ball.carriedBy).toBe('p0');
  // 낮은 울타리(s 7.5) 이쪽 1P → 너머 2P에게 던진다
  await place(page, 'p0', 6.2, -2);
  await place(page, 'p1', 10.5, -2, Math.PI * 0.25);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ch3().ball.carriedBy === 'p1', null, { timeout: 5_000 });
  expect((await H(page, (h) => h.ch3())).passes).toBe(1);
  const ev = (await H(page, (h) => h.ch3Events())).map((e) => e.type);
  expect(ev).toEqual(expect.arrayContaining(['pick', 'throw', 'catch']));
  expect(errors).toEqual([]);
});

test('3장 콩이: 공이 가까이 오면 깨어 쫓아와 리본을 물면(그동안 못 움직인다) 모두 처음 자리에서 다시 시작한다', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  await place(page, 'p0', 12, 0);
  await dog(page, 11.8, 4.2, 'sleep');
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ch3().kongi.mode === 'tug', null, { timeout: 8_000 });
  const a = (await H(page, (h) => h.ch3())).players[0]!;
  await hold(page, ['KeyS'], 400);
  const b = (await H(page, (h) => h.ch3())).players[0]!;
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.restarts() === 1, null, { timeout: 5_000 });
  const s = await H(page, (h) => h.ch3());
  expect(s.ball.carriedBy).toBeNull();
  expect(s.kongi.mode).toBe('sleep');
  const ev = (await H(page, (h) => h.ch3Events())).map((e) => e.type);
  expect(ev).toEqual(expect.arrayContaining(['wake', 'bite', 'restart']));
});

test('3장 완료: 공을 든 채 민재네 대문 안쪽 자리에 들어가면 기억 3, 콩이는 공 둘레를 돈다', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await dog(page, 60, 0, 'sleep');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  await place(page, 'p0', 45.8, 2.0);
  await hold(page, ['KeyW'], 700);
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ending() > 1, null, { timeout: 10_000 });
  expect(await H(page, (h) => h.run())).toMatchObject({ phase: 'cutscene', chapterId: 4, memories: [1, 2, 3], cutscene: 'chapter3End' });
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ch3().kongi.mode === 'circle', null, { timeout: 10_000 });
  expect((await H(page, (h) => h.ch3Events())).filter((e) => e.type === 'complete').length).toBe(1);
});

test('3장 끝 장면: 민재가 나와 콩이를 맞고, 장갑에 볼을 비빈 뒤 안긴다(끝까지 오류 없이, 요정은 식구들에게 들키지 않는다)', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await dog(page, 60, 0, 'sleep');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  await place(page, 'p0', 45.8, 2.0);
  await hold(page, ['KeyW'], 700);
  await page.waitForFunction(() => (window as unknown as { __lastgift: Hook }).__lastgift.ending() > 0.5, null, { timeout: 10_000 });
  const beats: string[] = [];
  const seen: string[] = [];
  for (const t of [1, 4.5, 7, 10, 14, 15.5, 16, 20, 24, 28, 30, 33, 35]) {
    await page.evaluate((t) => (window as unknown as { __lastgift: Hook }).__lastgift.seekEnding(t), t);
    await page.waitForTimeout(150);
    const b = (await H(page, (h) => h.adoption())).beat!;
    if (beats.at(-1) !== b) beats.push(b);
    // 민재네 식구 눈에 요정이 보이면 안 된다(요정들은 반쯤 닫은 대문 문짝 뒤에 숨는다)
    if (t >= 3.6 && (await H(page, (h) => h.seenByFamily())).some(Boolean)) seen.push(String(t));
  }
  expect(seen).toEqual([]);
  expect(beats).toEqual(['settle', 'minjae', 'greet', 'ball', 'family', 'blanket', 'ballIn', 'glove', 'hug']);
  await expect(page.locator('body')).toHaveClass(/cutscene/);
  expect(errors).toEqual([]);
});

test('3장 시작 영상(그림 애니메이션): 그동안 놀이는 멈춰 있고, 건너뛰면 바로 플레이', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?chapter=3&test&intro&quality=low&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { ch3?: unknown } }).__lastgift?.ch3, null, { timeout: 30_000 });
  await expect(page.locator('#storybook[data-kind="video"]')).toBeVisible();
  const story = () => page.evaluate(() => (window as unknown as { __lastgift: { story(): number | null } }).__lastgift.story());
  await expect.poll(story, { timeout: 15_000 }).toBeGreaterThan(0.5);
  const phase = () => page.evaluate(() => (window as unknown as { __lastgift: { run(): { phase: string } } }).__lastgift.run().phase);
  expect(await phase()).toBe('lobby');
  await page.locator('#storybook button').click();
  await expect.poll(story).toBeNull();
  await expect(page.locator('#storybook')).toHaveCount(0);
  expect(await phase()).toBe('play');
  expect(errors).toEqual([]);
});
