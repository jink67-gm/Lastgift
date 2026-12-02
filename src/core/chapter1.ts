// 1장 규칙(명세서 §5 1장). 방장만 계산한다. three.js·DOM 없음.
//
// - 0장에서 나눠 담은 물고기 자루(스케치북·색연필 통이 들어 있다)를 1P가 메고 시작한다(2026-11-28 사용자 결정).
//   자루는 혼자 메고 내려놓고 다시 멜 수 있다(core/carry, 화면에서는 등에 멘다). 현관 발판에서 행동 → 두 선물을 꺼내
//   현관에 놓는다(빈 자루는 그대로 멘다). 자루를 멘 요정은 손이 차서 지도를 펴지 못한다.
// - 지우의 그림 지도: 빈손이고 집을 것이 가까이 없을 때 행동 버튼 → 지도를 편다(편 동안은 서서 읽는다). 한 번 더 → 접는다.
//   선물을 든 요정은 손이 차서 지도를 펴지 못한다 → 한 명은 지도를 읽고 한 명은 찾아 걷게 된다.
// - 갈림길 동네(data/chapter1): 낮은 담 + 나무 대문 집이 넷. 대문 앞에서 행동 → 유나네 대문은 빗장이 풀려 열린다(계속 열림),
//   가짜 집 대문은 덜컹거릴 뿐(잠김). 자루를 멘 요정도 연다(손은 비었다). 대문 앞에서는 지도·내려놓기보다 대문이 먼저.
// - 유나네 앞마당(낮은 담 안)에 처음 들어서면 "찾았다"(한 번만).
// - 무궁화 꽃이 피었습니다(2026-11-28 사용자 결정): 유나는 창가에서 [그림 그리기 → 일어나 돌아서기(예고 1초) → 창밖 보기 → 다시 앉기]를
//   되풀이한다(시드로 정한 순서). 창밖을 보는 동안 앞마당 안에서 움직인 요정은 들킨다. 멈춰 있거나, 엄폐물 뒤(창 → 요정 선이 막힘)에서
//   **앉아 있거나**(앉기 키·단추, 앉으면 느리게 걷는다: 엄폐물 뒤에서 앉은 채 살금살금은 괜찮다), 창 바로 아래면 괜찮다. 돌아본 첫 LOOK_GRACE초는 봐준다(멈출 틈).
//   들키면 화면이 잠깐 까맣게 바뀌고(CAUGHT_PAUSE초, 모두 멈춤) 들킨 요정은 대문 앞으로 돌아가 있다. 유나는 다시 그림을 그린다.
//   든 것은 그대로, 팀 시계도 그대로. 예전 망보는 자리·손 신호·눈 표시·작은 엿보기 화면은 없앴다.
// - 빈손 요정의 눈뭉치가 초인종에 맞으면 유나는 현관 쪽을, 양동이에 맞으면 나무 쪽을 본다.
//   양동이 근처 눈밭의 소리에는 짧게 반응한다. 그동안 다른 요정이 자루를 메고 건넌다.
// - 현관에서 행동 버튼을 길게 눌러 두 선물을 놓으면 유나가 문을 열고 발견한다.
import { applyAction, chooseTarget, dropPoint, planAction as planCarry, PICK_RANGE, type Item } from './carry';
import { overlaps } from './collision';
import { stepPlayer, type PlayerState, type World } from './player';
import type { SewingInput } from './sewing';
import {
  BLIND,
  DELIVERY_MAT,
  GIFT_OFFSETS,
  CH1_BOUNDS,
  CH1_START,
  COVERS,
  gateNear,
  DOORBELL,
  BUCKET,
  DOOR_EYE,
  DOOR_TRIP,
  PEER,
  SENSOR,
  SENSOR_MELT,
  SENSOR_ZONE,
  PORCH_SWITCH,
  WINDOW_TARGET,
  THROW,
  OUTSIDE_GATE,
  PORCH,
  W,
  YUNA_EYE,
  ch1Colliders,
  inPorch,
  porchGroundY,
  inYunasYard,
  toLane,
} from '../data/chapter1';

export const CAMERA_YAW = Math.PI / 4;

export interface Ch1Player extends PlayerState {
  id: string;
  connected: boolean;
  /** 지우의 지도를 펴 들고 있다(움직이지 않는다) */
  mapOpen: boolean;
  /** 앉아 있다(엄폐물 뒤에서 숨는다, 걸음이 느리다) */
  crouching?: boolean;
  /** 눈뭉치를 쥐고 있다 */
  snowball?: boolean;
  /** 던질 힘을 모으는 중(초). 없으면 모으지 않는다 */
  charge?: number;
  aimYaw?: number;

}

