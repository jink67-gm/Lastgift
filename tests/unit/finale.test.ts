import { describe, expect, it } from 'vitest';
import { RUDOLPH_GRAZE, RUDOLPH_HITCH, RUDOLPH_IDS } from '../../src/data/rudolph';
import { createFinale, leave, planAction, prepDone, rudolphAt, santaAt, stageOf, step, type FinaleEvent, type FinaleState } from '../../src/core/finale';
import { BAG, BELLS_AT, CRAFT, GIFT_BOX, GLOBE_SAFE, HOOK, PHOTO_PLAY, PREP_HOLD, RUNNER_SNOW, SACK, SANTA_AWAY, SANTA_SPOT, SCRAPS, STOCKING, WRAP_SIDES } from '../../src/data/finale';

const DT = 1 / 60;
const idle = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
const press = { ...idle, actionDown: true };
const at = (st: FinaleState, id: string, x: number, z: number): FinaleState => ({ ...st, players: st.players.map((p) => (p.id === id ? { ...p, x, z } : p)) });
function act(st: FinaleState, ids: string[]): { state: FinaleState; events: FinaleEvent[] } {
  return step(st, Object.fromEntries(ids.map((i) => [i, press])), DT);
}
const SETUP = { spots: [{ x: 1, z: 8 }, { x: 3, z: 8 }], santa: { x: 2, z: 7.6 }, tripod: { x: 1, z: 15 } };
const two = () => createFinale(5, [{ id: 'p0', x: 0, z: 0, facing: 0 }, { id: 'p1', x: 1, z: 0, facing: 0 }], null, SETUP);
const hold = { ...idle, actionHeld: true };
/** 꾹 누르기: 첫 틱 누름 → sec초 동안 계속 누름 */
function holdFor(st: FinaleState, ids: string[], sec: number): { state: FinaleState; events: FinaleEvent[] } {
  const all: FinaleEvent[] = [];
  let r = step(st, Object.fromEntries(ids.map((i) => [i, { ...press, actionHeld: true }])), DT);
  all.push(...r.events);
  for (let t = 0; t < sec; t += DT) {
    r = step(r.state, Object.fromEntries(ids.map((i) => [i, hold])), DT);
    all.push(...r.events);
  }
  return { state: r.state, events: all };
}
/** 출발 준비를 끝낸 상태(방울·눈덩이 둘·고삐·자루) */
function prepared(st: FinaleState): FinaleState {
  st = at(st, 'p0', BELLS_AT.x, BELLS_AT.z + 0.6);
  st = act(st, ['p0']).state;
  st = at(st, 'p0', HOOK.x, HOOK.z + 0.7);
  st = holdFor(st, ['p0'], PREP_HOLD.hang + 0.1).state;
  for (const r of RUNNER_SNOW) {
    st = at(st, 'p0', r.x - 0.6, r.z + 0.5);
    st = holdFor(st, ['p0'], PREP_HOLD.brush + 0.1).state;
  }
  for (const id of RUDOLPH_IDS) {
    st = at(st, 'p0', RUDOLPH_GRAZE[id].x - 1.1, RUDOLPH_GRAZE[id].z + 0.4);
    st = holdFor(st, ['p0'], PREP_HOLD.rein + 0.1).state;
  }
  st = at(st, 'p0', SACK.x - 0.4, SACK.z + 0.9);
  st = at(st, 'p1', SACK.x + 0.5, SACK.z + 0.9);
  return holdFor(st, ['p0', 'p1'], PREP_HOLD.lift + 0.1).state;
}

