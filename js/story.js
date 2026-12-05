// 劇情 · 五嶽行 — story mode. 沈孤鴻 climbs the five peaks and meets each one's guardian: a title card, a few lines of
// dialogue (shown as text, never spoken), the guardian's own technique, 沈孤鴻's finishing move (js/moves.js, run by the
// duel scene in js/main.js through the hooks in ST), the guardian's ending, his last words, and the five-peak map with
// the peak sealed. The script is js/storydata.js; the peaks are js/peaks.js.
// Everything drawn is a function of (chapter, beat, seconds into the beat, the duel's clock), so __sq.story(ch, beat, s)
// can put any moment on screen for screenshots.
import * as AU from './audio.js?v=6';
import { GUARDIANS, POSES } from './cast.js?v=6';
import { clamp, lerp, ease, easeIn, smooth, rnd, TAU, px, pline, crescent, disc, ring } from './fx.js?v=6';
import { loadPeaks, SCENES } from './peaks.js?v=6';
import { CHAPTERS, HERO_ID, HERO_NAME, FIN, FIN_EN, MAP } from './storydata.js?v=6';

const PI = Math.PI, STORE = 'swordqi.story';
const MUSIC = (k) => `assets/music/${k}.mp3`;
const CPS = 20;                       // characters a second as a line is written out
const ORDER = ['east', 'west', 'south', 'north', 'centre'];
// The map is a handscroll: a stretch of 王希孟《千里江山圖》 (Northern Song, 1113, public domain; assets/env/qianli.jpg,
// 4750x750) with the five peaks marked on it. x, top: each peak's summit in the painting's pixels.
const SCROLL = new Image(); SCROLL.src = 'assets/env/qianli.jpg?v=1';
const SW = 4750, SHT = 750;
const PEAK = { west: { x: 470, top: 262 }, south: { x: 1160, top: 342 }, centre: { x: 2480, top: 44 }, north: { x: 3060, top: 300 }, east: { x: 4460, top: 452 } };
const norm = (b) => typeof b === 'string' ? { k: b } : b.n ? { k: 'n', t: b.n } : b.a ? { k: 'a', t: b.a } : b.g ? { k: 'g', t: b.g }
  : b.clash ? { k: 'clash', ex: b.clash, name: b.name } : b.run ? { k: 'run', run: b.run } : { k: '?' };
const TEXT = new Set(['n', 'a', 'g']);

