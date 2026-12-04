// 0장 선물 분류: 한 키보드를 둘이 나눠 잡고(1P WASD+E, 2P 방향키+Enter) 실제 키로 끝까지 진행한다.
import { CARRY_SPEED } from '../../src/core/sewing';
import { expect, test, type Page } from '@playwright/test';

interface P { id: string; x: number; z: number; facing: number; holding: 0 | 1 | null }
interface It { id: string; x: number; z: number; carriedBy: string | null; sorted: boolean; homeX: number; homeZ: number }
interface S {
  sewing: { players: P[]; crate: { x: number; z: number; yaw: number; lifted: boolean }; handles: [string | null, string | null] };
  items: It[];
  crateSorted: boolean;
  complete: boolean;
}
type Ev = { type: string; [k: string]: unknown };

// 실제 키로 끝까지 걷는 긴 시험: 작은 창으로 그려 소프트웨어 WebGL 부담을 줄인다
test.use({ viewport: { width: 640, height: 360 } });

const call = <T>(page: Page, name: string) =>
  page.evaluate((n) => (window as unknown as { __lastgift: Record<string, () => unknown> }).__lastgift[n]!(), name) as Promise<T>;
const st = (page: Page) => call<S>(page, 'sorting');
const evs = (page: Page) => call<Ev[]>(page, 'sortEvents');

const KEYS = {
  p0: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', act: 'KeyE' },
  p1: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', act: 'Enter' },
} as const;
type Pid = keyof typeof KEYS;
const GRIP = 1.15;
// 둥근 광장(docs/PLAZA_PLAN.md): 표식 = 골목 입구(반지름 13)
// 트리 앞 모으는 곳(data/chapter0 COLLECT): 가운데 (3.5, 3.5), 긴 쪽이 (1, -1) 방향. 선물은 안쪽(북서) 줄에, 재봉틀은 앞쪽(남동) 줄에
const SLOT = { a: { x: 1.95, z: 4.21 }, b: { x: 2.66, z: 3.5 }, c: { x: 3.5, z: 2.66 }, d: { x: 4.21, z: 1.95 } };
/** 자리 앞(남동 0.53 m)에서 화면 위(북서)로 곧게 걸어 들어와 놓는다 */
const into = (t: { x: number; z: number }) => [{ x: t.x + 1.3, z: t.z + 1.3 }, { x: t.x + 0.53, z: t.z + 0.53 }];

