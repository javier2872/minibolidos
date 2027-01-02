import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { loadTrack, makeTune } from '../../src/cars.js';
import { CARS, COSTS, CUP_RACES, KEYS_BONUS, NO_UPGRADES, STEP, UPGRADES, rng } from '../../src/config.js';
import { award, carOf, garageOf, loadCup, newCup, refund, standings, undoUpgrades, upgrade } from '../../src/cup.js';
import { tick, touchItems } from '../../src/physics.js';
import { game, store } from '../../src/state.js';
import { TRACKS } from '../../src/tracks.js';

const saved = new Map();
store.get = k => saved.get(k) ?? null;
store.set = (k, v) => saved.set(k, String(v));
const order = (whos, keys = 0) => whos.map(who => ({ who, keys }));

beforeEach(() => {
  saved.clear();
  game.cup = newCup();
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
  award(order([3, 0, 1, 2], 4));
  assert.deepEqual(game.cup.points, [6, 4, 2, 10]);
  assert.equal(game.cup.keys, 6);
  assert.equal(game.cup.race, 1);
});

test('a igualdad de puntos va delante el mejor de la última carrera', () => {
  award(order([0, 1, 2, 3]));
  award(order([1, 0, 2, 3]));
  assert.deepEqual(
    standings().map(e => e.who),
    [1, 0, 2, 3],
  );
});

test('el guardado se recupera igual y desaparece al terminar', () => {
  award(order([0, 1, 2, 3]));
  assert.deepEqual(loadCup(), game.cup);
  while (game.cup.race < CUP_RACES) award(order([0, 1, 2, 3]));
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
    { ...good, rivals: [] },
    { ...good, rivals: [{ keys: 0, up: NO_UPGRADES, bought: [9] }, ...good.rivals.slice(1)] },
    { ...good, rivals: good.rivals.map(r => ({ ...r, keys: -3 })) },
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

const value = ({ keys, up }) => keys + up.reduce((sum, n) => sum + COSTS.slice(0, n).reduce((a, b) => a + b, 0), 0);

test('los rivales cobran sus llaves y las gastan en mejoras hasta donde llegan', () => {
  const all = order([3, 0, 1, 2]);
  all.forEach((c, i) => (c.keys = 3 * i));
  award(all);
  all.forEach((c, i) => assert.equal(value(garageOf(c.who)), 3 * i + KEYS_BONUS[i]));
  for (const who of [1, 2, 3]) {
    const { keys, up, bought } = garageOf(who);
    assert.equal(
      up.reduce((a, b) => a + b),
      bought.length,
    );
    assert.ok(keys < COSTS[Math.min(...up)], 'no se guarda lo que ya le llega para comprar');
    const { base } = CARS[carOf(who)];
    if (bought.length) assert.equal(base[bought[0]], Math.min(...base));
  }
  assert.deepEqual(game.cup.up, NO_UPGRADES, 'las tuyas las decides tú');
});

test('con todo al máximo el rival deja de comprar', () => {
  for (const r of game.cup.rivals) r.keys = 5000;
  award(order([0, 1, 2, 3]));
  for (const r of game.cup.rivals) assert.ok(r.up.every(n => n === COSTS.length));
});

test('lo que compra un rival se nota en su coche', () => {
  loadTrack(0);
  const slow = game.track.cars.find(c => c.who === 1).tune;
  game.cup.rivals[0].up = [4, 4, 4, 4, 4, 4];
  loadTrack(0);
  const fast = game.track.cars.find(c => c.who === 1).tune;
  assert.ok(fast.gas / fast.drag > slow.gas / slow.drag && fast.grip > slow.grip);
});

test('la llave es de quien la coge, y cambia de sitio para todos', () => {
  loadTrack(0);
  const rival = game.track.cars.find(c => c.who === 2),
    key = game.track.items.find(i => i.type === 'wrench'),
    { x, y, idx } = key;
  Object.assign(rival, { x, y, idx });
  touchItems(rival);
  assert.equal(rival.keys, 1);
  assert.equal(game.track.me.keys, 0);
  assert.ok(key.wait > 0 && (key.x !== x || key.y !== y));
});

/* Llaves que se cogen entre todos en una carrera; con semilla, sale siempre la misma */
function keysTaken(id, seed) {
  Math.random = rng(seed);
  loadTrack(id);
  Object.assign(game, { state: 'race', count: 0 });
  for (let i = 0; i < 200 / STEP && game.track.cars.some(c => !c.done); i++) tick(STEP);
  return game.track.cars.reduce((n, c) => n + c.keys, 0);
}
test('los rivales van a por las llaves y cogen alguna en cada carrera', t => {
  const { random } = Math;
  t.after(() => (Math.random = random));
  for (const id of [0, 5, 10, 15]) {
    const taken = [1, 2, 3, 4, 5, 6].map(seed => keysTaken(id, seed)),
      mean = taken.reduce((a, b) => a + b) / taken.length;
    assert.ok(Math.min(...taken) >= 1 && mean >= 3 && Math.max(...taken) <= 40, `${TRACKS[id].name}: ${taken}`);
  }
});

test('un campeonato guardado de antes, sin rivales, sigue valiendo y no los deja atrás', () => {
  const { rivals, ...old } = { ...newCup(), race: 5 };
  assert.equal(rivals.length, 3);
  store.set('cup', JSON.stringify(old));
  const cup = loadCup();
  assert.equal(cup.race, 5);
  for (const r of cup.rivals) assert.equal(value(r), 20);
});

test('deshacer devuelve lo que costó cada compra y no toca las mejoras de carreras anteriores', () => {
  Object.assign(game.cup, { keys: 20, up: [1, 2, 0, 0, 0, 0] });
  for (const i of [0, 0, 2]) assert.ok(upgrade(i));
  assert.deepEqual([game.cup.up, game.cup.keys], [[3, 2, 1, 0, 0, 0], 20 - COSTS[1] - COSTS[2] - COSTS[0]]);
  assert.equal(refund(game.cup), COSTS[1] + COSTS[2] + COSTS[0]);
  undoUpgrades();
  assert.deepEqual([game.cup.up, game.cup.keys, refund(game.cup)], [[1, 2, 0, 0, 0, 0], 20, 0]);
  undoUpgrades();
  assert.equal(game.cup.keys, 20, 'repetirlo no regala llaves');
});

test('una compra que no se puede pagar no entra en lo que se deshace', () => {
  game.cup.keys = COSTS[0] - 1;
  assert.equal(upgrade(0), false);
  assert.equal(refund(game.cup), 0);
});

test('se puede deshacer tras cerrar y volver, pero no después de otra carrera', () => {
  game.cup.keys = COSTS[0];
  upgrade(3);
  game.cup = loadCup();
  assert.equal(refund(game.cup), COSTS[0]);
  award(order([0, 1, 2, 3]));
  assert.equal(refund(game.cup), 0);
  undoUpgrades();
  assert.equal(game.cup.up[3], 1);
});

test('un campeonato guardado antes de poder deshacer vale; uno con compras imposibles, no', () => {
  const { bought, ...old } = { ...newCup(), up: [1, 0, 0, 0, 0, 0] };
  assert.deepEqual(bought, []);
  store.set('cup', JSON.stringify(old));
  assert.deepEqual(loadCup().bought, []);
  for (const bad of [[0, 0], [1], [9], 'todo']) {
    store.set('cup', JSON.stringify({ ...old, bought: bad }));
    assert.equal(loadCup(), null, JSON.stringify(bad));
  }
});
