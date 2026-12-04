import { describe, expect, it } from 'vitest';
import { createChapter1, planAction, step, type Ch1State } from '../../src/core/chapter1';
import { CH1_HOUSES, GATES, LANDMARKS, LANE_HALF, MAP_FEATURES, PORCH_STEPS, STREETS, W, YARD, gateById, mailboxOf, porchGroundY, toLane } from '../../src/data/chapter1';

const DT = 1 / 60;
const idle = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
/** 땅 방향 → 화면 의도(카메라 45°) */
const toScreen = (gx: number, gz: number) => {
  const l = Math.hypot(gx, gz) || 1;
  return { x: (gx - gz) / Math.SQRT2 / l, y: -(gx + gz) / Math.SQRT2 / l };
};

/** p0을 골목 좌표 경유점들을 차례로 걷게 한다 */
function walkPath(s0: Ch1State, pts: [number, number][], sec = 20): { state: Ch1State; events: string[] } {
  let st = s0;
  const ev: string[] = [];
  for (const [s, t] of pts) {
    const r = walkTo(st, s, t, sec);
    st = r.state;
    ev.push(...r.events);
  }
  return { state: st, events: ev };
}
const press = (st: Ch1State, id = 'p0') => step(st, { p0: { ...idle, actionDown: id === 'p0' }, p1: { ...idle, actionDown: id === 'p1' } }, DT);
/** 아치 → 골목 → 우체통에서 왼쪽 → 끝에서 위로 → 윗길 오른쪽 → 유나네 대문 앞 */
const ROUTE: [number, number][] = [[-4, 0], [18.6, 1.5], [19, -25], [38, -25], [38, 4], [41.0, 8.6]];

/** p0을 골목 좌표 (s, t)까지 걸린다(최대 sec초) */
function walkTo(s0: Ch1State, s: number, t: number, sec = 30): { state: Ch1State; events: string[] } {
  let st = s0;
  const ev: string[] = [];
  const goal = W(s, t);
  for (let i = 0; i < sec * 60; i++) {
    const p = st.players[0]!;
    const dx = goal.x - p.x, dz = goal.z - p.z;
    if (Math.hypot(dx, dz) < 0.2) break;
    const r = step(st, { p0: { ...idle, move: toScreen(dx, dz) }, p1: idle }, DT);
    st = r.state;
    ev.push(...r.events.map((e) => e.type));
  }
  return { state: st, events: ev };
}

describe('1장 공간', () => {
  it('현관 계단은 바닥에서 매트까지 낮은 세 단으로 이어진다', () => {
    const profiles = [3.5, 3.1, 2.25, 1.1].map((depth) => porchGroundY(W(YARD.back - depth, 0)));
    expect(profiles).toEqual([0, ...PORCH_STEPS.map((step) => step.height)]);
    const onLanding = at(createChapter1(['p0', 'p1']), 'p0', YARD.back - 0.6, 0);
    expect(planAction(onLanding, 'p0')).toEqual({ kind: 'place', itemId: 'sketchbook' });
    expect(porchGroundY(W(YARD.back - 0.9, 2.19))).toBe(PORCH_STEPS[2].height);
    expect(porchGroundY(W(YARD.back - 0.9, 2.5))).toBe(0);
  });
  it('지도와 모두 맞는 집은 유나네 하나뿐(물고기 우편함·대문 왼쪽, 포인세티아 화분·문 오른쪽, 낮은 담)', () => {
    const match = CH1_HOUSES.filter(
      (h) => h.mail === MAP_FEATURES.mail && h.mailSide === MAP_FEATURES.mailSide && h.pot === MAP_FEATURES.pot && h.potSide === MAP_FEATURES.potSide && !!h.lowWall,
    );
    expect(match.map((h) => h.id)).toEqual(['yuna']);
    // 미끼: 물고기 우편함인데 반대쪽, 포인세티아 화분만 같음, 물고기·왼쪽은 맞는데 화분이 다름
    expect(CH1_HOUSES.filter((h) => h.mail === 'fish').length).toBe(3);
    expect(CH1_HOUSES.filter((h) => h.pot === 'poinsettia').length).toBe(3);
    // 낮은 담 + 대문 집이 넷(가짜 셋 + 유나네): 대문만 보고는 못 고른다
    expect(CH1_HOUSES.filter((h) => h.lowWall).map((h) => h.id).sort()).toEqual(GATES.map((g) => g.id).sort());
  });
  it('유나네는 골목 끝이 아니다: 아치에서 곧장 올라가면 우체통 갈림길에서 막힌다(유나네는 갈림길 왼쪽으로 돌아 윗길)', () => {
    expect(LANDMARKS.postBox.s).toBeGreaterThan(STREETS.M.s1);
    // 우체통은 갈림길 한가운데가 아니라 위쪽 울타리 앞, 골목 입구 밖
    expect(LANDMARKS.postBox.s).toBeGreaterThan(STREETS.X.s1 - 1);
    expect(Math.abs(LANDMARKS.postBox.t)).toBeGreaterThan(LANE_HALF + 0.6);
    const yuna = gateById('yuna');
    expect(yuna.s).toBeGreaterThan(STREETS.U.s0);
    // 우편함은 모두 길(담 밖) 쪽에 있다
    for (const h of CH1_HOUSES.filter((x) => x.lowWall)) {
      const m = mailboxOf(h);
      const inside = Object.values(STREETS).some((r) => m.s > r.s0 && m.s < r.s1 && m.t > r.t0 && m.t < r.t1);
      expect(inside, h.id).toBe(true);
    }
  });
});