function keysFor(pid: Pid, gx: number, gz: number): string[] {
  const sx = (gx - gz) / Math.SQRT2, sy = -(gx + gz) / Math.SQRT2;
  const len = Math.hypot(sx, sy) || 1;
  const k = KEYS[pid], out: string[] = [];
  if (sx / len > 0.38) out.push(k.right);
  if (sx / len < -0.38) out.push(k.left);
  if (sy / len > 0.38) out.push(k.up);
  if (sy / len < -0.38) out.push(k.down);
  return out;
}
/** 누른 키 조합이 땅에서 가리키는 단위 방향(keysFor의 반대) */
function groundOf(pid: Pid, keys: string[]): { x: number; z: number } {
  const k = KEYS[pid];
  const sx = (keys.includes(k.right) ? 1 : 0) - (keys.includes(k.left) ? 1 : 0);
  const sy = (keys.includes(k.up) ? 1 : 0) - (keys.includes(k.down) ? 1 : 0);
  const gx = (sx - sy) / Math.SQRT2, gz = (-sx - sy) / Math.SQRT2;
  const l = Math.hypot(gx, gz) || 1;
  return { x: gx / l, z: gz / l };
}
async function hold(page: Page, plan: Partial<Record<Pid, string[]>>, ms: number) {
  const all = Object.values(plan).flat() as string[];
  for (const k of all) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of all) await page.keyboard.up(k);
}
let lag = 120;
async function walk(page: Page, pid: Pid, path: { x: number; z: number }[], tol = 0.25) {
  for (const to of path) {
    let ok = false;
    let p = (await st(page)).sewing.players.find((q) => q.id === pid)!;
    for (let i = 0; i < 120 && !ok; i++) {
      p = (await st(page)).sewing.players.find((q) => q.id === pid)!;
      const d = Math.hypot(to.x - p.x, to.z - p.z);
      if (d < tol) ok = true;
      else {
        // 8방향 키라서: 고른 방향으로 남은 거리의 투영만큼만 누른다(남는 옆 성분은 다음 번에 다른 방향으로)
        const keys = keysFor(pid, to.x - p.x, to.z - p.z);
        const g = groundOf(pid, keys);
        const proj = g.x * (to.x - p.x) + g.z * (to.z - p.z);
        // 키를 누르고 떼는 사이의 지연(브라우저·프레임)을 재서 빼 준다
        const ms = Math.max(8, Math.min(1500, (proj / 2.8) * 1000 * 0.85 - lag));
        await hold(page, { [pid]: keys }, ms);
        const q = (await st(page)).sewing.players.find((r) => r.id === pid)!;
        const moved = g.x * (q.x - p.x) + g.z * (q.z - p.z);
        if (moved > 0.05) lag = Math.max(0, Math.min(400, 0.6 * lag + 0.4 * ((moved / 2.8) * 1000 - ms)));
      }
    }
    if (!ok) throw new Error(`${pid} could not reach ${JSON.stringify(to)} (stuck at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}) ${JSON.stringify((await st(page)).sewing.players)}`);
  }
}
async function press(page: Page, pid: Pid) {
  await page.keyboard.press(KEYS[pid].act);
  await page.waitForTimeout(120);
}
/** 행동 키를 꾹 누른다(마법 동작은 HOLD.sec초를 채워야 한 번, 눈뭉치는 누른 만큼 멀리) */
async function longPress(page: Page, pids: Pid[], until: () => Promise<boolean>, maxMs = 20_000) {
  for (const pid of pids) await page.keyboard.down(KEYS[pid].act);
  const t0 = Date.now();
  while (!(await until()) && Date.now() - t0 < maxMs) await page.waitForTimeout(100);
  for (const pid of pids) await page.keyboard.up(KEYS[pid].act);
  await page.waitForTimeout(120);
}
/** 선물 옆까지 걸어가 집고, 경로를 따라가 마지막 지점에서 표식 쪽을 보고 놓는다 */
async function bring(page: Page, pid: Pid, itemId: string, path: { x: number; z: number }[], mark: { x: number; z: number }, tol = 0.25) {
  const it = (await st(page)).items.find((i) => i.id === itemId)!;
  await walk(page, pid, [{ x: it.x - 0.5, z: it.z }]);
  await press(page, pid);
  expect((await st(page)).items.find((i) => i.id === itemId)!.carriedBy).toBe(pid);
  await walk(page, pid, path, tol);
  // 놓는 점(요정 앞 0.75 m)이 이미 놓는 자리 안이면 그대로 놓는다(마지막 걸음을 자리 쪽으로 곧게 걸어 들어온다).
  // 아니면 자리 쪽으로 짧게 한 번 걸어 그쪽을 보게 한 뒤 놓는다(느린 화면에서는 한 번에 1 m 넘게 미끄러질 수 있다)
  const p = (await st(page)).sewing.players.find((q) => q.id === pid)!;
  const ahead = { x: p.x + Math.sin(p.facing) * 0.75, z: p.z + Math.cos(p.facing) * 0.75 };
  if (process.env.DBG) console.log('DBG at', itemId, p.x.toFixed(2), p.z.toFixed(2), p.facing.toFixed(2), ahead.x.toFixed(2), ahead.z.toFixed(2));
  if (Math.hypot(ahead.x - mark.x, ahead.z - mark.z) > 0.9) await hold(page, { [pid]: keysFor(pid, mark.x - p.x, mark.z - p.z) }, 60);
  await press(page, pid);
  if (process.env.DBG) { const q = await st(page); console.log('DBG', itemId, JSON.stringify(q.sewing.players.find((r) => r.id === pid)), JSON.stringify(q.items.find((i) => i.id === itemId)), JSON.stringify((await evs(page)).slice(-3))); }
}
const grip = (c: { x: number; z: number; yaw: number }, h: 0 | 1) => {
  const s = h === 0 ? -1 : 1;
  return { x: c.x + Math.sin(c.yaw) * GRIP * s, z: c.z + Math.cos(c.yaw) * GRIP * s };
};
async function carry(page: Page, to: { x: number; z: number; yaw: number }) {
  for (let i = 0; i < 500; i++) {
    const s = await st(page);
    const plan: Partial<Record<Pid, string[]>> = {};
    let need = 0;
    for (const h of [0, 1] as const) {
      const pid = s.sewing.handles[h] as Pid | null;
      if (!pid) throw new Error(`손잡이를 놓쳤다 i=${i} crate=${JSON.stringify(s.sewing.crate)} to=${JSON.stringify(to)} players=${JSON.stringify(s.sewing.players.map((q) => [q.id, q.x, q.z, (q as { stamina?: number }).stamina]))} ${JSON.stringify((await evs(page)).filter((e) => e.type === 'sewing').slice(-4))}`);
      const cur = grip(s.sewing.crate, h), tgt = grip(to, h);
      const d = Math.hypot(tgt.x - cur.x, tgt.z - cur.z);
      if (d < 0.25) continue;
      need = Math.max(need, d);
      plan[pid] = keysFor(pid, tgt.x - cur.x, tgt.z - cur.z);
    }
    if (need === 0) return;
    await hold(page, plan, Math.max(25, Math.min(800, (need / CARRY_SPEED) * 600)));
  }
  throw new Error(`crate could not reach ${JSON.stringify(to)}`);
}
const count = (e: Ev[], t: string) => e.filter((x) => x.type === t).length;