export interface Ch1State {
  players: Ch1Player[];
  items: Item[];
  /** 유나네 앞마당에 들어섰다 */
  found: boolean;
  /** 장 안 시각(초): 유나 시선 주기 */
  time: number;
  seed: number;
  /** 현관에 놓은 선물 */
  placed: string[];
  /** 둘 다 놓고 물러났다 */
  complete: boolean;
  /** 유나네 나무 대문을 열었다 */
  gateOpen: boolean;
  /** 유나 시선 시계 = time - gazeShift (종·들킴 암전 동안 멈추고, 돌아오면 그림 그리기부터) */
  gazeShift: number;
  /** 종 소리에 유나가 창가를 떠나 있는 남은 초(0 = 창가에 있다) */
  yunaAway: number;
  /** 들킴 암전 남은 초(0 = 없음). 그동안 모두 멈춘다 */
  caughtPause: number;
  /** 암전 한가운데서 대문 앞으로 옮길 요정 */
  caughtIds: string[];
  /** 날아가는 눈뭉치 */
  balls: Snowball[];
  /** 센서등이 눈에 덮여 꺼져 있는 남은 초(0 = 켜질 수 있다) */
  sensorOff: number;
  switchOff?: number;
  /** 센서등이 켜져 있는 남은 초(그림) */
  lightOn: number;
  /** 센서등이 다시 켜질 수 있을 때까지 남은 초 */
  lightCool: number;
  /** 창문 톡에 유나가 창 쪽만 보는 남은 초 */
  peer: number;
  focus?: 'doorbell' | 'bucket' | 'window';
}

/** 날아가는 눈뭉치: 출발(x0,z0) → 떨어질 곳(x1,z1), t/dur 지남 */
export interface Snowball {
  from: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  t: number;
  dur: number;
  /** 맞는 과녁(떨어지는 곳이 그 과녁 아래): 그림은 과녁 높이에서 끝난다. 없으면 빗나감 */
  target: ThrowTargetId | null;
  /** 끝나는 높이(과녁·벽이면 그 높이, 땅이면 0) */
  y1?: number;
  /** 벽·담·엄폐물에 맞았다(눈자국이 벽에 남는다) */
  wall?: boolean;
}

export type ThrowTargetId = 'doorbell' | 'sensor' | 'window' | 'bucket';
/** 눈뭉치 과녁: 초인종·센서등·창문 */
export const TARGETS: readonly { id: ThrowTargetId; s: number; t: number; y: number; r: number }[] = [
  { id: 'doorbell', ...DOORBELL },
  { id: 'sensor', ...SENSOR },
  { id: 'bucket', ...BUCKET },
  { id: 'window', ...WINDOW_TARGET },
];

/** 던지면 떨어질 곳(힘 모으기 없음). 바라보는(조준한) 쪽 ±THROW.assist 안, 사정거리 안의 과녁이 있으면 그 과녁에 맞고,
 *  없으면 THROW.free m 앞 눈밭에 떨어진다. 가는 길에 벽·담·엄폐물이 있으면 거기에 맞는다(그 자리에 눈자국). */
export function aimThrow(s: Pick<Ch1State, 'gateOpen'>, p: { x: number; z: number; facing: number; aimYaw?: number }): { x: number; z: number; y: number; dist: number; target: ThrowTargetId | null; wall: boolean } {
  const yaw = p.aimYaw ?? p.facing;
  let best = THROW.assist;
  let pick: (typeof TARGETS)[number] | null = null;
  for (const tg of TARGETS) {
    const c = W(tg.s, tg.t);
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d < THROW.min || d > THROW.max) continue;
    const toC = Math.atan2(c.x - p.x, c.z - p.z);
    const a = Math.abs(Math.atan2(Math.sin(toC - yaw), Math.cos(toC - yaw)));
    if (a < best) {
      best = a;
      pick = tg;
    }
  }
  if (pick) {
    const c = W(pick.s, pick.t);
    return { x: c.x, z: c.z, y: pick.y, dist: Math.hypot(c.x - p.x, c.z - p.z), target: pick.id, wall: false };
  }
  const walls = s.gateOpen ? COLLIDERS_OPEN : COLLIDERS_SHUT;
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  for (let d = 0.7; d <= THROW.free; d += 0.15) {
    const q = { x: p.x + dx * d, z: p.z + dz * d };
    if (walls.some((w) => overlaps(q, 0.08, w))) {
      const back = Math.max(0.5, d - 0.12);
      return { x: p.x + dx * back, z: p.z + dz * back, y: 0.9, dist: back, target: null, wall: true };
    }
  }
  return { x: p.x + dx * THROW.free, z: p.z + dz * THROW.free, y: 0, dist: THROW.free, target: null, wall: false };
}

