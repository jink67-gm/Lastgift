// 정답 기록(골든 트레이스): 웹판 코어 함수에 같은 입력을 넣은 결과를 godot/tests/fixtures/*.json으로 남긴다.
// Godot 시험이 같은 입력으로 돌려 결과가 같은지(1e-9 안) 확인한다 → 1:1 이식 확인.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { moveCircle, obbCorners, obbOverlaps, overlaps, type Collider } from '../../src/core/collision';
import { deadZone, frameFor } from '../../src/core/framing';
import { stepPlayer, type PlayerState, type World } from '../../src/core/player';
import { groundToScreen, screenToGround } from '../../src/core/screenSpace';
import { PLAZA_BOUNDS, PLAZA_COLLIDERS, ELF_SPAWN } from '../../src/data/plaza';

export const FIXTURES = join(__dirname, '../../godot/tests/fixtures');

/** 정해진 씨앗의 난수(mulberry32) */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function save(name: string, data: unknown) {
  mkdirSync(FIXTURES, { recursive: true });
  writeFileSync(join(FIXTURES, `${name}.json`), JSON.stringify(data) + '\n');
}

it('기초(화면 방향·충돌·이동·구도) 정답 기록', () => {
  const r = rng(20261208);
  const u = (a: number, b: number) => a + (b - a) * r();
  const keys = [-1, 0, 1];
  const key = () => keys[Math.floor(r() * 3)]!;

  const screen = Array.from({ length: 200 }, () => {
    const s = { x: u(-1.5, 1.5), y: u(-1.5, 1.5) }, yaw = u(-Math.PI, Math.PI);
    const g = screenToGround(s, yaw);
    return { s, yaw, g, back: groundToScreen(g, yaw) };
  });

  const shapes = (): Collider[] => Array.from({ length: 6 }, () => {
    const k = r();
    if (k < 0.33) return { kind: 'box', x: u(-4, 4), z: u(-4, 4), hx: u(0.1, 2), hz: u(0.1, 2) };
    if (k < 0.66) return { kind: 'circle', x: u(-4, 4), z: u(-4, 4), r: u(0.05, 1.5) };
    return { kind: 'obb', x: u(-4, 4), z: u(-4, 4), yaw: u(-Math.PI, Math.PI), ha: u(0.1, 2), hb: u(0.1, 2) };
  });
  const bounds = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };
  const move = Array.from({ length: 300 }, () => {
    const colliders = shapes();
    const from = { x: u(-5, 5), z: u(-5, 5) }, delta = { x: u(-3, 3), z: u(-3, 3) }, radius = u(0.2, 0.6);
    return { colliders, from, delta, radius, bounds, out: moveCircle(from, delta, radius, colliders, bounds), hit: colliders.map((c) => overlaps(from, radius, c)) };
  });

  const obb = Array.from({ length: 200 }, () => {
    const o = { kind: 'obb' as const, x: u(-3, 3), z: u(-3, 3), yaw: u(-Math.PI, Math.PI), ha: u(0.2, 1.5), hb: u(0.2, 1.5) };
    const others = shapes();
    return { o, others, hits: others.map((c) => obbOverlaps(o, c)), corners: obbCorners(o) };
  });

  // 광장에서 2인 30초(1800틱) 걷기: 키 입력을 가끔 바꾼다
  const world: World = { colliders: PLAZA_COLLIDERS, bounds: PLAZA_BOUNDS, cameraYaw: Math.PI / 4 };
  let a: PlayerState = { x: ELF_SPAWN.x, z: ELF_SPAWN.z, facing: 0, moving: false };
  let b: PlayerState = { x: ELF_SPAWN.x - 1.5, z: ELF_SPAWN.z, facing: 0, moving: false };
  let ia = { x: 0, y: 0 }, ib = { x: 0, y: 0 };
  const norm = (v: { x: number; y: number }) => { const l = Math.hypot(v.x, v.y); return l ? { x: v.x / l, y: v.y / l } : v; };
  const walk: { ia: typeof ia; ib: typeof ib; a: PlayerState; b: PlayerState }[] = [];
  for (let t = 0; t < 1800; t++) {
    if (t % 40 === 0) { ia = norm({ x: key(), y: key() }); ib = norm({ x: key(), y: key() }); }
    a = stepPlayer(a, ia, 1 / 60, world);
    b = stepPlayer(b, ib, 1 / 60, world);
    walk.push({ ia, ib, a, b });
  }

  const frame = Array.from({ length: 200 }, () => {
    const players = Array.from({ length: 1 + Math.floor(r() * 4) }, () => ({ x: u(-20, 20), z: u(-20, 20) }));
    const goal = r() < 0.5 ? null : { x: u(-25, 25), z: u(-25, 25) };
    const aspect = u(0.4, 2.4), yaw = Math.PI / 4, pitch = r() < 0.5 ? Math.atan(1 / Math.SQRT2) : (30 * Math.PI) / 180;
    const cur = { x: u(-5, 5), z: u(-5, 5) }, want = { x: u(-5, 5), z: u(-5, 5) };
    return { players, goal, aspect, yaw, pitch, out: frameFor(players, goal, aspect, yaw, pitch), cur, want, dz: deadZone(cur, want) };
  });

  save('base', { screen, move, obb, walk, frame });
});
