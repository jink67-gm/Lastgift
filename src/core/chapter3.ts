// 3장 규칙(명세서 §5 3장, 2026-12-02 다시 설계). 방장만 계산한다. three.js·DOM 없음.
//
// - 공은 하나. 빈손 요정이 공 가까이에서 행동 버튼 → 든다.
// - 공을 든 요정이 행동 버튼 → 가장 가까운 친구(PASS.min~max 안)에게 포물선으로 던진다. 공은 받는 친구를 따라가
//   떨어지므로 늘 받는다(손 들기 없음). 던질 친구가 없으면 앞에 내려놓는다.
// - 공을 든 요정은 조금 느리다(CARRY_SPEED). 콩이는 그보다 빠르다 → 콩이가 가까워지면 친구에게 넘겨야 한다.
// - 콩이: 공이 가까이 오면 깨어 공(리본)을 쫓는다. 낮은 울타리는 밑으로 빠진다. 공을 던지면 잠깐 고개를 들고 멈췄다가
//   떨어질 곳(받는 친구)으로 달린다. 공을 든 요정이나 땅에 놓인 공에 닿으면 리본을 물고 잡아당긴다 →
//   잠시 뒤 모두 처음 자리에서 다시 시작(콩이는 상자로 돌아가 다시 잔다).
// - 공을 든 채 민재네 대문 안쪽 자리(BALL_SPOT)에 들어가면 3장 완료. 콩이는 그 공 주위를 빙빙 돈다.
import { moveCircle } from './collision';
import { dropPoint, PICK_RANGE } from './carry';
import { ELF_RADIUS, stepPlayer, type PlayerState, type World } from './player';
import type { SewingInput } from './sewing';
import { overlaps } from './collision';
import { BALL_SPOT, CH3_BOUNDS, CH3_START, ELF_COLLIDERS, KONGI_COLLIDERS, KONGI_DEN, W, inBallSpot } from '../data/chapter3';

export const CAMERA_YAW = Math.PI / 4;

/** 던지기: 닿는 거리(m), 비행 시간 = base + per × 거리(초) */
export const PASS = { min: 0.8, max: 9.5, base: 0.5, per: 0.04 };
/** 공을 든 요정의 걸음(빈손 2.8 m/s의 비율) */
export const CARRY_SPEED = 0.85;
/**
 * 콩이: 쫓는 속도(공 든 요정 2.4보다 빠르고 빈손 2.8보다 조금 빠르다), 깨는 거리, 무는 거리,
 * 던진 뒤 멈칫하는 시간, 리본을 잡아당기는 시간(그 뒤 다시 시작), 맴도는 반경
 */
export const KONGI = { speed: 3.0, wake: 8, bite: 0.7, look: 0.5, tugSec: 1.6, circleR: 1.1, radius: 0.32 };

export interface Ch3Player extends PlayerState {
  id: string;
  connected: boolean;
  /** (예전 손 들기 규칙의 흔적: 늘 false) */
  handUp: boolean;
}

export interface Flight {
  x0: number;
  z0: number;
  /** 떨어질 곳: 받는 친구를 따라간다 */
  x1: number;
  z1: number;
  /** 지난 시간 / 전체 시간(초) */
  t: number;
  dur: number;
  from: string;
  to: string;
}

export interface Ball {
  x: number;
  z: number;
  carriedBy: string | null;
  flight: Flight | null;
}

/** sleep 상자 옆에서 잠 · chase 쫓기 · look 던진 공을 보고 멈칫 · tug 리본을 물고 잡아당김 · circle 완료 뒤 맴돌기 */
export type KongiMode = 'sleep' | 'chase' | 'look' | 'tug' | 'circle';

export interface Kongi {
  x: number;
  z: number;
  facing: number;
  mode: KongiMode;
  /** 지금 모드에 남은 시간(look·tug) */
  left: number;
  /** 리본을 물린 요정(땅에 놓인 공이면 null) */
  biting: string | null;
  /** 맴도는 각(circle) */
  spin: number;
  moving: boolean;
}

