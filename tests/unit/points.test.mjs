import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { loadTrack } from '../../src/cars.js';
import { HALF, LAPS, STEP } from '../../src/config.js';
import { loadRun, newRun, passRound, saveRun } from '../../src/elimination.js';
import { tick } from '../../src/physics.js';
import { PRIZES, addPoints, bestPoints, newTally, pointsOf, runPoints, signed, total } from '../../src/points.js';
import { game, store } from '../../src/state.js';

const kept = new Map();
store.get = key => kept.get(key) ?? null;
store.set = (key, value) => kept.set(key, String(value));
let shown = [];
beforeEach(() => {
  kept.clear();
  shown = [];
  Object.assign(game, { car: 0, level: 0, cup: null, state: 'race', count: 0, control: () => ({ steer: 0, gas: false, brake: false }) });
  Object.assign(game, {
    onSound() {},
    onBeep() {},
    onPick() {},
    onFinish() {},
    onPoints: (what, points, instead) => shown.push(instead ? [what, points, instead] : [what, points]),
  });
  game.run = newRun();
  loadTrack(0);
  game.track.me.human = true;
});
const put = (car, idx, off = 0) => {
  const p = game.track.pts[idx];
  Object.assign(car, { idx, x: p.x + p.nx * off, y: p.y + p.ny * off, ang: p.ang, vx: 0, vy: 0, safe: 0 });
};
/* Tu coche cruza la meta al acabar la vuelta; rival: por dónde va el primero de los otros, en vueltas */
function crossLine(lap, rival) {
  const { me, cars, pts } = game.track,
    n = pts.length;
  for (const c of cars) put(c, 20);
  cars.forEach(c => (c.prog = Math.round(rival * n)));
  put(me, n - 1);
  Object.assign(me, { prog: lap * n - 1, laps: lap - 1, vx: 300 * Math.cos(me.ang), vy: 300 * Math.sin(me.ang) });
  for (let i = 0; i < 0.3 / STEP && me.laps < lap; i++) tick(STEP);
  assert.equal(me.laps, lap);
}

test('acabar la vuelta en cabeza y sin salirse da puntos; por detrás, solo la vuelta limpia', () => {
  crossLine(1, 0.5);
  assert.deepEqual(shown, [
    ['En cabeza', PRIZES.lead],
    ['Vuelta limpia', PRIZES.clean],
  ]);
  shown = [];
  crossLine(2, 2.5);
  assert.deepEqual(shown, [['Vuelta limpia', PRIZES.clean]]);
  assert.deepEqual([game.tally.lead, game.tally.clean], [1, 2]);
});

test('salirse resta una vez y estropea solo esa vuelta; pisar el piano no cuenta', () => {
  const { me } = game.track;
  put(me, 20, HALF + 4);
  tick(STEP);
  assert.equal(game.tally.dirty, false);
  put(me, 20, HALF + 20);
  tick(STEP);
  tick(STEP);
  assert.deepEqual(shown, [['Fuera', PRIZES.out]]);
  assert.equal(runPoints(), PRIZES.out);
  crossLine(1, 0.5);
  assert.equal(game.tally.clean, 0);
  crossLine(2, 0.5);
  assert.equal(game.tally.clean, 1);
});

test('para que una salida reste otra vez hay que volver antes a la pista', () => {
  const { me } = game.track;
  for (const off of [HALF + 20, HALF + 4, HALF + 20]) {
    put(me, 20, off);
    tick(STEP);
  }
  assert.equal(game.tally.outs, 1);
  put(me, 20);
  tick(STEP);
  put(me, 20, HALF + 20);
  tick(STEP);
  assert.deepEqual([game.tally.outs, runPoints()], [2, 2 * PRIZES.out]);
});

