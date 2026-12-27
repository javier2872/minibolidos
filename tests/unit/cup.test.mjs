import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { makeTune } from '../../src/cars.js';
import { COSTS, CUP_RACES, NO_UPGRADES, UPGRADES } from '../../src/config.js';
import { award, loadCup, newCup, standings, upgrade } from '../../src/cup.js';
import { game, store } from '../../src/state.js';
import { TRACKS } from '../../src/tracks.js';

const saved = new Map();
store.get = k => saved.get(k) ?? null;
store.set = (k, v) => saved.set(k, String(v));
const order = whos => whos.map(who => ({ who }));

beforeEach(() => {
  saved.clear();
  game.cup = newCup();
  game.track = { keys: 0 };
});

test('un campeonato son 9 circuitos distintos, de menos a más difícil', () => {
  for (let i = 0; i < 200; i++) {
    const ids = newCup().order;
    assert.equal(new Set(ids).size, CUP_RACES);
    assert.ok(ids.every((id, k) => TRACKS[id] && (k === 0 || id > ids[k - 1])));
  }
});

test('todos los circuitos acaban saliendo', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) newCup().order.forEach(id => seen.add(id));
  assert.equal(seen.size, TRACKS.length);
});

test('los puntos y las llaves dependen del puesto', () => {
  game.track.keys = 4;
  award(2, order([3, 0, 1, 2]));
  assert.deepEqual(game.cup.points, [6, 4, 2, 10]);
  assert.equal(game.cup.keys, 6);
  assert.equal(game.cup.race, 1);
});

test('a igualdad de puntos va delante el mejor de la última carrera', () => {
  award(1, order([0, 1, 2, 3]));
  award(2, order([1, 0, 2, 3]));
  assert.deepEqual(
    standings().map(e => e.who),
    [1, 0, 2, 3],
  );
});

test('el guardado se recupera igual y desaparece al terminar', () => {
  award(1, order([0, 1, 2, 3]));
  assert.deepEqual(loadCup(), game.cup);
  while (game.cup.race < CUP_RACES) award(1, order([0, 1, 2, 3]));
  assert.equal(loadCup(), null);
});

test('un guardado dañado o manipulado se descarta', () => {
  const good = newCup();
  for (const bad of [
    '{',
    '[]',
    '5',
    '{"race":0}',
    { ...good, race: 9 },
    { ...good, level: 7 },
    { ...good, keys: -1 },
    { ...good, up: [9, 0, 0, 0, 0, 0] },
    { ...good, order: [99] },
  ]) {
    store.set('cup', typeof bad === 'string' ? bad : JSON.stringify(bad));
    assert.equal(loadCup(), null, JSON.stringify(bad));
  }
});

test('mejorar cuesta llaves y tiene tope', () => {
  game.cup.keys = 2;
  assert.equal(upgrade(0), false);
  game.cup.keys = 100;
  for (let i = 0; i < COSTS.length; i++) assert.equal(upgrade(0), true);
  assert.equal(upgrade(0), false);
  assert.equal(game.cup.keys, 100 - COSTS.reduce((a, b) => a + b));
});

test('cada mejora va en la dirección que promete', () => {
  const base = makeTune(NO_UPGRADES, 1),
    best = UPGRADES.map((_, i) =>
      makeTune(
        NO_UPGRADES.map((z, k) => (k === i ? 4 : z)),
        1,
      ),
    );
  const top = t => t.gas / t.drag;
  assert.ok(top(best[0]) > top(base));
  assert.ok(best[1].gas > base.gas && Math.abs(top(best[1]) - top(base)) < 1e-9);
  assert.ok(best[2].grip > base.grip && best[2].grass < base.grass);
  assert.ok(best[3].steer > base.steer);
  assert.ok(best[4].crash > base.crash && best[4].cone < base.cone && best[4].spin < base.spin);
  assert.ok(best[5].boost > base.boost);
});
