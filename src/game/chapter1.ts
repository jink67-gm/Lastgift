// 1장 · 유나의 첫 스케치북 — 04-4a: 돌 아치 → 우편함 골목 → 유나네 앞마당 찾기(명세서 §3.2, §5 1장).
//   ?chapter=1  한 기기에서 둘이(1P WASD+E·터치, 2P 방향키+Enter), 눈뭉치 투척은 F.
//   두 선물(스케치북·색연필 통)을 나눠 들고, 빈손 요정은 지우의 그림 지도를 펴서(E) 생김새를 비교한다.
//   유나네 앞마당(낮은 담 안)에 들어서면 "찾았다". 망보기·현관 배달·유나 장면은 04-4b.
//   사람(유나·지우)은 사용자가 줄 에셋으로 넣는다(지금은 창가에 실루엣 자리).
import * as THREE from 'three';
import { isAdmin } from '../ui/admin';
import { addHaze, createBackdrop } from '../scene/backdrop';
import { baseViewH, deadZone, frameFor, type Pt } from '../core/framing';
import { aimThrow, createChapter1, gazeOf, YUNA_AWAY, planAction, step, TARGETS, CAMERA_YAW, CAUGHT_PAUSE, type Ch1Action, type Ch1Player, type Ch1Event, type Ch1State, type GazePhase } from '../core/chapter1';
import { AutoQuality, effectiveQuality, snowCount, type Quality } from '../core/quality';
import type { SewingInput } from '../core/sewing';
import { chapter } from '../data/chapters';
import { BUCKET, DOORBELL, DOOR_TRIP, PORCH, WINDOW_TARGET, CH1_BOUNDS, CH1_START, W, YARD, YUNA_WINDOW, porchGroundY, toLane } from '../data/chapter1';
import { ELF_LOOKS } from '../data/elves';
import { attachKeyboard, KeyState, KEYMAP_P1, KEYMAP_P2 } from '../input/keyboard';
import { mergeIntents } from '../input/merge';
import { browserStorage, CheckpointStore, loadSettings, saveSettings } from '../save/store';
import { createChapter1Scene, FROST_LAYER, FROST_OPACITY } from '../scene/chapter1';
import { createElfAvatar } from '../scene/elfAvatar';
import { createGift, createTargetRing } from '../scene/gifts';
import { createHoldTween, giftScale, holdSpan, placeOnGround, placeOnHands } from '../scene/hold';
import type { Models } from '../scene/models';
import { createOcclusionFader } from '../scene/occlusionFade';
import { createOutline } from '../scene/outline';
import { createSnowfall } from '../scene/snowfall';
import { createSnowTracks } from '../scene/snowTracks';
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
import { createMapView } from '../ui/mapView';
import { createOffscreenMarks } from '../ui/offscreen';
import { createSettingsUi } from '../ui/settings';
import { createStorybook, drawWhale, onWhaleArt, type Storybook } from '../ui/storybook';
import { createCinemaPlayer } from '../ui/cinemaPlayer';
import { toSewingInput } from './chapter2';
import { storyFor, type StoryOptions } from './story';

const testParams = new URLSearchParams(location.search);
const CAMERA_PITCH = (testParams.has('test') && testParams.get('pitch') ? Number(testParams.get('pitch')) : 30) * (Math.PI / 180);
const ELF_SCALE = 1.2;
/** 1장 화면 넓이 배율(광장 기준 구도 대비) */
const VIEW_K = 1.3;
const SIM_DT = 1 / 60;
/** 초인종에 나온 유나가 문간에 서 있는 초 */
const DOOR_AT = DOOR_TRIP.atDoor;
/** 현관문(가운데 왼쪽) 골목 좌표 t */
const PORCH_T = PORCH.t;
/** 사진기 쪽을 보는 방향(선물 앞면이 보이게) */
const YAW_BACK = Math.PI / 4;
/** 처음 몇 초: 갈림길 동네 전체를 한 화면(어느 집인지는 지도를 보고 가까이 가서 고른다) */
const ESTABLISH = { ...W(19, -2), viewH: 52, sec: 3.6 };

export function chapter1Checkpoint(roomId: string) {
  return (runId: string, seed: number) => ({
    schemaVersion: 1,
    runId,
    roomId,
    chapterId: 1 as const,
    savedRemainingMs: chapter(1).floorMs,
    completedChapters: [0] as 0[],
    memories: [] as never[],
    timeAssistMs: 0,
    retryCount: 0,
    seed,
  });
}

function iconOf(a: Ch1Action): ActionIcon {
  if (a.kind === 'pick') return 'pick';
  if (a.kind === 'drop' || a.kind === 'place') return 'drop';
  if (a.kind === 'blocked') return 'blocked';
  if (a.kind === 'map') return a.open ? 'map' : 'mapClose';
  if (a.kind === 'gate') return 'latch';
  if (a.kind === 'snowball') return 'snowball';
  if (a.kind === 'throw') return 'throw';
  if (a.kind === 'porchSwitch') return 'switch';
  return 'none';
}

