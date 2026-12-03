// 2장 재봉틀 운반 규칙. 실제 입력과 같은 "화면 기준 이동 + 행동 버튼"을 틱마다 넣어 시뮬레이션한다.
import { describe, expect, it } from 'vitest';
import { groundToScreen } from '../../src/core/screenSpace';
import {
  allPassed,
  CARRY_SPEED,
  createSewing,
  FREE_SPEED,
  gripPos,
  needsSwap,
  planAction,
  playerLeft,
  playerRejoined,
  step,
  STAMINA_DRAIN,
  STAMINA_MAX,
  STAMINA_WARN,
  type HandleIndex,
  type SewingEvent,
  type SewingInput,
  type SewingState,
} from '../../src/core/sewing';
import { CH2 } from '../../src/data/chapter2';
import { boxAtFence, climbPose, PUSH_SEC } from '../../src/core/sewing';
import { BOX_AT_FENCE_Z } from '../../src/data/chapter2';

const DT = 1 / 60;
const YAW = Math.PI / 4;
const idle: SewingInput = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };

class Sim {
  s: SewingState;
  events: SewingEvent[] = [];
  constructor(ids: string[], extendedRoute = false) {
    const initial = createSewing(ids);
    // 규칙만 보는 시험: 울타리문 장치(route)를 빼고 뒷골목 빈 눈밭에서 시작한다
    this.s = extendedRoute ? initial : { ...initial, route: undefined };
  }
  p(id: string) {
    return this.s.players.find((q) => q.id === id)!;
  }
  tick(inputs: Record<string, Partial<SewingInput>> = {}) {
    const full: Record<string, SewingInput> = {};
    for (const p of this.s.players) full[p.id] = { ...idle, ...inputs[p.id] };
    const r = step(this.s, full, DT);
    this.s = r.state;
    this.events.push(...r.events);
    return r.events;
  }
  press(id: string) {
    return this.tick({ [id]: { actionDown: true, actionHeld: true } });
  }
  count(type: SewingEvent['type']) {
    return this.events.filter((e) => e.type === type).length;
  }
  /** 맨몸 요정을 목표 지점까지 걷게 한다(화면 기준 입력으로) */
  walk(id: string, to: { x: number; z: number }, maxSec = 10) {
    for (let i = 0; i < maxSec / DT; i++) {
      const p = this.p(id);
      const dx = to.x - p.x, dz = to.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) return;
      const k = Math.min(1, d / (FREE_SPEED * DT)) / d;
      this.tick({ [id]: { move: groundToScreen({ x: dx * k, z: dz * k }, YAW) } });
    }
    throw new Error(`${id} could not reach ${JSON.stringify(to)} (at ${this.p(id).x.toFixed(2)}, ${this.p(id).z.toFixed(2)})`);
  }
  /** 두 운반자가 각자 자기 손잡이의 목표 위치로 걸어 상자를 목표 자세로 옮긴다 */
  carry(to: { x: number; z: number; yaw: number }, opts: { maxSec?: number; hold?: Partial<Record<HandleIndex, boolean>>; until?: () => boolean } = {}) {
    const maxSec = opts.maxSec ?? 20;
    for (let i = 0; i < maxSec / DT; i++) {
      if (opts.until?.()) return;
      const inputs: Record<string, Partial<SewingInput>> = {};
      let done = true;
      for (const h of [0, 1] as const) {
        const id = this.s.handles[h];
        if (!id) throw new Error('handle not held');
        const cur = gripPos(this.s.crate, h);
        const tgt = gripPos(to, h);
        const dx = tgt.x - cur.x, dz = tgt.z - cur.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.03 || opts.hold?.[h]) continue;
        done = false;
        const k = Math.min(1, d / (CARRY_SPEED * DT)) / d;
        inputs[id] = { move: groundToScreen({ x: dx * k, z: dz * k }, YAW) };
      }
      if (done) return;
      this.tick(inputs);
    }
    if (opts.until) return;
    throw new Error(`crate could not reach ${JSON.stringify(to)} (at ${JSON.stringify(this.s.crate)})`);
  }
}

