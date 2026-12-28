import { CARS, COLORS, COSTS, CUP_RACES, KEYS_BONUS, LEVELS, NO_UPGRADES, POINTS, UPGRADES } from './config.js';
import { game, store } from './state.js';
import { TRACKS } from './tracks.js';

const current = () => game.cup || game.run || game;
export const rules = () => LEVELS[current().level];
/* Qué coche lleva cada uno: tú, el elegido; los rivales, los otros tres. Los guardados de antes no lo dicen: es el 0 */
export function carOf(who) {
  const mine = current().car ?? 0;
  return who === 0 ? mine : CARS.map((_, i) => i).filter(i => i !== mine)[who - 1];
}

export function newCup() {
  const ids = TRACKS.map((_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const zeros = COLORS.map(() => 0);
  return {
    order: ids.slice(0, CUP_RACES).sort((a, b) => a - b),
    race: 0,
    level: game.level,
    car: game.car,
    points: zeros,
    last: zeros,
    keys: 0,
    up: [...NO_UPGRADES],
  };
}
export const saveCup = () => store.set('cup', game.cup.race < CUP_RACES ? JSON.stringify(game.cup) : '');
export const listOf = (a, len, max) => Array.isArray(a) && a.length === len && a.every(v => Number.isInteger(v) && v >= 0 && v <= max);
export const validCar = c => listOf([c.car ?? 0], 1, CARS.length - 1);
function validCup(c) {
  return (
    listOf(c?.order, CUP_RACES, TRACKS.length - 1) &&
    listOf([c.race, c.level], 2, CUP_RACES - 1) &&
    c.level < LEVELS.length &&
    listOf(c.points, COLORS.length, 999) &&
    listOf(c.last, COLORS.length, 999) &&
    listOf(c.up, UPGRADES.length, COSTS.length) &&
    listOf([c.keys], 1, 9999) &&
    validCar(c)
  );
}
export function loadCup() {
  try {
    const c = JSON.parse(store.get('cup') || 'null');
    return validCup(c) ? c : null;
  } catch {
    return null;
  } // guardado dañado: se empieza de cero
}
export function award(pos, order) {
  game.cup.last = COLORS.map(() => 0);
  game.cup.points = [...game.cup.points];
  order.forEach((c, i) => {
    game.cup.last[c.who] = POINTS[i];
    game.cup.points[c.who] += POINTS[i];
  });
  game.cup.keys += game.track.keys + KEYS_BONUS[pos - 1];
  game.cup.race++;
  saveCup();
}
// A igualdad de puntos va delante quien quedó mejor en la última carrera
export const standings = () =>
  game.cup.points.map((pts, who) => ({ who, pts, last: game.cup.last[who] })).sort((a, b) => b.pts - a.pts || b.last - a.last);
/* Gasta las llaves en una mejora. false si no llegan o ya está al máximo */
export function upgrade(i) {
  const cup = game.cup,
    cost = COSTS[cup.up[i]];
  if (!(cost <= cup.keys)) return false;
  cup.keys -= cost;
  cup.up[i]++;
  saveCup();
  return true;
}
