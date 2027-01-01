import { HALF, LAPS, LEVELS } from './config.js';
import { rounds } from './elimination.js';
import { game, saved, store } from './state.js';

/* Puntos de la eliminación. Todo se multiplica por la dificultad (points en LEVELS) */
export const PRIZES = { win: 500, lead: 100, clean: 100, spotless: 200, obstacle: 20 };
const KERB = 8; // px de piano que aún cuentan como pista
const worth = points => Math.round(points * LEVELS[game.run.level].points);

/* Lo ganado en esta carrera: vueltas en cabeza y limpias, y si la vuelta en curso sigue limpia */
export const newTally = () => ({ lead: 0, clean: 0, dirty: false });
/* Tu coche se ha salido o se ha estrellado: esta vuelta ya no es limpia */
export function spoilLap() {
  if (!game.run || game.tally.dirty) return;
  game.tally.dirty = true;
  game.onPoints('¡Fuera!', 0);
}
export function watchRoad(car) {
  if (car.air <= 0 && car.dist > HALF + KERB) spoilLap();
}
/* Al cruzar la meta en cada vuelta */
export function countLap(car) {
  if (!game.run) return;
  if (game.track.cars.every(c => c === car || c.prog < car.prog)) {
    game.tally.lead++;
    game.onPoints('En cabeza', worth(PRIZES.lead));
  }
  if (!game.tally.dirty) {
    game.tally.clean++;
    game.onPoints('Vuelta limpia', worth(PRIZES.clean));
  }
  game.tally.dirty = false;
}
/* Los puntos de la carrera, por conceptos: [qué, puntos] */
export function pointsOf(tally, won) {
  /** @type {Array<[string, number]>} */
  const list = [
    ['Ganar la carrera', won ? PRIZES.win : 0],
    [`Vueltas en cabeza: ${tally.lead}`, tally.lead * PRIZES.lead],
    [`Vueltas limpias: ${tally.clean}`, tally.clean * PRIZES.clean],
    ['Carrera sin salirte', tally.clean === LAPS ? PRIZES.spotless : 0],
    [`Obstáculos superados: ${rounds()}`, won ? rounds() * PRIZES.obstacle : 0],
  ];
  return list.filter(([, points]) => points > 0).map(([what, points]) => /** @type {[string, number]} */ ([what, worth(points)]));
}
export const total = list => list.reduce((sum, [, points]) => sum + points, 0);
export const bestPoints = () => saved('bestpoints', 1e7, 0);
/* Suma la carrera a la eliminación en curso. record: si es la mejor puntuación */
export function addPoints(won) {
  const list = pointsOf(game.tally, won);
  game.run.points += total(list);
  const record = game.run.points > bestPoints();
  if (record) store.set('bestpoints', game.run.points);
  return { list, record };
}
/* Lo que se ve en el marcador durante la carrera */
export const runPoints = () => game.run.points + (game.state === 'race' ? total(pointsOf(game.tally, false)) : 0);
export const written = points => points.toLocaleString('es-ES', { useGrouping: 'always' });
