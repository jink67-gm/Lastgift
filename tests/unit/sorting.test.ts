// 0장 선물 분류 규칙. 실제 입력과 같은 "화면 기준 이동 + 행동"을 틱마다 넣는다.
// 먼 거리는 시험을 짧게 하려고 상태에서 요정 위치를 옮겨 놓고 시작한다(이동 규칙은 sewing.test에서 따로 검증).
import { describe, expect, it } from 'vitest';
import { groundToScreen } from '../../src/core/screenSpace';
import { benchAlignment, gripPos, type SewingInput } from '../../src/core/sewing';
import { createSorting, fixAllParts, homeRudolphs, onIce, planAction, revealAll, step, type SortEvent, type SortState } from '../../src/core/sorting';
import { overlaps } from '../../src/core/collision';
import { RUDOLPH_FOLLOW, RUDOLPH_HITCH, RUDOLPH_LOST } from '../../src/data/rudolph';
import { BELL, CH0, COLLECT, DIG, GIVE_R, HOLD, ICE, inCollect, PARTS, ROLL, RUG_CRATE, RUG_SLOTS, SHAKE, SNOW_SOURCES, SNOW_REACH, THROW } from '../../src/data/chapter0';
import { PLAZA_R, SNOWMAN } from '../../src/data/plaza';

const DT = 1 / 60;
const near = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
const YAW = Math.PI / 4;
const idle: SewingInput = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };

class Sim {
  // 모으기 규칙 시험은 묻힌·걸린·달아나는 선물을 바로 집을 수 있게 하고 시작한다(놀거리는 아래 따로)
  s: SortState = revealAll(createSorting(['a', 'b']));
  events: SortEvent[] = [];
  tick(inp: Record<string, Partial<SewingInput>> = {}) {
    const full: Record<string, SewingInput> = {};
    for (const p of this.s.sewing.players) full[p.id] = { ...idle, ...inp[p.id] };
    const r = step(this.s, full, DT);
    this.s = r.state;
    this.events.push(...r.events);
  }
  press(id: string) {
    this.tick({ [id]: { actionDown: true, actionHeld: true } });
  }
  /** 여럿이 함께 sec초 꾹 눌렀다가 뗀다 */
  hold(ids: string | string[], sec: number) {
    const list = typeof ids === 'string' ? [ids] : ids;
    this.tick(Object.fromEntries(list.map((id) => [id, { actionDown: true, actionHeld: true }])));
    for (let i = 0; i < sec / DT; i++) this.tick(Object.fromEntries(list.map((id) => [id, { actionHeld: true }])));
    this.tick();
  }
  /** 요정을 (x, z)에 세우고 facing 방향을 보게 한다 */
  place(id: string, x: number, z: number, facing: number) {
    this.s = { ...this.s, sewing: { ...this.s.sewing, players: this.s.sewing.players.map((p) => (p.id === id ? { ...p, x, z, facing } : p)) } };
  }
  walk(id: string, to: { x: number; z: number }, maxSec = 10) {
    for (let i = 0; i < maxSec / DT; i++) {
      const p = this.s.sewing.players.find((q) => q.id === id)!;
      const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.05) return;
      const k = Math.min(1, d / (3.6 * DT)) / d;
      this.tick({ [id]: { move: groundToScreen({ x: dx * k, z: dz * k }, YAW) } });
    }
    throw new Error(`could not reach ${JSON.stringify(to)}`);
  }
  item(id: string) {
    return this.s.items.find((i) => i.id === id)!;
  }
  count(t: SortEvent['type']) {
    return this.events.filter((e) => e.type === t).length;
  }
  /** 선물을 집어 모으는 곳(가운데에서 긴 쪽으로 along m)에 내려놓는다 */
  deliver(id: string, itemId: string, along = 0) {
    const it = this.item(itemId);
    this.place(id, it.x - 0.6, it.z, Math.PI / 2);
    this.press(id);
    expect(this.item(itemId).carriedBy).toBe(id);
    const tx = COLLECT.x + Math.sin(COLLECT.yaw) * along, tz = COLLECT.z + Math.cos(COLLECT.yaw) * along;
    // 놓을 자리 바로 앞에서 +x를 보고 서면, 앞쪽 0.75 m에 놓인다
    this.place(id, tx - 0.75, tz, Math.PI / 2);
    this.press(id);
  }
}

