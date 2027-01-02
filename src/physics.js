import { CONE, CRASH, EDGE, HALF, JUMP, LAPS, PHYS, RADIUS, mod } from './config.js';
import { aiControl, slipUp, teacherControl } from './rivals.js';
import { countLap, countLift, watchRoad } from './points.js';
import { game } from './state.js';
import { moveKey, sameLevel } from './track.js';

const BUMP = 45; // px/s contra el borde o contra otro coche a partir de los que suena el golpe

function surface(car) {
  let drag = (car.dist > HALF ? car.tune.grass : 0) + (car.cone > 0 ? CONE.drag : 0),
    grip = car.tune.grip;
  for (const it of game.track.items) {
    if (!sameLevel(it.idx, car.idx)) continue;
    if ((it.type !== 'water' && it.type !== 'mud') || Math.hypot(it.x - car.x, it.y - car.y) > RADIUS[it.type]) continue;
    if (it.type === 'water') {
      grip = car.tune.wet;
      drag += 0.3;
    } else drag += 2;
  }
  return { drag, grip };
}
/* Al acabarse el turbo se oye cómo suelta la presión */
function burnBoost(car, dt) {
  if (car.human && car.boost > 0 && car.boost <= dt) game.onSound('vent');
  car.boost -= dt;
}
function controlOf(car, dt) {
  if (car.human) return game.control();
  if (game.state !== 'menu' || car !== game.track.me) return aiControl(car);
  car.shown = teacherControl(car, dt); // lo que enseñan los mandos de muestra
  return car.shown;
}
function driveCar(car, ctl, dt) {
  const s = surface(car),
    c = Math.cos(car.ang),
    n = Math.sin(car.ang),
    free = car.spin <= 0;
  let f = car.vx * c + car.vy * n,
    l = -car.vx * n + car.vy * c;
  const push = car.tune.gas * (car.boost > 0 ? 1.55 : 1);
  if (free && ctl.gas) f += push * dt;
  if (free && ctl.brake) f = Math.max(Math.min(f, PHYS.reverse), f - PHYS.brake * dt);
  f -= f * (car.tune.drag + s.drag + (free ? 0 : 1.2)) * dt;
  l *= Math.exp(-s.grip * dt);
  if (free) car.ang += ctl.steer * car.tune.steer * Math.min(1, Math.abs(f) / 120) * Math.sign(f) * dt;
  car.vx = f * c - l * n;
  car.vy = f * n + l * c;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.spin -= dt;
  burnBoost(car, dt);
  car.safe -= dt;
}
function locate(car) {
  const n = game.track.pts.length;
  let best = 1e9,
    step = 0;
  for (let o = -5; o <= 5; o++) {
    const p = game.track.pts[mod(car.idx + o, n)],
      d = Math.hypot(p.x - car.x, p.y - car.y);
    if (d < best) {
      best = d;
      step = o;
    }
  }
  car.idx = mod(car.idx + step, n);
  car.prog += step;
  car.dist = best;
  const p = game.track.pts[car.idx],
    max = HALF + EDGE - 12;
  if (best <= max) return;
  const ux = (car.x - p.x) / best,
    uy = (car.y - p.y) / best,
    out = car.vx * ux + car.vy * uy;
  if (out > car.tune.crash) {
    crash(car, false);
    return;
  }
  car.x = p.x + ux * max;
  car.y = p.y + uy * max;
  if (car.human && out > BUMP) game.onSound('bump');
  if (out > 0) {
    car.vx -= 1.4 * out * ux;
    car.vy -= 1.4 * out * uy;
  }
}
/* Choque fuerte o caída al foso: el helicóptero trae un coche nuevo, siempre pasado el foso si está cerca */
export const waiting = car => car.wreck !== null && car.wreck.t < CRASH.drop;
function stepsPastJump(car) {
  const past = JUMP.steps + 3,
    n = game.track.pts.length;
  const steps = game.track.jumps.map(j => mod(j.idx + past - car.idx, n)).find(k => k <= past + 10);
  return steps || 0;
}
function crash(car, fall) {
  const steps = stepsPastJump(car),
    idx = mod(car.idx + steps, game.track.pts.length),
    p = game.track.pts[idx];
  car.wreck = { t: 0, x: car.x, y: car.y, ang: car.ang, fall };
  Object.assign(car, {
    idx,
    prog: car.prog + steps,
    x: p.x,
    y: p.y,
    ang: p.ang,
    vx: 0,
    vy: 0,
    spin: 0,
    boost: 0,
    air: 0,
    cone: 0,
    dist: 0,
    safe: CRASH.drop + 1.5,
  });
  if (!car.human) return;
  game.onSound(fall ? 'fall' : 'crash');
  countLift();
}
function rescue(car, dt) {
  if (!car.wreck) return;
  const before = car.wreck.t;
  car.wreck.t += dt;
  if (car.human && before < CRASH.drop && !waiting(car)) game.onSound('drop');
  if (car.wreck.t >= CRASH.end) car.wreck = null;
}
function moveCar(car, dt) {
  rescue(car, dt);
  if (waiting(car)) {
    car.safe -= dt;
    return;
  }
  if (!car.human && !car.shown) slipUp(car, dt);
  if (car.air > 0) fly(car, dt);
  else driveCar(car, controlOf(car, dt), dt);
  dragCone(car, dt);
  locate(car);
  if (car.human) watchRoad(car);
  if (!waiting(car) && car.air <= 0) {
    checkJumps(car, dt);
    touchItems(car);
  }
  countLaps(car);
}
/* En el aire no hay control: el vuelo dura siempre lo mismo, así que llega más lejos quien va más rápido */
function fly(car, dt) {
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.air -= dt;
  car.safe -= dt;
  if (car.air <= 0 && car.human) game.onBeep(110, 0.1);
}
function checkJumps(car, dt) {
  for (const j of game.track.jumps) {
    const c = Math.cos(j.ang),
      n = Math.sin(j.ang),
      dx = car.x - j.x,
      dy = car.y - j.y;
    const along = dx * c + dy * n,
      side = Math.abs(dy * c - dx * n),
      speed = car.vx * c + car.vy * n;
    if (along < 0 || along > JUMP.gap || side > HALF + EDGE) continue;
    if (speed > 0 && along <= speed * dt + 1) {
      car.air = JUMP.air;
      if (car.human) game.onBeep(330, 0.2);
    } else crash(car, true);
    return;
  }
}
/* Un cono debajo frena hasta recorrer cierta distancia; entonces se suelta */
function dragCone(car, dt) {
  if (car.cone <= 0) return;
  car.cone -= Math.hypot(car.vx, car.vy) * dt;
  if (car.cone <= 0) game.track.loose.push({ x: car.x - 24 * Math.cos(car.ang), y: car.y - 24 * Math.sin(car.ang), ang: car.ang, t: 3 });
}
function spinOut(car) {
  if (car.safe > 0) return;
  car.spin = car.tune.spin;
  car.safe = car.tune.spin + 1.5;
  if (car.human) game.onSound('skid');
}
const TOUCH = {
  oil: spinOut,
  tornado: spinOut,
  hole(car) {
    if (car.safe <= 0) crash(car, true);
  },
  star(car, it) {
    car.boost = car.tune.boost;
    it.wait = 5;
    game.onPick('star', car);
  },
  cone(car, it) {
    it.wait = CONE.wait;
    if (car.cone <= 0) {
      car.cone = car.tune.cone;
      if (car.human) game.onBeep(200, 0.25);
    }
  },
  wrench(car, it) {
    car.keys++;
    it.wait = 4;
    moveKey(it);
    game.onPick('wrench', car);
  },
};
export function touchItems(car) {
  for (const it of game.track.items) {
    if (waiting(car)) return;
    if (TOUCH[it.type] && it.wait <= 0 && sameLevel(it.idx, car.idx) && Math.hypot(it.x - car.x, it.y - car.y) <= RADIUS[it.type])
      TOUCH[it.type](car, it);
  }
}
function bumpCars() {
  const cs = game.track.cars.filter(c => !waiting(c) && c.air <= 0);
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i],
        b = cs[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy) || 1;
      if (d >= 30 || !sameLevel(a.idx, b.idx)) continue;
      const ux = dx / d,
        uy = dy / d,
        gap = (30 - d) / 2,
        rel = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
      a.x -= ux * gap;
      a.y -= uy * gap;
      b.x += ux * gap;
      b.y += uy * gap;
      if (rel > BUMP && (a.human || b.human)) game.onSound('bump');
      if (rel > 0) {
        const k = rel * 0.7;
        a.vx -= k * ux;
        a.vy -= k * uy;
        b.vx += k * ux;
        b.vy += k * uy;
      }
    }
}
function moveItems(dt) {
  for (const l of game.track.loose) l.t -= dt;
  game.track.loose = game.track.loose.filter(l => l.t > 0);
  for (const it of game.track.items) {
    it.wait -= dt;
    if (it.type === 'tornado') {
      const o = Math.sin(game.clock * 1.1 + it.p.x) * 80;
      it.x = it.p.x + it.p.nx * o;
      it.y = it.p.y + it.p.ny * o;
    }
  }
}
/* Una vuelta solo cuenta al completarla entera: volver a cruzar la meta marcha atrás no suma */
function countLaps(car) {
  if (car.done || car.prog < (car.laps + 1) * game.track.pts.length) return;
  car.laps++;
  if (car.human) {
    countLap(car);
    game.bestLap = Math.min(game.bestLap, game.clock - game.lapStart);
    game.lapStart = game.clock;
    if (car.laps === LAPS - 1) game.onSound('lastLap');
    else game.onBeep(660, 0.12);
  }
  if (car.laps === LAPS && game.state === 'race') {
    car.done = game.clock;
    if (car.human) game.onFinish();
  }
}
export function tick(dt) {
  if (game.count > 0) {
    const was = Math.ceil(game.count);
    game.count -= dt;
    if (Math.ceil(game.count) !== was) game.onSound(game.count > 0 ? 'lamp' : 'go');
    return;
  }
  game.clock += dt;
  moveItems(dt);
  for (const car of game.track.cars) moveCar(car, dt);
  bumpCars();
}
