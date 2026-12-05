// 0장 모으기 규칙(명세서 §5 0장). 방장만 계산한다. three.js·DOM에 의존하지 않는다.
//
// - 가벼운 선물 네 개는 혼자 들고 놓는다(core/carry). 재봉틀은 두 요정이 양끝을 함께 든다(core/sewing, 'ch0' 배치).
// - 트리 앞 모으는 곳(data/chapter0 COLLECT)에 놓으면 그 자리에 둔다(다시 집지 않는다). 받는 사람별로 나누지 않는다.
// - 재봉틀은 가운데가 모으는 곳 가운데 둘레에 오게 내려놓으면 된다.
// - 놀거리(2026-12-03): 스케치북은 눈더미에 묻혀 파내고, 색연필 통은 노점 차양 위라 기둥을 흔들어 떨어뜨리고,
//   축구공은 다가가면 굴러 달아난다(두 번, 둘이 둘러싸면 안 달아난다). 썰매 부품 셋은 도토에게 가져다주면 고친다.
//   루돌프(2026-12-04): 불시착 때 달아난 순록 두 마리를 찾아 곁에서 꾹(달래기) → 그 요정을 따라 걷는다(요정 발자취) → 썰매 앞 고삐 자리 가까이 오면 선다.
//   덤: 눈더미에서 눈뭉치를 뭉쳐 던지기(눈사람·트리·도토·산타·친구가 반응), 트리 종 울리기, 얼음판에서 미끄러지기.
// - 네 선물과 재봉틀이 모두 모이고 부품 셋을 고치고 루돌프 둘이 썰매 앞에 오면 0장 완료(한 번만).
import { applyAction, chooseTarget, planAction as planCarry, PICK_RANGE, type Item } from './carry';
import { overlaps, type Collider } from './collision';
import { createSewing, crateObb, FREE_SPEED, gripPos, layoutOf, planAction as planSewing, step as sewingStep, type SewingEvent, type SewingInput, type SewingState } from './sewing';
import { BELL, CH0, DIG, GIVE_R, HOLD, ICE, inCollect, PARTS, RUG_CRATE, RUG_SLOTS, ROLL, SHAKE, SNOW_REACH, SNOW_SOURCES, SORT_GIFTS, THROW, THROW_TARGETS, type Dest, type PartKind } from '../data/chapter0';
import { PLAZA_R, TREE_BED } from '../data/plaza';
import { RUDOLPH_FOLLOW, RUDOLPH_HITCH, RUDOLPH_IDS, RUDOLPH_LOST, RUDOLPH_REACH, type RudolphId } from '../data/rudolph';

export interface SortItem extends Item {
  /** 선물은 받는 사람, 썰매 부품은 'sleigh' */
  dest: Dest | 'sleigh';
  /** 썰매 부품이면 그 종류(도토에게 건네면 sorted = 고쳤다) */
  part?: PartKind;
  homeX: number;
  homeZ: number;
  sorted: boolean;
  /** 깔개 앞줄 몇째 자리에 섰나(가지런히) */
  slot?: number;
}

export type HoldKind = 'dig' | 'shake' | 'snowball' | 'calm';

/** 루돌프: 서 있다(lost, 처음엔 달아난 자리, 손을 놓으면 그 자리) → 누르고 있는 요정을 따라온다(follow) → 썰매 앞 고삐 자리(home) */
export interface Rudolph {
  id: RudolphId;
  x: number;
  z: number;
  mode: 'lost' | 'follow' | 'home';
  leader: string | null;
  /** 따라가는 요정이 지나온 자리(앞부터) */
  trail: { x: number; z: number }[];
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
  /** 꾹 누르는 중인 마법 동작(요정별, t초 모임) */
  charge: Record<string, { kind: HoldKind; t: number; key?: RudolphId }>;
  /** 루돌프 두 마리 */
  rudolphs: Rudolph[];
  /** 눈뭉치 힘 모으기(요정별 0~1, 누르는 동안 오르고 떼면 던진다) */
  aim: Record<string, number>;
}

export type ThrowTarget = 'snowman' | 'tree' | 'doto' | 'santa' | 'wall' | `elf:${string}` | null;

