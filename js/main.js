// 劍氣 Sword Qi — a short pixel-art scene with Moonshadow Castle II's art. Everything is drawn into a small 320x180 buffer
// (plus a margin for screen shake) and scaled up by whole pixels; the text is drawn on top at screen resolution.
// The scene is a pure function of the timeline time t (seeded randomness, a precomputed fall for the head), so it can be
// scrubbed (window.__sq.seek(t)) for screenshots. The swordsman and his opponent are picked from the cast (js/cast.js)
// on the title screen, with one of the twenty finishing moves (js/moves.js); window.__sq.pick(h, v, m) does the same
// from a script. Everything from the spin to the kill is the move's: its timing, its effects, its camera and sounds.
import { loadArt, IMG, ART, SKEL, SKHEAD } from './art.js?v=7';
import * as AU from './audio.js?v=7';
import { HEROES, VILLAINS, POSES, RUN, ATK_EYE, RUN_EYE, HEADO, buildChar, drawBlade, drawFist, drawAcc, drawFigure } from './cast.js?v=7';
import { MOVES } from './moves.js?v=7';
import { FAN_MOVES } from './fanmoves.js?v=7';
import { clamp, lerp, ease, rnd, px, pline, crescent } from './fx.js?v=7';
import { initStory } from './story.js?v=7';
// 劇情 story mode (js/story.js) drives this same scene through ST, a set of hooks; ST is null in the free duel, and every
// story branch below is guarded by it, so the free duel draws exactly as it always has.
let ST = null;
const mvOn = () => !ST || ST.phase === 'duel' || ST.phase === 'after';   // the move's effects belong to the duel and what follows it
const endsAs = (e) => !ST || !ST.ending || ST.ending === 'behead' ? e === 'behead' : ST.ending === e;

const VW = 320, VH = 180, M = 10;            // view size, margin round it for the shake
const GROUND = 150, HX = 92, HXD = HX, SX = 226;   // the feet line, the swordsman, where the soldier stops
// The move sets these (applyMove): HIT the killing strike (world time), FZ its hit-stop (real seconds), SEP the head
// comes off, FALL the body crumples, T_REST he is back at rest with the blade on his shoulder, T_AWAY he turns his back.
let HIT = 9.34, FZ = 0.42, SEP = 10.45, FALL = 11.1, T_REST = 11.38, T_AWAY = 12.1, HIT_R = 9.34;
const FALL_D = 0.27;                         // the body's fall to the ground
let WARP = [[HIT, FZ, 0]];                   // [world start, real duration, rate]: the hit-stop (rate 0) and any slow motion
const LINE1 = '恩怨難以改', LINE2 = '取命百步內';
const T_TEXT1 = 3.9, T_TEXT2 = 5.85, T_SEAL = 7.55, T_END = 12.9, T_REPLAY = 14.8, T_STOP = 18;
const SOLDIER_FRAME = Math.floor(9.34 * 8) % 4; // the idle frame he is frozen in once struck (his head is cut from it)
const KAI = '"DFKai-SB","BiauKai","Kaiti TC","STKaiti","KaiTi","TW-Kai","Noto Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU","MingLiU",serif';

// world time: stands still during the hit-stop, runs slow through a move's slow motion
function W(t) {
  let r = 0, w = 0;
  for (const [h, d, k] of WARP) { const r0 = r + (h - w); if (t < r0) return w + (t - r); if (t < r0 + d) return h + (t - r0) * k; r = r0 + d; w = h + d * k; }
  return w + (t - r);
}
function RT(x) { // and back to real time (the start of a freeze for its own moment)
  let r = 0, w = 0;
  for (const [h, d, k] of WARP) { if (x <= h) return r + (x - w); const r0 = r + (h - w); if (k > 0 && x < h + d * k) return r0 + (x - h) / k; r = r0 + d; w = h + d * k; }
  return r + (x - w);
}

// ---- canvases
const view = document.getElementById('view');
const V = view.getContext('2d');
const worldC = document.createElement('canvas'); worldC.width = VW + 2 * M; worldC.height = VH + 2 * M;
const G = worldC.getContext('2d');
const layerC = document.createElement('canvas'); layerC.width = worldC.width; layerC.height = worldC.height;
const L = layerC.getContext('2d');
let vignette = null;

