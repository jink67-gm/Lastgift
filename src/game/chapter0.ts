// 0장 · 광장에 떨어진 선물 다섯 개: 그림 이름표를 보고 네 배달지 표식 아래로 나눈다(명세서 §4 0장, §5).
//   ?chapter=0  한 기기에서 둘이(1P WASD+E·터치, 2P 방향키+Enter). 여러 기기 연결은 STEP 07 통합 때 붙인다.
// 새 시도면 먼저 프롤로그(단체사진·썰매 불시착, game/prologue.ts)를 튼다. 시험 모드(?test)는 &prologue가 있을 때만 튼다.
import { createSnowTracks } from '../scene/snowTracks';
import { createHoldTween, giftScale, holdSpan, placeOnGround, placeOnHands } from '../scene/hold';
import * as THREE from 'three';
import { isAdmin } from '../ui/admin';
import { addHaze, createBackdrop } from '../scene/backdrop';
import { gripPos, needsSwap, type SewingInput } from '../core/sewing';
import { createSorting, fixAllParts, homeRudolphs, onIce, planAction, revealAll, step, throwPath, type SortAction, type SortEvent, type SortState } from '../core/sorting';
import { baseViewH, deadZone, frameFor, type Pt } from '../core/framing';
import { PLAZA_DRESSING, PLAZA_PROPS, SLEIGH } from '../data/plaza';
import { VILLAGE_BOUNDS, nearStreet } from '../data/village';
import { CH0, COLLECT, DIG, HOLD, ICE, inCollect, PARTS, RUG_Y, SHAKE, SNOW_SOURCES, SORT_GIFTS, THROW } from '../data/chapter0';
import { createDigMound, createIcePatch, createPart, createPlayFx, createSnowball, createSnowHeap } from '../scene/ch0Play';
import { playSfx } from '../audio/sfx';
import { ELF_LOOKS } from '../data/elves';
import { attachKeyboard, KeyState, KEYMAP_P1, KEYMAP_P2 } from '../input/keyboard';
import { mergeIntents } from '../input/merge';
import { browserStorage, CheckpointStore, loadSettings, saveSettings } from '../save/store';
import { createMarkers, createSkidTrails } from '../scene/chapter0';
import { createWinterLight, setShadows } from '../scene/winterLight';
import { createStaminaBar, createSwapSign } from '../scene/chapter2';
import { createElfAvatar } from '../scene/elfAvatar';
import { createDoto, createKongi, createSanta } from '../scene/characters';
import { createHerd, grazeClip, type HerdId } from '../scene/reindeer';
import { RUDOLPH_FOLLOW, RUDOLPH_HITCH, RUDOLPH_IDS, RUDOLPH_LOST } from '../data/rudolph';
import { photoLineup, beatAt } from '../core/prologue';
import { createPrologue, type Prologue } from './prologue';
import { animateSantaInspect } from './santaInspect';
import { createGift, createTargetRing } from '../scene/gifts';
import type { Models } from '../scene/models';
import { createOcclusionFader } from '../scene/occlusionFade';
import { createOutline } from '../scene/outline';
import { createSnowfall } from '../scene/snowfall';
import { AutoQuality, effectiveQuality, snowCount, type Quality } from '../core/quality';
import { createSettingsUi } from '../ui/settings';
import { createOffscreenMarks } from '../ui/offscreen';
import { createPlaza, townBench, townLamp } from '../scene/plaza';
import { TOWN } from '../data/townScale';
import { LocalRun } from '../session/localRun';
import { createPlayMeter } from '../session/playMeter';
import { sfxEvent } from '../audio/sfx';
import type { TeamRun } from '../session/mirrorRun';
import { playerBack, playerGone } from '../core/presence';
import { IDLE_INTENT } from '../input/intent';
import { sewingIcon, type ActionIcon } from '../ui/actionIcons';
import { createControls } from '../ui/controls';
import { createHud } from '../ui/hud';
import { toSewingInput } from './chapter2';
import { storyFor, type StoryOptions } from './story';

const CAMERA_YAW = Math.PI / 4;
// 내려다보는 각(땅 기준). 광장 너머 골목·지붕이 보이게 35.3°에서 낮췄다(비교 촬영: docs/screens/04-2-plaza).
// 시험 모드에서만 ?pitch=도(°)로 바꿔 비교할 수 있다. 좌우 축(yaw)은 그대로라 같은 키 = 같은 화면 방향.
const testParams = new URLSearchParams(location.search);
const CAMERA_PITCH = (testParams.has('test') && testParams.get('pitch') ? Number(testParams.get('pitch')) : 30) * (Math.PI / 180);
/** 처음 몇 초 광장 전체를 넓게 보여 주는 구도(배달지 네 곳과 썰매가 한 화면에) */
const ESTABLISH = { x: 0, z: -2, viewH: 26, sec: 3.2 }; // 둥근 광장 전체(가운데 트리·골목 넷·썰매)가 들어오게
const SIM_DT = 1 / 60;
/**
 * 요정 크기: 0장 화면에서 1.2배(모자 제외 키 약 1.32). 문(2.8)·벤치 좌판(1.0)·재봉틀 상자(0.6)와 견줘 정했다.
 * 시험 모드에서만 ?elf=배율로 바꿔 비교할 수 있다. 판정(충돌 반지름·손잡이 거리)은 그대로다.
 */
/** 빛 끈이 팽팽해질 때·끊길 때의 붉은빛 */
const LEASH_RED = '#ff5a4a';
const LEASH_RED_C = new THREE.Color(LEASH_RED);
const ELF_SCALE = testParams.has('test') && testParams.get('elf') ? Number(testParams.get('elf')) : 1.2;
/** 시험 모드 느리게(동작을 여러 장으로 찍어 확인할 때). 1 = 평소 */
const TEST_SLOW = testParams.has('test') && testParams.get('slow') ? Number(testParams.get('slow')) : 1;
/** 시험 모드 확대(동작을 가까이서 확인할 때). 1 = 평소 */
const TEST_ZOOM = testParams.has('test') && testParams.get('zoom') ? Number(testParams.get('zoom')) : 1;
/** 가벼운 선물은 가슴에 두 손으로 안는다(머리 위로 들면 긴 모자 위에 떠 보였다, `scene/hold.ts`) */

function iconOf(a: SortAction): ActionIcon {
  if (a.kind === 'pick') return 'pick';
  if (a.kind === 'drop') return 'drop';
  if (a.kind === 'blocked') return 'blocked';
  if (a.kind === 'sewing') return a.sub.kind === 'none' ? 'none' : sewingIcon(a.sub.kind);
  if (a.kind === 'dig') return 'dig';
  if (a.kind === 'shake') return 'shake';
  if (a.kind === 'give') return 'give';
  if (a.kind === 'snowball') return 'snowball';
  if (a.kind === 'throw') return 'throw';
  if (a.kind === 'bell') return 'bell';
  if (a.kind === 'calm') return 'rein';
  return 'none';
}

