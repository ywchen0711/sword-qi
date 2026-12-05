// 招式 — the twenty finishing moves. Each one takes over the scene from the spin to the kill: the swordsman's motion,
// what leaves his blade, the camera, the sounds. Everything before (the planted sword, the line, the shoulder) and after
// (the head, the collapse, the turn away, the ending) is the scene's own (js/main.js).
//
// A move is a plain object. All times are world times (the scene's clock, which stands still in the hit-stop) unless
// they take the real time t:
//   id, name (4 characters), desc (one line)
//   hit       the killing strike: the hit-stop freezes the world here and the impact frame flashes   (default 9.34)
//   fz        the hit-stop, real seconds (0.42);  slow: [[w0, realDur, rate]] slow motion before the hit
//   sep, fall the head comes off; the body crumples (hit + 1.11, sep + 0.65)
//   from, rest  hero(S) draws him from `from` (8.95, after the spin) until `rest`, when he stands with the blade on his
//             shoulder again;  endX / behind: where he then stands, and whether his back is already to the opponent
//   headDir   -1 throws the head back toward where he started
//   back(S), front(S): effects behind / in front of the actors (S.sil: the impact frame's silhouette pass, draw in black)
//   over(S)   effects drawn over the scene's darkening (glows that should burn through it)
//   tint(w)   [colour, alpha] laid over the opponent (ice, fire, sparks)
//   cam(t, w) {z, fx, fy} or null; shake(t, w) extra amplitude; dark(t, w) extra darkness; bars(t, w) letterbox height
//   impact    [background, silhouette] colours of the impact frame (null: none); impactDur; flash colour (null: none)
//   split(t, w) {x0, y0, x1, y1, d}: the picture itself cut along a line and slid apart by d
//   screen(V, r, t, w, o) draws over the picture at screen resolution
//   sfx       [[w, (AU) => ...]] sounds; hitSfx: false drops the stock slash at the hit; settleSfx: false
//   icon(g, k, Q) the picker's little looping preview (64x36, k 0..1);  peek: four moments for the contact sheet
// S (the scene object passed to the drawing functions): g, w, t, a, sil, H (hero), Q (his qi colours), B (his blade),
// neck [x, y], HX, SX, GROUND, SH (blade-on-shoulder angle), HIT, SEP, REST, HIT_R; fig(o), atk(i, o), settle(t0, o),
// shadow(x, w), blade(fx, fy, ang, alpha, flat).
import { clamp, lerp, ease, easeIn, smooth, rnd, TAU, px, pline, crescent, disc, ring, slab, boltPath, bolt, path } from './fx.js?v=3';
import { drawBlade } from './cast.js?v=3';

const PI = Math.PI;
// ---- shared bits
const glow = (S) => { S.g.globalCompositeOperation = S.sil || S.Q.ink ? 'source-over' : 'lighter'; };
const norm = (S) => { S.g.globalCompositeOperation = 'source-over'; S.g.globalAlpha = 1; };
const col = (S, c) => (S.sil ? '#000' : c);
const after = (w, t0, d) => clamp((w - t0) / d);
// attack frames 0, 1, 2 (dt apart from t0), then 3 held: the classic cut
function swing(S, t0, o = {}, dt = 0.07) {
  const w = S.w, i = w < t0 + dt ? 0 : w < t0 + 2 * dt ? 1 : w < t0 + 3 * dt ? 2 : 3;
  S.shadow((o.x ?? S.HX) + (i >= 2 ? 4 : 1), i >= 2 ? 30 : 20); S.atk(i, o); return i;
}
// a glowing crescent of qi (the original sword-qi's layers): outer haze, light body, white edge
function qiCres(S, x, y, R, ang, fade = 1, Q = S.Q, th = 7, sq = 0.8) {
  const g = S.g; if (fade <= 0) return;
  if (S.sil) { crescent(g, x, y, R, th, ang, '#000', 1, sq); return; }
  glow(S); crescent(g, x, y, R + 2, th + 4, ang, Q.outer, 0.45 * fade, sq); crescent(g, x, y, R + 1, th, ang, Q.light, 0.8 * fade, sq);
  g.globalCompositeOperation = 'source-over'; crescent(g, x, y, R, Math.max(2, th - 4), ang, Q.core || '#ffffff', fade, sq);
}
// the arc of a cut in the air at his blade (as the scene's own smear)
function smearArc(S, x, y, ang = -0.12, R = 30, Q = S.Q) {
  const g = S.g; if (S.sil) return;
  glow(S); crescent(g, x, y, R, 9, ang, Q.smear || Q.mid, 0.45, 0.7); crescent(g, x, y, R - 1, 5, ang, Q.smearL || Q.light, 0.8, 0.7);
  norm(S); crescent(g, x, y, R - 1, 2, ang, '#ffffff', 1, 0.7);
}
// a straight slash of light: white core, coloured glow
function slashLine(S, x0, y0, x1, y1, k = 1, Q = S.Q) {
  const g = S.g; if (k <= 0) return;
  if (S.sil) { pline(g, x0, y0, x1, y1, '#000'); pline(g, x0, y0 + 1, x1, y1 + 1, '#000'); return; }
  glow(S); g.globalAlpha = 0.5 * k; pline(g, x0, y0 - 1, x1, y1 - 1, Q.light); pline(g, x0, y0 + 1, x1, y1 + 1, Q.light);
  g.globalAlpha = 0.25 * k; pline(g, x0, y0 - 2, x1, y1 - 2, Q.outer); pline(g, x0, y0 + 2, x1, y1 + 2, Q.outer);
  norm(S); g.globalAlpha = k; pline(g, x0, y0, x1, y1, '#ffffff'); g.globalAlpha = 1;
}
// sparks bursting from a point (seeded), age in seconds
function burst(S, x, y, age, n, seed, speed = 90, life = 0.45, cols = null) {
  if (age < 0 || age > life) return; const g = S.g, cs = cols || [S.Q.spark, '#ffffff', S.Q.light];
  glow(S);
  for (let i = 0; i < n; i++) {
    const an = rnd(seed + i) * TAU, sp = speed * (0.3 + rnd(seed + i + 50) * 0.9), l = life * (0.5 + 0.5 * rnd(seed + i + 90)); if (age > l) continue;
    g.globalAlpha = 1 - age / l; px(g, x + Math.cos(an) * sp * age, y + Math.sin(an) * sp * age + 60 * age * age, col(S, cs[i % cs.length]));
  }
  norm(S);
}
// a spectral copy of his blade, in his qi colours
const SPEC = new Map();
function specBlade(S, len, w = 2) {
  const key = `${S.H.id}:${len}:${w}`; let b = SPEC.get(key);
  if (!b) { const Q = S.Q; b = { len, w, curve: (S.B.curve || 0) * len / S.B.len, edge: '#ffffff', body: Q.light, back: Q.mid, guard: Q.mid, gw: Math.max(1.5, Math.min(2.5, S.B.gw || 2)), hilt: 3, grip: Q.mid, pommel: Q.light, glow: Q.ink ? null : Q.outer }; SPEC.set(key, b); }
  return b;
}
function ghostBlade(S, fx, fy, ang, len, alpha = 1, w = 2) { drawBlade(S.g, fx, fy, ang, specBlade(S, len, w), alpha, -1, S.sil ? '#000' : null, { a: S.a }); norm(S); }
// a blade placed by its middle (for thrown / flying blades)
function bladeMid(S, cx, cy, ang, alpha = 1) { const L = S.B.len + (S.B.shaft || 0); S.blade(cx - Math.cos(ang) * L / 2, cy - Math.sin(ang) * L / 2, ang, alpha); norm(S); }
// a camera move: z / focus eased in over [w0, w0+d0], held, eased out over [w1, w1+d1]
function camHold(w, w0, d0, w1, d1, z, fx, fy) {
  const k = smooth(after(w, w0, d0)) * (1 - smooth(after(w, w1, d1))); if (k <= 0) return null;
  return { z: lerp(1, z, k), fx: lerp(160, fx, k), fy: lerp(90, fy, k) };
}
// small icon helpers (64x36, ground at 28)
const I = {
  hero(g, x = 12, c = '#c8b8a0') { g.fillStyle = '#2a2232'; g.fillRect(x - 2, 19, 5, 9); g.fillStyle = c; g.fillRect(x - 1, 17, 3, 3); },
  foe(g, x = 50, alive = true) { g.fillStyle = '#4a3a3a'; g.fillRect(x - 2, 19, 5, 9); if (alive) { g.fillStyle = '#8a7a6a'; g.fillRect(x - 1, 17, 3, 3); } },
};
function iconGlow(g) { g.globalCompositeOperation = 'lighter'; }

// ---- the moves
export const MOVES = [];
const M = (o) => MOVES.push(o);

// 1 殘月一彎: the original — he spins round and a single crescent of qi flies at the neck
const QI0 = 9.14;
M({ id: 'canyue', name: '殘月一彎', desc: '回身一斬，一彎殘月般的劍氣破空取首（原版）',
  sfx: [[8.95, (A) => A.whoosh(0.22, 400, 3200, 0.6)], [QI0 - 0.02, (A) => A.qiFly()]],
  front(S) { // the sword-qi, exactly as the scene always drew it
    const w = S.w, HIT = S.HIT; if (w < QI0) return;
    const fade = w > HIT ? 1 - clamp((w - HIT - 0.1) / 0.25) : 1; if (fade <= 0) return;
    const st = [S.HX + 30, S.GROUND - 25], V = [(S.neck[0] - st[0]) / (HIT - QI0), (S.neck[1] - st[1]) / (HIT - QI0)], ang = Math.atan2(V[1], V[0]);
    const pos = (u) => [st[0] + V[0] * (u - QI0), st[1] + V[1] * (u - QI0)], R = (u) => 9 + 9 * ease((u - QI0) / 0.08), g = S.g, Q = S.Q;
    const [x, y] = pos(w);
    if (S.sil) { crescent(g, x, y, R(w), 7, ang, '#000', 1); return; }
    g.globalCompositeOperation = Q.ink ? 'source-over' : 'lighter';
    for (let k = 12; k >= 1; k--) { const wk = w - k * 0.009; if (wk < QI0) continue; const [ax, ay] = pos(wk); crescent(g, ax, ay, R(wk) - k * 0.4, 5, ang, k > 6 ? Q.dark : Q.mid, 0.42 * (1 - k / 13) * fade); }
    crescent(g, x, y, R(w) + 2, 11, ang, Q.outer, 0.45 * fade); crescent(g, x, y, R(w) + 1, 7, ang, Q.light, 0.8 * fade);
    g.globalCompositeOperation = 'source-over'; crescent(g, x, y, R(w), 3, ang, '#ffffff', fade);
    for (let i = 0; i < 70; i++) {
      const ts = QI0 + i * 0.005, life = 0.25 + rnd(i) * 0.35, age = w - ts; if (age < 0 || age > life || ts > HIT + 0.12) continue;
      const [sx, sy] = pos(ts), off = (rnd(i + 1) - 0.5) * 2 * R(ts) * 0.9, x0 = sx + Math.cos(ang + PI / 2) * off, y0 = sy + Math.sin(ang + PI / 2) * off;
      const vx = -15 - rnd(i + 2) * 45, vy = (rnd(i + 3) - 0.5) * 40 + 10;
      g.globalAlpha = 1 - age / life; px(g, x0 + vx * age, y0 + vy * age + 30 * age * age, i % 3 ? Q.spark : '#ffffff');
    }
    g.globalAlpha = 1;
  },
  icon(g, k, Q) { I.hero(g); I.foe(g, 52, k < 0.75); const x = 18 + 34 * clamp(k / 0.7); iconGlow(g); crescent(g, x, 19, 7, 4, 0, Q.light, 0.9); crescent(g, x, 19, 6, 2, 0, '#fff', 1); },
  peek: [9.0, 9.24, ['h', 0.3], 10.75],
});