// ---- pixel helpers (js/fx.js)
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
const T_PULL = 4.45, T_OUT = 4.95, T_ON = 5.8, T_TURN = 8.8;
const UP = Math.PI / 2, SH2 = SH + 2 * Math.PI;      // pointing down into the ground; and the shoulder angle, unwrapped
function heroPose(w, a) {
  const frame = Math.floor(a * 6) % 4;
  if (ST && w < 8.95) { const lift = w > 8.7 ? ease((w - 8.7) / 0.25) * 0.35 : 0; return { kind: 'shoulder', frame, fist: REST, ang: SH + lift, flip: false }; }   // story: already facing him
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
  if (MOVE.hero && w >= T_REST) return restPose(w, frame);   // another move: he is already at rest
  if (w < 9.03) return { kind: 'attack', i: 0 };
  if (w < 9.10) return { kind: 'attack', i: 1 };
  if (w < 9.17) return { kind: 'attack', i: 2, smear: true };
  if (w < 10.95) return { kind: 'attack', i: 3 };
  if (w < 11.03) return { kind: 'attack', i: 4 };
  if (w < 11.10) return { kind: 'attack', i: 5 };
  if (w < 11.38) { const k = ease((w - 11.10) / 0.28); return { kind: 'shoulder', frame, fist: REST, ang: lerp(0.15, SH, k), trail: true, k }; }
  return restPose(w, frame);
}
function restPose(w, frame) { // at rest again (a move can leave him on the far side, his back already to the opponent: MOVE.behind)
  const away = !MOVE.behind && w >= T_AWAY && !(ST && ST.away === false);
  return { kind: 'shoulder', frame, fist: REST, ang: SH, flip: away, turn: away && w < T_AWAY + 0.12 };
}
function drawHero(g, w, a, t, sil, S) {
  if (ST && ST.hero && ST.hero(S)) return;   // the story draws him itself outside the finishing move
  if (MOVE.hero && w >= (MOVE.from ?? 8.95) && w < T_REST) { MOVE.hero(S); return; }   // the move's own choreography
  const C = HERO, Q = C.qi, p = heroPose(w, a), flat = sil ? '#000' : null;
  const HX = w >= T_REST ? (MOVE.endX ?? HXD) : HXD;   // where he stands: the move may have carried him across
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

// ---- the swordsman as the moves draw him (js/moves.js gets these through the scene object S)
// fig: the shoulder figure, feet at x, raised by -y, with any fist position and blade angle; flip faces him left;
// rot turns him about his middle; alpha / tint draw him as a ghost (through a scratch canvas).
const figC = document.createElement('canvas'); figC.width = 220; figC.height = 160; const FG = figC.getContext('2d');
function stamp(g, x0, y0, draw, tint, alpha) {
  FG.setTransform(1, 0, 0, 1, 0, 0); FG.globalCompositeOperation = 'source-over'; FG.globalAlpha = 1; FG.clearRect(0, 0, figC.width, figC.height);
  FG.imageSmoothingEnabled = false; FG.setTransform(1, 0, 0, 1, -Math.round(x0), -Math.round(y0)); draw(FG); FG.setTransform(1, 0, 0, 1, 0, 0);
  if (tint) { FG.globalCompositeOperation = 'source-atop'; FG.globalAlpha = 1; FG.fillStyle = tint; FG.fillRect(0, 0, figC.width, figC.height); FG.globalCompositeOperation = 'source-over'; }
  g.globalAlpha = alpha; g.drawImage(figC, Math.round(x0), Math.round(y0)); g.globalAlpha = 1;
}
function heroFig(g, a, sil, o = {}) {
  const C = HERO, x = Math.round(o.x ?? HX), bx = x - 12, by = GROUND - 43 + Math.round(o.y || 0), f = o.f ?? Math.floor(a * 6) % 4;
  const fist = o.fist || REST, ang = o.ang ?? SH, trail = C.qi.trail || C.qi.light;
  let out = null;
  const body = (gg) => {
    gg.save(); gg.imageSmoothingEnabled = false;
    if (o.rot) { const cx = bx + 15, cy = by + 24; gg.translate(cx, cy); gg.rotate(Math.round(o.rot / (Math.PI / 8)) * (Math.PI / 8)); gg.translate(-cx, -cy); }
    if (o.flip) { gg.translate(2 * (bx + 15), 0); gg.scale(-1, 1); }
    out = drawFigure(gg, C, f, bx, by, fist, ang, { sil, a, shine: o.shine ?? -1, ground: o.clip === false ? undefined : GROUND, wholeFace: true, blade: o.blade, open: o.open,
      preBlade: (fx, fy) => { if (o.trail && !sil) o.trail.forEach(([an, al]) => drawBlade(gg, fx, fy, an, C.blade, al, -1, trail)); } });
    gg.restore();
  };
  if (o.tint || (o.alpha ?? 1) < 1) stamp(g, bx - 95, by - 60, body, o.tint, o.alpha ?? 1); else body(g);
  if (o.flip && out) { out.fx = 2 * (bx + 15) - out.fx; out.ex = 2 * (bx + 15) - out.ex; }
  return out;
}
// atk: frame i of the sheet's attack row (0 wind-up, 1 mid-spin, 2 the cut, 3 held out level, 4-5 recovering)
function heroAtk(g, a, sil, i, o = {}) {
  const C = HERO, x = Math.round(o.x ?? HX), X = x - 30, Y = GROUND - 41 + Math.round(o.y || 0), [ex, ey, noface] = ATK_EYE[i], flat = sil ? '#000' : null;
  const body = (gg) => {
    gg.save(); gg.imageSmoothingEnabled = false;
    if (o.flip) { gg.translate(2 * (x + 5), 0); gg.scale(-1, 1); }
    gg.drawImage(C.sheet, i * 81, 162, 81, 41, X, Y, 81, 41);
    for (const layer of ['back', 'body', 'head']) drawAcc(gg, C, layer, X + ex, Y + ey, a, sil, !!noface);
    if (i === 2 && !C.original) drawBlade(gg, X + 56, Y + 13, 0.06, C.blade, 1, -1, flat, { noHilt: true, a });
    if (i === 3 && !C.original) drawBlade(gg, X + 50, Y + 11, 0, C.blade, 1, -1, flat, { noHilt: true, a });
    gg.restore();
  };
  if (o.tint || (o.alpha ?? 1) < 1) stamp(g, X - 60, Y - 70, body, o.tint, o.alpha ?? 1); else body(g);
}
// settle: from the held cut back to rest (frames 4, 5, then the blade swung back onto his shoulder) over 0.43 s from t0
function heroSettle(g, w, a, sil, t0, o = {}) {
  if (w < t0 + 0.08) return heroAtk(g, a, sil, 4, o);
  if (w < t0 + 0.15) return heroAtk(g, a, sil, 5, o);
  const k = ease((w - t0 - 0.15) / 0.28), ang = lerp(0.15, SH, k);
  return heroFig(g, a, sil, { ...o, fist: REST, ang, trail: k < 1 ? [4, 3, 2, 1].map((j) => [lerp(0.15, SH, ease(k - j * 0.07)), 0.18 * (5 - j) / 4]) : null });
}
// the opponent's neck: where every move's killing strike lands (set when he is picked)
let NECK = [SX - 7, GROUND - 42];
function aimQi(neckY) { NECK = [SX - 7, neckY]; }
function scene(g, w, a, t, sil) {
  return { g, w, a, t, sil, H: HERO, Q: HERO.qi, B: HERO.blade, V: VIL, neck: NECK, HX, SX, GROUND, SH, REST_FIST: REST,
    HIT, FZ, SEP, FALL, REST: T_REST, HIT_R, RT, W,
    fig: (o) => heroFig(g, a, sil, o), atk: (i, o) => heroAtk(g, a, sil, i, o), settle: (t0, o) => heroSettle(g, w, a, sil, t0, o),
    shadow: (x, wd, al) => { if (!sil) shadow(g, x, wd, al); }, vfig: (o) => vilFig(g, a, sil, o), blade: (fx, fy, ang, al = 1, flat = null, o = {}) => drawBlade(g, fx, fy, ang, HERO.blade, al, -1, sil ? '#000' : flat, { a, ...o }) };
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
const VF = Math.floor(9.34 * 6) % 4;                   // the idle frame he is frozen in once struck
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
  if (ST && !endsAs('behead') && !endsAs('struck')) return drawEnd(g, w, a, sil);
  const BODY = endsAs('struck') ? VWHOLE : VBODY;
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
  g.drawImage(BODY, 0, cut, VB.w, VB.h - cut, X, Y + cut, VB.w, VB.h - cut);
  g.drawImage(BODY, 0, 0, VB.w, cut, X, Y + sink, VB.w, cut);
  g.restore();
  if (holding) { // still in his hand: the blade over the body, the fist over the hilt
    g.save(); mirrorAt(g, xs);
    drawBlade(g, wx, wy + sink, P.ang, C.blade, 1, -1, flat, { a });
    drawFist(g, C, wx, wy + sink, sil);
    g.restore();
  }
  g.restore();
}
let VBODY = null, VHEAD = null, VWHOLE = null, VFIST = [0, 0];
function prepareVillain() { // the struck frame split into body and head, the qi aimed at his neck, the head's flight
  if (VIL.skel) { aimQi(GROUND - 42); simHead(SX - 6.5, GROUND - 46, GROUND - 4); return; }
  const P = POSES[VIL.pose], a = 9.34;
  VBODY = document.createElement('canvas'); VBODY.width = VB.w; VBODY.height = VB.h;
  const b = VBODY.getContext('2d');
  const fr = drawFigure(b, VIL, VF, VB.ox, VB.oy, P.fist, P.ang, { part: 'body', a, blade: false });
  VFIST = [fr.fx - VB.ox + VBX, fr.fy - VB.oy + VBY];      // his fist, in the (unmirrored) frame coordinates
  VWHOLE = document.createElement('canvas'); VWHOLE.width = VB.w; VWHOLE.height = VB.h;   // and whole, head and all (the story's endings)
  drawFigure(VWHOLE.getContext('2d'), VIL, VF, VB.ox, VB.oy, P.fist, P.ang, { a, blade: false });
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
// the opponent as the story draws him (a guardian's own technique before the finishing move): his shoulder figure facing
// left with feet at x, raised by -y, any fist / blade angle; rot tips him about his feet; alpha / tint as a ghost
function vilFig(g, a, sil, o = {}) {
  const C = VIL, P = POSES[C.pose] || POSES.point, x = Math.round(o.x ?? SX), by = GROUND - 43 + Math.round(o.y || 0), f = o.f ?? Math.floor(a * 6) % 4;
  const body = (gg) => {
    gg.save(); gg.imageSmoothingEnabled = false; mirrorAt(gg, x);
    if (o.rot) { gg.translate(x, by + 43); gg.rotate(Math.round(o.rot / (Math.PI / 8)) * (Math.PI / 8)); gg.translate(-x, -(by + 43)); }
    drawFigure(gg, C, f, x - 12, by, o.fist || P.fist, o.ang ?? P.ang, { sil, a, ground: o.clip === false ? undefined : GROUND, blade: o.blade });
    gg.restore();
  };
  if (o.tint || (o.alpha ?? 1) < 1) stamp(g, x - 110, by - 60, body, o.tint, o.alpha ?? 1); else body(g);
}
// The story's other endings (ST.ending): he kneels and lays his weapon down; he staggers back to the cliff's edge and
// falls into the clouds; he stands, and breaks his own blade. ('struck' is the scene's own fall with the head kept on.)
const placeAt = (g, xs) => { g.translate(Math.round(xs - SX), 0); mirrorAt(g, SX); };   // his frame, mirrored, moved to stand at xs
const half = (B, k) => ({ ...B, len: Math.max(4, Math.round(B.len * k)), tassel: null });
function dropBlade(g, w, t0, xs, sink, P, C, flat, a, fwd = true) { // the weapon slipping from his hand to lie flat on the grass
  const [wx, wy] = VFIST, k = clamp((w - t0) / 0.3), e = k * k, a0 = P.ang, wrap = (v) => ((v % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  const d0 = wrap(-a0), dP = wrap(Math.PI - a0), back = fwd ? Math.abs(dP) < Math.abs(d0) : true, a1 = a0 + (back ? dP : d0);
  const y1 = back ? GROUND - 2 : GROUND - 1 - C.blade.w - Math.ceil(C.blade.curve || 0);
  g.save(); placeAt(g, xs); drawBlade(g, wx + 4 * e, lerp(wy + sink, y1, e), lerp(a0, a1, e), C.blade, 1, -1, flat, { a, glowK: 1 - 0.6 * e }); g.restore();
}
function drawEnd(g, w, a, sil) {
  const C = VIL, P = POSES[C.pose], E = ST.ending, flat = sil ? '#000' : null, [wx, wy] = VFIST, X = VBX - VB.ox, Y = VBY - VB.oy, cut = VB.oy + 30;
  if (E === 'kneel') { // sinks to one knee; the weapon laid down before him
    const k = ease((w - SEP - 0.15) / 0.45), sink = Math.round(7 * k), xs = SX + Math.round(2 * ease((w - SEP) / 0.3)), T_LAY = SEP + 0.3;
    if (!sil) shadow(g, xs + 1, 22);
    if (w >= T_LAY) dropBlade(g, w, T_LAY, xs, sink, P, C, flat, a, false);
    g.save(); g.imageSmoothingEnabled = false; placeAt(g, xs);
    g.drawImage(VWHOLE, 0, cut, VB.w, VB.h - cut, X, Y + cut + sink, VB.w, VB.h - cut - sink);   // the legs folding under him
    g.drawImage(VWHOLE, 0, 0, VB.w, cut, X, Y + sink, VB.w, cut);
    if (w < T_LAY) { drawBlade(g, wx, wy + sink, P.ang, C.blade, 1, -1, flat, { a }); drawFist(g, C, wx, wy + sink, sil); }
    g.restore();
    return;
  }
  if (E === 'fall') { // three steps back to the edge; there he stands until ST.fallAt, then tips over backwards into the clouds
    const edge = ST.edge ?? 262, k = clamp((w - SEP) / 0.9), steps = (Math.floor(k * 3) + ease((k * 3) % 1)) / 3, xs0 = SX + (edge - 4 - SX) * Math.min(1, steps);
    const T0 = ST.fallAt ?? Infinity, tk = clamp((w - T0) / 0.4), tf = Math.max(0, w - T0 - 0.4);
    const rot = 1.25 * tk * tk + tf * 3.2, xs = xs0 + tf * 34, dy = 0.5 * 420 * tf * tf, bob = k < 1 ? -Math.round(Math.abs(Math.sin(k * 3 * Math.PI)) * 2) : 0;
    if (dy > 200) return;
    if (!sil && tk < 0.6) shadow(g, xs + 1, 20);
    g.save(); g.imageSmoothingEnabled = false;
    g.translate(xs + 4, GROUND + dy + bob); g.rotate(Math.round(rot / (Math.PI / 16)) * (Math.PI / 16)); g.translate(-(xs + 4), -GROUND);
    placeAt(g, xs);
    g.drawImage(VWHOLE, X, Y);
    drawBlade(g, wx, wy, P.ang, C.blade, 1, -1, flat, { a }); drawFist(g, C, wx, wy, sil);
    g.restore();
    return;
  }
  if (E === 'yield') { // he does not fight back: the blade lowered point-down, he stands; at ST.leaveAt he turns and walks into the mist
    const T0 = ST.leaveAt ?? Infinity, k = ease((w - SEP) / 0.8), ang = lerp(P.ang, Math.PI / 2 - 0.12, k), wk = Math.max(0, w - T0), xs = SX + Math.round(wk * 16);
    const al = 1 - clamp(wk / 3.2); if (al <= 0) return;
    if (!sil) shadow(g, xs + 1, 20, 0.45 * al);
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = al;
    const bob = wk > 0 ? -Math.round(Math.abs(Math.sin(wk * 5.5))) : 0;
    g.translate(0, bob); placeAt(g, xs);
    if (wk > 0) { g.translate(2 * SX, 0); g.scale(-1, 1); }   // turned away, toward the far edge
    g.drawImage(VWHOLE, X, Y);
    g.globalAlpha = al; drawBlade(g, wx, wy, ang, C.blade, al, -1, flat, { a }); drawFist(g, C, wx, wy, sil);
    g.restore(); g.globalAlpha = 1;
    return;
  }
  if (E === 'break') { // he stands; at ST.breakAt the blade in his hand snaps, the broken half spins down into the snow
    const xs = SX + Math.round(2 * ease((w - SEP) / 0.3)), TB = ST.breakAt ?? Infinity, keep = 0.42;
    if (!sil) shadow(g, xs + 1, 20);
    g.save(); g.imageSmoothingEnabled = false; placeAt(g, xs);
    g.drawImage(VWHOLE, X, Y);
    const ang = w < TB ? P.ang : P.ang + 0.25 * ease((w - TB) / 0.2);
    drawBlade(g, wx, wy, ang, w < TB ? C.blade : half(C.blade, keep), 1, -1, flat, { a });
    drawFist(g, C, wx, wy, sil);
    if (w >= TB) { // the broken-off half: thrown up a little, tumbling, then flat on the ground
      const L0 = C.blade.len * keep + (C.blade.shaft || 0), sx = wx + Math.cos(P.ang) * L0, sy = wy + Math.sin(P.ang) * L0, age = w - TB, tip = { ...C.blade, len: Math.round(C.blade.len * (1 - keep)), gw: 0, shaft: 0, hilt: 0 };
      const land = Math.max(0.05, (-(-60) + Math.sqrt(3600 + 2 * 480 * (GROUND - 2 - sy))) / 480), aa = Math.min(age, land);
      const px0 = sx + 26 * aa, py0 = Math.min(GROUND - 2, sy - 60 * aa + 240 * aa * aa), spin = age < land ? P.ang + aa * 14 : 0;
      drawBlade(g, px0 - 3, py0, spin, tip, 1, -1, flat, { a, noHilt: true });
    }
    g.restore();
  }
}
function drawCutLine(g, w, x, sil) {
  if (ST && (ST.soft || (!endsAs('behead') && w !== HIT))) return;
  // the thin line of the cut across his neck: bright in the strike, then again just before the head slides
  let k = 0;
  if (w === HIT) k = 1;
  else if (w >= SEP - 0.3) k = clamp((w - (SEP - 0.3)) / 0.25);
  if (k <= 0) return;
  const y = NECK[1] + 1, len = Math.round(13 * k);
  g.fillStyle = sil ? '#000' : '#ffffff';
  for (let i = 0; i < len; i++) g.fillRect(x - 14 + i, y + Math.round(i * -0.2) + 1, 1, 1);
  if (!sil && w !== HIT) { g.fillStyle = '#ff5060'; for (let i = 0; i < len; i += 2) g.fillRect(x - 14 + i, y + Math.round(i * -0.2) + 2, 1, 1); }
}
// the head's flight, worked out when he is picked: thrown up and back, tumbling, two bounces, a roll
let HEADPATH = [], BOUNCES = [];
function simHead(x, y, rest, dir = MOVE.headDir ?? 1) { // dir -1: thrown the other way (the swordsman stands beyond him)
  HEADPATH = []; BOUNCES = [];
  let vx = 52 * dir, vy = -150, r = 0, vr = 13 * dir; const dt = 1 / 240;
  for (let i = 0; i < 240 * 9; i++) {
    HEADPATH.push([x, y, r]);
    vy += 520 * dt; x += vx * dt; y += vy * dt; r += vr * dt;
    if (y > rest) { y = rest; if (vy > 45) { BOUNCES.push([i * dt, Math.min(1, vy / 300)]); vy = -vy * 0.36; vx *= 0.55; vr *= 0.45; } else { vy = 0; vx *= Math.pow(0.02, dt); vr = vx / 4.5; } }
  }
}
function drawHead(g, w, sil) {
  if (w < SEP || !endsAs('behead')) return;
  const [x, y, r] = HEADPATH[Math.min(HEADPATH.length - 1, Math.floor((w - SEP) * 240))];
  if (!sil) shadow(g, x, 7, 0.35);
  g.save(); g.translate(Math.round(x * 1) + 0.5, Math.round(y)); g.rotate(Math.round(r / (Math.PI / 8)) * (Math.PI / 8)); g.scale(-1, 1);
  if (!VIL.skel) g.imageSmoothingEnabled = false;
  if (VIL.skel) g.drawImage(ART.head, -5.5, -5);
  else g.drawImage(VHEAD, -Math.round(VHEAD.width / 2), -Math.round(VHEAD.height / 2));
  g.restore();
}
function drawSpray(g, w) { // a short dark-red pixel spray and a few drops on the grass
  if (w < SEP || !endsAs('behead')) return;
  for (let i = 0; i < 18; i++) {
    const ts = SEP + i * 0.022, age = w - ts; if (age < 0) continue;
    const x0 = SX - (VIL.skel ? 7 : 4) + sStagger(ts) + (rnd(i) - 0.5) * 3, y0 = NECK[1] + 1;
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
  const t0 = FALL + FALL_D; if (w < t0 || w > t0 + 1.2 || !(endsAs('behead') || endsAs('struck'))) return; // around the heap
  const age = w - t0, cx = VIL.skel ? SX - 8 : SX - 34, spread = VIL.skel ? 36 : 48;
  for (let i = 0; i < 22; i++) {
    const dir = i % 2 ? 1 : -1, sp = 10 + rnd(i + 40) * 30, x = cx + (rnd(i + 41) - 0.5) * spread + dir * sp * age * (1 - age * 0.4), y = GROUND - 1 - rnd(i + 42) * 4 - age * (6 + rnd(i + 43) * 8);
    g.globalAlpha = 0.55 * (1 - age / 1.2); px(g, x, y, '#7d8fa8');
  }
  g.globalAlpha = 1;
}
function drawSpeedLines(g, t, color) {
  if (MOVE.lines === false) return;
  const k = 1 - clamp((t - HIT_R) / (FZ + 0.12)); if (k <= 0) return;
  const [cx, cy] = NECK;
  g.globalAlpha = 0.6 * k;
  for (let i = 0; i < 26; i++) {
    const an = rnd(i + 200) * Math.PI * 2, r0 = 26 + rnd(i + 201) * 30 + (1 - k) * 20;
    pline(g, cx + Math.cos(an) * r0, cy + Math.sin(an) * r0, cx + Math.cos(an) * 260, cy + Math.sin(an) * 260, color);
  }
  g.globalAlpha = 1;
}

// ---- one frame of the world
function drawActors(g, w, a, t, sil) {
  const S = scene(g, w, a, t, sil), mv = mvOn(), tint = mv && !sil && MOVE.tint ? MOVE.tint(w) : null;
  if (mv && !sil && MOVE.back) MOVE.back(S);
  if (ST && ST.vil && ST.vil(S)) { if (startEl.hidden) drawHero(g, w, a, t, sil, S); if (mv && MOVE.front) MOVE.front(S); return; }
  if (tint) { // the move colours him (frozen in ice, burning...): drawn apart, tinted, laid back in
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1; L.clearRect(0, 0, layerC.width, layerC.height);
    L.setTransform(1, 0, 0, 1, M, M); drawSoldier(L, w, a, true); drawHead(L, w, true);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = tint[0]; L.fillRect(0, 0, layerC.width, layerC.height); L.globalCompositeOperation = 'source-over';
    drawSoldier(g, w, a, false); drawHead(g, w, false);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = tint[1]; g.drawImage(layerC, 0, 0); g.restore();
  } else { drawSoldier(g, w, a, sil); drawHead(g, w, sil); }
  if (startEl.hidden) drawHero(g, w, a, t, sil, S);   // on the title screen the picker shows him instead (he'd stand behind the buttons)
  if (mv && MOVE.front) MOVE.front(S);
}
function renderWorld(t, a) {
  const w = W(t);
  G.setTransform(1, 0, 0, 1, M, M);
  G.globalAlpha = 1; G.globalCompositeOperation = 'source-over';
  const imp = MOVE.impact === undefined ? ['#f4f6ff', '#05050a'] : MOVE.impact;
  if (imp && (!ST || (ST.phase === 'duel' && !ST.soft)) && t >= HIT_R && t < HIT_R + (MOVE.impactDur ?? 0.05)) { // the impact frame: black silhouettes on white (or the move's colours)
    G.fillStyle = imp[0]; G.fillRect(-M, -M, worldC.width, worldC.height);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, layerC.width, layerC.height);
    L.setTransform(1, 0, 0, 1, M, M); drawActors(L, w, a, t, true);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = imp[1]; L.fillRect(0, 0, layerC.width, layerC.height);
    L.globalCompositeOperation = 'source-over';
    G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(layerC, 0, 0); G.setTransform(1, 0, 0, 1, M, M);
    drawSpeedLines(G, t, imp[1]);
    return;
  }
  if (ST) ST.back(G, a, w, t); else { drawBackdrop(G, a); drawMotes(G, a * 0.6); }
  if (mvOn()) drawSpray(G, w);
  drawActors(G, w, a, t, false);
  if (mvOn()) drawDust(G, w);
  if (ST) ST.front(G, a, w, t); else drawFogFront(G, a);
  if ((!ST || (ST.phase === 'duel' && !ST.soft)) && t >= HIT_R && t < HIT_R + FZ + 0.12) drawSpeedLines(G, t, '#ffffff');
  // the scene darkens while he speaks, and a little before the cut (and as the move wants it)
  const dark = ST ? (ST.dark ? ST.dark(t, w) : 0) + (ST.phase === 'duel' && MOVE.dark ? MOVE.dark(t, w) : 0) : clamp((t - 3.4) / 0.6) * (1 - clamp((t - 8.1) / 0.3)) * 0.42 + clamp((t - 8.4) / 0.4) * (1 - clamp((t - 9.4) / 0.6)) * 0.18 + (MOVE.dark ? MOVE.dark(t, w) : 0);
  if (dark > 0) { G.fillStyle = `rgba(2,3,12,${dark})`; G.fillRect(-M, -M, worldC.width, worldC.height); }
  G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(vignette, 0, 0); G.setTransform(1, 0, 0, 1, M, M);
  const fadeIn = 1 - clamp(t / 1.4);
  if (fadeIn > 0 && started && !ST) { G.fillStyle = `rgba(0,0,0,${fadeIn})`; G.fillRect(-M, -M, worldC.width, worldC.height); }
  if (MOVE.over && mvOn()) MOVE.over(scene(G, w, a, t, false));
  if (ST && ST.over) ST.over(G, a, w, t);   // over the darkening: what should glow through it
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
  if (ST) { const c = ST.cam && ST.cam(t); if (c) return c; if (ST.phase === 'duel' && MOVE.cam) { const m = MOVE.cam(t, W(t)); if (m) return m; } return { z: 1, fx: VW / 2, fy: VH / 2 }; }
  if (started && t >= 3.7 && t < 8.35) { const p = (t - 3.7) / 4.65; return { z: 2, fx: 103 + 12 * p, fy: 117 }; }
  if (started && MOVE.cam) { const c = MOVE.cam(t, W(t)); if (c) return c; }
  return { z: 1, fx: VW / 2, fy: VH / 2 };
}
function shake(t, s) {
  let amp = 0;
  const hs = ST && ST.soft ? 0 : MOVE.hitShake ?? 5;
  if (t >= HIT_R && t < HIT_R + 0.75) amp = hs * Math.pow(1 - (t - HIT_R) / 0.75, 2);
  if (MOVE.shake) amp = Math.max(amp, MOVE.shake(t, W(t)));
  if (ST && ST.phase !== 'duel' && ST.phase !== 'after') return [0, 0];
  const land = RT(FALL + FALL_D); if ((endsAs('behead') || endsAs('struck')) && t >= land && t < land + 0.3) amp = Math.max(amp, 2 * (1 - (t - land) / 0.3));
  if (!ST && t >= T_SEAL && t < T_SEAL + 0.15) amp = Math.max(amp, 0.6);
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
    V.fillStyle = '#f0d8b0'; V.font = `700 ${Math.round(r.h * 0.036)}px ${KAI}`;   // and the move that ended it
    V.fillText(`一招「${MOVE.name}」`, r.x + r.w / 2, y + cs * 2.45);
    V.restore();
  }
}
// the move's name at the moment of the strike: a column of big calligraphy stamped down the left of the picture
function drawMoveName(r, t) {
  const t0 = HIT_R + (MOVE.capAt ?? 0), name = MOVE.name;
  if (!started || t < t0 || t > t0 + 1.9) return;
  const cs = Math.round(r.h * 0.088), step = cs * 1.12, x = r.x + r.w * 0.085, y0 = r.y + r.h * 0.5 - (name.length - 1) * step / 2;
  const fade = 1 - clamp((t - t0 - 1.45) / 0.45);
  const g = V.createLinearGradient(x - cs, 0, x + cs, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(5,0,2,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  V.save(); V.globalAlpha = fade * ease((t - t0) / 0.25); V.fillStyle = g;
  V.fillRect(x - cs, y0 - cs * 0.75, cs * 2, (step * (name.length - 1) + cs * 1.5) * ease((t - t0) / 0.3)); V.restore();
  for (let i = 0; i < name.length; i++) glyph(name[i], x, y0 + i * step, cs, clamp((t - t0 - i * 0.07) / 0.16), 1, fade);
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
  const ox = Math.round(r.x - (sx + M) * k + shx), oy = Math.round(r.y - (sy + M) * k + shy);
  const sp = started && mvOn() && MOVE.split ? MOVE.split(t, W(t), { hitR: HIT_R, neck: NECK }) : null;
  if (sp) { // the move cuts the picture itself along a line: above it slides one way along the line, below it the other
    const ax = ox + (sp.x0 + M) * k, ay = oy + (sp.y0 + M) * k, bx = ox + (sp.x1 + M) * k, by = oy + (sp.y1 + M) * k;
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, E = r.w * 2, F = r.h * 4;
    const p0 = [ax - ux * E, ay - uy * E], p1 = [bx + ux * E, by + uy * E];
    for (const side of [-1, 1]) {
      V.save(); V.beginPath(); V.moveTo(p0[0], p0[1]); V.lineTo(p1[0], p1[1]); V.lineTo(p1[0], p1[1] + side * F); V.lineTo(p0[0], p0[1] + side * F); V.closePath(); V.clip();
      V.drawImage(worldC, Math.round(ox - side * ux * sp.d * k), Math.round(oy - side * uy * sp.d * k), worldC.width * k, worldC.height * k); V.restore();
    }
    if (sp.glow) { V.save(); V.globalAlpha = sp.glow; V.strokeStyle = sp.color || '#ffffff'; V.lineWidth = Math.max(2, k); V.beginPath(); V.moveTo(p0[0], p0[1]); V.lineTo(p1[0], p1[1]); V.stroke(); V.restore(); }
  } else V.drawImage(worldC, ox, oy, worldC.width * k, worldC.height * k);
  // the flash after the impact frame
  const fl = MOVE.flash === undefined ? '#f4f8ff' : MOVE.flash, d0 = MOVE.impactDur ?? 0.05;
  if (fl && !(ST && ST.soft) && t >= HIT_R + d0 && t < HIT_R + d0 + 0.27) { V.globalAlpha = 0.85 * (1 - (t - HIT_R - d0) / 0.27); V.fillStyle = fl; V.fillRect(r.x, r.y, r.w, r.h); V.globalAlpha = 1; }
  if (started && mvOn() && MOVE.screen) MOVE.screen(V, r, t, W(t), { k, hitR: HIT_R, neck: NECK, toScr: (x, y) => [ox + (x + M) * k, oy + (y + M) * k], KAI });
  // letterbox
  const bk = ST ? (ST.phase === 'duel' && MOVE.bars ? MOVE.bars(t, W(t)) : ST.bars ?? 0.1) : started && MOVE.bars ? MOVE.bars(t, W(t)) : 0.12;
  const bar = Math.round(r.h * bk * (ST ? 1 : started ? ease((t - 3.0) / 0.6) : 0));
  if (bar > 0) { V.fillStyle = '#000'; V.fillRect(r.x, r.y, r.w, bar); V.fillRect(r.x, r.y + r.h - bar, r.w, bar); }
  if (!ST) { drawNames(r, t, s); drawRecital(r, t); drawEnding(r, t); }
  if (!ST || ST.phase === 'duel') drawMoveName(r, t);
  V.restore();
  if (ST && ST.screen) ST.screen(V, r, s, t, KAI);
}

// ---- the timeline (rebuilt when the opponent changes: his head's bounces knock on the grass)
let EVENTS = [];
function buildEvents() {
  const m = MOVE;
  if (ST) { EVENTS = storyEvents(m); return; }
  const ev = [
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
    ...(m.sfx || []).map(([w, f]) => [RT(w), () => f(AU)]),       // the move's own sounds (at world times)
    ...(m.hitSfx === false ? [] : [[HIT_R, () => AU.slash()]]),
    [RT(SEP - 0.3), () => AU.ting()],
    [RT(SEP), () => AU.pop()],
    ...BOUNCES.map(([b, v]) => [RT(SEP + b), () => AU.knock(0.15 + 0.35 * v)]),
    ...(m.settleSfx === false ? [] : [[RT(T_REST - 0.28), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(T_REST), () => AU.click()]]),
    [RT(FALL + FALL_D), () => AU.thud()],
    ...(m.behind ? [] : [[RT(T_AWAY), () => AU.whoosh(0.2, 400, 1600, 0.25)]]),   // and turns his back again
    [T_END, () => AU.drum(0.6)],
    [16.5, () => AU.stopWind()],
  ];
  EVENTS = ev.sort((a, b) => a[0] - b[0]);
}
function musicLevel(t) {
  if (t < 2.5) return 0.55 * t / 2.5;
  if (t < 3.9) return 0.55;
  if (t < 8.3) return 0.38;
  if (t < HIT_R) return lerp(0.38, 0.12, clamp((t - 8.3) / 0.5));
  const back = Math.max(11.5, RT(T_REST) + 0.12);
  if (t < back) return 0;
  if (t < 15) return 0.45 * clamp((t - back) / 1.5);
  return 0.45 * (1 - clamp((t - 15) / 2.8));
}
function storyEvents(m) { // the story's duel: the move's own sounds, then its ending's, never the spoken line
  const b = endsAs('behead'), ev = [
    [8.62, () => AU.drum(0.8)], [8.7, () => AU.shing()],
    ...(m.sfx || []).map(([w, f]) => [RT(w), () => f(AU)]),
    ...(m.hitSfx === false || ST.soft ? [] : [[HIT_R, () => AU.slash()]]),
    ...(b ? [[RT(SEP - 0.3), () => AU.ting()], [RT(SEP), () => AU.pop()], ...BOUNCES.map(([bb, v]) => [RT(SEP + bb), () => AU.knock(0.15 + 0.35 * v)])] : []),
    ...(m.settleSfx === false ? [] : [[RT(T_REST - 0.28), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(T_REST), () => AU.click()]]),
    ...(b || endsAs('struck') ? [[RT(FALL + FALL_D), () => AU.thud()]] : []),
    ...(endsAs('kneel') ? [[RT(SEP + 0.55), () => AU.knock(0.5)], [RT(SEP + 0.62), () => AU.clang(0.25)]] : []),
    ...(ST.away === false || m.behind ? [] : [[RT(T_AWAY), () => AU.whoosh(0.2, 400, 1600, 0.25)]]),
    ...(ST.sfx || []).map(([w, f]) => [RT(w), () => f(AU)]),
  ];
  return ev.sort((a, b2) => a[0] - b2[0]);
}
// the move's timing: applied when it is picked
function applyMove() {
  const m = MOVE;
  HIT = m.hit ?? 9.34; FZ = m.fz ?? 0.42; SEP = m.sep ?? HIT + 1.11; FALL = m.fall ?? SEP + 0.65;
  T_REST = m.rest ?? 11.38; T_AWAY = m.away ?? Math.max(12.1, T_REST + 0.6);
  WARP = [...(m.slow || []), [HIT, FZ, 0]].sort((a, b) => a[0] - b[0]);
  HIT_R = RT(HIT);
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
document.getElementById('nextmove').addEventListener('click', (e) => { e.stopPropagation(); step('m', 1); begin(); });   // 換招: the same pair, the next move
sndEl.addEventListener('click', (e) => { e.stopPropagation(); AU.unlock(); AU.setMuted(!AU.isMuted()); sndEl.textContent = AU.isMuted() ? '🔇' : '🔊'; });
window.addEventListener('keydown', (e) => {
  const onPicker = !startEl.hidden;
  if (onPicker && /^Arrow/.test(e.key)) { e.preventDefault(); if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step('h', e.key === 'ArrowLeft' ? -1 : 1); else step('v', e.key === 'ArrowUp' ? -1 : 1); return; }
  const mk = { q: -1, Q: -1, e: 1, E: 1, PageUp: -1, PageDown: 1 }[e.key];
  if (onPicker && mk && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); step('m', mk); return; }
  if ((e.key === ' ' || e.key === 'Enter') && (onPicker || !endEl.hidden)) { e.preventDefault(); begin(); }
});
window.addEventListener('resize', resize);

// ---- choosing the pair: the default is a random pair each load, unless the viewer chose one (remembered)
const STORE = 'swordqi.pick';
let pickH = 0, pickV = 0, pickM = 0, MOVE = MOVES[0];
const CAST = new Map();                 // built characters by id (palette-remapped sheets)
function cast(spec, full) {
  let C = CAST.get(spec.id);
  if (!C || (full && !C.sheet && !spec.skel)) { C = buildChar(spec, IMG, full ? ART.heroClean : null); CAST.set(spec.id, C); }
  return C;
}
function save(mode) { try { localStorage.setItem(STORE, JSON.stringify({ h: HEROES[pickH].id, v: VILLAINS[pickV].id, m: MOVES[pickM].id, mode })); } catch (e) { /* storage blocked */ } }
function load() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { return null; } }
const ri = (n) => Math.floor(Math.random() * n);
function setPair(h, v, m = pickM) {
  pickH = (h + HEROES.length) % HEROES.length; pickV = (v + VILLAINS.length) % VILLAINS.length; pickM = (m + MOVES.length) % MOVES.length;
  HERO = cast(HEROES[pickH], true); VIL = cast(VILLAINS[pickV], true); MOVE = MOVES[pickM];
  applyMove(); prepareVillain(); buildEvents(); next = 0;
  renderPicker();
}
let HERO = null, VIL = null;
function step(side, d) { if (side === 'h') setPair(pickH + d, pickV); else if (side === 'v') setPair(pickH, pickV + d); else setPair(pickH, pickV, pickM + d); save('fixed'); }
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
const cards = { h: document.querySelector('.card[data-side="h"]'), v: document.querySelector('.card[data-side="v"]'), m: document.querySelector('.card[data-side="m"]') };
const icoC = cards.m.querySelector('canvas'), ICO = icoC.getContext('2d');
function drawIcon(k) { // the move's little preview: its effect, looping, in the chosen swordsman's colours
  ICO.setTransform(1, 0, 0, 1, 0, 0); ICO.globalAlpha = 1; ICO.globalCompositeOperation = 'source-over'; ICO.imageSmoothingEnabled = false;
  ICO.fillStyle = '#060a18'; ICO.fillRect(0, 0, icoC.width, icoC.height);
  ICO.fillStyle = '#0e1630'; ICO.fillRect(0, 27, icoC.width, 9);
  MOVE.icon(ICO, k, HERO.qi);
  ICO.globalAlpha = 1; ICO.globalCompositeOperation = 'source-over';
}
function renderPicker() {
  const m = MOVES[pickM], el = cards.m;
  el.querySelector('.ttl').textContent = m.name; el.querySelector('.desc').textContent = m.desc;
  el.querySelector('.num').textContent = `${pickM + 1} / ${MOVES.length}`; icoC.title = m.desc;
  drawIcon(0.6);
  for (const side of ['h', 'v']) {
    const list = side === 'h' ? HEROES : VILLAINS, i = side === 'h' ? pickH : pickV, spec = list[i], el = cards[side];
    portrait(el.querySelector('canvas'), spec);
    el.querySelector('.ttl').textContent = spec.title;
    el.querySelector('.nm').textContent = spec.name;
    el.querySelector('.num').textContent = `${i + 1} / ${list.length}`;
    el.querySelector('canvas').title = spec.look;
  }
}
for (const side of ['h', 'v', 'm']) {
  const el = cards[side];
  el.querySelectorAll('.arr').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); step(side, Number(b.dataset.d)); }));
  el.querySelector('canvas').addEventListener('click', (e) => { e.stopPropagation(); step(side, 1); });
}
document.getElementById('rand').addEventListener('click', (e) => { e.stopPropagation(); setPair(ri(HEROES.length), ri(VILLAINS.length), ri(MOVES.length)); save('random'); });
function initialPair() {
  const q = new URLSearchParams(location.search), find = (list, k) => { if (k == null) return -1; const n = Number(k); if (Number.isInteger(n) && n >= 1 && n <= list.length) return n - 1; return list.findIndex((c) => c.id === k); };
  let h = find(HEROES, q.get('h')), v = find(VILLAINS, q.get('v')), m = find(MOVES, q.get('m'));
  const st = load();
  if (st && st.mode === 'fixed') { if (h < 0) h = HEROES.findIndex((c) => c.id === st.h); if (v < 0) v = VILLAINS.findIndex((c) => c.id === st.v); if (m < 0 && st.m) m = MOVES.findIndex((c) => c.id === st.m); }
  if (h < 0) h = ri(HEROES.length);
  if (v < 0) v = ri(VILLAINS.length);
  if (m < 0) m = ri(MOVES.length);
  return [h, v, m];
}

