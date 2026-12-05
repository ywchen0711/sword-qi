// 劍氣 Sword Qi — a short pixel-art scene with Moonshadow Castle II's art. Everything is drawn into a small 320x180 buffer
// (plus a margin for screen shake) and scaled up by whole pixels; the text is drawn on top at screen resolution.
// The scene is a pure function of the timeline time t (seeded randomness, a precomputed fall for the head), so it can be
// scrubbed (window.__sq.seek(t)) for screenshots. The swordsman and his opponent are picked from the cast (js/cast.js)
// on the title screen; window.__sq.pick(h, v) does the same from a script.
import { loadArt, IMG, ART, SKEL, SKHEAD } from './art.js?v=2';
import * as AU from './audio.js?v=2';
import { HEROES, VILLAINS, POSES, RUN, ATK_EYE, RUN_EYE, HEADO, buildChar, drawBlade, drawFist, drawAcc, drawFigure } from './cast.js?v=2';

const VW = 320, VH = 180, M = 10;            // view size, margin round it for the shake
const GROUND = 150, HX = 92, SX = 226;       // the feet line, the swordsman, where the soldier stops
const HIT = 9.34, FZ = 0.42;                 // the sword-qi strikes; the hit-stop freeze (real seconds)
const QI0 = 9.14, SEP = 10.45, FALL = 11.1, FALL_D = 0.27;   // world times: qi leaves; head comes off; the body crumples; it hits the ground
const LINE1 = '恩怨難以改', LINE2 = '取命百步內';
const T_TEXT1 = 3.9, T_TEXT2 = 5.85, T_SEAL = 7.55, T_END = 12.9, T_REPLAY = 14.8, T_STOP = 18;
const SOLDIER_FRAME = Math.floor(HIT * 8) % 4; // the idle frame he is in when struck (his head is cut from it)
const KAI = '"DFKai-SB","BiauKai","Kaiti TC","STKaiti","KaiTi","TW-Kai","Noto Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU","MingLiU",serif';

// world time: stands still during the hit-stop
const W = (t) => (t < HIT ? t : t < HIT + FZ ? HIT : t - FZ);
const RT = (w) => (w < HIT ? w : w + FZ); // and back to real time for events after the hit
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- canvases
const view = document.getElementById('view');
const V = view.getContext('2d');
const worldC = document.createElement('canvas'); worldC.width = VW + 2 * M; worldC.height = VH + 2 * M;
const G = worldC.getContext('2d');
const layerC = document.createElement('canvas'); layerC.width = worldC.width; layerC.height = worldC.height;
const L = layerC.getContext('2d');
let vignette = null;

// ---- pixel helpers
function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function pline(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  g.fillStyle = c;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 800; n++) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// a crescent of whole pixels: the part of a circle of radius R not covered by the same circle moved back by th, facing ang
function crescent(g, cx, cy, R, th, ang, color, alpha, squash = 0.8) {
  const ca = Math.cos(ang), sa = Math.sin(ang), B = Math.ceil(R + 2), X = Math.round(cx), Y = Math.round(cy);
  g.fillStyle = color; g.globalAlpha = alpha;
  for (let y = -B; y <= B; y++) {
    let run = null;
    for (let x = -B; x <= B + 1; x++) {
      const u = x * ca + y * sa, v = (-x * sa + y * ca) * squash;
      const inside = x <= B && u * u + v * v <= R * R && (u + th) * (u + th) + v * v > R * R;
      if (inside && run === null) run = x;
      if (!inside && run !== null) { g.fillRect(X + run, Y + y, x - run, 1); run = null; }
    }
  }
  g.globalAlpha = 1;
}
function shadow(g, x, w, a = 0.45) { g.fillStyle = `rgba(0,0,6,${a})`; g.fillRect(Math.round(x - w / 2), GROUND - 1, Math.round(w), 2); g.fillRect(Math.round(x - w / 2 + 2), GROUND - 2, Math.round(w - 4), 1); g.fillRect(Math.round(x - w / 2 + 2), GROUND + 1, Math.round(w - 4), 1); }

