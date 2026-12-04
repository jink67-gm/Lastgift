import { describe, expect, it } from 'vitest';
import { createChapter4, createPractice, needFor, nextTool, planAction, progressOf, step, timerLeft, type Ch4Event, type Ch4State } from '../../src/core/chapter4';
import { ELF_SPEED } from '../../src/core/player';
import { DEAD_BULB, GRIP, HOLD, PUSH, SOLO_ROUND_TRIP_SEC, SWITCHES, SWITCH_WINDOW, TREE, W } from '../../src/data/chapter4';

const DT = 1 / 60;
const idle = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
const press = { ...idle, actionDown: true, actionHeld: true };
const holdBtn = { ...idle, actionHeld: true };
const toScreen = (gx: number, gz: number) => {
  const l = Math.hypot(gx, gz) || 1;
  return { x: (gx - gz) / Math.SQRT2 / l, y: -(gx + gz) / Math.SQRT2 / l };
};
function put(st: Ch4State, id: string, s: number, t: number): Ch4State {
  const p = W(s, t);
  return {
    ...st,
    players: st.players.map((q) => (q.id === id ? { ...q, x: p.x, z: p.z } : q)),
    items: st.items.map((i) => (i.carriedBy === id ? { ...i, x: p.x, z: p.z } : i)),
  };
}
function run(st0: Ch4State, inputs: Record<string, typeof idle>, sec: number): { state: Ch4State; events: Ch4Event[] } {
  let st = st0;
  const ev: Ch4Event[] = [];
  for (let i = 0; i < Math.round(sec * 60); i++) {
    const inp = i === 0 ? inputs : Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { ...v, actionDown: false }]));
    const r = step(st, inp, DT);
    st = r.state;
    ev.push(...r.events);
  }
  return { state: st, events: ev };
}
function walk(st0: Ch4State, id: string, s: number, t: number, sec: number): Ch4State {
  let st = st0;
  const goal = W(s, t);
  for (let i = 0; i < sec * 60; i++) {
    const p = st.players.find((q) => q.id === id)!;
    const dx = goal.x - p.x, dz = goal.z - p.z;
    if (Math.hypot(dx, dz) < 0.15) break;
    st = step(st, { [id]: { ...idle, move: toScreen(dx, dz) } }, DT).state;
  }
  return st;
}
/** 창고가 열리고 공구함이 놓인 상태 */
function opened(mode: 'coop' | 'solo' = 'coop'): Ch4State {
  const st = mode === 'solo' ? createPractice('p0') : createChapter4(['p0', 'p1']);
  return { ...st, entered: true, shed: { open: true, push: PUSH.sec }, box: W(28.2, -6.4) };
}
/** 연장선·퓨즈·눈 털기까지 끝난 상태 */
function fixedUp(mode: 'coop' | 'solo' = 'coop'): Ch4State {
  return { ...opened(mode), mounds: [true, true, true], cord: { joined: true, taped: true, grip: GRIP.sec }, fuse: true, clear: true };
}
/** 전구까지 갈아 스위치만 남은 상태 */
const ready = (mode: 'coop' | 'solo' = 'coop'): Ch4State => ({ ...fixedUp(mode), plugged: true, found: true, bulb: true });
const holdFor = (st: Ch4State, ids: string[], _sec = 0) => run(st, Object.fromEntries(ids.map((id) => [id, press])), 0.02).state;
function keepHolding(st: Ch4State, ids: string[], sec: number) {
  return run(st, Object.fromEntries(ids.map((id) => [id, holdBtn])), sec);
}