export interface Ch3State {
  players: Ch3Player[];
  ball: Ball;
  kongi: Kongi;
  time: number;
  seed: number;
  /** 대문 안쪽 자리에 공을 가져갔다 */
  complete: boolean;
  /** 던진 횟수(시험·기록) */
  passes: number;
  /** 콩이에게 잡혀 다시 시작한 횟수 */
  restarts: number;
}

export type Ch3Event =
  | { type: 'pick'; playerId: string }
  | { type: 'drop'; playerId: string }
  | { type: 'throw'; playerId: string; to: string }
  | { type: 'catch'; playerId: string }
  | { type: 'wake' }
  | { type: 'bite'; playerId: string | null }
  | { type: 'restart' }
  | { type: 'complete'; playerId?: string };

export type Ch3Action = { kind: 'pick' } | { kind: 'drop' } | { kind: 'throw'; to: string } | { kind: 'held' } | { kind: 'none' };

const ELF_WORLD: World = { colliders: ELF_COLLIDERS, bounds: CH3_BOUNDS, cameraYaw: CAMERA_YAW };

function startPlayers(ids: readonly string[], prev?: readonly Ch3Player[]): Ch3Player[] {
  return ids.map((id, i) => {
    const sp = CH3_START.spawns[i % CH3_START.spawns.length]!;
    const was = prev?.find((q) => q.id === id);
    return { id, x: sp.x, z: sp.z, facing: Math.PI + Math.PI / 4, moving: false, connected: was ? was.connected : true, handUp: false };
  });
}
const sleepingKongi = (): Kongi => ({ x: KONGI_DEN.x, z: KONGI_DEN.z, facing: Math.PI / 4, mode: 'sleep', left: 0, biting: null, spin: 0, moving: false });
const startBall = (): Ball => ({ x: CH3_START.ball.x, z: CH3_START.ball.z, carriedBy: null, flight: null });