describe('0장 모으기: 트리 앞 한 구역', () => {
  it('모으는 곳에 놓으면 그 자리에 두고(다시 집지 않는다), 구역 밖에 놓으면 그냥 땅에 놓인다', () => {
    const sim = new Sim();
    sim.deliver('a', 'sketchbook', 0.8);
    const it = sim.item('sketchbook');
    expect(it.sorted).toBe(true);
    expect(inCollect(it)).toBe(true);
    expect(sim.count('sorted')).toBe(1);
    sim.place('a', it.x - 0.6, it.z, Math.PI / 2);
    expect(planAction(sim.s, 'a').kind).not.toBe('pick');
    // 구역 밖(트리 서쪽)에 놓으면 그 자리에 놓일 뿐
    const p = sim.item('pencils');
    sim.place('a', p.x - 0.6, p.z, Math.PI / 2);
    sim.press('a');
    sim.place('a', -6, 3, Math.PI / 2);
    sim.press('a');
    expect(sim.item('pencils').sorted).toBe(false);
    expect(sim.item('pencils').carriedBy).toBeNull();
    expect(planAction(sim.s, 'a').kind).toBe('pick');
  });

  it('받는 사람과 상관없이 어느 선물이든 같은 구역에 모은다', () => {
    const sim = new Sim();
    sim.deliver('a', 'ball', -1.2);
    sim.deliver('b', 'repair', 1.2);
    expect(sim.item('ball').sorted && sim.item('repair').sorted).toBe(true);
  });

  it('깔개에 놓은 선물은 앞줄 빈자리에 가지런히 선다(놓은 곳에서 가장 가까운 자리, 겹치지 않게)', () => {
    const sim = new Sim();
    sim.deliver('a', 'ball', -1.2);
    sim.deliver('b', 'repair', -1.1);
    sim.deliver('a', 'sketchbook', 1.5);
    const slots = ['ball', 'repair', 'sketchbook'].map((id) => sim.item(id).slot!);
    expect(new Set(slots).size).toBe(3);
    for (const id of ['ball', 'repair', 'sketchbook']) {
      const it = sim.item(id);
      expect(near(it, RUG_SLOTS[it.slot!]!)).toBeLessThan(1e-6);
      expect(inCollect(it, 0.2)).toBe(true);
    }
    // 첫째(-1.2 쪽)는 왼쪽 끝 자리, 셋째(+1.5 쪽)는 오른쪽 끝 자리
    expect(sim.item('ball').slot).toBe(0);
    expect(sim.item('sketchbook').slot).toBe(3);
  });

  it('재봉틀은 혼자 들리지 않고, 가벼운 선물을 든 요정은 손잡이를 잡지 않는다', () => {
    const sim = new Sim();
    const g0 = gripPos(sim.s.sewing.crate, 0);
    sim.place('a', g0.x - 0.4, g0.z, Math.PI / 2);
    sim.press('a');
    expect(sim.s.sewing.handles).toEqual(['a', null]);
    expect(sim.s.sewing.crate.lifted).toBe(false);
    const ball = sim.item('ball');
    sim.place('b', ball.x - 0.6, ball.z, Math.PI / 2);
    sim.press('b');
    const g1 = gripPos(sim.s.sewing.crate, 1);
    sim.place('b', g1.x + 0.4, g1.z, -Math.PI / 2);
    expect(planAction(sim.s, 'b').kind).toMatch(/drop|blocked/);
  });

  it('다섯 물건이 모두 모이면 0장 완료를 한 번만 낸다(재봉틀은 두 요정이 함께 걸어 옮긴다)', () => {
    const sim = new Sim();
    sim.s = homeRudolphs(fixAllParts(sim.s)); // 썰매 부품·루돌프는 아래 시험에서
    sim.deliver('a', 'sketchbook', -1.6);
    sim.deliver('a', 'pencils', -0.8);
    sim.deliver('a', 'ball', 1.0);
    sim.deliver('b', 'repair', 1.7);
    expect(sim.s.complete).toBe(false); // 재봉틀이 아직
    const c = sim.s.sewing.crate;
    const g0 = gripPos(c, 0), g1 = gripPos(c, 1);
    sim.place('a', g0.x - 0.3, g0.z, Math.PI / 2);
    sim.press('a');
    sim.place('b', g1.x + 0.3, g1.z, -Math.PI / 2);
    sim.press('b');
    expect(sim.s.sewing.crate.lifted).toBe(true);
    // 함께 걸어 모으는 곳 가운데로(손잡이마다 자기 목표로)
    const to = { x: COLLECT.x + 0.2, z: COLLECT.z + 0.2, yaw: Math.PI / 2 };
    for (let i = 0; i < 20 / DT; i++) {
      const inputs: Record<string, Partial<SewingInput>> = {};
      let done = true;
      for (const h of [0, 1] as const) {
        const cur = gripPos(sim.s.sewing.crate, h), tgt = gripPos(to, h);
        const dx = tgt.x - cur.x, dz = tgt.z - cur.z, d = Math.hypot(dx, dz);
        if (d < 0.05) continue;
        done = false;
        const k = Math.min(1, d / (1.6 * DT)) / d;
        inputs[sim.s.sewing.handles[h]!] = { move: groundToScreen({ x: dx * k, z: dz * k }, YAW) };
      }
      if (done) break;
      sim.tick(inputs);
    }
    sim.press('a');
    expect(sim.s.crateSorted).toBe(true);
    expect(sim.s.complete).toBe(true);
    // 가지런히: 깔개 뒷줄 가운데로 옮겨져 깔개와 나란히 놓인다. 상자 안에 갇힌 요정은 없다
    const c2 = sim.s.sewing.crate;
    expect(Math.hypot(c2.x - RUG_CRATE.x, c2.z - RUG_CRATE.z)).toBeLessThan(1e-6);
    expect(Math.abs(Math.sin(c2.yaw - RUG_CRATE.yaw))).toBeLessThan(1e-6);
    for (const p of sim.s.sewing.players) expect(overlaps(p, 0.3, { kind: 'obb', x: c2.x, z: c2.z, yaw: c2.yaw, ha: 0.8, hb: 0.4 })).toBe(false);
    for (let i = 0; i < 30; i++) sim.tick();
    expect(sim.count('complete')).toBe(1);
  });

  it('트리 화단 같은 벽 쪽을 보고는 놓지 못한다', () => {
    const sim = new Sim();
    const ball = sim.item('ball');
    sim.place('a', ball.x - 0.6, ball.z, Math.PI / 2);
    sim.press('a');
    sim.place('a', 0, 3.85, Math.PI);
    expect(planAction(sim.s, 'a').kind).toBe('blocked');
  });

  it('재봉틀도 그려진 모으는 곳 안이면 어디든 된다(가운데에서 1.9 m 떨어진 끝도), 밖이면 안 된다', () => {
    const sw = createSorting(['a', 'b']).sewing;
    const at = (along: number, side = 0) => ({
      ...sw,
      crate: { ...sw.crate, x: COLLECT.x + Math.sin(COLLECT.yaw) * along + Math.cos(COLLECT.yaw) * side, z: COLLECT.z + Math.cos(COLLECT.yaw) * along - Math.sin(COLLECT.yaw) * side },
    });
    expect(benchAlignment(at(0))).toBe('ready');
    expect(benchAlignment(at(1.9))).toBe('ready'); // 전에는 1.4 m 원 밖이라 아무 일도 없었다
    expect(benchAlignment(at(-1.9, 0.8))).toBe('ready');
    expect(benchAlignment(at(2.6))).toBe('approach');
    expect(benchAlignment(at(0, 1.4))).toBe('approach');
  });
});


