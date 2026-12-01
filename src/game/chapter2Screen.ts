// 2장 화면: 상태(SewingState)를 받아 그리기만 한다. 로컬 2인·방장·참가자가 모두 같은 화면을 쓴다.
// 참가자는 방장이 보낸 스냅샷을 그리므로 smooth=true로 위치를 부드럽게 따라간다.
import * as THREE from 'three';
import { benchAlignment, gripPos, needsSwap, planAction, type SewingAction, type SewingState } from '../core/sewing';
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

/** ㄱ자 통로 안(앞을 가리는 헛간을 반투명하게) */
function inCorridor(x: number, z: number): boolean {
  const C = CH2.corridor;
  return (z > C.hz0 - 0.3 && z < C.hz1 + 0.6 && x > -1.6 && x < C.vx1 + 0.4) || (x > C.vx0 - 0.6 && x < C.vx1 + 0.4 && z > C.hz0 && z < C.entryZ + 1.2);
}

/** 담 넘기 높이(진행 0~1): 상자 위로 올라섰다가(0.35 m) 울타리를 넘어(1.25 m) 내려선다 */
function climbHeight(t: number): number {
  if (t < 0.3) return 0.92 * Math.sin((t / 0.3) * Math.PI * 0.5) ** 2;
  if (t < 0.75) return 0.92 + 0.4 * Math.sin(((t - 0.3) / 0.45) * Math.PI);
  return 0.92 * (1 - (t - 0.75) / 0.25) ** 1.6;
}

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
  const cf = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  /** 요정별 마지막 삽질 시각(팔을 한 번 내리찍는다) */
  const digAt = new Map<string, number>();
  const acting = new Map<string, string | null>();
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
        // 담 넘기: 상자 위로 폴짝 → 담 너머로 내려선다(높이만 화면에서 만든다)
        const climb = s.route?.climb?.id === p.id ? s.route.climb.t : -1;
        const hop = climb >= 0 ? climbHeight(climb) : 0;
        e.root.position.set(ps.x, hop, ps.z);
        e.root.rotation.y = ps.yaw;
        const shoveling = s.route?.shovel === p.id;
        const wantAct = climb >= 0 ? 'HitRecieve' : null;
        if (acting.get(p.id) !== wantAct) {
          acting.set(p.id, wantAct);
          e.act?.(wantAct);
        }
        e.animate(o.elapsed, p.moving && climb < 0, {
          carry: p.holding !== null ? (s.crate.lifted ? 'heavy' : 'grip') : shoveling ? 'light' : 'none',
          act: shoveling ? Math.max(0, Math.sin(Math.min(1, (o.elapsed - (digAt.get(p.id) ?? -9)) / 0.4) * Math.PI)) : 0,
          tired: needsSwap(s, p),
        });
        if (shoveling) {
          e.root.updateMatrixWorld(true);
          const f = e.carryFrame?.(cf.pos, cf.quat) ? cf : null;
          if (f) {
            // 두 손에 비스듬히: 자루 끝은 어깨 뒤 위로, 날은 앞 아래로(삽질할 때 날을 더 내린다)
            const dig = Math.max(0, Math.sin(Math.min(1, (o.elapsed - (digAt.get(p.id) ?? -9)) / 0.4) * Math.PI));
            shovel.position.copy(f.pos);
            shovel.quaternion.setFromEuler(new THREE.Euler(-0.75 + 0.6 * dig, ps.yaw, 0, 'YXZ'));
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
      if (!r?.shovel) {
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
      const zoom = THREE.MathUtils.lerp(camera.zoom, 1 + interiorFocus * 0.13 - 0.24 * THREE.MathUtils.smoothstep(cz, 12, 22), kc);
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