export function createChapter3(playerIds: readonly string[], seed = 1): Ch3State {
  return { players: startPlayers(playerIds), ball: startBall(), kongi: sleepingKongi(), time: 0, seed, complete: false, passes: 0, restarts: 0 };
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 공을 든 요정이 지금 던질 친구(가장 가까운, 닿는 거리 안) */
export function passTarget(s: Ch3State, from: Ch3Player): Ch3Player | null {
  let best: Ch3Player | null = null;
  let bd = Infinity;
  for (const q of s.players) {
    if (q.id === from.id || !q.connected) continue;
    const d = dist(q, from);
    if (d < PASS.min || d > PASS.max) continue;
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
}

/** 내려놓을 자리가 비어 있는가(울타리·장애물 안이 아니다) */
function freeSpot(p: { x: number; z: number }): boolean {
  return !ELF_COLLIDERS.some((c) => overlaps(p, 0.22, c));
}

/** 지금 행동하면 무엇을 하는지(미리보기와 실제 판정이 같이 쓴다) */
export function planAction(s: Ch3State, playerId: string): Ch3Action {
  const p = s.players.find((q) => q.id === playerId);
  if (!p || !p.connected || s.complete) return { kind: 'none' };
  const b = s.ball;
  if (b.carriedBy === playerId) {
    if (s.kongi.mode === 'tug') return { kind: 'held' };
    const to = passTarget(s, p);
    if (to) return { kind: 'throw', to: to.id };
    return freeSpot(dropPoint(p)) ? { kind: 'drop' } : { kind: 'none' };
  }
  if (s.kongi.mode === 'tug') return { kind: 'none' };
  if (!b.carriedBy && !b.flight && dist(p, b) <= PICK_RANGE) return { kind: 'pick' };
  return { kind: 'none' };
}

/** 대문 안쪽 자리에 공이 들어왔다 → 완료(공은 그 자리에 놓이고 콩이는 맴돈다) */
function finish(s: Ch3State, fx: Ch3Event[]): Ch3State {
  const spot = W(BALL_SPOT.s, BALL_SPOT.t);
  fx.push({ type: 'complete', playerId: s.ball.carriedBy ?? undefined });
  return {
    ...s,
    complete: true,
    ball: { x: spot.x, z: spot.z, carriedBy: null, flight: null },
    kongi: { ...s.kongi, mode: 'circle', biting: null, left: 0, spin: Math.atan2(s.kongi.x - spot.x, s.kongi.z - spot.z) },
  };
}

export function step(state: Ch3State, inputs: Record<string, SewingInput>, dt: number): { state: Ch3State; events: Ch3Event[] } {
  const fx: Ch3Event[] = [];
  let s: Ch3State = { ...state, time: state.time + dt };

  // 1) 행동
  for (const p of s.players) {
    if (!inputs[p.id]?.actionDown) continue;
    const a = planAction(s, p.id);
    const me = s.players.find((q) => q.id === p.id)!;
    if (a.kind === 'pick') {
      s = { ...s, ball: { ...s.ball, carriedBy: p.id } };
      fx.push({ type: 'pick', playerId: p.id });
    } else if (a.kind === 'drop') {
      const d = dropPoint(me);
      s = { ...s, ball: { x: d.x, z: d.z, carriedBy: null, flight: null } };
      fx.push({ type: 'drop', playerId: p.id });
    } else if (a.kind === 'throw') {
      const to = s.players.find((q) => q.id === a.to)!;
      const d = dist(me, to);
      s = {
        ...s,
        passes: s.passes + 1,
        ball: { x: me.x, z: me.z, carriedBy: null, flight: { x0: me.x, z0: me.z, x1: to.x, z1: to.z, t: 0, dur: PASS.base + PASS.per * d, from: p.id, to: to.id } },
      };
      // 콩이는 날아가는 공을 올려다보며 잠깐 멈칫한다
      if (s.kongi.mode === 'chase') s = { ...s, kongi: { ...s.kongi, mode: 'look', left: KONGI.look, moving: false } };
      fx.push({ type: 'throw', playerId: p.id, to: to.id });
    }
  }

  // 2) 이동: 리본을 물린 동안은 모두 멈춘다(다시 시작 직전). 공을 든 요정은 조금 느리다
  const frozen = s.kongi.mode === 'tug';
  s = {
    ...s,
    players: s.players.map((p) => {
      const inp = inputs[p.id];
      if (!p.connected || !inp || frozen) return p.moving ? { ...p, moving: false } : p;
      const k = s.ball.carriedBy === p.id ? CARRY_SPEED : 1;
      return { ...p, ...stepPlayer(p, { x: inp.move.x * k, y: inp.move.y * k }, dt, ELF_WORLD) };
    }),
  };

  // 3) 공: 든 요정을 따라간다 / 받는 친구를 따라 날아가 그 손에 떨어진다
  const b = s.ball;
  if (b.carriedBy) {
    const p = s.players.find((q) => q.id === b.carriedBy)!;
    s = { ...s, ball: { ...b, x: p.x, z: p.z } };
  } else if (b.flight) {
    const to = s.players.find((q) => q.id === b.flight!.to);
    const tx = to && to.connected ? to.x : b.flight.x1, tz = to && to.connected ? to.z : b.flight.z1;
    const f = { ...b.flight, x1: tx, z1: tz, t: b.flight.t + dt };
    if (f.t < f.dur) {
      const k = f.t / f.dur;
      s = { ...s, ball: { ...b, x: f.x0 + (f.x1 - f.x0) * k, z: f.z0 + (f.z1 - f.z0) * k, flight: f } };
    } else if (to && to.connected) {
      s = { ...s, ball: { x: to.x, z: to.z, carriedBy: to.id, flight: null } };
      fx.push({ type: 'catch', playerId: to.id });
    } else {
      s = { ...s, ball: { x: f.x1, z: f.z1, carriedBy: null, flight: null } };
    }
  }
  // 공을 든 채 대문 안쪽 자리에 들어오면 끝
  if (!s.complete && s.ball.carriedBy && s.kongi.mode !== 'tug') {
    const c = s.players.find((q) => q.id === s.ball.carriedBy)!;
    if (inBallSpot(c)) s = finish(s, fx);
  }

  // 4) 콩이
  s = stepKongi(s, dt, fx);
  return { state: s, events: fx };
}

/** 공이 있는(또는 떨어질) 자리 */
function ballGoal(s: Ch3State): { x: number; z: number } {
  const f = s.ball.flight;
  return f ? { x: f.x1, z: f.z1 } : { x: s.ball.x, z: s.ball.z };
}

function moveKongi(k: Kongi, to: { x: number; z: number }, speed: number, dt: number, stopAt = 0): Kongi {
  const dx = to.x - k.x, dz = to.z - k.z;
  const d = Math.hypot(dx, dz);
  if (d <= stopAt + 1e-3) return { ...k, moving: false };
  const step = Math.min(speed * dt, d - stopAt);
  const n = moveCircle({ x: k.x, z: k.z }, { x: (dx / d) * step, z: (dz / d) * step }, KONGI.radius, KONGI_COLLIDERS, CH3_BOUNDS);
  return { ...k, x: n.x, z: n.z, facing: Math.atan2(dx, dz), moving: true };
}

function stepKongi(s: Ch3State, dt: number, fx: Ch3Event[]): Ch3State {
  let k = s.kongi;
  const goal = ballGoal(s);
  switch (k.mode) {
    case 'sleep':
      if (!s.complete && dist(k, goal) <= KONGI.wake) {
        k = { ...k, mode: 'chase' };
        fx.push({ type: 'wake' });
      }
      break;
    case 'look':
      k = { ...k, left: k.left - dt, moving: false, facing: Math.atan2(goal.x - k.x, goal.z - k.z) };
      if (k.left <= 0) k = { ...k, mode: 'chase' };
      break;
    case 'chase': {
      const carrier = s.ball.carriedBy ? s.players.find((q) => q.id === s.ball.carriedBy)! : null;
      const onGround = !carrier && !s.ball.flight;
      if ((carrier && dist(k, carrier) <= KONGI.bite) || (onGround && dist(k, goal) <= KONGI.bite)) {
        k = { ...k, mode: 'tug', left: KONGI.tugSec, biting: carrier?.id ?? null, moving: false, facing: Math.atan2(goal.x - k.x, goal.z - k.z) };
        fx.push({ type: 'bite', playerId: carrier?.id ?? null });
        break;
      }
      k = moveKongi(k, goal, KONGI.speed, dt, KONGI.bite * 0.6);
      break;
    }
    case 'tug':
      // 리본을 물고 뒷걸음질(잡아당긴다) → 시간이 다 되면 모두 처음부터
      k = { ...k, left: k.left - dt, x: k.x - Math.sin(k.facing) * 0.35 * dt, z: k.z - Math.cos(k.facing) * 0.35 * dt };
      if (k.left <= 0) {
        fx.push({ type: 'restart' });
        return { ...s, players: startPlayers(s.players.map((q) => q.id), s.players), ball: startBall(), kongi: sleepingKongi(), restarts: s.restarts + 1 };
      }
      break;
    case 'circle': {
      // 완료 뒤: 공 둘레를 빙빙
      const spin = k.spin + (KONGI.speed * 0.5 * dt) / KONGI.circleR;
      const want = { x: goal.x + Math.sin(spin) * KONGI.circleR, z: goal.z + Math.cos(spin) * KONGI.circleR };
      const n = moveKongi(k, want, KONGI.speed, dt);
      k = { ...n, spin, facing: Math.atan2(Math.cos(spin), -Math.sin(spin)) };
      break;
    }
  }
  return { ...s, kongi: k };
}

/** 시험용: 요정 반지름 */
export const CH3_ELF_RADIUS = ELF_RADIUS;