describe('4장 창고·공구함', () => {
  it('협동: 혼자 밀면 덜컹거리기만 하고, 둘이 함께 꾹 누르면 문이 열리고 문턱에 공구함이 나온다', () => {
    let st = createChapter4(['p0', 'p1']);
    st = put(st, 'p0', 29.6, -9.4);
    st = put(st, 'p1', 29.6, -8.4);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'push', key: '' });
    expect(needFor(st)).toBe(2);
    st = holdFor(st, ['p0'], 0);
    let r = keepHolding(st, ['p0'], 3);
    expect(r.state.shed.open).toBe(false);
    expect(r.state.hold.p0?.kind).toBe('push');
    // 둘이 함께
    st = run(r.state, { p0: holdBtn, p1: press }, 0.02).state;
    r = keepHolding(st, ['p0', 'p1'], PUSH.sec + 0.1);
    expect(r.state.shed.open).toBe(true);
    expect(r.events.filter((e) => e.type === 'shedOpen').length).toBe(1);
    expect(r.state.items.map((i) => i.id)).toEqual(['toolbox']);
    expect(r.state.hold).toEqual({});
  });
  it('1인 연습: 혼자 밀어도 열린다', () => {
    let st = put(createPractice('p0'), 'p0', 29.6, -9.0);
    st = holdFor(st, ['p0'], 0);
    expect(keepHolding(st, ['p0'], PUSH.sec + 0.1).state.shed.open).toBe(true);
  });
  it('공구함을 내려놓으면 뚜껑이 열리고, 빈손으로 행동하면 필요한 공구가 차례로 하나씩, 든 공구는 도로 넣을 수 있다', () => {
    let st: Ch4State = { ...createChapter4(['p0', 'p1']), shed: { open: true, push: PUSH.sec }, items: [{ id: 'toolbox', ...W(29.9, -8.9), light: true, carriedBy: null }] };
    st = put(st, 'p0', 29.4, -8.9);
    let r = run(st, { p0: press }, 0.05);
    expect(r.state.items[0]!.carriedBy).toBe('p0');
    st = put(r.state, 'p0', 28.6, -6.2);
    r = run(st, { p0: press }, 0.05);
    expect(r.events.some((e) => e.type === 'boxOpen')).toBe(true);
    expect(r.state.box).not.toBeNull();
    expect(r.state.items).toEqual([]);
    st = r.state;
    expect(planAction(st, 'p0')).toEqual({ kind: 'take', tool: 'tape' });
    st = run(st, { p0: press }, 0.05).state;
    expect(st.items.find((i) => i.carriedBy === 'p0')?.id).toBe('tape');
    // 둘째 요정은 다음 공구(퓨즈)
    st = put(st, 'p1', 28.9, -6.7);
    st = run(st, { p1: press }, 0.05).state;
    expect(st.items.find((i) => i.carriedBy === 'p1')?.id).toBe('fuse');
    // 든 공구를 도로 넣는다
    expect(planAction(st, 'p0')).toEqual({ kind: 'stow', tool: 'tape' });
    st = run(st, { p0: press }, 0.05).state;
    expect(st.items.map((i) => i.id)).toEqual(['fuse']);
    // 검사기·새 전구: 전구는 나간 전구를 찾은 뒤에야
    expect(nextTool(st)).toBe('tape');
    expect(nextTool({ ...st, cord: { joined: true, taped: true, grip: 1 } })).toBe('tester');
    expect(nextTool({ ...st, cord: { joined: true, taped: true, grip: 1 }, fuse: true, found: true })).toBe('bulb');
  });
});