export function startChapter0(models: Models, opts?: StoryOptions): void {
  const sto = storyFor(opts, 'dev-ch0');
  const net = opts?.net;
  const guest = net?.role === 'guest';
  /** 이 시도의 요정들(한 기기 둘, 여러 기기는 방장이 시작할 때 정한 2~4명) */
  const PLAYERS: readonly string[] = net ? net.slots : ['p0', 'p1'];
  /** 이 기기가 움직이는 요정 */
  const ME = net?.me ?? 'p0';
  const host = document.getElementById('game')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // 품질 설정에서 다시 정한다(applyQuality)
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  // 실제 그림자: 터치 기기(태블릿·폰)는 작은 그림자 지도, ?noshadow면 끈다(발밑 원형 그림자는 남는다)
  const params = new URLSearchParams(location.search);
  const touchDevice = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  // ?quality=low: 실시간 그림자·눈결·노멀맵을 뺀다(길·표식·골목은 색으로 그대로 보인다)
  const low = params.get('quality') === 'low';
  const light = createWinterLight(scene, renderer, { shadows: !low && !params.has('noshadow'), mapSize: touchDevice ? 1024 : 2048 });
  const lowScene = low || loadSettings(browserStorage()).quality === 'low';
  const plaza = createPlaza(models, lowScene ? 'low' : 'normal', true);
  setShadows(plaza, true);
  scene.add(plaza);
  // 눈 위 발자국
  const tracks = createSnowTracks();
  scene.add(tracks.mesh);
  // 광장 너머: 1·3·4장과 같은 산·숲·하늘(광장과 둘레 집, 사진기 쪽 남동은 비운다).
  // 낮음: 광장은 집으로 둘러싸여 하늘이 조금만 보인다 → 먼 배경을 빼서 가볍게(낮음 0장 FPS가 반으로 떨어졌다)
  if (!lowScene) {
    scene.add(createBackdrop(models, { center: { x: 0, z: 0 }, forest: [16, 95], trees: 260, keepOut: (p) => Math.hypot(p.x, p.z) < 32 || (p.x + p.z > 10 && Math.hypot(p.x, p.z) < 70) || nearStreet(p.x, p.z, 18) })); // 마을 거리 자리(요정이 걸어 들어간다)는 숲을 비운다
    addHaze(scene);
  }
  const markers = createMarkers();
  /**
   * 0장 끝 장면(다 나누면): 1P(연결된 첫 요정)가 물고기 자루 앞으로 걸어가 두 손으로 들어 등에 메고(1.2초, 1장은 1P가 멘 채 시작),
   * 모두 유나네 골목 쪽을 보고 몇 걸음 → 1장. 화면만(판정과 무관). 방장·참가자 모두 같은 상태에서 같은 요정을 고른다
   */
  /** 끝 장면: 연결된 앞의 두 요정이 유나의 선물(스케치북·색연필)로 걸어가 하나씩 집어 들고 → 유나네 골목 쪽으로 몇 걸음 */
  let ending: { clock: number; carry: { elf: number; item: string; from: { x: number; z: number } }[] } | null = null;
  // 끝 장면: 집어 들기 → 트리 앞에서 유나네 골목까지 금빛 별이 차례로 켜진다(다음 갈 곳, 글·표지판 없이) → 빛을 따라 골목으로
  const ENDING = { walk: 1.3, pick: 1.45, trail: 2.0, go: 2.9, next: 7.2 } as const;
  const trail = createGuideTrail(COLLECT, PLAZA_DRESSING.alleyMouth);
  scene.add(trail.root);
  scene.add(markers.root);
  // 썰매에서 떨어진 물건이 미끄러진 자국: 자국 끝에 주울 물건이 있다
  const sleighAt = PLAZA_PROPS.find((p) => p.kind === 'sleigh')!;
  const skidTrails = createSkidTrails(sleighAt, [...SORT_GIFTS.filter((g) => g.id !== SHAKE.item), ...PARTS, CH0.crateStart]);
  scene.add(skidTrails);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 700);
  const camOffset = new THREE.Vector3(Math.sin(CAMERA_YAW) * Math.cos(CAMERA_PITCH), Math.sin(CAMERA_PITCH), Math.cos(CAMERA_YAW) * Math.cos(CAMERA_PITCH)).multiplyScalar(40);
  // 움직임 줄이기를 고른 기기는 처음 넓은 구도 없이 바로 시작
  // 기기 설정(동작 줄이기) 또는 게임 설정 「움직임 줄이기」
  const reduceMotion = (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) || loadSettings(browserStorage()).noShake;
  const camTarget = new THREE.Vector3(ESTABLISH.x, 0, ESTABLISH.z);
  let viewH = reduceMotion ? 0 : ESTABLISH.viewH;
  let establish = reduceMotion ? 0 : ESTABLISH.sec;
  let aspect = 1;
  function applyView(): void {
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
  }
  function resize(): void {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    aspect = w / Math.max(h, 1);
    if (viewH === 0) viewH = baseViewH(aspect);
    applyView();
  }
  window.addEventListener('resize', resize);
  resize();

  let sort: SortState = createSorting(PLAYERS);
  let snapCamera = false;
  const events: SortEvent[] = [];

  const k1 = new KeyState(KEYMAP_P1);
  const k2 = new KeyState(KEYMAP_P2);
  attachKeyboard(window, k1);
  attachKeyboard(window, k2);
  const controls = createControls(document);
  const hud = createHud(document);

  // 개인 설정(그래픽 품질·눈발·FPS 표시): 이 기기에만 저장. ?quality=low는 시작 품질을 낮음으로 고정
  const kv = browserStorage();
  const settings = createSettingsUi(document, loadSettings(kv));
  const forcedLow = low;
  const auto = new AutoQuality();
  let quality: Quality = forcedLow ? 'low' : effectiveQuality(settings.value.quality, null);
  const snow = createSnowfall(() => renderer.getPixelRatio());
  scene.add(snow.points);
  function applyQuality(): void {
    const q = forcedLow ? 'low' : effectiveQuality(settings.value.quality, auto.result);
    quality = q;
    renderer.setPixelRatio(q === 'low' ? 0.5 : Math.min(window.devicePixelRatio, 2));
    resize();
    light.setShadows(q === 'normal' && !params.has('noshadow'), scene);
    snow.setCount(snowCount(q, settings.value.reducedSnow));
  }
  settings.onChange((s) => {
    saveSettings(kv, s);
    applyQuality();
  });
  const marks = createOffscreenMarks(document, PLAYERS.length);

  // 새 시도(0장): 프롤로그 연출 → 플레이. 이어 하기(체크포인트)·시간 초과 재시도면 프롤로그 없이 바로 플레이
  const makeRun = () => new LocalRun(new CheckpointStore(browserStorage()), hud, sto.roomId, 'p0');
  const run: TeamRun = net ? net.bindRun(hud, makeRun) : makeRun();
  run.attachVisibility(document);
  run.onEffect((e) => {
    if (e.type === 'retry') sort = createSorting(PLAYERS);
  });
  run.dispatch({ type: 'start', at: performance.now() });
  const wantPrologue = run.state.phase === 'cutscene' && (!testParams.has('test') || testParams.has('prologue'));
  if (run.state.phase === 'cutscene' && !wantPrologue) {
    run.dispatch({ type: 'savePhoto', at: performance.now(), photo: photoLineup(PLAYERS.map((_, i) => i)) });
    run.dispatch({ type: 'cutsceneDone', at: performance.now() });
  }
  // 여러 기기: 끊긴 요정은 멈추고 손잡이·선물을 그 자리에 놓는다 / 참가자는 방장 사건으로 소리·연출을 시작한다
  // 플레이 기록(장별 조작 시간·FPS·기기) + FPS 표시
  const meter = createPlayMeter({ chapterId: 0, run, players: PLAYERS.length, role: net?.role ?? 'local', quality: () => quality, showFps: (f, q) => settings.setFps(f, q) });
  net?.onPresence((id, on) => (sort = on ? playerBack(sort, id) : playerGone(sort, id)));
  net?.onEvents((evs) => {
    for (const e of evs as SortEvent[]) onEvent(e);
  });

  // 모델
  const elves = PLAYERS.map((_, i) => {
    const e = createElfAvatar(models, ELF_LOOKS[i]!);
    e.root.scale.multiplyScalar(ELF_SCALE);
    e.root.rotation.order = 'YXZ'; // 몸 기울기(앞뒤)는 바라보는 방향 기준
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
  // 가벼운 선물 넷을 다 모으고 재봉틀만 남으면: 재봉틀 둘레에 금빛 고리가 숨쉰다(「이것도 가져가야 해」)
  const crateRing = createTargetRing();
  crateRing.scale.setScalar(2.1);
  scene.add(crateRing);
  const bars = PLAYERS.map(() => {
    const b = createStaminaBar();
    scene.add(b.group);
    return b;
  });
  const swaps = PLAYERS.map(() => {
    const s = createSwapSign();
    scene.add(s);
    return s;
  });
  const crate = createGift('sewing');
  setShadows(crate, true);
  scene.add(crate);
  const crateOutline = createOutline(crate, 0.06);
  const gifts = new Map(
    SORT_GIFTS.map((g) => {
      const v = createGift(g.kind);
      // 요정이 두 팔을 모아 가슴에 안을 수 있는 크기
      v.scale.setScalar(giftScale(g.kind, ELF_SCALE));
      setShadows(v, true);
      scene.add(v);
      const span = holdSpan(v, ELF_SCALE);
      const outline = createOutline(v, 0.035);
      // 품에 안을 때 쓰는 크기(가로·세로·높이, 원점은 바닥 가운데). 윤곽을 붙이기 전에 잰다
      return [g.id, { v, outline, span }] as const;
    }),
  );
  // 썰매 부품 셋(도토에게 가져다준다)
  for (const q of PARTS) {
    const v = createPart(q.kind);
    v.scale.setScalar(ELF_SCALE / 1.2);
    scene.add(v);
    const span = holdSpan(v, ELF_SCALE);
    gifts.set(q.id, { v, outline: createOutline(v, 0.035), span });
  }
  // 놀거리: 스케치북이 묻힌 눈더미 · 눈뭉치 더미 · 얼음판 · 눈가루와 반짝이
  const digMound = createDigMound(0.95);
  digMound.root.position.set(DIG.x, 0, DIG.z);
  scene.add(digMound.root);
  for (const src of SNOW_SOURCES.slice(1)) {
    const h = createSnowHeap(src.r);
    h.position.set(src.x, 0, src.z);
    scene.add(h);
  }
  const ice = createIcePatch(ICE.r);
  ice.position.set(ICE.x, 0.03, ICE.z);
  scene.add(ice);
  const fx = createPlayFx(scene);
  const handBalls = PLAYERS.map(() => {
    const b = createSnowball();
    b.visible = false;
    scene.add(b);
    return b;
  });
  // 눈뭉치 힘 모으는 동안: 떨어질 자리 고리(힘만큼 멀어진다)
  const aimRings = PLAYERS.map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 28), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 6;
    m.visible = false;
    m.name = 'aimRing';
    scene.add(m);
    return m;
  });
  /** 깔개 자리로 미끄러져 가는 선물·재봉틀(놓은 자리에서) */
  const slideFrom = new Map<string, { x: number; z: number; yaw?: number }>();
  /** 반응이 시작된 때(elapsed): 눈사람·트리·도토·산타·요정·노점 흔들림, 떨어지는 색연필, 튀어나온 스케치북, 고친 부품 */
  const react = new Map<string, number>();
  // 도토 곁 고리(부품을 든 요정이 있을 때) · 남은 부품 고리(선물·재봉틀을 다 모으고 부품만 남으면)
  const dotoRing = createTargetRing();
  dotoRing.scale.setScalar(1.8);
  scene.add(dotoRing);
  const partRings = PARTS.map(() => {
    const r = createTargetRing();
    r.scale.setScalar(1.3);
    scene.add(r);
    return r;
  });

  // 산타(썰매 앞쪽을 받친다)·도토(썰매 날을 살핀다)·콩이(프롤로그 사진에서만). 광장의 기본 도형 산타는 숨긴다
  const plainSanta = plaza.getObjectByName('santa');
  if (plainSanta) plainSanta.visible = false;
  const santa = createSanta(models);
  setShadows(santa.root, true, false);
  santa.root.userData.fadeable = true;
  scene.add(santa.root);
  const doto = createDoto(models);
  doto.root.scale.multiplyScalar(ELF_SCALE);
  setShadows(doto.root, true, false);
  scene.add(doto.root);
  const kongi = createKongi(models);
  kongi.root.visible = false;
  scene.add(kongi.root);
  // 루돌프 두 마리: 불시착 때 달아나 광장 둘레에 숨었다(빨간 코가 보인다). 달래면 요정을 따라와 썰매 앞에 선다
  const rdAt = (id: HerdId) => {
    const r = sort.rudolphs.find((q) => q.id === id)!;
    return { x: r.x, z: r.z, facing: r.mode === 'home' ? RUDOLPH_HITCH[id].facing : RUDOLPH_LOST[id].facing };
  };
  const herd = createHerd(models, scene, { a: rdAt('a'), b: rdAt('b') });
  /** 썰매 앞코 양쪽(고삐가 묶이는 곳) */
  const RD_NOSE = { a: new THREE.Vector3(SLEIGH.x + 2.75, 1.1, SLEIGH.z + 0.75), b: new THREE.Vector3(SLEIGH.x + 2.75, 1.1, SLEIGH.z - 0.75) };
  // 선물·재봉틀·부품을 다 하고 루돌프만 남으면 숨은 루돌프 발밑 고리가 숨쉰다
  const rudolphRings = RUDOLPH_IDS.map(() => {
    const r = createTargetRing();
    r.scale.setScalar(2.2);
    scene.add(r);
    return r;
  });
  // 이끄는 동안 요정 손 ↔ 루돌프 목을 잇는 가는 빛 끈(멀어질수록 붉고 가늘어지다 lose m에서 툭 끊긴다)
  const leashes = RUDOLPH_IDS.map(() => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffc94a', transparent: true, opacity: 0.9, depthWrite: false }),
    );
    m.visible = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  });
  const leashA = new THREE.Vector3(), leashB = new THREE.Vector3(), leashUp = new THREE.Vector3(0, 1, 0);
  const sleighObj = plaza.getObjectByName('sleigh')!;
  const sleighHeldTilt = 0.2;
  const placeCrew = () => {
    santa.root.position.set(CH0.santaHold.x, 0, CH0.santaHold.z);
    santa.root.rotation.set(0, CH0.santaHold.facing, 0);
    doto.root.position.set(CH0.dotoFix.x, 0, CH0.dotoFix.z);
    doto.root.rotation.set(0, CH0.dotoFix.facing, 0);
    doto.act?.('Interact');
    sleighObj.rotation.order = 'YZX';
    sleighObj.rotation.z = sleighHeldTilt;
  };

  // 프롤로그(새 시도일 때만)
  let prologue: Prologue | null = null;
  /** 플레이할 때만 보이는 것(대상 고리·체력 막대·교대 표시) */
  const playOnly = (on: boolean) => {
    for (const r of rings) r.visible = on && r.visible;
    for (const b of bars) b.group.visible = on;
    for (const w of swaps) w.visible = on && w.visible;
  };
  if (wantPrologue) {
    playOnly(false);
    const starts = sort.sewing.players.map((p) => ({ x: p.x, z: p.z, facing: p.facing }));
    prologue = createPrologue({
      scene,
      elves,
      slots: PLAYERS.map((_, i) => i),
      elfScale: ELF_SCALE,
      elfStarts: starts,
      santa,
      santaHold: CH0.santaHold,
      doto,
      dotoFix: CH0.dotoFix,
      kongi,
      herd,
      rudolphLost: RUDOLPH_LOST,
      sleigh: sleighObj,
      snowPile: plaza.getObjectByName('snowPile') ?? null,
      cargo: [
        { v: crate, to: { x: CH0.crateStart.x, z: CH0.crateStart.z, facing: CH0.crateStart.yaw - Math.PI / 2 }, heavy: true },
        ...SORT_GIFTS.map((g) => ({ v: gifts.get(g.id)!.v, to: { x: g.x, z: g.z, facing: 0 } })),
        ...PARTS.map((q) => ({ v: gifts.get(q.id)!.v, to: { x: q.x, z: q.z, facing: 0.6 } })),
      ],
      // 모으는 곳·골목 그림 표지판·썰매 자국: 떨어진 뒤에 보인다(그 전에는 그림·아이콘이 하나도 없다)
      showGround: (on) => {
        markers.showMats(on);
        skidTrails.visible = on;
      },
      tags: [],
      sleighHeldTilt,
      reduceMotion,
      storm: (k) => {
        light.setStorm(k * 0.9);
        const base = snowCount(quality, settings.value.reducedSnow);
        snow.setCount(Math.min(600, base * (1 + 1.6 * k)));
        snow.setStorm(k);
      },
      snowAround: (dt, x, z, r, y) => snow.update(dt, x, z, r, y),
      onPhoto: (photo) => run.dispatch({ type: 'savePhoto', at: performance.now(), photo }),
    });
    prologue.update(0, aspect);
  } else placeCrew();

  /**
   * 손맛(2026-12-10): 키를 누르면 바로 최고 속도·떼면 바로 멈추던 것을 짧게 붙였다 떼게(가속·감속 약 0.1초).
   * 방장이 판정 틱마다 입력 이동을 부드럽게 따라가므로 여러 기기에서도 같다(참가자는 입력만 보낸다)
   */
  const ACCEL_SEC = 0.06;
  const eased = new Map<string, { x: number; y: number }>();
  function easeInputs(src: Record<string, SewingInput>): Record<string, SewingInput> {
    const k = 1 - Math.exp(-SIM_DT / ACCEL_SEC);
    const out: Record<string, SewingInput> = {};
    for (const [id, v] of Object.entries(src)) {
      const m = eased.get(id) ?? { x: 0, y: 0 };
      m.x += (v.move.x - m.x) * k;
      m.y += (v.move.y - m.y) * k;
      if (v.move.x === 0 && v.move.y === 0 && Math.hypot(m.x, m.y) < 0.04) m.x = m.y = 0;
      eased.set(id, m);
      out[id] = { ...v, move: { x: m.x, y: m.y } };
    }
    return out;
  }
  /** 화면 흔들림(움직임 줄이기면 없다): 세기(m)·남은 시간 */
  let shakeAmp = 0;
  let shakeT = 0;
  const SHAKE_SEC = 0.28;
  const kick = (amp: number) => {
    if (reduceMotion) return;
    shakeAmp = Math.max(shakeAmp * (shakeT / SHAKE_SEC), amp);
    shakeT = SHAKE_SEC;
  };
  /** 요정 걸음: 걸어온 거리(발소리·눈가루)·몸 기울기 */
  const gait = new Map<string, { dist: number; px: number; pz: number; lean: number }>();
  /** 선물 바닥 크기(집기·놓기 때 통 튀는 늘었다 줄기의 기준) */
  const baseScale = new Map<string, number>();
  /** 화면 확인용(시험 모드만): 제자리에서 걷는 동작만 보이는 요정 */
  const runInPlace = new Set<string>();
  const holdTween = createHoldTween();
  /** 손에 든 선물 자리(두 손목 가운데·방향) */
  const cf = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const fader = createOcclusionFader(scene, camera);
  /** 요정별 마지막 손 동작(집기·놓기·잡기) 시각 */
  const actAt = new Map<string, number>();
  const idle: SewingInput = { move: { x: 0, y: 0 }, actionDown: false, actionHeld: false };
  let last = performance.now();
  let acc = 0;
  let elapsed = 0;
  applyQuality();
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000;
    // 자동 품질: 시작 뒤 실제 프레임 시간을 보고 느리면 한 번 낮음으로
    meter.frame(raw);
    if (auto.feed(raw) && settings.value.quality === 'auto' && !forcedLow) applyQuality();
    const frame = Math.min(raw, 0.25) / TEST_SLOW;
    frameDt = frame;
    last = now;
    acc += frame;
    run.frame(now);
    const live = run.canPlay && !sort.complete;
    const i1 = mergeIntents(k1.sample(), controls.touch.sample());
    if (guest) {
      // 참가자: 입력만 보내고 방장 상태를 그린다
      net!.sendIntent(live ? i1 : IDLE_INTENT);
      sort = net!.remote<SortState>() ?? sort;
      elapsed += frame;
      acc = 0;
    }
    let inputs: Record<string, SewingInput> = net
      ? net.inputs(i1, live)
      : live
        ? { p0: toSewingInput(i1), p1: toSewingInput(k2.sample()) }
        : { p0: idle, p1: idle };
    while (acc >= SIM_DT) {
      const r = step(sort, easeInputs(inputs), SIM_DT);
      sort = r.state;
      for (const e of r.events) onEvent(e);
      net?.emit(r.events);
      inputs = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { ...v, actionDown: false }]));
      acc -= SIM_DT;
      elapsed += SIM_DT;
    }
    if (!guest) net?.publish(0, sort);
    if (prologue && !prologue.done) {
      prologue.update(frame, aspect);
      if (prologue.done) startPlay();
      else {
        renderer.render(scene, prologue.camera);
        prologue.afterRender(renderer.domElement);
        return;
      }
    } else if (prologue) {
      // 건너뛰기(단추·Esc)는 그림 틀 밖에서 바로 끝낸다: 끝난 것을 여기서 처음 보면 놀이를 연다
      if (!playStarted) startPlay();
      prologue.update(frame, aspect);
      if (prologue.closed) {
        prologue.dispose();
        prologue = null;
      }
    }
    draw(frame);
  });

  function onEvent(e: SortEvent): void {
    sfxEvent(e);
    events.push(e);
    // 집기·놓기·잡기·놓기·들어올리기: 그 요정의 손 뻗는 동작을 시작한다
    if (e.type === 'pick' || e.type === 'drop') {
      actAt.set(e.playerId, elapsed);
      react.set(`pop:${e.itemId}`, elapsed);
    }
    if (e.type === 'pick') {
      // 집을 때 서리빛 반짝(요정 손길)
      const it = sort.items.find((q) => q.id === e.itemId);
      if (it) fx.sparkle(it.x, 0.3, it.z, 3, 0.25, FROST);
    }
    if (e.type === 'sewing' && (e.event.type === 'grab' || e.event.type === 'release')) actAt.set(e.event.playerId, elapsed);
    if (e.type === 'sewing' && e.event.type === 'lift') for (const q of sort.sewing.players) if (q.holding !== null) actAt.set(q.id, elapsed);
    if (e.type === 'sorted') {
      markers.flash();
      kick(0.05);
      react.set(`pop:${e.itemId}`, elapsed);
      const it = sort.items.find((q) => q.id === e.itemId);
      if (it) fx.sparkle(it.x, 0.4, it.z, 10, 0.45, GOLD);
      if (e.from) {
        slideFrom.set(e.itemId, e.from);
        react.set(`sorted:${e.itemId}`, elapsed);
      }
    }
    playEvent(e);
    // 다섯 물건이 모두 제자리 → 0장 완료(1장 최초 체크포인트 저장)
    if (e.type === 'complete') {
      // 다 모았다: 크게 흔들리고 깔개 위로 금빛이 세 번 터진다
      kick(0.14);
      for (let k = 0; k < 3; k++) later(0.25 + k * 0.35, () => fx.sparkle(COLLECT.x + (Math.random() - 0.5) * 2, 0.6 + k * 0.4, COLLECT.z + (Math.random() - 0.5) * 2, 24, 0.7, k === 1 ? '#ffffff' : GOLD));
      run.dispatch({ type: 'completeChapter', at: performance.now(), chapterId: 0 });
      // 이야기 모드: 끝 장면(유나의 선물 둘을 하나씩 들고 골목 쪽으로) 뒤 1장으로
      if (sto.story) window.setTimeout(() => sto.next(), ENDING.next * 1000);
    }
  }

  /** 놀거리 사건 → 화면 반응(소리는 sfxEvent가 낸다) */
  function playEvent(e: SortEvent): void {
    const Y = ELF_SCALE;
    if (e.type === 'charge') {
      // 꾹 누르는 동안: 동작을 천천히(HOLD.sec초에 한 번) 하며 손끝 빛줄기가 대상으로 이어진다
      const me = pos(e.playerId);
      const src = nearestSnow(me);
      const rd = e.kind === 'calm' ? sort.charge[e.playerId]?.key : undefined;
      if (rd) motion(e.playerId, 'Cast', { x: herd.shown[rd].x, y: 1.5, z: herd.shown[rd].z }, GOLD, undefined, { dur: RUDOLPH_FOLLOW.calm, hold: true });
      else if (e.kind === 'dig') motion(e.playerId, 'HandDig', { x: DIG.x, y: 0.35, z: DIG.z }, FROST, undefined, { dur: HOLD.sec, hold: true });
      else if (e.kind === 'shake') motion(e.playerId, 'ShakePole', SHAKE.top, FROST, undefined, { dur: HOLD.sec, hold: true });
      else motion(e.playerId, 'Cast', { x: src.x, y: 0.3, z: src.z }, FROST, undefined, { dur: HOLD.sec, hold: true });
    } else if (e.type === 'chargeStop') {
      const mo = motions.get(e.playerId);
      if (mo?.hold) {
        motions.delete(e.playerId);
        const i = sort.sewing.players.findIndex((q) => q.id === e.playerId);
        elves[i]?.act?.(null, { fade: 0.2 });
      }
    } else if (e.type === 'dig') {
      // 다 모였다: 눈더미에서 눈이 빙글 솟구친다
      fx.puff(DIG.x, 0.5, DIG.z, 16, 2.0);
      kick(0.05);
      fx.sparkle(DIG.x, 0.4, DIG.z, 6, 0.3, FROST);
      react.set('digHit', elapsed);
    } else if (e.type === 'revealed') {
      react.set('revealed', elapsed);
      fx.sparkle(DIG.out.x, 0.4, DIG.out.z, 14);
    } else if (e.type === 'shake') {
      // 다 모였다: 차양이 들썩이며 눈이 털린다
      react.set('stall', elapsed);
      kick(0.05);
      fx.puff(SHAKE.top.x, SHAKE.top.y + 0.1, SHAKE.top.z, 10, 1.0);
      fx.sparkle(SHAKE.top.x, SHAKE.top.y - 0.2, SHAKE.top.z, 5, 0.25, FROST);
    } else if (e.type === 'fell') {
      react.set('fell', elapsed);
    } else if (e.type === 'roll') {
      fx.puff(sort.items.find((i) => i.id === e.itemId)!.x, 0.1, sort.items.find((i) => i.id === e.itemId)!.z, 6, 1.0);
    } else if (e.type === 'fixed') {
      react.set(`fixed:${e.itemId}`, elapsed);
      react.set('doto', elapsed);
      motion(e.playerId, 'Cast', { x: CH0.dotoFix.x, y: 0.8, z: CH0.dotoFix.z }, GOLD);
    } else if (e.type === 'snowball') {
      const me = pos(e.playerId);
      const src = nearestSnow(me);
      // 다 모였다: 눈가루가 빙글빙글 떠올라 요정 앞 한 점에 모여 눈뭉치가 되고, 손으로 둥실 날아온다
      const g = new THREE.Vector3(me.x + (src.x - me.x) * 0.45, 1.0 * Y, me.z + (src.z - me.z) * 0.45);
      motion(e.playerId, 'MakeSnowball', { x: src.x, y: 0.3, z: src.z }, FROST, g);
      later(0.05, () => fx.gather(src, () => g, 0.4, 18));
    } else if (e.type === 'throw') {
      actAt.set(e.playerId, elapsed);
      const t = e.target;
      const y = t === null ? 0.06 : t === 'tree' ? 2.4 : t === 'santa' ? 1.9 : t === 'snowman' ? 1.2 : t === 'doto' ? 0.85 * Y : t === 'wall' ? 0.8 : 0.9 * Y;
      // 오른손에서 떠난다(손 뼈가 없으면 어깨 높이). 세게 던질수록 빠르다
      const i = sort.sewing.players.findIndex((q) => q.id === e.playerId);
      const from = elves[i]?.hands?.(hl, hr) ? hr.clone() : new THREE.Vector3(e.from.x, 0.95 * Y, e.from.z);
      const to = new THREE.Vector3(e.to.x, y, e.to.z);
      fx.throwBall(from, to, from.distanceTo(to) / (THROW.speed * (0.75 + 0.45 * (e.power ?? 1))), () => {
        fx.puff(to.x, to.y, to.z, t ? 20 : 12, t ? 2.0 : 1.4);
        playSfx(t ? 'thud' : 'drop');
        if (t) kick(0.07);
        if (t === 'tree') {
          react.set('tree', elapsed);
          playSfx('chime');
          for (let k = 0; k < 3; k++) fx.puff((Math.random() - 0.5) * 2.4, 2.6 + k * 0.5, (Math.random() - 0.5) * 2.4, 6, 0.6);
        } else if (t === 'snowman' || t === 'doto' || t === 'santa') react.set(t, elapsed);
        else if (t && t.startsWith('elf:')) react.set(t, elapsed);
      }, FROST);
    } else if (e.type === 'calm') {
      // 달랬다: 루돌프 둘레에 금빛 반짝, 고개를 든다
      const r = herd.shown[e.id];
      fx.sparkle(r.x, 1.6, r.z, 14, 0.6, GOLD);
      react.set(`calm:${e.id}`, elapsed);
    } else if (e.type === 'rudolphLost') {
      // 너무 멀어져 빛 끈이 끊겼다: 가운데서 붉은 반짝이 흩어진다
      if (e.far) {
        fx.sparkle(e.x, 1.4, e.z, 12, 0.5, LEASH_RED);
        playSfx('drop');
      }
    } else if (e.type === 'rudolphHome') {
      const h = RUDOLPH_HITCH[e.id];
      later(1.2, () => fx.sparkle(h.x, 1.3, h.z, 16, 0.7, GOLD));
    } else if (e.type === 'bell') {
      // 마법: 금빛 줄기가 트리로 → 트리가 흔들리며 종이 울린다
      const me = pos(e.playerId);
      const d = Math.hypot(me.x, me.z) || 1;
      motion(e.playerId, 'Cast', { x: (me.x / d) * 1.2, y: 2.0, z: (me.z / d) * 1.2 }, GOLD);
      later(0.28, () => {
        react.set('tree', elapsed);
        for (let k = 0; k < 3; k++) fx.sparkle(Math.cos(k * 2.1) * 1.4, 2.0 + k * 0.7, Math.sin(k * 2.1) * 1.4, 2, 0.35);
      });
    }
  }
  const pos = (id: string) => sort.sewing.players.find((p) => p.id === id) ?? { x: 0, z: 0 };
  /**
   * 0장 손 동작: 눈더미 파기(HandDig)·차양 기둥 흔들기(ShakePole)·눈뭉치 만들기(MakeSnowball). 동작하는 동안 대상 쪽을 본다.
   * 그 동작이 없는 요정 모델이면 예전처럼 팔을 앞으로 뻗는다
   */
  const MOTION_SEC: Record<string, number> = { HandDig: 0.85, ShakePole: 0.85, MakeSnowball: 1.0, Cast: 0.8 };
  const FROST = '#6cc8ff';
  const GOLD = '#ffc94a';
  const motions = new Map<string, { clip: string; at: number; dur: number; hold: boolean; face: { x: number; y: number; z: number }; color: string; gather?: THREE.Vector3 }>();
  /**
   * 요정 마법: 손을 뻗는 자세 + 손끝에서 대상으로 빛줄기(동작 0.22~0.6 구간).
   * hold: 꾹 누르는 동안(dur초에 걸쳐 천천히, 빛줄기는 내내 점점 굵게)
   */
  function motion(id: string, clip: string, face: { x: number; y: number; z: number }, color: string, gather?: THREE.Vector3, o: { dur?: number; hold?: boolean } = {}): void {
    const i = sort.sewing.players.findIndex((q) => q.id === id);
    const dur = o.dur ?? MOTION_SEC[clip]!;
    elves[i]?.act?.(clip, { once: true, fade: 0.15, speed: MOTION_SEC[clip]! / dur }) || actAt.set(id, elapsed);
    motions.set(id, { clip, at: elapsed, dur, hold: !!o.hold, face, color, gather });
  }
  const nearestSnow = (me: { x: number; z: number }) => SNOW_SOURCES.reduce((a, b) => (Math.hypot(b.x - me.x, b.z - me.z) < Math.hypot(a.x - me.x, a.z - me.z) ? b : a));
  let frameDt = 1 / 60; // 이번 화면 프레임 시간(반짝이 개수를 시간에 맞춘다)
  const laters: { at: number; fn: () => void }[] = [];
  const later = (sec: number, fn: () => void) => laters.push({ at: elapsed + sec, fn });
  const _aim = new THREE.Vector3();
  /** 반응 시작 뒤 지난 초(없으면 큰 값) */
  const since = (k: string) => elapsed - (react.get(k) ?? -99);
  /** 맞았을 때 통 튀는 높이(0.6초) */
  const hop = (k: string, h = 0.35) => {
    const t = since(k);
    return t >= 0 && t < 0.6 ? Math.sin((t / 0.6) * Math.PI) * h : 0;
  };
  /** 흔들림 각도(감쇠, sec초) */
  const wobble = (k: string, amp: number, sec = 0.9, fq = 22) => {
    const t = since(k);
    return t >= 0 && t < sec ? Math.sin(t * fq) * amp * (1 - t / sec) : 0;
  };
  const snowmanObj = plaza.getObjectByName('snowman');
  const treeObj = plaza.getObjectByName('tree');
  const stallObj = plaza.getObjectByName('stall');
  const stallYaw = stallObj?.rotation.y ?? 0;

  /** 프롤로그가 끝났다(또는 건너뛰었다): 산타·도토는 제자리, 팀 시계가 흐르고 광장 전체 구도부터 */
  let playStarted = false;
  function startPlay(): void {
    if (playStarted) return;
    playStarted = true;
    placeCrew();
    playOnly(true);
    if (run.state.phase === 'cutscene') run.dispatch({ type: 'cutsceneDone', at: performance.now() });
    establish = reduceMotion ? 0 : ESTABLISH.sec;
    viewH = reduceMotion ? baseViewH(aspect) : ESTABLISH.viewH;
    camTarget.set(ESTABLISH.x, 0, ESTABLISH.z);
    snapCamera = true;
    applyView();
  }

  // 화면에 보이는 위치: 판정(60 Hz 고정 틱) 위치를 부드럽게 따라간다 → 틱이 몰리거나 비는 프레임에 덜덜 떨리지 않는다
  const shown = new Map<string, { x: number; z: number; yaw: number }>();
  const follow = (id: string, x: number, z: number, yaw: number, k: number, snap = false) => {
    let v = shown.get(id);
    if (!v || snap || Math.hypot(v.x - x, v.z - z) > 3) {
      v = { x, z, yaw };
      shown.set(id, v);
      return v;
    }
    v.x += (x - v.x) * k;
    v.z += (z - v.z) * k;
    let d = yaw - v.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    v.yaw += d * k;
    return v;
  };
  const hl = new THREE.Vector3();
  const hr = new THREE.Vector3();

  /** 땅에 있는 물건 중 특별한 자리: 눈더미 속·차양 위·떨어지는 중·튀어나온 순간·굴러가는 공·썰매에 단 부품 */
  function placeSpecial(it: SortState['items'][number], v: THREE.Object3D): void {
    if (it.id === DIG.item) {
      if (sort.dig > 0) v.visible = false;
      else {
        const t = since('revealed');
        if (t >= 0 && t < 0.5) {
          const k = t / 0.5;
          v.position.set(DIG.x + (DIG.out.x - DIG.x) * k, Math.sin(k * Math.PI) * 0.8, DIG.z + (DIG.out.z - DIG.z) * k);
          v.rotation.x = (1 - k) * 2.5;
        }
      }
    } else if (it.id === SHAKE.item) {
      if (sort.shake > 0) {
        v.position.set(SHAKE.top.x, SHAKE.top.y + Math.abs(wobble('stall', 0.06, 0.6, 30)), SHAKE.top.z);
        v.rotation.z = 0.15 + wobble('stall', 0.3, 0.6, 30);
      } else {
        const t = since('fell');
        if (t >= 0 && t < 0.55) {
          const k = t / 0.55;
          v.position.set(SHAKE.top.x + (SHAKE.drop.x - SHAKE.top.x) * k, SHAKE.top.y * (1 - k * k) + Math.sin(k * Math.PI) * 0.4, SHAKE.top.z + (SHAKE.drop.z - SHAKE.top.z) * k);
          v.rotation.z = k * 4;
          if (!react.has('fellLanded') || (react.get('fellLanded') ?? 0) < (react.get('fell') ?? 0)) {
            if (k > 0.9) {
              react.set('fellLanded', elapsed);
              fx.puff(SHAKE.drop.x, 0.1, SHAKE.drop.z, 10, 1.2);
            }
          }
        }
      }
    } else if (it.id === 'ball') {
      // 공은 굴러다니지 않고 눈 위에 바로 놓인다(원점이 공 바닥이라 돌리면 땅속으로 파묻혔다) → 늘 바로 선 채
      v.rotation.set(0, v.rotation.y, 0);
    } else if (it.part && it.sorted) {
      // 건넨 부품: 도토가 받아 마법으로 띄워 보내면 높이 날아가 썰매 옆 눈밭에 나란히 내려앉는다(1초)
      const q = PARTS.find((p) => p.id === it.id)!;
      const t = since(`fixed:${it.id}`);
      const k = Math.min(1, Math.max(0, t / 1.0));
      const e2 = k * k * (3 - 2 * k);
      const from = { x: CH0.dotoFix.x, y: 0.7, z: CH0.dotoFix.z };
      v.position.set(from.x + (q.mount.x - from.x) * e2, from.y + (q.mount.y - from.y) * k + Math.sin(k * Math.PI) * 1.3, from.z + (q.mount.z - from.z) * e2);
      v.rotation.y = k * Math.PI * 2;
      if (k > 0 && k < 1 && Math.random() < frameDt * 12) fx.sparkle(v.position.x, v.position.y, v.position.z, 1, 0.2, GOLD); // 마법으로 날아가 붙는다
      if (t >= 1.0 && t < 1.0 + 1 / 60 + 0.05 && !react.has(`mounted:${it.id}`)) {
        react.set(`mounted:${it.id}`, elapsed);
        fx.sparkle(q.mount.x, q.mount.y + 0.2, q.mount.z, 16, 0.6);
        fx.puff(q.mount.x, 0.1, q.mount.z, 8, 0.9);
      }
      if (q.kind === 'lantern') {
        const glass = v.getObjectByName('glass') as THREE.Mesh | undefined;
        if (glass) (glass.material as THREE.MeshStandardMaterial).emissiveIntensity = k >= 1 ? 1.6 + 0.3 * Math.sin(elapsed * 4) : 0.25;
        const halo = v.getObjectByName('halo');
        if (halo) {
          halo.visible = k >= 1;
          halo.scale.setScalar(1.5 + 0.15 * Math.sin(elapsed * 4));
        }
      }
    }
  }

  function draw(frame: number): void {
    const sw = sort.sewing;
    const c = sw.crate;
    const kf = 1 - Math.exp(-frame * 22);
    const cs = follow('crate', c.x, c.z, c.yaw, kf, !c.lifted);

    let mine: SortAction = { kind: 'none' };
    let theirs: SortAction = { kind: 'none' }; // 한 키보드 2인: 2P(방향키) 행동
    // 두 손잡이를 든 요정의 손 높이(재봉틀을 손에 맞춰 띄운다)
    let handY = 0;
    let handN = 0;
    if (sort.complete && !ending) {
      // 연결된 앞의 두 요정(혼자면 한 명이 둘 다)이 유나의 선물을 하나씩 들고 간다: 1장은 둘 다 선물을 든 채 시작한다
      const live = sw.players.map((p, i) => ({ p, i })).filter((q) => q.p.connected).slice(0, 2);
      const items = ['sketchbook', 'pencils'];
      ending = {
        clock: 0,
        carry: items.map((item, k) => {
          const q = live[Math.min(k, live.length - 1)]!;
          const b = shown.get(q.p.id) ?? q.p;
          return { elf: q.i, item, from: { x: b.x, z: b.z } };
        }),
      };
    }
    if (ending) ending.clock += frame;
    sw.players.forEach((p, i) => {
      const e = elves[i]!;
      const ps = follow(p.id, p.x, p.z, p.facing, kf);
      e.root.position.set(ps.x, 0, ps.z);
      e.root.rotation.y = ps.yaw;
      const mo = motions.get(p.id);
      if (mo && !ending) {
        const t = elapsed - mo.at;
        if (t > mo.dur || (p.moving && t > 0.15 && !mo.hold)) {
          motions.delete(p.id);
          if (p.moving) e.act?.(null, { fade: 0.15 });
        } else {
          // 손끝에서 대상으로 빛줄기
          const u = t / mo.dur;
          const rate = mo.hold ? 6 + 22 * u : 22; // 꾹 누를수록 빛줄기가 굵어진다
          if ((mo.hold ? u > 0.08 : u > 0.22 && u < 0.6) && e.hands?.(hl, hr)) {
            _aim.set(mo.face.x, mo.face.y, mo.face.z);
            const n = Math.random() < frame * rate - Math.floor(frame * rate) ? Math.ceil(frame * rate) : Math.floor(frame * rate);
            for (let k = 0; k < n; k++) {
              fx.dart(hr, _aim, mo.color);
              if (mo.clip === 'ShakePole') fx.dart(hl, _aim, mo.color);
            }
          }
          // 대상 쪽으로 돌아선다(보이는 몸만; 판정 방향은 그대로)
          const want = Math.atan2(mo.face.x - ps.x, mo.face.z - ps.z);
          const d = Math.atan2(Math.sin(want - ps.yaw), Math.cos(want - ps.yaw));
          e.root.rotation.y = ps.yaw + d * Math.min(1, t / 0.12) * (1 - Math.max(0, (t - mo.dur + 0.12) / 0.12));
        }
      }
      if (ending) {
        const t = ending.clock;
        const mouth = PLAZA_DRESSING.alleyMouth;
        const mine = ending.carry.find((c) => c.elf === i);
        let walking = false;
        let holding = false;
        if (mine) {
          // 선물 앞(선물에서 요정 쪽으로 0.7 m)까지 걸어가 → 허리 굽혀 집어 들고 → 유나네 골목 쪽으로 몇 걸음
          const it = sort.items.find((q) => q.id === mine.item)!;
          const f = mine.from;
          const d = Math.hypot(f.x - it.x, f.z - it.z) || 1;
          const gx = it.x + ((f.x - it.x) / d) * 0.7, gz = it.z + ((f.z - it.z) / d) * 0.7;
          const k = Math.min(1, t / ENDING.walk);
          const e2 = k * k * (3 - 2 * k);
          let x = f.x + (gx - f.x) * e2, z = f.z + (gz - f.z) * e2;
          walking = k < 1 && Math.hypot(gx - f.x, gz - f.z) > 0.2;
          let yaw = Math.atan2(it.x - x, it.z - z);
          holding = t >= ENDING.pick;
          if (t >= ENDING.go) {
            // 빛길을 따라 걷는다(둘째 요정은 조금 뒤에서): 먼저 빛길 첫 별 쪽으로 붙었다가 길을 따라
            const dist = Math.max(0, (t - ENDING.go) * 2.1 - ending.carry.indexOf(mine) * 0.9);
            const p = trail.at(dist);
            const join = Math.min(1, (t - ENDING.go) / 0.8);
            const nx = gx + (p.x - gx) * join, nz = gz + (p.z - gz) * join;
            if (Math.hypot(nx - x, nz - z) > 1e-3) yaw = Math.atan2(nx - x, nz - z);
            x = nx;
            z = nz;
            walking = dist < trail.length;
          }
          e.root.position.set(x, 0, z);
          e.root.rotation.y = yaw;
          e.root.rotation.z = 0;
        } else {
          // 다른 요정: 선물을 드는 친구들을 보다가 골목 쪽으로 돈다
          e.root.rotation.y = t < ENDING.go ? ps.yaw : Math.atan2(mouth.x - ps.x, mouth.z - ps.z);
        }
        const reach = t > ENDING.walk && t < ENDING.go ? Math.min(1, (t - ENDING.walk) / 0.35) : 0;
        e.animate(elapsed, walking, { carry: holding ? 'light' : 'none', act: mine && !holding ? reach : 0, tired: false });
        bars[i]!.group.visible = false;
        swaps[i]!.visible = false;
        rings[i]!.visible = false;
        return;
      }
      // 눈뭉치에 맞으면 통 튀고, 얼음판 위를 걸으면 휘청인다
      e.root.position.y = hop(`elf:${p.id}`, 0.25);
      {
        // 걸음 손맛: 빨라질 때 앞으로 기울었다 서면 살짝 뒤로, 걸은 거리마다 발소리·발밑 눈가루
        const gt = gait.get(p.id) ?? { dist: 0, px: ps.x, pz: ps.z, lean: 0 };
        const step = Math.hypot(ps.x - gt.px, ps.z - gt.pz);
        const v = frame > 0 ? step / frame : 0;
        // 걷는 빠르기만큼 앞으로(최대 약 6°), 설 때는 기울기가 천천히 풀리며 살짝 뒤로 넘어갔다 돌아온다
        const want = Math.min(0.11, (v / 2.8) * 0.11);
        gt.lean += (want - gt.lean) * Math.min(1, frame * (want > gt.lean ? 14 : 9));
        e.root.rotation.x = reduceMotion ? 0 : gt.lean;
        if (step < 1) {
          gt.dist += step;
          if (gt.dist > 0.55) {
            gt.dist = 0;
            if (!onIce(p)) fx.puff(ps.x - Math.sin(ps.yaw) * 0.15, 0.04, ps.z - Math.cos(ps.yaw) * 0.15, 2, 0.45);
            if (!net || p.id === ME) playSfx('step');
          }
        }
        gt.px = ps.x;
        gt.pz = ps.z;
        gait.set(p.id, gt);
      }
      e.root.rotation.z = onIce(p) && p.moving ? Math.sin(elapsed * 9 + i) * 0.13 : wobble(`elf:${p.id}`, 0.2, 0.6);
      const held = sort.items.find((it) => it.carriedBy === p.id);
      const since = elapsed - (actAt.get(p.id) ?? -9);
      e.animate(elapsed, p.moving || runInPlace.has(p.id), {
        carry: p.holding !== null ? (c.lifted ? 'heavy' : 'grip') : held ? 'light' : 'none',
        act: since >= 0 && since < 0.35 ? since / 0.35 : 0,
        tired: needsSwap(sw, p),
        span: held ? gifts.get(held.id)!.span : undefined,
      });
      e.root.updateMatrixWorld(true);
      if (p.holding !== null && c.lifted && e.hands?.(hl, hr)) {
        handY += (hl.y + hr.y) / 2;
        handN++;
      }
      // 쥔 눈뭉치: 오른손에(손 뼈가 없으면 가슴 앞)
      const hb = handBalls[i]!;
      hb.visible = sort.snowballs.includes(p.id);
      const making = mo && mo.clip === 'MakeSnowball' && mo.gather && motions.has(p.id) ? elapsed - mo.at : -1;
      if (making >= 0 && making < 0.35) hb.visible = false; // 눈가루가 아직 모이는 중
      hb.scale.setScalar(making >= 0.35 && making < 0.68 ? 0.3 + 0.7 * ((making - 0.35) / 0.33) : 1);
      if (hb.visible) {
        if (making >= 0.35 && making < 0.92 && mo?.gather) {
          // 공중의 한 점에서 뭉쳐(살짝 떠서 돈다) → 손으로 둥실 날아온다
          const g = mo.gather;
          const f = Math.min(1, Math.max(0, (making - 0.68) / 0.24));
          const fs = f * f * (3 - 2 * f);
          if (!e.hands?.(hl, hr)) hr.set(ps.x + Math.sin(ps.yaw) * 0.35, 0.75 * ELF_SCALE, ps.z + Math.cos(ps.yaw) * 0.35);
          hb.position.lerpVectors(g, hr, fs);
          hb.position.y += Math.sin(elapsed * 9) * 0.03 * (1 - fs) + Math.sin(Math.PI * fs) * 0.15;
          hb.rotation.y = elapsed * 6;
          if (Math.random() < frame * 6) fx.sparkle(hb.position.x, hb.position.y - 0.1, hb.position.z, 1, 0.14, FROST);
        } else if (e.hands?.(hl, hr)) hb.position.copy(hr);
        else hb.position.set(ps.x + Math.sin(ps.yaw) * 0.35, 0.75 * ELF_SCALE, ps.z + Math.cos(ps.yaw) * 0.35);
      }
      bars[i]!.group.position.set(ps.x, 2.2 * ELF_SCALE, ps.z);
      bars[i]!.group.quaternion.copy(camera.quaternion);
      // 꾹 누르는 중이면 막대가 힘 모으기를 보여 준다(마법: 하늘색, 눈뭉치 힘: 노랑)
      const ch = sort.charge?.[p.id];
      const am = sort.aim?.[p.id];
      if (ch) bars[i]!.set((ch.t / HOLD.sec) * 100, false, true, FROST);
      else if (am !== undefined) bars[i]!.set(am * 100, false, true, '#ffd84a');
      else bars[i]!.set(p.stamina, needsSwap(sw, p), p.holding !== null || p.stamina < 100);
      const ar = aimRings[i]!;
      ar.visible = am !== undefined && sort.snowballs.includes(p.id) && (!net || p.id === ME);
      if (ar.visible) {
        const path = throwPath(sort, p.id, am!);
        ar.position.set(path.to.x, 0.06, path.to.z);
        ar.scale.setScalar(0.9 + Math.sin(elapsed * 10) * 0.08);
        (ar.material as THREE.MeshBasicMaterial).color.set(path.target && path.target !== 'wall' ? '#7ee08a' : '#ffd84a');
      }
      swaps[i]!.visible = needsSwap(sw, p);
      if (p.holding !== null) {
        const g = gripPos({ ...c, x: cs.x, z: cs.z, yaw: cs.yaw }, p.holding);
        swaps[i]!.position.set(g.x, 1.5 * ELF_SCALE, g.z); // 꼬리 끝이 손잡이 위(요정 어깨 옆)
      }
      const a = run.canPlay ? planAction(sort, p.id) : ({ kind: 'none' } as const);
      if (p.id === ME) mine = a;
      if (!net && p.id === 'p1') theirs = a;
      const ring = rings[i]!;
      let at: { x: number; z: number } | null = null;
      if (a.kind === 'pick') at = sort.items.find((q) => q.id === a.itemId)!;
      else if (a.kind === 'sewing' && (a.sub.kind === 'grab' || a.sub.kind === 'handover')) at = gripPos(c, a.sub.handle);
      else if (a.kind === 'calm') at = herd.shown[a.id];
      ring.visible = at !== null;
      if (at) ring.position.set(at.x, 0.03 + i * 0.005, at.z);
      ring.scale.setScalar(0.8 + Math.sin(elapsed * 6) * 0.05);
    });

    // 재봉틀: 들었으면 두 요정의 손 높이에 손잡이(상자 안 높이 0.38)가 오게
    const lift = c.lifted ? (handN ? Math.min(0.6, Math.max(0.12, handY / handN - 0.38)) : 0.35) : 0;
    crate.position.set(cs.x, lift, cs.z);
    crate.rotation.y = cs.yaw - Math.PI / 2;
    if (!c.lifted && inCollect(cs, -0.3)) crate.position.y = RUG_Y;
    {
      // 모은 재봉틀: 놓은 자리에서 깔개 뒷줄 가운데로 미끄러져 바르게 선다
      const f = slideFrom.get('sewing');
      const t = since('sorted:sewing');
      if (f && t >= 0 && t < 0.55) {
        const k = t / 0.55, e2 = k * k * (3 - 2 * k);
        let dy = cs.yaw - (f.yaw ?? cs.yaw);
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        crate.position.set(f.x + (cs.x - f.x) * e2, RUG_Y + Math.sin(k * Math.PI) * 0.12, f.z + (cs.z - f.z) * e2);
        crate.rotation.y = (f.yaw ?? cs.yaw) + dy * e2 - Math.PI / 2;
      }
    }

    // 가벼운 선물: 든 요정의 두 손 위에 얹는다. 손·몸통과 한 덩어리로 움직인다(`scene/hold.ts`)
    for (const it of sort.items) {
      const g = gifts.get(it.id)!;
      const idx = it.carriedBy ? sw.players.findIndex((q) => q.id === it.carriedBy) : -1;
      // 끝 장면: 유나의 선물 둘은 그 선물을 집은 요정의 손에
      const endHolder = ending ? ending.carry.findIndex((c) => c.item === it.id && ending!.clock >= ENDING.pick) : -1;
      const hi = endHolder >= 0 ? ending!.carry[endHolder]!.elf : idx;
      if (hi >= 0) {
        const e = elves[hi]!;
        const ps = shown.get(sw.players[hi]!.id)!;
        e.root.updateMatrixWorld(true);
        placeOnHands(g.v, e.carryFrame?.(cf.pos, cf.quat) ? cf : null, endHolder >= 0 ? { x: e.root.position.x, z: e.root.position.z, yaw: e.root.rotation.y } : ps, ELF_SCALE);
      } else {
        placeOnGround(g.v, it.x, it.z);
        // 깔개 위: 깔개 두께만큼 띄우고(얇은 물건이 깔개 밑으로 묻혔다), 모은 선물은 깔개와 나란히 선다
        if (inCollect(it, -0.3)) g.v.position.y = RUG_Y;
        if (it.sorted && !it.part) {
          g.v.rotation.y = COLLECT.yaw;
          const f = slideFrom.get(it.id);
          const t = since(`sorted:${it.id}`);
          if (f && t >= 0 && t < 0.45) {
            const k = t / 0.45, e2 = k * k * (3 - 2 * k);
            g.v.position.set(f.x + (it.x - f.x) * e2, RUG_Y + Math.sin(k * Math.PI) * 0.25, f.z + (it.z - f.z) * e2);
          }
        }
      }
      g.v.visible = true;
      if (hi < 0) placeSpecial(it, g.v);
      holdTween.apply(it.id, g.v, hi >= 0, elapsed);
      {
        // 집기·놓기·모으기: 납작해졌다 통 튀어 늘어나며 제 크기로(0.32초)
        const base = baseScale.get(it.id) ?? g.v.scale.x;
        baseScale.set(it.id, base);
        const t = since(`pop:${it.id}`);
        if (t >= 0 && t < 0.32) {
          const a = Math.sin((t / 0.32) * Math.PI * 2) * 0.22 * (1 - t / 0.32);
          g.v.scale.set(base * (1 + a * 0.6), base * (1 - a), base * (1 + a * 0.6));
        } else g.v.scale.setScalar(base);
      }
    }
    digMound.set(sort.dig, DIG.need);
    if (stallObj) {
      stallObj.rotation.y = stallYaw + wobble('stall', 0.05, 0.6, 30);
    }
    if (snowmanObj) snowmanObj.rotation.z = wobble('snowman', 0.18, 1.2, 14);
    if (treeObj) {
      treeObj.rotation.z = wobble('tree', 0.035, 1.0, 18);
      treeObj.rotation.x = wobble('tree', 0.025, 1.0, 13);
    }
    // 루돌프: 서 있으면 풀을 뜯다 두리번(달래는 요정이 있으면 그쪽을 본다), 누르고 있는 요정을 천천히 따라 걷고, 썰매 앞에 오면 고삐를 맨다(프롤로그 동안은 프롤로그가 움직인다)
    if (!prologue || prologue.done) {
      const onlyRudolph = sort.crateSorted && sort.items.every((i) => i.sorted);
      sort.rudolphs.forEach((r, k) => {
        const calmer = Object.entries(sort.charge).find(([, h]) => h.kind === 'calm' && h.key === r.id);
        const cp = calmer ? sw.players.find((q) => q.id === calmer[0]) : undefined;
        const leader = r.leader ? sw.players.find((q) => q.id === r.leader) : undefined;
        const home = r.mode === 'home';
        // 따라올 때는 판정과 같은 빠르기로 천천히 걷는다(요정보다 느려도 된다). 손을 놓아 선 곳에서는 보던 쪽 그대로
        const atStart = Math.hypot(r.x - RUDOLPH_LOST[r.id].x, r.z - RUDOLPH_LOST[r.id].z) < 0.1;
        const moving = herd.walk(r.id, r, frame, {
          speed: r.mode === 'follow' ? RUDOLPH_FOLLOW.speed * 1.05 : 1.6,
          facing: home ? RUDOLPH_HITCH[r.id].facing : atStart ? RUDOLPH_LOST[r.id].facing : undefined,
          face: cp ?? leader,
          idle: cp || leader ? 'Idle' : home ? 'Idle' : grazeClip(elapsed, r.id),
          snap: 12,
        });
        herd.tie(r.id, home, home && !moving ? RD_NOSE[r.id] : undefined);
        if (!home) herd.views[r.id].magicRing(r.mode === 'follow' && !!leader);
        const leash = leashes[k]!;
        leash.visible = r.mode === 'follow' && !!leader;
        if (leash.visible && leader) {
          leashA.set(leader.x, 0.75 * ELF_SCALE, leader.z);
          herd.views[r.id].collarWorld(leashB); // 목의 빛의 띠에 잇는다
          const len = leashA.distanceTo(leashB);
          // 팽팽함 0(가까움)~1(곧 끊김)
          const taut = Math.min(1, Math.max(0, (Math.hypot(r.x - leader.x, r.z - leader.z) - RUDOLPH_FOLLOW.gap - 1.2) / (RUDOLPH_FOLLOW.lose - RUDOLPH_FOLLOW.gap - 1.2)));
          const w = (0.07 - 0.035 * taut) * (1 + 0.2 * Math.sin(elapsed * (8 + 20 * taut)));
          leash.position.copy(leashA).add(leashB).multiplyScalar(0.5);
          leash.scale.set(w, len, w);
          leash.quaternion.setFromUnitVectors(leashUp, leashB.sub(leashA).normalize());
          const mat = leash.material as THREE.MeshBasicMaterial;
          mat.color.set(GOLD).lerp(LEASH_RED_C, taut);
          mat.opacity = 0.95 - 0.4 * taut * (0.5 + 0.5 * Math.sin(elapsed * 25));
        }
        const ring = rudolphRings[k]!;
        ring.visible = run.canPlay && onlyRudolph && r.mode === 'lost';
        if (ring.visible) {
          ring.position.set(r.x, 0.03, r.z);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.4 * Math.abs(Math.sin(elapsed * 3));
        }
      });
      herd.update(frame);
    }
    // 산타는 떨어진 썰매 둘레를 오가며 살펴본다(들여다보기 → 몇 걸음 → 턱 괴기 → 돌아와 가리키기), 도토는 썰매 날을 고친다
    animateSantaInspect(santa, elapsed);
    santa.root.position.y += hop('santa', 0.3);
    doto.animate(elapsed, false);
    doto.root.position.y = hop('doto', 0.3);
    doto.root.rotation.z = wobble('doto', 0.15, 0.6);
    controls.update(iconOf(mine));
    if (!net) controls.update2(iconOf(theirs), 'Enter', [ELF_LOOKS[0]!.hat, ELF_LOOKS[1]!.hat] as const);
    // 모으는 곳 안내: 누가 짐을 들었거나, 재봉틀만 남았을 때 테두리 빛이 숨쉰다. 다 모으면 환해진다
    const giftsOnly = sort.items.filter((i) => !i.part);
    const onlyCrate = !sort.crateSorted && giftsOnly.every((i) => i.sorted);
    markers.hint(!sort.complete && (onlyCrate || giftsOnly.some((i) => i.carriedBy !== null) || sort.sewing.handles.some((h) => h !== null)));
    // 부품을 든 요정이 있으면 도토 발밑 고리가 숨쉰다(「도토에게」), 선물·재봉틀을 다 모으고 부품만 남으면 남은 부품 둘레에도
    const pulse = 0.45 + 0.4 * Math.abs(Math.sin(elapsed * 3));
    dotoRing.visible = run.canPlay && !sort.complete && sort.items.some((i) => i.part && i.carriedBy !== null);
    if (dotoRing.visible) {
      dotoRing.position.set(CH0.dotoFix.x, 0.03, CH0.dotoFix.z);
      (dotoRing.material as THREE.MeshBasicMaterial).opacity = pulse;
    }
    const onlyParts = sort.crateSorted && giftsOnly.every((i) => i.sorted);
    PARTS.forEach((q, k) => {
      const it = sort.items.find((i) => i.id === q.id)!;
      const r = partRings[k]!;
      r.visible = run.canPlay && onlyParts && !it.sorted && !it.carriedBy;
      if (r.visible) {
        r.position.set(it.x, 0.03, it.z);
        (r.material as THREE.MeshBasicMaterial).opacity = pulse;
      }
    });
    for (let k = laters.length - 1; k >= 0; k--) if (elapsed >= laters[k]!.at) laters.splice(k, 1)[0]!.fn();
    fx.update(frame);
    if (sort.complete) markers.celebrate();
    crateRing.visible = onlyCrate && !sw.crate.lifted && run.canPlay;
    if (crateRing.visible) {
      crateRing.position.set(cs.x, 0.03, cs.z);
      (crateRing.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.4 * Math.abs(Math.sin(elapsed * 3));
    }
    markers.update(frame);
    trail.update(ending ? ending.clock - ENDING.trail : -1, elapsed);

    // 카메라(연출 가이드 §5): 처음엔 광장 전체 → 두 요정을 함께 담고, 들고 가는 짐의 목적지 쪽을 조금 앞세운다
    establish = Math.max(0, establish - frame);
    let want = { x: ESTABLISH.x, z: ESTABLISH.z, viewH: ESTABLISH.viewH };
    if (establish === 0) {
      want = frameFor(sw.players.filter((p) => p.connected), goalOf(), aspect, CAMERA_YAW, CAMERA_PITCH);
      const held = deadZone(camTarget, want);
      want = { ...want, x: held.x, z: held.z };
      if (ending) {
        // 끝 장면: 선물을 드는 요정들을 가까이, 출발하면 골목 쪽으로 조금 물러난다
        const cr = elves[ending.carry[0]!.elf]!.root.position;
        // 빛이 켜지는 동안 사진기가 빛의 앞머리를 따라 골목 입구까지 갔다가, 요정들이 오면 함께 담는다
        const mouth = PLAZA_DRESSING.alleyMouth;
        const k = Math.min(1, Math.max(0, (ending.clock - ENDING.trail) / 1.6));
        const mid = { x: cr.x * 0.6 + mouth.x * 0.4, z: cr.z * 0.6 + mouth.z * 0.4 };
        want = { x: cr.x + (mid.x - cr.x) * k, z: cr.z + (mid.z - cr.z) * k, viewH: 7 + 5 * k };
      }
      if (TEST_ZOOM !== 1) {
        // 확대 확인: 1P 몸 가운데(키 절반 높이)를 화면 가운데에
        const p0 = sw.players[0]!;
        const lift = (0.6 * ELF_SCALE) / Math.tan(CAMERA_PITCH) / Math.SQRT2;
        want = { x: p0.x - lift, z: p0.z - lift, viewH: baseViewH(aspect) / TEST_ZOOM };
      }
    }
    // 광장 밖도 눈밭·울타리·거리·먼 마을이 채우므로 가장자리 가까이까지(거리 끝 대문까지) 따라간다
    // 터치 기기: 아래 모서리의 스틱·행동 버튼에 요정이 깔리지 않게 화면을 조금 아래로(요정이 화면에서 위쪽에) 둔다
    const safe = touchDevice ? (0.1 * viewH) / Math.sin(CAMERA_PITCH) / Math.SQRT2 : 0;
    const tx = Math.max(VILLAGE_BOUNDS.minX + 2, Math.min(VILLAGE_BOUNDS.maxX - 2, want.x + safe));
    const tz = Math.max(VILLAGE_BOUNDS.minZ, Math.min(VILLAGE_BOUNDS.maxZ - 2, want.z + safe));
    const k = snapCamera ? 1 : 1 - Math.exp(-frame * 3);
    // 넓히기는 빨리(친구가 화면 밖으로 나가지 않게), 좁히기는 천천히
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
    if (shakeT > 0) {
      // 화면 흔들림: 빠르게 떨리다 잦아든다(화면 평면 안에서만)
      shakeT = Math.max(0, shakeT - frame);
      const a = shakeAmp * (shakeT / SHAKE_SEC);
      camera.position.x += Math.sin(elapsed * 71) * a;
      camera.position.z += Math.cos(elapsed * 53) * a;
      camera.position.y += Math.sin(elapsed * 61) * a * 0.5;
    }
    camera.lookAt(camTarget);
    light.follow(camTarget.x, camTarget.z, viewH * aspect, viewH / Math.sin(CAMERA_PITCH));
    // 대상 윤곽: 지금 행동하면 집을 선물·잡을 재봉틀을 그 요정 모자 색으로(1P 먼저)
    for (const g of gifts.values()) g.outline.set(null);
    crateOutline.set(null);
    sw.players.forEach((p, i) => {
      if (!run.canPlay || !p.connected) return;
      const a = planAction(sort, p.id);
      const color = ELF_LOOKS[i]!.hat;
      if (a.kind === 'pick') {
        const o = gifts.get(a.itemId)!.outline;
        if (!o.group.visible) o.set(color);
      } else if (a.kind === 'sewing' && (a.sub.kind === 'grab' || a.sub.kind === 'handover') && !crateOutline.group.visible) crateOutline.set(color);
    });
    snow.update(frame, camTarget.x, camTarget.z, viewH * 1.3);
    // 화면 밖 친구: 화면 가장자리에 모자 색 표시
    marks.update(
      sw.players.map((p, i) => {
        const ps = shown.get(p.id) ?? p;
        const v = new THREE.Vector3(ps.x, 0.7 * ELF_SCALE, ps.z).project(camera);
        return p.connected ? { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight, color: ELF_LOOKS[i]!.hat } : { x: host.clientWidth / 2, y: host.clientHeight / 2, color: '#fff' };
      }),
      host.clientWidth,
      host.clientHeight,
    );
    // 사람 크기 집·울타리가 요정·짐을 가리면 그 물체만 잠시 흐리게
    const pts: THREE.Vector3[] = [];
    for (const p of sw.players) if (p.connected) pts.push(new THREE.Vector3(p.x, 0.5 * ELF_SCALE, p.z), new THREE.Vector3(p.x, 1.05 * ELF_SCALE, p.z));
    pts.push(new THREE.Vector3(c.x, 0.4, c.z));
    // 끝 장면: 빛길(골목 입구까지)을 가리는 집도 흐리게
    if (ending) for (let d = 0; d < trail.length; d += 2) {
      const q = trail.at(d);
      pts.push(new THREE.Vector3(q.x, 0.3, q.z));
    }
    fader.update(pts, frame);
    elves.forEach((e, i) => (e.root.visible ? tracks.walk(`p${i}`, e.root.position.x, e.root.position.z, false) : tracks.forget(`p${i}`)));
    renderer.render(scene, camera);
  }

  /** 지금 들고 가는 짐의 목적지(없으면 null) */
  function goalOf(): Pt | null {
    // 정리가 끝나면 다음 골목(우편함이 보이는 곳) 쪽을 조금 보여 준다
    if (sort.complete) return PLAZA_DRESSING.alleyMouth;
    const near = (p: Pt) => Math.hypot(p.x - PLAZA_DRESSING.alleyMouth.x, p.z - PLAZA_DRESSING.alleyMouth.z) < 12;
    const held = sort.items.find((i) => i.carriedBy !== null);
    if (held?.part) return CH0.dotoFix;
    const led = sort.rudolphs.find((r) => r.mode === 'follow');
    if (led) return RUDOLPH_HITCH[led.id];
    if (held) return COLLECT;
    // 재봉틀 손잡이를 하나라도 잡으면 모으는 곳을 미리 보여 준다
    if (!sort.crateSorted && sort.sewing.handles.some((h) => h !== null)) return COLLECT;
    // 빈손으로 골목 가까이 오면 골목 안쪽(우편함)을 미리 보여 준다
    if (sort.sewing.players.some((p) => p.connected && near(p))) return PLAZA_DRESSING.alleyMouth;
    return null;
  }

  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test') || isAdmin()) {
    (window as unknown as Record<string, unknown>).__lastgift = {
      sorting: () => JSON.parse(JSON.stringify(sort)) as SortState,
      /** 시험(여러 기기 이어 붙이기): 방장이 이 장을 바로 마친 것으로(사건을 참가자에게도 보낸다) */
      debugWin: () => {
        const e: SortEvent = { type: 'complete' };
        sort = { ...sort, complete: true };
        onEvent(e);
        net?.emit([e]);
      },
      sortEvents: () => events.map((e) => JSON.parse(JSON.stringify(e))),
      /** 시험(방장): 묻힌·걸린·달아나는 선물을 바로 집을 수 있게 / 썰매 부품을 고친 것으로 */
      debugReveal: () => {
        sort = revealAll(sort);
      },
      debugFixParts: () => {
        sort = fixAllParts(sort);
      },
      /** 시험(방장): 루돌프 둘을 이미 썰매 앞에 데려온 것으로 */
      debugHomeRudolphs: () => {
        sort = homeRudolphs(sort);
      },
      run: () => ({ ...run.state }),
      playLog: () => meter.current(),
      /** 점검(시험만): 장면 직접(무엇이 무거운지 하나씩 숨겨 재기) */
      scene: () => scene,
      runEffects: () => run.log.map((e) => e.type),
      savedCheckpoint: () => localStorage.getItem('lastgift.cp.v1.dev-ch0'),
      /** 화면 비교 촬영용: 지금 카메라(바라보는 땅 위 점, 화면 높이 m, 각도) */
      /** 비율 확인용: 요정 키(발바닥~정수리, 모자 제외)와 사람 물건 치수 */
      measure: () => {
        const e = elves[0]!.root;
        const hats: THREE.Object3D[] = [];
        e.traverse((o) => o.name === 'elfHat' && hats.push(o));
        hats.forEach((h) => (h.visible = false));
        e.updateMatrixWorld(true);
        const box = new THREE.Box3();
        e.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.visible || o.userData.flat) return;
          let vis = true;
          for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) vis = false;
          if (!vis || (m.material as THREE.Material).transparent) return; // 발밑 원형 그림자 제외
          box.expandByObject(o, true);
        });
        hats.forEach((h) => (h.visible = true));
        const elf = box.max.y - Math.max(0, box.min.y);
        return { elf, feet: box.min.y, crown: box.max.y, ...TOWN, ratios: { benchSeat: TOWN.benchSeat / elf, door: TOWN.doorOpening / elf, knob: TOWN.doorKnob / elf, lamp: TOWN.lampLight / elf } };
      },
      /** 비율 확인용: 트리 남동쪽에 벤치·가로등을 같은 바닥 높이로 나란히 세운다(시험 모드만) */
      lineup: () => {
        const b = townBench(models);
        b.position.set(5, 0, 9);
        scene.add(b);
        const l = townLamp();
        l.position.set(5, 0, 5);
        scene.add(l);
      },
      faded: () => fader.faded(),
      /** 들기 자세 확인용: 요정마다 손목 높이·턱(머리 뼈) 높이·든 선물의 위아래·앞 거리(요정 기준) */
      holdInfo: () =>
        elves.map((e, i) => {
          const id = sort.sewing.players[i]!.id;
          const ps = shown.get(id)!;
          const l = new THREE.Vector3(), r = new THREE.Vector3();
          const ok = e.hands?.(l, r) ?? false;
          let chin: number | null = null;
          e.root.traverse((o) => {
            if (o.name === 'Head' && chin === null) chin = o.getWorldPosition(new THREE.Vector3()).y;
          });
          const it = sort.items.find((q) => q.carriedBy === id);
          const gv = it ? gifts.get(it.id)! : null;
          const fx = Math.sin(ps.yaw), fz = Math.cos(ps.yaw);
          const fwd = (x: number, z: number) => (x - ps.x) * fx + (z - ps.z) * fz;
          return {
            id,
            hands: ok ? { y: (l.y + r.y) / 2, fwd: fwd((l.x + r.x) / 2, (l.z + r.z) / 2), apart: l.distanceTo(r), l: l.toArray(), r: r.toArray() } : null,
            chin,
            gift:
              gv && it
                ? (() => {
                    const b = new THREE.Box3();
                    gv.v.updateMatrixWorld(true);
                    gv.v.traverse((o) => {
                      if ((o as THREE.Mesh).isMesh && o.parent?.name !== 'outline') b.expandByObject(o);
                    });
                    const mid = ok ? l.clone().add(r).multiplyScalar(0.5) : null;
                    return {
                      id: it.id,
                      across: gv.span * ELF_SCALE,
                      bottom: b.min.y,
                      top: b.max.y,
                      ahead: fwd((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2),
                      /** 선물 원점(바닥 가운데)이 두 손목 가운데에서 떨어진 거리 */
                      fromHands: mid ? gv.v.position.distanceTo(mid) : null,
                      origin: { x: gv.v.position.x, y: gv.v.position.y, z: gv.v.position.z },
                    };
                  })()
                : null,
          };
        }),
      /** 프롤로그 상태(시험): 시각·장면·끝남 */
      prologue: () => (prologue ? { t: prologue.t, beat: beatAt(prologue.t), done: prologue.done } : null),
      skipPrologue: () => prologue?.skip(),
      holdPrologue: (v: number | null) => prologue?.holdAt(v),
      /** 인물 위치·보임(시험·화면 확인) */
      actors: () =>
        Object.fromEntries(
          ([['santa', santa.root], ['doto', doto.root], ['kongi', kongi.root]] as const).map(([n, o]) => {
            const p = o.getWorldPosition(new THREE.Vector3());
            const b = new THREE.Box3().setFromObject(o);
            return [n, { visible: o.visible, x: p.x, y: p.y, z: p.z, top: b.max.y, bottom: b.min.y }];
          }),
        ),
      /** 저장된 단체사진 구도(5장 재현용) */
      photo: () => run.state.photo,
      /** 화면 확인용(시험 모드만): 제자리에서 걷는 동작(카메라가 움직이지 않아 같은 자리에서 여러 장 찍을 수 있다) */
      debugRunInPlace: (id: string, on: boolean) => (on ? runInPlace.add(id) : runInPlace.delete(id)),
      /** 화면 확인용(시험 모드만): 요정 체력을 정한다 */
      debugStamina: (id: string, v: number) => {
        sort = { ...sort, sewing: { ...sort.sewing, players: sort.sewing.players.map((p) => (p.id === id ? { ...p, stamina: v } : p)) } };
      },
      camera: () => ({ target: { x: camTarget.x, z: camTarget.z }, viewH, aspect, yawDeg: (CAMERA_YAW * 180) / Math.PI, pitchDeg: (CAMERA_PITCH * 180) / Math.PI }),
      /** 화면 비교 촬영용(시험 모드에서만): 요정을 그 자리에 세우고 카메라를 바로 맞춘다 */
      debugPlace: (id: string, x: number, z: number, facing = 0) => {
        sort = { ...sort, sewing: { ...sort.sewing, players: sort.sewing.players.map((p) => (p.id === id ? { ...p, x, z, facing } : p)) } };
        snapCamera = true;
        establish = 0;
      },
      toScreen: (x: number, z: number, y = 0) => {
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
      },
    };
  }
}