export type SortEvent =
  | { type: 'pick'; playerId: string; itemId: string }
  | { type: 'drop'; playerId: string; itemId: string }
  | { type: 'sorted'; itemId: string; dest: Dest; from?: { x: number; z: number; yaw?: number } }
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
  | { type: 'throw'; playerId: string; from: { x: number; z: number }; to: { x: number; z: number }; target: ThrowTarget; power: number }
  | { type: 'charge'; playerId: string; kind: HoldKind }
  | { type: 'chargeStop'; playerId: string }
  | { type: 'aim'; playerId: string }
  | { type: 'bell'; playerId: string }
  | { type: 'calm'; playerId: string; id: RudolphId }
  | { type: 'rudolphHome'; id: RudolphId; playerId: string | null }
  | { type: 'rudolphLost'; id: RudolphId; far: boolean; x: number; z: number };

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
  | { kind: 'calm'; id: RudolphId }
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
    charge: {},
    aim: {},
    rudolphs: RUDOLPH_IDS.map((id) => ({ id, x: RUDOLPH_LOST[id].x, z: RUDOLPH_LOST[id].z, mode: 'lost' as const, leader: null, trail: [] })),
  };
}

/** 시험용: 루돌프 둘을 이미 썰매 앞에 데려온 것으로 */
export function homeRudolphs(s: SortState): SortState {
  return { ...s, rudolphs: s.rudolphs.map((r) => ({ ...r, mode: 'home', leader: null, trail: [], x: RUDOLPH_HITCH[r.id].x, z: RUDOLPH_HITCH[r.id].z })) };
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
  const lost = s.rudolphs.filter((r) => r.mode === 'lost' && near(p, r, RUDOLPH_REACH)).sort((a, b) => dist(p, a) - dist(p, b))[0];
  if (lost) return { kind: 'calm', id: lost.id };
  if (s.dig > 0 && near(p, DIG, DIG.reach)) return { kind: 'dig' };
  if (s.shake > 0 && near(p, SHAKE, SHAKE.reach)) return { kind: 'shake' };
  if (nearSnow(p)) return { kind: 'snowball' };
  if (near(p, TREE_BED, BELL.reach)) return { kind: 'bell' };
  return { kind: 'none' };
}

/** 눈뭉치가 날아가 처음 닿는 것(없으면 사거리 끝 눈밭) */
export function throwRange(power: number): number {
  return THROW.min + (THROW.range - THROW.min) * Math.max(0, Math.min(1, power));
}

export function throwPath(s: SortState, playerId: string, power = 1): { from: { x: number; z: number }; to: { x: number; z: number }; target: ThrowTarget } {
  const range = throwRange(power);
  const p = s.sewing.players.find((q) => q.id === playerId)!;
  const fx = Math.sin(p.facing), fz = Math.cos(p.facing);
  const from = { x: p.x + fx * 0.45, z: p.z + fz * 0.45 };
  const walls = layoutOf(s.sewing).walls;
  const elves = s.sewing.players.filter((q) => q.connected && q.id !== playerId);
  for (let d = 0.15; d <= range; d += 0.15) {
    const at = { x: from.x + fx * d, z: from.z + fz * d };
    for (const q of elves) if (near(at, q, 0.45)) return { from, to: { x: q.x, z: q.z }, target: `elf:${q.id}` };
    if (near(at, DOTO, 0.55)) return { from, to: { x: DOTO.x, z: DOTO.z }, target: 'doto' };
    if (near(at, CH0.santaHold, 1.3)) return { from, to: at, target: 'santa' };
    for (const t of THROW_TARGETS) if (near(at, t, t.r)) return { from, to: at, target: t.id };
    if (walls.some((w) => overlaps(at, 0.08, w))) return { from, to: at, target: 'wall' };
  }
  return { from, to: { x: from.x + fx * range, z: from.z + fz * range }, target: null };
}

