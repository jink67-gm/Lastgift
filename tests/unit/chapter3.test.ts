import { describe, expect, it } from 'vitest';
import { CARRY_SPEED, createChapter3, KONGI, PASS, planAction, step, type Ch3Event, type Ch3State } from '../../src/core/chapter3';
import { BALL_SPOT, CH3_START, KONGI_DEN, LOW_FENCES, W, toLane } from '../../src/data/chapter3';

const DT = 1 / 60;
const idle = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
const press = { ...idle, actionDown: true };
/** 월드 방향(gx, gz) → 화면 입력(사진기 45°) */
const toScreen = (gx: number, gz: number) => {
  const l = Math.hypot(gx, gz) || 1;
  return { x: (gx - gz) / Math.SQRT2 / l, y: -(gx + gz) / Math.SQRT2 / l };
};
const lane = (p: { x: number; z: number }) => toLane(p);

function put(st: Ch3State, id: string, s: number, t: number): Ch3State {
  const p = W(s, t);
  const players = st.players.map((q) => (q.id === id ? { ...q, x: p.x, z: p.z } : q));
  const ball = st.ball.carriedBy === id ? { ...st.ball, x: p.x, z: p.z } : st.ball;
  return { ...st, players, ball };
}
const noDog = (st: Ch3State): Ch3State => ({ ...st, kongi: { ...st.kongi, x: 999, z: 999, mode: 'sleep' } });
const holding = (st: Ch3State, id: string): Ch3State => ({ ...st, ball: { ...st.ball, carriedBy: id } });

function run(st0: Ch3State, inputs: Record<string, typeof idle>, sec: number): { state: Ch3State; events: Ch3Event[] } {
  let st = st0;
  const ev: Ch3Event[] = [];
  for (let i = 0; i < Math.round(sec * 60); i++) {
    const r = step(st, i === 0 ? inputs : Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { ...v, actionDown: false }])), DT);
    st = r.state;
    ev.push(...r.events);
  }
  return { state: st, events: ev };
}

describe('3장 공 들기·던지기', () => {
  it('발치의 공을 들고, 가장 가까운 친구에게 던지면 친구가 움직여도 그 손에 떨어진다', () => {
    let st = noDog(createChapter3(['p0', 'p1']));
    st = run(st, { p0: press }, 0.05).state;
    expect(st.ball.carriedBy).toBe('p0');
    st = put(st, 'p0', 2, 0);
    st = put(st, 'p1', 2, 6);
    expect(planAction(st, 'p0')).toEqual({ kind: 'throw', to: 'p1' });
    // 던진 뒤 받는 친구가 옆으로 달아나도 받는다
    const r = run(st, { p0: press, p1: { ...idle, move: toScreen(W(4, 6).x - W(2, 6).x, W(4, 6).z - W(2, 6).z) } }, 1.2);
    expect(r.events.some((e) => e.type === 'throw')).toBe(true);
    expect(r.events.some((e) => e.type === 'catch' && e.playerId === 'p1')).toBe(true);
    expect(r.state.ball.carriedBy).toBe('p1');
    expect(r.state.passes).toBe(1);
  });
  it('닿는 거리 밖에 친구만 있으면 앞에 내려놓는다', () => {
    let st = holding(noDog(createChapter3(['p0', 'p1'])), 'p0');
    st = put(st, 'p0', 2, 0);
    st = put(st, 'p1', 2 + PASS.max + 2, 0);
    expect(planAction(st, 'p0').kind).toBe('drop');
  });
  it('공을 든 요정은 빈손보다 느리다', () => {
    let st = noDog(createChapter3(['p0', 'p1']));
    st = holding(put(put(st, 'p0', 2, -3), 'p1', 2, -1), 'p0');
    const fwd = toScreen(W(1, 0).x - W(0, 0).x, W(1, 0).z - W(0, 0).z);
    const r = run(st, { p0: { ...idle, move: fwd }, p1: { ...idle, move: fwd } }, 1);
    const d0 = lane(r.state.players[0]!).s - 2, d1 = lane(r.state.players[1]!).s - 2;
    expect(d0 / d1).toBeCloseTo(CARRY_SPEED, 1);
  });
});