export function initStory(E) {
  const { GROUND, HX, SX, SH, REST, VW, VH } = E;
  const HS = E.HEROES.find((h) => h.id === HERO_ID) || E.HEROES[0];
  let peaksReady = null;
  const ready = () => peaksReady || (peaksReady = loadPeaks());

  // ---- progress
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || 'null') || { max: 0 }; } catch (e) { return { max: 0 }; } };
  const save = (p) => { try { localStorage.setItem(STORE, JSON.stringify(p)); } catch (e) { /* storage blocked */ } };
  let prog = load();
  function reach(c) { if (c > (prog.max || 0)) { prog.max = Math.min(CHAPTERS.length - 1, c); save(prog); } }

  // ---- the page: the story's layer (cards, lines, buttons) and its start screen
  const el = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const layer = el('div', '', null, document.body); layer.id = 'sy'; layer.hidden = true;
  const bar = el('div', 'sy-bar', null, layer);
  const bMenu = el('button', '', '☰ 章節<span class="en"> Chapters</span>', bar), bAuto = el('button', '', '自動<span class="en"> Auto</span>', bar),
    bSkip = el('button', '', '跳過 ⏭<span class="en"> Skip</span>', bar), bNext = el('button', '', '下一句 ▶<span class="en"> Next</span>', bar);
  [bMenu, bAuto, bSkip, bNext].forEach((b) => { b.type = 'button'; });
  const card = el('div', 'sy-card', null, layer);
  const cardV = el('div', 'v', null, card), cardNum = el('span', 'num', null, cardV), cardPeak = el('span', 'peak', null, cardV);
  const cardG = el('div', 'g', null, card);
  const narr = el('div', 'sy-narr', null, layer);
  const box = el('div', 'sy-box', null, layer), boxNm = el('div', 'nm', null, box), boxTx = el('div', 'tx', null, box); el('div', 'more', '▼', box);
  const tapHint = el('div', 'sy-tap', '點擊繼續<span class="en"> · tap to continue</span>', layer);
  const endB = el('div', 'sy-end', null, layer);
  const eAgain = el('button', '', '再看終章<span class="en"> Again</span>', endB), eMenu = el('button', '', '章節<span class="en"> Chapters</span>', endB), eFree = el('button', '', '自由對決<span class="en"> Free duel</span>', endB);
  [eAgain, eMenu, eFree].forEach((b) => { b.type = 'button'; });
  const start = el('div', '', null, document.body); start.id = 'sy-start'; start.hidden = true;
  el('div', 'title', '五嶽行', start);
  el('div', 'sub', '劍氣・劇情　THE FIVE PEAKS', start);
  el('div', 'blurb', `${HERO_NAME}提劍登五嶽，一山一守護者。<br><span class="en">One swordsman, five peaks, five guardians.</span>`, start);
  const go = el('button', 'go', '點擊開始<span class="en">　Tap to begin</span>', start); go.type = 'button';
  const chs = el('div', 'chs', null, start);
  const chBtns = CHAPTERS.map((c, i) => { const b = el('button', '', `<span class="n">${c.num}</span><span class="p">${c.peak}</span>`, chs); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); if (!b.disabled) begin(i); }); return b; });
  el('div', 'hint', '點擊・空白鍵：下一句　無語音，有音樂<span class="keys">　·　A 自動　S 跳過　Esc 章節</span>', start);
  const back = el('button', 'back', '← 自由對決<span class="en"> Free duel</span>', start); back.type = 'button';

  // ---- state
  let on = false, menu = false, ch = 0, chap = CHAPTERS[0], beats = [], bi = 0, bt = 0, phase = 'stand', tE = 8.0, stop = 0;
  let G = null, sceneKey = 'foot', shown = 0, auto = false, paused = false, speed = 1, aDuel = 0, amb0 = 0;
  const cam = { z: 1, fx: VW / 2, fy: VH / 2 };
  const beat = () => beats[bi] || { k: 'end' };
  const ST = {
    phase: 'stand', ending: 'behead', away: true, sfx: [],
    tick, hero: drawHero, vil: drawVil, back: drawBack, front: drawFront, over: drawOver, screen: drawScreen,
    cam: () => (ST.phase === 'duel' ? null : cam),
    dark: (t) => { const sc = SCENES[sceneKey] || {}, b = beat(); let d = sc.dark || 0; if (b.k === 'card') d += (1 - clamp(bt / 0.9)) + 0.25 * (1 - clamp((bt - 2.6) / 0.6)); if (b.k === 'fin') d += 0.35 * clamp(bt / 1.5); return clamp(d); },
  };
  Object.defineProperty(ST, 'bars', { get: () => (beat().k === 'map' ? 0 : 0.1) });
  function setPhase(p) { phase = p; ST.phase = p; }

  // ---- chapters and beats
  function enter(c) {
    ch = c; chap = CHAPTERS[c]; beats = chap.beats.map(norm); bi = 0; bt = 0; tE = 8.0; setPhase('stand');
    G = chap.guard ? GUARDIANS.find((g) => g.id === chap.guard) : null;
    sceneKey = chap.scene;
    Object.assign(ST, { ending: chap.ending || 'behead', away: chap.away ?? true, edge: SCENES[chap.scene].edge, fallAt: undefined, breakAt: undefined, sfx: [] });
    E.duel(HS, G, chap.move || 'canyue', ST);
    reach(c);
    if (!paused) AU.musicTrack(MUSIC(chap.music), 0.45);
    startBeat();
  }
  function stopFor(n) {
    const T = E.times, RT = E.RT, rest = RT(T.REST) + 0.4, late = RT(12.95);
    switch (ST.ending) {
      case 'kneel': return Math.max(rest, RT(T.SEP + 1.3), late);
      case 'fall': return n === 1 ? Math.max(rest, RT(T.SEP + 1.1)) : RT(ST.fallAt + 2.0);
      case 'struck': return Math.max(rest, RT(T.FALL + T.FALL_D) + 1.0, late);
      case 'break': return n === 1 ? Math.max(rest, RT(T.SEP + 0.8)) : RT(ST.breakAt + 1.7);
      default: return Math.max(rest, RT(T.FALL + T.FALL_D) + 1.8, RT(T.AWAY) + 0.6, late);
    }
  }
  function startBeat() {
    const b = beat(); bt = 0; shown = 0; fired = 0;
    card.classList.toggle('on', b.k === 'card'); narr.classList.toggle('on', b.k === 'n'); box.classList.toggle('on', b.k === 'a' || b.k === 'g');
    tapHint.classList.remove('on'); endB.hidden = b.k !== 'fin';
    bNext.disabled = !(TEXT.has(b.k) || b.k === 'card' || b.k === 'map');
    if (b.k === 'card') {
      cardNum.textContent = chap.num; cardPeak.textContent = chap.peak; cardPeak.style.fontSize = `min(19vmin, ${Math.round(58 / chap.peak.length)}vh, 150px)`;
      cardG.innerHTML = G ? `<span class="ttl">${G.title}</span><span class="nm">${chap.epithet}・${G.name}</span>` : (ch === 0 ? `<span class="nm">${HERO_NAME}</span>` : '<span class="nm">天宇武林</span>');
      Object.assign(cam, { z: 1.6, fx: 160, fy: 40 });
    }
    if (b.k === 'n') narr.textContent = '';
    if (b.k === 'a' || b.k === 'g') {
      boxNm.textContent = b.k === 'a' ? HERO_NAME : G.name; boxTx.textContent = '';
      box.style.setProperty('--who', b.k === 'a' ? E.hero.qi.light : G.qi.mid);
    }
    if (b.k === 'clash') { setPhase('clash'); plan = planClash(b.ex); Object.assign(cam, { z: 1, fx: VW / 2, fy: VH / 2 }); }   // a cut to the wide shot
    if (b.k === 'duel') { tE = 8.6; setPhase('duel'); aDuel = amb0 - E.W(8.6); stop = stopFor(1); }
    if (b.k === 'run') {
      const w = E.W(tE);
      if (b.run === 'fall') { ST.fallAt = w + 0.5; ST.sfx = [[w + 0.5, (A) => A.whoosh(0.5, 200, 900, 0.4)], [w + 0.9, (A) => A.whoosh(1.4, 900, 150, 0.35)]]; }
      if (b.run === 'break') { ST.breakAt = w + 0.4; ST.sfx = [[w + 0.4, (A) => { A.clang(0.9); A.iceCrack(0.6); }], [w + 0.95, (A) => A.knock(0.3)]]; }
      E.events(); setPhase('duel'); stop = stopFor(2);
    }
    if (b.k === 'map') { setPhase('none'); sceneKey = 'map'; }
    if (b.k === 'fin') { sceneKey = chap.scene; }
  }
  function next() {
    if (!on || menu) return;
    paused = false;
    bi++;
    if (bi >= beats.length) { if (ch < CHAPTERS.length - 1) enter(ch + 1); return; }
    startBeat();
  }
  function tap() {
    if (!on || menu) return;
    const b = beat();
    if (paused) { paused = false; return; }
    if (TEXT.has(b.k) && shown < b.t.length) { shown = b.t.length; render(); return; }
    if (TEXT.has(b.k) || b.k === 'map' || (b.k === 'card' && bt > 0.4)) next();
  }
  function skip() { // to this chapter's map (the peak taken), or the last words
    if (!on || menu) return;
    paused = false;
    const i = beats.findIndex((b) => b.k === 'map' || b.k === 'fin');
    if (i < 0 || bi >= i) { next(); return; }
    // make the ending as it will stand: run every duel and second part through at once
    for (let j = bi; j < i; j++) { const b = beats[j]; if (b.k === 'duel' || b.k === 'run') { bi = j; startBeat(); tE = stop; } }
    bi = i; startBeat();
  }

  // ---- the clock
  let fired = 0, plan = null;
  function tick(dt, amb) {
    amb0 = amb;
    if (on && !menu && !paused) update(dt * speed);
    const p = phase, a = p === 'duel' ? aDuel + E.W(tE) : amb;
    if (p === 'duel' || p === 'after') return { t: tE, a };
    return { t: p === 'none' ? tE : 8.0, a };
  }
  function update(dt, silent = false) {
    const b = beat(); bt += dt;
    if (b.k === 'card' && bt > 3.4) return next();
    if (TEXT.has(b.k)) {
      const was = Math.floor(shown); shown = Math.min(b.t.length, shown + dt * CPS); if (Math.floor(shown) !== was) render();
      const full = shown >= b.t.length;
      tapHint.classList.toggle('on', full && !auto && bt > b.t.length / CPS + 0.8);
      if (auto && full && bt > b.t.length / CPS + 1.3 + 0.07 * b.t.length) return next();
    }
    if (b.k === 'clash') {
      if (!silent) for (; fired < plan.sfx.length && plan.sfx[fired][0] <= bt; fired++) plan.sfx[fired][1](AU);
      if (bt >= plan.total) { setPhase(ch === 0 || !G ? 'stand' : 'stand'); return next(); }
    }
    if (b.k === 'duel' || b.k === 'run') {
      const t0 = tE; tE = Math.min(stop, tE + dt); if (!silent) E.fire(t0, tE);
      if (tE >= stop) { setPhase('after'); return next(); }
    }
    if (b.k === 'map') { tapHint.classList.toggle('on', !auto && bt > 1.6); if (auto && bt > (mapDone() === 5 ? 5.2 : 3.6)) return next(); }
    // the camera drifts to who is speaking
    const k = 1 - Math.exp(-dt * (b.k === 'card' ? 1.6 : 3)), T = camTarget(b);
    cam.z += (T.z - cam.z) * k; cam.fx += (T.fx - cam.fx) * k; cam.fy += (T.fy - cam.fy) * k;
  }
  function camTarget(b) {
    if (b.k === 'a') return { z: 1.22, fx: (phase === 'after' ? E.HX : chap.heroX ?? HX) + 26, fy: 112 };
    if (b.k === 'g' && phase !== 'after') return { z: 1.22, fx: SX - 26, fy: 112 };
    if (b.k === 'g') return { z: 1.12, fx: 180, fy: 108 };
    return { z: 1, fx: VW / 2, fy: VH / 2 };
  }
  function render() {
    const b = beat(); if (!TEXT.has(b.k)) return;
    const s = b.t.slice(0, Math.floor(shown));
    if (b.k === 'n') narr.textContent = s; else boxTx.textContent = s;
  }

  // ---- drawing the two of them outside the finishing move
  const GUARD = { fist: [27, 14], ang: -0.55 };
  const heroX = () => chap.heroX ?? HX;
  function drawHero(S) {
    if (sceneKey === 'map' || phase === 'none') return true;
    if (phase === 'stand') { const x = heroX(); S.shadow(x + 1, 20); S.fig({ x, fist: REST, ang: SH }); return true; }
    if (phase === 'clash') { clashDraw(S, 'hero'); return true; }
    return false;
  }
  function drawVil(S) {
    if (sceneKey === 'map' || phase === 'none' || !G) return true;
    if (phase === 'stand') { S.shadow(SX + 1, 20); S.vfig({}); return true; }
    if (phase === 'clash') { clashDraw(S, 'vil'); return true; }
    return false;
  }
  function drawBack(g, a, w, t) { const sc = SCENES[sceneKey]; sc.back(g, a); }
  function drawFront(g, a) { SCENES[sceneKey].front(g, a); }
  function drawOver(g, a, w, t) { if (phase === 'clash' && plan) clashDraw(scene0(g, a), 'fx'); }
  let lastS = null;
  const scene0 = (g, a) => ({ ...(lastS || {}), g, a, sil: false });

  // ---- the guardian's own technique: a few exchanges, each with its own motion, light and sound
  // each kind: dur; hero(S, k), vil(S, k), fx(S, k) at k seconds in; sfx [[k, (AU) => …]]
  const GP = () => POSES[G.pose] || POSES.point;
  const fadeK = (k, a, b) => smooth(clamp((k - a) / (b - a)));
  function heroAt(S, k, dur, o = {}) { // on guard during the exchange, the blade back on his shoulder at its end
    const inn = smooth(clamp(k / 0.15)), out = fadeK(k, dur - 0.3, dur), u = inn * (1 - out);
    const f = o.fist || GUARD.fist, an = o.ang ?? GUARD.ang, x = HX + (o.dx || 0);
    S.shadow(x + 1, 20);
    S.fig({ x, y: o.dy || 0, fist: [lerp(REST[0], f[0], u), lerp(REST[1], f[1], u)], ang: lerp(SH, an, u) });
  }
  function ghost(S, x, y, fist, ang, al) { S.vfig({ x, y, fist, ang, alpha: al, tint: G.qi.mid }); }
  function qiCres(S, x, y, R, ang, fade = 1, Q = G.qi, th = 7) {
    const g = S.g; if (fade <= 0) return;
    g.globalCompositeOperation = 'lighter'; crescent(g, x, y, R + 2, th + 4, ang, Q.outer, 0.45 * fade); crescent(g, x, y, R + 1, th, ang, Q.light, 0.8 * fade);
    g.globalCompositeOperation = 'source-over'; crescent(g, x, y, R, Math.max(2, th - 4), ang, '#ffffff', fade);
  }
  function sparks(S, x, y, age, n, seed, Q = G.qi, sp = 90, life = 0.45) {
    if (age < 0 || age > life) return; const g = S.g; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const an = rnd(seed + i) * TAU, v = sp * (0.3 + rnd(seed + i + 50) * 0.9), l = life * (0.5 + 0.5 * rnd(seed + i + 90)); if (age > l) continue; g.globalAlpha = 1 - age / l; px(g, x + Math.cos(an) * v * age, y + Math.sin(an) * v * age + 60 * age * age, i % 3 ? Q.spark : i % 2 ? '#ffffff' : E.hero.qi.light); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function flash(S, x, y, age, r = 10) { if (age < 0 || age > 0.18) return; const g = S.g; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - age / 0.18; disc(g, x, y, r * (0.5 + age * 3), '#ffffff', 0.6); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  const KINDS = {
    wave: { dur: 1.5, hit: 0.72,
      sfx: [[0.28, (A) => A.whoosh(0.2, 400, 2800, 0.5)], [0.45, (A) => A.qiFly()], [0.72, (A) => { A.clang(0.8); A.drum(0.6); }]],
      vil(S, k) { const P = GP(); let ang = P.ang, fist = [26, 13];
        if (k < 0.3) ang = lerp(P.ang, -2.5, smooth(k / 0.3)); else if (k < 0.45) ang = lerp(-2.5, 0.5, easeIn((k - 0.3) / 0.15)); else ang = lerp(0.5, P.ang, fadeK(k, 0.9, 1.35));
        if (k > 1.35) fist = P.fist; S.shadow(SX + 1, 20); S.vfig({ fist, ang }); },
      hero(S, k) { const hit = k - 0.72, push = hit > 0 ? Math.sin(clamp(hit / 0.3) * PI) * -5 : 0; heroAt(S, k, 1.5, hit > -0.12 && hit < 0.5 ? { fist: [27, 12], ang: -1.25, dx: Math.round(push) } : {}); },
      fx(S, k) { if (k >= 0.42 && k < 0.74) { const u = (k - 0.42) / 0.3, x = lerp(SX - 28, HX + 30, u); for (let j = 3; j >= 1; j--) qiCres(S, x + j * 8, GROUND - 24, 10 + 6 * u, PI, 0.2 * (4 - j)); qiCres(S, x, GROUND - 24, 10 + 6 * u, PI); }
        flash(S, HX + 26, GROUND - 26, k - 0.72); sparks(S, HX + 26, GROUND - 26, k - 0.72, 26, 7); } },
    dash: { dur: 1.25, hit: 0.35,
      sfx: [[0.12, (A) => A.whoosh(0.18, 600, 3200, 0.5)], [0.35, (A) => { A.clang(1); A.drum(0.7); }], [0.6, (A) => A.whoosh(0.25, 900, 400, 0.25)]],
      vx(k) { return k < 0.15 ? SX : k < 0.35 ? lerp(SX, HX + 36, easeIn((k - 0.15) / 0.2)) : k < 0.5 ? HX + 36 + 4 * smooth((k - 0.35) / 0.15) : lerp(HX + 40, SX, smooth((k - 0.5) / 0.5)); },
      vil(S, k) { const P = GP(), lunge = k >= 0.12 && k < 0.95, x = this.vx(k);
        if (k > 0.15 && k < 0.38) for (let j = 3; j >= 1; j--) { const kk = k - j * 0.035; if (kk > 0.15) ghost(S, this.vx(kk), 0, [28, 15], -0.12, 0.18 * (4 - j)); }
        S.shadow(x + 1, 20); S.vfig({ x, y: k < 0.15 ? 1 : 0, fist: lunge ? [28, 15] : P.fist, ang: lunge ? -0.12 : P.ang }); },
      hero(S, k) { if (k >= 0.3 && k < 0.36) { S.shadow(HX + 4, 30); S.atk(2); return; } if (k >= 0.36 && k < 0.62) { S.shadow(HX + 4, 30); S.atk(3); return; } if (k >= 0.62 && k < 0.72) { S.atk(4); return; } heroAt(S, k, 1.25); },
      fx(S, k) { flash(S, HX + 34, GROUND - 25, k - 0.35, 12); sparks(S, HX + 34, GROUND - 25, k - 0.35, 30, 31, G.qi, 110); if (k >= 0.3 && k < 0.42) { const g = S.g; g.globalCompositeOperation = 'lighter'; crescent(g, HX + 6, GROUND - 22, 30, 7, -0.12, E.hero.qi.light, 0.7, 0.7); g.globalCompositeOperation = 'source-over'; } } },
    leap: { dur: 1.7, hit: 0.8,
      sfx: [[0.2, (A) => A.whoosh(0.4, 300, 1800, 0.45)], [0.72, (A) => A.whoosh(0.12, 800, 3800, 0.5)], [0.8, (A) => { A.clang(1); A.boom(0.5); }], [1.0, (A) => A.whoosh(0.3, 600, 300, 0.25)]],
      pos(k) { if (k < 0.2) return [SX, 2]; if (k < 0.8) { const u = (k - 0.2) / 0.6; return [lerp(SX, HX + 26, u), -Math.sin(u * PI * 0.92) * 62 * (1 - u * 0.1)]; } if (k < 0.95) return [HX + 26, -6]; if (k < 1.45) { const u = (k - 0.95) / 0.5; return [lerp(HX + 26, SX, smooth(u)), -Math.sin(u * PI) * 24 - 6 * (1 - u)]; } return [SX, 0]; },
      vil(S, k) { const P = GP(), [x, y] = this.pos(k), air = k >= 0.2 && k < 1.45, ang = !air ? P.ang : k < 0.7 ? -2.4 : k < 0.8 ? lerp(-2.4, 0.3, (k - 0.7) / 0.1) : 0.3;
        if (air && k < 0.8) for (let j = 3; j >= 1; j--) { const [gx, gy] = this.pos(k - j * 0.05); ghost(S, gx, gy, [24, 8], -2.4, 0.16 * (4 - j)); }
        S.shadow(x + 1, Math.max(8, 20 + y * 0.2), 0.35); S.vfig({ x, y, fist: air ? [24, 8] : P.fist, ang, clip: false }); },
      hero(S, k) { const hit = k - 0.8; heroAt(S, k, 1.7, k > 0.55 && k < 1.3 ? { fist: [27, 7], ang: -1.45, dy: hit > 0 && hit < 0.25 ? 1 : 0, dx: hit > 0 ? Math.round(-3 * Math.sin(clamp(hit / 0.3) * PI)) : 0 } : {}); },
      fx(S, k) { const h = k - 0.8; flash(S, HX + 22, GROUND - 50, h, 14); sparks(S, HX + 22, GROUND - 50, h, 34, 51, G.qi, 120, 0.55);
        if (h > 0 && h < 0.5) { const g = S.g; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - h / 0.5; ring(g, HX + 4, GROUND, 8 + h * 90, G.qi.light, 0.18); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } },
    rain: { dur: 1.7, hit: 0.3,
      sfx: [[0.18, (A) => A.whoosh(0.3, 1200, 4800, 0.35)], ...Array.from({ length: 12 }, (_, i) => [0.32 + i * 0.07, (A) => A.tick(0.35)]), [1.2, (A) => A.clang(0.5)]],
      vil(S, k) { const P = GP(), on = k > 0.15 && k < 1.25, j = Math.floor(k * 22) % 2;
        S.shadow(SX + 1, 20); S.vfig({ x: SX - (on ? j * 2 : 0), fist: on ? [28 + j, 14 - j] : P.fist, ang: on ? -0.18 + (j ? 0.12 : -0.1) : P.ang }); },
      hero(S, k) { if (k > 0.25 && k < 1.3) { S.shadow(HX + 1, 20); S.fig({ fist: [27, 13], ang: -0.6 + Math.sin(k * 40) * 0.9 }); return; } heroAt(S, k, 1.7); },
      fx(S, k) { const g = S.g; g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 40; i++) { const t0 = 0.2 + i * 0.024, u = (k - t0) / 0.16; if (u < 0 || u > 1.15) continue;
          const y0 = GROUND - 20 - rnd(i) * 22, y1 = GROUND - 14 - rnd(i + 9) * 36, x = lerp(SX - 24, HX + 30, Math.min(1, u)), y = lerp(y0, y1, Math.min(1, u));
          if (u <= 1) { g.globalAlpha = 0.85; pline(g, x, y, x + 9, y + (y0 - y1) * 0.06, G.qi.light); g.globalAlpha = 1; px(g, x, y, '#ffffff'); }
          else { g.globalAlpha = 1 - (u - 1) / 0.15; px(g, HX + 30 + rnd(i + 4) * 3, y1 + (rnd(i + 5) - 0.5) * 6, G.qi.spark); px(g, HX + 28, y1 - 1, '#ffffff'); g.globalAlpha = 1; } }
        g.globalCompositeOperation = 'source-over';
        if (k > 0.3 && k < 1.25) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; ring(g, HX + 22, GROUND - 26, 18, E.hero.qi.light, 1.3, k * 30, k * 30 + 2.2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } },
    star: { dur: 1.8, hit: 0.9,
      sfx: [[0.1, (A) => A.rise(0.6, 300, 2400, 0.06)], [0.5, (A) => A.shimmer(6, 1320)], ...[0.8, 0.9, 1.0, 1.1].map((t) => [t, (A) => A.needle()]), [1.15, (A) => A.boom(0.6)]],
      vil(S, k) { const P = GP(), up = k > 0.1 && k < 1.4; S.shadow(SX + 1, 20); S.vfig({ fist: up ? [25, 6] : P.fist, ang: up ? -1.57 : P.ang }); },
      hero(S, k) { if (k > 0.75 && k < 1.25) { const i = [2, 3, 2, 3][Math.floor((k - 0.75) / 0.125)]; S.shadow(HX + 4, 30); S.atk(i); return; } heroAt(S, k, 1.8, k > 0.4 ? { fist: [27, 7], ang: -1.45 } : {}); },
      fx(S, k) { const g = S.g, Q = G.qi;
        if (k > 0.1 && k < 1.5) { const op = smooth(clamp((k - 0.1) / 0.3)) * (1 - fadeK(k, 1.2, 1.5)); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * op; ring(g, SX - 4, GROUND - 98, 10 + 4 * Math.sin(k * 6), Q.light, 0.9); g.globalAlpha = op; disc(g, SX - 4, GROUND - 98, 3, '#ffffff'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
        for (let i = 0; i < 9; i++) { const t0 = 0.55 + i * 0.07, u = (k - t0) / 0.28; if (u < 0) continue;
          const sx = SX - 10 - rnd(i) * 30, sy = GROUND - 100 - rnd(i + 2) * 20, tx = HX + 4 + (rnd(i + 3) - 0.3) * 50, ty = GROUND - 2, ang = Math.atan2(ty - sy, tx - sx);
          if (u <= 1) { const x = lerp(sx, tx, easeIn(u)), y = lerp(sy, ty, easeIn(u)); g.globalCompositeOperation = 'lighter'; pline(g, x - Math.cos(ang) * 16, y - Math.sin(ang) * 16, x, y, Q.light); g.globalCompositeOperation = 'source-over'; pline(g, x - Math.cos(ang) * 5, y - Math.sin(ang) * 5, x, y, '#ffffff'); }
          else { flash(S, tx, ty - 2, (u - 1) * 0.28, 6); sparks(S, tx, ty - 3, (u - 1) * 0.28, 10, 70 + i, Q, 60, 0.35); } } } },
    spin: { dur: 1.7, hit: 1.0,
      sfx: [[0.05, (A) => A.whirl(1.0, 0.45)], [1.0, (A) => { A.clang(0.8); A.drum(0.6); }]],
      vil(S, k) { const P = GP(), sp = k > 0.05 && k < 0.85, f = Math.floor(k / 0.05) % 2; S.shadow(SX + 1, 20); S.vfig({ fist: sp ? [26, 15] : P.fist, ang: sp ? (f ? -0.2 : PI + 0.2) : P.ang }); },
      hero(S, k) { const h = k - 1.0; heroAt(S, k, 1.7, h > -0.15 && h < 0.45 ? { fist: [27, 12], ang: -1.2, dx: h > 0 ? Math.round(-6 * Math.sin(clamp(h / 0.35) * PI)) : 0 } : {}); },
      fx(S, k) { const g = S.g, Q = G.qi;
        if (k < 1.05) { const u = smooth(clamp((k - 0.55) / 0.45)), cx = lerp(SX - 4, HX + 26, u), grow = smooth(clamp(k / 0.3));
          g.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 8; i++) { const y = GROUND - 4 - i * 6 * grow, r = 6 + i * 2.2, ph = S.a * 14 + i; g.globalAlpha = 0.6; ring(g, cx, y, r, i % 2 ? Q.light : Q.mid, 0.3, ph, ph + 2.4); }
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 26; i++) { const an = S.a * 9 + i * 0.7, r = 6 + (i % 8) * 2.5; px(g, cx + Math.cos(an) * r, GROUND - 4 - (i % 8) * 6 * grow + Math.sin(an) * r * 0.3, '#ffffff'); } }
        flash(S, HX + 26, GROUND - 26, k - 1.0, 12); sparks(S, HX + 26, GROUND - 26, k - 1.0, 30, 91, Q, 100, 0.5); } },
  };
  function planClash(list) {
    let t0 = 0.25; const ex = [], sfx = [];
    for (const kind of list) { const K = KINDS[kind]; ex.push({ K, t0 }); for (const [k, f] of K.sfx) sfx.push([t0 + k, f]); t0 += K.dur; }
    return { ex, sfx: sfx.sort((a, b) => a[0] - b[0]), total: t0 + 0.25 };
  }
  function clashDraw(S, who) {
    if (who !== 'fx') lastS = S;
    if (!plan) return;
    let cur = null; for (const e of plan.ex) if (bt >= e.t0) cur = e;
    if (!cur || bt >= cur.t0 + cur.K.dur) { // between exchanges: at rest, facing each other
      if (who === 'hero') { S.shadow(HX + 1, 20); S.fig({ x: HX, fist: REST, ang: SH }); }
      if (who === 'vil') { S.shadow(SX + 1, 20); S.vfig({}); }
      return;
    }
    const k = bt - cur.t0, K = cur.K;
    if (who === 'hero') K.hero(S, k); else if (who === 'vil') K.vil.call(K, S, k); else if (S.g && lastS) K.fx(S, k);
  }

  function mapDone() { return Math.max(0, Math.min(5, ch)); }   // after chapter c (1..5) the first c peaks are taken
  // ---- at screen resolution: the technique's name, the map's words and seals, the last words
  function glyph(V, ch2, x, y, size, p, KAI, col = '#f6eedc', glowC = 'rgba(190,20,30,0.9)', fade = 1) {
    if (p <= 0) return; const e = ease(p), sc = 1 + 0.6 * (1 - e);
    V.save(); V.translate(x, y); V.scale(sc, sc); V.font = `700 ${size}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
    V.globalAlpha = clamp(p * 1.6) * fade; V.shadowColor = glowC; V.shadowBlur = size * 0.28; V.lineWidth = Math.max(1, size * 0.06); V.strokeStyle = 'rgba(20,0,0,0.8)'; V.strokeText(ch2, 0, 0);
    V.fillStyle = col; V.fillText(ch2, 0, 0); V.restore();
  }
  function seal(V, x, y, sz, p, KAI, chr = '破') {
    if (p <= 0) return; const sc = 1 + 1.3 * (1 - ease(p));
    V.save(); V.translate(x, y); V.scale(sc, sc); V.rotate(-0.08); V.globalAlpha = Math.min(1, p * 2) * 0.92;
    V.fillStyle = '#b0141f'; V.fillRect(-sz / 2, -sz / 2, sz, sz); V.strokeStyle = '#f2d8c8'; V.lineWidth = Math.max(1, sz * 0.05); V.strokeRect(-sz * 0.4, -sz * 0.4, sz * 0.8, sz * 0.8);
    V.fillStyle = '#f6e6da'; V.font = `700 ${sz * 0.6}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle'; V.fillText(chr, 0, sz * 0.04); V.restore();
  }
  // ---- the five-peak map: a mounted handscroll that pans to the peak just taken and stamps its seal; after the
  // fifth it draws back to show all five
  function drawScroll(V, r, KAI) {
    const done = mapDone(), W = r.w, H = r.h;
    V.save();
    // brocade behind, the silk mount, the wooden rollers at either end
    V.fillStyle = '#1c1210'; V.fillRect(r.x, r.y, W, H);
    V.globalAlpha = 0.07; V.fillStyle = '#d8b070';
    for (let j = 0; j < 19; j++) for (let x = (j % 2) * W / 32; x < W; x += W / 16) { V.beginPath(); V.arc(r.x + x, r.y + j * H / 18, H * 0.012, 0, TAU); V.fill(); }
    V.globalAlpha = 1;
    const mx = r.x + W * 0.05, my = r.y + H * 0.08, mw = W * 0.9, mh = H * 0.84;
    V.shadowColor = 'rgba(0,0,0,0.6)'; V.shadowBlur = H * 0.03; V.fillStyle = '#e9dfc4'; V.fillRect(mx, my, mw, mh); V.shadowBlur = 0;
    for (const ex of [mx - W * 0.012, mx + mw - W * 0.004]) { const g2 = V.createLinearGradient(ex, 0, ex + W * 0.016, 0); g2.addColorStop(0, '#3a2414'); g2.addColorStop(0.5, '#8a5a32'); g2.addColorStop(1, '#2a180c'); V.fillStyle = g2; V.fillRect(ex, my - H * 0.02, W * 0.016, mh + H * 0.04); }
    // the painting window: the view is centred on the peak just taken, panning there from the one before; after the
    // fifth it draws back to the whole stretch
    const px0 = mx + mw * 0.035, py0 = my + mh * 0.17, pw = mw * 0.93, ph = mh * 0.7;
    const at = (i) => PEAK[ORDER[clamp(i, 0, 4)]].x;
    const pan = ease(clamp((bt - 0.15) / 1.4));
    let cx = done <= 1 ? at(0) : lerp(at(done - 2), at(done - 1), pan);
    let vw = SHT * pw / ph;                                    // source width shown at full height
    if (done === 5) { const z = smooth(clamp((bt - 2.6) / 1.6)); vw = lerp(vw, SW, z); cx = lerp(cx, SW / 2, z); }
    const k = pw / vw, sx = clamp(cx - vw / 2, 0, SW - vw);
    const dh = SHT * k, oy = py0 + (ph - dh) / 2;              // when zoomed out the painting is shorter than the window
    V.fillStyle = '#e9dfc4'; V.fillRect(px0, py0, pw, ph);
    if (SCROLL.complete && SCROLL.naturalWidth) { V.imageSmoothingEnabled = true; V.imageSmoothingQuality = 'high'; V.drawImage(SCROLL, sx, 0, vw, SHT, px0, oy, pw, dh); }
    V.strokeStyle = 'rgba(60,40,20,0.55)'; V.lineWidth = 1; V.strokeRect(px0, oy, pw, dh);
    const toX = (x) => px0 + (x - sx) * k, toY = (y) => oy + y * k;
    V.save(); V.beginPath(); V.rect(px0, oy, pw, dh); V.clip();
    // the road of the climb in vermilion, one stage at a time
    const road = ORDER.map((id) => [toX(PEAK[id].x), toY(PEAK[id].top + 60)]);
    V.setLineDash([H * 0.012, H * 0.012]); V.lineWidth = Math.max(1.5, H * 0.005); V.lineCap = 'round'; V.strokeStyle = 'rgba(160,24,20,0.85)';
    for (let i = 1; i < done; i++) {
      const grow = i === done - 1 && done < 5 ? clamp((bt - 0.2) / 1.2) : 1;
      const [ax, ay] = road[i - 1], [bx2, by2] = road[i], mxp = (ax + bx2) / 2, myp = Math.max(oy + dh * 0.04, Math.min(ay, by2) - dh * 0.22 - Math.abs(bx2 - ax) * 0.03);   // an arc through the sky above the peaks
      V.beginPath(); V.moveTo(ax, ay);
      const N = 40; for (let j = 1; j <= Math.round(N * grow); j++) { const u = j / N, q = 1 - u; V.lineTo(q * q * ax + 2 * q * u * mxp + u * u * bx2, q * q * ay + 2 * q * u * myp + u * u * by2); }
      V.stroke();
    }
    V.setLineDash([]);
    // a paper label (題簽) by each summit, and a red seal on each one taken
    const fs = Math.round(H * lerp(0.042, 0.03, done === 5 ? smooth(clamp((bt - 2.6) / 1.6)) : 0));
    ORDER.forEach((id, i) => {
      const P = PEAK[id], x = toX(P.x), y = toY(P.top);
      if (x < px0 - fs * 3 || x > px0 + pw + fs * 3) return;
      const lw = fs * 1.3, lh = fs * 2.5, lx = x + fs * 0.9, ly = Math.max(oy + fs * 0.3, y - lh * 0.55);
      V.fillStyle = 'rgba(240,230,205,0.93)'; V.fillRect(lx, ly, lw, lh); V.strokeStyle = 'rgba(70,50,30,0.8)'; V.lineWidth = 1; V.strokeRect(lx + 2, ly + 2, lw - 4, lh - 4);
      V.fillStyle = '#231a12'; V.font = `700 ${fs}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
      const label = MAP[id].label; V.fillText(label[0], lx + lw / 2, ly + lh * 0.3); V.fillText(label[1], lx + lw / 2, ly + lh * 0.7);
      if (i < done) seal(V, x, y + fs * 1.3, Math.round(fs * 1.5), i === done - 1 && done < 5 ? clamp((bt - 1.7) / 0.25) : 1, KAI);
      else { V.fillStyle = 'rgba(160,24,20,0.6)'; V.beginPath(); V.arc(x, y + fs * 0.6, fs * 0.16, 0, TAU); V.fill(); }
    });
    V.restore();
    // the title on the mount, the attribution, and how far the climb has come
    V.textAlign = 'center'; V.textBaseline = 'middle'; V.fillStyle = '#2a2018';
    V.font = `700 ${Math.round(H * 0.06)}px ${KAI}`; V.fillText('五　嶽　圖', r.x + W / 2, my + mh * 0.085);
    const by = my + mh * 0.935;
    V.font = `${Math.round(H * 0.024)}px ${KAI}`; V.fillStyle = '#6a5438'; V.textAlign = 'left';
    V.fillText('底圖：北宋　王希孟《千里江山圖》（局部・公有領域）', px0, by);
    V.textAlign = 'right'; V.font = `700 ${Math.round(H * 0.034)}px ${KAI}`;
    if (done < 5) { V.fillStyle = '#5a4630'; V.fillText(done ? `已破 ${done}／5` : `${HERO_NAME}　上山`, px0 + pw, by); }
    else { V.globalAlpha = clamp((bt - 3.4) / 0.8); V.fillStyle = '#8a1418'; V.fillText('五嶽皆破・天宇武林', px0 + pw, by); }
    V.restore();
  }
  function drawScreen(V, r, s, t, KAI) {
    if (!on && !start.hidden) return;
    const b = beat(), u = r.w / VW, X = (x) => r.x + x * u, Y = (y) => r.y + y * u;
    if (phase === 'clash' && b.name && bt < 2.0) { // the guardian's technique, a column down the right
      const name = b.name, cs = Math.round(r.h * 0.08), step = cs * 1.12, x = r.x + r.w * 0.915, y0 = r.y + r.h * 0.45 - (name.length - 1) * step / 2, fade = 1 - clamp((bt - 1.6) / 0.4);
      const gr = V.createLinearGradient(x - cs, 0, x + cs, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(2,2,10,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      V.save(); V.globalAlpha = fade * ease(bt / 0.25); V.fillStyle = gr; V.fillRect(x - cs, y0 - cs * 0.75, cs * 2, step * (name.length - 1) + cs * 1.5); V.restore();
      for (let i = 0; i < name.length; i++) glyph(V, name[i], x, y0 + i * step, cs, clamp((bt - i * 0.08) / 0.18), KAI, '#f6eedc', G ? G.qi.outer : '#fff', fade);
    }
    if (sceneKey === 'map') drawScroll(V, r, KAI);
    if (b.k === 'fin') { // the last words: two columns, then the line in English
      const cs = Math.round(r.h * 0.1), step = cs * 1.1;
      FIN.forEach((line, j) => { const x = r.x + r.w * (0.72 - j * 0.12), y0 = r.y + r.h * 0.2;
        for (let i = 0; i < line.length; i++) glyph(V, line[i], x, y0 + i * step, cs, clamp((bt - 0.4 - j * 1.3 - i * 0.3) / 0.3), KAI); });
      const k = clamp((bt - 3.4) / 0.8);
      if (k > 0) { V.save(); V.globalAlpha = k * 0.85; V.fillStyle = '#e6ecf6'; V.textAlign = 'center'; V.font = `italic ${Math.max(12, Math.round(r.h * 0.03))}px Georgia, serif`; V.fillText(FIN_EN, r.x + r.w / 2, r.y + r.h * 0.8); V.restore(); }
    }
  }

  // ---- opening, playing, leaving
  function showStart() {
    menu = true; start.hidden = false; layer.hidden = true; document.body.classList.remove('story-on');
    const max = prog.max || 0;
    chBtns.forEach((b, i) => { b.disabled = i > max; b.classList.toggle('done', i < max); });
    go.innerHTML = max > 0 && max < CHAPTERS.length ? `繼續・${CHAPTERS[max].num} ${CHAPTERS[max].peak}<span class="en">　Continue</span>` : '點擊開始<span class="en">　Tap to begin</span>';
    go.dataset.c = max > 0 ? max : 0;
  }
  function open() { // from the title screen (or ?mode=story): the start screen over the road at the foot of the mountains
    go.disabled = true;
    ready().then(() => {
      on = false; paused = true; enter(0); paused = false; on = false;
      card.classList.remove('on'); setPhase('stand'); bi = 1; Object.assign(cam, { z: 1, fx: VW / 2, fy: VH / 2 });
      document.getElementById('start').hidden = true; showStart(); go.disabled = false;
    }).catch((e) => console.error(e));
  }
  function begin(c) {
    AU.unlock();
    start.hidden = true; layer.hidden = false; menu = false; on = true; paused = false; document.body.classList.add('story-on');
    enter(c);
  }
  function leave() {
    on = false; menu = false; start.hidden = true; layer.hidden = true; document.body.classList.remove('story-on'); AU.musicStop(); E.leave(); E.picker();
  }
  go.addEventListener('click', (e) => { e.stopPropagation(); begin(Number(go.dataset.c) || 0); });
  back.addEventListener('click', (e) => { e.stopPropagation(); leave(); });
  bMenu.addEventListener('click', (e) => { e.stopPropagation(); showStart(); });
  bAuto.addEventListener('click', (e) => { e.stopPropagation(); auto = !auto; bAuto.classList.toggle('on', auto); });
  bSkip.addEventListener('click', (e) => { e.stopPropagation(); skip(); });
  bNext.addEventListener('click', (e) => { e.stopPropagation(); tap(); });
  eAgain.addEventListener('click', (e) => { e.stopPropagation(); begin(CHAPTERS.length - 1); });
  eMenu.addEventListener('click', (e) => { e.stopPropagation(); showStart(); });
  eFree.addEventListener('click', (e) => { e.stopPropagation(); leave(); });
  layer.addEventListener('click', (e) => { if (e.target.closest('button')) return; tap(); });
  document.getElementById('view').addEventListener('click', () => { if (on && !menu) tap(); });
  window.addEventListener('keydown', (e) => {
    if (!start.hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go.click(); return; }
    if (!on || menu) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); tap(); }
    else if (e.key === 'a' || e.key === 'A') bAuto.click();
    else if (e.key === 's' || e.key === 'S') skip();
    else if (e.key === 'Escape') showStart();
  });
  const sb = document.getElementById('storybtn'); if (sb) sb.addEventListener('click', (e) => { e.stopPropagation(); open(); });
  if (new URLSearchParams(location.search).get('mode') === 'story') open();

  return {
    open,
    // jump to any moment (for screenshots): chapter, beat index, seconds into it; held there until a tap
    seek(c, b = 0, time = 0) {
      if (!peaksReady) { ready().then(() => this.seek(c, b, time)); return 'loading'; }
      const wasOn = on; on = true; menu = false; start.hidden = true; layer.hidden = false; document.getElementById('start').hidden = true;
      paused = true; enter(c);
      for (let j = 0; j < b && j < beats.length; j++) { const x = beats[j]; if (x.k === 'duel' || x.k === 'run') { bi = j; startBeat(); tE = stop; setPhase('after'); } }
      bi = Math.min(b, beats.length - 1); startBeat();
      const dt = 1 / 60; for (let s = 0; s < time; s += dt) { const k = beats[bi]; update(dt, true); if (beats[bi] !== k) break; }
      void wasOn; return { ch: chap.id, beat: beat().k, phase, tE: +tE.toFixed(3) };
    },
    info() { return { on, menu, ch, chapter: chap.id, bi, beat: beat().k, phase, bt: +bt.toFixed(2), beats: beats.length, tE: +tE.toFixed(3), progress: prog.max, auto }; },
    begin, next: () => { paused = false; next(); }, tap, skip, setAuto(v) { auto = v; bAuto.classList.toggle('on', v); }, setSpeed(k) { speed = k; },
    beats: () => CHAPTERS.map((c) => c.beats.map(norm).map((b) => b.k)),
  };
}