// 2 橫斷千山: one thin line of qi drawn across the whole world through his neck; the picture itself slides apart on it
const L2 = { t0: 9.15, hit: 9.24 };
function line2(S) { const [nx, ny] = S.neck, x0 = S.HX + 52, y0 = S.GROUND - 28, m = (ny - y0) / (nx - x0); return { x0, y0, m, at: (x) => y0 + (x - x0) * m }; }
M({ id: 'hengduan', name: '橫斷千山', desc: '一線劍氣橫貫天地，連畫面一併斬開', hit: L2.hit, fz: 0.6, sep: 9.62, rest: 10.3,
  impact: ['#05050a', '#f4f6ff'], flash: null, hitShake: 3,
  hero(S) { if (S.w < 9.87) swing(S, 8.97, {}, 0.06); else S.settle(9.87); },
  front(S) {
    const w = S.w, g = S.g, L = line2(S); if (w < L2.t0) return;
    const k = ease(after(w, L2.t0, L2.hit - L2.t0)), xr = lerp(L.x0, 335, k), xl = lerp(L.x0, -15, Math.min(1, k * 1.6));
    const fade = w <= L2.hit ? 1 : 1 - after(w, L2.hit, 0.5); if (fade <= 0) return;
    const th = S.t < S.HIT_R + 0.6 && w >= L2.hit ? 1 + Math.round(2 * (1 - after(S.t, S.HIT_R, 0.6))) : 1;
    if (S.sil) { pline(g, xl, L.at(xl), xr, L.at(xr), '#000'); return; }
    glow(S);
    for (let o = th + 2; o >= 1; o--) { g.globalAlpha = (o > th ? 0.22 : 0.6) * fade; pline(g, xl, L.at(xl) - o, xr, L.at(xr) - o, o > th ? S.Q.outer : S.Q.light); pline(g, xl, L.at(xl) + o, xr, L.at(xr) + o, o > th ? S.Q.outer : S.Q.light); }
    norm(S); g.globalAlpha = fade; pline(g, xl, L.at(xl), xr, L.at(xr), '#ffffff'); g.globalAlpha = 1;
    if (w < L2.hit) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(xr) - 2, Math.round(L.at(xr)) - 1, 5, 3); }   // the running point of the line
  },
  split(t, w, o) { // the picture slides apart along the line through the hit-stop, and closes again
    const k = clamp((t - o.hitR - 0.04) / 0.9); if (w < L2.hit || k <= 0 || k >= 1) return null;
    const [nx, ny] = o.neck, x0 = 92 + 52, y0 = 150 - 28, mm = (ny - y0) / (nx - x0);
    return { x0: -20, y0: y0 + (-20 - x0) * mm, x1: 340, y1: y0 + (340 - x0) * mm, d: 3.2 * Math.sin(k * PI), glow: 0.7 * (1 - k), color: '#ffffff' };
  },
  bars(t, w) { return 0.12 + 0.1 * smooth(after(w, 9.2, 0.04)) * (1 - smooth(after(w, 9.45, 0.3))); },
  sfx: [[8.96, (A) => A.whoosh(0.18, 500, 3600, 0.5)], [L2.t0, (A) => A.sweep(1.1)], [L2.hit + 0.001, (A) => A.boom(0.6)]],
  icon(g, k, Q) { const sp = k > 0.45 ? 2 * Math.sin(clamp((k - 0.45) / 0.4) * PI) : 0; I.hero(g); I.foe(g, 50, k < 0.85);
    const x = 64 * clamp(k / 0.4); g.save(); g.beginPath(); g.rect(0, 0, 64, 18); g.clip(); g.translate(sp, 0); I.foe(g, 50, k < 0.85); g.restore();
    iconGlow(g); g.globalAlpha = k > 0.9 ? 0 : 1; pline(g, 14, 20, x, 18 - x * 0.03, Q.light); pline(g, 0, 18.4, x, 18 - x * 0.03, '#fff'); g.globalAlpha = 1; },
  peek: [9.2, ['h', 0.02], ['h', 0.35], 9.75],
});
// 3 縱橫十字: a level cut and a falling cut, two bars of qi that meet at his neck in a cross of light
const X3 = { h0: 9.12, v0: 9.25, hit: 9.46 };
function crossBar(S, x, y, ang, len, fade) {
  const g = S.g;
  if (S.sil) { slab(g, x, y, ang, len, 4, '#000'); return; }
  glow(S); g.globalAlpha = 0.4 * fade; slab(g, x, y, ang, len + 4, 8, S.Q.outer); g.globalAlpha = 0.85 * fade; slab(g, x, y, ang, len + 1, 5, S.Q.light);
  norm(S); g.globalAlpha = fade; slab(g, x, y, ang, len - 2, 2, '#ffffff'); g.globalAlpha = 1;
}
M({ id: 'zongheng', name: '縱橫十字', desc: '一橫一縱兩道劍氣，交會於頸成十字光芒', hit: X3.hit, fz: 0.45, rest: 10.45,
  hero(S) {
    const w = S.w;
    if (w < 9.16) { swing(S, 8.95, {}, 0.07); return; }
    if (w < 9.22) { S.shadow(S.HX + 1, 20); S.fig({ fist: [22, 4], ang: -1.9 }); return; }
    if (w < 9.27) { const k = ease(after(w, 9.22, 0.05)), ang = lerp(-1.9, 0.9, k); S.shadow(S.HX + 2, 22);
      S.fig({ fist: [lerp(22, 27, k), lerp(4, 18, k)], ang, trail: [3, 2, 1].map((j) => [ang - j * 0.35, 0.15 * (4 - j)]) }); return; }
    if (w < 10.02) { S.shadow(S.HX + 2, 22); S.fig({ fist: [27, 18], ang: 0.9 }); return; }
    S.settle(10.02);
  },
  front(S) {
    const w = S.w, [nx, ny] = S.neck;
    if (w >= X3.h0 && w < X3.hit) { // the level bar, curving in low; the upright bar, straight and fast
      const u = (w - X3.h0) / (X3.hit - X3.h0), a = [S.HX + 34, S.GROUND - 30], c = [165, S.GROUND - 26];
      for (let j = 3; j >= 0; j--) { const uj = Math.max(0, u - j * 0.05), p = [(1 - uj) ** 2 * a[0] + 2 * (1 - uj) * uj * c[0] + uj * uj * nx, (1 - uj) ** 2 * a[1] + 2 * (1 - uj) * uj * c[1] + uj * uj * ny]; crossBar(S, p[0], p[1], 0, 18 + 16 * uj, j ? 0.25 / j : 1); }
      if (w >= X3.v0) { const v = (w - X3.v0) / (X3.hit - X3.v0);
        for (let j = 3; j >= 0; j--) { const vj = Math.max(0, v - j * 0.07), x = lerp(S.HX + 36, nx, vj), y = lerp(S.GROUND - 34, ny, vj); crossBar(S, x, y, PI / 2, 18 + 18 * vj, j ? 0.25 / j : 1); } }
    }
    if (w >= X3.hit) { // the cross of light: it turns from + to x as it fades
      const k = w > X3.hit ? 1 : clamp((S.t - S.HIT_R) / 0.45), fade = w > X3.hit ? 1 - after(w, X3.hit, 0.35) : 1; if (fade <= 0) return;
      const an = lerp(0, PI / 4, ease(k)), L = 26 + 50 * ease(k), g = S.g;
      for (const b of [an, an + PI / 2]) {
        const dx = Math.cos(b) * L, dy = Math.sin(b) * L;
        if (S.sil) { pline(g, nx - dx, ny - dy, nx + dx, ny + dy, '#000'); continue; }
        glow(S); g.globalAlpha = 0.5 * fade; slab(g, nx, ny, b, 2 * L, 5, S.Q.light); norm(S); g.globalAlpha = fade; pline(g, nx - dx, ny - dy, nx + dx, ny + dy, '#ffffff');
      }
      if (!S.sil) { g.globalAlpha = fade; disc(g, nx, ny, 3, '#ffffff'); }
      norm(S);
    }
  },
  cam(t, w) { return camHold(w, X3.hit - 0.001, 0.001, X3.hit + 0.02, 0.35, 1.45, 205, 108); },
  sfx: [[8.97, (A) => A.whoosh(0.15, 600, 3600, 0.5)], [X3.h0, (A) => A.whoosh(0.18, 900, 4200, 0.5)], [9.23, (A) => A.whoosh(0.15, 400, 2600, 0.6)], [X3.hit, (A) => A.clang(0.7)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 50, k < 0.8); const x = 18 + 30 * clamp(k / 0.5), an = k > 0.5 ? (k - 0.5) * 2 * PI / 4 : 0, L = k > 0.5 ? 6 + 10 * (k - 0.5) : 5;
    iconGlow(g); for (const b of [an, an + PI / 2]) pline(g, x - Math.cos(b) * L, 19 - Math.sin(b) * L, x + Math.cos(b) * L, 19 + Math.sin(b) * L, k > 0.5 ? '#fff' : Q.light); },
  peek: [9.2, 9.4, ['h', 0.3], 10.2],
});

// 4 三疊月浪: three crescents in a breath, high, low and straight; the third takes the head
const T4 = { launch: [9.10, 9.19, 9.28], arrive: [9.30, 9.40, 9.50], R: [11, 14, 21], bend: [-38, 30, 0] };
function wave4(S, j, w) {
  const a = [S.HX + 30, S.GROUND - 25], [nx, ny] = S.neck, c = [(a[0] + nx) / 2, (a[1] + ny) / 2 + T4.bend[j]], L0 = T4.launch[j], L1 = T4.arrive[j];
  const u = (w - L0) / (L1 - L0), at = (v) => [(1 - v) ** 2 * a[0] + 2 * (1 - v) * v * c[0] + v * v * nx, (1 - v) ** 2 * a[1] + 2 * (1 - v) * v * c[1] + v * v * ny];
  return { u, at, ang: (v) => { const p = at(v), q = at(v + 0.02); return Math.atan2(q[1] - p[1], q[0] - p[0]); } };
}
M({ id: 'sandie', name: '三疊月浪', desc: '連環三斬，三道劍氣高低錯落，一浪疊一浪', hit: 9.5, fz: 0.38, rest: 10.48,
  hero(S) {
    const w = S.w, seq = [[9.02, 0], [9.07, 1], [9.12, 2], [9.16, 1], [9.21, 2], [9.25, 1], [9.30, 2]];
    if (w >= 10.05) { S.settle(10.05); return; }
    let i = 3; for (const [e, f] of seq) if (w < e) { i = f; break; }
    S.shadow(S.HX + (i >= 2 ? 4 : 1), i >= 2 ? 30 : 20); S.atk(i);
    for (const L of T4.launch) if (w >= L - 0.03 && w < L + 0.02) smearArc(S, S.HX + 4, S.GROUND - 22, -0.12, 28);
  },
  front(S) {
    const w = S.w;
    for (let j = 0; j < 3; j++) {
      const W4 = wave4(S, j, w), last = j === 2; if (W4.u < 0) continue;
      const past = W4.u > 1; if (last && past) continue; if (!last && W4.u > 1.45) continue;
      const fade = past ? 1 - (W4.u - 1) / 0.45 : 1, R = T4.R[j] * (0.6 + 0.4 * ease(W4.u * 3));
      for (let k = 6; k >= 1; k--) { const v = W4.u - k * 0.05; if (v < 0) continue; const [x, y] = W4.at(v); if (!S.sil) { glow(S); crescent(S.g, x, y, R - k * 0.6, 4, W4.ang(v), k > 3 ? S.Q.dark : S.Q.mid, 0.35 * (1 - k / 7) * fade); norm(S); } }
      const [x, y] = W4.at(W4.u); qiCres(S, x, y, R, W4.ang(W4.u), fade, S.Q, last ? 7 : 6);
    }
    for (let j = 0; j < 2; j++) { const age = w - T4.arrive[j]; burst(S, S.neck[0], S.neck[1], age, 18, 40 + j * 31, 110, 0.35); if (age >= 0 && age < 0.06 && !S.sil) { glow(S); ring(S.g, S.neck[0], S.neck[1], 4 + age * 160, '#ffffff', 1); norm(S); } }
  },
  cam(t, w) { const k = smooth(after(w, 9.1, 0.4)) * (1 - smooth(after(w, 9.52, 0.35))); return k > 0 ? { z: 1 + 0.22 * k, fx: lerp(160, 172, k), fy: lerp(90, 108, k) } : null; },
  shake(t, w) { let a = 0; for (const h of T4.arrive.slice(0, 2)) if (w >= h && w < h + 0.15) a = Math.max(a, 2 * (1 - (w - h) / 0.15)); return a; },
  sfx: [[8.97, (A) => A.whoosh(0.12, 600, 3000, 0.4)], ...T4.launch.map((L, j) => [L - 0.01, (A) => A.whoosh(0.16, 700 + j * 300, 4200, 0.45 + j * 0.1)]), [T4.arrive[0], (A) => A.clang(0.35)], [T4.arrive[1], (A) => A.clang(0.45)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 52, k < 0.85); iconGlow(g); for (let j = 0; j < 3; j++) { const u = clamp((k - j * 0.15) / 0.5); if (u <= 0 || u >= 1) continue; crescent(g, 18 + 32 * u, 19 + [-5, 5, 0][j] * Math.sin(u * PI), 4 + j * 1.5, 3, 0, Q.light, 1); } },
  peek: [9.14, 9.33, ['h', 0.3], 10.3],
});

// 5 影過無聲: he crouches, is gone, is standing past the opponent; he lays the blade back on his shoulder, and only then
// does the cut appear (居合)
const T5 = { d0: 9.15, d1: 9.21, sheath: 9.42, hit: 9.92, X: 276 };
M({ id: 'yingguo', name: '影過無聲', desc: '身影一閃已在敵後，收劍之時，傷痕方現', hit: T5.hit, fz: 0.35, sep: 10.22, rest: T5.hit, endX: T5.X, behind: true, headDir: -1,
  slow: [[T5.d0, 0.3, 0.2]], impact: ['#05050a', '#f4f6ff'], flash: '#ffffff', settleSfx: false,
  hero(S) {
    const w = S.w, Q = S.Q;
    if (w < T5.d0) { S.shadow(S.HX + 1, 22); const r = S.fig({ y: 2, fist: [22, 20], ang: PI - 0.3 });   // the stance: hand on the hilt, blade low behind
      if (r && !S.sil && w > 9.02) { const k = Math.sin(after(w, 9.02, 0.13) * PI); S.g.globalAlpha = k; S.g.fillStyle = '#fff'; S.g.fillRect(r.fx - 3, r.fy, 7, 1); S.g.fillRect(r.fx, r.fy - 3, 1, 7); norm(S); }
      return; }
    if (w < T5.d1) { // the dash: streak, afterimages
      const k = after(w, T5.d0, T5.d1 - T5.d0), x = lerp(S.HX, T5.X, ease(k));
      if (!S.sil) for (let j = 5; j >= 1; j--) { const xj = lerp(S.HX, T5.X, ease(k - j * 0.09)); if (k - j * 0.09 > 0) S.atk(3, { x: xj, tint: Q.light, alpha: 0.12 * (6 - j) }); }
      S.atk(3, { x }); return;
    }
    S.shadow(T5.X + 1, 22);
    if (w < T5.sheath) { S.fig({ x: T5.X, fist: [26, 16], ang: 0.5 }); return; }
    const k = smooth(after(w, T5.sheath, T5.hit - T5.sheath - 0.04)), ang = lerp(0.5, S.SH, k);
    S.fig({ x: T5.X, fist: [lerp(26, 24, k), lerp(16, 11, k)], ang, trail: k > 0 && k < 1 ? [3, 2, 1].map((j) => [lerp(0.5, S.SH, smooth(k - j * 0.05)), 0.1 * (4 - j)]) : null });
  },
  front(S) {
    const w = S.w, g = S.g, y = S.GROUND - 24;
    if (w >= T5.d0 && w < T5.hit + 0.5) { // the streak he left, hanging in the air
      const k = after(w, T5.d0, T5.d1 - T5.d0), x1 = lerp(S.HX + 20, T5.X - 10, ease(k)), fade = 1 - after(w, T5.d1 + 0.05, 0.5);
      if (fade > 0 && !S.sil) { glow(S); g.globalAlpha = 0.5 * fade; g.fillStyle = S.Q.light; g.fillRect(S.HX + 20, y - 1, x1 - S.HX - 20, 3); g.globalAlpha = fade; g.fillStyle = '#ffffff'; g.fillRect(S.HX + 20, y, x1 - S.HX - 20, 1); norm(S); }
    }
    if (w >= T5.hit) { // the cut, appearing at last: one long diagonal through him
      const fade = w > T5.hit ? 1 - after(w, T5.hit, 0.45) : 1, [nx, ny] = S.neck;
      slashLine(S, nx - 44, ny - 16, nx + 50, ny + 18, fade);
    }
  },
  cam(t, w) { return camHold(w, 9.24, 0.35, T5.hit + 0.05, 0.4, 1.3, 232, 112); },
  bars(t, w) { return 0.12 + 0.07 * smooth(after(w, 9.22, 0.3)) * (1 - smooth(after(w, T5.hit + 0.1, 0.4))); },
  dark(t, w) { return 0.16 * smooth(after(w, 9.22, 0.3)) * (1 - after(w, T5.hit, 0.05)); },
  sfx: [[8.97, (A) => A.click()], [T5.d0, (A) => A.whoosh(0.1, 1500, 6000, 0.8)], [T5.d0 + 0.002, (A) => A.shing()], [T5.hit, (A) => A.click()]],
  icon(g, k, Q) { const x = k < 0.25 ? 12 : k < 0.35 ? lerp(12, 56, (k - 0.25) / 0.1) : 56; I.foe(g, 40, k < 0.8); I.hero(g, x);
    if (k > 0.25 && k < 0.7) { iconGlow(g); g.fillStyle = Q.light; g.fillRect(14, 22, x - 16, 1); }
    if (k > 0.65 && k < 0.85) { iconGlow(g); pline(g, 32, 14, 48, 26, '#fff'); } },
  peek: [9.08, 9.19, 9.6, ['h', 0.04]],
});