// ---- the backdrop: moon sky, mountains, the town and castle, the graveyard hill, fog, the ground
function tileX(g, img, x0, y, from = -M, to = VW + M) { const w = img.width; let x = ((x0 - from) % w + w) % w + from - w; for (; x < to; x += w) g.drawImage(img, Math.round(x), Math.round(y)); }
const MOON = { x: 157, y: 37 };
function drawBackdrop(g, a) {
  g.drawImage(ART.sky, -34, -27);
  // the moon's halo
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(MOON.x, MOON.y, 4, MOON.x, MOON.y, 70);
  rg.addColorStop(0, 'rgba(150,180,240,0.34)'); rg.addColorStop(0.35, 'rgba(70,95,160,0.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(MOON.x - 70, MOON.y - 70, 140, 140);
  g.globalCompositeOperation = 'source-over';
  tileX(g, ART.mountains, -20, 60);
  tileX(g, ART.silhouette, 60, 34);
  tileX(g, ART.graves, -40, GROUND - 58);
  tileX(g, ART.ground, -8, GROUND - 5);
  g.fillStyle = '#020304'; g.fillRect(-M, GROUND + 34, VW + 2 * M, 30);
}
function drawFogFront(g, a) {
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.32; tileX(g, ART.fog, -a * 9, 92);
  g.globalAlpha = 0.22; tileX(g, ART.fog, 70 - a * 15, 112);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
function drawMotes(g, a) {
  for (let i = 0; i < 34; i++) {
    const sp = 3 + rnd(i) * 7, x = ((rnd(i + 50) * 360 + a * sp) % 360) - 20, y = 30 + rnd(i + 90) * 125 - ((a * (1.5 + rnd(i + 7) * 2)) % 140) * 0.3 + Math.sin(a * 0.8 + i) * 3;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(a * (0.7 + rnd(i + 3)) + i * 1.7));
    g.globalAlpha = tw; px(g, x, y, i % 5 === 0 ? '#ffc58a' : '#cfe0ff');
  }
  g.globalAlpha = 1;
}

// ---- the swordsman
const SH = -Math.PI + 0.3;                           // the blade's angle resting on his shoulder (lying back over it, tip up a little)
// The choreography. He stands with his back to the soldier, his sword planted in the earth before him, his hand on
// the hilt. As he speaks he draws it out of the ground and swings it back onto his shoulder. Just before the cut he
// spins round to face the soldier; after the kill he lays the blade on his shoulder again and turns his back.
// fist positions are relative to his sprite's top-left; flip = facing away (left).
const PLANT = [25, 21], DRAWN = [26, 7], REST = [24, 11];
const T_PULL = 4.45, T_OUT = 4.95, T_ON = 5.8, T_TURN = 8.8, T_AWAY = 12.1;
const UP = Math.PI / 2, SH2 = SH + 2 * Math.PI;      // pointing down into the ground; and the shoulder angle, unwrapped
function heroPose(w, a) {
  const frame = Math.floor(a * 6) % 4;
  if (w < T_PULL) return { kind: 'shoulder', frame, fist: PLANT, ang: UP, flip: true };
  if (w < T_OUT) { const k = ease((w - T_PULL) / (T_OUT - T_PULL)); return { kind: 'shoulder', frame, fist: [PLANT[0], lerp(PLANT[1], DRAWN[1], k)], ang: UP, flip: true }; }
  if (w < T_ON) {
    const k = ease((w - T_OUT) / (T_ON - T_OUT));
    return { kind: 'shoulder', frame, fist: [lerp(DRAWN[0], REST[0], k), lerp(DRAWN[1], REST[1], k)], ang: lerp(UP, SH2, k), flip: true, swing: k };
  }
  if (w < 8.95) {
    const lift = w > 8.7 ? ease((w - 8.7) / 0.25) * 0.35 : 0;   // the blade rises off the shoulder
    return { kind: 'shoulder', frame, fist: REST, ang: SH + lift, flip: w < T_TURN, turn: w >= T_TURN };
  }
  if (w < 9.03) return { kind: 'attack', i: 0 };
  if (w < 9.10) return { kind: 'attack', i: 1 };
  if (w < 9.17) return { kind: 'attack', i: 2, smear: true };
  if (w < 10.95) return { kind: 'attack', i: 3 };
  if (w < 11.03) return { kind: 'attack', i: 4 };
  if (w < 11.10) return { kind: 'attack', i: 5 };
  if (w < 11.38) { const k = ease((w - 11.10) / 0.28); return { kind: 'shoulder', frame, fist: REST, ang: lerp(0.15, SH, k), trail: true, k }; }
  return { kind: 'shoulder', frame, fist: REST, ang: SH, flip: w >= T_AWAY, turn: w >= T_AWAY && w < T_AWAY + 0.12 };
}
function drawHero(g, w, a, t, sil) {
  const C = HERO, Q = C.qi, p = heroPose(w, a), flat = sil ? '#000' : null;
  if (!sil) shadow(g, HX + (p.kind === 'attack' && p.i >= 2 ? 4 : 1), p.kind === 'attack' && p.i >= 2 ? 30 : 20);
  if (p.kind === 'attack') {
    const X = HX - 30, Y = GROUND - 41, [ex, ey, noface] = ATK_EYE[p.i];
    g.drawImage(C.sheet, p.i * 81, 162, 81, 41, X, Y, 81, 41);
    for (const layer of ['back', 'body', 'head']) drawAcc(g, C, layer, X + ex, Y + ey, a, sil, !!noface);
    // his own blade (the sheet's is erased): mid-swing, then held out level after the cut
    if (p.i === 2 && !C.original) drawBlade(g, X + 56, Y + 13, 0.06, C.blade, 1, -1, flat, { noHilt: true, a });
    if (p.i === 3 && !C.original) drawBlade(g, X + 50, Y + 11, 0, C.blade, 1, -1, flat, { noHilt: true, a });
    if (p.smear && !sil) { // the arc of the cut, glowing
      g.globalCompositeOperation = Q.ink ? 'source-over' : 'lighter';
      crescent(g, HX + 4, GROUND - 22, 30, 9, -0.12, Q.smear || Q.mid, 0.45, 0.7);
      crescent(g, HX + 4, GROUND - 22, 29, 5, -0.12, Q.smearL || Q.light, 0.8, 0.7);
      g.globalCompositeOperation = 'source-over';
      crescent(g, HX + 4, GROUND - 22, 29, 2, -0.12, '#ffffff', 1, 0.7);
    }
    return;
  }
  const f = p.frame, bx = HX - 12, by = GROUND - 43, trail = Q.trail || Q.light;
  let shine = -1;
  for (const s of [6.1, 7.1, 8.48]) if (t >= s && t < s + 0.4) shine = (t - s) / 0.4;
  g.save();
  if (p.flip) { g.translate(2 * (bx + 15), 0); g.scale(-1, 1); }   // mirrored about his middle: his back to the soldier
  // the body, arm, blade (its point, while planted, in the earth) and fist; then the head and what he wears on it over the blade
  const r = drawFigure(g, C, f, bx, by, p.fist, p.ang, { sil, a, shine, ground: GROUND, wholeFace: true, preBlade: (fx, fy) => {
    if (p.trail && !sil) for (let j = 4; j >= 1; j--) drawBlade(g, fx, fy, lerp(0.15, SH, ease(p.k - j * 0.07)), C.blade, 0.18 * (5 - j) / 4, -1, trail);
    if (p.swing > 0.05 && p.swing < 0.95 && !sil) for (let j = 3; j >= 1; j--) drawBlade(g, fx, fy, p.ang - j * 0.22, C.blade, 0.12 * (4 - j), -1, trail);
  } });
  const { fx, fy, ex, ey } = r;
  if (p.ang === UP && !sil) { px(g, fx + 0, GROUND, '#2a2a36'); px(g, fx - 2, GROUND, '#2a2a36'); px(g, fx + 2, GROUND, '#2a2a36'); }  // churned earth round the blade
  if (!sil && w >= 8.48 && w < 8.9) { // his eye flashes before the cut
    const k = Math.sin(clamp((w - 8.48) / 0.42) * Math.PI);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = k;
    g.fillStyle = Q.flash; g.fillRect(ex - 1, ey, 3, 1); g.fillRect(ex, ey - 1, 1, 3);
    if (Q.flash2) g.fillStyle = Q.flash2; else g.globalAlpha = k * 0.5;
    g.fillRect(ex - 3, ey, 7, 1);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  if (!sil && shine >= 0 && t >= 8.48) { // a star on the blade tip
    const L = C.blade.len + (C.blade.shaft || 0), k = Math.sin(shine * Math.PI), tx = fx + Math.cos(p.ang) * L, ty = fy + Math.sin(p.ang) * L, rr = Math.round(1 + k * 4);
    g.globalAlpha = k; g.fillStyle = '#ffffff';
    g.fillRect(Math.round(tx) - rr, Math.round(ty), 2 * rr + 1, 1); g.fillRect(Math.round(tx), Math.round(ty) - rr, 1, 2 * rr + 1);
    g.globalAlpha = 1;
  }
  g.restore();
  if (p.turn && !sil) { // the spin: a few speed streaks of his cloak
    g.globalAlpha = 0.5; g.fillStyle = C.pc('#ed053e');
    for (let i = 0; i < 4; i++) g.fillRect(bx - 4 + i * 2, by + 16 + i * 5, 10 + i * 3, 1);
    g.globalAlpha = 1;
  }
}

// ---- the sword-qi (it flies at the opponent's neck; Q_HIT is set when he is picked)
const Q_START = [HX + 30, GROUND - 25];
let Q_HIT = [SX - 7, GROUND - 42], QV = [0, 0], QANG = 0;
function aimQi(neckY) {
  Q_HIT = [SX - 7, neckY];
  QV = [(Q_HIT[0] - Q_START[0]) / (HIT - QI0), (Q_HIT[1] - Q_START[1]) / (HIT - QI0)];
  QANG = Math.atan2(QV[1], QV[0]);
}
const qiPos = (w) => [Q_START[0] + QV[0] * (w - QI0), Q_START[1] + QV[1] * (w - QI0)];
const qiR = (w) => 9 + 9 * ease((w - QI0) / 0.08);
function drawQi(g, w, sil) {
  if (w < QI0) return;
  const fade = w > HIT ? 1 - clamp((w - HIT - 0.1) / 0.25) : 1;
  if (fade <= 0) return;
  const [x, y] = qiPos(w), R = qiR(w), Q = HERO.qi;
  if (sil) { crescent(g, x, y, R, 7, QANG, '#000', 1); return; }
  g.globalCompositeOperation = Q.ink ? 'source-over' : 'lighter';   // ink qi darkens instead of glowing
  for (let k = 12; k >= 1; k--) { // afterimages
    const wk = w - k * 0.009; if (wk < QI0) continue;
    const [ax, ay] = qiPos(wk); crescent(g, ax, ay, qiR(wk) - k * 0.4, 5, QANG, k > 6 ? Q.dark : Q.mid, 0.42 * (1 - k / 13) * fade);
  }
  crescent(g, x, y, R + 2, 11, QANG, Q.outer, 0.45 * fade);
  crescent(g, x, y, R + 1, 7, QANG, Q.light, 0.8 * fade);
  g.globalCompositeOperation = 'source-over';
  crescent(g, x, y, R, 3, QANG, '#ffffff', fade);
  // sparks shed along the way
  for (let i = 0; i < 70; i++) {
    const ts = QI0 + i * 0.005, life = 0.25 + rnd(i) * 0.35, age = w - ts;
    if (age < 0 || age > life || ts > HIT + 0.12) continue;
    const [sx, sy] = qiPos(ts), off = (rnd(i + 1) - 0.5) * 2 * qiR(ts) * 0.9;
    const x0 = sx + Math.cos(QANG + Math.PI / 2) * off, y0 = sy + Math.sin(QANG + Math.PI / 2) * off;
    const vx = -15 - rnd(i + 2) * 45, vy = (rnd(i + 3) - 0.5) * 40 + 10;
    g.globalAlpha = 1 - age / life; px(g, x0 + vx * age, y0 + vy * age + 30 * age * age, i % 3 ? Q.spark : '#ffffff');
  }
  g.globalAlpha = 1;
}

// ---- the opponent
const sStagger = (w) => { // small steps back once his head is gone
  const k = [[SEP, 0], [SEP + 0.12, 1], [SEP + 0.3, 2], [SEP + 0.45, 3], [SEP + 0.55, 2], [FALL, 3]];
  for (let i = k.length - 1; i >= 0; i--) if (w >= k[i][0]) return k[i][1];
  return 0;
};
// the frames of his collapse (the skeleton's own death animation, skull taken out): -1 = still standing as he was
const DEATH = { w: 56, h: 46, ax: 26, ay: 44 };
const deathFrame = (w) => (w < SEP + 0.22 ? -1 : w < FALL ? 0 : Math.min(3, 1 + Math.floor((w - FALL) / 0.13)));
function soldierX(w) { if (w >= 3.0) return SX; const p = w / 3.0; return Math.round(SX + 130 * (1 - p) * (1 - 0.3 * p)); }
function drawSkel(g, row, frame, x, y = GROUND) {
  g.save(); g.translate(Math.round(x), y); g.scale(-1, 1);
  g.drawImage(IMG.skel, frame * SKEL.w, row, SKEL.w, SKEL.h, -SKEL.ax, -SKEL.h, SKEL.w, SKEL.h);
  g.restore();
}
function drawSoldier(g, w, a, sil) {
  if (!VIL.skel) return drawVillain(g, w, a, sil);
  const x = soldierX(w);
  if (w < 3.0) { if (!sil) shadow(g, x - 4, 22); drawSkel(g, SKEL.walkY, Math.floor(a * 8) % 4, x); return; }
  if (w < HIT) { if (!sil) shadow(g, x - 4, 22); drawSkel(g, SKEL.idleY, Math.floor(w * 8) % 4, x); return; }
  if (w < SEP) { if (!sil) shadow(g, x - 4, 22); drawSkel(g, SKEL.idleY, SOLDIER_FRAME, x); drawCutLine(g, w, x, sil); return; }
  // headless: staggers, then crumples
  const bx = x + sStagger(w), f = deathFrame(w);
  if (!sil) shadow(g, bx - 4 - (f >= 2 ? 6 : 0), f >= 2 ? 34 : 22);
  g.save(); g.translate(Math.round(bx), GROUND); g.scale(-1, 1);
  if (f < 0) g.drawImage(ART.body, -SKEL.ax, -SKEL.h);
  else g.drawImage(IMG.death, f * DEATH.w, 0, DEATH.w, DEATH.h, -DEATH.ax, -DEATH.ay, DEATH.w, DEATH.h);
  g.restore();
}
// The villains are the hero sheet in their own colours, facing left (mirrored about their feet). They run in on the
// sheet's run row with the weapon slung on the back, then wait in the shoulder frames with it in hand. When the head
// comes off, the frame he stood in is split in two (js/cast.js: the head rows): the body staggers, its knees buckle,
// it pitches forward and drops, the weapon falls from his hand; the head and what he wore on it fly.
const VF = Math.floor(HIT * 6) % 4;                    // the idle frame he is in when struck
const VB = { w: 100, h: 84, ox: 35, oy: 32 };          // the offscreen body: frame top-left at (ox, oy)
const VBX = SX - 12, VBY = GROUND - 43;                // his shoulder frame's top-left (before mirroring about SX)
const T_ARRIVE = 3.0;
function mirrorAt(g, x) { g.translate(2 * x, 0); g.scale(-1, 1); }
function drawVillain(g, w, a, sil) {
  const C = VIL, P = POSES[C.pose];
  if (w < T_ARRIVE) { // running in, the weapon on his back
    const x = soldierX(w), f = Math.floor(a * 12) % RUN.n, bx = Math.round(x - RUN.ax), by = GROUND - RUN.ay[f], [ex, ey] = RUN_EYE[f];
    if (!sil) shadow(g, x + 1, 22);
    g.save(); mirrorAt(g, x);
    drawBlade(g, bx + ex - 3, by + ey + 5, Math.PI - 1.0, C.blade, 1, -1, sil ? '#000' : null, { a });
    g.drawImage(C.sheet, f * RUN.w, RUN.y, RUN.w, RUN.h, bx, by, RUN.w, RUN.h);
    for (const layer of ['back', 'body', 'head']) drawAcc(g, C, layer, bx + ex, by + ey, a, sil);
    g.restore();
    return;
  }
  if (w < SEP) { // waiting, weapon in hand; frozen in frame VF from the strike on
    if (!sil) shadow(g, SX + 1, 20);
    g.save(); mirrorAt(g, SX);
    drawFigure(g, C, w < HIT ? Math.floor(w * 6) % 4 : VF, VBX, VBY, P.fist, P.ang, { sil, a, ground: GROUND });
    g.restore();
    if (w >= HIT) drawCutLine(g, w, SX, sil);
    return;
  }
  // headless: the body (rendered once into VBODY) staggers back, sinks at the knees and pitches forward onto the
  // grass; the weapon slips from his hand and drops flat
  const xs = SX + sStagger(w), sink = Math.round(3 * ease((w - SEP - 0.22) / (FALL - SEP - 0.22)));
  const tk = w < FALL ? 0 : clamp((w - FALL) / FALL_D), tip = -(Math.PI / 2 - 0.06) * tk * tk;
  const land = w >= FALL + FALL_D, pivot = xs - 12, T_DROP = FALL - 0.05, holding = w < T_DROP;
  if (!sil) shadow(g, land ? xs - 32 : xs + 1 - tk * 16, land ? 46 : 20 + tk * 16);
  g.save();
  g.beginPath(); g.rect(-1000, -1000, 4000, 1000 + GROUND + 1); g.clip();
  const flat = sil ? '#000' : null, [wx, wy] = VFIST;
  if (!holding) { // the dropped weapon, falling flat
    // it turns the short way to lie flat: pointing forward (0, its broad side then hangs below the edge) or back (pi)
    const k = clamp((w - T_DROP) / 0.3), e = k * k, a0 = P.ang, wrap = (v) => ((v % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    const d0 = wrap(-a0), dP = wrap(Math.PI - a0), back = Math.abs(dP) < Math.abs(d0), a1 = a0 + (back ? dP : d0);
    const y1 = back ? GROUND - 2 : GROUND - 1 - C.blade.w - Math.ceil(C.blade.curve || 0);
    g.save(); mirrorAt(g, xs);
    drawBlade(g, wx - 3 * e, lerp(wy + sink, y1, e), lerp(a0, a1, e), C.blade, 1, -1, flat, { a, glowK: 1 - 0.6 * e });
    g.restore();
  }
  g.save(); g.imageSmoothingEnabled = false;          // rotated, it stays whole pixels
  const flatten = 1 - 0.4 * tk * tk;                  // lying, the cloaked body settles flatter than it stood wide
  g.translate(pivot, GROUND); g.scale(1, flatten); g.rotate(tip); g.translate(-pivot, -GROUND);
  if (land) g.translate(0, Math.round(-2 * Math.max(0, Math.sin((w - FALL - FALL_D) * 30)) * Math.exp(-(w - FALL - FALL_D) * 12)));
  mirrorAt(g, xs);
  const X = VBX - VB.ox, Y = VBY - VB.oy, cut = VB.oy + 30;   // the legs below row 30 of the frame keep their place
  g.drawImage(VBODY, 0, cut, VB.w, VB.h - cut, X, Y + cut, VB.w, VB.h - cut);
  g.drawImage(VBODY, 0, 0, VB.w, cut, X, Y + sink, VB.w, cut);
  g.restore();
  if (holding) { // still in his hand: the blade over the body, the fist over the hilt
    g.save(); mirrorAt(g, xs);
    drawBlade(g, wx, wy + sink, P.ang, C.blade, 1, -1, flat, { a });
    drawFist(g, C, wx, wy + sink, sil);
    g.restore();
  }
  g.restore();
}
let VBODY = null, VHEAD = null, VFIST = [0, 0];
function prepareVillain() { // the struck frame split into body and head, the qi aimed at his neck, the head's flight
  if (VIL.skel) { aimQi(GROUND - 42); simHead(SX - 6.5, GROUND - 46, GROUND - 4); return; }
  const P = POSES[VIL.pose], a = HIT;
  VBODY = document.createElement('canvas'); VBODY.width = VB.w; VBODY.height = VB.h;
  const b = VBODY.getContext('2d');
  const fr = drawFigure(b, VIL, VF, VB.ox, VB.oy, P.fist, P.ang, { part: 'body', a, blade: false });
  VFIST = [fr.fx - VB.ox + VBX, fr.fy - VB.oy + VBY];      // his fist, in the (unmirrored) frame coordinates
  const hc = document.createElement('canvas'); hc.width = 48; hc.height = 48;
  const h = hc.getContext('2d'), ox = 14, oy = 18;      // the frame's top-left inside the head canvas
  drawFigure(h, VIL, VF, ox, oy, P.fist, P.ang, { part: 'head', a });
  // crop to what is there, and remember where its middle was in the world
  const d = h.getImageData(0, 0, 48, 48).data; let x0 = 48, y0 = 48, x1 = -1, y1 = -1;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, hh = y1 - y0 + 1;
  VHEAD = document.createElement('canvas'); VHEAD.width = w; VHEAD.height = hh;
  VHEAD.getContext('2d').drawImage(hc, x0, y0, w, hh, 0, 0, w, hh);
  const cx = x0 + w / 2 - ox, cy = y0 + hh / 2 - oy;          // its middle, relative to the frame's top-left
  const [, hy] = HEADO[VF], neck = VBY + 13 + hy;
  aimQi(neck - 1);
  simHead(2 * SX - (VBX + cx), VBY + cy, GROUND - 5);
}
function drawCutLine(g, w, x, sil) {
  // the thin line of the cut across his neck: bright in the strike, then again just before the head slides
  let k = 0;
  if (w === HIT) k = 1;
  else if (w >= SEP - 0.3) k = clamp((w - (SEP - 0.3)) / 0.25);
  if (k <= 0) return;
  const y = Q_HIT[1] + 1, len = Math.round(13 * k);
  g.fillStyle = sil ? '#000' : '#ffffff';
  for (let i = 0; i < len; i++) g.fillRect(x - 14 + i, y + Math.round(i * -0.2) + 1, 1, 1);
  if (!sil && w !== HIT) { g.fillStyle = '#ff5060'; for (let i = 0; i < len; i += 2) g.fillRect(x - 14 + i, y + Math.round(i * -0.2) + 2, 1, 1); }
}
// the head's flight, worked out when he is picked: thrown up and back, tumbling, two bounces, a roll
let HEADPATH = [], BOUNCES = [];
function simHead(x, y, rest) {
  HEADPATH = []; BOUNCES = [];
  let vx = 52, vy = -150, r = 0, vr = 13; const dt = 1 / 240;
  for (let i = 0; i < 240 * 9; i++) {
    HEADPATH.push([x, y, r]);
    vy += 520 * dt; x += vx * dt; y += vy * dt; r += vr * dt;
    if (y > rest) { y = rest; if (vy > 45) { BOUNCES.push([i * dt, Math.min(1, vy / 300)]); vy = -vy * 0.36; vx *= 0.55; vr *= 0.45; } else { vy = 0; vx *= Math.pow(0.02, dt); vr = vx / 4.5; } }
  }
}
function drawHead(g, w, sil) {
  if (w < SEP) return;
  const [x, y, r] = HEADPATH[Math.min(HEADPATH.length - 1, Math.floor((w - SEP) * 240))];
  if (!sil) shadow(g, x, 7, 0.35);
  g.save(); g.translate(Math.round(x * 1) + 0.5, Math.round(y)); g.rotate(Math.round(r / (Math.PI / 8)) * (Math.PI / 8)); g.scale(-1, 1);
  if (!VIL.skel) g.imageSmoothingEnabled = false;
  if (VIL.skel) g.drawImage(ART.head, -5.5, -5);
  else g.drawImage(VHEAD, -Math.round(VHEAD.width / 2), -Math.round(VHEAD.height / 2));
  g.restore();
}
function drawSpray(g, w) { // a short dark-red pixel spray and a few drops on the grass
  if (w < SEP) return;
  for (let i = 0; i < 18; i++) {
    const ts = SEP + i * 0.022, age = w - ts; if (age < 0) continue;
    const x0 = SX - (VIL.skel ? 7 : 4) + sStagger(ts) + (rnd(i) - 0.5) * 3, y0 = Q_HIT[1] + 1;
    const vx = 8 + rnd(i + 5) * 46, vy = -45 - rnd(i + 9) * 70, g2 = 420;
    let x = x0 + vx * age, y = y0 + vy * age + 0.5 * g2 * age * age, landed = false;
    if (y >= GROUND - 1 + (i % 3)) { // where it landed
      const tl = (-vy + Math.sqrt(vy * vy + 2 * g2 * (GROUND - 1 + (i % 3) - y0))) / g2; x = x0 + vx * tl; y = GROUND - 1 + (i % 3); landed = true;
      if (age > tl + 4) continue;
    }
    g.globalAlpha = landed ? 0.8 : 1; px(g, x, y, i % 3 === 0 ? '#9a1622' : landed ? '#3e0810' : '#6a0c18');
  }
  g.globalAlpha = 1;
}
function drawDust(g, w) { // the puff when the body hits the ground
  const t0 = FALL + FALL_D; if (w < t0 || w > t0 + 1.2) return; // around the heap
  const age = w - t0, cx = VIL.skel ? SX - 8 : SX - 34, spread = VIL.skel ? 36 : 48;
  for (let i = 0; i < 22; i++) {
    const dir = i % 2 ? 1 : -1, sp = 10 + rnd(i + 40) * 30, x = cx + (rnd(i + 41) - 0.5) * spread + dir * sp * age * (1 - age * 0.4), y = GROUND - 1 - rnd(i + 42) * 4 - age * (6 + rnd(i + 43) * 8);
    g.globalAlpha = 0.55 * (1 - age / 1.2); px(g, x, y, '#7d8fa8');
  }
  g.globalAlpha = 1;
}
function drawSpeedLines(g, t, color) {
  const k = 1 - clamp((t - HIT) / (FZ + 0.12)); if (k <= 0) return;
  const [cx, cy] = Q_HIT;
  g.globalAlpha = 0.6 * k;
  for (let i = 0; i < 26; i++) {
    const an = rnd(i + 200) * Math.PI * 2, r0 = 26 + rnd(i + 201) * 30 + (1 - k) * 20;
    pline(g, cx + Math.cos(an) * r0, cy + Math.sin(an) * r0, cx + Math.cos(an) * 260, cy + Math.sin(an) * 260, color);
  }
  g.globalAlpha = 1;
}

// ---- one frame of the world
function drawActors(g, w, a, t, sil) {
  drawSoldier(g, w, a, sil);
  drawHead(g, w, sil);
  if (startEl.hidden) drawHero(g, w, a, t, sil);   // on the title screen the picker shows him instead (he'd stand behind the buttons)
  drawQi(g, w, sil);
}
function renderWorld(t, a) {
  const w = W(t);
  G.setTransform(1, 0, 0, 1, M, M);
  G.globalAlpha = 1; G.globalCompositeOperation = 'source-over';
  if (t >= HIT && t < HIT + 0.05) { // the impact frame: black silhouettes on white
    G.fillStyle = '#f4f6ff'; G.fillRect(-M, -M, worldC.width, worldC.height);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, layerC.width, layerC.height);
    L.setTransform(1, 0, 0, 1, M, M); drawActors(L, w, a, t, true);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = '#05050a'; L.fillRect(0, 0, layerC.width, layerC.height);
    L.globalCompositeOperation = 'source-over';
    G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(layerC, 0, 0); G.setTransform(1, 0, 0, 1, M, M);
    drawSpeedLines(G, t, '#05050a');
    return;
  }
  drawBackdrop(G, a);
  drawMotes(G, a * 0.6);
  drawSpray(G, w);
  drawActors(G, w, a, t, false);
  drawDust(G, w);
  drawFogFront(G, a);
  if (t >= HIT && t < HIT + FZ + 0.12) drawSpeedLines(G, t, '#ffffff');
  // the scene darkens while he speaks, and a little before the cut
  const dark = clamp((t - 3.4) / 0.6) * (1 - clamp((t - 8.1) / 0.3)) * 0.42 + clamp((t - 8.4) / 0.4) * (1 - clamp((t - 9.4) / 0.6)) * 0.18;
  if (dark > 0) { G.fillStyle = `rgba(2,3,12,${dark})`; G.fillRect(-M, -M, worldC.width, worldC.height); }
  G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(vignette, 0, 0); G.setTransform(1, 0, 0, 1, M, M);
  const fadeIn = 1 - clamp(t / 1.4);
  if (fadeIn > 0 && started) { G.fillStyle = `rgba(0,0,0,${fadeIn})`; G.fillRect(-M, -M, worldC.width, worldC.height); }
}
function makeVignette() {
  const c = document.createElement('canvas'); c.width = worldC.width; c.height = worldC.height; const x = c.getContext('2d');
  const g = x.createRadialGradient(c.width / 2, c.height * 0.55, 40, c.width / 2, c.height * 0.55, c.width * 0.62);
  g.addColorStop(0, 'rgba(0,0,8,0)'); g.addColorStop(1, 'rgba(0,0,8,0.7)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return c;
}

// ---- the camera: wide, a close shot on him while he speaks, wide again for the cut
let camOverride = null;                              // __sq.cam(z, x, y): a close look for screenshots
function camera(t) {
  if (camOverride) return camOverride;
  if (started && t >= 3.7 && t < 8.35) { const p = (t - 3.7) / 4.65; return { z: 2, fx: 103 + 12 * p, fy: 117 }; }
  return { z: 1, fx: VW / 2, fy: VH / 2 };
}
function shake(t, s) {
  let amp = 0;
  if (t >= HIT && t < HIT + 0.75) amp = 5 * Math.pow(1 - (t - HIT) / 0.75, 2);
  const land = RT(FALL + FALL_D); if (t >= land && t < land + 0.3) amp = Math.max(amp, 2 * (1 - (t - land) / 0.3));
  if (t >= T_SEAL && t < T_SEAL + 0.15) amp = Math.max(amp, 0.6);
  if (!amp) return [0, 0];
  const f = Math.floor(t * 60);
  return [Math.round((rnd(f) - 0.5) * 2 * amp) * s, Math.round((rnd(f + 999) - 0.5) * 2 * amp) * s];
}

// ---- the words, drawn at screen resolution
function glyph(ch, x, y, size, p, glow = 1, fade = 1) {
  if (p <= 0) return;
  const e = ease(p), sc = 1 + 0.7 * (1 - e);
  V.save(); V.translate(x, y); V.scale(sc, sc);
  V.font = `700 ${size}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
  if (p < 1) { V.globalAlpha = (1 - p) * 0.6 * fade; V.fillStyle = '#ff3a3a'; V.fillText(ch, 0, 0); }
  V.globalAlpha = clamp(p * 1.6) * fade;
  V.shadowColor = `rgba(190,20,30,${0.9 * glow})`; V.shadowBlur = size * 0.28;
  V.lineWidth = Math.max(1, size * 0.06); V.strokeStyle = 'rgba(20,0,0,0.8)'; V.strokeText(ch, 0, 0);
  V.fillStyle = '#f6eedc'; V.fillText(ch, 0, 0);
  V.restore();
}
function drawRecital(r, t) {
  if (t < T_TEXT1 - 0.1 || t > 8.35) return;
  const fade = 1 - clamp((t - 8.0) / 0.32), cs = Math.round(r.h * 0.092), step = cs * 1.1, y0 = r.y + r.h * 0.2;
  V.save(); V.globalAlpha = fade;
  [[LINE1, 0.80, T_TEXT1], [LINE2, 0.68, T_TEXT2]].forEach(([line, fx, t0]) => {
    const x = r.x + r.w * fx;
    const shown = clamp((t - t0) / (0.32 * line.length + 0.2));
    if (shown > 0) { // an ink wash behind the column, running down as it is written
      const h = (step * line.length + cs * 0.6) * ease(shown), g = V.createLinearGradient(x - cs, 0, x + cs, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(5,0,2,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      V.fillStyle = g; V.fillRect(x - cs, y0 - cs * 0.6, cs * 2, h);
    }
    for (let i = 0; i < line.length; i++) { V.save(); glyph(line[i], x, y0 + i * step, cs, clamp((t - t0 - i * 0.32) / 0.3), 1, fade); V.restore(); }
  });
  // the seal
  if (t >= T_SEAL) {
    const p = clamp((t - T_SEAL) / 0.14), sc = 1 + 1.4 * (1 - p), sz = cs * 0.95, x = r.x + r.w * 0.68 - r.w * 0.075, y = y0 + 4.2 * step;
    V.save(); V.translate(x, y); V.scale(sc, sc); V.globalAlpha = fade * p * 0.92; V.rotate(-0.05);
    V.fillStyle = '#b0141f'; V.fillRect(-sz / 2, -sz / 2, sz, sz);
    V.strokeStyle = '#f2d8c8'; V.lineWidth = Math.max(1, sz * 0.04); V.strokeRect(-sz / 2 + sz * 0.08, -sz / 2 + sz * 0.08, sz * 0.84, sz * 0.84);
    V.fillStyle = '#f6e6da'; V.font = `700 ${sz * 0.36}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
    V.fillText('劍', 0, -sz * 0.19); V.fillText('氣', 0, sz * 0.2);
    V.restore();
  }
  V.restore();
}
function drawEnding(r, t) {
  if (t < T_END) return;
  const text = LINE1 + '　' + LINE2, cs = Math.round(r.h * 0.07), step = cs * 1.08, x0 = r.x + r.w / 2 - (text.length - 1) * step / 2, y = r.y + r.h * 0.25;
  const shown = clamp((t - T_END) / (0.1 * text.length + 0.3));
  const g = V.createLinearGradient(r.x, 0, r.x + r.w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(4,0,2,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  V.save(); V.globalAlpha = ease(shown); V.fillStyle = g; V.fillRect(r.x, y - cs * 0.85, r.w, cs * 1.7); V.restore();
  for (let i = 0; i < text.length; i++) if (text[i] !== '　') glyph(text[i], x0 + i * step, y, cs, clamp((t - T_END - i * 0.1) / 0.3), 0.8);
  const k = clamp((t - T_END - 1.5) / 0.8);
  if (k > 0) {
    V.save(); V.globalAlpha = k * 0.85; V.fillStyle = '#c9d6ea'; V.textAlign = 'center'; V.textBaseline = 'middle';
    V.font = `italic ${Math.round(r.h * 0.028)}px Georgia, "Times New Roman", serif`;
    V.fillText('Old feuds will not be undone — a life is taken within a hundred paces.', r.x + r.w / 2, y + cs * 1.05);
    V.restore();
  }
  const k2 = clamp((t - T_END - 2.1) / 0.8); // and who met here
  if (k2 > 0) {
    V.save(); V.globalAlpha = k2 * 0.7; V.fillStyle = '#d8c8a4'; V.textAlign = 'center'; V.textBaseline = 'middle';
    V.font = `${Math.round(r.h * 0.03)}px ${KAI}`;
    V.fillText(`${HERO.title} ${HERO.name}　對　${VIL.title} ${VIL.name}`, r.x + r.w / 2, y + cs * 1.75);
    V.restore();
  }
}
// their names, small, under each of them as the scene opens
function drawNames(r, t, s) {
  if (!started || t > 3.5) return;
  V.save(); V.textAlign = 'center'; V.textBaseline = 'top'; V.font = `${Math.max(10, Math.round(r.h * 0.03))}px ${KAI}`; V.fillStyle = '#d8ccb0';
  const out = 1 - clamp((t - 3.0) / 0.5), y = r.y + (GROUND + 8) * s;
  V.globalAlpha = 0.75 * clamp((t - 0.9) / 0.6) * out; if (V.globalAlpha > 0) V.fillText(`${HERO.title}・${HERO.name}`, r.x + HX * s, y);
  V.globalAlpha = 0.75 * clamp((t - 2.3) / 0.6) * out; if (V.globalAlpha > 0) V.fillText(`${VIL.title}・${VIL.name}`, r.x + soldierX(t) * s, y);
  V.restore();
}

// ---- putting it on screen
let dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  view.width = Math.round(window.innerWidth * dpr); view.height = Math.round(window.innerHeight * dpr);
}
function present(t) {
  const cw = view.width, ch = view.height;
  V.setTransform(1, 0, 0, 1, 0, 0); V.globalAlpha = 1; V.imageSmoothingEnabled = false;
  V.fillStyle = '#000'; V.fillRect(0, 0, cw, ch);
  let s = Math.min(cw / VW, ch / VH); if (s >= 1) s = Math.floor(s);
  const r = { w: Math.round(VW * s), h: Math.round(VH * s) }; r.x = Math.round((cw - r.w) / 2); r.y = Math.round((ch - r.h) / 2);
  const cam = camera(t), k = s * cam.z;
  const sx = clamp(cam.fx - VW / cam.z / 2, 0, VW - VW / cam.z), sy = clamp(cam.fy - VH / cam.z / 2, 0, VH - VH / cam.z);
  const [shx, shy] = shake(t, s);
  V.save(); V.beginPath(); V.rect(r.x, r.y, r.w, r.h); V.clip();
  V.drawImage(worldC, Math.round(r.x - (sx + M) * k + shx), Math.round(r.y - (sy + M) * k + shy), worldC.width * k, worldC.height * k);
  // the white flash after the impact frame
  if (t >= HIT + 0.05 && t < HIT + 0.32) { V.globalAlpha = 0.85 * (1 - (t - HIT - 0.05) / 0.27); V.fillStyle = '#f4f8ff'; V.fillRect(r.x, r.y, r.w, r.h); V.globalAlpha = 1; }
  // letterbox
  const bar = Math.round(r.h * 0.12 * (started ? ease((t - 3.0) / 0.6) : 0));
  if (bar > 0) { V.fillStyle = '#000'; V.fillRect(r.x, r.y, r.w, bar); V.fillRect(r.x, r.y + r.h - bar, r.w, bar); }
  drawNames(r, t, s);
  drawRecital(r, t);
  drawEnding(r, t);
  V.restore();
}

// ---- the timeline (rebuilt when the opponent changes: his head's bounces knock on the grass)
let EVENTS = [];
function buildEvents() {
  EVENTS = [
    [0.0, () => AU.startWind()],
    [3.02, () => AU.drum(0.7)],
    [T_TEXT1, () => AU.say(LINE1)],
    [T_TEXT2, () => AU.say(LINE2)],
    [T_PULL, () => AU.shing()],                                  // the blade drawn out of the earth
    [T_OUT + 0.1, () => AU.whoosh(0.3, 300, 1800, 0.35)],         // swung back over his shoulder
    [T_ON - 0.05, () => AU.click()],
    [T_SEAL, () => { AU.drum(0.45); AU.click(); }],
    [T_TURN - 0.03, () => AU.whoosh(0.15, 600, 2600, 0.4)],       // he spins round
    [8.36, () => AU.drum(0.9)],
    [8.48, () => AU.shing()],
    [8.95, () => AU.whoosh(0.22, 400, 3200, 0.6)],
    [QI0 - 0.02, () => AU.qiFly()],
    [HIT, () => AU.slash()],
    [RT(SEP - 0.3), () => AU.ting()],
    [RT(SEP), () => AU.pop()],
    ...BOUNCES.map(([b, v]) => [RT(SEP + b), () => AU.knock(0.15 + 0.35 * v)]),
    [RT(11.1), () => AU.whoosh(0.25, 500, 2200, 0.25)],
    [RT(11.38), () => AU.click()],
    [RT(FALL + FALL_D), () => AU.thud()],
    [RT(T_AWAY), () => AU.whoosh(0.2, 400, 1600, 0.25)],          // and turns his back again
    [T_END, () => AU.drum(0.6)],
    [16.5, () => AU.stopWind()],
  ].sort((a, b) => a[0] - b[0]);
}
function musicLevel(t) {
  if (t < 2.5) return 0.55 * t / 2.5;
  if (t < 3.9) return 0.55;
  if (t < 8.3) return 0.38;
  if (t < HIT) return lerp(0.38, 0.12, clamp((t - 8.3) / 0.5));
  if (t < 11.5) return 0;
  if (t < 15) return 0.45 * clamp((t - 11.5) / 1.5);
  return 0.45 * (1 - clamp((t - 15) / 2.8));
}

let t = 0, amb = 0, ambBase = 0, playing = false, started = false, next = 0, frozen = false;
const startEl = document.getElementById('start'), endEl = document.getElementById('endbtns'), sndEl = document.getElementById('snd');
function begin() {
  AU.unlock(); AU.stopAll(); AU.musicStart();
  t = 0; next = 0; ambBase = amb; playing = true; started = true; frozen = false;
  startEl.hidden = true; endEl.hidden = true;
}
function toPicker() { // 換人: back to the title screen to choose again
  AU.stopAll(); AU.stopWind();
  t = 0; next = 0; playing = false; started = false; frozen = false;
  endEl.hidden = true; startEl.hidden = false;
}
document.getElementById('play').addEventListener('click', (e) => { e.stopPropagation(); begin(); });
document.getElementById('replay').addEventListener('click', (e) => { e.stopPropagation(); begin(); });
document.getElementById('swap').addEventListener('click', (e) => { e.stopPropagation(); toPicker(); });
sndEl.addEventListener('click', (e) => { e.stopPropagation(); AU.unlock(); AU.setMuted(!AU.isMuted()); sndEl.textContent = AU.isMuted() ? '🔇' : '🔊'; });
window.addEventListener('keydown', (e) => {
  const onPicker = !startEl.hidden;
  if (onPicker && /^Arrow/.test(e.key)) { e.preventDefault(); if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step('h', e.key === 'ArrowLeft' ? -1 : 1); else step('v', e.key === 'ArrowUp' ? -1 : 1); return; }
  if ((e.key === ' ' || e.key === 'Enter') && (onPicker || !endEl.hidden)) { e.preventDefault(); begin(); }
});
window.addEventListener('resize', resize);

// ---- choosing the pair: the default is a random pair each load, unless the viewer chose one (remembered)
const STORE = 'swordqi.pick';
let pickH = 0, pickV = 0;
const CAST = new Map();                 // built characters by id (palette-remapped sheets)
function cast(spec, full) {
  let C = CAST.get(spec.id);
  if (!C || (full && !C.sheet && !spec.skel)) { C = buildChar(spec, IMG, full ? ART.heroClean : null); CAST.set(spec.id, C); }
  return C;
}
function save(mode) { try { localStorage.setItem(STORE, JSON.stringify({ h: HEROES[pickH].id, v: VILLAINS[pickV].id, mode })); } catch (e) { /* storage blocked */ } }
function load() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { return null; } }
const ri = (n) => Math.floor(Math.random() * n);
function setPair(h, v) {
  pickH = (h + HEROES.length) % HEROES.length; pickV = (v + VILLAINS.length) % VILLAINS.length;
  HERO = cast(HEROES[pickH], true); VIL = cast(VILLAINS[pickV], true);
  prepareVillain(); buildEvents(); next = 0;
  renderPicker();
}
let HERO = null, VIL = null;
function step(side, d) { if (side === 'h') setPair(pickH + d, pickV); else setPair(pickH, pickV + d); save('fixed'); }
// the little portraits on the title screen: each one standing as he does in the scene
function portrait(cv, spec) {
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false;
  const C = cast(spec, false), bx = 15, by = 6;
  g.save();
  if (spec.skel) { g.translate(30, by + 46); g.scale(-1, 1); g.drawImage(IMG.skel, 0, SKEL.idleY, SKEL.w, SKEL.h, -SKEL.ax, -SKEL.h, SKEL.w, SKEL.h); }
  else if (spec.side === 'hero') drawFigure(g, C, 0, bx, by, [24, 11], SH, { a: 0 });
  else { const P = POSES[spec.pose]; g.translate(60, 0); g.scale(-1, 1); drawFigure(g, C, 0, bx + 3, by, P.fist, P.ang, { a: 0, ground: by + 43 }); }
  g.restore();
}
const cards = { h: document.querySelector('.card[data-side="h"]'), v: document.querySelector('.card[data-side="v"]') };
function renderPicker() {
  for (const side of ['h', 'v']) {
    const list = side === 'h' ? HEROES : VILLAINS, i = side === 'h' ? pickH : pickV, spec = list[i], el = cards[side];
    portrait(el.querySelector('canvas'), spec);
    el.querySelector('.ttl').textContent = spec.title;
    el.querySelector('.nm').textContent = spec.name;
    el.querySelector('.num').textContent = `${i + 1} / ${list.length}`;
    el.querySelector('canvas').title = spec.look;
  }
}
for (const side of ['h', 'v']) {
  const el = cards[side];
  el.querySelectorAll('.arr').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); step(side, Number(b.dataset.d)); }));
  el.querySelector('canvas').addEventListener('click', (e) => { e.stopPropagation(); step(side, 1); });
}
document.getElementById('rand').addEventListener('click', (e) => { e.stopPropagation(); setPair(ri(HEROES.length), ri(VILLAINS.length)); save('random'); });
function initialPair() {
  const q = new URLSearchParams(location.search), find = (list, k) => { if (k == null) return -1; const n = Number(k); if (Number.isInteger(n) && n >= 1 && n <= list.length) return n - 1; return list.findIndex((c) => c.id === k); };
  let h = find(HEROES, q.get('h')), v = find(VILLAINS, q.get('v'));
  const st = load();
  if (st && st.mode === 'fixed') { if (h < 0) h = HEROES.findIndex((c) => c.id === st.h); if (v < 0) v = VILLAINS.findIndex((c) => c.id === st.v); }
  if (h < 0) h = ri(HEROES.length);
  if (v < 0) v = ri(VILLAINS.length);
  return [h, v];
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!frozen) amb += dt;
  if (playing) {
    const nt = Math.min(T_STOP, t + dt);
    while (next < EVENTS.length && EVENTS[next][0] <= nt) { if (EVENTS[next][0] > t || (t === 0 && EVENTS[next][0] === 0)) EVENTS[next][1](); next++; }
    t = nt;
    AU.musicVolume(musicLevel(t));
    if (t >= T_REPLAY && endEl.hidden) endEl.hidden = false;
    if (t >= T_STOP) playing = false;
  }
  const a = started ? (frozen ? t : ambBase + W(t)) : amb;
  renderWorld(t, frozen ? W(t) : a);
  present(t);
  requestAnimationFrame(frame);
}

resize();
loadArt(SOLDIER_FRAME).then(() => {
  vignette = makeVignette();
  setPair(...initialPair());
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}).catch((e) => { console.error(e); });

// for screenshots and tests: jump to any moment of the scene
window.__sq = {
  seek(time) { started = true; playing = false; frozen = true; t = time; startEl.hidden = true; endEl.hidden = time < T_REPLAY; },
  play() { begin(); },
  pick(h, v) { setPair(h, v); return [HEROES[pickH].id, VILLAINS[pickV].id]; },   // by index (0-based)
  picker() { toPicker(); },
  cam(z, fx, fy) { camOverride = z ? { z, fx, fy } : null; },
  cast: { heroes: HEROES.map((c) => [c.id, c.title, c.name]), villains: VILLAINS.map((c) => [c.id, c.title, c.name]) },
  times: { HIT, FZ, SEP: RT(SEP), FALL: RT(FALL), END: T_END },
};
