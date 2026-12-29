import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAMP_HIT } from '../../src/config.js';
import { punch } from '../../src/defeat.js';
import { jump } from '../../src/drivers.js';
import { reach } from '../../src/pen.js';
import { sceneFor } from '../../src/podium.js';
import { shake, stampAt } from '../../src/stamp.js';

const times = (to, step = 0.01) => Array.from({ length: Math.round(to / step) }, (_, i) => i * step);

test('escena: podio entre los tres primeros, el último llora con el podio detrás y el eliminado segundo o tercero, solo', () => {
  assert.equal(sceneFor({ pos: 1, lost: false }), 'podium');
  assert.equal(sceneFor({ pos: 3, lost: false }), 'podium');
  assert.equal(sceneFor({ pos: 4, lost: true }), 'last');
  assert.equal(sceneFor({ pos: 2, lost: true }), 'alone');
  assert.equal(sceneFor({ pos: 3, lost: true }), 'alone');
});

test('puñetazos: el puño sube del todo, cae al capó y el golpe suena justo al caer', () => {
  const all = times(3.9).map(punch);
  assert.ok(Math.max(...all.map(p => p.up)) > 0.99);
  assert.ok(all.every(p => p.up >= 0 && p.up <= 1 && p.hit >= 0 && p.hit <= 1));
  for (const p of all.filter(p => p.hit > 0.95)) assert.equal(p.up, 0);
  assert.equal(all.filter((p, i) => p.hit > 0 && !all[i - 1]?.hit).length, 3);
});

test('salto: el primero vuela más que el segundo, el tercero no despega y nadie flexiona en el aire', () => {
  const top = place => Math.max(...times(1.3).map(t => jump(place, t).up));
  assert.ok(top(0) > top(1) && top(1) > 10);
  assert.equal(top(2), 0);
  for (const place of [0, 1]) for (const t of times(1.3)) assert.ok(!jump(place, t).up || jump(place, t).down === 0);
});

test('salto: sin tirones entre fases, tampoco al volver a empezar', () => {
  const height = (place, t) => jump(place, t).up - jump(place, t).down;
  for (const place of [0, 1, 2]) for (const t of times(2.6, 0.005)) assert.ok(Math.abs(height(place, t + 0.005) - height(place, t)) < 2.5);
});

test('sello: enseña la goma, gira y toca con la base justo en su momento; tiembla solo tras el golpe y al final se va', () => {
  const shown = stampAt(STAMP_HIT - 0.7),
    hit = stampAt(STAMP_HIT);
  assert.ok(shown.seen && shown.angle === 0 && shown.near > 1.5);
  assert.ok(hit.seen && Math.abs(hit.angle - Math.PI) < 1e-9 && Math.abs(hit.near - 1) < 1e-9 && Math.abs(hit.x) + Math.abs(hit.y) < 1e-9);
  assert.ok(stampAt(STAMP_HIT - 0.1).near > 1.1);
  assert.equal(stampAt(4).seen, false);
  assert.ok(Math.abs(shake(STAMP_HIT - 0.01).y) === 0 && Math.abs(shake(STAMP_HIT + 0.05).y) > 1 && Math.abs(shake(3).y) === 0);
});

test('brazos y piernas: los tramos no cambian de largo aunque la mano no llegue', () => {
  for (const to of [
    [20, 30],
    [0, 60],
    [400, 0],
  ]) {
    const [mid, end] = reach([0, 0], to, [41, 38], 1);
    assert.ok(Math.abs(Math.hypot(...mid) - 41) < 0.01);
    assert.ok(Math.abs(Math.hypot(end[0] - mid[0], end[1] - mid[1]) - 38) < 0.01);
  }
});
