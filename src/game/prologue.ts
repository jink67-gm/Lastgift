// 프롤로그 연출(명세서 §4 0장 첫 문단): 시간표(core/prologue.ts)에 맞춰 사진기·인물·썰매·선물·눈을 움직인다.
// 0장 장면(광장·요정·선물·산타·도토)을 그대로 쓰고, 끝나면 모두 0장 플레이 시작 자리에 놓인다(건너뛰어도 같다).
// 판정(선물 분류·충돌)과 무관하다. 팀 시계는 run의 'cutscene' 동안 멈춰 있다.
import * as THREE from 'three';
import { ease, PROLOGUE, photoLineup, seg, type PhotoSetup } from '../core/prologue';
import { placeOnHands } from '../scene/hold';
import type { DogView } from '../scene/characters';
import { grazeClip, type Herd, type HerdId } from '../scene/reindeer';
import type { ElfView } from '../scene/elf';
import { createPrologueUi, type PrologueUi } from '../ui/prologueUi';
import { animateSantaInspect, resetSantaInspect } from './santaInspect';

const P = PROLOGUE;
const C = P.crash;
const F = P.flight;

export interface Spot {
  x: number;
  z: number;
  facing: number;
}

export interface PrologueCast {
  scene: THREE.Scene;
  elves: ElfView[];
  /** 요정 자리 번호(모자) */
  slots: number[];
  elfScale: number;
  /** 0장 플레이 시작 자리 */
  elfStarts: Spot[];
  santa: ElfView;
  santaHold: Spot;
  doto: ElfView;
  dotoFix: Spot;
  kongi: DogView;
  /** 루돌프 두 마리(썰매를 끌다가 불시착 때 달아난다) · 달아나 숨는 곳(0장 시작 자리) */
  herd?: Herd;
  rudolphLost?: Record<HerdId, { x: number; z: number; facing: number }>;
  sleigh: THREE.Object3D;
  snowPile: THREE.Object3D | null;
  /** 썰매에서 흩어져 떨어질 물건(선물 넷 + 재봉틀 상자)과 떨어질 자리 */
  cargo: { v: THREE.Object3D; to: Spot; heavy?: boolean }[];
  /** 그림 이름표(cargo와 같은 순서, 떨어진 자리 위 높이 y). 연출 끝에 하나씩 나타난다 */
  tags: { obj: THREE.Object3D; y: number }[];
  /** 바닥 표시(점선 원·깔개·썰매 자국): 썰매가 떨어진 뒤에만 보인다 */
  showGround?(on: boolean): void;
  /** 썰매를 받치면 앞이 덜 처박힌다(받친 뒤 기울기) */
  sleighHeldTilt: number;
  reduceMotion: boolean;
  /** 눈보라 세기(0~1): 조명·눈송이 수 */
  storm(k: number): void;
  /** 눈송이를 사진기 둘레로(y: 눈 상자 바닥 높이, 하늘 장면) */
  snowAround(dt: number, x: number, z: number, r: number, y?: number): void;
  /** 사진을 찍은 순간(구도 저장) */
  onPhoto(p: PhotoSetup): void;
}

export interface Prologue {
  readonly camera: THREE.PerspectiveCamera;
  /** 연출 시각(초) */
  readonly t: number;
  /** 0장 플레이로 넘어가도 된다 */
  readonly done: boolean;
  readonly photo: PhotoSetup;
  update(dt: number, aspect: number): void;
  /** 화면을 그린 직후 부른다(셔터 순간의 화면을 사진 카드에 담는다) */
  afterRender(canvas: HTMLCanvasElement): void;
  skip(): void;
  /** 시험·화면 확인: 이 시각에서 멈춘다(null = 계속) */
  holdAt(t: number | null): void;
  /** 플레이 화면이 다 밝아졌다(이제 화면 장치를 치워도 된다) */
  readonly closed: boolean;
  /** 화면 장치를 치운다 */
  dispose(): void;
}