describe('1장 규칙', () => {
  it('골목 → 우체통에서 왼쪽 → 끝에서 위로 → 윗길 → 유나네 나무 대문: 닫힌 대문은 막고, 행동으로 열면 들어가 "찾았다"(한 번만)', () => {
    let r = walkPath(createChapter1(['p0', 'p1']), ROUTE);
    let s = r.state;
    expect(Math.hypot(toLane(s.players[0]!).s - 41.0, toLane(s.players[0]!).t - 8.6)).toBeLessThan(0.5);
    expect(r.events).not.toContain('found');
    // 닫힌 대문: 곧장 위로 못 들어간다
    s = walkTo(s, 46, 8.6, 3).state;
    expect(toLane(s.players[0]!).s).toBeLessThan(YARD.front);
    // 선물을 든 채로도 대문 앞에서 행동 → 빗장이 풀려 열린다(지도·내려놓기보다 먼저)
    expect(planAction(s, 'p0')).toEqual({ kind: 'gate', gateId: 'yuna' });
    const o = press(s);
    expect(o.events).toEqual([{ type: 'gateOpened', playerId: 'p0' }]);
    s = o.state;
    expect(s.gateOpen).toBe(true);
    expect(s.items.find((i) => i.id === 'sketchbook')!.carriedBy).toBe('p0');
    expect(planAction(s, 'p0').kind).not.toBe('gate');
    r = walkTo(s, 45.3, 9.1, 4);
    expect(r.events.filter((e) => e === 'found')).toEqual(['found']);
    expect(r.state.found).toBe(true);
    r = walkTo(r.state, 44.2, 4.2, 4);
    expect(r.events).not.toContain('found');
    // 정원길을 따라 막힘 없이 현관 앞까지
    const end = GARDEN_PATH[GARDEN_PATH.length - 1]!;
    // (유나가 창가를 떠나 있게 해 길만 본다)
    const g2 = walkPath({ ...r.state, yunaAway: 999 }, GARDEN_PATH.map((p) => [p.s, p.t] as [number, number]), 6).state;
    expect(Math.hypot(toLane(g2.players[0]!).s - end.s, toLane(g2.players[0]!).t - end.t)).toBeLessThan(0.4);
  });
  it('가짜 집 대문(A·B·C)은 행동하면 덜컹거릴 뿐 열리지 않는다', () => {
    let s = walkPath(createChapter1(['p0', 'p1']), [[-4, 0], [8.6, 0], [8.6, -16.6]]).state;
    expect(planAction(s, 'p0')).toEqual({ kind: 'gate', gateId: 'A' });
    const r = press(s);
    expect(r.events).toEqual([{ type: 'gateLocked', playerId: 'p0', gateId: 'A' }]);
    s = walkTo(r.state, 8.6, -22, 3).state;
    expect(toLane(s.players[0]!).t).toBeGreaterThan(STREETS.D.t0);
    expect(s.gateOpen).toBe(false);
  });
  it('골목 울타리 밖으로 나가지 못한다', () => {
    const s = walkTo(createChapter1(['p0', 'p1']), 2, -12, 6).state;
    expect(toLane(s.players[0]!).t).toBeGreaterThan(-LANE_HALF);
  });
  it('갈림길에서 곧장 위로는 못 간다(우체통 뒤는 울타리)', () => {
    const s = walkPath(createChapter1(['p0', 'p1']), [[-4, 0], [18.6, 1.5], [30, 1.5]], 6).state;
    expect(toLane(s.players[0]!).s).toBeLessThan(STREETS.X.s1);
  });
  it('빈손 요정은 지도를 편다. 편 동안은 움직이지 않고, 한 번 더 누르면 접는다', () => {
    let s = createChapter1(['p0', 'p1']);
    // 2P의 선물은 1P가 대신 들어 준 상태(2P 빈손)
    s = { ...s, items: s.items.map((i) => (i.id === 'pencils' ? { ...i, carriedBy: 'p0' } : i)) };
    expect(planAction(s, 'p1')).toEqual({ kind: 'map', open: true });
    let r = step(s, { p0: idle, p1: { ...idle, actionDown: true } }, DT);
    expect(r.events).toEqual([{ type: 'map', playerId: 'p1', open: true }]);
    s = r.state;
    const before = { ...s.players[1]! };
    for (let i = 0; i < 30; i++) s = step(s, { p0: idle, p1: { ...idle, move: { x: 0, y: 1 } } }, DT).state;
    expect(s.players[1]!.x).toBeCloseTo(before.x);
    r = step(s, { p0: idle, p1: { ...idle, actionDown: true } }, DT);
    expect(r.state.players[1]!.mapOpen).toBe(false);
  });
  it('두 요정이 유나의 선물을 하나씩 든 채 시작하고(자루 없음), 선물을 든 요정은 지도를 펴지 못한다(내려놓기만). 내려놓은 선물은 누구든 다시 든다', () => {
    let s = createChapter1(['p0', 'p1']);
    expect(s.items.map((i) => [i.id, i.carriedBy])).toEqual([['sketchbook', 'p0'], ['pencils', 'p1']]);
    expect(['drop', 'blocked']).toContain(planAction(s, 'p0').kind);
    s = step(s, { p0: { ...idle, actionDown: true }, p1: idle }, DT).state;
    const g = s.items.find((i) => i.id === 'sketchbook')!;
    expect(g.carriedBy).toBeNull();
    s = { ...s, items: s.items.map((i) => (i.id === 'pencils' ? { ...i, carriedBy: null, ...W(-12, 3) } : i)) };
    s = at(s, 'p1', toLane(g).s - 0.6, toLane(g).t, 0);
    s = { ...s, players: s.players.map((q) => (q.id === 'p1' ? { ...q, facing: Math.atan2(g.x - q.x, g.z - q.z) } : q)) };
    expect(planAction(s, 'p1')).toEqual({ kind: 'pick', itemId: 'sketchbook' });
  });
});

