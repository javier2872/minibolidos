import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { loadTrack } from '../../src/cars.js';
import { CONE, HALF, JUMP, STEP, mod, rng } from '../../src/config.js';
import { bestRun, loadRun, newRun, passRound, saveRun } from '../../src/elimination.js';
import { tick } from '../../src/physics.js';
import { game, store } from '../../src/state.js';
import { addObstacles, covering, outerSide } from '../../src/track.js';
import { TRACKS } from '../../src/tracks.js';

const saved = new Map(),
  KNOT = TRACKS.findIndex(t => t.items.some(i => i[0] === 'bridge'));
store.get = k => saved.get(k) ?? null;
store.set = (k, v) => saved.set(k, String(v));
Math.random = rng(77);
beforeEach(() => {
  saved.clear();
  Object.assign(game, {
    cup: null,
    run: null,
    state: 'race',
    count: 0,
    control: () => ({ steer: 0, gas: false, brake: false }),
    onFinish() {},
  });
});
const put = (car, idx, off = 0) => {
  const n = game.track.pts.length,
    p = game.track.pts[mod(idx, n)];
  Object.assign(car, { idx: mod(idx, n), prog: mod(idx, n), x: p.x + p.nx * off, y: p.y + p.ny * off, ang: p.ang, vx: 0, vy: 0, safe: 0 });
};

test('en la eliminación solo pasa el primero', () => {
  game.run = newRun();
  assert.equal(passRound(1), true);
  assert.equal(loadRun().round, 1);
  assert.equal(passRound(2), false);
  assert.equal(loadRun(), null);
  assert.equal(bestRun(), 1);
});

test('la eliminación recorre todos los circuitos una vez, más o menos de fácil a difícil', () => {
  const { order } = newRun();
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    TRACKS.map((_, i) => i),
  );
  assert.ok(order.every((id, i) => Math.abs(id - i) <= 4));
});

test('ganar el último circuito termina la eliminación', () => {
  game.run = { ...newRun(), round: TRACKS.length - 1 };
  assert.equal(passRound(1), true);
  assert.equal(game.run.round, TRACKS.length);
  assert.equal(loadRun(), null);
});

test('una eliminación guardada dañada se descarta', () => {
  const good = newRun();
  saveRun(good);
  assert.deepEqual(loadRun(), good);
  for (const bad of ['{', '[]', { ...good, round: 99 }, { ...good, level: 5 }, { ...good, order: [1, 2] }]) {
    store.set('run', typeof bad === 'string' ? bad : JSON.stringify(bad));
    assert.equal(loadRun(), null);
  }
});

test('cada ronda añade obstáculos, nunca antes de un salto ni dentro de un túnel', () => {
  for (let id = 0; id < TRACKS.length; id++)
    for (const count of [1, 6, 12, 16]) {
      loadTrack(id);
      const old = new Set(game.track.items),
        rows = game.track.cones.length,
        added = addObstacles(count),
        n = game.track.pts.length;
      assert.ok(added >= Math.min(count, 9), `${TRACKS[id].name}: ${added} de ${count}`);
      assert.ok(rows <= game.track.cones.length);
      for (const it of game.track.items.filter(i => !old.has(i))) {
        assert.ok(
          !game.track.jumps.some(j => mod(j.idx - it.idx, n) < 14 || mod(it.idx - j.idx, n) < JUMP.steps + 3),
          `${TRACKS[id].name}: ${it.type} junto a un salto`,
        );
        assert.equal(covering(it.idx), undefined, `${TRACKS[id].name}: ${it.type} tapado`);
      }
    }
});

test('con todos los obstáculos la carrera se puede terminar', () => {
  for (let id = 0; id < TRACKS.length; id++) {
    game.run = { order: TRACKS.map((_, i) => i), round: 16, level: 1 };
    loadTrack(id);
    Object.assign(game, { state: 'race', count: 0 });
    for (let i = 0; i < 260 / STEP && game.track.cars.some(c => !c.done); i++) tick(STEP);
    assert.ok(
      game.track.cars.every(c => c.done),
      TRACKS[id].name,
    );
  }
});