describe('5장 출발 준비', () => {
  it('방울을 주워 고리 앞에서 꾹(1초) 누르면 걸린다. 눈덩이 둘은 꾹 눌러 턴다', () => {
    let st = at(two(), 'p0', BELLS_AT.x, BELLS_AT.z + 0.6);
    expect(planAction(st, 'p0').kind).toBe('pick');
    st = act(st, ['p0']).state;
    expect(st.items[0]!.carriedBy).toBe('p0');
    // 고리에서 멀면 내려놓기
    expect(planAction(st, 'p0').kind).toBe('drop');
    st = at(st, 'p0', HOOK.x, HOOK.z + 0.7);
    expect(planAction(st, 'p0')).toMatchObject({ kind: 'hold', hold: 'hang' });
    // 짧게 누르면 안 걸린다
    let r = holdFor(st, ['p0'], 0.4);
    r = step(r.state, { p0: idle }, DT);
    expect(r.state.bellsHung).toBe(false);
    r = holdFor(r.state, ['p0'], PREP_HOLD.hang + 0.1);
    expect(r.events).toContainEqual({ type: 'hung', playerId: 'p0' });
    expect(r.state.bellsHung).toBe(true);
    expect(r.state.items).toEqual([]);
    st = r.state;
    const ra = RUNNER_SNOW[0]!;
    st = at(st, 'p0', ra.x - 0.6, ra.z + 0.5);
    expect(planAction(st, 'p0')).toMatchObject({ kind: 'hold', hold: 'brush', key: ra.id });
    r = holdFor(st, ['p0'], PREP_HOLD.brush + 0.1);
    expect(r.state.brushed).toEqual([ra.id]);
  });
  it('빈 자루는 둘이 함께 꾹 눌러야 실린다(혼자 누르면 안 찬다). 실으면 양말이 보이고 들여다볼 수 있다', () => {
    let st = at(two(), 'p0', SACK.x - 0.4, SACK.z + 0.9);
    expect(planAction(st, 'p0')).toMatchObject({ kind: 'hold', hold: 'lift' });
    // 자루가 양말을 가리고 있다: 양말 앞에서도 들여다보기 없음
    expect(planAction(at(st, 'p1', STOCKING.x, STOCKING.z + 0.7), 'p1').kind).not.toBe('peek');
    let r = holdFor(st, ['p0'], 3);
    expect(r.state.sackLoaded).toBe(false);
    st = at(r.state, 'p1', SACK.x + 0.5, SACK.z + 0.9);
    r = holdFor(st, ['p0', 'p1'], PREP_HOLD.lift + 0.1);
    expect(r.events.map((e) => e.type)).toContain('loaded');
    st = at(r.state, 'p1', STOCKING.x + 0.2, STOCKING.z + 0.8);
    expect(planAction(st, 'p1').kind).toBe('peek');
  });
  it('풀 뜯는 루돌프 곁에서 꾹(1.4초) 누르면 고삐를 매고, 그 루돌프는 썰매 앞에 선다. 두 마리 다 매야 준비가 끝난다', () => {
    const ga = RUDOLPH_GRAZE.a;
    let st = at(two(), 'p1', ga.x - 1.1, ga.z + 0.4);
    expect(rudolphAt(st, 'a')).toEqual(ga);
    expect(planAction(st, 'p1')).toMatchObject({ kind: 'hold', hold: 'rein', key: 'a' });
    let r = holdFor(st, ['p1'], 0.6);
    r = step(r.state, { p1: idle }, DT);
    expect(r.state.reined).toEqual([]);
    r = holdFor(r.state, ['p1'], PREP_HOLD.rein + 0.1);
    expect(r.events).toContainEqual({ type: 'reined', playerId: 'p1', id: 'a' });
    expect(rudolphAt(r.state, 'a')).toEqual(RUDOLPH_HITCH.a);
    expect(rudolphAt(r.state, 'b')).toEqual(RUDOLPH_GRAZE.b);
    // 한 마리만 빼고 다 했으면 아직 준비 중
    const almost = { ...prepared(two()), reined: ['a' as const] };
    expect(prepDone(almost)).toBe(false);
    expect(prepDone(prepared(two()))).toBe(true);
  });
  it('혼자면 자루도 혼자 싣는다', () => {
    let st = createFinale(5, [{ id: 'p0', x: SACK.x - 0.4, z: SACK.z + 0.9, facing: 0 }], null, SETUP);
    st = holdFor(st, ['p0'], PREP_HOLD.lift + 0.1).state;
    expect(st.sackLoaded).toBe(true);
  });
});