// 6 流星墜地: a leap and a somersault, the blade brought down into the earth; the shock runs along the ground and
// bursts up under him
const T6 = { jump: 9.05, land: 9.42, X: 150, hit: 9.5, back: 10.15, home: 10.5 };
const tip6 = () => T6.X - 12 + 27 + Math.cos(1.1) * 34;   // where his blade bites the earth
M({ id: 'zhuixing', name: '流星墜地', desc: '騰空翻身，挾劍如流星墜地，地裂劍氣自下而上', hit: T6.hit, fz: 0.42, rest: T6.home + 0.02,
  hero(S) {
    const w = S.w;
    if (w < T6.jump) { S.shadow(S.HX + 1, 22); S.fig({ y: 2, fist: [22, 5], ang: -2.45 }); return; }
    if (w < T6.land) {
      const u = after(w, T6.jump, T6.land - T6.jump), x = lerp(S.HX, T6.X, smooth(u)), y = -62 * 4 * u * (1 - u) * (u < 0.5 ? 1 : 1);
      const rot = TAU * smooth(after(w, 9.12, 0.2)); S.shadow(x + 1, 20 - 10 * Math.sin(u * PI), 0.3);
      if (w < 9.36) { S.fig({ x, y, fist: [22, 5], ang: -2.45, rot, clip: false }); return; }
      const k = ease(after(w, 9.36, 0.06)); S.fig({ x, y, fist: [lerp(22, 27, k), lerp(4, 19, k)], ang: lerp(-1.8, 1.1, k), clip: false, trail: [[lerp(-1.8, 1.1, k) - 0.4, 0.3], [lerp(-1.8, 1.1, k) - 0.8, 0.15]] }); return;
    }
    if (w < T6.back) { S.shadow(T6.X + 1, 24); S.fig({ x: T6.X, y: 2, fist: [27, 19], ang: 1.1 }); return; }
    const u = after(w, T6.back, T6.home - T6.back), x = lerp(T6.X, S.HX, smooth(u)), y = -34 * 4 * u * (1 - u);
    S.shadow(x + 1, 20, 0.3); S.fig({ x, y, fist: [24, 11], ang: S.SH, rot: -TAU * smooth(after(w, T6.back + 0.05, 0.25)), clip: false });
  },
  back(S) { // the crack in the earth
    const w = S.w, g = S.g; if (w < T6.land) return;
    const x0 = tip6(S), cx = Math.min(S.SX + 8, x0 + (w - T6.land) * 560), fade = 1 - after(w, 10.6, 0.8); if (fade <= 0) return;
    g.globalAlpha = fade; let y = S.GROUND;
    for (let x = x0; x < cx; x++) { y = S.GROUND + Math.round((rnd(Math.floor(x / 3)) - 0.5) * 2); px(g, x, y, '#05060a'); if (rnd(x + 7) < 0.3) px(g, x, y - 1, '#05060a'); }
    norm(S);
  },
  front(S) {
    const w = S.w, g = S.g, Q = S.Q; if (w < T6.land) return;
    const x0 = tip6(S), age = w - T6.land, cx = x0 + age * 560;
    // the wave: pillars of qi rising along the ground behind its crest
    if (w < T6.hit + 0.3 && !S.sil) {
      glow(S);
      for (let x = Math.round(x0); x < Math.min(cx, S.SX + 6); x++) {
        const d = cx - x, h = Math.round(16 * Math.exp(-d / 12) * (0.6 + 0.4 * rnd(x + Math.floor(w * 40))) * (1 - after(w, T6.hit, 0.3)));
        if (h <= 0) continue; g.globalAlpha = 0.8; g.fillStyle = Q.light; g.fillRect(x, S.GROUND - h, 1, h); g.globalAlpha = 0.9; g.fillStyle = '#fff'; g.fillRect(x, S.GROUND - Math.round(h * 0.5), 1, Math.round(h * 0.5));
      }
      norm(S);
    }
    // rocks thrown up at the slam
    if (!S.sil) for (let i = 0; i < 18; i++) { const vx = (rnd(i + 3) - 0.3) * 90, vy = -60 - rnd(i + 5) * 90, a2 = age; const y = S.GROUND - 2 + vy * a2 + 260 * a2 * a2; if (y > S.GROUND) continue; g.fillStyle = i % 3 ? '#3a4050' : '#6a7488'; g.fillRect(Math.round(x0 + vx * a2), Math.round(y), i % 4 ? 1 : 2, i % 4 ? 1 : 2); }
    // the eruption under the opponent
    if (w >= T6.hit) {
      const k = w > T6.hit ? after(w, T6.hit, 0.4) : clamp((S.t - S.HIT_R) / 0.4) * 0.3, fade = 1 - k; if (fade <= 0) return;
      qiCres(S, S.SX - 8, S.GROUND - 24 - 10 * k, 26, -PI / 2, fade, Q, 8, 0.5);
      if (!S.sil) { glow(S); g.globalAlpha = 0.5 * fade; g.fillStyle = Q.light; g.fillRect(S.SX - 12, 0, 9, S.GROUND); g.globalAlpha = 0.8 * fade; g.fillStyle = '#fff'; g.fillRect(S.SX - 9, 0, 3, S.GROUND); norm(S); }
    }
  },
  cam(t, w) {
    if (w < 8.98 || w >= T6.land) return null;
    const u = after(w, T6.jump, T6.land - T6.jump), y = -62 * 4 * u * (1 - u), k = smooth(after(w, 8.98, 0.1));
    return { z: lerp(1, 1.3, k), fx: lerp(160, S6X(u) + 40, k), fy: lerp(90, 100 + y * 0.55, k) };
  },
  shake(t, w) { return w >= T6.land && w < T6.land + 0.3 ? 5 * (1 - (w - T6.land) / 0.3) : 0; },
  sfx: [[8.97, (A) => A.whoosh(0.1, 300, 1400, 0.4)], [T6.jump, (A) => A.whoosh(0.35, 200, 1400, 0.5)], [9.36, (A) => A.whoosh(0.08, 900, 5000, 0.6)], [T6.land, (A) => A.boom(0.9)], [T6.land + 0.01, (A) => A.rumble(1.0, 0.4)], [T6.back, (A) => A.whoosh(0.3, 300, 1600, 0.35)]],
  settleSfx: false,
  icon(g, k, Q) { I.foe(g, 52, k < 0.85); const u = clamp(k / 0.4), x = k < 0.4 ? lerp(10, 34, u) : 34, y = k < 0.4 ? -14 * 4 * u * (1 - u) : 0; g.save(); g.translate(0, y); I.hero(g, x); g.restore();
    if (k >= 0.4 && k < 0.8) { iconGlow(g); const cx = 38 + (k - 0.4) * 60; for (let xx = 38; xx < Math.min(cx, 52); xx++) { const h = Math.round(6 * Math.exp(-(cx - xx) / 4)); g.fillStyle = Q.light; g.fillRect(xx, 28 - h, 1, h); } } },
  peek: [9.2, 9.44, ['h', 0.3], 10.3],
});
const S6X = (u) => lerp(92, T6.X, smooth(u));

// 7 回風飛劍: he throws the blade; it whirls through the neck, swings wide round the sky and comes back to his hand
const T7 = { throw: 9.1, hit: 9.3, catch: 10.06 };
const P7 = (S) => [[T7.throw, S.HX + 22, S.GROUND - 34], [9.2, 172, S.GROUND - 40], [T7.hit, S.neck[0] + 2, S.neck[1]], [9.42, 276, 90], [9.55, 296, 52], [9.70, 242, 24], [9.85, 160, 28], [9.97, 118, 62], [T7.catch, S.HX + 14, S.GROUND - 33]];
M({ id: 'huifeng', name: '回風飛劍', desc: '擲劍如輪，穿頸而過，繞天一周復歸掌中', hit: T7.hit, fz: 0.4, rest: T7.catch + 0.3,
  hero(S) {
    const w = S.w;
    if (w < T7.throw) { S.shadow(S.HX + 1, 22); S.atk(w < 9.02 ? 0 : 1); return; }
    S.shadow(S.HX + 2, 22);
    if (w < 9.6) { S.fig({ fist: [28, 13], ang: -0.2, blade: false }); return; }
    if (w < T7.catch) { S.fig({ fist: [26, 10], ang: -0.6, blade: false }); return; }
    const k = ease(after(w, T7.catch, 0.3)), ang = lerp(-0.6, S.SH, k);
    S.fig({ fist: [lerp(26, 24, k), lerp(10, 11, k)], ang, trail: k < 1 ? [[ang + 0.3, 0.2], [ang + 0.6, 0.1]] : null });
  },
  front(S) {
    const w = S.w, g = S.g; if (w < T7.throw || w >= T7.catch) return;
    const P = P7(S), L = S.B.len + (S.B.shaft || 0), spin = (u) => u * 38;
    if (!S.sil) for (let j = 10; j >= 1; j--) { const wj = w - j * 0.012; if (wj < T7.throw) continue; const [x, y] = path(P, wj); glow(S); g.globalAlpha = 0.5 * (1 - j / 11); disc(g, x, y, 1.5, S.Q.light); g.globalAlpha = 0.12 * (1 - j / 11); ring(g, x, y, L / 2, S.Q.light, 0.9); norm(S); }
    const [x, y] = path(P, w);
    if (!S.sil) { glow(S); g.globalAlpha = 0.35; ring(g, x, y, L / 2 + 1, S.Q.outer, 0.9); g.globalAlpha = 0.5; ring(g, x, y, L / 2 - 1, S.Q.light, 0.9); norm(S); }
    bladeMid(S, x, y, spin(w));
  },
  sfx: [[8.97, (A) => A.whoosh(0.15, 500, 2600, 0.4)], [T7.throw, (A) => A.spinBlade(0.95)], [T7.catch, (A) => { A.click(); A.shing(); }]],
  settleSfx: false,
  icon(g, k, Q) { I.hero(g); I.foe(g, 48, k < 0.8); const an = k * TAU, x = 32 + Math.cos(an + PI) * 18, y = 15 + Math.sin(an + PI) * 9; iconGlow(g); ring(g, x, y, 3, Q.light, 0.9); pline(g, x - Math.cos(an * 6) * 3, y - Math.sin(an * 6) * 3, x + Math.cos(an * 6) * 3, y + Math.sin(an * 6) * 3, '#fff'); },
  peek: [9.2, ['h', 0.05], 9.62, 9.9],
});

