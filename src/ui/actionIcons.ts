// 행동 그림(직접 제작 SVG). 글 대신 그림으로 "지금 누르면 무슨 일이 일어나는지" 보여 준다.
import type { Action } from '../core/carry';

export type ActionIcon = 'pick' | 'drop' | 'tooHeavy' | 'blocked' | 'swap' | 'latch' | 'door' | 'map' | 'mapClose' | 'signal' | 'throw' | 'plug' | 'crank' | 'switch' | 'peek' | 'bag' | 'give' | 'snowball' | 'climb' | 'push' | 'shovel' | 'dig' | 'key' | 'unlock' | 'shake' | 'bell' | 'none';

const HAND =
  '<path d="M20 44c-5-5-9-11-9-15 0-2 2-3 4-2l5 5V13a3 3 0 0 1 6 0v12V9a3 3 0 0 1 6 0v16V11a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v18c0 7-4 12-10 13h-6c-4 0-6-1-8-3z" fill="#fff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/>';

const SVG: Record<ActionIcon, string> = {
  // 손 + 위쪽 화살표: 들기
  pick: `<svg viewBox="0 0 64 64" aria-hidden="true">${HAND}<path d="M52 30V8m-7 7 7-7 7 7" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 상자 + 아래쪽 화살표 + 바닥선: 내려놓기
  drop: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="26" width="24" height="20" rx="2" fill="#e05252" stroke="#1b2433" stroke-width="2.5"/><path d="M28 26v20M16 34h24" stroke="#ffd84a" stroke-width="3"/><path d="M50 8v30m-7-7 7 7 7-7" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 54h48" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`,
  // 두 손 + 상자: 혼자 못 든다(친구와 함께)
  tooHeavy: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="14" y="30" width="36" height="18" rx="2" fill="#8a6a4a" stroke="#1b2433" stroke-width="2.5"/><circle cx="10" cy="30" r="7" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><circle cx="54" cy="30" r="7" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M24 20h16" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/><path d="M20 14l-4 6 4 6M44 14l4 6-4 6" fill="none" stroke="#ffd84a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 상자 + 막힘 표시: 여기에는 놓을 수 없다
  blocked: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="16" y="22" width="24" height="20" rx="2" fill="#e05252" stroke="#1b2433" stroke-width="2.5"/><circle cx="44" cy="40" r="13" fill="#1b2433" stroke="#fff" stroke-width="3"/><path d="M38 34l12 12M50 34 38 46" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`,
  // 두 손이 자리를 바꾸는 표시: 교대
  swap: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="18" cy="32" r="10" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><circle cx="46" cy="32" r="10" fill="#ffd84a" stroke="#1b2433" stroke-width="2.5"/><path d="M14 16c6-8 30-8 36 0m0 0-1-8m1 8-8 1M50 48c-6 8-30 8-36 0m0 0 1 8m-1-8 8-1" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 걸쇠 걸기: 문 + 고리
  latch: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="10" width="26" height="44" rx="2" fill="#8a6a4a" stroke="#1b2433" stroke-width="2.5"/><path d="M36 30h16" stroke="#ffd84a" stroke-width="6" stroke-linecap="round"/><circle cx="52" cy="30" r="6" fill="none" stroke="#ffd84a" stroke-width="4"/></svg>`,
  // 문 밀기: 열리는 문 + 화살표
  door: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 8h22v48H12z" fill="#3b3f4a"/><path d="M12 8l20 6v46l-20-4z" fill="#8a6a4a" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M40 32h16m-6-6 6 6-6 6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 접힌 종이 지도 + 빨간 길: 지도 펴기
  map: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 14l16-5 16 5 16-5v41l-16 5-16-5-16 5z" fill="#fffdf3" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 9v41M40 14v41" stroke="#1b2433" stroke-width="2" opacity="0.5"/><path d="M14 44c6-4 6-12 14-14s10-8 18-12" fill="none" stroke="#e0342f" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 6"/><circle cx="46" cy="18" r="4" fill="#4a9be8" stroke="#1b2433" stroke-width="2"/></svg>`,
  // 지도 접기: 지도 + 아래 화살표
  mapClose: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 10l14-4 14 4 14-4v30l-14 4-14-4-14 4z" fill="#fffdf3" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round" opacity="0.8"/><path d="M32 40v16m-7-7 7 7 7-7" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 손 들기(망보기 신호 "지금 가"): 초록 동그라미 안 손
  signal: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#2f9a4a" stroke="#fff" stroke-width="3"/><g transform="translate(8 6) scale(0.75)">${HAND}</g></svg>`,
  // 눈뭉치 만들기: 손 위 하얀 눈뭉치(1장: 매단 종을 맞혀 유나의 눈길을 끈다)
  snowball: `<svg viewBox="0 0 64 64" aria-hidden="true">${HAND}<circle cx="44" cy="16" r="11" fill="#fbfdff" stroke="#1b2433" stroke-width="2.5"/><path d="M38 13c2-2 5-3 8-2" fill="none" stroke="#9fb6d6" stroke-width="2" stroke-linecap="round"/></svg>`,
  // 던지기: 공 + 포물선 화살표(손 든 친구에게)
  throw: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 46C20 14 44 10 54 30" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 7"/><path d="M47 28l7 3 2-8" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="46" r="10" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M14 36v20M5 43h18" stroke="#d23a3a" stroke-width="3"/></svg>`,
  // 전선 끼우기: 꽂는 머리 + 아래 화살표 + 구멍
  plug: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="22" y="8" width="20" height="22" rx="4" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M28 30v8M36 30v8" stroke="#1b2433" stroke-width="3"/><path d="M50 14v18m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="44" width="28" height="12" rx="3" fill="#3b3f4a"/><path d="M28 46v6M36 46v6" stroke="#fff" stroke-width="3"/></svg>`,
  // 발전기 돌리기(길게 누르기): 손잡이 + 도는 화살표
  crank: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10a22 22 0 1 1-20 13" fill="none" stroke="#ffd84a" stroke-width="5" stroke-linecap="round"/><path d="M6 16l6 8 8-6" fill="none" stroke="#ffd84a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="6" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><path d="M32 32l12-10" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="45" cy="21" r="5" fill="#d23a3a" stroke="#1b2433" stroke-width="2"/></svg>`,
  // 스위치 누르기: 둥근 빨간 버튼 + 누르는 손가락
  switch: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="30" width="40" height="26" rx="6" fill="#f2efe6" stroke="#1b2433" stroke-width="2.5"/><circle cx="32" cy="43" r="8" fill="#d23a3a" stroke="#1b2433" stroke-width="2.5"/><path d="M32 6v18m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 들여다보기: 눈
  peek: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 32c8-12 17-18 26-18s18 6 26 18c-8 12-17 18-26 18S14 44 6 32z" fill="#fff" stroke="#1b2433" stroke-width="2.5"/><circle cx="32" cy="32" r="9" fill="#2f6fd0" stroke="#1b2433" stroke-width="2.5"/><circle cx="32" cy="32" r="4" fill="#1b2433"/></svg>`,
  // 가방 열기: 가방 + 위로 새는 빛
  bag: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="30" width="40" height="24" rx="5" fill="#8a5a3a" stroke="#1b2433" stroke-width="2.5"/><path d="M14 30l6-8h24l6 8" fill="#7a4a2e" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 6v12M22 10l4 8M42 10l-4 8" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/></svg>`,
  // 건네기: 두 손 위 둥근 유리
  give: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="24" r="14" fill="#dff0ff" stroke="#1b2433" stroke-width="2.5"/><rect x="22" y="36" width="20" height="6" rx="2" fill="#7a4a2e" stroke="#1b2433" stroke-width="2"/><path d="M8 50c8 0 14-6 24-6s16 6 24 6" fill="none" stroke="#ffd84a" stroke-width="5" stroke-linecap="round"/></svg>`,
  // 빈 손: 할 일이 없다
  key: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="20" cy="32" r="11" fill="none" stroke="#ffd84a" stroke-width="6"/><path d="M31 32h26M49 32v9M56 32v7" fill="none" stroke="#ffd84a" stroke-width="6" stroke-linecap="round"/><path d="M8 12l3 6M16 8v6M24 12l-3 6" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`,
  unlock: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 30V20a12 12 0 0 1 23-5" fill="none" stroke="#c9d3de" stroke-width="6" stroke-linecap="round"/><rect x="10" y="30" width="30" height="26" rx="4" fill="#d8a34e" stroke="#1b2433" stroke-width="2.5"/><circle cx="25" cy="41" r="3.5" fill="#1b2433"/><path d="M25 44v6" stroke="#1b2433" stroke-width="3" stroke-linecap="round"/><path d="M44 40h14m-6-6 6 6-6 6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  push: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 56h56" stroke="#fff" stroke-width="4" stroke-linecap="round"/><rect x="26" y="30" width="26" height="26" fill="#a5774d" stroke="#1b2433" stroke-width="2.5"/><path d="M30 38h18M30 48h18" stroke="#7a5534" stroke-width="2.5"/><circle cx="12" cy="24" r="5" fill="#fff"/><path d="M12 30l2 12-6 14M14 42l6 14M12 33l12 3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 20h24m0 0-7-6m7 6-7 6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  climb: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4 56h56" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M26 56V30M34 56V30M22 36h16M22 48h16" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/><rect x="8" y="42" width="14" height="14" fill="#a5774d" stroke="#1b2433" stroke-width="2.5"/><path d="M14 36C16 16 40 8 50 26m0 0 2-9m-2 9-9-2" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  shovel: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M40 8 22 40" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M36 6h12" stroke="#1b2433" stroke-width="5" stroke-linecap="round"/><path d="M14 36l14 8-6 12c-4 4-12 0-14-4z" fill="#9aa7b4" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 30v18m-6-6 6 6 6-6" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  dig: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 56c6-14 20-18 30-10s14 10 22 10z" fill="#fbfdff" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M46 6 30 34" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M22 30l14 8-6 10c-4 3-11 0-12-4z" fill="#9aa7b4" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><circle cx="14" cy="22" r="4" fill="#fbfdff" stroke="#1b2433" stroke-width="2"/><circle cx="8" cy="34" r="3" fill="#fbfdff" stroke="#1b2433" stroke-width="2"/></svg>`,
  // 흔들기: 줄무늬 차양 기둥 + 좌우 떨림 표시(0장 노점)
  shake: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 18h44l-4 10H14z" fill="#d23a3a" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 18l-2 10M32 18v10M42 18l2 10" stroke="#fff" stroke-width="4"/><path d="M32 28v28" stroke="#8a6a4a" stroke-width="5" stroke-linecap="round"/><path d="M16 40l-6 5 6 5M48 40l6 5-6 5" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  // 종 울리기: 금빛 종 + 울림 선(0장 트리)
  bell: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10c-10 0-15 8-15 18v10l-5 7h40l-5-7V28c0-10-5-18-15-18z" fill="#f2c14a" stroke="#1b2433" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="50" r="5" fill="#f2c14a" stroke="#1b2433" stroke-width="2.5"/><path d="M8 20c-3 5-3 11 0 16M56 20c3 5 3 11 0 16" fill="none" stroke="#ffd84a" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  none: `<svg viewBox="0 0 64 64" aria-hidden="true" opacity="0.55">${HAND}</svg>`,
};

export function iconFor(a: Action): ActionIcon {
  return a.kind;
}

/** 2장 운반 행동 → 그림 */
export function sewingIcon(kind: 'grab' | 'handover' | 'release' | 'latch' | 'door' | 'climb' | 'push' | 'search' | 'throwKey' | 'pickKey' | 'unlock' | 'none'): ActionIcon {
  return ({ grab: 'pick', handover: 'swap', release: 'drop', latch: 'latch', door: 'door', climb: 'climb', push: 'push', search: 'key', throwKey: 'throw', pickKey: 'key', unlock: 'unlock', none: 'none' } as const)[kind];
}

export function iconSvg(icon: ActionIcon): string {
  return SVG[icon];
}
