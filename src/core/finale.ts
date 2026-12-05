// 5장·6장 놀이 규칙(명세서 §5 5·6장). 방장만 계산한다. three.js·DOM 없음.
//
// 5장(2026-12-04 다시 짬: 준비 → 양말 → 가방 → 단체사진):
//   ① 출발 준비(순서 자유): 방울 꾸러미를 주워 썰매 고리에 건다(꾹 1초) · 썰매 날 눈덩이 두 개를 턴다(각각 꾹 1.2초) ·
//      풀 뜯는 루돌프 두 마리에게 고삐를 맨다(한 마리씩 꾹 1.4초 → 썰매 앞으로 걸어간다) ·
//      빈 자루를 함께 꾹 눌러 썰매 뒤칸에 싣는다(둘 이상이면 두 요정, 혼자면 하나). 자루를 실으면 그 뒤에 가려 있던 빨간 양말이 보인다.
//   ② 빈 양말: 입구를 살짝 벌려 들여다본다(둘 이상이면 서로 다른 두 요정, 혼자면 한 번) → 산타는 썰매 뒤로 날을 살피러 간다.
//   ③ 산타 선물 만들기(2026-12-05): 가방 앞에서 행동 → 조각 하나를 꺼내 든다 → 옆 빈 상자 앞에서 행동 → 넣는다(넷 다) →
//      상자 양옆에서 함께 꾹(포장지 접기: 둘이면 양옆 동시에, 한쪽만 오래 누르면 종이가 구겨진다) →
//      양옆 리본 끝을 당긴다(둘이면 0.6초 안에 함께: 반듯한 나비, 늦으면 한쪽만 큰 나비) → 'tied' → 'opened'
//      (연출: 다 만든 선물을 보고 → 상자 틈에서 빛 → 네 빛 → 스노글로브, 묶은 요정이 등 뒤에 숨긴다). 잘하든 망치든 결과는 같다.
//   ④ 단체사진: 한 요정이 삼각대 단추를 누르면 예약(7초) → 그때 연결된 요정이 모두 자기 자리(표시된 원)에 서 있으면 찰칵('shot').
//      한 명이라도 비면 불빛만 깜박이고 다시('miss'). 찰칵 뒤 연출이 끝나면 팀 시계 openBag(5장 완료, 스노글로브는 연 요정 손에).
// 6장: 스노글로브를 든 요정이 산타 앞에서 행동 → 'deliver'(팀 시계 deliver: 자동 전달 없음, 그 순간 시계 정지).
//   아무도 안 들고 있으면(나간 요정이 들고 있었으면) 안전 지점에 있다 → 가까이에서 행동으로 든다('take').
import type { Collider } from './collision';
import { RUDOLPH_GRAZE, RUDOLPH_HITCH, RUDOLPH_IDS, RUDOLPH_R, RUDOLPH_REACH, type RudolphId } from '../data/rudolph';
import { stepPlayer, type PlayerState, type World } from './player';
import type { SewingInput } from './sewing';
import {
  BAG,
  BELLS_AT,
  FINALE_BOUNDS,
  FINALE_COLLIDERS,
  FINALE_REACH,
  GLOBE_SAFE,
  HOOK,
  PHOTO_PLAY,
  PREP_HOLD,
  RUNNER_SNOW,
  SACK,
  CRAFT,
  GIFT_BOX,
  SCRAPS,
  WRAP_SIDES,
  type ScrapId,
  type WrapSide,
  SACK_COLLIDER,
  SANTA_AWAY,
  SANTA_SPOT,
  STOCKING,
  type RunnerId,
} from '../data/finale';

export const CAMERA_YAW = Math.PI / 4;

export interface FinalePlayer extends PlayerState {
  id: string;
  connected: boolean;
}

export type PrepHold = 'hang' | 'brush' | 'rein' | 'lift' | 'wrap';
type Pos = { x: number; z: number };