// 8 劍雨天傾: he points his blade at the sky; a ring of runes opens over the opponent and spectral swords rain down,
// the last and greatest plunging through his neck
const T8 = { up: 9.12, sig: 9.06, rain0: 9.12, big0: 9.46, hit: 9.55, lower: 9.62 };
const SW8 = Array.from({ length: 14 }, (_, i) => ({ dx: (i % 2 ? 1 : -1) * (12 + rnd(i * 3 + 1) * 42), t: 9.12 + i * 0.024 + rnd(i + 8) * 0.01, len: 16 + Math.round(rnd(i + 4) * 6), tilt: (rnd(i + 2) - 0.5) * 0.25 }));
M({ id: 'jianyu', name: '劍雨天傾', desc: '舉劍指天，劍陣開於頭頂，萬點劍影傾盆而下', hit: T8.hit, fz: 0.45, rest: 9.95,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 1, 22);
    if (w < T8.up) { const k = ease(after(w, 8.95, T8.up - 8.95)); S.fig({ fist: [lerp(24, 23, k), lerp(11, 3, k)], ang: lerp(S.SH, -PI / 2, k), shine: w > 9.05 ? (w - 9.05) / 0.07 : -1 }); return; }
    if (w < T8.lower) { S.fig({ fist: [23, 3], ang: -PI / 2 }); return; }
    const k = ease(after(w, T8.lower, 0.3)), ang = lerp(-PI / 2, S.SH, k);
    S.fig({ fist: [lerp(23, 24, k), lerp(3, 11, k)], ang, trail: k < 1 ? [[ang + 0.25, 0.2], [ang + 0.5, 0.1]] : null });
  },
  back(S) { // the rune ring in the sky
    const w = S.w, g = S.g, cx = S.SX - 6, cy = 26; if (w < T8.sig || w > 10.0) return;
    const k = ease(after(w, T8.sig, 0.16)), fade = 1 - after(w, 9.62, 0.3), r = 34 * k; glow(S);
    g.globalAlpha = 0.7 * fade; ring(g, cx, cy, r, S.Q.light, 0.3); g.globalAlpha = 0.45 * fade; ring(g, cx, cy, r * 0.66, S.Q.mid, 0.3);
    for (let i = 0; i < 10; i++) { const an = i * TAU / 10 + w * 2; g.globalAlpha = 0.8 * fade; pline(g, cx + Math.cos(an) * r * 0.7, cy + Math.sin(an) * r * 0.21, cx + Math.cos(an) * r * 0.95, cy + Math.sin(an) * r * 0.285, S.Q.light); }
    g.globalAlpha = 0.25 * fade; disc(g, cx, cy, r * 0.6, S.Q.outer, 0.3); norm(S);
  },
  front(S) {
    const w = S.w, g = S.g, G = S.GROUND, cx = S.SX - 6;
    for (const s of SW8) { // the small swords: fall, stick in the earth, fade
      if (w < s.t) continue; const u = (w - s.t) / 0.13, x = cx + s.dx, ang = PI / 2 + s.tilt, fade = 1 - after(w, 9.95, 0.45); if (fade <= 0) continue;
      const tipY = lerp(30, G + 3, easeIn(Math.min(1, u))), fy = tipY - Math.sin(ang) * s.len, fx = x - Math.cos(ang) * s.len;
      g.save(); g.beginPath(); g.rect(-50, -50, 500, G + 51); g.clip(); ghostBlade(S, fx, fy, ang, s.len, (u < 1 ? 1 : 0.85) * fade, 1); g.restore();
      if (u >= 1) burst(S, x, G - 1, w - s.t - 0.13, 6, s.t * 100, 50, 0.25);
    }
    if (w >= T8.big0) { // the great sword, slanting down through his neck into the ground behind him
      const a = [150, -30], b = [252, G + 4], [nx, ny] = S.neck, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = 46, hitU = (ny - a[1]) / (b[1] - a[1]);
      const u = w <= T8.hit ? hitU * after(w, T8.big0, T8.hit - T8.big0) : Math.min(1, hitU + (w - T8.hit) / 0.03 * (1 - hitU)), fade = 1 - after(w, 10.2, 0.4); if (fade <= 0) return;
      const tx = lerp(a[0], b[0], u), ty = lerp(a[1], b[1], u);
      g.save(); g.beginPath(); g.rect(-50, -50, 500, G + 51); g.clip(); ghostBlade(S, tx - Math.cos(ang) * len, ty - Math.sin(ang) * len, ang, len, fade, 3); g.restore();
      if (w < T8.hit + 0.05 && !S.sil) { glow(S); for (let j = 1; j < 6; j++) { g.globalAlpha = 0.18 * (6 - j) / 5; pline(g, tx - Math.cos(ang) * (len + j * 9), ty - Math.sin(ang) * (len + j * 9), tx - Math.cos(ang) * len, ty - Math.sin(ang) * len, S.Q.light); } norm(S); }
      if (w >= T8.hit) burst(S, b[0], G - 1, w - T8.hit - 0.03, 22, 777, 120, 0.5);
    }
  },
  cam(t, w) { const k = smooth(after(w, 8.98, 0.22)) * (1 - smooth(after(w, 9.4, 0.12))); return k > 0 ? { z: 1 + 0.2 * k, fx: lerp(160, 175, k), fy: lerp(90, 70, k) } : null; },
  sfx: [[8.97, (A) => A.rise(0.3, 600, 2400, 0.05)], [9.06, (A) => A.shing()], [9.08, (A) => A.shimmer(6, 1100)], ...SW8.map((s) => [s.t + 0.13, (A) => A.tick(0.22)]), [T8.big0, (A) => A.whoosh(0.12, 800, 5000, 0.7)], [T8.hit, (A) => A.boom(0.5)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 46, k < 0.85); iconGlow(g); for (let i = 0; i < 6; i++) { const u = clamp((k - i * 0.08) / 0.25), x = 34 + i * 4 + (i % 2) * 2, y = lerp(0, 27, u); if (u > 0) pline(g, x, y - 5, x, y, i === 5 ? '#fff' : Q.light); } },
  peek: [9.1, 9.4, ['h', 0.3], 10.2],
});

// 9 八荒劍陣: eight spectral blades open in a ring round his neck, wheel, and close on it all at once
const T9 = { open: 9.06, tight: 9.24, close: 9.45, hit: 9.53 };
M({ id: 'bahuang', name: '八荒劍陣', desc: '劍指一點，八柄虛劍環身成陣，旋轉合圍', hit: T9.hit, fz: 0.42, rest: 10.28,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 2, 22);
    if (w < 9.02) { S.atk(0); return; }
    if (w < 9.95) { S.fig({ fist: [27, 14], ang: -0.18, shine: w > 9.04 && w < 9.3 ? (w - 9.04) / 0.26 : -1 }); return; }
    const k = ease(after(w, 9.95, 0.3)), ang = lerp(-0.18, S.SH, k); S.fig({ fist: [lerp(27, 24, k), lerp(14, 11, k)], ang, trail: k < 1 ? [[ang + 0.3, 0.2], [ang + 0.6, 0.1]] : null });
  },
  back(S) { // the array drawn on the ground under him
    const w = S.w, g = S.g; if (w < T9.open || S.sil) return; const k = ease(after(w, T9.open, 0.2)), fade = 1 - after(w, T9.hit, 0.6); if (fade <= 0) return;
    glow(S); g.globalAlpha = 0.5 * fade; ring(g, S.SX - 6, S.GROUND, 36 * k, S.Q.light, 0.18); g.globalAlpha = 0.3 * fade; ring(g, S.SX - 6, S.GROUND, 26 * k, S.Q.mid, 0.18);
    for (let i = 0; i < 8; i++) { const an = i * TAU / 8 - w * 1.5; g.globalAlpha = 0.7 * fade; px(g, S.SX - 6 + Math.cos(an) * 31 * k, S.GROUND + Math.sin(an) * 31 * k * 0.18, '#ffffff'); }
    norm(S);
  },
  front(S) {
    const w = S.w, g = S.g, [nx, ny] = S.neck; if (w < T9.open) return;
    if (w < T9.hit) {
      const r = w < T9.tight ? 34 * ease(after(w, T9.open, T9.tight - T9.open)) : w < T9.close ? lerp(34, 30, after(w, T9.tight, T9.close - T9.tight)) : lerp(30, 3, easeIn(after(w, T9.close, T9.hit - T9.close)));
      const spin = (w - T9.open) * 2.2 + Math.pow(Math.max(0, w - T9.tight), 2) * 30, len = 15;
      const blades = [];
      for (let j = 0; j < 8; j++) { const th = j * TAU / 8 + spin, x = nx + Math.cos(th) * r, y = ny + Math.sin(th) * r * 0.62; blades.push([th, x, y]); }
      blades.sort((p, q) => Math.sin(p[0]) - Math.sin(q[0]));   // the far ones first
      for (const [th, x, y] of blades) {
        const ang = Math.atan2(ny - y, nx - x), al = (w < T9.open + 0.1 ? (rnd(Math.floor(w * 60) + th * 10) > 0.4 ? 0.9 : 0.3) : 1) * (0.75 + 0.25 * Math.sin(th));
        ghostBlade(S, x - Math.cos(ang) * len, y - Math.sin(ang) * len, ang, len, al, 2);
      }
    } else {
      const k = w > T9.hit ? 1 : clamp((S.t - S.HIT_R) / 0.42), fade = 1 - after(w, T9.hit, 0.3); if (fade <= 0) return;
      for (let j = 0; j < 8; j++) { const an = j * TAU / 8 + PI / 8, L = 8 + 46 * ease(k); slashLine(S, nx + Math.cos(an) * 4, ny + Math.sin(an) * 4, nx + Math.cos(an) * L, ny + Math.sin(an) * L * 0.8, fade); }
      if (!S.sil) { glow(S); g.globalAlpha = fade; ring(g, nx, ny, 6 + 30 * ease(k), S.Q.light, 0.8); norm(S); }
    }
  },
  hitShake: 6,
  sfx: [[8.97, (A) => A.whoosh(0.12, 600, 3000, 0.4)], [T9.open, (A) => A.shimmer(8, 990)], [T9.tight, (A) => A.whirl(0.3, 0.3)], [T9.close - 0.02, (A) => A.whoosh(0.1, 1200, 5000, 0.6)], [T9.hit, (A) => A.clang(0.8)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 46, k < 0.85); const r = k < 0.6 ? 12 : lerp(12, 1, (k - 0.6) / 0.2); if (k > 0.8) return; iconGlow(g);
    for (let j = 0; j < 8; j++) { const th = j * TAU / 8 + k * 5, x = 45 + Math.cos(th) * r, y = 18 + Math.sin(th) * r * 0.6, a = Math.atan2(18 - y, 45 - x); pline(g, x, y, x - Math.cos(a) * 4, y - Math.sin(a) * 4, j % 2 ? Q.light : '#fff'); } },
  peek: [9.15, 9.47, ['h', 0.3], 10.2],
});

// 10 潛龍騰淵: the qi leaves his blade as a dragon: it coils up round him, climbs, and dives on the opponent
const T10 = { born: 9.12, hit: 9.86 };
const P10 = (S) => [[T10.born, S.HX + 34, S.GROUND - 36], [9.22, 160, 84], [9.32, 146, 52], [9.42, 108, 44], [9.50, 80, 66], [9.58, 98, 94], [9.66, 148, 74], [9.74, 190, 44], [9.80, 214, 60], [T10.hit, S.neck[0], S.neck[1]]];
M({ id: 'qianlong', name: '潛龍騰淵', desc: '劍氣化龍，盤身而起，騰空回首一口吞敵', hit: T10.hit, fz: 0.5, rest: 10.5,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 3, 26);
    if (w < 9.16) { swing(S, 8.95, {}, 0.07); return; }
    if (w < 10.2) { S.fig({ fist: [26, 8], ang: -0.9 }); return; }
    const k = ease(after(w, 10.2, 0.3)), ang = lerp(-0.9, S.SH, k); S.fig({ fist: [lerp(26, 24, k), lerp(8, 11, k)], ang, trail: k < 1 ? [[ang + 0.3, 0.2], [ang + 0.6, 0.1]] : null });
  },
  over(S) { dragon(S); },
  front(S) { if (S.sil) dragon(S); },
  dark(t, w) { return 0.14 * smooth(after(w, 9.1, 0.15)) * (1 - after(w, 9.95, 0.4)); },
  sfx: [[8.97, (A) => A.whoosh(0.15, 400, 2600, 0.45)], [T10.born - 0.02, (A) => A.growl(0.85)], [9.78, (A) => A.whoosh(0.12, 700, 4000, 0.6)], [T10.hit, (A) => A.boom(0.6)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 52, k < 0.85); iconGlow(g); for (let i = 12; i >= 0; i--) { const u = k - i * 0.025; if (u < 0 || u > 0.8) continue; const x = 14 + u * 48, y = 16 + Math.sin(u * 14) * 7 * (1 - u); disc(g, x, y, i === 0 ? 2 : 1.2, i === 0 ? '#fff' : Q.light); } },
  peek: [9.3, 9.6, ['h', 0.3], 10.3],
});
function dragon(S) {
  const w = S.w, g = S.g, Q = S.Q, P = P10(S); if (w < T10.born) return;
  const after_ = w - T10.hit, N = 34;
  if (after_ > 0) { // it bursts into sparks
    if (S.sil || after_ > 0.5) return;
    glow(S); for (let k = 0; k < N; k += 1) { const wk = Math.max(T10.born, T10.hit - k * 0.011), [x, y] = path(P, wk), an = rnd(k + 5) * TAU, sp = 40 + rnd(k) * 70;
      g.globalAlpha = 1 - after_ / 0.5; disc(g, x + Math.cos(an) * sp * after_, y + Math.sin(an) * sp * after_ + 40 * after_ * after_, 1.5 * (1 - after_ / 0.5), k % 3 ? Q.light : '#fff'); }
    norm(S); return;
  }
  const seg = [];
  for (let k = 0; k <= N; k++) { const wk = w - k * 0.011; if (wk < T10.born) break; seg.push([...path(P, wk), k]); }
  const head = seg[0], nxt = path(P, w - 0.008), dir = Math.atan2(head[1] - nxt[1], head[0] - nxt[0]);
  for (let i = seg.length - 1; i >= 1; i--) { // the body, tail first
    const [x, y, k] = seg[i], r = lerp(4.2, 0.8, k / N);
    if (S.sil) { disc(g, x, y, r, '#000'); continue; }
    glow(S); g.globalAlpha = 0.5; disc(g, x, y, r + 1, Q.outer); g.globalAlpha = 0.9; disc(g, x, y, r, Q.mid); disc(g, x, y, Math.max(0.5, r - 1.5), Q.light);
    if (k % 6 === 3 && i > 1) { const [px0, py0] = seg[i - 1], an = Math.atan2(y - py0, x - px0) + PI / 2; g.globalAlpha = 0.8; pline(g, x, y, x + Math.cos(an) * (r + 3), y + Math.sin(an) * (r + 3), Q.light); }
    norm(S); if (k % 2 === 0 && r > 1.5) px(g, x, y, '#ffffff');
  }
  // the head: a snout, an open jaw, horns streaming back, whiskers, an eye
  const [hx, hy] = head, ca = Math.cos(dir), sa = Math.sin(dir), P2 = (u, v) => [hx + ca * u - sa * v, hy + sa * u + ca * v];
  if (S.sil) { disc(g, hx, hy, 5, '#000'); const [sx, sy] = P2(5, 0); disc(g, sx, sy, 3, '#000'); return; }
  glow(S); g.globalAlpha = 0.5; disc(g, hx, hy, 7, Q.outer); g.globalAlpha = 1; disc(g, hx, hy, 5, Q.mid); disc(g, hx, hy, 3.5, Q.light);
  const [sx, sy] = P2(5, -1); disc(g, sx, sy, 2.5, Q.light);
  for (let u = 3; u <= 10; u++) { const o = 1 + (u - 3) * 0.5; const [ax, ay] = P2(u, -1 - o * 0.3), [bx, by] = P2(u - 1, 2 + o * 0.5); px(g, ax, ay, '#ffffff'); px(g, bx, by, Q.light); }   // the jaws
  for (const side of [-1, 1]) { const [h0x, h0y] = P2(-2, side * 3), [h1x, h1y] = P2(-10, side * 7 - 4); pline(g, h0x, h0y, h1x, h1y, Q.spark); }                  // horns
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) { const [wx, wy] = P2(4 - i * 1.5, side * (2 + i * 0.4) + Math.sin(S.a * 8 + i * 0.7) * 1.2); g.globalAlpha = 1 - i / 10; px(g, wx, wy, Q.light); }
  norm(S); const [ex, ey] = P2(1, -2); px(g, ex, ey, '#ffffff'); px(g, ex + 1, ey, Q.flash || '#ff3040');
}