test('el helicóptero resta y sustituye a la salida que lo ha traído, no a las anteriores', () => {
  const { me } = game.track,
    p = game.track.pts[20];
  put(me, 20, HALF + 20);
  tick(STEP);
  put(me, 20);
  tick(STEP);
  put(me, 20, HALF + 20);
  tick(STEP);
  put(me, 20, HALF + 28);
  Object.assign(me, { vx: p.nx * 500, vy: p.ny * 500 });
  for (let i = 0; i < 0.5 / STEP; i++) tick(STEP);
  assert.ok(me.wreck);
  assert.deepEqual([game.tally.outs, game.tally.lifts], [1, 1]);
  assert.deepEqual(shown.at(-1), ['Helicóptero', PRIZES.lift, true]);
  assert.equal(runPoints(), PRIZES.out + PRIZES.lift);
});

test('un choque también estropea la vuelta; el de un rival, no', () => {
  const { me, cars } = game.track,
    rival = cars.find(c => c.who === 1),
    ram = car => {
      put(car, 20, HALF + 28);
      const p = game.track.pts[20];
      Object.assign(car, { vx: p.nx * 500, vy: p.ny * 500 });
      tick(STEP);
      tick(STEP);
      assert.ok(car.wreck);
    };
  game.track.cars = [me, rival];
  put(me, 60);
  ram(rival);
  assert.equal(game.tally.dirty, false);
  ram(me);
  assert.equal(game.tally.dirty, true);
});

test('el desglose: todo multiplicado por la dificultad, y los obstáculos solo si se gana', () => {
  const tally = { ...newTally(), lead: 2, clean: LAPS };
  game.run.round = 4;
  const easy = total(pointsOf(tally, true));
  assert.equal(easy, 500 + 200 + 300 + 200 + 80);
  game.run.level = 1;
  assert.equal(total(pointsOf(tally, true)), 1.5 * easy);
  game.run.level = 2;
  assert.equal(total(pointsOf(tally, true)), 2 * easy);
  assert.equal(total(pointsOf(tally, false)), 2 * (200 + 300 + 200));
  assert.deepEqual(pointsOf({ ...newTally(), dirty: true }, false), []);
  const bad = pointsOf({ ...newTally(), outs: 2, lifts: 1 }, false);
  assert.deepEqual(bad, [
    ['Salidas de pista: 2', 2 * 2 * PRIZES.out],
    ['Helicópteros: 1', 2 * PRIZES.lift],
  ]);
  assert.deepEqual([signed(-1500), signed(75)], ['−1.500', '+75']);
});

test('los puntos se suman de un circuito a otro, se guardan y quedan de récord aunque te eliminen', () => {
  game.tally = { ...newTally(), lead: 1, clean: 1 };
  assert.equal(runPoints(), 200);
  assert.deepEqual([addPoints(true).record, game.run.points, bestPoints()], [true, 700, 700]);
  passRound(1);
  assert.equal(loadRun().points, 700);
  game.tally = { ...newTally(), lead: 1, dirty: true };
  addPoints(false);
  passRound(2);
  assert.deepEqual([loadRun(), bestPoints()], [null, 800]);
  game.run = newRun();
  game.tally = { ...newTally(), lead: 1 };
  assert.deepEqual([addPoints(false).record, bestPoints()], [false, 800]);
});

test('la eliminación puede ir en negativo: se guarda así y no es récord', () => {
  game.tally = { ...newTally(), lifts: 5 };
  assert.deepEqual([addPoints(true).record, game.run.points, bestPoints()], [false, -250, 0]);
  passRound(1);
  assert.equal(loadRun().points, -250);
});

test('una eliminación guardada de antes, sin puntos, sigue valiendo; con puntos imposibles, no', () => {
  const { points, ...old } = { ...newRun(), round: 2 };
  assert.equal(points, 0);
  saveRun(old);
  assert.deepEqual([loadRun().round, loadRun().points], [2, 0]);
  for (const bad of [-1e8, 1e8, 1.5, 'muchos']) {
    saveRun({ ...old, points: bad });
    assert.equal(loadRun(), null, String(bad));
  }
});

test('fuera de la eliminación no hay puntos', () => {
  game.run = null;
  crossLine(1, 0.5);
  put(game.track.me, 20, HALF + 20);
  tick(STEP);
  assert.deepEqual(shown, []);
});