describe('3장 낮은 울타리와 콩이', () => {
  it('요정은 낮은 울타리를 지나지 못하고, 콩이는 밑으로 빠진다', () => {
    const f = LOW_FENCES[0]!;
    const mid = (f.t[0] + f.t[1]) / 2;
    let st = noDog(createChapter3(['p0', 'p1']));
    st = put(st, 'p0', f.s - 1.5, mid);
    const fwd = toScreen(W(1, 0).x - W(0, 0).x, W(1, 0).z - W(0, 0).z);
    st = run(st, { p0: { ...idle, move: fwd } }, 1.5).state;
    expect(lane(st.players[0]!).s).toBeLessThan(f.s);
    // 콩이: 울타리 너머의 공 든 요정에게 곧장 간다
    let k = holding(createChapter3(['p0', 'p1']), 'p0');
    k = put(k, 'p0', f.s + 3, mid);
    k = put(k, 'p1', -3, 0);
    const from = W(f.s - 3, mid);
    k = { ...k, kongi: { ...k.kongi, x: from.x, z: from.z, mode: 'chase' } };
    k = run(k, {}, 1.2).state;
    expect(lane(k.kongi).s).toBeGreaterThan(f.s);
  });
  it('공이 가까워지면 깨고, 공 든 요정에게 닿으면 리본을 물었다가 모두 처음 자리에서 다시 시작한다', () => {
    let st = holding(createChapter3(['p0', 'p1']), 'p0');
    const den = lane(KONGI_DEN);
    st = put(st, 'p0', den.s, den.t - KONGI.wake + 1);
    st = put(st, 'p1', -3, -3);
    const r = run(st, {}, 6);
    expect(r.events.some((e) => e.type === 'wake')).toBe(true);
    expect(r.events.some((e) => e.type === 'bite' && e.playerId === 'p0')).toBe(true);
    expect(r.events.some((e) => e.type === 'restart')).toBe(true);
    expect(r.state.restarts).toBe(1);
    expect(r.state.kongi.mode).toBe('sleep');
    expect(r.state.ball.carriedBy).toBeNull();
    expect(Math.hypot(r.state.ball.x - CH3_START.ball.x, r.state.ball.z - CH3_START.ball.z)).toBeLessThan(0.01);
    expect(Math.hypot(r.state.players[0]!.x - CH3_START.spawns[0]!.x, r.state.players[0]!.z - CH3_START.spawns[0]!.z)).toBeLessThan(0.01);
  });
  it('던지면 콩이가 잠깐 멈칫했다가 받는 친구 쪽으로 달린다', () => {
    let st = holding(createChapter3(['p0', 'p1']), 'p0');
    st = put(put(st, 'p0', 12, 0), 'p1', 12, 6);
    const near = W(10, 0);
    st = { ...st, kongi: { ...st.kongi, x: near.x, z: near.z, mode: 'chase' } };
    const r = step(st, { p0: press }, DT);
    expect(r.state.kongi.mode).toBe('look');
    const later = run(r.state, {}, KONGI.look + 0.6).state;
    expect(later.kongi.mode).toBe('chase');
  });
  it('땅에 내려놓은 공에 콩이가 닿아도 다시 시작한다', () => {
    let st = createChapter3(['p0', 'p1']);
    const b = W(12, 2);
    st = { ...st, ball: { x: b.x, z: b.z, carriedBy: null, flight: null } };
    const k = W(12, -1);
    st = { ...st, kongi: { ...st.kongi, x: k.x, z: k.z, mode: 'chase' } };
    const r = run(st, {}, 3.5);
    expect(r.events.some((e) => e.type === 'bite' && e.playerId === null)).toBe(true);
    expect(r.state.restarts).toBe(1);
  });
});

describe('3장 대문', () => {
  it('공을 든 채 대문 안쪽 자리에 들어가면 끝나고, 콩이는 공 주위를 돈다', () => {
    let st = holding(noDog(createChapter3(['p0', 'p1'])), 'p0');
    st = put(st, 'p0', BALL_SPOT.s - BALL_SPOT.r - 0.5, BALL_SPOT.t);
    const fwd = toScreen(W(1, 0).x - W(0, 0).x, W(1, 0).z - W(0, 0).z);
    const r = run(st, { p0: { ...idle, move: fwd } }, 1);
    expect(r.events.filter((e) => e.type === 'complete')).toHaveLength(1);
    expect(r.state.complete).toBe(true);
    expect(r.state.ball.carriedBy).toBeNull();
    expect(r.state.kongi.mode).toBe('circle');
  });
});

/** 간단한 두 요정 작전: 길을 따라 가며, 받을 친구는 앞서 가고, 콩이가 가까우면 넘긴다 */
const ROUTE: [number, number][] = [[2, 0], [6.5, 3.6], [9, 3.6], [13.5, -1], [15.5, -4.4], [18, -3], [22, 3.2], [25.5, 3.4], [30, 1.4], [32, 1.0], [43, 1.0], [BALL_SPOT.s, BALL_SPOT.t]];
function along(p: { x: number; z: number }, ahead: number): { x: number; z: number } {
  // 가장 가까운 경유점 다음으로, ahead개 앞
  const l = toLane(p);
  let i = ROUTE.findIndex(([s]) => s > l.s + 0.4);
  if (i < 0) i = ROUTE.length - 1;
  const [s, t] = ROUTE[Math.min(ROUTE.length - 1, i + ahead)]!;
  return W(s, t);
}
function simulate(players: string[], relay: boolean, sec = 90): Ch3State {
  let st = createChapter3(players);
  st = run(st, { p0: press }, 0.05).state;
  for (let i = 0; i < sec * 60 && !st.complete; i++) {
    const inp: Record<string, typeof idle> = {};
    const kg = st.kongi;
    for (const p of st.players) {
      const carrier = st.ball.carriedBy === p.id;
      let goal: { x: number; z: number };
      let act = false;
      if (carrier) {
        goal = along(p, 0);
        const near = Math.hypot(kg.x - p.x, kg.z - p.z) < 2.6 && kg.mode === 'chase';
        if (relay && near && planAction(st, p.id).kind === 'throw') act = true;
      } else if (!st.ball.carriedBy && !st.ball.flight) {
        goal = { x: st.ball.x, z: st.ball.z };
        act = planAction(st, p.id).kind === 'pick';
      } else {
        // 받을 친구: 공 든 친구보다 길 앞쪽 하나에서 기다린다
        const c = st.players.find((q) => q.id === st.ball.carriedBy) ?? p;
        goal = along(c, 1);
      }
      const dx = goal.x - p.x, dz = goal.z - p.z;
      inp[p.id] = { move: Math.hypot(dx, dz) > 0.3 ? toScreen(dx, dz) : { x: 0, y: 0 }, actionDown: act, actionHeld: false };
    }
    st = step(st, inp, DT).state;
  }
  return st;
}

describe('3장 난이도', () => {
  it('혼자 공을 들고 달리면 콩이에게 잡히고, 둘이 주고받으면 대문까지 갈 수 있다', () => {
    const solo = simulate(['p0', 'p1'], false, 40);
    expect(solo.restarts).toBeGreaterThan(0);
    const team = simulate(['p0', 'p1'], true, 90);
    expect(team.complete).toBe(true);
    expect(team.passes).toBeGreaterThan(1);
  });
});
