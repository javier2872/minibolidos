import { CARS, COLORS, COSTS, CUP_RACES, KEYS_BONUS, KEYS_USUAL, LEVELS, NO_UPGRADES, POINTS, UPGRADES } from './config.js';
import { game, store } from './state.js';
import { TRACKS } from './tracks.js';

const current = () => game.cup || game.run || game;
export const rules = () => LEVELS[current().level];
/* Qué coche lleva cada uno: tú, el elegido; los rivales, los otros tres. Los guardados de antes no lo dicen: es el 0 */
export function carOf(who) {
  const mine = current().car ?? 0;
  return who === 0 ? mine : rivalCar(mine, who);
}
const rivalCar = (mine, who) => CARS.map((_, i) => i).filter(i => i !== mine)[who - 1];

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
    bought: [], // tus compras desde la última carrera: son las que se pueden deshacer
    rivals: newRivals(),
  };
}
const newRivals = () => COLORS.slice(1).map(() => ({ keys: 0, up: [...NO_UPGRADES], bought: [] }));
/* Llaves y mejoras de cada uno: las tuyas están en el propio campeonato y las de los rivales, en su lista */
export const garageOf = who => (who === 0 ? game.cup : game.cup.rivals[who - 1]);
export const saveCup = () => store.set('cup', game.cup.race < CUP_RACES ? JSON.stringify(game.cup) : '');
export const listOf = (a, len, max) => Array.isArray(a) && a.length === len && a.every(v => Number.isInteger(v) && v >= 0 && v <= max);
export const validCar = c => listOf([c.car ?? 0], 1, CARS.length - 1);
const validGarage = g => listOf(g?.up, UPGRADES.length, COSTS.length) && listOf([g.keys], 1, 9999);
/* Lo comprado desde la última carrera: mejoras que existen y que están entre las que tiene */
const validBought = ({ bought, up }) =>
  Array.isArray(bought) &&
  listOf(bought, bought.length, UPGRADES.length - 1) &&
  up.every((n, i) => bought.filter(b => b === i).length <= n);
const validRival = r => validGarage(r) && validBought(r);
const validRivals = list => Array.isArray(list) && list.length === COLORS.length - 1 && list.every(validRival);
/* Lo que no llevan los campeonatos guardados de versiones anteriores */
const validExtras = c => (c.bought === undefined || validBought(c)) && (c.rivals === undefined || validRivals(c.rivals));
function validCup(c) {
  return (
    listOf(c?.order, CUP_RACES, TRACKS.length - 1) &&
    listOf([c.race, c.level], 2, CUP_RACES - 1) &&
    c.level < LEVELS.length &&
    listOf(c.points, COLORS.length, 999) &&
    listOf(c.last, COLORS.length, 999) &&
    validGarage(c) &&
    validExtras(c) &&
    validCar(c)
  );
}
/* Los campeonatos guardados de antes no dicen qué se ha comprado ni tienen llaves de rivales: se les dan las que habrían ganado hasta aquí */
function completed(c) {
  c.bought ??= [];
  if (c.rivals) return c;
  c.rivals = newRivals();
  c.rivals.forEach((r, i) => {
    r.keys = c.race * KEYS_USUAL;
    spend(r, rivalCar(c.car ?? 0, i + 1));
    r.bought = [];
  });
  return c;
}
export function loadCup() {
  try {
    const c = JSON.parse(store.get('cup') || 'null');
    return validCup(c) ? completed(c) : null;
  } catch {
    return null;
  } // guardado dañado: se empieza de cero
}
export function award(order) {
  game.cup.last = COLORS.map(() => 0);
  game.cup.points = [...game.cup.points];
  order.forEach((c, i) => {
    game.cup.last[c.who] = POINTS[i];
    game.cup.points[c.who] += POINTS[i];
    garageOf(c.who).keys += c.keys + KEYS_BONUS[i];
  });
  game.cup.rivals.forEach((r, i) => spend(r, carOf(i + 1)));
  game.cup.bought = [];
  game.cup.race++;
  saveCup();
}
// A igualdad de puntos va delante quien quedó mejor en la última carrera
export const standings = () =>
  game.cup.points.map((pts, who) => ({ who, pts, last: game.cup.last[who] })).sort((a, b) => b.pts - a.pts || b.last - a.last);
/* Gasta las llaves en una mejora. false si no llegan o ya está al máximo */
function pay(garage, i) {
  const cost = COSTS[garage.up[i]];
  if (!(cost <= garage.keys)) return false;
  garage.keys -= cost;
  garage.up[i]++;
  garage.bought.push(i);
  return true;
}
/* Un rival compra mientras le lleguen las llaves: primero lo menos mejorado y, a igualdad, el punto flojo de su coche */
function spend(rival, car) {
  const { base } = CARS[car];
  rival.bought = [];
  for (;;) {
    const [i] = UPGRADES.map((_, k) => k).sort((a, b) => rival.up[a] - rival.up[b] || base[a] - base[b]);
    if (!pay(rival, i)) return;
  }
}
export function upgrade(i) {
  if (!pay(game.cup, i)) return false;
  saveCup();
  return true;
}
/* Llaves que se recuperan al deshacer las compras: cada nivel, a lo que costó */
export const refund = ({ bought, up }) => {
  const left = [...up];
  return bought.reduce((sum, i) => sum + COSTS[--left[i]], 0);
};
/* Deshace lo comprado desde la última carrera; las mejoras de antes no se tocan */
export function undoUpgrades() {
  const { cup } = game;
  cup.keys += refund(cup);
  for (const i of cup.bought) cup.up[i]--;
  cup.bought = [];
  saveCup();
}
