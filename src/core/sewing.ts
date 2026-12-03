// 2장 재봉틀 운반 규칙(명세서 §5, §3.2). 방장만 계산한다. three.js·DOM에 의존하지 않는다.
//
// - 상자 손잡이 2개. 두 손잡이가 모두 잡히면 상자가 들린다.
// - 두 운반자가 같은 방향으로 밀면 이동, 한쪽이 멈추고 다른 쪽이 움직이면 멈춘 손잡이를 축으로 회전.
// - 무게를 든 사람만 체력이 준다. 25% 이하면 교대 표시. 0이면 그 자리에 조심히 내려놓는다.
// - 쉬던 요정이 잡힌 손잡이에서 행동하면 한 틱 안에 소유권을 넘긴다(상자는 들린 채).
// - 덧문은 저절로 닫힌다. 걸쇠를 걸거나, 누가 잡고 있거나, 문틀에 사람·상자가 있으면 열려 있다.
// - 팀원(연결 중)과 재봉틀이 모두 통로 끝을 넘으면 작업실을 한 번만 확정한다(체크포인트는 그대로).
import { moveCircle, obbCorners, obbOverlaps, overlaps, type Collider, type ObbCollider } from './collision';
import { screenToGround } from './screenSpace';
import { BOX_AT_FENCE_Z, boxCollider, CH2, GATE_CLOSED, type SpaceId } from '../data/chapter2';
import { SEWING_LAYOUTS, type SewingLayout, type SewingLayoutId } from '../data/sewingLayouts';

export const ELF_R = 0.35;
export const FREE_SPEED = 2.8; // m/s(맨몸, 다른 장 ELF_SPEED와 같다)
// 무거운 짐을 함께 들면 맨몸(3.6)의 절반 아래로 천천히 걷는다(화면에서도 느린 걸음 동작)
export const CARRY_SPEED = 1.6; // m/s, 손잡이 하나가 움직이는 속도
export const CRATE_HALF_LEN = 0.8;
export const CRATE_HALF_WID = 0.4;
/** 상자 중심에서 운반자 위치까지 */
export const GRIP = CRATE_HALF_LEN + 0.35;
export const GRAB_RANGE = 0.85;
export const DOOR_RANGE = 1.2;
export const STAMINA_MAX = 100;
// 들고 있을 때 초당 감소. 가득 찬 상태로 약 39초 버틴다(걸음이 느려진 만큼 늘려 들고 갈 수 있는 거리는 그대로 약 63 m).
// 받침대(쉼터)→덧문→통로→작업대 구간을 2인 팀이 문턱에서 잠깐 기다려도 한 번에 닿도록 잡은 값(명세서 §2장 쉼터 간격).
export const STAMINA_DRAIN = 3.5 * (CARRY_SPEED / 2.2);
export const STAMINA_REGEN = 20; // 초당(들고 있지 않을 때)
export const STAMINA_WARN = 25;
export const DOOR_OPEN_SEC = 4;

export type HandleIndex = 0 | 1;
export type CratePlace = 'ground' | 'stand' | 'bench';

export interface CarryPlayer {
  id: string;
  x: number;
  z: number;
  facing: number;
  moving: boolean;
  stamina: number;
  holding: HandleIndex | null;
  connected: boolean;
}

export interface Crate {
  x: number;
  z: number;
  /** 긴 축 방향(손잡이 0 → 1) = (sin yaw, cos yaw) */
  yaw: number;
  lifted: boolean;
  place: CratePlace;
}

export interface SewingState {
  /** 어느 장의 배치인지(벽·문·목적지) */
  layout: SewingLayoutId;
  players: CarryPlayer[];
  crate: Crate;
  handles: [string | null, string | null];
  door: { latched: boolean; openTimer: number; held: boolean; open: boolean };
  space: SpaceId;
  /** 공간 전환 번호(포털 이벤트 중복 제거용) */
  transition: number;
  delivered: boolean;
  /** 2장 울타리문 열기(둘이 미는 나무 상자·담 넘기·화분 밑 열쇠·안쪽 자물쇠) */
  route?: Ch2Route;
}

export interface Ch2Route {
  /** 나무 상자 자리 */
  box: { x: number; z: number };
  /** 자물쇠를 열어 문이 열렸다 */
  gateOpen: boolean;
  /** 상자를 밟고 담을 넘는 중(한 번에 한 명) */
  climb: ClimbState | null;
  /** 상자 한 면에 두 손을 대고 친구를 기다리는 요정들(둘이 같은 면에 모이면 함께 민다) */
  brace: Brace[];
  /** 둘이 함께 상자를 한 번 미는 중 */
  push: PushState | null;
  /** 열쇠: 화분 밑 → 손 → 날아감 → 땅/손 → 자물쇠 */
  key: KeyState;
  /** 자물쇠에 열쇠를 꽂아 돌리는 중 */
  unlock: { id: string; t: number } | null;
}

/** 담 넘기: 출발(fx,fz) → 상자(bx,bz)·울타리 → 내려설 자리(tx,tz). out = 안에서 바깥으로 */
export interface ClimbState { id: string; t: number; fx: number; fz: number; tx: number; tz: number; bx: number; bz: number; out: boolean }
/** 상자에 손을 댄 요정: 미는 방향(dx,dz: 축 하나의 단위), 면 위 옆 자리(lat, m) */
export interface Brace { id: string; dx: number; dz: number; lat: number }
/** 함께 밀기: 상자 (bx,bz) → (nbx,nbz), 미는 요정들(면 위 옆 자리 lat) */
export interface PushState { t: number; bx: number; bz: number; nbx: number; nbz: number; dx: number; dz: number; who: { id: string; lat: number }[] }
export type KeyState =
  | { at: 'hidden' }
  | { at: 'held'; id: string }
  | { at: 'flying'; by: string; fx: number; fz: number; tx: number; tz: number; t: number; catcher: string | null }
  | { at: 'ground'; x: number; z: number }
  | { at: 'lock' };

export interface SewingInput {
  move: { x: number; y: number };
  actionDown: boolean;
  actionHeld: boolean;
  /** 앉기(1장: 엄폐물 뒤에서 앉으면 숨는다). 다른 장은 쓰지 않는다 */
  crouch?: boolean;
  /** 눈뭉치 조준 방향(월드 yaw, 라디안)과 취소. */
  aimYaw?: number;
  cancelThrow?: boolean;
}