describe('5장 빈 양말 → 산타 선물 만들기', () => {
  /** 준비를 다 하고 둘 다 양말을 본 상태 */
  const checked = () => ({ ...prepared(two()), peeked: ['p0', 'p1'] });
  /** 조각 넷을 가방에서 상자로(p0 혼자 나른다) */
  function fill(st: FinaleState): FinaleState {
    for (let i = 0; i < SCRAPS.length; i++) {
      st = at(st, 'p0', BAG.x, BAG.z + 0.8);
      st = act(st, ['p0']).state;
      st = at(st, 'p0', GIFT_BOX.x, GIFT_BOX.z + 0.9);
      st = act(st, ['p0']).state;
    }
    return st;
  }
  const sides = (st: FinaleState) => at(at(st, 'p0', WRAP_SIDES.L.x, WRAP_SIDES.L.z), 'p1', WRAP_SIDES.R.x, WRAP_SIDES.R.z);

  it('준비를 다 하고, 서로 다른 두 요정이 양말을 들여다봐야 선물 만들기를 시작한다', () => {
    let st = two();
    st = at(st, 'p0', BAG.x, BAG.z + 0.8);
    expect(planAction(st, 'p0').kind).toBe('notYet');
    st = prepared(st);
    expect(prepDone(st)).toBe(true);
    expect(stageOf(st)).toBe('prep'); // 양말을 아직 안 봤다
    expect(santaAt(st)).toEqual(SANTA_SPOT);
    st = at(st, 'p0', STOCKING.x + 0.2, STOCKING.z + 0.8);
    let r = act(st, ['p0']);
    expect(r.events).toContainEqual({ type: 'peek', playerId: 'p0', first: true });
    st = r.state;
    expect(planAction(st, 'p0').kind).not.toBe('peek'); // 이미 들여다봤다
    st = at(st, 'p1', STOCKING.x + 0.5, STOCKING.z + 0.8);
    r = act(st, ['p1']);
    expect(r.events.map((e) => e.type)).toContain('stockingChecked');
    st = r.state;
    expect(stageOf(st)).toBe('craft');
    expect(santaAt(st)).toEqual(SANTA_AWAY); // 산타는 썰매 뒤로
    st = at(st, 'p0', BAG.x, BAG.z + 0.8);
    expect(planAction(st, 'p0').kind).toBe('takeScrap');
  });

  it('가방에서 조각을 하나씩 꺼내 옆 상자에 넣는다. 넷 다 넣기 전엔 포장할 수 없다', () => {
    let st = at(checked(), 'p0', BAG.x, BAG.z + 0.8);
    let r = act(st, ['p0']);
    expect(r.events).toContainEqual({ type: 'scrapTaken', playerId: 'p0', scrap: 'crayon' });
    st = r.state;
    expect(st.craft.scraps.crayon).toBe('p0');
    expect(planAction(st, 'p0').kind).toBe('none'); // 든 채로 상자에서 멀면 아무것도
    st = at(st, 'p0', GIFT_BOX.x, GIFT_BOX.z + 0.9);
    r = act(st, ['p0']);
    expect(r.events).toContainEqual({ type: 'scrapIn', playerId: 'p0', scrap: 'crayon' });
    st = r.state;
    st = at(st, 'p1', WRAP_SIDES.R.x, WRAP_SIDES.R.z);
    expect(planAction(st, 'p1').kind).toBe('notYet');
    st = fill(st);
    expect(SCRAPS.every((k) => st.craft.scraps[k] === 'box')).toBe(true);
    expect(planAction(sides(st), 'p1')).toMatchObject({ kind: 'hold', hold: 'wrap', key: 'R' });
  });

  it('포장: 양옆을 함께 꾹 누르면 반듯하게 접힌다 → 리본을 함께 당기면 반듯한 나비 → 선물 완성(묶은 요정이 스노글로브를 든다)', () => {
    let st = sides(fill(checked()));
    let r = holdFor(st, ['p0', 'p1'], CRAFT.wrap + 0.1);
    expect(r.events.map((e) => e.type)).toContain('wrapped');
    expect(r.state.craft.crumpled).toBe(false);
    st = step(r.state, { p0: idle, p1: idle }, DT).state;
    expect(planAction(st, 'p0')).toEqual({ kind: 'pull', side: 'L' });
    r = act(st, ['p0']);
    expect(r.state.craft.bow).toBeNull();
    r = step(r.state, { p0: idle, p1: press }, DT);
    expect(r.events).toContainEqual({ type: 'tied', neat: true });
    expect(r.events).toContainEqual({ type: 'opened', playerId: 'p1' });
    expect(r.state.globe?.holder).toBe('p1');
    expect(stageOf(r.state)).toBe('photo');
  });

  it('망쳐도 완성된다: 한쪽만 오래 누르면 포장지가 구겨지고, 리본을 늦게 당기면 한쪽만 큰 나비', () => {
    let st = sides(fill(checked()));
    let r = holdFor(st, ['p0'], CRAFT.wrinkle + 0.1);
    expect(r.events.map((e) => e.type)).toContain('crumpled');
    expect(r.state.craft.wrapped).toBe(false);
    r = holdFor(step(r.state, { p0: idle, p1: idle }, DT).state, ['p0', 'p1'], CRAFT.wrap + 0.1);
    expect(r.state.craft).toMatchObject({ wrapped: true, crumpled: true });
    st = step(r.state, { p0: idle, p1: idle }, DT).state;
    r = act(st, ['p0']);
    for (let t = 0; t < CRAFT.bow + 0.1; t += DT) r = step(r.state, { p0: idle, p1: idle }, DT);
    expect(r.state.craft.bow).toBe('lopsided');
    expect(r.state.opened).toBe(true);
    expect(r.state.globe?.holder).toBe('p0');
  });

  it('혼자면 한쪽만 눌러도 접히고, 한 번 당기면 묶인다. 나간 요정이 들던 조각은 가방으로', () => {
    let st = createFinale(5, [{ id: 'p0', x: 0, z: 0, facing: 0 }], null, SETUP);
    st = { ...st, bellsHung: true, brushed: RUNNER_SNOW.map((r) => r.id), reined: [...RUDOLPH_IDS], sackLoaded: true, peeked: ['p0'] };
    st = fill(st);
    st = at(st, 'p0', WRAP_SIDES.R.x, WRAP_SIDES.R.z);
    const r = holdFor(st, ['p0'], CRAFT.wrap + 0.1);
    expect(r.state.craft).toMatchObject({ wrapped: true, crumpled: false });
    const t = act(step(r.state, { p0: idle }, DT).state, ['p0']);
    expect(t.events).toContainEqual({ type: 'tied', neat: true });
    let two2 = at(checked(), 'p1', BAG.x, BAG.z + 0.8);
    two2 = act(two2, ['p1']).state;
    expect(leave(two2, 'p1').craft.scraps.crayon).toBe('bag');
  });
});

