// 시작 화면: 링크를 열면 가장 먼저 보이는 화면.
// 뒤: 눈 내리는 밤 광장, 불 켜진 마을 트리 둘레를 사진기가 천천히 돈다. 트리 앞에 요정 넷.
// 앞: 제목 + 기능 버튼(짧은 한국어). 진행은 글 대신 별 일곱 개(0~6장).
//   저장 없음 → 「시작」          저장 있음 → 「이어 하기」 + 「처음부터」(한 번 더 확인)
//   「친구와 함께」 → 「방 만들기」(?host&new: 수업마다 새 방) · 코드 + 「참가」(?join=CODE) · 「뒤로」
// 버튼을 누르는 순간 소리도 켜진다(브라우저는 첫 누름 뒤에만 소리를 낸다).
import * as THREE from 'three';
import { attachSfx, playSfx } from '../audio/sfx';
import { ADMIN_PIN, createAdminPanel, enableAdmin } from '../ui/admin';
import { titleMenu } from '../core/titleMenu';
import { ELF_LOOKS } from '../data/elves';
import { ROOM_CODE_LEN } from '../net/signaling';
import { browserStorage, CheckpointStore, loadSettings } from '../save/store';
import { addHaze, createBackdrop } from '../scene/backdrop';
import { createElfAvatar } from '../scene/elfAvatar';
import type { Models } from '../scene/models';
import { createPlaza } from '../scene/plaza';
import { createSnowfall } from '../scene/snowfall';
import { createWinterLight } from '../scene/winterLight';
import { STORY_ROOM } from './story';

