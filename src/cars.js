import { CARS, COLORS, EVEN, KEYS_ON_TRACK, NO_UPGRADES, PHYS, THEMES } from './config.js';
import { carOf, garageOf, rules, standings } from './cup.js';
import { rounds } from './elimination.js';
import { newTally } from './points.js';
import { game } from './state.js';
import { OBSTACLES, addObstacles, itemAt, makeCover, makeItems, makeJump, moveKey, pointAt, sampleTrack } from './track.js';
import { TRACKS } from './tracks.js';

/* Lo que cambia el taller. up: niveles 0 a 4 de cada mejora, en el orden de UPGRADES */
export function makeTune(levels, pace) {
  const [motor, gears, tyres, wheel, chassis, turbo] = levels;
  const quick = 1 + 0.1 * gears;
  return {
    gas: PHYS.gas * pace * quick,
    drag: PHYS.drag * quick * (1 - 0.035 * motor),
    grip: PHYS.grip * (1 + 0.15 * tyres),
    wet: 1 + 0.5 * tyres,
    grass: 2.4 * (1 - 0.12 * tyres),
    steer: PHYS.steer * (1 + 0.05 * wheel),
    crash: 150 + 22 * chassis,
    cone: 300 * (1 - 0.15 * chassis),
    spin: 0.9 * (1 - 0.12 * chassis),
    boost: 1.5 + 0.35 * turbo,
  };
}
/* Los puntos del coche y lo comprado en el taller, contados desde el coche normal */
export const levelsOf = (car, up) => CARS[car].base.map((b, i) => b - EVEN + up[i]);
/* En el campeonato los rivales mejoran con sus llaves; en la eliminación empiezan más flojos y aprietan poco a poco */
const CUP_PACE = 0.97; // sin mejoras
function rivalPace() {
  if (game.cup) return rules().pace * CUP_PACE;
  return rules().pace * (game.run ? 0.9 + 0.007 * rounds() : 1);
}
export function makeCar(who, slot) {
  const n = game.track.pts.length,
    back = 4 + Math.floor(slot / 2) * 4,
    p = game.track.pts[n - back],
    off = slot % 2 ? 26 : -26;
  const car = carOf(who),
    skill = [1, 0.93, 0.97, 0.95][who];
  return {
    who,
    car,
    color: COLORS[car],
    human: false,
    x: p.x + p.nx * off,
    y: p.y + p.ny * off,
    ang: p.ang,
    vx: 0,
    vy: 0,
    idx: n - back,
    prog: -back,
    dist: 0,
    spin: 0,
    boost: 0,
    safe: 0,
    air: 0,
    cone: 0,
    laps: 0,
    keys: 0, // cogidas en esta carrera
    wreck: null,
    slip: 0,
    slipDir: 1,
    lane: [-5, 24, -24, 10][who],
    done: 0,
    // la dificultad solo cambia a los rivales
    tune: makeTune(levelsOf(car, game.cup ? garageOf(who).up : NO_UPGRADES), who === 0 ? 1 : skill * rivalPace()),
  };
}
export function loadTrack(id) {
  game.trackId = id;
  const theme = THEMES[TRACKS[id].theme];
  game.track = { ...TRACKS[id], ...theme, pts: sampleTrack(TRACKS[id].pts), cones: [], loose: [] };
  const list = TRACKS[id].items.filter(([type]) => !game.run || !OBSTACLES.includes(String(type))); // la eliminación empieza con la pista limpia
  game.track.covers = list.filter(i => i[0] === 'tunnel' || i[0] === 'bridge').map(makeCover);
  game.track.decks = list.filter(i => i[0] === 'deck').map(([, t, len]) => ({ from: pointAt(t), len }));
  game.track.jumps = list.filter(i => i[0] === 'jump').map(makeJump);
  game.track.cones = list.filter(i => i[0] === 'cones').map(([, t, side]) => ({ idx: pointAt(t), side }));
  game.track.items = list.flatMap(makeItems);
  for (let i = 0; game.cup && i < KEYS_ON_TRACK; i++) {
    const key = itemAt('wrench', 0, 0);
    moveKey(key);
    game.track.items.push(key);
  }
  if (game.run) addObstacles(rounds());
  resetRace();
}
export function resetRace() {
  // en el campeonato se sale según la clasificación; si no, tú el último
  const grid = game.cup && game.cup.race > 0 ? standings().map(e => e.who) : [3, 2, 1, 0];
  game.track.cars = grid.map(makeCar);
  game.track.me = game.track.cars.find(c => c.who === 0);
  game.track.loose = [];
  for (const it of game.track.items) it.wait = 0;
  game.clock = 0;
  game.lapStart = 0;
  game.bestLap = Infinity;
  game.tally = newTally();
}
export const ranking = () => [...game.track.cars].sort((a, b) => (a.done || Infinity) - (b.done || Infinity) || b.prog - a.prog);
export const place = () => 1 + ranking().indexOf(game.track.me);