describe('0장 놀거리: 찾기를 다양하게', () => {
  it('마법 동작은 꾹 눌러야 한 번 된다: 짧게 누르면 아무 일도 없고, 중간에 떼면 처음부터', () => {
    const sim = new Sim();
    sim.s = createSorting(['a', 'b']);
    sim.place('a', DIG.x - 1.1, DIG.z, Math.PI / 2);
    sim.press('a');
    sim.tick();
    expect(sim.s.dig).toBe(DIG.need);
    expect(sim.s.charge).toEqual({});
    sim.hold('a', HOLD.sec * 0.6);
    sim.hold('a', HOLD.sec * 0.6);
    expect(sim.s.dig).toBe(DIG.need);
    expect(sim.count('charge')).toBe(3);
    expect(sim.count('chargeStop')).toBe(3);
    sim.hold('a', HOLD.sec + 0.05);
    expect(sim.s.dig).toBe(DIG.need - 1);
  });

  it('스케치북은 눈더미에 묻혀 있다: 곁에서 꾹 눌러 세 번 파면(둘이 함께 파면 빠르다) 옆으로 튀어나와 집을 수 있다', () => {
    const sim = new Sim();
    sim.s = createSorting(['a', 'b']);
    sim.place('a', DIG.x - 1.1, DIG.z, Math.PI / 2);
    sim.place('b', DIG.x + 1.1, DIG.z, -Math.PI / 2);
    expect(planAction(sim.s, 'a').kind).toBe('dig');
    sim.hold(['a', 'b'], HOLD.sec * 2 + 0.1);
    expect(sim.s.dig).toBe(0);
    expect(sim.count('dig')).toBe(DIG.need);
    expect(sim.count('revealed')).toBe(1);
    expect(near(sim.item('sketchbook'), DIG.out)).toBeLessThan(0.01);
    sim.place('a', DIG.out.x - 0.6, DIG.out.z, Math.PI / 2);
    expect(planAction(sim.s, 'a')).toEqual({ kind: 'pick', itemId: 'sketchbook' });
  });

  it('색연필 통은 노점 차양 위: 노점 앞에서 꾹 눌러 두 번 흔들면 떨어진다(그 전에는 집지 못한다)', () => {
    const sim = new Sim();
    sim.s = createSorting(['a', 'b']);
    sim.place('a', SHAKE.x, SHAKE.z, 0);
    expect(planAction(sim.s, 'a').kind).toBe('shake');
    sim.hold('a', HOLD.sec * SHAKE.need + 0.1);
    expect(sim.count('shake')).toBe(SHAKE.need);
    expect(sim.count('fell')).toBe(1);
    expect(near(sim.item('pencils'), SHAKE.drop)).toBeLessThan(0.01);
    expect(planAction(sim.s, 'a')).toEqual({ kind: 'pick', itemId: 'pencils' });
  });

  it('축구공은 다가가면 굴러 달아나고(두 번), 그 뒤에는 잡힌다. 굴러가는 중에는 집지 못한다', () => {
    const sim = new Sim();
    sim.s = createSorting(['a', 'b']);
    sim.place('b', -8, 9, 0);
    for (let n = 0; n < ROLL.flees; n++) {
      const b = sim.item('ball');
      sim.place('a', b.x - 1.2, b.z, Math.PI / 2);
      sim.tick();
      expect(sim.count('roll')).toBe(n + 1);
      expect(planAction(sim.s, 'a').kind).not.toBe('pick');
      for (let i = 0; i < 70; i++) sim.tick();
      const after = sim.item('ball');
      expect(near(after, b)).toBeGreaterThan(ROLL.dist * 0.9);
      expect(Math.hypot(after.x, after.z)).toBeLessThan(14.5);
    }
    const b = sim.item('ball');
    sim.place('a', b.x - 0.8, b.z, Math.PI / 2);
    sim.tick();
    expect(sim.count('roll')).toBe(ROLL.flees);
    expect(planAction(sim.s, 'a')).toEqual({ kind: 'pick', itemId: 'ball' });
  });

  it('둘이 둘러싸면 공은 달아나지 않는다', () => {
    const sim = new Sim();
    sim.s = createSorting(['a', 'b']);
    const b = sim.item('ball');
    sim.place('b', b.x + 1.5, b.z, -Math.PI / 2);
    sim.place('a', b.x - 1.2, b.z, Math.PI / 2);
    sim.tick();
    expect(sim.count('roll')).toBe(0);
  });
});

