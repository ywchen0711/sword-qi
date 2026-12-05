// 五嶽 — the backdrops of 劇情 story mode (js/story.js). Each peak is its own place: the open packs' layers (Moonshadow
// Castle II's CC0 sets, see CREDITS.md) recoloured onto that peak's light the same way js/art.js recolours the duel's
// moonlit backdrop, with peaks, sea of clouds, pines, bamboo, a stele, a temple and steps drawn in code, and the weather
// in front. Everything is whole pixels in the 320x180 world buffer, the feet line at y = 150; `a` is the ambient clock.
import { IMG, recolour } from './art.js?v=5';
import { clamp, lerp, rnd, px, pline, disc, ring } from './fx.js?v=5';

const VW = 320, VH = 180, M = 10, GROUND = 150;
const FILES = {
  rpClouds: 'rp-clouds', rpPillars: 'rp-pillars', mdSky: 'md-sky', mdFar: 'md-far', mdMountains: 'md-mountains',
  mdTrees: 'md-trees', mfBack: 'mf-back', mfTrees: 'mf-trees', mfTree: 'mf-tree',
  ddPeaks: 'dd-snowpeaks', ddCrags: 'dd-crags', ddPines: 'dd-pines', ddPines2: 'dd-pines2', ddClouds: 'dd-clouds',
};
const P = {};      // the recoloured layers
const SRC = {};    // the images as loaded
export function loadPeaks() {
  return Promise.all(Object.entries(FILES).map(([k, f]) => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => { SRC[k] = im; res(); }; im.onerror = () => rej(new Error('missing ' + f)); im.src = `assets/env/peaks/${f}.png`;
  }))).then(() => {
    const S = SRC, x2 = (c) => { const d = document.createElement('canvas'); d.width = c.width * 2; d.height = c.height * 2; const g = d.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, d.width, d.height); return d; };
    // 東嶽: dawn
    P.eSky = recolour(S.rpClouds, ['#2a2450', '#c8607a', '#ffe2b0'], null, 1.45);
    P.eFar = recolour(S.mdFar, ['#5a4a7a', '#9a7090', '#f0b8a0'], null, 1.6);
    // 西嶽: dusk
    P.wSky = x2(recolour(S.mdSky, ['#2a0a1a', '#b83a2a', '#ffe0a0'], null, 1.5));
    P.wFar = recolour(S.mdMountains, ['#1a0a1a', '#4a1a2a', '#8a3a3a'], null, 1.5);
    P.wPillars = recolour(S.rpPillars, ['#12060e', '#2e0e1a', '#6a2a2a'], null, 1.3);
    // 南嶽: rain
    P.sBack = recolour(S.mfBack, ['#0e1c1a', '#2e4a44', '#7a9a90'], null, 1.15);
    P.sTrees = recolour(S.mfTrees, ['#0a1614', '#1e3430', '#3e5e56'], null, 1.2);
    P.sTree = recolour(S.mfTree, ['#050c0a', '#10201c', '#2a4a3e'], null, 1.3);
    // 北嶽: snow
    P.nPeaks = x2(recolour(S.ddPeaks, ['#6a7a96', '#a8b8d0', '#ffffff'], null, 1.3));
    P.nCrags = x2(recolour(S.ddCrags, ['#3a4660', '#6a7a96', '#dfe8f4'], null, 1.3));
    P.nPines = x2(recolour(S.ddPines, ['#0e1622', '#1e2c3e', '#4a5e78'], null, 1.4));
    P.nPines2 = x2(recolour(S.ddPines2, ['#142030', '#2a3c54', '#6a809c'], null, 1.4));
    P.nClouds = x2(recolour(S.ddClouds, ['#8a96aa', '#c8d2e0', '#f4f8ff'], null, 1.2));
    // 中嶽: night
    P.cSky = recolour(IMG.sky, ['#02030a', '#1a1a44', '#f2eeff'], null, 1.75);
    P.cFar = recolour(S.mdMountains, ['#04050e', '#0c1024', '#2a3058'], null, 1.4);
    P.cTrees = recolour(S.mdTrees, ['#020308', '#060812', '#141a30'], null, 1.4);
    // 序章: the foot of the mountains by night
    P.fSky = recolour(IMG.sky, ['#03050e', '#1a2850', '#dfe8ff'], null, 1.6);
    P.fTrees2 = recolour(S.mdTrees, ['#04060e', '#0a0e1e', '#1e2846'], null, 1.4);
  });
}