describe('재봉틀 들기', () => {
  it('손잡이 하나만 잡으면 들리지 않고, 둘 다 잡으면 들린다', () => {
    const sim = new Sim(['a', 'b']);
    sim.walk('a', gripPos(sim.s.crate, 0));
    sim.press('a');
    expect(sim.s.handles).toEqual(['a', null]);
    expect(sim.s.crate.lifted).toBe(false);
    sim.walk('b', gripPos(sim.s.crate, 1));
    sim.press('b');
    expect(sim.s.crate.lifted).toBe(true);
    expect(sim.count('lift')).toBe(1);
  });

  it('같은 방향으로 밀면 이동, 한쪽이 멈추고 다른 쪽만 밀면 멈춘 손잡이를 축으로 돈다', () => {
    const sim = new Sim(['a', 'b']);
    sim.walk('a', gripPos(sim.s.crate, 0));
    sim.press('a');
    sim.walk('b', gripPos(sim.s.crate, 1));
    sim.press('b');
    const up = groundToScreen({ x: 0, z: -1 }, YAW);
    const z0 = sim.s.crate.z;
    for (let i = 0; i < 30; i++) sim.tick({ a: { move: up }, b: { move: up } });
    expect(sim.s.crate.z).toBeCloseTo(z0 - CARRY_SPEED * 0.5, 1);
    expect(sim.s.crate.yaw).toBeCloseTo(Math.PI / 2, 6);
    // 피벗: a는 멈추고 b만 아래(카메라 쪽)로
    const pivot = gripPos(sim.s.crate, 0);
    const down = groundToScreen({ x: 0, z: 1 }, YAW);
    for (let i = 0; i < 30; i++) sim.tick({ b: { move: down } });
    const after = gripPos(sim.s.crate, 0);
    expect(after.x).toBeCloseTo(pivot.x, 6);
    expect(after.z).toBeCloseTo(pivot.z, 6);
    expect(sim.s.crate.yaw).not.toBeCloseTo(Math.PI / 2, 2);
  });

  it('한 사람이 긴 축 방향으로 혼자 끌어도 상자는 따라오지 않는다', () => {
    const sim = new Sim(['a', 'b']);
    sim.walk('a', gripPos(sim.s.crate, 0));
    sim.press('a');
    sim.walk('b', gripPos(sim.s.crate, 1));
    sim.press('b');
    const before = { ...sim.s.crate };
    const right = groundToScreen({ x: 1, z: 0 }, YAW); // 긴 축(+x) 방향
    for (let i = 0; i < 60; i++) sim.tick({ b: { move: right } });
    expect(sim.s.crate.x).toBeCloseTo(before.x, 6);
    expect(sim.s.crate.z).toBeCloseTo(before.z, 6);
  });
});

/** 둘이 상자 뒤에서 E를 눌러 함께 한 번 민다 */
function pushTogether(sim: Sim, a: string, b: string) {
  const r = () => sim.s.route!;
  const box = r().box;
  sim.walk(a, { x: box.x - 0.37, z: box.z + 0.85 });
  sim.walk(b, { x: box.x + 0.37, z: box.z + 0.85 });
  expect(planAction(sim.s, a).kind).toBe('push');
  sim.press(a);
  expect(r().brace.map((x) => x.id)).toEqual([a]);
  for (let i = 0; i < 10; i++) sim.tick();
  expect(r().box).toEqual(box); // 혼자서는 안 밀린다(손을 대고 친구를 기다린다)
  expect(planAction(sim.s, b).kind).toBe('push');
  sim.press(b);
  expect(r().push).not.toBeNull();
  for (let i = 0; i < (PUSH_SEC + 0.05) / DT; i++) sim.tick();
  expect(r().push).toBeNull();
}

