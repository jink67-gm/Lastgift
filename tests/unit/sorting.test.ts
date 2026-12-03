// 0장 선물 분류 규칙. 실제 입력과 같은 "화면 기준 이동 + 행동"을 틱마다 넣는다.
// 먼 거리는 시험을 짧게 하려고 상태에서 요정 위치를 옮겨 놓고 시작한다(이동 규칙은 sewing.test에서 따로 검증).
import { describe, expect, it } from 'vitest';
import { groundToScreen } from '../../src/core/screenSpace';
import { benchAlignment, gripPos, type SewingInput } from '../../src/core/sewing';
import { createSorting, planAction, step, type SortEvent, type SortState } from '../../src/core/sorting';
import { COLLECT, inCollect } from '../../src/data/chapter0';

const DT = 1 / 60;
const YAW = Math.PI / 4;
const idle: SewingInput = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };

class Sim {
  s: SortState = createSorting(['a', 'b']);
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
    // 놓은 자리 그대로(가운데로 끌려가지 않는다)
    expect(Math.hypot(sim.s.sewing.crate.x - to.x, sim.s.sewing.crate.z - to.z)).toBeLessThan(0.2);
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
