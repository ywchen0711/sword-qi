// The cast: ten swordsmen and ten villains (plus the original skeleton soldier), all built on Moonshadow's hero sheet.
// Each one is a palette remap of the hero's exact sprite colours, pixel accessories drawn in code that follow the head
// in every frame (the eye pixel is the anchor: x, y below are offsets from it, facing right), a blade of his own and,
// for the heroes, a colour of sword-qi. The figures are mirrored by the caller when they face left.

// ---- pixel helpers
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const px = (g, x, y, c) => R(g, x, y, 1, 1, c);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// rows of [dy, dx0, dx1] filled relative to (x, y)
function rows(g, x, y, list, c) { for (const [dy, a, b] of list) R(g, x + a, y + dy, b - a + 1, 1, c); }
function dots(g, x, y, list, c) { for (const [dx, dy] of list) px(g, x + dx, y + dy, c); }

// ---- the head geometry, per frame (from the sheet: the red eye pixel next to the cheek)
export const HEADO = [[0, 0], [1, -1], [0, 0], [1, 1]];                // shoulder / idle frames: the head bobs with his breathing
export const IDLE_EYE = HEADO.map(([x, y]) => [16 + x, 9 + y]);
export const ATK_EYE = [[39, 8], [28, 13, 1], [39, 8], [39, 8], [39, 8], [39, 8]];   // attack row (frame 1: mid-spin, face hidden)
export const RUN_EYE = [[36, 11], [36, 13], [36, 11], [36, 10], [36, 8], [35, 8], [36, 11], [36, 13], [36, 11], [36, 10], [36, 8], [35, 8]];
export const RUN = { y: 43, w: 48, h: 45, n: 12, ax: 24.8, ay: [44, 45, 45, 45, 44, 36, 44, 45, 45, 45, 44, 38] };
// the head in a shoulder frame (frame 0 coordinates; shifted by HEADO): what flies off when it is cut
export const HEAD_ROWS = [[0, 11, 21], [1, 11, 21], [2, 11, 21], [3, 11, 21], [4, 11, 21], [5, 11, 21], [6, 11, 21], [7, 11, 19], [8, 11, 18], [9, 11, 18], [10, 12, 18], [11, 13, 18], [12, 14, 18]];

