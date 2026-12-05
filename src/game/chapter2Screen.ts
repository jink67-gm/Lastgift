// 2장 화면: 상태(SewingState)를 받아 그리기만 한다. 로컬 2인·방장·참가자가 모두 같은 화면을 쓴다.
// 참가자는 방장이 보낸 스냅샷을 그리므로 smooth=true로 위치를 부드럽게 따라간다.
import { createSnowTracks } from '../scene/snowTracks';
import { createSnowfall } from '../scene/snowfall';
import * as THREE from 'three';
import { benchAlignment, braceSpotPos, keyAim, climbPose, gripPos, keyFlight, needsSwap, planAction, pushPose, type SewingAction, type SewingState } from '../core/sewing';
import { CH2 } from '../data/chapter2';
import { ELF_LOOKS } from '../data/elves';
import { createChapter2, createKeyMesh, createSparkle, createStaminaBar, createSwapSign } from '../scene/chapter2';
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


export interface DrawOptions {
  frame: number;
  elapsed: number;
  /** 미리보기 고리를 보여 줄 요정들(로컬 2인은 둘 다, 네트워크는 나만) */
  previewFor: readonly string[];
  canPlay: boolean;
  /** 스냅샷을 그릴 때 위치를 부드럽게 따라간다 */
  smooth?: boolean;
  /** 한 키보드 2인: previewFor[1](2P)의 지금 행동을 여기에 적어 준다 */
  second?: { action: SewingAction };
}

export interface Chapter2Screen {
  /** 그리고, previewFor[0]의 지금 행동을 돌려준다(행동 버튼 그림용) */
  draw(s: SewingState, o: DrawOptions): SewingAction;
  toScreen(x: number, z: number): { x: number; y: number };
  /** 낮음: 해상도 절반(저사양) */
  setLow(low: boolean): void;
  /** 마당에 내리는 눈송이 수(작업실 안에서는 내리지 않는다) */
  setSnow(n: number): void;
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
  // 눈 위 발자국: 바깥 마당만(덧문 안쪽 통로·작업실과 돌 디딤판 위는 찍지 않는다)
  const C = CH2.corridor;
  const onPaver = (x: number, z: number) =>
    (Math.abs(x) < 1.0 && z < C.hz0 + 0.65) ||
    (x > -1.0 && x < C.vx1 + 0.1 && Math.abs(z - (C.hz0 + C.hz1) / 2) < 1.0) ||
    (x > C.vx0 - 0.1 && x < C.vx1 + 0.1 && z > C.hz1 - 0.2 && z < C.entryZ + 0.95);
  const tracks = createSnowTracks((f) => f.z > CH2.door.z + 0.2 && !onPaver(f.x, f.z));
  scene.add(tracks.mesh);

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

  // 열쇠(손·날아감·땅). 자물쇠에 꽂힌 열쇠는 장면(view)이 그린다
  const key = createKeyMesh();
  key.scale.setScalar(1.6); // 화면에서 잘 보이게 조금 크게
  key.visible = false;
  scene.add(key);
  const keyGlint = createSparkle();
  keyGlint.visible = false;
  scene.add(keyGlint);
  const acting = new Map<string, string | null>();
  const hl = new THREE.Vector3(), hr = new THREE.Vector3();
  /** 열쇠 상태가 바뀐 순간(던지기·받기 동작을 한 번) */
  let lastKey = '';
  let lockFocus = 0;

  // 내리는 눈(다른 장과 같은 눈): 마당에서만
  const snow = createSnowfall(() => renderer.getPixelRatio());
  scene.add(snow.points);
  let snowN = 0;
  let snowSpace = '';