describe('0장 놀거리: 도토 썰매 수리 돕기', () => {
  it('부품 셋은 길 위(벽과 겹치지 않음)에 흩어져 있고, 모으는 곳에 놓으면 모은 것이 아니다', () => {
    for (const q of PARTS) {
      expect(CH0.walls.some((w) => overlaps(q, 0.3, w)), q.id).toBe(false);
      expect(Math.hypot(q.x, q.z), q.id).toBeLessThan(PLAZA_R - 2);
    }
    const sim = new Sim();
    sim.deliver('a', 'bolt', 0.5);
    expect(sim.item('bolt').sorted).toBe(false);
    expect(sim.count('sorted')).toBe(0);
  });

  it('부품을 들고 도토 곁에 가면 건네고, 셋을 다 고쳐야 0장이 끝난다', () => {
    const sim = new Sim();
    // 선물 넷·재봉틀은 이미 모았다고 치고
    sim.s = homeRudolphs({ ...sim.s, crateSorted: true, items: sim.s.items.map((i) => (i.part ? i : { ...i, sorted: true })) });
    PARTS.forEach((q, k) => {
      sim.place('a', q.x - 0.6, q.z, Math.PI / 2);
      sim.press('a');
      expect(sim.item(q.id).carriedBy).toBe('a');
      sim.place('a', CH0.dotoFix.x + GIVE_R - 0.4, CH0.dotoFix.z, -Math.PI / 2);
      expect(planAction(sim.s, 'a')).toEqual({ kind: 'give', itemId: q.id });
      sim.press('a');
      expect(sim.item(q.id).sorted).toBe(true);
      const fixed = sim.events.filter((e) => e.type === 'fixed');
      expect(fixed.length).toBe(k + 1);
      expect(sim.s.complete).toBe(k === PARTS.length - 1);
    });
    expect(sim.count('complete')).toBe(1);
  });
});

