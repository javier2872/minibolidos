import { CONE, angDiff, mod } from './config.js';
import { rules } from './cup.js';
import { game } from './state.js';

export function slipUp(car, dt) {
  car.slip -= dt;
  if (car.slip <= 0 && game.clock > 4 && Math.random() < rules().slips * dt) { car.slip = .75; car.slipDir = Math.random() < .5 ? -1 : 1; }
}
/* Los rivales se apartan al lado libre cuando hay conos */
function laneOf(car) {
  const row = game.track.cones.find(c => mod(c.idx + CONE.steps - car.idx, game.track.pts.length) < CONE.steps + 9);
  return row ? -row.side * 32 : car.lane;
}
export function aiControl(car) {
  if (car.slip > 0) return { steer: car.slipDir * .55, gas: true, brake: false };
  const lane = laneOf(car), n = game.track.pts.length, a = game.track.pts[(car.idx + 7) % n], far = game.track.pts[(car.idx + 13) % n];
  const want = Math.atan2(a.y + a.ny * lane - car.y, a.x + a.nx * lane - car.x), d = angDiff(want, car.ang);
  const bend = Math.abs(angDiff(far.ang, car.ang)), speed = Math.hypot(car.vx, car.vy);
  return { steer: Math.max(-1, Math.min(1, d * 4)), gas: bend < .75 || speed < 230, brake: bend > 1.15 && speed > 280 };
}