export interface FinaleState {
  chapter: 5 | 6;
  players: FinalePlayer[];
  /** 방울 꾸러미(바닥이거나 든 요정). 걸면 hung */
  items: { id: 'bells'; x: number; z: number; carriedBy: string | null }[];
  bellsHung: boolean;
  /** 털어 낸 썰매 날 눈덩이 */
  brushed: RunnerId[];
  /** 고삐를 맨 루돌프(썰매 앞에 선다) */
  reined: RudolphId[];
  /** 빈 자루를 실었다(양말이 보인다) / 함께 누른 시간 */
  sackLoaded: boolean;
  lift: number;
  /** 꾹 누르는 중(요정마다) */
  hold: Record<string, { kind: PrepHold; key: string; t: number }>;
  /** 빈 양말을 들여다본 요정(차례대로) */
  peeked: string[];
  /** 산타 선물 만들기: 조각 자리('bag' | 'box' | 든 요정), 포장(함께 누른 시간·한쪽만 끈 시간·구겨짐·다 접음), 리본(당긴 요정·첫 당김 뒤 시간·나비) */
  craft: {
    scraps: Record<ScrapId, string>;
    wrap: number;
    wrinkle: number;
    crumpled: boolean;
    wrapped: boolean;
    pulls: string[];
    pullT: number | null;
    bow: 'neat' | 'lopsided' | null;
  };
  /** 선물을 다 만들었다(→ 빛·스노글로브 연출) / 마지막에 묶은 요정 */
  opened: boolean;
  opener: string | null;
  /** 단체사진 자리(사진 구도의 요정 자리) · 예약 남은 시간(null = 안 누름) · 찍었다 · 빈자리로 놓친 횟수 */
  spots: Pos[];
  santaPhoto: Pos;
  tripod: Pos;
  timer: number | null;
  shot: boolean;
  misses: number;
  /** 스노글로브(6장): 든 요정, 바닥이면 자리 */
  globe: { holder: string | null; x: number; z: number } | null;
  delivered: boolean;
}

export type FinaleEvent =
  | { type: 'pick'; playerId: string; itemId: 'bells' }
  | { type: 'drop'; playerId: string; itemId: 'bells' }
  | { type: 'charge'; playerId: string; kind: PrepHold; key: string }
  | { type: 'chargeStop'; playerId: string }
  | { type: 'hung'; playerId: string }
  | { type: 'brushed'; playerId: string; id: RunnerId }
  | { type: 'reined'; playerId: string; id: RudolphId }
  | { type: 'loaded' }
  | { type: 'ready' }
  | { type: 'peek'; playerId: string; first: boolean }
  | { type: 'stockingChecked' }
  | { type: 'scrapTaken'; playerId: string; scrap: ScrapId }
  | { type: 'scrapIn'; playerId: string; scrap: ScrapId }
  | { type: 'crumpled' }
  | { type: 'wrapped' }
  | { type: 'pull'; playerId: string; side: WrapSide }
  | { type: 'tied'; neat: boolean }
  | { type: 'opened'; playerId: string }
  | { type: 'timerSet'; playerId: string }
  | { type: 'miss' }
  | { type: 'shot' }
  | { type: 'take'; playerId: string }
  | { type: 'deliver'; playerId: string }
  | { type: 'notYet'; playerId: string };

export type FinaleAction =
  | { kind: 'pick' }
  | { kind: 'drop' }
  | { kind: 'hold'; hold: PrepHold; key: string }
  | { kind: 'peek' }
  | { kind: 'takeScrap' }
  | { kind: 'putScrap' }
  | { kind: 'pull'; side: WrapSide }
  | { kind: 'timer' }
  | { kind: 'take' }
  | { kind: 'deliver' }
  | { kind: 'notYet' }
  | { kind: 'none' };

const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.z - b.z);
const GROUP: readonly PrepHold[] = ['lift', 'wrap'];

export interface FinaleSetup {
  /** 단체사진 자리(요정 순서대로), 산타 자리, 삼각대 */
  spots: readonly Pos[];
  santa: Pos;
  tripod: Pos;
}

