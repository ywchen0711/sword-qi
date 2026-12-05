// 劇情 · 五嶽行 — story mode. 沈孤鴻 climbs the five peaks and meets each one's guardian: a title card, a few lines of
// dialogue (shown as text, never spoken), the guardian's own technique, 沈孤鴻's finishing move (js/moves.js, run by the
// duel scene in js/main.js through the hooks in ST), the guardian's ending, his last words, and the five-peak map with
// the peak sealed. The script is js/storydata.js; the peaks are js/peaks.js.
// Everything drawn is a function of (chapter, beat, seconds into the beat, the duel's clock), so __sq.story(ch, beat, s)
// can put any moment on screen for screenshots.
import * as AU from './audio.js?v=7';
import { GUARDIANS, POSES, LANXIA, LX_GUARDIANS } from './cast.js?v=7';
import { clamp, lerp, ease, easeIn, smooth, rnd, TAU, px, pline, crescent, disc, ring, slab } from './fx.js?v=7';
import { loadPeaks, SCENES } from './peaks.js?v=7';
import { CHAPTERS as SHEN_CH, HERO_ID, HERO_NAME as SHEN_NAME, FIN as SHEN_FIN, FIN_EN as SHEN_FIN_EN, MAP } from './storydata.js?v=7';
import * as LXD from './storylanxia.js?v=7';

const PI = Math.PI;
// the two tales: 沈孤鴻篇 (js/storydata.js, the original) and 藍霞篇 (js/storylanxia.js). Each keeps its own progress.
const TALES = {
  shen: { id: 'shen', label: '沈孤鴻篇', en: 'Shen Guhong', chapters: SHEN_CH, name: SHEN_NAME, fin: SHEN_FIN, finEn: SHEN_FIN_EN, store: 'swordqi.story', guards: GUARDIANS,
    title: '五嶽行', sub: '劍氣・劇情　THE FIVE PEAKS', blurb: `${SHEN_NAME}提劍登五嶽，一山一守護者。<br><span class="en">One swordsman, five peaks, five guardians.</span>`, done: '五嶽皆破・天宇武林' },
  lanxia: { id: 'lanxia', label: '藍霞篇', en: 'Lan Xia', chapters: LXD.CHAPTERS, name: LXD.HERO_NAME, fin: LXD.FIN, finEn: LXD.FIN_EN, store: 'swordqi.story.lanxia', guards: LX_GUARDIANS, fan: true, spec: LANXIA,
    title: '五嶽行', sub: '劍氣・劇情　藍霞篇　THE BLUE FAN', blurb: '藍衣藍扇，扇平五嶽，五位山主各有其心。<br><span class="en">One fan, five peaks, five masters — and the sky he opens.</span>', done: '五嶽歸扇・天宇武林', seal2: { chr: '霞', col: '#1f4fbf' } },
};
const AUTO_DEFAULT = true;   // the story plays straight through; a tap still moves on early, 自動 turns it off
const MUSIC = (k) => `assets/music/${k}.mp3`;
const CPS = 20;                       // characters a second as a line is written out
const ORDER = ['east', 'west', 'south', 'north', 'centre'];
// The map is a handscroll: a stretch of 王希孟《千里江山圖》 (Northern Song, 1113, public domain; assets/env/qianli.jpg,
// 4750x750) with the five peaks marked on it. x, top: each peak's summit in the painting's pixels.
const SCROLL = new Image(); SCROLL.src = 'assets/env/qianli.jpg?v=1';
const SW = 4750, SHT = 750;
const PEAK = { west: { x: 470, top: 262 }, south: { x: 1160, top: 342 }, centre: { x: 2480, top: 44 }, north: { x: 3060, top: 300 }, east: { x: 4460, top: 452 } };
const norm = (b) => typeof b === 'string' ? { k: b } : b.n ? { k: 'n', t: b.n } : b.a ? { k: 'a', t: b.a } : b.g ? { k: 'g', t: b.g }
  : b.clash ? { k: 'clash', ex: b.clash, name: b.name, by: b.by, swapTo: b.swapTo } : b.run ? { k: 'run', run: b.run } : { k: '?' };
const TEXT = new Set(['n', 'a', 'g']);