/** 떨어질 곳 아래의 과녁(없으면 null) */
export function targetAt(p: { x: number; z: number }): ThrowTargetId | null {
  for (const tg of TARGETS) {
    const c = W(tg.s, tg.t);
    if (Math.hypot(p.x - c.x, p.z - c.z) <= tg.r) return tg.id;
  }
  return null;
}

// ── 유나 시선 ────────────────────────────────────────────
/** away: 등지고 그림, turn: 일어나 돌아서기(예고), look: 창밖 보기, back: 다시 앉기,
 *  gone: 초인종에 현관으로 가거나 돌아가는 중(창이 빈다), door: 현관문을 열고 두리번(문간에서 마당을 본다) */
export type GazePhase = 'away' | 'turn' | 'look' | 'back' | 'gone' | 'door' | 'peer' | 'peerLeft';
/** 초인종에 창가를 비우는 모두의 초(현관까지 + 문간 + 돌아가기) */
export const YUNA_AWAY = DOOR_TRIP.toDoor + DOOR_TRIP.atDoor + DOOR_TRIP.back;
/** 문간에서 두리번거리기 시작한 뒤 봐주는 시간(초) */
export const DOOR_GRACE = 0.4;
/** 들킴 암전: 어두워짐 → 깜깜(이때 대문 앞으로) → 밝아짐 */
export const CAUGHT_PAUSE = 1.6;
const CAUGHT_SWAP = 0.8; // 남은 시간이 이만큼이면(가장 깜깜할 때) 옮긴다
export const GAZE = { awayMin: 4.2, awayRand: 2.2, turn: 1.0, lookMin: 2.6, lookRand: 1.0, back: 0.6 };

/**
 * 창가의 유나는 늘 창밖(앞마당)을 보고 있다(2026-12-02 사용자 결정: 그래야 눈뭉치로 시선을 돌리는 뜻이 산다).
 * k·left는 "다시 보기 시작한 뒤 지난 초"를 담는다(since = t): 시선을 돌렸다가 돌아온 첫 LOOK_GRACE초는 봐준다.
 */
export function gazeAt(t: number, _seed: number): { phase: GazePhase; k: number; left: number } {
  const span = 1000;
  const u = Math.max(0, t);
  return { phase: 'look', k: u / (u + span), left: span };
}

/** 지금 유나 시선(종 소리에 떠나 있으면 gone) */
export function gazeOf(s: Pick<Ch1State, 'time' | 'seed' | 'gazeShift' | 'yunaAway'> & { peer?: number; focus?: Ch1State['focus'] }): { phase: GazePhase; k: number; left: number } {
  // 창문 톡: 창 쪽만 본다(peer)
  if (s.yunaAway <= 0 && (s.peer ?? 0) > 0) return { phase: s.focus === 'doorbell' ? 'peerLeft' : 'peer', k: 1 - (s.peer ?? 0) / PEER.sec, left: s.peer ?? 0 };
  if (s.yunaAway > 0) {
    const u = YUNA_AWAY - s.yunaAway; // 초인종 뒤 지난 초
    if (u >= DOOR_TRIP.toDoor && u < DOOR_TRIP.toDoor + DOOR_TRIP.atDoor) {
      const k = (u - DOOR_TRIP.toDoor) / DOOR_TRIP.atDoor;
      return { phase: 'door', k, left: DOOR_TRIP.toDoor + DOOR_TRIP.atDoor - u };
    }
    return { phase: 'gone', k: 1 - s.yunaAway / YUNA_AWAY, left: s.yunaAway };
  }
  return gazeAt(s.time - (s.gazeShift ?? 0), s.seed);
}

/** 유나 시선 시계를 처음으로(다시 창밖을 보기 시작): 돌아본 첫 LOOK_GRACE초는 봐준다 */
function toNextAway(s: Ch1State): number {
  return s.time;
}
const toNextLook = (s: Ch1State) => s.time - (s.time - s.gazeShift);

/** 이 요정이 현관 센서등이 알아채는 곳에 있는가 */
export function nearSensor(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  return Math.hypot(s - PORCH.s, t - PORCH.t) <= SENSOR_ZONE;
}

/** 앉아 걷는 빠르기(서서 걷기의 배) */
export const CROUCH_SPEED = 0.5;

