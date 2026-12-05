// Sound: Moonshadow's "Dark Loop" for music, synthesized whooshes / slashes / impacts (WebAudio), and the line spoken by the
// browser's own Chinese voice when it has one (Web Speech API). Nothing plays until the viewer taps.
let ac = null, master = null, noise = null, music = null, wind = null, comp = null, recDest = null;
let muted = false;
export const isMuted = () => muted;

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 1;
      comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    music = new Audio('assets/music/dark_loop.mp3'); music.preload = 'auto'; music.muted = muted;
  }
  if (ac && ac.state === 'suspended') ac.resume();
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.03);
  if (music) music.muted = m;
  if (m && 'speechSynthesis' in window) speechSynthesis.cancel();
}

// ---- music
// While the story is being recorded (recordStream) each music element is routed through the WebAudio graph, its
// volume then set on a gain node instead of the element: getVol / setVol hide which.
const getVol = (el) => (el._g ? el._g.gain.value : el.volume);
const setVol = (el, v) => { v = Math.max(0, Math.min(1, v)); if (el._g) el._g.gain.value = v; else el.volume = v; };
function wire(el) {
  if (!recDest || !el || el._g) return;
  try { const v = el.volume, src = ac.createMediaElementSource(el), g = ac.createGain(); g.gain.value = v; el.volume = 1; src.connect(g); g.connect(master); el._g = g; } catch (e) { /* already wired */ }
}
// the whole mix (music and every synthesized sound) as a MediaStream, for the story's recording mode
export function recordStream() {
  unlock(); if (!ac) return null;
  if (!recDest) { recDest = ac.createMediaStreamDestination(); comp.connect(recDest); wire(music); }
  return recDest.stream;
}
export function musicStart() { if (!music) return; try { music.currentTime = 0; } catch (e) { /* not loaded yet */ } setVol(music, 0); music.play().catch(() => {}); }
export function musicVolume(v) { if (music) setVol(music, v); }
export function stopAll() { if (music) music.pause(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
// the story's music: one looping track per chapter (assets/music/, see CREDITS.md), faded across; it takes the place of
// the duel's loop in the same <audio> slot, so the mute button covers it too
let track = '', fade = null;
export function musicTrack(src, vol = 0.5) {
  if (!ac && !music) return;
  if (src === track && music && !music.paused) { musicVolume(vol); return; }
  const old = music; track = src;
  music = new Audio(src); music.loop = true; music.muted = muted; music.volume = 0; wire(music); setVol(music, 0); music.play().catch(() => {});
  clearInterval(fade); let k = 0; const cur = music;
  fade = setInterval(() => { k = Math.min(1, k + 0.05); if (old) setVol(old, (1 - k) * getVol(old)); setVol(cur, vol * k); if (k >= 1) { clearInterval(fade); if (old) old.pause(); } }, 50);
}
export function musicStop() { // and back to the duel's own loop for the free duel
  clearInterval(fade); track = ''; if (music) music.pause();
  if (ac || music) { music = new Audio('assets/music/dark_loop.mp3'); music.preload = 'auto'; music.muted = muted; }
}

// ---- building blocks
const now = () => ac.currentTime;
function env(g, t0, peak, a, d) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
function noiseSrc(t0, dur) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t0, Math.random()); s.stop(t0 + dur + 0.05); return s; }
function filt(type, f, q = 1) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function tone(type, f0, f1, t0, dur, peak, a = 0.005) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  env(g, t0, peak, a, dur); chain(o, g, master); o.start(t0); o.stop(t0 + a + dur + 0.05);
}

