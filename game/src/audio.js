// audio.js — procedural WebAudio: a slow pentatonic island theme,
// pickup chimes, quest fanfares, bells and soft surf. No audio files,
// everything is oscillators and filtered noise, started on first input.

let ctx = null;
let master = null;
let themeTimer = null;
let themeStep = 0;
let muted = false;

// C major pentatonic across two octaves — always sounds like morning.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const THEME = [4, -1, 5, 4, 2, -1, 3, 2, 0, -1, 2, 3, 4, -1, -1, -1,
               5, -1, 6, 5, 4, -1, 3, 2, 3, -1, 2, 1, 0, -1, -1, -1];

export function startAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startSurf();
  themeTimer = setInterval(playThemeStep, 430);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, when, length, type, volume) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  osc.connect(gain).connect(master);
  osc.start(when);
  osc.stop(when + length + 0.05);
}

function playThemeStep() {
  if (!ctx || muted) return;
  const note = THEME[themeStep % THEME.length];
  themeStep++;
  if (note < 0) return;
  const now = ctx.currentTime;
  tone(SCALE[note], now, 1.5, 'triangle', 0.055);
  if (themeStep % 8 === 1) tone(SCALE[0] / 2, now, 3.2, 'sine', 0.05);
}

// Looping filtered noise, amplitude slowly breathing like surf.
function startSurf() {
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.018;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.01;
  lfo.connect(lfoGain).connect(gain.gain);
  source.connect(filter).connect(gain).connect(master);
  source.start();
  lfo.start();
}

export function playPickup() {
  if (!ctx) return;
  const now = ctx.currentTime;
  tone(880, now, 0.35, 'sine', 0.12);
  tone(1318.5, now + 0.07, 0.45, 'sine', 0.1);
}

export function playQuestFanfare() {
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, now + i * 0.13, 0.9, 'triangle', 0.13));
}

export function playBell(deep) {
  if (!ctx) return;
  const now = ctx.currentTime;
  const base = deep ? 196 : 392;
  tone(base, now, 2.6, 'sine', 0.16);
  tone(base * 2.76, now, 1.4, 'sine', 0.05);
  tone(base * 5.4, now, 0.7, 'sine', 0.02);
}

export function playSplash() {
  if (!ctx) return;
  const now = ctx.currentTime;
  tone(180, now, 0.25, 'sine', 0.06);
  tone(120, now + 0.05, 0.3, 'sine', 0.05);
}

export function playStep(running) {
  if (!ctx || muted) return;
  tone(running ? 95 : 80, ctx.currentTime, 0.08, 'sine', 0.025);
}
