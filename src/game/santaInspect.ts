// 떨어진 썰매를 살펴보는 산타(0장 플레이 동안, 프롤로그 끝): 두 자리를 천천히 오가며 자세를 바꾼다(14초 한 바퀴).
//   ① 썰매 앞쪽 옆(받치던 자리)에서 허리 굽혀 썰매 날을 들여다본다
//   ② 썰매 가운데 쪽으로 몇 걸음 → 턱을 괴고 고개를 갸웃
//   ③ 돌아와서 왼손은 허리에, 오른손으로 썰매 날을 가리킨다
// 판정과 무관(산타 충돌체는 받치던 자리 그대로).
import type { ElfView } from '../scene/elf';
import { CH0 } from '../data/chapter0';
import { SLEIGH } from '../data/plaza';

const A = { x: CH0.santaHold.x, z: CH0.santaHold.z };
const B = { x: SLEIGH.x + 1.0, z: SLEIGH.z + 2.05 };
/** 썰매 쪽(북쪽)을 본다 */
const FACE_SLEIGH = Math.PI * 0.97;
const CYCLE = 14;
const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

let acted = new WeakSet<ElfView>();

/** t초의 산타 자리·방향·자세를 놓는다 */
export function animateSantaInspect(santa: ElfView, t: number): void {
  if (!acted.has(santa)) {
    acted.add(santa);
    santa.act?.('Inspect');
  }
  const u = t % CYCLE;
  let x = A.x, z = A.z, yaw = FACE_SLEIGH, walking = false, phase = 0;
  const walkTo = (from: typeof A, to: typeof A, k: number) => {
    const e = smooth(k);
    x = from.x + (to.x - from.x) * e;
    z = from.z + (to.z - from.z) * e;
    yaw = Math.atan2(to.x - from.x, to.z - from.z);
    walking = k > 0.02 && k < 0.98;
  };
  if (u < 4) phase = 0;
  else if (u < 5.8) walkTo(A, B, (u - 4) / 1.8);
  else if (u < 9.2) {
    x = B.x;
    z = B.z;
    phase = 1;
  } else if (u < 11) walkTo(B, A, (u - 9.2) / 1.8);
  else phase = 2;
  if (!walking) {
    // 걸음을 멈추면 썰매 쪽으로 천천히 돌아선다
    const since = u < 4 ? 1 : u < 9.2 ? u - 5.8 : u - 11;
    const from = u >= 5.8 && u < 9.2 ? Math.atan2(B.x - A.x, B.z - A.z) : u >= 11 ? Math.atan2(A.x - B.x, A.z - B.z) : FACE_SLEIGH;
    let d = FACE_SLEIGH - from;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw = from + d * smooth(since / 0.6);
  }
  santa.root.position.set(x, 0, z);
  santa.root.rotation.set(0, yaw, 0);
  santa.animate(t, walking, { carry: 'none', act: phase, tired: false });
}

/** 다른 장면(프롤로그)이 산타 동작을 바꾼 뒤 다시 살펴보기를 시작하게 한다 */
export function resetSantaInspect(): void {
  acted = new WeakSet<ElfView>();
}