// ---- the engine the story drives (js/story.js): one duel at a time, the story's hooks in ST
let STORY = null;
const ENGINE = {
  VW, VH, M, GROUND, HX, SX, SH, REST, HEROES, VILLAINS,
  get t() { return t; }, W: (x) => W(x), RT: (x) => RT(x),
  get times() { return { HIT, HIT_R, SEP, FALL, FALL_D, REST: T_REST, AWAY: T_AWAY }; },
  get hero() { return HERO; }, get vil() { return VIL; },
  // set up a duel: the swordsman, his opponent (any cast spec), the finishing move, and the story's hooks
  duel(heroSpec, vilSpec, moveId, st) {
    ST = st; started = true; playing = false; frozen = false; startEl.hidden = true; endEl.hidden = true;
    HERO = cast(heroSpec, true); if (vilSpec) VIL = cast(vilSpec, true);
    MOVE = MOVES.find((m) => m.id === moveId) || FAN_MOVES.find((m) => m.id === moveId) || MOVES[0];
    applyMove(); prepareVillain(); buildEvents();
  },
  events() { buildEvents(); },
  fire(t0, t1) { for (const [te, f] of EVENTS) if (te > t0 && te <= t1) f(); },   // the duel's sounds between two moments
  // back to the free duel's title screen, as it was
  leave() { ST = null; AU.stopAll(); AU.stopWind(); t = 0; next = 0; playing = false; started = false; frozen = false; endEl.hidden = true; setPair(pickH, pickV, pickM); },
  picker() { startEl.hidden = false; },
};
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
  if (ST) { const o = ST.tick(dt, amb); t = o.t; renderWorld(t, o.a); present(t); requestAnimationFrame(frame); return; }
  const a = started ? (frozen ? t : ambBase + W(t)) : amb;
  if (!startEl.hidden) drawIcon((amb % 1.6) / 1.6);
  renderWorld(t, frozen ? W(t) : a);
  present(t);
  requestAnimationFrame(frame);
}

