import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAR, LOOP } from '../../src/meter.js';
import { barsOf, makeSequencer, notesAt, themeOf } from '../../src/score.js';
import { SONGS } from '../../src/songs.js';
import { TRACKS } from '../../src/tracks.js';

const IDS = SONGS.map((_, id) => id);
const all = (id, bars = barsOf(id)) => Array.from({ length: bars * BAR }, (_, s) => notesAt(s, id)).flat();
const kicks = (id, bar) =>
  Array.from({ length: BAR }, (_, s) => notesAt(bar * BAR + s, id))
    .flat()
    .filter(e => e.on === 'kick').length;
const CAR_SOUNDS = ['gears', 'pass', 'skid', 'pop', 'door'],
  TRANCE = ['rev', 'ratchet', 'bass', 'arp', 'pad', 'lead'],
  CUMBIA = ['guiro', 'conga', 'timbal', 'bell', 'tumba', 'organ', 'arp', 'pad', 'reverse', 'dub', 'laser', 'bird'];

test('cada circuito tiene su tema, y no hay dos iguales', () => {
  assert.equal(SONGS.length, TRACKS.length);
  assert.equal(new Set(SONGS.map(s => s.name)).size, SONGS.length);
  assert.equal(new Set(SONGS.map(s => s.lead)).size, SONGS.length);
});

test('las melodías llenan justo los 8 compases y no se pisan', () => {
  for (const id of ['menu', ...IDS])
    for (const { chords, lead } of themeOf(id).verses) {
      assert.equal(chords.length, 2 * LOOP, `${id}: acordes`);
      const end = lead.at(-1).at + lead.at(-1).len;
      assert.ok(end > LOOP * BAR - 8 && end <= LOOP * BAR, `${id}: acaba en ${end}`);
      lead.forEach((n, i) => assert.ok(i === 0 || n.at >= lead[i - 1].at + lead[i - 1].len, `${id}: nota ${i}`));
    }
});

test('las notas largas no chocan con el acorde (medio tono por encima)', () => {
  const clash = (note, chord) => chord.notes.some(c => (((note - c) % 12) + 12) % 12 === 1);
  for (const id of ['menu', ...IDS])
    for (const { chords, lead } of themeOf(id).verses)
      for (const n of lead.filter(x => x.len >= 8))
        assert.ok(!clash(n.note, chords[Math.floor(n.at / 8)]), `${id}: compás ${Math.floor(n.at / BAR)}`);
});

test('cada tema da la vuelta sin cortes', () => {
  for (const id of ['menu', ...IDS]) for (let s = 0; s < 2 * BAR; s++) assert.deepEqual(notesAt(s + barsOf(id) * BAR, id), notesAt(s, id));
});

test('todos los circuitos llevan sonidos de coche, sus instrumentos, un respiro sin bombo y ritmo desde el primer compás', () => {
  for (const id of IDS) {
    const heard = new Set(all(id).map(e => e.on));
    const { cumbia, voice, back } = SONGS[id],
      own = cumbia ? [...CUMBIA, voice, back] : TRANCE;
    for (const sound of [...CAR_SOUNDS, ...own]) assert.ok(heard.has(sound), `${SONGS[id].name}: falta ${sound}`);
    const bars = Array.from({ length: barsOf(id) }, (_, bar) => kicks(id, bar));
    if (cumbia) assert.equal(notesAt(0, id)[0].on, 'guiro', 'mientras baja el semáforo');
    assert.ok(bars.includes(0) && bars[cumbia ? 2 : 0] === 4, SONGS[id].name);
  }
});

test('en los menús no hay batería ni bajo, pero sí taller', () => {
  assert.deepEqual([...new Set(all('menu').map(e => e.on))].sort(), ['arp', 'idle', 'pad', 'pass', 'ratchet', 'rev', 'start']);
});

test('al cambiar de tema se acaba el compás y el pulso sigue', () => {
  const next = makeSequencer();
  assert.deepEqual([next('menu').changed, next('menu').changed], [true, false]);
  for (let s = 2; s < BAR; s++) assert.equal(next(4).id, 'menu', `semicorchea ${s}`);
  const first = next(4);
  assert.deepEqual([first.id, first.changed, first.events], [4, true, notesAt(0, 4)]);
  for (let s = 1; s < 3 * BAR; s++) assert.deepEqual(next(4), { id: 4, changed: false, events: notesAt(s, 4) });
  assert.equal(next(7).id, 7);
});
