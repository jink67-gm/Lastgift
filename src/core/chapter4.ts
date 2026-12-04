// 4장 규칙(명세서 §4 4장, §5 4장, §7). 방장만 계산한다. three.js·DOM 없음.
//
// 고치는 차례(순서가 정해진 것은 앞 단계가 끝나야 열린다):
//   ① 공구 창고 문이 얼어붙었다: 문 앞에서 행동 버튼을 꾹 — 협동은 **둘이 함께** 눌러야 밀린다(혼자 밀면 덜컹거리기만).
//      1인은 혼자. 열리면 문턱에 공구함.
//   ② 공구함(가벼운 짐)을 들어 일할 곳에 내려놓으면 뚜껑이 열리고 그 자리에 머문다. 빈손으로 공구함 앞에서 행동 →
//      지금 필요한 공구 하나(테이프 → 퓨즈 → 검사기 → 새 전구, 이미 꺼낸 것은 건너뛴다). 공구를 든 채 행동하면 도로 넣는다.
//   ③ 연장선을 덮은 눈더미 셋을 꾹 눌러 판다. 가운데 더미 밑에서 끊긴 곳이 나온다.
//   ④ 끊긴 양 끝을 **둘이 하나씩** 잡고 꾹(1인은 혼자) → 맞대어진다 → 테이프를 든 요정이 꾹 → 감긴다.
//   ⑤ 퓨즈를 들고 플러그 앞에서 꾹 → 새 퓨즈.  ⑥ 콘센트 덮개의 눈을 꾹 눌러 털고 → 행동으로 꽂는다(이음·퓨즈·눈 털기가 다 돼야).
//   ⑦ 꽂히면 스위치 등이 들어온다. 검사기를 들고 트리 밑동 이음 상자에서 행동 → 파란 줄의 나간 전구가 깜박인다.
//   ⑧ 새 전구를 들고 그 낮은 가지 앞에서 꾹 → 갈아 끼운다.
//   ⑨ 트리 양쪽 스위치를 하나씩. 첫 스위치를 누르는 순간 시간 막대가 줄기 시작하고, 제한 시간 안에 **서로 다른** 두 스위치가
//      켜지면 아래 가지부터 꼭대기 별까지 불이 켜진다(완료). 시간이 지나면 스위치 쌍만 풀린다.
// 꾹 누르는 동안 요정은 제자리에 선다. 손을 떼거나 자리를 벗어나면 처음부터.
import { applyAction, chooseTarget, planAction as planCarry, PICK_RANGE, type Item } from './carry';
import { stepPlayer, type PlayerState, type World } from './player';
import type { SewingInput } from './sewing';
import {
  BREAK,
  BREAK_MOUND,
  CH4_BOUNDS,
  CH4_COLLIDERS,
  CH4_START,
  CORD_ENDS,
  DEAD_BULB,
  GRIP,
  HOLD,
  JUNCTION,
  MOUNDS,
  OUTLET,
  PLUG_AT,
  PUSH,
  REACH,
  SHED_DOOR,
  SOLO_SPAWN,
  SWITCHES,
  SWITCH_WINDOW,
  TOOLBOX_AT,
  W,
  inGarden,
  near,
  type CordEnd,
  type SwitchId,
} from '../data/chapter4';

export const CAMERA_YAW = Math.PI / 4;

export type Mode = 'coop' | 'solo';
export type Tool = 'tape' | 'fuse' | 'tester' | 'bulb';
export const TOOLS: readonly Tool[] = ['tape', 'fuse', 'tester', 'bulb'];
/** 꾹 누르는 일: 혼자 하는 손일 + 함께 하는 일(push·grip) */
export type HoldKind = 'push' | 'dig' | 'grip' | 'tape' | 'fuse' | 'brush' | 'bulb';
const GROUP: readonly HoldKind[] = ['push', 'grip'];

export interface Ch4Player extends PlayerState {
  id: string;
  connected: boolean;
}

