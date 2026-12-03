// 0장 모으기 규칙(명세서 §5 0장). 방장만 계산한다. three.js·DOM에 의존하지 않는다.
//
// - 가벼운 선물 네 개는 혼자 들고 놓는다(core/carry). 재봉틀은 두 요정이 양끝을 함께 든다(core/sewing, 'ch0' 배치).
// - 트리 앞 모으는 곳(data/chapter0 COLLECT)에 놓으면 그 자리에 둔다(다시 집지 않는다). 받는 사람별로 나누지 않는다.
// - 재봉틀은 가운데가 모으는 곳 가운데 둘레에 오게 내려놓으면 된다.
// - 놀거리(2026-12-03): 스케치북은 눈더미에 묻혀 파내고, 색연필 통은 노점 차양 위라 기둥을 흔들어 떨어뜨리고,
//   축구공은 다가가면 굴러 달아난다(두 번, 둘이 둘러싸면 안 달아난다). 썰매 부품 셋은 도토에게 가져다주면 고친다.
//   덤: 눈더미에서 눈뭉치를 뭉쳐 던지기(눈사람·트리·도토·산타·친구가 반응), 트리 종 울리기, 얼음판에서 미끄러지기.
// - 네 선물과 재봉틀이 모두 모이고 부품 셋을 고치면 0장 완료(한 번만).
import { applyAction, chooseTarget, planAction as planCarry, PICK_RANGE, type Item } from './carry';
import { overlaps, type Collider } from './collision';
import { createSewing, crateObb, gripPos, layoutOf, planAction as planSewing, step as sewingStep, type SewingEvent, type SewingInput, type SewingState } from './sewing';
import { BELL, CH0, DIG, GIVE_R, ICE, inCollect, PARTS, ROLL, SHAKE, SNOW_REACH, SNOW_SOURCES, SORT_GIFTS, THROW, THROW_TARGETS, type Dest, type PartKind } from '../data/chapter0';
import { PLAZA_R, TREE_BED } from '../data/plaza';

export interface SortItem extends Item {
  /** 선물은 받는 사람, 썰매 부품은 'sleigh' */
  dest: Dest | 'sleigh';
  /** 썰매 부품이면 그 종류(도토에게 건네면 sorted = 고쳤다) */
  part?: PartKind;
  homeX: number;
  homeZ: number;
  sorted: boolean;
}

export interface SortState {
  sewing: SewingState;
  items: SortItem[];
  crateSorted: boolean;
  complete: boolean;
  /** 스케치북 눈더미: 남은 파기 횟수(0 = 드러났다) */
  dig: number;
  /** 노점 차양: 남은 흔들기 횟수(0 = 색연필 통이 떨어졌다) */
  shake: number;
  /** 축구공: 남은 달아나기 횟수, 굴러가는 중이면 그 길 */
  ball: { flees: number; roll: { fx: number; fz: number; tx: number; tz: number; t: number } | null };
  /** 눈뭉치를 쥔 요정들 */
  snowballs: string[];
  /** 트리 종을 다시 울릴 수 있을 때까지(초) */
  bellCool: number;
  /** 얼음판 위 미끄러지는 빠르기(요정별) */
  slide: Record<string, { vx: number; vz: number }>;
}

export type ThrowTarget = 'snowman' | 'tree' | 'doto' | 'santa' | 'wall' | `elf:${string}` | null;

export type SortEvent =
  | { type: 'pick'; playerId: string; itemId: string }
  | { type: 'drop'; playerId: string; itemId: string }
  | { type: 'sorted'; itemId: string; dest: Dest }
  | { type: 'blocked'; playerId: string; itemId: string }
  | { type: 'complete' }
  | { type: 'sewing'; event: SewingEvent }
  | { type: 'dig'; playerId: string; left: number }
  | { type: 'revealed'; itemId: string }
  | { type: 'shake'; playerId: string; left: number }
  | { type: 'fell'; itemId: string }
  | { type: 'roll'; itemId: string }
  | { type: 'fixed'; playerId: string; itemId: string; part: PartKind; left: number }
  | { type: 'snowball'; playerId: string }
  | { type: 'throw'; playerId: string; from: { x: number; z: number }; to: { x: number; z: number }; target: ThrowTarget }
  | { type: 'bell'; playerId: string };

