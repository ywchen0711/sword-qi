// 扇招 — 藍霞's finishing moves in story mode's second tale (js/storylanxia.js). They are moves of the same make as
// js/moves.js (see the notes at its top: hit, sep, rest, hero(S), front(S), cam, sfx, ...), run by the same duel scene,
// but his weapon is a folding fan (js/cast.js drawFan): S.fig({ open }) holds it open, S.atk(2|3) swings it open.
// They are not in the free duel's picker. Everything is whole pixels in his qi colours (S.Q).
import { clamp, lerp, ease, easeIn, smooth, rnd, TAU, px, pline, crescent, disc, ring, path } from './fx.js?v=7';
import { drawFan } from './cast.js?v=7';

const PI = Math.PI;
const glow = (S) => { S.g.globalCompositeOperation = S.sil ? 'source-over' : 'lighter'; };
const norm = (S) => { S.g.globalCompositeOperation = 'source-over'; S.g.globalAlpha = 1; };
const after = (w, t0, d) => clamp((w - t0) / d);
function camHold(w, w0, d0, w1, d1, z, fx, fy) {
  const k = smooth(after(w, w0, d0)) * (1 - smooth(after(w, w1, d1))); if (k <= 0) return null;
  return { z: lerp(1, z, k), fx: lerp(160, fx, k), fy: lerp(90, fy, k) };
}
function burst(S, x, y, age, n, seed, speed = 90, life = 0.45) {
  if (age < 0 || age > life || S.sil) return; const g = S.g, cs = [S.Q.spark, '#ffffff', S.Q.light];
  glow(S);
  for (let i = 0; i < n; i++) {
    const an = rnd(seed + i) * TAU, sp = speed * (0.3 + rnd(seed + i + 50) * 0.9), l = life * (0.5 + 0.5 * rnd(seed + i + 90)); if (age > l) continue;
    g.globalAlpha = 1 - age / l; px(g, x + Math.cos(an) * sp * age, y + Math.sin(an) * sp * age + 60 * age * age, cs[i % 3]);
  }
  norm(S);
}
// a wind crescent: three thin arcs, the leading one white
function windCres(S, x, y, R, ang, fade = 1) {
  const g = S.g; if (fade <= 0) return;
  if (S.sil) { crescent(g, x, y, R, 4, ang, '#000', 1, 0.75); return; }
  glow(S);
  crescent(g, x, y, R + 3, 8, ang, S.Q.outer, 0.35 * fade, 0.75);
  crescent(g, x - Math.cos(ang) * 4, y - Math.sin(ang) * 4, R - 1, 2, ang, S.Q.light, 0.55 * fade, 0.75);
  crescent(g, x - Math.cos(ang) * 8, y - Math.sin(ang) * 8, R - 3, 1.5, ang, S.Q.mid, 0.45 * fade, 0.75);
  crescent(g, x, y, R + 1, 4, ang, S.Q.light, 0.85 * fade, 0.75);
  norm(S); crescent(g, x, y, R, 1.6, ang, '#ffffff', fade, 0.75);
}
function streaks(S, x0, y0, x1, y1, w, seed, n = 8, fade = 1) { // the fan's wind: short streaks running along a lane
  if (S.sil || fade <= 0) return; const g = S.g; glow(S);
  for (let i = 0; i < n; i++) { const u = (rnd(seed + i) + w * (2 + rnd(seed + i + 9) * 2)) % 1, x = lerp(x0, x1, u), y = lerp(y0, y1, u) + (rnd(seed + i + 3) - 0.5) * 22, l = 6 + rnd(seed + i + 5) * 10;
    g.globalAlpha = 0.5 * fade * Math.sin(u * PI); pline(g, x, y, x - l, y + (y0 - y1) * l / Math.max(1, x1 - x0), i % 2 ? S.Q.light : '#ffffff'); }
  norm(S);
}
const I = { // the little icons (64x36, ground at 28), as js/moves.js
  hero(g, x = 12) { g.fillStyle = '#1a2a5a'; g.fillRect(x - 2, 19, 5, 9); g.fillStyle = '#ffe2cc'; g.fillRect(x - 1, 17, 3, 3); },
  foe(g, x = 50, alive = true) { g.fillStyle = '#4a3a3a'; g.fillRect(x - 2, 19, 5, 9); if (alive) { g.fillStyle = '#8a7a6a'; g.fillRect(x - 1, 17, 3, 3); } },
};