export interface Ch4State {
  mode: Mode;
  players: Ch4Player[];
  /** 들 수 있는 것: toolbox(내려놓기 전), tape·fuse·tester·bulb */
  items: Item[];
  /** 창고 문: 열렸는가, 함께 민 시간(초) */
  shed: { open: boolean; push: number };
  /** 내려놓아 뚜껑이 열린 공구함 자리(null = 아직) */
  box: { x: number; z: number } | null;
  /** 판 눈더미 */
  mounds: boolean[];
  /** 끊긴 연장선: 맞대어졌는가, 감겼는가, 함께 잡은 시간(초) */
  cord: { joined: boolean; taped: boolean; grip: number };
  fuse: boolean;
  /** 콘센트 덮개의 눈을 털었다 */
  clear: boolean;
  plugged: boolean;
  /** 검사기로 나간 전구를 찾았다 */
  found: boolean;
  /** 새 전구로 갈았다 */
  bulb: boolean;
  /** 요정마다 꾹 누르는 중인 일(key: 눈더미 번호·잡은 끝) */
  hold: Record<string, { kind: HoldKind; key: string; t: number }>;
  switches: Record<SwitchId, boolean>;
  /** 첫 스위치를 누른 시각(null = 시간 막대 없음) */
  timerAt: number | null;
  window: number;
  /** 정원문을 처음 지났다 */
  entered: boolean;
  time: number;
  complete: boolean;
}

export type Ch4Event =
  | { type: 'pick'; playerId: string; itemId: string }
  | { type: 'drop'; playerId: string; itemId: string }
  | { type: 'blocked'; playerId: string }
  | { type: 'charge'; playerId: string; kind: HoldKind; key: string }
  | { type: 'chargeStop'; playerId: string }
  | { type: 'shedOpen' }
  | { type: 'boxOpen'; playerId: string }
  | { type: 'take'; playerId: string; itemId: Tool }
  | { type: 'stow'; playerId: string; itemId: Tool }
  | { type: 'dug'; playerId: string; mound: number; found: boolean }
  | { type: 'joined' }
  | { type: 'taped'; playerId: string }
  | { type: 'fuse'; playerId: string }
  | { type: 'cleared'; playerId: string }
  | { type: 'plugged'; playerId: string }
  | { type: 'notYet'; playerId: string }
  | { type: 'probe'; playerId: string }
  | { type: 'bulb'; playerId: string }
  | { type: 'switch'; id: SwitchId; playerId: string; first: boolean }
  | { type: 'needPower'; playerId: string }
  | { type: 'timeout' }
  | { type: 'entered'; playerId: string }
  | { type: 'complete' };

export type Ch4Action =
  | { kind: 'pick'; itemId: string }
  | { kind: 'drop'; itemId: string }
  | { kind: 'take'; tool: Tool }
  | { kind: 'stow'; tool: Tool }
  | { kind: 'hold'; hold: HoldKind; key: string }
  | { kind: 'plugIn' }
  | { kind: 'probe' }
  | { kind: 'notYet' }
  | { kind: 'switch'; id: SwitchId }
  | { kind: 'needPower'; id: SwitchId }
  | { kind: 'blocked' }
  | { kind: 'none' };

const WORLD: World = { colliders: CH4_COLLIDERS, bounds: CH4_BOUNDS, cameraYaw: CAMERA_YAW };
const isTool = (id: string): id is Tool => (TOOLS as readonly string[]).includes(id);

export function createChapter4(playerIds: readonly string[], mode: Mode = playerIds.length > 1 ? 'coop' : 'solo'): Ch4State {
  const solo = mode === 'solo';
  return {
    mode,
    players: playerIds.map((id, i) => {
      const sp = solo ? SOLO_SPAWN : CH4_START.spawns[i % CH4_START.spawns.length]!;
      return { id, x: sp.x, z: sp.z, facing: Math.PI + Math.PI / 4, moving: false, connected: true };
    }),
    items: [],
    shed: { open: false, push: 0 },
    box: null,
    mounds: MOUNDS.map(() => false),
    cord: { joined: false, taped: false, grip: 0 },
    fuse: false,
    clear: false,
    plugged: false,
    found: false,
    bulb: false,
    hold: {},
    switches: { A: false, B: false },
    timerAt: null,
    window: SWITCH_WINDOW[mode],
    entered: solo,
    time: 0,
    complete: false,
  };
}

/** 1인 연습 시작 상태(정원문 안쪽에서 바로) */
export function createPractice(playerId = 'p0'): Ch4State {
  return createChapter4([playerId], 'solo');
}

/** 스위치에 전기가 온다(꽂혔고 나간 전구도 갈았다) */
export const powered = (s: Ch4State) => s.plugged && s.bulb;
/** 함께 하는 일에 필요한 사람 수: 협동은 둘(연결된 요정이 하나뿐이면 하나) */
export function needFor(s: Ch4State): number {
  if (s.mode === 'solo') return 1;
  return s.players.filter((p) => p.connected).length >= 2 ? 2 : 1;
}