describe('4장 연장선', () => {
  it('눈더미를 꾹 눌러 판다: 손을 일찍 떼면 처음부터, 가운데 더미 밑에서 끊긴 곳이 나온다', () => {
    let st = put(opened(), 'p0', 29.0, -5.7);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'dig', key: '1' });
    st = holdFor(st, ['p0'], 0);
    let r = keepHolding(st, ['p0'], HOLD.sec * 0.6);
    r = run(r.state, {}, 0.1);
    expect(r.state.mounds[1]).toBe(false);
    expect(r.state.hold).toEqual({});
    st = holdFor(r.state, ['p0'], 0);
    r = keepHolding(st, ['p0'], HOLD.sec + 0.05);
    expect(r.state.mounds[1]).toBe(true);
    expect(r.events.find((e) => e.type === 'dug')).toMatchObject({ mound: 1, found: true });
  });
  it('협동: 한 끝만 잡으면 안 붙고, 둘이 양 끝을 하나씩 잡으면 맞대어진다 → 테이프를 든 요정이 꾹 눌러 감는다', () => {
    let st: Ch4State = { ...opened(), mounds: [true, true, true] };
    st = put(st, 'p0', 28.0, -5.2);
    st = put(st, 'p1', 30.0, -5.3);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'grip', key: 'A' });
    expect(planAction(st, 'p1')).toEqual({ kind: 'hold', hold: 'grip', key: 'B' });
    st = holdFor(st, ['p0'], 0);
    let r = keepHolding(st, ['p0'], 2);
    expect(r.state.cord.joined).toBe(false);
    st = run(r.state, { p0: holdBtn, p1: press }, 0.02).state;
    r = keepHolding(st, ['p0', 'p1'], GRIP.sec + 0.1);
    expect(r.state.cord.joined).toBe(true);
    expect(r.events.some((e) => e.type === 'joined')).toBe(true);
    // 테이프
    st = { ...r.state, items: [{ id: 'tape', x: 0, z: 0, light: true, carriedBy: 'p0' }] };
    st = put(st, 'p0', 29.0, -5.6);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'tape', key: '' });
    st = holdFor(st, ['p0'], 0);
    r = keepHolding(st, ['p0'], HOLD.sec + 0.05);
    expect(r.state.cord.taped).toBe(true);
    expect(r.state.items).toEqual([]);
  });
  it('1인 연습: 혼자 한 끝을 잡아도 맞대어진다', () => {
    let st: Ch4State = { ...opened('solo'), mounds: [true, true, true] };
    st = put(st, 'p0', 28.0, -5.2);
    st = holdFor(st, ['p0'], 0);
    expect(keepHolding(st, ['p0'], GRIP.sec + 0.1).state.cord.joined).toBe(true);
  });
});

describe('4장 플러그·콘센트·전구', () => {
  it('퓨즈를 갈고, 콘센트 눈을 털어야 꽂힌다(그 전엔 아직)', () => {
    let st: Ch4State = { ...opened(), mounds: [true, true, true], cord: { joined: true, taped: true, grip: 1 } };
    // 콘센트 앞: 눈부터 턴다
    st = put(st, 'p0', 33.3, -4.6);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'brush', key: '' });
    st = holdFor(st, ['p0'], 0);
    st = keepHolding(st, ['p0'], HOLD.sec + 0.05).state;
    expect(st.clear).toBe(true);
    // 퓨즈가 아직이면 못 꽂는다
    st = run(st, {}, 0.05).state;
    expect(planAction(st, 'p0').kind).toBe('notYet');
    // 퓨즈 갈기
    st = { ...st, items: [{ id: 'fuse', x: 0, z: 0, light: true, carriedBy: 'p1' }] };
    st = put(st, 'p1', 32.6, -3.2);
    expect(planAction(st, 'p1')).toEqual({ kind: 'hold', hold: 'fuse', key: '' });
    st = holdFor(st, ['p1'], 0);
    st = keepHolding(st, ['p1'], HOLD.sec + 0.05).state;
    expect(st.fuse).toBe(true);
    expect(planAction(st, 'p0')).toEqual({ kind: 'plugIn' });
    const r = run(st, { p0: press }, 0.05);
    expect(r.state.plugged).toBe(true);
    expect(progressOf(r.state)).toMatchObject({ powered: false });
  });
  it('검사기는 꽂힌 뒤에야 나간 전구를 찾고, 새 전구로 갈아야 스위치에 전기가 온다', () => {
    let st: Ch4State = { ...fixedUp(), items: [{ id: 'tester', x: 0, z: 0, light: true, carriedBy: 'p0' }] };
    st = put(st, 'p0', 24.2, -3.2);
    expect(planAction(st, 'p0').kind).toBe('notYet');
    st = { ...st, plugged: true };
    expect(planAction(st, 'p0').kind).toBe('probe');
    st = run(st, { p0: press }, 0.05).state;
    expect(st.found).toBe(true);
    // 스위치는 아직
    st = put(st, 'p1', SWITCHES.A.s - 0.9, SWITCHES.A.t);
    expect(planAction(st, 'p1').kind).toBe('needPower');
    st = { ...st, items: [{ id: 'bulb', x: 0, z: 0, light: true, carriedBy: 'p0' }] };
    st = put(st, 'p0', DEAD_BULB.s, DEAD_BULB.t);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'bulb', key: '' });
    st = holdFor(st, ['p0'], 0);
    st = keepHolding(st, ['p0'], HOLD.sec + 0.05).state;
    expect(st.bulb).toBe(true);
    expect(planAction(st, 'p1').kind).toBe('switch');
    expect(progressOf(st)).toEqual({ fixed: 10, powered: true });
  });
  it('꾹 누르는 동안은 움직이지 않는다', () => {
    let st = put(opened(), 'p0', 29.0, -5.7);
    st = holdFor(st, ['p0'], 0);
    const before = { ...st.players[0]! };
    st = run(st, { p0: { ...holdBtn, move: { x: 1, y: 0 } } }, 0.5).state;
    expect(st.players[0]!.x).toBeCloseTo(before.x, 5);
  });
});

