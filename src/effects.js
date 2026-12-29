import { makeHiss, makeTools } from './band.js';
import { makeEngine, makeRevs, makeWorkshop } from './carband.js';
import { CRASH } from './config.js';

/* Los sonidos de la carrera, sintetizados. Vale para el juego y para grabarlos sin oírlos (OfflineAudioContext).
   Los golpes van por su propio compresor (loud): así un choque no hunde el motor */
/* Los picos se redondean en vez de cortarse: por debajo de CLEAN no cambia nada y nunca se pasa de CLEAN + SOFT.
   Así un golpe con la música y el motor encima no cruje */
const CLEAN = 0.4,
  SOFT = 0.22,
  RANGE = 4; // hasta dónde llegan los golpes sin limitar
function makeLimiter(ctx, out) {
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
function makeOuts(ctx, out) {
  const limiter = makeLimiter(ctx, out);
  return [
    [-12, 5],
    [-8, 8],
  ].map(([threshold, ratio]) => {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold;
    c.ratio.value = ratio;
    c.connect(limiter);
    return c;
  });
}
const GEARS = [0, 95, 180, 270, 400]; // velocidad a la que entra cada marcha
/* Revoluciones en hercios: suben dentro de cada marcha y caen al cambiar */
export function pitchOf(speed, gas) {
  if (speed < 8) return gas ? 95 : 48;
  const next = GEARS.findIndex(top => speed < top),
    gear = (next === -1 ? GEARS.length - 1 : next) - 1;
  const inside = Math.min(1.25, (speed - GEARS[gear]) / (GEARS[gear + 1] - GEARS[gear]));
  return gear === 0 ? 55 + inside * 115 : 92 + inside * 78 + gear * 9;
}
const ALWAYS = 1e8; // segundos: estos sonidos no se paran, solo se callan
function makeMotor(ctx, tools, { press, hiss }) {
  const vol = tools.gain(0, press),
    motor = makeEngine(ctx, tools, hiss)([ctx.currentTime, ALWAYS], vol, 900);
  /* speed: velocidad; gas: acelerador pisado; on: false lo calla */
  return ({ speed, gas, on }) => {
    const t = ctx.currentTime,
      pitch = pitchOf(speed, gas),
      loudness = gas ? 0.2 : 0.11;
    motor.turn((f, k) => f.setTargetAtTime(pitch * k, t, 0.035));
    motor.tone.frequency.setTargetAtTime(gas ? 1500 + 9 * pitch : 750 + 3 * pitch, t, 0.06);
    vol.gain.setTargetAtTime(on ? loudness : 0, t, 0.05);
  };
}
const BLADE = 0.08; // segundos entre aspas
/* Volumen (0 a 1) y lado (-1 a 1) del helicóptero según el tiempo desde el choque: llega, suelta el coche y se va */
export function heliAt(t) {
  if (t < CRASH.drop) {
    const k = Math.min(1, t / (CRASH.drop * 0.7));
    return { vol: 0.02 ** (1 - k), side: -0.8 * (1 - k) };
  }
  const k = (t - CRASH.drop) / (CRASH.end - CRASH.drop);
  return { vol: 0.02 ** k, side: 0.9 * k };
}
/* Aspas y turbina. Las aspas se preparan un poco por delante, como la música, para que no dependan de los fotogramas */
function makeHeli(ctx, { gain, shape, filter, osc }, { loud, hiss }) {
  const side = ctx.createStereoPanner(),
    vol = gain(0, side),
    turbine = filter('bandpass', 1300, 3);
  side.connect(loud);
  turbine.connect(gain(0.1, vol));
  osc('sawtooth', 680, [ctx.currentTime, ALWAYS], turbine);
  let next = 0;
  function blade(t) {
    const f = filter('bandpass', 850, 0.6),
      thump = shape(0.6, t, 0.004, 0.065);
    f.connect(shape(1.5, t, 0.006, 0.065)).connect(vol);
    hiss([t, 0.07], f);
    thump.connect(vol);
    osc('sine', 125, [t, 0.07], thump).frequency.exponentialRampToValueAtTime(62, t + 0.05);
  }
  /* time: segundos desde el choque, o null si no hay helicóptero */
  return time => {
    const t = ctx.currentTime,
      now = time === null ? { vol: 0, side: 0 } : heliAt(time);
    vol.gain.setTargetAtTime(1.6 * now.vol, t, 0.04);
    side.pan.setTargetAtTime(now.side, t, 0.04);
    if (time === null) return;
    for (next = Math.max(next, t); next < t + 0.15; next += BLADE) blade(next);
  };
}
/* Golpes sueltos: ruido filtrado o un tono, con su volumen y su duración */
function makeHits({ shape, filter, osc }, hiss) {
  return {
    noise([t, len], [type, freq, q], vol, to) {
      const f = filter(type, freq, q);
      f.connect(shape(vol, t, 0.002, len)).connect(to);
      hiss([t, len], f);
    },
    tone([t, len], [type, from, end], vol, to) {
      const g = shape(vol, t, 0.002, len);
      g.connect(to);
      osc(type, from, [t, len], g).frequency.exponentialRampToValueAtTime(end, t + len * 0.6);
    },
  };
}
function makeCrashes({ noise, tone }, { press, loud }) {
  const scrape = (t, vol) => {
    noise([t, 0.12], ['bandpass', 480, 1.2], vol, press);
    tone([t, 0.14], ['sine', 160, 70], vol * 0.7, press);
  };
  return {
    bump: t => scrape(t, 1.8),
    /* El helicóptero suelta el coche: el clic del gancho y el bote */
    drop(t) {
      tone([t, 0.05], ['square', 1250, 1200], 0.1, press);
      scrape(t + 0.09, 1.5);
    },
    /* Chapa, cristales y dos piezas que caen */
    crash(t) {
      noise([t, 0.55], ['bandpass', 950, 0.5], 1.3, loud);
      noise([t, 0.25], ['highpass', 2500, 0.7], 0.27, loud);
      tone([t, 0.4], ['sine', 150, 38], 0.33, loud);
      [213, 347, 541, 822, 1291, 1987].forEach((f, i) => tone([t, 0.75 - i * 0.08], ['square', f, f * 0.97], 0.08, loud));
      for (let i = 0; i < 16; i++) {
        const f = 2600 + Math.random() * 3800;
        tone([t + 0.05 + Math.random() ** 1.6 * 0.75, 0.1], ['triangle', f, f], 0.08, loud);
      }
      for (const [wait, vol] of [
        [0.28, 0.5],
        [0.5, 0.3],
      ])
        noise([t + wait, 0.12], ['bandpass', 700, 2], vol, loud);
    },
    /* Al foso o a un agujero: silbido que baja y golpe sordo */
    fall(t) {
      tone([t, 0.7], ['triangle', 1300, 260], 0.35, loud);
      tone([t + 0.62, 0.4], ['sine', 190, 45], 0.7, loud);
      noise([t + 0.62, 0.35], ['lowpass', 900, 0.8], 1, loud);
    },
  };
}
/* Última vuelta: campana de pista y fanfarria corta */
const makeLastLap = ({ tone }, { press }) => ({
  lastLap(t) {
    for (let i = 0; i < 5; i++)
      for (const [ratio, vol, len] of [
        [1, 0.2, 0.7],
        [2.76, 0.1, 0.4],
        [5.4, 0.05, 0.2],
        [0.5, 0.08, 0.8],
      ])
        tone([t + i * 0.17, len], ['sine', 1046 * ratio, 1046 * ratio], vol, press);
    [587, 587, 880, 1175].forEach((f, i) => tone([t + 0.95 + i * 0.17, i === 3 ? 0.55 : 0.16], ['sawtooth', f, f], 0.13, press));
  },
});
/* La salida: un pitido con cada luz roja, los rivales acelerando en la parrilla y, con la verde, el pitido largo */
function makeStart(ctx, tools, { tone, noise }, { press, hiss }) {
  const revs = [-0.7, 0.7].map(place => {
    const side = ctx.createStereoPanner(),
      vol = tools.gain(0.75, side);
    side.pan.value = place;
    side.connect(press);
    return makeRevs(makeEngine(ctx, tools, hiss), to => tools.gain(0.0001, to), { long: () => vol }).rev;
  });
  let turn = 0;
  const beep = (t, len, freq) => {
    tone([t, len], ['square', freq, freq], 0.12, press);
    tone([t, len], ['triangle', freq * 2, freq * 2], 0.1, press);
  };
  return {
    lamp(t) {
      noise([t, 0.04], ['bandpass', 1800, 2], 0.5, press); // el relé
      beep(t + 0.01, 0.22, 440);
      revs[turn % 2]({ note: 47 + 3 * (turn % 3) }, t + 0.12);
      revs[(turn + 1) % 2]({ note: 52 - 2 * (turn % 3) }, t + 0.5);
      turn++;
    },
    go(t) {
      beep(t, 0.75, 880);
      noise([t, 0.04], ['bandpass', 1800, 2], 0.5, press);
    },
  };
}
export function makeEffects(ctx, out) {
  const tools = makeTools(ctx),
    hiss = makeHiss(ctx, tools),
    [press, loud] = makeOuts(ctx, out),
    bus = { press, loud, hiss },
    hits = makeHits(tools, hiss),
    { skid } = makeWorkshop(tools, { cars: press, long: () => press }, hiss);
  return {
    motor: makeMotor(ctx, tools, bus),
    heli: makeHeli(ctx, tools, bus),
    play: {
      ...makeCrashes(hits, bus),
      ...makeLastLap(hits, bus),
      ...makeStart(ctx, tools, hits, bus),
      skid: t => skid({ len: 6, vol: 1.8 }, t),
    },
  };
}
