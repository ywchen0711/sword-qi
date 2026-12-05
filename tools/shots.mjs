// Screenshots of the scene at given moments, served from the project folder through request interception.
//   node tools/shots.mjs [t1,t2,...] [WxH] [dpr] [--pick=H,V] [--q=h=2&v=5] [--out=prefix]
//     times: numbers (scene time), 'title' (the title screen with the picker), 'play' (plays it through)
//     --pick=H,V   choose the swordsman H and the opponent V (0-based) through window.__sq.pick
//     --q=...      extra URL query for the page (h= and v= also pick, 1-based or by id)
//     --move=N     the finishing move N (1-based) through window.__sq.move
//   node tools/shots.mjs moves [--pick=H,V]
//     four moments of each of the twenty moves (wind-up, the effect at its height, the hit, after) at 1280x720:
//     shots/moves/*.png and the contact sheets shots/contact_moves_1.png (moves 1-10) and _2.png (11-20)
//   node tools/shots.mjs roster
//     every swordsman in the shoulder pose and mid-attack, every opponent standing, with his head cut and fallen,
//     at 1280x720: shots/roster/*.png, and the contact sheets of them all: shots/contact_*.png
//   node tools/shots.mjs story [WxH] [dpr] [--at=c:b:s,c:b:s,...] [--out=prefix]
//     劇情 story mode at chosen moments: chapter c (0 prologue .. 6 epilogue), beat b, s seconds into it
//     (window.__sq.story); 'start' is the story's start screen. Default: a tour of every chapter -> shots/story/*.png
//   node tools/shots.mjs storyplay [WxH] [dpr] [--speed=6]
//     plays the whole story through from ?mode=story with auto-advance (sped up), logging each beat and any errors
//   --tale=lanxia (story, storyplay): 藍霞篇 instead of 沈孤鴻篇 (?mode=story&tale=lanxia); its default tour is TOUR_LX
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PUPPETEER_FROM || 'C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.md': 'text/markdown', '.mp3': 'audio/mpeg' };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const roster = pos[0] === 'roster', movesMode = pos[0] === 'moves', storyMode = pos[0] === 'story' || pos[0] === 'storyplay', batch = roster || movesMode;
const times = (batch || storyMode ? '' : pos[0] || 'title,1.5,5.5,8.0,8.6,9.24,9.34,9.5,10.6,11.0,12.4,15.5').split(',').filter(Boolean);
const [vw, vh] = (batch ? '1280x720' : pos[1] || '1280x720').split('x').map(Number), dpr = Number(pos[2] || 1);
const tag = flags.out ? `${flags.out}_` : '', sizeTag = pos[2] ? `_${vw}x${vh}` : '';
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
await p.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) { /* none */ } });
await p.goto('http://sq.test/index.html' + (storyMode ? '?mode=story' + (flags.tale ? '&tale=' + flags.tale : '') + (flags.record ? '&record=1' : '') : flags.q ? '?' + flags.q : ''), { waitUntil: 'load' });
await sleep(1200);
if (pos[0] === 'story') { // the story at chosen moments
  mkdirSync(join(ROOT, 'shots/story'), { recursive: true });
  const TOUR = 'start,0:0:1.6,0:4:3,0:7:2,1:0:1.5,1:3:3,1:7:0.75,1:8:0.62,1:9:3,2:2:3,2:8:0.3,2:9:0.42,2:10:3,2:11:2.2,3:5:3,3:7:1.2,3:8:0.9,3:10:2,4:1:3,4:7:2.6,4:8:1.1,4:9:3,4:10:2,5:2:3,5:8:1.0,5:8:3.0,5:12:2.2,5:13:0.62,5:13:1.2,5:13:9,5:16:2,5:17:2,6:0:1.5,6:2:4,6:5:5'.split(',');
  // 藍霞篇: her stance, every exchange's height, each master's look before and after his face comes off, each fan move
  const TOUR_LX = 'start,0:0:1.6,0:3:0.3,0:3:2,0:7:3,1:0:1.5,1:2:2,1:5:0.63,1:5:2.11,1:7:0.85,1:8:0.75,1:8:1.3,1:12:2,1:13:0.95,1:13:2.53,1:14:0.66,1:14:1.0,1:15:2,1:18:2.6,2:2:2,2:7:0.85,2:9:0.85,2:10:0.65,2:11:0.95,2:11:1.25,2:14:0.6,2:14:1.1,2:16:1.2,2:17:2,2:19:2.6,3:2:2,3:5:1.15,3:9:0.95,3:10:0.75,3:12:2,3:16:3.05,3:18:1.05,3:19:0.8,3:19:1.2,3:20:2,3:23:2.6,4:2:2,4:8:0.91,4:9:1.05,4:9:1.25,4:12:0.63,4:12:2.6,4:14:0.7,4:14:1.2,4:16:1.5,4:18:2,4:19:2.6,5:2:2,5:8:0.8,5:9:1.05,5:12:0.85,5:15:1.05,5:15:2.53,5:18:0.8,5:18:1.6,5:19:2,5:24:1.5,5:24:3.0,5:27:5,6:0:1.5,6:4:2,6:6:5'.split(',');
  const list = String(flags.at || '').split(',').filter(Boolean);
  for (const at of list.length ? list : flags.tale === 'lanxia' ? TOUR_LX : TOUR) {
    if (at === 'start') { await sleep(800); await p.screenshot({ path: join(ROOT, `shots/story/${tag}start${sizeTag}.png`) }); continue; }
    const [c, bb, ss] = at.split(':').map(Number);
    let r = await p.evaluate((c, bb, ss) => window.__sq.story(c, bb, ss), c, bb, ss);
    if (r === 'loading') { await sleep(800); r = await p.evaluate((c, bb, ss) => window.__sq.story(c, bb, ss), c, bb, ss); }
    if (flags.cam) await p.evaluate((z, x, y) => window.__sq.cam(z, x, y), ...String(flags.cam).split(',').map(Number));   // --cam=z,x,y: a close look
    await sleep(250);
    const name = `${tag}c${c}_b${String(bb).padStart(2, '0')}_${ss}${sizeTag}`;
    await p.screenshot({ path: join(ROOT, `shots/story/${name}.png`) });
    console.log(name, JSON.stringify(r));
  }
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors');
  await b.close(); process.exit(0);
}
if (pos[0] === 'storyplay') { // the whole story, auto-advanced and sped up
  const speed = Number(flags.speed || 6), t0 = Date.now(); let last = '';
  await p.click('#sy-start .go'); await sleep(300);
  await p.evaluate((k) => { window.__sq.storyCtl.setAuto(true); window.__sq.storyCtl.setSpeed(k); }, speed);
  for (;;) {
    const i = await p.evaluate(() => window.__sq.storyInfo);
    const key = `${i.chapter}:${i.bi}:${i.beat}`; if (key !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), key, i.phase); last = key; }
    if (i.beat === 'fin' && i.bt > 5) break;
    if (Date.now() - t0 > 600000) { console.log('timed out'); break; }
    await sleep(100);
  }
  await p.screenshot({ path: join(ROOT, `shots/story/played${sizeTag}.png`) });
  console.log(`real ${((Date.now() - t0) / 1000).toFixed(1)} s at x${speed}`);
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no errors');
  await b.close(); process.exit(0);
}
if (flags.pick) { const [h, v] = String(flags.pick).split(',').map(Number); await p.evaluate((h, v) => window.__sq.pick(h, v), h, v); }
if (flags.move) await p.evaluate((m) => window.__sq.move(m - 1), Number(flags.move));
for (const tm of times) {
  if (tm === 'title') { await p.evaluate(() => window.__sq.picker()); await sleep(700); await p.screenshot({ path: join(ROOT, `shots/${tag}title${sizeTag}.png`) }); continue; }
  if (tm === 'play') { await p.click('#play'); await sleep(17000); await p.screenshot({ path: join(ROOT, `shots/${tag}played${sizeTag}.png`) }); continue; }
  await p.evaluate((t) => window.__sq.seek(t), Number(tm));
  await sleep(120);
  await p.screenshot({ path: join(ROOT, `shots/${tag}t_${tm}${sizeTag}.png`) });
}