/** 지금 행동하면 무엇을 하는지(미리보기와 실제 판정이 같이 쓴다) */
export type SortAction =
  | { kind: 'pick'; itemId: string }
  | { kind: 'drop'; itemId: string }
  | { kind: 'blocked'; itemId: string }
  | { kind: 'sewing'; sub: ReturnType<typeof planSewing> }
  | { kind: 'dig' }
  | { kind: 'shake' }
  | { kind: 'give'; itemId: string }
  | { kind: 'snowball' }
  | { kind: 'throw' }
  | { kind: 'bell' }
  | { kind: 'none' };

export function createSorting(playerIds: readonly string[]): SortState {
  return {
    sewing: createSewing(playerIds, 'ch0'),
    items: [
      ...SORT_GIFTS.map((g) => ({ id: g.id, x: g.x, z: g.z, light: g.light, carriedBy: null, dest: g.dest, homeX: g.x, homeZ: g.z, sorted: false })),
      ...PARTS.map((q) => ({ id: q.id, x: q.x, z: q.z, light: true, carriedBy: null, dest: 'sleigh' as const, part: q.kind, homeX: q.x, homeZ: q.z, sorted: false })),
    ],
    crateSorted: false,
    complete: false,
    dig: DIG.need,
    shake: SHAKE.need,
    ball: { flees: ROLL.flees, roll: null },
    snowballs: [],
    bellCool: 0,
    slide: {},
  };
}

/** 시험·연습용: 묻힌·걸린·달아나는 선물을 모두 바로 집을 수 있게(눈더미 파냄·차양에서 떨어짐·공 지침) */
export function revealAll(s: SortState): SortState {
  return {
    ...s,
    dig: 0,
    shake: 0,
    ball: { flees: 0, roll: null },
    items: s.items.map((i) => (i.id === DIG.item ? { ...i, x: DIG.out.x, z: DIG.out.z, homeX: DIG.out.x, homeZ: DIG.out.z } : i.id === SHAKE.item ? { ...i, x: SHAKE.drop.x, z: SHAKE.drop.z, homeX: SHAKE.drop.x, homeZ: SHAKE.drop.z } : i)),
  };
}

/** 시험용: 부품 셋을 이미 고친 것으로 */
export function fixAllParts(s: SortState): SortState {
  return { ...s, items: s.items.map((i) => (i.part ? { ...i, sorted: true, carriedBy: null } : i)) };
}

/** 지금 집을 수 있는 선물인가(묻힘·차양 위·굴러가는 중이 아니고, 아직 모으지 않았다) */
function pickableItem(s: SortState, i: SortItem): boolean {
  if (i.sorted) return false;
  if (i.id === DIG.item && s.dig > 0) return false;
  if (i.id === SHAKE.item && s.shake > 0) return false;
  if (i.id === ROLL.item && s.ball.roll) return false;
  return true;
}

const DOTO = CH0.dotoFix;
const near = (p: { x: number; z: number }, q: { x: number; z: number }, r: number) => Math.hypot(p.x - q.x, p.z - q.z) <= r;
export const nearSnow = (p: { x: number; z: number }) => SNOW_SOURCES.some((q) => near(p, q, q.r + SNOW_REACH));
export const onIce = (p: { x: number; z: number }) => near(p, ICE, ICE.r);

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

function dropColliders(s: SortState): Collider[] {
  return [...layoutOf(s.sewing).walls, crateObb(s.sewing.crate)];
}

/** 가벼운 선물 내려놓기: 요정 앞 */
function dropPlan(s: SortState, playerId: string) {
  const p = s.sewing.players.find((q) => q.id === playerId)!;
  return planCarry(playerId, p, s.items, dropColliders(s), layoutOf(s.sewing).bounds);
}