export function startChapter1(models: Models, opts?: StoryOptions): void {
  const sto = storyFor(opts, 'dev-ch1');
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
  const space = createChapter1Scene(models, import.meta.env.BASE_URL, low ? 'low' : 'normal');
  setShadows(space.root, true);
  scene.add(space.root);
  const tracks = createSnowTracks((p) => porchGroundY(p) === 0);
  scene.add(tracks.mesh);
  // 배경: 밤하늘·달·먼 언덕·숲·이웃집(놀이 공간과 사진기 쪽은 비운다)
  scene.add(createBackdrop(models, { center: W(25, 0), forest: [16, 95], trees: 460, keepOut: (p) => { const l = toLane(p); return l.s > -48 && l.s < 85 && l.t > -40 && l.t < 36; } })); // 갈림길 동네 전체(먼 집·숲이 길을 덮지 않게)
  addHaze(scene);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 700);
  camera.layers.enable(FROST_LAYER); // 창 성에(옅게): 유나가 일어나 돌아서는 모습은 누구나 보인다
  // 들킴 암전(검은 화면): 상태의 caughtPause로 그린다(여러 기기에서도 같은 때 어두워진다)
  const fade = document.createElement('div');
  fade.id = 'caught-fade';
  fade.style.cssText = 'position:fixed;inset:0;z-index:40;background:#000;opacity:0;pointer-events:none;transition:none';
  document.body.appendChild(fade);
  const camOffset = new THREE.Vector3(Math.sin(CAMERA_YAW) * Math.cos(CAMERA_PITCH), Math.sin(CAMERA_PITCH), Math.cos(CAMERA_YAW) * Math.cos(CAMERA_PITCH)).multiplyScalar(60);
  // 기기 설정(동작 줄이기) 또는 게임 설정 「움직임 줄이기」
  const reduceMotion = (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) || loadSettings(browserStorage()).noShake;
  const camTarget = new THREE.Vector3(ESTABLISH.x, 0, ESTABLISH.z);
  let viewH = reduceMotion ? 0 : ESTABLISH.viewH;
  let establish = reduceMotion || params.has('noestablish') ? 0 : ESTABLISH.sec;
  let aspect = 1;
  let snapCamera = false;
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

  let state: Ch1State = createChapter1(PLAYERS);
  // 손 신호(망보는 요정 머리 위 초록 손)·들킴 표시(창 위 빨간 느낌표)
  const signTex = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    draw(c.getContext('2d')!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const bangTex = signTex((g) => {
    g.fillStyle = '#e0342f';
    g.strokeStyle = '#fff';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.fillRect(56, 24, 16, 52);
    g.beginPath();
    g.arc(64, 94, 9, 0, Math.PI * 2);
    g.fill();
  });
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: bangTex, depthTest: false }));
  bang.scale.setScalar(1.6);
  bang.renderOrder = 30;
  bang.visible = false;
  let caughtAt = -9;
  /** 끝 장면 시각(초). -1이면 아직 */
  let ending = -1;
  /** 3D 끝 장면 길이(초)와 끝 영상을 트는 때(사진기가 현관 앞에 닿은 뒤) */
  const ENDING_LEN = 9.6;
  const ENDING_CLIP_AT = 1.5;
  let endClip: Storybook | null = null;
  let endClipDone = false;
  let endClipFailed = false;
  const endCam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 700);
  // 유나의 새 스케치북(펼친 두 쪽): 오른쪽 쪽에 고래가 꼬리까지 그려진다
  const bookCanvas = document.createElement('canvas');
  bookCanvas.width = 512;
  bookCanvas.height = 256;
  const bookTex = new THREE.CanvasTexture(bookCanvas);
  bookTex.colorSpace = THREE.SRGBColorSpace;
  const book = new THREE.Group();
  const pages = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: bookTex, side: THREE.DoubleSide }));
  book.add(pages);
  const cover = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.9, 0.03), new THREE.MeshStandardMaterial({ color: '#d23a3a' }));
  cover.position.z = -0.03;
  book.add(cover);
  book.visible = false;
  let drawn = -1;
  const drawBook = (p: number) => {
    const g = bookCanvas.getContext('2d');
    if (!g || Math.abs(p - drawn) < 0.01) return;
    drawn = p;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#e8e8e8';
    g.fillRect(254, 0, 4, 256);
    g.fillStyle = '#888';
    for (let i = 0; i < 9; i++) g.fillRect(252, 14 + i * 27, 8, 8);
    drawWhale(g, 372, 150, 1.0, p, '#1f57c0', true, 9);
    bookTex.needsUpdate = true;
  };
  onWhaleArt(() => (drawn = -1));
  let caughtWho = -1;
  const events: Ch1Event[] = [];
  const k1 = new KeyState(KEYMAP_P1);
  const k2 = new KeyState(KEYMAP_P2);
  const throwKey = new KeyState({ up: [], down: [], left: [], right: [], action: ['KeyF'] });
  attachKeyboard(window, throwKey);
  const throwKey2 = new KeyState({ up: [], down: [], left: [], right: [], action: ['Slash', 'NumpadAdd'] }); // 한 키보드 2인: 2P 던지기
  attachKeyboard(window, throwKey2);
  attachKeyboard(window, k1);
  attachKeyboard(window, k2);
  const controls = createControls(document);
  controls.enableCrouch(true); // 1장: 터치 화면에 앉기 단추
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
  const maps = createMapView(document, PLAYERS.length);

  // 처음 들어온 1장이면 지우 카드 그림책 먼저(시계는 그림책이 끝난 뒤 흐른다). 시험 모드는 &story일 때만
  const hadSave = new CheckpointStore(browserStorage()).load(sto.roomId) !== null;
  const makeRun = () => new LocalRun(new CheckpointStore(browserStorage()), hud, sto.roomId, 'p0', sto.story ? undefined : chapter1Checkpoint(sto.roomId));
  const run: TeamRun = net ? net.bindRun(hud, makeRun) : makeRun();
  run.attachVisibility(document);
  run.onEffect((e) => {
    if (e.type === 'retry') {
      tracks.reset();
      shown.clear();
      state = createChapter1(PLAYERS, run.state.seed);
    }
  });
  // 이야기 모드는 이 시도에서 1장에 처음 들어올 때만(시험은 &intro일 때만)
  const wantStory = sto.story ? !sto.introSeen(run.state.runId, 1) && (!params.has('test') || params.has('intro')) : !hadSave && (!params.has('test') || params.has('story'));
  // 장 시작 영상(미리 렌더한 애니메이션, 못 틀면 그림책)
  let story: Storybook | null = wantStory ? createCinemaPlayer(document, 'intro1', () => createStorybook(document)) : null;
  if (story) sto.markIntro(run.state.runId, 1);
  const begin = () => {
    run.dispatch({ type: 'start', at: performance.now() });
    if (run.state.phase === 'cutscene') run.dispatch({ type: 'cutsceneDone', at: performance.now() });
  };
  if (!story) begin();
  state = createChapter1(PLAYERS, run.state.seed);
  // 여러 기기: 끊긴 요정은 멈추고 선물을 그 자리에 놓는다 / 참가자는 방장 사건으로 소리·연출을 시작한다
  // 플레이 기록(장별 조작 시간·FPS·기기) + FPS 표시
  const meter = createPlayMeter({ chapterId: 1, run, players: PLAYERS.length, role: net?.role ?? 'local', quality: () => quality, showFps: (f, q) => settings.setFps(f, q) });
  net?.onPresence((id, on) => (state = on ? playerBack(state, id) : playerGone(state, id)));
  net?.onEvents((evs) => {
    for (const e of evs as Ch1Event[]) onEvent(e);
  });
  scene.add(bang);
  space.yunaPlaceholder.parent?.add(book);

  // 요정·선물
  const elves = PLAYERS.map((_, i) => {
    const e = createElfAvatar(models, ELF_LOOKS[i]!);
    e.root.scale.multiplyScalar(ELF_SCALE);
    setShadows(e.root, true, false);
    scene.add(e.root);
    return e;
  });
  const rings = PLAYERS.map((_, i) => {
    const r = createTargetRing();
    (r.material as THREE.MeshBasicMaterial).color.set(ELF_LOOKS[i]!.hat);
    scene.add(r);
    return r;
  });
  const gifts = new Map(
    CH1_START.items.map((g) => {
      const v = createGift(g.kind);
      v.scale.setScalar(giftScale(g.kind, ELF_SCALE));
      v.userData.baseScale = giftScale(g.kind, ELF_SCALE);
      setShadows(v, true);
      scene.add(v);
      const span = holdSpan(v, ELF_SCALE);
      return [g.id, { v, span, outline: createOutline(v, 0.035) }] as const;
    }),
  );

  // 지도를 편 요정의 손에 든 종이 지도(작게 접힌 종이 + 빨간 길)
  const paperMaps = PLAYERS.map(() => {
    const g = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.36), new THREE.MeshStandardMaterial({ color: '#fffdf3', roughness: 1 }));
    sheet.position.y = 0.006;
    g.add(sheet);
    const road = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.004, 0.3), new THREE.MeshBasicMaterial({ color: '#e0342f' }));
    road.position.y = 0.014;
    road.rotation.y = 0.5;
    g.add(road);
    g.rotation.x = -0.6;
    g.visible = false;
    scene.add(g);
    return g;
  });
  const holdTween = createHoldTween();
  const cf = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const fader = createOcclusionFader(scene, camera);
  const shown = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  const follow = (id: string, x: number, z: number, yaw: number, k: number) => {
    let v = shown.get(id);
    if (!v || Math.hypot(v.x - x, v.z - z) > 3) {
      v = { x, y: porchGroundY({ x, z }), z, yaw };
      shown.set(id, v);
      return v;
    }
    v.x += (x - v.x) * k;
    v.z += (z - v.z) * k;
    v.y += (porchGroundY(v) - v.y) * k;
    const d = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
    v.yaw += d * k;
    return v;
  };
  const actAt = new Map<string, number>();
  const idle: SewingInput = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false, cancelThrow: true };
  let last = performance.now();
  let acc = 0;
  let elapsed = 0;
  let foundAt = -1;
  let gateK = 0;
  let lastPhase: GazePhase = 'away';
  let bellAt = -9;
  // 눈뭉치: 손에 쥔 것(요정마다), 날아가는 것, 떨어질 자리 표시(힘 모을 때), 떨어진 자국
  const snowMat = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: 0.9 });
  const ballGeo = new THREE.SphereGeometry(0.16, 12, 9);
  const inHand = PLAYERS.map(() => {
    const m = new THREE.Mesh(ballGeo, snowMat);
    m.visible = false;
    scene.add(m);
    return m;
  });
  const flyingBalls: THREE.Mesh[] = [];
  const aimRings = PLAYERS.map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 28), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 6;
    m.visible = false;
    scene.add(m);
    return m;
  });
  const splats: { m: THREE.Mesh; at: number }[] = [];
  /** 마우스·손가락으로 조준한 방향(요정별, 떨어질 곳 미리보기) */
  const aimPreview = new Map<string, number | undefined>();
  const _hl = new THREE.Vector3(), _hr = new THREE.Vector3();
  const rattles = new Map<string, number>();
  applyQuality();

  const canvas = renderer.domElement;
  canvas.style.touchAction = 'none';
  let cursor: { x: number; y: number } | undefined;
  let aimFinger: { id: number; actionButton: boolean } | undefined;
  let pointerPlayer: string | undefined;
  let pointerDown = false;
  let pointerHeld = false;
  let cancelPointer = false;
  let throwKeyPlayer: string | undefined;
  let throwKeyDown = false;
  let cancelThrowKey = false;
  const cancelKeyboardAim = () => {
    cancelThrowKey = true;
    throwKeyDown = false;
  };
  window.addEventListener('blur', cancelKeyboardAim);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') cancelKeyboardAim();
  });
  const aimedPlayer = () => {
    const local = state.players.find((p) => p.id === ME && p.snowball);
    if (local || net) return local;
    return state.players.find((p) => p.snowball);
  };
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || story || !run.canPlay || aimFinger) return;
    const p = aimedPlayer();
    if (!p) return;
    const element = e.target instanceof Element ? e.target : null;
    const actionButton = e.pointerType !== 'mouse' && !!element?.closest('#action-btn');
    const inYardView = e.target === canvas || element?.id === 'stick-zone';
    if (!inYardView && !actionButton) return;
    aimFinger = { id: e.pointerId, actionButton };
    pointerPlayer = p.id;
    if (throwKeyPlayer === p.id) cancelThrowKey = false;
    cancelPointer = false;
    cursor = actionButton ? undefined : point(e);
    if (!actionButton) {
      e.preventDefault();
      e.stopPropagation();
      canvas.setPointerCapture(e.pointerId);
      pointerDown = pointerHeld = true;
    }
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (aimFinger?.id === e.pointerId) {
      // On touch, the existing action button also supports dragging off the button.
      if (!aimFinger.actionButton || !(document.elementFromPoint(e.clientX, e.clientY)?.closest('#action-btn'))) cursor = point(e);
    } else if (!aimFinger && e.pointerType === 'mouse') cursor = point(e);
  });
  window.addEventListener('pointerup', (e) => {
    if (aimFinger?.id !== e.pointerId) return;
    if (!aimFinger.actionButton || cursor) cursor = point(e);
    aimFinger = undefined;
    pointerHeld = false;
  });
  function cancelAim(): void {
    if (!aimFinger) return;
    aimFinger = undefined;
    pointerDown = pointerHeld = false;
    cancelPointer = true;
    cursor = undefined;
  }
  for (const type of ['pointercancel', 'lostpointercapture'] as const) {
    window.addEventListener(type, (e) => { if (aimFinger?.id === e.pointerId) cancelAim(); });
  }
  window.addEventListener('blur', cancelAim);
  const aimRay = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimPoint = new THREE.Vector3();
  const projected = new THREE.Vector3();
  function pointerYaw(p: Ch1Player): number | undefined {
    if (!cursor) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const screen = new THREE.Vector2(2 * (cursor.x - rect.left) / rect.width - 1,
      1 - 2 * (cursor.y - rect.top) / rect.height);
    aimRay.setFromCamera(screen, camera);
    if (!aimRay.ray.intersectPlane(groundPlane, aimPoint)) return;
    // A pointer directly over a raised target aims at its base. Range still comes entirely from hold time.
    let best = 16;
    for (const target of TARGETS) {
      const c = W(target.s, target.t);
      projected.set(c.x, target.y, c.z).project(camera);
      const pixels = Math.hypot((projected.x - screen.x) * rect.width / 2, (projected.y - screen.y) * rect.height / 2);
      if (pixels < best) {
        best = pixels;
        aimPoint.set(c.x, 0, c.z);
      }
    }
    const dx = aimPoint.x - p.x, dz = aimPoint.z - p.z;
    if (Math.hypot(dx, dz) > 0.08) return Math.atan2(dx, dz);
  }
  function aimInput(input: ReturnType<typeof mergeIntents>, id: string, keyHeld: boolean, touch = IDLE_INTENT, own?: { down: boolean; held: boolean }): typeof input {
    const p = state.players.find((player) => player.id === id);
    if (!p?.snowball) return mergeIntents(input, touch);
    const selected = pointerPlayer === id;
    const keySelected = throwKeyPlayer === id;
    if (selected && (touch.action.down || (keySelected && throwKeyDown))) cancelPointer = false;
    const combined = mergeIntents({ ...input, action: IDLE_INTENT.action }, touch);
    const yaw = !aimFinger || selected ? pointerYaw(p) : undefined;
    aimPreview.set(id, yaw);
    return {
      ...combined,
      action: {
        ...combined.action,
        down: combined.action.down || (selected && pointerDown) || (keySelected && throwKeyDown) || !!own?.down,
        held: combined.action.held || (selected && pointerHeld) || (keySelected && keyHeld) || !!own?.held,
      },
      aimYaw: yaw,
      cancelThrow: (selected && cancelPointer) || (keySelected && cancelThrowKey) || !run.canPlay,
    };
  }

  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000;
    last = now;
    meter.frame(raw);
    const fq = auto.feed(raw);
    if (fq) applyQuality();
    const frame = Math.min(raw, 0.25);
    if (story) {
      run.frame(now);
      if (guest) {
        net!.sendIntent(IDLE_INTENT);
        state = net!.remote<Ch1State>() ?? state;
      }
      if (story.update(frame)) {
        story.dispose();
        story = null;
        begin();
        establish = reduceMotion ? 0 : ESTABLISH.sec;
        snapCamera = true;
      }
      draw(frame);
      return;
    }
    acc += frame;
    run.frame(now);
    const live = run.canPlay;
    const key = throwKey.sample().action;
    const key2 = throwKey2.sample().action; // 2P 던지기(/): 2P가 눈뭉치를 들었을 때만 쓰인다
    if (key.down) {
      throwKeyPlayer = live ? aimedPlayer()?.id : undefined;
      throwKeyDown = !!throwKeyPlayer;
      cancelThrowKey = false;
    }
    const i1 = aimInput(k1.sample(), ME, key.held, controls.touch.sample());
    if (guest) {
      // 참가자: 입력만 보내고 방장 상태를 그린다
      net!.sendIntent(live ? i1 : { ...IDLE_INTENT, cancelThrow: true });
      pointerDown = throwKeyDown = false;
      state = net!.remote<Ch1State>() ?? state;
      // 사건을 놓쳤어도(잠깐 끊김) 방장 상태로 끝 장면을 시작한다
      if (state.complete && ending < 0) onEvent({ type: 'complete' } as Ch1Event);
      elapsed += frame;
      acc = 0;
      draw(frame);
      return;
    }
    let inputs: Record<string, SewingInput> = net
      ? net.inputs(i1, live)
      : live
        ? { p0: toSewingInput(i1), p1: toSewingInput(aimInput(k2.sample(), 'p1', key.held, IDLE_INTENT, key2)) }
        : { p0: idle, p1: idle };
    if (!live && net) inputs = Object.fromEntries(PLAYERS.map((id) => [id, idle]));
    while (acc >= SIM_DT) {
      const r = step(state, inputs, SIM_DT);
      state = r.state;
      for (const e of r.events) onEvent(e);
      net?.emit(r.events);
      inputs = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { ...v, actionDown: false }]));
      acc -= SIM_DT;
      elapsed += SIM_DT;
      pointerDown = throwKeyDown = false;
    }
    net?.publish(1, state);
    draw(frame);
  });

  function onEvent(e: Ch1Event): void {
    sfxEvent(e);
    events.push(e);
    if (e.type === 'pick' || e.type === 'drop') actAt.set(e.playerId, elapsed);
    if (e.type === 'found') foundAt = elapsed;
    if (e.type === 'gateLocked') rattles.set(e.gateId, elapsed);
    if (e.type === 'doorbell') bellAt = elapsed;
    if (e.type === 'splat') {
      // 맞은 자리에 눈자국: 땅이면 납작한 눈 얼룩, 과녁·벽이면 그 높이에 붙은 눈 덩어리(사진기 쪽). 잠깐 남았다가 녹아 사라진다
      const onWall = !!e.wall && (e.y ?? 0) > 0.05;
      const m = onWall
        ? new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshStandardMaterial({ color: '#f6f9ff', roughness: 1, transparent: true, opacity: 0.95 }))
        : new THREE.Mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
      if (onWall) {
        m.scale.set(1.25, 0.9, 0.45);
        m.rotation.y = CAMERA_YAW;
        // 창유리·문틀에 묻히지 않게 사진기 쪽으로 조금 내어 붙인다
        m.position.set(e.x + Math.sin(CAMERA_YAW) * 0.25, e.y!, e.z + Math.cos(CAMERA_YAW) * 0.25);
        m.scale.multiplyScalar(1.35);
      } else {
        m.rotation.x = -Math.PI / 2;
        m.scale.set(1.3, 0.8, 1);
        m.position.set(e.x, porchGroundY(e) + 0.03, e.z);
      }
      scene.add(m);
      splats.push({ m, at: elapsed });
    }
    if (e.type === 'throw') {
      const el = elves[PLAYERS.indexOf(e.playerId)];
      if (!el?.act?.('Throw', { once: true, fade: 0.1 })) el?.act?.('Interact', { once: true });
    }
    if (e.type === 'gateOpened' || e.type === 'gateLocked' || e.type === 'snowball' || e.type === 'porchSwitch') {
      const i = PLAYERS.indexOf(e.playerId);
      elves[i]?.act?.('Interact', { once: true });
    }
    if (e.type === 'complete' && ending < 0) {
      run.dispatch({ type: 'completeChapter', at: performance.now(), chapterId: 1 });
      ending = 0;
    }
    if (e.type === 'caught') {
      caughtAt = elapsed;
      const i = PLAYERS.indexOf(e.playerId);
      caughtWho = i;
      elves[i]?.act?.('HitRecieve', { once: true });
      tracks.forget(e.playerId);
      shown.delete(e.playerId); // 마지막 엄폐물 뒤로 바로
    }
  }

  function draw(frame: number): void {
    const kf = 1 - Math.exp(-frame * 22);
    let mine: Ch1Action = { kind: 'none' };
    let theirs: Ch1Action = { kind: 'none' }; // 한 키보드 2인: 2P(방향키) 행동
    state.players.forEach((p, i) => {
      const e = elves[i]!;
      const ps = follow(p.id, p.x, p.z, p.facing, kf);
      if (p.connected) tracks.walk(p.id, ps.x, ps.z, !!p.crouching);
      else tracks.forget(p.id);
      e.root.position.set(ps.x, ps.y, ps.z);
      e.root.rotation.y = ps.yaw;
      const held = state.items.find((it) => it.carriedBy === p.id);
      const since = elapsed - (actAt.get(p.id) ?? -9);
      e.animate(elapsed, p.moving, {
        carry: held || p.mapOpen ? 'light' : 'none',
        act: since >= 0 && since < 0.35 ? since / 0.35 : 0,
        tired: false,
        span: held ? gifts.get(held.id)!.span : p.mapOpen ? 0.42 / ELF_SCALE : undefined,
        crouch: !!p.crouching,
      });
      e.root.updateMatrixWorld(true);
      // 지도: 편 요정 손 위 종이 + 화면 아래 모서리 그림
      const pm = paperMaps[i]!;
      pm.visible = p.mapOpen;
      if (p.mapOpen) {
        const measured = e.carryFrame?.(cf.pos, cf.quat);
        placeOnHands(pm, measured ? cf : null, ps, ELF_SCALE);
        if (!measured) pm.position.y += ps.y;
        pm.rotateX(-0.6);
      }
      maps.set(i, p.mapOpen && (!net || p.id === ME), ELF_LOOKS[i]!.hat); // 여러 기기: 내 지도만 내 화면에
      if (elapsed - caughtAt > 0.7 || i !== caughtWho) e.act?.(null);
      const a = run.canPlay ? planAction(state, p.id) : ({ kind: 'none' } as const);
      if (p.id === ME) mine = a;
      if (!net && p.id === 'p1') theirs = a;
      const ring = rings[i]!;
      const tgt = a.kind === 'pick' ? state.items.find((q) => q.id === a.itemId)! : null;
      ring.visible = tgt !== null;
      if (tgt) ring.position.set(tgt.x, porchGroundY(tgt) + 0.03 + i * 0.005, tgt.z);
      ring.scale.setScalar(0.8 + Math.sin(elapsed * 6) * 0.05);
    });
    for (const it of state.items) {
      const g = gifts.get(it.id)!;
      const idx = it.carriedBy ? state.players.findIndex((q) => q.id === it.carriedBy) : -1;
      if (idx >= 0) {
        const e = elves[idx]!;
        const ps = shown.get(state.players[idx]!.id)!;
        const measured = e.carryFrame?.(cf.pos, cf.quat);
        placeOnHands(g.v, measured ? cf : null, ps, ELF_SCALE);
        if (!measured) g.v.position.y += ps.y;
      } else if (state.placed.includes(it.id)) {
        // 현관에 놓은 선물: 계단 윗단, 문 바로 앞(눈밭 바닥이 아니라)
        const k = CH1_START.items.findIndex((q) => q.id === it.id);
        const d = space.doorstep[Math.max(0, k)]!;
        placeOnGround(g.v, d.x, d.z);
        g.v.position.y = d.y;
        g.v.rotation.y = YAW_BACK + (k ? -0.25 : 0.2);
      } else {
        placeOnGround(g.v, it.x, it.z);
        g.v.position.y = porchGroundY(it);
      }
      holdTween.apply(it.id, g.v, idx >= 0, elapsed);
    }
    const actionIcon = iconOf(mine);
    // 선물을 든 요정이 앞마당에 들어서면 현관 발판(놓을 곳)을 살짝 빛낸다
    space.markDelivery(state.found && state.placed.length < CH1_START.items.length && state.players.some((p) => p.id === ME && state.items.some((i) => i.carriedBy === p.id)));
    controls.update(actionIcon, actionIcon === 'throw' ? 'F' : 'E');
    if (!net) {
      const icon2 = iconOf(theirs);
      controls.update2(icon2, icon2 === 'throw' ? '/' : 'Enter', [ELF_LOOKS[0]!.hat, ELF_LOOKS[1]!.hat] as const);
    }
    // 앉기 안내: 유나네를 찾은 뒤(앞마당에서 숨을 때) 키보드 화면에 [C] + 앉기 그림
    const meP = state.players.find((p) => p.id === ME);
    controls.crouchHint(state.found && ending < 0, !!meP?.crouching, net ? 'C' : 'C · ⇧'); // 2P는 오른쪽 Shift
    space.update(elapsed);
    // 유나네 대문: 열리면 0.7초에 걸쳐 안쪽으로 활짝. 가짜 집 대문은 덜컹
    gateK = state.gateOpen ? Math.min(1, gateK + frame / 0.7) : 0;
    space.setGateOpen(gateK * gateK * (3 - 2 * gateK));
    for (const [id, at0] of rattles) {
      const rk = (elapsed - at0) / 0.5;
      space.rattleGate(id, Math.min(1, rk));
      if (rk >= 1) rattles.delete(id);
    }
    const gz = gazeOf(state);
    // 유나가 일어나 돌아서기 시작하면 짧은 소리(무궁화 꽃이… 의 "피었습니다")
    if (gz.phase === 'turn' && lastPhase !== 'turn' && ending < 0) playSfx('tick');
    lastPhase = gz.phase;
    // 초인종: 눈뭉치에 맞으면 단추가 잠깐 빛난다
    space.ringBell(Math.min(1, (elapsed - bellAt) / 1.2));
    // 현관 센서등: 켜짐(요정이 다가옴) · 스위치로 끔
    const switchSeconds = Math.ceil(state.switchOff ?? 0);
    space.setPorchLight((state.lightOn ?? 0) > 0 ? 1 : 0, switchSeconds > 0);
    // (글 안내 없음: 조준은 떨어질 곳 고리, 센서등은 꺼진 모습으로만 보여 준다)
    // 눈뭉치: 손에 쥔 것 · 힘 모을 때 떨어질 자리 · 날아가는 것 · 떨어진 자국
    state.players.forEach((p, i) => {
      const e = elves[i]!;
      const hb = inHand[i]!;
      hb.visible = !!p.snowball;
      if (p.snowball) {
        const ps = shown.get(p.id) ?? p;
        if (e.hands?.(_hl, _hr)) hb.position.copy(_hr).add(new THREE.Vector3(0, 0.08, 0));
        else hb.position.set(ps.x, e.root.position.y + 1.2 * ELF_SCALE, ps.z);
      }
      // 눈뭉치를 쥐고 있으면 떨어질 곳을 늘 보여 준다(과녁이면 과녁에, 벽이면 벽에 서서, 아니면 눈밭에 눕혀)
      const ar = aimRings[i]!;
      ar.visible = !!p.snowball && (!net || p.id === ME);
      if (ar.visible) {
        const aimYaw = p.id === ME || !net ? aimPreview.get(p.id) : undefined;
        const tg = aimThrow(state, { ...p, aimYaw });
        const upright = tg.target !== null || tg.wall;
        ar.rotation.set(upright ? 0 : -Math.PI / 2, upright ? CAMERA_YAW : 0, 0);
        ar.position.set(tg.x, upright ? tg.y : porchGroundY(tg) + 0.04, tg.z);
        ar.scale.setScalar((tg.target ? 0.95 : 0.7) + Math.sin(elapsed * 10) * 0.08);
        (ar.material as THREE.MeshBasicMaterial).color.set(tg.target ? '#7ee08a' : '#ffd84a');
      }
    });
    const balls = state.balls ?? [];
    while (flyingBalls.length < balls.length) {
      const m = new THREE.Mesh(ballGeo, snowMat);
      scene.add(m);
      flyingBalls.push(m);
    }
    flyingBalls.forEach((m, k) => {
      const b = balls[k];
      m.visible = !!b;
      if (!b) return;
      const u = Math.min(1, b.t / b.dur);
      const dist = Math.hypot(b.x1 - b.x0, b.z1 - b.z0);
      // 초인종에 맞는 눈뭉치는 초인종 높이에서 끝난다(빗나가면 땅까지)
      const endY = b.y1 !== undefined && (b.target || b.wall) ? b.y1 : b.target === 'doorbell' ? DOORBELL.y : b.target === 'window' ? WINDOW_TARGET.y : b.target === 'bucket' ? BUCKET.y : porchGroundY({ x: b.x1, z: b.z1 });
      const startY = porchGroundY({ x: b.x0, z: b.z0 }) + 1.3 * ELF_SCALE;
      m.position.set(b.x0 + (b.x1 - b.x0) * u, startY * (1 - u) + endY * u + 4 * (1 + dist * 0.12) * u * (1 - u), b.z0 + (b.z1 - b.z0) * u);
    });
    for (let k = splats.length - 1; k >= 0; k--) {
      const sp = splats[k]!;
      const age = elapsed - sp.at;
      // 2.5초 남아 있다가 1.5초에 걸쳐 녹는다
      (sp.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.92 * Math.min(1, 1 - (age - 2.5) / 1.5));
      if (age > 4) {
        scene.remove(sp.m);
        splats.splice(k, 1);
      }
    }
    if (ending < 0) {
      space.setGaze(gz.phase, gz.k, elapsed);
      // 현관문: 초인종에 나온 유나가 문을 열고 두리번(왼쪽·가운데·오른쪽), 들어가며 닫는다
      if (gz.phase === 'door') {
        const sec = gz.k * DOOR_AT;
        const open = Math.min(1, sec / 0.3, (DOOR_AT - sec) / 0.3);
        space.setDoor(open, Math.round(Math.sin(sec * 2.4)));
      } else space.setDoor(0, null);
    } else if (updateEnding(frame)) return;
    // 들킴: 창 위 빨간 느낌표
    const bk = elapsed - caughtAt;
    bang.visible = bk >= 0 && bk < 1.3;
    if (bang.visible) bang.position.copy(space.windowCenter).add(new THREE.Vector3(0, 2.0 + Math.sin(bk * 12) * 0.08, 0));
    // 찾았을 때: 유나네 창가가 따뜻하게 한 번 숨쉰다
    if (foundAt >= 0) {
      const k = Math.max(0, 1 - (elapsed - foundAt) / 1.6);
      space.yunaPlaceholder.scale.setScalar(1 + 0.08 * Math.sin(k * Math.PI * 3) * k);
    }

    // 카메라: 처음엔 아치~유나네 한 화면 → 두 요정을 함께, 골목 끝(유나네) 쪽을 조금 앞세운다
    establish = Math.max(0, establish - frame);
    let want = { x: ESTABLISH.x, z: ESTABLISH.z, viewH: ESTABLISH.viewH };
    if (establish === 0) {
      // 유나네를 찾은 뒤 앞마당 가까이 있으면: 유나 창가와 현관문도 늘 한 화면에(창가·문간의 유나가 보여야 숨는다)
      const near = state.found && state.players.some((p) => p.connected && toLane(p).s > YARD.front - 8);
      const house = near ? [W(YARD.back + 11, YUNA_WINDOW.t + 1), W(YARD.back + 11, PORCH_T - 1)] : []; // 문 위 센서등까지(화면 위 안내 칸에 가리지 않게)
      want = frameFor([...state.players.filter((p) => p.connected), ...house], near ? null : goalOf(), aspect, CAMERA_YAW, CAMERA_PITCH);
      const held = deadZone(camTarget, want);
      // 사람 크기 집 사이 골목: 광장보다 조금 넓게 보여 둘레(우편함·화분)가 함께 들어오게
      want = { ...want, x: held.x, z: held.z, viewH: want.viewH * VIEW_K };
    }
    const safe = touchDevice ? (0.1 * viewH) / Math.sin(CAMERA_PITCH) / Math.SQRT2 : 0;
    const tx = Math.max(CH1_BOUNDS.minX, Math.min(CH1_BOUNDS.maxX, want.x + safe));
    const tz = Math.max(CH1_BOUNDS.minZ, Math.min(CH1_BOUNDS.maxZ, want.z + safe));
    const k = snapCamera ? 1 : 1 - Math.exp(-frame * 3);
    const kz = snapCamera ? 1 : 1 - Math.exp(-frame * (want.viewH > viewH ? 4 : 1.2));
    snapCamera = false;
    camTarget.x += (tx - camTarget.x) * k;
    camTarget.z += (tz - camTarget.z) * k;
    const nextH = viewH + (want.viewH - viewH) * kz;
    if (Math.abs(nextH - viewH) > 1e-3) {
      viewH = nextH;
      applyView();
    }
    camera.position.copy(camTarget).add(camOffset);
    camera.lookAt(camTarget);
    light.follow(camTarget.x, camTarget.z, viewH * aspect, viewH / Math.sin(CAMERA_PITCH));
    for (const g of gifts.values()) g.outline.set(null);
    state.players.forEach((p, i) => {
      if (!run.canPlay || !p.connected) return;
      const a = planAction(state, p.id);
      if (a.kind === 'pick') {
        const o = gifts.get(a.itemId)!.outline;
        if (!o.group.visible) o.set(ELF_LOOKS[i]!.hat);
      }
    });
    snow.update(frame, camTarget.x, camTarget.z, viewH * 1.3);
    marks.update(
      state.players.map((p, i) => {
        const ps = shown.get(p.id) ?? p;
        const v = new THREE.Vector3(ps.x, elves[i]!.root.position.y + 0.7 * ELF_SCALE, ps.z).project(camera);
        return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight, color: ELF_LOOKS[i]!.hat };
      }),
      host.clientWidth,
      host.clientHeight,
    );
    const pts: THREE.Vector3[] = [];
    for (const p of state.players) if (p.connected) pts.push(new THREE.Vector3(p.x, 0.5 * ELF_SCALE, p.z), new THREE.Vector3(p.x, 1.05 * ELF_SCALE, p.z));
    fader.update(pts, frame);
    renderer.render(scene, camera);
    // 들킴 암전: 어두워짐(0.5초) → 깜깜(이때 대문 앞으로) → 밝아짐
    const ct = state.caughtPause > 0 ? CAUGHT_PAUSE - state.caughtPause : -1;
    fade.style.opacity = String(ct < 0 ? 0 : ct < 0.5 ? ct / 0.5 : ct < 0.9 ? 1 : Math.max(0, (CAUGHT_PAUSE - ct) / (CAUGHT_PAUSE - 0.9)));
  }

  /**
   * 끝 장면(약 9초): 성에가 걷히고 사진기가 창가로 → 현관 선물이 사라진다(유나가 들여감) → 유나가 창가로 돌아와
   * 새 스케치북에 다 그린 고래(꼬리까지)를 펼쳐 보이고 → 번쩍 들어 올린다(그리는 과정은 보여 주지 않는다: 2026-11-28 사용자).
   * 그리면 true(이번 프레임은 끝 장면으로 그렸다)
   */
  function updateEnding(frame: number): boolean {
    // 끝 영상(사용자 그림 애니메이션): 사진기가 현관에 닿으면 → 유나가 선물을 발견하고 고래를 그려 들어 보인다 → 2장으로.
    // 영상을 못 틀면 아래 3D 끝 장면을 그대로 이어 간다
    if (endClip) {
      if (endClip.update(frame)) {
        endClip.dispose();
        endClip = null;
        endClipDone = true;
        if (!endClipFailed) ending = Math.max(ending, ENDING_LEN);
      } else return true;
    }
    if (!endClipDone && ending >= ENDING_CLIP_AT && ending < ENDING_LEN) {
      endClip = createCinemaPlayer(document, 'ch1-ending', () => {
        endClipFailed = true;
        return { update: () => true, t: 0, skip() {}, dispose() {} };
      });
      return true;
    }
    ending += frame;
    if (ending > ENDING_LEN) sto.next(); // 이야기 모드: 끝 장면 뒤 2장으로
    const t = ending;
    const sg = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
    const ez = (x: number) => x * x * (3 - 2 * x);
    // 성에 걷힘
    const frost = space.frost as THREE.Mesh;
    (frost.material as THREE.MeshBasicMaterial).opacity = FROST_OPACITY * (1 - sg(0, 1.2));
    // 현관: 유나가 문을 열고 선물을 발견해 들여간다(문간 유나가 내려다본다) → 문을 닫는다
    space.setDoor(t < 2.0 ? 1 : Math.max(0, 1 - (t - 2.0) / 0.4), t < 2.0 ? 0 : null, t > 0.5, true); // 내려다보다가 활짝 웃는다
    const take = sg(0.9, 1.7);
    for (const [, g] of gifts) g.v.scale.setScalar(Math.max(0.001, (1 - take) * (g.v.userData.baseScale as number)));
    fade.style.opacity = '0';
    fader.update([], frame); // 놀이 중 흐려 둔 담·집을 되돌린다(끝 장면 화면 옆에 반투명 유령이 남지 않게)
    document.body.classList.add('cutscene');
    // 유나: 선물을 들고 창가로 돌아와 → 다 그린 고래를 펼쳐 보인다
    if (space.yunaModel) {
      // 3D 유나: 창가로 돌아와 잠깐 밖을 보다가 에셋 안의 스케치북(다 그린 고래)을 머리 위로 들어 보인다
      space.setGaze(t < 2.4 ? 'door' : t < 4.0 ? 'look' : 'show', 0, t);
      book.visible = false;
    } else {
      space.setGaze(t < 2.4 ? 'door' : t < 3.2 ? 'turn' : 'look', t < 2.4 ? 0 : sg(2.4, 3.2), t);
      book.visible = t > 2.8;
    }
    drawBook(1); // 다 그린 고래
    // 책상에 눕혀 둔 스케치북을 세워 가슴 앞에 펼쳐 보인다(얼굴을 가리지 않게 턱 아래까지만: 웃는 얼굴 + 다 그린 고래)
    const lift = ez(sg(4.2, 5.0));
    const base = space.yunaPlaceholder.position;
    book.position.set(0, base.y + 0.28 + lift * 0.06, 1.5 * 0.75 + 0.05);
    book.rotation.set(-1.0 * (1 - lift), 0, 0);
    book.scale.setScalar(0.55 + 0.25 * ez(sg(2.8, 3.4)) + 0.06 * lift);
    if (lift > 0 && !space.yunaModel) space.yunaPlaceholder.position.y = base.y + Math.abs(Math.sin(t * 7)) * 0.12 * lift;
    // 사진기: 지금 화면에서 현관 앞으로(유나가 선물을 발견) → 2.2~3.2초에 창 앞으로 옮겨 간다
    const k = ez(sg(0, 1.4));
    const toWin = ez(sg(2.2, 3.2));
    const wc = space.windowCenter;
    const dc = space.doorCenter;
    const look = new THREE.Vector3().lerpVectors(dc, wc, toWin);
    const lane = toLane(look);
    const front = W(lane.s - 7.5 - 1.5 * (1 - toWin), lane.t + 0.6);
    const from = camera.position;
    endCam.position.set(from.x + (front.x - from.x) * k, from.y + (3.4 + 0.6 * (1 - toWin) - from.y) * k, from.z + (front.z - from.z) * k);
    endCam.lookAt(look.x, look.y - 0.3 * k, look.z);
    endCam.aspect = aspect;
    endCam.updateProjectionMatrix();
    renderer.render(scene, endCam);
    return true;
  }

  /** 앞세워 보여 줄 곳: 골목 끝 유나네 담(아직 못 찾았으면), 찾았으면 앞마당 */
  function goalOf(): Pt | null {
    // 찾기 전에는 사진기가 유나네 쪽을 앞세우지 않는다(어느 집인지 화면이 알려 주면 안 된다)
    if (state.found) return W(YARD.back + 2.2, YUNA_WINDOW.t - 3); // 유나 창가가 늘 화면에(무궁화 꽃: 돌아서는 게 보여야 한다)
    return null;
  }

  if (import.meta.env.DEV || params.has('test') || isAdmin()) {
    (window as unknown as Record<string, unknown>).__lastgift = {
      ch1: () => JSON.parse(JSON.stringify(state)) as Ch1State,
      story: () => (story ? story.t : null),
      skipStory: () => story?.skip(),
      ending: () => ending,
      seekEnding: (t: number) => {
        if (ending < 0) return;
        ending = t;
        if (endClip && t >= ENDING_LEN) endClip.skip();
      },
      endClip: () => (endClip ? endClip.t : endClipDone ? 'done' : null),
      skipEndClip: () => endClip?.skip(),
      /** 시험(여러 기기 이어 붙이기): 방장이 이 장을 바로 마친 것으로(사건을 참가자에게도 보낸다) */
      debugWin: () => {
        const e = { type: 'complete' } as Ch1Event;
        state = { ...state, complete: true };
        onEvent(e);
        net?.emit([e]);
      },
      gaze: () => gazeOf(state),
      fade: () => Number(fade.style.opacity),
      /** 시험·촬영: 현관등 스위치를 꺼 둔 것으로 */
      lightSwitchOff: () => {
        state = { ...state, switchOff: 9999, lightOn: 0 };
      },
      /** 시험·촬영: 창문을 톡 친 것으로 */
      tapWindow: () => {
        const c = W(WINDOW_TARGET.s, WINDOW_TARGET.t);
        state = { ...state, balls: [...(state.balls ?? []), { from: PLAYERS[1] ?? 'p0', x0: c.x, z0: c.z, x1: c.x, z1: c.z, t: 0, dur: 0.01, target: 'window' }] };
      },
      /** 시험·촬영: 유나네를 찾은 것으로(사진기가 창가·현관을 앞세운다) */
      debugFound: () => {
        state = { ...state, found: true, gateOpen: true };
      },
      /** 시험·촬영: 초인종을 맞힌 것으로(유나가 현관으로 나온다) */
      hitDoorbell: () => {
        const c = W(DOORBELL.s, DOORBELL.t);
        state = { ...state, balls: [...(state.balls ?? []), { from: PLAYERS[1] ?? 'p0', x0: c.x, z0: c.z, x1: c.x, z1: c.z, t: 0, dur: 0.01, target: 'doorbell' }] };
      },
      /** 시험·촬영: 유나가 현관으로 나가는 길(걸어 나감 → 문간 → 돌아옴)을 바로 시작 */
      debugYunaAway: () => {
        state = { ...state, yunaAway: YUNA_AWAY, peer: 0 };
      },
      doorstep: () => space.doorstep.map((v) => ({ ...toLane({ x: v.x, z: v.z }), y: v.y })),
      setTime: (t: number) => {
        // 시험: 유나 시선 시계를 처음부터(센서등·창문 톡으로 밀린 것도 되돌린다)
        state = { ...state, time: t, gazeShift: 0, peer: 0 };
      },
      ch1Events: () => events.map((e) => ({ ...e })),
      run: () => ({ ...run.state }),
      playLog: () => meter.current(),
      maps: () => PLAYERS.map((_, i) => maps.isOpen(i)),
      lane: (x: number, z: number) => toLane({ x, z }),
      world: (s: number, t: number) => W(s, t),
      debugPlace: (id: string, s: number, t: number, facing = 0) => {
        const p = W(s, t);
        state = { ...state, players: state.players.map((q) => (q.id === id ? { ...q, x: p.x, z: p.z, facing } : q)) };
        snapCamera = true;
        establish = 0;
      },
      toScreen: (x: number, z: number, y = 0) => {
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
      },
      camera: () => ({ target: { x: camTarget.x, z: camTarget.z }, viewH, aspect }),
    };
  }
}