describe('5장 단체사진', () => {
  const ready = () => {
    let st = prepared(two());
    st = { ...st, peeked: ['p0', 'p1'], opened: true, opener: 'p0', globe: { holder: 'p0', x: 0, z: 0 } };
    return st;
  };
  it('삼각대 단추를 누르면 예약 → 시간이 다 됐을 때 모두 제자리면 찰칵', () => {
    let st = at(ready(), 'p0', SETUP.tripod.x, SETUP.tripod.z - 0.8);
    expect(planAction(st, 'p0').kind).toBe('timer');
    st = act(st, ['p0']).state;
    expect(st.timer).toBeCloseTo(PHOTO_PLAY.timer, 1);
    expect(planAction(st, 'p0').kind).toBe('none'); // 예약 중엔 다시 못 누른다
    st = at(st, 'p0', SETUP.spots[0]!.x, SETUP.spots[0]!.z);
    st = at(st, 'p1', SETUP.spots[1]!.x + 0.3, SETUP.spots[1]!.z);
    const r = step(st, {}, PHOTO_PLAY.timer + 0.1);
    expect(r.events).toContainEqual({ type: 'shot' });
    expect(r.state.shot).toBe(true);
    expect(stageOf(r.state)).toBe('done');
  });
  it('한 명이라도 자리에 없으면 찰칵 없이 다시(놓친 횟수만 는다)', () => {
    let st = at(ready(), 'p0', SETUP.tripod.x, SETUP.tripod.z - 0.8);
    st = act(st, ['p0']).state;
    st = at(st, 'p1', SETUP.spots[1]!.x, SETUP.spots[1]!.z);
    const r = step(st, {}, PHOTO_PLAY.timer + 0.1);
    expect(r.events).toContainEqual({ type: 'miss' });
    expect(r.state).toMatchObject({ shot: false, timer: null, misses: 1 });
  });
  it('나간 요정은 자리 판정에서 빠진다', () => {
    let st = at(ready(), 'p0', SETUP.tripod.x, SETUP.tripod.z - 0.8);
    st = act(st, ['p0']).state;
    st = at(st, 'p0', SETUP.spots[0]!.x, SETUP.spots[0]!.z);
    st = leave(st, 'p1');
    expect(step(st, {}, PHOTO_PLAY.timer + 0.1).state.shot).toBe(true);
  });
});

