import { LEVELS } from './config.js';
import { listOf, validCar } from './cup.js';
import { game, saved, store } from './state.js';
import { TRACKS } from './tracks.js';

/* Eliminación: solo pasa el primero. Se recorren todos los circuitos, más o menos de fácil a difícil,
   el primero, limpio; después, tantos obstáculos como circuitos superados, mientras quepan */
export function newRun() {
  const order = TRACKS.map((_, id) => ({ id, at: id + 4 * Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(e => e.id);
  return { order, round: 0, level: game.level, car: game.car, points: 0 };
}
export const rounds = () => game.run.round;
export const bestRun = () => saved('bestrun', TRACKS.length, 0);
export const saveRun = run => store.set('run', run && run.round < TRACKS.length ? JSON.stringify(run) : '');
function validRun(r) {
  return (
    listOf(r?.order, TRACKS.length, TRACKS.length - 1) &&
    listOf([r.round], 1, TRACKS.length - 1) &&
    listOf([r.level], 1, LEVELS.length - 1) &&
    listOf([Math.abs(r.points ?? 0)], 1, 1e7) && // se puede estar en negativo
    validCar(r)
  );
}
export function loadRun() {
  try {
    const r = JSON.parse(store.get('run') || 'null');
    return validRun(r) ? { points: 0, ...r } : null; // las de antes no tenían puntos
  } catch {
    return null;
  } // guardado dañado: se empieza de cero
}
/* true si se pasa al siguiente. Al perder se borra lo guardado */
export function passRound(pos) {
  if (pos !== 1) {
    saveRun(null);
    return false;
  }
  game.run.round++;
  if (game.run.round > bestRun()) store.set('bestrun', game.run.round);
  saveRun(game.run);
  return true;
}