export function createFinale(
  chapter: 5 | 6,
  players: readonly { id: string; x: number; z: number; facing: number }[],
  globeHolder: string | null = null,
  setup: FinaleSetup = { spots: [], santa: SANTA_SPOT, tripod: SANTA_SPOT },
): FinaleState {
  const done = chapter === 6;
  return {
    chapter,
    players: players.map((p) => ({ ...p, moving: false, connected: true })),
    items: done ? [] : [{ id: 'bells', x: BELLS_AT.x, z: BELLS_AT.z, carriedBy: null }],
    bellsHung: done,
    brushed: done ? RUNNER_SNOW.map((r) => r.id) : [],
    reined: done ? [...RUDOLPH_IDS] : [],
    sackLoaded: done,
    lift: 0,
    hold: {},
    peeked: [],
    craft: {
      scraps: Object.fromEntries(SCRAPS.map((id) => [id, done ? 'box' : 'bag'])) as Record<ScrapId, string>,
      wrap: done ? CRAFT.wrap : 0,
      wrinkle: 0,
      crumpled: false,
      wrapped: done,
      pulls: [],
      pullT: null,
      bow: done ? 'neat' : null,
    },
    opened: done,
    opener: done ? globeHolder : null,
    spots: setup.spots.map((p) => ({ x: p.x, z: p.z })),
    santaPhoto: { x: setup.santa.x, z: setup.santa.z },
    tripod: { x: setup.tripod.x, z: setup.tripod.z },
    timer: null,
    shot: done,
    misses: 0,
    globe: done ? { holder: globeHolder, x: GLOBE_SAFE.x, z: GLOBE_SAFE.z } : null,
    delivered: false,
  };
}

const connected = (s: FinaleState) => s.players.filter((p) => p.connected);
/** 함께 하는 일에 필요한 요정 수: 둘 이상이면 둘, 혼자면 하나 */
export function needFor(s: FinaleState): number {
  return connected(s).length >= 2 ? 2 : 1;
}
/** 출발 준비를 다 했다 */
export const prepDone = (s: FinaleState) => s.bellsHung && s.sackLoaded && RUDOLPH_IDS.every((r) => s.reined.includes(r)) && RUNNER_SNOW.every((r) => s.brushed.includes(r.id));
/** 빈 양말을 확인했는가: 둘 이상이면 서로 다른 두 요정, 혼자면 한 번 */
export function stockingChecked(s: FinaleState): boolean {
  return s.peeked.length >= Math.min(2, Math.max(1, connected(s).length));
}
/** 5장 지금 단계 */
export type Ch5Stage = 'prep' | 'craft' | 'photo' | 'done';
export function stageOf(s: FinaleState): Ch5Stage {
  if (s.chapter === 6 || s.shot) return 'done';
  if (s.opened) return 'photo';
  if (prepDone(s) && stockingChecked(s)) return 'craft';
  return 'prep';
}
/** 산타가 서 있는 자리(판정·그리기 함께): 준비 중엔 썰매 앞, 빈 양말을 본 뒤엔 썰매 뒤, 사진 때는 사진 자리 */
export function santaAt(s: FinaleState): Pos {
  if (s.chapter === 6) return SANTA_SPOT;
  if (s.opened) return s.santaPhoto;
  if (stockingChecked(s) && s.sackLoaded) return SANTA_AWAY;
  return SANTA_SPOT;
}

/** 루돌프가 서 있는 자리(판정): 고삐를 매기 전엔 눈밭, 맨 뒤엔 썰매 앞 */
export function rudolphAt(s: FinaleState, id: RudolphId): Pos {
  return s.reined.includes(id) ? RUDOLPH_HITCH[id] : RUDOLPH_GRAZE[id];
}

function worldOf(s: FinaleState): World {
  const sa = santaAt(s);
  const colliders: Collider[] = [...FINALE_COLLIDERS, { kind: 'circle', x: sa.x, z: sa.z, r: 0.9 }];
  if (!s.sackLoaded) colliders.push(SACK_COLLIDER);
  for (const id of RUDOLPH_IDS) {
    const rd = rudolphAt(s, id);
    colliders.push({ kind: 'circle', x: rd.x, z: rd.z, r: RUDOLPH_R });
  }
  return { colliders, bounds: FINALE_BOUNDS, cameraYaw: CAMERA_YAW };
}

