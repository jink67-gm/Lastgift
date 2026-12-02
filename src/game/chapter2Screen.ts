// 2장 화면: 상태(SewingState)를 받아 그리기만 한다. 로컬 2인·방장·참가자가 모두 같은 화면을 쓴다.
// 참가자는 방장이 보낸 스냅샷을 그리므로 smooth=true로 위치를 부드럽게 따라간다.
import * as THREE from 'three';
import { benchAlignment, climbPose, gripPos, needsSwap, planAction, pushPose, type SewingAction, type SewingState } from '../core/sewing';
import { CH2 } from '../data/chapter2';
import { ELF_LOOKS } from '../data/elves';
import { createChapter2, createStaminaBar, createSwapSign } from '../scene/chapter2';
import { createElfAvatar } from '../scene/elfAvatar';
import type { Models } from '../scene/models';
import { createGift, createTargetRing } from '../scene/gifts';

const CAMERA_YAW = Math.PI / 4;
const CAMERA_PITCH = Math.atan(1 / Math.SQRT2);
/** 화면 세로에 담는 월드 길이(m). 광장(16 m)보다 가까이 둬서 손잡이·문을 크게 본다 */
const VIEW_HEIGHT = 12;
const MAX_ELVES = 4;

/** 시험 모드 확대(동작을 가까이서 확인할 때). 1 = 평소 */
const TEST_ZOOM = (() => {
  const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  return q.has('test') && q.get('zoom') ? Number(q.get('zoom')) : 1;
})();

/** ㄱ자 통로 안(앞을 가리는 헛간을 반투명하게) */
function inCorridor(x: number, z: number): boolean {
  const C = CH2.corridor;
  return (z > C.hz0 - 0.3 && z < C.hz1 + 0.6 && x > -1.6 && x < C.vx1 + 0.4) || (x > C.vx0 - 0.6 && x < C.vx1 + 0.4 && z > C.hz0 && z < C.entryZ + 1.2);
}

/** 삽 기울기(삽질 진행 0~1): 들고 있기 → 눈에 꽂기 → 들어 올리기 → 옆으로 던지기 → 다시 들기 */
const SHOVEL_PITCH: [number, number, number][] = [[0, -0.75, 0], [0.32, -0.3, 0], [0.58, -1.1, 0.2], [0.78, -1.55, 0.75], [1, -0.75, 0]];
function shovelPose(u: number): { pitch: number; twist: number } {
  let i = 0;
  while (i < SHOVEL_PITCH.length - 2 && u > SHOVEL_PITCH[i + 1]![0]) i++;
  const [u0, p0, t0] = SHOVEL_PITCH[i]!, [u1, p1, t1] = SHOVEL_PITCH[i + 1]!;
  const f0 = Math.min(1, Math.max(0, (u - u0) / (u1 - u0)));
  const f = f0 * f0 * (3 - 2 * f0);
  return { pitch: p0 + (p1 - p0) * f, twist: t0 + (t1 - t0) * f };
}
const DIG_SEC = 0.5;

/** 삽: 나무 자루 + 손잡이 + 쇠 날(원점은 자루 가운데) */
function createShovel(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#c99a62', roughness: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: '#d23a3a', roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: '#cfd8e2', metalness: 0.4, roughness: 0.4 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), wood);
  g.add(shaft);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.07), red);
  grip.position.y = 0.64;
  g.add(grip);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.04), steel);
  blade.position.y = -0.8;
  g.add(blade);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), red);
  collar.position.y = -0.56;
  g.add(collar);
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

export interface DrawOptions {
  frame: number;
  elapsed: number;
  /** 미리보기 고리를 보여 줄 요정들(로컬 2인은 둘 다, 네트워크는 나만) */
  previewFor: readonly string[];
  canPlay: boolean;
  /** 스냅샷을 그릴 때 위치를 부드럽게 따라간다 */
  smooth?: boolean;
}

export interface Chapter2Screen {
  /** 그리고, previewFor[0]의 지금 행동을 돌려준다(행동 버튼 그림용) */
  draw(s: SewingState, o: DrawOptions): SewingAction;
  toScreen(x: number, z: number): { x: number; y: number };
  /** 낮음: 해상도 절반(저사양) */
  setLow(low: boolean): void;
}

