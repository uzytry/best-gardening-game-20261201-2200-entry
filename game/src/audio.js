// audio.js — tiny procedural sound effects with WebAudio: soft pops for
// planting, a splash for watering, chimes for harvests and coins. No files.

let ctx = null;
let enabled = true;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function setSound(on) { enabled = on; }
export function soundOn() { return enabled; }

function tone(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
  if (!enabled || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.12, freq = 900, delay = 0) {
  if (!enabled || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  till() { noise(0.16, 0.2, 500); tone(120, 0.12, "triangle", 0.1, 70); },
  plant() { tone(520, 0.09, "sine", 0.14, 760); },
  water() { noise(0.4, 0.13, 1400); noise(0.3, 0.07, 2200, 0.05); },
  harvest() { tone(660, 0.1, "triangle", 0.14); tone(880, 0.14, "triangle", 0.14, null, 0.07); tone(1174, 0.18, "sine", 0.1, null, 0.14); },
  coin() { tone(1245, 0.08, "square", 0.06); tone(1865, 0.16, "square", 0.05, null, 0.06); },
  squish() { tone(300, 0.1, "sawtooth", 0.08, 90); noise(0.08, 0.1, 700); },
  error() { tone(180, 0.16, "square", 0.07, 140); },
  buy() { tone(740, 0.08, "triangle", 0.12); tone(990, 0.12, "triangle", 0.12, null, 0.06); },
  dayEnd() { tone(392, 0.22, "sine", 0.12); tone(523, 0.22, "sine", 0.12, null, 0.16); tone(659, 0.34, "sine", 0.12, null, 0.32); },
  goal() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, "triangle", 0.13, null, i * 0.09)); },
  select() { tone(840, 0.05, "sine", 0.07); },
};