describe('4장 스위치', () => {
  it('전기가 오기 전에는 스위치가 듣지 않는다', () => {
    let st = put(fixedUp(), 'p0', SWITCHES.A.s - 0.9, SWITCHES.A.t);
    expect(planAction(st, 'p0').kind).toBe('needPower');
    st = run(st, { p0: press }, 0.05).state;
    expect(st.switches.A).toBe(false);
  });
  it('협동: 첫 스위치에 시간 막대(4초)가 시작되고, 그 안에 다른 스위치를 누르면 불이 켜진다(순서 자유)', () => {
    let st = ready();
    st = put(st, 'p0', SWITCHES.B.s - 0.9, SWITCHES.B.t);
    st = put(st, 'p1', SWITCHES.A.s - 0.9, SWITCHES.A.t);
    let r = run(st, { p0: press }, 0.05);
    expect(r.events.find((e) => e.type === 'switch')).toMatchObject({ id: 'B', first: true });
    expect(timerLeft(r.state)).toBeGreaterThan(0.9);
    expect(r.state.window).toBe(4);
    expect(planAction(r.state, 'p0').kind).toBe('none');
    r = run(r.state, {}, 3);
    r = run(r.state, { p1: press }, 0.05);
    expect(r.state.complete).toBe(true);
    expect(r.events.filter((e) => e.type === 'complete').length).toBe(1);
  });
  it('시간이 지나면 스위치 쌍만 풀리고 고친 것은 그대로', () => {
    let st = put(ready(), 'p0', SWITCHES.A.s - 0.9, SWITCHES.A.t);
    let r = run(st, { p0: press }, 0.05);
    r = run(r.state, {}, SWITCH_WINDOW.coop + 0.2);
    expect(r.events.some((e) => e.type === 'timeout')).toBe(true);
    expect(r.state.switches).toEqual({ A: false, B: false });
    expect(r.state.timerAt).toBeNull();
    expect(r.state.bulb && r.state.plugged).toBe(true);
    expect(progressOf(r.state)).toEqual({ fixed: 10, powered: true });
    st = put(r.state, 'p1', SWITCHES.B.s - 0.9, SWITCHES.B.t);
    r = run(st, { p0: press }, 0.05);
    r = run(r.state, { p1: press }, 0.05);
    expect(r.state.complete).toBe(true);
  });
  it('1인 연습: 제한 시간은 max(12초, 왕복 + 3초)이고, 혼자 A를 누르고 트리를 돌아 B까지 걸어가 누를 수 있다', () => {
    expect(SWITCH_WINDOW.solo).toBe(Math.max(12, SOLO_ROUND_TRIP_SEC + 3));
    expect(SWITCH_WINDOW.solo).toBeGreaterThanOrEqual(12);
    expect(SOLO_ROUND_TRIP_SEC).toBeGreaterThan((2 * Math.abs(SWITCHES.B.t - SWITCHES.A.t)) / ELF_SPEED);
    let st = put(ready('solo'), 'p0', SWITCHES.A.s - 0.9, SWITCHES.A.t);
    expect(st.mode).toBe('solo');
    st = run(st, { p0: press }, 0.05).state;
    expect(st.switches.A).toBe(true);
    st = walk(st, 'p0', TREE.s - TREE.r - 1.4, TREE.t - 1, 8);
    st = walk(st, 'p0', TREE.s - TREE.r - 1.4, TREE.t + 1, 3);
    st = walk(st, 'p0', SWITCHES.B.s - 0.9, SWITCHES.B.t, 8);
    expect(timerLeft(st)).not.toBeNull();
    const r = run(st, { p0: press }, 0.05);
    expect(r.state.complete).toBe(true);
  });
});