/** 선물 하나를 놓은 뒤: 모으는 곳 안이면 그 자리에 둔다 */
function settleItem(s: SortState, itemId: string, fx: SortEvent[]): SortState {
  const it = s.items.find((i) => i.id === itemId)!;
  // 썰매 부품은 모으는 곳이 아니라 도토에게
  if (it.part || it.dest === 'sleigh' || !inCollect(it)) return s;
  // 가지런히: 비어 있는 앞줄 자리 중 놓은 곳에서 가장 가까운 자리로
  const used = new Set(s.items.filter((i) => i.slot !== undefined).map((i) => i.slot));
  let slot = -1;
  RUG_SLOTS.forEach((q, k) => {
    if (!used.has(k) && (slot < 0 || dist(q, it) < dist(RUG_SLOTS[slot]!, it))) slot = k;
  });
  const at = slot >= 0 ? RUG_SLOTS[slot]! : { x: it.x, z: it.z };
  fx.push({ type: 'sorted', itemId, dest: it.dest, from: { x: it.x, z: it.z } });
  return { ...s, items: s.items.map((i) => (i.id === itemId ? { ...i, sorted: true, x: at.x, z: at.z, homeX: at.x, homeZ: at.z, ...(slot >= 0 ? { slot } : {}) } : i)) };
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
  if (s.complete || !s.crateSorted || !s.items.every((i) => i.sorted) || !s.rudolphs.every((r) => r.mode === 'home')) return s; // 선물 넷 + 부품 셋(고침) + 재봉틀 + 루돌프 둘
  fx.push({ type: 'complete' });
  return { ...s, complete: true };
}

/** 꾹 누르기가 다 찼다: 마법 동작 한 번 */
function applyHold(s: SortState, playerId: string, kind: HoldKind, fx: SortEvent[], key?: RudolphId): SortState {
  if (kind === 'calm') {
    const r = s.rudolphs.find((q) => q.id === key && q.mode === 'lost');
    if (!r) return s;
    s = { ...s, rudolphs: s.rudolphs.map((q) => (q.id === r.id ? { ...q, mode: 'follow', leader: playerId, trail: [] } : q)) };
    fx.push({ type: 'calm', playerId, id: r.id });
  } else if (kind === 'dig') {
    const left = s.dig - 1;
    s = { ...s, dig: left };
    fx.push({ type: 'dig', playerId, left });
    if (left === 0) {
      s = { ...s, items: s.items.map((i) => (i.id === DIG.item ? { ...i, x: DIG.out.x, z: DIG.out.z, homeX: DIG.out.x, homeZ: DIG.out.z } : i)) };
      fx.push({ type: 'revealed', itemId: DIG.item });
    }
  } else if (kind === 'shake') {
    const left = s.shake - 1;
    s = { ...s, shake: left };
    fx.push({ type: 'shake', playerId, left });
    if (left === 0) {
      s = { ...s, items: s.items.map((i) => (i.id === SHAKE.item ? { ...i, x: SHAKE.drop.x, z: SHAKE.drop.z, homeX: SHAKE.drop.x, homeZ: SHAKE.drop.z } : i)) };
      fx.push({ type: 'fell', itemId: SHAKE.item });
    }
  } else {
    s = { ...s, snowballs: [...s.snowballs, playerId] };
    fx.push({ type: 'snowball', playerId });
  }
  return s;
}

