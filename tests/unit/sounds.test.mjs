import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { loadTrack } from '../../src/cars.js';
import { CRASH, HALF, LAPS, START, STEP } from '../../src/config.js';
import { heliAt, pitchOf } from '../../src/effects.js';
import { lampsAt } from '../../src/signals.js';
import { tick, touchItems } from '../../src/physics.js';
import { game } from '../../src/state.js';
import { TRACKS } from '../../src/tracks.js';

let heard = [];
/* Tu coche solo en la pista, parado en el punto idx */
function alone(id, idx) {
  loadTrack(id);
  const { me } = game.track;
  put(me, idx);
  me.human = true;
  game.track.cars = [me];
  return me;
}
function put(car, idx) {
  const p = game.track.pts[idx];
  Object.assign(car, { idx, prog: idx, x: p.x, y: p.y, ang: p.ang, vx: 0, vy: 0, safe: 0 });
}
const run = seconds => {
  for (let i = 0; i < seconds / STEP; i++) tick(STEP);
};
/* Lanza el coche hacia fuera de la pista, ya pegado al borde */
function aside(car, speed) {
  const p = game.track.pts[car.idx];
  Object.assign(car, { x: p.x + p.nx * (HALF + 28), y: p.y + p.ny * (HALF + 28), vx: p.nx * speed, vy: p.ny * speed });
}
beforeEach(() => {
  heard = [];
  Object.assign(game, {
    cup: null,
    run: null,
    state: 'race',
    count: 0,
    control: () => ({ steer: 0, gas: false, brake: false }),
    onFinish() {},
  });
  game.onSound = name => heard.push(name);
});

test('un choque fuerte suena a chapa y, al llegar el helicóptero, a coche que cae', () => {
  const me = alone(0, 20);
  aside(me, 400);
  run(CRASH.drop - 0.2);
  assert.deepEqual(heard, ['crash']);
  run(CRASH.end);
  assert.deepEqual(heard, ['crash', 'drop']);
});

test('un roce suena a golpe, y apoyarse en el borde no suena', () => {
  aside(alone(0, 20), 110);
  run(0.3);
  assert.deepEqual(heard, ['bump']);
  heard = [];
  aside(alone(0, 20), 20);
  run(0.3);
  assert.deepEqual(heard, []);
});

test('caer en un agujero no suena a chapa', () => {
  const id = TRACKS.findIndex(t => t.items.some(i => i[0] === 'hole')),
    me = alone(id, 0),
    hole = game.track.items.find(i => i.type === 'hole');
  put(me, hole.idx);
  Object.assign(me, { x: hole.x, y: hole.y });
  tick(STEP);
  assert.deepEqual(heard, ['fall']);
});

test('resbalar en el aceite hace chirriar las ruedas', () => {
  const me = alone(0, 0),
    oil = game.track.items.find(i => i.type === 'oil');
  Object.assign(me, { idx: oil.idx, x: oil.x, y: oil.y, safe: 0 });
  touchItems(me);
  assert.deepEqual(heard, ['skid']);
});

test('la última vuelta avisa una sola vez, al empezarla', () => {
  const me = alone(0, 5),
    n = game.track.pts.length;
  for (let lap = 1; lap < LAPS; lap++) {
    put(me, n - 1);
    me.prog = lap * n - 1;
    me.laps = lap - 1;
    me.vx = 300 * Math.cos(me.ang);
    me.vy = 300 * Math.sin(me.ang);
    run(0.3);
    assert.equal(me.laps, lap);
    assert.deepEqual(heard, lap === LAPS - 1 ? ['lastLap'] : [], `vuelta ${lap}`);
  }
});

test('lo que les pasa a los rivales no suena', () => {
  loadTrack(0);
  const rival = game.track.cars.find(c => c.who === 1);
  game.track.cars = [rival];
  put(rival, 20);
  aside(rival, 400);
  run(3);
  assert.deepEqual(heard, []);
});

test('el motor sube dentro de cada marcha, baja al cambiar y aguanta velocidades de turbo', () => {
  for (const [low, high] of [
    [10, 94],
    [96, 179],
    [181, 269],
    [271, 399],
  ])
    assert.ok(pitchOf(high, true) > pitchOf(low, true) + 30, `${low}-${high}`);
  for (const change of [95, 180, 270]) assert.ok(pitchOf(change + 1, true) < pitchOf(change - 1, true) - 30, `cambio a ${change}`);
  for (const fast of [400, 537, 900]) assert.ok(pitchOf(fast, true) >= pitchOf(399, true) - 1 && pitchOf(fast, true) < 250, String(fast));
  assert.ok(pitchOf(0, true) > pitchOf(0, false), 'parado se puede acelerar en vacío');
});

test('el helicóptero llega por un lado, suelta el coche encima y se va por el otro', () => {
  const [start, over, end] = [heliAt(0), heliAt(CRASH.drop - 0.01), heliAt(CRASH.end)];
  assert.ok(start.vol < 0.05 && start.side < -0.5);
  assert.deepEqual([over.vol, Math.abs(over.side)], [1, 0]);
  assert.ok(end.vol < 0.05 && end.side > 0.5);
});

test('la salida: una luz con su pitido por segundo, y nadie se mueve hasta la verde', () => {
  loadTrack(0);
  const { cars } = game.track,
    was = cars.map(c => c.x),
    seen = [];
  game.count = START;
  game.onSound = name => seen.push([name, lampsAt(game.count)]);
  while (game.count > 0) {
    assert.deepEqual(
      cars.map(c => c.x),
      was,
    );
    tick(STEP);
  }
  assert.deepEqual(seen, [
    ['lamp', 1],
    ['lamp', 2],
    ['lamp', 3],
    ['go', 3],
  ]);
  assert.equal(lampsAt(START), 0);
});

test('coger el turbo o una llave avisa siempre, y dice quién ha sido', () => {
  const picks = [];
  game.onPick = (type, car) => picks.push([type, car.who]);
  loadTrack(0);
  const { me, cars, items } = game.track,
    rival = cars.find(c => c.who === 2),
    turbo = items.find(i => i.type === 'star');
  me.human = true;
  for (const car of [me, rival]) {
    turbo.wait = 0;
    Object.assign(car, { idx: turbo.idx, x: turbo.x, y: turbo.y });
    touchItems(car);
    assert.ok(car.boost > 0);
  }
  assert.deepEqual(picks, [
    ['star', 0],
    ['star', 2],
  ]);
  game.onPick = () => {};
});

test('al acabarse tu turbo suelta la presión una sola vez; el de un rival no suena', () => {
  const me = alone(0, 20);
  me.boost = 0.5;
  run(1);
  assert.deepEqual(heard, ['vent']);
  heard = [];
  me.human = false;
  me.boost = 0.5;
  run(1);
  assert.deepEqual(heard, []);
});