export function initStory(E) {
  const { GROUND, HX, SX, SH, REST, VW, VH } = E;
  const Q = new URLSearchParams(location.search), RECORD = Q.get('record') === '1';
  let T = TALES[Q.get('tale') === 'lanxia' ? 'lanxia' : 'shen'];
  let CHAPTERS = T.chapters, HERO_NAME = T.name, FIN = T.fin, FIN_EN = T.finEn;
  let HS = T.spec || E.HEROES.find((h) => h.id === HERO_ID) || E.HEROES[0];
  let peaksReady = null;
  const ready = () => peaksReady || (peaksReady = loadPeaks());

  // ---- progress
  const load = () => { try { return JSON.parse(localStorage.getItem(T.store) || 'null') || { max: 0 }; } catch (e) { return { max: 0 }; } };
  const save = (p) => { try { localStorage.setItem(T.store, JSON.stringify(p)); } catch (e) { /* storage blocked */ } };
  let prog = load();
  function reach(c) { if (c > (prog.max || 0)) { prog.max = Math.min(CHAPTERS.length - 1, c); save(prog); } }

  // ---- the page: the story's layer (cards, lines, buttons) and its start screen
  const el = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const layer = el('div', '', null, document.body); layer.id = 'sy'; layer.hidden = true;
  const bar = el('div', 'sy-bar', null, layer);
  const bMenu = el('button', '', '☰ 章節<span class="en"> Chapters</span>', bar), bAuto = el('button', '', '自動<span class="en"> Auto</span>', bar),
    bSkip = el('button', '', '跳過 ⏭<span class="en"> Skip</span>', bar), bNext = el('button', '', '下一句 ▶<span class="en"> Next</span>', bar);
  [bMenu, bAuto, bSkip, bNext].forEach((b) => { b.type = 'button'; });
  bAuto.classList.toggle('on', AUTO_DEFAULT);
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
  const sTitle = el('div', 'title', T.title, start);
  const tabs = el('div', 'tales', null, start);
  const tabBtns = Object.values(TALES).map((tl) => { const b = el('button', '', `${tl.label}<span class="en"> ${tl.en}</span>`, tabs); b.type = 'button'; b.dataset.tale = tl.id; b.addEventListener('click', (e) => { e.stopPropagation(); if (tl !== T) { setTale(tl.id); open(); } }); return b; });
  const sSub = el('div', 'sub', T.sub, start);
  const sBlurb = el('div', 'blurb', T.blurb, start);
  const go = el('button', 'go', '點擊開始<span class="en">　Tap to begin</span>', start); go.type = 'button';
  const chs = el('div', 'chs', null, start);
  let chBtns = [];
  function buildChapters() {
    chs.innerHTML = '';
    chBtns = CHAPTERS.map((c, i) => { const b = el('button', '', `<span class="n">${c.num}</span><span class="p">${c.peak}</span>`, chs); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); if (!b.disabled) begin(i); }); return b; });
  }
  buildChapters();
  el('div', 'hint', '自動播放・點擊可提前　無語音，有音樂<span class="keys">　·　A 自動　S 跳過　Esc 章節</span>', start);
  const back = el('button', 'back', '← 自由對決<span class="en"> Free duel</span>', start); back.type = 'button';

  function setTale(id) { // switch between 沈孤鴻篇 and 藍霞篇: their chapters, hero, progress and words
    T = TALES[id]; CHAPTERS = T.chapters; HERO_NAME = T.name; FIN = T.fin; FIN_EN = T.finEn; HS = T.spec || E.HEROES.find((h) => h.id === HERO_ID) || E.HEROES[0];
    prog = load(); sTitle.textContent = T.title; sSub.textContent = T.sub; sBlurb.innerHTML = T.blurb; buildChapters();
    tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tale === T.id)); start.dataset.tale = T.id; document.body.dataset.tale = T.id;
    try { const u = new URL(location.href); if (id === 'lanxia') u.searchParams.set('tale', 'lanxia'); else u.searchParams.delete('tale'); history.replaceState(null, '', u); } catch (e) { /* file:// or sandboxed */ }
  }
  tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tale === T.id)); start.dataset.tale = T.id; document.body.dataset.tale = T.id;

  // ---- state
  let on = false, menu = false, ch = 0, chap = CHAPTERS[0], beats = [], bi = 0, bt = 0, phase = 'stand', tE = 8.0, stop = 0;
  let G = null, sceneKey = 'foot', shown = 0, auto = AUTO_DEFAULT, paused = false, speed = 1, aDuel = 0, amb0 = 0, swapped = null;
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
    G = chap.guard ? T.guards.find((g) => g.id === chap.guard) : null; swapped = null;
    sceneKey = chap.scene;
    Object.assign(ST, { ending: chap.ending || 'behead', away: chap.away ?? true, soft: !!chap.soft, edge: SCENES[chap.scene].edge, fallAt: undefined, breakAt: undefined, leaveAt: undefined, sfx: [] });
    E.duel(HS, G, chap.move || 'canyue', ST);
    reach(c);
    if (on && !menu && !paused) recMark();
    if (!paused) AU.musicTrack(MUSIC(chap.music), 0.45);
    startBeat();
  }
  function stopFor(n) {
    const X = E.times, RT = E.RT, rest = RT(X.REST) + 0.4, late = RT(12.95);
    switch (ST.ending) {
      case 'kneel': return Math.max(rest, RT(X.SEP + 1.3), late);
      case 'fall': return n === 1 ? Math.max(rest, RT(X.SEP + 1.1)) : RT(ST.fallAt + 2.0);
      case 'struck': return Math.max(rest, RT(X.FALL + X.FALL_D) + 1.0, late);
      case 'break': return n === 1 ? Math.max(rest, RT(X.SEP + 0.8)) : RT(ST.breakAt + 1.7);
      case 'yield': return n === 1 ? Math.max(rest, RT(X.SEP + 1.2), late) : RT(ST.leaveAt + 3.4);
      default: return Math.max(rest, RT(X.FALL + X.FALL_D) + 1.8, RT(X.AWAY) + 0.6, late);
    }
  }
  function startBeat() {
    const b = beat(); bt = 0; shown = 0; fired = 0;
    card.classList.toggle('on', b.k === 'card'); narr.classList.toggle('on', b.k === 'n'); box.classList.toggle('on', b.k === 'a' || b.k === 'g');
    tapHint.classList.remove('on'); endB.hidden = b.k !== 'fin';
    bNext.disabled = !(TEXT.has(b.k) || b.k === 'card' || b.k === 'map');
    if (b.k === 'card') {
      cardNum.textContent = chap.num; cardPeak.textContent = chap.peak; cardPeak.style.fontSize = `min(19vmin, ${Math.round(58 / chap.peak.length)}vh, 150px)`;
      cardG.innerHTML = G ? `<span class="ttl">${G.title}</span><span class="nm">${chap.epithet}・${chap.cardName || G.name}</span>` : (ch === 0 ? `<span class="nm">${HERO_NAME}</span>` : '<span class="nm">天宇武林</span>');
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
      if (b.run === 'leave') { ST.leaveAt = w + 0.4; ST.sfx = [[w + 0.4, (A) => A.whoosh(1.2, 300, 120, 0.2)], [w + 1.2, (A) => A.chime(1318, 0.06)]]; }
      E.events(); setPhase('duel'); stop = stopFor(2);
    }
    if (b.k === 'map') { setPhase('none'); sceneKey = 'map'; }
    if (b.k === 'fin') { sceneKey = chap.scene; }
  }
  function doSwap(id) { // the face comes off: from here on the guardian is another cast spec (another look, another name)
    const S2 = T.guards.find((g) => g.id === id); if (!S2) return;
    swapped = id; G = S2; E.duel(HS, G, chap.move || 'canyue', ST);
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
    for (let j = bi; j < i; j++) { const b = beats[j]; if (b.swapTo && swapped !== b.swapTo) doSwap(b.swapTo); if (b.k === 'duel' || b.k === 'run') { bi = j; startBeat(); tE = stop; } }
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
      if (auto && full && bt > b.t.length / CPS + 1.5 + 0.085 * b.t.length) return next();
    }
    if (b.k === 'clash') {
      if (b.swapTo && swapped !== b.swapTo && bt >= 0.25 + 0.42) doSwap(b.swapTo);
      if (!silent) for (; fired < plan.sfx.length && plan.sfx[fired][0] <= bt; fired++) plan.sfx[fired][1](AU);
      if (bt >= plan.total) { setPhase(ch === 0 || !G ? 'stand' : 'stand'); return next(); }
    }
    if (b.k === 'duel' || b.k === 'run') {
      const t0 = tE; tE = Math.min(stop, tE + dt); if (!silent) E.fire(t0, tE);
      if (tE >= stop) { setPhase('after'); return next(); }
    }
    if (b.k === 'fin' && RECORD && bt > 6.5 && rec && rec.state === 'recording' && window.__rec.state === 'recording') recFinish();
    if (b.k === 'map') { tapHint.classList.toggle('on', !auto && bt > 1.6); if (auto && bt > (mapDone() === 5 ? 6.0 : 4.0)) return next(); }
    // the camera drifts to who is speaking
    const k = 1 - Math.exp(-dt * (b.k === 'card' ? 1.6 : 3)), CT = camTarget(b);
    cam.z += (CT.z - cam.z) * k; cam.fx += (CT.fx - cam.fx) * k; cam.fy += (CT.fy - cam.fy) * k;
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
    if (phase === 'stand') { if (T.fan) { fanStance(S); return true; } const x = heroX(); S.shadow(x + 1, 20); S.fig({ x, fist: REST, ang: SH }); return true; }
    if (phase === 'clash') { clashDraw(S, 'hero'); return true; }
    return false;
  }
  // 藍霞's stance (his counterpart of the sword drawn onto the shoulder): his back to the master, fanning slowly; at his first
  // word he snaps the fan shut, turns, and rests it against his shoulder
  function fanStance(S) {
    const x = heroX(), fa = beats.findIndex((b) => b.k === 'a');
    S.shadow(x + 1, 20);
    if (fa < 0 || bi < fa) { S.fig({ x, flip: true, fist: [27, 13], ang: -0.75 + Math.sin(S.a * 2.1) * 0.32, open: 1 }); return; }
    if (bi === fa && bt < 0.9) {
      if (bt < 0.4) { S.fig({ x, flip: true, fist: [27, 13], ang: -0.75, open: 1 - clamp(bt / 0.16) }); return; }
      const u = ease((bt - 0.4) / 0.35);
      S.fig({ x, flip: bt < 0.5, fist: [lerp(27, REST[0], u), lerp(13, REST[1], u)], ang: lerp(-0.75, SH, u) });
      if (bt < 0.55) { S.g.globalAlpha = 0.5; S.g.fillStyle = E.hero.pc('#ed053e'); for (let i = 0; i < 4; i++) S.g.fillRect(x - 16 + i * 2, GROUND - 27 + i * 5, 10 + i * 3, 1); S.g.globalAlpha = 1; }
      return;
    }
    S.fig({ x, fist: REST, ang: SH });
  }
  function drawVil(S) {
    if (sceneKey === 'map' || phase === 'none' || !G) return true;
    if (phase === 'stand') { S.shadow(SX + 1, 20); S.vfig({}); return true; }
    if (phase === 'clash') { clashDraw(S, 'vil'); return true; }
    return false;
  }
  function drawBack(g, a, w, t) { const sc = SCENES[sceneKey]; sc.back(g, a); }
  function drawFront(g, a) { if (sceneKey !== 'map') props(g, a); SCENES[sceneKey].front(g, a); }
  function props(g, a) {
    if (!G) return;
    if (G.id === 'lx_xi' && !(phase === 'after' && ST.breakAt !== undefined && E.W(tE) > ST.breakAt + 0.6)) { // the star dial (周天星盤) floating at his shoulder, its rings turning
      const cx = SX + 18, cy = GROUND - 50 + Math.round(Math.sin(a * 1.3) * 2), k = 0.75 + 0.25 * Math.sin(a * 3);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18 * k; disc(g, cx, cy, 11, '#5af0d0'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      disc(g, cx, cy, 8, '#1a3a44'); ring(g, cx, cy, 8, '#c8b060'); ring(g, cx, cy, 5, '#8a7a40');
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8 * k;
      ring(g, cx, cy, 10, '#5af0d0', 1, a * 0.8, a * 0.8 + 2.2); ring(g, cx, cy, 6.5, '#d0fff4', 1, -a * 1.4, -a * 1.4 + 3.4);
      for (let i = 0; i < 8; i++) { const an = i * PI / 4 + a * 0.5; px(g, cx + Math.cos(an) * 8, cy + Math.sin(an) * 8, '#fff6c8'); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      disc(g, cx, cy, 1.5, '#fff6c8'); pline(g, cx, cy, cx + Math.round(Math.cos(a * 2) * 5), cy + Math.round(Math.sin(a * 2) * 5), '#fff6c8');
    }
    if (swapped === 'lx_dong' && !(phase === 'clash' && beat().swapTo)) { g.fillStyle = '#c8ccd8'; g.fillRect(SX + 20, GROUND - 2, 4, 2); g.fillRect(SX + 26, GROUND - 2, 3, 2); g.fillStyle = '#ffffff'; g.fillRect(SX + 20, GROUND - 2, 2, 1); g.fillStyle = '#0a0a12'; g.fillRect(SX + 22, GROUND - 2, 1, 1); g.fillRect(SX + 27, GROUND - 2, 1, 1); }
  }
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
    S.fig({ x, y: o.dy || 0, fist: [lerp(REST[0], f[0], u), lerp(REST[1], f[1], u)], ang: lerp(SH, an, u), open: o.open });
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
  // ---- 藍霞篇's exchanges: give and take, his fan against each master's arts (js/storylanxia.js)
  const dustC = () => (sceneKey === 'northL' || sceneKey === 'centreL' ? '#f0f6ff' : sceneKey === 'southL' ? '#4a6a5a' : '#c8b8a8');
  function dust(S, x, age, n = 12, seed = 3, dir = -1) {
    if (age < 0 || age > 0.8) return; const g = S.g;
    for (let i = 0; i < n; i++) { const sp = 8 + rnd(seed + i) * 28, xx = x + dir * sp * age * (1 - age * 0.5) + (rnd(seed + i + 7) - 0.5) * 8, yy = GROUND - 1 - rnd(seed + i + 3) * 3 - age * (4 + rnd(seed + i + 5) * 9); g.globalAlpha = 0.7 * (1 - age / 0.8); px(g, xx, yy, dustC()); }
    g.globalAlpha = 1;
  }
  const slide = (k, t0, d, dist, r0, rd) => -dist * ease((k - t0) / d) * (1 - smooth((k - r0) / rd));
  const HQ = () => E.hero.qi;
  function hf(S, o = {}) { const x = Math.round(o.x ?? HX + (o.dx || 0)); S.shadow(x + 1, 20); S.fig({ x, y: Math.round(o.dy || 0), fist: o.fist || REST, ang: o.ang ?? SH, open: o.open ?? 0, flip: o.flip, rot: o.rot, alpha: o.alpha, tint: o.tint }); }
  function vf(S, o = {}) { const P = GP(), x = Math.round(o.x ?? SX + (o.dx || 0)); S.shadow(x + 1, 20); S.vfig({ x, y: Math.round(o.y || 0), fist: o.fist || P.fist, ang: o.ang ?? P.ang, rot: o.rot, alpha: o.alpha, tint: o.tint, clip: o.clip }); }
  function hghost(S, x, o, al) { S.fig({ x: Math.round(x), fist: o.fist || REST, ang: o.ang ?? SH, open: o.open ?? 0, flip: o.flip, alpha: al, tint: HQ().light }); }
  const FB = { fist: [28, 11], ang: -0.35, open: 1 }, FG = { fist: [27, 13], ang: -0.55 };
  const backK = (k, k0, d = 0.35) => fadeK(k, k0, k0 + d);   // 0..1: the return to rest after k0
  function hrest(S, k, k0, o, dx = 0) { const u = backK(k, k0); hf(S, { dx: dx * (1 - u), fist: [lerp(o.fist[0], REST[0], u), lerp(o.fist[1], REST[1], u)], ang: lerp(o.ang, SH, u), open: (o.open || 0) * (1 - clamp(u * 3)) }); }
  function heroCres(S, x, y, R, ang, fade = 1) { qiCres(S, x, y, R, ang, fade, HQ(), 6); }
  function glowOn(g) { g.globalCompositeOperation = 'lighter'; }
  function glowOff(g) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  const LK = {
    block: { dur: 1.5, sfx: [[0.15, (A) => A.whoosh(0.2, 500, 3000, 0.45)], [0.3, (A) => A.click()], [0.38, (A) => { A.clang(0.9); A.drum(0.6); }], [0.42, (A) => A.whoosh(0.35, 500, 150, 0.25)]],
      vx(k) { return k < 0.15 ? SX : k < 0.38 ? lerp(SX, HX + 40, easeIn((k - 0.15) / 0.23)) : k < 0.55 ? HX + 40 : lerp(HX + 40, SX, smooth((k - 0.55) / 0.5)); },
      vil(S, k) { const lunge = k > 0.12 && k < 0.95; if (k > 0.15 && k < 0.4) for (let j = 3; j >= 1; j--) { const kk = k - j * 0.035; if (kk > 0.15) ghost(S, this.vx(kk), 0, [28, 15], -0.12, 0.16 * (4 - j)); } vf(S, { x: this.vx(k), fist: lunge ? [28, 15] : undefined, ang: lunge ? -0.12 : undefined }); },
      hero(S, k) { const dx = slide(k, 0.38, 0.3, 14, 0.85, 0.45); if (k < 0.3) heroAt(S, k, 9, { dx }); else if (k < 1.1) hf(S, { ...FB, dx, open: ease((k - 0.3) / 0.06) }); else hrest(S, k, 1.1, FB, dx); },
      fx(S, k) { flash(S, HX + 36, GROUND - 26, k - 0.38, 12); sparks(S, HX + 36, GROUND - 26, k - 0.38, 26, 7); dust(S, HX, k - 0.38, 14, 11); } },
    evade: { dur: 1.6, sfx: [[0.2, (A) => A.whoosh(0.4, 300, 1800, 0.45)], [0.56, (A) => A.whoosh(0.15, 1400, 600, 0.4)], [0.8, (A) => { A.boom(0.6); A.knock(0.5); }]],
      pos(k) { const tx = HX + 22; if (k < 0.2) return [SX, 0]; if (k < 0.8) { const u = (k - 0.2) / 0.6; return [lerp(SX, tx, u), -Math.sin(u * PI * 0.92) * 58]; } if (k < 0.95) return [tx, 0]; if (k < 1.45) { const u = (k - 0.95) / 0.5; return [lerp(tx, SX, smooth(u)), -Math.sin(u * PI) * 20]; } return [SX, 0]; },
      vil(S, k) { const [x, y] = this.pos(k), air = k >= 0.2 && k < 1.45; vf(S, { x, y, fist: air ? [24, 8] : undefined, ang: !air ? undefined : k < 0.72 ? -2.4 : k < 0.8 ? lerp(-2.4, 0.6, (k - 0.72) / 0.08) : 0.6, clip: false }); },
      hero(S, k) { const dx = k < 0.55 ? 0 : k < 0.75 ? -28 * ease((k - 0.55) / 0.2) : k < 1.15 ? -28 : -28 * (1 - smooth((k - 1.15) / 0.3));
        if (k > 0.56 && k < 0.8) for (let j = 1; j <= 3; j++) hghost(S, HX - 28 * ease((k - j * 0.04 - 0.55) / 0.2), { ...FG, ang: -0.9 }, 0.15 * (4 - j));
        if (k < 0.55) heroAt(S, k, 9); else hf(S, { dx, fist: [27, 12], ang: -0.9 }); },
      fx(S, k) { const h = k - 0.8; dust(S, HX + 22, h, 18, 21, -1); dust(S, HX + 22, h, 18, 41, 1); if (h > 0 && h < 0.4) { const g = S.g; glowOn(g); g.globalAlpha = 1 - h / 0.4; ring(g, HX + 22, GROUND, 6 + h * 70, G.qi.light, 0.16); glowOff(g); for (let i = 0; i < 6; i++) pline(g, HX + 22, GROUND, HX + 22 + (i - 2.5) * 6, GROUND + 3 + (i % 2) * 2, '#1a1a22'); } } },
    counter: { dur: 1.6, sfx: [[0.1, (A) => A.whoosh(0.2, 600, 3200, 0.5)], [0.36, (A) => { A.clang(1); A.drum(0.6); }], [0.4, (A) => A.whoosh(0.3, 500, 160, 0.25)]],
      hx(k) { return k < 0.1 ? HX : k < 0.32 ? lerp(HX, SX - 38, easeIn((k - 0.1) / 0.22)) : k < 0.62 ? SX - 38 : lerp(SX - 38, HX, smooth((k - 0.62) / 0.5)); },
      hero(S, k) { const x = this.hx(k);
        if (k > 0.12 && k < 0.34) for (let j = 1; j <= 3; j++) hghost(S, this.hx(k - j * 0.03), FB, 0.15 * (4 - j));
        if (k < 0.1) heroAt(S, k, 9); else if (k < 0.32) hf(S, { x, ...FB }); else if (k < 0.62) { S.shadow(x + 4, 28); S.atk(k < 0.4 ? 2 : 3, { x }); } else if (k < 1.12) hf(S, { x, ...FB, open: 1 - clamp((k - 0.9) / 0.2) }); else hrest(S, k, 1.12, { ...FB, open: 0 }); },
      vil(S, k) { const dx = k < 0.36 ? 0 : 12 * ease((k - 0.36) / 0.25) * (1 - smooth((k - 0.8) / 0.5)), grd = k > 0.22 && k < 1.0; vf(S, { dx, fist: grd ? [26, 13] : undefined, ang: grd ? -1.0 : undefined }); },
      fx(S, k) { flash(S, SX - 12, GROUND - 28, k - 0.36, 12); sparks(S, SX - 12, GROUND - 28, k - 0.36, 26, 13, HQ(), 100); dust(S, SX, k - 0.36, 12, 5, 1); if (k > 0.3 && k < 0.42) heroCres(S, SX - 36, GROUND - 22, 22, -0.1, 0.7); } },
    hurt: { dur: 1.7, sfx: [[0.28, (A) => A.whoosh(0.2, 400, 2800, 0.5)], [0.45, (A) => A.qiFly()], [0.7, (A) => { A.clang(0.6); A.thud(); }], [0.74, (A) => A.whoosh(0.4, 500, 140, 0.3)]],
      vil(S, k) { const P = GP(); let ang = P.ang; if (k < 0.3) ang = lerp(P.ang, -2.5, smooth(k / 0.3)); else if (k < 0.45) ang = lerp(-2.5, 0.5, easeIn((k - 0.3) / 0.15)); else ang = lerp(0.5, P.ang, fadeK(k, 0.9, 1.35)); vf(S, { fist: k > 0.1 && k < 1.35 ? [26, 13] : undefined, ang }); },
      hero(S, k) { const dx = slide(k, 0.7, 0.3, 24, 1.15, 0.45), hit = k > 0.7 && k < 1.2;
        if (k < 0.6) heroAt(S, k, 9); else if (k < 0.7) hf(S, { ...FB, open: ease((k - 0.6) / 0.05) }); else if (hit) hf(S, { dx, dy: k > 0.85 && k < 1.1 ? 2 : 0, rot: k < 0.95 ? -0.4 : 0, fist: [24, 16], ang: 0.7 }); else hrest(S, k, 1.2, { fist: [24, 16], ang: 0.7 }, dx); },
      fx(S, k) { if (k >= 0.42 && k < 0.72) { const u = (k - 0.42) / 0.3, x = lerp(SX - 28, HX + 30, u); for (let j = 3; j >= 1; j--) qiCres(S, x + j * 8, GROUND - 24, 10 + 6 * u, PI, 0.2 * (4 - j)); qiCres(S, x, GROUND - 24, 10 + 6 * u, PI); }
        flash(S, HX + 22, GROUND - 26, k - 0.7, 12); sparks(S, HX + 22, GROUND - 26, k - 0.7, 30, 17); dust(S, HX, k - 0.72, 16, 23); } },
    standoff: { dur: 1.9, sfx: [[0.1, (A) => A.whoosh(1.4, 200, 600, 0.12)], [1.5, (A) => A.click()]],
      hero(S, k) { const dx = 4 * smooth(clamp((k - 0.4) / 0.5)) * (1 - smooth(clamp((k - 1.4) / 0.4))); if (k < 1.5) hf(S, { dx, ...FG }); else hrest(S, k, 1.5, FG, dx); },
      vil(S, k) { vf(S, { dx: -4 * smooth(clamp((k - 0.4) / 0.5)) * (1 - smooth(clamp((k - 1.4) / 0.4))) }); },
      fx(S, k) { const g = S.g, c = sceneKey === 'centreL' ? '#ffc0d4' : sceneKey === 'northL' ? '#ffffff' : '#d8e4ff';
        for (let i = 0; i < 14; i++) { const u = ((rnd(i) + k * (0.6 + rnd(i + 3) * 0.5)) % 1), x = lerp(-20, 340, u), y = 60 + rnd(i + 5) * 85 + Math.sin(k * 4 + i) * 4; g.globalAlpha = 0.35 * Math.sin(u * PI); g.fillStyle = '#e8eef8'; g.fillRect(Math.round(x), Math.round(y), 14 + Math.round(rnd(i + 8) * 12), 1); g.globalAlpha = 0.9; px(g, x + 30, y + 5, c); }
        g.globalAlpha = 1; } },
    meet: { dur: 1.6, sfx: [[0.12, (A) => A.whoosh(0.25, 500, 3200, 0.5)], [0.38, (A) => { A.clang(1); A.boom(0.6); }], [0.42, (A) => A.whoosh(0.5, 600, 140, 0.3)]],
      hx(k) { return k < 0.12 ? HX : k < 0.38 ? lerp(HX, 136, easeIn((k - 0.12) / 0.26)) : k < 0.45 ? 136 : lerp(136, HX, ease((k - 0.45) / 0.75)); },
      vx(k) { return k < 0.12 ? SX : k < 0.38 ? lerp(SX, 182, easeIn((k - 0.12) / 0.26)) : k < 0.45 ? 182 : lerp(182, SX, ease((k - 0.45) / 0.75)); },
      hero(S, k) { const x = this.hx(k); if (k < 0.12) heroAt(S, k, 9); else if (k < 0.34) hf(S, { x, ...FB }); else if (k < 0.5) { S.shadow(x + 4, 28); S.atk(k < 0.4 ? 2 : 3, { x }); } else if (k < 1.25) hf(S, { x, ...FB, open: 1 - clamp((k - 1.0) / 0.2) }); else hrest(S, k, 1.25, { ...FB, open: 0 }); },
      vil(S, k) { const x = this.vx(k), l = k > 0.1 && k < 1.2; if (k > 0.14 && k < 0.38) ghost(S, this.vx(k - 0.05), 0, [28, 15], -0.12, 0.3); vf(S, { x, fist: l ? [28, 15] : undefined, ang: l ? -0.12 : undefined }); },
      fx(S, k) { const h = k - 0.38, g = S.g; flash(S, 160, GROUND - 26, h, 18); sparks(S, 160, GROUND - 26, h, 24, 33, G.qi, 130); sparks(S, 160, GROUND - 26, h, 24, 63, HQ(), 130);
        if (h > 0 && h < 0.45) { glowOn(g); g.globalAlpha = 1 - h / 0.45; ring(g, 160, GROUND - 26, 4 + h * 120, '#ffffff', 0.7); glowOff(g); }
        dust(S, this.hx(k), k - 0.45, 10, 3, -1); dust(S, this.vx(k), k - 0.45, 10, 9, 1); } },
    palm: { dur: 1.6, sfx: [[0.3, (A) => A.rumble(0.6, 0.3)], [0.36, (A) => A.whoosh(0.35, 200, 1400, 0.5)], [0.72, (A) => { A.boom(0.7); A.clang(0.5); }]],
      vil(S, k) { const th = k > 0.28 && k < 0.95; vf(S, { dx: th ? -4 : 0, fist: th ? [30, 15] : undefined, ang: th ? 1.1 : undefined }); },
      hero(S, k) { const dx = slide(k, 0.72, 0.3, 16, 1.1, 0.4); if (k < 0.6) heroAt(S, k, 9); else if (k < 1.15) hf(S, { ...FB, dx, open: ease((k - 0.6) / 0.06) }); else hrest(S, k, 1.15, FB, dx); },
      fx(S, k) { const g = S.g, Q = G.qi;
        if (k >= 0.34 && k < 0.74) { const u = (k - 0.34) / 0.4, x = lerp(SX - 20, HX + 34, u), y = GROUND - 30, sc = lerp(0.6, 1.5, u);
          for (let j = 2; j >= 0; j--) palmPrint(g, x + j * 9, y, sc, Q, j ? 0.2 : 1); }
        flash(S, HX + 34, GROUND - 28, k - 0.72, 16); sparks(S, HX + 34, GROUND - 28, k - 0.72, 36, 47, Q, 130, 0.55); dust(S, HX, k - 0.72, 14, 29); } },
    tri: { dur: 1.9, hits: [0.45, 0.7, 0.95], sfx: [[0.15, (A) => A.whoosh(0.2, 600, 3200, 0.5)], ...[0.45, 0.7, 0.95].map((t, i) => [t, (A) => { A.clang(0.7 + i * 0.15); if (i === 2) A.drum(0.7); }])],
      vx(k) { return k < 0.15 ? SX : k < 0.38 ? lerp(SX, HX + 42, easeIn((k - 0.15) / 0.23)) : k < 1.1 ? HX + 42 : lerp(HX + 42, SX, smooth((k - 1.1) / 0.5)); },
      vil(S, k) { const x = this.vx(k), A = [-2.3, 0.8, -0.1], i = k < 0.38 ? -1 : k < 0.6 ? 0 : k < 0.85 ? 1 : k < 1.1 ? 2 : -1; let ang, fist;
        if (i >= 0) { const t = this.hits[i], u = clamp((k - (t - 0.08)) / 0.08); ang = lerp(i === 1 ? -0.2 : i === 2 ? 1.2 : 0.6, A[i], u); fist = [28, i === 1 ? 17 : 13]; }
        vf(S, { x, ang, fist }); },
      hero(S, k) { const n = this.hits.filter((t) => k >= t).length, dx = -6 * n * (1 - smooth((k - 1.2) / 0.5)), A = [-1.1, 0.35, -0.25];
        if (k < 0.36) heroAt(S, k, 9); else if (k < 1.2) hf(S, { fist: [28, 11 + (n === 2 ? 4 : 0)], ang: A[Math.min(2, n)], open: 1, dx }); else hrest(S, k, 1.2, { fist: [28, 11], ang: -0.25, open: 1 }, dx); },
      fx(S, k) { for (const [i, t] of this.hits.entries()) { const h = k - t, y = GROUND - [34, 16, 26][i]; flash(S, HX + 30 - 6 * i, y, h, 10); sparks(S, HX + 30 - 6 * i, y, h, 20, 80 + i * 13, G.qi, 100); if (h > -0.04 && h < 0.12) qiCres(S, HX + 40 - 6 * i, y, 16, PI + [0.6, -0.5, 0][i], 1 - clamp(h / 0.12)); } } },
    points: { dur: 1.6, sfx: Array.from({ length: 7 }, (_, i) => [0.3 + i * 0.08, (A) => A.needle()]).concat([[0.86, (A) => A.thud()]]),
      vil(S, k) { const on = k > 0.2 && k < 1.0; vf(S, { fist: on ? [29, 12] : undefined, ang: on ? -0.1 : undefined }); },
      hero(S, k) { const dx = slide(k, 0.86, 0.2, 8, 1.1, 0.4); if (k < 0.26) heroAt(S, k, 9); else if (k < 1.15) hf(S, { fist: [28, 11], ang: -0.4 + Math.sin(k * 60) * 0.5, open: 1, dx, rot: k > 0.86 && k < 0.98 ? -0.4 : 0 }); else hrest(S, k, 1.15, FB, dx); },
      fx(S, k) { const g = S.g, Q = G.qi, sx = SX - 16, sy = GROUND - 30;
        for (let i = 0; i < 7; i++) { const t0 = 0.3 + i * 0.08, u = (k - t0) / 0.06, last = i === 6, tx = last ? HX + 6 : HX + 32, ty = last ? GROUND - 30 : GROUND - 18 - rnd(i + 3) * 18; if (u < 0) continue;
          if (u <= 1) { const x = lerp(sx, tx, u), y = lerp(sy, ty, u); glowOn(g); g.globalAlpha = 0.6; pline(g, sx, sy, x, y, Q.light); glowOff(g); disc(g, x, y, 1, '#ffffff'); }
          else { flash(S, tx, ty, (u - 1) * 0.06, 5); sparks(S, tx, ty, (u - 1) * 0.06, 8, 140 + i * 7, Q, 60, 0.3); } }
        if (k > 0.2 && k < 1.0) { glowOn(g); g.globalAlpha = 0.6 + 0.3 * Math.sin(k * 30); disc(g, sx, sy, 2, Q.light); glowOff(g); } } },
    arrows: { dur: 1.7, sfx: [[0.1, (A) => A.whoosh(0.6, 200, 800, 0.2)], ...Array.from({ length: 5 }, (_, i) => [0.42 + i * 0.07, (A) => A.whoosh(0.1, 1200, 4800, 0.4)]), [0.85, (A) => { A.clang(0.7); A.drum(0.5); }]],
      vil(S, k) { const up = k > 0.1 && k < 1.0; vf(S, { fist: up ? [27, 9] : undefined, ang: up ? -1.4 : undefined }); },
      hero(S, k) { const dx = slide(k, 0.85, 0.25, 10, 1.15, 0.4); if (k < 0.5) heroAt(S, k, 9); else if (k < 1.2) hf(S, { fist: [27, 9], ang: -1.3, open: 1, dx }); else hrest(S, k, 1.2, { fist: [27, 9], ang: -1.3, open: 1 }, dx); },
      fx(S, k) { const g = S.g, Q = G.qi, part = smooth(clamp((k - 0.1) / 0.3)) * 26, fade = 1 - clamp((k - 1.2) / 0.4);
        g.globalAlpha = 0.55 * fade; for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, x = 150 + side * (8 + (i % 4) * 14 + part); disc(g, x, 36 + (i % 2) * 4, 9, '#d8e4f0', 0.45); } g.globalAlpha = 1;
        for (let i = 0; i < 5; i++) { const t0 = 0.42 + i * 0.07, u = (k - t0) / 0.2; if (u < 0) continue; const sx = 150 + (i - 2) * 6, sy = 30, tx = HX + 26 + (i - 2) * 4, ty = GROUND - 30 + (i % 2) * 6, ang = Math.atan2(ty - sy, tx - sx);
          if (u <= 1) { const x = lerp(sx, tx, u), y = lerp(sy, ty, u); glowOn(g); g.globalAlpha = 0.8; slab(g, x, y, ang, 16, 4, Q.light); glowOff(g); slab(g, x, y, ang, 10, 2, '#ffffff'); }
          else { flash(S, tx, ty, (u - 1) * 0.2, 7); sparks(S, tx, ty, (u - 1) * 0.2, 10, 160 + i * 5, Q, 70, 0.35); } } } },
    weapons: { dur: 2.0, sfx: [[0.15, (A) => A.shimmer(6, 880)], [0.5, (A) => A.rise(0.4, 400, 1600, 0.05)], [0.86, (A) => A.whoosh(0.15, 1400, 600, 0.45)], [0.98, (A) => { A.boom(0.8); A.clang(0.6); }]],
      vil(S, k) { const up = k > 0.08 && k < 1.2; vf(S, { fist: up ? [24, 6] : undefined, ang: up ? -1.57 : undefined }); },
      hero(S, k) { const dx = k < 0.85 ? 0 : k < 1.0 ? -26 * ease((k - 0.85) / 0.15) : -26 * (1 - smooth((k - 1.3) / 0.45));
        if (k > 0.86 && k < 1.05) for (let j = 1; j <= 3; j++) hghost(S, HX - 26 * ease((k - j * 0.03 - 0.85) / 0.15), FB, 0.15 * (4 - j));
        if (k < 0.85) heroAt(S, k, 9, { fist: [27, 10], ang: -1.0 }); else if (k < 1.3) hf(S, { ...FB, dx, flip: k < 0.95 }); else hrest(S, k, 1.3, FB, dx); },
      fx(S, k) { const g = S.g, Q = G.qi;
        for (let i = 0; i < 6; i++) { const x = HX - 20 + i * 14, t0 = 0.12 + i * 0.07, a0 = clamp((k - t0) / 0.25), drop = easeIn(clamp((k - 0.88 - i * 0.015) / 0.12)), y = lerp(22 + (i % 2) * 10, GROUND - 2, drop), fade = 1 - clamp((k - 1.3) / 0.5); if (a0 <= 0 || fade <= 0) continue;
          ghostWeapon(g, x, y, i, Q, a0 * fade);
          if (drop >= 1) { const h = k - 1.0 - i * 0.015; dust(S, x, h, 8, 200 + i * 9, i % 2 ? 1 : -1); } }
        const h = k - 1.0; if (h > 0 && h < 0.4) { glowOn(g); g.globalAlpha = 1 - h / 0.4; ring(g, HX + 15, GROUND, 10 + h * 90, Q.light, 0.16); glowOff(g); } } },
    threads: { dur: 2.0, sfx: [[0.18, (A) => A.whoosh(0.3, 2000, 5200, 0.25)], [0.55, (A) => A.crackle(0.6, 0.2)], [1.25, (A) => { A.whirl(0.3, 0.35); A.shatter(); }]],
      vil(S, k) { const on = k > 0.12 && k < 1.3; vf(S, { fist: on ? [29, 13] : undefined, ang: on ? 0.3 : undefined }); },
      hero(S, k) { if (k < 0.55) heroAt(S, k, 9); else if (k < 1.22) hf(S, { dx: Math.round(Math.sin(k * 70) * 0.6), fist: [25, 15], ang: 0.6 }); else if (k < 1.5) hf(S, { fist: [27, 12], ang: -0.4 + k * 30, open: 1, flip: Math.floor(k / 0.05) % 2 === 1 }); else hrest(S, k, 1.5, FB); },
      fx(S, k) { const g = S.g, Q = G.qi, sx = SX - 18, sy = GROUND - 27;
        for (let i = 0; i < 9; i++) { const tx = HX + 4 + (i % 3 - 1) * 9, ty = GROUND - 6 - i * 4.4, ext = clamp((k - 0.18 - i * 0.02) / 0.35), tight = smooth(clamp((k - 0.55) / 0.5)), cx = lerp(160, (sx + tx) / 2, tight), cy = lerp(GROUND - 70 + i * 6, (sy + ty) / 2, tight);
          if (k < 1.25) { glowOn(g); g.globalAlpha = 0.75; let px0 = sx, py0 = sy; for (let j = 1; j <= 16 * ext; j++) { const u = j / 16, q = 1 - u, x = q * q * sx + 2 * q * u * cx + u * u * tx, y = q * q * sy + 2 * q * u * cy + u * u * ty; pline(g, px0, py0, x, y, i % 2 ? Q.light : '#e8ffe8'); px0 = x; py0 = y; } glowOff(g); }
          else { const age = k - 1.25; if (age < 0.7) { g.globalAlpha = 1 - age / 0.7; for (let j = 0; j < 4; j++) { const u = (j + 0.5) / 4, x = lerp(sx, tx, u) + (rnd(i * 7 + j) - 0.5) * 30 * age, y = lerp(sy, ty, u) + 50 * age * age + (rnd(i * 5 + j) - 0.5) * 10; pline(g, x, y, x + 3, y + 1, Q.light); } g.globalAlpha = 1; } } }
        const h = k - 1.25; if (h > 0 && h < 0.35) { glowOn(g); g.globalAlpha = 1 - h / 0.35; ring(g, HX + 4, GROUND - 22, 8 + h * 80, HQ().light, 0.9); glowOff(g); } } },
    icecone: { dur: 1.7, sfx: Array.from({ length: 8 }, (_, i) => [0.2 + i * 0.06, (A) => A.iceCrack(0.4)]).concat([[0.66, (A) => { A.clang(0.8); A.drum(0.6); }], [1.15, (A) => A.shatter()]]),
      vil(S, k) { const on = k > 0.1 && k < 0.9; vf(S, { fist: on ? [25, 20] : undefined, ang: on ? 1.2 : undefined }); },
      hero(S, k) { const dx = slide(k, 0.66, 0.25, 14, 1.15, 0.4); if (k < 0.55) heroAt(S, k, 9); else if (k < 1.2) hf(S, { fist: [28, 15], ang: 0.35, open: 1, dx }); else hrest(S, k, 1.2, { fist: [28, 15], ang: 0.35, open: 1 }, dx); },
      fx(S, k) { const g = S.g;
        for (let i = 0; i < 8; i++) { const t0 = 0.2 + i * 0.06, x = SX - 30 - i * 13, h = 16 * ease(clamp((k - t0) / 0.06)) * (1 - clamp((k - 1.15) / 0.15)); if (h <= 0.5) continue;
          for (let y = 0; y < h; y++) { const w = Math.max(0, Math.round((h - y) / h * 3)); g.fillStyle = '#8ad8f0'; g.fillRect(x - w, GROUND - y, w, 1); g.fillStyle = '#ffffff'; g.fillRect(x, GROUND - y, w + 1, 1); } }
        flash(S, HX + 32, GROUND - 16, k - 0.66, 10); sparks(S, HX + 32, GROUND - 16, k - 0.66, 20, 27, G.qi); dust(S, HX, k - 0.66, 16, 31); sparks(S, 150, GROUND - 6, k - 1.15, 40, 77, G.qi, 70, 0.5); } },
    snake: { dur: 1.9, sfx: [[0.2, (A) => A.whoosh(0.5, 300, 1200, 0.35)], [0.72, (A) => A.rise(0.3, 600, 2400, 0.06)], [1.02, (A) => A.whoosh(0.15, 2400, 600, 0.5)], [1.15, (A) => { A.clang(0.8); A.drum(0.6); }]],
      sp(k) { if (k < 0.7) { const u = clamp((k - 0.2) / 0.5); return [lerp(SX - 22, HX + 44, u), GROUND - 10 - Math.sin(u * PI * 3) * 8]; } if (k < 1.0) { const u = (k - 0.7) / 0.3; return [lerp(HX + 44, HX + 20, u), lerp(GROUND - 10, GROUND - 72, Math.sin(u * PI / 2))]; } const u = clamp((k - 1.0) / 0.15); return [lerp(HX + 20, HX + 30, u), lerp(GROUND - 72, GROUND - 26, easeIn(u))]; },
      vil(S, k) { const on = k > 0.1 && k < 1.1; vf(S, { fist: on ? [29, 14] : undefined, ang: on ? 0.1 : undefined }); },
      hero(S, k) { const dx = slide(k, 1.15, 0.25, 12, 1.4, 0.4); if (k < 1.0) heroAt(S, k, 9); else if (k < 1.45) hf(S, { fist: [27, 9], ang: -1.2, open: 1, dx }); else hrest(S, k, 1.45, { fist: [27, 9], ang: -1.2, open: 1 }, dx); },
      fx(S, k) { const g = S.g, Q = G.qi; if (k < 0.2 || k > 1.15) { flash(S, HX + 30, GROUND - 30, k - 1.15, 14); sparks(S, HX + 30, GROUND - 30, k - 1.15, 30, 57, Q, 120); return; }
        glowOn(g); for (let j = 24; j >= 0; j--) { const kk = k - j * 0.012; if (kk < 0.2) continue; const [x, y] = this.sp(kk); g.globalAlpha = 0.8 * (1 - j / 25); disc(g, x, y, j < 3 ? 2 : 1, j % 3 ? Q.mid : Q.light); }
        const [x, y] = this.sp(k); glowOff(g); disc(g, x, y, 2, '#ffffff');
        if (k > 0.7) { const u = clamp((k - 0.7) / 0.2), fl = Math.sin(k * 30) * 0.3; glowOn(g); crescent(g, x - 2, y, 12 * u, 3, -PI / 2 - 0.9 + fl, Q.light, 0.8); crescent(g, x + 2, y, 12 * u, 3, -PI / 2 + 0.9 - fl, Q.light, 0.8); for (let t = 1; t <= 4; t++) px(g, x - t * 2, y + t * 3, Q.mid); glowOff(g); } } },
    split: { dur: 1.9, sfx: [[0.1, (A) => A.rise(0.4, 200, 1200, 0.06)], [0.5, (A) => A.thunder()], [0.62, (A) => A.rumble(0.4, 0.4)], [0.92, (A) => A.boom(0.7)], [1.25, (A) => A.knock(0.5)]],
      vil(S, k) { const P = GP(); const ang = k < 0.5 ? lerp(P.ang, -1.57, smooth(k / 0.4)) : k < 0.56 ? lerp(-1.57, 0.5, (k - 0.5) / 0.06) : lerp(0.5, P.ang, fadeK(k, 1.1, 1.5)); vf(S, { fist: k > 0.05 && k < 1.5 ? [25, k < 0.5 ? 6 : 16] : undefined, ang }); },
      hero(S, k) { const air = k > 0.84 && k < 1.24, dy = air ? -Math.sin((k - 0.84) / 0.4 * PI) * 26 : 0; if (k < 0.84) heroAt(S, k, 9); else if (k < 1.3) hf(S, { dy, fist: [27, 9], ang: -1.0, open: air ? 1 : 0 }); else hrest(S, k, 1.3, { fist: [27, 9], ang: -1.0 }); },
      fx(S, k) { const g = S.g, Q = G.qi, X = HX + 52;
        if (k > 0.48 && k < 1.2) { const u = clamp((k - 0.48) / 0.08), f = 1 - clamp((k - 0.9) / 0.3), y1 = lerp(-10, GROUND, u); glowOn(g); g.globalAlpha = 0.35 * f; g.fillStyle = Q.outer; g.fillRect(X - 4, -10, 9, y1 + 10); g.globalAlpha = 0.7 * f; g.fillStyle = Q.light; g.fillRect(X - 1, -10, 3, y1 + 10); glowOff(g); g.globalAlpha = f; g.fillStyle = '#ffffff'; g.fillRect(X, -10, 1, y1 + 10); g.globalAlpha = 1; }
        if (k > 0.6 && k < 1.3) { const u = clamp((k - 0.6) / 0.3), x = lerp(X, HX + 4, u), f = 1 - clamp((k - 1.0) / 0.3); for (let xx = Math.round(x); xx <= X; xx++) { const jy = Math.round(Math.sin(xx * 1.7) * 1.2); g.globalAlpha = f; g.fillStyle = '#ffffff'; g.fillRect(xx, GROUND + jy, 1, 1); glowOn(g); g.globalAlpha = f; g.fillStyle = Q.light; g.fillRect(xx, GROUND + jy - 1, 1, 1); glowOff(g); } g.globalAlpha = 1; }
        const h = k - 0.92; if (h > 0 && h < 0.35) { glowOn(g); for (let i = 0; i < 7; i++) { g.globalAlpha = 1 - h / 0.35; const x = HX - 9 + i * 3, hh = Math.round((10 + rnd(i) * 16) * Math.sin(clamp(h / 0.35) * PI)); g.fillStyle = i % 2 ? Q.light : '#ffffff'; g.fillRect(x, GROUND - hh, 1, hh); } glowOff(g); }
        dust(S, HX, k - 1.24, 12, 61); } },
    orbs: { dur: 1.9, sfx: [[0.1, (A) => A.shimmer(5, 1046)], [0.4, (A) => A.whirl(0.5, 0.2)], [0.92, (A) => A.whoosh(0.2, 600, 3600, 0.5)], [1.12, (A) => { A.boom(0.7); A.clang(0.6); }]],
      op(k, s) { if (k < 0.9) { const an = (k - 0.1) * 9 + s * PI; return [SX - 12 + Math.cos(an) * 12, GROUND - 82 + Math.sin(an) * 6]; } const u = easeIn(clamp((k - 0.9) / 0.22)), [x0, y0] = this.op(0.8999, s); return [lerp(x0, HX + 34, u), lerp(y0, GROUND - 30 + s * 4, u)]; },
      vil(S, k) { const up = k > 0.06 && k < 1.2; vf(S, { fist: up ? [24, 6] : undefined, ang: up ? -1.57 : undefined }); },
      hero(S, k) { const dx = slide(k, 1.12, 0.3, 16, 1.45, 0.4); if (k < 0.98) heroAt(S, k, 9); else if (k < 1.5) hf(S, { ...FB, dx, open: ease((k - 0.98) / 0.06) }); else hrest(S, k, 1.5, FB, dx); },
      fx(S, k) { const g = S.g; if (k < 0.1) return; const a0 = clamp((k - 0.1) / 0.2);
        if (k < 1.12) for (let s2 = 0; s2 < 2; s2++) { const [x, y] = this.op(k, s2); glowOn(g); g.globalAlpha = 0.35 * a0; disc(g, x, y, 8, s2 ? '#a8c0ff' : '#ffb040'); glowOff(g); g.globalAlpha = a0; disc(g, x, y, 4, s2 ? '#e8eeff' : '#fff0a0'); if (s2) disc(g, x + 2, y - 1, 3, '#a8b4d8'); else for (let r = 0; r < 8; r++) { const an = r * PI / 4 + k * 3; px(g, x + Math.cos(an) * 6, y + Math.sin(an) * 6, '#ffd060'); } g.globalAlpha = 1; }
        flash(S, HX + 34, GROUND - 28, k - 1.12, 16); sparks(S, HX + 34, GROUND - 28, k - 1.12, 24, 97, { spark: '#ffd060', light: '#ffe0a0' }, 120); sparks(S, HX + 34, GROUND - 28, k - 1.12, 24, 127, { spark: '#c8d4ff', light: '#e8eeff' }, 120); dust(S, HX, k - 1.12, 14, 13); } },
    backwave: { dur: 1.8, sfx: [[0.15, (A) => A.rumble(0.6, 0.3)], [0.4, (A) => A.whoosh(0.4, 200, 1600, 0.45)], [0.55, (A) => A.whoosh(0.12, 800, 2400, 0.4)], [0.72, (A) => { A.whirl(0.4, 0.4); A.clang(0.7); }]],
      vil(S, k) { const on = k > 0.08 && k < 1.2; vf(S, { fist: on ? [28, 15] : undefined, ang: on ? PI - 0.4 : undefined }); },
      hero(S, k) { if (k < 0.55) heroAt(S, k, 9); else if (k < 0.95) hf(S, { fist: [27, 12], ang: -0.3, open: 1, flip: k < 0.8 || Math.floor(k / 0.04) % 2 === 1 }); else if (k < 1.3) hf(S, { ...FB }); else hrest(S, k, 1.3, FB); },
      fx(S, k) { const g = S.g, Q = G.qi;
        if (k > 0.2 && k < 1.3) { const u = clamp((k - 0.2) / 0.5), x = lerp(-24, HX - 14, u), f = k < 0.72 ? 1 : 1 - clamp((k - 0.72) / 0.5);
          if (k < 0.72) { for (let j = 3; j >= 0; j--) qiCres(S, x - j * 9, GROUND - 26, 22 - j * 2, 0, (j ? 0.25 : 1) * f, Q, 8); for (let i = 0; i < 10; i++) px(g, x - 4 - rnd(i) * 30, GROUND - 4 - rnd(i + 2) * 44, '#ffffff'); }
          else { const d = (k - 0.72) * 140; qiCres(S, HX + 6 + d, GROUND - 46, 12, 0, f, Q, 5); qiCres(S, HX + 6 + d, GROUND - 6, 12, 0, f, Q, 5); } }
        flash(S, HX - 8, GROUND - 26, k - 0.72, 14); sparks(S, HX - 8, GROUND - 26, k - 0.72, 30, 141, Q, 110); } },
    plum: { dur: 1.9, sfx: [[0.1, (A) => A.shimmer(6, 1318)], [0.5, (A) => A.whirl(0.6, 0.25)], [1.15, (A) => { A.shimmer(4, 2093); A.whoosh(0.3, 400, 2400, 0.4); }]],
      vil(S, k) { const on = k > 0.06 && k < 1.2; vf(S, { fist: on ? [28, 10] : undefined, ang: on ? -0.8 : undefined }); },
      hero(S, k) { const dx = slide(k, 1.15, 0.2, 6, 1.4, 0.4); if (k < 1.08) heroAt(S, k, 9); else if (k < 1.45) hf(S, { fist: [27, 8], ang: -1.2, open: 1, dx }); else hrest(S, k, 1.45, { fist: [27, 8], ang: -1.2, open: 1 }, dx); },
      fx(S, k) { const g = S.g;
        for (let i = 0; i < 70; i++) { const e = 0.1 + rnd(i) * 0.35; if (k < e) continue; const r0 = 10 + rnd(i + 1) * 26, an = rnd(i + 2) * TAU + (k - e) * (5 + rnd(i + 3) * 3); let x, y;
          if (k < 0.5) { const u = smooth(clamp((k - e) / 0.3)); x = lerp(SX - 14, HX + 6 + Math.cos(an) * r0, u); y = lerp(GROUND - 34, GROUND - 26 + Math.sin(an) * r0 * 0.5, u); }
          else if (k < 1.15) { const r = r0 * lerp(1, 0.45, clamp((k - 0.5) / 0.6)); x = HX + 6 + Math.cos(an) * r; y = GROUND - 26 + Math.sin(an) * r * 0.5; }
          else { const age = k - 1.15, r = r0 * 0.45 + age * 120; x = HX + 6 + Math.cos(an) * r; y = Math.min(GROUND - 1, GROUND - 26 + Math.sin(an) * r * 0.5 + age * age * 60); if (age > 0.7) continue; g.globalAlpha = 1 - age / 0.7; }
          g.fillStyle = i % 4 === 0 ? '#ffffff' : i % 2 ? '#ff9ab8' : '#ffd0de'; g.fillRect(Math.round(x), Math.round(y), i % 3 ? 2 : 1, 1); g.globalAlpha = 1; }
        const h = k - 1.15; if (h > 0 && h < 0.35) { glowOn(g); g.globalAlpha = 1 - h / 0.35; ring(g, HX + 6, GROUND - 26, 8 + h * 90, HQ().light, 0.6); glowOff(g); } } },
    darts: { dur: 1.6, sfx: [[0.12, (A) => A.click()], ...Array.from({ length: 7 }, (_, i) => [0.22 + i * 0.05, (A) => A.whoosh(0.06, 2000, 6000, 0.3)]), [0.48, (A) => A.tick(0.4)], [0.62, (A) => { A.clang(0.6); A.thud(); }]],
      hero(S, k) { if (k < 0.12) heroAt(S, k, 9); else if (k < 0.22) { S.shadow(HX + 4, 28); S.atk(2); } else if (k < 1.0) hf(S, { fist: [29, 12], ang: -0.15, open: 1 }); else hrest(S, k, 1.0, { fist: [29, 12], ang: -0.15, open: 1 }); },
      vil(S, k) { const dx = k < 0.62 ? 0 : 10 * ease((k - 0.62) / 0.2) * (1 - smooth((k - 0.95) / 0.45)), grd = k > 0.2 && k < 0.66; vf(S, { dx, fist: grd ? [26, 13] : undefined, ang: grd ? -1.0 + Math.sin(k * 50) * 0.5 : undefined, rot: k > 0.62 && k < 0.8 ? 0.4 : 0 }); },
      fx(S, k) { const g = S.g, Q = HQ();
        for (let i = 0; i < 7; i++) { const t0 = 0.22 + i * 0.05, u = (k - t0) / 0.13, last = i >= 5, sx = HX + 30, sy = GROUND - 26, tx = last ? SX - 4 : SX - 16, ty = GROUND - 18 - rnd(i + 11) * 18; if (u < 0) continue;
          if (u <= 1) { const x = lerp(sx, tx, u), y = lerp(sy, ty, u), an = Math.atan2(ty - sy, tx - sx); glowOn(g); g.globalAlpha = 0.6; pline(g, x - Math.cos(an) * 8, y - Math.sin(an) * 8, x, y, Q.light); glowOff(g); pline(g, x - Math.cos(an) * 4, y - Math.sin(an) * 4, x, y, '#ffffff'); }
          else { flash(S, tx, ty, (u - 1) * 0.13, 5); sparks(S, tx, ty, (u - 1) * 0.13, 10, 180 + i * 9, Q, 70, 0.35); } }
        dust(S, SX, k - 0.62, 12, 71, 1); } },
    whirl: { dur: 1.9, sfx: [[0.08, (A) => A.whirl(1.0, 0.45)], [1.0, (A) => { A.boom(0.6); A.whoosh(0.4, 400, 1800, 0.3); }], [1.35, (A) => A.thud()]],
      hero(S, k) { if (k < 0.08) heroAt(S, k, 9); else if (k < 0.62) hf(S, { fist: [27, 12], ang: -0.4 + k * 20, open: 1, flip: Math.floor(k / 0.05) % 2 === 1 }); else if (k < 1.2) hf(S, { fist: [28, 11], ang: -0.3, open: 1 }); else hrest(S, k, 1.2, FB); },
      vil(S, k) { const lift = k > 1.0 && k < 1.35, u = clamp((k - 1.0) / 0.35), dx = k < 1.0 ? 0 : 18 * ease(u) * (1 - smooth((k - 1.4) / 0.45)), y = lift ? -Math.sin(u * PI) * 14 : 0; vf(S, { dx, y, rot: lift ? 0.4 : 0, clip: false }); },
      fx(S, k) { const g = S.g, Q = HQ();
        if (k > 0.1 && k < 1.15) { const u = smooth(clamp((k - 0.5) / 0.5)), cx = lerp(HX + 10, SX - 2, u), grow = smooth(clamp((k - 0.1) / 0.3)), f = 1 - clamp((k - 1.0) / 0.15);
          glowOn(g); for (let i = 0; i < 9; i++) { const y = GROUND - 4 - i * 6 * grow, r = 5 + i * 2.4, ph = S.a * 16 + i; g.globalAlpha = 0.6 * f; ring(g, cx, y, r, i % 2 ? Q.light : Q.mid, 0.3, ph, ph + 2.6); } glowOff(g);
          for (let i = 0; i < 26; i++) { const an = S.a * 10 + i * 0.7, r = 5 + (i % 9) * 2.4; g.globalAlpha = f; px(g, cx + Math.cos(an) * r, GROUND - 4 - (i % 9) * 6 * grow + Math.sin(an) * r * 0.3, '#ffffff'); } g.globalAlpha = 1; }
        dust(S, SX + 10, k - 1.35, 14, 81, 1); } },
    ink: { dur: 1.9, sfx: [[0.1, (A) => A.click()], [0.3, (A) => A.splash()], [0.6, (A) => A.whoosh(0.4, 200, 900, 0.35)], [0.95, (A) => { A.splash(); A.thud(); }]],
      hero(S, k) { if (k < 0.1) heroAt(S, k, 9); else if (k < 1.2) hf(S, { fist: [29, 12], ang: -0.1, open: ease((k - 0.1) / 0.08) }); else hrest(S, k, 1.2, { fist: [29, 12], ang: -0.1, open: 1 }); },
      vil(S, k) { const dx = k < 0.95 ? 0 : 14 * ease((k - 0.95) / 0.25) * (1 - smooth((k - 1.3) / 0.45)); vf(S, { dx, rot: k > 0.95 && k < 1.2 ? 0.4 : 0 }); },
      fx(S, k) { const g = S.g; if (k < 0.25) return;
        for (let w = 0; w < 3; w++) { const u = clamp((k - 0.28 - w * 0.08) / 0.62), x = lerp(HX + 30, SX - 4, u), H = 8 + 18 * u * (1 - w * 0.2), f = k < 1.0 ? 1 : 1 - clamp((k - 1.0) / 0.35); if (u <= 0 || f <= 0) continue;
          g.globalAlpha = f * 0.9; for (let i = -18; i <= 4; i++) { const hh = H * Math.exp(-((i + 2) * (i + 2)) / 60), xx = x + i; g.fillStyle = '#0e1e4a'; g.fillRect(Math.round(xx), Math.round(GROUND - hh), 1, Math.round(hh)); g.fillStyle = '#2e5ac8'; g.fillRect(Math.round(xx), Math.round(GROUND - hh), 1, 2); if ((i + w) % 4 === 0) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(xx), Math.round(GROUND - hh - 1), 1, 1); } } g.globalAlpha = 1; }
        const h = k - 0.95; if (h > 0 && h < 0.6) for (let i = 0; i < 24; i++) { const an = -PI / 2 + (rnd(i) - 0.5) * 2.4, v = 30 + rnd(i + 1) * 60; g.globalAlpha = 1 - h / 0.6; px(g, SX - 6 + Math.cos(an) * v * h, GROUND - 20 + Math.sin(an) * v * h + 90 * h * h, i % 3 ? '#1e3a8a' : '#ffffff'); }
        g.globalAlpha = 1; } },
    unmask: { dur: 1.6, sfx: [[0.18, (A) => A.whoosh(0.12, 1200, 5000, 0.5)], [0.3, (A) => A.clang(0.6)], [1.05, (A) => A.knock(0.4)], [1.12, (A) => A.ting()]],
      hero(S, k) { if (k < 0.15) heroAt(S, k, 9); else if (k < 0.5) hf(S, { fist: [29, 9], ang: -0.7, open: 1 }); else hrest(S, k, 0.5, { fist: [29, 9], ang: -0.7, open: 1 }); },
      vil(S, k) { vf(S, { dx: k > 0.3 && k < 0.7 ? 2 : 0, rot: k > 0.3 && k < 0.45 ? 0.4 : 0 }); },
      fx(S, k) { const g = S.g; if (k > 0.16 && k < 0.34) heroCres(S, lerp(HX + 30, SX - 14, (k - 0.16) / 0.14), GROUND - 36, 10, 0, 1); flash(S, SX - 3, GROUND - 36, k - 0.3, 8);
        if (k > 0.3) { const age = Math.min(k - 0.3, 0.75), x = SX - 4 + 34 * age, y = GROUND - 36 - 70 * age + 150 * age * age; maskPiece(g, x, Math.min(y, GROUND - 3), k < 1.05 ? 1 + Math.floor(age * 14) : 0); } } },
    tear: { dur: 1.8, sfx: [[0.2, (A) => A.whoosh(0.12, 1600, 5200, 0.5)], [0.32, (A) => { A.crackle(0.5, 0.3); A.clang(0.4); }], [0.5, (A) => A.growl(0.6)]],
      hero(S, k) { if (k < 0.15) heroAt(S, k, 9); else if (k < 0.55) hf(S, { fist: [29, 10], ang: -0.9, open: 1 }); else hrest(S, k, 0.55, { fist: [29, 10], ang: -0.9, open: 1 }); },
      vil(S, k) { vf(S, { dx: k > 0.32 && k < 1.0 ? Math.round(Math.sin(k * 60)) + 2 : 0 }); },
      fx(S, k) { const g = S.g; if (k > 0.18 && k < 0.34) heroCres(S, lerp(HX + 30, SX - 12, (k - 0.18) / 0.14), GROUND - 34, 10, -0.3, 1);
        if (k > 0.3 && k < 0.42) { g.globalAlpha = 1 - (k - 0.3) / 0.12; for (let i = 0; i < 14; i++) px(g, SX - 2 - i * 0.2, GROUND - 44 + i, '#ffffff'); g.globalAlpha = 1; }
        if (k > 0.32) for (let i = 0; i < 26; i++) { const age = k - 0.32 - rnd(i) * 0.1; if (age < 0) continue; const an = -PI / 2 + (rnd(i + 1) - 0.5) * 3, v = 20 + rnd(i + 2) * 40, x = SX - 3 + Math.cos(an) * v * age + Math.sin(age * 6 + i) * 3, y = Math.min(GROUND - 1, GROUND - 36 + Math.sin(an) * v * age + 40 * age * age); g.globalAlpha = 1 - clamp((age - 1.0) / 0.4); g.fillStyle = i % 3 === 0 ? '#f4f0ec' : i % 3 === 1 ? '#2a2a3a' : '#cec8c4'; g.fillRect(Math.round(x), Math.round(y), 2, 1); g.globalAlpha = 1; } } },
  };
  function palmPrint(g, x, y, sc, Q, al) { // a palm of qi: the heel, the palm, four fingers and a thumb, facing 藍霞
    glowOn(g); g.globalAlpha = 0.35 * al; disc(g, x, y, 9 * sc, Q.outer); g.globalAlpha = 0.85 * al;
    const R = (dx, dy, w, h) => g.fillRect(Math.round(x + dx * sc), Math.round(y + dy * sc), Math.max(1, Math.round(w * sc)), Math.max(1, Math.round(h * sc)));
    g.fillStyle = Q.light; R(-3, -6, 7, 12); for (let i = 0; i < 4; i++) R(-7, -6 + i * 3, 4, 2); R(-1, -9, 2, 3); glowOff(g);
    g.globalAlpha = al; g.fillStyle = '#ffffff'; R(-2, -3, 4, 6); g.globalAlpha = 1;
  }
  function ghostWeapon(g, x, y, i, Q, al) { // a summoned weapon of light, point down: sword, halberd or axe by turn
    const X = Math.round(x), Y = Math.round(y);
    glowOn(g); g.globalAlpha = 0.4 * al; g.fillStyle = Q.outer; g.fillRect(X - 2, Y - 24, 5, 24);
    g.globalAlpha = al; g.fillStyle = Q.light; g.fillRect(X, Y - 24, 1, 24); g.fillRect(X - 3, Y - 18, 7, 1);
    if (i % 3 === 1) g.fillRect(X + 1, Y - 9, 3, 4); if (i % 3 === 2) g.fillRect(X - 3, Y - 6, 3, 5);
    glowOff(g); g.globalAlpha = al; g.fillStyle = '#ffffff'; g.fillRect(X, Y - 6, 1, 6); g.globalAlpha = 1;
  }
  function maskPiece(g, x, y, spin) { // the silver mask, turning in the air; on the ground (spin 0), split in two
    const X = Math.round(x), Y = Math.round(y);
    if (spin === 0) { g.fillStyle = '#c8ccd8'; g.fillRect(X - 5, GROUND - 2, 4, 2); g.fillRect(X + 1, GROUND - 2, 3, 2); g.fillStyle = '#ffffff'; g.fillRect(X - 5, GROUND - 2, 2, 1); g.fillStyle = '#0a0a12'; g.fillRect(X - 3, GROUND - 2, 1, 1); g.fillRect(X + 2, GROUND - 2, 1, 1); return; }
    const w = [4, 3, 1, 3][spin % 4]; g.fillStyle = '#c8ccd8'; g.fillRect(X - w, Y - 3, 2 * w, 6); g.fillStyle = '#ffffff'; g.fillRect(X - w, Y - 3, Math.max(1, w), 1); if (w > 2) { g.fillStyle = '#0a0a12'; g.fillRect(X - 2, Y - 1, 1, 1); g.fillRect(X + 1, Y - 1, 1, 1); }
  }
  Object.assign(KINDS, LK);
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
  function seal(V, x, y, sz, p, KAI, chr = '破', col = '#b0141f', rot = -0.08) {
    if (p <= 0) return; const sc = 1 + 1.3 * (1 - ease(p));
    V.save(); V.translate(x, y); V.scale(sc, sc); V.rotate(rot); V.globalAlpha = Math.min(1, p * 2) * 0.92;
    V.fillStyle = col; V.fillRect(-sz / 2, -sz / 2, sz, sz); V.strokeStyle = '#f2d8c8'; V.lineWidth = Math.max(1, sz * 0.05); V.strokeRect(-sz * 0.4, -sz * 0.4, sz * 0.8, sz * 0.8);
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
      if (i < done) { seal(V, x, y + fs * 1.3, Math.round(fs * 1.5), i === done - 1 && done < 5 ? clamp((bt - 1.7) / 0.25) : 1, KAI);
        if (T.seal2) seal(V, x - fs * 1.25, y + fs * 2.25, Math.round(fs * 1.1), i === done - 1 && done < 5 ? clamp((bt - 2.05) / 0.25) : 1, KAI, T.seal2.chr, T.seal2.col, 0.1); }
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
    else { V.globalAlpha = clamp((bt - 3.4) / 0.8); V.fillStyle = T.seal2 ? T.seal2.col : '#8a1418'; V.fillText(T.done, px0 + pw, by); }
    V.restore();
  }
  function drawScreen(V, r, s, t, KAI) {
    if (!on && !start.hidden) return;
    const b = beat(), u = r.w / VW, X = (x) => r.x + x * u, Y = (y) => r.y + y * u;
    if (phase === 'clash' && b.name && bt < 2.0) { // the guardian's technique, a column down the right
      const name = b.name, cs = Math.round(r.h * 0.08), step = cs * 1.12, x = r.x + r.w * 0.915, y0 = r.y + r.h * 0.45 - (name.length - 1) * step / 2, fade = 1 - clamp((bt - 1.6) / 0.4);
      const gr = V.createLinearGradient(x - cs, 0, x + cs, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(2,2,10,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      V.save(); V.globalAlpha = b.by === 'a' ? 0 : fade * ease(bt / 0.25); V.fillStyle = gr; V.fillRect(x - cs, y0 - cs * 0.75, cs * 2, step * (name.length - 1) + cs * 1.5); V.restore();
      const byHer = b.by === 'a', gx = byHer ? r.x + r.w * 0.085 : x;
      if (byHer) { V.save(); V.globalAlpha = fade * ease(bt / 0.25); const g2 = V.createLinearGradient(gx - cs, 0, gx + cs, 0); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(2,6,24,0.6)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); V.fillStyle = g2; V.fillRect(gx - cs, y0 - cs * 0.75, cs * 2, step * (name.length - 1) + cs * 1.5); V.restore(); }
      for (let i = 0; i < name.length; i++) glyph(V, name[i], gx, y0 + i * step, cs, clamp((bt - i * 0.08) / 0.18), KAI, '#f6eedc', byHer ? 'rgba(40,120,255,0.95)' : G ? G.qi.outer : '#fff', fade);
    }
    if (sceneKey === 'map') drawScroll(V, r, KAI);
    if (RECORD) recText(V, r, b, KAI);
    if (b.k === 'fin') { // the last words: two columns, then the line in English
      const cs = Math.round(r.h * 0.1), step = cs * 1.1;
      FIN.forEach((line, j) => { const x = r.x + r.w * (0.72 - j * 0.12), y0 = r.y + r.h * 0.2;
        for (let i = 0; i < line.length; i++) glyph(V, line[i], x, y0 + i * step, cs, clamp((bt - 0.4 - j * 1.3 - i * 0.3) / 0.3), KAI, '#f6eedc', T.fan ? 'rgba(40,110,255,0.95)' : undefined); });
      const k = clamp((bt - 3.4) / 0.8);
      if (k > 0) { V.save(); V.globalAlpha = k * 0.85; V.fillStyle = '#e6ecf6'; V.textAlign = 'center'; V.font = `italic ${Math.max(12, Math.round(r.h * 0.03))}px Georgia, serif`; V.fillText(FIN_EN, r.x + r.w / 2, r.y + r.h * 0.8); V.restore(); }
    }
  }

  // ---- recording: the card, the narration and the spoken lines are page elements, which the canvas's stream does not
  // carry; so while recording they are drawn into the picture instead (and the elements hidden, style.css)
  function spaced(V, text, x, y, sp) { let w = 0; for (const c of text) w += V.measureText(c).width + sp; w -= sp; let cx = x - (V.textAlign === 'center' ? w / 2 : 0); const al = V.textAlign; V.textAlign = 'left'; for (const c of text) { V.fillText(c, cx, y); cx += V.measureText(c).width + sp; } V.textAlign = al; return w; }
  function wrap(V, text, maxW, sp) { const lines = [], NO = '，。、；：？！」』）…—'; let line = '', w = 0; for (const c of text) { const cw = V.measureText(c).width + sp; if (w + cw > maxW && line && !NO.includes(c)) { lines.push(line); line = ''; w = 0; } line += c; w += cw; } if (line) lines.push(line); return lines; }
  function recText(V, r, b, KAI) {
    const H = r.h, glowC = T.fan ? 'rgba(40,110,255,0.95)' : 'rgba(190,20,30,0.9)';
    V.save(); V.textBaseline = 'middle';
    if (b.k === 'card') {
      const al = clamp(bt / 0.7) * (1 - clamp((bt - 3.0) / 0.4)); V.globalAlpha = al;
      const pk = chap.peak, P = Math.min(H * 0.19, H * 0.58 / pk.length), step = P * 1.12, colH = step * pk.length, top = r.y + H * 0.5 - (colH + H * 0.12) / 2, cx = r.x + r.w / 2;
      V.textAlign = 'center'; V.font = `700 ${P}px ${KAI}`; V.shadowColor = glowC; V.shadowBlur = P * 0.3; V.fillStyle = '#f6eedc';
      for (let i = 0; i < pk.length; i++) V.fillText(pk[i], cx, top + step * (i + 0.5));
      const n = H * 0.042; V.font = `${n}px ${KAI}`; V.fillStyle = '#d8c8a4'; V.shadowBlur = n * 0.3;
      for (let i = 0; i < chap.num.length; i++) V.fillText(chap.num[i], cx + P * 0.62 + n * 0.6, top + n * 0.9 + i * n * 1.3);
      V.shadowColor = 'rgba(0,0,0,0.9)'; V.shadowBlur = 8;
      const y1 = top + colH + H * 0.06;
      if (G) { V.font = `${H * 0.026}px ${KAI}`; V.fillStyle = '#a9b8d4'; spaced(V, G.title, cx, y1, H * 0.026 * 0.35); V.font = `${H * 0.04}px ${KAI}`; V.fillStyle = '#f0d8b0'; spaced(V, `${chap.epithet}・${chap.cardName || G.name}`, cx, y1 + H * 0.05, H * 0.04 * 0.2); }
      else { V.font = `${H * 0.04}px ${KAI}`; V.fillStyle = '#f0d8b0'; spaced(V, ch === 0 ? HERO_NAME : '天宇武林', cx, y1 + H * 0.02, H * 0.04 * 0.2); }
    }
    if (b.k === 'n') {
      const text = b.t.slice(0, Math.floor(shown)), fs = H * 0.036, sp = fs * 0.12, W = Math.min(r.w * 0.86, H * 1.4), cy = r.y + H * 0.42;
      V.font = `${fs}px ${KAI}`; const lines = wrap(V, b.t, W - fs * 2.8, sp), lh = fs * 1.7, bh = lines.length * lh + fs * 1.8;
      V.globalAlpha = clamp(bt / 0.4);
      const gr = V.createRadialGradient(r.x + r.w / 2, cy, 0, r.x + r.w / 2, cy, W / 2); gr.addColorStop(0, 'rgba(2,2,8,0.72)'); gr.addColorStop(0.6, 'rgba(2,2,8,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      V.save(); V.translate(r.x + r.w / 2, cy); V.scale(1, bh / W); V.translate(-(r.x + r.w / 2), -cy); V.fillStyle = gr; V.fillRect(r.x + r.w / 2 - W / 2, cy - W / 2, W, W); V.restore();
      V.textAlign = 'center'; V.fillStyle = '#f6eedc'; V.shadowColor = '#000'; V.shadowBlur = 6;
      let left = text.length; lines.forEach((ln, i) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length; if (part) { V.textAlign = 'left'; let w = 0; for (const c of ln) w += V.measureText(c).width + sp; spaced(V, part, r.x + r.w / 2 - (w - sp) / 2, cy - (lines.length - 1) * lh / 2 + i * lh, sp); } });
    }
    if (b.k === 'a' || b.k === 'g') {
      const who = b.k === 'a' ? E.hero.qi.light : G.qi.mid, name = b.k === 'a' ? HERO_NAME : G.name, fs = H * 0.036, sp = fs * 0.08, W = Math.min(r.w * 0.92, H * 1.5), x0 = r.x + (r.w - W) / 2;
      V.font = `${fs}px ${KAI}`; const lines = wrap(V, b.t, W - fs * 2.4, sp), lh = fs * 1.6, bh = H * 0.03 + fs * 0.6 + Math.max(2, lines.length) * lh + fs * 0.7, y0 = r.y + H - H * 0.03 - bh;
      V.globalAlpha = clamp(bt / 0.3);
      const gr = V.createLinearGradient(0, y0, 0, y0 + bh); gr.addColorStop(0, 'rgba(6,6,16,0.86)'); gr.addColorStop(1, 'rgba(2,2,8,0.92)'); V.fillStyle = gr; V.fillRect(x0, y0, W, bh);
      V.strokeStyle = 'rgba(255,230,200,0.25)'; V.lineWidth = 1; V.strokeRect(x0 + 0.5, y0 + 0.5, W - 1, bh - 1); V.fillStyle = who; V.fillRect(x0, y0, Math.max(3, H * 0.004), bh);
      V.textAlign = 'left'; V.font = `700 ${H * 0.03}px ${KAI}`; V.fillStyle = who; V.shadowColor = 'rgba(0,0,0,0.9)'; V.shadowBlur = 8; spaced(V, name, x0 + fs * 1.2, y0 + fs * 0.6 + H * 0.015, H * 0.03 * 0.3);
      V.font = `${fs}px ${KAI}`; V.fillStyle = '#f6eedc'; V.shadowBlur = 4;
      const text = b.t.slice(0, Math.floor(shown)); let left = text.length;
      lines.forEach((ln, i) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length; if (part) spaced(V, part, x0 + fs * 1.2, y0 + fs * 0.6 + H * 0.03 + (i + 0.5) * lh + fs * 0.2, sp); });
    }
    V.restore();
  }

  // ---- opening, playing, leaving
  function showStart() {
    menu = true; start.hidden = false; layer.hidden = true; document.body.classList.remove('story-on');
    tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.tale === T.id));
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
      if (RECORD && !recStarted) { recStarted = true; record(); }
    }).catch((e) => console.error(e));
  }
  // ---- recording (?mode=story&tale=...&record=1): plays the whole tale by itself with no buttons on screen, and
  // records the canvas and the sound (MediaRecorder, webm VP9 + Opus); the result is left in window.__rec for
  // tools/record.mjs to take, with the time each chapter began (for the video's chapter list)
  let recStarted = false, rec = null, recT0 = 0;
  const recMarks = [];
  function record() {
    document.body.classList.add('recording'); AU.unlock(); auto = true; bAuto.classList.add('on');
    const out = { state: 'starting', marks: recMarks, chunks: [], mime: '', size: 0 }; window.__rec = out;
    let stream = null;
    try {
      const v = document.getElementById('view').captureStream(60), a = AU.recordStream();
      stream = new MediaStream([...v.getVideoTracks(), ...(a ? a.getAudioTracks() : [])]);
      const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      out.mime = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
      rec = new MediaRecorder(stream, { mimeType: out.mime, videoBitsPerSecond: 12000000, audioBitsPerSecond: 256000 });
      // with a sink (tools/record.mjs exposes window.__recSink) each second's piece goes straight out as base64, in order
      let chain = Promise.resolve(), n = 0;
      const toB64 = (blob) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => { const u = String(fr.result), j = u.indexOf('base64,'); res(j < 0 ? '' : u.slice(j + 7)); }; fr.readAsDataURL(blob); });
      rec.ondataavailable = (e) => { if (!e.data || !e.data.size) return; out.size += e.data.size;
        if (window.__recSink) { const d = e.data, i = n++; chain = chain.then(() => toB64(d)).then((b) => window.__recSink(i, b)); } else out.chunks.push(e.data); };
      rec.onstop = () => { chain.then(() => { out.state = 'done'; }); };
      rec.start(1000);
    } catch (e) { out.state = 'error'; out.error = String(e); console.error(e); }
    recT0 = performance.now(); out.state = rec ? 'recording' : out.state;
    setTimeout(() => begin(0), 600);   // a breath of the opening frame first
  }
  function recMark() { if (rec) recMarks.push({ t: +((performance.now() - recT0) / 1000).toFixed(2), num: chap.num, peak: chap.peak }); }
  function recFinish() { if (!rec || rec.state === 'inactive') return; window.__rec.state = 'stopping'; setTimeout(() => { try { rec.stop(); } catch (e) { window.__rec.state = 'done'; } }, 3000); }
  window.__recBlob = async () => { // the recording as base64 pieces (puppeteer pulls them one by one)
    const blob = new Blob(window.__rec.chunks, { type: window.__rec.mime || 'video/webm' }), buf = new Uint8Array(await blob.arrayBuffer()), N = 4 << 20, parts = [];
    for (let i = 0; i < buf.length; i += N) { let bin = ''; const sub = buf.subarray(i, i + N); for (let j = 0; j < sub.length; j += 0x8000) bin += String.fromCharCode.apply(null, sub.subarray(j, j + 0x8000)); parts.push(btoa(bin)); }
    window.__recParts = parts; return parts.length;
  };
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
      for (let j = 0; j < b && j < beats.length; j++) { const x = beats[j]; if (x.swapTo) doSwap(x.swapTo); if (x.k === 'duel' || x.k === 'run') { bi = j; startBeat(); tE = stop; setPhase('after'); } }
      bi = Math.min(b, beats.length - 1); startBeat();
      const dt = 1 / 60; for (let s = 0; s < time; s += dt) { const k = beats[bi]; update(dt, true); if (beats[bi] !== k) break; }
      void wasOn; return { ch: chap.id, beat: beat().k, phase, tE: +tE.toFixed(3) };
    },
    info() { return { tale: T.id, on, menu, ch, chapter: chap.id, bi, beat: beat().k, phase, bt: +bt.toFixed(2), beats: beats.length, tE: +tE.toFixed(3), progress: prog.max, auto, guard: G && G.id }; },
    tale(id) { setTale(id === 'lanxia' ? 'lanxia' : 'shen'); return T.id; },
    begin, next: () => { paused = false; next(); }, tap, skip, setAuto(v) { auto = v; bAuto.classList.toggle('on', v); }, setSpeed(k) { speed = k; },
    beats: () => CHAPTERS.map((c) => c.beats.map(norm).map((b) => b.k)),
    marks: () => recMarks,
  };
}