// ---- the sounds
export function startWind() {
  if (!ac || wind) return;
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
  const f = filt('bandpass', 420, 0.6), g = ac.createGain(); g.gain.value = 0.0;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 160; chain(lfo, lg, f.frequency); lfo.start();
  chain(s, f, g, master); s.start(); g.gain.setTargetAtTime(0.07, now(), 1.2);
  wind = { s, g, lfo };
}
export function stopWind() { if (wind) { const w = wind; wind = null; w.g.gain.setTargetAtTime(0, now(), 0.4); setTimeout(() => { w.s.stop(); w.lfo.stop(); }, 2000); } }
export function whoosh(dur = 0.28, f0 = 300, f1 = 2600, peak = 0.5) {
  if (!ac) return; const t = now(), s = noiseSrc(t, dur), f = filt('bandpass', f0, 1.4), g = ac.createGain();
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
  env(g, t, peak, dur * 0.45, dur * 0.55); chain(s, f, g, master);
}
export function shing() { // a blade catching the moonlight: bright metallic ring
  if (!ac) return; const t = now();
  [[2637, 0.12], [3951, 0.07], [5274, 0.05], [7040, 0.03]].forEach(([f, p], i) => tone('sine', f, f * 0.995, t + i * 0.004, 1.3 - i * 0.2, p, 0.004));
  const s = noiseSrc(t, 0.15), hp = filt('highpass', 6000), g = ac.createGain(); env(g, t, 0.08, 0.003, 0.12); chain(s, hp, g, master);
}
export function qiFly() { // the sword-qi tearing through the air
  if (!ac) return; const t = now(), s = noiseSrc(t, 0.5), f = filt('bandpass', 900, 3), g = ac.createGain();
  f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.25);
  env(g, t, 0.55, 0.12, 0.3); chain(s, f, g, master);
  tone('sawtooth', 220, 880, t, 0.25, 0.05, 0.02);
}
export function slash() { // the cut and the impact: a crack, a ring and a deep boom
  if (!ac) return; const t = now();
  const s = noiseSrc(t, 0.25), hp = filt('highpass', 1800), g = ac.createGain(); env(g, t, 0.9, 0.002, 0.2); chain(s, hp, g, master);
  tone('square', 1800, 300, t, 0.09, 0.08, 0.002);
  tone('sine', 120, 32, t, 0.9, 0.9, 0.003);
  const s2 = noiseSrc(t, 0.9), lp = filt('lowpass', 500), g2 = ac.createGain(); env(g2, t, 0.5, 0.004, 0.8); chain(s2, lp, g2, master);
  [1760, 2350].forEach((f) => tone('sine', f, f * 0.98, t + 0.01, 1.6, 0.05, 0.003));
}
export function ting() { if (!ac) return; const t = now(); tone('sine', 4186, 4100, t, 0.9, 0.06, 0.003); tone('sine', 6272, 6200, t, 0.5, 0.025, 0.003); }
export function pop() { // the head coming free: a dull wet-ish knock, nothing gory
  if (!ac) return; const t = now(); tone('sine', 220, 70, t, 0.18, 0.4, 0.003);
  const s = noiseSrc(t, 0.2), f = filt('bandpass', 900, 0.8), g = ac.createGain(); env(g, t, 0.25, 0.004, 0.15); chain(s, f, g, master);
}
export function knock(p = 0.35) { if (!ac) return; const t = now(); tone('sine', 160, 60, t, 0.14, p, 0.002); tone('triangle', 520, 300, t, 0.05, p * 0.25, 0.002); }
export function thud() {
  if (!ac) return; const t = now(); tone('sine', 90, 30, t, 0.5, 0.9, 0.004);
  const s = noiseSrc(t, 0.5), lp = filt('lowpass', 380), g = ac.createGain(); env(g, t, 0.6, 0.005, 0.45); chain(s, lp, g, master);
  const s2 = noiseSrc(t + 0.02, 0.3), bp = filt('bandpass', 2400, 1.5), g2 = ac.createGain(); env(g2, t + 0.02, 0.08, 0.01, 0.25); chain(s2, bp, g2, master); // armour rattle
}
export function drum(p = 0.8) { // a taiko-ish hit for the cuts of the scene
  if (!ac) return; const t = now(); tone('sine', 110, 46, t, 0.9, p, 0.004); tone('triangle', 180, 60, t, 0.25, p * 0.3, 0.002);
  const s = noiseSrc(t, 0.12), lp = filt('lowpass', 1200), g = ac.createGain(); env(g, t, p * 0.3, 0.002, 0.1); chain(s, lp, g, master);
}
export function click() { if (!ac) return; const t = now(); tone('square', 2400, 1200, t, 0.03, 0.08, 0.001); tone('sine', 1320, 1300, t + 0.03, 0.3, 0.05, 0.002); }