export type SewingEvent =
  | { type: 'grab'; playerId: string; handle: HandleIndex }
  | { type: 'lift' }
  | { type: 'release'; playerId: string; place: CratePlace }
  | { type: 'handover'; from: string; to: string; handle: HandleIndex }
  | { type: 'exhausted'; playerId: string }
  | { type: 'latched'; playerId: string }
  | { type: 'doorOpened' }
  | { type: 'doorClosed' }
  | { type: 'spaceCommitted'; space: SpaceId; transition: number }
  | { type: 'boxPushed' }
  | { type: 'climb'; playerId: string }
  | { type: 'brace'; playerId: string }
  | { type: 'keyFound'; playerId: string }
  | { type: 'keyThrown'; playerId: string }
  | { type: 'keyCaught'; playerId: string }
  | { type: 'keyLanded' }
  | { type: 'keyPicked'; playerId: string }
  | { type: 'unlock'; playerId: string }
  | { type: 'gateOpened' }
  | { type: 'delivered' };

export type SewingAction =
  | { kind: 'grab'; handle: HandleIndex }
  | { kind: 'handover'; handle: HandleIndex }
  | { kind: 'climb' }
  | { kind: 'push' }
  | { kind: 'search' }
  | { kind: 'throwKey' }
  | { kind: 'pickKey' }
  | { kind: 'unlock' }
  | { kind: 'release' }
  | { kind: 'latch' }
  | { kind: 'door' }
  | { kind: 'none' };

// ── 기하 ────────────────────────────────────────────────

