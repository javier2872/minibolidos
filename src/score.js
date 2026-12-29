import { MENU, SONGS } from './songs.js';

/* La partitura: monta cada tema de songs.js por partes. Solo dice qué suena en cada semicorchea;
   los instrumentos están en band.js y carband.js */
export const BPM = 132, // pulsos por minuto, los mismos en todos los temas: así se pasa de uno a otro sin saltos
  STEP_TIME = 60 / BPM / 4,
  BAR = 16,
  LOOP = 8; // compases de cada vuelta de acordes

/* --- Lectura de los temas --- */
const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/* 'F#m' → bajo grave y las tres notas del acorde, recogidas en la misma octava para que no den saltos */
function readChord(text) {
  const [, letter, sign, kind] = /^([A-G])([#b]?)(m|dim)?$/.exec(text),
    pitch = LETTERS[letter] + (sign === '#' ? 1 : 0) - (sign === 'b' ? 1 : 0);
  const steps = { m: [0, 3, 7], dim: [0, 3, 6] }[kind] ?? [0, 4, 7],
    fold = (note, low) => low + ((((note - low) % 12) + 12) % 12);
  return { root: fold(pitch, 35), notes: steps.map(s => fold(pitch + s, 56)).sort((a, b) => a - b) };
}
/* Dos acordes por compás */
const readChords = text =>
  text.split(' ').flatMap(bar => {
    const [a, b = a] = bar.split('-');
    return [readChord(a), readChord(b)];
  });
function readLead(text, { root, scale }) {
  const pitch = n => (scale ? root + scale[(n - 1) % 7] + 12 * Math.floor((n - 1) / 7) : n);
  let at = 0;
  return text.split(' ').flatMap(word => {
    const [n, len] = word.split(':'),
      from = at;
    at += Number(len);
    return n === 'r' ? [] : [{ at: from, note: pitch(Number(n)), len: Number(len) }];
  });
}
/* Cada tema tiene dos estrofas; si no hay segunda, repite la primera */
function readSong(song) {
  const first = { chords: readChords(song.chords), lead: readLead(song.lead, song) };
  const second = song.more ? { chords: readChords(song.moreChords ?? song.chords), lead: readLead(song.more, song) } : first;
  return { ...song, verses: [first, second] };
}

/* --- Patrones de 16 semicorcheas --- */
const BASS = ['-xXx-xXx-xXx-xXx', '--X---X---X-x-X-', '-xx--xx--xx--xXo', '-xXo-xXo-xXo-xXo']; // x flojo, X fuerte, o una octava arriba
const ARPS = [
  [0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 5, 2, 4, 1, 3, 5],
  [0, 3, 1, 4, 2, 5, 1, 4, 0, 3, 1, 4, 2, 5, 4, 3],
  [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3],
  [3, null, 0, 3, null, 1, 4, null, 3, null, 0, 3, null, 2, 5, null],
  [5, 4, 3, 2, 1, 0, 5, 4, 3, 2, 1, 0, 5, 4, 3, 2],
];
/* Percusión de taller, en semicorcheas de una vuelta de dos compases: petardeo del escape y llave de carraca */
const GROOVES = [
  { pop: [7, 10, 23, 26, 31], ratchet: [14] },
  { pop: [3, 11, 19, 27, 30], ratchet: [6, 22] },
  { pop: [6, 9, 22, 25, 28], ratchet: [15, 30] },
];

/* --- Partes ---
   verse: qué estrofa; lead: si suena la melodía; open: cuánto se abre el filtro del arpegio, de principio a fin;
   gears: compás en que empieza la subida de marchas (dura cuatro) */
const INTRO = { bars: 8, verse: 0, kick: true, bass: true, hats: 4, open: [0.2, 0.6] },
  CLIMB = { bars: 8, verse: 0, pad: true, lead: true, gears: 4, open: [0.2, 1] },
  RUN = { bars: 16, verse: 0, kick: true, bass: true, hats: 0, pad: true, lead: true, open: [0.8, 1] },
  BREATH = { ...CLIMB, verse: 1 },
  RUN2 = { ...RUN, verse: 1 },
  STREET = { bars: 8, verse: 0, kick: true, bass: true, hats: 0, open: [0.9, 0.4] },
  TIPTOE = { bars: 8, verse: 0, kick: true, lead: true, hats: 6, open: [0.1, 0.2] };
const FORMS = [
  [INTRO, CLIMB, RUN, STREET, BREATH, RUN2],
  [INTRO, RUN, BREATH, RUN2, STREET],
  [STREET, CLIMB, RUN, BREATH, RUN2],
  [{ ...INTRO, bars: 4 }, CLIMB, RUN, BREATH, RUN2, STREET], // las clásicas: la melodía conocida llega antes
  [TIPTOE, { ...INTRO, bars: 8, lead: true }, RUN, BREATH, RUN2],
];
const CALM = [{ bars: 16, verse: 0, pad: true, pluck: true, soft: true, open: [0.15, 0.35] }];
const lengthOf = form => form.reduce((n, p) => n + p.bars, 0);
export const barsOf = id => lengthOf(id === 'menu' ? CALM : FORMS[SONGS[id].form]);
/** @type {Map<any, any>} */
const THEMES = new Map(SONGS.map((song, id) => [id, { ...readSong(song), parts: FORMS[song.form] }]));
THEMES.set('menu', { ...readSong(MENU), bass: 0, arp: 0, groove: 0, parts: CALM });
export const themeOf = id => THEMES.get(id);

function partAt(parts, bar) {
  let from = 0;
  for (const p of parts) {
    if (bar < from + p.bars) return { part: p, at: bar - from };
    from += p.bars;
  }
  throw new Error(`compás fuera de la pieza: ${bar}`);
}

/* --- Qué suena. En todas: part, la parte; at, el compás dentro de ella; s, la semicorchea --- */
function drums({ part, at, s }) {
  const out = [];
  if (part.kick && s % 4 === 0) out.push({ on: 'kick' });
  if (!(at >= part.hats)) return out;
  if (s % 4 === 2) out.push({ on: 'hat', vol: 1 });
  if (s % 2 === 1) out.push({ on: 'hat', vol: 0.25 });
  if (s % 8 === 4) out.push({ on: 'clap' }, { on: 'door' });
  return out;
}
function bass({ theme, part, s, chord }) {
  const kind = BASS[theme.bass][s];
  if (!part.bass || kind === '-') return [];
  return [{ on: 'bass', note: chord.root + (kind === 'o' ? 12 : 0), vol: kind === 'X' ? 1 : 0.75 }];
}
function pads({ part, s, chord, whole }) {
  if (!part.pad || s % (whole ? BAR : BAR / 2) !== 0) return [];
  return [{ on: 'pad', notes: chord.notes, len: whole ? BAR : BAR / 2 }];
}
function arpeggio({ theme, part, at, s, chord }) {
  const i = ARPS[theme.arp][s];
  if (i === null || (part.soft && s % 2 === 1)) return [];
  const open = part.open[0] + ((part.open[1] - part.open[0]) * (at + s / BAR)) / part.bars;
  return [{ on: 'arp', note: chord.notes[i % 3] + 12 * Math.floor(i / 3) + 12, vol: s % 4 === 0 ? 0.9 : 0.6, open }];
}
/* Las notas de una semicorchea van punteadas: sostenidas se amontonarían */
function melody({ part, at, s, verse }) {
  if (!part.lead && !part.pluck) return [];
  return verse.lead
    .filter(n => n.at === (at % LOOP) * BAR + s)
    .map(({ note, len }) =>
      part.pluck || len === 1 ? { on: 'arp', note, vol: part.pluck ? 0.7 : 1.4, open: 0.7 } : { on: 'lead', note, len },
    );
}
/* Marcas de los coches: cada `every` compases, en el compás `bar` y la semicorchea `s`; needs, lo que debe tener la parte */
const STREET_MARKS = [
    { every: 4, bar: 1, s: 8, needs: 'bass', make: root => ({ on: 'rev', note: root + 12 }) },
    { every: 4, bar: 3, s: 2, needs: 'bass', make: root => ({ on: 'pass', note: root + 12, vol: 1 }) },
    { every: 4, bar: 3, s: 12, make: () => ({ on: 'skid', len: 4, vol: 0.8 }) },
  ],
  /* En los menús, el coche está en el taller: arranca, queda al ralentí y de vez en cuando pasa otro */
  PIT_MARKS = [
    { every: 16, bar: 0, s: 0, make: () => ({ on: 'start' }) },
    { every: 16, bar: 0, s: 7, make: root => ({ on: 'rev', note: root + 12 }) },
    { every: 4, bar: 2, s: 0, make: root => ({ on: 'idle', note: root, len: 2 * BAR }) },
    { every: 4, bar: 1, s: 14, make: () => ({ on: 'ratchet', vol: 0.5 }) },
    { every: 8, bar: 4, s: 2, make: root => ({ on: 'pass', note: root + 12, vol: 0.5 }) },
  ];
const marksAt = (marks, { part, at, s, chord }) =>
  marks.filter(m => at % m.every === m.bar && s === m.s && (!m.needs || part[m.needs])).map(m => m.make(chord.root));
const pitlane = now => marksAt(PIT_MARKS, now);
function street(now) {
  const { theme, part, at, s, chord } = now,
    { pop, ratchet } = GROOVES[theme.groove],
    beat = (at % 2) * BAR + s,
    out = marksAt(STREET_MARKS, now);
  if (part.kick && pop.includes(beat)) out.push({ on: 'pop', vol: 0.8 });
  if (part.kick && ratchet.includes(beat)) out.push({ on: 'ratchet', vol: 0.8 });
  if (part.gears === at && s === 0) out.push({ on: 'gears', note: chord.root, len: 4 * BAR }, { on: 'rise', len: 4 * BAR });
  return out;
}

/* Lo que empieza a sonar en una semicorchea contada desde el principio del tema. id: circuito o 'menu' */
export function notesAt(step, id) {
  const theme = THEMES.get(id),
    bar = Math.floor(step / BAR) % lengthOf(theme.parts),
    s = step % BAR;
  const { part, at } = partAt(theme.parts, bar),
    verse = theme.verses[part.verse],
    half = 2 * (at % LOOP);
  const [first, second] = [verse.chords[half], verse.chords[half + 1]],
    chord = s < BAR / 2 ? first : second,
    now = { theme, part, at, s, verse, chord, whole: first.root === second.root && first.notes.join() === second.notes.join() };
  /** @type {Array<any>} */
  const out = [drums, bass, pads, arpeggio, melody, id === 'menu' ? pitlane : street].flatMap(f => f(now));
  return out;
}

/* Lleva la cuenta de todo lo que suena. El pulso no se para nunca: al pedir otro tema se acaba el compás y entra el nuevo.
   changed avisa de que hay que cortar lo largo que quedara del anterior */
export function makeSequencer() {
  let id = null,
    step = 0,
    from = 0;
  return wanted => {
    const changed = step % BAR === 0 && wanted !== id;
    if (changed) {
      id = wanted;
      from = step;
    }
    return { id, changed, events: notesAt(step++ - from, id) };
  };
}
