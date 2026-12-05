// 5·6장: 돌아오기(건너뛰기) → 출발 준비(방울·눈 털기·자루) → 빈 양말 둘 다 들여다보기 → 가방 열기 → 네 빛·스노글로브 → 단체사진 놀이 → 6장: 든 요정만 산타 앞에서 E로 건넨다.
import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 640, height: 360 } });

type Hook = {
  ending(): { t: number; beat: string | null; bone: boolean; memory: { id: string | null; source: string | null } | null };
  finale(): {
    chapter: number; peeked: string[]; craft: { scraps: Record<string, string>; wrapped: boolean; bow: string | null }; opened: boolean; globe: { holder: string | null } | null; delivered: boolean;
    items: { x: number; z: number }[]; bellsHung: boolean; brushed: string[]; reined: string[]; sackLoaded: boolean; timer: number | null;
  };
  finaleEvents(): { type: string; playerId?: string }[];
  run(): { phase: string; chapterId: number; completedChapters: number[]; snowglobe: { holder: string | null } | null; outcome: string | null };
  cut(): { cut: string | null; t: number; beat: string | null };
  seekCut(t: number): void;
  debugPlace(id: string, x: number, z: number, f?: number): void;
  spots(): {
    stocking: { x: number; z: number }; bag: { x: number; z: number }; box: { x: number; z: number }; sides: Record<'L' | 'R', { x: number; z: number }>; santa: { x: number; z: number }; sack: { x: number; z: number }; hook: { x: number; z: number };
    runners: { x: number; z: number }[]; rudolph: Record<'a' | 'b', { x: number; z: number }>; tripod: { x: number; z: number }; photo: { x: number; z: number }[];
  };
};
const H = <T>(page: Page, fn: (h: Hook) => T) => page.evaluate((f) => new Function('h', `return (${f})(h)`)((window as unknown as { __lastgift: Hook }).__lastgift), fn.toString()) as Promise<T>;
const place = (page: Page, id: string, x: number, z: number) =>
  page.evaluate(([id, x, z]) => (window as unknown as { __lastgift: Hook }).__lastgift.debugPlace(id, x, z, Math.PI), [id, x, z] as const);
const wait = (page: Page, fn: string, timeout = 30_000) => page.waitForFunction(new Function(`return (${fn})(window.__lastgift)`) as () => boolean, null, { timeout });

test('5장 시작: 돌아오기 연출(산타가 빈 자루를 혼자 못 싣는다, 그동안 시계 정지) → 건너뛰기로 바로 놀이', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?chapter=5&test&noshadow&intro');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { finale?: unknown } }).__lastgift?.finale, null, { timeout: 30_000 });
  expect((await H(page, (h) => h.cut())).cut).toBe('arrive');
  expect((await H(page, (h) => h.run())).phase).toBe('lobby');
  await page.locator('#pro-skip').click();
  await wait(page, '(h) => h.cut().cut === null && h.run().phase === "play"');
  expect(errors).toEqual([]);
});

const holdKeys = async (page: Page, keys: string[], ms: number) => {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
  await page.waitForTimeout(100);
};