test('un agujero se traga el coche, y el helicóptero lo devuelve al centro de la pista', () => {
  const id = TRACKS.findIndex(t => t.items.some(i => i[0] === 'hole'));
  loadTrack(id);
  const me = game.track.me,
    hole = game.track.items.find(i => i.type === 'hole');
  game.track.cars = [me];
  me.human = true;
  put(me, hole.idx, hole.off);
  tick(STEP);
  assert.equal(me.wreck?.fall, true);
  for (let i = 0; i < 4 / STEP; i++) tick(STEP);
  assert.equal(me.wreck, null);
  assert.ok(me.dist < HALF);
});

test('ningún agujero de los circuitos está en el interior de una curva', () => {
  for (let id = 0; id < TRACKS.length; id++) {
    loadTrack(id);
    for (const h of game.track.items.filter(i => i.type === 'hole'))
      assert.equal(Math.sign(h.off), outerSide(game.track.pts, h.idx, Math.sign(h.off)), TRACKS[id].name);
  }
});

test('los agujeros se pueden esquivar: los rivales caen en menos de una de cada cuatro pasadas', () => {
  game.level = 1;
  for (let id = 0; id < TRACKS.length; id++) {
    loadTrack(id);
    Object.assign(game, { state: 'race', count: 0 });
    const holes = game.track.items.filter(i => i.type === 'hole'),
      down = new Set();
    let falls = 0;
    for (let i = 0; i < 200 / STEP && game.track.cars.some(c => !c.done); i++) {
      tick(STEP);
      for (const c of game.track.cars) {
        if (!c.wreck) down.delete(c);
        else if (!down.has(c)) {
          down.add(c);
          if (holes.some(h => Math.hypot(h.x - c.wreck.x, h.y - c.wreck.y) < 25)) falls++;
        }
      }
    }
    assert.ok(falls <= holes.length * 3, `${TRACKS[id].name}: ${falls} caídas`);
  }
});

test('por el puente y por debajo se cruzan sin tocarse', () => {
  loadTrack(KNOT);
  const c = game.track.covers.find(x => x.type === 'bridge'),
    [a, b] = game.track.cars;
  game.track.cars = [a, b];
  a.human = b.human = true;
  const top = c.from + c.len / 2,
    under = c.hide + c.hideLen / 2;
  put(a, top);
  put(b, under);
  b.x = a.x + 4;
  b.y = a.y;
  const before = [a.x, a.y, b.x, b.y];
  tick(STEP);
  assert.deepEqual([a.x, a.y, b.x, b.y], before);
  assert.equal(covering(b.idx), c);
  assert.equal(covering(a.idx), undefined);
  put(b, top + 1);
  b.x = a.x + 4;
  b.y = a.y;
  tick(STEP);
  assert.notDeepEqual([a.x, a.y], before.slice(0, 2));
});

test('los conos añadidos dejan un lado libre', () => {
  loadTrack(0);
  addObstacles(16);
  for (const row of game.track.cones) {
    const cones = game.track.items.filter(i => i.type === 'cone' && mod(i.idx - row.idx, game.track.pts.length) < CONE.steps);
    if (row.side !== 0) assert.ok(cones.every(i => Math.sign(i.off) === row.side));
  }
});

const obstacles = () => game.track.items.filter(i => i.type !== 'star');
test('la eliminación empieza con la pista limpia y suma un obstáculo por circuito superado, primero los suaves', () => {
  for (let id = 0; id < TRACKS.length; id++) {
    game.run = { ...newRun(), round: 0 };
    loadTrack(id);
    assert.deepEqual([obstacles().length, game.track.cones.length], [0, 0], TRACKS[id].name);
    const jumps = TRACKS[id].items.filter(i => i[0] === 'jump').length;
    assert.equal(game.track.jumps.length, jumps, 'los saltos son parte del trazado');
    game.run.round = 3;
    loadTrack(id);
    assert.deepEqual(
      obstacles()
        .map(i => i.type)
        .sort(),
      ['mud', 'oil', 'water'],
    );
    game.run.round = 7;
    loadTrack(id);
    assert.ok(
      obstacles().some(i => i.type === 'hole'),
      TRACKS[id].name,
    );
  }
});

test('fuera de la eliminación los circuitos conservan sus obstáculos', () => {
  loadTrack(0);
  assert.ok(obstacles().length > 0 && game.track.cones.length === 1);
});
