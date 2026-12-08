// Tiny WebAudio synth — no audio files, everything is oscillators + noise.
let ctx = null;
let muted = false;

function audioCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const ac = audioCtx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, vol, lowpass) {
  const ac = audioCtx();
  if (!ac || muted) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

export const sfx = {
  kick(power = 1) {
    tone(150, 0.09, 'sine', 0.5 * power, 60);
    noiseBurst(0.05, 0.25 * power, 900);
  },
  pass() {
    tone(220, 0.07, 'triangle', 0.35, 140);
  },
  whistle(long = false) {
    const ac = audioCtx();
    if (!ac || muted) return;
    tone(2350, long ? 0.9 : 0.28, 'square', 0.12);
    setTimeout(() => tone(2350, long ? 0.9 : 0.28, 'square', 0.12), long ? 0 : 0);
    if (long) {
      setTimeout(() => tone(2350, 0.9, 'square', 0.12), 1000);
      setTimeout(() => tone(2350, 1.2, 'square', 0.12), 2000);
    }
  },
  goalCheer() {
    noiseBurst(1.6, 0.5, 2400);
    tone(523, 0.5, 'triangle', 0.2, 784);
    setTimeout(() => tone(659, 0.5, 'triangle', 0.2, 988), 140);
    setTimeout(() => tone(784, 0.8, 'triangle', 0.22, 1046), 280);
  },
  bounce() {
    tone(120, 0.06, 'sine', 0.25, 70);
  },
  click() {
    tone(660, 0.05, 'square', 0.1);
  },
  setMuted(v) {
    muted = v;
  },
};