/** 창에서 이 요정이 보이지 않는가(엄폐물 뒤에서 앉아 있음, 창 바로 아래, 앞마당 밖) */
export function hiddenFromWindow(p: { x: number; z: number; crouching?: boolean }): boolean {
  if (!inYunasYard(p)) return true;
  const { s, t } = toLane(p);
  if (s >= BLIND.s0 && t >= BLIND.t0 && t <= BLIND.t1) return true;
  return behindCover(s, t, YUNA_EYE, !!p.crouching);
}

/** 현관문간(두리번거리는 유나)에서 이 요정이 보이지 않는가(엄폐물 뒤에서 앉아 있음, 앞마당 밖) */
export function hiddenFromDoor(p: { x: number; z: number; crouching?: boolean }): boolean {
  if (!inYunasYard(p)) return true;
  const { s, t } = toLane(p);
  return behindCover(s, t, DOOR_EYE, !!p.crouching);
}

/** 눈(eye) → 요정 선이 엄폐물을 지나고, 요정이 그 엄폐물 바로 뒤에 앉아 있다 */
function behindCover(s: number, t: number, eye: { s: number; t: number }, crouching: boolean): boolean {
  // 서 있으면 머리가 보인다
  if (!crouching) return false;
  const ds = s - eye.s, dt = t - eye.t;
  const len2 = ds * ds + dt * dt;
  for (const c of COVERS) {
    const u = ((c.s - eye.s) * ds + (c.t - eye.t) * dt) / len2;
    if (u <= 0 || u >= 1) continue;
    const px = eye.s + ds * u - c.s, pt = eye.t + dt * u - c.t;
    const behind = Math.hypot(s - c.s, t - c.t);
    if (Math.hypot(px, pt) < c.r && behind < c.r + 1.9) return true;
  }
  return false;
}

/** 창밖을 보기 시작한 뒤 봐주는 시간(초): 돌아서는 걸 보고 멈출 틈 */
export const LOOK_GRACE = 0.3;
export type Ch1Event =
  | { type: 'pick'; playerId: string; itemId: string }
  | { type: 'drop'; playerId: string; itemId: string }
  | { type: 'blocked'; playerId: string; itemId: string }
  | { type: 'map'; playerId: string; open: boolean }
  | { type: 'found'; playerId: string }
  | { type: 'caught'; playerId: string }
  | { type: 'placed'; itemId: string }
  | { type: 'gateOpened'; playerId: string }
  | { type: 'gateLocked'; playerId: string; gateId: string }
  | { type: 'snowball'; playerId: string }
  | { type: 'throw'; playerId: string; power: number }
  | { type: 'doorbell'; playerId: string }
  | { type: 'sensorCovered'; playerId: string }
  | { type: 'bucketHit'; playerId: string }
  | { type: 'windowTap'; playerId: string }
  | { type: 'porchLight'; playerId: string }
  | { type: 'porchSwitch'; playerId: string }
  | { type: 'doorOpen'; found: boolean }
  | { type: 'splat'; x: number; z: number; y?: number; wall?: boolean }
  | { type: 'complete' };

export type Ch1Action =
  | { kind: 'pick'; itemId: string }
  | { kind: 'drop'; itemId: string }
  | { kind: 'blocked'; itemId: string }
  | { kind: 'map'; open: boolean }
  | { kind: 'place'; itemId: string }
  | { kind: 'gate'; gateId: string }
  | { kind: 'snowball' }
  | { kind: 'porchSwitch' }
  | { kind: 'throw' }
  | { kind: 'none' };

const COLLIDERS_SHUT = ch1Colliders(false);
const COLLIDERS_OPEN = ch1Colliders(true);
const collidersOf = (s: Ch1State) => (s.gateOpen ? COLLIDERS_OPEN : COLLIDERS_SHUT);
const WORLD_SHUT: World = { colliders: COLLIDERS_SHUT, bounds: CH1_BOUNDS, cameraYaw: CAMERA_YAW };
const WORLD_OPEN: World = { colliders: COLLIDERS_OPEN, bounds: CH1_BOUNDS, cameraYaw: CAMERA_YAW };

