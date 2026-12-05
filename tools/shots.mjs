// Screenshots of the scene at given moments, served from the project folder through request interception.
//   node tools/shots.mjs [t1,t2,...] [WxH]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PUPPETEER_FROM || 'C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.md': 'text/markdown', '.mp3': 'audio/mpeg' };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const times = (process.argv[2] || 'title,1.5,5.5,8.0,8.6,9.24,9.34,9.5,10.6,11.0,12.4,15.5').split(',');
const [vw, vh] = (process.argv[3] || '1280x720').split('x').map(Number), dpr = Number(process.argv[4] || 1), tag = process.argv[4] ? `_${vw}x${vh}` : '';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); await p.setViewport({ width: vw, height: vh, deviceScaleFactor: dpr, isMobile: dpr > 1, hasTouch: dpr > 1 });
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('requestfailed', (r) => errors.push('failed ' + r.url()));
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  if (u.host === 'sq.test') { const f = join(ROOT, decodeURIComponent(u.pathname === '/' ? 'index.html' : u.pathname)); return existsSync(f) ? r.respond({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }) : r.respond({ status: 404, body: '' }); }
  r.continue();
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto('http://sq.test/index.html', { waitUntil: 'load' });
await sleep(1200);
for (const tm of times) {
  if (tm === 'title') { await p.screenshot({ path: join(ROOT, `shots/title${tag}.png`) }); continue; }
  if (tm === 'play') { await p.click('#play'); await sleep(17000); await p.screenshot({ path: join(ROOT, `shots/played${tag}.png`) }); continue; }
  await p.evaluate((t) => window.__sq.seek(t), Number(tm));
  await sleep(150);
  await p.screenshot({ path: join(ROOT, `shots/t_${tm}${tag}.png`) });
}
console.log('errors', errors.slice(0, 10));
await b.close();
