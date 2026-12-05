// 5장 · 빈 양말 하나 / 6장 · 마지막 배달 — 처음의 광장(명세서 §4 5·6장, §5 5·6장).
//   ?chapter=5  돌아오기(산타가 빈 자루를 혼자 못 싣는다) → 출발 준비(방울 걸기·썰매 날 눈 털기·자루 함께 싣기) → 자루 뒤 빈 양말
//               들여다보기(둘 다) → 산타가 썰매 뒤로 간 사이 배달 가방 열기 → 네 빛 → 스노글로브(등 뒤에 숨김)
//               → 단체사진 놀이(삼각대 예약, 모두 제자리면 찰칵) → 사진 나눠 주기(5장 완료) → 6장: 스노글로브를 든 요정이 산타 앞에서 E로 직접 건넨다
//   ?chapter=6  6장부터(스노글로브는 안전 지점에, 가까이에서 E로 든다)
//   한 기기에서 둘이(1P WASD+E·터치, 2P 방향키+Enter). 6장 끝(스노글로브 속 네 기억·뼈다귀)은 06b.
import { createSnowTracks } from '../scene/snowTracks';
import * as THREE from 'three';
import { isAdmin } from '../ui/admin';
import { addHaze, createBackdrop } from '../scene/backdrop';
import { baseViewH, deadZone, frameFor, type Pt } from '../core/framing';
import { createFinale, holdProgress, planAction, rudolphAt, santaAt, stageOf, step, timerLeft, CAMERA_YAW, type FinaleAction, type FinaleEvent, type FinaleSetup, type FinaleState, type PrepHold } from '../core/finale';
import { CH5_ARRIVE, CH5_LIGHTS, CH5_SNAP, CH5_STOCKING, CH6_END, endingBeat, lightsBeat, stockingBeat, timerBlinkOn } from '../core/finaleScenes';
import { photoLineup, seg, type PhotoSetup } from '../core/prologue';
import { AutoQuality, effectiveQuality, snowCount, type Quality } from '../core/quality';
import type { SewingInput } from '../core/sewing';
import { chapter, type ChapterId, type MemoryId } from '../data/chapters';
import { BAG, CRAFT, FINALE_BOUNDS, GIFT_BOX, HOOK, PREP_HOLD, RUNNER_SNOW, SACK, SANTA_AWAY, SANTA_SPOT, SCRAPS, STOCKING, WRAP_SIDES, type ScrapId } from '../data/finale';
import { SLEIGH } from '../data/plaza';
import { ELF_LOOKS } from '../data/elves';
import { createOutline } from '../scene/outline';
import { attachKeyboard, KeyState, KEYMAP_P1, KEYMAP_P2 } from '../input/keyboard';
import { mergeIntents } from '../input/merge';
import { browserStorage, CheckpointStore, loadSettings, saveSettings } from '../save/store';
import { createKongi, createSanta } from '../scene/characters';
import { createHerd, grazeClip } from '../scene/reindeer';
import { RUDOLPH_GRAZE, RUDOLPH_HITCH, RUDOLPH_IDS, type RudolphId } from '../data/rudolph';
import { tripodCamera } from '../scene/chapter4';
import { createElfAvatar } from '../scene/elfAvatar';
import { createGiftBox, createScrap, createBag, createBells, createGiftLight, createSack, createSnowglobe, createStocking, drawYunaGlimpse, type GiftLightKind } from '../scene/finale';
import { snowMound } from '../scene/ch4Props';
import { createStaminaBar } from '../scene/chapter2';
import { createTargetRing } from '../scene/gifts';
import { placeOnHands } from '../scene/hold';
import type { Models } from '../scene/models';
import { createOcclusionFader } from '../scene/occlusionFade';
import { createPlaza } from '../scene/plaza';
import { createSnowfall } from '../scene/snowfall';
import { createWinterLight, setShadows } from '../scene/winterLight';
import { LocalRun } from '../session/localRun';
import { createPlayMeter } from '../session/playMeter';
import { playSfx, sfxEvent } from '../audio/sfx';
import type { TeamRun } from '../session/mirrorRun';
import { playerBack, playerGone } from '../core/presence';
import { IDLE_INTENT } from '../input/intent';
import type { ActionIcon } from '../ui/actionIcons';
import { createControls } from '../ui/controls';
import { createHud } from '../ui/hud';
import { createOffscreenMarks } from '../ui/offscreen';
import { createPrologueUi, type PrologueUi } from '../ui/prologueUi';
import { createMemoryView, type MemoryView } from '../ui/memories';
import { createSettingsUi } from '../ui/settings';
import { toSewingInput } from './chapter2';
import { storyFor, type StoryOptions } from './story';

const testParams = new URLSearchParams(location.search);
const CAMERA_PITCH = (testParams.has('test') && testParams.get('pitch') ? Number(testParams.get('pitch')) : 30) * (Math.PI / 180);
const ELF_SCALE = 1.2;
const SIM_DT = 1 / 60;
const LIGHT_KINDS: GiftLightKind[] = ['sketchbook', 'sewing', 'ball', 'tree'];

export function finaleCheckpoint(roomId: string, chapterId: 5 | 6) {
  return (runId: string, seed: number) => ({
    schemaVersion: 1,
    runId,
    roomId,
    chapterId,
    savedRemainingMs: chapter(chapterId).floorMs,
    completedChapters: (chapterId === 5 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5]) as ChapterId[],
    memories: [1, 2, 3, 4] as MemoryId[],
    timeAssistMs: 0,
    retryCount: 0,
    seed,
  });
}

const HOLD_ICON: Record<PrepHold, ActionIcon> = { hang: 'bell', brush: 'brush', rein: 'rein', lift: 'grip', wrap: 'tape' };
const HOLD_CLIP: Record<PrepHold, { clip: string; speed: number }> = { hang: { clip: 'Interact', speed: 1 }, brush: { clip: 'HandDig', speed: 1.2 }, rein: { clip: 'Interact', speed: 0.8 }, lift: { clip: 'Push', speed: 0.8 }, wrap: { clip: 'Interact', speed: 0.7 } };

function iconOf(a: FinaleAction): ActionIcon {
  switch (a.kind) {
    case 'pick':
    case 'take':
      return 'pick';
    case 'drop':
      return 'drop';
    case 'hold':
      return HOLD_ICON[a.hold];
    case 'peek':
      return 'peek';
    case 'takeScrap':
      return 'bag';
    case 'putScrap':
      return 'drop';
    case 'pull':
      return 'rein';
    case 'timer':
      return 'switch';
    case 'deliver':
      return 'give';
    case 'notYet':
      return 'blocked';
    default:
      return 'none';
  }
}