import { aimThrow, gazeAt, gazeOf, hiddenFromDoor, hiddenFromWindow, nearSnowPile, CAUGHT_PAUSE, LOOK_GRACE, YUNA_AWAY } from '../../src/core/chapter1';
import { BUCKET, COVERS, DOOR_EYE, DOOR_TRIP, DOORBELL, GARDEN_PATH, OUTSIDE_GATE, PEER, PORCH, PORCH_SWITCH, WINDOW_TARGET, YUNA_EYE, inPorch } from '../../src/data/chapter1';

/** 골목 좌표에 요정을 세운 상태 */
function at(s: Ch1State, id: string, ls: number, lt: number, facing = Math.PI * 1.25): Ch1State {
  const p = W(ls, lt);
  return { ...s, players: s.players.map((q) => (q.id === id ? { ...q, x: p.x, z: p.z, facing } : q)) };
}
/** 유나가 처음 창밖을 보기 시작하는 시각 */
function firstLook(seed: number): number {
  for (let t = 0; t < 30; t += 0.01) if (gazeAt(t, seed).phase === 'look') return t;
  return -1;
}
/** 대문을 열고, 창밖을 본 지 봐주는 시간이 지난 때로 맞춘 상태 */
function looking(seed = 7): Ch1State {
  const s = createChapter1(['p0', 'p1'], seed);
  return { ...s, gateOpen: true, time: firstLook(seed) + LOOK_GRACE + 0.05 };
}
const walkRight = { ...idle, move: { x: 1, y: 0 } };
/** 눈뭉치를 쥔 요정이 과녁 쪽을 보고 한 번 누른다(힘 모으기 없음: 조준한 쪽 과녁에 맞는다) */
function throwAt(s0: Ch1State, id: 'p0' | 'p1', target: { s: number; t: number } = DOORBELL): Ch1State {
  const p = s0.players.find((q) => q.id === id)!;
  const c = W(target.s, target.t);
  const facing = Math.atan2(c.x - p.x, c.z - p.z);
  const s = { ...s0, players: s0.players.map((q) => (q.id === id ? { ...q, facing } : q)) };
  const tg = aimThrow(s, { ...p, facing });
  expect(Math.hypot(tg.x - c.x, tg.z - c.z)).toBeLessThan(0.05);
  const inp = (x: typeof idle) => (id === 'p0' ? { p0: x, p1: idle } : { p0: idle, p1: x });
  return step(s, inp({ ...idle, actionDown: true, actionHeld: true }), DT).state;
}
/** 날아가는 눈뭉치가 떨어질 때까지(그 사건이 나오면 hit) */
function flyUntil(s0: Ch1State, type: string): { state: Ch1State; hit: boolean } {
  let s = s0;
  for (let i = 0; i < 180; i++) {
    const r = step(s, { p0: idle, p1: idle }, DT);
    s = r.state;
    if (r.events.some((e) => e.type === type)) return { state: s, hit: true };
  }
  return { state: s, hit: false };
}
const behind = (c: (typeof COVERS)[number]) => {
  const ds = c.s - YUNA_EYE.s, dt = c.t - YUNA_EYE.t, l = Math.hypot(ds, dt);
  return { s: c.s + (ds / l) * (c.r + 0.5), t: c.t + (dt / l) * (c.r + 0.5) };
};