// contact sheets, laid out on a blank page
const sheet = async (name, list, cols, scale, title) => {
  await p.setViewport({ width: 800, height: 600 });
  await p.setContent('<body style="margin:0;background:#0b0d14"><canvas id="c"></canvas></body>');
  const dims = await p.evaluate(async (list, cols, scale, title) => {
    const ims = await Promise.all(list.map(([, src]) => new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.src = src; })));
    const pad = 8, lab = 24, top = 40, cw = Math.max(...ims.map((m) => m.width)) * scale, ch = Math.max(...ims.map((m) => m.height)) * scale;
    const rows = Math.ceil(list.length / cols), c = document.getElementById('c');
    c.width = cols * (cw + pad) + pad; c.height = top + rows * (ch + lab + pad) + pad;
    const g = c.getContext('2d'); g.fillStyle = '#0b0d14'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = scale >= 1; g.imageSmoothingQuality = 'high';
    g.fillStyle = '#f6eedc'; g.font = '20px "Microsoft JhengHei", sans-serif'; g.fillText(title, pad, 27);
    list.forEach(([label], i) => {
      const x = pad + (i % cols) * (cw + pad), y = top + Math.floor(i / cols) * (ch + lab + pad);
      g.fillStyle = '#c9b48a'; g.font = '16px "Microsoft JhengHei", sans-serif'; g.fillText(label, x + 2, y + 17);
      g.drawImage(ims[i], x, y + lab, ims[i].width * scale, ims[i].height * scale);
    });
    return [c.width, c.height];
  }, list, cols, scale, title);
  await p.setViewport({ width: dims[0], height: dims[1] });
  await (await p.$('#c')).screenshot({ path: join(ROOT, `shots/${name}.png`) });
};
if (roster) {
  // crops of the 1280x720 view (4 screen pixels per scene pixel; 8 in the close-up while he speaks)
  mkdirSync(join(ROOT, 'shots/roster'), { recursive: true });
  const cast = await p.evaluate(() => window.__sq.cast);
  const crop = async (t, clip, name, cam = [0]) => {
    await p.evaluate((t, cam) => { window.__sq.cam(...cam); window.__sq.seek(t); }, t, cam); await sleep(100);
    const buf = await p.screenshot({ clip, path: join(ROOT, `shots/roster/${name}.png`) });
    return 'data:image/png;base64,' + Buffer.from(buf).toString('base64');
  };
  const tiles = { heroes: [], attack: [], villains: [], cut: [], down: [] };
  for (let i = 0; i < cast.heroes.length; i++) {
    await p.evaluate((i) => window.__sq.pick(i, 0), i);
    const label = `${i + 1}. ${cast.heroes[i][1]} ${cast.heroes[i][2]}`;
    tiles.heroes.push([label, await crop(11.9, { x: 300, y: 86, width: 600, height: 548 }, `hero${i + 1}_shoulder`, [2.5, 90, 123])]);
    tiles.attack.push([label, await crop(9.74, { x: 160, y: 360, width: 820, height: 264 }, `hero${i + 1}_attack`)]);
  }
  for (let j = 0; j < cast.villains.length; j++) {
    await p.evaluate((j) => window.__sq.pick(0, j), j);
    const label = `${j + 1}. ${cast.villains[j][1]} ${cast.villains[j][2]}`;
    tiles.villains.push([label, await crop(8.5, { x: 340, y: 86, width: 600, height: 548 }, `villain${j + 1}_stand`, [2.5, 226, 123])]);
    tiles.cut.push([label, await crop(11.62, { x: 200, y: 86, width: 1000, height: 548 }, `villain${j + 1}_cut`, [2, 230, 120])]);
    tiles.down.push([label, await crop(12.6, { x: 200, y: 280, width: 1000, height: 354 }, `villain${j + 1}_down`, [2, 230, 120])]);
  }
  const all = [...tiles.heroes.map(([l, s]) => ['劍客 ' + l, s]), ...tiles.villains.map(([l, s]) => ['對手 ' + l, s])];
  await sheet('contact_all', all, 7, 0.45, '劍氣 Sword Qi — 十劍客 (肩扛劍) · 十對手與原版骷髏兵 (等待)');
  await sheet('contact_attack', tiles.attack, 2, 0.5, '劍客 — 出劍、劍氣命中 (t=9.74, hit-stop)');
  await sheet('contact_cut', tiles.cut, 4, 0.4, '對手 — 斷首 (world t≈11.2)');
  await sheet('contact_down', tiles.down, 4, 0.4, '對手 — 倒地 (t=12.6)');
  writeFileSync(join(ROOT, 'shots/roster/cast.json'), JSON.stringify(cast, null, 1));
}
if (movesMode) {
  mkdirSync(join(ROOT, 'shots/moves'), { recursive: true });
  const list = await p.evaluate(() => window.__sq.moves), tiles = [];
  const clip = { x: 0, y: 86, width: 1280, height: 548 };
  for (let m = 0; m < list.length; m++) {
    const peek = await p.evaluate((m) => { window.__sq.move(m); return window.__sq.times.peek; }, m);
    for (let j = 0; j < peek.length; j++) {
      await p.evaluate((t) => window.__sq.seek(t), peek[j]); await sleep(90);
      const buf = await p.screenshot({ clip, path: join(ROOT, `shots/moves/m${String(m + 1).padStart(2, '0')}_${j + 1}.png`) });
      tiles.push([j === 0 ? `${m + 1}. ${list[m][1]}  (t ${peek[j]})` : `t ${peek[j]}`, 'data:image/png;base64,' + Buffer.from(buf).toString('base64')]);
    }
  }
  const half = tiles.length / 2;
  await sheet('contact_moves_1', tiles.slice(0, half), 4, 0.4, '劍氣 招式 1–10 — 起手 · 招式最盛 · 命中 · 之後');
  await sheet('contact_moves_2', tiles.slice(half), 4, 0.4, '劍氣 招式 11–20 — 起手 · 招式最盛 · 命中 · 之後');
}
console.log('errors', errors.slice(0, 10));
await b.close();