export function createChapter1(playerIds: readonly string[], seed = 1): Ch1State {
  return {
    players: playerIds.map((id, i) => {
      const sp = CH1_START.spawns[i % CH1_START.spawns.length]!;
      // 시작은 골목 쪽(화면 위)을 본다
      return { id, x: sp.x, z: sp.z, facing: Math.PI + Math.PI / 4, moving: false, connected: true, mapOpen: false };
    }),
    items: [
      // 유나의 선물 둘: 두 요정이 하나씩 들고 시작한다(혼자면 하나는 출발점 옆에)
      ...CH1_START.items.map((it, k) => {
        const holder = playerIds[k] ?? null;
        const sp = CH1_START.spawns[k % CH1_START.spawns.length]!;
        return { id: it.id, x: holder ? sp.x : it.x, z: holder ? sp.z : it.z, light: true, carriedBy: holder };
      }),
    ],
    found: false,
    time: 0,
    seed,
    placed: [],
    complete: false,
    gateOpen: false,
    gazeShift: 0,
    yunaAway: 0,
    caughtPause: 0,
    caughtIds: [],
    balls: [],
    sensorOff: 0,
    switchOff: 0,
    lightOn: 0,
    lightCool: 0,
    peer: 0,
  };
}

/** 잠깐 내려놓을 자리: 앞이 막히면 옆·뒤(엄폐물·담에 붙어 서 있어도 내려놓을 수 있다) */
function dropAround(s: Ch1State, p: Ch1Player): { x: number; z: number } | null {
  for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const q = { ...p, facing: p.facing + turn };
    const a = planCarry(p.id, q, s.items, collidersOf(s), CH1_BOUNDS);
    if (a.kind === 'drop') return { x: a.x, z: a.z };
  }
  return null;
}

/** 눈뭉치를 뭉칠 수 있는 눈더미 곁인가(더미 가장자리에서 SNOW_REACH m 안) */
export const SNOW_REACH = 0.9;
export function nearSnowPile(p: { x: number; z: number }): boolean {
  const { s, t } = toLane(p);
  return COVERS.some((c) => c.kind === 'snowbank' && Math.hypot(s - c.s, t - c.t) <= c.r + SNOW_REACH);
}

/** 지금 행동하면 무엇을 하는지(미리보기와 실제 판정이 같이 쓴다) */
export function planAction(s: Ch1State, playerId: string): Ch1Action {
  const p = s.players.find((q) => q.id === playerId);
  if (!p || !p.connected || s.complete || s.caughtPause > 0) return { kind: 'none' };
  if (p.mapOpen) return { kind: 'map', open: false };
  // 대문 앞: 유나네는 열기(닫혀 있을 때만), 가짜 집은 덜컹
  const gate = gateNear(p);
  if (gate && !(gate.id === 'yuna' && s.gateOpen)) return { kind: 'gate', gateId: gate.id };
  // 눈뭉치: 쥐고 있으면 던지기(누르고 있으면 힘이 모인다)
  if (p.snowball) return { kind: 'throw' };
  const yard = inYunasYard(p);
  const { s: laneS, t: laneT } = toLane(p);
  if (yard && Math.hypot(laneS - PORCH_SWITCH.s, laneT - PORCH_SWITCH.t) <= PORCH_SWITCH.reach) {
    return { kind: 'porchSwitch' };
  }
  const held = s.items.find((i) => i.carriedBy === playerId);
  if (held) {
    // 선물을 든 요정: 현관(발판·계단 위)이면 문 앞에 놓고(배달), 아니면 잠깐 내려놓는다(두 손이 비어야 눈을 뭉친다)
    const onStoop = porchGroundY(p) > 0 && Math.abs(toLane(p).t - PORCH.t) <= PORCH.ht;
    if (inPorch(p) || inPorch(dropPoint(p)) || onStoop) return { kind: 'place', itemId: held.id };
    const a = dropAround(s, p);
    if (a) return { kind: 'drop', itemId: held.id };
    return { kind: 'blocked', itemId: held.id };
  }
  const t = chooseTarget(p, s.items.filter((i) => !s.placed.includes(i.id)));
  if (t && Math.hypot(t.x - p.x, t.z - p.z) <= PICK_RANGE) return { kind: 'pick', itemId: t.id };
  // 유나네 앞마당: 눈더미 곁에서 빈손이면 눈을 뭉친다(눈더미에서만, 지도는 앞마당 밖에서)
  if (yard) return nearSnowPile(p) ? { kind: 'snowball' } : { kind: 'none' };
  // 빈손이고 집을 것이 없다 → 지도를 편다
  return { kind: 'map', open: true };
}

