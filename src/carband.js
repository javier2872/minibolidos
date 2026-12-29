import { STEP_TIME } from './score.js';

/* Instrumentos hechos con sonidos de coche, sintetizados y afinados con la música */
const hz = note => 440 * 2 ** ((note - 69) / 12);

/* Motor: dos sierras y una cuadrada, moduladas a un cuarto de su frecuencia, que es lo que da el ronquido */
export function makeEngine(ctx, { gain, filter, osc }, hiss) {
  const curve = new Float32Array(257).map((_, i) => Math.tanh(((i - 128) / 128) * 3.2));
  return (span, to, bright) => {
    const tone = filter('lowpass', bright, 1.5),
      dirt = ctx.createWaveShaper(),
      body = gain(0.55, dirt);
    dirt.curve = curve;
    dirt.connect(tone).connect(to);
    const voices = [
      [osc('sawtooth', 100, span, body), 1],
      [osc('square', 100, span, gain(0.4, body)), 0.5],
      [osc('sawtooth', 100, span, gain(0.5, body)), 1.503],
      [osc('square', 100, span, gain(0.4, body.gain)), 0.25],
    ];
    const air = filter('bandpass', 900, 0.7);
    air.connect(gain(0.1, body));
    hiss(span, air);
    /* Mueve la frecuencia del motor: move(parámetro, proporción de esta voz) */
    return { tone, turn: move => voices.forEach(([o, k]) => move(o.frequency, k)) };
  };
}
/* Acelerones */
export function makeRevs(engine, fresh, bus) {
  return {
    /* Subida de marchas, una por compás */
    gears({ note, len }, t) {
      const time = len * STEP_TIME,
        gear = time / 4,
        g = fresh(bus.long()),
        e = engine([t, time], g, 900),
        top = hz(note + 12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + time - 0.02);
      g.gain.linearRampToValueAtTime(0, t + time);
      e.tone.frequency.setValueAtTime(500, t);
      e.tone.frequency.exponentialRampToValueAtTime(5200, t + time);
      e.turn((f, k) => {
        for (let i = 0; i < 4; i++) {
          const high = top * (0.62 + 0.127 * i) * k;
          f.setValueAtTime(high * 0.5, t + i * gear);
          f.exponentialRampToValueAtTime(high, t + (i + 0.94) * gear);
          f.exponentialRampToValueAtTime(high * 0.55, t + (i + 0.995) * gear);
        }
      });
    },
    /* Acelerón corto */
    rev({ note }, t) {
      const time = 7 * STEP_TIME,
        g = fresh(bus.long()),
        e = engine([t, time], g, 2600),
        f0 = hz(note);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.05);
      g.gain.setValueAtTime(0.13, t + time * 0.6);
      g.gain.linearRampToValueAtTime(0, t + time);
      e.turn((f, k) => {
        f.setValueAtTime(f0 * 0.5 * k, t);
        f.exponentialRampToValueAtTime(f0 * k, t + time * 0.45);
        f.exponentialRampToValueAtTime(f0 * 0.6 * k, t + time);
      });
    },
  };
}
/* Motores a lo suyo: al ralentí, de paso o arrancando */
function makeTraffic(ctx, { tools, engine, fresh }, bus) {
  return {
    idle({ note, len }, t) {
      const time = len * STEP_TIME,
        g = fresh(bus.long()),
        e = engine([t, time], g, 420);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.03, t + 0.4);
      g.gain.setValueAtTime(0.03, t + time - 0.5);
      g.gain.linearRampToValueAtTime(0, t + time);
      e.turn((f, k) => f.setValueAtTime(hz(note) * k, t));
    },
    /* Coche que cruza de un lado a otro: el tono baja al pasar (efecto Doppler) */
    pass({ note, vol }, t) {
      const time = 13 * STEP_TIME,
        near = t + time * 0.45,
        side = ctx.createStereoPanner(),
        g = fresh(side),
        e = engine([t, time], g, 3200),
        f0 = hz(note);
      side.connect(bus.long());
      side.pan.setValueAtTime(-0.95, t);
      side.pan.linearRampToValueAtTime(-0.4, near - 0.1);
      side.pan.linearRampToValueAtTime(0.5, near + 0.12);
      side.pan.linearRampToValueAtTime(0.95, t + time);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.17 * vol, near);
      g.gain.exponentialRampToValueAtTime(0.0005, t + time);
      e.turn((f, k) => {
        f.setValueAtTime(f0 * 1.19 * k, t);
        f.setValueAtTime(f0 * 1.17 * k, near - 0.12);
        f.exponentialRampToValueAtTime(f0 * 0.84 * k, near + 0.14);
        f.linearRampToValueAtTime(f0 * 0.8 * k, t + time);
      });
    },
    /* Motor de arranque, a golpe de semicorchea */
    start(_, t) {
      for (let i = 0; i < 7; i++) {
        const at = t + i * STEP_TIME,
          f = tools.filter('lowpass', 1100, 3),
          g = tools.shape(0.09, at, 0.004, STEP_TIME * 0.9);
        f.connect(g).connect(bus.long());
        tools.osc('sawtooth', 118, [at, STEP_TIME], f).frequency.linearRampToValueAtTime(86, at + STEP_TIME);
      }
    },
  };
}

export function makeWorkshop({ gain, shape, filter, osc }, bus, hiss) {
  /* Ruido corto filtrado: sirve para casi toda la percusión */
  function knock(t, len, [vol, type, freq, q]) {
    const f = filter(type, freq, q),
      g = shape(vol, t, 0.001, len);
    f.connect(g).connect(bus.cars);
    hiss([t, len], f);
    return g;
  }
  return {
    /* Petardeo del escape */
    pop({ vol }, t) {
      const g = knock(t, 0.07, [0.24 * vol, 'bandpass', 620, 1.1]);
      osc('sine', 170, [t, 0.08], gain(0.7, g)).frequency.exponentialRampToValueAtTime(70, t + 0.07);
    },
    /* Llave de carraca */
    ratchet({ vol }, t) {
      for (let i = 0; i < 3; i++) knock(t + (i * STEP_TIME) / 3, 0.022, [0.13 * vol, 'bandpass', 4300, 4]);
    },
    /* Portazo, con cada palmada */
    door(_, t) {
      knock(t, 0.14, [0.3, 'lowpass', 420, 1]);
    },
    /* Chirrido de ruedas */
    skid({ len, vol }, t) {
      const time = len * STEP_TIME,
        g = gain(0, bus.long()),
        f = filter('bandpass', 1750, 9);
      f.connect(gain(1.6, g));
      f.frequency.setValueAtTime(1750, t);
      f.frequency.linearRampToValueAtTime(1250, t + time);
      hiss([t, time], f);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.1 * vol, t + 0.02);
      g.gain.setValueAtTime(0.09 * vol, t + time * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0005, t + time);
      for (const [freq, level] of [
        [1180, 0.22],
        [1765, 0.1],
      ]) {
        const o = osc('triangle', freq * 1.08, [t, time], gain(level, g));
        o.frequency.linearRampToValueAtTime(freq * 0.86, t + time);
        osc('sawtooth', 34, [t, time], gain(55, o.frequency));
      }
    },
  };
}
export function makeCarBand(ctx, tools, bus, hiss) {
  const engine = makeEngine(ctx, tools, hiss),
    fresh = to => tools.gain(0.0001, to);
  return { ...makeRevs(engine, fresh, bus), ...makeTraffic(ctx, { tools, engine, fresh }, bus), ...makeWorkshop(tools, bus, hiss) };
}