/** 2장: 둘이 나무 상자를 울타리 앞으로 밀고 → a가 넘어가고 → b가 화분 밑 열쇠를 찾아 던지면 → a가 받아 자물쇠에 꽂는다 */
function openGate(sim: Sim) {
  const r = () => sim.s.route!;
  for (let n = 0; n < 5 && !boxAtFence(r()); n++) {
    const z0 = r().box.z;
    pushTogether(sim, 'a', 'b');
    expect(r().box.z).toBeLessThan(z0 - 0.3);
  }
  expect(boxAtFence(r())).toBe(true);
  expect(r().box.z).toBe(BOX_AT_FENCE_Z);
  expect(sim.count('boxPushed')).toBeGreaterThanOrEqual(3);
  // 상자를 밟고 담을 넘는다
  sim.walk('a', { x: r().box.x, z: r().box.z + 0.85 });
  expect(planAction(sim.s, 'a').kind).toBe('climb');
  sim.press('a');
  for (let i = 0; i < (CH2.climbSec + 0.1) / DT; i++) sim.tick();
  expect(sim.p('a').z).toBeLessThan(CH2.fence.z);
  sim.walk('a', { x: -1.6, z: CH2.fence.z - 1.4 });
  // b: 화분 밑에서 열쇠를 찾는다
  sim.walk('b', { x: CH2.keyPot.x - 0.7, z: CH2.keyPot.z + 0.2 });
  expect(planAction(sim.s, 'b').kind).toBe('search');
  sim.press('b');
  expect(r().key).toEqual({ at: 'held', id: 'b' });
  expect(planAction(sim.s, 'b').kind).toBe('throwKey');
  // 울타리 앞에서 a 쪽을 보고 던지면 a가 받는다
  sim.walk('b', { x: -1.6, z: CH2.fence.z + 1.3 });
  sim.walk('b', { x: -1.6, z: CH2.fence.z + 1.2 }); // 위(문 쪽)를 보게
  sim.press('b');
  expect(r().key.at).toBe('flying');
  for (let i = 0; i < (CH2.keyThrow.sec + 0.05) / DT; i++) sim.tick();
  expect(r().key).toEqual({ at: 'held', id: 'a' });
  expect(sim.count('keyCaught')).toBe(1);
  // a: 자물쇠 앞에서 열쇠를 꽂아 돌리면 문이 열린다
  sim.walk('a', { x: CH2.lock.x + 0.1, z: CH2.lock.standZ - 0.2 });
  expect(planAction(sim.s, 'a').kind).toBe('unlock');
  sim.press('a');
  expect(r().gateOpen).toBe(false);
  for (let i = 0; i < (CH2.unlockSec * CH2.unlockOpen + 0.05) / DT; i++) sim.tick();
  expect(r().gateOpen).toBe(true);
  for (let i = 0; i < CH2.unlockSec / DT; i++) sim.tick();
  expect(r().unlock).toBeNull();
  expect(r().key.at).toBe('lock');
  expect(sim.count('gateOpened')).toBe(1);
}