export function step(state: Ch1State, inputs: Record<string, SewingInput>, dt: number): { state: Ch1State; events: Ch1Event[] } {
  const fx: Ch1Event[] = [];
  let s = state;
  // 0) 들킴 암전: 모두 멈춘다. 가장 깜깜할 때 들킨 요정을 대문 앞으로(든 것과 함께), 유나 시선 시계도 멈춘다
  if (s.caughtPause > 0) {
    const before = s.caughtPause;
    const left = Math.max(0, before - dt);
    s = { ...s, caughtPause: left, time: s.time + dt, gazeShift: s.gazeShift + dt };
    if (before > CAUGHT_SWAP && left <= CAUGHT_SWAP) {
      const ids = s.caughtIds;
      s = {
        ...s,
        players: s.players.map((p) => {
          const k = ids.indexOf(p.id);
          if (k < 0) return p;
          const to = W(OUTSIDE_GATE.s - 0.3 * k, OUTSIDE_GATE.t + (k % 2 ? 1 : -1) * 0.7 * Math.ceil(k / 2));
          return { ...p, x: to.x, z: to.z, moving: false, mapOpen: false, facing: Math.PI + Math.PI / 4, charge: undefined, aimYaw: undefined };
        }),
      };
      s = { ...s, items: s.items.map((i) => (i.carriedBy ? { ...i, ...pos(s, i.carriedBy) } : i)) };
    }
    if (left === 0) s = { ...s, caughtIds: [] };
    return { state: { ...s, players: s.players.map((p) => (p.moving ? { ...p, moving: false } : p)) }, events: fx };
  }
  // 1) 행동
  for (const p of s.players) {
    const inp = inputs[p.id];
    if (!inp?.actionDown || inp.cancelThrow) continue;
    const a = planAction(s, p.id);
    if (a.kind === 'pick') {
      s = { ...s, items: applyAction(p.id, s.items, { kind: 'pick', itemId: a.itemId }) as Item[] };
      fx.push({ type: 'pick', playerId: p.id, itemId: a.itemId });
    } else if (a.kind === 'place') {
      // 현관 문 앞 발판의 그 선물 자리(왼쪽 스케치북·오른쪽 색연필)
      const k = Math.max(0, CH1_START.items.findIndex((it) => it.id === a.itemId));
      const at = W(DELIVERY_MAT.s, DELIVERY_MAT.t + GIFT_OFFSETS[k]!);
      s = { ...s, items: s.items.map((i) => (i.id === a.itemId ? { ...i, ...at, carriedBy: null } : i)) };
      fx.push({ type: 'drop', playerId: p.id, itemId: a.itemId });
      if (!s.placed.includes(a.itemId)) {
        s = { ...s, placed: [...s.placed, a.itemId] };
        fx.push({ type: 'placed', itemId: a.itemId });
      }
    } else if (a.kind === 'drop') {
      const me = s.players.find((q) => q.id === p.id)!;
      const at = dropAround(s, me);
      if (at) {
        s = { ...s, items: s.items.map((i) => (i.id === a.itemId ? { ...i, ...at, carriedBy: null } : i)) };
        fx.push({ type: 'drop', playerId: p.id, itemId: a.itemId });
      }
    } else if (a.kind === 'gate') {
      if (a.gateId === 'yuna') {
        s = { ...s, gateOpen: true };
        fx.push({ type: 'gateOpened', playerId: p.id });
      } else fx.push({ type: 'gateLocked', playerId: p.id, gateId: a.gateId });
    } else if (a.kind === 'porchSwitch') {
      if ((s.switchOff ?? 0) <= 0) {
        s = { ...s, switchOff: PORCH_SWITCH.offSec, lightOn: 0 };
        fx.push({ type: 'porchSwitch', playerId: p.id });
      }
    } else if (a.kind === 'snowball') {
      s = { ...s, players: s.players.map((q) => (q.id === p.id ? { ...q, snowball: true, mapOpen: false } : q)) };
      fx.push({ type: 'snowball', playerId: p.id });
    } else if (a.kind === 'throw') {
      // 누르면 바로 던진다(힘 모으기 없음): 조준한 쪽의 과녁, 없으면 앞 눈밭, 가는 길에 벽이 있으면 벽
      const aimYaw = inp.aimYaw ?? p.facing;
      const tg = aimThrow(s, { ...p, aimYaw });
      s = {
        ...s,
        players: s.players.map((q) => (q.id === p.id ? { ...q, charge: undefined, aimYaw: undefined, facing: aimYaw, snowball: false } : q)),
        balls: [...(s.balls ?? []), { from: p.id, x0: p.x, z0: p.z, x1: tg.x, z1: tg.z, t: 0, dur: 0.4 + tg.dist * 0.04, target: tg.target, y1: tg.y, wall: tg.wall }],
      };
      fx.push({ type: 'throw', playerId: p.id, power: Math.min(1, tg.dist / THROW.max) });
    } else if (a.kind === 'blocked') {
      fx.push({ type: 'blocked', playerId: p.id, itemId: a.itemId });
    } else if (a.kind === 'map') {
      s = { ...s, players: s.players.map((q) => (q.id === p.id ? { ...q, mapOpen: a.open, moving: false } : q)) };
      fx.push({ type: 'map', playerId: p.id, open: a.open });
    }
  }
  // 2) 이동(지도를 편 요정은 서서 읽는다)
  const WORLD = s.gateOpen ? WORLD_OPEN : WORLD_SHUT;
  s = {
    ...s,
    players: s.players.map((p) => {
      const inp = inputs[p.id];
      if (!p.connected || p.mapOpen || !inp) return p.moving ? { ...p, moving: false } : p;
      const crouching = !!inp.crouch;
      const move = crouching ? { x: inp.move.x * CROUCH_SPEED, y: inp.move.y * CROUCH_SPEED } : inp.move;
      return { ...p, ...stepPlayer(p, move, dt, WORLD), crouching };
    }),
  };
  // 2-2) 날아가는 눈뭉치: 떨어지면 종을 맞혔나 본다
  if (s.balls?.length) {
    const flying: Snowball[] = [];
    for (const b of s.balls) {
      const n = { ...b, t: b.t + dt };
      if (n.t < n.dur) {
        flying.push(n);
        continue;
      }
      const land = toLane({ x: n.x1, z: n.z1 });
      // 맞은 자리에 눈자국(과녁·벽은 그 높이에, 땅은 바닥에): 화면이 잠깐 남겼다가 지운다
      fx.push({ type: 'splat', x: n.x1, z: n.z1, y: n.y1 ?? 0, wall: !!n.wall || !!n.target });
      const nearBucket = !n.target && Math.hypot(land.s - BUCKET.s, land.t - BUCKET.t) <= BUCKET.snowRadius;
      if (n.target === 'doorbell' || n.target === 'bucket' || nearBucket) {
        const bell = n.target === 'doorbell';
        if (!s.complete && !s.yunaAway) {
          if (bell && s.placed.length === CH1_START.items.length) {
            s = { ...s, yunaAway: YUNA_AWAY, peer: 0 };
          } else {
            s = { ...s, peer: nearBucket ? 1.6 : PEER.sec, focus: bell ? 'doorbell' : 'bucket' };
          }
          s = { ...s, gazeShift: toNextAway(s) };
        }
        if (!nearBucket) fx.push({ type: bell ? 'doorbell' : 'bucketHit', playerId: n.from });
      } else if (n.target === 'sensor') {
        // 센서등을 눈으로 덮었다: 한동안 꺼진다(녹으면 다시)
        s = { ...s, sensorOff: SENSOR_MELT, lightOn: 0 };
        fx.push({ type: 'sensorCovered', playerId: n.from });
      } else if (n.target === 'window') {
        // 창문 톡: 창가에 있으면 창 쪽만 한동안 본다(돌아서면 그림부터)
        if (!s.yunaAway && !s.complete) {
          s = { ...s, peer: PEER.sec, focus: 'window' };
          s = { ...s, gazeShift: toNextAway(s) };
        }
        fx.push({ type: 'windowTap', playerId: n.from });
      }
    }
    s = { ...s, balls: flying };
  }
  // 3) 든 선물은 든 요정을 따라간다
  s = {
    ...s,
    items: s.items.map((i) => {
      if (!i.carriedBy) return i;
      const p = s.players.find((q) => q.id === i.carriedBy);
      return p ? { ...i, x: p.x, z: p.z } : i;
    }),
  };
  // 4) 유나네 앞마당에 처음 들어섰다
  if (!s.found) {
    const who = s.players.find((p) => p.connected && inYunasYard(p));
    if (who) {
      s = { ...s, found: true };
      fx.push({ type: 'found', playerId: who.id });
    }
  }
  // 5) 유나 시선(무궁화 꽃이 피었습니다): 창밖을 보는 동안 앞마당에서 움직인 요정은 들킨다(멈춰 있거나 엄폐물 뒤면 괜찮다)
  s = { ...s, time: s.time + dt };
  s = { ...s, switchOff: Math.max(0, (s.switchOff ?? 0) - dt), sensorOff: Math.max(0, (s.sensorOff ?? 0) - dt), lightOn: Math.max(0, (s.lightOn ?? 0) - dt), lightCool: Math.max(0, (s.lightCool ?? 0) - dt) };
  // 5-00) 두 선물을 다 놓고 모두 담 밖(앞마당 밖)으로 나가면: 유나가 현관으로 나와 문을 열고 선물을 발견한다
  if (!s.complete && !s.yunaAway && !s.caughtPause && s.placed.length === CH1_START.items.length && s.players.every((p) => !p.connected || !inYunasYard(p))) {
    s = { ...s, yunaAway: YUNA_AWAY, peer: 0 };
  }
  // 5-0) 현관 센서등: 덮여 있지 않으면 현관 가까이 온 요정에 불이 켜지고, 창가의 유나가 곧장 창밖을 본다
  if (!s.complete && !s.yunaAway && !s.peer && !s.sensorOff && !s.switchOff && !s.lightCool) {
    const who = s.players.find((p) => p.connected && inYunasYard(p) && nearSensor(p));
    if (who) {
      s = { ...s, lightOn: 3, lightCool: 5, peer: 0 };
      s = { ...s, gazeShift: toNextLook(s) };
      fx.push({ type: 'porchLight', playerId: who.id });
    }
  }
  // 움직이는 것으로 치는가(걷기·자루 열기)
  const busy = (p: Ch1Player) => p.moving;
  if (s.yunaAway > 0) {
    // 초인종에 창가를 떠나 있다: 시선 시계는 멈춘 채(돌아오면 그림 그리기부터)
    const before = gazeOf(s);
    s = { ...s, yunaAway: Math.max(0, s.yunaAway - dt), gazeShift: s.gazeShift + dt };
    const now = gazeOf(s);
    if (now.phase === 'door' && before.phase !== 'door' && !s.complete) {
      // 문을 열었다: 선물이 다 놓여 있으면 발견 → 1장 완료
      const found = s.placed.length === CH1_START.items.length;
      fx.push({ type: 'doorOpen', found });
      if (found) {
        s = { ...s, complete: true };
        fx.push({ type: 'complete' });
      }
    }
    if (now.phase === 'door' && !s.complete && now.k * DOOR_TRIP.atDoor >= DOOR_GRACE) {
      // 문간에서 두리번: 앞마당에서 엄폐물 뒤에 앉아 있지 않으면(멈춰 있어도) 들킨다
      const caught = s.players.filter((p) => p.connected && !hiddenFromDoor(p)).map((p) => p.id);
      if (caught.length) {
        for (const id of caught) fx.push({ type: 'caught', playerId: id });
        // 유나는 문을 닫고 들어간다(다시 밝아지면 창가에서 그림부터)
        s = { ...s, caughtPause: CAUGHT_PAUSE, caughtIds: caught, yunaAway: 0 };
        s = { ...s, gazeShift: toNextAway(s) };
      }
    }
  } else if (!s.complete && (s.peer ?? 0) > 0) {
    // 창문 톡: 창 쪽(오른쪽)만 본다. 그쪽에서 움직이면 들키고, 반대쪽은 괜찮다. 시선 시계는 멈춘 채
    const g0 = gazeOf(s);
    s = { ...s, peer: Math.max(0, s.peer - dt), gazeShift: s.gazeShift + dt };
    const since = g0.k * PEER.sec;
    if (since >= LOOK_GRACE) {
      const caught = s.players.filter((p) => {
        const t = toLane(p).t;
        const watched = s.focus === 'doorbell' ? t < PEER.sideT
          : t > (s.focus === 'bucket' ? BUCKET.t - BUCKET.snowRadius : PEER.sideT);
        return p.connected && busy(p) && watched && !hiddenFromWindow(p);
      }).map((p) => p.id);
      if (caught.length) {
        for (const id of caught) fx.push({ type: 'caught', playerId: id });
        s = { ...s, caughtPause: CAUGHT_PAUSE, caughtIds: caught, peer: 0 };
        s = { ...s, gazeShift: toNextAway(s) };
      }
    }
  } else if (!s.complete) {
    const gaze = gazeOf(s);
    if (gaze.phase === 'look') {
      // 창밖을 본 지 몇 초(첫 LOOK_GRACE초는 봐준다)
      const since = (gaze.k / Math.max(1e-6, 1 - gaze.k)) * gaze.left;
      if (since >= LOOK_GRACE) {
        const caught = s.players.filter((p) => p.connected && busy(p) && !hiddenFromWindow(p)).map((p) => p.id);
        if (caught.length) {
          for (const id of caught) fx.push({ type: 'caught', playerId: id });
          s = { ...s, caughtPause: CAUGHT_PAUSE, caughtIds: caught };
          // 다시 밝아지면 유나는 그림부터
          s = { ...s, gazeShift: toNextAway(s) };
        }
      }
    }
  }
  return { state: s, events: fx };
}

function pos(s: Ch1State, id: string): { x: number; z: number } {
  const p = s.players.find((q) => q.id === id)!;
  return { x: p.x, z: p.z };
}