/** 이 요정이 자기 사진 자리(i번째)에 서 있다 */
export function onSpot(s: FinaleState, i: number): boolean {
  const sp = s.spots[i];
  const p = s.players[i];
  return !!sp && !!p && dist(p, sp) <= PHOTO_PLAY.spotR;
}

export function planAction(s: FinaleState, playerId: string): FinaleAction {
  const p = s.players.find((q) => q.id === playerId);
  if (!p || !p.connected || s.delivered) return { kind: 'none' };
  if (s.chapter === 5) {
    const stage = stageOf(s);
    if (stage === 'done') return { kind: 'none' };
    if (stage === 'photo') {
      if (s.timer === null && dist(p, s.tripod) <= PHOTO_PLAY.reach) return { kind: 'timer' };
      return { kind: 'none' };
    }
    const held = s.items.find((i) => i.carriedBy === playerId);
    if (held) {
      if (dist(p, HOOK) <= FINALE_REACH.hook) return { kind: 'hold', hold: 'hang', key: 'hook' };
      return { kind: 'drop' };
    }
    const bells = s.items.find((i) => i.carriedBy === null && dist(p, i) <= FINALE_REACH.bells);
    if (bells) return { kind: 'pick' };
    for (const r of RUNNER_SNOW) if (!s.brushed.includes(r.id) && dist(p, r) <= FINALE_REACH.runner) return { kind: 'hold', hold: 'brush', key: r.id };
    // 두 마리가 가까이 있으니 더 가까운 쪽부터
    const rd = RUDOLPH_IDS.filter((id) => !s.reined.includes(id) && dist(p, RUDOLPH_GRAZE[id]) <= RUDOLPH_REACH).sort(
      (a, b) => dist(p, RUDOLPH_GRAZE[a]) - dist(p, RUDOLPH_GRAZE[b]),
    )[0];
    if (rd) return { kind: 'hold', hold: 'rein', key: rd };
    if (!s.sackLoaded && dist(p, SACK) <= FINALE_REACH.sack + SACK.r) return { kind: 'hold', hold: 'lift', key: 'sack' };
    if (s.sackLoaded && dist(p, STOCKING) <= FINALE_REACH.stocking + STOCKING.r && !s.peeked.includes(playerId)) return { kind: 'peek' };
    if (stage === 'craft') return planCraft(s, p);
    if (dist(p, BAG) <= FINALE_REACH.bag + BAG.r) return { kind: 'notYet' };
    return { kind: 'none' };
  }
  const g = s.globe;
  if (!g) return { kind: 'none' };
  if (g.holder === playerId) return dist(p, SANTA_SPOT) <= FINALE_REACH.santa ? { kind: 'deliver' } : { kind: 'none' };
  if (g.holder === null && dist(p, g) <= FINALE_REACH.globe) return { kind: 'take' };
  return { kind: 'none' };
}

/** 산타 선물 만들기: 조각 꺼내기·넣기 → 포장(양옆 꾹) → 리본(양옆 당기기) */
function planCraft(s: FinaleState, p: FinalePlayer): FinaleAction {
  const c = s.craft;
  const carrying = SCRAPS.some((id) => c.scraps[id] === p.id);
  if (carrying) return dist(p, GIFT_BOX) <= FINALE_REACH.box + GIFT_BOX.r ? { kind: 'putScrap' } : { kind: 'none' };
  if (SCRAPS.some((id) => c.scraps[id] === 'bag') && dist(p, BAG) <= FINALE_REACH.bag + BAG.r) return { kind: 'takeScrap' };
  const side = nearSide(p);
  if (!side) return { kind: 'none' };
  if (SCRAPS.some((id) => c.scraps[id] !== 'box')) return { kind: 'notYet' };
  if (!c.wrapped) return { kind: 'hold', hold: 'wrap', key: side };
  if (!c.bow && !c.pulls.includes(p.id)) return { kind: 'pull', side };
  return { kind: 'none' };
}