describe('2장 울타리문: 둘이 미는 나무 상자 · 담 넘기 · 화분 밑 열쇠 던지기 · 자물쇠', () => {
  it('둘이 밀고 넘어가 열쇠를 받아 꽂으면 문이 열린다', () => {
    const sim = new Sim(['a', 'b'], true);
    expect(sim.s.route!.gateOpen).toBe(false);
    openGate(sim);
  });

  it('닫힌 문은 맨몸으로도 못 지나고, 상자가 울타리에 붙지 않으면 넘을 수 없다', () => {
    const sim = new Sim(['a', 'b'], true);
    sim.walk('a', { x: 0.9, z: CH2.fence.z + 1.6 });
    expect(planAction(sim.s, 'a').kind).toBe('none');
    expect(() => sim.walk('a', { x: 0, z: CH2.fence.z - 1 }, 2)).toThrow();
    sim.walk('b', { x: CH2.climbBox.x, z: CH2.climbBox.z + 0.95 });
    expect(planAction(sim.s, 'b').kind).not.toBe('climb');
  });

  it('걸어서 부딪히면 상자는 그대로고, 손을 댄 채 걸으면 손을 뗀다', () => {
    const sim = new Sim(['a', 'b'], true);
    sim.walk('a', { x: CH2.climbBox.x, z: CH2.climbBox.z + 1.0 });
    const before = { ...sim.s.route!.box };
    const up = groundToScreen({ x: 0, z: -1 }, YAW);
    for (let i = 0; i < 2 / DT; i++) sim.tick({ a: { move: up } });
    expect(sim.s.route!.box).toEqual(before);
    sim.press('a');
    expect(sim.s.route!.brace.length).toBe(1);
    sim.tick({ a: { move: groundToScreen({ x: 0, z: 1 }, YAW) } });
    expect(sim.s.route!.brace.length).toBe(0);
    expect(sim.count('boxPushed')).toBe(0);
  });

  it('옆에서 둘이 밀면 옆으로, 한 면에는 둘까지만 손을 댄다', () => {
    const sim = new Sim(['a', 'b', 'c'], true);
    const B = CH2.climbBox;
    sim.walk('a', { x: B.x + B.hx + 0.4, z: B.z - 0.3 });
    sim.press('a');
    sim.walk('b', { x: B.x + B.hx + 0.4, z: B.z + 0.3 });
    sim.walk('c', { x: B.x + B.hx + 0.55, z: B.z + 1.2 });
    sim.walk('c', { x: B.x + B.hx + 0.45, z: B.z + 0.5 }, 3);
    sim.press('b');
    for (let i = 0; i < (PUSH_SEC + 0.05) / DT; i++) sim.tick();
    expect(sim.s.route!.box.x).toBeLessThan(B.x - 0.3);
    expect(sim.s.route!.box.z).toBeCloseTo(B.z, 6);
  });

  it('혼자 남으면(친구 연결 끊김) 혼자서도 민다', () => {
    const sim = new Sim(['a', 'b'], true);
    sim.s = { ...sim.s, players: sim.s.players.map((p) => (p.id === 'b' ? { ...p, connected: false } : p)) };
    sim.walk('a', { x: CH2.climbBox.x, z: CH2.climbBox.z + 0.85 });
    sim.press('a');
    for (let i = 0; i < (PUSH_SEC + 0.05) / DT; i++) sim.tick();
    expect(sim.s.route!.box.z).toBeLessThan(CH2.climbBox.z - 0.3);
  });

  it('담 넘기 경로는 상자 위를 지나 울타리 위로 넘어가 안쪽에 내려선다(되돌아 나오기도)', () => {
    const c = { id: 'a', t: 0, fx: -3.4, fz: 20.2, tx: -3.4, tz: CH2.fence.z - 0.85, bx: -3.4, bz: BOX_AT_FENCE_Z, out: false };
    const at = (t: number) => climbPose({ ...c, t });
    expect(at(0.36).y).toBeCloseTo(CH2.climbBox.h, 6);
    expect(at(0.36).z).toBeGreaterThan(CH2.fence.z);
    expect(at(0.64).y).toBeGreaterThan(1.0);
    expect(at(0.64).z).toBeCloseTo(CH2.fence.z, 6);
    expect(at(1).z).toBeCloseTo(c.tz, 6);
    expect(at(1).y).toBe(0);
    for (let t = 0; t <= 1; t += 0.01) {
      const p = at(t);
      if (Math.abs(p.z - CH2.fence.z) < CH2.fence.t / 2 + 0.05) expect(p.y).toBeGreaterThan(0.85);
    }
    const back = { ...c, fz: CH2.fence.z - 0.6, tz: BOX_AT_FENCE_Z + 0.9, out: true };
    expect(climbPose({ ...back, t: 0.46 }).y).toBeGreaterThan(1.0);
    expect(climbPose({ ...back, t: 0.66 }).y).toBeCloseTo(CH2.climbBox.h, 6);
    expect(climbPose({ ...back, t: 1 }).z).toBeCloseTo(back.tz, 6);
  });

  it('열쇠를 든 요정은 담을 못 타고 재봉틀도 못 잡으며, 아무도 없는 쪽으로 던지면 땅에 떨어져 다시 줍는다', () => {
    const sim = new Sim(['a', 'b'], true);
    sim.walk('b', { x: CH2.keyPot.x - 0.7, z: CH2.keyPot.z + 0.2 });
    sim.press('b');
    sim.walk('b', gripPos(sim.s.crate, 1));
    expect(planAction(sim.s, 'b').kind).toBe('throwKey');
    // a는 멀리 뒤쪽에: 오른쪽(+x)으로 던지면 빈 땅에 떨어진다
    sim.walk('a', { x: -4.5, z: 25 });
    sim.walk('b', { x: 1.5, z: 21.5 });
    sim.walk('b', { x: 1.6, z: 21.5 });
    sim.press('b');
    for (let i = 0; i < (CH2.keyThrow.sec + 0.05) / DT; i++) sim.tick();
    const k = sim.s.route!.key;
    expect(k.at).toBe('ground');
    if (k.at !== 'ground') return;
    expect(k.x).toBeGreaterThan(3);
    sim.walk('a', { x: k.x + 0.45, z: k.z + 0.2 }, 15);
    expect(planAction(sim.s, 'a').kind).toBe('pickKey');
    sim.press('a');
    expect(sim.s.route!.key).toEqual({ at: 'held', id: 'a' });
  });
});

