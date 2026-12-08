// 재봉틀 운반(sewing) 정답 기록: 목표 지점으로 걷고 가끔 행동하는 봇의 입력을 웹판 step에 넣은 결과.
// Godot는 같은 입력을 다시 넣어 상태(10틱마다)·사건(매 틱)이 같은지 본다.
import { it } from 'vitest';
import { groundToScreen } from '../../src/core/screenSpace';
import { createSewing, gripPos, playerLeft, playerRejoined, step, type SewingInput, type SewingState } from '../../src/core/sewing';
import { CH2 } from '../../src/data/chapter2';
import { SEWING_LAYOUTS, type SewingLayoutId } from '../../src/data/sewingLayouts';
import { rng, save } from './fixtures-base.gen';

type Pt = { x: number; z: number };

function targets(s: SewingState): Pt[] {
  const L = SEWING_LAYOUTS[s.layout];
  const t: Pt[] = [gripPos(s.crate, 0), gripPos(s.crate, 1), L.bench, ...L.spawns];
  if (L.door) t.push(L.door);
  if (L.latch) t.push(L.latch);
  if (s.route) {
    const b = s.route.box;
    t.push(CH2.keyPot, { x: CH2.lock.x, z: CH2.lock.standZ }, { x: b.x, z: b.z + 1.0 }, { x: b.x + 1.3, z: b.z }, { x: b.x - 1.3, z: b.z }, { x: b.x, z: CH2.fence.z - 0.6 }, { x: b.x, z: b.z - 0.9 });
    if (s.route.key.at === 'ground') t.push(s.route.key);
  }
  return t;
}

export function runSewing(layout: SewingLayoutId, n: number, seed: number, ticks: number) {
  const r = rng(seed);
  const ids = ['p0', 'p1', 'p2', 'p3'].slice(0, n);
  let s = createSewing(ids, layout);
  const goal: Record<string, Pt> = {};
  const trace: unknown[] = [];
  for (let t = 0; t < ticks; t++) {
    const ops: unknown[] = [];
    // 가끔 연결 끊김·재접속
    if (n > 1 && r() < 0.002) {
      const id = ids[Math.floor(r() * n)]!;
      const p = s.players.find((q) => q.id === id)!;
      if (p.connected) { const o = playerLeft(s, id); s = o.state; ops.push({ op: 'left', id, events: o.events }); }
      else { s = playerRejoined(s, id); ops.push({ op: 'rejoin', id }); }
    }
    const inputs: Record<string, SewingInput> = {};
    for (const p of s.players) {
      if (!goal[p.id] || r() < 0.004) { const ts = targets(s); const k = ids.indexOf(p.id); goal[p.id] = k < 2 && r() < 0.6 ? gripPos(s.crate, k as 0 | 1) : ts[Math.floor(r() * ts.length)]!; }
      let g = goal[p.id]!;
      // 운반 중: 둘 다 같은 곳(작업대·모으는 곳 또는 무작위 지점)으로
      if (p.holding !== null) g = goal.carry ??= SEWING_LAYOUTS[s.layout].bench;
      if (p.holding === null && r() < 0.001) delete goal.carry;
      const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz);
      let move = { x: 0, y: 0 };
      if (d > 0.25 && r() > 0.1) { const sc = groundToScreen({ x: dx / d, z: dz / d }, Math.PI / 4); move = { x: sc.x, y: sc.y }; }
      if (r() < 0.05) move = { x: r() * 2 - 1, y: r() * 2 - 1 };
      const inp: SewingInput = { move, actionDown: p.holding !== null ? r() < 0.0015 : r() < (d < 1 ? 0.06 : 0.01), actionHeld: r() < 0.3 };
      if (r() < 0.3) inp.aimYaw = r() * 2 * Math.PI - Math.PI;
      inputs[p.id] = inp;
    }
    const o = step(s, inputs, 1 / 60);
    s = o.state;
    trace.push({ ops, inputs, events: o.events, ...(t % 10 === 9 ? { state: s } : {}) });
  }
  return { layout, ids, trace };
}

it('재봉틀 운반 정답 기록', () => {
  save('sewing', {
    runs: [runSewing('ch2', 2, 11, 4000), runSewing('ch2', 3, 12, 3000), runSewing('ch2', 1, 13, 2000), runSewing('ch0', 2, 14, 3000), runSewing('ch0', 4, 15, 2000)],
  });
});
