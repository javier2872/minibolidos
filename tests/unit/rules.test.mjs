import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const RULES = [
  'config',
  'tracks',
  'state',
  'track',
  'cars',
  'rivals',
  'physics',
  'cup',
  'elimination',
  'points',
  'songs',
  'meter',
  'cumbia',
  'score',
];

test('las reglas solo importan otras reglas, nada de la pantalla ni del sonido', () => {
  for (const name of RULES)
    for (const [, from] of read(`src/${name}.js`).matchAll(/from '\.\/(\w+)\.js'/g))
      assert.ok(RULES.includes(from), `${name} importa ${from}`);
});

test('compilación: acciones y navegador con versión exacta, y APK firmado y sin depuración', () => {
  const flow = read('.github/workflows/android.yml');
  for (const [, ref] of flow.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/);
  assert.match(read('tests/requirements.txt').trim(), /^playwright==\d+\.\d+\.\d+$/);
  assert.match(flow, /apksigner" verify/);
  assert.match(flow, /application-debuggable/);
  assert.match(read('.github/dependabot.yml'), /package-ecosystem: npm/);
});