describe('0장 놀거리: 달아난 루돌프 찾기', () => {
  it('루돌프 곁에서 꾹(달래기) → 누르고 있는 동안만 그 요정 뒤를 천천히 따라 걷고, 떼면 그 자리에 선다 → 썰매 앞 고삐 자리 가까이 오면 선다. 둘 다 와야 0장이 끝난다', () => {
    const sim = new Sim();
    sim.s = { ...fixAllParts(sim.s), crateSorted: true, items: fixAllParts(sim.s).items.map((i) => ({ ...i, sorted: true })) };
    const la = RUDOLPH_LOST.a;
    sim.place('a', la.x + 1.2, la.z, -Math.PI / 2);
    expect(planAction(sim.s, 'a')).toEqual({ kind: 'calm', id: 'a' });
    // 짧게 누르면 그대로
    sim.hold('a', 0.4);
    expect(sim.s.rudolphs[0]!.mode).toBe('lost');
    // 꾹 누른 채로(손을 떼지 않고) 걸으면 따라온다
    sim.tick({ a: { actionDown: true, actionHeld: true } });
    for (let i = 0; i < (RUDOLPH_FOLLOW.calm + 0.1) / DT; i++) sim.tick({ a: { actionHeld: true } });
    expect(sim.s.rudolphs[0]!.mode).toBe('follow');
    expect(sim.count('calm')).toBe(1);
    const heldWalk = (to: { x: number; z: number }, sec: number) => {
      for (let i = 0; i < sec / DT; i++) {
        const p = sim.s.sewing.players[0]!;
        const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
        const k = d < 0.05 ? 0 : Math.min(1, d / (3.6 * DT)) / d;
        sim.tick({ a: { actionHeld: true, move: groundToScreen({ x: dx * k, z: dz * k }, YAW) } });
      }
    };
    heldWalk({ x: la.x + 4, z: la.z + 2.5 }, 4);
    const r = sim.s.rudolphs[0]!;
    const p = sim.s.sewing.players[0]!;
    expect(r.mode).toBe('follow');
    expect(Math.hypot(r.x - la.x, r.z - la.z)).toBeGreaterThan(1.5);
    expect(Math.hypot(r.x - p.x, r.z - p.z)).toBeLessThan(RUDOLPH_FOLLOW.gap + 0.5);
    // 손을 떼면 그 자리에 선다(처음 자리로 돌아가지 않는다)
    const stopAt = { x: r.x, z: r.z };
    sim.tick();
    expect(sim.s.rudolphs[0]).toMatchObject({ mode: 'lost', leader: null, x: stopAt.x, z: stopAt.z });
    for (let i = 0; i < 30; i++) sim.tick();
    expect(sim.s.rudolphs[0]).toMatchObject({ x: stopAt.x, z: stopAt.z });
    // 다시 곁에서 꾹 → 계속 누른 채 고삐 자리로 데려오면 선다
    sim.s = { ...sim.s, rudolphs: sim.s.rudolphs.map((q) => (q.id === 'a' ? { ...q, mode: 'follow', leader: 'a', x: RUDOLPH_HITCH.a.x - 3.5, z: RUDOLPH_HITCH.a.z } : q)) };
    sim.place('a', RUDOLPH_HITCH.a.x + 0.5, RUDOLPH_HITCH.a.z + 1.5, 0);
    heldWalk({ x: RUDOLPH_HITCH.a.x + 0.5, z: RUDOLPH_HITCH.a.z + 1.5 }, 1.5);
    expect(sim.s.rudolphs[0]!.mode).toBe('home');
    expect(sim.count('rudolphHome')).toBe(1);
    expect(sim.s.complete).toBe(false); // 한 마리 더
    sim.s = homeRudolphs(sim.s);
    sim.tick();
    expect(sim.s.complete).toBe(true);
  });
  it('따라오는 루돌프는 요정보다 천천히 걷고, 너무 멀어지면 그 자리에 선다', () => {
    const sim = new Sim();
    const la = RUDOLPH_LOST.a;
    sim.s = { ...sim.s, rudolphs: sim.s.rudolphs.map((q) => (q.id === 'a' ? { ...q, mode: 'follow', leader: 'a' } : q)) };
    sim.place('a', la.x - 2.5, la.z, -Math.PI / 2);
    const x0 = sim.s.rudolphs[0]!.x;
    for (let i = 0; i < 1 / DT; i++) sim.tick({ a: { actionHeld: true, move: groundToScreen({ x: -1, z: 0 }, YAW) } });
    const r = sim.s.rudolphs[0]!;
    const p = sim.s.sewing.players[0]!;
    expect(x0 - r.x).toBeGreaterThan(0.3);
    expect(x0 - r.x).toBeLessThanOrEqual(RUDOLPH_FOLLOW.speed + 0.05); // 1초에 이만큼만
    expect(la.x - 2.5 - p.x).toBeGreaterThan(x0 - r.x); // 요정이 더 빨리 간다
    // 멀리 떨어지면(놓치면) 그 자리에 선다
    sim.place('a', r.x - RUDOLPH_FOLLOW.lose - 1, r.z, -Math.PI / 2);
    sim.tick({ a: { actionHeld: true } });
    expect(sim.s.rudolphs[0]!.mode).toBe('lost');
    // 멀어져 끊긴 것은 far로 알린다(화면: 빛 끈이 툭 끊긴다)
    const lost = sim.events.filter((e) => e.type === 'rudolphLost') as Extract<SortEvent, { type: 'rudolphLost' }>[];
    expect(lost.at(-1)!.far).toBe(true);
  });
  it('데려오던 요정이 나가면 루돌프는 그 자리에 다시 숨는다', async () => {
    const { dropAllOf } = await import('../../src/core/sorting');
    let s = createSorting(['a', 'b']);
    s = { ...s, rudolphs: s.rudolphs.map((q) => (q.id === 'a' ? { ...q, mode: 'follow', leader: 'a', x: 1, z: 1 } : q)) };
    s = dropAllOf(s, 'a');
    expect(s.rudolphs[0]).toMatchObject({ mode: 'lost', leader: null, x: 1, z: 1 });
  });
});

