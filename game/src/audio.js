// Sound from thin air: every effect is a few oscillators and a noise
// buffer, composed here — no audio files, nothing borrowed. A low tide
// drone under everything, drips in the dark, and small honest noises for
// steps, shards, gates and the wardens.

let ctx = null;
let master = null;
let muted = false;
let droneNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startDrone();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function startDrone() {
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220;
  const oscA = ctx.createOscillator();
  oscA.type = 'sine';
  oscA.frequency.value = 55;
  const oscB = ctx.createOscillator();
  oscB.type = 'triangle';
  oscB.frequency.value = 82.4;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 60;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  oscA.start(); oscB.start(); lfo.start();
  droneNodes = { gain, oscA, oscB, lfo };
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, filterFreq, delay) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.9;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  step() { noiseBurst(0.07, 0.10, 480 + Math.random() * 160); },
  bump() { tone(96, 0.12, 'sine', 0.16, 64); noiseBurst(0.05, 0.05, 300); },
  shard() { tone(1180, 0.28, 'sine', 0.14); tone(1770, 0.36, 'sine', 0.10, null, 0.07); },
  key() { tone(880, 0.16, 'triangle', 0.16); tone(1320, 0.3, 'triangle', 0.14, null, 0.09); },
  flask() { tone(420, 0.3, 'sine', 0.14, 760); noiseBurst(0.18, 0.05, 1400, 0.05); },
  pick() { noiseBurst(0.06, 0.14, 2600); tone(1560, 0.12, 'square', 0.05); },
  gateOpen() {
    noiseBurst(0.5, 0.16, 240);
    tone(73, 0.6, 'sawtooth', 0.07, 49);
    tone(523, 0.4, 'triangle', 0.10, null, 0.18);
  },
  gateShut() { tone(140, 0.22, 'square', 0.08, 110); noiseBurst(0.1, 0.10, 900); },
  wallBroke() {
    noiseBurst(0.4, 0.28, 380);
    noiseBurst(0.25, 0.18, 1200, 0.04);
    tone(82, 0.4, 'sine', 0.18, 55);
  },
  chalk() { noiseBurst(0.14, 0.08, 3200); },
  rope() { tone(300, 0.35, 'sine', 0.13, 900); noiseBurst(0.2, 0.06, 1800); },
  compass() { tone(1046, 0.5, 'sine', 0.12); tone(1568, 0.6, 'sine', 0.08, null, 0.12); },
  caught() {
    tone(220, 0.7, 'sawtooth', 0.12, 110);
    tone(233, 0.7, 'sawtooth', 0.10, 116);
    noiseBurst(0.5, 0.14, 500);
  },
  stair() {
    [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.13));
  },
  victory() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone(f, 0.7, 'triangle', 0.14, null, i * 0.17));
  },
  drip() { tone(1400 + Math.random() * 500, 0.16, 'sine', 0.045, 700); },
  denied() { tone(196, 0.18, 'square', 0.07, 185); },
};
