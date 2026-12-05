// The art: Moonshadow Castle II's hero and skeleton soldier sheets and its moonlit backdrops (open packs, see CREDITS.md).
// The cast (js/cast.js) is built from the hero sheet: ART.heroClean is it with the attack row's blade taken out.
// Backdrops are recoloured onto a cold moonlight palette the same way Moonshadow's env.js does it: each pixel's brightness
// mapped onto three colours (dark -> mid -> light), keeping transparency.
const FILES = {
  hero: 'assets/sprites/hero.png',              // Moonshadow's hero sheet (idle, run, ..., attack rows)
  shoulder: 'assets/sprites/hero_shoulder.png', // his idle frames with the low-held sword taken out (tools/build_shoulder.py)
  skel: 'assets/sprites/skelL.png',             // the skeleton soldier (idle, walk, attack, hurt)
  death: 'assets/sprites/skel_death.png',       // his collapse, without the skull (tools/build_death.py)
  sky: 'assets/env/sky.png', mountains: 'assets/env/mountains.png', silhouette: 'assets/env/silhouette.png',
  graves: 'assets/env/graves.png', clouds: 'assets/env/clouds.png', tiles: 'assets/env/cemetery-tiles.png',
};
import { cleanHeroSheet } from './cast.js?v=6';
export const IMG = {};
export const ART = {};

function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function recolour(im, cols, sub, gain = 1.25) {
  const [sx, sy, w, h] = sub || [0, 0, im.width, im.height];
  const c = canvas(w, h), x = c.getContext('2d');
  x.drawImage(im, sx, sy, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, [a, b, e] = cols.map(hex);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, t = Math.min(1, l * gain);
    const [u, v, k] = t < 0.5 ? [a, b, t * 2] : [b, e, (t - 0.5) * 2];
    p[i] = u[0] + (v[0] - u[0]) * k; p[i + 1] = u[1] + (v[1] - u[1]) * k; p[i + 2] = u[2] + (v[2] - u[2]) * k;
  }
  x.putImageData(d, 0, 0);
  return c;
}

// the skeleton's idle frame cut at the neck: the head (to fly off) and the body without it
const SK = { w: 45, h: 51, ax: 18, idleY: 0, walkY: 51 };
export const SKEL = SK;
const HEAD = { x: 19, y: 0, w: 11, h: 10 };
export const SKHEAD = HEAD;
function cutSoldier(frame) {
  const body = canvas(SK.w, SK.h), bx = body.getContext('2d');
  bx.drawImage(IMG.skel, frame * SK.w, SK.idleY, SK.w, SK.h, 0, 0, SK.w, SK.h);
  bx.clearRect(HEAD.x, HEAD.y, HEAD.w, HEAD.h);
  const head = canvas(HEAD.w, HEAD.h), hx = head.getContext('2d');
  hx.drawImage(IMG.skel, frame * SK.w + HEAD.x, SK.idleY + HEAD.y, HEAD.w, HEAD.h, 0, 0, HEAD.w, HEAD.h);
  return { body, head };
}

export function loadArt(soldierFrame) {
  return Promise.all(Object.entries(FILES).map(([k, src]) => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = () => rej(new Error('missing ' + src)); im.src = src;
  }))).then(() => {
    ART.sky = recolour(IMG.sky, ['#04060f', '#22345f', '#eef4ff'], null, 1.7);
    ART.mountains = recolour(IMG.mountains, ['#0a1122', '#1a274a', '#5a70a6'], null, 1.6);
    ART.silhouette = recolour(IMG.silhouette, ['#03050f', '#0a1024', '#2b3b66'], null, 1.4);
    ART.graves = recolour(IMG.graves, ['#010205', '#04060f', '#141c34']);
    ART.fog = recolour(IMG.clouds, ['#000000', '#05080e', '#44587a']);
    ART.ground = recolour(IMG.tiles, ['#020304', '#0c1820', '#3c6670'], [64, 55, 64, 41]);
    Object.assign(ART, cutSoldier(soldierFrame));
    ART.heroClean = cleanHeroSheet(IMG.hero);
  });
}
