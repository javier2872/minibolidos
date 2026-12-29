import { makeCarBand } from './carband.js';
import { makeJungle } from './jungle.js';
import { STEP_TIME } from './meter.js';

const hz = note => 440 * 2 ** ((note - 69) / 12);

/* Piezas sueltas de Web Audio con las que se hacen los instrumentos */
export function makeTools(ctx) {
  const gain = (value, to) => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  function noise(seconds, decay) {
    const n = Math.floor(seconds * ctx.sampleRate),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay;
    return b;
  }
  /* Volumen que sube en `up` segundos y se apaga en `len` */
  function shape(vol, t, up, len) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + up);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    return g;
  }
  function filter(type, freq, q) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }
  function osc(type, freq, [t, len], to, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(t + len + 0.02);
    return o;
  }

  return { gain, noise, shape, filter, osc };
}
/* Los picos se redondean en vez de cortarse: por debajo de CLEAN no cambia nada y nunca se pasa de CLEAN + SOFT.
   Así un golpe con la música y el motor encima no cruje */
const CLEAN = 0.4,
  SOFT = 0.22,
  RANGE = 4; // hasta dónde llegan los golpes sin limitar
export function makeLimiter(ctx, out) {
  const push = ctx.createGain(),
    shaper = ctx.createWaveShaper();
  push.gain.value = 1 / RANGE;
  shaper.curve = new Float32Array(4097).map((_, i) => {
    const x = ((i - 2048) / 2048) * RANGE,
      over = Math.max(0, Math.abs(x) - CLEAN);
    return Math.sign(x) * (Math.min(Math.abs(x), CLEAN) + SOFT * Math.tanh(over / SOFT));
  });
  push.connect(shaper).connect(out);
  return push;
}
/* Por dónde sale el sonido: mix, todo; pump, lo que baja con cada bombo; echo y room, el eco y la sala;
   cars, los coches; long(), los sonidos de varios compases, que cut corta al cambiar de tema */
