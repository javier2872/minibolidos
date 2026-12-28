import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { levelsOf, loadTrack } from '../../src/cars.js';
import { CARS, COSTS, EVEN, LEVELS, NO_UPGRADES, STEP, UPGRADES } from '../../src/config.js';
import { carOf, loadCup, newCup } from '../../src/cup.js';
import { loadRun, newRun } from '../../src/elimination.js';
import { tick } from '../../src/physics.js';
import { aiControl } from '../../src/rivals.js';
import { game, store } from '../../src/state.js';
import { TRACKS } from '../../src/tracks.js';

const saved = new Map();
store.get = k => saved.get(k) ?? null;
store.set = (k, v) => saved.set(k, String(v));
beforeEach(() => {
  saved.clear();
  Object.assign(game, { car: 0, level: 1, cup: null, run: null });
});

test('ningún coche sale al máximo: todos con los mismos puntos y sitio para los cuatro niveles del taller', () => {
  for (const { base } of CARS) {
    assert.equal(base.length, UPGRADES.length);
    assert.equal(
      base.reduce((a, b) => a + b),
      EVEN * UPGRADES.length,
    );
    assert.ok(base.every(b => b >= 1 && b <= EVEN + 1 && b < COSTS.length));
  }
});

test('elijas el que elijas, los rivales llevan los otros tres', () => {
  for (game.car = 0; game.car < CARS.length; game.car++) {
    const all = [0, 1, 2, 3].map(carOf);
    assert.equal(all[0], game.car);
    assert.equal(new Set(all).size, CARS.length);
  }
});

test('el campeonato y la eliminación guardan su coche; un guardado de antes, sin coche, sigue valiendo', () => {
  game.car = 2;
  for (const [key, make, load] of [
    ['cup', newCup, loadCup],
    ['run', newRun, loadRun],
  ]) {
    const { car, ...old } = make();
    assert.equal(car, 2);
    store.set(key, JSON.stringify(old));
    assert.ok(load());
    game[key] = load();
    assert.equal(carOf(0), 0);
    game[key] = null;
    for (const bad of [9, -1, 'x']) {
      store.set(key, JSON.stringify({ ...old, car: bad }));
      assert.equal(load(), null);
    }
  }
});

test('la dificultad no cambia tu coche, solo los rivales', () => {
  const gas = LEVELS.map((_, level) => {
    game.level = level;
    loadTrack(0);
    const rival = game.track.cars.find(c => c.who === 1);
    return [game.track.me.tune.gas, rival.tune.gas];
  });
  assert.ok(gas[0][0] === gas[1][0] && gas[1][0] === gas[2][0]);
  assert.ok(gas[0][1] < gas[1][1] && gas[1][1] < gas[2][1]);
});

test('en carrera suelta el coche corre igual que en el campeonato sin mejoras', () => {
  loadTrack(0);
  const { tune } = game.track.me;
  game.cup = newCup();
  loadTrack(0);
  assert.deepEqual(game.track.me.tune, tune);
});

test('los cuatro coches están equilibrados: menos de un 3 % de diferencia en los 19 circuitos', () => {
  const total = CARS.map((_, car) => {
    game.car = car;
    let sum = 0;
    for (let id = 0; id < TRACKS.length; id++) {
      loadTrack(id);
      const { me } = game.track;
      Object.assign(game, { state: 'race', count: 0, control: () => aiControl(me), onFinish: () => (game.state = 'over') });
      me.human = true;
      game.track.cars = [me];
      for (let i = 0; i < 120 * 200 && game.state === 'race'; i++) tick(STEP);
      assert.ok(me.done, `${CARS[car].name} no termina ${TRACKS[id].name}`);
      sum += me.done;
    }
    return sum;
  });
  assert.ok(Math.max(...total) / Math.min(...total) < 1.03, total.map(t => t.toFixed(1)).join());
});

test('cada nivel comprado suma lo mismo en cualquier coche', () => {
  CARS.forEach(({ base }, car) =>
    assert.deepEqual(
      levelsOf(car, NO_UPGRADES),
      base.map(b => b - EVEN),
    ),
  );
  assert.equal(levelsOf(3, [4, 0, 0, 0, 0, 0])[0], 5);
});