export function axisOf(yaw: number) {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

export function gripPos(c: { x: number; z: number; yaw: number }, h: HandleIndex) {
  const a = axisOf(c.yaw);
  const s = h === 0 ? -1 : 1;
  return { x: c.x + a.x * GRIP * s, z: c.z + a.z * GRIP * s };
}

export function crateObb(c: { x: number; z: number; yaw: number }): ObbCollider {
  return { kind: 'obb', x: c.x, z: c.z, yaw: c.yaw, ha: CRATE_HALF_LEN, hb: CRATE_HALF_WID };
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 이 상태의 배치 */
export function layoutOf(s: { layout: SewingLayoutId }): SewingLayout {
  return SEWING_LAYOUTS[s.layout];
}

// ── 생성 ────────────────────────────────────────────────

export function createSewing(playerIds: readonly string[], layout: SewingLayoutId = 'ch2'): SewingState {
  const ids = [...playerIds].sort();
  const L = SEWING_LAYOUTS[layout];
  return {
    layout,
    players: ids.map((id, i) => ({
      id,
      ...L.spawns[i % L.spawns.length]!,
      facing: Math.PI,
      moving: false,
      stamina: STAMINA_MAX,
      holding: null,
      connected: true,
    })),
    crate: { ...L.crateStart, lifted: false, place: 'ground' },
    handles: [null, null],
    door: { latched: false, openTimer: 0, held: false, open: false },
    space: 'yard',
    transition: 0,
    delivered: false,
    ...(layout === 'ch2'
      ? { route: { box: { x: CH2.climbBox.x, z: CH2.climbBox.z }, gateOpen: false, climb: null, brace: [], push: null, key: { at: 'hidden' }, unlock: null } }
      : {}),
  };
}

// ── 공간별 충돌체 ───────────────────────────────────────

function worldColliders(s: SewingState): Collider[] {
  const L = layoutOf(s);
  const out: Collider[] = [...L.walls];
  if (L.door && !s.door.open) out.push(L.door.closed);
  if (L.spaces && s.space === 'yard') out.push(L.spaces.waitWall);
  if (s.route) {
    if (!s.route.gateOpen) out.push(GATE_CLOSED);
  }
  return out;
}

// ── 2장 울타리문 ─────────────────────────────────────────

/** 나무 상자가 울타리 바깥 면에 붙어 있고 문 자리가 아니다(밟고 넘을 수 있다) */
export function boxAtFence(r: Ch2Route): boolean {
  return Math.abs(r.box.z - BOX_AT_FENCE_Z) < 0.16 && Math.abs(r.box.x) > CH2.fence.halfGap + CH2.climbBox.hx + 0.1;
}

/** 담을 넘어 내려설 자리(안쪽이면 안, 바깥이면 밖) */
function climbTarget(s: SewingState, p: CarryPlayer): { x: number; z: number } | null {
  const r = s.route;
  if (!r || r.climb || r.push || !boxAtFence(r) || holdsKey(r, p.id) || r.brace.some((b) => b.id === p.id)) return null;
  const inside = p.z < CH2.fence.z;
  const { hx, hz } = CH2.climbBox;
  // 넓은 상자라 선 자리 줄(x)에서 그대로 넘는다(상자 끝은 조금 안쪽으로)
  const x = Math.min(r.box.x + hx - 0.3, Math.max(r.box.x - hx + 0.3, p.x));
  if (!inside) {
    // 바깥: 상자 바로 뒤(남쪽)에 서서 → 안쪽 상자 맞은편으로(옆에 서면 상자를 민다)
    if (p.z < r.box.z + hz * 0.5 || Math.abs(p.x - r.box.x) > hx + 0.15) return null;
    if (p.z - r.box.z > hz + ELF_R + 0.45) return null;
    return { x, z: CH2.fence.z - 0.85 };
  }
  // 안쪽: 상자 맞은편 담 앞에서 → 바깥 상자 뒤로
  if (Math.abs(p.x - r.box.x) > hx + 0.2 || Math.abs(p.z - (CH2.fence.z - 0.6)) > 0.9) return null;
  return { x, z: r.box.z + hz + ELF_R + 0.15 };
}

/** 담 넘기 몸 높이 기준: 상자 윗면, 울타리 위로 몸을 넘길 때 발 높이(다리를 접어 발이 울타리 위를 지난다) */
const BOX_TOP = CH2.climbBox.h;
const VAULT_Y = 1.08;
type ClimbWay = readonly (readonly [u: number, z: number, y: number])[];
/** 담 넘기 경로(진행 0~1 → 줄 방향 z·발 높이 y). 몸 자세(littleElf 'Climb'·'ClimbOut')가 같은 박자로 움직인다 */
function climbWay(c: ClimbState): ClimbWay {
  const F = CH2.fence.z;
  const front = F + CH2.fence.t / 2 + ELF_R * 0.6; // 상자 위, 울타리 바로 앞
  if (!c.out) {
    return [
      [0, c.fz, 0],
      [0.14, c.fz, 0], // 웅크려 손을 뻗는다
      [0.36, c.bz + 0.05, BOX_TOP], // 한 발씩 상자 위로
      [0.46, front, BOX_TOP], // 울타리 앞으로 다가서 두 손으로 울타리 위를 짚는다
      [0.64, F, VAULT_Y], // 두 다리를 접어 몸을 넘긴다
      [0.76, F - 0.35, 0.7], // 다리를 펴며 내려와
      [0.86, c.tz, 0], // 무릎을 굽혀 착지
      [1, c.tz, 0],
    ];
  }
  return [
    [0, c.fz, 0],
    [0.12, c.fz, 0], // 웅크려 두 팔을 위로
    [0.28, F - 0.24, 0.36], // 아래 가로대에 한 발, 두 손으로 울타리 위를 잡는다
    [0.46, F, VAULT_Y], // 끌어올려 다리를 접어 넘긴다
    [0.6, front, BOX_TOP], // 상자 위에 웅크려 내려앉고
    [0.72, c.bz + 0.12, BOX_TOP], // 상자 끝까지 걸어
    [0.86, c.tz, 0], // 폴짝 뛰어내린다
    [1, c.tz, 0],
  ];
}

/** 담 넘기 중 발 위치(x,z)와 높이(y). 규칙과 화면이 함께 쓴다 */
export function climbPose(c: ClimbState): { x: number; z: number; y: number } {
  const way = climbWay(c);
  const t = Math.min(1, Math.max(0, c.t));
  let i = 0;
  while (i < way.length - 2 && t > way[i + 1]![0]) i++;
  const [u0, z0, y0] = way[i]!;
  const [u1, z1, y1] = way[i + 1]!;
  const f0 = Math.min(1, Math.max(0, (t - u0) / (u1 - u0)));
  const f = f0 * f0 * (3 - 2 * f0);
  // 옆으로는 상자 줄에 맞춰 들어서고(처음 칸), 내려설 때 목표 x로
  const xin = Math.min(1, t / 0.36);
  const x = c.fx + (c.bx - c.fx) * (xin * xin * (3 - 2 * xin));
  return { x: t > 0.8 ? x + (c.tx - x) * Math.min(1, (t - 0.8) / 0.06) : x, z: z0 + (z1 - z0) * f, y: y0 + (y1 - y0) * f };
}

/** 함께 한 번 밀 때 상자가 가는 거리(m)와 걸리는 시간(초) */
export const PUSH_STEP = 1.0;
export const PUSH_SEC = 0.8;
/** 둘이 한 면에 설 때 옆 자리(면 가운데에서 m). 넓은 앞뒤 면은 넉넉히, 좁은 옆면은 붙어 선다 */
export const braceLat = (dx: number): number => (dx === 0 ? 0.44 : 0.37);

function holdsKey(r: Ch2Route, id: string): boolean {
  return r.key.at === 'held' && r.key.id === id;
}

/** 함께 밀어야 하는 인원(혼자 남았으면 혼자서도 민다) */
export function pushersNeeded(s: SewingState): number {
  return Math.min(2, s.players.filter((p) => p.connected).length);
}

/** 상자가 nb 자리에 놓일 수 있는가(벽·울타리·상자·미는 요정 말고 다른 요정) */
function boxFits(s: SewingState, nb: { x: number; z: number }, pushers: readonly string[]): boolean {
  const c = boxCollider(nb);
  const L = layoutOf(s);
  const { hx, hz } = CH2.climbBox;
  if (nb.x - hx < L.bounds.minX || nb.x + hx > L.bounds.maxX || nb.z - hz < L.bounds.minZ || nb.z + hz > L.bounds.maxZ) return false;
  if (worldColliders(s).some((w) => colliderOverlap(c, w))) return false;
  if (obbOverlaps(crateObb(s.crate), c)) return false;
  return !s.players.some((q) => q.connected && !pushers.includes(q.id) && overlaps(q, ELF_R, c));
}

/** dir 쪽으로 상자를 한 번 밀면 갈 자리(못 가면 null). 울타리 바깥 면에 닿으면 딱 붙인다 */
function pushGoal(s: SewingState, dx: number, dz: number, pushers: readonly string[]): { x: number; z: number } | null {
  const r = s.route!;
  let d = 0;
  for (let step = 0.02; step <= PUSH_STEP + 1e-9; step += 0.02) {
    if (!boxFits(s, { x: r.box.x + dx * step, z: r.box.z + dz * step }, pushers)) break;
    d = step;
  }
  let nb = { x: r.box.x + dx * d, z: r.box.z + dz * d };
  if (dz !== 0 && Math.abs(nb.z - BOX_AT_FENCE_Z) < 0.16) nb = { x: nb.x, z: BOX_AT_FENCE_Z };
  return Math.hypot(nb.x - r.box.x, nb.z - r.box.z) < 0.08 ? null : nb;
}

/** 빈손 요정이 상자 한 면 앞에 서 있으면 → 그 면(미는 방향)과 비어 있는 옆 자리(이미 둘이면 null) */
function braceSpot(s: SewingState, p: CarryPlayer): Brace | null {
  const r = s.route;
  if (!r || r.climb || r.push || r.unlock || p.holding !== null || r.key.at === 'held' && r.key.id === p.id) return null;
  if (r.brace.some((b) => b.id === p.id)) return null;
  const { hx, hz } = CH2.climbBox;
  const to = { x: r.box.x - p.x, z: r.box.z - p.z };
  // 어느 면 앞인가: 면까지 남은 거리가 작은 쪽(직사각형이라 축별 반크기로 비교)
  const alongX = Math.abs(to.x) - hx > Math.abs(to.z) - hz;
  const main = alongX ? to.x : to.z;
  const minor = alongX ? to.z : to.x;
  if (Math.abs(main) > (alongX ? hx : hz) + ELF_R + 0.45 || Math.abs(minor) > (alongX ? hz : hx) + 0.35) return null;
  const dx = alongX ? Math.sign(main) : 0;
  const dz = alongX ? 0 : Math.sign(main);
  const mates = r.brace.filter((b) => b.dx === dx && b.dz === dz);
  const need = pushersNeeded(s);
  if (mates.length >= need) return null;
  // 그쪽으로 밀 수 없으면(울타리·벽에 붙어 있다) 손을 대지 않는다
  if (!pushGoal(s, dx, dz, [p.id, ...mates.map((b) => b.id)])) return null;
  if (need < 2) return { id: p.id, dx, dz, lat: 0 };
  const side = -minor >= 0 ? 1 : -1; // 요정이 면 가운데에서 어느 쪽에 있나
  const L0 = braceLat(dx);
  const lat = mates.some((b) => Math.sign(b.lat) === side) ? -side * L0 : side * L0;
  return { id: p.id, dx, dz, lat };
}

/** 면 위 자리(상자에 두 손을 댄 요정의 발 위치) */
export function braceSpotPos(box: { x: number; z: number }, b: { dx: number; dz: number; lat: number }): { x: number; z: number } {
  // 몸을 앞으로 기울여 팔을 뻗으면 손이 어깨보다 앞에 온다 → 발은 면에서 이만큼 떨어져 서야 손바닥이 면에 닿는다
  const gap = (b.dx !== 0 ? CH2.climbBox.hx : CH2.climbBox.hz) + ELF_R + 0.25;
  // 면과 나란한 방향(미는 방향에 수직)
  const px = b.dz, pz = b.dx;
  return { x: box.x - b.dx * gap + px * b.lat, z: box.z - b.dz * gap + pz * b.lat };
}

/** 함께 밀기 진행(0~1) → 상자 위치와 미는 요정들 위치 */
export function pushPose(ps: PushState): { box: { x: number; z: number }; elves: { id: string; x: number; z: number }[] } {
  const t = Math.min(1, Math.max(0, ps.t));
  // 몸을 기울여 버티고(0~0.2) → 밀고(0.2~0.85) → 멈춘다
  const f0 = Math.min(1, Math.max(0, (t - 0.2) / 0.65));
  const f = f0 * f0 * (3 - 2 * f0);
  const box = { x: ps.bx + (ps.nbx - ps.bx) * f, z: ps.bz + (ps.nbz - ps.bz) * f };
  return { box, elves: ps.who.map((w) => ({ id: w.id, ...braceSpotPos(box, { dx: ps.dx, dz: ps.dz, lat: w.lat }) })) };
}

// ── 2장 열쇠 ──

/** 열쇠를 던지면: 조준(없으면 바라보는) 방향 ±assist 안의 친구에게, 아니면 free m 앞 빈 땅에 */
export function keyAim(s: SewingState, p: CarryPlayer, aimYaw?: number): { x: number; z: number; catcher: string | null } {
  const T = CH2.keyThrow;
  const yaw = aimYaw ?? p.facing;
  let best: number = T.assist;
  let catcher: CarryPlayer | null = null;
  for (const q of s.players) {
    if (q.id === p.id || !q.connected || q.holding !== null) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < T.min || d > T.max) continue;
    let da = Math.atan2(q.x - p.x, q.z - p.z) - yaw;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    if (Math.abs(da) < best) {
      best = Math.abs(da);
      catcher = q;
    }
  }
  if (catcher) return { x: catcher.x, z: catcher.z, catcher: catcher.id };
  const spot = freeGround(s, p, yaw, T.free);
  return { ...spot, catcher: null };
}

/** 던진 방향으로 d m 앞(벽·상자 안이면 조금씩 당겨 빈 땅으로) */
function freeGround(s: SewingState, from: { x: number; z: number }, yaw: number, d0: number): { x: number; z: number } {
  const L = layoutOf(s);
  const blockers = [...worldColliders(s), ...(s.route ? [boxCollider(s.route.box)] : [])];
  for (let d = d0; d > 0.3; d -= 0.1) {
    const x = from.x + Math.sin(yaw) * d, z = from.z + Math.cos(yaw) * d;
    if (x < L.bounds.minX + 0.2 || x > L.bounds.maxX - 0.2 || z < L.bounds.minZ + 0.2 || z > L.bounds.maxZ - 0.2) continue;
    if (!blockers.some((c) => overlaps({ x, z }, 0.15, c))) return { x, z };
  }
  return { x: from.x, z: from.z };
}

/** 날아가는 열쇠 위치(포물선: 손 높이 → 울타리 위로 높이 → 받는 손/땅) */
export function keyFlight(k: Extract<KeyState, { at: 'flying' }>): { x: number; z: number; y: number } {
  const t = Math.min(1, Math.max(0, k.t));
  const end = k.catcher ? 0.85 : 0.03;
  return { x: k.fx + (k.tx - k.fx) * t, z: k.fz + (k.tz - k.fz) * t, y: 1.0 + (end - 1.0) * t + 4 * 1.5 * t * (1 - t) };
}

/** 상자(축 정렬) 하나와 다른 충돌체가 겹치는가 */
function colliderOverlap(a: Collider, b: Collider): boolean {
  if (a.kind !== 'box') return false;
  if (b.kind === 'circle') return overlaps(b, b.r, a);
  return obbOverlaps({ kind: 'obb', x: a.x, z: a.z, yaw: 0, ha: a.hz, hb: a.hx }, b);
}

// ── 미리보기와 실제 판정이 함께 쓰는 행동 선택 ─────────────

export function planAction(s: SewingState, playerId: string): SewingAction {
  const p = s.players.find((q) => q.id === playerId);
  if (!p || !p.connected || s.delivered) return { kind: 'none' };
  if (p.holding !== null) return { kind: 'release' };
  const r = s.route;
  if (r && (r.climb?.id === p.id || r.push?.who.some((w) => w.id === p.id) || r.unlock?.id === p.id || r.brace.some((b) => b.id === p.id))) return { kind: 'none' };
  // 열쇠를 든 요정: 안쪽 자물쇠 앞이면 꽂고, 아니면 던진다(손이 차 있어 담을 못 탄다)
  if (r && holdsKey(r, p.id)) {
    return !r.gateOpen && p.z < CH2.fence.z && dist(p, { x: CH2.lock.x, z: CH2.lock.standZ }) <= CH2.lock.range ? { kind: 'unlock' } : { kind: 'throwKey' };
  }
  const options: { d: number; a: SewingAction }[] = [];
  for (const h of [0, 1] as const) {
    const d = dist(p, gripPos(s.crate, h));
    if (d > GRAB_RANGE) continue;
    if (s.handles[h] === null) options.push({ d, a: { kind: 'grab', handle: h } });
    else options.push({ d: d + 0.01, a: { kind: 'handover', handle: h } });
  }
  const L = layoutOf(s);
  if (r && !r.gateOpen) {
    if (r.key.at === 'hidden' && p.z > CH2.fence.z && dist(p, CH2.keyPot) <= CH2.keyPot.range) options.push({ d: dist(p, CH2.keyPot), a: { kind: 'search' } });
    if (r.key.at === 'ground' && dist(p, r.key) <= CH2.keyThrow.pickR) options.push({ d: dist(p, r.key) - 0.2, a: { kind: 'pickKey' } });
    if (climbTarget(s, p)) options.push({ d: 0.5, a: { kind: 'climb' } });
  }
  if (r && braceSpot(s, p)) options.push({ d: 0.55, a: { kind: 'push' } });
  if (!s.route && L.door && L.latch && !s.door.latched) {
    const dl = dist(p, L.latch);
    if (dl <= L.latch.range) options.push({ d: dl, a: { kind: 'latch' } });
    const dd = dist(p, L.door);
    if (dd <= DOOR_RANGE) options.push({ d: dd + 0.05, a: { kind: 'door' } });
  }
  options.sort((a, b) => a.d - b.d);
  return options[0]?.a ?? { kind: 'none' };
}

// ── 상자 내려놓기 ───────────────────────────────────────

function angleDiffMod(a: number, b: number, period: number): number {
  let d = (a - b) % period;
  if (d < 0) d += period;
  return Math.min(d, period - d);
}

export function benchAlignment(s: SewingState): 'blocked' | 'approach' | 'turn' | 'ready' {
  const { bench, spaces } = layoutOf(s);
  if (spaces && s.space !== 'workshop') return 'blocked';
  if (bench.inside ? !bench.inside(s.crate) : dist(s.crate, bench) > bench.zone) return 'approach';
  if (angleDiffMod(s.crate.yaw, bench.yaw, Math.PI) > bench.yawTolerance) return 'turn';
  return 'ready';
}

function placeFor(s: SewingState): CratePlace {
  const L = layoutOf(s);
  if (benchAlignment(s) === 'ready') return 'bench';
  if (L.stand && dist(s.crate, L.stand) <= L.stand.zone) return 'stand';
  return 'ground';
}

/** 운반자 한 명이 손을 놓는다. 들려 있었다면 그 자리에 내려놓는다 */
function releaseHolder(s: SewingState, p: CarryPlayer, fx: SewingEvent[]): SewingState {
  if (p.holding === null) return s;
  const handles: [string | null, string | null] = [...s.handles];
  handles[p.holding] = null;
  const place = placeFor(s);
  let crate = { ...s.crate, lifted: false, place };
  let players = s.players.map((q) => (q.id === p.id ? { ...q, holding: null } : q));
  fx.push({ type: 'release', playerId: p.id, place });
  let delivered = s.delivered;
  if (place === 'bench') {
    // 작업대에 바르게 올렸다: 다른 운반자도 손을 뗀다
    players = players.map((q) => ({ ...q, holding: null }));
    handles[0] = handles[1] = null;
    const b = layoutOf(s).bench;
    // 방향을 가리지 않는 자리(0장 모으는 곳)는 놓은 자리 그대로, 작업대는 상판 가운데에 바르게
    if (b.yawTolerance < Math.PI) crate = { ...crate, x: b.x, z: b.z, yaw: b.yaw };
    delivered = true;
    fx.push({ type: 'delivered' });
  }
  return { ...s, players, handles, crate, delivered };
}

// ── 운반 이동 ───────────────────────────────────────────

function crateFits(s: SewingState, c: { x: number; z: number; yaw: number }, carriers: readonly string[]): boolean {
  const world = worldColliders(s);
  const obb = crateObb(c);
  if (world.some((w) => obbOverlaps(obb, w))) return false;
  if (s.route && obbOverlaps(obb, boxCollider(s.route.box))) return false;
  const free = s.players.filter((q) => q.connected && q.holding === null);
  if (free.some((q) => obbOverlaps(obb, { kind: 'circle', x: q.x, z: q.z, r: ELF_R }))) return false;
  const b = layoutOf(s).bounds;
  for (const corner of obbCorners(obb)) if (corner.x < b.minX || corner.x > b.maxX || corner.z < b.minZ || corner.z > b.maxZ) return false;
  for (const h of [0, 1] as const) {
    if (!carriers[h]) continue;
    const g = gripPos(c, h);
    if (g.x - ELF_R < b.minX || g.x + ELF_R > b.maxX || g.z - ELF_R < b.minZ || g.z + ELF_R > b.maxZ) return false;
    if (world.some((w) => overlaps(g, ELF_R, w))) return false;
    if (s.route && overlaps(g, ELF_R, boxCollider(s.route.box))) return false;
    if (free.some((q) => Math.hypot(q.x - g.x, q.z - g.z) < ELF_R * 2)) return false;
  }
  return true;
}

function moveCrate(s: SewingState, inputs: Record<string, SewingInput>, dt: number): SewingState {
  const [id0, id1] = s.handles;
  if (!id0 || !id1 || !s.crate.lifted) return s;
  const step = CARRY_SPEED * dt;
  const u = [id0, id1].map((id) => {
    const g = screenToGround(inputs[id]?.move ?? { x: 0, y: 0 }, Math.PI / 4);
    return { x: g.x * step, z: g.z * step, len: Math.hypot(g.x, g.z) };
  });
  const [u0, u1] = u as [typeof u[0], typeof u[0]];
  if (u0.len < 1e-3 && u1.len < 1e-3) return s;
  const h0 = gripPos(s.crate, 0);
  const h1 = gripPos(s.crate, 1);
  const cur = s.crate;
  const carriers = [id0, id1];
  const fits = (t: { x: number; z: number; yaw: number }) =>
    !(t.x === cur.x && t.z === cur.z && t.yaw === cur.yaw) && crateFits(s, t, carriers);
  const done = (t: { x: number; z: number; yaw: number }) => ({ ...s, crate: { ...cur, ...t, place: 'ground' as const } });

  if (u0.len < 1e-3 || u1.len < 1e-3) {
    // 한쪽이 멈춤 → 멈춘 손잡이를 축으로 돈다(혼자서 끌고 갈 수는 없다).
    // 막히면 덜 돌 뿐, 멈춘 손잡이는 어떤 경우에도 움직이지 않는다.
    const pivotIs0 = u0.len < 1e-3;
    const pivot = pivotIs0 ? h0 : h1;
    const mover = pivotIs0 ? { x: h1.x + u1.x, z: h1.z + u1.z } : { x: h0.x + u0.x, z: h0.z + u0.z };
    const tx = pivotIs0 ? mover.x - pivot.x : pivot.x - mover.x;
    const tz = pivotIs0 ? mover.z - pivot.z : pivot.z - mover.z;
    const target = Math.atan2(tx, tz);
    const pose = (yaw: number) => {
      const a = axisOf(yaw);
      const sgn = pivotIs0 ? 1 : -1;
      return { x: pivot.x + a.x * GRIP * sgn, z: pivot.z + a.z * GRIP * sgn, yaw };
    };
    const d = angleDelta(target, cur.yaw);
    for (const k of [1, 0.5, 0.25, 0.125]) {
      const t = pose(cur.yaw + d * k);
      if (fits(t)) return done(t);
    }
    return s;
  }

  // 둘 다 움직임 → 두 손잡이 목표의 가운데·방향으로 맞춘다(같은 방향이면 평행이동)
  const p0 = { x: h0.x + u0.x, z: h0.z + u0.z };
  const p1 = { x: h1.x + u1.x, z: h1.z + u1.z };
  const cx = (p0.x + p1.x) / 2, cz = (p0.z + p1.z) / 2;
  const tx = p1.x - p0.x, tz = p1.z - p0.z;
  const l = Math.hypot(tx, tz);
  const yaw = l > 1e-6 ? Math.atan2(tx, tz) : cur.yaw;
  // 막히면: x만 → z만 → 회전만 → 절반씩 줄여 가며(벽을 따라 미끄러진다)
  const tries = [
    { x: cx, z: cz, yaw },
    { x: cx, z: cur.z, yaw: cur.yaw },
    { x: cur.x, z: cz, yaw: cur.yaw },
    { x: cur.x, z: cur.z, yaw },
  ];
  for (let k = 0.5; k > 0.05; k /= 2) tries.push({ x: cur.x + (cx - cur.x) * k, z: cur.z + (cz - cur.z) * k, yaw: cur.yaw + angleDelta(yaw, cur.yaw) * k });
  for (const t of tries) if (fits(t)) return done(t);
  return s;
}

function angleDelta(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/** 운반자를 손잡이 위치에 붙이고 상자 쪽을 보게 한다 */
function snapCarriers(s: SewingState, before: Crate): SewingState {
  const moved = before.x !== s.crate.x || before.z !== s.crate.z || before.yaw !== s.crate.yaw;
  return {
    ...s,
    players: s.players.map((p) => {
      if (p.holding === null) return p;
      const g = gripPos(s.crate, p.holding);
      return { ...p, x: g.x, z: g.z, facing: Math.atan2(s.crate.x - g.x, s.crate.z - g.z), moving: moved && dist(p, g) > 1e-6 };
    }),
  };
}

// ── 한 틱 ───────────────────────────────────────────────

export function step(state: SewingState, inputs: Record<string, SewingInput>, dt: number): { state: SewingState; events: SewingEvent[] } {
  const fx: SewingEvent[] = [];
  let s = state;

  // 1) 행동(E·행동 버튼): 플레이어 ID 순서로 하나씩, 매번 현재 상태로 다시 검사한다(원자적 인계·복제 없음).
  //    한 틱에 손잡이 하나의 주인은 한 번만 바뀐다(같은 순간 두 명이 넘겨받으려 하면 먼저 처리된 한 명만).
  const changed = new Set<HandleIndex>();
  for (const p0 of s.players) {
    const inp = inputs[p0.id];
    if (!inp?.actionDown) continue;
    const p = s.players.find((q) => q.id === p0.id)!;
    const a = planAction(s, p.id);
    if ((a.kind === 'grab' || a.kind === 'handover') && changed.has(a.handle)) continue;
    if (a.kind === 'grab' || a.kind === 'handover') changed.add(a.handle);
    if (a.kind === 'grab') {
      const g = gripPos(s.crate, a.handle);
      const handles: [string | null, string | null] = [...s.handles];
      handles[a.handle] = p.id;
      s = { ...s, handles, players: s.players.map((q) => (q.id === p.id ? { ...q, holding: a.handle, x: g.x, z: g.z } : q)) };
      fx.push({ type: 'grab', playerId: p.id, handle: a.handle });
    } else if (a.kind === 'handover') {
      const fromId = s.handles[a.handle]!;
      const from = s.players.find((q) => q.id === fromId)!;
      const g = gripPos(s.crate, a.handle);
      const handles: [string | null, string | null] = [...s.handles];
      handles[a.handle] = p.id;
      // 넘겨준 요정은 넘겨받은 요정이 서 있던 자리로 비켜난다
      s = {
        ...s,
        handles,
        players: s.players.map((q) =>
          q.id === p.id ? { ...q, holding: a.handle, x: g.x, z: g.z } : q.id === from.id ? { ...q, holding: null, x: p.x, z: p.z } : q,
        ),
      };
      fx.push({ type: 'handover', from: from.id, to: p.id, handle: a.handle });
    } else if (a.kind === 'release') {
      s = releaseHolder(s, p, fx);
    } else if (a.kind === 'climb' && s.route) {
      const to = climbTarget(s, p)!;
      const b = s.route.box;
      s = { ...s, route: { ...s.route, climb: { id: p.id, t: 0, fx: p.x, fz: p.z, tx: to.x, tz: to.z, bx: to.x, bz: b.z, out: p.z < CH2.fence.z } } };
      fx.push({ type: 'climb', playerId: p.id });
    } else if (a.kind === 'push' && s.route) {
      // 상자 면에 두 손을 대고 버틴다(친구가 같은 면에 오면 함께 민다)
      const b = braceSpot(s, p)!;
      const at = braceSpotPos(s.route.box, b);
      s = { ...s, route: { ...s.route, brace: [...s.route.brace, b] }, players: s.players.map((q) => (q.id === p.id ? { ...q, x: at.x, z: at.z, facing: Math.atan2(b.dx, b.dz), moving: false } : q)) };
      fx.push({ type: 'brace', playerId: p.id });
    } else if (a.kind === 'search' && s.route) {
      s = { ...s, route: { ...s.route, key: { at: 'held', id: p.id } } };
      fx.push({ type: 'keyFound', playerId: p.id });
    } else if (a.kind === 'pickKey' && s.route) {
      s = { ...s, route: { ...s.route, key: { at: 'held', id: p.id } } };
      fx.push({ type: 'keyPicked', playerId: p.id });
    } else if (a.kind === 'throwKey' && s.route) {
      const aim = keyAim(s, p, inp.aimYaw);
      const yaw = Math.atan2(aim.x - p.x, aim.z - p.z);
      s = {
        ...s,
        route: { ...s.route, key: { at: 'flying', by: p.id, fx: p.x, fz: p.z, tx: aim.x, tz: aim.z, t: 0, catcher: aim.catcher } },
        players: s.players.map((q) => (q.id === p.id ? { ...q, facing: yaw } : q)),
      };
      fx.push({ type: 'keyThrown', playerId: p.id });
    } else if (a.kind === 'unlock' && s.route) {
      s = {
        ...s,
        route: { ...s.route, key: { at: 'lock' }, unlock: { id: p.id, t: 0 } },
        players: s.players.map((q) => (q.id === p.id ? { ...q, x: CH2.lock.x, z: CH2.lock.standZ, facing: 0, moving: false } : q)),
      };
      fx.push({ type: 'unlock', playerId: p.id });
    } else if (a.kind === 'latch') {
      s = { ...s, door: { ...s.door, latched: true } };
      fx.push({ type: 'latched', playerId: p.id });
    } else if (a.kind === 'door') {
      s = { ...s, door: { ...s.door, openTimer: DOOR_OPEN_SEC } };
    }
  }

  // 1-1) 2장 울타리문: 함께 밀기 · 담 넘기 · 열쇠 날기 · 자물쇠 열기
  if (s.route) {
    let r = s.route;
    // 같은 면에 손을 댄 요정이 다 모이면 함께 민다
    if (!r.push && r.brace.length) {
      const need = pushersNeeded(s);
      for (const b of r.brace) {
        const team = r.brace.filter((q) => q.dx === b.dx && q.dz === b.dz);
        if (team.length < need) continue;
        const goal = pushGoal(s, b.dx, b.dz, team.map((q) => q.id));
        if (!goal) continue;
        r = { ...r, brace: r.brace.filter((q) => !team.includes(q)), push: { t: 0, bx: r.box.x, bz: r.box.z, nbx: goal.x, nbz: goal.z, dx: b.dx, dz: b.dz, who: team.map((q) => ({ id: q.id, lat: q.lat })) } };
        fx.push({ type: 'boxPushed' });
        break;
      }
    }
    if (r.climb) {
      const c = r.climb;
      const t = c.t + dt / CH2.climbSec;
      // 상자 → 울타리 → 착지 경로(climbPose): 몸 자세는 화면(littleElf 'Climb'·'ClimbOut')이 같은 박자로 만든다
      const cp = climbPose({ ...c, t });
      s = { ...s, players: s.players.map((q) => (q.id === c.id ? { ...q, x: cp.x, z: cp.z, facing: c.out ? 0 : Math.PI, moving: false } : q)) };
      r = { ...r, climb: t >= 1 ? null : { ...c, t } };
    }
    if (r.push) {
      const ps = r.push;
      const t = ps.t + dt / PUSH_SEC;
      const pp = pushPose({ ...ps, t });
      // 미는 사이 다른 요정이 앞을 막으면 거기서 멈춘다
      const ids = ps.who.map((w) => w.id);
      const blocked = s.players.some((q) => q.connected && !ids.includes(q.id) && overlaps(q, ELF_R, boxCollider(pp.box)));
      const now = blocked ? pushPose({ ...ps, nbx: r.box.x, nbz: r.box.z, bx: r.box.x, bz: r.box.z, t: 1 }) : pp;
      s = { ...s, players: s.players.map((q) => { const e = now.elves.find((w) => w.id === q.id); return e ? { ...q, x: e.x, z: e.z, facing: Math.atan2(ps.dx, ps.dz), moving: false } : q; }) };
      r = { ...r, box: now.box, push: t >= 1 || blocked ? null : { ...ps, t } };
    }
    // 손을 댄 채 기다리는 요정: 친구가 나가면(연결 끊김) 손을 뗀다
    if (r.brace.length) {
      const live = r.brace.filter((b) => s.players.some((q) => q.id === b.id && q.connected));
      if (live.length !== r.brace.length) r = { ...r, brace: live };
    }
    if (r.key.at === 'flying') {
      const k = r.key;
      const t = k.t + dt / CH2.keyThrow.sec;
      // 받을 친구 쪽으로 따라간다(조금 움직여도 손에 들어온다)
      const c = k.catcher ? s.players.find((q) => q.id === k.catcher && q.connected) : undefined;
      const tx = c ? c.x : k.tx, tz = c ? c.z : k.tz;
      if (t < 1) r = { ...r, key: { ...k, t, tx, tz } };
      else if (c && c.holding === null && !r.climb && Math.hypot(c.x - tx, c.z - tz) <= CH2.keyThrow.catchR) {
        r = { ...r, key: { at: 'held', id: c.id } };
        fx.push({ type: 'keyCaught', playerId: c.id });
      } else {
        const g = freeGround(s, { x: k.fx, z: k.fz }, Math.atan2(tx - k.fx, tz - k.fz), Math.hypot(tx - k.fx, tz - k.fz));
        r = { ...r, key: { at: 'ground', x: g.x, z: g.z } };
        fx.push({ type: 'keyLanded' });
      }
    }
    if (r.unlock) {
      const u = r.unlock;
      const t = u.t + dt / CH2.unlockSec;
      if (!r.gateOpen && t >= CH2.unlockOpen) {
        r = { ...r, gateOpen: true };
        fx.push({ type: 'gateOpened' });
      }
      r = { ...r, unlock: t >= 1 ? null : { ...u, t } };
    }
    if (r !== s.route) s = { ...s, route: r };
  }

  // 2) 두 손잡이가 다 잡히면 든다(작업대에 놓인 뒤에는 들지 않는다)
  if (s.handles[0] && s.handles[1] && !s.crate.lifted && !s.delivered) {
    const tired = s.players.some((p) => p.holding !== null && p.stamina <= 0);
    if (!tired) {
      s = { ...s, crate: { ...s.crate, lifted: true } };
      fx.push({ type: 'lift' });
    }
  }

  // 3) 운반
  const before = s.crate;
  s = moveCrate(s, inputs, dt);
  s = snapCarriers(s, before);

  // 4) 맨몸 요정 이동(상자·운반자·작업대·닫힌 문에 막힌다)
  const world = worldColliders(s);
  const carriers = s.players.filter((p) => p.holding !== null);
  const L = layoutOf(s);
  const freeBlockers: Collider[] = [...world, ...(L.benchCollider ? [L.benchCollider] : []), crateObb(s.crate), ...carriers.map((c) => ({ kind: 'circle', x: c.x, z: c.z, r: ELF_R }) as Collider)];
  const busy = new Set([s.route?.climb?.id, s.route?.unlock?.id, ...(s.route?.push?.who.map((w) => w.id) ?? [])]);
  const braced = new Set(s.route?.brace.map((b) => b.id) ?? []);
  const moved: CarryPlayer[] = [];
  for (const p of s.players) {
    if (p.holding !== null || !p.connected || busy.has(p.id)) {
      moved.push(p);
      continue;
    }
    const g = screenToGround(inputs[p.id]?.move ?? { x: 0, y: 0 }, Math.PI / 4);
    const sp = Math.hypot(g.x, g.z);
    if (sp === 0) {
      moved.push(p.moving ? { ...p, moving: false } : p);
      continue;
    }
    // 상자에 손을 대고 있다가 걸으면 손을 뗀다
    if (braced.has(p.id) && s.route) s = { ...s, route: { ...s.route, brace: s.route.brace.filter((b) => b.id !== p.id) } };
    const delta = { x: g.x * FREE_SPEED * dt, z: g.z * FREE_SPEED * dt };
    const blockers = s.route ? [...freeBlockers, boxCollider(s.route.box)] : freeBlockers;
    const next = moveCircle(p, delta, ELF_R, blockers, L.bounds);
    moved.push({ ...p, x: next.x, z: next.z, facing: Math.atan2(g.x, g.z), moving: true });
  }
  s = { ...s, players: moved };

  // 5) 체력: 무게를 든 사람만 준다. 0이면 그 자리에 내려놓는다
  s = {
    ...s,
    players: s.players.map((p) => {
      const bearing = p.holding !== null && s.crate.lifted;
      const stamina = bearing ? Math.max(0, p.stamina - STAMINA_DRAIN * dt) : Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
      return stamina === p.stamina ? p : { ...p, stamina };
    }),
  };
  for (const p of s.players) {
    if (p.holding !== null && s.crate.lifted && p.stamina <= 0) {
      fx.push({ type: 'exhausted', playerId: p.id });
      s = releaseHolder(s, p, fx);
    }
  }

  // 6) 덧문
  s = updateDoor(s, inputs, dt, fx);

  // 7) 공간 확정(한 번만)
  s = maybeCommit(s, fx);
  return { state: s, events: fx };
}

function updateDoor(s: SewingState, inputs: Record<string, SewingInput>, dt: number, fx: SewingEvent[]): SewingState {
  const door = layoutOf(s).door;
  if (!door || s.route) return s;
  const held = s.players.some((p) => p.connected && p.holding === null && inputs[p.id]?.actionHeld && dist(p, door) <= DOOR_RANGE);
  const openTimer = Math.max(0, s.door.openTimer - dt);
  // 문틀(문이 닫히며 지나갈 자리)에 누가 있거나 상자가 걸쳐 있으면 닫지 않는다
  const frame: Collider = { kind: 'box', x: door.x, z: door.z, hx: door.halfGap + 0.2, hz: 0.7 };
  const occupied =
    s.players.some((p) => p.connected && overlaps(p, ELF_R, frame)) || obbOverlaps(crateObb(s.crate), frame);
  const open = s.door.latched || held || openTimer > 0 || (s.door.open && occupied);
  if (open !== s.door.open) fx.push({ type: open ? 'doorOpened' : 'doorClosed' });
  return { ...s, door: { ...s.door, openTimer, held, open } };
}

/** 연결 중인 팀원 전원과 재봉틀이 통로 끝을 넘었는가 */
export function allPassed(s: SewingState): boolean {
  const spaces = layoutOf(s).spaces;
  if (!spaces) return false;
  const z = spaces.boundaryZ;
  const people = s.players.filter((p) => p.connected);
  if (people.length === 0) return false;
  if (people.some((p) => p.z >= z)) return false;
  return obbCorners(crateObb(s.crate)).every((c) => c.z < z);
}

function maybeCommit(s: SewingState, fx: SewingEvent[]): SewingState {
  if (s.space !== 'yard' || !allPassed(s)) return s;
  const transition = s.transition + 1;
  fx.push({ type: 'spaceCommitted', space: 'workshop', transition });
  return { ...s, space: 'workshop', transition };
}

/** 연결이 끊긴 요정: 손잡이를 놓고(상자는 그 자리에) 공간 판정에서 뺀다 */
export function playerLeft(s: SewingState, playerId: string): { state: SewingState; events: SewingEvent[] } {
  const fx: SewingEvent[] = [];
  const p = s.players.find((q) => q.id === playerId);
  if (!p) return { state: s, events: fx };
  let next = releaseHolder(s, p, fx);
  next = { ...next, players: next.players.map((q) => (q.id === playerId ? { ...q, connected: false, holding: null } : q)) };
  next = maybeCommit(next, fx);
  return { state: next, events: fx };
}

/** 체력 25% 이하로 무게를 든 운반자(교대 표시 대상) */
export function needsSwap(s: SewingState, p: CarryPlayer): boolean {
  return p.holding !== null && s.crate.lifted && p.stamina <= STAMINA_WARN;
}

/** 작업실이 확정된 뒤 다시 들어온 요정이 설 안전 위치(대기 구역 안) */
const WORKSHOP_SAFE = [
  { x: -0.8, z: -3.2 },
  { x: 0.8, z: -3.2 },
  { x: -0.8, z: -4.6 },
  { x: 0.8, z: -4.6 },
];

/**
 * 연결이 끊겼던 요정이 다시 들어왔다. 방장의 현재 공간·소유권을 그대로 두고 그 요정만 되살린다.
 * 팀이 이미 작업실로 넘어갔는데 그 요정이 뒤쪽에 남아 있었다면 작업실 안전 위치로 옮긴다.
 */
export function playerRejoined(s: SewingState, playerId: string): SewingState {
  const i = s.players.findIndex((q) => q.id === playerId);
  if (i < 0) return s;
  const p = s.players[i]!;
  if (p.connected) return s;
  let pos = { x: p.x, z: p.z };
  const spaces = layoutOf(s).spaces;
  if (spaces && s.space === 'workshop' && p.z >= spaces.boundaryZ) pos = WORKSHOP_SAFE[i % WORKSHOP_SAFE.length]!;
  return { ...s, players: s.players.map((q) => (q.id === playerId ? { ...q, ...pos, connected: true, holding: null, moving: false } : q)) };
}
