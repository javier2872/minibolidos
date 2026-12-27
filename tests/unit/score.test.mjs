import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAR, RACE_BARS, notesAt } from '../../src/score.js';

const all = (mode, bars) => Array.from({ length: bars * BAR }, (_, s) => notesAt(s, mode)).flat();
const SCALE = new Set([2, 4, 5, 7, 9, 10, 0]); // re menor natural

test('todas las notas están en re menor', () => {
  for (const e of [...all('race', RACE_BARS), ...all('calm', 16)])
    for (const n of e.notes ?? (e.note ? [e.note] : [])) assert.ok(SCALE.has(n % 12), `${e.on} ${n}`);
});

test('la pieza de carrera da la vuelta sin cortes', () => {
  for (let s = 0; s < 4 * BAR; s++) assert.deepEqual(notesAt(s + RACE_BARS * BAR, 'race'), notesAt(s, 'race'));
});

test('en los menús no hay batería ni bajo', () => {
  assert.deepEqual([...new Set(all('calm', 16).map(e => e.on))].sort(), ['arp', 'pad']);
});

test('la carrera tiene un respiro sin bombo y luego vuelve con todo', () => {
  const kicks = bar =>
    Array.from({ length: BAR }, (_, s) => notesAt(bar * BAR + s, 'race'))
      .flat()
      .filter(e => e.on === 'kick').length;
  assert.deepEqual([kicks(0), kicks(18), kicks(26)], [4, 0, 4]);
});