// 11 雷鳴九天: he raises the blade to the storm; lightning strikes it, and he throws the lightning at the opponent
const T11 = { up: 9.1, strike: 9.15, cut: 9.38, hit: 9.44 };
const LZ = { core: '#ffffff', inner: '#e8f4ff', glow: '#9fd0ff', outer: '#4a7aff' };
function storm(S, sil) {
  const w = S.w, g = S.g, tip = [S.HX - 12 + 23, S.GROUND - 43 + 3 - (S.B.len + (S.B.shaft || 0))];
  const bolt1 = (pts, k, wide) => { if (sil) { bolt(g, pts, '#000', 2); return; } glow(S); g.globalAlpha = 0.45 * k; for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]]) bolt(g, pts.map(([x, y]) => [x + dx, y + dy]), S.Q.light); g.globalAlpha = 0.6 * k; bolt(g, pts.map(([x, y]) => [x - 2, y]), LZ.outer); norm(S); g.globalAlpha = k; bolt(g, pts, LZ.core, wide ? 2 : 1); g.globalAlpha = 1; };
  if (w >= T11.strike && w < T11.strike + 0.12) { // from the sky into his blade, flickering
    const ph = Math.floor((w - T11.strike) / 0.03), seed = 31 + ph * 13, pts = boltPath(tip[0] + 18, -20, tip[0], tip[1], seed, 9, 12);
    bolt1(pts, ph % 2 ? 0.6 : 1, true);
    const br = boltPath(pts[5][0], pts[5][1], pts[5][0] - 22, pts[5][1] + 26, seed + 3, 4, 6); bolt1(br, 0.6, false);
  }
  if (w >= T11.strike && w < T11.cut + 0.04 && !sil) { // crackling on the blade
    const ph = Math.floor(w * 40); glow(S);
    for (let i = 0; i < 3; i++) { const s0 = rnd(ph + i * 7) * 30, x = tip[0] + (rnd(ph + i) - 0.5) * 6, y = tip[1] + s0; bolt(g, boltPath(x, y, x + (rnd(ph + i + 3) - 0.5) * 14, y + 6, ph + i, 3, 4), i ? S.Q.light : LZ.core); }
    norm(S);
  }
  if (w >= T11.cut) { // thrown along the ground at his neck: it runs out to him, then holds, then fades
    const k = after(w, T11.cut, T11.hit - T11.cut), fade = w <= T11.hit ? 1 : 1 - after(w, T11.hit, 0.3); if (fade <= 0) return;
    const ph = w <= T11.hit ? Math.floor(w * 30) : Math.floor(S.t * 30), [nx, ny] = S.neck;
    const pts = boltPath(S.HX + 30, S.GROUND - 26, nx, ny, 300 + ph * 7, 8, 12), n = Math.max(2, Math.ceil(pts.length * k));
    bolt1(pts.slice(0, n), fade, true);
    if (k >= 1) { bolt1(boltPath(pts[6][0], pts[6][1], pts[6][0] + 20, pts[6][1] - 22, 400 + ph, 4, 5), 0.6 * fade, false); bolt1(boltPath(pts[8][0], pts[8][1], pts[8][0] + 14, pts[8][1] + 20, 500 + ph, 4, 5), 0.6 * fade, false); }
  }
  if (w > T11.hit && w < 10.3 && !sil) { // sparks still crawling over him
    const ph = Math.floor(w * 30); glow(S);
    for (let i = 0; i < 2; i++) { const x = S.SX - 14 + rnd(ph + i) * 20, y = S.GROUND - 40 + rnd(ph + i + 9) * 36; if (rnd(ph * 3 + i) < 0.6) bolt(g, boltPath(x, y, x + (rnd(ph + i + 2) - 0.5) * 12, y + (rnd(ph + i + 4) - 0.5) * 12, ph + i, 3, 3), i ? S.Q.light : '#fff'); }
    norm(S);
  }
}
M({ id: 'leiming', name: '雷鳴九天', desc: '引天雷入劍，反手一揮，電光橫掃取敵', hit: T11.hit, fz: 0.42, rest: 10.43,
  impact: ['#05050a', '#e8f4ff'], flash: '#d8ecff',
  hero(S) {
    const w = S.w; S.shadow(S.HX + 1, 22);
    if (w < T11.up) { const k = ease(after(w, 8.95, T11.up - 8.95)); S.fig({ fist: [lerp(24, 23, k), lerp(11, 3, k)], ang: lerp(S.SH, -PI / 2, k) }); return; }
    if (w < T11.cut) { S.fig({ fist: [23, 3], ang: -PI / 2, shine: w > T11.strike ? (w * 4) % 1 : -1 }); return; }
    if (w < 10.0) { const i = w < T11.cut + 0.03 ? 2 : 3; S.shadow(S.HX + 4, 30); S.atk(i); if (i === 2) smearArc(S, S.HX + 4, S.GROUND - 22, -0.12, 30, { smear: LZ.outer, smearL: LZ.glow, mid: LZ.glow, light: LZ.inner }); return; }
    S.settle(10.0);
  },
  over(S) { storm(S, false); },
  front(S) { if (S.sil) storm(S, true); },
  tint(w) { return w >= T11.hit && w < 10.3 ? ['#cfe8ff', (Math.floor(w * 30) % 3 ? 0.18 : 0.45) * (1 - after(w, 10.0, 0.3))] : null; },
  dark(t, w) { return 0.3 * smooth(after(w, 8.98, 0.12)) * (1 - smooth(after(w, T11.hit + 0.05, 0.5))); },
  screen(V, r, t, w) { // the sky's flash inverts the picture for a frame or two
    for (const s of [T11.strike, T11.strike + 0.06]) if (w >= s && w < s + 0.025) { V.save(); V.globalCompositeOperation = 'difference'; V.fillStyle = '#ffffff'; V.fillRect(r.x, r.y, r.w, r.h); V.restore(); }
  },
  shake(t, w) { return w >= T11.strike && w < T11.strike + 0.25 ? 3 * (1 - (w - T11.strike) / 0.25) : 0; },
  sfx: [[8.97, (A) => A.rise(0.2, 300, 1500, 0.04)], [T11.strike, (A) => A.thunder()], [T11.strike + 0.01, (A) => A.zap(0.3)], [T11.cut - 0.01, (A) => A.whoosh(0.1, 900, 5000, 0.6)], [T11.hit, (A) => A.zap(0.45)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 52, k < 0.85); iconGlow(g); if (k > 0.1 && k < 0.3) bolt(g, boltPath(16, 0, 13, 13, Math.floor(k * 30), 3, 5), '#fff');
    if (k > 0.45 && k < 0.85) { const pts = boltPath(16, 20, 50, 18, Math.floor(k * 20) + 9, 4, 7); bolt(g, pts.slice(0, Math.ceil(pts.length * clamp((k - 0.45) / 0.1))), '#fff'); bolt(g, pts.map(([x, y]) => [x, y + 1]).slice(0, Math.ceil(pts.length * clamp((k - 0.45) / 0.1))), Q.light); } },
  peek: [9.17, 9.42, ['h', 0.3], 9.9],
});

// 12 一劍霜寒: a low cut sends a line of ice spikes along the ground; he is frozen where he stands; the ice cracks; the
// head comes off as it shatters
const ICE = { w: '#ffffff', l: '#d8f6ff', m: '#8fdcff', d: '#3a8fc8', deep: '#1a4a7a', outer: '#4ab8f0', light: '#c8f2ff', spark: '#eaffff', dark: '#1a4a7a', mid: '#8fdcff' };
const T12 = { wave: 9.12, hit: 9.34, crack: 9.9, sep: 10.3 };
const SPK = Array.from({ length: 20 }, (_, j) => ({ x: 126 + j * 4.8 + rnd(j) * 2, h: 4 + rnd(j + 3) * 6 + j * 0.35, w: 1 + Math.round(rnd(j + 7) * 1.5) }));
const SHELL = [[-21, 0], [-25, -18], [-22, -34], [-15, -50], [-4, -56], [8, -48], [14, -30], [16, -12], [15, 0]];
function spike(g, x, y, h, w, k, c) { const H = Math.round(h * k); for (let i = 0; i < H; i++) { const hw = Math.round(w * (1 - i / Math.max(1, H))); g.fillStyle = i > H - 2 ? c.w : c.l; g.fillRect(x - hw, y - i, hw + 1, 1); g.fillStyle = c.m; g.fillRect(x + 1, y - i, hw, 1); } }
M({ id: 'shuanghan', name: '一劍霜寒', desc: '一劍貼地掃出，冰稜沿地疾走，凍敵成冰，冰碎首落', hit: T12.hit, fz: 0.3, sep: T12.sep, rest: 10.33,
  impact: ['#e8fbff', '#0a2a4a'], flash: '#dff6ff',
  hero(S) {
    const w = S.w; if (w < 9.9) { const i = swing(S, 8.95, {}, 0.07); if (i === 2) smearArc(S, S.HX + 4, S.GROUND - 18, 0.2, 28, { smear: ICE.d, smearL: ICE.l, mid: ICE.m, light: ICE.l }); } else S.settle(9.9);
  },
  front(S) {
    const w = S.w, g = S.g, G = S.GROUND, sx = S.SX - 4;
    // the ice spikes running along the ground
    for (const [j, s] of SPK.entries()) {
      const t0 = T12.wave + (s.x - 126) / 440; if (w < t0) continue;
      const shat = w >= T12.sep, k = shat ? 1 - after(w, T12.sep, 0.12) : ease(after(w, t0, 0.04)); if (k <= 0) continue;
      if (S.sil) { spike(g, s.x, G, s.h, s.w, k, { w: '#000', l: '#000', m: '#000' }); continue; }
      spike(g, s.x, G, s.h, s.w, k, ICE);
    }
    if (w < T12.hit) return;
    // the shell of ice round him, cracking
    if (w < T12.sep) {
      const pts = SHELL.map(([dx, dy]) => [sx + dx, G + dy]);
      if (S.sil) return;
      g.globalAlpha = 0.28; g.fillStyle = ICE.l; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.fill(); g.globalAlpha = 1;
      for (let i = 1; i < pts.length; i++) pline(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], i % 2 ? ICE.w : ICE.l);
      g.globalAlpha = 0.5; pline(g, sx - 15, G - 50, sx - 2, G - 20, ICE.w); pline(g, sx + 8, G - 48, sx, G - 10, ICE.l); g.globalAlpha = 1;
      const gl = after(w, 9.6, 0.25); if (gl > 0 && gl < 1) { const gx = lerp(sx - 26, sx + 18, gl); g.globalAlpha = 0.8; pline(g, gx, G - 56, gx - 10, G, '#ffffff'); g.globalAlpha = 1; }   // a glint runs over it
      const ck = after(w, T12.crack, T12.sep - T12.crack), [nx, ny] = S.neck;
      if (ck > 0) for (let i = 0; i < 6; i++) { const pts2 = boltPath(nx + 3, ny + 1, nx + 3 + Math.cos(i * 1.05 + 0.3) * 22, ny + 1 + Math.sin(i * 1.05 + 0.3) * 26, 90 + i, 3, 6); bolt(g, pts2.slice(0, Math.max(2, Math.ceil(pts2.length * Math.min(1, ck * 1.4 - i * 0.08)))), '#ffffff'); }
    } else { // the shatter: shards flying out and falling
      const age = w - T12.sep; if (age > 1.0 || S.sil) return;
      for (let i = 0; i < 34; i++) {
        const [dx, dy] = SHELL[i % SHELL.length], x0 = sx + dx * rnd(i + 2), y0 = G + dy * rnd(i + 4), an = Math.atan2(dy + 25, dx) + (rnd(i) - 0.5), sp = 50 + rnd(i + 6) * 80;
        const x = x0 + Math.cos(an) * sp * age, y = Math.min(G - 1, y0 + Math.sin(an) * sp * age + 220 * age * age); g.globalAlpha = 1 - age;
        const r = Math.floor(age * 20 + i) % 3; g.fillStyle = i % 3 ? ICE.l : ICE.w; g.fillRect(Math.round(x), Math.round(y), r === 1 ? 2 : 1, r === 2 ? 2 : 1);
      }
      g.globalAlpha = 1;
    }
  },
  over(S) { // snow, drifting after the freeze
    const w = S.w, g = S.g; if (w < T12.hit || w > 12.5) return; const fade = Math.min(1, after(w, T12.hit, 0.3)) * (1 - after(w, 11.8, 0.7));
    for (let i = 0; i < 40; i++) { const x = 130 + rnd(i) * 190 + Math.sin(w * 1.5 + i) * 4, y = ((rnd(i + 3) * 160 + (w - T12.hit) * (14 + rnd(i + 5) * 10)) % 150); g.globalAlpha = 0.7 * fade; px(g, x, y, '#eaf8ff'); }
    g.globalAlpha = 1;
  },
  tint(w) { return w >= T12.hit && w < T12.sep ? ['#bff0ff', 0.55] : w >= T12.sep && w < T12.sep + 0.5 ? ['#bff0ff', 0.55 * (1 - (w - T12.sep) / 0.5)] : null; },
  sfx: [[8.97, (A) => A.whoosh(0.15, 500, 3000, 0.45)], [T12.wave, (A) => A.crackle(0.25, 0.3)], [T12.hit, (A) => A.freeze()], ...[0, 0.1, 0.2, 0.3].map((d) => [T12.crack + d, (A) => A.iceCrack(0.3 + d)]), [T12.sep, (A) => A.shatter()]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 50, k < 0.85); for (let j = 0; j < 7; j++) { const u = clamp((k - 0.1 - j * 0.04) / 0.05); if (u > 0 && k < 0.85) spike(g, 20 + j * 4, 28, 3 + j * 0.4, 1, u, ICE); }
    if (k > 0.4 && k < 0.85) { g.globalAlpha = 0.45; g.fillStyle = ICE.l; g.fillRect(46, 14, 9, 14); g.globalAlpha = 1; } },
  peek: [9.25, ['h', 0.3], 10.2, 10.42],
});