export function planAction(s: SortState, playerId: string): SortAction {
  const p = s.sewing.players.find((q) => q.id === playerId);
  if (!p || !p.connected || s.complete) return { kind: 'none' };
  // 눈뭉치를 쥐었으면 던진다
  if (s.snowballs.includes(playerId)) return { kind: 'throw' };
  const held = s.items.find((i) => i.carriedBy === playerId);
  if (held || p.holding !== null) {
    if (p.holding !== null) return { kind: 'sewing', sub: planSewing(s.sewing, playerId) };
    // 썰매 부품: 도토 곁이면 건넨다
    if (held!.part && near(p, DOTO, GIVE_R)) return { kind: 'give', itemId: held!.id };
    const a = dropPlan(s, playerId);
    return a.kind === 'drop' ? { kind: 'drop', itemId: a.itemId } : { kind: 'blocked', itemId: held!.id };
  }
  // 맨손: 가까운 선물과 재봉틀 손잡이 중 더 가까운 쪽
  const pickable = s.items.filter((i) => pickableItem(s, i));
  const item = chooseTarget(p, pickable);
  const sew = s.crateSorted ? ({ kind: 'none' } as const) : planSewing(s.sewing, playerId);
  const itemD = item ? dist(p, item) : Infinity;
  const sewD = sew.kind === 'grab' || sew.kind === 'handover' ? dist(p, gripPos(s.sewing.crate, sew.handle)) : Infinity;
  if (item && itemD <= PICK_RANGE && itemD <= sewD) return { kind: 'pick', itemId: item.id };
  if (sewD < Infinity) return { kind: 'sewing', sub: sew };
  if (s.dig > 0 && near(p, DIG, DIG.reach)) return { kind: 'dig' };
  if (s.shake > 0 && near(p, SHAKE, SHAKE.reach)) return { kind: 'shake' };
  if (nearSnow(p)) return { kind: 'snowball' };
  if (near(p, TREE_BED, BELL.reach)) return { kind: 'bell' };
  return { kind: 'none' };
}

/** 눈뭉치가 날아가 처음 닿는 것(없으면 사거리 끝 눈밭) */
export function throwPath(s: SortState, playerId: string): { from: { x: number; z: number }; to: { x: number; z: number }; target: ThrowTarget } {
  const p = s.sewing.players.find((q) => q.id === playerId)!;
  const fx = Math.sin(p.facing), fz = Math.cos(p.facing);
  const from = { x: p.x + fx * 0.45, z: p.z + fz * 0.45 };
  const walls = layoutOf(s.sewing).walls;
  const elves = s.sewing.players.filter((q) => q.connected && q.id !== playerId);
  for (let d = 0.15; d <= THROW.range; d += 0.15) {
    const at = { x: from.x + fx * d, z: from.z + fz * d };
    for (const q of elves) if (near(at, q, 0.45)) return { from, to: { x: q.x, z: q.z }, target: `elf:${q.id}` };
    if (near(at, DOTO, 0.55)) return { from, to: { x: DOTO.x, z: DOTO.z }, target: 'doto' };
    if (near(at, CH0.santaHold, 1.3)) return { from, to: at, target: 'santa' };
    for (const t of THROW_TARGETS) if (near(at, t, t.r)) return { from, to: at, target: t.id };
    if (walls.some((w) => overlaps(at, 0.08, w))) return { from, to: at, target: 'wall' };
  }
  return { from, to: { x: from.x + fx * THROW.range, z: from.z + fz * THROW.range }, target: null };
}

/** 선물 하나를 놓은 뒤: 모으는 곳 안이면 그 자리에 둔다 */
function settleItem(s: SortState, itemId: string, fx: SortEvent[]): SortState {
  const it = s.items.find((i) => i.id === itemId)!;
  // 썰매 부품은 모으는 곳이 아니라 도토에게
  if (it.part || it.dest === 'sleigh' || !inCollect(it)) return s;
  fx.push({ type: 'sorted', itemId, dest: it.dest });
  return { ...s, items: s.items.map((i) => (i.id === itemId ? { ...i, sorted: true } : i)) };
}

/** 축구공: 다가오는 요정을 피해 굴러갈 곳(광장 안, 아무것도 지나지 않는 쪽) */
function rollTarget(s: SortState, ball: { x: number; z: number }, from: { x: number; z: number }): { x: number; z: number } | null {
  const base = Math.atan2(ball.x - from.x, ball.z - from.z);
  const walls = [...layoutOf(s.sewing).walls, crateObb(s.sewing.crate)];
  for (const turn of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) {
    const a = base + turn;
    const to = { x: ball.x + Math.sin(a) * ROLL.dist, z: ball.z + Math.cos(a) * ROLL.dist };
    if (Math.hypot(to.x, to.z) > PLAZA_R - 2.2) continue;
    let ok = true;
    for (let k = 0.1; k <= 1.0001 && ok; k += 0.1) {
      const q = { x: ball.x + (to.x - ball.x) * k, z: ball.z + (to.z - ball.z) * k };
      if (walls.some((w) => overlaps(q, 0.35, w))) ok = false;
    }
    if (ok) return to;
  }
  return null;
}