const CSS = `
#title { position: fixed; inset: 0; z-index: 45; display: grid; grid-template-rows: 1fr auto; justify-items: center;
  padding: max(28px, env(safe-area-inset-top)) 16px max(28px, env(safe-area-inset-bottom)); box-sizing: border-box;
  color: #fff; font: 500 18px/1.4 system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
  background: linear-gradient(to bottom, rgba(10,16,32,0.55) 0%, rgba(10,16,32,0) 34%, rgba(10,16,32,0) 52%, rgba(10,16,32,0.78) 100%);
  transition: opacity 0.6s ease; overflow: auto; }
#title.out { opacity: 0; pointer-events: none; }
#title .logo { align-self: start; margin-top: 4vh; text-align: center; animation: tl-in 1.4s ease both; }
#title .logo .star { display: block; margin: 0 auto 6px; width: 34px; height: 34px; color: #ffd86b; filter: drop-shadow(0 0 10px rgba(255,214,107,0.9)); animation: tl-twinkle 3.2s ease-in-out infinite; }
#title .logo .big { display: block; margin-top: 2px; font: 900 clamp(40px, 8vw, 76px)/1.05 system-ui, sans-serif; letter-spacing: 0.06em; color: #ffe7b0;
  text-shadow: 0 0 18px rgba(255,190,90,0.55), 0 3px 0 #9a5a22, 0 6px 22px rgba(0,0,0,0.65); }
/* 영어 제목: 한글 제목 아래, 양옆 금빛 가는 선 사이에 기울인 세리프로 은은하게 */
#title .logo .en { display: flex; align-items: center; justify-content: center; gap: 0.7em; margin-top: 10px;
  font: italic 400 clamp(20px, 3.2vw, 30px)/1 'Cormorant Garamond', 'Playfair Display', Georgia, 'Times New Roman', serif;
  letter-spacing: 0.32em; padding-left: 0.32em; color: #f3d998; text-shadow: 0 0 14px rgba(255,200,110,0.45), 0 2px 8px rgba(0,0,0,0.6);
  animation: tl-in 1.6s 0.5s ease both; }
#title .logo .en i { display: block; width: clamp(28px, 5vw, 56px); height: 1px; background: linear-gradient(90deg, rgba(243,217,152,0), rgba(243,217,152,0.9)); }
#title .logo .en i:last-child { background: linear-gradient(90deg, rgba(243,217,152,0.9), rgba(243,217,152,0)); }
#title .panel { width: min(380px, 100%); display: grid; gap: 12px; animation: tl-in 1.4s 0.35s ease both; }
#title button, #title input { min-height: 56px; border-radius: 18px; font: 800 21px/1 system-ui, sans-serif; box-sizing: border-box; }
#title button { border: 3px solid #fff; background: rgba(27,36,51,0.55); color: #fff; cursor: pointer; padding: 0 20px; backdrop-filter: blur(3px); }
#title button.go { background: #c8452f; border-color: #ffe7b0; color: #fff; min-height: 64px; font-size: 24px; box-shadow: 0 6px 20px rgba(200,69,47,0.45); }
#title button.warn { background: #b23a2a; }
#title button:hover { filter: brightness(1.12); }
#title button:focus-visible, #title input:focus-visible { outline: 4px solid #ffd84a; outline-offset: 3px; }
#title input { border: 3px solid #fff; background: rgba(255,255,255,0.95); color: #1b2433; padding: 0 12px; text-transform: uppercase; letter-spacing: 6px; text-align: center; min-width: 0; }
#title .row { display: flex; gap: 10px; }
#title button.small { min-height: 40px; font-size: 15px; border-width: 2px; border-radius: 12px; background: rgba(27,36,51,0.35); justify-self: center; padding: 0 16px; opacity: 0.8; }
#title input.pin { letter-spacing: 10px; }
#title .bad { animation: tl-shake 0.35s; }
@keyframes tl-shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-8px); } 75% { transform: translateX(8px); } }
#title .row > * { flex: 1; }
#title .stars { display: flex; justify-content: center; gap: 10px; margin-bottom: 4px; }
#title .stars svg { width: 26px; height: 26px; transition: color 0.5s, opacity 0.5s; }
#title .stars .done { color: #ffd86b; filter: drop-shadow(0 0 6px rgba(255,214,107,0.8)); }
#title .stars .now { color: #ffd86b; opacity: 0.85; animation: tl-twinkle 1.6s ease-in-out infinite; }
#title .stars .todo { color: rgba(255,255,255,0.35); }
#title .stars.wipe svg { color: rgba(255,255,255,0.35); filter: none; animation: none; opacity: 1; }
/* 가로 화면: 제목·버튼은 왼쪽, 트리와 요정은 오른쪽(사진기 화면을 옆으로 민다) */
@media (min-aspect-ratio: 11/10) {
  #title { grid-template-rows: auto auto; align-content: center; justify-items: start; gap: 6vh; padding-left: max(6vw, 24px);
    background: linear-gradient(to right, rgba(10,16,32,0.72) 0%, rgba(10,16,32,0.35) 38%, rgba(10,16,32,0) 58%); }
  #title .logo { margin-top: 0; text-align: left; }
  #title .logo .star { margin-left: 0; }
  #title .logo .en { justify-content: flex-start; padding-left: 0.2em; }
  #title .logo .en i:first-child { display: none; }
  #title .stars { justify-content: flex-start; }
}
@keyframes tl-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes tl-twinkle { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(0.86); opacity: 0.7; } }
@media (prefers-reduced-motion: reduce) { #title *, #title { animation: none !important; transition: none !important; } }
`;

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.8l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9l7.1-.6z"/></svg>';

export interface TitleOptions {
  /** 「친구와 함께」 주소에 그대로 붙일 개발·시험용 값(&emu&test …) */
  keep?: string;
}