// ---- the finishing moves' own sounds (js/moves.js)
const rand = Math.random;
export function clang(p = 0.5) { // steel on steel: inharmonic partials and a bright transient
  if (!ac) return; const t = now();
  [[820, 1], [1233, 0.7], [1945, 0.5], [2712, 0.35], [3530, 0.2]].forEach(([f, k]) => tone('sine', f, f * 0.997, t, 0.9 * (1.2 - k * 0.5), 0.12 * p * k, 0.002));
  const s = noiseSrc(t, 0.08), hp = filt('highpass', 3000), g = ac.createGain(); env(g, t, 0.4 * p, 0.001, 0.07); chain(s, hp, g, master);
}
export function tick(p = 0.3) { if (!ac) return; const t = now(); tone('square', 3200 + rand() * 1500, 1800, t, 0.03, 0.05 * p / 0.3, 0.001); tone('sine', 5200 + rand() * 900, 5000, t, 0.12, 0.05 * p / 0.3, 0.001); }
export function chime(f = 1760, p = 0.12) { if (!ac) return; const t = now(); tone('sine', f, f, t, 1.4, p, 0.004); tone('sine', f * 2.76, f * 2.76, t, 0.6, p * 0.35, 0.003); tone('sine', f * 5.4, f * 5.4, t, 0.3, p * 0.15, 0.002); }
export function shimmer(n = 5, base = 1320) { if (!ac) return; for (let i = 0; i < n; i++) setTimeout(() => chime(base * Math.pow(1.26, i), 0.06), i * 45); }
export function rumble(dur = 1.6, p = 0.5) {
  if (!ac) return; const t = now(), s = noiseSrc(t, dur), lp = filt('lowpass', 160, 0.7), g = ac.createGain(); env(g, t, p, 0.05, dur); chain(s, lp, g, master);
  tone('sine', 55, 32, t, dur, p * 0.6, 0.05);
}
export function boom(p = 0.9) { if (!ac) return; const t = now(); tone('sine', 70, 24, t, 1.1, p, 0.003); const s = noiseSrc(t, 0.8), lp = filt('lowpass', 300), g = ac.createGain(); env(g, t, p * 0.7, 0.004, 0.75); chain(s, lp, g, master); }
export function thunder() { // the crack overhead, then the roll
  if (!ac) return; const t = now();
  const s = noiseSrc(t, 0.3), hp = filt('highpass', 1200), g = ac.createGain(); env(g, t, 1.0, 0.001, 0.25); chain(s, hp, g, master);
  const s2 = noiseSrc(t, 0.4), bp = filt('bandpass', 600, 0.6), g2 = ac.createGain(); env(g2, t, 0.7, 0.002, 0.35); chain(s2, bp, g2, master);
  rumble(2.2, 0.6);
}
export function zap(dur = 0.35) { // electricity: a buzzing square, chopped by noise
  if (!ac) return; const t = now(), o = ac.createOscillator(), g = ac.createGain(), f = filt('bandpass', 2400, 0.8); o.type = 'square';
  o.frequency.setValueAtTime(110, t); for (let i = 1; i < 12; i++) o.frequency.setValueAtTime(80 + rand() * 160, t + (i / 12) * dur);
  env(g, t, 0.18, 0.005, dur); chain(o, f, g, master); o.start(t); o.stop(t + dur + 0.1);
  crackle(dur, 0.25);
}
export function crackle(dur = 0.5, p = 0.2) { // a scatter of tiny clicks (sparks, frost, embers)
  if (!ac) return; const t = now(), n = Math.round(dur * 40);
  for (let i = 0; i < n; i++) { const t0 = t + rand() * dur, s = noiseSrc(t0, 0.02), hp = filt('highpass', 2500 + rand() * 4000), g = ac.createGain(); env(g, t0, p * (0.3 + rand() * 0.7), 0.001, 0.012); chain(s, hp, g, master); }
}
export function iceCrack(p = 0.5) { if (!ac) return; const t = now(); const s = noiseSrc(t, 0.06), hp = filt('highpass', 4000), g = ac.createGain(); env(g, t, p, 0.001, 0.05); chain(s, hp, g, master); tone('sine', 2900 + rand() * 600, 2500, t, 0.25, p * 0.12, 0.001); }
export function freeze() { // the crust of ice closing over him
  if (!ac) return; const t = now(); crackle(0.35, 0.35); tone('sine', 1800, 3600, t, 0.35, 0.06, 0.01); tone('triangle', 900, 1800, t, 0.3, 0.05, 0.01);
}
export function shatter() { // glass-bright pieces scattering
  if (!ac) return; const t = now();
  const s = noiseSrc(t, 0.5), hp = filt('highpass', 3000), g = ac.createGain(); env(g, t, 0.7, 0.002, 0.45); chain(s, hp, g, master);
  for (let i = 0; i < 14; i++) { const f = 2400 + rand() * 4800; tone('sine', f, f * 0.98, t + rand() * 0.25, 0.15 + rand() * 0.3, 0.04, 0.001); }
  boom(0.4);
}
export function flame(dur = 0.9, p = 0.6) { // a roar of fire
  if (!ac) return; const t = now(), s = noiseSrc(t, dur), lp = filt('lowpass', 700, 0.8), g = ac.createGain();
  lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(1600, t + dur * 0.3); lp.frequency.exponentialRampToValueAtTime(400, t + dur);
  env(g, t, p, dur * 0.2, dur * 0.8); chain(s, lp, g, master); crackle(dur, 0.18);
}
export function whirl(dur = 1.0, p = 0.4) { // wind spun round: a band of noise swinging up and down
  if (!ac) return; const t = now(), s = noiseSrc(t, dur), f = filt('bandpass', 700, 2.5), g = ac.createGain();
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.setValueAtTime(5, t); lfo.frequency.linearRampToValueAtTime(14, t + dur); lg.gain.value = 450; chain(lfo, lg, f.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
  env(g, t, p, dur * 0.3, dur * 0.7); chain(s, f, g, master);
}
export function sweep(dur = 0.7) { // a thin bright ring drawn out long: a line of qi across the world
  if (!ac) return; const t = now(); tone('sine', 2600, 5200, t, dur, 0.09, 0.01); tone('sine', 3900, 7400, t, dur * 0.8, 0.04, 0.01);
  const s = noiseSrc(t, dur), hp = filt('highpass', 6000), g = ac.createGain(); env(g, t, 0.18, 0.01, dur); chain(s, hp, g, master);
}
export function needle() { if (!ac) return; const t = now(); tone('sine', 6600, 6500, t, 1.2, 0.09, 0.001); tone('sine', 9900, 9800, t, 0.5, 0.04, 0.001); tone('square', 4000, 800, t, 0.02, 0.06, 0.001); }
export function rise(dur = 0.6, f0 = 400, f1 = 3200, p = 0.05) { if (!ac) return; const t = now(); tone('sine', f0, f1, t, dur, p, dur * 0.8); tone('sine', f0 * 1.5, f1 * 1.5, t, dur, p * 0.5, dur * 0.8); }
export function growl(dur = 0.9) { // the qi-dragon's roar: a low saw with a wide vibrato, through a closing filter
  if (!ac) return; const t = now(), o = ac.createOscillator(), g = ac.createGain(), f = filt('lowpass', 900, 3); o.type = 'sawtooth';
  o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(140, t + dur * 0.4); o.frequency.linearRampToValueAtTime(60, t + dur);
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 18; lg.gain.value = 18; chain(lfo, lg, o.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
  f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1800, t + dur * 0.4); f.frequency.linearRampToValueAtTime(300, t + dur);
  env(g, t, 0.25, dur * 0.25, dur * 0.75); chain(o, f, g, master); o.start(t); o.stop(t + dur + 0.1);
  whoosh(dur, 200, 1400, 0.3);
}
export function splash() { // a loaded brush slapped across paper
  if (!ac) return; const t = now(), s = noiseSrc(t, 0.35), f = filt('bandpass', 500, 0.9), g = ac.createGain();
  f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.3); env(g, t, 0.7, 0.008, 0.3); chain(s, f, g, master);
  for (let i = 0; i < 6; i++) { const t0 = t + 0.05 + rand() * 0.3; tone('sine', 900 + rand() * 600, 300, t0, 0.05, 0.05, 0.002); }
}
export function spinBlade(dur = 0.9) { // a thrown blade whirring round: whooshes coming faster
  if (!ac) return; for (let i = 0; i < 9; i++) setTimeout(() => whoosh(0.09, 900, 3000, 0.22), i * dur * 1000 / 9);
}

// ---- the spoken line (zh-TW / zh-HK voice when the browser has one)
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  return vs.find((v) => /zh[-_]TW/i.test(v.lang)) || vs.find((v) => /zh[-_]HK|yue/i.test(v.lang)) || vs.find((v) => /^zh|cmn/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { voice = pickVoice(); speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); }; }
export function say(text) {
  if (muted || !('speechSynthesis' in window)) return;
  voice = voice || pickVoice();
  if (!voice) return;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = 0.7; u.pitch = 0.55; u.volume = 1;
  speechSynthesis.speak(u);
}