/** 상자 옆(포장지·리본 끝을 잡는 자리) */
function nearSide(p: Pos): WrapSide | null {
  for (const k of ['L', 'R'] as const) if (dist(p, WRAP_SIDES[k]) <= FINALE_REACH.side) return k;
  return null;
}

const sameHold = (a: FinaleAction, h: { kind: PrepHold; key: string }) => a.kind === 'hold' && a.hold === h.kind && a.key === h.key;

/** 꾹 누르기 진행(0~1): 혼자 하는 일은 자기 시간, 함께 싣기는 함께 찬 시간 */
export function holdProgress(s: FinaleState, playerId: string): number | null {
  const h = s.hold[playerId];
  if (!h) return null;
  if (h.kind === 'lift') return Math.min(1, s.lift / PREP_HOLD.lift);
  if (h.kind === 'wrap') return Math.min(1, s.craft.wrap / CRAFT.wrap);
  return Math.min(1, h.t / PREP_HOLD[h.kind]);
}

/** 단체사진 예약: 남은 비율(1 → 0), 없으면 null */
export function timerLeft(s: FinaleState): number | null {
  return s.timer === null ? null : Math.max(0, s.timer / PHOTO_PLAY.timer);
}

export function step(state: FinaleState, inputs: Record<string, SewingInput>, dt: number): { state: FinaleState; events: FinaleEvent[] } {
  const fx: FinaleEvent[] = [];
  let s = state;
  const wasReady = prepDone(s);
  const stopHold = (id: string) => {
    const { [id]: _gone, ...hold } = s.hold;
    s = { ...s, hold };
    fx.push({ type: 'chargeStop', playerId: id });
  };

  // 1) 꾹 누르는 중
  for (const p of s.players) {
    const h = s.hold[p.id];
    if (!h) continue;
    if (!p.connected || !inputs[p.id]?.actionHeld || !sameHold(planAction(s, p.id), h)) {
      stopHold(p.id);
      continue;
    }
    const t = h.t + dt;
    if (GROUP.includes(h.kind) || t < PREP_HOLD[h.kind as Exclude<PrepHold, 'wrap'>]) {
      s = { ...s, hold: { ...s.hold, [p.id]: { ...h, t } } };
      continue;
    }
    if (h.kind === 'hang') {
      s = { ...s, items: s.items.filter((i) => i.carriedBy !== p.id), bellsHung: true };
      fx.push({ type: 'hung', playerId: p.id });
    } else if (h.kind === 'brush') {
      s = { ...s, brushed: [...s.brushed, h.key as RunnerId] };
      fx.push({ type: 'brushed', playerId: p.id, id: h.key as RunnerId });
    } else if (h.kind === 'rein') {
      const id = h.key as RudolphId;
      if (!s.reined.includes(id)) s = { ...s, reined: [...s.reined, id] };
      fx.push({ type: 'reined', playerId: p.id, id });
    }
    stopHold(p.id);
  }
  // 함께 싣기: 필요한 수가 같이 누르는 동안만 찬다(모자라면 천천히 풀린다)
  if (!s.sackLoaded) {
    const n = Object.values(s.hold).filter((h) => h.kind === 'lift').length;
    const lift = n >= needFor(s) ? s.lift + dt : Math.max(0, s.lift - dt * 2);
    s = { ...s, lift };
    if (lift >= PREP_HOLD.lift) {
      s = { ...s, sackLoaded: true, lift: PREP_HOLD.lift };
      for (const [id, h] of Object.entries(s.hold)) if (h.kind === 'lift') stopHold(id);
      fx.push({ type: 'loaded' });
    }
  }

  // 포장: 양옆(혼자면 한쪽)을 함께 누르는 동안 접힌다. 둘이 할 때 한쪽만 누르면 종이가 끌려 구겨진다(한 번)
  if (stageOf(s) === 'craft' && !s.craft.wrapped) {
    const sides = new Set(Object.values(s.hold).filter((h) => h.kind === 'wrap').map((h) => h.key));
    let c = s.craft;
    if (sides.size >= needFor(s)) c = { ...c, wrap: c.wrap + dt };
    else if (sides.size > 0) {
      c = { ...c, wrinkle: c.wrinkle + dt };
      if (c.wrinkle >= CRAFT.wrinkle && !c.crumpled) {
        c = { ...c, crumpled: true };
        fx.push({ type: 'crumpled' });
      }
    }
    s = { ...s, craft: c };
    if (c.wrap >= CRAFT.wrap) {
      s = { ...s, craft: { ...c, wrap: CRAFT.wrap, wrapped: true } };
      for (const [id, h] of Object.entries(s.hold)) if (h.kind === 'wrap') stopHold(id);
      fx.push({ type: 'wrapped' });
    }
  }
  // 리본: 처음 당긴 뒤 시간이 지나도 다른 쪽이 안 당기면 한쪽만 큰 나비로 묶인다
  if (s.craft.pullT !== null && !s.craft.bow) {
    const pullT = s.craft.pullT + dt;
    s = { ...s, craft: { ...s.craft, pullT } };
    if (pullT > CRAFT.bow) tie(false, s.craft.pulls[s.craft.pulls.length - 1]!);
  }

  // 2) 누르는 행동
  for (const p of s.players) {
    if (!inputs[p.id]?.actionDown || s.hold[p.id]) continue;
    const a = planAction(s, p.id);
    if (a.kind === 'pick') {
      const it = s.items.find((i) => i.carriedBy === null && dist(p, i) <= FINALE_REACH.bells)!;
      s = { ...s, items: s.items.map((i) => (i === it ? { ...i, carriedBy: p.id } : i)) };
      fx.push({ type: 'pick', playerId: p.id, itemId: 'bells' });
    } else if (a.kind === 'drop') {
      s = { ...s, items: s.items.map((i) => (i.carriedBy === p.id ? { ...i, carriedBy: null, x: p.x, z: p.z } : i)) };
      fx.push({ type: 'drop', playerId: p.id, itemId: 'bells' });
    } else if (a.kind === 'hold') {
      s = { ...s, hold: { ...s.hold, [p.id]: { kind: a.hold, key: a.key, t: 0 } } };
      fx.push({ type: 'charge', playerId: p.id, kind: a.hold, key: a.key });
    } else if (a.kind === 'peek') {
      const was = stockingChecked(s);
      s = { ...s, peeked: [...s.peeked, p.id] };
      fx.push({ type: 'peek', playerId: p.id, first: s.peeked.length === 1 });
      if (!was && stockingChecked(s)) fx.push({ type: 'stockingChecked' });
    } else if (a.kind === 'takeScrap') {
      const id = SCRAPS.find((k) => s.craft.scraps[k] === 'bag')!;
      s = { ...s, craft: { ...s.craft, scraps: { ...s.craft.scraps, [id]: p.id } } };
      fx.push({ type: 'scrapTaken', playerId: p.id, scrap: id });
    } else if (a.kind === 'putScrap') {
      const id = SCRAPS.find((k) => s.craft.scraps[k] === p.id)!;
      s = { ...s, craft: { ...s.craft, scraps: { ...s.craft.scraps, [id]: 'box' } } };
      fx.push({ type: 'scrapIn', playerId: p.id, scrap: id });
    } else if (a.kind === 'pull') {
      const pulls = [...s.craft.pulls, p.id];
      s = { ...s, craft: { ...s.craft, pulls, pullT: s.craft.pullT ?? 0 } };
      fx.push({ type: 'pull', playerId: p.id, side: a.side });
      if (pulls.length >= needFor(s)) tie(true, p.id);
    } else if (a.kind === 'timer') {
      s = { ...s, timer: PHOTO_PLAY.timer };
      fx.push({ type: 'timerSet', playerId: p.id });
    } else if (a.kind === 'take') {
      s = { ...s, globe: { ...s.globe!, holder: p.id } };
      fx.push({ type: 'take', playerId: p.id });
    } else if (a.kind === 'deliver') {
      s = { ...s, delivered: true };
      fx.push({ type: 'deliver', playerId: p.id });
    } else if (a.kind === 'notYet') {
      fx.push({ type: 'notYet', playerId: p.id });
    }
  }
  if (!wasReady && prepDone(s)) fx.push({ type: 'ready' });

  /** 리본을 묶었다 → 선물 완성(잘했든 망쳤든) → 빛·스노글로브 연출. 묶은 요정이 스노글로브를 든다 */
  function tie(neat: boolean, by: string): void {
    const p = s.players.find((q) => q.id === by) ?? s.players[0]!;
    s = { ...s, craft: { ...s.craft, bow: neat ? 'neat' : 'lopsided' }, opened: true, opener: p.id, globe: { holder: p.id, x: p.x, z: p.z } };
    for (const id of Object.keys(s.hold)) stopHold(id);
    fx.push({ type: 'tied', neat });
    fx.push({ type: 'opened', playerId: p.id });
  }

  // 3) 단체사진 예약: 시간이 다 되면 모두 제자리인지 본다
  if (s.timer !== null && !s.shot) {
    const timer = s.timer - dt;
    if (timer > 0) s = { ...s, timer };
    else if (s.players.every((p, i) => !p.connected || onSpot(s, i))) {
      s = { ...s, timer: null, shot: true };
      for (const id of Object.keys(s.hold)) stopHold(id);
      fx.push({ type: 'shot' });
    } else {
      s = { ...s, timer: null, misses: s.misses + 1 };
      fx.push({ type: 'miss' });
    }
  }

  // 4) 이동(꾹 누르는 요정은 제자리. 가방을 연 직후 연출·찰칵 뒤·건넨 뒤엔 멈춘다)
  const frozen = (s.chapter === 5 && s.shot) || s.delivered;
  const world = worldOf(s);
  s = {
    ...s,
    players: s.players.map((p) => {
      const inp = inputs[p.id];
      if (frozen || !p.connected || !inp || s.hold[p.id]) return p.moving ? { ...p, moving: false } : p;
      return { ...p, ...stepPlayer(p, inp.move, dt, world) };
    }),
  };
  // 든 것은 든 요정을 따라간다
  s = {
    ...s,
    items: s.items.map((i) => {
      const h = i.carriedBy ? s.players.find((q) => q.id === i.carriedBy) : null;
      return h ? { ...i, x: h.x, z: h.z } : i;
    }),
  };
  if (s.globe?.holder) {
    const h = s.players.find((q) => q.id === s.globe!.holder);
    if (h) s = { ...s, globe: { ...s.globe, x: h.x, z: h.z } };
  }
  return { state: s, events: fx };
}

/** 요정이 나갔다: 들고 있던 스노글로브는 안전 지점에, 방울은 그 자리에 남는다(팀 시계 playerLeft와 같은 규칙) */
export function leave(s: FinaleState, playerId: string): FinaleState {
  const me = s.players.find((p) => p.id === playerId);
  const players = s.players.map((p) => (p.id === playerId ? { ...p, connected: false, moving: false } : p));
  const globe = s.globe?.holder === playerId ? { holder: null, x: GLOBE_SAFE.x, z: GLOBE_SAFE.z } : s.globe;
  const items = s.items.map((i) => (i.carriedBy === playerId ? { ...i, carriedBy: null, x: me?.x ?? i.x, z: me?.z ?? i.z } : i));
  const { [playerId]: _gone, ...hold } = s.hold;
  // 들고 있던 조각은 가방으로 돌아간다
  const scraps = Object.fromEntries(Object.entries(s.craft.scraps).map(([k, v]) => [k, v === playerId ? 'bag' : v])) as Record<ScrapId, string>;
  return { ...s, players, globe, items, hold, craft: { ...s.craft, scraps } };
}
