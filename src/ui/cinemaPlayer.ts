// 미리 렌더한 영상(애니메이션) 재생기: 그림책(Storybook)과 같은 모양으로 쓴다(시각·건너뛰기·끝).
// 영상을 못 틀면(파일 없음·코덱 없음·몇 초 동안 시작 못 함) 넘겨받은 그림책으로 바로 바꾼다.
// 대사·자막은 없고 배경 음악만 있다. 게임 소리가 켜져 있으면 소리와 함께 틀고, 브라우저가 소리 있는 자동 재생을 막으면 소리 없이 튼다.
import type { Storybook } from './storybook';
import { sfxState } from '../audio/sfx';

const CSS = `
#storybook{position:fixed;inset:0;z-index:40;background:#000;display:grid;place-items:center}
#storybook video{width:100vw;height:56.25vw;max-height:100vh;max-width:177.78vh;object-fit:contain;background:#000}
#storybook button{position:fixed;right:16px;bottom:16px;font:700 18px system-ui,sans-serif;color:#fff;background:rgba(40,40,40,.85);
  border:3px solid #fff;border-radius:28px;padding:10px 20px;cursor:pointer;min-height:48px}
`;

/** 영상을 시작하지 못하면 이만큼(초) 기다린 뒤 그림책으로 바꾼다 */
const START_WAIT = 6;

export function createCinemaPlayer(doc: Document, name: string, fallback: () => Storybook, base = import.meta.env.BASE_URL): Storybook {
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.appendChild(style);
  const root = doc.createElement('div');
  root.id = 'storybook';
  root.dataset.kind = 'video';
  const video = doc.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'auto';
  video.poster = `${base}video/${name}.jpg`;
  for (const [ext, type] of [['webm', 'video/webm'], ['mp4', 'video/mp4']] as const) {
    const s = doc.createElement('source');
    s.src = `${base}video/${name}.${ext}`;
    s.type = type;
    video.appendChild(s);
  }
  root.appendChild(video);
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.textContent = '건너뛰기 ▶▶';
  root.appendChild(btn);
  doc.body.appendChild(root);
  doc.body.classList.add('cutscene');

  let done = false;
  let failed = false;
  let waited = 0;
  let book: Storybook | null = null;
  const fail = () => {
    if (failed || done) return;
    failed = true;
    root.remove();
    book = fallback();
  };
  video.addEventListener('error', fail, true);
  video.addEventListener('ended', () => (done = true));
  const playMuted = () => {
    video.muted = true;
    void video.play().catch(() => {
      /* 자동 재생이 막혀도 기다렸다가 그림책으로 */
    });
  };
  if (sfxState().muted) playMuted();
  else {
    video.muted = false;
    video.volume = 0.8;
    void video.play().catch(playMuted);
  }
  const skip = () => {
    if (book) book.skip();
    done = true;
  };
  btn.addEventListener('click', skip);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') skip();
  };
  doc.addEventListener('keydown', onKey);
  return {
    get t() {
      return book ? book.t : video.currentTime;
    },
    update(dt) {
      if (book) return book.update(dt);
      if (done) return true;
      if (video.currentTime === 0 || video.readyState < 2) {
        waited += dt;
        if (waited > START_WAIT) fail();
      }
      return false;
    },
    skip,
    dispose() {
      doc.removeEventListener('keydown', onKey);
      book?.dispose();
      video.pause();
      video.removeAttribute('src');
      root.remove();
      style.remove();
      doc.body.classList.remove('cutscene');
    },
  };
}