/** 둥근 빛 점 그림(별빛·눈 튀김) */
function glowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, inner);
  r.addColorStop(0.35, outer);
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 밤하늘 둥근 지붕(위는 짙은 남색, 지평선은 옅은 청회색) + 별 */
function skyDome(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(190, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const top = new THREE.Color('#0b1430');
  const horizon = new THREE.Color('#5d6f96');
  const col: number[] = [];
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 190;
    const c = horizon.clone().lerp(top, Math.min(1, Math.max(0, y * 1.6)));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -10;
  g.add(dome);
  const starPos: number[] = [];
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2;
    const e = 0.25 + rnd() * 1.1;
    starPos.push(Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180, Math.sin(a) * Math.cos(e) * 180);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff7d6', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false }));
  stars.name = 'stars';
  stars.renderOrder = -9;
  g.add(stars);
  g.name = 'prologueSky';
  return g;
}

export function createPrologue(cast: PrologueCast): Prologue {
  const scene = cast.scene;
  const photo = photoLineup(cast.slots);
  const ui: PrologueUi = createPrologueUi(document);
  const camera = new THREE.PerspectiveCamera(photo.camera.fov, 16 / 9, 0.1, 500);
  const sky = skyDome();
  scene.add(sky);

  // 썰매·눈더미 처음(처박힌) 모습
  const sleigh = cast.sleigh;
  const sleighBase = { pos: sleigh.position.clone(), rot: sleigh.rotation.clone() };
  sleigh.rotation.order = 'YZX'; // 굴림(x) → 끄덕임(z) → 방향(y)
  const pileScale = cast.snowPile ? cast.snowPile.scale.clone() : null;
  // 썰매 모형 크기(썰매 단위): 앞코 x, 바닥 y. 루돌프는 앞코 앞에 두 마리 나란히
  const sleighBox = (() => {
    const p0 = sleigh.position.clone(), r0 = sleigh.rotation.clone();
    sleigh.position.set(0, 0, 0);
    sleigh.rotation.set(0, 0, 0);
    sleigh.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(sleigh);
    sleigh.position.copy(p0);
    sleigh.rotation.copy(r0);
    sleigh.updateMatrixWorld(true);
    const k = sleigh.scale.x || 1;
    return { front: b.max.x / k, bottom: b.min.y / k, k };
  })();
  const HERD: HerdId[] = ['a', 'b'];
  /** 썰매 단위 자리: 루돌프 몸 가운데(앞코 앞 1.9 m, 좌우 0.95 m) · 마법 빛 줄기가 이어지는 앞코 양쪽 */
  const RD_LOCAL = {
    a: new THREE.Vector3(sleighBox.front + 1.9 / sleighBox.k, sleighBox.bottom + 0.15 / sleighBox.k, 0.95 / sleighBox.k),
    b: new THREE.Vector3(sleighBox.front + 1.9 / sleighBox.k, sleighBox.bottom + 0.15 / sleighBox.k, -0.95 / sleighBox.k),
  };
  const NOSE_LOCAL = { a: new THREE.Vector3(sleighBox.front - 0.05, 0.5, 0.42), b: new THREE.Vector3(sleighBox.front - 0.05, 0.5, -0.42) };
  /** 루돌프를 썰매 앞에 매어 함께 날게(썰매 기울기를 따른다) */
  const pullSleigh = (dt: number) => {
    const h = cast.herd;
    if (!h) return;
    for (const id of HERD) {
      const v = h.views[id];
      v.root.visible = true;
      v.root.position.copy(RD_LOCAL[id]).applyMatrix4(sleigh.matrixWorld);
      v.root.quaternion.copy(sleighQ).multiply(qFace);
      v.play('Gallop', { speed: 1.1 });
    }
    h.magic({ a: NOSE_LOCAL.a.clone().applyMatrix4(sleigh.matrixWorld), b: NOSE_LOCAL.b.clone().applyMatrix4(sleigh.matrixWorld) });
    h.update(dt);
  };
  const hideHerd = () => {
    if (!cast.herd) return;
    for (const id of HERD) {
      cast.herd.views[id].root.visible = false;
      cast.herd.tie(id, false);
    }
    cast.herd.magic();
  };
  /** 불시착 뒤 달아나는 길(빛 줄기가 끊어진 자리 → 광장 둘레 숨는 곳) */
  let flee: Record<HerdId, THREE.CatmullRomCurve3> | null = null;
  const fleeFrom = () => {
    const lost = cast.rudolphLost;
    if (!cast.herd || !lost) return null;
    const st = (id: HerdId) => cast.herd!.views[id].root.position.clone().setY(0);
    return {
      // 사진기(광장 남쪽) 앞, 트리 앞을 지나 화면을 가로지른다
      a: new THREE.CatmullRomCurve3([st('a'), new THREE.Vector3(9.5, 0, 1.5), new THREE.Vector3(3.5, 0, 6.2), new THREE.Vector3(-4.0, 0, 6.8), new THREE.Vector3(-9.5, 0, 1.0), new THREE.Vector3(lost.a.x, 0, lost.a.z)]),
      b: new THREE.CatmullRomCurve3([st('b'), new THREE.Vector3(10.5, 0, 0.2), new THREE.Vector3(4.5, 0, 4.4), new THREE.Vector3(-2.5, 0, 4.6), new THREE.Vector3(-6.5, 0, -3.5), new THREE.Vector3(lost.b.x, 0, lost.b.z)]),
    };
  };
  /** 숨는 곳에 세운다(풀 뜯기·두리번) */
  const herdAtLost = (dt: number) => {
    const h = cast.herd, lost = cast.rudolphLost;
    if (!h || !lost) return;
    for (const id of HERD) {
      h.views[id].root.visible = true;
      h.place(id, lost[id].x, lost[id].z, lost[id].facing);
      h.views[id].root.quaternion.setFromEuler(new THREE.Euler(0, lost[id].facing, 0));
      h.views[id].play(grazeClip(t, id));
      h.tie(id, false);
    }
    h.magic();
    h.update(dt);
  };

  // 별빛: 머리 + 꼬리(지나온 자리 24개)
  const glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,226,140,0.85)');
  const streak = new THREE.Group();
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  head.scale.setScalar(10);
  streak.add(head);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35, color: '#ffd98a' }));
  halo.scale.setScalar(26);
  streak.add(halo);
  const TRAIL = 40;
  const trail: THREE.Sprite[] = [];
  for (let i = 0; i < TRAIL; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(7.5 * (1 - i / (TRAIL * 1.15)));
    streak.add(s);
    trail.push(s);
  }
  /** 별빛 자리(구간 비율 k): 하늘 멀리서 썰매 길 처음까지, 살짝 휘며 */
  const streakAt = (k: number, out: THREE.Vector3) => {
    out.lerpVectors(STREAK_FROM, STREAK_TO, ease(Math.min(1, Math.max(0, k))));
    out.y += Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * 8;
    return out;
  };
  streak.visible = false;
  scene.add(streak);

  // 눈 튀김(부딪힐 때·도토가 눈을 털 때)
  const N = 180;
  const puffPos = new Float32Array(N * 3);
  const puffVel = new Float32Array(N * 3);
  const puffLife = new Float32Array(N);
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  const puffs = new THREE.Points(
    puffGeo,
    new THREE.PointsMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(240,246,255,0.9)'), size: 0.5, transparent: true, depthWrite: false, color: '#ffffff' }),
  );
  puffs.frustumCulled = false;
  scene.add(puffs);
  let puffNext = 0;
  const burst = (x: number, y: number, z: number, n: number, speed: number, spread = 1) => {
    for (let k = 0; k < n; k++) {
      const i = puffNext++ % N;
      const a = Math.random() * Math.PI * 2;
      const up = 0.4 + Math.random() * 0.9;
      puffPos.set([x + (Math.random() - 0.5) * spread, y, z + (Math.random() - 0.5) * spread], i * 3);
      puffVel.set([Math.cos(a) * speed * (0.4 + Math.random()), up * speed * 1.2, Math.sin(a) * speed * (0.4 + Math.random())], i * 3);
      puffLife[i] = 0.7 + Math.random() * 0.6;
    }
  };
  for (let i = 0; i < N; i++) puffPos[i * 3 + 1] = -100;

  // 땅 장면은 사진기 하나를 고정해 둔다: 광장 남쪽 낮은 데서 서북쪽 하늘을 본다.
  // 별빛이 하늘을 긋고 → 썰매가 화면 왼쪽에서 들어와 낮게 가로질러 → 화면 오른쪽 밖(트리 북동 눈더미)으로 사라진다 → 쿵(흔들림) → 까맣게
  const end = sleighBase.pos.clone();
  const FIXED = { p: new THREE.Vector3(-2, 1.6, 12), q: new THREE.Vector3(-12, 6.2, -4), fov: 52 };
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-52, 24, -2),
    new THREE.Vector3(-30, 14, -4),
    new THREE.Vector3(-12, 6.5, -4.5),
    new THREE.Vector3(-1, 2.2, -5.6),
    end.clone(),
  ]);
  // 별빛: 화면 위쪽 하늘에서 왼쪽 아래(썰매 길 처음)로
  const STREAK_FROM = new THREE.Vector3(-26, 52, -84);
  const STREAK_TO = path.getPointAt(0);

  const tmpV = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  let t = 0;
  let done = false;
  let photoSaved = false;
  let shake = 0;
  let impacted = false;
  let laidDown = false;
  let last = { santa: '', doto: '' };
  let afterDim = 1;

  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  const setCam = (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => {
    camPos.set(px, py, pz);
    camTgt.set(tx, ty, tz);
  };

  const savePhoto = () => {
    if (photoSaved) return;
    photoSaved = true;
    cast.onPhoto(photo);
  };

  const place = (v: ElfView | DogView, x: number, y: number, z: number, facing: number) => {
    v.root.position.set(x, y, z);
    v.root.rotation.set(0, facing, 0);
  };
  const santaAct = (clip: string | null, o?: { once?: boolean }) => {
    const key = `${clip}${o?.once ? '!' : ''}`;
    if (last.santa === key) return;
    last.santa = key;
    cast.santa.act?.(clip, o);
  };
  const dotoAct = (clip: string | null, o?: { once?: boolean }) => {
    const key = `${clip}${o?.once ? '!' : ''}`;
    if (last.doto === key) return;
    last.doto = key;
    cast.doto.act?.(clip, o);
  };

  // ── ① 썰매 비행 ──────────────────────────────
  // 하늘 길: 광장 동쪽 높은 데서 남쪽 하늘을 지나 서쪽으로 돌다가, 눈보라에 흔들려 북서쪽으로 기울며 떨어진다(하얗게 → 땅).
  // 마을 위 25~35 m: 내려다보면 불 켜진 광장·트리·집들이 보인다
  const flightPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(56, 31, -4),
    new THREE.Vector3(36, 29, 17),
    new THREE.Vector3(12, 28, 28),
    new THREE.Vector3(-12, 28, 27),
    new THREE.Vector3(-31, 30, 13),
    new THREE.Vector3(-41, 33, -6),
    new THREE.Vector3(-38, 30, -26),
    new THREE.Vector3(-26, 19, -40),
  ]);
  /** 썰매 안 자리(썰매 모형 단위, 앞 = +x, 남쪽 옆 = +z): 산타 좌석 면, 요정 발판, 도토 맨 앞 */
  // 요정·도토는 바닥에 실은 선물 상자 위에 올라서서(바닥 + 0.14) 옆판 너머로 마을을 본다
  const SEAT = { santa: new THREE.Vector3(-0.66, 0.72, 0), elves: 0.5, floor: 0.66, doto: new THREE.Vector3(0.86, 0.66, 0) };
  const qFace = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // 인물 앞(+z) → 썰매 앞(+x)
  const qTmp = new THREE.Quaternion();
  const sleighQ = new THREE.Quaternion();
  const cf = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  /** 썰매에 태운다: 썰매 모형 단위 자리 → 월드, 썰매 방향 + 인물 방향(yaw, 썰매 앞 기준) */
  const ride = (v: ElfView, local: THREE.Vector3, yaw = 0) => {
    v.root.position.copy(local).applyMatrix4(sleigh.matrixWorld);
    v.root.quaternion.copy(sleighQ).multiply(qFace).multiply(qTmp.setFromAxisAngle(tmpA.set(0, 1, 0), yaw));
  };
  // 남쪽 날에서 튀어 나가는 나사(금색 작은 공)
  const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: '#e0b64e', metalness: 0.7, roughness: 0.3 }));
  bolt.visible = false;
  scene.add(bolt);
  const boltVel = new THREE.Vector3();
  let boltOut = false;
  let runnerSouth: THREE.Object3D | null = null;
  sleigh.traverse((o) => {
    if (o.name === 'runnerSouth') runnerSouth = o;
  });
  const runnerRot = runnerSouth ? (runnerSouth as THREE.Object3D).rotation.clone() : null;
  let flightDone = false;

  /** 썰매 비행 장면(t < F.end) */
  function flight(dt: number): void {
    savePhoto();
    cast.kongi.root.visible = false;
    cast.showGround?.(false);
    // 바람: 처음엔 잔잔(눈발 조금) → 눈보라
    const gustK = ease(seg(t, [F.gust[0] - 0.6, F.gust[0] + 0.8]));
    cast.storm(0.72 + 0.28 * gustK); // 밤(눈보라 조명이 어둡다) + 바람
    const stars = sky.getObjectByName('stars') as THREE.Points | undefined;
    if (stars) (stars.material as THREE.PointsMaterial).opacity = 0.85 - 0.5 * gustK;

    // 썰매: 하늘 길을 따라(앞 = 진행 방향), 돌 때 안쪽으로 기울고, 눈보라에 흔들리고, 떨어질 때 머리를 숙이며 구른다
    const u = Math.min(0.999, Math.max(0, t / F.end)); // 시작 직후 t가 잠깐 음수(어둡게 시작)
    const p = flightPath.getPointAt(u, tmpB);
    const tan = flightPath.getTangentAt(u, tmpV);
    const h = Math.hypot(tan.x, tan.z);
    const yaw = Math.atan2(-tan.z, tan.x);
    const ahead = flightPath.getTangentAt(Math.min(0.999, u + 0.04), tmpA);
    const turnRate = Math.atan2(ahead.x * tan.z - ahead.z * tan.x, ahead.x * tan.x + ahead.z * tan.z);
    const shakeK = gustK * (1 - ease(seg(t, F.dive)) * 0.3);
    const dive = ease(seg(t, F.dive));
    const roll = -turnRate * 3 + Math.sin(t * 11) * 0.12 * shakeK + Math.sin(t * 4.3) * 0.08 * shakeK + dive * Math.sin(t * 5) * 0.45;
    const nose = Math.atan2(tan.y, h) * 0.8 + Math.sin(t * 7.7) * 0.06 * shakeK - dive * 0.35;
    sleigh.visible = true;
    sleigh.position.copy(p).add(tmpA.set(0, Math.sin(t * 1.6) * 0.3, 0));
    sleigh.rotation.set(roll, yaw, nose, 'YZX');
    sleigh.updateMatrixWorld(true);
    sleigh.getWorldQuaternion(sleighQ);
    if (cast.snowPile) cast.snowPile.visible = false;
    pullSleigh(dt);

    // 산타: 좌석에 앉아 앞을 본다(눈보라에 고개를 움츠린다)
    cast.santa.root.visible = true;
    santaAct('Sit');
    ride(cast.santa, SEAT.santa);
    cast.santa.look?.(0.15 * gustK);
    cast.santa.animate(t, false);

    // 요정들: 발판에 나란히 서서 선물을 안고 마을을 내려다본다 → 눈보라에 깜짝(움찔) → 떨어질 때 매달린다
    const n = cast.elves.length;
    cast.elves.forEach((e, i) => {
      const z = n > 1 ? -0.42 + (0.84 * i) / (n - 1) : 0;
      e.root.visible = true;
      e.root.scale.setScalar(cast.elfScale);
      // 모두 마을 쪽(썰매 안쪽 옆, +z)으로 조금 돌아 내려다본다
      ride(e, tmpV.set(SEAT.elves, SEAT.floor, z), -0.35 - 0.3 * (z + 0.42));
      e.look?.(t < F.gust[0] ? 0.55 : 0.1);
      if (t >= F.gust[0] && e.root.userData.startled !== true) {
        e.root.userData.startled = true;
        e.act?.('HitRecieve', { once: true });
      }
      if (t >= F.dive[0] && e.root.userData.cling !== true) {
        e.root.userData.cling = true;
        e.act?.('HitRecieve');
      }
      // 손에 안은 선물(재봉틀 상자는 짐칸 아래라 안 보인다)
      const g = cast.cargo[i + 1];
      e.animate(t, false, { carry: g ? 'light' : 'none', act: 0, tired: false });
      if (g) {
        g.v.visible = true;
        e.root.updateMatrixWorld(true);
        placeOnHands(g.v, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, { x: e.root.position.x, z: e.root.position.z, yaw: 0 }, cast.elfScale);
      }
    });
    cast.cargo.forEach((g, i) => {
      if (i === 0 || i > n) g.v.visible = false;
    });

    // 도토: 맨 앞에서 고글을 쓰고 길잡이 → 나사가 튀어 나가면 남쪽(뒤쪽 아래) 날을 돌아본다
    const d = cast.doto;
    d.root.visible = true;
    d.root.scale.setScalar(cast.elfScale);
    const lookBack = ease(seg(t, [F.bolt, F.bolt + 0.5]));
    ride(d, SEAT.doto, -2.2 * lookBack);
    d.look?.(0.35 * lookBack);
    if (t >= F.bolt && d.root.userData.alarm !== true) {
      d.root.userData.alarm = true;
      dotoAct('HitRecieve', { once: true });
    }
    d.animate(t, false);

    // 나사: 남쪽 날 가운데에서 튀어 나가 뒤로 떨어진다(반짝), 그 뒤로 그 날이 덜컹거린다
    if (t >= F.bolt) {
      if (!boltOut) {
        boltOut = true;
        bolt.visible = true;
        bolt.position.set(-0.2, 0.06, 0.62).applyMatrix4(sleigh.matrixWorld);
        // 썰매 뒤쪽·바깥(남쪽)·위로 튄다
        boltVel.set(-6, 3, 2.5).applyQuaternion(sleighQ);
        burst(bolt.position.x, bolt.position.y, bolt.position.z, 12, 2.4, 0.3);
      }
      boltVel.y -= 9.8 * dt;
      bolt.position.addScaledVector(boltVel, dt);
      bolt.rotation.x += dt * 20;
      if (runnerSouth && runnerRot) {
        const rs = runnerSouth as THREE.Object3D;
        rs.rotation.set(runnerRot.x + Math.sin(t * 38) * 0.06, runnerRot.y, runnerRot.z + Math.sin(t * 29) * 0.05);
      }
    }

    // 화면: 처음 검은 데서 밝아지고, 끝에 하얀 눈보라 속으로
    ui.dim(1 - ease(seg(t, [0, 0.8])));
    ui.flash(ease(seg(t, [F.white[0], F.end])));

    // 사진기(구간마다 한 컷). 썰매 기준 자리는 방향(yaw)만 따른다(기울기·흔들림은 따라가지 않아 화면이 안정)
    const yf = (lx: number, ly: number, lz: number, out: THREE.Vector3) => {
      const k = 1.8; // 광장 썰매 배율
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      return out.set(sleigh.position.x + (lx * c + lz * sn) * k, sleigh.position.y + ly * k, sleigh.position.z + (-lx * sn + lz * c) * k);
    };
    let fov = 44;
    if (t < F.wide[1]) {
      // 높은 데서: 썰매가 밤하늘을 가로지르고 아래로 불 켜진 마을
      const k = ease(seg(t, F.wide));
      setCam(16, 39, 50, 42 - 20 * k, 28 - 2 * k, 4 + 16 * k);
      fov = 46;
    } else if (t < F.ride[1]) {
      // 썰매 옆(바깥쪽)에서: 썰매 너머 아래로 마을. 조금씩 앞으로 밀며
      const k = ease(seg(t, F.ride));
      // 앞코 너머 루돌프 둘까지 한 화면에
      yf(1.7 - 0.6 * k, 2.1, -4.8, camPos);
      yf(1.2, 0.5, 0.2, camTgt);
      fov = 42;
    } else if (t < F.gust[1]) {
      // 눈보라: 마을 쪽 썰매 날 가까이 낮게(나사가 튀어 나가는 것이 보이게), 흔들린다
      yf(0.5, 0.15, 3.6, camPos);
      yf(-0.3, 0.3, 0.6, camTgt);
      const j = 0.06 * (cast.reduceMotion ? 0 : 1);
      camPos.add(tmpA.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j));
      fov = 46;
    } else {
      // 떨어진다: 뒤 위에서 머리를 숙인 썰매를 따라간다
      yf(-4.4, 2.6, -1.2, camPos);
      yf(3.0, -1.2, 0.2, camTgt);
      fov = 50;
    }
    camera.fov = fov;
  }

  /** 비행이 끝났다: 땅 장면을 위해 인물·썰매를 되돌린다(불시착 장면이 다시 놓는다) */
  function endFlight(): void {
    flightDone = true;
    bolt.visible = false;
    if (runnerSouth && runnerRot) (runnerSouth as THREE.Object3D).rotation.copy(runnerRot);
    if (cast.snowPile) cast.snowPile.visible = true;
    santaAct(null);
    cast.santa.root.visible = false;
    cast.doto.root.visible = false;
    dotoAct(null);
    cast.elves.forEach((e) => {
      e.act?.(null);
      e.look?.(0);
      e.root.visible = false;
      e.root.quaternion.identity();
    });
    for (const g of cast.cargo) g.v.visible = false;
    sleigh.visible = false;
    hideHerd();
  }

  /** 까만 화면 동안: 모두 플레이 시작 자리에(요정들은 눈밭에 쓰러진 채, 산타는 썰매를 받치고, 도토는 썰매 날 앞) */
  function layDown(): void {
    laidDown = true;
    sleigh.visible = true;
    sleigh.position.copy(end);
    sleigh.rotation.set(0, sleighBase.rot.y, cast.sleighHeldTilt, 'YZX');
    if (cast.snowPile && pileScale) cast.snowPile.scale.copy(pileScale);
    cast.cargo.forEach((g) => {
      g.v.visible = true;
      g.v.position.set(g.to.x, 0, g.to.z);
      g.v.rotation.set(0, g.to.facing, 0);
    });
    cast.elves.forEach((e, i) => {
      const s = cast.elfStarts[i]!;
      e.root.visible = true;
      e.root.scale.setScalar(cast.elfScale);
      e.root.quaternion.identity();
      // 사진기(남동쪽) 쪽으로 조금씩 돌아 쓰러져 있다
      place(e, s.x, 0, s.z, 0.35 + (i % 2 ? 0.4 : -0.35));
      e.look?.(0);
      // 쓰러지는 동작을 빨리 끝내 둔다(까만 화면이 밝아질 때는 이미 누워 있다)
      e.act?.('Death', { once: true, speed: 3 });
    });
    cast.santa.root.visible = true;
    cast.santa.root.quaternion.identity();
    place(cast.santa, cast.santaHold.x, 0, cast.santaHold.z, cast.santaHold.facing);
    santaAct(null);
    resetSantaInspect();
    cast.doto.root.visible = true;
    cast.doto.root.scale.setScalar(cast.elfScale);
    cast.doto.root.quaternion.identity();
    place(cast.doto, cast.dotoFix.x, 0, cast.dotoFix.z, cast.dotoFix.facing);
    dotoAct('Interact');
  }

  /** 시각 t의 장면을 놓는다 */
  function pose(dt: number): void {
    if (t < F.end) {
      flight(dt);
      return;
    }
    if (!flightDone) endFlight();
    ui.finder(false, false);
    ui.card(0, 0);
    // 하얀 눈보라가 걷히며 땅의 광장. 부딪힌 뒤 까맣게 → 쓰러진 요정들에게서 밝아진다 → 끝에 어둡게
    if (t < C.impact) ui.flash(1 - ease(seg(t, [F.end, F.white[1]])));
    else ui.flash(0.35 * (1 - ease(seg(t, [C.impact, C.impact + 0.5]))));
    const black = t < C.wake[0] ? ease(seg(t, C.black)) : 1 - ease(seg(t, C.wake));
    ui.dim(Math.max(black, ease(seg(t, P.fadeOut))));

    cast.kongi.root.visible = false;
    const storm = t < C.calm[0] ? 1 : 1 - 0.85 * ease(seg(t, C.calm));
    cast.storm(storm);
    const stars = sky.getObjectByName('stars') as THREE.Points | undefined;
    if (stars) (stars.material as THREE.PointsMaterial).opacity = 0.25 + 0.6 * (1 - storm);
    cast.showGround?.(t >= C.tags[0]);

    // 별빛
    const ks = seg(t, C.streak);
    streak.visible = ks > 0 && t < C.sleigh[0] + 0.6;
    if (streak.visible) {
      const sp = t < C.sleigh[0] ? streakAt(ks, tmpA) : tmpA.copy(sleigh.position).add(tmpV.set(0, 1.2, 0));
      head.position.copy(sp);
      halo.position.copy(sp);
      const dur = C.streak[1] - C.streak[0];
      trail.forEach((s, i) => streakAt(ks - (i + 1) * (0.012 / dur) * 6, s.position));
      const fade = t < C.sleigh[0] ? Math.min(1, ks * 6) : 1 - seg(t, [C.sleigh[0], C.sleigh[0] + 0.6]);
      (head.material as THREE.SpriteMaterial).opacity = fade;
      (halo.material as THREE.SpriteMaterial).opacity = 0.35 * fade;
      trail.forEach((s, i) => ((s.material as THREE.SpriteMaterial).opacity = 0.75 * (1 - i / TRAIL) * fade * (i / TRAIL < ks * 4 ? 1 : 0)));
    }

    if (t < C.black[1]) {
      // 떨어지는 썰매: 산타는 좌석에, 요정들은 발판에서 옆판을 붙잡고, 도토는 맨 앞에서 (멀리서 보이는 실루엣)
      cast.cargo.forEach((g) => (g.v.visible = false));
      const on = t >= C.sleigh[0] && t < C.impact + 0.3;
      sleigh.visible = on;
      cast.santa.root.visible = on;
      cast.doto.root.visible = on;
      cast.elves.forEach((e) => (e.root.visible = on));
      if (on) {
        const u = Math.min(1, 1 - Math.pow(1 - seg(t, C.sleigh), 1.4));
        path.getPointAt(Math.min(0.999, u), sleigh.position);
        const tan = path.getTangentAt(Math.min(0.999, u), tmpV);
        const h = Math.hypot(tan.x, tan.z);
        sleigh.rotation.set(Math.sin(t * 17) * 0.14, Math.atan2(-tan.z, tan.x), Math.atan2(tan.y, h) * 0.8 - 0.15, 'YZX');
        sleigh.updateMatrixWorld(true);
        sleigh.getWorldQuaternion(sleighQ);
        santaAct('Sit');
        ride(cast.santa, SEAT.santa);
        cast.santa.animate(t, false);
        const n = cast.elves.length;
        cast.elves.forEach((e, i) => {
          const z = n > 1 ? -0.42 + (0.84 * i) / (n - 1) : 0;
          e.root.scale.setScalar(cast.elfScale);
          ride(e, tmpB.set(SEAT.elves, SEAT.floor, z), -0.2);
          if (e.root.userData.groundCling !== true) {
            e.root.userData.groundCling = true;
            e.act?.('HitRecieve');
          }
          e.animate(t, false);
        });
        cast.doto.root.scale.setScalar(cast.elfScale);
        ride(cast.doto, SEAT.doto);
        dotoAct('HitRecieve');
        cast.doto.animate(t, false);
      }
      // 루돌프: 썰매를 끌고 낮게 → 부딪히는 순간 빛 줄기가 반짝 흩어지며 끊어져 화면을 가로질러 달아난다
      if (cast.herd) {
        if (on && t < C.impact) pullSleigh(dt);
        else if (t >= C.impact) {
          if (!flee) {
            if (!(cast.herd.views.a.root.visible)) {
              // 건너뛴 시각에서 시작했으면 썰매 끝 자리 앞에서
              sleigh.position.copy(end);
              sleigh.rotation.set(0, sleighBase.rot.y, 0, 'YZX');
              sleigh.updateMatrixWorld(true);
              sleigh.getWorldQuaternion(sleighQ);
              pullSleigh(0);
            }
            flee = fleeFrom();
            for (const id of HERD) {
              // 빛 줄기가 끊어지며 금빛 가루로 흩어진다
              const c = cast.herd.views[id].collarWorld(tmpA);
              burst(c.x, c.y, c.z, 10, 1.6, 0.4);
              cast.herd.tie(id, false);
            }
            cast.herd.magic();
          }
          const k = seg(t, C.rudolphs);
          for (const id of HERD) {
            const v = cast.herd.views[id];
            const u = Math.min(1, (id === 'a' ? k * 1.05 : k * 0.95));
            v.root.visible = k < 1;
            if (!flee) continue;
            const p = flee[id].getPointAt(Math.min(0.999, u));
            const tan = flee[id].getTangentAt(Math.min(0.999, u));
            v.root.position.copy(p);
            v.root.position.y = Math.abs(Math.sin(u * 40)) * 0.15; // 껑충껑충
            v.root.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(tan.x, tan.z), 0));
            v.play('Gallop', { speed: 1.5 });
          }
          cast.herd.update(dt);
        } else hideHerd();
      }
      if (!impacted && t >= C.impact) {
        // 화면 밖(오른쪽)에서 쿵: 사진기가 흔들리고 눈보라가 하얗게 인다
        impacted = true;
        if (!cast.reduceMotion) shake = 1.3;
      }
    } else {
      if (!laidDown) layDown();
      // 하나씩 일어나 두리번거린다 → 시작 방향으로 돈다
      cast.elves.forEach((e, i) => {
        const spot = cast.elfStarts[i]!;
        const rise = C.elfUp[0] + i * 0.7;
        const lie = 0.35 + (i % 2 ? 0.4 : -0.35);
        let yaw = lie;
        if (t >= rise) {
          if (e.root.userData.rose !== true) {
            e.root.userData.rose = true;
            if (!e.act?.('GetUp', { once: true })) e.act?.(null, { fade: 1.1 });
          }
          const u = seg(t, [rise + 0.9, C.elfUp[1] + 0.6]);
          yaw = lie + Math.sin(u * Math.PI * 2) * 0.7 * (1 - u) + (spot.facing - lie) * ease(seg(t, [C.elfUp[1] + 0.4, C.tags[0] + 0.6]));
          e.look?.(0.25 * Math.sin(Math.min(1, (t - rise) / 0.9) * Math.PI));
        }
        e.root.rotation.set(0, yaw, 0);
        e.animate(t, false);
      });
      animateSantaInspect(cast.santa, t);
      cast.doto.animate(t, false);
      herdAtLost(dt);
    }
    // 그림 이름표: 사진기가 광장을 훑을 때 하나씩 톡
    cast.tags.forEach((g, i) => {
      const s0 = C.tags[0] + i * 0.4;
      const k = seg(t, [s0, s0 + 0.35]);
      g.obj.visible = k > 0;
      if (!g.obj.visible) return;
      const base = (g.obj.userData.baseScale as THREE.Vector3 | undefined) ?? g.obj.scale.clone();
      g.obj.userData.baseScale = base;
      const pop = k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.35 * Math.sin(k * Math.PI)) : 1;
      g.obj.scale.copy(base).multiplyScalar(Math.max(0.01, pop));
      const to = cast.cargo[i]!.to;
      g.obj.position.set(to.x, g.y, to.z);
    });

    const shot = shotAt(t);
    setCam(shot.p.x, shot.p.y, shot.p.z, shot.q.x, shot.q.y, shot.q.z);
    camera.fov = shot.fov;
  }

  type Shot = { p: THREE.Vector3; q: THREE.Vector3; fov: number };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const elfMid = () => {
    const m = V(0, 0, 0);
    cast.elfStarts.forEach((s) => m.add(V(s.x, 0, s.z)));
    return m.multiplyScalar(1 / Math.max(1, cast.elfStarts.length));
  };
  function shotAt(t: number): Shot {
    // ① 고정: 빈 광장 → 별빛 → 썰매가 왼쪽에서 들어와 오른쪽 밖으로
    if (t < C.wake[0]) return { p: FIXED.p.clone(), q: FIXED.q.clone(), fov: FIXED.fov };
    const m = elfMid();
    // ② 눈밭에 누운 요정들 곁에 낮게 → 일어나면 한 걸음 물러나 머리끝까지
    const low = (tt: number): Shot => {
      const k = ease(seg(tt, [C.wake[0], C.elfUp[1]]));
      const up = ease(seg(tt, C.elfUp));
      const p = m.clone().add(V(1.6, 0.5, 3.2).lerp(V(1.0, 0.5, 2.3), k)).add(V(0.4, 0.4, 1.6).multiplyScalar(up));
      return { p, q: m.clone().add(V(0, 0.25 + 0.55 * up, 0)), fov: 40 };
    };
    // ③ 물러나며 광장 전체(썰매를 받친 산타·썰매 날 앞 도토·흩어진 선물과 이름표)
    const wide = (tt: number): Shot => {
      const k = ease(seg(tt, [C.tags[0], P.fadeOut[1]]));
      return { p: V(10.5, 5.5, 9.5).lerp(V(12.5, 11, 12.5), k), q: V(3, 1.2, -2.5).lerp(V(2.5, 0.6, -2.2), k), fov: 44 };
    };
    const at = C.tags[0] - 0.6;
    if (t < at) return low(t);
    const a = low(t), b = wide(t);
    const k = ease(seg(t, [at, at + 1.6]));
    return { p: a.p.lerp(b.p, k), q: a.q.lerp(b.q, k), fov: a.fov + (b.fov - a.fov) * k };
  }

  function updatePuffs(dt: number): void {
    for (let i = 0; i < N; i++) {
      if (puffLife[i]! <= 0) continue;
      puffLife[i] = puffLife[i]! - dt;
      const k = i * 3;
      puffVel[k + 1] = puffVel[k + 1]! - 6 * dt;
      puffPos[k] = puffPos[k]! + puffVel[k]! * dt;
      puffPos[k + 1] = Math.max(0.05, puffPos[k + 1]! + puffVel[k + 1]! * dt);
      puffPos[k + 2] = puffPos[k + 2]! + puffVel[k + 2]! * dt;
      if (puffLife[i]! <= 0) puffPos[k + 1] = -100;
    }
    puffGeo.attributes.position!.needsUpdate = true;
  }

  /** 끝 모습(플레이 시작 자리)으로 놓는다 */
  function finish(): void {
    if (!flightDone) endFlight();
    t = P.end;
    savePhoto();
    sleigh.visible = true;
    sleigh.position.copy(end);
    sleigh.rotation.set(0, sleighBase.rot.y, cast.sleighHeldTilt, 'YZX');
    if (cast.snowPile && pileScale) cast.snowPile.scale.copy(pileScale);
    cast.cargo.forEach((g) => {
      g.v.visible = true;
      g.v.position.set(g.to.x, 0, g.to.z);
      g.v.rotation.set(0, g.to.facing, 0);
    });
    cast.elves.forEach((e, i) => {
      const s = cast.elfStarts[i]!;
      e.root.visible = true;
      place(e, s.x, 0, s.z, s.facing);
      e.look?.(0);
      e.act?.(null);
    });
    cast.santa.root.visible = true;
    place(cast.santa, cast.santaHold.x, 0, cast.santaHold.z, cast.santaHold.facing);
    cast.santa.look?.(0);
    santaAct(null);
    resetSantaInspect();
    cast.doto.root.visible = true;
    cast.doto.root.scale.setScalar(cast.elfScale);
    place(cast.doto, cast.dotoFix.x, 0, cast.dotoFix.z, cast.dotoFix.facing);
    dotoAct('Interact');
    cast.tags.forEach((g, i) => {
      g.obj.visible = true;
      const base = g.obj.userData.baseScale as THREE.Vector3 | undefined;
      if (base) g.obj.scale.copy(base);
      g.obj.position.set(cast.cargo[i]!.to.x, g.y, cast.cargo[i]!.to.z);
    });
    cast.kongi.root.visible = false;
    herdAtLost(0);
    cast.showGround?.(true);
    streak.visible = false;
    for (let i = 0; i < N; i++) puffLife[i] = 0;
    puffs.visible = false;
    cast.storm(0);
    ui.finder(false, false);
    ui.flash(0);
    ui.card(0, 0);
    ui.dim(1);
    afterDim = 1;
    done = true;
    document.getElementById('pro-skip')?.remove(); // 끝났으면 건너뛰기 단추도 치운다
  }
  // 건너뛰기 단추·Esc → 바로 끝(플레이 시작 자리로)
  ui.onSkip(() => {
    if (!done) finish();
  });

  /** 시험·화면 확인: 이 시각에서 멈춘다(null = 계속) */
  let holdAt: number | null = null;
  return {
    camera,
    get t() {
      return t;
    },
    get done() {
      return done;
    },
    get closed() {
      return done && afterDim <= 0;
    },
    photo,
    update(dt, aspect) {
      camera.aspect = aspect;
      if (done) {
        // 플레이 화면이 깜깜한 데서 밝아진다
        afterDim = Math.max(0, afterDim - dt / 0.45);
        ui.dim(afterDim);
        return;
      }
      if (holdAt != null && t + dt > holdAt) dt = Math.max(0, holdAt - t);
      t += dt;
      if (t >= P.end) {
        finish();
        return;
      }
      pose(dt);
      updatePuffs(dt);
      // 흔들림(부딪힌 순간, 흔들림 줄이기 설정이면 없음)
      shake = Math.max(0, shake - dt * 1.8);
      const sh = shake * shake * 0.35;
      camera.position.copy(camPos).add(tmpV.set((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
      camera.lookAt(camTgt);
      camera.updateProjectionMatrix();
      cast.snowAround(dt, camTgt.x, camTgt.z, 16, t < F.end ? Math.max(0, Math.min(camPos.y, camTgt.y) - 6) : 0);
    },
    afterRender() {
      // 예전 첫 연출(단체사진 → 사진 카드)에서 셔터 순간 화면을 카드에 담던 자리. 지금은 할 일 없음
    },
    skip() {
      if (!done) finish();
    },
    holdAt(v) {
      holdAt = v;
    },
    dispose() {
      ui.dispose();
      scene.remove(sky, streak, puffs);
      sky.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    },
  };
}
