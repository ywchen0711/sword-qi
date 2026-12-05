// A video of one tale of story mode, for YouTube: node tools/record.mjs lanxia|shen
// Opens the page in a visible Chrome (so the canvas runs on the GPU at full rate) with a 1920x1080 viewport at dpr 1,
// at ?mode=story&tale=...&record=1: the page plays the tale from the prologue to the last words by itself, with no
// buttons on screen, and records its own canvas and sound (MediaRecorder, webm VP9 + Opus, js/story.js record()).
// Each second's piece comes out through window.__recSink and is written to video/<tale>.webm as it arrives; then
// ffmpeg makes the YouTube copy: H.264 High, yuv420p, constant 30 fps (the canvas stream delivers 30), CRF 16, AAC 48 kHz 320k, +faststart.
//   video/五嶽行_藍霞篇.mp4 / video/五嶽行_沈孤鴻篇.mp4, and video/<tale>_marks.json (when each chapter began)
// The card, the narration and the lines are drawn into the canvas while recording (js/story.js recText).
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, writeSync, closeSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(process.env.PUPPETEER_FROM || 'C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.md': 'text/markdown', '.mp3': 'audio/mpeg' };
const tale = process.argv[2] === 'shen' ? 'shen' : 'lanxia';
const NAME = { lanxia: '五嶽行_藍霞篇', shen: '五嶽行_沈孤鴻篇' }[tale];
const OUT = join(ROOT, 'video'); mkdirSync(OUT, { recursive: true });
const webm = join(OUT, `${tale}.webm`), mp4 = join(OUT, `${NAME}.mp4`);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false, defaultViewport: null,
  args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1936,1200', '--window-position=0,0', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-device-scale-factor=1', '--hide-scrollbars'],
});
const p = (await b.pages())[0] || await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  if (u.host === 'sq.test') { const f = join(ROOT, decodeURIComponent(u.pathname === '/' ? 'index.html' : u.pathname)); return existsSync(f) ? r.respond({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }) : r.respond({ status: 404, body: '' }); }
  r.continue();
});
// the recording, written as it comes
const fd = openSync(webm, 'w'); let next = 0; const held = new Map(); let bytes = 0;
await p.exposeFunction('__recSink', (i, b64) => {
  held.set(i, b64);
  while (held.has(next)) { const buf = Buffer.from(held.get(next), 'base64'); writeSync(fd, buf); bytes += buf.length; held.delete(next); next++; }
});
await p.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) { /* none */ } });
const t0 = Date.now();
await p.goto(`http://sq.test/index.html?mode=story&tale=${tale}&record=1`, { waitUntil: 'load' });
let last = '';
for (;;) {
  await new Promise((r) => setTimeout(r, 1000));
  const s = await p.evaluate(() => ({ rec: window.__rec && window.__rec.state, info: window.__sq.storyInfo }));
  const key = `${s.info.chapter}:${s.info.bi}`; if (key !== last) { last = key; process.stdout.write(`\r${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${key.padEnd(14)} ${s.rec}  ${(bytes / 1e6).toFixed(0)} MB   `); }
  if (s.rec === 'done' || s.rec === 'error') break;
  if (Date.now() - t0 > 40 * 60 * 1000) { console.log('\ntimed out'); break; }
}
await new Promise((r) => setTimeout(r, 500));
closeSync(fd);
const marks = await p.evaluate(() => window.__rec.marks), state = await p.evaluate(() => ({ state: window.__rec.state, mime: window.__rec.mime, error: window.__rec.error }));
writeFileSync(join(OUT, `${tale}_marks.json`), JSON.stringify(marks, null, 1));
console.log(`\nrecorded ${(bytes / 1e6).toFixed(1)} MB (${state.mime}) in ${((Date.now() - t0) / 1000).toFixed(0)} s; state ${state.state}${state.error ? ' ' + state.error : ''}`);
console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no page errors');
await b.close();
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', webm, '-vf', 'fps=30,scale=in_range=auto:out_range=tv,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '16',
  '-c:a', 'aac', '-ar', '48000', '-b:a', '320k', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
console.log('wrote', mp4);
console.log(marks.map((m) => `${new Date(m.t * 1000).toISOString().slice(14, 19)} ${m.num} ${m.peak}`).join('\n'));