export const FAN_MOVES = [];
const M = (o) => FAN_MOVES.push(o);

// 1 扇風三疊: he snaps the fan open and fans three times; three crescents of wind fly one after another, the third
// takes him
const C1 = [{ t: 9.02, y: -14, hit: 9.2 }, { t: 9.12, y: -34, hit: 9.3 }, { t: 9.22, y: -24, hit: 9.4 }];
M({ id: 'shanfeng', name: '扇風三疊', desc: '摺扇一開，連搧三記，三道風刃一浪高過一浪', hit: 9.4, fz: 0.4, rest: 10.25,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 3, 26);
    if (w < 9.0) { S.fig({ fist: [27, 12], ang: -0.4, open: ease(after(w, 8.95, 0.05)) }); return; }
    if (w < 9.30) { const j = Math.floor((w - 9.0) / 0.1), u = ((w - 9.0) % 0.1) / 0.1; if (u < 0.45) { S.atk(j === 1 ? 3 : 2); return; } S.fig({ fist: [27, 9 + j * 3], ang: -1.1 + j * 0.3, open: 1 }); return; }
    if (w < 9.8) { S.atk(3); return; }
    S.settle(9.8);
  },
  front(S) {
    const w = S.w;
    for (const [i, c] of C1.entries()) {
      if (w < c.t) continue;
      const st = [S.HX + 34, S.GROUND + c.y], en = [S.neck[0] + 2, i === 2 ? S.neck[1] : S.GROUND + c.y * 0.7 - 6], u = (w - c.t) / (c.hit - c.t);
      if (u <= 1) { const x = lerp(st[0], en[0], u), y = lerp(st[1], en[1], u), ang = Math.atan2(en[1] - st[1], en[0] - st[0]); windCres(S, x, y, 9 + 6 * ease(u * 3), ang); streaks(S, st[0], st[1], x, y, w, 30 + i * 11, 6); }
      else if (i < 2) { const age = w - c.hit; burst(S, en[0] - 4, en[1], age, 14, 70 + i * 9, 70, 0.4); if (age < 0.25 && !S.sil) { glow(S); S.g.globalAlpha = 1 - age / 0.25; ring(S.g, en[0] - 4, en[1], 6 + age * 40, S.Q.light, 1.2); norm(S); } }
      else burst(S, en[0] - 2, en[1], w - c.hit, 30, 91, 110, 0.55);
    }
  },
  sfx: [[8.96, (A) => A.click()], ...C1.map((c) => [c.t, (A) => A.whoosh(0.18, 500, 3600, 0.5)]), [9.2, (A) => A.clang(0.35)], [9.3, (A) => A.clang(0.4)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 52, k < 0.8); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const u = clamp(k * 1.4 - i * 0.15); if (u > 0 && u < 1) crescent(g, 18 + 32 * u, 16 + i * 3, 6, 3, 0, Q.light, 0.9); } },
  peek: [9.05, 9.26, ['h', 0.3], 10.5],
});