test('두 요정이 선물 다섯 개를 그림 표식 네 곳에 나눠 놓으면 0장 완료(틀린 표식은 원래 자리로)', async ({ page }) => {
  test.setTimeout(720_000); // 실제 키로 끝까지 걷는다(소프트웨어 WebGL에서 약 5~8분: 새 트리·썰매·화단 뒤 8분 한도에 닿았다)
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?chapter=0&test&noshadow'); // 규칙 시험: 그림자는 꺼서 소프트웨어 WebGL 부담을 줄인다(화면은 비교 촬영으로 확인)
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { sorting?: unknown } }).__lastgift?.sorting, null, { timeout: 30_000 });
  // 놀거리(파기·흔들기·달아나는 공·썰매 부품)는 아래 짧은 시험에서 따로: 여기서는 바로 집을 수 있게 하고 모으기만 걷는다
  await call(page, 'debugReveal');
  await call(page, 'debugFixParts');
  await call(page, 'debugHomeRudolphs');

  // 1P: 스케치북(눈더미에서 파낸 자리) → 모으는 곳(안쪽 줄 왼쪽)
  await bring(page, 'p0', 'sketchbook', into(SLOT.a), SLOT.a);
  let s = await st(page);
  expect(s.items.find((i) => i.id === 'sketchbook')!.sorted).toBe(true);
  if (process.env.SHOTS) await page.screenshot({ path: 'docs/screens/review/ch0/play_10_collect.png' }); // 점검 촬영(SHOTS=1)
  // 1P: 축구공 → 모으는 곳(오른쪽 끝). 재봉틀 서쪽으로 돌아간다
  await bring(page, 'p0', 'ball', [{ x: 5.5, z: 0.4 }, ...into(SLOT.d)], SLOT.d);
  // 2P: 색연필 통(노점 앞에 떨어진 자리) → 트리 남쪽으로, 수리 상자(트리 서쪽 옆) → 남쪽으로 돌아서
  await bring(page, 'p1', 'pencils', [{ x: -5.0, z: 4.6 }, { x: -1.0, z: 6.8 }, ...into(SLOT.b)], SLOT.b);
  await walk(page, 'p1', [{ x: 1.0, z: 6.8 }, { x: -3.0, z: 7.0 }, { x: -6.6, z: 3.2 }, { x: -6.6, z: -1.0 }]);
  await bring(page, 'p1', 'repair', [{ x: -6.6, z: -1.0 }, { x: -6.6, z: 3.2 }, { x: -1.0, z: 6.8 }, ...into(SLOT.c)], SLOT.c);
  s = await st(page);
  expect(s.items.every((i) => i.sorted)).toBe(true);
  expect(s.complete).toBe(false); // 재봉틀이 아직
  if (process.env.SHOTS) await page.screenshot({ path: 'docs/screens/review/ch0/play_11_collected.png' });

  // 재봉틀: 혼자서는 안 들린다 → 둘이 양끝을 잡아 모으는 곳 앞쪽 줄로
  const c = s.sewing.crate;
  await walk(page, 'p0', [{ x: 6.0, z: 3.0 }, { x: 8.9, z: 2.4 }, grip(c, 1)], 0.25);
  await press(page, 'p0');
  expect((await st(page)).sewing.crate.lifted).toBe(false);
  await walk(page, 'p1', [{ x: 5.2, z: 2.9 }, { x: 5.4, z: 1.2 }, grip(c, 0)], 0.25);
  await press(page, 'p1');
  expect((await st(page)).sewing.crate.lifted).toBe(true);
  await carry(page, { x: 3.85, z: 3.85, yaw: (3 * Math.PI) / 4 });
  await press(page, 'p0');
  s = await st(page);
  expect(s.crateSorted).toBe(true);
  if (process.env.SHOTS) await page.screenshot({ path: 'docs/screens/review/ch0/play_12_crate.png' });
  if (process.env.SHOTS) {
    // 끝 장면: 두 요정이 유나의 선물을 하나씩 들고 골목 쪽으로
    await page.waitForTimeout(1700);
    await page.screenshot({ path: 'docs/screens/review/ch0/play_13_ending_pick.png' });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: 'docs/screens/review/ch0/play_14_ending_go.png' });
  }
  expect(s.complete).toBe(true);
  expect(count(await evs(page), 'complete')).toBe(1);

  // 0장 완료 → 1장 최초 체크포인트 저장
  const run = await call<{ completedChapters: number[]; chapterId: number }>(page, 'run');
  expect(run.completedChapters).toContain(0);
  expect(JSON.parse((await call<string>(page, 'savedCheckpoint'))!)).toMatchObject({ chapterId: 1 });
  expect(errors).toEqual([]);
});

