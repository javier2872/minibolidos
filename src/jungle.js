import { STEP_TIME } from './meter.js';

/* Instrumentos de la cumbia selvática, sintetizados: guitarra eléctrica, órgano a transistores, theremin y percusión */
const hz = note => 440 * 2 ** ((note - 69) / 12);

/* Sube el volumen al empezar, lo mantiene y lo baja al final. time: cuándo y cuánto dura; ramp: subida y bajada */
function hold(param, vol, [t, len], [up, down]) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(vol, t + up);
  param.setValueAtTime(vol, t + len - down);
  param.linearRampToValueAtTime(0, t + len);
}
/* Muelle de amplificador: la sala metálica de las guitarras de los sesenta */
function springRoom(ctx) {
  const rate = ctx.sampleRate,
    b = ctx.createBuffer(2, rate * 1.6, rate);
  for (const channel of [0, 1])
    b.getChannelData(channel).forEach((_, i, x) => {
      const t = i / rate;
      x[i] = (Math.random() * 2 - 1) * Math.exp(-4 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 27 * t));
    });
  const room = ctx.createConvolver();
  room.buffer = b;
  return room;
}
/* Seis filtros que se mueven juntos: el sonido gira */
function phaser(ctx, gain, to) {
  const input = gain(1, to),
    lfo = ctx.createOscillator();
  lfo.frequency.value = 0.33;
  let last = input;
  for (let i = 0; i < 6; i++) {
    const f = ctx.createBiquadFilter();
    f.type = 'allpass';
    f.frequency.value = 900;
    f.Q.value = 0.6;
    lfo.connect(gain(650, f.frequency));
    last.connect(f);
    last = f;
  }
  last.connect(gain(0.75, to));
  lfo.start();
  return input;
}
/* Por dónde sale: dry, seco; send, con eco y muelle; spin, además girando; perc, la percusión; spring, solo el muelle */
function makeBus(ctx, out, { gain }) {
  const squeeze = (threshold, ratio, level) => {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold;
    c.ratio.value = ratio;
    c.connect(gain(level, out));
    return c;
  };
  const dry = squeeze(-16, 3, 0.95),
    send = gain(1, dry),
    echo = ctx.createDelay(1),
    feedback = gain(0.42, echo),
    wobble = ctx.createOscillator(),
    spring = springRoom(ctx);
  echo.delayTime.value = 3 * STEP_TIME;
  wobble.frequency.value = 0.7; // la cinta no va del todo igual
  wobble.connect(gain(0.0018, echo.delayTime));
  wobble.start();
  send.connect(echo);
  echo.connect(feedback);
  echo.connect(gain(0.42, dry));
  send.connect(spring);
  spring.connect(gain(0.3, dry));
  return { dry, send, spring, feedback, spin: phaser(ctx, gain, send), perc: gain(2.7, squeeze(-12, 4, 0.9)) };
}