// 13 赤焰燎原: the blade drags sparks along the ground, swings up, and a crescent of fire rolls out over a trail of flames
const FIRE = { core: '#fff6c0', light: '#ffc040', mid: '#ff8a1a', outer: '#e8400e', dark: '#8a1408', spark: '#ffe080' };
const FC = ['#fff6c0', '#ffd040', '#ff8a1a', '#e8400e', '#8a1408'];
const T13 = { up: 9.12, out: 9.18, hit: 9.42 };
const st13 = (S) => [S.HX + 32, S.GROUND - 24];
function fireAt13(S, w) { const a = st13(S), [nx, ny] = S.neck, u = after(w, T13.out, T13.hit - T13.out); return [lerp(a[0], nx, u), lerp(a[1], ny, u), u]; }
M({ id: 'chiyan', name: '赤焰燎原', desc: '拖刀擦出火星，反撩一記，烈焰月牙滾地燎原', hit: T13.hit, fz: 0.42, rest: 10.43,
  impact: ['#fff0c0', '#3a0800'], flash: '#ffd8a0',
  hero(S) {
    const w = S.w;
    if (w < T13.up) { S.shadow(S.HX + 1, 22); S.fig({ y: 1, fist: [23, 21], ang: 2.3 }); return; }
    if (w < T13.out) { const k = ease(after(w, T13.up, T13.out - T13.up)), ang = lerp(2.3, -1.0, k); S.shadow(S.HX + 2, 24);
      S.fig({ fist: [lerp(23, 27, k), lerp(21, 8, k)], ang, trail: [1, 2, 3].map((j) => [ang + j * 0.4, 0.25 / j]) }); return; }
    if (w < 10.0) { S.shadow(S.HX + 2, 24); S.fig({ fist: [27, 8], ang: -1.0 }); return; }
    S.settle(10.0);
  },
  back(S) { // the trail of fire along the ground where it passed
    const w = S.w, g = S.g, G = S.GROUND; if (w < T13.out || S.sil) return;
    const [hx] = fireAt13(S, w), fade = 1 - after(w, 10.5, 0.8); if (fade <= 0) return;
    for (let x = S.HX + 30; x < Math.min(hx, S.SX - 14); x += 2) {
      const age = w - (T13.out + (x - S.HX - 30) / ((S.neck[0] - S.HX - 30) / (T13.hit - T13.out))); if (age < 0) continue;
      const fl = rnd(x + Math.floor(S.a * 14) * 7), h = Math.round((4 + fl * 6) * Math.min(1, age * 8) * fade * (1 - 0.4 * after(age, 0.6, 1)));
      for (let i = 0; i < h; i++) { g.fillStyle = FC[Math.min(4, Math.floor(i / h * 4) + (i === 0 ? 0 : 0))]; g.globalAlpha = 0.9 - i / h * 0.5; g.fillRect(x, G - i, i > h * 0.6 ? 1 : 2, 1); }
    }
    g.globalAlpha = 1;
  },
  front(S) {
    const w = S.w, g = S.g;
    if (w < T13.up && !S.sil) { // sparks scraped from the ground by the dragging blade
      glow(S); for (let i = 0; i < 8; i++) { const ts = 8.95 + i * 0.02, age = (w - ts) % 0.16; if (age < 0) continue; px(g, S.HX - 14 - age * 60 * rnd(i), S.GROUND - 1 - age * 40 * rnd(i + 3) + 80 * age * age, i % 2 ? FC[1] : FC[0]); } norm(S);
    }
    if (w >= T13.out && w < T13.hit + 0.35) {
      const [x, y, u] = fireAt13(S, Math.min(w, T13.hit)), fade = w <= T13.hit ? 1 : 1 - after(w, T13.hit, 0.35), R = 10 + 16 * ease(u * 1.5), ang = Math.atan2(S.neck[1] - st13(S)[1], S.neck[0] - st13(S)[0]);
      if (!S.sil) for (let k = 5; k >= 1; k--) { const [ax, ay] = fireAt13(S, Math.min(w, T13.hit) - k * 0.018); glow(S); crescent(g, ax, ay, R - k, 6, ang, k > 2 ? FC[4] : FC[3], 0.35 * (1 - k / 6) * fade); norm(S); }
      qiCres(S, x, y, R, ang, fade, FIRE, 9);
      if (!S.sil) { glow(S); for (let i = 0; i < 30; i++) { const an = ang + PI / 2 * ((rnd(i) - 0.5) * 2.6), r0 = R * (0.8 + rnd(i + 1) * 0.3), age = (S.a * 2 + rnd(i + 2)) % 0.3;
        g.globalAlpha = (1 - age / 0.3) * fade; px(g, x + Math.cos(an) * r0 - age * 40, y + Math.sin(an) * r0 - age * 60, FC[Math.min(4, Math.floor(age / 0.3 * 4))]); } norm(S); }
    }
    if (w >= T13.hit) burst(S, S.neck[0], S.neck[1], w - T13.hit, 26, 1300, 100, 0.6, FC.slice(0, 3));
  },
  over(S) { // embers rising
    const w = S.w, g = S.g; if (w < T13.out + 0.1 || w > 12) return; const fade = 1 - after(w, 11.2, 0.8);
    glow(S); for (let i = 0; i < 26; i++) { const x0 = S.HX + 34 + rnd(i) * 120, t0 = T13.out + rnd(i + 1) * 0.6, age = w - t0; if (age < 0) continue; const y = S.GROUND - 4 - age * (18 + rnd(i + 2) * 22); if (y < 40) continue;
      g.globalAlpha = (0.5 + 0.5 * Math.sin(S.a * 9 + i)) * fade; px(g, x0 + Math.sin(age * 3 + i) * 5, y, i % 3 ? FC[2] : FC[1]); }
    norm(S);
  },
  tint(w) { return w >= T13.hit && w < 10.3 ? ['#ff6a20', 0.35 * (1 - after(w, 9.5, 0.7))] : null; },
  sfx: [[8.95, (A) => A.crackle(0.18, 0.25)], [T13.up, (A) => A.whoosh(0.15, 300, 2400, 0.55)], [T13.out, (A) => A.flame(1.0, 0.55)], [T13.hit, (A) => A.flame(0.8, 0.4)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 52, k < 0.85); const u = clamp((k - 0.1) / 0.5); if (k > 0.1 && k < 0.85) { for (let x = 18; x < 18 + 32 * u; x += 2) { const h = 2 + ((x * 7 + Math.floor(k * 30)) % 3); g.fillStyle = FC[2]; g.fillRect(x, 28 - h, 1, h); g.fillStyle = FC[1]; g.fillRect(x, 27, 1, 1); }
    iconGlow(g); crescent(g, 18 + 32 * u, 19, 5 + 2 * u, 4, 0, FC[2], 1); crescent(g, 18 + 32 * u, 19, 5 + 2 * u, 2, 0, FC[0], 1); } },
  peek: [9.05, 9.3, ['h', 0.3], 10.0],
});

// 14 秋風捲葉: he spins on the spot, the wind he raises becomes a whirlwind full of leaves; it walks over to the opponent,
// swallows him, and cuts inside
const T14 = { spin: 9.4, go: 9.2, at: 9.48, hit: 9.6, out: 9.95 };
const LEAF = ['#d8862a', '#b8441a', '#e8c040', '#7a8a2a', '#c86a20'];
const tw14 = (S, w) => lerp(S.HX + 4, S.SX - 6, smooth(after(w, T14.go, T14.at - T14.go)));
M({ id: 'qiufeng', name: '秋風捲葉', desc: '原地旋身起風，捲起滿地落葉成龍捲，裹敵亂斬', hit: T14.hit, fz: 0.4, rest: 10.2,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 1, 22);
    if (w < T14.spin) { const f = Math.floor((w - 8.95) / 0.045) % 2; S.fig({ fist: [27, 14], ang: f ? 0.1 : -0.1, flip: !!f }); return; }
    if (w < 9.9) { S.fig({ fist: [27, 14], ang: -0.18 }); return; }
    const k = ease(after(w, 9.9, 0.3)), ang = lerp(-0.18, S.SH, k); S.fig({ fist: [lerp(27, 24, k), lerp(14, 11, k)], ang, trail: k < 1 ? [[ang + 0.3, 0.2], [ang + 0.6, 0.1]] : null });
  },
  front(S) {
    const w = S.w, g = S.g, G = S.GROUND, Q = S.Q;
    if (w < T14.spin && !S.sil) { glow(S); g.globalAlpha = 0.6; ring(g, S.HX + 3, G - 28, 30, Q.light, 0.22, PI * 0.1, PI * 0.9); g.globalAlpha = 0.35; ring(g, S.HX + 3, G - 28, 30, Q.mid, 0.22, PI * 1.1, PI * 1.9); norm(S); }
    const grow = ease(after(w, 8.97, 0.25)), die = after(w, T14.out, 0.3); if (w < 8.97 || die >= 1) { leaves14(S); return; }
    const cx = tw14(S, w), H = 74 * grow;
    if (!S.sil) for (let i = 0; i < 15; i++) { // rings of wind, wider as they rise
      const y = G - i * H / 14, r = (5 + i * 1.7) * (1 + die * 1.5), sway = Math.sin(S.a * 3 + i * 0.5) * 3 * (i / 14);
      for (let m = 0; m < 5; m++) { const ph = S.a * 13 + i * 0.7 + m * TAU / 5; glow(S); g.globalAlpha = (0.65 - i * 0.02) * (1 - die); ring(g, cx + sway, y, r, m % 2 ? Q.light : Q.mid, 0.28, ph, ph + 0.8); }
      norm(S);
    } else if (w < T14.hit + 0.01) { for (let i = 0; i < 15; i++) ring(g, cx, G - i * H / 14, 5 + i * 1.7, '#000', 0.28); }
    leaves14(S, cx, H, die);
    for (const [j, tc] of [9.52, 9.56, T14.hit].entries()) if (w >= tc && w < tc + 0.06) { const an = 0.5 + j * 1.1; slashLine(S, S.SX - 6 - Math.cos(an) * 26, G - 30 - Math.sin(an) * 26, S.SX - 6 + Math.cos(an) * 26, G - 30 + Math.sin(an) * 26, 1); }
  },
  sfx: [[8.95, (A) => A.whirl(1.2, 0.45)], [9.5, (A) => A.whoosh(0.15, 700, 3600, 0.4)], [9.52, (A) => A.tick(0.3)], [9.56, (A) => A.tick(0.35)], [T14.out, (A) => A.whoosh(0.4, 300, 1500, 0.3)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 50, k < 0.85); const cx = lerp(14, 48, smooth(clamp((k - 0.2) / 0.4))); iconGlow(g); for (let i = 0; i < 7; i++) ring(g, cx, 27 - i * 3, 2 + i * 0.8, i % 2 ? Q.light : Q.mid, 0.3, k * 30 + i, k * 30 + i + 2);
    g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { const an = k * 20 + i; px(g, cx + Math.cos(an) * (3 + i), 25 - i * 3 + Math.sin(an), LEAF[i % 5]); } },
  peek: [9.15, 9.5, ['h', 0.3], 10.1],
});
function leaves14(S, cx, H, die = 0) { // the leaves: lifted, whirled, thrown out, drifting down
  const w = S.w, g = S.g, G = S.GROUND; if (w < 8.97 || S.sil) return;
  for (let i = 0; i < 42; i++) {
    const h = rnd(i) * 70, sp = 8 + rnd(i + 1) * 5, ph = rnd(i + 2) * TAU, lift = clamp((w - 8.97 - rnd(i + 3) * 0.3) / 0.2);
    let x, y;
    if (w < T14.out) { if (cx === undefined) continue; const an = S.a * sp + ph, r = (5 + (h / 70) * 24 + 2); x = cx + Math.cos(an) * r; y = lerp(G - 1, G - h * (H / 74) + Math.sin(an) * r * 0.28, lift); if (lift <= 0) { x = S.HX + (rnd(i + 4) - 0.5) * 60; y = G - 1; } }
    else { // thrown out of the dying whirlwind, then falling slowly, swaying
      const age = w - T14.out, an = S.a * 0 + ph, r = 5 + (h / 70) * 24, x0 = (S.SX - 6) + Math.cos(an) * r, y0 = G - h + Math.sin(an) * r * 0.28, vx = Math.cos(an) * (40 + rnd(i + 5) * 50);
      x = x0 + vx * (1 - Math.exp(-age * 2.5)) / 2.5 + Math.sin(age * 3 + i) * 5; y = Math.min(G - 1, y0 - 20 * (1 - Math.exp(-age * 3)) + age * (12 + rnd(i + 6) * 10));
      if (w > 12.4) g.globalAlpha = 1 - after(w, 12.4, 0.5);
    }
    const f = Math.floor(S.a * 10 + i) % 3; g.fillStyle = LEAF[i % 5]; g.fillRect(Math.round(x), Math.round(y), f === 2 ? 1 : 2, f === 0 ? 1 : f === 1 ? 1 : 2);
  }
  g.globalAlpha = 1;
}