describe('§3.2 두 사람 운반: 울타리문 → 지그재그 뒷마당 → ㄱ자 통로 → 작업실 → 작업대', () => {
  it('좁은 울타리문은 가로로는 못 지나고 세로로 돌려야 지나간다', () => {
    const sim = new Sim(['a', 'b'], true);
    openGate(sim);
    sim.walk('a', { x: 0, z: CH2.fence.z - 1.2 });
    sim.walk('a', { x: 0, z: CH2.fence.z + 1.2 });
    sim.walk('a', { x: 2.6, z: 20.2 });
    sim.walk('a', gripPos(sim.s.crate, 1));
    sim.press('a');
    sim.walk('b', { x: -1.6, z: 21 });
    sim.walk('b', gripPos(sim.s.crate, 0));
    sim.press('b');
    expect(sim.s.crate.lifted).toBe(true);
    // 가로 그대로 밀면 문 앞에서 막힌다
    sim.carry({ x: 0, z: CH2.fence.z - 0.6, yaw: Math.PI / 2 }, { maxSec: 4, until: () => false });
    expect(sim.s.crate.z).toBeGreaterThan(CH2.fence.z + 0.3);
    // 세로로 돌리면 지나간다
    sim.carry({ x: 0, z: 21.0, yaw: Math.PI });
    sim.carry({ x: 0, z: 16.6, yaw: Math.PI });
    expect(sim.s.crate.z).toBeLessThan(CH2.fence.z - 1);
  });

  it('두 사람이 요리조리 몸을 돌려 지그재그 마당과 ㄱ자 통로를 지나 작업대에 내려놓는다', () => {
    const sim = new Sim(['a', 'b'], true);
    openGate(sim);
    sim.walk('a', { x: 0, z: CH2.fence.z - 1.2 });
    sim.walk('a', { x: 0, z: CH2.fence.z + 1.2 });
    sim.walk('a', { x: 2.6, z: 20.2 });
    sim.walk('a', gripPos(sim.s.crate, 1));
    sim.press('a');
    sim.walk('b', { x: -1.6, z: 21 });
    sim.walk('b', gripPos(sim.s.crate, 0));
    sim.press('b');
    const way: { x: number; z: number; yaw: number }[] = [
      { x: 0, z: 21.0, yaw: Math.PI },
      { x: 0, z: 16.6, yaw: Math.PI },
      { x: -1.4, z: 16.2, yaw: Math.PI },
      { x: -1.4, z: 12.4, yaw: Math.PI },
      { x: 2.9, z: 12.4, yaw: Math.PI },
      { x: 2.9, z: 4.2, yaw: Math.PI },
      { x: 1.9, z: 3.25, yaw: -Math.PI / 2 },
      { x: 1.15, z: 3.25, yaw: -Math.PI / 2 },
      // 두 번째 모퉁이: 앞 사람이 덧문으로 고개를 돌리고 뒷사람이 따라 돈다
      { x: 0.75, z: 2.6, yaw: -2.2 },
      { x: 0.25, z: 1.4, yaw: -2.75 },
      { x: 0, z: 0.6, yaw: Math.PI },
      { x: 0, z: -3.6, yaw: Math.PI },
      { x: 0, z: -7.6, yaw: Math.PI },
      { x: CH2.bench.x, z: CH2.bench.z, yaw: CH2.bench.yaw },
    ];
    for (const w of way) {
      // 오래 들면 지치므로 구간마다 내려놓고 쉬었다가 다시 든다(아이들도 그렇게 한다)
      sim.carry(w, { maxSec: 25 });
      if (w !== way[way.length - 1]) {
        if (Math.min(...sim.s.players.map((p) => p.stamina)) < 55) {
          const holders = [...sim.s.handles] as string[];
          sim.press(holders[0]!);
          sim.press(holders[1]!);
          for (let i = 0; i < 3 / DT; i++) sim.tick();
          sim.press(holders[0]!);
          sim.press(holders[1]!);
          expect(sim.s.crate.lifted).toBe(true);
        }
      }
    }
    expect(sim.s.space).toBe('workshop');
    sim.press(sim.s.handles[0]!);
    expect(sim.s.delivered).toBe(true);
    expect(sim.count('exhausted')).toBe(0);
  });

  it('맨몸 요정이 먼저 넘으면 작은 대기 구역까지만 가고, 친구가 넘을 때까지 확정하지 않는다', () => {
    const sim = new Sim(['a', 'b'], true);
    sim.s = { ...sim.s, players: sim.s.players.map((p, i) => ({ ...p, x: i ? 0.5 : -0.5, z: 0.8 })) };
    sim.walk('a', { x: -0.5, z: -3.0 });
    expect(() => sim.walk('a', { x: -0.5, z: CH2.waitZ - 1 }, 2)).toThrow();
    expect(sim.s.space).toBe('yard');
    expect(allPassed(sim.s)).toBe(false);
  });

  it('재봉틀이 아직 뒤뜰에 있으면 팀원이 모두 넘어도 확정하지 않는다', () => {
    const sim = new Sim(['a', 'b'], true);
    sim.s = { ...sim.s, players: sim.s.players.map((p, i) => ({ ...p, x: i ? 0.5 : -0.5, z: 0.8 })) };
    sim.walk('a', { x: -0.5, z: -3.0 });
    sim.walk('b', { x: 0.5, z: -3.0 });
    expect(sim.s.space).toBe('yard');
    expect(sim.count('spaceCommitted')).toBe(0);
  });
});