resize();
loadArt(SOLDIER_FRAME).then(() => {
  vignette = makeVignette();
  setPair(...initialPair());
  STORY = initStory(ENGINE);
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}).catch((e) => { console.error(e); });

// for screenshots and tests: jump to any moment of the scene
window.__sq = {
  seek(time) { started = true; playing = false; frozen = true; t = time; startEl.hidden = true; endEl.hidden = time < T_REPLAY; },
  play() { begin(); },
  pick(h, v, m = pickM) { setPair(h, v, m); return [HEROES[pickH].id, VILLAINS[pickV].id, MOVES[pickM].id]; },   // by index (0-based)
  move(m) { setPair(pickH, pickV, m); return [MOVES[pickM].id, MOVES[pickM].name]; },
  picker() { toPicker(); },
  cam(z, fx, fy) { camOverride = z ? { z, fx, fy } : null; },
  story(ch, beat, time) { return STORY && STORY.seek(ch, beat, time); },   // story mode: chapter (0 prologue..6 epilogue), beat, seconds into it
  get storyInfo() { return STORY && STORY.info(); },
  get storyCtl() { return STORY; },
  cast: { heroes: HEROES.map((c) => [c.id, c.title, c.name]), villains: VILLAINS.map((c) => [c.id, c.title, c.name]) },
  moves: MOVES.map((m) => [m.id, m.name, m.desc]),
  get times() { return { HIT: HIT_R, FZ, SEP: RT(SEP), FALL: RT(FALL), REST: RT(T_REST), END: T_END, peek: (MOVE.peek || [9.0, HIT - 0.05, ['h', 0.08], SEP + 0.2]).map((p) => +(Array.isArray(p) ? HIT_R + p[1] : RT(p)).toFixed(3)) }; },   // the move's four moments (real times)
};