// 15 月蝕斷空: he lifts his blade to the moon; a great crescent of qi rises and covers it; in the dark of the eclipse it
// falls on the opponent
const MC = [157, 45], MR = 27, T15 = { rise: 9.12, cover: 9.38, dive: 9.62, hit: 9.72 };
function cres15(S, w) {
  const tip = [S.HX - 12 + 24 + Math.cos(-1.2) * 34, S.GROUND - 43 + 4 + Math.sin(-1.2) * 34], [nx, ny] = S.neck;
  if (w < T15.cover) { const u = ease(after(w, T15.rise, T15.cover - T15.rise)); return { x: lerp(tip[0], MC[0], u), y: lerp(tip[1], MC[1], u), R: lerp(6, MR + 2, u), ang: lerp(-1.0, 0.75, u) }; }
  if (w < T15.dive) return { x: MC[0], y: MC[1], R: MR + 2, ang: 0.75 };
  const u = easeIn(after(w, T15.dive, T15.hit - T15.dive)); return { x: lerp(MC[0], nx, u), y: lerp(MC[1], ny, u), R: lerp(MR + 2, 36, u), ang: 0.75 };
}
M({ id: 'yueshi', name: '月蝕斷空', desc: '劍指明月，巨大月牙劍氣蔽月成蝕，天地一暗，自月中斬落', hit: T15.hit, fz: 0.5, rest: 10.53,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 1, 22);
    if (w < T15.rise) { const k = ease(after(w, 8.95, T15.rise - 8.95)); S.fig({ fist: [lerp(24, 24, k), lerp(11, 4, k)], ang: lerp(S.SH, -1.2, k) }); return; }
    if (w < T15.dive) { S.fig({ fist: [24, 4], ang: -1.2 }); return; }
    if (w < 10.1) { const i = w < T15.dive + 0.06 ? 2 : 3; S.shadow(S.HX + 4, 30); S.atk(i); return; }
    S.settle(10.1);
  },
  back(S) { // the moon darkened, a ring of light round it
    const w = S.w, g = S.g; if (w < 9.3 || w > 9.95 || S.sil) return;
    const k = smooth(after(w, 9.3, 0.12)) * (1 - smooth(after(w, T15.dive, 0.25)));
    g.globalAlpha = 0.93 * k; disc(g, MC[0], MC[1], MR, '#04050c'); glow(S);
    g.globalAlpha = 0.6 * k; ring(g, MC[0], MC[1], MR + 1, S.Q.light); g.globalAlpha = 0.3 * k; ring(g, MC[0], MC[1], MR + 3 + Math.sin(S.a * 6), S.Q.outer); norm(S);
  },
  over(S) { if (S.w >= T15.rise && S.w < T15.hit + 0.3) { const c = cres15(S, Math.min(S.w, T15.hit)), fade = S.w <= T15.hit ? 1 : 1 - after(S.w, T15.hit, 0.3);
    if (S.w >= T15.dive && S.w < T15.hit) for (let k = 4; k >= 1; k--) { const ck = cres15(S, S.w - k * 0.02); qiCres(S, ck.x, ck.y, ck.R, ck.ang, 0.2 * (5 - k) / 4, S.Q, 9, 0.85); }
    qiCres(S, c.x, c.y, c.R, c.ang, fade, S.Q, 9, 0.85); } },
  front(S) { if (S.sil && S.w >= T15.rise) { const c = cres15(S, Math.min(S.w, T15.hit)); qiCres(S, c.x, c.y, c.R, c.ang, 1, S.Q, 9, 0.85); } },
  dark(t, w) { return 0.48 * smooth(after(w, 9.3, 0.12)) * (1 - smooth(after(w, T15.dive + 0.05, 0.2))); },
  cam(t, w) { return camHold(w, 9.02, 0.3, T15.dive - 0.02, 0.08, 1.35, 150, 72); },
  sfx: [[8.97, (A) => A.rise(0.5, 200, 1200, 0.06)], [T15.rise, (A) => A.qiFly()], [T15.cover, (A) => { A.rumble(0.9, 0.35); A.chime(880, 0.1); }], [T15.dive - 0.02, (A) => A.whoosh(0.14, 500, 4000, 0.7)], [T15.hit, (A) => A.boom(0.7)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 50, k < 0.85); disc(g, 32, 8, 6, k > 0.3 && k < 0.6 ? '#151a2a' : '#cfd8ee'); iconGlow(g);
    const u = k < 0.3 ? k / 0.3 : k < 0.6 ? 1 : 1 - (k - 0.6) / 0.15, x = k < 0.6 ? lerp(14, 32, u) : lerp(50, 32, clamp(u)), y = k < 0.6 ? lerp(18, 8, u) : lerp(18, 8, clamp(u));
    if (k < 0.75) { crescent(g, x, y, 4 + 3 * clamp(u), 3, 0.75, Q.light, 1); crescent(g, x, y, 4 + 3 * clamp(u), 1.5, 0.75, '#fff', 1); } },
  peek: [9.25, 9.5, ['h', 0.3], 10.3],
});

// 16 千刃無影: he is gone; for a breath his afterimages strike from every side at once; he is standing where he was, and
// the opponent is cut in an X
const T16 = { vanish: 9.04, hit: 9.56 }, CUTS = Array.from({ length: 11 }, (_, j) => ({ t: 9.07 + j * 0.04, side: j % 2 ? 1 : -1, dx: 18 + rnd(j + 1) * 22, dy: -rnd(j + 2) * 28, an: rnd(j + 3) * PI, i: j % 3 === 0 ? 3 : 2 }));
M({ id: 'qianren', name: '千刃無影', desc: '身形化作無數殘影，八方齊斬，回神時已劍歸原處', hit: T16.hit, fz: 0.48, rest: 10.53,
  hero(S) {
    const w = S.w, Q = S.Q;
    if (w < T16.vanish) { S.shadow(S.HX + 1, 22); S.fig({ y: 2, fist: [22, 20], ang: PI - 0.3 }); return; }
    if (w < T16.hit - 0.03) { const k = after(w, T16.vanish, 0.1); if (k < 1 && !S.sil) S.fig({ y: 2, fist: [22, 20], ang: PI - 0.3, tint: Q.light, alpha: 0.6 * (1 - k) });   // the afterimage he leaves
      for (const c of CUTS) { const age = w - c.t; if (age < 0 || age > 0.09) continue; const x = S.SX - 6 + c.side * c.dx; S.atk(c.i, { x, y: c.dy, flip: c.side > 0, tint: Q.light, alpha: 0.6 * (1 - age / 0.09) }); }
      return; }
    if (w < 10.1) { S.shadow(S.HX + 4, 30); S.atk(3); return; }
    S.settle(10.1);
  },
  front(S) {
    const w = S.w, cx = S.SX - 6, cy = S.GROUND - 30;
    for (const c of CUTS) { const age = w - c.t; if (age < 0 || age > 0.1) continue; const k = age / 0.1, L = 30, dx = Math.cos(c.an) * L, dy = Math.sin(c.an) * L, ox = (rnd(c.t * 50) - 0.5) * 12, oy = (rnd(c.t * 70) - 0.5) * 20;
      const a0 = k < 0.4 ? 0 : (k - 0.4) / 0.6, a1 = Math.min(1, k / 0.4); slashLine(S, cx + ox - dx + 2 * dx * a0, cy + oy - dy + 2 * dy * a0, cx + ox - dx + 2 * dx * a1, cy + oy - dy + 2 * dy * a1, 1); }
    if (w >= T16.hit) { const fade = w > T16.hit ? 1 - after(w, T16.hit, 0.4) : 1, L = 44; slashLine(S, cx - L, cy - L * 0.8, cx + L, cy + L * 0.8, fade); slashLine(S, cx - L, cy + L * 0.8, cx + L, cy - L * 0.8, fade); }
  },
  cam(t, w) { return camHold(w, T16.vanish, 0.05, T16.hit - 0.06, 0.04, 1.4, 222, 112); },
  shake(t, w) { for (const c of CUTS) if (w >= c.t && w < c.t + 0.04) return 1.6; return 0; },
  sfx: [[T16.vanish, (A) => A.whoosh(0.1, 1200, 6000, 0.6)], ...CUTS.map((c, j) => [c.t, (A) => (j % 2 ? A.tick(0.4) : A.clang(0.18))]), [T16.hit, (A) => A.clang(0.7)]],
  icon(g, k, Q) { I.hero(g, 12, k < 0.15 || k > 0.7 ? '#c8b8a0' : '#2a2a3a'); I.foe(g, 46, k < 0.85); iconGlow(g); if (k > 0.15 && k < 0.7) for (let j = 0; j < 3; j++) { const an = rnd(Math.floor(k * 30) + j) * PI; pline(g, 46 - Math.cos(an) * 9, 22 - Math.sin(an) * 9, 46 + Math.cos(an) * 9, 22 + Math.sin(an) * 9, j ? Q.light : '#fff'); }
    if (k >= 0.7 && k < 0.9) { pline(g, 38, 14, 54, 28, '#fff'); pline(g, 38, 28, 54, 14, '#fff'); } },
  peek: [9.15, 9.33, ['h', 0.3], 10.2],
});

// 17 一點寒星: a long, slow gathering; a star swells on the point; one thrust, one needle of light through the neck, and a
// long silence before the sound comes
const T17 = { draw: 8.95, thrust: 9.3, hit: 9.32 };
const tip17 = (S, lunge) => [S.HX + (lunge ? 4 : 0) - 12 + (lunge ? 29 : 21) + S.B.len + (S.B.shaft || 0), S.GROUND - 43 + 14];
M({ id: 'hanxing', name: '一點寒星', desc: '凝神蓄勢，劍尖一點寒星，一刺之下光針穿喉', hit: T17.hit, fz: 0.7, rest: 10.3,
  slow: [[9.0, 0.55, 0.45]], impact: null, flash: null, lines: false, hitShake: 2, hitSfx: false,
  hero(S) {
    const w = S.w; S.shadow(S.HX + 2, 24);
    if (w < T17.thrust) { const k = ease(after(w, T17.draw, 0.2)), r = S.fig({ y: 1, fist: [lerp(24, 21, k), lerp(11, 14, k)], ang: lerp(S.SH, 0, k) });
      const s = after(w, 9.08, 0.2); if (r && !S.sil && s > 0) { const [tx, ty] = tip17(S, false), rr = Math.round(1 + s * 5); S.g.fillStyle = '#ffffff'; S.g.globalAlpha = 0.6 + 0.4 * Math.sin(S.t * 40); S.g.fillRect(tx - rr, ty, 2 * rr + 1, 1); S.g.fillRect(tx, ty - rr, 1, 2 * rr + 1); glow(S); S.g.globalAlpha = 0.5; disc(S.g, tx, ty, 1 + s * 2, S.Q.light); norm(S); }
      return; }
    if (w < 10.0) { S.fig({ x: S.HX + 4, fist: [29, 14], ang: 0 }); return; }
    const k = ease(after(w, 10.0, 0.3)), ang = lerp(0, S.SH, k); S.fig({ x: S.HX + 4 - 4 * k, fist: [lerp(29, 24, k), lerp(14, 11, k)], ang, trail: k < 1 ? [[ang + 0.3, 0.2], [ang + 0.6, 0.1]] : null });
  },
  front(S) {
    const w = S.w, g = S.g; if (w < T17.thrust + 0.01) return;
    const [tx, ty] = tip17(S, true), [nx, ny] = S.neck, d = Math.hypot(nx - tx, ny - ty), ux = (nx - tx) / d, uy = (ny - ty) / d;
    const reach = w < T17.hit ? after(w, T17.thrust, 0.02) : 1, fade = w <= T17.hit ? 1 : 1 - after(w, T17.hit, 0.25); if (fade <= 0) return;
    const ex = tx + ux * (d + 120) * reach, ey = ty + uy * (d + 120) * reach;
    if (S.sil) { pline(g, tx, ty, ex, ey, '#000'); return; }
    glow(S); g.globalAlpha = 0.5 * fade; pline(g, tx, ty - 1, ex, ey - 1, S.Q.light); pline(g, tx, ty + 1, ex, ey + 1, S.Q.light); norm(S);
    g.globalAlpha = fade; pline(g, tx, ty, ex, ey, '#ffffff');
    if (w >= T17.hit) { // the star at his throat and a ring of the shock, in the long silence
      const k = w > T17.hit ? 1 : clamp((S.t - S.HIT_R) / 0.7), r = 2 + 9 * (1 - k); g.fillRect(nx - r, ny, 2 * r + 1, 1); g.fillRect(nx, ny - r, 1, 2 * r + 1);
      glow(S); g.globalAlpha = (1 - k) * fade; ring(g, nx, ny, 3 + 40 * ease(k), S.Q.light, 0.8); g.globalAlpha = 0.5 * (1 - k) * fade; ring(g, nx, ny, 2 + 26 * ease(k), '#ffffff', 0.8);
    }
    norm(S);
  },
  cam(t, w) {
    if (w >= 8.98 && w < T17.thrust) { const k = smooth(after(w, 8.98, 0.22)); return { z: lerp(1, 1.9, k), fx: lerp(160, 138, k), fy: lerp(90, 118, k) }; }
    if (w >= T17.thrust && w <= T17.hit + 0.001) return { z: 1.6, fx: 206, fy: 108 };
    if (w > T17.hit) { const k = 1 - smooth(after(w, T17.hit, 0.35)); return k > 0 ? { z: lerp(1, 1.6, k), fx: lerp(160, 206, k), fy: lerp(90, 108, k) } : null; }
    return null;
  },
  bars(t, w) { return 0.12 + 0.1 * smooth(after(w, 8.98, 0.2)) * (1 - smooth(after(w, T17.hit, 0.4))); },
  dark(t, w) { return 0.3 * smooth(after(w, 9.0, 0.2)) * (1 - smooth(after(w, T17.hit + 0.01, 0.3))); },
  sfx: [[8.96, (A) => A.rise(0.9, 700, 3800, 0.035)], [T17.hit, (A) => A.needle()], [T17.hit + 0.002, (A) => { A.slash(); A.boom(0.6); }]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 50, k < 0.85); const s = clamp(k / 0.45); g.fillStyle = '#fff'; if (k < 0.5) { const r = Math.round(s * 3); g.fillRect(18 - r, 21, 2 * r + 1, 1); g.fillRect(18, 21 - r, 1, 2 * r + 1); }
    if (k >= 0.5 && k < 0.8) { iconGlow(g); pline(g, 18, 21, 64, 17, Q.light); pline(g, 18, 20, 64, 16, '#fff'); const r = Math.round(4 * (1 - (k - 0.5) / 0.3)); ring(g, 49, 18, 6 - r, Q.light); } },
  peek: [9.1, 9.25, ['h', 0.2], ['h', 0.65]],
});

