// 마을 거리(2026-12-10 B안): 광장 골목 넷에서 거리 끝 대문까지 걸어 들어갈 수 있고, 거리 밖(앞마당·집)으로는 못 나간다.
import { describe, expect, it } from 'vitest';
import { moveCircle, overlaps } from '../../src/core/collision';
import { ELF_RADIUS } from '../../src/core/player';
import { PLAZA_COLLIDERS, PLAZA_PROPS } from '../../src/data/plaza';
import { CH0 } from '../../src/data/chapter0';
import { HOUSE_HALF, RING_PIECES_OPEN, STREETS, VILLAGE_BOUNDS, VILLAGE_COLLIDERS, VILLAGE_PROPS, cameraSide, streetPoint, toStreet } from '../../src/data/village';

function walk(from: { x: number; z: number }, to: { x: number; z: number }, steps: number) {
  let p = from;
  for (let i = 0; i < steps; i++) {
    const dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz);
    if (l < 0.05) break;
    p = moveCircle(p, { x: (dx / l) * 0.1, z: (dz / l) * 0.1 }, ELF_RADIUS, VILLAGE_COLLIDERS, VILLAGE_BOUNDS);
  }
  return p;
}

describe('마을 거리', () => {
  it('골목 넷 모두 거리가 된다', () => {
    expect(STREETS.map((s) => s.dest).sort()).toEqual(['grandma', 'minjae', 'tailor', 'yuna']);
  });

  it('둘레 벽이 거리 입구마다 열린다', () => {
    expect(RING_PIECES_OPEN).toBeGreaterThan(4 * 2);
    expect(VILLAGE_COLLIDERS.length).toBeGreaterThan(PLAZA_COLLIDERS.length - RING_PIECES_OPEN);
  });

  for (const st of STREETS) {
    describe(st.dest, () => {
      it('거리 가운데 선(광장 트리 둘레 ~ 대문 앞)은 막힌 데가 없다', () => {
        for (let u = -10; u <= st.len - 1.2; u += 0.5) {
          const p = streetPoint(st, u, 0);
          for (const c of VILLAGE_COLLIDERS) expect(overlaps(p, ELF_RADIUS, c), `u=${u} ${JSON.stringify(c)}`).toBe(false);
        }
      });

      it('광장 쪽에서 거리 끝까지 실제로 걸어간다(대문 앞에서 멈춘다)', () => {
        const q = toStreet(st, walk(streetPoint(st, -12, 0), streetPoint(st, st.len + 5, 0), 900));
        expect(q.u).toBeGreaterThan(st.len - 1.5);
        expect(q.u).toBeLessThan(st.len);
      });

      it('거리 옆(앞마당)으로는 나가지 못한다', () => {
        for (const side of [-1, 1]) {
          const q = toStreet(st, walk(streetPoint(st, 20, 0), streetPoint(st, 20, side * 30), 300));
          expect(Math.abs(q.v)).toBeLessThan(st.half);
        }
      });

      it('사람 집은 카메라에서 먼 쪽에만, 두 채', () => {
        const houses = VILLAGE_PROPS.filter((p) => p.id.startsWith(`street-${st.dest}-`) && p.kind === 'cabin');
        expect(houses.length).toBe(2);
        for (const h of houses) expect(Math.sign(toStreet(st, h).v)).toBe(-cameraSide(st));
      });
    });
  }

  it('0장도 거리를 연다(경계·판정이 마을 것)', () => {
    expect(CH0.bounds).toEqual(VILLAGE_BOUNDS);
    for (const c of VILLAGE_COLLIDERS) expect(CH0.walls).toContain(c);
    for (const st of STREETS) {
      const far = streetPoint(st, st.len - 2, 0);
      expect(CH0.walls.some((w) => overlaps(far, ELF_RADIUS, w)), st.dest).toBe(false);
    }
  });

  it('거리 자리의 옛 골목 집은 모두 빠지고, 광장 가운데 소품은 그대로', () => {
    const ids = new Set(VILLAGE_PROPS.map((p) => p.id));
    for (const id of ['house-yuna-l', 'house-yuna-r', 'house-grandma-l', 'house-grandma-r']) expect(ids.has(id), id).toBe(false);
    for (const id of ['tree', 'treeBed', 'sleigh', 'santa', 'workshop', 'workbench', 'clockTower', 'snowman']) expect(ids.has(id), id).toBe(true);
    expect(PLAZA_PROPS.filter((p) => !ids.has(p.id)).every((p) => p.kind === 'cabin' || p.kind === 'pine')).toBe(true);
  });

  it('새 집은 서로·광장 큰 물체(공방·시계탑·소나무)와 겹치지 않는다', () => {
    const houses = VILLAGE_PROPS.filter((p) => p.id.startsWith('street-') && p.kind === 'cabin');
    expect(houses.length).toBe(8);
    const big = VILLAGE_PROPS.filter((p) => ['workshop', 'clockTower', 'pine', 'cabin'].includes(p.kind) && !p.id.startsWith('street-'));
    for (const h of houses) {
      for (const b of big) expect(overlaps(b, b.kind === 'pine' ? 2.0 : 2.8, h.collider!), `${h.id} / ${b.id}`).toBe(false);
      for (const o of houses) if (o !== h) expect(Math.hypot(o.x - h.x, o.z - h.z), `${h.id} / ${o.id}`).toBeGreaterThan(2 * HOUSE_HALF - 0.5);
    }
  });
});