describe('체력·교대(3~4인)', () => {
  function lifted(ids: string[]) {
    const sim = new Sim(ids);
    sim.walk(ids[0]!, gripPos(sim.s.crate, 0));
    sim.press(ids[0]!);
    sim.walk(ids[1]!, gripPos(sim.s.crate, 1));
    sim.press(ids[1]!);
    return sim;
  }

  it('무게를 든 사람만 체력이 줄고, 25% 이하면 교대 표시', () => {
    const sim = lifted(['a', 'b', 'c']);
    const toWarn = (STAMINA_MAX - STAMINA_WARN) / STAMINA_DRAIN;
    for (let i = 0; i < (toWarn - 1) / DT; i++) sim.tick();
    expect(needsSwap(sim.s, sim.p('a'))).toBe(false);
    for (let i = 0; i < 1.5 / DT; i++) sim.tick();
    expect(sim.p('a').stamina).toBeLessThanOrEqual(STAMINA_WARN);
    expect(needsSwap(sim.s, sim.p('a'))).toBe(true);
    expect(sim.p('c').stamina).toBe(STAMINA_MAX);
  });

  it('쉬던 요정이 잡힌 손잡이에서 행동하면 상자는 들린 채 소유권이 넘어간다(복제 없음)', () => {
    const sim = lifted(['a', 'b', 'c']);
    for (let i = 0; i < ((STAMINA_MAX - STAMINA_WARN) / STAMINA_DRAIN + 0.5) / DT; i++) sim.tick();
    const g = gripPos(sim.s.crate, 0);
    sim.walk('c', { x: g.x - 0.75, z: g.z });
    expect(planAction(sim.s, 'c')).toEqual({ kind: 'handover', handle: 0 });
    sim.press('c');
    expect(sim.s.handles).toEqual(['c', 'b']);
    expect(sim.p('a').holding).toBeNull();
    expect(sim.s.crate.lifted).toBe(true);
    expect(sim.s.players.filter((p) => p.holding !== null)).toHaveLength(2);
    expect(sim.count('handover')).toBe(1);
  });

  it('두 요정이 같은 틱에 같은 손잡이를 넘겨받으려 하면 한 명만 된다', () => {
    const sim = lifted(['a', 'b', 'c', 'd']);
    const g = gripPos(sim.s.crate, 0);
    sim.walk('c', { x: g.x - 0.75, z: g.z });
    sim.walk('d', { x: g.x - 0.3, z: g.z + 0.75 });
    sim.tick({ c: { actionDown: true }, d: { actionDown: true } });
    expect(sim.count('handover')).toBe(1);
    expect(sim.s.handles[0]).toBe('c'); // ID 순서로 먼저 처리된 c만
    const holders = sim.s.players.filter((p) => p.holding !== null).map((p) => p.id).sort();
    expect(holders).toHaveLength(2);
    expect(new Set(sim.s.handles).size).toBe(2);
    // 손잡이 하나에 한 명, 한 사람은 손잡이 하나
    for (const p of sim.s.players) if (p.holding !== null) expect(sim.s.handles[p.holding]).toBe(p.id);
  });

  it('체력이 0이면 그 자리에 조심히 내려놓고, 내려놓으면 회복한다', () => {
    const sim = lifted(['a', 'b']);
    for (let i = 0; i < (STAMINA_MAX / STAMINA_DRAIN + 1) / DT; i++) sim.tick();
    expect(sim.count('exhausted')).toBeGreaterThanOrEqual(1);
    expect(sim.s.crate.lifted).toBe(false);
    const st = sim.p('a').stamina;
    for (let i = 0; i < 1 / DT; i++) sim.tick();
    expect(sim.p('a').stamina).toBeGreaterThan(st);
  });

  it('운반자 연결이 끊기면 손잡이를 놓고 상자는 그 자리에 남는다', () => {
    const sim = lifted(['a', 'b']);
    const at = { ...sim.s.crate };
    const r = playerLeft(sim.s, 'a');
    expect(r.state.handles).toEqual([null, 'b']);
    expect(r.state.crate.lifted).toBe(false);
    expect(r.state.crate.x).toBe(at.x);
    expect(r.state.players.find((p) => p.id === 'a')!.connected).toBe(false);
  });

  it('다시 들어온 요정은 손잡이 없이 되살아나고, 팀이 작업실로 넘어갔으면 작업실 안전 위치에 선다', () => {
    const sim = lifted(['a', 'b']);
    let st = playerLeft(sim.s, 'a').state;
    st = playerRejoined(st, 'a');
    const a = st.players.find((p) => p.id === 'a')!;
    expect(a.connected).toBe(true);
    expect(a.holding).toBeNull();
    // 작업실 확정 뒤 뒤뜰에 남아 있던 요정
    st = playerLeft(st, 'a').state;
    st = { ...st, space: 'workshop', transition: 1 };
    st = playerRejoined(st, 'a');
    expect(st.players.find((p) => p.id === 'a')!.z).toBeLessThan(CH2.boundaryZ);
    expect(st.space).toBe('workshop');
    expect(st.transition).toBe(1); // 공간 확정을 다시 하지 않는다
  });
});