// 2 回扇流輪: the fan thrown open and spinning like a wheel; it cuts across him, swings round the sky and comes home
const T2 = { throw: 9.08, hit: 9.32, catch: 10.1 };
const P2 = (S) => [[T2.throw, S.HX + 24, S.GROUND - 30], [9.2, 168, S.GROUND - 44], [T2.hit, S.neck[0] + 1, S.neck[1] + 2], [9.46, 280, 96], [9.6, 300, 56], [9.75, 236, 26], [9.9, 156, 30], [10.0, 116, 64], [T2.catch, S.HX + 14, S.GROUND - 32]];
const WHEEL = (S) => ({ ...S.B, spread: TAU * 0.96, len: 17 });
M({ id: 'huilun', name: '回扇流輪', desc: '擲扇如輪，旋飛穿敵，繞天一周復歸掌中', hit: T2.hit, fz: 0.4, rest: T2.catch + 0.3,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 2, 22);
    if (w < T2.throw) { if (w < 9.0) S.atk(0); else S.atk(2); return; }
    if (w < 9.6) { S.fig({ fist: [29, 13], ang: -0.2, blade: false }); return; }
    if (w < T2.catch) { S.fig({ fist: [27, 10], ang: -0.6, blade: false }); return; }
    const k = ease(after(w, T2.catch, 0.3)); S.fig({ fist: [lerp(27, 24, k), lerp(10, 11, k)], ang: lerp(-0.6, S.SH, k), open: 1 - k });
  },
  front(S) {
    const w = S.w, g = S.g; if (w < T2.throw || w >= T2.catch) return;
    const P = P2(S), F = WHEEL(S);
    if (!S.sil) for (let j = 9; j >= 1; j--) { const wj = w - j * 0.014; if (wj < T2.throw) continue; const [x, y] = path(P, wj); glow(S); g.globalAlpha = 0.4 * (1 - j / 10); ring(g, x, y, 17, S.Q.light, 1); g.globalAlpha = 0.2 * (1 - j / 10); disc(g, x, y, 2, S.Q.mid); norm(S); }
    const [x, y] = path(P, w);
    if (!S.sil) { glow(S); g.globalAlpha = 0.35; ring(g, x, y, 19, S.Q.outer, 1); norm(S); }
    drawFan(g, x, y, w * 40, F, 1, 1, S.sil ? '#000' : null, { a: S.a });
    if (w >= T2.hit) burst(S, S.neck[0], S.neck[1], w - T2.hit, 26, 120, 100, 0.5);
  },
  cam(t, w) { return camHold(w, 9.0, 0.15, 9.5, 0.3, 1.25, 200, 100); },
  sfx: [[8.97, (A) => A.whoosh(0.15, 500, 2600, 0.4)], [T2.throw, (A) => A.spinBlade(1.0)], [T2.catch, (A) => { A.click(); A.chime(1760, 0.1); }]],
  settleSfx: false,
  icon(g, k, Q) { I.hero(g); I.foe(g, 48, k < 0.8); const an = k * TAU, x = 32 + Math.cos(an + PI) * 18, y = 15 + Math.sin(an + PI) * 9; g.globalCompositeOperation = 'lighter'; ring(g, x, y, 3, Q.light, 1); },
  peek: [9.2, ['h', 0.05], 9.62, 9.9],
});

// 3 雲帷藏鋒: he fans a veil of mist across the peak and is gone inside it; a single cut of light from within the
// cloud; when it thins he is back where he stood
const T3 = { mist: 9.0, gone: 9.18, strike: 9.56, hit: 9.62, back: 9.95, clear: 10.6 };
const FOG = Array.from({ length: 46 }, (_, i) => ({ x: 70 + rnd(i) * 190, y: 96 + rnd(i + 1) * 54, r: 10 + rnd(i + 2) * 16, t: T3.mist + rnd(i + 3) * 0.22, s: (rnd(i + 4) - 0.5) * 8 }));
M({ id: 'yunwei', name: '雲帷藏鋒', desc: '一扇搧起雲帷，身形沒入霧中，霧裡一道寒光', hit: T3.hit, fz: 0.55, rest: 10.45,
  hero(S) {
    const w = S.w;
    if (w < T3.gone) { S.shadow(S.HX + 1, 22); S.fig({ fist: [27, 12], ang: -0.5 + Math.sin(w * 40) * 0.5, open: 1 }); return; }
    if (w < T3.strike) { const u = after(w, T3.gone, T3.strike - T3.gone); S.fig({ x: lerp(S.HX, S.SX - 40, smooth(u)), fist: [27, 12], ang: -0.5, open: 1, alpha: 0.22, tint: S.Q.light }); return; }
    if (w < T3.back) { const x = S.SX - 36; S.shadow(x + 4, 28); S.atk(w < T3.hit ? 2 : 3, { x }); return; }
    if (w < 10.15) { const u = after(w, T3.back, 0.2); S.fig({ x: lerp(S.SX - 36, S.HX, smooth(u)), alpha: 0.25, tint: S.Q.light, open: 1, ang: -0.5, fist: [27, 12] }); return; }
    S.settle(10.02);
  },
  front(S) {
    const w = S.w, g = S.g; if (S.sil || w < T3.mist) return;
    const fade = 1 - after(w, T3.back, T3.clear - T3.back);
    for (const [i, f] of FOG.entries()) {
      if (w < f.t) continue; const k = ease(after(w, f.t, 0.3)) * fade; if (k <= 0) continue;
      const x = f.x + f.s * (w - f.t) * 3 + Math.sin(S.a * 0.8 + i) * 2;
      g.globalAlpha = 0.16 * k; disc(g, x, f.y, f.r * (0.6 + 0.4 * k), i % 3 ? '#cfe2f4' : '#9ab8e0', 0.45);
    }
    g.globalAlpha = 1;
    if (w >= T3.strike - 0.06 && w < T3.hit + 0.25) { // the cut, a white line through the cloud
      const k = w < T3.hit ? after(w, T3.strike - 0.06, 0.12) : 1 - after(w, T3.hit, 0.25), [nx, ny] = S.neck;
      glow(S); g.globalAlpha = 0.6 * k; pline(g, nx - 30, ny + 12, nx + 30, ny - 14, S.Q.light); pline(g, nx - 30, ny + 13, nx + 30, ny - 13, S.Q.light);
      norm(S); g.globalAlpha = k; pline(g, nx - 28, ny + 12, nx + 28, ny - 13, '#ffffff'); g.globalAlpha = 1;
    }
    burst(S, S.neck[0], S.neck[1], w - T3.hit, 22, 140, 80, 0.45);
  },
  dark(t, w) { return 0.2 * smooth(after(w, T3.gone, 0.2)) * (1 - after(w, T3.back, 0.5)); },
  sfx: [[8.97, (A) => A.click()], [T3.mist, (A) => A.whirl(0.8, 0.25)], [T3.gone, (A) => A.whoosh(0.4, 900, 200, 0.3)], [T3.strike, (A) => A.whoosh(0.08, 1200, 5200, 0.6)]],
  icon(g, k, Q) { I.foe(g, 50, k < 0.85); if (k < 0.3) I.hero(g); g.fillStyle = '#9ab8e0'; g.globalAlpha = 0.5 * Math.sin(clamp(k) * PI); g.fillRect(14, 12, 44, 16); g.globalAlpha = 1; if (k > 0.55 && k < 0.7) { g.fillStyle = '#fff'; g.fillRect(40, 18, 14, 1); } },
  peek: [9.1, 9.4, ['h', 0.3], 10.3],
});

