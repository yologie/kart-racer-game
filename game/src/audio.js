// audio.js — every sound is synthesised with WebAudio: a puttering cart engine,
// item chimes, a coconut thock, banana slip, countdown beeps and a finish fanfare.
// No audio files, no network. The context starts on the first user gesture.

let ctx = null;
let engineOsc = null, engineGain = null, engineFilter = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  // Little single-cylinder engine: sawtooth through a lowpass, pitch follows speed.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 55;
  const sub = ctx.createOscillator();
  sub.type = 'square';
  sub.frequency.value = 28;
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const subGain = ctx.createGain();
  subGain.gain.value = 0.5;
  engineOsc.connect(engineFilter);
  sub.connect(subGain); subGain.connect(engineFilter);
  engineFilter.connect(engineGain); engineGain.connect(ctx.destination);
  engineOsc.start(); sub.start();
  engineOsc._sub = sub;
}

export function setEngine(speedFrac, running) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const rpm = 52 + Math.abs(speedFrac) * 165;
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
  engineOsc._sub.frequency.setTargetAtTime(rpm / 2, t, 0.06);
  engineFilter.frequency.setTargetAtTime(380 + Math.abs(speedFrac) * 900, t, 0.08);
  engineGain.gain.setTargetAtTime(muted || !running ? 0 : 0.035 + Math.abs(speedFrac) * 0.05, t, 0.09);
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(dur, vol, freq, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  countBeep() { tone(440, 0.16, 'square', 0.10); },
  goBeep() { tone(880, 0.42, 'square', 0.13); tone(1320, 0.42, 'sine', 0.08); },
  pickup() { tone(740, 0.1, 'sine', 0.14); tone(1108, 0.16, 'sine', 0.14, null, 0.08); },
  boost() { noise(0.55, 0.20, 900); tone(300, 0.5, 'sawtooth', 0.07, 980); },
  driftBoost() { noise(0.4, 0.16, 1400); tone(520, 0.35, 'triangle', 0.12, 1240); },
  throwItem() { tone(900, 0.22, 'sine', 0.10, 320); },
  thock() { tone(150, 0.14, 'sine', 0.24, 60); noise(0.1, 0.14, 500); },
  slip() { tone(700, 0.45, 'sine', 0.15, 180); },
  shield() { tone(520, 0.3, 'triangle', 0.12, 780); tone(1040, 0.3, 'sine', 0.06, null, 0.05); },
  bump() { tone(110, 0.12, 'sine', 0.18, 55); noise(0.08, 0.10, 350); },
  lap() { tone(659, 0.14, 'triangle', 0.14); tone(880, 0.22, 'triangle', 0.14, null, 0.12); },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.16));
    noise(0.8, 0.05, 3000, 0.1);
  },
  click() { tone(620, 0.06, 'sine', 0.08); },
};