describe('0장 놀거리: 광장 자유 놀이', () => {
  it('눈더미 곁 빈손이면 눈뭉치를 뭉치고, 다시 누르면 보는 쪽으로 던져 눈사람을 맞힌다', () => {
    const sim = new Sim();
    const pile = SNOW_SOURCES[1]!;
    sim.place('a', pile.x + pile.r + SNOW_REACH - 0.3, pile.z, 0);
    expect(planAction(sim.s, 'a').kind).toBe('snowball');
    sim.press('a');
    sim.tick();
    expect(sim.s.snowballs).toEqual([]);
    sim.hold('a', HOLD.sec + 0.05);
    expect(sim.s.snowballs).toEqual(['a']);
    expect(planAction(sim.s, 'a').kind).toBe('throw');
    // 눈사람 3.3 m 남쪽에서 북쪽(-z)을 본다: 누르는 동안은 아직 안 던진다, 떼면 던진다
    sim.place('a', SNOWMAN.x, SNOWMAN.z + 3.3, Math.PI);
    sim.tick({ a: { actionDown: true, actionHeld: true } });
    for (let i = 0; i < 20; i++) sim.tick({ a: { actionHeld: true } });
    expect(sim.count('throw')).toBe(0);
    sim.tick();
    const t = sim.events.find((e) => e.type === 'throw') as Extract<SortEvent, { type: 'throw' }>;
    expect(t.target).toBe('snowman');
    expect(sim.s.snowballs).toEqual([]);
  });

  it('꾹 누른 만큼 멀리 던진다: 살짝 누르면 가까이, 오래 누르면 멀리(가득 차면 더 늘지 않는다)', () => {
    const sim = new Sim();
    const far = (sec: number) => {
      sim.s = { ...sim.s, snowballs: ['a'] };
      sim.place('a', 0, 12, Math.PI / 2);
      sim.place('b', -8, 9, 0);
      sim.hold('a', sec);
      const t = sim.events.filter((e) => e.type === 'throw').pop() as Extract<SortEvent, { type: 'throw' }>;
      return { d: near(t.from, t.to), power: t.power };
    };
    const tap = far(0), mid = far(THROW.charge / 2), full = far(THROW.charge * 2);
    expect(tap.d).toBeLessThan(THROW.min + 0.3);
    expect(mid.d).toBeGreaterThan(tap.d + 2);
    expect(full.power).toBe(1);
    expect(full.d).toBeGreaterThan(mid.d + 2);
  });

  it('친구에게 던지면 친구가 맞는다, 아무것도 없으면 눈밭에 떨어진다', () => {
    const sim = new Sim();
    sim.s = { ...sim.s, snowballs: ['a'] };
    sim.place('a', -4, 9, Math.PI / 2);
    sim.place('b', -1.5, 9, 0);
    sim.hold('a', 0.3);
    const t = sim.events.find((e) => e.type === 'throw') as Extract<SortEvent, { type: 'throw' }>;
    expect(t.target).toBe('elf:b');
    sim.s = { ...sim.s, snowballs: ['a'] };
    sim.place('a', 0, 12, Math.PI / 2);
    sim.place('b', -8, 9, 0);
    sim.hold('a', THROW.charge);
    const t2 = sim.events.filter((e) => e.type === 'throw').pop() as Extract<SortEvent, { type: 'throw' }>;
    expect(t2.target === null || t2.target === 'wall').toBe(true);
  });

  it('트리 화단 곁에서 누르면 종이 울린다(잠깐 쉬었다가 다시)', () => {
    const sim = new Sim();
    sim.place('a', 0, BELL.reach - 0.4, Math.PI);
    expect(planAction(sim.s, 'a').kind).toBe('bell');
    sim.press('a');
    sim.press('a');
    expect(sim.count('bell')).toBe(1);
    for (let i = 0; i < BELL.cool / DT + 2; i++) sim.tick();
    sim.press('a');
    expect(sim.count('bell')).toBe(2);
  });

  it('얼음판 위에서는 손을 떼도 한동안 미끄러진다(밖에서는 바로 선다)', () => {
    const sim = new Sim();
    const go = (x: number, z: number) => {
      sim.place('a', x, z, 0);
      sim.s = { ...sim.s, slide: {} };
      for (let i = 0; i < 30; i++) sim.tick({ a: { move: groundToScreen({ x: 1, z: 0 }, YAW) } });
      const p0 = sim.s.sewing.players.find((p) => p.id === 'a')!;
      for (let i = 0; i < 12; i++) sim.tick();
      const p1 = sim.s.sewing.players.find((p) => p.id === 'a')!;
      return p1.x - p0.x;
    };
    expect(onIce({ x: ICE.x - 1.2, z: ICE.z })).toBe(true);
    const onIceSlide = go(ICE.x - 1.5, ICE.z);
    const offIce = go(-2, 9);
    expect(onIceSlide).toBeGreaterThan(0.3);
    expect(offIce).toBeLessThan(0.05);
  });
});

describe('0장 놀거리 배치', () => {
  it('파낸 스케치북·떨어진 색연필 통·부품은 벽과 겹치지 않고, 눈더미는 모으는 곳에서 멀다', () => {
    for (const p of [DIG.out, SHAKE.drop, SHAKE]) expect(CH0.walls.some((w) => overlaps(p, 0.3, w)), JSON.stringify(p)).toBe(false);
    expect(Math.hypot(DIG.x - COLLECT.x, DIG.z - COLLECT.z)).toBeGreaterThan(8);
  });
});