// 4 寒霞千瓣: a wide sweep of the fan; blue petals and snow pour out on its wind, wind round him, and close into one gust
const T4 = { sweep: 9.0, wrap: 9.4, hit: 9.58 };
const PET4 = Array.from({ length: 110 }, (_, i) => ({ e: 9.0 + rnd(i) * 0.26, ex: rnd(i + 1), ey: rnd(i + 2), r: 10 + rnd(i + 3) * 24, ph: rnd(i + 4) * TAU, sp: 8 + rnd(i + 5) * 6, h: rnd(i + 6), snow: i % 3 === 0 }));
function pet4(S, p, i, w) {
  const C = [S.SX - 6, S.GROUND - 28], e = [S.HX + 30 + p.ex * 20, S.GROUND - 24 - p.ey * 20];
  const orbit = (u) => { const an = p.ph + (u - p.e) * p.sp; return [C[0] + Math.cos(an) * p.r, C[1] + (p.h - 0.5) * 46 + Math.sin(an) * p.r * 0.35]; };
  if (w < T4.wrap) { const k = smooth(after(w, p.e, T4.wrap - p.e)), o = orbit(w); return [lerp(e[0], o[0], k), lerp(e[1], o[1], k) - Math.sin(k * PI) * 16 * p.h]; }
  if (w < T4.hit) { const k = after(w, T4.wrap, T4.hit - T4.wrap), o = orbit(w); return [lerp(o[0], C[0], k * k * 0.8), lerp(o[1], C[1] - 4, k * k * 0.8)]; }
  const age = w - T4.hit, an = p.ph + i, v = 40 + p.r * 2;
  return [C[0] + Math.cos(an) * v * (1 - Math.exp(-age * 3)) / 3 + Math.sin(age * 2 + i) * 5, Math.min(S.GROUND - 1 - (i % 3), C[1] + Math.sin(an) * v * (1 - Math.exp(-age * 3)) / 3 + age * (12 + p.h * 9))];
}
M({ id: 'hanxia', name: '寒霞千瓣', desc: '摺扇橫掃，藍瓣與飛雪乘扇風湧出，繞敵三匝，聚成一刃', hit: T4.hit, fz: 0.45, rest: 10.3,
  impact: ['#eef6ff', '#0a1a3a'], flash: '#e8f4ff',
  hero(S) {
    const w = S.w; S.shadow(S.HX + 3, 26);
    if (w < 9.06) { S.atk(w < 9.0 ? 0 : 2); return; }
    if (w < 9.5) { const k = after(w, 9.06, 0.44); S.fig({ fist: [28, lerp(16, 9, k)], ang: lerp(0.4, -1.2, smooth(k)), open: 1 }); return; }
    if (w < 9.9) { S.atk(3); return; }
    S.settle(9.9);
  },
  front(S) {
    const w = S.w, g = S.g, Q = S.Q; if (S.sil) return;
    const cols = [Q.light, Q.mid, '#ffffff', Q.spark, '#7ab0ff'];
    for (const [i, p] of PET4.entries()) {
      if (w < p.e) continue; const [x, y] = pet4(S, p, i, w), fade = w > 12.2 ? 1 - after(w, 12.2, 0.5) : 1; if (fade <= 0) continue;
      g.globalAlpha = fade;
      if (p.snow) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
      else { const f = Math.floor(S.a * 9 + i) % 3; g.fillStyle = cols[i % cols.length]; g.fillRect(Math.round(x), Math.round(y), f === 1 ? 1 : 2, f === 0 ? 1 : f === 1 ? 2 : 1); }
    }
    g.globalAlpha = 1;
    if (w >= T4.hit - 0.04 && w < T4.hit + 0.3) { const k = w < T4.hit ? 1 : 1 - after(w, T4.hit, 0.3), [nx, ny] = S.neck; glow(S); crescent(g, nx - 2, ny, 16, 5, 0.3, Q.light, 0.8 * k); norm(S); crescent(g, nx - 2, ny, 15, 2, 0.3, '#ffffff', k); }
  },
  cam(t, w) { return camHold(w, 9.1, 0.3, 9.9, 0.4, 1.2, 190, 108); },
  sfx: [[8.97, (A) => A.whoosh(0.3, 300, 2600, 0.45)], [9.02, (A) => A.shimmer(6, 1568)], [9.2, (A) => A.whirl(0.5, 0.25)], [T4.hit - 0.02, (A) => A.iceCrack(0.6)], [T4.hit, (A) => A.shimmer(4, 2093)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 48, k < 0.85); for (let i = 0; i < 16; i++) { const u = clamp((k - i * 0.01) / 0.5), an = i + k * 10, x = lerp(18, 48 + Math.cos(an) * 7, u), y = lerp(18, 18 + Math.sin(an) * 4, u); if (u > 0) { g.fillStyle = i % 2 ? Q.light : '#fff'; g.fillRect(Math.round(x), Math.round(y), 1, 1); } } },
  peek: [9.2, 9.45, ['h', 0.3], 11.0],
});

