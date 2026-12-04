// 혼자 폰으로 점검할 때(관리자 모드): 터치 스틱·손 단추가 움직일 요정을 1P ↔ 2P로 바꾼다.
// 2P를 고르면 터치 입력은 1P 자리에서 빠지고, 2P 자리(방향키 + Enter 배치)를 읽을 때 함께 들어간다.
// 각 장 코드는 그대로(1P = 키보드1 + 터치, 2P = 키보드2)이고, 여기서 터치가 어느 쪽으로 갈지만 바꾼다.
import type { Intent } from './intent';

const KEY = 'lastgift.touchSeat';
let seat: 0 | 1 = 0;
try {
  seat = sessionStorage.getItem(KEY) === '1' ? 1 : 0;
} catch {
  /* 저장소를 못 쓰면 1P */
}
const listeners = new Set<(s: 0 | 1) => void>();

/** 터치가 움직이는 요정(0 = 1P, 1 = 2P) */
export function touchSeat(): 0 | 1 {
  return seat;
}

export function setTouchSeat(s: 0 | 1): void {
  seat = s;
  pending = null;
  try {
    sessionStorage.setItem(KEY, String(s));
  } catch {
    /* 무시 */
  }
  for (const f of listeners) f(s);
}

export function onTouchSeat(f: (s: 0 | 1) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** 2P 자리로 넘길 터치 입력(같은 화면 틀에서 2P를 읽을 때 한 번 가져간다) */
let pending: Intent | null = null;

export function routeToP2(i: Intent): void {
  if (!pending) {
    pending = { move: { ...i.move }, action: { ...i.action }, crouch: i.crouch };
    return;
  }
  // 2P가 아직 안 읽었으면 눌림 신호는 잃지 않게 합친다
  pending = {
    move: { ...i.move },
    action: { down: pending.action.down || i.action.down, held: i.action.held, up: pending.action.up || i.action.up },
    crouch: i.crouch,
  };
}

export function takeP2Touch(): Intent | null {
  const p = pending;
  pending = null;
  return p;
}
