import { STEP_TIME } from './score.js';

const hz = note => 440 * 2 ** ((note - 69) / 12);

/* Los instrumentos. Vale para el audio del juego y para grabar la pieza sin oírla (OfflineAudioContext) */
export function makeBand(ctx, out) {
  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const mix = ctx.createDynamicsCompressor(); mix.threshold.value = -14; mix.ratio.value = 5; mix.connect(out);
  const pump = gain(1, mix), echo = ctx.createDelay(1), room = ctx.createConvolver();   // pump: todo baja con cada bombo
  echo.delayTime.value = 3 * STEP_TIME; echo.connect(gain(.36, echo)); echo.connect(gain(.5, pump));
  room.buffer = noise(1.8, 3); room.connect(gain(.5, pump));
  const hiss = noise(1, 0);

  function noise(seconds, decay) {
    const n = Math.floor(seconds * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay;
    return b;
  }
  /* Volumen que sube en `up` segundos y se apaga en `len` */
  function shape(vol, t, up, len) {
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    return g;
  }
  function filter(type, freq, q) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }
  function osc(type, freq, [t, len], to, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune; o.connect(to); o.start(t); o.stop(t + len + .02);
    return o;
  }
  function hit(t, len, to) { const n = ctx.createBufferSource(); n.buffer = hiss; n.loop = true; n.connect(to); n.start(t, Math.random() * .5); n.stop(t + len); }

  return {
    kick(_, t) {
      const g = shape(.62, t, .002, .28); g.connect(mix);
      osc('sine', 165, [t, .28], g).frequency.exponentialRampToValueAtTime(46, t + .09);
      pump.gain.cancelScheduledValues(t); pump.gain.setValueAtTime(.32, t); pump.gain.linearRampToValueAtTime(1, t + 3.4 * STEP_TIME);
    },
    hat({ vol }, t) { const f = filter('highpass', 8200, .7), g = shape(.22 * vol, t, .001, .07); f.connect(g).connect(mix); hit(t, .08, f); },
    clap(_, t) { const f = filter('bandpass', 1700, .9), g = shape(.34, t, .002, .17); f.connect(g).connect(mix); g.connect(room); hit(t, .18, f); },
    bass({ note, vol }, t) {
      const f = filter('lowpass', 520, 5), g = shape(.26 * vol, t, .004, 1.1 * STEP_TIME); f.connect(g).connect(pump);
      f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(320, t + STEP_TIME);
      osc('sawtooth', hz(note), [t, 1.1 * STEP_TIME], f); osc('square', hz(note - 12), [t, 1.1 * STEP_TIME], f);
    },
    arp({ note, vol, open }, t) {
      const f = filter('lowpass', 500 + 5200 * open * open, 6), g = shape(.23 * vol, t, .003, 1.7 * STEP_TIME); f.connect(g).connect(pump); g.connect(echo);
      osc('sawtooth', hz(note), [t, 1.7 * STEP_TIME], f, -7); osc('sawtooth', hz(note), [t, 1.7 * STEP_TIME], f, 7);
    },
    pad({ notes, len }, t) {
      const time = len * STEP_TIME, f = filter('lowpass', 2200, .8), g = ctx.createGain(); f.connect(g).connect(pump); g.connect(room);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085, t + .25); g.gain.setValueAtTime(.085, t + time - .1); g.gain.linearRampToValueAtTime(0, t + time + .3);
      for (const n of notes) for (const d of [-14, 0, 13]) osc('sawtooth', hz(n), [t, time + .3], f, d);
    },
    lead({ note, len }, t) {
      const time = len * STEP_TIME, f = filter('lowpass', 5200, 1.5), g = shape(.21, t, .02, time + .25); f.connect(g).connect(pump); g.connect(echo); g.connect(room);
      for (const d of [-12, -4, 5, 12]) osc('sawtooth', hz(note), [t, time + .25], f, d);
    },
    rise({ len }, t) {
      const time = len * STEP_TIME, f = filter('bandpass', 400, 1.2), g = ctx.createGain(); f.connect(g).connect(mix);
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + time);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + time); hit(t, time, f);
    }
  };
}