function updateBall(s: SortState, dt: number, fx: SortEvent[]): SortState {
  const it = s.items.find((i) => i.id === ROLL.item)!;
  const r = s.ball.roll;
  if (r) {
    const t = Math.min(1, r.t + dt / ROLL.sec);
    const e = 1 - (1 - t) * (1 - t); // 처음 빠르고 끝에 느리게
    const x = r.fx + (r.tx - r.fx) * e, z = r.fz + (r.tz - r.fz) * e;
    return { ...s, ball: { ...s.ball, roll: t >= 1 ? null : { ...r, t } }, items: s.items.map((i) => (i.id === ROLL.item ? { ...i, x, z, homeX: t >= 1 ? x : i.homeX, homeZ: t >= 1 ? z : i.homeZ } : i)) };
  }
  if (s.ball.flees <= 0 || it.carriedBy || it.sorted) return s;
  const elves = s.sewing.players.filter((p) => p.connected);
  const chaser = elves.filter((p) => near(p, it, ROLL.fleeR)).sort((a, b) => dist(a, it) - dist(b, it))[0];
  if (!chaser) return s;
  // 둘이 둘러싸면(다른 요정도 가까이) 갈 곳이 없어 선다
  if (elves.some((p) => p.id !== chaser.id && near(p, it, ROLL.corner))) return s;
  const to = rollTarget(s, it, chaser);
  if (!to) return s;
  fx.push({ type: 'roll', itemId: it.id });
  return { ...s, ball: { flees: s.ball.flees - 1, roll: { fx: it.x, fz: it.z, tx: to.x, tz: to.z, t: 0 } } };
}

/** 얼음판: 위에 있는 요정은 미끄러진다(빠르기가 천천히 바뀐다). 재봉틀 손잡이를 쥐었으면 빼고 */
function applyIce(before: SortState, s: SortState, dt: number): SortState {
  const walls = [...layoutOf(s.sewing).walls, crateObb(s.sewing.crate)];
  const slide: SortState['slide'] = {};
  const players = s.sewing.players.map((p) => {
    const b = before.sewing.players.find((q) => q.id === p.id)!;
    if (!p.connected || p.holding !== null || !onIce(b)) return p;
    const want = { vx: (p.x - b.x) / dt, vz: (p.z - b.z) / dt };
    const v0 = before.slide[p.id] ?? want;
    const k = 1 - Math.exp(-dt * 1.6);
    const v = { vx: v0.vx + (want.vx - v0.vx) * k, vz: v0.vz + (want.vz - v0.vz) * k };
    const nx = b.x + v.vx * dt, nz = b.z + v.vz * dt;
    if (walls.some((w) => overlaps({ x: nx, z: nz }, 0.35, w))) return p;
    slide[p.id] = v;
    const sp = Math.hypot(v.vx, v.vz);
    return { ...p, x: nx, z: nz, moving: sp > 0.3 };
  });
  return { ...s, slide, sewing: { ...s.sewing, players } };
}

function checkComplete(s: SortState, fx: SortEvent[]): SortState {
  if (s.complete || !s.crateSorted || !s.items.every((i) => i.sorted)) return s; // 선물 넷 + 부품 셋(고침) + 재봉틀
  fx.push({ type: 'complete' });
  return { ...s, complete: true };
}