/** 시작 화면을 띄우고, 이야기를 시작(또는 이어 하기)하면 화면을 치운 뒤 끝난다. 여러 기기는 주소를 옮긴다 */
export function showTitle(models: Models, opts: TitleOptions = {}): Promise<void> {
  attachSfx(document);
  const kv = browserStorage();
  const store = new CheckpointStore(kv);
  const menu = titleMenu(store.load(STORY_ROOM));
  const bg = createTitleBackdrop(models);

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'title';
  root.innerHTML = `<h1 class="logo" aria-label="마지막 선물"><span class="star">${STAR}</span><span class="big">마지막 선물</span><span class="en" aria-hidden="true"><i></i>Last Gift<i></i></span></h1><div class="panel"></div>`;
  document.body.appendChild(root);
  const panel = root.querySelector<HTMLDivElement>('.panel')!;
  (window as unknown as Record<string, unknown>).__lastgiftTitle = { menu };

  return new Promise<void>((resolve) => {
    const finish = () => {
      playSfx('chime');
      root.classList.add('out');
      root.querySelectorAll('button').forEach((b) => (b.disabled = true));
      setTimeout(() => {
        root.remove();
        style.remove();
        bg.dispose();
        resolve();
      }, 600);
    };
    const starsHtml = () =>
      menu.canContinue ? `<div class="stars" role="img" aria-label="진행 ${menu.stars.filter((s) => s === 'done').length}/7">${menu.stars.map((s) => STAR.replace('<svg', `<svg class="${s}"`)).join('')}</div>` : '';

    const main = () => {
      panel.innerHTML = menu.canContinue
        ? `${starsHtml()}<button type="button" class="go" data-act="continue">이어 하기</button>
           <button type="button" data-act="restart">처음부터</button>
           <button type="button" data-act="team">친구와 함께</button>
           <button type="button" class="small" data-act="admin">관리자</button>`
        : `<button type="button" class="go" data-act="start">시작</button>
           <button type="button" data-act="team">친구와 함께</button>
           <button type="button" class="small" data-act="admin">관리자</button>`;
      const on = (act: string, f: () => void) => {
        const b = panel.querySelector<HTMLButtonElement>(`[data-act=${act}]`);
        if (b) b.onclick = f;
      };
      on('start', finish);
      on('continue', finish);
      on('restart', confirmRestart);
      on('team', team);
      on('admin', admin);
      panel.querySelector<HTMLButtonElement>('.go')!.focus();
    };

    // 관리자(교사·개발자 혼자 점검): 번호를 맞히면 관리자 판(장 고르기·다음 장·1P/2P 바꾸기)이 열린다
    const admin = () => {
      playSfx('click');
      panel.innerHTML = `<form class="row" data-act="pin"><input class="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="번호" aria-label="관리자 번호" autocomplete="off" /><button type="submit">확인</button></form>
        <button type="button" data-act="back">뒤로</button>`;
      const form = panel.querySelector<HTMLFormElement>('form')!;
      const input = form.elements.namedItem('pin') as HTMLInputElement;
      form.onsubmit = (e) => {
        e.preventDefault();
        if (input.value.trim() === ADMIN_PIN) {
          enableAdmin();
          playSfx('chime');
          createAdminPanel(document, null, { open: true });
          main();
          return;
        }
        playSfx('wrong');
        input.value = '';
        form.classList.remove('bad');
        void form.offsetWidth;
        form.classList.add('bad');
        input.focus();
      };
      panel.querySelector<HTMLButtonElement>('[data-act=back]')!.onclick = () => {
        playSfx('click');
        main();
      };
      input.focus();
    };

    // 처음부터: 별이 모두 꺼지는 모습으로 「지금까지 한 것이 사라진다」를 보여 주고 한 번 더 누르게 한다
    const confirmRestart = () => {
      playSfx('click');
      panel.innerHTML = `${starsHtml()}<div class="row"><button type="button" class="warn" data-act="yes">처음부터</button><button type="button" data-act="no">취소</button></div>`;
      requestAnimationFrame(() => panel.querySelector('.stars')?.classList.add('wipe'));
      panel.querySelector<HTMLButtonElement>('[data-act=yes]')!.onclick = () => {
        store.clear(STORY_ROOM);
        finish();
      };
      const no = panel.querySelector<HTMLButtonElement>('[data-act=no]')!;
      no.onclick = () => {
        playSfx('click');
        main();
      };
      no.focus();
    };

    const team = () => {
      playSfx('click');
      const keep = opts.keep ?? '';
      panel.innerHTML = `<button type="button" class="go" data-act="host">방 만들기</button>
        <form class="row" data-act="join"><input name="code" maxlength="${ROOM_CODE_LEN + 2}" placeholder="코드" aria-label="방 코드" autocomplete="off" /><button type="submit">참가</button></form>
        <button type="button" data-act="back">뒤로</button>`;
      panel.querySelector<HTMLButtonElement>('[data-act=host]')!.onclick = () => location.assign(`?host&new${keep}`);
      const form = panel.querySelector<HTMLFormElement>('form')!;
      form.onsubmit = (e) => {
        e.preventDefault();
        const code = (form.elements.namedItem('code') as HTMLInputElement).value.trim();
        if (code) location.assign(`?join=${encodeURIComponent(code)}${keep}`);
      };
      panel.querySelector<HTMLButtonElement>('[data-act=back]')!.onclick = () => {
        playSfx('click');
        main();
      };
      panel.querySelector<HTMLButtonElement>('[data-act=host]')!.focus();
    };

    main();
  });
}