/* Cuerda pulsada (Karplus-Strong): un poco de ruido que da vueltas y se va apagando */
function pluck(ctx, note) {
  const rate = ctx.sampleRate,
    period = rate / hz(note) - 0.38, // lo que retrasa el filtro, para que no desafine
    n = Math.floor(period),
    part = period - n,
    b = ctx.createBuffer(1, rate * 1.3, rate),
    x = b.getChannelData(0);
  const pick = Math.floor(n * 0.13),
    noise = [];
  let smooth = 0;
  for (let i = 0; i < n + 2; i++) {
    smooth += 0.55 * (Math.random() * 2 - 1 - smooth);
    noise.push(smooth);
    x[i] = smooth - (noise[i - pick] ?? 0);
  }
  const back = i => x[i] * (1 - part) + x[i - 1] * part;
  for (let i = n + 2; i < x.length; i++) x[i] = 0.9965 * (0.62 * back(i - n) + 0.38 * back(i - n - 1));
  const top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  x.forEach((v, i) => (x[i] = v / top));
  return b;
}
function reversed(ctx, buffer) {
  const b = ctx.createBuffer(1, buffer.length, buffer.sampleRate);
  b.getChannelData(0).set(buffer.getChannelData(0).slice().reverse());
  return b;
}
/* Una raspada de güiro: varios chasquidos seguidos */
function scrape(ctx, teeth, gap) {
  const rate = ctx.sampleRate,
    b = ctx.createBuffer(1, Math.ceil(rate * (teeth * gap + 0.03)), rate),
    x = b.getChannelData(0);
  for (let i = 0; i < teeth; i++)
    for (let j = 0; j < rate * 0.02; j++) x[Math.floor(i * gap * rate) + j] += (Math.random() * 2 - 1) * Math.exp(-j / rate / 0.0035);
  return b;
}
/* Los sonidos que cuesta calcular se guardan la primera vez */
function makeShelf(ctx) {
  const shelf = new Map();
  const keep = (key, make) => {
    if (!shelf.has(key)) shelf.set(key, make());
    return shelf.get(key);
  };
  const string = note => keep(note, () => pluck(ctx, note));
  return {
    string,
    backwards: note => keep(`al revés ${note}`, () => reversed(ctx, string(note))),
    guiro: long => keep(long ? 'larga' : 'corta', () => (long ? scrape(ctx, 13, 0.0125) : scrape(ctx, 4, 0.011))),
  };
}

const bend = (size, f) => new Float32Array(2 * size + 1).map((_, i) => f((i - size) / size));
const WARM = bend(128, x => Math.tanh(2.6 * x)),
  FUZZ = bend(512, x => Math.max(-0.9, Math.min(1, Math.tanh(9 * x) + 0.08)));