export function step(state: SortState, inputs: Record<string, SewingInput>, dt: number): { state: SortState; events: SortEvent[] } {
  const fx: SortEvent[] = [];
  let s = state;
  const sewInputs: Record<string, SewingInput> = {};

  // 1) 행동 나누기: 가벼운 선물 쪽이면 여기서 처리하고, 재봉틀 쪽이면 운반 규칙으로 넘긴다
  for (const p of s.sewing.players) {
    const inp = inputs[p.id];
    sewInputs[p.id] = inp ? { ...inp, actionDown: false } : { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
    if (!inp?.actionDown) continue;
    const a = planAction(s, p.id);
    if (a.kind === 'pick') {
      s = { ...s, items: applyAction(p.id, s.items, { kind: 'pick', itemId: a.itemId }) as SortItem[] };
      // 잡힌 공은 더 달아나지 않는다
      if (a.itemId === ROLL.item) s = { ...s, ball: { flees: 0, roll: null } };
      fx.push({ type: 'pick', playerId: p.id, itemId: a.itemId });
    } else if (a.kind === 'drop') {
      const plan = dropPlan(s, p.id);
      if (plan.kind === 'drop') {
        s = { ...s, items: applyAction(p.id, s.items, plan) as SortItem[] };
        fx.push({ type: 'drop', playerId: p.id, itemId: a.itemId });
        s = settleItem(s, a.itemId, fx);
      }
    } else if (a.kind === 'blocked') {
      fx.push({ type: 'blocked', playerId: p.id, itemId: a.itemId });
    } else if (a.kind === 'give') {
      // 도토에게 부품을 건넨다 → 도토가 썰매에 단다
      s = { ...s, items: s.items.map((i) => (i.id === a.itemId ? { ...i, carriedBy: null, sorted: true, x: DOTO.x, z: DOTO.z } : i)) };
      const it = s.items.find((i) => i.id === a.itemId)!;
      fx.push({ type: 'fixed', playerId: p.id, itemId: a.itemId, part: it.part!, left: s.items.filter((i) => i.part && !i.sorted).length });
    } else if (a.kind === 'dig') {
      const left = s.dig - 1;
      s = { ...s, dig: left };
      fx.push({ type: 'dig', playerId: p.id, left });
      if (left === 0) {
        s = { ...s, items: s.items.map((i) => (i.id === DIG.item ? { ...i, x: DIG.out.x, z: DIG.out.z, homeX: DIG.out.x, homeZ: DIG.out.z } : i)) };
        fx.push({ type: 'revealed', itemId: DIG.item });
      }
    } else if (a.kind === 'shake') {
      const left = s.shake - 1;
      s = { ...s, shake: left };
      fx.push({ type: 'shake', playerId: p.id, left });
      if (left === 0) {
        s = { ...s, items: s.items.map((i) => (i.id === SHAKE.item ? { ...i, x: SHAKE.drop.x, z: SHAKE.drop.z, homeX: SHAKE.drop.x, homeZ: SHAKE.drop.z } : i)) };
        fx.push({ type: 'fell', itemId: SHAKE.item });
      }
    } else if (a.kind === 'snowball') {
      s = { ...s, snowballs: [...s.snowballs, p.id] };
      fx.push({ type: 'snowball', playerId: p.id });
    } else if (a.kind === 'throw') {
      const path = throwPath(s, p.id);
      s = { ...s, snowballs: s.snowballs.filter((id) => id !== p.id) };
      fx.push({ type: 'throw', playerId: p.id, ...path });
    } else if (a.kind === 'bell') {
      if (s.bellCool <= 0) {
        s = { ...s, bellCool: BELL.cool };
        fx.push({ type: 'bell', playerId: p.id });
      }
    } else if (a.kind === 'sewing') {
      sewInputs[p.id] = { ...sewInputs[p.id]!, actionDown: true };
    }
  }

  // 2) 재봉틀 운반과 모든 요정의 이동(가벼운 선물을 든 요정도 맨몸 요정처럼 걷는다)
  const before = s;
  const r = sewingStep(s.sewing, sewInputs, dt);
  s = { ...s, sewing: r.state, bellCool: Math.max(0, s.bellCool - dt) };
  s = applyIce(before, s, dt);
  for (const e of r.events) {
    fx.push({ type: 'sewing', event: e });
    if (e.type === 'delivered' && !s.crateSorted) {
      s = { ...s, crateSorted: true };
      fx.push({ type: 'sorted', itemId: 'sewing', dest: 'tailor' });
    }
  }

  // 3) 들고 있는 선물은 든 요정을 따라다닌다(놓을 때 앞쪽으로 내려놓는다)
  s = {
    ...s,
    items: s.items.map((i) => {
      if (!i.carriedBy) return i;
      const p = s.sewing.players.find((q) => q.id === i.carriedBy);
      return p ? { ...i, x: p.x, z: p.z } : i;
    }),
  };
  s = updateBall(s, dt, fx);
  return { state: checkComplete(s, fx), events: fx };
}

/** 연결이 끊긴 요정: 들고 있던 선물은 원래 자리로 */
export function dropAllOf(s: SortState, playerId: string): SortState {
  return { ...s, snowballs: s.snowballs.filter((id) => id !== playerId), items: s.items.map((i) => (i.carriedBy === playerId ? { ...i, carriedBy: null, x: i.homeX, z: i.homeZ } : i)) };
}
