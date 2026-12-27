/* La partitura: trance progresivo original en re menor, a 132 pulsos por minuto.
   Solo dice qué suena en cada semicorchea; los instrumentos están en band.js */
export const BPM = 132,
  STEP_TIME = 60 / BPM / 4,
  BAR = 16;

const D = { root: 38, notes: [62, 65, 69] },
  Bb = { root: 46, notes: [58, 62, 65] },
  G = { root: 43, notes: [58, 62, 67] };
const C = { root: 36, notes: [60, 64, 67] },
  A = { root: 45, notes: [57, 60, 64] };
const CHORDS = [D, D, Bb, Bb, G, G, C, A]; // un acorde por compás, vuelta de 8
const ARP = [0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 5, 2, 4, 1, 3, 5];
// melodía de 8 compases: [semicorchea, nota, duración]
const LEAD = [
  [0, 69, 6],
  [6, 72, 2],
  [8, 74, 8],
  [20, 72, 4],
  [24, 69, 8],
  [32, 70, 6],
  [38, 69, 2],
  [40, 65, 10],
  [52, 67, 4],
  [56, 69, 8],
  [64, 70, 6],
  [70, 74, 2],
  [72, 77, 8],
  [84, 74, 4],
  [88, 70, 8],
  [96, 72, 6],
  [102, 76, 2],
  [104, 79, 8],
  [112, 76, 6],
  [118, 72, 2],
  [120, 69, 8],
];
/* Partes de la carrera, en compases. open: cuánto se abre el filtro del arpegio, de principio a fin */
const PARTS = [
  { bars: 8, kick: true, bass: true, open: [0.15, 0.55] },
  { bars: 8, kick: true, bass: true, hats: true, pad: true, open: [0.55, 0.8] },
  { bars: 8, pad: true, lead: true, rise: true, open: [0.2, 1] },
  { bars: 16, kick: true, bass: true, hats: true, pad: true, lead: true, open: [0.8, 1] },
  { bars: 8, kick: true, bass: true, hats: true, open: [0.9, 0.4] },
];
const CALM = { bars: 16, pad: true, soft: true, open: [0.12, 0.3] };
export const RACE_BARS = PARTS.reduce((n, p) => n + p.bars, 0);

function partAt(bar) {
  let from = 0;
  for (const p of PARTS) {
    if (bar < from + p.bars) return { part: p, at: bar - from };
    from += p.bars;
  }
  throw new Error(`compás fuera de la pieza: ${bar}`);
}
const chordTone = (chord, i) => chord.notes[i % 3] + 12 * Math.floor(i / 3);

function drums(part, s) {
  const out = [];
  if (part.kick && s % 4 === 0) out.push({ on: 'kick' });
  if (part.hats && s % 4 === 2) out.push({ on: 'hat', vol: 1 });
  if (part.hats && s % 2 === 1) out.push({ on: 'hat', vol: 0.3 });
  if (part.hats && s % 8 === 4) out.push({ on: 'clap' });
  return out;
}
function harmony(part, chord, s) {
  const out = [];
  if (part.bass && s % 4 !== 0) out.push({ on: 'bass', note: chord.root, vol: s % 4 === 2 ? 1 : 0.75 });
  if (part.pad && s === 0) out.push({ on: 'pad', notes: chord.notes, len: BAR });
  return out;
}
/* open: apertura del filtro en este momento */
function arpeggio(part, chord, s, open) {
  if (part.soft && s % 2 === 1) return [];
  return [{ on: 'arp', note: chordTone(chord, ARP[s]) + 12, vol: s % 4 === 0 ? 1 : 0.7, open }];
}
/** @returns {Array<any>} */
const melody = (at, s) => LEAD.filter(([when]) => when === (at % 8) * BAR + s).map(([, note, len]) => ({ on: 'lead', note, len }));

/* Lo que empieza a sonar en una semicorchea. mode: 'race' o 'calm' (menús) */
export function notesAt(step, mode) {
  const bar = Math.floor(step / BAR),
    s = step % BAR;
  const { part, at } = mode === 'race' ? partAt(bar % RACE_BARS) : { part: CALM, at: bar % CALM.bars };
  const chord = CHORDS[at % 8],
    open = part.open[0] + ((part.open[1] - part.open[0]) * (at + s / BAR)) / part.bars;
  /** @type {Array<any>} */
  const out = [...drums(part, s), ...harmony(part, chord, s), ...arpeggio(part, chord, s, open)];
  if (part.lead) out.push(...melody(at, s));
  if (part.rise && at === part.bars - 4 && s === 0) out.push({ on: 'rise', len: 4 * BAR });
  return out;
}
