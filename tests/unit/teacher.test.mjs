import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTrack } from '../../src/cars.js';
import { STEP, rng } from '../../src/config.js';
import { tick } from '../../src/physics.js';
import { game, store } from '../../src/state.js';
import { TRACKS } from '../../src/tracks.js';

store.get = () => null;
Math.random = rng(5);
Object.assign(game, { count: 0, run: null, cup: null, onSound() {}, onBeep() {}, onPick() {}, onPoints() {} });

/* Lo que dura cada pisada del coche de muestra en 30 s */
function pressesOn(id) {
  game.state = 'menu';
  loadTrack(id);
  const { me } = game.track,
    presses = [];
  let wrecks = 0;
  for (let t = 0; t < 30; t += STEP) {
    tick(STEP);
    if (me.wreck) wrecks++;
    if (!me.pedal) continue;
    if (presses.at(-1)?.name !== me.pedal.name) presses.push({ name: me.pedal.name, time: 0 });
    presses.at(-1).time += STEP;
    assert.ok(!(me.shown.gas && me.shown.brake), 'gas y freno a la vez');
  }
  return { presses, wrecks };
}

test('el coche de muestra pisa el gas de una vez, frena en todos los circuitos y no se estrella', () => {
  TRACKS.forEach((track, id) => {
    const { presses, wrecks } = pressesOn(id),
      whole = presses.slice(0, -1); // la última se queda a medias
    assert.equal(wrecks, 0, track.name);
    assert.ok(whole.filter(p => p.name === 'brake').length >= 3, `${track.name}: no enseña el freno`);
    for (const { name, time } of whole) assert.ok(time >= (name === 'gas' ? 1.4 : 0.65), `${track.name}: ${name} ${time.toFixed(2)} s`);
  });
});

test('los rivales no conducen como el coche de muestra, ni en el menú ni en la carrera', () => {
  for (const state of ['menu', 'race']) {
    loadTrack(0);
    game.state = state;
    game.track.me.human = state === 'race';
    game.control = () => ({ steer: 0, gas: false, brake: false });
    for (let i = 0; i < 2 / STEP; i++) tick(STEP);
    assert.deepEqual(
      game.track.cars.filter(c => c.shown).map(c => c.who),
      state === 'menu' ? [0] : [],
    );
  }
});