test('5장: 방울 걸기·썰매 날 눈 털기·자루 함께 싣기 → 빈 양말(둘 다) → 가방(네 빛·스노글로브) → 단체사진(모두 제자리면 찰칵) → 6장', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?chapter=5&test&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { finale?: unknown } }).__lastgift?.finale, null, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const sp = await H(page, (h) => h.spots());
  // 가방 앞: 아직(준비·빈 양말 먼저)
  await place(page, 'p1', sp.bag.x, sp.bag.z + 0.8);
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  expect((await H(page, (h) => h.finale())).opened).toBe(false);
  // 방울: 줍고 → 고리 앞에서 꾹
  const bells = (await H(page, (h) => h.finale())).items[0]!;
  await place(page, 'p0', bells.x, bells.z + 0.6);
  await page.waitForTimeout(150);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(150);
  await place(page, 'p0', sp.hook.x, sp.hook.z + 0.7);
  await page.waitForTimeout(150);
  await holdKeys(page, ['KeyE'], 1400);
  expect((await H(page, (h) => h.finale())).bellsHung).toBe(true);
  // 썰매 날 눈덩이 둘: 1P·2P가 하나씩 동시에
  await place(page, 'p0', sp.runners[0]!.x - 0.5, sp.runners[0]!.z + 0.6);
  await place(page, 'p1', sp.runners[1]!.x - 0.6, sp.runners[1]!.z + 0.3);
  await page.waitForTimeout(150);
  await holdKeys(page, ['KeyE', 'Enter'], 1600);
  expect((await H(page, (h) => h.finale())).brushed.sort()).toEqual(['A', 'B']);
  // 루돌프 고삐: 1P·2P가 한 마리씩 동시에 꾹
  await place(page, 'p0', sp.rudolph.a.x - 1.1, sp.rudolph.a.z + 0.4);
  await place(page, 'p1', sp.rudolph.b.x - 1.1, sp.rudolph.b.z + 0.4);
  await page.waitForTimeout(200);
  await holdKeys(page, ['KeyE', 'Enter'], 1900);
  expect((await H(page, (h) => h.finale())).reined.sort()).toEqual(['a', 'b']);
  // 빈 자루: 둘이 함께 꾹
  await place(page, 'p0', sp.sack.x - 0.4, sp.sack.z + 0.9);
  await place(page, 'p1', sp.sack.x + 0.5, sp.sack.z + 0.9);
  await page.waitForTimeout(150);
  await holdKeys(page, ['KeyE', 'Enter'], 2100);
  expect((await H(page, (h) => h.finale())).sackLoaded).toBe(true);
  // 둘 다 양말을 들여다본다
  await place(page, 'p0', sp.stocking.x + 0.1, sp.stocking.z + 0.8);
  await place(page, 'p1', sp.stocking.x + 0.6, sp.stocking.z + 0.8);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect((await H(page, (h) => h.finale())).peeked.sort()).toEqual(['p0', 'p1']);
  // 빈 양말 연출: 들어 올려 → 들여다보고 → 거꾸로 흔들고 → 눈이 마주치고 → 산타를 보고 → 제자리에(그동안 놀이는 멈춘다)
  await wait(page, '(h) => h.cut().cut === "stocking"', 5_000);
  const sbeats: string[] = [];
  for (const t of [1.5, 2.6, 4.2, 5.8, 7.4, 8.8]) {
    await page.evaluate((t) => (window as unknown as { __lastgift: Hook }).__lastgift.seekCut(t), t);
    await page.waitForTimeout(120);
    sbeats.push((await H(page, (h) => h.cut())).beat ?? 'none');
  }
  expect(sbeats).toEqual(['lift', 'peek', 'shake', 'eyes', 'santa', 'back']);
  await wait(page, '(h) => h.cut().cut === null', 8_000);
  // 산타 선물 만들기: 2P가 가방 속 조각 넷을 하나씩 꺼내 옆 상자에 넣는다
  for (let i = 0; i < 4; i++) {
    await place(page, 'p1', sp.bag.x, sp.bag.z + 0.8);
    await page.waitForTimeout(150);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    await place(page, 'p1', sp.box.x, sp.box.z + 0.9);
    await page.waitForTimeout(150);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  expect(Object.values((await H(page, (h) => h.finale())).craft.scraps)).toEqual(['box', 'box', 'box', 'box']);
  // 양옆에서 함께 꾹 → 포장지가 접힌다 → 둘이 함께 리본을 당긴다 → 선물 완성 → 빛 연출
  await place(page, 'p0', sp.sides.L.x, sp.sides.L.z);
  await place(page, 'p1', sp.sides.R.x, sp.sides.R.z);
  await page.waitForTimeout(200);
  await holdKeys(page, ['KeyE', 'Enter'], 2300);
  expect((await H(page, (h) => h.finale())).craft.wrapped).toBe(true);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Enter');
  await wait(page, '(h) => h.cut().cut === "lights"', 5_000);
  expect((await H(page, (h) => h.finale())).craft.bow).not.toBeNull();
  const beats: string[] = [];
  for (const t of [0.5, 2.6, 4, 12, 19.5]) {
    await page.evaluate((t) => (window as unknown as { __lastgift: Hook }).__lastgift.seekCut(t), t);
    await page.waitForTimeout(80);
    beats.push((await H(page, (h) => h.cut())).beat ?? 'none');
  }
  expect(beats).toEqual(['look', 'glow', 'gifts', 'merge', 'hide']);
  await wait(page, '(h) => h.cut().cut === null');
  expect((await H(page, (h) => h.run())).chapterId).toBe(5); // 아직 5장(사진 놀이)
  // 단체사진: 1P가 삼각대 단추 → 둘 다 제자리로
  await place(page, 'p0', sp.tripod.x, sp.tripod.z - 0.8);
  await page.waitForTimeout(150);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(150);
  expect((await H(page, (h) => h.finale())).timer).not.toBeNull();
  await place(page, 'p0', sp.photo[0]!.x, sp.photo[0]!.z);
  await place(page, 'p1', sp.photo[1]!.x, sp.photo[1]!.z);
  await wait(page, '(h) => h.cut().cut === "snap"', 12_000);
  await page.evaluate(() => (window as unknown as { __lastgift: Hook }).__lastgift.seekCut(99));
  await wait(page, '(h) => h.finale().chapter === 6');
  expect(await H(page, (h) => h.run())).toMatchObject({ chapterId: 6, completedChapters: [0, 1, 2, 3, 4, 5], snowglobe: { holder: 'p1' } });
  expect((await H(page, (h) => h.finale())).globe?.holder).toBe('p1');
  expect((await H(page, (h) => h.run())).phase).toBe('play');
  expect(errors).toEqual([]);
});