function makeBus(ctx, out, { gain, noise }) {
  const mix = ctx.createDynamicsCompressor();
  mix.threshold.value = -14;
  mix.ratio.value = 5;
  mix.connect(out);
  const pump = gain(1, mix),
    echo = ctx.createDelay(1),
    room = ctx.createConvolver();
  echo.delayTime.value = 3 * STEP_TIME;
  echo.connect(gain(0.36, echo));
  echo.connect(gain(0.5, pump));
  room.buffer = noise(1.8, 3);
  room.connect(gain(0.5, pump));
  const press = ctx.createDynamicsCompressor(),
    cars = gain(1, press);
  press.threshold.value = -16;
  press.ratio.value = 4;
  press.connect(gain(2.6, mix));
  let lane = gain(1, cars);
  function cut(t) {
    lane.gain.setValueAtTime(1, t);
    lane.gain.linearRampToValueAtTime(0, t + 0.06);
    lane = gain(1, cars);
  }
  return { mix, pump, echo, room, cars, long: () => lane, cut };
}
/* Ruido de fondo en bucle, para todo lo que sisea */
export function makeHiss(ctx, { noise }) {
  const hiss = noise(2, 0);
  return ([t, len], to) => {
    const n = ctx.createBufferSource();
    n.buffer = hiss;
    n.loop = true;
    n.connect(to);
    n.start(t, Math.random() * 0.5);
    n.stop(t + len);
  };
}
function makeDrums(ctx, { shape, filter, osc }, { mix, pump, room, long }, hit) {
  return {
    kick(_, t) {
      const g = shape(0.62, t, 0.002, 0.28);
      g.connect(mix);
      osc('sine', 165, [t, 0.28], g).frequency.exponentialRampToValueAtTime(46, t + 0.09);
      pump.gain.cancelScheduledValues(t);
      pump.gain.setValueAtTime(0.32, t);
      pump.gain.linearRampToValueAtTime(1, t + 3.4 * STEP_TIME);
    },
    hat({ vol }, t) {
      const f = filter('highpass', 8200, 0.7),
        g = shape(0.22 * vol, t, 0.001, 0.07);
      f.connect(g).connect(mix);
      hit([t, 0.08], f);
    },
    clap(_, t) {
      const f = filter('bandpass', 1700, 0.9),
        g = shape(0.34, t, 0.002, 0.17);
      f.connect(g).connect(mix);
      g.connect(room);
      hit([t, 0.18], f);
    },
    rise({ len }, t) {
      const time = len * STEP_TIME,
        f = filter('bandpass', 400, 1.2),
        g = ctx.createGain();
      f.connect(g).connect(long());
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(7000, t + time);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + time);
      hit([t, time], f);
    },
  };
}
function makeSynths(ctx, { shape, filter, osc }, { pump, echo, room }) {
  return {
    bass({ note, vol }, t) {
      const f = filter('lowpass', 520, 5),
        g = shape(0.26 * vol, t, 0.004, 1.1 * STEP_TIME);
      f.connect(g).connect(pump);
      f.frequency.setValueAtTime(1500, t);
      f.frequency.exponentialRampToValueAtTime(320, t + STEP_TIME);
      osc('sawtooth', hz(note), [t, 1.1 * STEP_TIME], f);
      osc('square', hz(note - 12), [t, 1.1 * STEP_TIME], f);
    },
    arp({ note, vol, open }, t) {
      const f = filter('lowpass', 500 + 5200 * open * open, 6),
        g = shape(0.23 * vol, t, 0.003, 1.7 * STEP_TIME);
      f.connect(g).connect(pump);
      g.connect(echo);
      osc('sawtooth', hz(note), [t, 1.7 * STEP_TIME], f, -7);
      osc('sawtooth', hz(note), [t, 1.7 * STEP_TIME], f, 7);
    },
    pad({ notes, len }, t) {
      const time = len * STEP_TIME,
        f = filter('lowpass', 2200, 0.8),
        g = ctx.createGain();
      f.connect(g).connect(pump);
      g.connect(room);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.25);
      g.gain.setValueAtTime(0.085, t + time - 0.1);
      g.gain.linearRampToValueAtTime(0, t + time + 0.3);
      for (const n of notes) for (const d of [-14, 0, 13]) osc('sawtooth', hz(n), [t, time + 0.3], f, d);
    },
    lead({ note, len }, t) {
      const time = len * STEP_TIME,
        f = filter('lowpass', 5200, 1.5),
        g = shape(0.21, t, 0.02, time + 0.25);
      f.connect(g).connect(pump);
      g.connect(echo);
      g.connect(room);
      for (const d of [-12, -4, 5, 12]) osc('sawtooth', hz(note), [t, time + 0.25], f, d);
    },
  };
}
const JUNGLE = 'guitar fuzz reverse organ farfisa theremin tumba guiro conga timbal bell bird frog laser boing dub'.split(' '),
  JUNGLE_LEVEL = { before: 0.45, after: 1.7 }; // antes y después del limitador, para que suene como los demás temas
/* Los de la cumbia llevan muchos nodos: no se montan hasta que suena la primera */
function jungle(ctx, tools, out, hiss) {
  const limiter = makeLimiter(ctx, tools.gain(JUNGLE_LEVEL.after, out));
  return makeJungle(ctx, tools, tools.gain(JUNGLE_LEVEL.before, limiter), hiss);
}
function whenNeeded(make) {
  let made = null;
  const play = name => (e, t) => {
    made ??= make();
    made[name](e, t);
  };
  return Object.fromEntries(JUNGLE.map(name => [name, play(name)]));
}
/* Los instrumentos. Vale para el audio del juego y para grabar la pieza sin oírla (OfflineAudioContext) */
export function makeBand(ctx, out) {
  const tools = makeTools(ctx),
    bus = makeBus(ctx, out, tools);
  const hiss = makeHiss(ctx, tools);
  return {
    ...makeDrums(ctx, tools, bus, hiss),
    ...makeSynths(ctx, tools, bus),
    ...makeCarBand(ctx, tools, bus, hiss),
    ...whenNeeded(() => jungle(ctx, tools, out, hiss)),
    cut: bus.cut,
  };
}
