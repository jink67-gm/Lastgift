// 영상 렌더: 미리 띄운 미리보기 서버(npm run build && npx vite preview --port 4173)에서
// ?cinema=<이름>&drive 장면을 한 프레임씩 그려 JPEG로 받고, ffmpeg로 mp4(H.264)를 만든다.
//   node scripts/render-cinema.mjs intro1 [http://localhost:4173]
// 결과: public/video/<이름>.mp4 (+ 첫 장면 그림 <이름>.jpg)
import { chromium } from 'playwright';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const name = process.argv[2] ?? 'intro1';
const base = process.argv[3] ?? 'http://localhost:4173';
const out = join('public', 'video');
mkdirSync(out, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), `cinema-${name}-`));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(`${base}/?cinema=${name}&drive`);
await page.waitForFunction(() => window.__cinemaReady === true, null, { timeout: 180_000 });
const { duration } = await page.evaluate(() => ({ duration: window.__cinema.duration }));
const FPS = 30;
const frames = Math.ceil(duration * FPS);
console.log(`${name}: ${duration.toFixed(2)}초, ${frames}프레임`);
await page.evaluate(() => window.__cinema.reset());
const started = Date.now();
for (let i = 0; i < frames; i++) {
  const url = await page.evaluate(() => window.__cinema.step(true));
  writeFileSync(join(dir, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  if (i % 60 === 0) console.log(`  ${i}/${frames} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
}
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, 'f%05d.jpg'),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, `${name}.mp4`)], { stdio: 'inherit' });
// WebM(VP9): H.264가 없는 브라우저(오픈소스 Chromium 등)용
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, 'f%05d.jpg'),
  '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1', '-pix_fmt', 'yuv420p', join(out, `${name}.webm`)], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, 'f00030.jpg'), '-q:v', '4', join(out, `${name}.jpg`)], { stdio: 'inherit' });
rmSync(dir, { recursive: true, force: true });
console.log(`완료: ${join(out, `${name}.mp4`)}`);