export function createChapter2Screen(host: HTMLElement, models: Models): Chapter2Screen {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#17243a');
  scene.add(new THREE.HemisphereLight('#acbfe2', '#7886aa', 0.85));
  const moon = new THREE.DirectionalLight('#c9d8f4', 1.05);
  moon.position.set(-8, 16, 6);
  scene.add(moon);
  const view = createChapter2(models);
  scene.add(view.root);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const camOffset = new THREE.Vector3(
    Math.sin(CAMERA_YAW) * Math.cos(CAMERA_PITCH),
    Math.sin(CAMERA_PITCH),
    Math.cos(CAMERA_YAW) * Math.cos(CAMERA_PITCH),
  ).multiplyScalar(40);
  const camTarget = new THREE.Vector3(2.5, 0, CH2.crateStart.z);
  let crateHeight = 0;

  function resize(): void {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    const aspect = w / Math.max(h, 1);
    const viewH = aspect >= 1 ? VIEW_HEIGHT : VIEW_HEIGHT / Math.max(aspect, 0.6);
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const elves = Array.from({ length: MAX_ELVES }, (_, i) => {
    const e = createElfAvatar(models, ELF_LOOKS[i]!);
    e.root.visible = false;
    scene.add(e.root);
    return e;
  });
  const bars = elves.map(() => {
    const b = createStaminaBar();
    scene.add(b.group);
    return b;
  });
  const swapSigns = elves.map(() => {
    const s = createSwapSign();
    scene.add(s);
    return s;
  });
  const rings = elves.map((_, i) => {
    const r = createTargetRing();
    (r.material as THREE.MeshBasicMaterial).color.set(ELF_LOOKS[i]!.hat);
    scene.add(r);
    return r;
  });
  const crate = createGift('sewing');
  const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.33, 8),
    new THREE.MeshStandardMaterial({ color: '#ffc65c', emissive: '#77400e' }));
  gripWrap.position.set(0.79, 0.4, 0);
  gripWrap.rotation.x = Math.PI / 2;
  crate.add(gripWrap);
  scene.add(crate);

  // 스냅샷을 부드럽게 따라가는 표시 위치
  const shown = new Map<string, { x: number; z: number; yaw: number }>();
  const follow = (key: string, x: number, z: number, yaw: number, k: number) => {
    const cur = shown.get(key);
    if (!cur || k >= 1 || Math.hypot(cur.x - x, cur.z - z) > 3) {
      const v = { x, z, yaw };
      shown.set(key, v);
      return v;
    }
    let dy = yaw - cur.yaw;
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    cur.x += (x - cur.x) * k;
    cur.z += (z - cur.z) * k;
    cur.yaw += dy * k;
    return cur;
  };

  // 삽(울타리에 기대 있다가 집으면 두 손에)
  const shovel = createShovel();
  scene.add(shovel);
  /** 요정별 마지막 삽질 시각(팔을 한 번 내리찍는다) */
  const digAt = new Map<string, number>();
  const digStarted = new Map<string, number>();
  const tossed = new Map<string, number>();
  const acting = new Map<string, string | null>();
  const hl = new THREE.Vector3(), hr = new THREE.Vector3(), up = new THREE.Vector3(), tip = new THREE.Vector3();
  // 던진 눈덩이(작은 공 몇 개가 포물선으로 떨어져 사라진다)
  const flakes = Array.from({ length: 14 }, () => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 1 }));
    m.visible = false;
    scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0 };
  });
  let nextFlake = 0;
  const throwSnow = (from: THREE.Vector3, dir: number) => {
    for (let i = 0; i < 7; i++) {
      const f = flakes[nextFlake++ % flakes.length]!;
      f.m.position.copy(from);
      const a = dir + (Math.random() - 0.5) * 0.6;
      const sp = 1.6 + Math.random() * 1.2;
      f.v.set(Math.sin(a) * sp, 2 + Math.random() * 1.2, Math.cos(a) * sp);
      f.life = 0.7;
      f.m.visible = true;
      f.m.scale.setScalar(0.7 + Math.random() * 0.8);
    }
  };
  let lastDig = { snow: -1, by: '' };

  const v = new THREE.Vector3();
  return {
    setLow(low) {
      renderer.setPixelRatio(low ? 0.5 : Math.min(window.devicePixelRatio, 2));
      resize();
    },
    toScreen(x, z) {
      v.set(x, 0, z).project(camera);
      return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
    },
    draw(s, o) {
      const k = o.smooth ? 1 - Math.exp(-o.frame * 15) : 1;
      for (const f of flakes) {
        if (!f.m.visible) continue;
        f.life -= o.frame;
        f.v.y -= 9 * o.frame;
        f.m.position.addScaledVector(f.v, o.frame);
        if (f.life <= 0 || f.m.position.y < 0) f.m.visible = false;
      }
      if (s.route && s.route.snow !== lastDig.snow) {
        if (lastDig.snow > s.route.snow && s.route.shovel !== null) digAt.set(s.route.shovel, o.elapsed);
        else if (lastDig.snow > s.route.snow) digAt.set(lastDig.by, o.elapsed);
        lastDig = { snow: s.route.snow, by: s.route.shovel ?? lastDig.by };
      } else if (s.route?.shovel) lastDig.by = s.route.shovel;
      const c = s.crate;
      const cs = follow('crate', c.x, c.z, c.yaw, k);
      const height = c.lifted ? 0.35 : c.place === 'stand' ? 0.47 : c.place === 'bench' ? 0.855 : 0;
      crateHeight += (height - crateHeight) * (1 - Math.exp(-o.frame * 13));
      crate.position.set(cs.x, crateHeight, cs.z);
      crate.rotation.y = cs.yaw - Math.PI / 2;

      let mine: SewingAction = { kind: 'none' };
      let shovelHeld = false;
      elves.forEach((e, i) => {
        const p = s.players.find((q) => q.id === `p${i}`);
        const ring = rings[i]!;
        if (!p || !p.connected) {
          e.root.visible = false;
          bars[i]!.group.visible = false;
          swapSigns[i]!.visible = false;
          ring.visible = false;
          return;
        }
        const ps = follow(p.id, p.x, p.z, p.facing, k);
        e.root.visible = true;
        // 담 넘기·상자 밀기: 규칙과 같은 경로(climbPose·pushPose)로 몸을 옮기고, 자세도 같은 진행(at)에 맞춘다
        const cl = s.route?.climb?.id === p.id ? s.route.climb : null;
        const pu = s.route?.push?.id === p.id ? s.route.push : null;
        const climb = cl ? cl.t : -1;
        const cp = cl ? climbPose(cl) : null;
        const pp = pu ? pushPose(pu).elf : null;
        e.root.position.set(cp?.x ?? pp?.x ?? ps.x, cp?.y ?? 0, cp?.z ?? pp?.z ?? ps.z);
        e.root.rotation.y = ps.yaw;
        const shoveling = s.route?.shovel === p.id;
        const digU = (o.elapsed - (digAt.get(p.id) ?? -9)) / DIG_SEC;
        const digging = digU >= 0 && digU < 1;
        const wantAct = cl ? (cl.out ? 'ClimbOut' : 'Climb') : pu ? 'Push' : shoveling || digging ? (digging ? 'Dig' : 'ShovelReady') : null;
        if (cl || pu) e.act?.(wantAct, { once: true, at: cl ? cl.t : pu!.t });
        else if (acting.get(p.id) !== wantAct || (wantAct === 'Dig' && digStarted.get(p.id) !== digAt.get(p.id))) {
          if (wantAct === 'Dig') digStarted.set(p.id, digAt.get(p.id)!);
          e.act?.(wantAct, { once: wantAct === 'Dig' });
        }
        acting.set(p.id, wantAct);
        e.animate(o.elapsed, p.moving && climb < 0 && !pu && !digging, {
          carry: p.holding !== null ? (s.crate.lifted ? 'heavy' : 'grip') : 'none',
          act: 0,
          tired: needsSwap(s, p),
        });
        if (shoveling || digging) {
          shovelHeld = true;
          e.root.updateMatrixWorld(true);
          if (e.hands?.(hl, hr)) {
            // 두 손 사이에 자루 윗부분을 쥔다: 자루 끝은 어깨 뒤 위로, 날은 앞 아래로. 삽질 박자에 맞춰 꽂고·들고·옆으로 던진다
            const sp = shovelPose(digging ? digU : 0);
            shovel.quaternion.setFromEuler(new THREE.Euler(sp.pitch, ps.yaw + sp.twist, 0, 'YXZ'));
            up.set(0, 1, 0).applyQuaternion(shovel.quaternion);
            shovel.position.copy(hl).add(hr).multiplyScalar(0.5).addScaledVector(up, -0.32);
            // 던지는 순간 날 끝에서 눈덩이가 옆으로 흩어진다
            if (digging && digU >= 0.7 && tossed.get(p.id) !== digAt.get(p.id)) {
              tossed.set(p.id, digAt.get(p.id)!);
              tip.copy(shovel.position).addScaledVector(up, -0.85);
              throwSnow(tip, ps.yaw + 0.9);
            }
          }
        }
        bars[i]!.group.position.set(ps.x, 2.05, ps.z);
        bars[i]!.group.quaternion.copy(camera.quaternion);
        bars[i]!.set(p.stamina, needsSwap(s, p), p.holding !== null || p.stamina < 100);
        const sw = swapSigns[i]!;
        sw.visible = needsSwap(s, p);
        if (p.holding !== null) {
          const g = gripPos(cs, p.holding);
          sw.position.set(g.x, 1.5, g.z); // 꼬리 끝이 손잡이 위
        }
        // 미리보기 고리: 지금 행동하면 무엇을 하는지 그 대상에 표시
        const show = o.canPlay && o.previewFor.includes(p.id);
        const a: SewingAction = show ? planAction(s, p.id) : { kind: 'none' };
        if (p.id === o.previewFor[0]) mine = a;
        ring.visible = a.kind !== 'none' && a.kind !== 'release';
        if (a.kind === 'grab' || a.kind === 'handover') {
          const g = gripPos(cs, a.handle);
          ring.position.set(g.x, 0.03 + i * 0.005, g.z);
        } else if (a.kind === 'bolt') ring.position.set(CH2.bolt.x, 0.03, CH2.bolt.z);
        else if (a.kind === 'shovel') ring.position.set(s.route?.shovel ? ps.x : CH2.shovel.x, 0.03, s.route?.shovel ? ps.z : CH2.shovel.z);
        else if (a.kind === 'dig') ring.position.set(CH2.snow.x, 0.03, CH2.snow.z);
        else if (a.kind === 'push' && s.route) ring.position.set(s.route.box.x, 0.03, s.route.box.z);
        else if (a.kind === 'climb' && s.route) ring.position.set(s.route.box.x, 0.03, s.route.box.z);
        else if (a.kind === 'door') ring.position.set(CH2.door.x, 0.03, CH2.door.z);
        ring.scale.setScalar(0.8 + Math.sin(o.elapsed * 6) * 0.05);
      });

      // 팀원이나 재봉틀이 통로·작업실 입구에 있으면 앞을 가리는 벽을 반투명하게(뒤의 친구도 계속 보인다)
      const inPassage = (z: number) => z < CH2.door.z + 0.7 && z > CH2.boundaryZ - 2;
      const seeThrough = s.players.some((p) => p.connected && inPassage(p.z)) || inPassage(c.z);
      const reveal = s.space === 'workshop' ? 'open' : seeThrough ? 'glimpse' : 'hidden';
      const r = s.route;
      const alignment = benchAlignment(s);
      const benchReady = alignment === 'ready' && c.lifted;
      shovel.visible = true;
      if (!shovelHeld) {
        // 울타리에 기대 세워 둔 삽
        shovel.position.set(CH2.shovel.x, 0.98, CH2.fence.z + 0.32);
        shovel.rotation.set(-0.25, 0, 0.1);
      }
      view.update(o.frame, {
        reveal, delivered: s.delivered, timeSec: o.elapsed, seeThrough, benchReady,
        gateOpen: r?.gateOpen ?? true, bolt: r?.bolt ?? true, snow: r?.snow ?? 0, box: r?.box ?? null,
        shedFade: [...s.players.filter((p) => p.connected), c].some((q) => inCorridor(q.x, q.z)),
      });

      // 카메라: 연결된 팀원 중심을 따라가되, 확정된 공간의 범위 안으로 자른다(뒤의 친구도 화면에 남는다)
      const live = s.players.filter((p) => p.connected);
      const cx = live.reduce((acc, p) => acc + p.x, 0) / Math.max(1, live.length);
      const cz = live.reduce((acc, p) => acc + p.z, 0) / Math.max(1, live.length);
      const b = CH2.camera[s.space];
      const tx = Math.max(b.minX, Math.min(b.maxX, cx));
      const interiorFocus = s.space === 'workshop' ? THREE.MathUtils.smoothstep(-cz, 3.6, 8.2) : 0;
      const tz = Math.max(b.minZ, Math.min(b.maxZ, cz - interiorFocus * 0.62));
      const kc = 1 - Math.exp(-o.frame * 4);
      camTarget.x += (tx - camTarget.x) * kc;
      camTarget.z += (tz - camTarget.z) * kc;
      const zoom = THREE.MathUtils.lerp(camera.zoom, (1 + interiorFocus * 0.13 - 0.24 * THREE.MathUtils.smoothstep(cz, 12, 22)) * TEST_ZOOM, kc);
      if (Math.abs(camera.zoom - zoom) > 0.0001) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(camTarget).add(camOffset);
      camera.lookAt(camTarget);
      renderer.render(scene, camera);
      return mine;
    },
  };
}