test('6장: 스노글로브를 안 든 요정은 건넬 수 없고, 든 요정이 산타 앞에서 E로 건네면 그 순간 승리(시계 정지)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?chapter=6&test&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { finale?: unknown } }).__lastgift?.finale, null, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const sp = await H(page, (h) => h.spots());
  expect((await H(page, (h) => h.finale())).globe).toMatchObject({ holder: null });
  // 안 든 채 산타 앞에서 E → 아무 일 없음
  await place(page, 'p0', sp.santa.x - 1.2, sp.santa.z + 0.4);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  expect((await H(page, (h) => h.finale())).delivered).toBe(false);
  // 안전 지점의 스노글로브를 들고 산타 앞으로
  const g = await page.evaluate(() => (window as unknown as { __lastgift: { finale(): { globe: { x: number; z: number } } } }).__lastgift.finale().globe);
  await place(page, 'p0', g.x, g.z + 0.6);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  expect((await H(page, (h) => h.finale())).globe?.holder).toBe('p0');
  await place(page, 'p0', sp.santa.x - 1.2, sp.santa.z + 0.4);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await wait(page, '(h) => h.run().outcome === "win"', 5_000);
  expect((await H(page, (h) => h.run())).phase).toBe('ending');
});

test('6장 끝: 건넨 뒤 스노글로브 속 기억 다섯(영상이 없으면 손그림) → 손을 뗀 뒤에야 뼈다귀 → 다시 보기·건너뛰기는 결과를 바꾸지 않는다', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?chapter=6&test&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { finale?: unknown } }).__lastgift?.finale, null, { timeout: 30_000 });
  await page.waitForTimeout(300);
  const sp = await H(page, (h) => h.spots());
  const g = await page.evaluate(() => (window as unknown as { __lastgift: { finale(): { globe: { x: number; z: number } } } }).__lastgift.finale().globe);
  await place(page, 'p0', g.x, g.z + 0.6);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await place(page, 'p0', sp.santa.x - 1.2, sp.santa.z + 0.4);
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await wait(page, '(h) => h.ending().t >= 0', 5_000);
  const seen: { beat: string; bone: boolean; memory: string | null; source: string | null }[] = [];
  for (const t of [5, 10, 15, 20, 26, 33, 35]) {
    await page.evaluate((t) => (window as unknown as { __lastgift: Hook }).__lastgift.seekCut(t), t);
    await page.waitForTimeout(120);
    const e = await H(page, (h) => h.ending());
    seen.push({ beat: e.beat!, bone: e.bone, memory: e.memory?.id ?? null, source: e.memory?.source ?? null });
  }
  expect(seen.slice(0, 5).map((s) => s.memory)).toEqual(['yuna', 'tailor', 'kongi', 'tree', 'glove']);
  expect(seen.slice(0, 5).every((s) => s.source === 'drawn' && !s.bone)).toBe(true);
  expect(seen[5]!.bone).toBe(false); // 아직 손에
  expect(seen[6]!.bone).toBe(true); // 내려놓고 손을 뗀 뒤
  // 건너뛰기 → 끝, 다시 보기 → 기억부터 다시. 결과(승리)는 그대로
  await page.locator('#ending-skip').click();
  await wait(page, '(h) => h.ending().beat === "done"', 5_000);
  await page.locator('#ending-replay').click();
  await page.waitForTimeout(200);
  expect((await H(page, (h) => h.ending())).beat).toMatch(/look|memory/);
  expect(await H(page, (h) => h.run())).toMatchObject({ phase: 'ending', outcome: 'win' });
  expect(errors).toEqual([]);
});