describe('6장 건네기', () => {
  it('스노글로브를 든 요정만, 산타 앞에서만 건넨다(자동 전달 없음)', () => {
    let st = createFinale(6, [{ id: 'p0', x: 0, z: 0, facing: 0 }, { id: 'p1', x: 1, z: 0, facing: 0 }], 'p1');
    // 안 든 요정은 산타 앞에서도 못 건넨다
    st = at(st, 'p0', SANTA_SPOT.x - 1.2, SANTA_SPOT.z + 0.6);
    expect(planAction(st, 'p0').kind).toBe('none');
    // 든 요정이 멀리 있으면 아무 일 없음, 서 있기만 해서는 건네지지 않는다
    st = step(st, { p1: idle }, 1).state;
    expect(st.delivered).toBe(false);
    st = at(st, 'p1', SANTA_SPOT.x - 1.2, SANTA_SPOT.z + 0.4);
    expect(planAction(st, 'p1').kind).toBe('deliver');
    const r = act(st, ['p1']);
    expect(r.events).toContainEqual({ type: 'deliver', playerId: 'p1' });
    expect(r.state.delivered).toBe(true);
  });
  it('든 요정이 나가면 스노글로브는 안전 지점에 남고, 다른 요정이 들어 건넬 수 있다', () => {
    let st = createFinale(6, [{ id: 'p0', x: 0, z: 0, facing: 0 }, { id: 'p1', x: 1, z: 0, facing: 0 }], 'p1');
    st = leave(st, 'p1');
    expect(st.globe).toEqual({ holder: null, x: GLOBE_SAFE.x, z: GLOBE_SAFE.z });
    st = at(st, 'p0', GLOBE_SAFE.x, GLOBE_SAFE.z + 0.6);
    expect(planAction(st, 'p0').kind).toBe('take');
    st = act(st, ['p0']).state;
    expect(st.globe!.holder).toBe('p0');
    st = at(st, 'p0', SANTA_SPOT.x - 1.2, SANTA_SPOT.z + 0.4);
    expect(act(st, ['p0']).state.delivered).toBe(true);
  });
});

describe('6장 끝 시간표', () => {
  it('건네기 → 들여다보기 → 기억 다섯(유나·수선집·콩이·트리·장갑, 겹치지 않음) → 내려놓기 → 뼈다귀(손을 뗀 뒤 처음) → 엄지', async () => {
    const { CH6_END: E, endingBeat } = await import('../../src/core/finaleScenes');
    expect(E.memories.map((m) => m.id)).toEqual(['yuna', 'tailor', 'kongi', 'tree', 'glove']);
    for (let i = 1; i < E.memories.length; i++) expect(E.memories[i]!.span[0]).toBeGreaterThanOrEqual(E.memories[i - 1]!.span[1]);
    // 뼈다귀는 기억이 다 끝나고 내려놓는 중에야 처음 보인다
    expect(E.boneReveal).toBeGreaterThan(E.memories[E.memories.length - 1]!.span[1]);
    expect(E.boneReveal).toBeGreaterThan(E.place[0]);
    expect([0.5, 2, 5, 10, 15, 20, 26, 31, 33, 35, 38, 42].map(endingBeat)).toEqual([
      'give', 'look', 'memory:yuna', 'memory:tailor', 'memory:kongi', 'memory:tree', 'memory:glove', 'settle', 'place', 'bone', 'thumb', 'done',
    ]);
    // 파일 이름이 영상 요청서와 같다
    for (const m of E.memories) expect(m.file).toMatch(/^ch6-memory-\d-[a-z]+\.mp4$/);
  });
});

describe('빈 양말 연출 시간표', () => {
  it('들어 올리기 → 들여다보기 → 거꾸로 흔들기 → 눈 마주침 → 산타 → 제자리, 차례대로 겹치지 않고 끝난다', async () => {
    const { CH5_STOCKING, stockingBeat } = await import('../../src/core/finaleScenes');
    const seen: string[] = [];
    for (let t = 0; t <= CH5_STOCKING.end + 0.1; t += 0.05) {
      const b = stockingBeat(t);
      if (seen[seen.length - 1] !== b) seen.push(b);
    }
    expect(seen).toEqual(['close', 'lift', 'peek', 'shake', 'eyes', 'santa', 'back', 'done']);
  });
});