  const v = new THREE.Vector3();
  return {
    setSnow(n) {
      snowN = n;
      snowSpace = '';
    },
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
      const rk = s.route?.key;
      const keyTag = rk ? (rk.at === 'held' ? `held:${rk.id}` : rk.at === 'flying' ? `flying:${rk.by}` : rk.at) : '';
      if (keyTag !== lastKey) {
        const ei = (id: string) => elves[Number(id.slice(1))];
        if (rk?.at === 'flying') {
          const el = ei(rk.by);
          if (!el?.act?.('Throw', { once: true, fade: 0.1 })) el?.act?.('Interact', { once: true });
        } else if (rk?.at === 'held' && lastKey.startsWith('flying')) ei(rk.id)?.act?.('Interact', { once: true, speed: 1.6 });
        else if (rk?.at === 'held') ei(rk.id)?.act?.('Interact', { once: true });
        lastKey = keyTag;
      }
      const c = s.crate;
      const cs = follow('crate', c.x, c.z, c.yaw, k);
      const height = c.lifted ? 0.35 : c.place === 'stand' ? 0.47 : c.place === 'bench' ? 0.855 : 0;
      crateHeight += (height - crateHeight) * (1 - Math.exp(-o.frame * 13));
      crate.position.set(cs.x, crateHeight, cs.z);
      crate.rotation.y = cs.yaw - Math.PI / 2;

      let mine: SewingAction = { kind: 'none' };
      let keyHand: string | null = rk?.at === 'held' ? rk.id : rk?.at === 'lock' && s.route?.unlock && s.route.unlock.t < 0.28 ? s.route.unlock.id : null;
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
        const r0 = s.route;
        const cl = r0?.climb?.id === p.id ? r0.climb : null;
        const pu = r0?.push?.who.some((w) => w.id === p.id) ? r0.push : null;
        const br = r0?.brace.find((b) => b.id === p.id) ?? null;
        const un = r0?.unlock?.id === p.id ? r0.unlock : null;
        const cp = cl ? climbPose(cl) : null;
        const pp = pu ? pushPose(pu).elves.find((w) => w.id === p.id)! : br && r0 ? braceSpotPos(r0.box, br) : null;
        e.root.position.set(cp?.x ?? pp?.x ?? ps.x, cp?.y ?? 0, cp?.z ?? pp?.z ?? ps.z);
        e.root.rotation.y = ps.yaw;
        // 담 넘기·함께 밀기·손 대고 기다리기·자물쇠 열기: 규칙 진행(at)에 자세를 맞춘다
        const wantAct = cl ? (cl.out ? 'ClimbOut' : 'Climb') : pu || br ? 'Push' : un ? 'Unlock' : null;
        if (wantAct) e.act?.(wantAct, { once: !br, at: cl ? cl.t : pu ? pu.t : un ? un.t : 0.2 });
        else if (acting.get(p.id)) e.act?.(null);
        acting.set(p.id, wantAct);
        e.animate(o.elapsed, p.moving && !cl && !pu && !br && !un, {
          carry: p.holding !== null ? (s.crate.lifted ? 'heavy' : 'grip') : 'none',
          act: 0,
          tired: needsSwap(s, p),
        });
        if (keyHand === p.id) {
          e.root.updateMatrixWorld(true);
          if (e.hands?.(hl, hr)) {
            key.position.copy(hr);
            key.rotation.set(0.4, ps.yaw, -0.5);
          } else key.position.set(ps.x, 0.8, ps.z);
          key.visible = true;
          keyHand = null;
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
        if (o.second && p.id === o.previewFor[1]) o.second.action = a;
        ring.visible = a.kind !== 'none' && a.kind !== 'release';
        if (a.kind === 'grab' || a.kind === 'handover') {
          const g = gripPos(cs, a.handle);
          ring.position.set(g.x, 0.03 + i * 0.005, g.z);
        } else if (a.kind === 'search') ring.position.set(CH2.keyPot.x, 0.03, CH2.keyPot.z);
        else if (a.kind === 'pickKey' && s.route?.key.at === 'ground') ring.position.set(s.route.key.x, 0.03, s.route.key.z);
        else if (a.kind === 'unlock') ring.position.set(CH2.lock.x, 0.03, CH2.lock.z - 0.1);
        else if (a.kind === 'throwKey' && s.route) {
          const t = keyAimPreview(s, p.id);
          ring.position.set(t.x, 0.03, t.z);
        } else if (a.kind === 'push' && s.route) ring.position.set(s.route.box.x, 0.03, s.route.box.z);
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
      // 열쇠: 손에 없으면 날아가거나(빙글빙글 돌며 포물선) 땅에 떨어져 반짝인다
      keyGlint.visible = false;
      if (rk?.at === 'flying') {
        const f = keyFlight(rk);
        key.position.set(f.x, f.y, f.z);
        key.rotation.set(o.elapsed * 14, Math.atan2(rk.tx - rk.fx, rk.tz - rk.fz), 0.3);
        key.visible = true;
      } else if (rk?.at === 'ground') {
        key.position.set(rk.x, 0.025, rk.z);
        key.rotation.set(-Math.PI / 2, 0, 0.6);
        key.visible = true;
        keyGlint.visible = true;
        keyGlint.position.set(rk.x, 0.18, rk.z);
        keyGlint.material.rotation = o.elapsed * 1.5;
        keyGlint.scale.setScalar(0.3 + 0.1 * Math.sin(o.elapsed * 5));
      } else if (!(rk?.at === 'held' || (rk?.at === 'lock' && r?.unlock && r.unlock.t < 0.28))) key.visible = false;
      view.update(o.frame, {
        reveal, delivered: s.delivered, timeSec: o.elapsed, seeThrough, benchReady,
        gateOpen: r?.gateOpen ?? true, box: r?.box ?? null, keyFound: !r || r.key.at !== 'hidden', unlock: r?.unlock ? r.unlock.t : -1,
        gateFade: !!r && (!!r.unlock || (r.key.at === 'held' && !r.gateOpen && s.players.some((p) => p.id === (r.key as { id: string }).id && p.z < CH2.fence.z && Math.hypot(p.x - CH2.lock.x, p.z - CH2.lock.standZ) < 1.6))),
        shedFade: [...s.players.filter((p) => p.connected), c].some((q) => inCorridor(q.x, q.z)),
      });

      // 카메라: 연결된 팀원 중심을 따라가되, 확정된 공간의 범위 안으로 자른다(뒤의 친구도 화면에 남는다)
      const live = s.players.filter((p) => p.connected);
      const cx = live.reduce((acc, p) => acc + p.x, 0) / Math.max(1, live.length);
      const cz = live.reduce((acc, p) => acc + p.z, 0) / Math.max(1, live.length);
      const b = CH2.camera[s.space];
      // 자물쇠를 여는 동안: 자물쇠 쪽으로 다가가 조금 당겨 본다
      lockFocus += ((r?.unlock ? 1 : 0) - lockFocus) * (1 - Math.exp(-o.frame * 3));
      const tx = THREE.MathUtils.lerp(Math.max(b.minX, Math.min(b.maxX, cx)), CH2.lock.x, 0.75 * lockFocus);
      const interiorFocus = s.space === 'workshop' ? THREE.MathUtils.smoothstep(-cz, 3.6, 8.2) : 0;
      const tz = THREE.MathUtils.lerp(Math.max(b.minZ, Math.min(b.maxZ, cz - interiorFocus * 0.62)), CH2.lock.z - 0.2, 0.75 * lockFocus);
      const kc = 1 - Math.exp(-o.frame * 4);
      camTarget.x += (tx - camTarget.x) * kc;
      camTarget.z += (tz - camTarget.z) * kc;
      const zoom = THREE.MathUtils.lerp(camera.zoom, (1 + interiorFocus * 0.13 - 0.24 * THREE.MathUtils.smoothstep(cz, 12, 22)) * (1 + 0.45 * lockFocus) * TEST_ZOOM, kc);
      if (Math.abs(camera.zoom - zoom) > 0.0001) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(camTarget).add(camOffset);
      camera.lookAt(camTarget);
      if (snowSpace !== s.space) {
        snowSpace = s.space;
        snow.setCount(s.space === 'yard' ? snowN : 0);
      }
      snow.update(o.frame, camTarget.x, camTarget.z, (VIEW_HEIGHT / camera.zoom) * 1.3);
      elves.forEach((e, i) => (e.root.visible && e.root.position.y < 0.02 ? tracks.walk(`p${i}`, e.root.position.x, e.root.position.z, false) : tracks.forget(`p${i}`)));
      renderer.render(scene, camera);
      return mine;
    },
  };
}

/** 열쇠를 지금 던지면 떨어질 곳(미리보기 고리) */
function keyAimPreview(s: SewingState, id: string): { x: number; z: number } {
  const p = s.players.find((q) => q.id === id)!;
  return keyAim(s, p);
}
