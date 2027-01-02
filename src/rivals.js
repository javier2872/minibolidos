import { CONE, angDiff, mod } from './config.js';
import { rules } from './cup.js';
import { game } from './state.js';

export function slipUp(car, dt) {
  car.slip -= dt;
  if (car.slip <= 0 && game.clock > 4 && Math.random() < rules().slips * dt) {
    car.slip = 0.75;
    car.slipDir = Math.random() < 0.5 ? -1 : 1;
  }
}
/* Los rivales se apartan al lado libre cuando hay conos o un agujero; si no, van a por la llave que tengan delante */
function laneOf(car) {
  const n = game.track.pts.length,
    row = game.track.cones.find(c => mod(c.idx + CONE.steps - car.idx, n) < CONE.steps + 9);
  if (row) return -row.side * 32;
  const hole = game.track.items.find(it => it.type === 'hole' && mod(it.idx + 1 - car.idx, n) < 18);
  if (hole) return -Math.sign(hole.off) * 40;
  const key = game.track.items.find(it => it.type === 'wrench' && it.wait <= 0 && mod(it.idx + 1 - car.idx, n) < 14);
  return key ? key.off : car.lane;
}
export function aiControl(car) {
  if (car.slip > 0) return { steer: car.slipDir * 0.55, gas: true, brake: false };
  const lane = laneOf(car),
    n = game.track.pts.length,
    a = game.track.pts[(car.idx + 7) % n],
    far = game.track.pts[(car.idx + 13) % n];
  const want = Math.atan2(a.y + a.ny * lane - car.y, a.x + a.nx * lane - car.x),
    d = angDiff(want, car.ang);
  const bend = Math.abs(angDiff(far.ang, car.ang)),
    speed = Math.hypot(car.vx, car.vy);
  return { steer: Math.max(-1, Math.min(1, d * 4)), gas: bend < 0.75 || speed < 230, brake: bend > 1.15 && speed > 280 };
}

/* En la pantalla principal tu coche enseña a conducir. Pisa los pedales como una persona, de una vez y sin soltarlos a cada
   momento: el gas en las rectas y el freno antes de las curvas. El coche recuerda qué pisa y desde cuándo (pedal) */
const HOLD = { gas: 1.5, brake: 0.7 }, // segundos que pisa como mínimo cada pedal
  CORNER = { bend: 0.75, speed: 250, slow: 190 }; // giro que pide frenar, a partir de qué velocidad y hasta cuál
export function teacherControl(car, dt) {
  const { steer } = aiControl(car),
    { pts } = game.track,
    bend = Math.abs(angDiff(pts[(car.idx + 15) % pts.length].ang, car.ang)),
    speed = Math.hypot(car.vx, car.vy);
  car.pedal ??= { name: 'gas', time: 0 };
  car.pedal.time += dt;
  const { name, time } = car.pedal,
    next = name === 'gas' ? (bend > CORNER.bend && speed > CORNER.speed ? 'brake' : 'gas') : speed > CORNER.slow ? 'brake' : 'gas';
  if (next !== name && time > HOLD[name]) car.pedal = { name: next, time: 0 };
  return { steer, gas: car.pedal.name === 'gas', brake: car.pedal.name === 'brake' && speed > CORNER.slow };
}