test('공방 골목: 두 요정이 실제 키로 광장 → 작업대 앞 → 공방 문턱까지 걷고, 문 앞에서 집·문짝에 가려지지 않는다', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?chapter=0&test&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { sorting?: unknown } }).__lastgift?.sorting, null, { timeout: 30_000 });
  // 1P: 광장 → 트리 화단 서쪽 → 작업대 앞 → 공방 문턱(문 = 앞면 왼쪽 칸)
  await walk(page, 'p0', [{ x: -5, z: 6 }, { x: -6, z: -2 }, { x: -8.6, z: -7.6 }, { x: -9.3, z: -9.3 }]);
  // 2P: 같은 길로 뒤따라 문 옆에 선다(두 요정이 엇갈릴 여유)
  await walk(page, 'p1', [{ x: -4, z: 7 }, { x: -5.4, z: -3 }, { x: -7.9, z: -8.0 }]);
  const s = await st(page);
  const p0 = s.sewing.players.find((p) => p.id === 'p0')!;
  expect(Math.hypot(p0.x + 9.3, p0.z + 9.3)).toBeLessThan(0.3);
  await page.waitForTimeout(600);
  // 문 앞 두 요정을 가리는 큰 물체가 없다(공방·문짝은 흐려지지 않는다)
  const faded = await call<string[]>(page, 'faded');
  expect(faded.filter((n) => n === 'workshop' || n === 'sleigh')).toEqual([]);
});