// ---- helpers
function tileX(g, img, x0, y, from = -M, to = VW + M) { const w = img.width; let x = ((x0 - from) % w + w) % w + from - w; for (; x < to; x += w) g.drawImage(img, Math.round(x), Math.round(y)); }
const hexRGB = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function mix(c0, c1, k) { const a = hexRGB(c0), b = hexRGB(c1); return `rgb(${Math.round(lerp(a[0], b[0], k))},${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))})`; }
// a sky of bands: stops [[y, colour], ...], one colour per 3-pixel band (the pixel-art way)
function bands(g, stops, step = 3) {
  for (let y = -M; y < VH + M; y += step) {
    let i = 0; while (i < stops.length - 2 && y > stops[i + 1][0]) i++;
    const [y0, c0] = stops[i], [y1, c1] = stops[i + 1], k = clamp((y - y0) / (y1 - y0));
    g.fillStyle = mix(c0, c1, Math.round(k * 6) / 6); g.fillRect(-M, y, VW + 2 * M, step);
  }
}
// a ridge of mountains: the height of each column from a few seeded sines; filled to the bottom
function ridge(g, seed, y, amp, c, rough = 1, x0 = -M, x1 = VW + M, light = null) {
  let prev = null;
  for (let x = x0; x < x1; x++) {
    let h = 0; for (let k = 1; k <= 4; k++) h += Math.sin(x * 0.011 * k * rough + rnd(seed + k) * 6.28) * amp / k;
    const top = Math.round(y - Math.abs(h));
    g.fillStyle = c; g.fillRect(x, top, 1, VH + M - top);
    if (light && prev !== null && top < prev) { g.fillStyle = light; g.fillRect(x, top, 1, Math.min(3, prev - top + 1)); }
    prev = top;
  }
}
// a single peak: a seeded jagged cone with its sunlit side and an optional snow cap
function peak(g, cx, base, h, w, c, lit, seed, snow = null) {
  for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
    const u = (x - cx) / w, j = (rnd(seed + Math.round(x / 3)) - 0.5) * h * 0.08;
    const top = Math.round(base - h * Math.pow(1 - Math.abs(u), 1.25) + j); if (top >= base) continue;
    g.fillStyle = u < 0 ? lit : c; g.fillRect(x, top, 1, base - top);
    if (snow && top < base - h * 0.62) { g.fillStyle = snow; g.fillRect(x, top, 1, Math.round(base - h * 0.62 - top) + (x % 3 === 0 ? 2 : 0)); }
  }
}
// a sea of clouds: rows of puffs, lit from one side, drifting
function cloudSea(g, y, a, cols, seed, speed = 2, n = 3) {
  const [deep, mid, lit] = cols;
  for (let L = 0; L < n; L++) {
    const yy = y + L * 9, s = (a * speed * (1 + L * 0.6)) % 400;
    for (let i = -1; i < 14; i++) {
      const cx = ((i * 31 + rnd(seed + i + L * 20) * 20 - s) % 440 + 440) % 440 - 50, r = 9 + rnd(seed + i * 3 + L) * 10;
      disc(g, cx, yy, r + 2, deep, 0.5); disc(g, cx, yy - 1, r, mid, 0.5); disc(g, cx - r * 0.3, yy - r * 0.32, r * 0.55, lit, 0.45);
    }
    g.fillStyle = deep; g.fillRect(-M, yy + 4, VW + 2 * M, VH);
  }
}
// a pine: tiers of needles on a crooked trunk (snow on the tiers if asked)
function pine(g, x, base, h, c, trunk, snow = null, lean = 0) {
  g.fillStyle = trunk; for (let y = 0; y < h; y++) g.fillRect(Math.round(x + lean * y / h), base - y, 1, 1);
  const tiers = Math.max(3, Math.round(h / 6));
  for (let t = 0; t < tiers; t++) {
    const ty = base - h * 0.25 - t * (h * 0.75 / tiers), w = Math.round((tiers - t) * h / tiers * 0.42) + 1, cx = Math.round(x + lean * (base - ty) / h);
    for (let r = 0; r < 4; r++) { const ww = Math.max(1, w - r * Math.ceil(w / 4)); g.fillStyle = c; g.fillRect(cx - ww, Math.round(ty - r), 2 * ww + 1, 1); }
    if (snow) { g.fillStyle = snow; g.fillRect(cx - Math.max(1, w - 3 * Math.ceil(w / 4)), Math.round(ty - 3), 2 * Math.max(1, w - 3 * Math.ceil(w / 4)) + 1, 1); g.fillRect(cx - w + 1, Math.round(ty), 2, 1); }
  }
}
// the welcoming pine leaning out over the drop: long flat boughs off a twisted trunk
function cliffPine(g, x, base, c, c2, trunk) {
  const T = [[0, 0], [1, -4], [3, -8], [2, -12], [5, -16], [9, -19], [14, -21]];
  for (let i = 1; i < T.length; i++) { pline(g, x + T[i - 1][0], base + T[i - 1][1], x + T[i][0], base + T[i][1], trunk); pline(g, x + T[i - 1][0] + 1, base + T[i - 1][1], x + T[i][0] + 1, base + T[i][1], trunk); }
  for (const [bx, by, w] of [[14, -22, 14], [6, -18, 9], [18, -18, 10], [-2, -13, 7], [24, -25, 8]]) {
    g.fillStyle = c2; g.fillRect(x + bx - w, base + by - 2, 2 * w, 2); g.fillStyle = c; g.fillRect(x + bx - w + 2, base + by - 3, 2 * w - 4, 1); g.fillRect(x + bx - w - 1, base + by, 2 * w + 2, 1);
  }
}
// a bamboo stalk: segments and nodes, a few leaves, swaying from the root
function bamboo(g, x, h, w, c, node, leaf, a, seed) {
  const sway = Math.sin(a * 0.9 + seed) * 1.6;
  for (let y = 0; y < h; y++) {
    const k = y / h, xx = Math.round(x + sway * k * k), yy = GROUND + 2 - y;
    g.fillStyle = (y % 14 === 0) ? node : c; g.fillRect(xx, yy, w, 1);
    if (y % 14 === 0 && y > 20 && rnd(seed + y) > 0.45) { // a spray of leaves off a node
      const d = rnd(seed + y * 3) > 0.5 ? 1 : -1;
      for (let l = 0; l < 3; l++) { g.fillStyle = leaf; const lx = xx + (w + 1) * (d > 0 ? 1 : 0) + d * (2 + l * 2), ly = yy + l * 2 - 1; g.fillRect(d > 0 ? lx : lx - 5, ly, 6, 1); g.fillRect(d > 0 ? lx + 1 : lx - 4, ly + 1, 3, 1); }
    }
  }
}
// rock ground: a slab with a lit lip and cracks; rock face going down under it
function rockGround(g, cols, x0 = -M, x1 = VW + M, seed = 3) {
  const [lip, top, face, deep] = cols;
  g.fillStyle = face; g.fillRect(x0, GROUND, x1 - x0, VH + M - GROUND);
  g.fillStyle = top; g.fillRect(x0, GROUND - 2, x1 - x0, 4);
  g.fillStyle = lip; g.fillRect(x0, GROUND - 2, x1 - x0, 1);
  for (let i = 0; i < 40; i++) { const x = x0 + rnd(seed + i) * (x1 - x0), y = GROUND + 4 + rnd(seed + i + 50) * 26; g.fillStyle = deep; g.fillRect(Math.round(x), Math.round(y), 2 + Math.round(rnd(seed + i + 9) * 6), 1); if (i % 3 === 0) { g.fillStyle = top; g.fillRect(Math.round(x), Math.round(y) - 1, 3, 1); } }
}
const cacheMap = new Map();
function cached(key, draw) { // static layers drawn once into the world-sized canvas
  let c = cacheMap.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = VW + 2 * M; c.height = VH + 2 * M; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(M, M); draw(g); cacheMap.set(key, c); }
  return c;
}
const blit = (g, c) => g.drawImage(c, -M, -M);