// ---- the blades. len: blade length; w: 1-3 pixels broad; curve: how far the tip bends (刀); wave: a snaking blade;
// shaft/hilt: pole forward / grip behind the fist; gw: guard half-width; glow: a soft light round it
const STEEL = { len: 34, w: 2, curve: 0, edge: '#e2eaf6', body: '#76839e', guard: '#ffcc61', gw: 2, hilt: 4, grip: '#3a1410', pommel: '#ffcc61' };
export function drawBlade(g, fx, fy, ang, B, alpha = 1, shine = -1, flat = null, o = {}) {
  if (B.fan) return drawFan(g, fx, fy, ang, B, o.open ?? (o.noHilt ? 1 : 0), alpha, flat, o);   // 藍霞's folding fan (story mode)
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, sh = B.shaft || 0, L = B.len + sh, s0 = 3 + sh;
  const off = (s) => { const u = clamp((s - s0) / Math.max(1, L - s0)); return (B.curve || 0) * u * u + (B.wave ? Math.sin(s * 0.75) * B.wave : 0); };
  g.globalAlpha = alpha;
  if (B.glow && !flat && alpha > 0.5) { // a soft glow round the blade
    g.globalCompositeOperation = 'lighter';
    for (let s = s0; s <= L; s += 1) {
      const c = off(s), x = fx + dx * s + nx * c, y = fy + dy * s + ny * c, f = 0.35 * (o.glowK ?? 1);
      for (let k = -2; k <= B.w + 1; k++) { g.globalAlpha = alpha * f * (k < 0 || k >= B.w ? 0.55 : 0.25); px(g, x + nx * k, y + ny * k, B.glow); }
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
  }
  if (sh) for (let s = 2; s < s0; s += 0.5) px(g, fx + dx * s, fy + dy * s, flat || B.grip);       // the pole up to the blade
  for (let s = s0; s <= L; s += 0.5) {
    const c = off(s), x = fx + dx * s + nx * c, y = fy + dy * s + ny * c, lit = shine >= 0 && Math.abs(s - lerp(s0, L, shine)) < 2.5;
    px(g, x, y, flat || (lit ? '#ffffff' : B.edge));
    for (let k = 1; k < B.w; k++) if (B.square || s < L - 2 - 2 * k) px(g, x + nx * k, y + ny * k, flat || (lit ? '#dff0ff' : k === 1 ? B.body : B.back || B.body));
    if (B.rings && k3(s - s0) && s < L - 6) px(g, x + nx * B.w, y + ny * B.w, flat || B.rings);
  }
  const gs = sh ? s0 - 1 : 2;
  for (let k = -B.gw; k <= B.gw; k += 0.5) px(g, fx + dx * gs + nx * k, fy + dy * gs + ny * k, flat || B.guard);
  if (!o.noHilt) {
    const H = B.hilt || 4;
    for (let s = -H; s <= 1; s += 0.5) px(g, fx + dx * s, fy + dy * s, flat || (s < -H + 1 ? B.pommel || B.guard : B.wrap && Math.round(s) % 2 ? B.wrap : B.grip));
    if (B.tassel && !flat) { // a tassel hanging from the pommel
      const tx = fx - dx * (H + 0.5), ty = fy - dy * (H + 0.5);
      for (let i = 1; i <= 5; i++) px(g, tx + Math.sin((o.a || 0) * 3 + i * 0.7) * i * 0.18, ty + i, i < 2 ? B.guard : B.tassel);
    }
  }
  if (B.spark && !flat && alpha > 0.5) { // crackling lightning along the blade
    const ph = Math.floor((o.a || 0) * 14);
    for (let i = 0; i < 4; i++) {
      const r = rr(ph * 7 + i), s = lerp(s0, L, r), c = off(s), side = rr(ph * 3 + i * 5) < 0.5 ? -2 : B.w + 1;
      g.globalCompositeOperation = 'lighter'; px(g, fx + dx * s + nx * (c + side), fy + dy * s + ny * (c + side), B.spark); px(g, fx + dx * (s + 1) + nx * (c + side * 0.5), fy + dy * (s + 1) + ny * (c + side * 0.5), B.spark);
      g.globalCompositeOperation = 'source-over';
    }
  }
  g.globalAlpha = 1;
}
// ---- a folding fan (摺扇) in place of a blade: B.fan, len (rib length), spread (radians when fully open), rib / ribL
// (bamboo sticks), silk [two pleat shades], rim, motif (the painted clouds), pin. open 0 = shut (a stick along ang),
// 1 = a full arc centred on ang. Whole pixels, like the blades.
export function drawFan(g, fx, fy, ang, F, open = 0, alpha = 1, flat = null, o = {}) {
  const L = F.len || 13, k = clamp(open), c = (x) => flat || x;
  g.globalAlpha = alpha;
  if (F.glow && !flat && alpha > 0.5 && k > 0.5) { // a faint light round the open face
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * 0.18 * (o.glowK ?? 1);
    const sp = k * (F.spread || 2.7);
    for (let r = L * 0.4; r <= L + 2; r += 1) for (let j = 0, n = Math.ceil(sp * r * 1.4); j <= n; j++) { const an = ang - sp / 2 - 0.12 + (sp + 0.24) * j / n; px(g, fx + Math.cos(an) * r, fy + Math.sin(an) * r, F.glow); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
  }
  if (k < 0.1) { // shut: a slim stick of folded silk between two outer guards
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    for (let s = -2; s <= L; s += 0.5) {
      const x = fx + Math.cos(ang) * s, y = fy + Math.sin(ang) * s;
      px(g, x, y, c(s < 0.5 ? F.rib : s > L - 1.2 ? F.rim : F.silk[1]));
      if (s > 0.5 && s < L - 0.5) px(g, x + nx, y + ny, c(s > L * 0.4 ? F.silk[0] : F.rib));
      if (L > 15 && s > L * 0.3 && s < L - 1) px(g, x - nx, y - ny, c(F.rib));
    }
    px(g, fx - Math.cos(ang) * 2, fy - Math.sin(ang) * 2, c(F.pin || F.rim));
    g.globalAlpha = 1; return;
  }
  const sp = k * (F.spread || 2.7), a0 = ang - sp / 2, n = Math.max(3, Math.round(k * 11)), rIn = L * 0.4;
  for (let i = 0; i <= n; i++) { const an = a0 + sp * i / n; for (let s = 1; s < rIn + 0.6; s += 0.5) px(g, fx + Math.cos(an) * s, fy + Math.sin(an) * s, c(i % 2 ? F.rib : F.ribL || F.rib)); }
  const mid = (rIn + L) / 2;
  for (let r = rIn; r <= L; r += 0.5) {
    const m = Math.ceil(sp * r * 1.7);
    for (let j = 0; j <= m; j++) {
      const u = j / m, an = a0 + sp * u, seg = Math.min(n - 1, Math.floor(u * n));
      let col = r > L - 1 ? F.rim : seg % 2 ? F.silk[0] : F.silk[1];
      if (F.motif && k > 0.6) { // a band of cloud scrolls across the middle of the face, a few drops of light near the rim
        const d = r - mid, wave = Math.sin(u * 18) * 1.1;
        if (Math.abs(d - wave) < 0.5 && u > 0.12 && u < 0.88) col = F.motif;
        else if (r > L - 2.2 && r <= L - 1 && (Math.round(u * 40) % 9 === 0)) col = F.motif;
      }
      px(g, fx + Math.cos(an) * r, fy + Math.sin(an) * r, c(col));
    }
  }
  for (const an of [a0, a0 + sp]) for (let s = 1; s <= L; s += 0.5) px(g, fx + Math.cos(an) * s, fy + Math.sin(an) * s, c(F.rib));   // the two guard sticks
  px(g, fx, fy, c(F.pin || F.rim));
  g.globalAlpha = 1;
}
const k3 = (s) => Math.abs(s % 5) < 0.25;
const rr = (i) => { const s = Math.sin(i * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };

// ---- the front arm and fist (the shoulder sprite has its forearm erased): colours through the character's palette
export function drawArm(g, C, bx, by, fx, fy, sil) {
  const p = (c) => (sil ? '#000' : C.pc(c));
  const D = p('#130a1b'), B = p('#983e1d'), S = p('#671915'), O = p('#bc6c17'), E = p('#3b2a4e');
  const sx = bx + 21, sy = by + 15, bend = clamp((by + 18 - fy) / 6);
  const ex = lerp((sx + fx) / 2 + 1, bx + 25 + (fx - bx - 24) * 0.5, bend), ey = lerp((sy + fy) / 2 + 1, Math.min(by + 21, fy + 8), bend);
  for (let k = 0; k <= 1; k += 0.1) { const x = lerp(sx, ex, k), y = lerp(sy, ey, k); px(g, x, y, D); px(g, x + 1, y, D); px(g, x - 1, y + 1, D); px(g, x + 2, y, E); }
  for (let k = 0; k <= 1; k += 0.1) { const x = lerp(ex, fx + 1, k), y = lerp(ey, fy + 2, k); px(g, x, y, S); px(g, x + 1, y, B); px(g, x + 2, y, S); }
  px(g, ex + 1, ey - 1, O);
}
export function drawFist(g, C, fx, fy, sil) {
  const p = (c) => (sil ? '#000' : C.pc(c)), x = Math.round(fx), y = Math.round(fy);
  R(g, x - 2, y - 2, 5, 5, p('#671915')); R(g, x - 1, y - 1, 3, 3, p('#983e1d')); R(g, x - 1, y - 1, 3, 1, p('#e1924d')); R(g, x - 1, y, 1, 1, p('#bc6c17'));
}

// ---- accessories. layer: 'back' (behind the head, flies with it), 'head', 'body' (stays with the body when cut).
// noface: the face is hidden in this frame (mid-spin) so masks, beards and patches are skipped.
const ACC = {
  cap: { layer: 'head', draw(g, x, y, o) { // a neat dome of hair over the hero's spiky crown
    const [L, M, D] = o.c;
    rows(g, x, y, [[-8, -1, 2], [-7, -3, 3], [-6, -5, 4], [-5, -6, 4], [-4, -6, 4], [-3, -6, 3]], M);
    rows(g, x, y, [[-7, -2, 0], [-6, -4, -2], [-5, -5, -4]], L);
    dots(g, x, y, [[3, -7], [4, -6], [4, -5], [4, -4], [3, -3], [-6, -3], [-6, -4]], D);
  } },
  topknot: { layer: 'head', draw(g, x, y, o) {
    const [L, M] = o.c;
    rows(g, x, y, [[-11, -2, 0], [-10, -3, 1], [-9, -3, 1]], M); dots(g, x, y, [[-2, -11], [-3, -10]], L);
    if (o.pin) { R(g, x - 6, y - 10, 10, 1, o.pin); px(g, x + 4, y - 10, o.pin2 || o.pin); px(g, x - 7, y - 10, o.pin2 || o.pin); }
  } },
  crown: { layer: 'head', draw(g, x, y, o) { // a small gold guan on the crown of the head, a pin through it
    const [L, M, D] = o.c;
    rows(g, x, y, [[-10, -2, 0], [-9, -3, 1]], M); dots(g, x, y, [[-3, -10], [1, -10], [-1, -11]], L); px(g, x - 2, y - 10, L);
    R(g, x - 6, y - 9, 10, 1, L); px(g, x + 4, y - 9, D); px(g, x - 7, y - 9, D);
  } },
  ponytail: { layer: 'back', draw(g, x, y, o, a) {
    const [L, M, D] = o.c, N = o.len || 12;
    // tied high at the back of the crown, streaming back in the wind
    for (let i = 0; i < N; i++) { const k = i / N, sx = -6 - i * 0.85, sy = -8 + i * 0.5 + Math.sin(a * 3 + i * 0.55) * k * 1.6; R(g, x + sx, y + sy, 1, k < 0.65 ? 2 : 1, i % 3 === 0 ? L : i % 3 === 2 ? D : M); }
    if (o.ribbon) { R(g, x - 7, y - 9, 2, 2, o.ribbon); for (let k = 0; k < 2; k++) for (let i = 1; i <= 5; i++) px(g, x - 7 - i * 0.9, y - 8 + k * 1.5 + i * 0.7 + Math.sin(a * 5 + i * 0.8 + k) * 0.6, o.ribbon); }
  } },
  longhair: { layer: 'back', draw(g, x, y, o, a) {
    const [L, M, D] = o.c, N = o.len || 13;
    for (let i = 0; i < N; i++) { const k = i / N, sx = -7 - i * 0.12 + Math.sin(a * 2 + i * 0.4) * k * 1.2; R(g, x + sx, y - 4 + i, k < 0.75 ? 3 : 2, 1, M); px(g, x + sx, y - 4 + i, D); if (i % 3 === 0) px(g, x + sx + 1, y - 4 + i, L); }
  } },
  sidelock: { layer: 'head', draw(g, x, y, o) { const [L, M] = o.c; R(g, x - 3, y - 2, 1, 7, M); px(g, x - 3, y - 2, L); } },
  spiky: { layer: 'head', draw(g, x, y, o) {
    const [L, M, D] = o.c;
    dots(g, x, y, [[-5, -7], [-6, -6], [-7, -5], [-8, -4], [-3, -9], [-4, -8], [-2, -9], [0, -9], [1, -10], [1, -9], [3, -9], [4, -8], [5, -7], [5, -6], [-6, -4]], M);
    dots(g, x, y, [[-3, -10], [1, -11], [4, -9], [6, -7], [-8, -5], [-9, -4]], L);
    dots(g, x, y, [[-7, -4], [-5, -6], [2, -9], [5, -5]], D);
  } },
  strands: { layer: 'head', draw(g, x, y, o, a) { // messy loose strands
    const [L, M] = o.c, w = Math.round(Math.sin(a * 3) * 0.6);
    dots(g, x, y, [[-7, -5], [-8, -4 + w], [-6, -8], [-7, -9], [5, -6], [6, -5 + w], [1, -9], [2, -10], [-3, -9], [-9, -3 + w]], M);
    dots(g, x, y, [[-7, -8], [2, -11], [-2, -10]], L);
  } },
  bald: { layer: 'head', draw(g, x, y, o) { // a shaved head (the hair is already remapped to skin)
    const [L, M, D] = o.c;
    rows(g, x, y, [[-8, -2, 1], [-7, -4, 2], [-6, -5, 3], [-5, -6, 3], [-4, -6, 3], [-3, -6, 3]], M);
    rows(g, x, y, [[-7, -3, -1], [-6, -4, -3]], L); dots(g, x, y, [[3, -5], [3, -4], [2, -7], [-6, -3]], D);
  } },
  monkdots: { layer: 'head', draw(g, x, y, o) { dots(g, x, y, [[-3, -6], [-1, -6], [1, -6]], o.c); } },
  headband: { layer: 'head', draw(g, x, y, o, a) {
    const [c0, c1] = o.c, N = o.len || 7;
    R(g, x - 6, y - 3, 10, 1, c0); R(g, x - 7, y - 3, 1, 2, c1);
    for (let k = 0; k < 2; k++) for (let i = 1; i <= N - k * 2; i++) px(g, x - 7 - i, y - 3 + k * 1.2 + i * 0.35 + Math.sin(a * 6 + i * 0.8 + k * 1.7) * Math.min(i, 5) * 0.3, i % 2 ? c0 : c1);
  } },
  circlet: { layer: 'head', draw(g, x, y, o, a, sil) {
    const [c0, gem] = o.c; R(g, x - 5, y - 3, 9, 1, c0); R(g, x + 1, y - 4, 1, 2, gem);
    if (!sil) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 + 0.3 * Math.sin(a * 5); px(g, x, y - 4, gem); px(g, x + 2, y - 4, gem); px(g, x + 1, y - 5, gem); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  } },
  strawhat: { layer: 'head', draw(g, x, y, o) { // 斗笠: a wide cone of woven straw
    const [L, M, D] = o.c, hw = [0.5, 1.5, 2.5, 4, 5.5, 7, 8.5];
    for (let i = 0; i < hw.length; i++) {
      const y0 = y - 12 + i, a0 = Math.round(x - 1 - hw[i]), a1 = Math.round(x - 1 + hw[i]);
      R(g, a0, y0, a1 - a0 + 1, 1, i % 2 ? M : L);
      px(g, a1, y0, D); if (i > 2) px(g, a1 - 1, y0, i % 2 ? D : M);
      if (i > 1 && i % 2 === 0) for (let xx = a0 + 1; xx < a1 - 1; xx += 3) px(g, xx, y0, M);
    }
    R(g, x - 11, y - 5, 21, 1, D); R(g, x - 10, y - 5, 8, 1, M);
    px(g, x - 1, y - 13, D);
  } },
  helmet: { layer: 'head', draw(g, x, y, o, a) {
    const [L, M, D] = o.c;
    rows(g, x, y, [[-9, -2, 1], [-8, -4, 2], [-7, -5, 3], [-6, -6, 3], [-5, -6, 4], [-4, -6, 4]], M);
    rows(g, x, y, [[-8, -3, -1], [-7, -4, -3], [-6, -5, -5]], L); dots(g, x, y, [[3, -7], [3, -6], [4, -5]], D);
    R(g, x - 7, y - 3, 12, 1, D); px(g, x - 4, y - 3, L); px(g, x, y - 3, L);
    rows(g, x, y, [[-2, -6, -4], [-1, -6, -4], [0, -6, -4], [1, -5, -4]], M); dots(g, x, y, [[-4, -2], [-4, 0]], L);
    if (o.plume) { // 紅纓: a tassel blowing back off the crown
      px(g, x - 1, y - 10, L);
      for (let i = 0; i < 9; i++) { const sx = -1 - i * 0.85, sy = -11 - (i < 3 ? i * 0.7 : 2.1 - (i - 3) * 0.55) + Math.sin(a * 4 + i * 0.6) * i * 0.12; R(g, x + sx, y + sy, 2, i < 6 ? 2 : 1, i % 3 === 2 ? o.plume[1] : o.plume[0]); }
    }
    if (o.horns) {
      const [h0, h1] = o.horns;
      dots(g, x, y, [[-7, -6], [-8, -7], [-9, -8], [-9, -9], [-9, -10], [3, -8], [4, -9], [5, -10], [5, -11]], h0);
      dots(g, x, y, [[-8, -11], [-9, -11], [4, -12], [5, -12], [-7, -5], [2, -8]], h1);
    }
  } },
  eunuchhat: { layer: 'head', draw(g, x, y, o, a) {
    const [K, band, orn] = o.c;
    rows(g, x, y, [[-11, -3, 0], [-10, -4, 1], [-9, -5, 2], [-8, -5, 3], [-7, -5, 3], [-6, -6, 3], [-5, -6, 3], [-4, -6, 4]], K);
    rows(g, x, y, [[-10, -3, -2], [-9, -4, -4]], '#3a3448');
    R(g, x - 7, y - 3, 12, 1, band); px(g, x + 3, y - 7, orn); px(g, x + 3, y - 6, orn); px(g, x - 2, y - 12, orn);
    for (let i = 0; i < 7; i++) px(g, x - 8 - Math.sin(a * 2.4 + i * 0.6) * i * 0.15, y - 3 + i, K); // the hat's ribbon down his back
  } },
  hood: { layer: 'head', draw(g, x, y, o) {
    const [L, M, D] = o.c;
    rows(g, x, y, [[-10, -3, 1], [-9, -5, 2], [-8, -6, 3], [-7, -7, 4], [-6, -7, 4], [-5, -7, 4], [-4, -7, 4], [-3, -7, 4]], M);
    for (let r = -2; r <= 4; r++) R(g, x - 7, y + r, 5, 1, M);
    rows(g, x, y, [[5, -8, -3], [6, -8, -4], [7, -7, -5]], D);
    R(g, x - 3, y - 3, 8, 1, L); R(g, x - 3, y - 2, 1, 6, L); dots(g, x, y, [[-7, -6], [-7, -5], [-7, -4], [-8, 5]], D);
  } },
  mask: { layer: 'head', face: true, draw(g, x, y, o, a) { // a cloth over the lower face, tied at the back
    const [M, L] = o.c;
    rows(g, x, y, [[1, -2, 3], [2, -2, 3], [3, -2, 3], [4, -1, 2]], M); R(g, x - 2, y + 1, 5, 1, L);
    R(g, x - 5, y + 1, 3, 1, M);
    if (o.tails !== false) for (let i = 1; i <= 3; i++) px(g, x - 5 - i, y + 1 + i * 0.5 + Math.sin(a * 6 + i) * 0.4, M);
  } },
  eyepatch: { layer: 'head', face: true, draw(g, x, y, o) {
    R(g, x - 1, y - 1, 3, 2, o.c); px(g, x, y - 1, '#3a3438');
    dots(g, x, y, [[-2, -2], [-3, -2], [-4, -3], [-5, -3], [2, -2]], o.c);
  } },
  beard: { layer: 'head', face: true, draw(g, x, y, o) {
    const [M, D] = o.c;
    rows(g, x, y, [[1, 1, 2], [2, -2, 2], [3, -2, 2], [4, -1, 2], [5, 0, 2], [6, 1, 1]], M);
    dots(g, x, y, [[-2, 3], [-1, 4], [0, 5], [1, 6], [2, 4]], D);
  } },
  stubble: { layer: 'head', face: true, draw(g, x, y, o) { g.globalAlpha = 0.85; dots(g, x, y, [[-1, 2], [1, 2], [2, 2], [-2, 3], [0, 3], [2, 3], [1, 1]], o.c); g.globalAlpha = 1; } },
  goatee: { layer: 'head', face: true, draw(g, x, y, o) {
    const [M, D] = o.c; rows(g, x, y, [[1, 1, 2], [3, -1, 2], [4, 0, 2], [5, 1, 2], [6, 1, 2], [7, 1, 1], [8, 1, 1]], M); dots(g, x, y, [[0, 4], [1, 6], [1, 8]], D);
  } },
  lips: { layer: 'head', face: true, draw(g, x, y, o) { px(g, x + 2, y + 2, o.c); } },
  blush: { layer: 'head', face: true, draw(g, x, y, o) { g.globalAlpha = 0.7; px(g, x + 1, y + 1, o.c); px(g, x - 1, y + 1, o.c); g.globalAlpha = 1; } },
  warpaint: { layer: 'head', face: true, draw(g, x, y, o) { R(g, x - 2, y + 1, 4, 1, o.c); px(g, x - 3, y, o.c); } },
  glow: { layer: 'head', face: true, draw(g, x, y, o, a, sil) { // eyes burning in the dark
    if (sil) return;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.25 * Math.sin(a * 4);
    R(g, x - 1, y, 3, 1, o.c); R(g, x, y - 1, 1, 3, o.c); g.globalAlpha *= 0.5; R(g, x - 3, y, 7, 1, o.c);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  } },
  oni: { layer: 'head', draw(g, x, y, o, a, sil, noface) { // 鬼面: a white demon mask with red lines and horns
    const [W, S, Rd, H] = o.c;
    dots(g, x, y, [[-2, -9], [-2, -10], [-1, -11], [2, -9], [3, -10], [3, -11]], H); dots(g, x, y, [[-1, -12], [4, -12]], Rd);
    if (noface) return;
    rows(g, x, y, [[-3, -2, 2], [-2, -2, 3], [-1, -2, 3], [0, -2, 3], [1, -2, 3], [2, -2, 3], [3, -1, 3], [4, 0, 2]], W);
    R(g, x - 2, y - 3, 1, 7, S);
    R(g, x - 1, y - 2, 4, 1, Rd); px(g, x + 3, y - 3, Rd); dots(g, x, y, [[1, 1], [2, 2], [-1, 1]], Rd);
    R(g, x, y, 1, 1, '#000'); R(g, x + 2, y, 1, 1, '#000');
    R(g, x, y + 3, 4, 1, '#100608'); dots(g, x, y, [[1, 3], [3, 3]], W);
    if (!sil) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; px(g, x, y, '#ff3020'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  } },
  wolf: { layer: 'head', draw(g, x, y, o) { // a wolf's pelt worn as a hood, the snout over his brow
    const [L, M, D] = o.c;
    rows(g, x, y, [[-10, -5, 2], [-9, -6, 3], [-8, -7, 4], [-7, -7, 5], [-6, -7, 6], [-5, -7, 7], [-4, -7, 7], [-3, -7, 3]], M);
    rows(g, x, y, [[-10, -4, 0], [-9, -5, -2], [-6, 5, 6]], L);
    dots(g, x, y, [[-5, -12], [-5, -11], [-4, -11], [0, -12], [0, -11], [1, -11]], D); px(g, x - 4, y - 12, D);
    px(g, x + 8, y - 5, '#0a0808'); dots(g, x, y, [[5, -3], [7, -3]], '#f4f0e4'); px(g, x + 3, y - 7, '#ffd040');
    for (let r = -2; r <= 6; r++) R(g, x - 8, y + r, r > 4 ? 2 : 3, 1, r % 2 ? D : M);
  } },
  turban: { layer: 'head', draw(g, x, y, o, a) {
    const [L, M, D, gem] = o.c;
    rows(g, x, y, [[-9, -3, 1], [-8, -5, 3], [-7, -6, 4], [-6, -6, 4], [-5, -6, 4], [-4, -6, 4], [-3, -6, 3]], M);
    rows(g, x, y, [[-8, -4, 0], [-6, -5, 2], [-4, -4, 3]], L); dots(g, x, y, [[4, -7], [4, -5], [-6, -6], [3, -3]], D);
    px(g, x + 1, y - 6, gem); px(g, x + 1, y - 5, '#ffd060');
    for (let i = 0; i < 8; i++) R(g, x - 7 - i * 0.25 - Math.sin(a * 2.8 + i * 0.6) * i * 0.15, y - 4 + i, 2, 1, i % 3 ? M : D);
  } },
  furcollar: { layer: 'body', draw(g, x, y, o) {
    const [L, M, D] = o.c;
    rows(g, x, y, [[4, -7, 3], [5, -8, 4], [6, -9, 4], [7, -9, 3], [8, -8, 1]], M);
    dots(g, x, y, [[-6, 4], [-3, 4], [0, 4], [2, 5], [-7, 5], [-5, 6], [-1, 6]], L); dots(g, x, y, [[-9, 7], [-4, 8], [-1, 8], [3, 7], [4, 6], [-8, 8]], D);
  } },
  beads: { layer: 'body', draw(g, x, y, o) {
    const [b0, b1, big] = o.c;
    for (let i = 0; i <= 10; i++) { const u = i / 10; px(g, x - 5 + u * 8, y + 4 + Math.sin(u * Math.PI) * 6, i % 2 ? b1 : b0); }
    R(g, x - 2, y + 10, 2, 2, big);
  } },
  scarf: { layer: 'body', draw(g, x, y, o, a) { // wrapped round the neck, the tail streaming back
    const [M, L] = o.c;
    R(g, x - 3, y + 4, 6, 2, M); R(g, x - 3, y + 4, 6, 1, L);
    for (let i = 1; i <= (o.len || 8); i++) R(g, x - 3 - i, y + 5 + i * 0.4 + Math.sin(a * 5 + i * 0.7) * Math.min(i, 5) * 0.3, 1, i < 6 ? 2 : 1, i % 3 ? M : L);
  } },
  blindfold: { layer: 'head', face: true, draw(g, x, y, o, a) { // a band of cloth over the eyes, its ends lifting in the wind
    const [M, L] = o.c;
    R(g, x - 6, y - 1, 10, 2, M); R(g, x - 2, y - 1, 6, 1, L);
    for (let k = 0; k < 2; k++) for (let i = 1; i <= 6; i++) px(g, x - 6 - i, y - 1 + k + i * 0.3 + Math.sin(a * 4 + i * 0.7 + k * 1.3) * Math.min(i, 4) * 0.3, k ? M : L);
  } },
  longbeard: { layer: 'head', face: true, draw(g, x, y, o, a) { // an old man's long beard, stirring
    const [M, D] = o.c, s = Math.round(Math.sin(a * 1.5) * 0.6);
    rows(g, x, y, [[1, 0, 2], [2, -2, 3], [3, -2, 3], [4, -1, 3], [5, -1, 2], [6, 0, 2], [7, 0, 2]], M);
    R(g, x + s, y + 8, 2, 1, M); R(g, x + s, y + 9, 1, 1, M); dots(g, x, y, [[-1, 4], [0, 6], [1, 7], [3, 2], [1, 3]], D);
    rows(g, x, y, [[-1, 3, 4]], M);   // the white brow
  } },
    gourd: { layer: 'back', draw(g, x, y, o) { // a wine gourd slung at his hip
    const [L, M, D, cord] = o.c;
    R(g, x - 10, y + 13, 2, 2, M); px(g, x - 10, y + 13, L);
    rows(g, x, y, [[15, -10, -9], [16, -11, -8], [17, -12, -7], [18, -12, -7], [19, -11, -8]], M);
    dots(g, x, y, [[-11, 16], [-12, 17], [-11, 17]], L); dots(g, x, y, [[-7, 17], [-7, 18], [-8, 19]], D);
    R(g, x - 11, y + 15, 4, 1, cord); px(g, x - 8, y + 12, cord); px(g, x - 7, y + 11, cord);
  } },

  // ---- for 藍霞篇 (story mode's second tale)
  hairpin: { layer: 'head', draw(g, x, y, o, a) { // a slender pin through the knot, a bead swinging from it
    const [pin, bead] = o.c; R(g, x - 7, y - 10, 7, 1, pin); px(g, x - 8, y - 11, pin);
    const s = Math.round(Math.sin(a * 3) * 0.6); px(g, x - 7 + s, y - 9, pin); px(g, x - 7 + s, y - 8, bead); px(g, x - 7 + s, y - 7, bead);
  } },
  bun: { layer: 'head', draw(g, x, y, o) { // a high knot of hair at the back of the crown
    const [L, M, D] = o.c; rows(g, x, y, [[-12, -5, -2], [-11, -6, -1], [-10, -6, -1], [-9, -5, -2]], M); dots(g, x, y, [[-5, -12], [-6, -11]], L); dots(g, x, y, [[-2, -10], [-3, -9]], D);
  } },
  fringe: { layer: 'head', face: true, draw(g, x, y, o) { const [L, M] = o.c; rows(g, x, y, [[-3, -1, 3], [-2, 2, 3]], M); px(g, x, y - 3, L); px(g, x + 3, y - 1, M); } },
  silvermask: { layer: 'head', face: true, draw(g, x, y, o, a, sil) { // a smooth silver mask over the whole face, two dark slits
    const [L, M, D] = o.c;
    rows(g, x, y, [[-4, -1, 3], [-3, -2, 4], [-2, -2, 4], [-1, -2, 4], [0, -2, 4], [1, -2, 4], [2, -1, 4], [3, -1, 3], [4, 0, 2]], M);
    rows(g, x, y, [[-4, 0, 2], [-3, 0, 1]], L); dots(g, x, y, [[4, -1], [4, 0], [4, 1], [3, 2], [2, 4]], D);
    R(g, x - 1, y, 2, 1, '#0a0a12'); R(g, x + 2, y, 2, 1, '#0a0a12'); R(g, x, y + 3, 2, 1, D);
    if (!sil) { g.globalAlpha = 0.6 + 0.3 * Math.sin(a * 3); px(g, x + 1, y - 3, '#ffffff'); g.globalAlpha = 1; }
  } },
  oddeye: { layer: 'head', face: true, draw(g, x, y, o, a, sil) { // one eye sunk and hollow, the other pale and staring
    R(g, x - 1, y - 1, 3, 3, o.c[0]); px(g, x, y, o.c[1]);
    if (!sil) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.3 * Math.sin(a * 2); px(g, x, y, o.c[1]); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    px(g, x + 3, y, o.c[2] || '#e8f0e0');
  } },
  sabreback: { layer: 'back', draw(g, x, y, o) { // a sabre slung across the back, its hilt over the shoulder
    const [hilt, guard, sheath] = o.c;
    for (let i = 0; i < 9; i++) px(g, x - 10 + i * 0.5, y + 10 - i * 1.2, sheath);
    R(g, x - 7, y - 1, 3, 1, guard); for (let i = 1; i <= 4; i++) px(g, x - 5 + i * 0.4, y - 1 - i, hilt);
  } },
  scholarcap: { layer: 'head', draw(g, x, y, o, a) { // 方巾: a soft square scholar's cap, its two ribbons down the back
    const [L, M, D] = o.c;
    rows(g, x, y, [[-11, -4, 2], [-10, -5, 3], [-9, -5, 3], [-8, -6, 3], [-7, -6, 4], [-6, -6, 4], [-5, -6, 4], [-4, -6, 3]], M);
    R(g, x - 4, y - 11, 7, 1, L); R(g, x - 6, y - 4, 10, 1, D); px(g, x - 1, y - 8, D); px(g, x - 1, y - 7, D);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 7; i++) px(g, x - 7 - k - Math.sin(a * 2 + i * 0.6 + k) * i * 0.12, y - 6 + i * 1.1, k ? D : M);
  } },
  greybeard: { layer: 'head', face: true, draw(g, x, y, o) { // a thin scholar's beard and moustache
    const [M, D] = o.c; rows(g, x, y, [[2, 1, 3], [3, 1, 2], [4, 1, 2], [5, 1, 1], [6, 1, 1], [7, 1, 1]], M); px(g, x + 3, y + 3, D); px(g, x, y + 2, D);
  } },
  hump: { layer: 'body', draw(g, x, y, o) { // the hunched back: a hump high between the shoulders, the head pushed forward
    const [L, M, D] = o.c;
    rows(g, x, y, [[-2, -9, -6], [-1, -11, -5], [0, -12, -5], [1, -13, -5], [2, -14, -5], [3, -14, -5], [4, -14, -6], [5, -13, -6], [6, -12, -7], [7, -11, -8]], M);
    dots(g, x, y, [[-9, -2], [-8, -2], [-10, -1], [-11, 0], [-12, 1], [-13, 2]], L); dots(g, x, y, [[-14, 4], [-13, 5], [-12, 6], [-11, 7], [-8, 7], [-7, 6]], D);
  } },
  fangs: { layer: 'head', face: true, draw(g, x, y, o) { R(g, x, y + 3, 4, 1, '#140808'); px(g, x + 1, y + 3, o.c); px(g, x + 3, y + 3, o.c); px(g, x + 1, y + 4, o.c); } },
  wisps: { layer: 'head', draw(g, x, y, o, a) { // thin lank hair hanging from a bald crown
    const [M, D] = o.c; for (let k = 0; k < 4; k++) for (let i = 0; i < 5 + k; i++) px(g, x - 7 + k * 0.6 + Math.sin(a * 2 + i * 0.5 + k) * 0.4, y - 5 + i, k % 2 ? D : M);
  } },
  snakecrest: { layer: 'head', draw(g, x, y, o, a, sil) { // a silver circlet that rises into a coiled snake's head at the brow
    const [c0, c1, eye] = o.c;
    R(g, x - 6, y - 4, 10, 1, c0); dots(g, x, y, [[3, -5], [4, -6], [3, -7], [2, -7], [1, -6], [2, -8], [3, -9]], c0); dots(g, x, y, [[4, -9], [4, -8], [-5, -5]], c1);
    if (!sil) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6 + 0.3 * Math.sin(a * 4); px(g, x + 4, y - 9, eye); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  } },
};
export function drawAcc(g, C, layer, x, y, a, sil = false, noface = false) {
  for (const [id, o] of C.acc || []) {
    const A = ACC[id]; if (!A || A.layer !== layer) continue;
    if (noface && A.face) continue;
    A.draw(g, Math.round(x), Math.round(y), o, a, sil, noface);
  }
}

// ---- the roster
// palettes: hair [light, mid, dark], skin [light, mid, dark], cloak [edge, mid, dark], metal [light, mid, dark, deep],
// leather [2], cloth [dark, mid, light] (his body suit), eye
const H = (o) => ({ side: 'hero', ...o });
const V = (o) => ({ side: 'villain', ...o });
export const HEROES = [
  H({ id: 'shen', name: '沈孤鴻', title: '月下孤劍', look: '銀髮紅氅、金甲，鋼劍，藍色劍氣（原版）',
    pal: null, blade: STEEL, original: true,   // drawn exactly as before the cast existed: the sheet's own attack blade
    qi: { dark: '#16348a', mid: '#2f6ee8', outer: '#2a64ff', light: '#8cc8ff', spark: '#bfe4ff', smear: '#4a90ff', smearL: '#bfe2ff', trail: '#a8d4ff', flash: '#ff3040', flash2: 'rgba(255,40,60,0.5)' } }),
  H({ id: 'ye', name: '葉無塵', title: '白衣劍仙', look: '白衣銀甲、黑髮束髻插玉簪、長髮披背，細長白光劍，白色劍氣',
    pal: { hair: ['#7480a6', '#454c6c', '#2a2e44'], skin: ['#ffe4cc', '#e8b490', '#b07c5c'], cloak: ['#f6f8fc', '#c8d0e2', '#a8b2ca'], metal: ['#ffffff', '#c4cee0', '#8a96b0', '#646e88'], leather: ['#46506a', '#46506a'], cloth: ['#7e8aa6', '#b8c2d8', '#eef2fa'], eye: '#9fd8ff' },
    acc: [['longhair', { c: ['#7480a6', '#454c6c', '#2a2e44'], len: 15 }], ['cap', { c: ['#7480a6', '#454c6c', '#2a2e44'] }], ['topknot', { c: ['#9aa6cc', '#6a76a0'], pin: '#8ff0c0', pin2: '#ffffff' }]],
    blade: { len: 38, w: 1, curve: 0, edge: '#ffffff', body: '#cfe0ff', guard: '#e6ecf8', gw: 2, hilt: 5, grip: '#c8d0e2', pommel: '#8ff0c0', glow: '#a8d8ff', tassel: '#e8f0ff' },
    qi: { dark: '#4a5aa0', mid: '#c8d8ff', outer: '#8ea6ff', light: '#eef4ff', spark: '#ffffff', flash: '#bfe0ff' } }),
  H({ id: 'xiao', name: '蕭寒舟', title: '斗笠浪人', look: '斗笠、灰圍巾隨風，靛藍布衣鐵甲，彎刀，冰青劍氣',
    pal: { hair: ['#5a4636', '#3e3026', '#2a2019'], skin: ['#f2b98a', '#c98454', '#8f5530'], cloak: ['#4a68b0', '#26396e', '#1d2c58'], metal: ['#c4beae', '#857f72', '#5a564c', '#423e36'], leather: ['#3b2a1e', '#3b2a1e'], cloth: ['#141826', '#3a4560', '#6c7ea0'], eye: '#9ff0ff' },
    acc: [['scarf', { c: ['#8e98aa', '#c6ceda'], len: 10 }], ['strawhat', { c: ['#e6c47a', '#b48a42', '#6e4c22'] }]],
    blade: { len: 34, w: 2, curve: 4, edge: '#eef8ff', body: '#8fa3b8', guard: '#26262e', gw: 2.5, hilt: 6, grip: '#1c1c2a', wrap: '#d8d8e6', pommel: '#26262e' },
    qi: { dark: '#0a5a7a', mid: '#30c8f0', outer: '#18a8e0', light: '#b8f4ff', spark: '#e0fbff', flash: '#60e8ff' } }),
  H({ id: 'yan', name: '燕赤霄', title: '紅袍刀狂', look: '赤紅亂髮、黑頭帶長飄帶，赤袍黑鐵甲，寬背烈焰刀，赤紅劍氣',
    pal: { hair: ['#ff7a40', '#d03a1e', '#8e1e14'], skin: ['#ffc28a', '#d8844a', '#9a4e26'], cloak: ['#ff4a1e', '#b0160e', '#8a100c'], metal: ['#7a7a84', '#44444e', '#2a2a32', '#1c1c22'], leather: ['#2a0e0a', '#2a0e0a'], cloth: ['#1c0606', '#5e1c14', '#a23e22'], eye: '#ffd040' },
    acc: [['spiky', { c: ['#ff9a5a', '#d03a1e', '#8e1e14'] }], ['headband', { c: ['#18181c', '#d01818'], len: 9 }]],
    blade: { len: 31, w: 3, curve: 3, edge: '#fff4e0', body: '#ff9a4a', back: '#c04a20', guard: '#ffcc61', gw: 2.5, hilt: 5, grip: '#2a0e0a', glow: '#ff5a1a' },
    qi: { dark: '#6a0010', mid: '#ff2a3a', outer: '#d0001e', light: '#ffb0a8', spark: '#ffd0c8', flash: '#ff3040' } }),
  H({ id: 'liu', name: '柳青嵐', title: '青衫劍俠', look: '黑長馬尾繫翠帶，青衫銀甲，翠玉劍與劍穗，翠綠劍氣',
    pal: { hair: ['#6e7088', '#3e4052', '#24252e'], skin: ['#ffd8b4', '#e0a27a', '#a86a48'], cloak: ['#3ad6a0', '#148a64', '#0e6a4e'], metal: ['#eafaf2', '#9ccab8', '#5e8c7c', '#42685c'], leather: ['#1e3a30', '#1e3a30'], cloth: ['#0e1c18', '#2e5a4c', '#5e9a84'], eye: '#6affc4' },
    acc: [['ponytail', { c: ['#6e7088', '#3e4052', '#24252e'], len: 14, ribbon: '#5af0b8' }], ['cap', { c: ['#6e7088', '#3e4052', '#24252e'] }]],
    blade: { len: 35, w: 2, curve: 0, edge: '#f0fff8', body: '#8ee8c4', guard: '#3ad6a0', gw: 2, hilt: 5, grip: '#1e3a30', pommel: '#3ad6a0', glow: '#2affa0', tassel: '#3ad6a0' },
    qi: { dark: '#0a5a3a', mid: '#3affa8', outer: '#10c87a', light: '#c8ffe8', spark: '#e8fff4', flash: '#40ffb0' } }),
  H({ id: 'huo', name: '霍長風', title: '獨眼刀客', look: '黑眼罩、短髮鬍渣，褐色皮甲，厚背砍刀，琥珀劍氣',
    pal: { hair: ['#665c5c', '#3c3434', '#241f1f'], skin: ['#e8a878', '#b87048', '#7a4228'], cloak: ['#9a6638', '#5e3c20', '#4c3018'], metal: ['#e8c070', '#a07830', '#6e5020', '#4e3818'], leather: ['#3a2214', '#3a2214'], cloth: ['#1a140e', '#4a3a2a', '#7a6448'], eye: '#ffb84a' },
    acc: [['cap', { c: ['#665c5c', '#3c3434', '#241f1f'] }], ['stubble', { c: '#2a2020' }], ['eyepatch', { c: '#0c0a0c' }]],
    blade: { len: 29, w: 3, curve: 1, square: true, edge: '#f4ece0', body: '#a09890', back: '#5e5852', guard: '#a07830', gw: 2, hilt: 6, grip: '#3a2214', wrap: '#6e5020' },
    qi: { dark: '#7a3a00', mid: '#ffa21a', outer: '#e07000', light: '#ffe0a0', spark: '#fff0c8', flash: '#ffb030' } }),
  H({ id: 'lei', name: '雷驚鴻', title: '紫電劍客', look: '紫黑沖天髮、銀額環紫寶石，紫氅鋼甲，電光劍，紫色劍氣',
    pal: { hair: ['#7a68b8', '#463a78', '#2a2248'], skin: ['#ffd2b0', '#dc9a72', '#a0624a'], cloak: ['#b05aff', '#6a20c4', '#52169e'], metal: ['#dce6ff', '#8e9ccc', '#5c6a9a', '#424e76'], leather: ['#24183a', '#24183a'], cloth: ['#120a22', '#3e2a6a', '#7a5ab0'], eye: '#f0e0ff' },
    acc: [['spiky', { c: ['#9a88d8', '#463a78', '#2a2248'] }], ['circlet', { c: ['#e8eeff', '#c060ff'] }]],
    blade: { len: 34, w: 2, curve: 0, edge: '#ffffff', body: '#c8a8ff', guard: '#8e9ccc', gw: 2, hilt: 5, grip: '#24183a', pommel: '#c060ff', glow: '#8a4aff', spark: '#e8d8ff' },
    qi: { dark: '#3a0a7a', mid: '#b86aff', outer: '#7a2aff', light: '#e8d0ff', spark: '#ffffff', flash: '#d080ff' } }),
  H({ id: 'mo', name: '墨無痕', title: '夜行刀', look: '黑面巾、暗紅頭帶，玄黑夜行衣，黑刃銀鋒短刀，墨色劍氣',
    pal: { hair: ['#5a5a6c', '#33333f', '#1e1e28'], skin: ['#f0c09a', '#c88a64', '#8e5a3e'], cloak: ['#343a56', '#1a1e30', '#121522'], metal: ['#a2aabc', '#5e6678', '#3c4252', '#2c303c'], leather: ['#14161e', '#14161e'], cloth: ['#0c0d14', '#2e3448', '#56607c'], eye: '#f0f0ff' },
    acc: [['cap', { c: ['#5a5a6c', '#33333f', '#1e1e28'] }], ['headband', { c: ['#b02234', '#6a1020'], len: 5 }], ['mask', { c: ['#1c1e2a', '#3a3e50'] }]],
    blade: { len: 30, w: 2, curve: 3, edge: '#e8ecf6', body: '#1c2030', guard: '#14161e', gw: 1.5, hilt: 5, grip: '#14161e', wrap: '#8a1a2a' },
    qi: { dark: '#000000', mid: '#120c1c', outer: '#000000', light: '#5c4c7c', spark: '#d8d0e8', ink: true, flash: '#e0e0ff' } }),
  H({ id: 'yue', name: '岳凌霄', title: '金甲少將', look: '金盔紅纓，金甲藍氅，金光闊劍，金色劍氣',
    pal: { hair: ['#4a3424', '#33241a', '#22180f'], skin: ['#ffd0a0', '#e09a64', '#a4643c'], cloak: ['#3a6aff', '#1a3aa8', '#142e88'], metal: ['#fff2a8', '#e2b444', '#aa7a1a', '#7c5612'], leather: ['#5a2a10', '#5a2a10'], cloth: ['#1a1208', '#5a4420', '#a08040'], eye: '#ffe880' },
    acc: [['helmet', { c: ['#fff2a8', '#e2b444', '#8a6012'], plume: ['#e01828', '#ff5a4a'] }]],
    blade: { len: 36, w: 3, curve: 0, edge: '#fffbe8', body: '#f0d070', back: '#c09a30', guard: '#e2b444', gw: 3, hilt: 5, grip: '#5a2a10', pommel: '#e01828', glow: '#ffc830' },
    qi: { dark: '#7a5000', mid: '#ffd23a', outer: '#e0a000', light: '#fff4b0', spark: '#fffbe0', flash: '#ffe060' } }),
  H({ id: 'du', name: '杜三杯', title: '桃花醉俠', look: '蓬亂灰褐髮、山羊鬍、腰掛酒葫蘆，桃紅袍，桃花劍，粉紅劍氣',
    pal: { hair: ['#9a7a64', '#6a5442', '#46362c'], skin: ['#ffc4a4', '#e08c72', '#a85c48'], cloak: ['#ff8ab8', '#c04a80', '#9a3a68'], metal: ['#ffe4ec', '#d8a4b4', '#a07484', '#785464'], leather: ['#4a2a2a', '#4a2a2a'], cloth: ['#2a1418', '#6a3a48', '#a86878'], eye: '#fff0f4' },
    acc: [['gourd', { c: ['#f0b860', '#c47c26', '#7a4a14', '#c0203a'] }], ['strands', { c: ['#b89a84', '#6a5442'] }], ['goatee', { c: ['#8a7464', '#5a4a3e'] }], ['blush', { c: '#ff5a6a' }]],
    blade: { len: 33, w: 2, curve: 0, edge: '#fff0f6', body: '#ffb8d8', guard: '#d8a4b4', gw: 2, hilt: 5, grip: '#4a2a2a', pommel: '#ff8ab8', glow: '#ff6ab0', tassel: '#ff8ab8' },
    qi: { dark: '#7a1048', mid: '#ff70b8', outer: '#e03a8a', light: '#ffd0e8', spark: '#ffe8f4', flash: '#ff80c0' } }),
];
// villains: pose is how he holds his weapon while he waits (fist position on the sprite, blade angle)
export const POSES = {
  shoulder: { fist: [24, 11], ang: -Math.PI + 0.3 }, point: { fist: [27, 14], ang: -0.18 }, low: { fist: [25, 20], ang: 0.55 },
  drag: { fist: [23, 21], ang: 2.3 }, pole: { fist: [26, 17], ang: -Math.PI / 2 }, guard: { fist: [26, 13], ang: -1.0 },
  high: { fist: [22, 5], ang: -2.45 }, reverse: { fist: [26, 17], ang: Math.PI / 2 + 0.35 }, down: { fist: [24, 21], ang: Math.PI / 2 - 0.22 },
  side: { fist: [22, 20], ang: Math.PI - 0.3 },
};
export const VILLAINS = [
  V({ id: 'lei_ba', name: '雷霸天', title: '黑風寨主', look: '光頭沖天髻、絡腮黑鬍、毛皮圍領，扛九環鬼頭大刀',
    pal: { hair: ['#ffc89a', '#d89064', '#9a5a34'], skin: ['#ffc89a', '#d89064', '#9a5a34'], cloak: ['#5a4430', '#30241a', '#261c14'], metal: ['#b0b0b4', '#727278', '#4c4c52', '#36363a'], leather: ['#2e1c10', '#2e1c10'], cloth: ['#1a1410', '#3e3024', '#5e4a38'], eye: '#ffd040' },
    acc: [['bald', { c: ['#ffd8b0', '#d89064', '#9a5a34'] }], ['topknot', { c: ['#9a9090', '#625858'] }], ['beard', { c: ['#3a3030', '#1a1414'] }], ['furcollar', { c: ['#b4a48c', '#7e6e58', '#4e4234'] }]],
    pose: 'shoulder', blade: { len: 34, w: 3, curve: 3, edge: '#ececf0', body: '#8a8a96', back: '#4a4a56', guard: '#c8a040', gw: 2.5, hilt: 6, grip: '#3a2010', rings: '#ffd060' } }),
  V({ id: 'cao', name: '曹無傷', title: '東廠督主', look: '黑紗官帽、白面紅唇，絳紫錦袍，繡花針細劍',
    pal: { hair: ['#2a2430', '#18141e', '#0e0a12'], skin: ['#fff6ee', '#e8d2c8', '#b89e96'], cloak: ['#c8186e', '#7c0a46', '#620838'], metal: ['#ffe08a', '#d0a040', '#9a7020', '#6e5014'], leather: ['#3a0a24', '#3a0a24'], cloth: ['#1a0814', '#4c1a3c', '#8a3a6c'], eye: '#ff3050' },
    acc: [['eunuchhat', { c: ['#121018', '#d0a040', '#e0203a'] }], ['lips', { c: '#d0203a' }]],
    pose: 'point', blade: { len: 40, w: 1, curve: 0, edge: '#ffffff', body: '#b0b8d0', guard: '#ffd060', gw: 1, hilt: 4, grip: '#620838', tassel: '#e0203a' } }),
  V({ id: 'ye_ws', name: '夜無聲', title: '血影刺客', look: '黑兜帽蒙面、血紅雙眼，黑衣暗紅甲，反握短刀',
    pal: { hair: ['#2a1a22', '#140a10', '#0e070b'], skin: ['#e0b090', '#b07a5a', '#7a4a34'], cloak: ['#3a1e2a', '#1a0c14', '#12080e'], metal: ['#c83048', '#8a1a2a', '#5a0e1a', '#3e0a12'], leather: ['#1a0a10', '#1a0a10'], cloth: ['#0a0608', '#2a141c', '#4a2430'], eye: '#ff2a3a' },
    acc: [['hood', { c: ['#4a2a36', '#24121a', '#12080c'] }], ['mask', { c: ['#18090e', '#2e1219'], tails: false }], ['glow', { c: '#ff1a2a' }]],
    pose: 'reverse', blade: { len: 17, w: 2, curve: 3, edge: '#ff7080', body: '#2a1418', guard: '#5a0e1a', gw: 1.5, hilt: 3, grip: '#1a0a10' } }),
  V({ id: 'liao', name: '了塵', title: '血佛魔僧', look: '光頭戒疤、佛珠，赭紅袈裟，紅光戒刀拖地，赤目',
    pal: { hair: ['#ecc4a0', '#b8846a', '#7e5444'], skin: ['#ecc4a0', '#b8846a', '#7e5444'], cloak: ['#e8641a', '#9e2c0e', '#7c200a'], metal: ['#ffd060', '#c08a20', '#8a5a10', '#5e3e0a'], leather: ['#3a1408', '#3a1408'], cloth: ['#2a0e06', '#6a2a12', '#a85020'], eye: '#ff2020' },
    acc: [['bald', { c: ['#fcdcbc', '#b8846a', '#7e5444'] }], ['monkdots', { c: '#a8664c' }], ['beads', { c: ['#3a1a10', '#8a1a14', '#ffd060'] }], ['glow', { c: '#ff2020' }]],
    pose: 'drag', blade: { len: 30, w: 3, curve: 2, edge: '#ffd8d0', body: '#a81c1c', back: '#600c0c', guard: '#ffd060', gw: 2, hilt: 5, grip: '#3a1408', glow: '#ff2020' } }),
  V({ id: 'tuoba', name: '拓跋烈', title: '鐵甲將軍', look: '牛角鐵盔、黑鬍，鋼甲暗紅氅，偃月大刀',
    pal: { hair: ['#2a2420', '#1a1614', '#0e0c0a'], skin: ['#e8b088', '#b87850', '#7e4a2e'], cloak: ['#9a1818', '#580c0c', '#440a0a'], metal: ['#dce4ec', '#8a96a4', '#58626e', '#3e464e'], leather: ['#2a1a10', '#2a1a10'], cloth: ['#14181c', '#3a424a', '#6a747e'], eye: '#ffcc30' },
    acc: [['beard', { c: ['#3a3230', '#1a1614'] }], ['helmet', { c: ['#dce4ec', '#8a96a4', '#4a525c'], horns: ['#e8dcc0', '#8a7a5a'] }]],
    pose: 'pole', blade: { len: 20, shaft: 15, w: 3, curve: 4, edge: '#f0f4f8', body: '#9aa4b0', back: '#5a6470', guard: '#c02020', gw: 2.5, hilt: 16, grip: '#5a2a14', pommel: '#8a96a4' } }),
  V({ id: 'she', name: '柳如煙', title: '蛇蠍娘子', look: '黑髮高髻插金簪、紅唇綠瞳，紫袍毒綠甲，蛇形波紋劍',
    pal: { hair: ['#7e9a90', '#4e6a60', '#2e3e38'], skin: ['#f6e2d4', '#d4aca2', '#966e70'], cloak: ['#7a32a0', '#441662', '#34104c'], metal: ['#baff9e', '#6ac04a', '#3e8a2e', '#2a5e1e'], leather: ['#20102a', '#20102a'], cloth: ['#140a1a', '#3a1e44', '#6a3a7a'], eye: '#a0ff40' },
    acc: [['longhair', { c: ['#7e9a90', '#4e6a60', '#2e3e38'], len: 16 }], ['cap', { c: ['#7e9a90', '#4e6a60', '#2e3e38'] }], ['sidelock', { c: ['#7e9a90', '#4e6a60', '#2e3e38'] }], ['topknot', { c: ['#a8c8bc', '#6a8a7e'], pin: '#ffd040', pin2: '#ff3a5a' }], ['lips', { c: '#e0203a' }], ['glow', { c: '#80ff30' }]],
    pose: 'guard', blade: { len: 32, w: 2, wave: 1, edge: '#e0ffc8', body: '#4ac040', guard: '#7a32a0', gw: 2, hilt: 4, grip: '#20102a', glow: '#70ff30' } }),
  V({ id: 'li_gui', name: '厲無鬼', title: '鬼面刀', look: '白底紅紋鬼面雙角、灰亂髮，黑衣朱漆甲，高舉野太刀',
    pal: { hair: ['#b0b0b8', '#787880', '#4a4a52'], skin: ['#e0c0a0', '#b08a6a', '#7a5a44'], cloak: ['#34343c', '#1a1a20', '#121216'], metal: ['#ff5a4a', '#c0201a', '#8a1410', '#600c0a'], leather: ['#1a1a20', '#1a1a20'], cloth: ['#0c0c10', '#2a2a34', '#4a4a58'], eye: '#ff3020' },
    acc: [['spiky', { c: ['#d0d0d8', '#787880', '#4a4a52'] }], ['oni', { c: ['#f2eee2', '#b8b2a0', '#d01818', '#f2eee2'] }]],
    pose: 'high', blade: { len: 42, w: 2, curve: 4, edge: '#f4f4fa', body: '#8a90a0', guard: '#c0201a', gw: 2.5, hilt: 8, grip: '#1a1a20', wrap: '#c0201a' } }),
  V({ id: 'lang', name: '赫連狼', title: '天狼刀主', look: '頭戴狼首皮、紅色戰紋，灰狼皮氅骨甲，巨月彎刀',
    pal: { hair: ['#3a3028', '#241e18', '#16120e'], skin: ['#e8b48c', '#b87c54', '#7a4a2e'], cloak: ['#a4a4ae', '#62626c', '#4c4c56'], metal: ['#f0e8d0', '#b8ac8c', '#7e745c', '#5a5240'], leather: ['#2a2016', '#2a2016'], cloth: ['#1a1612', '#3e362c', '#6a5e4c'], eye: '#ffd040' },
    acc: [['wolf', { c: ['#c8c8d0', '#8a8a94', '#54545e'] }], ['warpaint', { c: '#c01818' }]],
    pose: 'low', blade: { len: 32, w: 3, curve: 7, edge: '#f4ecd8', body: '#aaa294', back: '#6e685c', guard: '#e8dcc0', gw: 2, hilt: 4, grip: '#2a2016' } }),
  V({ id: 'mo_qq', name: '墨千秋', title: '邪劍仙', look: '黑長髮金冠、紫瞳，玄紫長袍，紫焰黑劍垂地',
    pal: { hair: ['#8a80a0', '#5a5070', '#3a3248'], skin: ['#f4e6e0', '#ccb0b0', '#8e7078'], cloak: ['#4a2060', '#260e34', '#1c0a28'], metal: ['#ecca74', '#a08030', '#6a5420', '#4a3a14'], leather: ['#140a1a', '#140a1a'], cloth: ['#0c0610', '#2a1438', '#4a2a5e'], eye: '#d060ff' },
    acc: [['longhair', { c: ['#8a80a0', '#5a5070', '#3a3248'], len: 17 }], ['cap', { c: ['#8a80a0', '#5a5070', '#3a3248'] }], ['crown', { c: ['#ffe08a', '#c09a40', '#6a5420'] }], ['glow', { c: '#b040ff' }]],
    pose: 'down', blade: { len: 36, w: 2, curve: 0, edge: '#e8c8ff', body: '#1e0e2e', guard: '#a08030', gw: 2, hilt: 5, grip: '#140a1a', pommel: '#c060ff', glow: '#a020ff', tassel: '#8a30d0' } }),
  V({ id: 'sha', name: '沙千里', title: '狂沙刀客', look: '沙色纏頭與面紗，赭紅斗篷銅甲，彎月刀橫拖身後',
    pal: { hair: ['#3a2a1c', '#241a12', '#160f0a'], skin: ['#d89a6a', '#a86a3e', '#6e4224'], cloak: ['#c8643a', '#843a1e', '#682c16'], metal: ['#ffd88a', '#c09040', '#8a6020', '#604010'], leather: ['#3a2814', '#3a2814'], cloth: ['#241a10', '#54402a', '#8a7048'], eye: '#ffe6a0' },
    acc: [['turban', { c: ['#f6e6c0', '#d4ba88', '#947a4c', '#d02030'] }], ['mask', { c: ['#a88a5a', '#c8ac78'] }]],
    pose: 'side', blade: { len: 30, w: 2, curve: 5, edge: '#fff4e0', body: '#c8b090', guard: '#c09040', gw: 2, hilt: 4, grip: '#3a2814' } }),
  V({ id: 'skel', name: '無名枯骨', title: '荒塚骷髏兵', look: '月影城的骷髏兵（原版）', skel: true }),
];

// the five guardians of 劇情 story mode (js/story.js): villains of the same make, each with a colour of qi for his own
// technique. (Not in the free-duel picker.)
export const GUARDIANS = [
  V({ id: 'qin', name: '秦望日', title: '東嶽守護者', look: '白髮長鬚、束髻木簪，赭黃道袍，古銅長劍垂地；朝陽金色劍氣',
    pal: { hair: ['#ffffff', '#d8d8e0', '#9a9aa8'], skin: ['#f4c8a0', '#c89070', '#8a5a40'], cloak: ['#e8a040', '#a8601e', '#844814'], metal: ['#ffe8a8', '#c8a050', '#8a6a28', '#5e4818'], leather: ['#5a3a1a', '#5a3a1a'], cloth: ['#2a1a0c', '#6a4a24', '#b08850'], eye: '#ffe0a0' },
    acc: [['longhair', { c: ['#ffffff', '#d8d8e0', '#9a9aa8'], len: 10 }], ['cap', { c: ['#ffffff', '#d8d8e0', '#9a9aa8'] }], ['topknot', { c: ['#ffffff', '#c8c8d4'], pin: '#8a5a28' }], ['longbeard', { c: ['#f4f4f8', '#b8b8c4'] }]],
    pose: 'down', blade: { len: 34, w: 2, curve: 0, edge: '#fff6e0', body: '#d0a860', guard: '#c8a050', gw: 2, hilt: 5, grip: '#5a3a1a', pommel: '#ffe8a8', glow: '#ffb040', tassel: '#e8a040' },
    qi: { dark: '#7a3a00', mid: '#ffb43a', outer: '#ff8a1a', light: '#ffe6a8', spark: '#fff6d8' } }),
  V({ id: 'bai', name: '白千仞', title: '西嶽守護者', look: '黑長馬尾、赤紅長圍巾，霜白袍黑甲，高舉細長劍；血色劍氣',
    pal: { hair: ['#5a5a6a', '#2e2e3a', '#18181f'], skin: ['#f6d4b8', '#d09c7c', '#94644c'], cloak: ['#f0eee8', '#b8b4ac', '#8e8a84'], metal: ['#b8bcc8', '#5e6272', '#3a3e4a', '#262a34'], leather: ['#1a1a22', '#1a1a22'], cloth: ['#141418', '#3a3a44', '#7a7a86'], eye: '#ff4a4a' },
    acc: [['ponytail', { c: ['#5a5a6a', '#2e2e3a', '#18181f'], len: 16 }], ['cap', { c: ['#5a5a6a', '#2e2e3a', '#18181f'] }], ['scarf', { c: ['#c81a2a', '#ff4a4a'], len: 14 }]],
    pose: 'high', blade: { len: 40, w: 1, curve: 0, edge: '#ffffff', body: '#c8ccd8', guard: '#3a3e4a', gw: 2, hilt: 6, grip: '#1a1a22', wrap: '#c81a2a' },
    qi: { dark: '#5a0010', mid: '#ff3a4a', outer: '#c8102a', light: '#ffc0c0', spark: '#ffe0e0' } }),
  V({ id: 'su', name: '蘇聽雨', title: '南嶽守護者', look: '黑長髮、素白蒙眼布，青竹色長衫，細劍斜指；雨絲青色劍氣',
    pal: { hair: ['#5a6a66', '#2e3a38', '#1a2220'], skin: ['#fbe6d6', '#dcb4a0', '#a07a6a'], cloak: ['#6ac8a0', '#2e7a62', '#225e4a'], metal: ['#e0f4ec', '#9cbcb0', '#5e7e72', '#42584e'], leather: ['#1e3028', '#1e3028'], cloth: ['#10201a', '#2e4a40', '#6a9080'], eye: '#c8fff0' },
    acc: [['longhair', { c: ['#5a6a66', '#2e3a38', '#1a2220'], len: 16 }], ['cap', { c: ['#5a6a66', '#2e3a38', '#1a2220'] }], ['sidelock', { c: ['#5a6a66', '#2e3a38'] }], ['topknot', { c: ['#7a8a86', '#4a5a56'], pin: '#e8f8f0' }], ['blindfold', { c: ['#e8ece8', '#ffffff'] }], ['lips', { c: '#c84a5a' }]],
    pose: 'guard', blade: { len: 36, w: 1, curve: 0, edge: '#ffffff', body: '#bfeee0', guard: '#9cbcb0', gw: 1.5, hilt: 5, grip: '#1e3028', glow: '#6affd0', tassel: '#e8f8f0' },
    qi: { dark: '#0a4a3a', mid: '#6af0c8', outer: '#20b890', light: '#d0fff0', spark: '#f0fffa' } }),
  V({ id: 'mo_gui', name: '莫歸', title: '北嶽守護者', look: '白狐皮兜帽與毛領、灰白鬍，腰懸酒葫蘆，玄青袍鐵甲，扛厚背大刀；霜白劍氣',
    pal: { hair: ['#a8a8b0', '#6a6a74', '#44444c'], skin: ['#e8b896', '#b8846a', '#7a5444'], cloak: ['#4a5a7a', '#283450', '#1e283e'], metal: ['#c8d0dc', '#7a8496', '#4e5666', '#363c48'], leather: ['#2a2a30', '#2a2a30'], cloth: ['#141820', '#36404e', '#6a7688'], eye: '#d8f0ff' },
    acc: [['hood', { c: ['#ffffff', '#dce4ee', '#9aa6b8'] }], ['beard', { c: ['#c8c8d0', '#8a8a94'] }], ['furcollar', { c: ['#ffffff', '#d4dce8', '#9aa6b8'] }], ['gourd', { c: ['#e0b060', '#a87428', '#6a4410', '#8a2a2a'] }]],
    pose: 'shoulder', blade: { len: 33, w: 3, curve: 2, square: true, edge: '#f4f8ff', body: '#9aa8bc', back: '#5a6678', guard: '#4e5666', gw: 2.5, hilt: 7, grip: '#2a2a30', wrap: '#8a2a2a' },
    qi: { dark: '#2a4a7a', mid: '#bfe4ff', outer: '#6aaaf0', light: '#f0faff', spark: '#ffffff' } }),
  V({ id: 'wuya', name: '聞人無涯', title: '中嶽守護者', look: '墨藍長髮金冠、星芒金瞳，月白金紋長袍，星光長劍平指；星輝劍氣',
    pal: { hair: ['#4a5a8a', '#28305a', '#161c38'], skin: ['#f8e8dc', '#d4b8a8', '#94786c'], cloak: ['#fafaf4', '#d8d4c4', '#b0aa96'], metal: ['#fff2b0', '#e0b850', '#a07c24', '#705614'], leather: ['#2a2010', '#2a2010'], cloth: ['#1a1830', '#3e3c66', '#8a88b8'], eye: '#ffe680' },
    acc: [['longhair', { c: ['#4a5a8a', '#28305a', '#161c38'], len: 18 }], ['cap', { c: ['#4a5a8a', '#28305a', '#161c38'] }], ['crown', { c: ['#fff2b0', '#e0b850', '#a07c24'] }], ['glow', { c: '#ffd040' }]],
    pose: 'point', blade: { len: 38, w: 2, curve: 0, edge: '#ffffff', body: '#dfe6ff', guard: '#e0b850', gw: 2.5, hilt: 5, grip: '#2a2010', pommel: '#fff2b0', glow: '#a8b8ff', tassel: '#e0b850', spark: '#ffffff' },
    qi: { dark: '#1a1a5a', mid: '#9ab0ff', outer: '#5a6aff', light: '#eef2ff', spark: '#ffffff' } }),
];

// ---- 藍霞篇: the second tale of story mode (js/story.js, js/storylanxia.js). Her fan is a blade spec with `fan` set
// (drawBlade draws it as a folding fan, shut at rest, open in the cut). Not in the free-duel picker.
export const LANXIA = H({ id: 'lanxia', name: '藍霞', title: '一扇開天', look: '書生扇客：藍衣藍氅、淺藍滾邊，黑長髮半束、銀冠束髻、鬢角垂髮，藍色大摺扇，霞藍扇氣',
  pal: { hair: ['#4a4a6a', '#24243a', '#141424'], skin: ['#ffe2cc', '#ebb496', '#b07c64'], cloak: ['#4a8aff', '#1e4ab8', '#183c98'],
    metal: ['#9ac4ff', '#3a70d8', '#2452b0', '#1c3c88'], leather: ['#16285a', '#16285a'], cloth: ['#0e1636', '#3a5aa8', '#a8ccff'], eye: '#bfe0ff' },
  acc: [['longhair', { c: ['#4a4a6a', '#24243a', '#141424'], len: 15 }], ['cap', { c: ['#4a4a6a', '#24243a', '#141424'] }], ['sidelock', { c: ['#4a4a6a', '#24243a'] }],
    ['topknot', { c: ['#4a4a6a', '#24243a'], pin: '#d8ecff', pin2: '#5ac8ff' }], ['crown', { c: ['#e8f4ff', '#9ac4ff', '#3a5a9a'] }], ['ponytail', { c: ['#4a4a6a', '#24243a', '#141424'], len: 8, ribbon: '#8ec4ff' }]],
  blade: { fan: true, len: 20, spread: 2.7, rib: '#122a66', ribL: '#2a4a9a', silk: ['#2e64e0', '#5a90ff'], rim: '#d8ecff', motif: '#ffffff', pin: '#e8f4ff', glow: '#5aa0ff' },
  qi: { dark: '#0e2a8a', mid: '#3a8aff', outer: '#1a5aff', light: '#a8d4ff', spark: '#d8f0ff', smear: '#3a7aff', smearL: '#c8e4ff', trail: '#9ac8ff', flash: '#5ac8ff', flash2: 'rgba(90,200,255,0.5)' }, noseFix: true });
export const LX_GUARDIANS = [].concat([
  // 中嶽 太素尊 謝玄微: long white hair over the shoulders, a jade crown, robes of moon-white and gold; an old straight sword held low
  V({ id: 'lx_zhong', name: '謝玄微', title: '中嶽之主', look: '白長髮披肩、玉冠，月白金紋長袍，古劍低垂；淡金梅白真氣',
    pal: { hair: ['#ffffff', '#dcdce6', '#a4a4b4'], skin: ['#fbe8da', '#d8b8a4', '#9a7a6a'], cloak: ['#f4f2ea', '#cfc8b4', '#a8a08a'], metal: ['#fff4c8', '#e0c070', '#a88a3a', '#7a6428'], leather: ['#3a3020', '#3a3020'], cloth: ['#24222e', '#5a566e', '#c8c4d8'], eye: '#fff0b0' },
    acc: [['longhair', { c: ['#ffffff', '#dcdce6', '#a4a4b4'], len: 19 }], ['cap', { c: ['#ffffff', '#dcdce6', '#a4a4b4'] }], ['sidelock', { c: ['#ffffff', '#c8c8d4'] }], ['crown', { c: ['#e8fff4', '#9ad8b8', '#4a8a6a'] }]],
    pose: 'down', blade: { len: 36, w: 2, curve: 0, edge: '#ffffff', body: '#e8e4d8', guard: '#e0c070', gw: 2, hilt: 5, grip: '#3a3020', pommel: '#fff4c8', glow: '#fff0c0', tassel: '#e8f0ff' },
    qi: { dark: '#6a5a2a', mid: '#ffe6a0', outer: '#e8c060', light: '#fffaf0', spark: '#ffffff' } }),
  // 東嶽 前朝君 宇文朔: first in his old silver mask (無面客), then bare: bald crown, a grizzled beard, one hollow eye;
  // a straight sword in hand and a sabre on his back
  V({ id: 'lx_dong_m', name: '無面客', title: '東嶽之主', look: '銀面具覆面、光頂灰鬚，玄紫錦袍金甲，手持長劍、背負彎刀；紫金真氣',
    pal: { hair: ['#ecc0a0', '#c08a6a', '#8a5a44'], skin: ['#ecc0a0', '#c08a6a', '#8a5a44'], cloak: ['#7a3aa0', '#46186a', '#381456'], metal: ['#ffe08a', '#c8962e', '#8e6418', '#644410'], leather: ['#2a1a10', '#2a1a10'], cloth: ['#1a1020', '#3e2a4a', '#7a5a8a'], eye: '#ffd060' },
    acc: [['bald', { c: ['#ffd8b8', '#c08a6a', '#8a5a44'] }], ['wisps', { c: ['#9a9aa4', '#6a6a74'] }], ['sabreback', { c: ['#2a1a10', '#ffd060', '#5a3a2a'] }], ['silvermask', { c: ['#ffffff', '#c8ccd8', '#7a8090'] }]],
    pose: 'guard', blade: { len: 34, w: 2, curve: 0, edge: '#fff8e8', body: '#b8a888', guard: '#ffd060', gw: 2.5, hilt: 5, grip: '#2a1a10', pommel: '#ffd060', glow: '#c070ff' },
    qi: { dark: '#3a0a5a', mid: '#c880ff', outer: '#8a3ad0', light: '#f0d8ff', spark: '#ffe8a0' } }),
  V({ id: 'lx_dong', name: '宇文朔', title: '東嶽之主', look: '光頂灰鬚、一眼空洞，玄紫錦袍金甲，手持長劍、背負彎刀；紫金真氣',
    pal: { hair: ['#ecc0a0', '#c08a6a', '#8a5a44'], skin: ['#ecc0a0', '#c08a6a', '#8a5a44'], cloak: ['#7a3aa0', '#46186a', '#381456'], metal: ['#ffe08a', '#c8962e', '#8e6418', '#644410'], leather: ['#2a1a10', '#2a1a10'], cloth: ['#1a1020', '#3e2a4a', '#7a5a8a'], eye: '#ffd060' },
    acc: [['bald', { c: ['#ffd8b8', '#c08a6a', '#8a5a44'] }], ['wisps', { c: ['#9a9aa4', '#6a6a74'] }], ['sabreback', { c: ['#2a1a10', '#ffd060', '#5a3a2a'] }], ['beard', { c: ['#9a9aa4', '#5a5a64'] }], ['oddeye', { c: ['#2a1418', '#d0ff60', '#f4f0e0'] }]],
    pose: 'guard', blade: { len: 34, w: 2, curve: 0, edge: '#fff8e8', body: '#b8a888', guard: '#ffd060', gw: 2.5, hilt: 5, grip: '#2a1a10', pommel: '#ffd060', glow: '#c070ff' },
    qi: { dark: '#3a0a5a', mid: '#c880ff', outer: '#8a3ad0', light: '#f0d8ff', spark: '#ffe8a0' } }),
  // 西嶽 衡律主 司空讖: a scholar's cap and ink-blue robes, a thin beard; a judge's brush in hand, the star dial floats by him
  V({ id: 'lx_xi', name: '司空讖', title: '西嶽之主', look: '方巾儒袍、細鬚，墨青長衫，手執判筆，身旁懸周天星盤；青金真氣',
    pal: { hair: ['#5a5a66', '#30303a', '#1c1c24'], skin: ['#f8dcc4', '#d4a88c', '#94705a'], cloak: ['#3a7a8a', '#1a4a5a', '#143c4a'], metal: ['#e8f0e0', '#a8b8a8', '#6a7a6a', '#4a5a4a'], leather: ['#1a2a2a', '#1a2a2a'], cloth: ['#0e1a20', '#2a4450', '#6a8a94'], eye: '#c8fff0' },
    acc: [['scholarcap', { c: ['#3a4a5a', '#1c2630', '#0c1218'] }], ['greybeard', { c: ['#5a5a66', '#30303a'] }]],
    pose: 'point', blade: { len: 18, shaft: 4, w: 2, curve: 0, square: true, edge: '#202020', body: '#101010', guard: '#e8f0e0', gw: 1.5, hilt: 4, grip: '#6a4a2a', pommel: '#e8f0e0' },
    qi: { dark: '#0a4a4a', mid: '#5af0d0', outer: '#1ab8a0', light: '#d0fff4', spark: '#fff6c8' } }),
  // 南嶽: first the murdered lord's own face (司幽君 閻滄: black and silver, a dark crown), then the impostor under it
  // (褚千面): green skin, fangs, a hunched back, lank hair; the scattering threads in his hand
  V({ id: 'lx_nan_d', name: '閻滄', title: '南嶽之主', look: '黑銀錦袍、玄冠長髮，面白如紙，手握陰鐵短杖；幽綠真氣',
    pal: { hair: ['#4a4a5a', '#24242e', '#121218'], skin: ['#f4f0ec', '#cec8c4', '#8e8a88'], cloak: ['#2a2a3a', '#14141e', '#0e0e16'], metal: ['#d8dce8', '#8a90a4', '#5a6074', '#40465a'], leather: ['#101018', '#101018'], cloth: ['#08080e', '#1e1e2a', '#4a4a5e'], eye: '#9affb0' },
    acc: [['longhair', { c: ['#4a4a5a', '#24242e', '#121218'], len: 15 }], ['cap', { c: ['#4a4a5a', '#24242e', '#121218'] }], ['crown', { c: ['#c8ccd8', '#5a6074', '#2a2e3a'] }]],
    pose: 'low', blade: { len: 22, w: 2, curve: 0, square: true, edge: '#9affb0', body: '#2a3a34', guard: '#5a6074', gw: 2, hilt: 5, grip: '#101018', glow: '#30ff80' },
    qi: { dark: '#0a3a1a', mid: '#5aff8a', outer: '#1aa84a', light: '#c8ffd8', spark: '#e8ffe8' } }),
  V({ id: 'lx_nan', name: '褚千面', title: '冒名者', look: '青面獠牙、駝背，稀疏亂髮，破黑袍，指間散魂絲；幽綠真氣',
    pal: { hair: ['#6a8a6a', '#3a5a3a', '#223a22'], skin: ['#8ac87a', '#5a9a4e', '#346a2e'], cloak: ['#2a2a3a', '#14141e', '#0e0e16'], metal: ['#8a9a7a', '#5a6a4e', '#3a4a32', '#2a3624'], leather: ['#101018', '#101018'], cloth: ['#08080e', '#1e2a1e', '#3e4e3a'], eye: '#ffe040' },
    acc: [['bald', { c: ['#9ad88a', '#5a9a4e', '#346a2e'] }], ['wisps', { c: ['#6a8a6a', '#3a5a3a'] }], ['hump', { c: ['#7a8a6a', '#3e4a38', '#1a2218'] }], ['fangs', { c: '#f8f4e0' }], ['glow', { c: '#ffe040' }]],
    pose: 'low', blade: { len: 22, w: 2, curve: 0, square: true, edge: '#9affb0', body: '#2a3a34', guard: '#5a6074', gw: 2, hilt: 5, grip: '#101018', glow: '#30ff80' },
    qi: { dark: '#0a3a1a', mid: '#5aff8a', outer: '#1aa84a', light: '#c8ffd8', spark: '#e8ffe8' } }),
  // 北嶽 寒淵主 北堂凜: white furs and a silver snake circlet, an icy palette; a long ice sword
  V({ id: 'lx_bei', name: '北堂凜', title: '北嶽之主', look: '白狐裘、銀蛇額環，霜藍長髮，冰白甲，冰晶長劍；寒青真氣',
    pal: { hair: ['#d8ecff', '#9ab8d8', '#5a7898'], skin: ['#f4f4fa', '#d0d4e0', '#9096a8'], cloak: ['#ffffff', '#cfdcec', '#a8b8cc'], metal: ['#e8faff', '#9ad8f0', '#5aa0c8', '#3a7498'], leather: ['#2a3a4e', '#2a3a4e'], cloth: ['#142030', '#3a5a78', '#9ac0e0'], eye: '#6affff' },
    acc: [['longhair', { c: ['#d8ecff', '#9ab8d8', '#5a7898'], len: 17 }], ['cap', { c: ['#d8ecff', '#9ab8d8', '#5a7898'] }], ['snakecrest', { c: ['#e8f0ff', '#8aa0c0', '#40ff80'] }], ['furcollar', { c: ['#ffffff', '#e0e8f4', '#a8b8cc'] }]],
    pose: 'high', blade: { len: 38, w: 2, curve: 0, edge: '#ffffff', body: '#bff0ff', back: '#7ad0f0', guard: '#9ad8f0', gw: 2.5, hilt: 5, grip: '#2a3a4e', pommel: '#40ff80', glow: '#7ae8ff', spark: '#e0ffff' },
    qi: { dark: '#0a4a6a', mid: '#7ae8ff', outer: '#2aa8e0', light: '#e0fbff', spark: '#ffffff' } }),
]).map((g) => ({ ...g, noseFix: true }));   // the face shaded in each one's own skin, not his armour's colour

// ---- building a character's sheets: the hero sheet and the shoulder sheet, palette-remapped, the eye repainted,
// and the shoulder frames split into body (head cut away) and head
const ORIG = { hair: ['#ffd9b9', '#c69985', '#af9785'], skin: ['#ffc98b', '#e1924d', '#a86032'], cloak: ['#ed053e', '#810936', '#800735'],
  metal: ['#ffcc61', '#bc6c17', '#983e1d', '#8d470f'], leather: ['#671915', '#691a17'], cloth: ['#130a1b', '#573b60', '#966495'] };
const hexN = (c) => parseInt(c.slice(1), 16);
function paletteMap(pal) {
  const m = new Map();
  if (pal) for (const role in ORIG) if (pal[role]) ORIG[role].forEach((c, i) => m.set(hexN(c), hexN(pal[role][Math.min(i, pal[role].length - 1)])));
  if (pal && pal.hair) m.set(hexN('#ffdbb9'), hexN(pal.hair[0]));
  if (pal && pal.cloth) m.set(hexN('#3b2a4e'), hexN(pal.cloth[1]));
  return m;
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function remap(src, m, eye) {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  if (!m.size && !eye) return c;
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, W = c.width;
  const at = (i) => (p[i + 3] ? (p[i] << 16) | (p[i + 1] << 8) | p[i + 2] : -1);
  const EYE = 0xed053e, G = 0x130a1b, SKL = 0xffc98b, SKD = 0x983e1d;
  const eyes = [];
  if (eye) for (let i = 4; i < p.length - 4; i += 4) if (at(i) === EYE && at(i - 4) === G && (at(i + 4) === SKL || at(i + 4) === SKD) && (i / 4) % W > 0) eyes.push(i);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const v = m.get((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]);
    if (v !== undefined) { p[i] = v >> 16; p[i + 1] = (v >> 8) & 255; p[i + 2] = v & 255; }
  }
  if (eye) { const e = hexN(eye); for (const i of eyes) { p[i] = e >> 16; p[i + 1] = (e >> 8) & 255; p[i + 2] = e & 255; } }
  x.putImageData(d, 0, 0);
  return c;
}
function splitHead(sh) { // shoulder sheet -> { body, head } with the head rows cut out of each frame
  const body = canvas(sh.width, sh.height), head = canvas(sh.width, sh.height), b = body.getContext('2d'), h = head.getContext('2d');
  b.drawImage(sh, 0, 0);
  for (let f = 0; f < 4; f++) {
    const [ox, oy] = HEADO[f];
    for (const [y, x0, x1] of HEAD_ROWS) {
      const X = f * 30 + x0 + ox, Y = y + oy, w = x1 - x0 + 1;
      if (Y < 0) continue;
      h.drawImage(sh, X, Y, w, 1, X, Y, w, 1); b.clearRect(X, Y, w, 1);
    }
  }
  return { body, head };
}
// The sheet shades the face with one of the armour's colours (#983e1d, the dark metal): under a palette where the
// armour is blue, silver or gold the nose and cheek would turn that colour. spec.noseFix repaints those face pixels in
// the character's own skin shadow (the shoulder frames, the attack row and the run row, around the eye).
function fixNose(c, src, boxes, col) {
  const x = c.getContext('2d'), s = src.getContext ? src.getContext('2d') : (() => { const t = canvas(src.width, src.height); t.getContext('2d').drawImage(src, 0, 0); return t.getContext('2d'); })();
  const v = hexN(col), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  for (const [x0, y0, w, h] of boxes) {
    const sd = s.getImageData(x0, y0, w, h).data, d = x.getImageData(x0, y0, w, h);
    for (let i = 0; i < sd.length; i += 4) if (sd[i + 3] && ((sd[i] << 16) | (sd[i + 1] << 8) | sd[i + 2]) === 0x983e1d) { d.data[i] = r; d.data[i + 1] = g; d.data[i + 2] = b; }
    x.putImageData(d, x0, y0);
  }
}
export function buildChar(spec, IMG, heroClean) {
  if (spec.skel) return { ...spec, pc: (c) => c };
  const m = paletteMap(spec.pal), eye = spec.pal ? spec.pal.eye : null;
  const shoulder = remap(IMG.shoulder, m, eye);
  const nose = spec.noseFix && spec.pal && spec.pal.skin ? spec.pal.skin[2] : null;
  if (nose) fixNose(shoulder, IMG.shoulder, IDLE_EYE.map(([ex, ey], f) => [f * 30 + ex - 3, ey - 1, 6, 5]), nose);
  const C = { ...spec, shoulder, ...splitHead(shoulder), pc: (c) => { const v = m.get(hexN(c)); return v === undefined ? c : '#' + v.toString(16).padStart(6, '0'); } };
  if (heroClean) {
    C.sheet = spec.original ? IMG.hero : remap(heroClean, m, eye);
    if (nose && !spec.original) fixNose(C.sheet, heroClean, [...ATK_EYE.map((e, i) => (e[2] ? null : [i * 81 + e[0] - 3, 162 + e[1] - 1, 6, 5])).filter(Boolean), ...RUN_EYE.map(([ex, ey], f) => [f * RUN.w + ex - 3, RUN.y + ey - 1, 6, 5])], nose);
  }
  return C;
}
// the hero sheet with the attack row's blade and smear taken out (they are drawn in code, in each hero's colours)
export function cleanHeroSheet(img) {
  const c = canvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 162, img.width, 41), p = d.data, W = img.width;
  const PALE = new Set([0xffd9b9, 0xaf9785, 0xffdbb9, 0xc69985]);
  const cut = [null, null, (fx) => fx >= 45, (fx) => fx >= 46, (fx, y) => fx >= 42 && y >= 7, null];
  for (let y = 0; y < 41; y++) for (let X = 0; X < W; X++) {
    const f = Math.floor(X / 81), fx = X % 81, i = (y * W + X) * 4;
    if (f > 5 || !cut[f] || !p[i + 3]) continue;
    if (PALE.has((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]) && cut[f](fx, y)) p[i + 3] = 0;
  }
  x.putImageData(d, 0, 162);
  return c;
}

// ---- the figure in the shoulder sheet: body part (sprite without the head, arm, blade, fist) and head part
// (accessories behind, the head pixels, accessories in front). bx, by: the frame's top-left. Facing right.
export function drawFigure(g, C, f, bx, by, fist, ang, o = {}) {
  const part = o.part || 'all', sil = !!o.sil, a = o.a || 0;
  const [fx0, fy0] = [[0, 0], [1, -1], [0, 0], [0, 0]][f], [ex, ey] = IDLE_EYE[f];
  const fx = bx + fist[0] + fx0, fy = by + fist[1] + fy0;
  if (part !== 'head') {
    g.drawImage(o.wholeFace ? C.shoulder : C.body, f * 30, 0, 30, 43, bx, by, 30, 43);
    drawAcc(g, C, 'body', bx + ex, by + ey, a, sil);
    drawArm(g, C, bx + fx0, by + fy0, fx, fy, sil);
    if (o.preBlade) o.preBlade(fx, fy);
    if (o.blade !== false) {
      g.save(); g.beginPath(); g.rect(-1000, -1000, 4000, 1000 + (o.ground ?? 1e4) + 1); g.clip();
      drawBlade(g, fx, fy, ang, C.blade, 1, o.shine ?? -1, sil ? '#000' : null, { a, open: o.open });
      g.restore();
    }
    drawFist(g, C, fx, fy, sil);
  }
  if (part !== 'body') {
    drawAcc(g, C, 'back', bx + ex, by + ey, a, sil);
    if (o.wholeFace) { const hy = HEADO[f][1]; g.drawImage(C.shoulder, f * 30 + 11, 0, 10, 12 + hy, bx + 11, by, 10, 12 + hy); }  // the swordsman's face over the blade, as the scene always drew it
    else g.drawImage(C.head, f * 30, 0, 30, 43, bx, by, 30, 43);
    drawAcc(g, C, 'head', bx + ex, by + ey, a, sil);
  }
  return { fx, fy, ex: bx + ex, ey: by + ey };
}
