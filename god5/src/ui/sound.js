// Suono facoltativo (spento di default): un tappeto ambient leggero e piccoli suoni
// ai passaggi di capitolo. Tutto sintetizzato con Web Audio: nessun file da scaricare.
import { i18n } from '../i18n/index.js';

let ctx = null;
let master = null;
let reverb = null;
let pad = null;
let enabled = false;

function makeImpulse(seconds = 3.2) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return buf;
}

function setup() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse();
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(master);
}

function startPad() {
  const out = ctx.createGain();
  out.gain.value = 0.0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.4;
  filter.connect(out);
  out.connect(master);
  out.connect(reverb);
  // accordo sospeso (Re - Mi - La): caldo e aperto, senza tensione
  const notes = [73.42, 110, 146.83, 164.81, 220];
  const oscs = notes.map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 12;
    const g = ctx.createGain();
    g.gain.value = [0.34, 0.22, 0.16, 0.1, 0.07][i];
    // respiro lento di ogni voce
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.03 + Math.random() * 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = g.gain.value * 0.5;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start();
    o.connect(g).connect(filter);
    o.start();
    return [o, lfo];
  });
  // aria: rumore filtrato, appena udibile
  const noise = ctx.createBufferSource();
  const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const nd = nb.getChannelData(0);
  let last = 0;
  for (let i = 0; i < nd.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    nd[i] = last * 3.5;
  }
  noise.buffer = nb;
  noise.loop = true;
  const ng = ctx.createGain();
  ng.gain.value = 0.05;
  noise.connect(ng).connect(filter);
  noise.start();
  const sweep = ctx.createOscillator();
  sweep.frequency.value = 0.021;
  const sweepGain = ctx.createGain();
  sweepGain.gain.value = 180;
  sweep.connect(sweepGain).connect(filter.frequency);
  sweep.start();
  out.gain.setTargetAtTime(1, ctx.currentTime, 2.5);
  pad = { out, stop: () => [...oscs.flat(), noise, sweep].forEach((n) => n.stop()) };
}

function setEnabled(on) {
  enabled = on;
  if (on) {
    if (!ctx) setup();
    ctx.resume();
    if (!pad) startPad();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.32, ctx.currentTime, 0.8);
  } else if (ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  }
}

/** Piccolo suono di passaggio: soffio + nota di campana. */
export function chime(index = 0) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime;
  const scale = [587.33, 659.25, 880, 987.77, 1174.66];
  const f = scale[index % scale.length];
  [1, 2.01, 3.02].forEach((mult, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime([0.06, 0.022, 0.01][i], t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8 - i * 0.6);
    o.connect(g);
    g.connect(reverb);
    g.connect(master);
    o.start(t);
    o.stop(t + 3);
  });
  whoosh(0.5);
}

export function whoosh(gain = 1) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  const len = ctx.sampleRate * 1.6;
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  src.buffer = b;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(260, t);
  f.frequency.exponentialRampToValueAtTime(1400, t + 0.7);
  f.frequency.exponentialRampToValueAtTime(300, t + 1.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05 * gain, t + 0.5);
  g.gain.linearRampToValueAtTime(0, t + 1.5);
  src.connect(f).connect(g);
  g.connect(master);
  g.connect(reverb);
  src.start(t);
}

/** Le lettere che salgono: una scia di piccole note luminose. */
export function sparkle() {
  if (!enabled || !ctx) return;
  const t0 = ctx.currentTime;
  const notes = [1174.66, 1318.51, 1760, 1975.53, 2349.32, 2637.02, 3520];
  for (let i = 0; i < 14; i++) {
    const t = t0 + 0.15 + i * 0.16 + Math.random() * 0.08;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = notes[Math.floor(Math.random() * notes.length)];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.018, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(g);
    g.connect(reverb);
    g.connect(master);
    o.start(t);
    o.stop(t + 1.3);
  }
}

export function initSound() {
  const btn = document.getElementById('sound');
  const state = document.getElementById('sound-state');
  const render = () => {
    btn.setAttribute('aria-pressed', String(enabled));
    state.textContent = enabled ? i18n.t('nav.on') : i18n.t('nav.off');
  };
  btn.addEventListener('click', () => {
    setEnabled(!enabled);
    render();
    if (enabled) setTimeout(() => chime(2), 400);
  });
  i18n.onChange(render);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (enabled) ctx.resume();
  });
  render();
}