export function startFinale(models: Models, startChapter: 5 | 6, opts?: StoryOptions): void {
  const sto = storyFor(opts, startChapter === 5 ? 'dev-ch5' : 'dev-ch6');
  const net = opts?.net;
  const guest = net?.role === 'guest';
  /** 이 시도의 요정들(한 기기 둘, 여러 기기는 방장이 시작할 때 정한 2~4명) */
  const PLAYERS: readonly string[] = net ? net.slots : ['p0', 'p1'];
  /** 이 기기가 움직이는 요정 */
  const ME = net?.me ?? 'p0';
  const host = document.getElementById('game')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const params = new URLSearchParams(location.search);
  const touchDevice = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const low = params.get('quality') === 'low';
  const light = createWinterLight(scene, renderer, { shadows: !low && !params.has('noshadow'), mapSize: touchDevice ? 1024 : 2048 });
  const lowScene = low || loadSettings(browserStorage()).quality === 'low';
  const plaza = createPlaza(models, lowScene ? 'low' : 'normal');
  setShadows(plaza, true);
  scene.add(plaza);
  // 눈 위 발자국
  const tracks = createSnowTracks();
  scene.add(tracks.mesh);
  // 광장 너머: 1·3·4장과 같은 산·숲·하늘(광장과 둘레 집, 사진기 쪽 남동은 비운다).
  // 낮음: 광장은 집으로 둘러싸여 하늘이 조금만 보인다 → 먼 배경을 빼서 가볍게(낮음 0장 FPS가 반으로 떨어졌다)
  if (!lowScene) {
    scene.add(createBackdrop(models, { center: { x: 0, z: 0 }, forest: [16, 95], trees: 260, keepOut: (p) => Math.hypot(p.x, p.z) < 32 || (p.x + p.z > 10 && Math.hypot(p.x, p.z) < 70) }));
    addHaze(scene);
  }
  // 기본 도형 산타는 숨기고 에셋 산타를 쓴다. 썰매는 도토가 고쳐 바로 서 있다
  const plainSanta = plaza.getObjectByName('santa');
  if (plainSanta) plainSanta.visible = false;
  // 도토가 고친 썰매: 눈에 처박힌 각도를 풀고 바로 세운다
  plaza.getObjectByName('sleigh')?.traverse((o) => {
    if (Math.abs(o.rotation.z - 0.28) < 1e-3) {
      o.rotation.z = 0;
      o.position.y = 0;
    }
  });

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 700);
  const camOffset = new THREE.Vector3(Math.sin(CAMERA_YAW) * Math.cos(CAMERA_PITCH), Math.sin(CAMERA_PITCH), Math.cos(CAMERA_YAW) * Math.cos(CAMERA_PITCH)).multiplyScalar(60);
  const cine = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 700);
  const camTarget = new THREE.Vector3(1.5, 0, -3);
  let viewH = 0;
  let aspect = 1;
  let snapCamera = true;
  function applyView(): void {
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
  }
  function resize(): void {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    aspect = host.clientWidth / Math.max(host.clientHeight, 1);
    if (viewH === 0) viewH = baseViewH(aspect);
    applyView();
  }
  window.addEventListener('resize', resize);
  resize();

  const k1 = new KeyState(KEYMAP_P1);
  const k2 = new KeyState(KEYMAP_P2);
  attachKeyboard(window, k1);
  attachKeyboard(window, k2);
  const controls = createControls(document);
  const hud = createHud(document);
  const kv = browserStorage();
  const settings = createSettingsUi(document, loadSettings(kv));
  const auto = new AutoQuality();
  let quality: Quality = low ? 'low' : effectiveQuality(settings.value.quality, null);
  const snow = createSnowfall(() => renderer.getPixelRatio());
  scene.add(snow.points);
  function applyQuality(): void {
    quality = low ? 'low' : effectiveQuality(settings.value.quality, auto.result);
    renderer.setPixelRatio(quality === 'low' ? 0.5 : Math.min(window.devicePixelRatio, 2));
    resize();
    light.setShadows(quality === 'normal' && !params.has('noshadow'), scene);
    snow.setCount(snowCount(quality, settings.value.reducedSnow));
  }
  settings.onChange((s) => {
    saveSettings(kv, s);
    applyQuality();
  });
  const marks = createOffscreenMarks(document, PLAYERS.length);

  const roomId = sto.roomId;
  const store = new CheckpointStore(browserStorage());
  const hadSave = store.load(roomId) !== null;
  const makeRun = () => new LocalRun(store, hud, roomId, 'p0', sto.story ? undefined : finaleCheckpoint(roomId, startChapter));
  const run: TeamRun = net ? net.bindRun(hud, makeRun) : makeRun();
  run.attachVisibility(document);
  const begin = () => {
    run.dispatch({ type: 'start', at: performance.now() });
    if (run.state.phase === 'cutscene') run.dispatch({ type: 'cutsceneDone', at: performance.now() });
  };
  /** 참가자 이벤트 머리표(누가 했는지) */
  const metaFor = (playerId: string) => ({ ...run.meta(), playerId });

  // ── 인물·소품 ──
  const photo: PhotoSetup = run.state.photo ?? photoLineup(PLAYERS.map((_, i) => i));
  const elves = PLAYERS.map((_, i) => {
    const e = createElfAvatar(models, ELF_LOOKS[i]!);
    e.root.scale.multiplyScalar(ELF_SCALE);
    setShadows(e.root, true, false);
    scene.add(e.root);
    return e;
  });
  const santa = createSanta(models);
  setShadows(santa.root, true, false);
  santa.root.userData.fadeable = true;
  scene.add(santa.root);
  const kongi = createKongi(models);
  kongi.root.visible = false;
  scene.add(kongi.root);
  // 루돌프 두 마리: 눈밭에서 풀을 뜯다가 고삐를 매면 썰매 앞으로 걸어간다. 고삐 줄은 썰매 앞코에서 목 띠까지
  const herdAt = (id: RudolphId) => ({ ...rudolphAt(state, id), facing: state.reined.includes(id) ? RUDOLPH_HITCH[id].facing : RUDOLPH_GRAZE[id].facing });
  /** 썰매 앞코(고삐가 묶이는 곳) 양쪽 */
  const NOSE: Record<RudolphId, THREE.Vector3> = { a: new THREE.Vector3(SLEIGH.x + 2.75, 0.95, SLEIGH.z + 0.75), b: new THREE.Vector3(SLEIGH.x + 2.75, 0.95, SLEIGH.z - 0.75) };
  const tripod = tripodCamera();
  tripod.scale.setScalar(0.62); // 요정 눈높이 삼각대(사진기 렌즈 = 사진 구도 높이)
  tripod.position.set(photo.camera.x, 0, photo.camera.z + 0.25);
  tripod.rotation.y = Math.PI;
  scene.add(tripod);
  const stocking = createStocking();
  stocking.group.position.set(STOCKING.x, 0, STOCKING.z);
  stocking.group.rotation.set(-0.12, 0.2, 0);
  setShadows(stocking.group, true);
  scene.add(stocking.group);
  const bag = createBag();
  bag.group.position.set(BAG.x, 0, BAG.z);
  bag.group.rotation.y = 0.5;
  setShadows(bag.group, true);
  scene.add(bag.group);
  // 산타 선물 만들기: 가방 옆 빈 상자 + 가방 속 조각 넷
  const giftBox = createGiftBox();
  giftBox.group.position.set(GIFT_BOX.x, 0, GIFT_BOX.z);
  giftBox.group.rotation.y = -0.15;
  const BOX_SCALE = 1.45; // 산타에게 줄 선물(요정이 품에 안을 만한 크기)
  setShadows(giftBox.group, true);
  scene.add(giftBox.group);
  const scrapViews = Object.fromEntries(
    SCRAPS.map((id) => {
      const v = createScrap(id);
      v.scale.setScalar(1.3);
      v.visible = false;
      setShadows(v, true);
      scene.add(v);
      return [id, v];
    }),
  ) as Record<ScrapId, THREE.Group>;
  /** 상자 안 조각 자리(넣은 차례로) */
  const SCRAP_IN: Record<ScrapId, [number, number, number]> = { crayon: [-0.15, 0.44, -0.09], cloth: [0.14, 0.42, 0.07], ribbon: [-0.09, 0.48, 0.14], bulb: [0.17, 0.48, -0.11] };
  const lights = LIGHT_KINDS.map((k) => {
    const l = createGiftLight(k);
    l.group.visible = false;
    scene.add(l.group);
    return l;
  });
  const globe = createSnowglobe();
  globe.group.visible = false;
  globe.group.scale.setScalar(ELF_SCALE * 0.95);
  scene.add(globe.group);
  const globeOutline = createOutline(globe.group, 0.03); // 집을 수 있을 만큼 가까우면 테두리가 빛난다
  // 사진 카드(요정 손에 작은 흰 카드)
  const cards = PLAYERS.map(() => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.28), new THREE.MeshStandardMaterial({ color: '#fbf8f0' }));
    c.visible = false;
    scene.add(c);
    return c;
  });
  const rings = PLAYERS.map((_, i) => {
    const r = createTargetRing();
    (r.material as THREE.MeshBasicMaterial).color.set(ELF_LOOKS[i]!.hat);
    scene.add(r);
    return r;
  });
  const fader = createOcclusionFader(scene, camera);
  const cf = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  // 출발 준비 소품: 방울 꾸러미·고리, 썰매 날 눈덩이 둘, 빈 자루(양말 앞)
  const bells = createBells();
  bells.group.scale.setScalar(1.3);
  setShadows(bells.group, true);
  scene.add(bells.group);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16), new THREE.MeshStandardMaterial({ color: '#e2b83a', metalness: 0.7, roughness: 0.3 }));
  hook.position.set(HOOK.x, 1.3, SLEIGH.z + 1.2);
  scene.add(hook);
  const runnerSnow = RUNNER_SNOW.map((r, i) => {
    const m = snowMound(0.42, 3 + i * 5);
    m.group.position.set(r.x, 0, r.z);
    setShadows(m.group, true);
    scene.add(m.group);
    return m;
  });
  const sack = createSack();
  sack.group.position.set(SACK.x, 0, SACK.z);
  setShadows(sack.group, true);
  scene.add(sack.group);
  /** 썰매 뒤칸(자루를 실으면 놓이는 곳) */
  const SACK_SEAT = new THREE.Vector3(SLEIGH.x - 1.7, 1.05, SLEIGH.z);
  // 사진 자리 표시(요정 모자 색 원)와 꾹 누르기 막대
  const spotRings = PLAYERS.map((_, i) => {
    const r = createTargetRing();
    (r.material as THREE.MeshBasicMaterial).color.set(ELF_LOOKS[i]!.hat);
    r.visible = false;
    scene.add(r);
    return r;
  });
  const bars = PLAYERS.map(() => {
    const b = createStaminaBar();
    scene.add(b.group);
    return b;
  });
  const timerLamp = tripod.getObjectByName('timerLamp') as THREE.Mesh | undefined;

  // ── 놀이 상태 ──
  const setup: FinaleSetup = { spots: photo.elves.map((e) => ({ x: e.x, z: e.z })), santa: photo.santa, tripod: { x: photo.camera.x, z: photo.camera.z + 0.25 } };
  /** 5장: 골목에서 돌아와 배달 가방 동쪽에 선다 / 6장부터: 사진 자리 조금 앞 */
  const ARRIVE_TO = [{ x: 6.4, z: -1.4 }, { x: 7.3, z: -0.6 }, { x: 7.8, z: -1.8 }, { x: 6.9, z: -2.5 }];
  const ARRIVE_FROM = ARRIVE_TO.map((p, i) => ({ x: p.x + 6 + i * 0.6, z: p.z + 2.4 }));
  const startSpots = startChapter === 5 ? ARRIVE_TO.map((p) => ({ ...p, facing: -Math.PI / 2 - 0.4 })) : photo.elves.map((e) => ({ x: e.x, z: e.z + 0.4, facing: Math.PI }));
  const playersAt = () => PLAYERS.map((id, i) => ({ id, ...(startSpots[i] ?? startSpots[0]!) }));
  let state: FinaleState = createFinale(startChapter, playersAt(), null, setup);
  const events: FinaleEvent[] = [];
  let elapsed = 0;
  const peekAt = new Map<string, number>();
  let checkedAt = -9;
  // 빈 양말 연출: 든 요정(처음 들여다본 요정)과 친구, 시작 때 요정 자리, 끝에 선 자리, 사진기(부드럽게 따라간다), 떨어지는 보푸라기
  let stockShown = false;
  let stockPair: string[] = [];
  const stockFrom: { x: number; z: number; yaw: number }[] = [];
  const stockEnd: { x: number; z: number; facing: number }[] = [];
  const stockCam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 46, set: false };
  const lint = Array.from({ length: 5 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: '#f4eee4', transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let hungAt = -9;
  let loadedAt = -9;
  /** 산타가 보이는 자리(걸어서 따라간다) */
  const santaShown = { x: SANTA_SPOT.x, z: SANTA_SPOT.z, yaw: SANTA_SPOT.facing };
  /** 연출: 'arrive' 돌아오기, 'lights' 가방 열기, 'snap' 찰칵·사진 나눠 주기, 'deliver' 건넨 뒤(06b), null 놀이 */
  let cut: 'arrive' | 'stocking' | 'lights' | 'snap' | 'deliver' | null = null;
  let cutT = 0;
  let ui: PrologueUi | null = null;
  let opener = 'p0';
  /** 가방 연출·찰칵은 한 번만(참가자가 사건과 상태로 두 번 알아도) */
  let lightsShown = false;
  let snapShown = false;
  let finished = startChapter === 6;
  let shot = false;
  const photoCam = new THREE.PerspectiveCamera(photo.camera.fov, 4 / 3, 0.1, 700);
  photoCam.position.set(photo.camera.x, photo.camera.y, photo.camera.z);
  photoCam.lookAt(photo.camera.tx, photo.camera.ty, photo.camera.tz);
  /** 가방 연출 끝에 요정들이 선 자리(사진 놀이 시작 자리) */
  const lightsEnd: { x: number; z: number }[] = [];

  const wantIntro = startChapter === 5 && (sto.story ? !sto.introSeen(run.state.runId, 5) : !hadSave) && (!params.has('test') || params.has('intro'));
  if (wantIntro) sto.markIntro(run.state.runId, 5);
  if (wantIntro) {
    cut = 'arrive';
    ui = createPrologueUi(document);
    ui.onSkip(() => (cutT = CH5_ARRIVE.end));
  } else {
    begin();
    // 6장부터: 스노글로브는 안전 지점에(팀 시계도 holder: null)
    if (startChapter === 6) state = createFinale(6, playersAt(), null, setup);
  }

  // 여러 기기: 끊긴 요정은 멈추고 스노글로브를 그 자리에 놓는다 / 참가자는 방장 사건으로 연출을 시작한다
  // 플레이 기록(장별 조작 시간·FPS·기기) + FPS 표시
  const meter = createPlayMeter({ chapterId: startChapter, run, players: PLAYERS.length, role: net?.role ?? 'local', quality: () => quality, showFps: (f, q) => settings.setFps(f, q) });
  net?.onPresence((id, on) => (state = on ? playerBack(state, id) : playerGone(state, id)));
  net?.onEvents((evs) => {
    for (const e of evs as FinaleEvent[]) onEvent(e);
  });

  const idle: SewingInput = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
  const shown = new Map<string, { x: number; z: number; yaw: number }>();
  const follow = (id: string, x: number, z: number, yaw: number, k: number) => {
    let v = shown.get(id);
    if (!v || Math.hypot(v.x - x, v.z - z) > 3) {
      v = { x, z, yaw };
      shown.set(id, v);
      return v;
    }
    v.x += (x - v.x) * k;
    v.z += (z - v.z) * k;
    const d = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
    v.yaw += d * k;
    return v;
  };
  const ez = (x: number) => {
    const k = Math.min(1, Math.max(0, x));
    return k * k * (3 - 2 * k);
  };
  const yawTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
  const lerpP = (a: { x: number; z: number }, b: { x: number; z: number }, k: number) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
  const placeSanta = (p: { x: number; z: number }, yaw: number) => {
    santa.root.position.set(p.x, 0, p.z);
    santa.root.rotation.set(0, yaw, 0);
  };
  let acc = 0;
  let last = performance.now();
  applyQuality();

  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000;
    last = now;
    meter.frame(raw);
    if (auto.feed(raw)) applyQuality();
    const frame = Math.min(raw, 0.25);
    run.frame(now);
    elapsed += frame;
    if (cut !== null) {
      if (guest) net!.sendIntent(IDLE_INTENT);
      else net?.publish(startChapter, state);
    }
    if (cut === 'arrive') {
      cutT += frame;
      drawArrive(frame);
      if (cutT >= CH5_ARRIVE.end) {
        cut = null;
        ui?.dispose();
        ui = null;
        document.body.classList.remove('cutscene');
        begin();
        snapCamera = true;
      }
      return;
    }
    if (cut === 'deliver') {
      cutT += frame;
      drawEnding(frame);
      return;
    }
    if (guest) state = net!.remote<FinaleState>() ?? state;
    if (cut === 'stocking') {
      cutT += frame;
      // 참가자: 방장이 이미 가방을 열었으면 따라 끝낸다
      if (guest && (state.opened || state.chapter === 6)) cutT = Math.max(cutT, CH5_STOCKING.end);
      drawStocking(frame);
      if (cutT >= CH5_STOCKING.end) {
        cut = null;
        for (const m of lint) m.visible = false;
        document.body.classList.remove('cutscene');
        // 연출에서 선 자리 그대로 놀이를 잇는다(방장만, 참가자는 방장 상태를 받는다)
        if (!guest) state = { ...state, players: state.players.map((p, i) => (stockEnd[i] ? { ...p, ...stockEnd[i]! } : p)) };
        for (const [i, p] of stockEnd.entries()) if (p) shown.set(PLAYERS[i]!, { x: p.x, z: p.z, yaw: p.facing });
      }
      return;
    }
    if (cut === 'lights') {
      cutT += frame;
      // 참가자: 방장 연출이 이미 끝났으면(사진 놀이를 하거나 6장) 따라 끝낸다(느린 기기가 뒤처지지 않게)
      if (guest && (state.chapter === 6 || state.timer !== null || state.shot)) cutT = Math.max(cutT, CH5_LIGHTS.end);
      drawLights(frame);
      if (cutT >= CH5_LIGHTS.end) {
        cut = null;
        document.body.classList.remove('cutscene');
        // 연출에서 선 자리 그대로 사진 놀이를 시작한다(방장만 판정, 참가자는 방장 상태를 받는다)
        if (!guest) state = { ...state, players: state.players.map((p, i) => (lightsEnd[i] ? { ...p, ...lightsEnd[i]!, facing: Math.PI } : p)) };
        snapCamera = true;
      }
      return;
    }
    if (cut === 'snap') {
      cutT += frame;
      if (guest && state.chapter === 6) cutT = Math.max(cutT, CH5_SNAP.end);
      drawSnap(frame);
      if (cutT >= CH5_SNAP.end) finishCh5();
      return;
    }
    acc += frame;
    const live = run.canPlay && cut === null;
    const i1 = mergeIntents(k1.sample(), controls.touch.sample());
    if (guest) {
      // 참가자: 입력만 보내고 방장 상태를 그린다(연출 중이 아닐 때)
      net!.sendIntent(live ? i1 : IDLE_INTENT);
      // 사건을 놓쳤어도(잠깐 끊김) 방장 상태로 연출을 시작한다(가방·찰칵은 5장에서만, 건네기는 6장)
      const holder = state.opener ?? run.state.snowglobe?.holder ?? state.players[0]!.id;
      if (state.chapter === 5 && state.opened && !lightsShown) onEvent({ type: 'opened', playerId: holder } as FinaleEvent);
      else if (state.chapter === 5 && state.shot) onEvent({ type: 'shot' } as FinaleEvent);
      else if (state.chapter === 6 && !finished) finishCh5();
      else if (state.delivered) onEvent({ type: 'deliver', playerId: holder } as FinaleEvent);
      acc = 0;
      drawPlay(frame);
      return;
    }
    let inputs: Record<string, SewingInput> = net
      ? net.inputs(i1, live)
      : live
        ? { p0: toSewingInput(i1), p1: toSewingInput(k2.sample()) }
        : { p0: idle, p1: idle };
    while (acc >= SIM_DT) {
      const r = step(state, inputs, SIM_DT);
      state = r.state;
      for (const e of r.events) onEvent(e);
      net?.emit(r.events);
      inputs = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { ...v, actionDown: false }]));
      acc -= SIM_DT;
    }
    net?.publish(startChapter, state);
    drawPlay(frame);
  });

  function onEvent(e: FinaleEvent): void {
    sfxEvent(e);
    events.push(e);
    if (e.type === 'peek') {
      peekAt.set(e.playerId, elapsed);
      elves[PLAYERS.indexOf(e.playerId)]?.act?.('Interact', { once: true });
    }
    if (e.type === 'stockingChecked') {
      checkedAt = elapsed;
      if (!stockShown && state.chapter === 5 && cut === null) startStocking();
    }
    if (e.type === 'hung') hungAt = elapsed;
    if (e.type === 'loaded') loadedAt = elapsed;
    if (e.type === 'opened' && !lightsShown) {
      lightsShown = true;
      opener = e.playerId;
      cut = 'lights';
      cutT = 0;
      document.body.classList.add('cutscene');
    }
    if (e.type === 'shot' && !snapShown) {
      snapShown = true;
      shot = false;
      cut = 'snap';
      cutT = 0;
      ui ??= createPrologueUi(document);
      ui.onSkip(() => (cutT = Math.max(cutT, CH5_SNAP.end)));
      document.body.classList.add('cutscene');
    }
    if (e.type === 'take') run.dispatch({ type: 'takeSnowglobe', at: performance.now(), ...metaFor(e.playerId) });
    if (e.type === 'deliver' && cut !== 'deliver') {
      run.dispatch({ type: 'deliver', at: performance.now(), ...metaFor(e.playerId) });
      cut = 'deliver';
      cutT = 0;
      giver = e.playerId;
      startEnding();
      document.body.classList.add('cutscene');
    }
  }

  /** 5장 끝: 사진을 나눠 받은 뒤 팀 시계 openBag(5장 완료) → 6장(스노글로브는 연 요정 손에, 산타는 썰매 앞으로) */
  function finishCh5(): void {
    if (finished) return;
    finished = true;
    cut = null;
    ui?.dispose();
    ui = null;
    document.body.classList.remove('cutscene');
    const who = state.opener ?? opener;
    if (!run.state.snowglobe) run.dispatch({ type: 'openBag', at: performance.now(), ...metaFor(who) });
    if (run.state.phase === 'cutscene') run.dispatch({ type: 'cutsceneDone', at: performance.now() });
    if (!guest) {
      const away = state.players.filter((p) => !p.connected).map((p) => p.id);
      const holder = state.globe ? state.globe.holder : who;
      state = createFinale(6, state.players.map((p) => ({ id: p.id, x: p.x, z: p.z, facing: p.facing })), holder, setup);
      for (const id of away) state = playerGone(state, id);
    }
    snapCamera = true;
  }

  /** 산타: 서 있을 자리로 걸어간다(놀이 중). 반환: 걷는 중 */
  function walkSanta(frame: number, to: { x: number; z: number }, faceIdle: number): boolean {
    const dx = to.x - santaShown.x, dz = to.z - santaShown.z;
    const d = Math.hypot(dx, dz);
    const stepLen = Math.min(d, frame * 2.2);
    if (d > 3 && snapCamera) {
      santaShown.x = to.x;
      santaShown.z = to.z;
    } else if (d > 0.02) {
      santaShown.x += (dx / d) * stepLen;
      santaShown.z += (dz / d) * stepLen;
    }
    const moving = d > 0.05;
    const want = moving ? Math.atan2(dx, dz) : faceIdle;
    const dy = Math.atan2(Math.sin(want - santaShown.yaw), Math.cos(want - santaShown.yaw));
    santaShown.yaw += dy * Math.min(1, frame * 5);
    placeSanta(santaShown, santaShown.yaw);
    return moving;
  }

  const herd = createHerd(models, scene, { a: herdAt('a'), b: herdAt('b') });
  /** 루돌프(모든 장면 함께): 고삐를 매면 썰매 앞으로 걸어가 선다. 매는 중엔 매는 요정을 본다 */
  function drawReindeer(frame: number): void {
    for (const id of RUDOLPH_IDS) {
      const reined = state.reined.includes(id);
      const reiner = Object.entries(state.hold).find(([, h]) => h.kind === 'rein' && h.key === id);
      const rp = reiner ? state.players.find((p) => p.id === reiner[0]) : undefined;
      const moving = herd.walk(id, rudolphAt(state, id), frame, {
        facing: reined ? RUDOLPH_HITCH[id].facing : RUDOLPH_GRAZE[id].facing,
        face: rp,
        idle: rp ? 'Idle' : reined ? (Math.floor(elapsed / 6) % 3 === 1 ? 'Idle_2' : 'Idle') : grazeClip(elapsed, id),
      });
      herd.tie(id, reined, reined && !moving ? NOSE[id] : undefined);
    }
    herd.update(frame);
  }

  /** 출발 준비 소품(놀이·연출 함께) */
  function drawPrepProps(): void {
    const ch5 = state.chapter === 5;
    if (cut !== 'lights' || cutT < CH5_LIGHTS.stocking[0]) {
      stocking.group.position.set(STOCKING.x, 0, STOCKING.z);
      stocking.group.rotation.set(-0.12, 0.2, 0);
      stocking.group.scale.setScalar(1);
    }
    // 방울: 바닥 → 든 요정 손 → 고리에 걸려 흔들
    const it = state.items.find((i) => i.id === 'bells');
    if (!ch5 || state.bellsHung) {
      bells.group.position.set(HOOK.x, 1.22, SLEIGH.z + 1.26);
      bells.group.rotation.set(0, 0, 0);
      bells.setHung(1);
      const since = elapsed - hungAt;
      bells.ring(elapsed, since < 2 ? (1 - since / 2) * 1.2 : 0.06);
    } else if (it && !it.carriedBy) {
      bells.group.position.set(it.x, 0, it.z);
      bells.group.rotation.set(0, 0.6, 0);
      bells.setHung(0);
    }
    hook.visible = true;
    // 썰매 날 눈덩이: 털면 줄어든다(털고 있으면 떨린다)
    RUNNER_SNOW.forEach((r, i) => {
      const done = !ch5 || state.brushed.includes(r.id);
      const h = Object.entries(state.hold).find(([, v]) => v.kind === 'brush' && v.key === r.id);
      const k = done ? 0 : 1 - 0.7 * (h ? holdProgress(state, h[0]) ?? 0 : 0);
      runnerSnow[i]!.set(k, h ? elapsed : 0);
      runnerSnow[i]!.group.visible = k > 0.02;
    });
    // 빈 자루: 함께 누르면 들썩 → 실으면 썰매 뒤칸으로 날아가 둥글게
    if (ch5 && !state.sackLoaded) {
      sack.group.position.set(SACK.x, 0, SACK.z);
      sack.group.rotation.y = 0.4;
      sack.set(state.lift / PREP_HOLD.lift, 0);
    } else {
      const k = !ch5 ? 1 : ez((elapsed - loadedAt) / 0.9);
      const from = new THREE.Vector3(SACK.x, 0, SACK.z);
      const p = from.clone().lerp(SACK_SEAT, k);
      p.y += Math.sin(k * Math.PI) * 1.4;
      sack.group.position.copy(p);
      sack.group.rotation.set(0, 0.4 + k * 1.2, 0);
      sack.set(0, 0.5 * k);
    }
  }

  // ── 놀이 화면 ──
  function drawPlay(frame: number): void {
    const kf = 1 - Math.exp(-frame * 22);
    let mine: FinaleAction = { kind: 'none' };
    let theirs: FinaleAction = { kind: 'none' }; // 한 키보드 2인: 2P(방향키) 행동
    const stage = state.chapter === 5 ? stageOf(state) : 'done';
    // 산타: 준비 중엔 썰매 앞(요정들을 본다) → 빈 양말을 본 뒤 썰매 뒤로 가서 날을 살핀다 → 사진 자리
    const to = santaAt(state);
    const away = to === SANTA_AWAY;
    const sMoving = walkSanta(frame, to, away ? SANTA_AWAY.facing : stage === 'photo' ? photo.santa.facing : SANTA_SPOT.facing);
    if (away && !sMoving) santa.act?.('Inspect');
    else santa.act?.(null);
    santa.look?.(0);
    santa.animate(elapsed, sMoving, { carry: 'none', act: 0, tired: false });
    globeOutline.set(null);
    drawPrepProps();
    drawReindeer(frame);
    state.players.forEach((p, i) => {
      const e = elves[i]!;
      let yaw = p.facing;
      // 빈 양말을 둘 다 들여다본 순간: 두 요정의 눈이 마주친다
      const pair = state.peeked.slice(0, 2);
      if (elapsed - checkedAt < 1.4 && pair.length === 2 && pair.includes(p.id)) {
        const o = state.players.find((q) => q.id === pair.find((id) => id !== p.id))!;
        yaw = yawTo(p, o);
      }
      const h = state.hold[p.id];
      if (h?.kind === 'wrap') yaw = yawTo(p, GIFT_BOX);
      else if (h) yaw = yawTo(p, h.kind === 'hang' ? HOOK : h.kind === 'lift' ? SACK : h.kind === 'rein' ? herd.shown[h.key as RudolphId] : RUNNER_SNOW.find((r) => r.id === h.key)!);
      const ps = follow(p.id, p.x, p.z, yaw, kf);
      e.root.position.set(ps.x, 0, ps.z);
      e.root.rotation.y = ps.yaw;
      const holdingGlobe = state.chapter === 6 && state.globe?.holder === p.id;
      const holdingBells = state.items.some((it) => it.carriedBy === p.id) || SCRAPS.some((id) => state.craft.scraps[id] === p.id);
      e.animate(elapsed, p.moving, { carry: holdingGlobe || holdingBells ? 'light' : 'none', act: 0, tired: false, span: holdingGlobe ? 0.4 : holdingBells ? 0.5 : undefined });
      if (h) e.act?.(HOLD_CLIP[h.kind].clip, { speed: HOLD_CLIP[h.kind].speed });
      else e.act?.(null);
      e.root.updateMatrixWorld(true);
      if (holdingGlobe) {
        globe.group.visible = true;
        placeOnHands(globe.group, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, ps, ELF_SCALE);
        globe.group.scale.setScalar(ELF_SCALE * 0.95);
      }
      if (holdingBells) placeOnHands(bells.group, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, ps, ELF_SCALE);
      // 5장 사진 놀이: 연 요정은 스노글로브를 등 뒤에 숨기고 있다
      if (state.chapter === 5 && state.opened && state.globe?.holder === p.id) {
        globe.group.visible = true;
        globe.group.position.set(ps.x - Math.sin(ps.yaw) * 0.32, 0.62 * ELF_SCALE, ps.z - Math.cos(ps.yaw) * 0.32);
        globe.group.rotation.set(0, ps.yaw, 0);
        globe.group.scale.setScalar(ELF_SCALE * 0.7);
      }
      // 꾹 누르기 막대
      const prog = holdProgress(state, p.id);
      bars[i]!.group.position.set(ps.x, 1.75 * ELF_SCALE, ps.z);
      bars[i]!.set(prog ?? 0, false, prog !== null, ELF_LOOKS[i]!.hat);
      const a = run.canPlay ? planAction(state, p.id) : ({ kind: 'none' } as const);
      if (p.id === ME) mine = a;
      if (!net && p.id === 'p1') theirs = a;
      const ring = rings[i]!;
      const runner = a.kind === 'hold' && a.hold === 'brush' ? RUNNER_SNOW.find((r) => r.id === a.key) : undefined;
      const bellsAt = state.items.find((it) => it.carriedBy === null);
      const tgt =
        a.kind === 'peek' ? STOCKING
        : a.kind === 'takeScrap' ? BAG
        : a.kind === 'putScrap' ? GIFT_BOX
        : a.kind === 'pull' ? WRAP_SIDES[a.side]
        : a.kind === 'notYet' ? (stage === 'craft' ? GIFT_BOX : BAG)
        : a.kind === 'deliver' ? SANTA_SPOT
        : a.kind === 'take' && state.globe ? state.globe
        : a.kind === 'pick' && bellsAt ? bellsAt
        : a.kind === 'hold' && a.hold === 'wrap' ? WRAP_SIDES[a.key as 'L' | 'R']
        : a.kind === 'hold' ? (a.hold === 'hang' ? HOOK : a.hold === 'lift' ? SACK : a.hold === 'rein' ? herd.shown[a.key as RudolphId] : runner ?? null)
        : a.kind === 'timer' ? state.tripod
        : null;
      ring.visible = !!tgt && !h;
      if (a.kind === 'take' && !globeOutline.group.visible) globeOutline.set(ELF_LOOKS[i]!.hat);
      if (tgt) ring.position.set(tgt.x, 0.03 + i * 0.005, tgt.z);
      ring.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.06);
      // 사진 자리(사진 놀이 동안): 내 자리에 서면 원이 커진다
      const spot = state.spots[i];
      const sr = spotRings[i]!;
      sr.visible = stage === 'photo' && !!spot && p.connected;
      if (spot) {
        const on = Math.hypot(p.x - spot.x, p.z - spot.z) <= 0.75;
        sr.position.set(spot.x, 0.025, spot.z);
        sr.scale.setScalar(on ? 1.35 : 1 + Math.sin(elapsed * 4 + i) * 0.08);
      }
    });
    if (stage === 'photo' && !state.globe) globe.group.visible = false;
    for (let i = state.players.length; i < spotRings.length; i++) spotRings[i]!.visible = false;
    // 스노글로브(6장): 아무도 안 들었으면 안전 지점 바닥에
    if (state.chapter === 6 && state.globe && !state.globe.holder) {
      globe.group.visible = true;
      globe.group.position.set(state.globe.x, 0, state.globe.z);
      globe.group.rotation.set(0, 0, 0);
      globe.group.scale.setScalar(ELF_SCALE * 0.95);
    } else if (!state.globe) globe.group.visible = false;
    globe.update(elapsed, 0);
    // 삼각대 예약 불빛: 남은 시간이 줄수록 빨리
    const left = timerLeft(state);
    const lampOn = left !== null && timerBlinkOn(left * 7);
    if (timerLamp) (timerLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = lampOn ? 3 : 0;
    // 양말: 들여다볼 때 입구가 벌어졌다가 오므라든다
    let open = 0;
    for (const t of peekAt.values()) {
      const d = elapsed - t;
      if (d >= 0 && d < 1.8) open = Math.max(open, Math.sin(Math.min(1, d / 1.8) * Math.PI));
    }
    stocking.setOpen(open);
    const crafting = stage === 'craft';
    bag.setOpen(crafting && SCRAPS.some((id) => state.craft.scraps[id] === 'bag') ? 0.8 : 0);
    drawGift(crafting);
    controls.update(iconOf(mine));
    if (!net) controls.update2(iconOf(theirs), 'Enter', [ELF_LOOKS[0]!.hat, ELF_LOOKS[1]!.hat] as const);
    // 카메라: 요정들 + 지금 할 일(준비: 썰매 옆면 / 가방 / 사진: 삼각대와 자리 / 6장: 산타)
    const pts: Pt[] = state.players.filter((p) => p.connected).map((p) => ({ x: p.x, z: p.z }));
    let focus: Pt = SANTA_SPOT;
    if (state.chapter === 5) {
      if (stage === 'prep') focus = { x: SLEIGH.x - 0.6, z: SLEIGH.z + 2.6 };
      else if (stage === 'craft') focus = { x: (BAG.x + GIFT_BOX.x) / 2, z: GIFT_BOX.z };
      else {
        focus = { x: (state.tripod.x + photo.santa.x) / 2, z: (state.tripod.z + photo.santa.z) / 2 };
        pts.push(state.tripod, ...state.spots);
      }
    }
    let want = frameFor(pts, focus, aspect, CAMERA_YAW, CAMERA_PITCH);
    const held = deadZone(camTarget, want);
    want = { ...want, x: held.x, z: held.z, viewH: stage === 'craft' ? Math.max(7.5, want.viewH * 0.6) : Math.max(want.viewH, 11) }; // 선물 만들기는 가까이(상자·조각·리본이 보이게)
    const k = snapCamera ? 1 : 1 - Math.exp(-frame * 3);
    const kz = snapCamera ? 1 : 1 - Math.exp(-frame * (want.viewH > viewH ? 4 : 1.2));
    snapCamera = false;
    camTarget.x += (Math.max(FINALE_BOUNDS.minX, Math.min(FINALE_BOUNDS.maxX, want.x)) - camTarget.x) * k;
    camTarget.z += (Math.max(FINALE_BOUNDS.minZ, Math.min(FINALE_BOUNDS.maxZ, want.z)) - camTarget.z) * k;
    const nextH = viewH + (want.viewH - viewH) * kz;
    if (Math.abs(nextH - viewH) > 1e-3) {
      viewH = nextH;
      applyView();
    }
    camera.position.copy(camTarget).add(camOffset);
    camera.lookAt(camTarget);
    light.follow(camTarget.x, camTarget.z, viewH * aspect, viewH / Math.sin(CAMERA_PITCH));
    snow.update(frame, camTarget.x, camTarget.z, viewH * 1.3);
    marks.update(
      state.players.map((p, i) => {
        const ps = shown.get(p.id) ?? p;
        const v = new THREE.Vector3(ps.x, 0.7 * ELF_SCALE, ps.z).project(camera);
        return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight, color: ELF_LOOKS[i]!.hat };
      }),
      host.clientWidth,
      host.clientHeight,
    );
    const fpts: THREE.Vector3[] = [];
    for (const p of state.players) fpts.push(new THREE.Vector3(p.x, 0.5 * ELF_SCALE, p.z), new THREE.Vector3(p.x, 1.05 * ELF_SCALE, p.z));
    fader.update(fpts, frame);
    elves.forEach((e, i) => (e.root.visible ? tracks.walk(`p${i}`, e.root.position.x, e.root.position.z, false) : tracks.forget(`p${i}`)));
    renderer.render(scene, camera);
  }

  /** 산타 선물: 상자(놀이 중 모습)와 조각(가방 속·든 요정 손·상자 안) */
  function drawGift(crafting: boolean): void {
    const c = state.craft;
    giftBox.group.visible = crafting;
    giftBox.group.scale.setScalar(BOX_SCALE);
    const need = state.players.filter((p) => p.connected).length >= 2 ? 2 : 1;
    giftBox.set({ wrap: c.wrap / CRAFT.wrap, crumpled: c.crumpled, bow: c.bow, ribbon: c.pulls.length / need, glow: 0, lid: 0 });
    drawScraps(c.wrap / CRAFT.wrap);
  }
  function drawScraps(wrapK: number): void {
    for (const id of SCRAPS) {
      const v = scrapViews[id];
      const where = state.craft.scraps[id];
      if (where === 'bag') {
        v.visible = false;
        continue;
      }
      if (where === 'box') {
        const [x, y, z] = SCRAP_IN[id];
        v.visible = wrapK < 0.95;
        v.position.set(GIFT_BOX.x + x, y, GIFT_BOX.z + z);
        v.rotation.set(0, x * 6, 0);
        continue;
      }
      const i = PLAYERS.indexOf(where);
      const e = elves[i];
      if (!e) continue;
      v.visible = true;
      e.root.updateMatrixWorld(true);
      const ps = { x: e.root.position.x, z: e.root.position.z, yaw: e.root.rotation.y };
      placeOnHands(v, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, ps, ELF_SCALE);
    }
  }

  // ── 빈 양말: 들어 올려 → 들여다보고 → 거꾸로 흔들어도 텅 → 눈이 마주침 → 산타를 본다 → 제자리에 ──
  function startStocking(): void {
    stockShown = true;
    cut = 'stocking';
    cutT = 0;
    stockCam.set = false;
    document.body.classList.add('cutscene');
    const order = [...state.peeked, ...[...peekAt.keys()].filter((id) => !state.peeked.includes(id))];
    stockPair = order.length ? order.slice(0, 2) : [ME];
    stockEnd.length = 0;
    stockFrom.length = 0;
    elves.forEach((e) => stockFrom.push({ x: e.root.position.x, z: e.root.position.z, yaw: e.root.rotation.y }));
  }

  function drawStocking(frame: number): void {
    const t = cutT;
    const C = CH5_STOCKING;
    const beat = stockingBeat(t);
    for (const r of rings) r.visible = false;
    for (const r of spotRings) r.visible = false;
    for (const b of bars) b.set(0, false, false);
    controls.update('none');
    drawPrepProps();
    drawReindeer(frame);
    // 산타: 썰매 앞코 너머로 걸어가 등을 돌리고 날을 살핀다(허리를 두드린다)
    const sMoving = walkSanta(frame, SANTA_AWAY, SANTA_AWAY.facing);
    santa.act?.(sMoving ? null : 'Inspect');
    santa.look?.(0);
    santa.animate(elapsed, sMoving, { carry: 'none', act: 0, tired: false });
    const S = STOCKING;
    const aSpot = { x: S.x + 0.2, z: S.z + 0.95 };
    const bSpot = { x: S.x + 0.85, z: S.z + 0.25 }; // 사진기에서 보아 든 요정 오른쪽 뒤(앞을 가리지 않게)
    const ia = Math.max(0, PLAYERS.indexOf(stockPair[0]!));
    const ib = stockPair[1] ? PLAYERS.indexOf(stockPair[1]) : -1;
    const santaP = { x: santaShown.x, z: santaShown.z };
    const toCam = { x: 0.82, z: 0.57 }; // 사진기 쪽(남동: 가운데 트리를 피한다)
    // 양말 자세: 바닥(처음 자리) → 손에(위로 들어 가슴 앞) → 기울여 입구를 보인다 → 거꾸로 흔든다 → 축 늘어뜨린다 → 제자리
    const sc = 0.62;
    const hold = { x: aSpot.x + toCam.x * 0.34, z: aSpot.z + toCam.z * 0.34 };
    const handY = 0.7 * ELF_SCALE;
    const lift = ez(seg(t, C.lift));
    const tilt = ez(seg(t, [C.peek[0], C.peek[0] + 0.5])) * (1 - ez(seg(t, [C.shake[0], C.shake[0] + 0.35])));
    const flip = ez(seg(t, [C.shake[0], C.shake[0] + 0.45])) * (1 - ez(seg(t, [C.shake[1] - 0.35, C.shake[1]])));
    const shaking = t > C.shake[0] + 0.45 && t < C.shake[1] - 0.35;
    const put = ez(seg(t, [C.back[0] + 0.3, C.back[1]]));
    const held = lift * (1 - put);
    const grip = new THREE.Vector3(hold.x, handY + 0.12 * flip + (shaking ? Math.abs(Math.sin(t * 17)) * 0.07 : 0), hold.z);
    // 손에 든 자세(손이 목을 쥔다): 목(1.04) 가운데가 손에. 거꾸로면 발끝이 손에 오도록 위로
    const qHeld = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.75 * tilt, Math.atan2(toCam.x, toCam.z) - 0.25, (shaking ? Math.sin(t * 17) * 0.18 : 0) + Math.PI * flip, 'YXZ'));
    const anchor = new THREE.Vector3(0.12, 1.04 - 0.7 * flip, 0).multiplyScalar(sc).applyQuaternion(qHeld);
    const heldPos = grip.clone().sub(anchor);
    const qGround = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.2, 0));
    const groundPos = new THREE.Vector3(S.x, 0, S.z);
    stocking.group.position.copy(groundPos).lerp(heldPos, held);
    stocking.group.quaternion.copy(qGround).slerp(qHeld, held);
    stocking.group.scale.setScalar(1 + (sc - 1) * held);
    stocking.setOpen(Math.max(ez(seg(t, [C.peek[0], C.peek[0] + 0.6])) * (1 - ez(seg(t, [C.eyes[0], C.eyes[0] + 0.8]))) , 0.25 * ez(seg(t, C.eyes)) * (1 - put)));
    stocking.group.updateMatrixWorld(true);
    const mouth = stocking.mouth.getWorldPosition(new THREE.Vector3());
    // 보푸라기: 흔들 때 입구에서 몇 올 떨어져 천천히 내려앉는다(그 밖엔 아무것도 없다)
    lint.forEach((m, i) => {
      const t0 = C.shake[0] + 0.7 + i * 0.22;
      const d = t - t0;
      m.visible = d > 0 && d < 3.2;
      if (!m.visible) return;
      const fall = Math.min(1, d / 2.6);
      m.position.set(mouth.x + Math.sin(d * 2.2 + i) * 0.12 + (i - 2) * 0.03, Math.max(0.02, mouth.y - fall * mouth.y), mouth.z + Math.cos(d * 1.7 + i * 2) * 0.08);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.min(1, (3.2 - d) / 0.8);
    });
    if (Math.abs(t - (C.shake[0] + 0.5)) < frame) playSfx('drop');
    // 요정들
    const close = ez(seg(t, C.close));
    elves.forEach((e, i) => {
      const from = stockFrom[i] ?? { x: e.root.position.x, z: e.root.position.z, yaw: e.root.rotation.y };
      const isA = i === ia;
      const isB = i === ib;
      const target = isA ? aSpot : isB ? (t < C.eyes[0] ? { x: bSpot.x + 0.45, z: bSpot.z - 0.05 } : bSpot) : { x: from.x, z: from.z };
      const kb = isB ? ez(seg(t, [C.eyes[0], C.eyes[0] + 0.7])) : 0;
      const p = isB ? lerpP(lerpP(from, { x: bSpot.x + 0.45, z: bSpot.z - 0.05 }, close), bSpot, kb) : lerpP(from, target, close);
      const moving = (close > 0 && close < 1) || (kb > 0 && kb < 1);
      let yaw = moving ? yawTo(from, target) : yawTo(p, S);
      if (isA) {
        if (t >= C.lift[0]) yaw = yawTo(p, { x: p.x + toCam.x, z: p.z + toCam.z });
        if (t >= C.peek[0] && t < C.shake[0]) yaw = yawTo(p, { x: p.x + toCam.x - 0.3, z: p.z + toCam.z + 0.2 });
      }
      if (isB && t >= C.lift[0]) yaw = yawTo(p, hold);
      if (t >= C.eyes[0] + 0.5 && t < C.santa[0] && ib >= 0 && (isA || isB)) yaw = yawTo(p, isA ? bSpot : aSpot); // 눈이 마주친다
      if (t >= C.santa[0] && t < C.back[0]) yaw = yawTo(p, santaP); // 썰매 너머 산타를 본다
      if (isA && t >= C.back[0]) yaw = yawTo(p, S);
      if (!isA && !isB && t >= C.lift[0]) yaw = t >= C.santa[0] && t < C.back[0] ? yawTo(p, santaP) : yawTo(p, hold);
      e.root.position.set(p.x, 0, p.z);
      e.root.rotation.set(0, yaw, 0);
      e.look?.(isA && t >= C.peek[0] && t < C.shake[0] ? 0.6 : isB && t >= C.peek[0] && t < C.eyes[0] ? 0.35 : t >= C.eyes[0] && t < C.santa[0] ? 0.25 : 0);
      e.animate(elapsed, moving, { carry: isA && held > 0.3 ? 'light' : 'none', act: 0, tired: false, span: 0.35 });
      e.act?.(null);
      stockEnd[i] = { x: p.x, z: p.z, facing: yaw };
    });
    // 사진기(트리에 가리지 않게 모두 남동쪽에서): 양말 앞 → 위에서 입구 속 → 흔드는 요정 → 둘의 눈 → 높이서 썰매 너머 산타 → 넓게
    const want = new THREE.Vector3();
    const look = new THREE.Vector3();
    const D = { x: toCam.x, z: toCam.z };
    let fov = 44;
    if (beat === 'close' || beat === 'lift') {
      want.set(S.x + D.x * 3.0 + 0.2, 1.3, S.z + D.z * 3.0);
      look.set(S.x + 0.35, 0.6 + 0.25 * lift, S.z + 0.45);
    } else if (beat === 'peek') {
      want.set(mouth.x + D.x * 0.6, mouth.y + 1.0, mouth.z + D.z * 0.6);
      look.copy(mouth);
      fov = 36;
    } else if (beat === 'shake') {
      want.set(aSpot.x + D.x * 2.5, 1.1, aSpot.z + D.z * 2.5);
      look.set(aSpot.x, 0.72, aSpot.z);
    } else if (beat === 'eyes') {
      const m = ib >= 0 ? lerpP(aSpot, bSpot, 0.5) : aSpot;
      want.set(m.x + D.x * 2.6, 1.05, m.z + D.z * 2.6);
      look.set(m.x, 0.75, m.z);
      fov = 40;
    } else if (beat === 'santa') {
      // 두 요정 뒷모습 너머로, 썰매 뒤에서 등을 돌린 산타
      const m = ib >= 0 ? lerpP(aSpot, bSpot, 0.5) : aSpot;
      want.set(m.x + 0.6, 2.9, m.z + 3.4);
      look.set((m.x + santaP.x) / 2 + 0.4, 1.0, (m.z + santaP.z) / 2);
      fov = 50;
    } else {
      want.set(S.x + D.x * 4.2 + 0.4, 2.3, S.z + D.z * 4.2);
      look.set(S.x + 0.6, 0.6, S.z + 0.6);
      fov = 46;
    }
    if (!stockCam.set) {
      stockCam.pos.set(S.x + 4.6, 3.2, S.z + 3.6);
      stockCam.look.set(S.x + 0.4, 0.6, S.z + 0.6);
      stockCam.set = true;
    }
    const kc = 1 - Math.exp(-frame * 3.2);
    stockCam.pos.lerp(want, kc);
    stockCam.look.lerp(look, kc);
    stockCam.fov += (fov - stockCam.fov) * kc;
    cine.position.copy(stockCam.pos);
    cine.lookAt(stockCam.look);
    cine.fov = stockCam.fov;
    cine.aspect = aspect;
    cine.updateProjectionMatrix();
    snow.update(frame, S.x, S.z, 14);
    renderer.render(scene, cine);
  }

  // ── ① 돌아오기: 산타가 빈 자루를 혼자 못 싣는다 → 허리를 펴고 썰매를 둘러본다 → 요정들에게 손을 흔든다 ──
  function drawArrive(frame: number): void {
    const t = cutT;
    const A = CH5_ARRIVE;
    for (const r of rings) r.visible = false;
    for (const b of bars) b.set(0, false, false);
    controls.update('none');
    drawPrepProps();
    drawReindeer(frame);
    // 요정들: 골목에서 돌아와 배달 가방 동쪽에 선다
    state.players.forEach((_p, i) => {
      const e = elves[i]!;
      const from = ARRIVE_FROM[i % ARRIVE_FROM.length]!;
      const to = ARRIVE_TO[i % ARRIVE_TO.length]!;
      const k = ez(seg(t, [A.arrive[0] + i * 0.3, A.arrive[1]]));
      const pp = lerpP(from, to, k);
      const moving = k > 0 && k < 1;
      const yaw = moving ? yawTo(from, to) : yawTo(to, santa.root.position);
      e.root.position.set(pp.x, 0, pp.z);
      e.root.rotation.set(0, yaw, 0);
      e.animate(elapsed, moving, { carry: 'none', act: 0, tired: false });
      e.act?.(null);
    });
    // 산타: 자루 동쪽에서 들어 올리려다(들썩) → 내려놓고 허리를 편다 → 썰매 앞 자리로 걸어가 손을 흔든다
    const tugAt = { x: SACK.x + 0.95, z: SACK.z + 0.25 };
    let sp = tugAt;
    let syaw = yawTo(tugAt, SACK);
    let moving = false;
    let carry: 'heavy' | 'none' = 'none';
    let act = 0;
    santa.act?.(null);
    if (t < A.drop) {
      carry = 'heavy';
      sack.set(Math.min(1, t / A.drop) * (0.5 + 0.5 * Math.sin(t * 9)), 0);
    } else if (t < A.look[0]) {
      santa.act?.('Inspect');
      act = 0;
    } else if (t < A.look[1]) {
      const k = ez(seg(t, [A.look[0], A.look[1] - 0.4]));
      sp = lerpP(tugAt, SANTA_SPOT, k);
      moving = k > 0 && k < 1;
      syaw = moving ? yawTo(tugAt, SANTA_SPOT) : yawTo(SANTA_SPOT, HOOK);
    } else {
      sp = SANTA_SPOT;
      syaw = yawTo(SANTA_SPOT, ARRIVE_TO[0]!);
      if (t >= A.wave[0] && t < A.wave[1]) santa.act?.('Wave');
    }
    placeSanta(sp, syaw);
    santaShown.x = sp.x;
    santaShown.z = sp.z;
    santaShown.yaw = syaw;
    santa.look?.(t < A.look[0] ? 0.3 : 0);
    santa.animate(elapsed, moving, { carry, act, tired: false });
    // 사진기: 썰매 옆면 앞 남동쪽에서 산타·자루·썰매(떨어진 방울·얼어붙은 날)
    const midX = (SACK.x + SANTA_SPOT.x) / 2;
    const mz = SACK.z + 0.4;
    const k = ez(seg(t, [A.arrive[0], A.end]));
    cine.position.set(midX + 3.4 + 1.6 * k, 3.4 + 0.6 * k, mz + 9.0 + 1.2 * k);
    cine.lookAt(midX + 0.6 * k, 1.4, mz - 0.8);
    cine.fov = 46;
    cine.aspect = aspect;
    cine.updateProjectionMatrix();
    snow.update(frame, midX, mz, 16);
    renderer.render(scene, cine);
  }

  // ── ③ 찰칵 → 사진 카드 → 산타가 한 장씩 나눠 준다 → 썰매로 ──
  function drawSnap(frame: number): void {
    const t = cutT;
    const P = CH5_SNAP;
    for (const r of rings) r.visible = false;
    for (const r of spotRings) r.visible = false;
    for (const b of bars) b.set(0, false, false);
    controls.update('none');
    drawPrepProps();
    drawReindeer(frame);
    if (timerLamp) (timerLamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
    state.players.forEach((p, i) => {
      const e = elves[i]!;
      e.root.position.set(p.x, 0, p.z);
      const got = t >= P.handout[0] + ((P.handout[1] - P.handout[0]) / Math.max(1, state.players.length)) * (i + 0.6);
      const yaw = t < P.handout[0] ? (photo.elves[i]?.facing ?? Math.PI) : yawTo(p, santa.root.position);
      e.root.rotation.set(0, yaw, 0);
      e.act?.(null);
      e.animate(elapsed, false, { carry: got ? 'light' : 'none', act: 0, tired: false, span: 0.34 });
      e.root.updateMatrixWorld(true);
      const c = cards[i]!;
      c.visible = got;
      if (got) placeOnHands(c, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, { x: p.x, z: p.z, yaw }, ELF_SCALE);
      if (state.globe?.holder === p.id) {
        globe.group.visible = true;
        globe.group.position.set(p.x - Math.sin(yaw) * 0.32, 0.62 * ELF_SCALE, p.z - Math.cos(yaw) * 0.32);
        globe.group.scale.setScalar(ELF_SCALE * 0.7);
      }
    });
    // 산타: 요정마다 앞에 서서 한 장씩 → 썰매로
    const n = state.players.length;
    const spotS = photo.santa;
    let sp: { x: number; z: number } = spotS;
    let syaw = spotS.facing;
    let moving = false;
    const front = (i: number) => ({ x: state.players[i]!.x + 0.2, z: state.players[i]!.z - 1.1 });
    if (t >= P.handout[0] && t < P.toSleigh[0]) {
      const kk = seg(t, P.handout) * n;
      const i = Math.min(n - 1, Math.floor(kk));
      const prev = i === 0 ? spotS : front(i - 1);
      const k = ez(Math.min(1, (kk - i) * 1.8));
      sp = lerpP(prev, front(i), k);
      syaw = k < 1 ? yawTo(prev, front(i)) : yawTo(front(i), state.players[i]!);
      moving = k < 1;
    } else if (t >= P.toSleigh[0]) {
      const from = front(n - 1);
      const k = ez(seg(t, P.toSleigh));
      sp = lerpP(from, SANTA_SPOT, k);
      syaw = yawTo(from, SANTA_SPOT);
      moving = k < 1;
    }
    santa.act?.(null);
    placeSanta(sp, syaw);
    santaShown.x = sp.x;
    santaShown.z = sp.z;
    santaShown.yaw = syaw;
    santa.animate(elapsed, moving, { carry: 'none', act: 0, tired: false });
    globe.update(elapsed, 0);
    // 처음 한 장면: 사진기 구도로 찰칵(모두 제자리, 산타 가운데) → 카드
    if (!shot) {
      shot = true;
      renderer.render(scene, photoCam);
      const src = renderer.domElement;
      ui?.setPhoto((g, w, h) => {
        const sa = src.width / src.height, da = w / h;
        const sw = sa > da ? src.height * da : src.width, sh = sa > da ? src.height : src.width / da;
        g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h);
      });
    }
    ui?.flash(Math.max(0, 1 - t / 0.5));
    const cardK = ez(seg(t, [P.card[0], P.card[0] + 0.5])) * (1 - ez(seg(t, [P.card[1] - 0.5, P.card[1]])));
    ui?.card(cardK, 0);
    ui?.dim(0.55 * cardK);
    const c = photo.camera;
    cine.position.set(c.x + 3.6, 3.6, c.z - 1.5);
    cine.lookAt((c.tx + SANTA_SPOT.x) / 2, 1.2, (c.tz + SANTA_SPOT.z) / 2 + 2);
    cine.fov = 50;
    cine.aspect = aspect;
    cine.updateProjectionMatrix();
    snow.update(frame, c.tx, c.tz, 16);
    renderer.render(scene, cine);
  }

  // ── ② 가방 열기 → 네 빛 → 스노글로브 ──
  function drawLights(frame: number): void {
    const t = cutT;
    const L = CH5_LIGHTS;
    for (const r of rings) r.visible = false;
    for (const r of spotRings) r.visible = false;
    for (const b of bars) b.set(0, false, false);
    controls.update('none');
    const oi = Math.max(0, PLAYERS.indexOf(opener));
    /** 연 요정 다음에 친구들(2~4인) */
    const order = [oi, ...PLAYERS.map((_, i) => i).filter((i) => i !== oi)];
    // 묶은 요정은 상자 왼쪽 뒤, 친구는 오른쪽 뒤(선물을 사이에 두고 사진기를 마주 본다)
    const openerSpot = { x: GIFT_BOX.x - 0.6, z: GIFT_BOX.z - 0.45 };
    const friendSpot = { x: GIFT_BOX.x + 0.6, z: GIFT_BOX.z - 0.45 };
    const c = state.craft;
    const messy = c.crumpled || c.bow === 'lopsided';
    const hide = ez(seg(t, L.hide));
    const handsY = 0.95 * ELF_SCALE;
    const mid = { x: (openerSpot.x + friendSpot.x) / 2, z: (openerSpot.z + friendSpot.z) / 2 };
    order.forEach((idx, rank) => {
      const e = elves[idx];
      if (!e) return;
      const role = Math.min(rank, 1);
      // 셋째·넷째 요정은 친구 옆에 한 줄로
      const base = rank === 0 ? openerSpot : { x: friendSpot.x + (rank - 1) * 0.95, z: friendSpot.z + (rank - 1) * 0.35 };
      const p = base;
      lightsEnd[idx] = base;
      // 다 만든 선물을 본다 → (망쳤으면) 둘이 마주 본다 → 다시 상자 → 빛이 오르면 가운데 위
      let yaw = yawTo(base, GIFT_BOX);
      if (messy && t > 0.7 && t < 1.6) yaw = yawTo(base, role === 0 ? friendSpot : openerSpot);
      if (t >= L.glow[1]) yaw = yawTo(base, { x: mid.x, z: mid.z - 0.2 });
      if (t >= L.globe[0]) yaw = role === 0 ? yawTo(base, { x: base.x, z: base.z + 1 }) : yawTo(base, openerSpot);
      // 숨기기: 둘이 썰매 쪽(산타)을 한 번 보고 고개를 끄덕인다
      if (hide > 0) yaw = yawTo(base, SANTA_AWAY);
      e.root.position.set(p.x, 0, p.z);
      e.root.rotation.set(0, yaw, 0);
      // 반듯하면 고개를 끄덕, 망쳤으면 고개를 떨군다(빛이 새면 고개를 든다)
      const nod = t < L.glow[0] ? (messy ? 0.55 * ez(seg(t, [1.4, 1.9])) : 0.35 * Math.max(0, Math.sin(seg(t, [0.6, 1.6]) * Math.PI * 2))) : 0;
      e.look?.(t < L.glow[0] ? 0.3 + nod : t < L.globe[0] ? -0.2 : 0.3);
      const carrying = (role === 0 && t >= L.globe[0]) || (rank === 1 && t >= L.stocking[0]);
      e.animate(elapsed, false, { carry: carrying ? 'light' : 'none', act: 0, tired: false, span: role === 0 ? 0.4 : 0.5 });
      e.root.updateMatrixWorld(true);
      if (role === 0 && t >= L.globe[0]) {
        globe.group.visible = true;
        globe.group.scale.setScalar(ELF_SCALE * (0.95 - 0.25 * hide));
        placeOnHands(globe.group, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, { x: p.x, z: p.z, yaw }, ELF_SCALE);
        // 등 뒤로 숨긴다
        if (hide > 0) {
          const back = new THREE.Vector3(p.x - Math.sin(yaw) * 0.32, 0.62 * ELF_SCALE, p.z - Math.cos(yaw) * 0.32);
          globe.group.position.lerp(back, hide);
        }
      }
      if (rank === 1 && t >= L.stocking[0]) {
        // 빨간 양말을 살짝 들어 보인다
        placeOnHands(stocking.group, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, { x: p.x, z: p.z, yaw }, ELF_SCALE);
        stocking.group.scale.setScalar(0.55);
      }
    });
    // 산타는 썰매 뒤에서 허리 굽혀 날을 살핀다(가방 쪽은 보지 못한다)
    placeSanta(SANTA_AWAY, SANTA_AWAY.facing);
    santa.act?.('Inspect');
    santa.animate(elapsed, false, { carry: 'none', act: 0, tired: false });
    drawPrepProps();
    drawReindeer(frame);
    bag.setOpen(0);
    // 선물 상자: 다 만든 모습 그대로 → 틈에서 빛 → 뚜껑이 들리고 리본이 풀린다 → 빛 속으로 작아져 사라진다
    for (const id of SCRAPS) scrapViews[id].visible = false;
    const shrink = ez(seg(t, [L.merge[0], L.globe[0]]));
    giftBox.group.visible = t < L.globe[0] + 0.2;
    giftBox.group.scale.setScalar(Math.max(0.001, BOX_SCALE * (1 - shrink)));
    giftBox.set({ wrap: 1, crumpled: c.crumpled, bow: c.bow ?? 'neat', ribbon: 1, glow: ez(seg(t, [L.glow[0] - 0.3, L.glow[1]])) * (1 - shrink), lid: ez(seg(t, [L.glow[0] + 0.35, L.glow[1] + 0.3])) });
    // 선물 모양의 빛: 가방에서 차례로 그려지며 떠올라 둥글게 섰다가 → 손 위에서 포개진다
    const spans = [L.sketchbook, L.sewing, L.ball, L.tree];
    const mouth = giftBox.mouth.getWorldPosition(new THREE.Vector3());
    const merge = ez(seg(t, L.merge));
    const center = new THREE.Vector3(mid.x, handsY + 0.2, mid.z);
    lights.forEach((l, i) => {
      const sp = spans[i]!;
      const k = seg(t, sp);
      l.group.visible = k > 0 && t < L.globe[1];
      if (!l.group.visible) return;
      const a = (i / 4) * Math.PI * 2 + t * 0.6 * merge;
      const ringPos = new THREE.Vector3(mid.x + Math.cos(a) * 0.95, handsY + 0.75 + (i % 2) * 0.3, mid.z + Math.sin(a) * 0.5);
      const rise = mouth.clone().lerp(ringPos, ez(k * 1.4));
      const p = rise.lerp(center, merge);
      l.group.position.copy(p);
      l.group.rotation.y = t * 0.8 + i;
      l.group.scale.setScalar(1.7 * (1 - 0.85 * merge));
      l.setDraw(ez(k * 1.6));
      l.flip(t);
      l.setGlow(1 - ez(seg(t, L.globe)));
    });
    // 스노글로브: 빛이 잦아들며 손바닥에
    if (t < L.globe[0]) globe.group.visible = false;
    const glimpse = ez(seg(t, L.glimpse)) * (1 - ez(seg(t, [L.glimpse[1], L.glimpse[1] + 0.6])));
    if (t >= L.glimpse[0] - 0.2 && t < L.glimpse[1] + 0.2) globe.setInside((g, w, h) => drawYunaGlimpse(g, w, h, ez(seg(t, L.glimpse))));
    globe.update(elapsed, glimpse);
    stocking.setOpen(0);
    if (t < L.stocking[0]) {
      stocking.group.position.set(STOCKING.x, 0, STOCKING.z);
      stocking.group.rotation.set(-0.12, 0.2, 0);
      stocking.group.scale.setScalar(1);
    }
    // 사진기: 가방 쪽 → 빛 → 손바닥 스노글로브 가까이 → 둘이 산타에게
    const beat = lightsBeat(t);
    const gpos = globe.group.getWorldPosition(new THREE.Vector3());
    if (beat === 'look') {
      // 다 만든 선물(반듯하든 망쳤든)을 가까이: 두 요정 사이 상자
      cine.position.set(GIFT_BOX.x + 0.3, 1.2, GIFT_BOX.z + 2.1);
      cine.lookAt(GIFT_BOX.x, 0.42, GIFT_BOX.z + 0.1);
      cine.fov = 38;
    } else if (beat === 'glimpse') {
      // 손바닥 위 스노글로브를 앞에서 가까이(요정 모자 아래)
      cine.position.set(gpos.x + 0.2, gpos.y + 0.42, gpos.z + 1.6);
      cine.lookAt(gpos.x, gpos.y + 0.3, gpos.z);
      cine.fov = 30;
    } else if (beat === 'stocking' || beat === 'hide' || beat === 'done') {
      cine.position.set(mid.x - 1.2, 2.2, mid.z + 4.6);
      cine.lookAt((mid.x + SANTA_SPOT.x) / 2, 1.0, (mid.z + SANTA_SPOT.z) / 2);
      cine.fov = 48;
    } else {
      // 요정 둘과 그 위에 떠오르는 빛이 한가운데
      cine.position.set(mid.x + 0.3, 1.5, mid.z + 3.6);
      cine.lookAt(mid.x, 1.2 + 0.6 * ez(seg(t, L.sketchbook)), mid.z - 0.2);
      cine.fov = 50;
    }
    cine.aspect = aspect;
    cine.updateProjectionMatrix();
    snow.update(frame, mid.x, mid.z, 14);
    renderer.render(scene, cine);
  }

  // ── ③ 6장 끝: 건네기 → 스노글로브 속 기억 → 썰매 앞자리 → 뼈다귀 → 장갑 ──
  let giver = 'p0';
  let memView: MemoryView | null = null;
  let halfRate = false;
  let endUi: HTMLDivElement | null = null;
  /** 썰매 앞자리(스노글로브를 내려놓는 곳): 썰매 몸통 윗면 앞쪽 */
  const SEAT = new THREE.Vector3(SLEIGH.x + 1.0, 1.98, SLEIGH.z + 0.35);
  function startEnding(): void {
    document.body.classList.add('cutscene');
    memView = createMemoryView(document, CH6_END.memories, import.meta.env.BASE_URL, { low: quality === 'low' });
    // 건너뛰기(결과는 그대로) · 끝나면 다시 보기
    endUi = document.createElement('div');
    endUi.id = 'ending-ui';
    endUi.style.cssText = 'position:fixed;right:calc(env(safe-area-inset-right) + 16px);bottom:calc(env(safe-area-inset-bottom) + 16px);z-index:36;display:flex;gap:10px';
    const btn = (id: string, label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.id = id;
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'min-height:48px;padding:0 18px;border-radius:24px;border:3px solid #fff;background:rgba(27,36,51,0.72);color:#fff;font:700 16px system-ui,sans-serif;cursor:pointer';
      b.addEventListener('click', fn);
      endUi!.appendChild(b);
      return b;
    };
    btn('ending-replay', '다시 보기 ↺', () => (cutT = CH6_END.look[0]));
    btn('ending-skip', '건너뛰기 ▶▶', () => (cutT = Math.max(cutT, CH6_END.end)));
    // 이야기 모드: 새 시도(저장 칸을 비우고 0장 프롤로그부터)
    if (sto.story && !guest)
      btn('ending-restart', '처음부터 ↺', () => {
        store.clear(roomId);
        location.reload();
      });
    document.body.appendChild(endUi);
    window.addEventListener('keydown', (e) => {
      if (cut === 'deliver' && e.key === 'Escape') cutT = Math.max(cutT, CH6_END.end);
    });
  }
  function drawEnding(frame: number): void {
    const t = cutT;
    const E = CH6_END;
    const beat = endingBeat(t);
    for (const r of rings) r.visible = false;
    drawReindeer(frame);
    controls.update('none');
    (endUi?.querySelector('#ending-replay') as HTMLElement | null)?.style.setProperty('display', t >= E.end ? 'block' : 'none');
    (endUi?.querySelector('#ending-skip') as HTMLElement | null)?.style.setProperty('display', t < E.end ? 'block' : 'none');
    (endUi?.querySelector('#ending-restart') as HTMLElement | null)?.style.setProperty('display', t >= E.end ? 'block' : 'none');
    // 요정들: 그 자리에서 산타를 본다. 장갑 요정(첫 요정)은 끝에 제 장갑을 내려다본다
    const gi = Math.max(0, PLAYERS.indexOf(giver));
    const thumbI = 0;
    state.players.forEach((p, i) => {
      const e = elves[i]!;
      e.root.position.set(p.x, 0, p.z);
      const thumbing = i === thumbI && t >= E.thumb[0];
      e.root.rotation.set(0, thumbing ? yawTo(p, { x: p.x, z: p.z + 1 }) : yawTo(p, SANTA_SPOT), 0);
      e.look?.(thumbing ? 0.75 : t >= E.place[0] && t < E.thumb[0] ? 0.1 : -0.25);
      const handing = i === gi && t < E.give[1] * 0.6;
      e.animate(elapsed, false, { carry: handing || thumbing ? 'light' : 'none', act: thumbing ? 0.35 + 0.25 * Math.sin(elapsed * 6) : 0, tired: false, span: thumbing ? 0.15 : 0.4 });
      e.root.updateMatrixWorld(true);
    });
    // 산타: 받아 들고 → 들여다본다 → 썰매 앞자리에 내려놓는다
    const toSeat = ez(seg(t, [E.place[0], E.boneReveal - 0.3]));
    // 썰매 앞자리 오른쪽(동쪽)으로 가서 내려놓는다(사진기는 왼쪽 앞에서 본다)
    const seatSide = { x: SEAT.x + 1.9, z: SEAT.z + 1.1 };
    const sp = { x: SANTA_SPOT.x + (seatSide.x - SANTA_SPOT.x) * toSeat, z: SANTA_SPOT.z + (seatSide.z - SANTA_SPOT.z) * toSeat };
    const giverP = state.players[gi]!;
    let syaw = yawTo(SANTA_SPOT, giverP);
    if (t >= E.place[0]) syaw = yawTo(sp, { x: SEAT.x, z: SEAT.z });
    placeSanta(sp, syaw);
    const holding = t >= E.give[0] + 0.6 && t < E.boneReveal;
    santa.look?.(beat === 'look' || beat.startsWith('memory') ? 0.75 : t >= E.place[0] && t < E.thumb[0] ? 0.55 : 0.2);
    santa.animate(elapsed, toSeat > 0 && toSeat < 1, { carry: holding ? 'heavy' : 'none', act: 0, tired: false });
    // 스노글로브: 요정 손 → 산타 두 손 → 썰매 앞자리
    const fwd = new THREE.Vector3(Math.sin(syaw), 0, Math.cos(syaw));
    const santaHands = new THREE.Vector3(sp.x, 2.75, sp.z).addScaledVector(fwd, 1.45);
    const e0 = elves[gi]!;
    const elfHands = e0.carryFrame?.(cf.pos, cf.quat) ? cf.pos.clone() : new THREE.Vector3(giverP.x, 1.1, giverP.z);
    const kGive = ez(seg(t, E.give));
    const gp = elfHands.clone().lerp(santaHands, kGive);
    if (t >= E.place[0]) gp.copy(santaHands).lerp(SEAT, ez(seg(t, [E.place[0], E.boneReveal - 0.2])));
    globe.group.visible = true;
    globe.group.position.copy(gp);
    globe.group.rotation.set(0, syaw, 0);
    globe.group.scale.setScalar(ELF_SCALE * 0.95);
    globe.update(elapsed, 0);
    // 손을 떼는 순간 받침 위 하얀 뼈다귀가 처음 보인다
    globe.bone.visible = t >= E.boneReveal;
    // 유리 속 기억(화면 가운데 둥근 유리)
    const first = E.memories[0]!.span[0];
    const lastM = E.memories[E.memories.length - 1]!.span[1];
    const open = ez(seg(t, [first - 0.6, first])) * (1 - ez(seg(t, [lastM, lastM + 0.9])));
    memView?.update(t, open);
    // 사진기
    const gpw = globe.group.getWorldPosition(new THREE.Vector3());
    if (beat === 'give') {
      const mid = { x: (giverP.x + SANTA_SPOT.x) / 2, z: (giverP.z + SANTA_SPOT.z) / 2 };
      cine.position.set(mid.x - 1.0, 2.2, mid.z + 5.2);
      cine.lookAt(mid.x, 1.8, mid.z);
      cine.fov = 46;
    } else if (beat === 'look' || beat.startsWith('memory') || beat === 'settle') {
      // 산타 앞 비스듬히: 두 손의 스노글로브와 그것을 내려다보는 산타 얼굴
      const k = ez(seg(t, E.look));
      const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
      const eye = gpw.clone().addScaledVector(fwd, 3.4 - 0.8 * k).addScaledVector(side, 1.3);
      cine.position.set(eye.x, gpw.y + 0.9, eye.z);
      cine.lookAt(gpw.x, gpw.y + 0.8, gpw.z);
      cine.fov = 46 - 6 * k;
    } else if (beat === 'place' || beat === 'bone') {
      // 썰매 앞자리 가까이: 손을 떼면 받침 위 뼈다귀
      const k = ez(seg(t, [E.boneReveal, E.bone[1]]));
      cine.position.set(SEAT.x - 1.3 + 0.6 * k, SEAT.y + 0.8 - 0.4 * k, SEAT.z + 2.2 - 1.0 * k);
      cine.lookAt(SEAT.x, SEAT.y + 0.2, SEAT.z);
      cine.fov = 40 - 12 * k;
    } else {
      // 요정이 제 장갑을 엄지로 쓸며 웃는다
      const p = state.players[thumbI]!;
      cine.position.set(p.x + 0.3, 0.85, p.z + 1.7);
      cine.lookAt(p.x, 0.95, p.z);
      cine.fov = 40;
    }
    cine.aspect = aspect;
    cine.updateProjectionMatrix();
    snow.update(frame, sp.x, sp.z, 14);
    // 저사양: 유리가 화면 가운데를 다 덮은 동안에는 뒤 장면을 한 화면 걸러 그린다(회상 그리기 비용을 먼저 줄인다)
    halfRate = !halfRate;
    if (quality === 'low' && open > 0.98 && halfRate) return;
    renderer.render(scene, cine);
  }

  if (import.meta.env.DEV || params.has('test') || isAdmin()) {
    (window as unknown as Record<string, unknown>).__lastgift = {
      ending: () => ({ t: cut === 'deliver' ? cutT : -1, beat: cut === 'deliver' ? endingBeat(cutT) : null, bone: globe.bone.visible, memory: memView?.mode() ?? null }),
      finale: () => JSON.parse(JSON.stringify(state)) as FinaleState,
      finaleEvents: () => events.map((e) => ({ ...e })),
      /** 시험(여러 기기 이어 붙이기): 방장이 가방 열기·건네기 사건을 바로 낸다(참가자에게도) */
      debugWin: (type: 'opened' | 'take' | 'deliver', playerId: string) => {
        // 'opened': 5장을 바로 끝낸다(가방·사진 연출 없이 6장, 스노글로브는 이 요정 손에)
        if (type === 'opened') {
          opener = playerId;
          lightsShown = snapShown = true;
          state = { ...state, opened: true, opener: playerId, shot: true, globe: { holder: playerId, x: 0, z: 0 } };
          finishCh5();
          return;
        }
        const e = { type, playerId } as FinaleEvent;
        onEvent(e);
        net?.emit([e]);
      },
      /** 시험: 5장 상태를 바로 고친다(준비를 마친 상태 등) */
      debugSet: (patch: Partial<FinaleState>) => {
        state = { ...state, ...patch };
      },
      run: () => ({ ...run.state }),
      playLog: () => meter.current(),
      cut: () => ({ cut, t: cutT, beat: cut === 'lights' ? lightsBeat(cutT) : cut === 'stocking' ? stockingBeat(cutT) : null }),
      seekCut: (t: number) => {
        if (cut) cutT = t;
      },
      debugPlace: (id: string, x: number, z: number, facing = Math.PI) => {
        state = { ...state, players: state.players.map((q) => (q.id === id ? { ...q, x, z, facing } : q)) };
        snapCamera = true;
      },
      spots: () => ({ stocking: STOCKING, bag: BAG, box: GIFT_BOX, sides: WRAP_SIDES, santa: SANTA_SPOT, sack: SACK, hook: HOOK, runners: RUNNER_SNOW, rudolph: RUDOLPH_GRAZE, rudolphHitch: RUDOLPH_HITCH, tripod: state.tripod, photo: state.spots }),
    };
  }
}