// 5 一扇天開: the ultimate. She lifts the fan to the sky; behind the master a fan of qi as wide as the peak opens like a
// sunrise, its ribs of light, and folds shut upon him. If he will not meet it (ST.soft) the light comes apart into
// plum petals and drifts round the master; either way it ends in petals.
const T5 = { lift: 9.0, open0: 9.1, open1: 9.55, close: 9.62, hit: 9.82 };
const PET5 = Array.from({ length: 120 }, (_, i) => ({ an: -PI / 2 + (rnd(i) - 0.5) * 3, r: 14 + rnd(i + 1) * 60, sp: (rnd(i + 2) - 0.5) * 2.2, v: 18 + rnd(i + 3) * 30, h: rnd(i + 4) }));
function bigFan(S, cx, cy, R, sp, ang, fade) {
  const g = S.g, Q = S.Q, a0 = ang - sp / 2, n = 14; if (fade <= 0 || sp < 0.02) return;
  if (S.sil) return;
  glow(S);
  for (let r = 8; r <= R; r += 1.5) { const m = Math.ceil(sp * r * 0.9); for (let j = 0; j <= m; j++) { const u = j / m, an = a0 + sp * u, seg = Math.floor(u * n); g.globalAlpha = fade * (r > R - 2 ? 0.55 : seg % 2 ? 0.1 : 0.17); px(g, cx + Math.cos(an) * r, cy + Math.sin(an) * r, r > R - 2 ? '#ffffff' : seg % 2 ? Q.mid : Q.light); } }
  for (let i = 0; i <= n; i++) { const an = a0 + sp * i / n; g.globalAlpha = fade * 0.5; pline(g, cx, cy, cx + Math.cos(an) * R, cy + Math.sin(an) * R, i % 2 ? Q.light : Q.outer); }
  // a band of cloud scrolls painted across the giant face
  g.globalAlpha = fade * 0.6;
  for (let j = 0, m = Math.ceil(sp * R * 0.6); j <= m; j++) { const u = j / m, an = a0 + sp * u, r = R * 0.62 + Math.sin(u * 30) * 3; px(g, cx + Math.cos(an) * r, cy + Math.sin(an) * r, '#ffffff'); }
  norm(S);
}
M({ id: 'tiankai', name: '一扇天開', desc: '舉扇向天，身後一面扇形真氣如日出般張開，蔽天而合；化作漫天梅瓣', hit: T5.hit, fz: 0.6, rest: 10.6,
  impact: ['#f4f8ff', '#0a1430'], flash: '#eef4ff', slow: [[9.5, 0.5, 0.5]],
  hero(S) {
    const w = S.w; S.shadow(S.HX + 1, 22);
    if (w < T5.close) { const k = ease(after(w, 8.95, 0.12)); S.fig({ fist: [lerp(24, 23, k), lerp(11, 4, k)], ang: lerp(S.SH, -1.57, k), open: k }); return; }
    if (w < 10.2) { if (w < T5.close + 0.08) { S.atk(2); return; } S.atk(3); return; }
    S.settle(10.2);
  },
  back(S) {
    const w = S.w; if (w < T5.open0 || w > T5.hit + 0.1) return;
    const k = w < T5.close ? ease(after(w, T5.open0, T5.open1 - T5.open0)) : 1 - easeIn(after(w, T5.close, T5.hit - T5.close));
    bigFan(S, S.SX - 4, S.GROUND - 2, lerp(20, 92, Math.min(1, k * 1.4)), k * 2.9, -PI / 2, 1);
  },
  front(S) {
    const w = S.w, g = S.g, Q = S.Q; if (S.sil) return;
    if (w >= T5.close && w < T5.hit) { const k = after(w, T5.close, T5.hit - T5.close); glow(S); g.globalAlpha = 0.5 * k; ring(g, S.SX - 4, S.GROUND - 28, 30 * (1 - k) + 4, Q.light, 1.1); norm(S); }
    if (w < T5.hit) return;
    const age = w - T5.hit, cols = ['#ffffff', '#ffd8e4', Q.light, '#ffb8cc', Q.spark];
    for (const [i, p] of PET5.entries()) {
      const r = p.r * 0.5 + p.v * (1 - Math.exp(-age * 1.6)), an = p.an + p.sp * age, x = S.SX - 4 + Math.cos(an) * r + Math.sin(age * 2 + i) * 4, y = Math.min(S.GROUND - 1 - (i % 3), S.GROUND - 30 + Math.sin(an) * r * 0.55 + age * (8 + p.h * 10));
      const fade = 1 - after(w, 12.4, 0.8); if (fade <= 0) break;
      const f = Math.floor(S.a * 8 + i) % 3; g.globalAlpha = fade; g.fillStyle = cols[i % cols.length]; g.fillRect(Math.round(x), Math.round(y), f === 1 ? 1 : 2, f === 0 ? 1 : f === 1 ? 2 : 1);
    }
    g.globalAlpha = 1;
  },
  dark(t, w) { return 0.25 * smooth(after(w, 9.05, 0.3)) * (1 - after(w, T5.hit, 0.6)); },
  sfx: [[8.97, (A) => A.rise(0.8, 300, 2400, 0.06)], [T5.open0, (A) => A.shimmer(7, 1046)], [T5.open0 + 0.1, (A) => A.rumble(1.0, 0.3)], [T5.close, (A) => A.whoosh(0.25, 2400, 300, 0.5)], [T5.hit, (A) => A.shimmer(6, 1568)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 46, true); g.globalCompositeOperation = 'lighter'; const sp = Math.sin(clamp(k) * PI) * 2.8; for (let i = 0; i <= 8; i++) { const an = -PI / 2 - sp / 2 + sp * i / 8; pline(g, 46, 27, 46 + Math.cos(an) * 20, 27 + Math.sin(an) * 20, Q.light); } },
  peek: [9.3, 9.6, ['h', 0.3], 10.8],
});