/** 공구함에서 지금 꺼낼 공구(이미 나와 있는 것은 건너뛴다) */
export function nextTool(s: Ch4State): Tool | null {
  const out = new Set(s.items.map((i) => i.id));
  const want: [Tool, boolean][] = [
    ['tape', !s.cord.taped],
    ['fuse', !s.fuse],
    ['tester', !s.found],
    ['bulb', s.found && !s.bulb],
  ];
  for (const [t, need] of want) if (need && !out.has(t)) return t;
  return null;
}

/** 가장 가까운 잡을 끝 */
function endAt(p: { x: number; z: number }): CordEnd | null {
  let best: CordEnd | null = null, bd = Infinity;
  for (const k of ['A', 'B'] as CordEnd[]) {
    const w = W(CORD_ENDS[k].s, CORD_ENDS[k].t);
    const d = Math.hypot(w.x - p.x, w.z - p.z);
    if (d <= GRIP.r && d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}

/** 지금 행동하면 무엇을 하는지(미리보기와 실제 판정이 같이 쓴다) */
export function planAction(s: Ch4State, playerId: string): Ch4Action {
  const p = s.players.find((q) => q.id === playerId);
  if (!p || !p.connected || s.complete) return { kind: 'none' };
  const held = s.items.find((i) => i.carriedBy === playerId);
  const atBox = !!s.box && Math.hypot(s.box.x - p.x, s.box.z - p.z) <= PICK_RANGE;
  const sw = (['A', 'B'] as SwitchId[]).find((id) => near(p, SWITCHES[id], REACH));
  const switchAct = (id: SwitchId): Ch4Action => (!powered(s) ? { kind: 'needPower', id } : s.switches[id] ? { kind: 'none' } : { kind: 'switch', id });
  if (held) {
    const id = held.id;
    if (id === 'tape' && s.cord.joined && !s.cord.taped && near(p, BREAK, REACH)) return { kind: 'hold', hold: 'tape', key: '' };
    if (id === 'fuse' && !s.fuse && near(p, PLUG_AT, REACH)) return { kind: 'hold', hold: 'fuse', key: '' };
    if (id === 'tester' && !s.found && near(p, JUNCTION, REACH)) return s.plugged ? { kind: 'probe' } : { kind: 'notYet' };
    if (id === 'bulb' && s.found && !s.bulb && near(p, DEAD_BULB, REACH)) return { kind: 'hold', hold: 'bulb', key: '' };
    if (atBox && isTool(id)) return { kind: 'stow', tool: id };
    if (sw) return switchAct(sw);
    const a = planCarry(playerId, p, s.items, CH4_COLLIDERS, CH4_BOUNDS);
    return a.kind === 'drop' ? { kind: 'drop', itemId: id } : { kind: 'blocked' };
  }
  const t = chooseTarget(p, s.items);
  if (t && Math.hypot(t.x - p.x, t.z - p.z) <= PICK_RANGE) return { kind: 'pick', itemId: t.id };
  if (!s.shed.open && near(p, SHED_DOOR, PUSH.r)) return { kind: 'hold', hold: 'push', key: '' };
  const m = MOUNDS.findIndex((q, i) => !s.mounds[i] && near(p, q, q.r + 0.55));
  if (m >= 0) return { kind: 'hold', hold: 'dig', key: String(m) };
  if (s.mounds[BREAK_MOUND] && !s.cord.joined) {
    const e = endAt(p);
    if (e) return { kind: 'hold', hold: 'grip', key: e };
  }
  if (!s.clear && near(p, OUTLET, REACH + 0.1)) return { kind: 'hold', hold: 'brush', key: '' };
  // 공구함(꾹 누르는 일 자리와 겹치면 그 일이 먼저)
  if (atBox) {
    const tool = nextTool(s);
    if (tool) return { kind: 'take', tool };
  }
  if (!s.plugged && (near(p, OUTLET, REACH + 0.1) || near(p, PLUG_AT, REACH))) {
    return s.clear && s.fuse && s.cord.taped ? { kind: 'plugIn' } : { kind: 'notYet' };
  }
  if (sw) return switchAct(sw);
  return { kind: 'none' };
}

const sameHold = (a: Ch4Action, h: { kind: HoldKind; key: string }) => a.kind === 'hold' && a.hold === h.kind && a.key === h.key;

/** 혼자 하는 손일이 다 찼다 */
function finishHold(s: Ch4State, playerId: string, kind: HoldKind, key: string, fx: Ch4Event[]): Ch4State {
  const use = (id: string) => s.items.filter((i) => i.id !== id);
  if (kind === 'dig') {
    const m = Number(key);
    s = { ...s, mounds: s.mounds.map((d, i) => d || i === m) };
    fx.push({ type: 'dug', playerId, mound: m, found: m === BREAK_MOUND });
  } else if (kind === 'tape') {
    s = { ...s, items: use('tape'), cord: { ...s.cord, taped: true } };
    fx.push({ type: 'taped', playerId });
  } else if (kind === 'fuse') {
    s = { ...s, items: use('fuse'), fuse: true };
    fx.push({ type: 'fuse', playerId });
  } else if (kind === 'brush') {
    s = { ...s, clear: true };
    fx.push({ type: 'cleared', playerId });
  } else if (kind === 'bulb') {
    s = { ...s, items: use('bulb'), bulb: true };
    fx.push({ type: 'bulb', playerId });
  }
  return s;
}

export function step(state: Ch4State, inputs: Record<string, SewingInput>, dt: number): { state: Ch4State; events: Ch4Event[] } {
  const fx: Ch4Event[] = [];
  let s: Ch4State = { ...state, time: state.time + dt };
  const stopHold = (id: string) => {
    const { [id]: _gone, ...hold } = s.hold;
    s = { ...s, hold };
    fx.push({ type: 'chargeStop', playerId: id });
  };

  // 1) 꾹 누르는 중: 계속 누르고 같은 일 앞이면 시간이 찬다
  for (const p of s.players) {
    const h = s.hold[p.id];
    if (!h) continue;
    const inp = inputs[p.id];
    if (!p.connected || !inp?.actionHeld || !sameHold(planAction(s, p.id), h)) {
      stopHold(p.id);
      continue;
    }
    const t = h.t + dt;
    if (GROUP.includes(h.kind) || t < HOLD.sec) {
      s = { ...s, hold: { ...s.hold, [p.id]: { ...h, t } } };
      continue;
    }
    s = finishHold(s, p.id, h.kind, h.key, fx);
    stopHold(p.id);
  }
  // 함께 하는 일: 필요한 사람 수가 같이 누르는 동안만 찬다(모자라면 천천히 풀린다)
  const need = needFor(s);
  const holders = (k: HoldKind) => Object.values(s.hold).filter((h) => h.kind === k);
  if (!s.shed.open) {
    const n = holders('push').length;
    const push = n >= need ? s.shed.push + dt : Math.max(0, s.shed.push - dt * 2);
    s = { ...s, shed: { ...s.shed, push } };
    if (push >= PUSH.sec) {
      s = { ...s, shed: { open: true, push: PUSH.sec }, items: [...s.items, { id: 'toolbox', ...W(TOOLBOX_AT.s, TOOLBOX_AT.t), light: true, carriedBy: null }] };
      for (const [id, h] of Object.entries(s.hold)) if (h.kind === 'push') stopHold(id);
      fx.push({ type: 'shedOpen' });
    }
  }
  if (!s.cord.joined && s.mounds[BREAK_MOUND]) {
    const ends = new Set(holders('grip').map((h) => h.key));
    const grip = ends.size >= need ? s.cord.grip + dt : Math.max(0, s.cord.grip - dt * 2);
    s = { ...s, cord: { ...s.cord, grip } };
    if (grip >= GRIP.sec) {
      s = { ...s, cord: { ...s.cord, joined: true, grip: GRIP.sec } };
      for (const [id, h] of Object.entries(s.hold)) if (h.kind === 'grip') stopHold(id);
      fx.push({ type: 'joined' });
    }
  }

  // 2) 누르는 행동
  for (const p of s.players) {
    if (!inputs[p.id]?.actionDown || s.hold[p.id]) continue;
    const a = planAction(s, p.id);
    const me = s.players.find((q) => q.id === p.id)!;
    if (a.kind === 'pick') {
      s = { ...s, items: applyAction(p.id, s.items, { kind: 'pick', itemId: a.itemId }) as Item[] };
      fx.push({ type: 'pick', playerId: p.id, itemId: a.itemId });
    } else if (a.kind === 'drop') {
      const plan = planCarry(p.id, me, s.items, CH4_COLLIDERS, CH4_BOUNDS);
      if (plan.kind !== 'drop') continue;
      if (a.itemId === 'toolbox') {
        // 공구함은 내려놓으면 뚜껑이 열리고 그 자리에 머문다
        s = { ...s, items: s.items.filter((i) => i.id !== 'toolbox'), box: { x: plan.x, z: plan.z } };
        fx.push({ type: 'drop', playerId: p.id, itemId: 'toolbox' }, { type: 'boxOpen', playerId: p.id });
      } else {
        s = { ...s, items: applyAction(p.id, s.items, plan) as Item[] };
        fx.push({ type: 'drop', playerId: p.id, itemId: a.itemId });
      }
    } else if (a.kind === 'take') {
      s = { ...s, items: [...s.items, { id: a.tool, x: me.x, z: me.z, light: true, carriedBy: p.id }] };
      fx.push({ type: 'take', playerId: p.id, itemId: a.tool });
    } else if (a.kind === 'stow') {
      s = { ...s, items: s.items.filter((i) => i.id !== a.tool) };
      fx.push({ type: 'stow', playerId: p.id, itemId: a.tool });
    } else if (a.kind === 'hold') {
      s = { ...s, hold: { ...s.hold, [p.id]: { kind: a.hold, key: a.key, t: 0 } } };
      fx.push({ type: 'charge', playerId: p.id, kind: a.hold, key: a.key });
    } else if (a.kind === 'plugIn') {
      s = { ...s, plugged: true };
      fx.push({ type: 'plugged', playerId: p.id });
    } else if (a.kind === 'probe') {
      s = { ...s, found: true };
      fx.push({ type: 'probe', playerId: p.id });
    } else if (a.kind === 'notYet') {
      fx.push({ type: 'notYet', playerId: p.id });
    } else if (a.kind === 'switch') {
      const first = s.timerAt === null;
      s = { ...s, switches: { ...s.switches, [a.id]: true }, timerAt: first ? s.time : s.timerAt };
      fx.push({ type: 'switch', id: a.id, playerId: p.id, first });
      if (s.switches.A && s.switches.B && !s.complete) {
        s = { ...s, complete: true };
        fx.push({ type: 'complete' });
      }
    } else if (a.kind === 'needPower') {
      fx.push({ type: 'needPower', playerId: p.id });
    } else if (a.kind === 'blocked') {
      fx.push({ type: 'blocked', playerId: p.id });
    }
  }

  // 3) 이동(꾹 누르는 요정은 제자리)
  s = {
    ...s,
    players: s.players.map((p) => {
      const inp = inputs[p.id];
      if (!p.connected || !inp || s.hold[p.id]) return p.moving ? { ...p, moving: false } : p;
      return { ...p, ...stepPlayer(p, inp.move, dt, WORLD) };
    }),
  };
  s = {
    ...s,
    items: s.items.map((i) => {
      if (!i.carriedBy) return i;
      const p = s.players.find((q) => q.id === i.carriedBy);
      return p ? { ...i, x: p.x, z: p.z } : i;
    }),
  };

  // 4) 정원문을 처음 지났다
  if (!s.entered) {
    const who = s.players.find((p) => p.connected && inGarden(p));
    if (who) {
      s = { ...s, entered: true };
      fx.push({ type: 'entered', playerId: who.id });
    }
  }

  // 5) 스위치 시간 막대: 지나면 스위치 쌍만 풀린다
  if (!s.complete && s.timerAt !== null && s.time - s.timerAt > s.window) {
    s = { ...s, switches: { A: false, B: false }, timerAt: null };
    fx.push({ type: 'timeout' });
  }
  return { state: s, events: fx };
}

/** 시간 막대: 남은 비율(1 → 0). 없으면 null */
export function timerLeft(s: Ch4State): number | null {
  if (s.timerAt === null || s.complete) return null;
  return Math.max(0, 1 - (s.time - s.timerAt) / s.window);
}

/** 꾹 누르기 진행(0~1): 혼자 하는 일은 자기 시간, 함께 하는 일은 함께 찬 시간 */
export function holdProgress(s: Ch4State, playerId: string): number | null {
  const h = s.hold[playerId];
  if (!h) return null;
  if (h.kind === 'push') return s.shed.push / PUSH.sec;
  if (h.kind === 'grip') return s.cord.grip / GRIP.sec;
  return Math.min(1, h.t / HOLD.sec);
}

/** 고친 단계 수(0~10): 창고·공구함·끊긴 곳·이음·테이프·퓨즈·눈 털기·꽂기·검사·전구 */
export function stepsDone(s: Ch4State): number {
  return [s.shed.open, !!s.box, s.mounds[BREAK_MOUND], s.cord.joined, s.cord.taped, s.fuse, s.clear, s.plugged, s.found, s.bulb].filter(Boolean).length;
}

/** 팀 시계 저장용 진행(명세서 §7: 고친 단계·전기·switchA·switchB·switchTimerAt) */
export function progressOf(s: Ch4State): Record<string, unknown> {
  const p: Record<string, unknown> = { fixed: stepsDone(s), powered: powered(s) };
  if (s.switches.A) p.switchA = true;
  if (s.switches.B) p.switchB = true;
  if (s.timerAt !== null) p.switchTimerAt = s.timerAt;
  return p;
}