/**
 * 다음 갈 곳 빛길: from(선물 모은 곳)에서 to(골목 입구)를 지나 골목 안쪽까지 금빛 별을 1 m쯤마다 둔다.
 * 트리 화단을 피해 바깥으로 둥글게 돈다. t초(0부터)에 앞에서부터 하나씩 켜지고 반짝인다.
 */
/** 끝 장면 빛길이 들르는 곳: 산타(6.2, -4.3)·눈더미(6.7, -6.5)·썰매(x 0.9~6.3) 동쪽 바깥 */
// 썰매 앞 루돌프 두 마리(x 8~11)보다 동쪽 바깥으로
const GUIDE_WAY: readonly Pt[] = [
  { x: 8.6, z: 1.0 },
  { x: 12.4, z: -3.6 },
  { x: 12.2, z: -8.6 },
  { x: 8.4, z: -11.6 },
];

function createGuideTrail(from: Pt, to: Pt): { root: THREE.Group; at(d: number): Pt; lit(t: number): number; length: number; update(t: number, now: number): void } {
  const len = Math.hypot(to.x, to.z) || 1;
  const inner = { x: to.x + (to.x / len) * 6, z: to.z + (to.z / len) * 6 };
  // 모으는 곳 → 골목 입구: 곧게 가면 산타·썰매·눈더미를 뚫고 지나간다 → 동쪽으로 크게 돌아 썰매 오른쪽 눈밭을 지난다
  const way: Pt[] = [from, ...GUIDE_WAY, to];
  // 모서리를 둥글게(Chaikin 세 번)
  let poly = way;
  for (let r = 0; r < 3; r++) {
    const next: Pt[] = [poly[0]!];
    for (let i = 0; i < poly.length - 1; i++) {
      const p = poly[i]!, q = poly[i + 1]!;
      next.push({ x: p.x * 0.75 + q.x * 0.25, z: p.z * 0.75 + q.z * 0.25 }, { x: p.x * 0.25 + q.x * 0.75, z: p.z * 0.25 + q.z * 0.75 });
    }
    next.push(poly[poly.length - 1]!);
    poly = next;
  }
  const pts: Pt[] = [...poly];
  for (let i = 1; i <= 10; i++) pts.push({ x: to.x + (inner.x - to.x) * (i / 10), z: to.z + (inner.z - to.z) * (i / 10) });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z));
  const length = cum[cum.length - 1]!;
  const at = (d: number): Pt => {
    const dd = Math.min(length, Math.max(0, d));
    let i = 1;
    while (i < cum.length - 1 && cum[i]! < dd) i++;
    const k = (dd - cum[i - 1]!) / Math.max(1e-6, cum[i]! - cum[i - 1]!);
    return { x: pts[i - 1]!.x + (pts[i]!.x - pts[i - 1]!.x) * k, z: pts[i - 1]!.z + (pts[i]!.z - pts[i - 1]!.z) * k };
  };
  // 별 그림(가운데 밝고 네 갈래 빛)
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,248,210,1)');
  glow.addColorStop(0.25, 'rgba(255,214,120,0.85)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,252,230,0.95)';
  g.beginPath();
  for (let k = 0; k < 8; k++) {
    const r = k % 2 ? 9 : 60, a = (k / 8) * Math.PI * 2;
    g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const root = new THREE.Group();
  root.visible = false;
  const STEP = 1.05;
  const stars: THREE.Sprite[] = [];
  for (let d = 0.6; d < length; d += STEP) {
    const p = at(d);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(p.x, 0.35, p.z);
    sp.renderOrder = 20;
    stars.push(sp);
    root.add(sp);
  }
  const SPEED = 7; // 빛이 번지는 빠르기(m/초)
  return {
    root,
    at,
    length,
    lit: (t) => Math.max(0, Math.min(length, t * SPEED)),
    update(t, now) {
      root.visible = t >= 0;
      if (t < 0) return;
      stars.forEach((sp, i) => {
        const on = t - (0.6 + i * STEP) / SPEED;
        const pop = on < 0 ? 0 : Math.min(1, on / 0.25);
        const tw = 0.75 + 0.25 * Math.sin(now * 5 + i * 0.9);
        const s = pop * (0.85 + (on < 0.25 ? 0.5 * (1 - on / 0.25) : 0)) * tw;
        sp.scale.set(s, s, 1);
        sp.position.y = 0.3 + 0.08 * Math.sin(now * 2.2 + i);
        (sp.material as THREE.SpriteMaterial).opacity = pop;
      });
    },
  };
}