describe('4장 길', () => {
  it('담장길 → 정원문 → 공구 창고 문 앞까지 걸어갈 수 있다(정원에 들어서면 한 번 알림)', async () => {
    const { GARDEN_WALL } = await import('../../src/data/chapter4');
    let st = createChapter4(['p0', 'p1']);
    const ev: string[] = [];
    for (const [s, t] of [[GARDEN_WALL.s - 1.5, 0], [GARDEN_WALL.s + 1.5, 0], [17.5, -1.8], [22, -5], [28.4, -7.0], [29.6, -8.6]] as [number, number][]) {
      const goal = W(s, t);
      for (let i = 0; i < 10 * 60; i++) {
        const p = st.players[0]!;
        const dx = goal.x - p.x, dz = goal.z - p.z;
        if (Math.hypot(dx, dz) < 0.15) break;
        const r = step(st, { p0: { ...idle, move: toScreen(dx, dz) } }, DT);
        st = r.state;
        ev.push(...r.events.map((e) => e.type));
      }
    }
    expect(ev.filter((e) => e === 'entered').length).toBe(1);
    expect(planAction(st, 'p0')).toEqual({ kind: 'hold', hold: 'push', key: '' });
  });
});

describe('4장 앞뒤 장면 시간표', () => {
  it('시작: 사진기 놓기 → 스위치까지 → 누름 → 깜박이다 만다 → 고개 젓기 → 대문 밖으로, 겹치지 않는다', async () => {
    const { TREE_INTRO: I } = await import('../../src/core/treePhoto');
    const order = [I.setCamera, I.toSwitch, I.press, I.flicker, I.shake, I.leave];
    for (let i = 1; i < order.length; i++) expect(order[i]![0]).toBeGreaterThanOrEqual(order[i - 1]![1] - 1e-9);
    expect(I.end).toBeGreaterThanOrEqual(I.leave[1]);
  });
  it('끝: 불 → 아이들 → 할머니 → 타이머 → 자리 비워 주기 → 다 같이 서기 → 찰칵 → 올해 사진 → 작년 사진 포개짐', async () => {
    const { TREE_END: E, treeEndBeat, PHOTO_LINE } = await import('../../src/core/treePhoto');
    expect(E.kidsIn[0]).toBeGreaterThanOrEqual(E.lights[1] - 0.5);
    expect(E.timer[0]).toBeGreaterThanOrEqual(E.grandmaIn[1]);
    expect(E.makeRoom[0]).toBeGreaterThanOrEqual(E.timer[1]); // 할머니가 돌아서는 순간 비워 준다
    expect(E.shutter).toBeGreaterThan(E.gather[0]);
    expect(E.overlay[0]).toBeGreaterThan(E.shutter);
    expect([2, 4.6, 7, 8.8, 11, 13.5, 16].map(treeEndBeat)).toEqual(['lights', 'kids', 'grandma', 'timer', 'pose', 'photo', 'overlay']);
    // 비워 준 뒤 가운데(할머니 자리)는 양옆 아이와 1 m 넘게 떨어진다
    const left = Math.max(...PHOTO_LINE.after.filter((t) => t < PHOTO_LINE.grandma));
    const right = Math.min(...PHOTO_LINE.after.filter((t) => t > PHOTO_LINE.grandma));
    expect(PHOTO_LINE.grandma - left).toBeGreaterThan(1);
    expect(right - PHOTO_LINE.grandma).toBeGreaterThan(1);
  });
});