/** 뒤 배경: 눈 내리는 밤 광장, 트리 둘레를 천천히 도는 사진기 */
function createTitleBackdrop(models: Models): { dispose(): void } {
  const host = document.getElementById('game')!;
  const params = new URLSearchParams(location.search);
  const low = params.get('quality') === 'low' || loadSettings(browserStorage()).quality === 'low';
  const renderer = new THREE.WebGLRenderer({ antialias: !low });
  renderer.setPixelRatio(low ? 0.75 : Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  createWinterLight(scene, renderer, { shadows: false, mapSize: 1024 });
  const plaza = createPlaza(models, low ? 'low' : 'normal');
  // 이야기 전의 광장: 산타·썰매는 아직 없다(프롤로그에서 떨어진다)
  for (const name of ['santa', 'sleigh']) {
    const o = plaza.getObjectByName(name);
    if (o) o.visible = false;
  }
  scene.add(plaza);
  if (!low) {
    scene.add(createBackdrop(models, { center: { x: 0, z: 0 }, forest: [16, 95], trees: 220, keepOut: (p) => Math.hypot(p.x, p.z) < 32 || (p.x + p.z > 10 && Math.hypot(p.x, p.z) < 70) }));
    addHaze(scene);
  }
  // 트리 앞(사진기 쪽)에 요정 넷: 트리를 올려다보듯 반쯤 돌아서
  const FRONT = Math.PI / 4; // 남동(사진기 쪽, 배경 나무를 비워 둔 방향)
  const elves = ELF_LOOKS.slice(0, 4).map((look, i) => {
    const e = createElfAvatar(models, look);
    const a = FRONT + (i - 1.5) * 0.2;
    const r = 4.3 + (i % 2) * 0.35;
    e.root.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    e.root.rotation.y = a + Math.PI + (i - 1.5) * 0.25; // 트리 쪽
    scene.add(e.root);
    return e;
  });
  const snow = createSnowfall(() => renderer.getPixelRatio());
  snow.setCount(low ? 160 : 420);
  scene.add(snow.points);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  const resize = () => {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 세로 화면: 트리가 잘리지 않게 넓게
    camera.fov = camera.aspect < 1 ? 58 : 42;
    // 가로 화면: 트리를 화면 오른쪽 3분의 2 자리로(왼쪽은 제목·버튼 자리)
    if (camera.aspect >= 1.1) camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let raf = 0;
  const look = new THREE.Vector3(0, 4.0, 0);
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    // 정면을 가운데로 좌우 ±0.35rad를 아주 천천히 오간다(뒤쪽 빈 하늘·집 뒷면은 보이지 않게)
    const a = FRONT + Math.sin(t * 0.05) * 0.35;
    const r = camera.aspect < 1 ? 19 : 15.5;
    camera.position.set(Math.sin(a) * r, 2.6 + Math.sin(t * 0.13) * 0.25, Math.cos(a) * r);
    camera.lookAt(look);
    elves.forEach((e) => e.animate(t + 0.37, false));
    snow.update(dt, camera.position.x * 0.5, camera.position.z * 0.5, 16);
    renderer.render(scene, camera);
  };
  tick();

  return {
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      renderer.domElement.remove();
      // 모델 도형·재질은 다음 장이 다시 쓰므로 그대로 두고, 이 화면의 그리기 판(WebGL)만 놓아 준다
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
