// 시작 화면: 링크를 열면 제목과 「시작」. 저장이 있으면 「이어 하기」·「처음부터」(한 번 더 확인), 「여러 기기로」는 방 만들기·참가.
// 자동 시험 주소(&test)는 시작 화면을 건너뛰므로 &title로 띄운다.
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1024, height: 640 } });
const URL = '/?play&test&title&noshadow&quality=low';
const KEY = 'lastgift.cp.v1.story';
const cp3 = { schemaVersion: 1, runId: 'r', roomId: 'story', chapterId: 3, savedRemainingMs: 300_000, completedChapters: [0, 1, 2], memories: [1, 2], timeAssistMs: 0, retryCount: 0, seed: 7 };
const hook = (page: Page, name: string) => page.waitForFunction((n) => !!(window as unknown as { __lastgift?: Record<string, unknown> }).__lastgift?.[n], name, { timeout: 30_000 });

test('시작 화면: 제목과 「시작」 → 누르면 화면이 걷히고 0장(프롤로그부터)이 열린다', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  await page.reload();
  await expect(page.locator('#title h1')).toHaveAttribute('aria-label', '자정의 마지막 선물');
  await expect(page.locator('#title [data-act=continue]')).toHaveCount(0);
  await expect(page.locator('#title [data-act=start]')).toBeFocused();
  await page.click('#title [data-act=start]');
  await expect(page.locator('#title')).toHaveCount(0, { timeout: 5_000 });
  await hook(page, 'sorting');
  expect(await page.locator('#game canvas').count()).toBe(1); // 시작 화면의 그리기 판은 치웠다
  expect(errors).toEqual([]);
});

test('시작 화면: 저장이 있으면 별 셋 + 「이어 하기」로 그 장, 「처음부터」는 확인 뒤 저장을 지우고 0장', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(URL);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, cp3] as const);
  await page.reload();
  await expect(page.locator('#title .stars .done')).toHaveCount(3);
  await expect(page.locator('#title .stars .now')).toHaveCount(1);
  // 처음부터 → 취소: 저장은 그대로
  await page.click('#title [data-act=restart]');
  await page.click('#title [data-act=no]');
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).not.toBeNull();
  // 이어 하기 → 3장
  await page.keyboard.press('Enter');
  await hook(page, 'ch3');
  // 다시 열어 처음부터 → 확인 → 저장이 지워지고 0장
  await page.goto(URL);
  await page.click('#title [data-act=restart]');
  await page.click('#title [data-act=yes]');
  await hook(page, 'sorting');
  expect(await page.evaluate(() => (window as unknown as { __lastgift: { run(): { chapterId: number; completedChapters: number[] } } }).__lastgift.run())).toMatchObject({ chapterId: 0, completedChapters: [] });
});

test('시작 화면: 「여러 기기로」 → 방 만들기는 ?host&new로, 코드 참가는 ?join=코드로 간다(시험 값 유지)', async ({ page }) => {
  await page.goto(URL);
  await page.click('#title [data-act=team]');
  await expect(page.locator('#title [data-act=host]')).toBeVisible();
  await page.route('**/?host&new*', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
  await page.click('#title [data-act=host]');
  await page.waitForURL(/\?host&new&test&noshadow&quality=low$/);
  await page.goto(URL);
  await page.click('#title [data-act=team]');
  await page.click('#title [data-act=back]');
  await page.click('#title [data-act=team]');
  await page.route('**/?join=*', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
  await page.fill('#title input[name=code]', 'abcd');
  await page.click('#title button[type=submit]');
  await page.waitForURL(/\?join=abcd&test&noshadow&quality=low$/);
});
