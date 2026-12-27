import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTrack, place } from '../../src/cars.js';
import { JUMP, LAPS, STEP, mod } from '../../src/config.js';
import { tick } from '../../src/physics.js';
import { game } from '../../src/state.js';
import { TRACKS } from '../../src/tracks.js';

const withJump = TRACKS.findIndex(t => t.items.some(i => i[0] === 'jump'));

function alone(id, idx, speed) {
  loadTrack(id);
  const me = game.track.me,
    i = mod(idx(game.track), game.track.pts.length),
    p = game.track.pts[i];
  Object.assign(me, {
    human: true,
    idx: i,
    prog: i,
    x: p.x,
    y: p.y,
    ang: p.ang,
    safe: 9,
    vx: speed * Math.cos(p.ang),
    vy: speed * Math.sin(p.ang),
  });
  Object.assign(game, { state: 'race', count: 0, control: () => ({ steer: 0, gas: false, brake: false }), onFinish() {} });
  game.track.cars = [me];
  return me;
}
const run = (seconds, until = () => false) => {
  for (let i = 0; i < seconds / STEP && !until(); i++) tick(STEP);
};

test('la velocidad mínima para pasar el foso es ancho / tiempo de vuelo', () => {
  const need = JUMP.gap / JUMP.air;
  for (const [speed, falls] of [
    [need * 0.9, true],
    [need * 1.12, false],
  ]) {
    const me = alone(withJump, t => t.jumps[0].idx - 1, 0),
      j = game.track.jumps[0];
    Object.assign(me, {
      x: j.x - 3 * Math.cos(j.ang),
      y: j.y - 3 * Math.sin(j.ang),
      ang: j.ang,
      vx: speed * Math.cos(j.ang),
      vy: speed * Math.sin(j.ang),
    });
    run(0.6);
    assert.equal(me.wreck !== null, falls, `a ${Math.round(speed)} px/s`);
  }
});

test('en el aire los mandos no hacen nada', () => {
  const me = alone(withJump, t => t.jumps[0].idx + 2, 300);
  me.air = 0.3;
  const ang = me.ang;
  game.control = () => ({ steer: 1, gas: true, brake: false });
  run(0.2);
  assert.equal(me.ang, ang);
});

test('la carrera termina a las tres vueltas y avisa una sola vez', () => {
  const me = alone(0, () => 5, 0);
  let ends = 0;
  game.onFinish = () => {
    ends++;
    game.state = 'over';
  };
  const n = game.track.pts.length;
  me.prog = LAPS * n - 1;
  me.laps = LAPS - 1;
  me.idx = n - 1;
  const p = game.track.pts[n - 1];
  Object.assign(me, { x: p.x, y: p.y, ang: p.ang, vx: 300 * Math.cos(p.ang), vy: 300 * Math.sin(p.ang) });
  run(1);
  assert.equal(ends, 1);
  assert.ok(me.done > 0);
});

test('el puesto cuenta primero a quien ya ha llegado', () => {
  loadTrack(0);
  const [a, b] = game.track.cars.filter(c => c !== game.track.me);
  a.done = 60;
  b.prog = 500;
  game.track.me.prog = 400;
  assert.equal(place(), 3);
});

test('los rivales completan todos los circuitos', () => {
  for (let id = 0; id < TRACKS.length; id++) {
    loadTrack(id);
    Object.assign(game, { state: 'race', count: 0 });
    run(200, () => game.track.cars.every(c => c.done));
    assert.ok(
      game.track.cars.every(c => c.done),
      TRACKS[id].name,
    );
  }
});