// ---- the scenes: back(g, a) behind the actors, front(g, a) in front of them (weather), dark: how much the night presses
export const SCENES = {
  // 序章: the road at the foot of the five peaks, by night; the five far off against the moon
  foot: {
    back(g, a) {
      g.drawImage(P.fSky, -34, -27);
      blit(g, cached('foot0', (g) => {
        const far = '#0e1630', lit = '#1e2c56';
        peak(g, 48, 118, 44, 40, far, lit, 11); peak(g, 102, 118, 58, 38, far, lit, 12); peak(g, 160, 118, 78, 44, far, lit, 13, '#3a4c80');
        peak(g, 222, 118, 54, 36, far, lit, 14); peak(g, 276, 118, 48, 40, far, lit, 15, '#30406c');
        ridge(g, 4, 124, 6, '#080c1c', 1.2);
      }));
      g.globalAlpha = 0.5; cloudSea(g, 116, a, ['#0a1024', '#16224a', '#2a3a6a'], 9, 1.2, 1); g.globalAlpha = 1;
      tileX(g, P.fTrees2, -a * 1.5, 10);
      blit(g, cached('foot1', (g) => {
        g.fillStyle = '#05070e'; g.fillRect(-M, GROUND - 1, VW + 2 * M, VH);
        for (let x = -M; x < VW + M; x++) if (rnd(x) > 0.55) { g.fillStyle = rnd(x + 3) > 0.5 ? '#1a2238' : '#121a2c'; g.fillRect(x, GROUND - 1 - Math.round(rnd(x + 7) * 4), 1, 4); }   // dry grass
        g.fillStyle = '#1a2036'; for (let x = -M; x < VW + M; x += 2) g.fillRect(x, GROUND + 6 + (x % 7 === 0 ? 1 : 0), 1, 1);   // the road
        g.fillStyle = '#0c1020'; g.fillRect(-M, GROUND + 2, VW + 2 * M, 2);
        // a milestone by the road
        g.fillStyle = '#2a3048'; g.fillRect(36, GROUND - 16, 8, 16); g.fillStyle = '#3e4664'; g.fillRect(36, GROUND - 16, 8, 1); g.fillRect(36, GROUND - 16, 1, 16); g.fillStyle = '#141828'; g.fillRect(39, GROUND - 13, 2, 9);
      }));
    },
    front(g, a) { drawFireflies(g, a, 18, '#cfe0ff', 40); },
  },
  // 東嶽: the summit at dawn above a sea of clouds; the sun coming up out of it
  east: {
    back(g, a) {
      g.drawImage(P.eSky, -96, -40);
      const sy = 98 - Math.min(10, a * 0.2);
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(246, sy, 4, 246, sy, 90); rg.addColorStop(0, 'rgba(255,200,120,0.55)'); rg.addColorStop(0.4, 'rgba(255,120,80,0.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(150, sy - 90, 200, 180); g.globalCompositeOperation = 'source-over';
      disc(g, 246, sy, 13, '#ffe6b0'); disc(g, 246, sy, 11, '#fff6dc');
      g.drawImage(P.eFar, -40, -6);
      blit(g, cached('east0', (g) => { peak(g, 40, 112, 30, 34, '#6a4a6a', '#8a5a6a', 31); peak(g, 300, 114, 24, 30, '#6a4a6a', '#a06a6a', 32); }));
      cloudSea(g, 108, a, ['#a8607a', '#f0a090', '#ffe0b8'], 7, 2.2, 3);
      blit(g, cached('east1', (g) => {
        rockGround(g, ['#f0c090', '#8a5a5a', '#4a2a3a', '#2e1a26'], -M, VW + M, 5);
        for (let i = 0; i < 6; i++) { const x = 8 + i * 58 + rnd(i) * 20; g.fillStyle = '#5a3444'; g.fillRect(Math.round(x), GROUND - 4, 9, 2); g.fillStyle = '#c08a7a'; g.fillRect(Math.round(x) + 1, GROUND - 5, 7, 1); }   // loose stones
        cliffPine(g, 14, GROUND - 1, '#2a2a3a', '#3a3448', '#2a1a1a');
      }));
    },
    front(g, a) { // wisps of mist crossing the summit, gold motes
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const x = ((i * 110 - a * (4 + i)) % 440 + 440) % 440 - 60; g.globalAlpha = 0.09; disc(g, x, 132 + i * 5, 34, '#ffd8c0', 0.18); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      drawFireflies(g, a, 14, '#ffe0a0', 60);
    },
  },
  // 西嶽: a ledge on a sheer cliff at dusk; the edge at x = 262, then nothing but red cloud far below
  west: {
    edge: 262,
    back(g, a) {
      g.drawImage(P.wSky, -84, -14);
      tileX(g, P.wFar, -a * 0.6, -8);
      tileX(g, P.wPillars, -a * 1.2, -28);
      cloudSea(g, 122, a, ['#7a2a2a', '#c85a36', '#ffb070'], 21, 2.4, 2);
      blit(g, cached('west0', (g) => {
        const E = 262;
        // the cliff wall rising sheer at the left, ledges catching the last light
        for (let y = -M; y < GROUND; y++) { const w = 34 + Math.round(Math.sin(y * 0.09) * 5 + Math.sin(y * 0.31) * 2 + (rnd(y) - 0.5) * 2); g.fillStyle = '#1a070e'; g.fillRect(-M, y, w + M, 1); g.fillStyle = '#4a1820'; g.fillRect(w - 2, y, 2, 1); if (y % 11 === 0) { g.fillStyle = '#c86a40'; g.fillRect(w - 8, y, 8, 1); } }
        // the ledge, and under it the rock falling away into the clouds
        rockGround(g, ['#e8905a', '#5a2226', '#2a0c14', '#14060a'], -M, E, 8);
        for (let y = GROUND - 2; y < VH + M; y++) { const j = Math.round(Math.sin(y * 0.35) * 1.5 + (rnd(y) - 0.5) * 2) - Math.round((y - GROUND) * 0.5); g.fillStyle = '#14060a'; g.fillRect(E - 2 + j, y, 3, 1); g.fillStyle = 'rgba(0,0,0,0)'; }
        g.fillStyle = '#e8905a'; g.fillRect(E - 6, GROUND - 3, 5, 1);
        pine(g, 248, GROUND - 1, 22, '#14060a', '#1e0a0e', null, 5);   // a dead pine clinging to the edge
      }));
      // the drop: past the edge, nothing but cloud far below
      g.save(); g.beginPath(); g.moveTo(262, GROUND - 2); g.lineTo(VW + M, GROUND - 2); g.lineTo(VW + M, VH + M); g.lineTo(262 - 15, VH + M); g.closePath(); g.clip();
      g.fillStyle = '#c0583a'; g.fillRect(240, GROUND - 2, 100, 50); g.fillStyle = '#e08050'; g.fillRect(240, GROUND - 2, 100, 3);
      cloudSea(g, 166, a, ['#9a3a30', '#e07a4a', '#ffc890'], 29, 1.5, 1);
      g.restore();
    },
    front(g, a) { // wind: long thin streaks and embers of the dusk blowing past
      for (let i = 0; i < 9; i++) { const y = 20 + rnd(i) * 120, x = ((rnd(i + 3) * 400 - a * (120 + rnd(i + 5) * 80)) % 420 + 420) % 420 - 50; g.globalAlpha = 0.18; g.fillStyle = '#ffc0a0'; g.fillRect(Math.round(x), Math.round(y), 18 + Math.round(rnd(i + 8) * 20), 1); }
      g.globalAlpha = 1;
      for (let i = 0; i < 16; i++) { const x = ((rnd(i + 30) * 400 - a * (40 + rnd(i) * 40)) % 380 + 380) % 380 - 30, y = 30 + rnd(i + 40) * 120 + Math.sin(a * 2 + i) * 6; g.globalAlpha = 0.7; px(g, x, y, i % 3 ? '#ff7a3a' : '#ffd090'); }
      g.globalAlpha = 1;
    },
  },
  // 南嶽: deep bamboo in the rain, mist between the stalks
  south: {
    dark: 0.08,
    back(g, a) {
      g.drawImage(P.sBack, -60, -40);
      tileX(g, P.sTrees, -a * 0.5, -20);
      for (let i = 0; i < 26; i++) bamboo(g, -6 + i * 13 + rnd(i) * 8, 170, 2, '#3a5a50', '#5a7a6e', '#2e4a40', a, i);   // far stalks, pale in the mist
      g.globalAlpha = 0.35; g.fillStyle = '#7a9a90'; g.fillRect(-M, 60, VW + 2 * M, 100); g.globalAlpha = 1;
      g.drawImage(P.sTree, -80, -60);
      for (let i = 0; i < 9; i++) { const x = [-4, 16, 40, 58, 266, 284, 300, 318, 140][i]; bamboo(g, x, 190, 3, '#16302a', '#2e5046', '#1a3a30', a * 1.2, i + 50); }   // near stalks
      blit(g, cached('south0', (g) => {
        g.fillStyle = '#0c1a16'; g.fillRect(-M, GROUND, VW + 2 * M, VH);
        g.fillStyle = '#2a4a40'; g.fillRect(-M, GROUND - 1, VW + 2 * M, 2); g.fillStyle = '#4a6e62'; g.fillRect(-M, GROUND - 1, VW + 2 * M, 1);
        for (let i = 0; i < 14; i++) { const x = rnd(i + 70) * 330 - 5; g.fillStyle = '#16302a'; g.fillRect(Math.round(x), GROUND + 3 + Math.round(rnd(i) * 20), 14, 2); g.fillStyle = '#3a6a5e'; g.fillRect(Math.round(x) + 2, GROUND + 3 + Math.round(rnd(i) * 20), 9, 1); }   // puddles
      }));
    },
    front(g, a) { // rain: slanting streaks, splashes on the path, a band of mist
      g.globalAlpha = 0.45; g.fillStyle = '#b8d8d0';
      for (let i = 0; i < 90; i++) { const sp = 260 + rnd(i) * 80, x0 = rnd(i + 1) * 380 - 30, y = ((rnd(i + 2) * 200 + a * sp) % 200) - 15, x = x0 - (y + 15) * 0.25; for (let k = 0; k < 6; k++) g.fillRect(Math.round(x - k * 0.25), Math.round(y - k), 1, 1); }
      g.globalAlpha = 0.6;
      for (let i = 0; i < 14; i++) { const ph = (a * 2.2 + rnd(i)) % 1, x = rnd(i + 5 + Math.floor(a * 2.2 + rnd(i))) * 330 - 5; if (ph < 0.25) { g.fillStyle = '#d0ece4'; g.fillRect(Math.round(x) - 1, GROUND - 1 - Math.round(ph * 8), 1, 1); g.fillRect(Math.round(x) + 1, GROUND - 1 - Math.round(ph * 8), 1, 1); } }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const x = ((i * 140 - a * (3 + i)) % 440 + 440) % 440 - 60; g.globalAlpha = 0.08; disc(g, x, 138, 50, '#a8c8c0', 0.2); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
  },
  // 北嶽: a snowfield under an iron sky; snow peaks, buried pines, a stele half under the drifts
  north: {
    back(g, a) {
      bands(g, [[-M, '#5a6680'], [70, '#9aa8bc'], [130, '#d8e0ea']]);
      tileX(g, P.nClouds, -a * 3, -6);
      g.drawImage(P.nPeaks, 0, -30); g.drawImage(P.nCrags, 0, 2);
      tileX(g, P.nPines2, -a * 0.4, 6);
      tileX(g, P.nPines, 40, 16);
      blit(g, cached('north0', (g) => {
        g.fillStyle = '#c8d4e2'; g.fillRect(-M, GROUND - 2, VW + 2 * M, VH);
        for (let x = -M; x < VW + M; x++) { const h = Math.round(2 + Math.sin(x * 0.07) * 2 + Math.sin(x * 0.19) * 1.2); g.fillStyle = '#eef4fa'; g.fillRect(x, GROUND - 2 - h, 1, h + 2); g.fillStyle = '#ffffff'; g.fillRect(x, GROUND - 2 - h, 1, 1); }
        g.fillStyle = '#a8b6c8'; for (let i = 0; i < 30; i++) g.fillRect(Math.round(rnd(i + 90) * 330 - 5), GROUND + 4 + Math.round(rnd(i + 91) * 24), 6 + Math.round(rnd(i) * 10), 1);
        // the stele: grey stone, a snow cap, its carving worn away
        const X = 30, Y = GROUND - 34;
        g.fillStyle = '#4a5466'; g.fillRect(X, Y, 14, 32); g.fillStyle = '#6a7488'; g.fillRect(X, Y, 2, 32); g.fillStyle = '#343c4c'; g.fillRect(X + 12, Y, 2, 32);
        g.fillStyle = '#2a3040'; for (let k = 0; k < 4; k++) g.fillRect(X + 5, Y + 6 + k * 6, 4, 3);
        g.fillStyle = '#ffffff'; g.fillRect(X - 1, Y - 2, 16, 3); g.fillRect(X + 2, Y - 3, 9, 1);
        pine(g, 290, GROUND - 2, 34, '#1a2636', '#1a1410', '#ffffff');
        pine(g, 306, GROUND - 2, 24, '#1a2636', '#1a1410', '#ffffff');
      }));
    },
    front(g, a) { // heavy snow on the wind, nearer flakes bigger
      for (let i = 0; i < 120; i++) {
        const near = i % 5 === 0, sp = near ? 34 : 14 + rnd(i) * 10, x = ((rnd(i + 1) * 380 - a * (near ? 46 : 22) + Math.sin(a * 1.3 + i) * 6) % 380 + 380) % 380 - 30, y = ((rnd(i + 2) * 200 + a * sp) % 200) - 15;
        g.globalAlpha = near ? 0.95 : 0.7; g.fillStyle = '#ffffff'; g.fillRect(Math.round(x), Math.round(y), near ? 2 : 1, near ? 2 : 1);
      }
      g.globalAlpha = 1;
    },
  },
  // 中嶽: the temple on the summit at night; the moon close overhead, lanterns, the bell no one rings
  centre: {
    dark: 0.05,
    back(g, a) {
      g.drawImage(P.cSky, -34, -27);
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(157, 45, 6, 157, 45, 80); rg.addColorStop(0, 'rgba(170,180,255,0.4)'); rg.addColorStop(0.4, 'rgba(70,80,170,0.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(77, -35, 160, 160); g.globalCompositeOperation = 'source-over';
      disc(g, 157, 44, 25, '#e8eaff'); disc(g, 149, 38, 5, '#cfd2f0'); disc(g, 166, 52, 4, '#d4d6f2'); disc(g, 160, 33, 2, '#d6d8f4');
      tileX(g, P.cFar, -a * 0.4, 18);
      tileX(g, P.cTrees, 30, 20);
      blit(g, cached('centre0', (g) => {
        temple(g, 160);
        bellFrame(g, 24);
        // flagstones, and the stone steps going down at the front
        g.fillStyle = '#1a1e34'; g.fillRect(-M, GROUND - 2, VW + 2 * M, VH);
        g.fillStyle = '#3a4268'; g.fillRect(-M, GROUND - 2, VW + 2 * M, 1);
        for (let x = -M; x < VW + M; x += 16) { g.fillStyle = '#10142a'; g.fillRect(x, GROUND - 1, 1, 4); }
        for (let s = 0; s < 4; s++) { const y = GROUND + 6 + s * 7; g.fillStyle = '#262c4c'; g.fillRect(100 - s * 10, y, 120 + s * 20, 2); g.fillStyle = '#0c1024'; g.fillRect(100 - s * 10, y + 2, 120 + s * 20, 5); }
      }));
      // the lanterns' light
      for (const lx of [118, 202]) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16 + 0.05 * Math.sin(a * 3 + lx); disc(g, lx, GROUND - 39, 7, '#ff8a3a'); g.globalAlpha *= 0.6; disc(g, lx, GROUND - 39, 11, '#a04010'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    },
    front(g, a) { // incense smoke from the burner and fireflies
      for (let i = 0; i < 12; i++) { const k = ((a * 0.25 + i / 12) % 1), x = 160 + Math.sin(k * 7 + a) * 5 * k, y = GROUND - 8 - k * 50; g.globalAlpha = 0.35 * (1 - k); px(g, x, y, '#a8b0d0'); px(g, x + 1, y, '#a8b0d0'); }
      g.globalAlpha = 1;
      drawFireflies(g, a, 16, '#ffe890', 70);
    },
  },
  // 終章: dawn on 中嶽 after it all: the sea of clouds below, the four other peaks standing out of it
  dawn: {
    back(g, a) {
      g.drawImage(P.eSky, -60, -50);
      const sy = 84;
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(214, sy, 4, 214, sy, 110); rg.addColorStop(0, 'rgba(255,210,140,0.6)'); rg.addColorStop(0.4, 'rgba(255,130,90,0.2)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(100, sy - 110, 230, 220); g.globalCompositeOperation = 'source-over';
      disc(g, 214, sy, 15, '#ffe6b0'); disc(g, 214, sy, 13, '#fff8e4');
      blit(g, cached('dawn0', (g) => {
        // the four conquered peaks, standing out of the clouds: east, west, south, north
        peak(g, 36, 120, 36, 26, '#6a4060', '#a86a74', 41); peak(g, 104, 122, 26, 22, '#6a4060', '#a86a74', 42);
        peak(g, 262, 122, 30, 24, '#6a4060', '#a86a74', 43, '#f4e0e0'); peak(g, 312, 120, 40, 26, '#6a4060', '#a86a74', 44);
      }));
      cloudSea(g, 116, a, ['#b0687e', '#f2a896', '#ffe6c0'], 17, 1.6, 3);
      blit(g, cached('dawn1', (g) => {
        rockGround(g, ['#f6c898', '#5a3848', '#2e1a26', '#1a0e16'], -M, VW + M, 13);
        // the temple's eave at the left edge, the bell beneath it
        g.fillStyle = '#1a1018'; for (let i = 0; i < 40; i++) g.fillRect(-M, 30 + i, 50 - i * 0.6 + (i < 4 ? 8 - i * 2 : 0), 1);
        g.fillStyle = '#5a1418'; g.fillRect(2, 70, 4, GROUND - 72); g.fillStyle = '#8a2a2a'; g.fillRect(2, 70, 1, GROUND - 72);
        g.fillStyle = '#2a1a1a'; g.fillRect(-M, 68, 18, 3);
      }));
    },
    front(g, a) { drawFireflies(g, a, 12, '#fff0c0', 55); },
  },
  // 五嶽圖: the map between chapters (drawn by the story itself over a dark ground)
  map: { back(g) { g.fillStyle = '#07060a'; g.fillRect(-M, -M, VW + 2 * M, VH + 2 * M); }, front() {} },
};

function drawFireflies(g, a, n, c, y0 = 40) {
  for (let i = 0; i < n; i++) {
    const x = ((rnd(i + 50) * 360 + a * (3 + rnd(i) * 6)) % 360) - 20, y = y0 + rnd(i + 90) * (GROUND - y0 - 6) + Math.sin(a * 0.8 + i) * 4;
    g.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(a * (0.7 + rnd(i + 3)) + i * 1.7)); px(g, x, y, c);
  }
  g.globalAlpha = 1;
}
// a temple hall: stone base, red pillars, a plaque, double eaves sweeping up at the ends, two lanterns
function temple(g, cx) {
  const B = GROUND - 2, w = 54;
  g.fillStyle = '#2a3050'; g.fillRect(cx - w - 6, B - 6, 2 * w + 12, 6); g.fillStyle = '#4a5280'; g.fillRect(cx - w - 6, B - 6, 2 * w + 12, 1);
  g.fillStyle = '#0c0a18'; g.fillRect(cx - w + 4, B - 44, 2 * w - 8, 38);   // the dark inside
  g.fillStyle = '#2a1820'; g.fillRect(cx - 14, B - 30, 28, 24); g.fillStyle = '#3a2228'; for (let i = 0; i < 4; i++) g.fillRect(cx - 13 + i * 7, B - 29, 1, 22);   // doors
  for (const px0 of [-w + 4, -w / 3, w / 3 - 3, w - 7]) { g.fillStyle = '#6a1a22'; g.fillRect(Math.round(cx + px0), B - 46, 3, 40); g.fillStyle = '#9a2a2a'; g.fillRect(Math.round(cx + px0), B - 46, 1, 40); }
  const eave = (y, hw, h, c, lit) => { for (let i = 0; i < h; i++) { const ww = hw - i * 2.2; g.fillStyle = i === h - 1 ? lit : c; g.fillRect(Math.round(cx - ww), y - i, Math.round(2 * ww), 1); }
    for (let k = 0; k < 4; k++) { g.fillStyle = c; g.fillRect(Math.round(cx - hw - k - 1), y - 1 - Math.round(k * k * 0.5), 2, 1); g.fillRect(Math.round(cx + hw + k - 1), y - 1 - Math.round(k * k * 0.5), 2, 1); } };
  eave(B - 45, w + 10, 6, '#141428', '#3a4270');
  g.fillStyle = '#0c0a18'; g.fillRect(cx - w + 14, B - 60, 2 * w - 28, 10);
  eave(B - 58, w - 2, 10, '#141428', '#3a4270');
  g.fillStyle = '#e0b850'; g.fillRect(cx - 2, B - 70, 4, 3);   // the ridge ornament
  g.fillStyle = '#1a1a3a'; g.fillRect(cx - 9, B - 55, 18, 6); g.fillStyle = '#c8a040'; g.fillRect(cx - 9, B - 55, 18, 1); g.fillRect(cx - 9, B - 50, 18, 1);   // plaque
  for (const lx of [118, 202]) { g.fillStyle = '#2a1a10'; g.fillRect(lx, B - 46, 1, 4); g.fillStyle = '#d04a20'; g.fillRect(lx - 2, B - 42, 5, 6); g.fillStyle = '#ffb060'; g.fillRect(lx - 1, B - 41, 3, 4); }
  // an incense burner before the doors
  g.fillStyle = '#4a3e2a'; g.fillRect(cx - 4, B - 6, 8, 5); g.fillStyle = '#6a5a3a'; g.fillRect(cx - 5, B - 7, 10, 1);
}
function bellFrame(g, x) { // the great bell in its wooden frame
  const B = GROUND - 2;
  g.fillStyle = '#2a1a1a'; g.fillRect(x - 14, B - 50, 2, 50); g.fillRect(x + 12, B - 50, 2, 50); g.fillRect(x - 17, B - 52, 34, 3);
  g.fillStyle = '#4a2a20'; g.fillRect(x - 17, B - 52, 34, 1);
  g.fillStyle = '#3a4a3a'; for (let i = 0; i < 20; i++) { const w = 5 + Math.round(i * 0.25); g.fillRect(x - w, B - 46 + i, 2 * w, 1); }
  g.fillStyle = '#5a6e5a'; g.fillRect(x - 5, B - 46, 2, 20); g.fillRect(x - 9, B - 27, 18, 1);
  g.fillStyle = '#2a1a1a'; g.fillRect(x - 1, B - 49, 2, 3);
}