function makeGuitars(ctx, { gain, filter, osc }, bus, shelf) {
  /* La cuerda, ligada desde medio tono por debajo y con vibrato en las notas largas */
  function string({ note, len }, [t, time], to, slide) {
    const s = ctx.createBufferSource();
    s.buffer = shelf.string(note);
    s.playbackRate.setValueAtTime(len > 1 ? 0.944 : 1, t);
    s.playbackRate.linearRampToValueAtTime(1, t + slide);
    if (len >= 4) osc('sine', 6, [t + 0.17, time], gain(0.013, s.playbackRate));
    s.connect(to);
    s.start(t);
    s.stop(t + time + 0.02);
  }
  const shaper = curve => {
    const w = ctx.createWaveShaper();
    w.curve = curve;
    return w;
  };
  return {
    /* Con wah-wah en cada nota */
    guitar({ note, len, vol }, t) {
      const time = Math.min(1.2, len * STEP_TIME + 0.16),
        warm = shaper(WARM),
        wah = filter('peaking', 650, 1.6),
        g = gain(0, bus.spin);
      wah.gain.value = 13;
      warm
        .connect(wah)
        .connect(filter('lowpass', 4200, 0.7))
        .connect(g);
      wah.frequency.setValueAtTime(650, t);
      wah.frequency.exponentialRampToValueAtTime(2300, t + 0.09);
      wah.frequency.exponentialRampToValueAtTime(900, t + time);
      hold(g.gain, 0.13 * vol, [t, time], [0.002, 0.1]);
      string({ note, len }, [t, time], warm, 0.045);
    },
    /* Distorsión: la cuerda recortada a lo bruto, con la octava encima */
    fuzz({ note, len, vol }, t) {
      const time = len * STEP_TIME + 0.05,
        dirt = shaper(FUZZ),
        push = gain(9, dirt),
        g = gain(0, bus.spin);
      dirt.connect(filter('lowpass', 2400, 1.1)).connect(g);
      hold(g.gain, 0.085 * vol, [t, time], [0.008, 0.05]);
      string({ note, len }, [t, time], push, 0.06);
      osc('sawtooth', hz(note + 12), [t, time], gain(0.05, push));
    },
    /* Acorde al revés: crece durante un compás y acaba de golpe */
    reverse({ notes }, t) {
      for (const n of notes) {
        const s = ctx.createBufferSource();
        s.buffer = shelf.backwards(n);
        s.connect(gain(0.24, bus.spin));
        s.start(t + 16 * STEP_TIME - s.buffer.duration);
      }
    },
  };
}
function makeKeys({ gain, shape, filter, osc }, bus) {
  return {
    /* Órgano a contratiempo */
    organ({ notes }, t) {
      const f = filter('lowpass', 2600, 0.7),
        g = shape(0.12, t, 0.006, 0.12);
      f.connect(g).connect(bus.dry);
      g.connect(gain(0.4, bus.spring));
      for (const n of notes) {
        osc('square', hz(n), [t, 0.13], f);
        osc('sine', hz(n + 12), [t, 0.13], f);
      }
    },
    /* Órgano solista: resbala hasta la nota y tiembla */
    farfisa({ note, len, vol }, t) {
      const time = len * STEP_TIME,
        f = filter('lowpass', 3000, 1),
        g = gain(0, bus.dry);
      f.connect(g).connect(gain(0.5, bus.send));
      hold(g.gain, 0.064 * vol, [t, time], [0.03, 0.06]);
      for (const [type, times, level] of /** @type {Array<[string, number, number]>} */ ([
        ['square', 1, 0.8],
        ['sawtooth', 2, 0.35],
        ['square', 0.5, 0.35],
      ])) {
        const o = osc(type, hz(note - 2) * times, [t, time], gain(level, f));
        o.frequency.exponentialRampToValueAtTime(hz(note) * times, t + 0.09);
        osc('sine', 6.8, [t + 0.12, time], gain(38, o.detune));
      }
    },
    /* Una onda que se desliza y tiembla cada vez más */
    theremin({ note, len, vol }, t) {
      const time = len * STEP_TIME + 0.1,
        g = gain(0, bus.dry);
      g.connect(gain(0.9, bus.send));
      hold(g.gain, 0.04 * vol, [t, time], [0.18, 0.25]);
      for (const [type, level] of /** @type {Array<[string, number]>} */ ([
        ['sine', 1],
        ['triangle', 0.4],
      ])) {
        const o = osc(type, hz(note - 5), [t, time], gain(level, g));
        o.frequency.exponentialRampToValueAtTime(hz(note), t + 0.22);
        const shake = gain(0, o.detune);
        shake.gain.setValueAtTime(0, t + 0.2);
        shake.gain.linearRampToValueAtTime(45, t + time);
        osc('sine', 5.6, [t, time], shake);
      }
    },
  };
}
function makeBass({ gain, filter, osc }, bus) {
  return {
    tumba({ note, len }, t) {
      const time = len * STEP_TIME,
        f = filter('lowpass', 750, 2),
        g = gain(0, bus.dry);
      f.connect(g);
      hold(g.gain, 0.56, [t, time], [0.012, time * 0.25]);
      f.frequency.setValueAtTime(1300, t);
      f.frequency.exponentialRampToValueAtTime(420, t + 0.12);
      osc('triangle', hz(note), [t, time], f);
      osc('sawtooth', hz(note), [t, time], gain(0.35, f));
    },
  };
}
/* Golpes de conga: de qué tono a qué tono, duración y volumen */
const SKINS = { o: [330, 262, 0.24, 0.28], l: [220, 175, 0.26, 0.3], m: [300, 250, 0.06, 0.14], s: [420, 330, 0.07, 0.18] };
function makePercussion(ctx, { gain, shape, filter, osc }, { perc }, { hiss, shelf }) {
  function skin(t, [from, to, len, vol]) {
    const g = shape(vol, t, 0.002, len);
    g.connect(perc);
    osc('sine', from, [t, len], g).frequency.exponentialRampToValueAtTime(to, t + 0.05);
  }
  function slap(t, len, freq, vol) {
    const f = filter('bandpass', freq, 1.1);
    f.connect(shape(vol, t, 0.002, len)).connect(perc);
    hiss([t, len], f);
  }
  return {
    guiro({ long, vol }, t) {
      const s = ctx.createBufferSource(),
        f = filter('bandpass', long ? 3300 : 4600, 1.6);
      s.buffer = shelf.guiro(long);
      if (long) {
        f.frequency.setValueAtTime(3300, t);
        f.frequency.linearRampToValueAtTime(4900, t + 0.16);
      }
      s.connect(f).connect(gain((long ? 0.17 : 0.2) * vol, perc));
      s.start(t);
    },
    conga({ hit }, t) {
      skin(t, SKINS[hit]);
      if (hit === 's') slap(t, 0.05, 1900, 0.35);
    },
    timbal({ note }, t) {
      skin(t, [hz(note) * 1.1, hz(note), 0.16, 0.21]);
      slap(t, 0.04, 2600, 0.2);
    },
    bell({ vol }, t) {
      const f = filter('bandpass', 1400, 1.4);
      f.connect(shape(0.13 * vol, t, 0.001, 0.13)).connect(perc);
      for (const freq of [562, 845]) osc('square', freq, [t, 0.14], f);
    },
  };
}
function makeEffects(ctx, { gain, shape, filter, osc }, bus) {
  /* Un tono corto que cambia de altura */
  function chirp(t, len, [type, from, to], g) {
    osc(type, from, [t, len], g).frequency.exponentialRampToValueAtTime(to, t + len * 0.85);
  }
  return {
    bird({ kind }, t) {
      const side = ctx.createStereoPanner(),
        low = 1900 + (kind % 3) * 420;
      side.pan.value = kind % 4 < 2 ? -0.7 : 0.7;
      side.connect(bus.spring);
      side.connect(gain(0.6, bus.dry));
      for (let i = 0; i < 3 + (kind % 2); i++) {
        const at = t + i * STEP_TIME,
          g = shape(0.2, at, 0.012, 0.1);
        g.connect(side);
        chirp(at, 0.1, ['sine', low, low * (i % 2 ? 0.75 : 1.4)], g);
      }
    },
    frog(_, t) {
      for (const at of [t, t + 2 * STEP_TIME]) {
        const f = filter('bandpass', 620, 5);
        f.connect(shape(0.4, at, 0.01, 0.13)).connect(bus.dry);
        osc('sawtooth', 62, [at, 0.14], f);
      }
    },
    /* Disparo de película de marcianos */
    laser(_, t) {
      for (let i = 0; i < 4; i++) {
        const at = t + 2 * i * STEP_TIME,
          g = shape(0.17 * (1 - 0.18 * i), at, 0.003, 0.2);
        g.connect(bus.send);
        chirp(at, 0.2, ['square', 2400, 180], g);
      }
    },
    /* Golpe al muelle del amplificador */
    boing(_, t) {
      for (let i = 0; i < 5; i++) {
        const at = t + i * 0.055,
          g = shape(0.34 * 0.75 ** i, at, 0.002, 0.09);
        g.connect(bus.send);
        g.connect(gain(0.6, bus.dry));
        chirp(at, 0.09, ['sine', 1700 - 140 * i, 240], g);
      }
    },
    /* El eco se realimenta casi hasta desbocarse y vuelve */
    dub({ len }, t) {
      const time = len * STEP_TIME,
        { gain: level } = bus.feedback;
      level.setValueAtTime(0.42, t);
      level.linearRampToValueAtTime(0.74, t + time * 0.6);
      level.setValueAtTime(0.74, t + time * 0.85);
      level.linearRampToValueAtTime(0.42, t + time);
    },
  };
}
export function makeJungle(ctx, tools, out, hiss) {
  const bus = makeBus(ctx, out, tools),
    shelf = makeShelf(ctx);
  return {
    ...makeGuitars(ctx, tools, bus, shelf),
    ...makeKeys(tools, bus),
    ...makeBass(tools, bus),
    ...makePercussion(ctx, tools, bus, { hiss, shelf }),
    ...makeEffects(ctx, tools, bus),
  };
}
