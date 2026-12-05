// Small pixel-drawing helpers shared by the scene (js/main.js) and the finishing moves (js/moves.js). Everything here
// draws whole pixels into the 320x180 world buffer; randomness is seeded so a frame is a pure function of time.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const easeIn = (k) => Math.pow(clamp(k), 3);
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const TAU = Math.PI * 2;

export function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
export function pline(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  g.fillStyle = c;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 1200; n++) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// a crescent of whole pixels: the part of a circle of radius R not covered by the same circle moved back by th, facing ang
export function crescent(g, cx, cy, R, th, ang, color, alpha, squash = 0.8) {
  if (R <= 0.5) return;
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
// a filled disc / ellipse of whole pixels
export function disc(g, cx, cy, r, c, sq = 1) {
  if (r < 0.5) { px(g, cx, cy, c); return; }
  g.fillStyle = c; const X = Math.round(cx), Y = Math.round(cy), ry = Math.max(0.5, r * sq);
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) { const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); if (hw >= 0 && Math.abs(y) <= ry + 0.3) g.fillRect(X - hw, Y + y, 2 * hw + 1, 1); }
}
// a ring (an ellipse outline) of single pixels; from a0 to a1 of the way round if given
export function ring(g, cx, cy, r, c, sq = 1, a0 = 0, a1 = TAU) {
  const n = Math.max(12, Math.ceil(r * 7 * Math.abs(a1 - a0) / TAU));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) { const an = lerp(a0, a1, i / n); g.fillRect(Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r * sq), 1, 1); }
}
// a tapered slab of light: thick in the middle, pointed at both ends (a straight sword-qi)
export function slab(g, cx, cy, ang, len, wid, c) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, n = Math.ceil(len * 1.5);
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) {
    const u = i / n * 2 - 1, s = u * len / 2, hw = wid / 2 * Math.sqrt(Math.max(0, 1 - u * u));
    for (let k = -hw; k <= hw; k += 0.6) g.fillRect(Math.round(cx + dx * s + nx * k), Math.round(cy + dy * s + ny * k), 1, 1);
  }
}
// a jagged lightning path from (x0,y0) to (x1,y1): returns its points (seeded), drawn by the caller or by bolt()
export function boltPath(x0, y0, x1, y1, seed, jag = 6, steps = 10) {
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < steps; i++) { const k = i / steps, o = (rnd(seed + i * 3.7) - 0.5) * 2 * jag * Math.sin(k * Math.PI) ** 0.5; pts.push([x0 + dx * k + nx * o, y0 + dy * k + ny * o]); }
  pts.push([x1, y1]);
  return pts;
}
export function bolt(g, pts, c, w = 1) {
  for (let i = 1; i < pts.length; i++) {
    pline(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c);
    if (w > 1) pline(g, pts[i - 1][0] + 1, pts[i - 1][1], pts[i][0] + 1, pts[i][1], c);
  }
}
// a quadratic bezier point
export const qbez = (a, b, c, k) => [(1 - k) * (1 - k) * a[0] + 2 * (1 - k) * k * b[0] + k * k * c[0], (1 - k) * (1 - k) * a[1] + 2 * (1 - k) * k * b[1] + k * k * c[1]];
// a Catmull-Rom path through timed points [[t, x, y], ...]: the position at time w (clamped to the ends)
export function path(P, w) {
  if (w <= P[0][0]) return [P[0][1], P[0][2]];
  const n = P.length - 1; if (w >= P[n][0]) return [P[n][1], P[n][2]];
  let i = 0; while (i < n - 1 && w > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)], k = (w - p1[0]) / (p2[0] - p1[0]), k2 = k * k, k3 = k2 * k;
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k2 + (-a + 3 * b - 3 * c + d) * k3);
  return [cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
}