export function step(state: SortState, inputs: Record<string, SewingInput>, dt: number): { state: SortState; events: SortEvent[] } {
  const fx: SortEvent[] = [];
  let s = state;
  const sewInputs: Record<string, SewingInput> = {};

  // 1) 행동 나누기: 가벼운 선물 쪽이면 여기서 처리하고, 재봉틀 쪽이면 운반 규칙으로 넘긴다
  for (const p of s.sewing.players) {
    const inp = inputs[p.id];
    sewInputs[p.id] = inp ? { ...inp, actionDown: false } : { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
    // 눈뭉치 힘 모으기: 누르는 동안 힘이 오르고, 떼면 그 힘만큼 멀리 던진다
    if (s.aim[p.id] !== undefined) {
      if (inp?.actionHeld && s.snowballs.includes(p.id)) {
        s = { ...s, aim: { ...s.aim, [p.id]: Math.min(1, s.aim[p.id]! + dt / THROW.charge) } };
        continue;
      }
      const power = s.aim[p.id]!;
      const { [p.id]: _gone, ...aim } = s.aim;
      s = { ...s, aim };
      if (!s.snowballs.includes(p.id)) continue;
      const path = throwPath(s, p.id, power);
      s = { ...s, snowballs: s.snowballs.filter((id) => id !== p.id) };
      fx.push({ type: 'throw', playerId: p.id, ...path, power });
      continue;
    }
    // 꾹 누르는 마법 동작: HOLD.sec초를 채우면 한 번. 떼거나 자리를 벗어나면 처음부터
    const ch = s.charge[p.id];
    if (ch && !inp?.actionDown) {
      const now = planAction(s, p.id);
      const still = inp?.actionHeld && now.kind === ch.kind && (now.kind !== 'calm' || now.id === ch.key);
      if (!still) {
        const { [p.id]: _gone, ...charge } = s.charge;
        s = { ...s, charge };
        fx.push({ type: 'chargeStop', playerId: p.id });
        continue;
      }
      const t = ch.t + dt;
      if (t < (ch.kind === 'calm' ? RUDOLPH_FOLLOW.calm : HOLD.sec)) {
        s = { ...s, charge: { ...s.charge, [p.id]: { ...ch, t } } };
        continue;
      }
      // 다 모였다: 한 번 하고, 계속 누르면 다시 모은다(눈뭉치는 손에 쥐었으니 끝)
      s = { ...s, charge: { ...s.charge, [p.id]: { ...ch, t: 0 } } };
      s = applyHold(s, p.id, ch.kind, fx, ch.key);
      if (ch.kind === 'snowball' || ch.kind === 'calm' || (ch.kind === 'dig' && s.dig <= 0) || (ch.kind === 'shake' && s.shake <= 0)) {
        const { [p.id]: _gone, ...charge } = s.charge;
        s = { ...s, charge };
      }
      continue;
    }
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
    } else if (a.kind === 'dig' || a.kind === 'shake' || a.kind === 'snowball') {
      s = { ...s, charge: { ...s.charge, [p.id]: { kind: a.kind, t: 0 } } };
      fx.push({ type: 'charge', playerId: p.id, kind: a.kind });
    } else if (a.kind === 'calm') {
      s = { ...s, charge: { ...s.charge, [p.id]: { kind: 'calm', t: 0, key: a.id } } };
      fx.push({ type: 'charge', playerId: p.id, kind: 'calm' });
    } else if (a.kind === 'throw') {
      s = { ...s, aim: { ...s.aim, [p.id]: 0 } };
      fx.push({ type: 'aim', playerId: p.id });
    } else if (a.kind === 'bell') {
      if (s.bellCool <= 0) {
        s = { ...s, bellCool: BELL.cool };
        fx.push({ type: 'bell', playerId: p.id });
      }
    } else if (a.kind === 'sewing') {
      sewInputs[p.id] = { ...sewInputs[p.id]!, actionDown: true };
    }
  }

  // 루돌프를 이끄는 요정은 루돌프 걸음에 맞춰 천천히 걷는다(동물을 끌고 가는 게 아니라 함께 걷는다)
  for (const rd of s.rudolphs) {
    const li = rd.mode === 'follow' && rd.leader ? sewInputs[rd.leader] : undefined;
    if (li) {
      const k = RUDOLPH_FOLLOW.lead / FREE_SPEED;
      sewInputs[rd.leader!] = { ...li, move: { x: li.move.x * k, y: li.move.y * k } };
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
      // 가지런히: 상자는 깔개 뒷줄 가운데에 깔개와 나란히(긴 쪽 방향은 놓은 방향에 가까운 쪽)
      const c = s.sewing.crate;
      const flip = Math.cos(c.yaw - RUG_CRATE.yaw) < 0 ? Math.PI : 0;
      const crate = { ...c, x: RUG_CRATE.x, z: RUG_CRATE.z, yaw: RUG_CRATE.yaw + flip };
      s = { ...s, crateSorted: true, sewing: { ...s.sewing, crate, players: pushOut(s.sewing.players, crate) } };
      fx.push({ type: 'sorted', itemId: 'sewing', dest: 'tailor', from: { x: c.x, z: c.z, yaw: c.yaw } });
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
  s = updateRudolphs(s, inputs, dt, fx);
  return { state: checkComplete(s, fx), events: fx };
}

/**
 * 루돌프: 이끄는 요정이 E·손 단추를 누르고 있는 동안만, 그 요정이 지나온 자리를 따라 천천히 걷는다(gap m 뒤에서).
 * 손을 떼거나 너무 멀어지면(lose m) 그 자리에 선다(다시 곁에서 꾹 누르면 또 따라온다). 썰매 앞 고삐 자리 가까이 오면 그 자리에 선다
 */
function updateRudolphs(s: SortState, inputs: Record<string, SewingInput>, dt: number, fx: SortEvent[]): SortState {
  if (!s.rudolphs.some((r) => r.mode === 'follow')) return s;
  const F = RUDOLPH_FOLLOW;
  const rudolphs = s.rudolphs.map((r): Rudolph => {
    if (r.mode !== 'follow') return r;
    const p = s.sewing.players.find((q) => q.id === r.leader);
    if (!p || !p.connected || !inputs[p.id]?.actionHeld || dist(r, p) > F.lose) {
      // far: 너무 멀어져 빛 끈이 끊겼다(화면에서 툭 끊기는 반짝)
      const far = !!p && dist(r, p) > F.lose;
      fx.push({ type: 'rudolphLost', id: r.id, far, x: p ? (r.x + p.x) / 2 : r.x, z: p ? (r.z + p.z) / 2 : r.z });
      return { ...r, mode: 'lost', leader: null, trail: [] };
    }
    let trail = r.trail;
    const last = trail[trail.length - 1];
    if (!last || dist(last, p) > 0.4) trail = [...trail, { x: p.x, z: p.z }].slice(-40);
    let x = r.x, z = r.z;
    if (dist(r, p) > F.gap) {
      let budget = F.speed * dt;
      // 지나온 자리를 하나씩 밟는다(요정이 돌아간 길로 가니 벽·트리를 뚫지 않는다)
      while (budget > 0 && trail.length && dist({ x, z }, p) > F.gap) {
        const q = trail[0]!;
        const d = dist({ x, z }, q);
        if (d <= budget) {
          x = q.x;
          z = q.z;
          budget -= d;
          trail = trail.slice(1);
        } else {
          x += ((q.x - x) / d) * budget;
          z += ((q.z - z) / d) * budget;
          budget = 0;
        }
      }
    }
    const hitch = RUDOLPH_HITCH[r.id];
    if (dist({ x, z }, hitch) <= F.home) {
      fx.push({ type: 'rudolphHome', id: r.id, playerId: p.id });
      return { ...r, mode: 'home', leader: null, trail: [], x: hitch.x, z: hitch.z };
    }
    return { ...r, x, z, trail };
  });
  return { ...s, rudolphs };
}

/** 상자가 자리를 옮긴 뒤 상자 안에 들어간 요정은 바깥으로 밀어낸다 */
function pushOut<P extends { x: number; z: number }>(players: P[], crate: { x: number; z: number; yaw: number }): P[] {
  const box = crateObb(crate);
  return players.map((p) => {
    if (!overlaps(p, 0.36, box)) return p;
    const ax = { x: Math.sin(crate.yaw), z: Math.cos(crate.yaw) }, bx = { x: ax.z, z: -ax.x };
    const dx = p.x - crate.x, dz = p.z - crate.z;
    const a = dx * ax.x + dz * ax.z, b = dx * bx.x + dz * bx.z;
    // 가까운 변 바깥으로
    const outA = box.ha + 0.4 - Math.abs(a), outB = box.hb + 0.4 - Math.abs(b);
    const q = outA < outB ? { a: Math.sign(a || 1) * (box.ha + 0.4), b } : { a, b: Math.sign(b || 1) * (box.hb + 0.4) };
    return { ...p, x: crate.x + ax.x * q.a + bx.x * q.b, z: crate.z + ax.z * q.a + bx.z * q.b };
  });
}

/** 연결이 끊긴 요정: 들고 있던 선물은 원래 자리로 */
export function dropAllOf(s: SortState, playerId: string): SortState {
  const { [playerId]: _c, ...charge } = s.charge;
  const { [playerId]: _a, ...aim } = s.aim;
  const rudolphs = s.rudolphs.map((r) => (r.leader === playerId ? { ...r, mode: 'lost' as const, leader: null, trail: [] } : r)); // 그 자리에 선다
  return { ...s, charge, aim, rudolphs, snowballs: s.snowballs.filter((id) => id !== playerId), items: s.items.map((i) => (i.carriedBy === playerId ? { ...i, carriedBy: null, x: i.homeX, z: i.homeZ } : i)) };
}