describe('1장 들키지 않기(무궁화 꽃이 피었습니다 + 종)', () => {
  it('유나는 늘 창가에서 앞마당을 본다(눈뭉치로 시선을 돌려야 지나갈 수 있다)', () => {
    for (let t = 0; t < 60; t += 0.5) expect(gazeAt(t, 7).phase).toBe('look');
    // 앞마당 가운데에서 걸으면(봐주는 처음 순간이 지나면) 언제든 들킨다
    let s = at(createChapter1(['p0', 'p1'], 7), 'p0', 49.7, 0);
    s = { ...s, gateOpen: true, time: 20, gazeShift: 0 };
    expect(step(s, { p0: walkRight, p1: idle }, DT).events.some((e) => e.type === 'caught')).toBe(true);
  });
  it('창에서 보이는가: 엄폐물 바로 뒤·창 바로 아래·앞마당 밖은 안 보이고, 앞마당 한가운데는 보인다', () => {
    for (const c of COVERS) {
      const b = behind(c);
      // 엄폐물 뒤에서 앉아야 숨는다(서 있으면 머리가 보인다)
      expect(hiddenFromWindow({ ...W(b.s, b.t), crouching: true }), c.id).toBe(true);
      expect(hiddenFromWindow({ ...W(b.s, b.t), crouching: false }), c.id).toBe(false);
    }
    expect(hiddenFromWindow(W(46, 0))).toBe(false);
    expect(hiddenFromWindow(W(YUNA_EYE.s - 0.9, YUNA_EYE.t + 0.5))).toBe(true);
    expect(hiddenFromWindow(W(40, 0))).toBe(true);
    expect(hiddenFromWindow(W(41, -8))).toBe(true); // 담 밖
  });
  it('대문에서 첫 눈더미까지는 앉아서 가면 안 들킨다(서면 들킨다)', () => {
    for (let k = 0; k <= 10; k++) {
      const sl = 43.0 + (46.6 - 43.0) * k / 10, t = 8.6 + (3.8 - 8.6) * k / 10;
      expect(hiddenFromWindow({ ...W(sl, t), crouching: false }), `${sl},${t}`).toBe(false);
      expect(hiddenFromWindow({ ...W(sl, t), crouching: true }), `${sl},${t}`).toBe(true);
    }
    let s = at(looking(), 'p0', 43.4, 8.6);
    s = { ...s, gateOpen: true };
    const tiny = { ...idle, move: { x: 0.1, y: 0 }, crouch: true };
    expect(step(s, { p0: tiny, p1: idle }, DT).events.some((e) => e.type === 'caught')).toBe(false);
    expect(step(s, { p0: { ...tiny, crouch: false }, p1: idle }, DT).events.some((e) => e.type === 'caught')).toBe(true);
    expect(hiddenFromWindow({ ...W(46, 0), crouching: true })).toBe(false);
  });
  it('대문 어느 쪽으로 들어서든, 곧장이든 비스듬히든 눈더미 앞까지 앉아서 가면 안 들킨다(2026-12-04)', () => {
    // 대문 폭 양끝·가운데 → 눈더미 앞면 여러 자리
    for (const t0 of [7.5, 8.6, 9.7]) {
      for (const t1 of [2.6, 3.6, 4.6]) {
        for (let k = 0; k <= 20; k++) {
          const sl = 42.9 + (47.4 - 42.9) * (k / 20), t = t0 + (t1 - t0) * (k / 20);
          expect(hiddenFromWindow({ ...W(sl, t), crouching: true }), `${t0}→${t1} ${sl.toFixed(2)},${t.toFixed(2)}`).toBe(true);
        }
      }
      // 대문에서 곧장 몇 걸음 들어서도
      for (let sl = 42.9; sl <= 45.5; sl += 0.2) expect(hiddenFromWindow({ ...W(sl, t0), crouching: true }), `곧장 ${sl}`).toBe(true);
    }
    // 마당 가운데로 벗어나면 앉아도 보인다
    expect(hiddenFromWindow({ ...W(47, 9.5), crouching: true })).toBe(false);
  });
  it('창밖을 보는 동안: 앞마당에서 움직이면 들키고, 멈춰 있으면 괜찮다', () => {
    let s = at(looking(), 'p0', 46, 0);
    s = at(s, 'p1', 46, 2);
    const r = step(s, { p0: walkRight, p1: idle }, DT);
    expect(r.events.filter((e) => e.type === 'caught').map((e) => (e as { playerId: string }).playerId)).toEqual(['p0']);
    expect(r.state.caughtPause).toBeCloseTo(CAUGHT_PAUSE);
  });
  it('시선을 돌렸다가 다시 창밖을 보는 첫 순간(봐주는 시간)에는 움직여도 괜찮다 — 멈출 틈', () => {
    let s = createChapter1(['p0', 'p1'], 7);
    s = at({ ...s, gateOpen: true, time: 10, gazeShift: 10 - 0.05 }, 'p0', 46, 0);
    expect(step(s, { p0: walkRight, p1: idle }, DT).events.some((e) => e.type === 'caught')).toBe(false);
  });
  it('엄폐물 뒤에서 앉은 채로는 살금살금 움직여도 괜찮고(느리게 걷는다), 서서 움직이면 들킨다. 앞마당 밖은 괜찮다', () => {
    const c = COVERS[1]!;
    const b = behind(c);
    let s = at(looking(), 'p0', b.s, b.t);
    s = at(s, 'p1', 40, -2);
    const tiny = { ...idle, move: { x: 0.1, y: 0 } };
    const r = step(s, { p0: { ...tiny, crouch: true }, p1: walkRight }, DT);
    expect(r.events.some((e) => e.type === 'caught')).toBe(false);
    expect(r.state.players[0]!.crouching).toBe(true);
    const r2 = step(s, { p0: tiny, p1: idle }, DT);
    expect(r2.events.some((e) => e.type === 'caught' && (e as { playerId: string }).playerId === 'p0')).toBe(true);
    // 앉으면 느리다(트인 곳에서 잰다)
    const open = at({ ...s, time: 0.5 }, 'p0', 49.7, 0);
    const a1 = step(open, { p0: { ...walkRight, crouch: true }, p1: idle }, DT).state.players[0]!;
    const a2 = step(open, { p0: walkRight, p1: idle }, DT).state.players[0]!;
    const o = open.players[0]!;
    expect(Math.hypot(a1.x - o.x, a1.z - o.z)).toBeLessThan(Math.hypot(a2.x - o.x, a2.z - o.z) * 0.7);
  });
  it('들키면 검은 화면 동안 모두 멈추고, 가장 깜깜할 때 들킨 요정은 (든 선물과 함께) 대문 앞으로. 밝아지면 유나는 다시 그림부터', () => {
    let s = at(looking(), 'p0', 46, 0);
    let r = step(s, { p0: walkRight, p1: idle }, DT);
    s = r.state;
    const p1Before = { ...s.players[1]! };
    let t = 0;
    let moved = false;
    while (s.caughtPause > 0 && t < 5) {
      r = step(s, { p0: walkRight, p1: walkRight }, DT);
      s = r.state;
      t += DT;
      if (Math.hypot(s.players[1]!.x - p1Before.x, s.players[1]!.z - p1Before.z) > 1e-6) moved = true;
    }
    expect(t).toBeGreaterThan(CAUGHT_PAUSE - 0.05);
    expect(moved).toBe(false); // 암전 동안은 다른 요정도 멈춘다
    const back = W(OUTSIDE_GATE.s, OUTSIDE_GATE.t);
    expect(Math.hypot(s.players[0]!.x - back.x, s.players[0]!.z - back.z)).toBeLessThan(0.3);
    expect(s.items.find((i) => i.carriedBy === 'p0')!.x).toBeCloseTo(s.players[0]!.x);
    expect(gazeOf(s).phase).toBe('look');
    expect(s.caughtIds).toEqual([]);
  });
  it('던질 요정은 선물을 내려놓고 눈을 뭉쳐 초인종을 맞히고, 둘이 숨어 다가가 현관에 선물을 하나씩 놓는다', () => {
    const thrower = W(48.2, 1.8);
    const bell = W(DOORBELL.s, DOORBELL.t);
    let s = at(looking(), 'p1', 48.2, 1.8, Math.atan2(bell.x - thrower.x, bell.z - thrower.z));
    s = at(s, 'p0', 44.6, 7.6);
    expect(nearSnowPile(s.players[1]!)).toBe(true);
    // 선물을 든 채로는 눈을 못 뭉친다 → 내려놓고, 반 걸음 물러나 뭉친다
    expect(planAction(s, 'p1').kind).toBe('drop');
    s = press(s, 'p1').state;
    expect(s.items.find((i) => i.id === 'pencils')!.carriedBy).toBeNull();
    expect(planAction(s, 'p1').kind).toBe('pick');
    // 내려놓은 선물에서 한 걸음 남짓 떨어진다(돌아서지 않아도 집기 범위 밖)
    const g = s.items.find((i) => i.id === 'pencils')!;
    const away = { x: thrower.x - g.x, z: thrower.z - g.z };
    const al = Math.hypot(away.x, away.z) || 1;
    const spot = { x: g.x + (away.x / al) * 1.45, z: g.z + (away.z / al) * 1.45 };
    s = { ...s, players: s.players.map((q) => (q.id === 'p1' ? { ...q, ...spot, facing: Math.atan2(bell.x - spot.x, bell.z - spot.z) } : q)) };
    expect(planAction(s, 'p1')).toEqual({ kind: 'snowball' });
    s = press(s, 'p1').state;
    const ring = flyUntil(throwAt(s, 'p1'), 'doorbell');
    expect(ring.hit).toBe(true);
    expect(gazeOf(ring.state).phase).toBe('peerLeft');
    const crossing = walkPath(ring.state, [[44.8, 8.9], [46.3, 9], [51.1, 5.6]], 6);
    expect(crossing.events).not.toContain('caught');
    expect(hiddenFromWindow({ ...crossing.state.players[0]!, crouching: true })).toBe(true);

    // 2P는 눈더미로 돌아가 한 번 더 뭉쳐 양동이를 맞힌다
    const bucket = W(BUCKET.s, BUCKET.t);
    s = at(crossing.state, 'p1', 49.3, 4.4);
    const helper = s.players[1]!;
    s = at(s, 'p1', 49.3, 4.4, Math.atan2(bucket.x - helper.x, bucket.z - helper.z));
    expect(planAction(s, 'p1')).toEqual({ kind: 'snowball' });
    s = press(s, 'p1').state;
    const hit = flyUntil(throwAt(s, 'p1', BUCKET), 'bucketHit');
    expect(hit.hit).toBe(true);
    expect(gazeOf(hit.state).phase).toBe('peer');
    const delivery = walkPath(hit.state, [[51.5, 3.8], [PORCH.s - 0.6, PORCH.t]], 5);
    expect(delivery.events).not.toContain('caught');
    expect(inPorch(delivery.state.players[0]!)).toBe(true);
    // 1P가 스케치북을 현관에 놓는다
    s = { ...delivery.state, players: delivery.state.players.map((q) => (q.id === 'p0' ? { ...q, facing: Math.PI * 1.25 } : q)) };
    expect(planAction(s, 'p0')).toEqual({ kind: 'place', itemId: 'sketchbook' });
    let r = press(s);
    expect(r.events).toContainEqual({ type: 'placed', itemId: 'sketchbook' });
    expect(r.state.complete).toBe(false);
    // 2P가 색연필 통을 가져와 놓으면(둘 다 놓으면) 유나가 문을 열고 발견한다
    s = { ...r.state, items: r.state.items.map((i) => (i.id === 'pencils' ? { ...i, carriedBy: 'p1' } : i)) };
    s = at(s, 'p1', PORCH.s - 0.6, PORCH.t + 0.9, Math.PI * 1.25);
    s = at(s, 'p0', 40, 8);
    expect(planAction(s, 'p1')).toEqual({ kind: 'place', itemId: 'pencils' });
    r = press(s, 'p1');
    expect(r.events).toContainEqual({ type: 'placed', itemId: 'pencils' });
    // 2P가 아직 앞마당 안이면 유나는 나오지 않는다
    s = r.state;
    for (let i = 0; i < Math.round((DOOR_TRIP.toDoor + 1) / DT); i++) s = step(s, { p0: idle, p1: idle }, DT).state;
    expect(s.complete).toBe(false);
    expect(s.yunaAway).toBe(0);
    // 모두 담 밖으로 나가면 유나가 나와 발견한다
    s = at(s, 'p1', 40, 9.5);
    for (let i = 0; i < Math.round((DOOR_TRIP.toDoor + 1) / DT) && !s.complete; i++) s = step(s, { p0: idle, p1: idle }, DT).state;
    expect(s.complete).toBe(true);
  });
  it('양동이 옆 눈밭에 떨어지면 오른쪽을 짧게 본다', () => {
    const c = W(BUCKET.s, BUCKET.t - 2);
    const s = { ...looking(), balls: [{ from: 'p1', x0: c.x, z0: c.z, x1: c.x, z1: c.z, t: 0, dur: DT, target: null }] };
    const r = step(s, { p0: idle, p1: idle }, DT);
    expect(r.events.some(e => e.type === 'splat')).toBe(true);
    expect(r.state.focus).toBe('bucket');
    expect(r.state.peer).toBeGreaterThan(1);
    expect(r.state.peer).toBeLessThan(PEER.sec);
  });
  it('문간에서 두리번거릴 때 엄폐물 뒤에 앉아 있으면 안 들킨다. 다 끝나면 창가에서 그림부터', () => {
    let s = looking();
    // 문간에서 본 엄폐물 바로 뒤(창 쪽 엄폐물 중 문간에서도 가리는 것)를 찾는다
    const spot = COVERS.map((c) => {
      const ds = c.s - DOOR_EYE.s, dt = c.t - DOOR_EYE.t, l = Math.hypot(ds, dt);
      return { s: c.s + (ds / l) * (c.r + 0.5), t: c.t + (dt / l) * (c.r + 0.5) };
    }).find((b) => hiddenFromDoor({ ...W(b.s, b.t), crouching: true }))!;
    expect(spot).toBeTruthy();
    s = at(s, 'p0', spot.s, spot.t);
    s = at(s, 'p1', 40, -2);
    s = { ...s, yunaAway: YUNA_AWAY, gazeShift: s.time }; // 방금 초인종이 울렸다
    let caught = false;
    for (let i = 0; i < Math.round((YUNA_AWAY + 0.5) / DT); i++) {
      const q = step(s, { p0: { ...idle, crouch: true }, p1: idle }, DT);
      s = q.state;
      if (q.events.some((e) => e.type === 'caught')) caught = true;
    }
    expect(caught).toBe(false);
    expect(gazeOf(s).phase).toBe('look');
  });
  it('눈뭉치는 눈더미 곁에서만 뭉친다. 과녁이 없는 쪽으로 던지면 눈밭에 퍽(유나는 그대로), 벽 쪽이면 벽에 눈자국', () => {
    let s = at(looking(), 'p1', 49.6, 2.6, Math.PI * 1.25);
    s = { ...s, items: s.items.map((i) => (i.id === 'pencils' ? { ...i, carriedBy: null, ...W(40, -6) } : i)) };
    // 눈더미에서 먼 곳(앞마당 왼쪽)에서는 뭉치지 못한다
    expect(planAction(at(s, 'p1', 52, -6), 'p1').kind).toBe('none');
    s = step(s, { p0: idle, p1: { ...idle, actionDown: true } }, DT).state;
    expect(s.players[1]!.snowball).toBe(true);
    // 대문 쪽(과녁 없음)으로 던진다
    s = { ...s, players: s.players.map((q) => (q.id === 'p1' ? { ...q, facing: Math.PI * 0.25 } : q)) };
    const tg = aimThrow(s, s.players[1]!);
    expect(tg.target).toBeNull();
    s = step(s, { p0: idle, p1: { ...idle, actionDown: true } }, DT).state;
    const r = flyUntil(s, 'splat');
    expect(r.hit).toBe(true);
    expect(r.state.yunaAway).toBe(0);
    // 담에 붙어 담 쪽으로 던지면 벽에 맞는다(떨어질 곳이 담 안쪽에서 멈춘다)
    const a0 = W(50, -9), a1 = W(50, -14);
    const w = at(s, 'p1', 50, -9, Math.atan2(a1.x - a0.x, a1.z - a0.z));
    const wt = aimThrow(w, w.players[1]!);
    expect(wt.wall).toBe(true);
    expect(wt.dist).toBeLessThan(4);
    expect(wt.y).toBeGreaterThan(0.3);
  });
  it('선물을 든 요정은 눈을 뭉치지 못한다(앞마당에서 E는 내려놓기), 빈손 요정은 앞마당에서 눈을 뭉친다', () => {
    let s = at(looking(), 'p0', 50, 2, Math.PI * 1.25);
    s = at(s, 'p1', 50, 4, Math.PI * 1.25);
    s = { ...s, items: s.items.map((i) => (i.id === 'pencils' ? { ...i, carriedBy: null, ...W(40, -6) } : i)) };
    expect(s.items.find((i) => i.id === 'sketchbook')!.carriedBy).toBe('p0');
    expect(['drop', 'blocked']).toContain(planAction(s, 'p0').kind);
    expect(planAction(s, 'p1')).toEqual({ kind: 'snowball' });
  });
  it('현관 센서등: 스위치를 끄지 않았으면 현관 가까이 간 순간 불이 켜진다. 스위치로 끄면 켜지지 않는다', () => {
    let s = createChapter1(['p0', 'p1'], 7);
    s = { ...s, gateOpen: true, time: 0.5 };
    s = at(s, 'p0', PORCH.s - 2.0, PORCH.t);
    let r = step(s, { p0: idle, p1: idle }, DT);
    expect(r.events.some((e) => e.type === 'porchLight')).toBe(true);
    expect(gazeOf(r.state).phase).toBe('look');
    // 스위치로 끄면 켜지지 않는다
    s = { ...s, switchOff: PORCH_SWITCH.offSec };
    r = step(s, { p0: idle, p1: idle }, DT);
    expect(r.events.some((e) => e.type === 'porchLight')).toBe(false);
  });
  it('양동이로 시선을 돌리는 동안 눈사람 옆을 지나 스위치로 현관 센서등을 잠시 끈다', () => {
    let s = at(looking(), 'p0', 53.35, -8);
    s = at(s, 'p1', 51.1, 6);
    expect(planAction(s, 'p0').kind).toBe('drop');
    const bucket = W(BUCKET.s, BUCKET.t);
    s = { ...s, balls: [{ from: 'p1', x0: bucket.x, z0: bucket.z, x1: bucket.x, z1: bucket.z, t: 0, dur: DT, target: 'bucket' }] };
    const distraction = step(s, { p0: idle, p1: idle }, DT);
    expect(distraction.events.some((e) => e.type === 'bucketHit')).toBe(true);
    const crossing = walkPath(distraction.state, [[54.8, -6], [57.6, -5.15]], 3);
    expect(crossing.events).not.toContain('caught');
    expect(planAction(crossing.state, 'p0')).toEqual({ kind: 'porchSwitch' });
    const pressed = press(crossing.state);
    expect(pressed.events).toContainEqual({ type: 'porchSwitch', playerId: 'p0' });
    expect(pressed.state.switchOff).toBeCloseTo(PORCH_SWITCH.offSec - DT);
    expect(pressed.state.items.find((i) => i.id === 'sketchbook')!.carriedBy).toBe('p0');
    expect(press(pressed.state).events).not.toContainEqual({ type: 'porchSwitch', playerId: 'p0' });

    s = at({ ...pressed.state, peer: 0, lightCool: 0 }, 'p0', PORCH.s - 2, PORCH.t);
    const off = step(s, { p0: idle, p1: idle }, DT);
    expect(off.events.some((e) => e.type === 'porchLight')).toBe(false);
    const restored = step({ ...off.state, switchOff: DT / 2 }, { p0: idle, p1: idle }, DT);
    expect(restored.events).toContainEqual({ type: 'porchLight', playerId: 'p0' });
  });
  it('창문 톡: 창가의 유나가 창 쪽만 한동안 본다 — 반대쪽(왼쪽)은 움직여도 괜찮고, 창 쪽에서 움직이면 들킨다', () => {
    let s = createChapter1(['p0', 'p1'], 7);
    s = { ...s, gateOpen: true, time: 0.5, switchOff: 999 };
    // 창문에 맞는 눈뭉치
    const c = W(WINDOW_TARGET.s, WINDOW_TARGET.t);
    s = { ...s, balls: [{ from: 'p1', x0: c.x, z0: c.z, x1: c.x, z1: c.z, t: 0, dur: 0.001, target: 'window' }] };
    s = at(s, 'p0', 50, -6); // 왼쪽
    s = at(s, 'p1', 50, 8); // 창 쪽(오른쪽)
    let r = step(s, { p0: idle, p1: idle }, DT);
    expect(r.events.some((e) => e.type === 'windowTap')).toBe(true);
    expect(gazeOf(r.state).phase).toBe('peer');
    s = r.state;
    let caughtIds: string[] = [];
    for (let i = 0; i < Math.round((PEER.sec - 0.2) / DT) && !caughtIds.length; i++) {
      r = step(s, { p0: walkRight, p1: { ...idle, move: { x: -1, y: 0 } } }, DT);
      s = r.state;
      caughtIds = r.events.filter((e) => e.type === 'caught').map((e) => (e as { playerId: string }).playerId);
    }
    expect(caughtIds).toEqual(['p1']);
  });
});
