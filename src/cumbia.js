import { BAR, LOOP, marksAt } from './meter.js';

/* Montaje de los temas de cumbia selvática: percusión y bajo de cumbia, guitarra y una respuesta, con el trance por debajo.
   La primera estrofa es la guitarra (voice) y la segunda, quien le contesta (back) */

/* perc: güiro, congas y timbales; reply: volumen de la respuesta; from: compás de la vuelta de acordes en que empieza */
export const CUMBIA = [
  { bars: 2, perc: true, organ: true, jungle: true },
  { bars: 8, kick: true, perc: true, bell: true, organ: true, tumbao: true, voice: true },
  { bars: 4, voice: true, reply: 0.8, pad: true, jungle: true, dub: true }, // el viaje: sin batería y con el eco desbocado
  { bars: 4, from: 4, voice: true, pad: true, open: [0.2, 1], climb: true },
  { bars: 8, kick: true, hats: 0, perc: true, bell: true, organ: true, tumbao: true, voice: true, duet: true, reply: 1, open: [0.7, 0.9] },
];
const CONGAS = ['m--ms-m-m-lls-oo', 'm-m-s-mmm-m-s-oo', 'mm-ms-l-mm-ls-ol']; // m apagado, s palmada, o abierto, l grave

function scraper({ part, s }) {
  if (s % 4 === 0 && (part.perc || part.climb)) return [{ on: 'guiro', long: true, vol: 1 }];
  if (s % 4 > 1 && part.perc) return [{ on: 'guiro', long: false, vol: s % 4 === 2 ? 0.8 : 0.6 }];
  return [];
}
function skins({ theme, part, at, s }) {
  const hit = CONGAS[theme.conga][s];
  if (part.climb && at === 3 && s % 2 === 0) return [{ on: 'timbal', note: 66 + s }];
  if (!part.perc) return [];
  /** @type {Array<any>} */
  const out = hit === '-' ? [] : [{ on: 'conga', hit }];
  if (at % 4 === 3 && s >= 12) out.push({ on: 'timbal', note: 114 - 3 * s });
  if (at % 4 === 1 && [10, 11, 14].includes(s)) out.push({ on: 'timbal', note: 74 });
  return out;
}
function backing({ part, s, chord }) {
  const out = [];
  if (part.bell && s % 4 === 0) out.push({ on: 'bell', vol: s % 8 === 0 ? 1 : 0.6 });
  if (part.organ && s % 4 === 2) out.push({ on: 'organ', notes: chord.notes.map(n => n + 12) });
  return out;
}
/* Bajo de cumbia: fundamental larga, quinta y octava */
const TUMBAO = new Map([
  [0, [0, 3]],
  [4, [7, 1.7]],
  [6, [12, 1.7]],
]);
function tumbao({ part, s, chord }) {
  const beat = TUMBAO.get(s % 8);
  return part.tumbao && beat ? [{ on: 'tumba', note: chord.root + beat[0], len: beat[1] }] : [];
}
/* La nota del acorde que queda una tercera o más por debajo: segunda guitarra */
function below(note, { notes }) {
  let low = note - 3;
  while (!notes.some(n => (n - low) % 12 === 0)) low--;
  return low;
}
function voices({ theme, part, at, s, chord }) {
  const step = ((at + (part.from ?? 0)) % LOOP) * BAR + s,
    now = i => theme.verses[i].lead.filter(n => n.at === step);
  const out = [];
  if (part.voice) for (const { note, len } of now(0)) out.push({ on: theme.voice, note, len, vol: 1 });
  if (part.duet && theme.voice === 'guitar')
    for (const { note, len } of now(0)) if (len > 1) out.push({ on: 'guitar', note: below(note, chord), len, vol: 0.4 });
  if (part.reply) for (const { note, len } of now(1)) out.push({ on: theme.back, note, len, vol: part.reply });
  return out;
}
/* Coches, animales de la selva y efectos */
const MARKS = [
  { every: 2, bar: 1, s: 7, needs: 'kick', make: () => ({ on: 'pop', vol: 1.6 }) },
  { every: 4, bar: 3, s: 12, needs: 'kick', make: () => ({ on: 'skid', len: 4, vol: 1.8 }) },
  { every: 8, bar: 3, s: 2, needs: 'kick', make: root => ({ on: 'pass', note: root + 12, vol: 1.8 }) },
  { every: 4, bar: 0, s: 0, needs: 'climb', make: root => ({ on: 'gears', note: root, len: 4 * BAR }) },
  { every: 4, bar: 0, s: 0, needs: 'climb', make: () => ({ on: 'rise', len: 4 * BAR }) },
  { every: 2, bar: 0, s: 5, needs: 'jungle', make: (_, at) => ({ on: 'bird', kind: at }) },
  { every: 2, bar: 1, s: 0, needs: 'jungle', make: () => ({ on: 'frog' }) },
  { every: 2, bar: 1, s: 8, needs: 'jungle', make: () => ({ on: 'laser' }) },
  { every: 4, bar: 0, s: 0, needs: 'dub', make: () => ({ on: 'dub', len: 4 * BAR }) },
  { every: 8, bar: 0, s: 0, needs: 'voice', make: () => ({ on: 'boing' }) },
];
/* Un acorde al revés que lleva a la parte siguiente */
const swell = ({ theme, part, at, s }) =>
  s === 0 && at === part.bars - 1 && !part.climb ? [{ on: 'reverse', notes: theme.verses[0].chords[0].notes }] : [];

export const CUMBIA_LAYERS = [scraper, skins, backing, tumbao, voices, swell, now => marksAt(MARKS, now)];