// 18 潑墨山河: the cut is a stroke of a great brush: ink slashed across the world through his neck; for an instant the
// whole scene is an ink painting with a red seal
const T18 = { paint: 9.12, hit: 9.3 }, P18 = [[118, 62], [314, 152]];
function stroke18(S, u, alpha, black) {
  const g = S.g, [a, b] = P18, len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, nx = -dy, ny = dx, ink = black ? '#000' : '#0b0a10';
  g.globalAlpha = alpha;
  const n = Math.ceil(len * u);
  for (let i = 0; i < n; i++) {
    const s = i / len, wb = 13 * Math.pow(Math.sin(PI * Math.min(1, s * 1.08 + 0.04)), 0.55) * (1.15 - 0.4 * s), x = a[0] + dx * i, y = a[1] + dy * i;
    for (let o = -wb / 2; o <= wb / 2; o += 0.7) { // bristles: dry gaps open up toward the end of the stroke
      const br = Math.floor((o + 8) * 1.3), gap = rnd(br * 31 + Math.floor(i / (3 + br % 4))) < Math.max(0, s - 0.45) * 1.3 + (Math.abs(o) > wb * 0.4 ? 0.3 : 0);
      if (!gap) { g.fillStyle = Math.abs(o) > wb * 0.42 && !black ? '#24222e' : ink; g.fillRect(Math.round(x + nx * o), Math.round(y + ny * o), 1, 1); }
    }
  }
  for (let j = 0; j < 22; j++) { const s = j < 8 ? rnd(j) * 0.15 : rnd(j) * u, side = rnd(j + 2) < 0.5 ? -1 : 1, off = (8 + rnd(j + 3) * 10) * side, r = rnd(j + 4) < 0.3 ? 1.5 : 0.5;   // splatter
    if (s > u) continue; disc(g, a[0] + dx * len * s + nx * off, a[1] + dy * len * s + ny * off, r, ink); }
  g.globalAlpha = 1;
}
M({ id: 'pomo', name: '潑墨山河', desc: '一劍如巨筆潑墨，墨痕橫斷天地，剎那間萬物皆成水墨', hit: T18.hit, fz: 0.5, rest: 10.43,
  impact: ['#ece2c8', '#0b0a10'], impactDur: 0.34, flash: null, lines: false,
  hero(S) { if (S.w < 10.0) swing(S, 8.95, {}, 0.07); else S.settle(10.0); },
  front(S) {
    const w = S.w; if (w < T18.paint) return;
    const u = ease(after(w, T18.paint, T18.hit - T18.paint)), fade = w <= T18.hit ? 1 : 1 - after(w, 10.0, 0.9); if (fade <= 0) return;
    if (!S.sil && w > T18.hit) { // drips running down from the stroke
      const age = w - T18.hit; for (let j = 0; j < 5; j++) { const s = 0.2 + j * 0.15, x = lerp(P18[0][0], P18[1][0], s) + 3, y = lerp(P18[0][1], P18[1][1], s) + 4, L = Math.min(14, age * (8 + j * 3)); S.g.globalAlpha = 0.85 * fade; S.g.fillStyle = '#0b0a10'; S.g.fillRect(Math.round(x), Math.round(y), 1, Math.round(L)); } S.g.globalAlpha = 1;
    }
    if (!S.sil && !S.Q.ink) { glow(S); S.g.globalAlpha = 0.25 * fade; pline(S.g, P18[0][0], P18[0][1] - 7, lerp(P18[0][0], P18[1][0], u), lerp(P18[0][1], P18[1][1], u) - 7, S.Q.light); norm(S); }
    stroke18(S, u, (S.sil ? 1 : 0.94) * fade, S.sil);
  },
  screen(V, r, t, w, o) { // the red seal pressed into the painting
    const k = (t - o.hitR - 0.04) / 0.12, fade = 1 - clamp((t - o.hitR - 0.9) / 0.4); if (w < T18.hit || k <= 0 || fade <= 0) return;
    const p = clamp(k), sz = r.h * 0.11, [sx, sy] = o.toScr(286, 128), sc = 1 + 1.2 * (1 - p);
    V.save(); V.translate(sx, sy); V.scale(sc, sc); V.rotate(0.06); V.globalAlpha = 0.92 * p * fade;
    V.fillStyle = '#b0141f'; V.fillRect(-sz / 2, -sz / 2, sz, sz); V.strokeStyle = '#f2d8c8'; V.lineWidth = Math.max(1, sz * 0.04); V.strokeRect(-sz * 0.42, -sz * 0.42, sz * 0.84, sz * 0.84);
    V.fillStyle = '#f6e6da'; V.font = `700 ${sz * 0.36}px ${o.KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle'; V.fillText('潑', 0, -sz * 0.19); V.fillText('墨', 0, sz * 0.2);
    V.restore();
  },
  sfx: [[8.97, (A) => A.whoosh(0.15, 400, 2400, 0.45)], [T18.paint, (A) => A.splash()], [T18.hit, (A) => A.drum(1.0)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 50, k < 0.85); if (k < 0.15 || k > 0.9) return; const u = clamp((k - 0.15) / 0.25); g.fillStyle = '#e8e0cc'; for (let i = 0; i < 46 * u; i++) { const x = 16 + i, y = 6 + i * 0.45, wb = 3.5 * Math.sin(PI * Math.min(1, i / 46 + 0.05)); for (let o = -wb; o <= wb; o++) if ((i * 7 + o * 3) % 11 > (i > 30 ? 4 : 0)) g.fillRect(x, Math.round(y + o), 1, 1); }
    if (k > 0.45) { g.fillStyle = '#c0141f'; g.fillRect(52, 24, 6, 6); } },
  peek: [9.2, ['h', 0.3], ['h', 0.42], 10.0],
});
// 19 分光化影: his cut throws off an afterimage of himself; it leaps over the opponent and strikes him from behind
const T19 = { split: 9.12, land: 9.2, cut: 9.27, hit: 9.33, fade: 9.7, X: 262 };
M({ id: 'fenguang', name: '分光化影', desc: '一斬分出光影化身，躍過敵頂，自背後補上一劍', hit: T19.hit, fz: 0.42, rest: 10.43, headDir: -1,
  hero(S) {
    const w = S.w; if (w < 10.0) { const i = swing(S, 8.95, {}, 0.07); if (i === 2) smearArc(S, S.HX + 4, S.GROUND - 22); } else S.settle(10.0);
    clone19(S);
  },
  sfx: [[8.97, (A) => A.whoosh(0.15, 500, 3000, 0.45)], [T19.split, (A) => { A.shimmer(4, 1500); A.whoosh(0.12, 800, 4000, 0.5); }], [T19.cut - 0.02, (A) => A.whoosh(0.12, 700, 3800, 0.55)], [T19.fade, (A) => A.shimmer(5, 990)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 40, k < 0.85); const u = clamp((k - 0.15) / 0.25), x = lerp(12, 54, u), y = -12 * 4 * u * (1 - u); if (k > 0.15 && k < 0.8) { g.globalAlpha = 0.8; g.save(); g.translate(0, y); I.hero(g, x, Q.light); g.restore(); g.globalAlpha = 1; }
    if (k > 0.45 && k < 0.6) { iconGlow(g); crescent(g, 46, 20, 7, 3, PI, Q.light, 1); } },
  peek: [9.16, 9.3, ['h', 0.3], 9.85],
});
function clone19(S) {
  const w = S.w, Q = S.Q; if (w < T19.split || w > T19.fade + 0.4) return;
  if (w < T19.land) { const u = after(w, T19.split, T19.land - T19.split), x = lerp(S.HX, T19.X, smooth(u)), y = -44 * 4 * u * (1 - u);
    if (!S.sil) for (let j = 4; j >= 1; j--) { const v = u - j * 0.08; if (v > 0) S.atk(1, { x: lerp(S.HX, T19.X, smooth(v)), y: -44 * 4 * v * (1 - v), tint: Q.light, alpha: 0.1 * (5 - j) }); }
    S.atk(1, { x, y, tint: Q.light, alpha: 0.85 }); return; }
  const i = w < T19.cut ? 0 : w < T19.hit ? 2 : 3, al = w < T19.fade ? 0.85 : 0.85 * (1 - after(w, T19.fade, 0.4));
  if (al <= 0.02) return;
  S.atk(i, { x: T19.X, flip: true, tint: Q.light, alpha: al });
  if (i === 2) { const g = S.g; if (!S.sil) { glow(S); crescent(g, T19.X - 14, S.GROUND - 22, 30, 9, PI + 0.12, Q.mid, 0.5, 0.7); crescent(g, T19.X - 14, S.GROUND - 22, 29, 4, PI + 0.12, '#ffffff', 0.9, 0.7); norm(S); } }
  if (w >= T19.fade && !S.sil) { // it comes apart in motes
    const age = w - T19.fade, g = S.g; glow(S);
    for (let j = 0; j < 30; j++) { const x = T19.X - 14 + rnd(j) * 30, y = S.GROUND - 4 - rnd(j + 1) * 38 - age * (20 + rnd(j + 2) * 30); g.globalAlpha = (1 - age / 0.6); px(g, x + Math.sin(age * 5 + j) * 3, y, j % 3 ? Q.light : '#ffffff'); }
    norm(S);
  }
}

// 20 落英繽紛: a wide sweep scatters a storm of petals off the blade; they stream round the opponent, the cuts flash
// inside them, and they fall slowly over everything after
const T20 = { sweep: 9.2, wrap: 9.42, hit: 9.56 };
const PET = Array.from({ length: 96 }, (_, i) => ({ e: 9.04 + rnd(i) * 0.24, ex: rnd(i + 1), ey: rnd(i + 2), r: 12 + rnd(i + 3) * 24, ph: rnd(i + 4) * TAU, sp: 7 + rnd(i + 5) * 5, h: rnd(i + 6) }));
function petal20(S, p, i, w) {
  const C = [S.SX - 6, S.GROUND - 30], e = [S.HX + 14 + p.ex * 30, S.GROUND - 18 - p.ey * 40];
  const orbit = (u) => { const an = p.ph + (u - p.e) * p.sp; return [C[0] + Math.cos(an) * p.r, C[1] + (p.h - 0.5) * 50 + Math.sin(an) * p.r * 0.35]; };
  if (w < T20.wrap) { const k = smooth(after(w, p.e, T20.wrap - p.e)), o = orbit(w); return [lerp(e[0], o[0], k) + Math.sin(k * PI) * (p.ey - 0.5) * 30, lerp(e[1], o[1], k) - Math.sin(k * PI) * 18 * p.h]; }
  if (w < T20.hit) return orbit(w);
  const [x0, y0] = orbit(T20.hit), age = w - T20.hit, an = Math.atan2(y0 - C[1], x0 - C[0]), v = 50 + p.r * 2.5;
  return [x0 + Math.cos(an) * v * (1 - Math.exp(-age * 3)) / 3 + Math.sin(age * 2.5 + i) * 6, Math.min(S.GROUND - 1 - (i % 3), y0 + Math.sin(an) * v * (1 - Math.exp(-age * 3)) / 3 + age * (10 + p.h * 9))];
}
M({ id: 'luoying', name: '落英繽紛', desc: '橫掃一劍，花瓣如雪隨劍氣湧出，繞敵飛旋，花中藏刃', hit: T20.hit, fz: 0.42, rest: 10.2,
  impact: ['#fff4f8', '#2a0818'], flash: '#ffe8f0',
  hero(S) {
    const w = S.w; S.shadow(S.HX + 2, 24);
    if (w < T20.sweep) { const k = ease(after(w, 8.95, T20.sweep - 8.95)), ang = lerp(S.SH, 0.3, k); S.fig({ fist: [lerp(24, 27, k), lerp(11, 15, k)], ang, trail: k > 0.05 && k < 0.98 ? [1, 2, 3, 4].map((j) => [ang - j * 0.3, 0.22 / j]) : null }); return; }
    if (w < 9.9) { S.fig({ fist: [27, 15], ang: 0.3 }); return; }
    const k = ease(after(w, 9.9, 0.3)), ang = lerp(0.3, S.SH, k); S.fig({ fist: [lerp(27, 24, k), lerp(15, 11, k)], ang, trail: k < 1 ? [[ang + 0.3, 0.2], [ang + 0.6, 0.1]] : null });
  },
  front(S) {
    const w = S.w, g = S.g, Q = S.Q, cols = [Q.light, Q.mid, '#ffffff', Q.spark, '#ffc8dc'];
    if (S.sil) return;
    for (const [i, p] of PET.entries()) {
      if (w < p.e) continue; const [x, y] = petal20(S, p, i, w), fade = w > 12.3 ? 1 - after(w, 12.3, 0.5) : 1; if (fade <= 0) continue;
      const f = Math.floor(S.a * 9 + i) % 3; g.globalAlpha = fade; g.fillStyle = cols[i % cols.length]; g.fillRect(Math.round(x), Math.round(y), f === 1 ? 1 : 2, f === 0 ? 1 : f === 1 ? 2 : 1);
    }
    g.globalAlpha = 1;
    for (const [j, tc] of [9.46, 9.51, T20.hit].entries()) if (w >= tc && w < tc + (tc === T20.hit ? 0.2 : 0.06)) { const an = [0.4, -0.5, 0.2][j], cx = S.SX - 6, cy = S.GROUND - 30; slashLine(S, cx - Math.cos(an) * 28, cy - Math.sin(an) * 28, cx + Math.cos(an) * 28, cy + Math.sin(an) * 28, w > T20.hit ? 1 - after(w, T20.hit, 0.2) : 1); }
  },
  sfx: [[8.97, (A) => A.whoosh(0.25, 400, 2800, 0.45)], [9.04, (A) => A.shimmer(6, 1760)], [9.3, (A) => A.whirl(0.4, 0.25)], [9.46, (A) => A.tick(0.3)], [9.51, (A) => A.tick(0.35)], [T20.hit, (A) => A.shimmer(4, 2200)]],
  icon(g, k, Q) { I.hero(g); I.foe(g, 48, k < 0.85); const cols = [Q.light, '#fff', '#ffc8dc'];
    for (let i = 0; i < 18; i++) { const e = i * 0.012, u = clamp((k - e) / 0.4), an = i + k * 12, x = k < 0.55 ? lerp(18, 48 + Math.cos(an) * 8, u) : 48 + Math.cos(i) * (8 + (k - 0.55) * 30), y = k < 0.55 ? lerp(18, 18 + Math.sin(an) * 4, u) : 18 + Math.sin(i) * 4 + (k - 0.55) * 20; if (u > 0) { g.fillStyle = cols[i % 3]; g.fillRect(Math.round(x), Math.round(Math.min(27, y)), 2, 1); } } },
  peek: [9.15, 9.48, ['h', 0.3], 11.0],
});