test('가벼운 선물은 두 손 위에 얹고, 걸을 때 손·몸과 함께 움직인다', async ({ page }) => {
  test.setTimeout(120_000);
  type Hold = {
    id: string;
    hands: { y: number; fwd: number; apart: number } | null;
    chin: number;
    gift: { id: string; across: number; bottom: number; top: number; ahead: number; fromHands: number; origin: { y: number } } | null;
  };
  await page.goto('/?chapter=0&test&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { sorting?: unknown } }).__lastgift?.sorting, null, { timeout: 30_000 });
  const place = (a: [number, number, number], b: [number, number, number]) =>
    page.evaluate(([a, b]) => {
      const g = (window as unknown as { __lastgift: { debugPlace(id: string, x: number, z: number, f: number): void } }).__lastgift;
      g.debugPlace('p0', a[0], a[1], a[2]);
      g.debugPlace('p1', b[0], b[1], b[2]);
    }, [a, b] as const);
  await call(page, 'debugReveal'); // 묻힌 스케치북·차양 위 색연필 통을 바로 집을 수 있게
  const info = () => call<Hold[]>(page, 'holdInfo');
  const check = async (ids: string[]) => {
    const all = await info();
    expect(all.map((h) => h.gift?.id)).toEqual(ids);
    for (const h of all) {
      const g = h.gift!;
      // 손 위에 얹혀 있다: 바닥이 손목보다 조금 위, 몸 앞
      expect(g.bottom - h.hands!.y, `${g.id} 손 위`).toBeGreaterThan(-0.01);
      expect(g.bottom - h.hands!.y, `${g.id} 손 위`).toBeLessThan(0.08);
      expect(g.ahead, `${g.id} 몸 앞`).toBeGreaterThan(0.15);
      // 두 손이 물건 바닥 아래에 있다(물건보다 넓게 벌리지 않는다)
      expect(h.hands!.apart, `${g.id} 손 사이`).toBeLessThan(g.across + 0.06);
    }
  };
  // 스케치북·공
  await place([8.4, 9.3, Math.PI / 2], [7, -0.9, Math.PI]);
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  await check(['sketchbook', 'ball']);
  // 방향을 바꿔도
  await place([-2, 7, Math.PI / 4], [0.2, 7, -Math.PI / 4]);
  await page.waitForTimeout(900);
  await check(['sketchbook', 'ball']);
  // 걷는 동안: 선물이 손과 함께 오르내린다(손에서 떨어진 거리는 그대로, 높이는 손을 따라 바뀐다)
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(500);
  const samples: Hold[] = [];
  for (let i = 0; i < 6; i++) {
    samples.push((await info())[0]!);
    await page.waitForTimeout(70);
  }
  await page.keyboard.up('KeyA');
  const dist = samples.map((h) => h.gift!.fromHands);
  expect(Math.max(...dist) - Math.min(...dist)).toBeLessThan(0.005);
  const rel = samples.map((h) => h.gift!.origin.y - h.hands!.y);
  expect(Math.max(...rel) - Math.min(...rel)).toBeLessThan(0.01);
  // 내려놓고 색연필 통·수리 상자
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await place([-12.95, 3.85, -Math.PI / 2], [-7, -0.9, Math.PI]); // 넓힌 광장(PLAZA_K 1.25): 노점 앞 떨어진 자리
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  await check(['pencils', 'repair']);
});

test('0장 놀거리: 실제 키로 눈더미를 파고, 노점을 흔들고, 부품을 도토에게, 눈뭉치를 던지고, 종을 울린다', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?chapter=0&test&noshadow');
  await page.waitForFunction(() => !!(window as unknown as { __lastgift?: { sorting?: unknown } }).__lastgift?.sorting, null, { timeout: 30_000 });
  const place = (id: string, x: number, z: number, f: number) =>
    page.evaluate(([id, x, z, f]) => (window as unknown as { __lastgift: { debugPlace(i: string, x: number, z: number, f: number): void } }).__lastgift.debugPlace(id as string, x as number, z as number, f as number), [id, x, z, f] as const);
  type S2 = S & { dig: number; shake: number; snowballs: string[] };
  const st2 = () => st(page) as Promise<S2>;
  // 눈더미 파기: 짧게 누르면 아무 일도 없다 → 둘이 함께 꾹 누른다
  await place('p0', 9.0, 8.4, Math.PI / 2);
  await place('p1', 11.3, 7.6, -Math.PI / 2);
  await page.waitForTimeout(300);
  const dig0 = (await st2()).dig;
  await press(page, 'p0');
  await page.waitForTimeout(300);
  expect((await st2()).dig).toBe(dig0);
  await longPress(page, ['p0', 'p1'], async () => (await st2()).dig === 0);
  expect((await st2()).dig).toBe(0);
  expect(count(await evs(page), 'revealed')).toBe(1);
  // 노점 흔들기 → 색연필 통이 떨어진다
  await place('p0', -14.1, 4.0, -Math.PI / 2);
  await page.waitForTimeout(300);
  await longPress(page, ['p0'], async () => (await st2()).shake === 0);
  expect((await st2()).shake).toBe(0);
  // 부품(나사)을 들고 도토에게
  await place('p0', 13.3, 4.5, Math.PI / 2);
  await page.waitForTimeout(300);
  await press(page, 'p0');
  expect((await st2()).items.find((i) => i.id === 'bolt')!.carriedBy).toBe('p0');
  await place('p0', 2.2, -3.2, Math.PI);
  await page.waitForTimeout(300);
  await press(page, 'p0');
  await expect.poll(async () => (await st2()).items.find((i) => i.id === 'bolt')!.sorted).toBe(true);
  // 눈뭉치: 트리 서남쪽 눈더미에서 뭉쳐 눈사람에게
  await place('p0', -6.6, 6.0, 0);
  await page.waitForTimeout(300);
  await longPress(page, ['p0'], async () => (await st2()).snowballs.includes('p0'));
  expect((await st2()).snowballs).toEqual(['p0']);
  await place('p0', -11.75, -6.6, Math.PI);
  await page.waitForTimeout(300);
  // 꾹 눌러 힘을 모았다가 떼면 던진다(3 m 앞 눈사람)
  await page.keyboard.down(KEYS.p0.act);
  await page.waitForTimeout(500);
  await page.keyboard.up(KEYS.p0.act);
  await expect.poll(async () => (await evs(page)).filter((e) => e.type === 'throw').map((e) => e.target)).toEqual(['snowman']);
  // 트리 종
  await place('p1', 0, 3.6, Math.PI);
  await page.waitForTimeout(300);
  await press(page, 'p1');
  expect(count(await evs(page), 'bell')).toBe(1);
  // 축구공은 다가가면 달아난다
  const ball0 = (await st2()).items.find((i) => i.id === 'ball')!;
  await place('p1', -8, 10, 0);
  await place('p0', ball0.x - 1.2, ball0.z, Math.PI / 2);
  await expect.poll(async () => count(await evs(page), 'roll')).toBe(1);
  await page.waitForTimeout(1200);
  const ball1 = (await st2()).items.find((i) => i.id === 'ball')!;
  expect(Math.hypot(ball1.x - ball0.x, ball1.z - ball0.z)).toBeGreaterThan(2.5);
  expect(errors).toEqual([]);
});
