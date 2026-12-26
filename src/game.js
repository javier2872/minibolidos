'use strict';
/* global TRACKS */
const $ = id => document.getElementById(id);
const W = 2200, H = 1500, HALF = 62, EDGE = 45, LAPS = 3, STEP = 1 / 120;
const PHYS = { gas: 430, drag: 1.12, brake: 640, reverse: -90, steer: 2.9, grip: 7 };

const THEMES = {
  dehesa: { ground: '#4f9a3a', dark: '#43872f', road: '#55515c', pit: '#2b6fb5', prop: 'tree' },
  desierto: { ground: '#d9793a', dark: '#c4652b', road: '#5e4a50', pit: '#3a1a14', prop: 'cactus' },
  nieve: { ground: '#dfeaf2', dark: '#c6d8e6', road: '#5b6478', pit: '#1d4f80', prop: 'pine' },
  playa: { ground: '#f0d48f', dark: '#e0c074', road: '#6a6470', pit: '#1f9ec4', prop: 'palm' },
  otono: { ground: '#b98f35', dark: '#a67d28', road: '#57505a', pit: '#2b2118', prop: 'maple' },
  volcan: { ground: '#7a4038', dark: '#64312c', road: '#4a4650', pit: '#ff6a1a', prop: 'rock' }
};
const CRASH = { drop: 2.3, end: 3.6 };   // segundo en que el helicóptero suelta el coche y fin del vuelo
const JUMP = { gap: 100, steps: 5, air: .42, ramp: 46 };   // ancho del foso (px y puntos de pista) y segundos de vuelo: hay que ir a gap / air = 238 px/s
const CONE = { steps: 20, drag: 1.75, wait: 10 };          // largo de la fila, freno de llevar uno debajo y segundos hasta reponerlo
const COLORS = ['#e3262e', '#2462d8', '#ffc917', '#8a35b8'];
const NAMES = ['Tú', 'Azul', 'Amarillo', 'Morado'];
const POINTS = [10, 6, 4, 2];
const CUP_RACES = 9, KEYS_ON_TRACK = 4, KEYS_BONUS = [3, 2, 1, 0];
const COSTS = [3, 5, 8, 12];                               // llaves para subir cada mejora a los niveles 1 a 4
const UPGRADES = [
  ['Motor', 'Más velocidad punta'], ['Transmisión', 'Acelera antes'], ['Neumáticos', 'Más agarre, también fuera'],
  ['Dirección', 'Gira más rápido'], ['Chasis', 'Aguanta golpes y suelta antes los conos'], ['Turbo', 'Las estrellas duran más']
];
const MODES = ['Carrera suelta', 'Campeonato'];
// pace: velocidad de los rivales; slips: despistes por segundo
const LEVELS = [{ name: 'Fácil', pace: .86, slips: .06 }, { name: 'Normal', pace: 1, slips: .018 }, { name: 'Difícil', pace: 1.08, slips: .008 }];
const RADIUS = { oil: 24, water: 34, mud: 36, star: 24, tornado: 26, cone: 19, wrench: 26 };

/* ---------- Ajustes guardados ---------- */
const store = {
  get(k) { try { return localStorage.getItem('minibolidos-' + k); } catch { return null; } }, // almacenamiento bloqueado: se juega sin guardar
  set(k, v) { try { localStorage.setItem('minibolidos-' + k, v); } catch { /* igual: no es imprescindible */ } }
};

/* ---------- Circuito ---------- */
const mod = (a, n) => ((a % n) + n) % n;
const angDiff = (a, b) => mod(a - b + Math.PI, 2 * Math.PI) - Math.PI;
const spline = (a, b, c, d, t) => .5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t*t*t);

function sampleTrack(ctrl) {
  const raw = [], n = ctrl.length;
  for (let i = 0; i < n; i++) for (let s = 0; s < 40; s++) {
    const p = [-1, 0, 1, 2].map(o => ctrl[mod(i + o, n)]);
    raw.push([0, 1].map(k => spline(p[0][k], p[1][k], p[2][k], p[3][k], s / 40)));
  }
  const pts = [raw[0]];                       // puntos cada 20 px
  for (const p of raw) if (Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) >= 20) pts.push(p);
  return pts.map((p, i) => {
    const a = pts[mod(i - 1, pts.length)], b = pts[(i + 1) % pts.length];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { x: p[0], y: p[1], ang, nx: -Math.sin(ang), ny: Math.cos(ang) };
  });
}
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

const PROPS = {
  tree(c) { blob(c, 4, 6, 24, '#0003'); blob(c, 0, 0, 23, '#2c6b25'); blob(c, -5, -6, 14, '#3f8a31'); blob(c, -8, -9, 6, '#6bb04a'); },
  pine(c) { blob(c, 4, 6, 22, '#0002'); star(c, 24, 13, 9, '#2f6658'); star(c, 16, 9, 9, '#4b8a78'); blob(c, 0, 0, 6, '#fff'); },
  maple(c) { blob(c, 4, 6, 24, '#0003'); blob(c, 0, 0, 23, '#b8491c'); blob(c, -5, -6, 14, '#e07a22'); blob(c, -8, -9, 6, '#ffb84a'); },
  palm(c) { blob(c, 5, 8, 20, '#0002'); star(c, 28, 7, 7, '#2f8f4e'); star(c, 17, 5, 7, '#6cc067'); blob(c, 0, 0, 5, '#7a4a2a'); },
  rock(c, r) { blob(c, 4, 6, 21, '#0003'); star(c, 24, 17, 7, '#3a2226'); star(c, 14, 10, 6, r > .6 ? '#ff6a1a' : '#5a383c'); },
  cactus(c, r) {
    if (r > .5) { blob(c, 4, 6, 21, '#0003'); blob(c, 0, 0, 20, '#9d4a22'); blob(c, -4, -5, 13, '#c06a35'); return; }
    blob(c, 3, 5, 14, '#0003'); star(c, 17, 11, 8, '#2f7a4d'); star(c, 9, 5, 8, '#7fc07a');
  }
};
function blob(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function star(c, R, r, n, color) {
  c.fillStyle = color; c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.fill();
}
function strokeRoad(c, pts, width, color, dash = []) {
  c.beginPath(); pts.forEach(p => c.lineTo(p.x, p.y)); c.closePath();
  c.lineWidth = width; c.strokeStyle = color; c.setLineDash(dash); c.lineJoin = 'round'; c.stroke(); c.setLineDash([]);
}
function drawStartLine(c, p) {
  c.save(); c.translate(p.x, p.y); c.rotate(p.ang);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) {
    c.fillStyle = (i + j) % 2 ? '#fff' : '#1b1420'; c.fillRect(i * 11 - 11, j * 2 * HALF / 12 - HALF, 11, 2 * HALF / 12);
  }
  c.restore();
}
/* Rampa y foso, dibujados sobre la pista */
function drawJump(c, j, pit) {
  const w = HALF + EDGE + 6, dark = '#1b1420';
  c.save(); c.translate(j.x, j.y); c.rotate(j.ang);
  c.fillStyle = dark; c.fillRect(-4, -w, JUMP.gap + 8, 2 * w);
  c.fillStyle = pit; c.fillRect(8, -w, JUMP.gap - 12, 2 * w);
  c.fillStyle = '#ffffff30'; for (let i = 0; i < 9; i++) c.fillRect(18 + (i * 37) % 62, -w + 8 + i * 24, 16, 4);
  c.fillStyle = '#ffc917'; c.fillRect(-JUMP.ramp, -HALF, JUMP.ramp, 2 * HALF);
  c.fillStyle = dark;
  for (let y = -HALF; y < HALF; y += 31) { c.beginPath(); c.moveTo(-JUMP.ramp + 6, y + 3); c.lineTo(-12, y + 15.5); c.lineTo(-JUMP.ramp + 6, y + 28); c.lineTo(-JUMP.ramp + 18, y + 15.5); c.fill(); }
  c.fillStyle = '#fff'; c.fillRect(-6, -HALF, 6, 2 * HALF); c.fillRect(JUMP.gap, -HALF, 8, 2 * HALF);
  c.restore();
}
function drawScenery(c, t, pts) {
  const rand = rng(t.name.length * 991 + 7);
  for (let i = 0; i < 420; i++) {
    const x = rand() * W, y = rand() * H, r = rand();
    if (pts.some(p => Math.hypot(p.x - x, p.y - y) < HALF + EDGE + 32)) continue;
    c.save(); c.translate(x, y); PROPS[t.prop](c, r); c.restore();
  }
}
const ground = document.createElement('canvas');   // uno solo para todos los circuitos: ocupa 13 MB
ground.width = W; ground.height = H;
function paintTrack(t, pts, jumps) {
  const c = ground.getContext('2d'), rand = rng(77);
  c.fillStyle = t.ground; c.fillRect(0, 0, W, H);
  c.fillStyle = t.dark;
  for (let i = 0; i < 1500; i++) c.fillRect(rand() * W, rand() * H, 4 + rand() * 12, 4);
  strokeRoad(c, pts, 2 * (HALF + EDGE) + 12, '#1b1420');
  strokeRoad(c, pts, 2 * (HALF + EDGE) + 12, '#fff', [26, 26]);
  strokeRoad(c, pts, 2 * (HALF + EDGE), t.dark);
  strokeRoad(c, pts, 2 * HALF + 14, '#fff');
  strokeRoad(c, pts, 2 * HALF + 14, '#e3262e', [22, 22]);
  strokeRoad(c, pts, 2 * HALF, t.road);
  strokeRoad(c, pts, 3, '#ffffff88', [24, 30]);
  jumps.forEach(j => drawJump(c, j, t.pit));
  drawStartLine(c, pts[0]); drawScenery(c, t, pts);
  return ground;
}

/* ---------- Estado ---------- */
const input = { x: 0, gas: false, brake: false };
const saved = (k, max, def) => { const v = store.get(k); return v === null ? def : Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)); };
let trackId = saved('track', TRACKS.length - 1, 0), mode = saved('mode', 1, 0), level = saved('level', 2, 1), cup = null, control = null, onFinish = null, track, state = 'menu', clock = 0, count = 0, lapStart = 0, bestLap = Infinity, paused = false;

const pointAt = t => Math.floor(t * track.pts.length);
function itemAt(type, idx, off) {
  const p = track.pts[mod(idx, track.pts.length)], x = p.x + p.nx * off, y = p.y + p.ny * off;
  return { type, p, idx, x, y, wait: 0 };
}
/* Una fila de conos se cierra en diagonal, sigue recta y se vuelve a abrir */
function coneRow(idx, side) {
  const row = [], sides = side === 0 ? [-1, 1] : [side], narrow = side === 0 ? 38 : 8;
  for (let k = 0; k < CONE.steps; k += 2) {
    const off = Math.max(narrow, 54 - 16 * Math.min(k / 2, (CONE.steps - 2 - k) / 2));
    for (const sd of sides) row.push(itemAt('cone', idx + k, sd * off));
  }
  return row;
}
function makeItems([type, t, value]) {
  if (type === 'jump') return [];
  return type === 'cones' ? coneRow(pointAt(t), value) : [itemAt(type, pointAt(t), value)];
}
function makeJump([, t]) {
  const idx = pointAt(t), p = track.pts[idx];
  return { idx, x: p.x, y: p.y, ang: p.ang };
}
/* Sitio libre para una llave: lejos de la salida, de los saltos, de los conos y de los demás objetos */
function moveKey(key) {
  const n = track.pts.length;
  for (let tries = 0; tries < 40; tries++) {
    const spot = itemAt('wrench', 14 + Math.floor(Math.random() * (n - 30)), Math.random() * 84 - 42);
    if (track.jumps.some(j => mod(spot.idx - j.idx + 6, n) < 6 + JUMP.steps + 8)) continue;
    if (track.cones.some(c => mod(spot.idx - c.idx + 2, n) < CONE.steps + 4)) continue;
    if (track.items.some(it => it !== key && Math.hypot(it.x - spot.x, it.y - spot.y) < 60)) continue;
    Object.assign(key, { x: spot.x, y: spot.y }); return;
  }
}
/* Lo que cambia el taller. up: niveles 0 a 4 de cada mejora, en el orden de UPGRADES */
function makeTune([motor, gears, tyres, wheel, chassis, turbo], pace) {
  const quick = 1 + .1 * gears;
  return {
    gas: PHYS.gas * pace * quick, drag: PHYS.drag * quick * (1 - .035 * motor),
    grip: PHYS.grip * (1 + .15 * tyres), wet: 1 + .5 * tyres, grass: 2.4 * (1 - .12 * tyres),
    steer: PHYS.steer * (1 + .05 * wheel), crash: 150 + 22 * chassis, cone: 300 * (1 - .15 * chassis),
    spin: .9 * (1 - .12 * chassis), boost: 1.5 + .35 * turbo
  };
}
const NO_UPGRADES = UPGRADES.map(() => 0);
const rules = () => LEVELS[cup ? cup.level : level];
const rivalPace = () => rules().pace * (cup ? .95 + .019 * cup.race : 1);   // en el campeonato los rivales también mejoran
function makeCar(who, slot) {
  const n = track.pts.length, back = 4 + Math.floor(slot / 2) * 4, p = track.pts[n - back], off = slot % 2 ? 26 : -26;
  const skill = [.9, .93, .97, .95][who];
  return {
    who, color: COLORS[who], human: false, x: p.x + p.nx * off, y: p.y + p.ny * off, ang: p.ang, vx: 0, vy: 0,
    idx: n - back, prog: -back, dist: 0, spin: 0, boost: 0, safe: 0, air: 0, cone: 0, laps: 0, wreck: null, slip: 0, slipDir: 1,
    lane: [-5, 24, -24, 10][who], done: 0, tune: makeTune(who === 0 && cup ? cup.up : NO_UPGRADES, who === 0 && cup ? 1 : skill * rivalPace())
  };
}
function loadTrack(id) {
  trackId = id;
  const theme = THEMES[TRACKS[id].theme];
  track = { ...TRACKS[id], ...theme, pts: sampleTrack(TRACKS[id].pts), cones: [], loose: [] };
  const list = TRACKS[id].items;
  track.jumps = list.filter(i => i[0] === 'jump').map(makeJump);
  track.cones = list.filter(i => i[0] === 'cones').map(([, t, side]) => ({ idx: pointAt(t), side }));
  track.items = list.flatMap(makeItems);
  for (let i = 0; cup && i < KEYS_ON_TRACK; i++) { const key = itemAt('wrench', 0, 0); moveKey(key); track.items.push(key); }
  resetRace();
}
function resetRace() {
  // en el campeonato se sale según la clasificación; si no, tú el último
  const grid = cup && cup.race > 0 ? standings().map(e => e.who) : [3, 2, 1, 0];
  track.cars = grid.map(makeCar);
  track.me = track.cars.find(c => c.who === 0);
  track.keys = 0; track.loose = [];
  for (const it of track.items) it.wait = 0;
  clock = 0; lapStart = 0; bestLap = Infinity;
}

/* ---------- Física ---------- */
function humanControl() {
  return { steer: input.x, gas: input.gas, brake: input.brake };
}
function slipUp(car, dt) {
  car.slip -= dt;
  if (car.slip <= 0 && clock > 4 && Math.random() < rules().slips * dt) { car.slip = .75; car.slipDir = Math.random() < .5 ? -1 : 1; }
}
/* Los rivales se apartan al lado libre cuando hay conos */
function laneOf(car) {
  const row = track.cones.find(c => mod(c.idx + CONE.steps - car.idx, track.pts.length) < CONE.steps + 9);
  return row ? -row.side * 32 : car.lane;
}
function aiControl(car) {
  if (car.slip > 0) return { steer: car.slipDir * .55, gas: true, brake: false };
  const lane = laneOf(car), n = track.pts.length, a = track.pts[(car.idx + 7) % n], far = track.pts[(car.idx + 13) % n];
  const want = Math.atan2(a.y + a.ny * lane - car.y, a.x + a.nx * lane - car.x), d = angDiff(want, car.ang);
  const bend = Math.abs(angDiff(far.ang, car.ang)), speed = Math.hypot(car.vx, car.vy);
  return { steer: Math.max(-1, Math.min(1, d * 4)), gas: bend < .75 || speed < 230, brake: bend > 1.15 && speed > 280 };
}
function surface(car) {
  let drag = (car.dist > HALF ? car.tune.grass : 0) + (car.cone > 0 ? CONE.drag : 0), grip = car.tune.grip;
  for (const it of track.items) {
    if (it.type !== 'water' && it.type !== 'mud' || Math.hypot(it.x - car.x, it.y - car.y) > RADIUS[it.type]) continue;
    if (it.type === 'water') { grip = car.tune.wet; drag += .3; } else drag += 2;
  }
  return { drag, grip };
}
function driveCar(car, ctl, dt) {
  const s = surface(car), c = Math.cos(car.ang), n = Math.sin(car.ang), free = car.spin <= 0;
  let f = car.vx * c + car.vy * n, l = -car.vx * n + car.vy * c;
  const push = car.tune.gas * (car.boost > 0 ? 1.55 : 1);
  if (free && ctl.gas) f += push * dt;
  if (free && ctl.brake) f = Math.max(Math.min(f, PHYS.reverse), f - PHYS.brake * dt);
  f -= f * (car.tune.drag + s.drag + (free ? 0 : 1.2)) * dt;
  l *= Math.exp(-s.grip * dt);
  if (free) car.ang += ctl.steer * car.tune.steer * Math.min(1, Math.abs(f) / 120) * Math.sign(f) * dt;
  car.vx = f * c - l * n; car.vy = f * n + l * c;
  car.x += car.vx * dt; car.y += car.vy * dt;
  car.spin -= dt; car.boost -= dt; car.safe -= dt;
}
function locate(car) {
  const n = track.pts.length; let best = 1e9, step = 0;
  for (let o = -5; o <= 5; o++) {
    const p = track.pts[mod(car.idx + o, n)], d = Math.hypot(p.x - car.x, p.y - car.y);
    if (d < best) { best = d; step = o; }
  }
  car.idx = mod(car.idx + step, n); car.prog += step; car.dist = best;
  const p = track.pts[car.idx], max = HALF + EDGE - 12;
  if (best <= max) return;
  const ux = (car.x - p.x) / best, uy = (car.y - p.y) / best, out = car.vx * ux + car.vy * uy;
  if (out > car.tune.crash) { crash(car, false); return; }
  car.x = p.x + ux * max; car.y = p.y + uy * max;
  if (out > 0) { car.vx -= 1.4 * out * ux; car.vy -= 1.4 * out * uy; }
}
/* Choque fuerte o caída al foso: el helicóptero trae un coche nuevo, siempre pasado el foso si está cerca */
const waiting = car => car.wreck !== null && car.wreck.t < CRASH.drop;
function stepsPastJump(car) {
  const past = JUMP.steps + 3, n = track.pts.length;
  const steps = track.jumps.map(j => mod(j.idx + past - car.idx, n)).find(k => k <= past + 10);
  return steps || 0;
}
function crash(car, fall) {
  const steps = stepsPastJump(car), idx = mod(car.idx + steps, track.pts.length), p = track.pts[idx];
  car.wreck = { t: 0, x: car.x, y: car.y, ang: car.ang, fall };
  Object.assign(car, { idx, prog: car.prog + steps, x: p.x, y: p.y, ang: p.ang, vx: 0, vy: 0, spin: 0, boost: 0, air: 0, cone: 0, dist: 0, safe: CRASH.drop + 1.5 });
  if (car.human) beep(70, .6);
}
function rescue(car, dt) {
  if (!car.wreck) return;
  const before = car.wreck.t; car.wreck.t += dt;
  if (car.human && Math.floor(before * 9) !== Math.floor(car.wreck.t * 9)) beep(55, .06);
  if (car.wreck.t >= CRASH.end) car.wreck = null;
}
function moveCar(car, dt) {
  rescue(car, dt);
  if (waiting(car)) { car.safe -= dt; return; }
  if (!car.human) slipUp(car, dt);
  if (car.air > 0) fly(car, dt); else driveCar(car, car.human ? control() : aiControl(car), dt);
  dragCone(car, dt);
  locate(car);
  if (!waiting(car) && car.air <= 0) { checkJumps(car, dt); touchItems(car); }
  countLaps(car);
}
/* En el aire no hay control: el vuelo dura siempre lo mismo, así que llega más lejos quien va más rápido */
function fly(car, dt) {
  car.x += car.vx * dt; car.y += car.vy * dt;
  car.air -= dt; car.safe -= dt;
  if (car.air <= 0 && car.human) beep(110, .1);
}
function checkJumps(car, dt) {
  for (const j of track.jumps) {
    const c = Math.cos(j.ang), n = Math.sin(j.ang), dx = car.x - j.x, dy = car.y - j.y;
    const along = dx * c + dy * n, side = Math.abs(dy * c - dx * n), speed = car.vx * c + car.vy * n;
    if (along < 0 || along > JUMP.gap || side > HALF + EDGE) continue;
    if (speed > 0 && along <= speed * dt + 1) { car.air = JUMP.air; if (car.human) beep(330, .2); } else crash(car, true);
    return;
  }
}
/* Un cono debajo frena hasta recorrer cierta distancia; entonces se suelta */
function dragCone(car, dt) {
  if (car.cone <= 0) return;
  car.cone -= Math.hypot(car.vx, car.vy) * dt;
  if (car.cone <= 0) track.loose.push({ x: car.x - 24 * Math.cos(car.ang), y: car.y - 24 * Math.sin(car.ang), ang: car.ang, t: 3 });
}
function spinOut(car) {
  if (car.safe > 0) return;
  car.spin = car.tune.spin; car.safe = car.tune.spin + 1.5;
  if (car.human) beep(160, .4);
}
const TOUCH = {
  oil: spinOut, tornado: spinOut,
  star(car, it) { car.boost = car.tune.boost; it.wait = 5; if (car.human) beep(880, .15); },
  cone(car, it) { it.wait = CONE.wait; if (car.cone <= 0) { car.cone = car.tune.cone; if (car.human) beep(200, .25); } },
  wrench(car, it) { if (!car.human) return; track.keys++; it.wait = 4; moveKey(it); beep(990, .12); }
};
function touchItems(car) {
  for (const it of track.items) {
    if (TOUCH[it.type] && it.wait <= 0 && Math.hypot(it.x - car.x, it.y - car.y) <= RADIUS[it.type]) TOUCH[it.type](car, it);
  }
}
function bumpCars() {
  const cs = track.cars.filter(c => !waiting(c) && c.air <= 0);
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (d >= 30) continue;
    const ux = dx / d, uy = dy / d, gap = (30 - d) / 2, rel = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
    a.x -= ux * gap; a.y -= uy * gap; b.x += ux * gap; b.y += uy * gap;
    if (rel > 0) { const k = rel * .7; a.vx -= k * ux; a.vy -= k * uy; b.vx += k * ux; b.vy += k * uy; }
  }
}
function moveItems(dt) {
  for (const l of track.loose) l.t -= dt;
  track.loose = track.loose.filter(l => l.t > 0);
  for (const it of track.items) {
    it.wait -= dt;
    if (it.type === 'tornado') { const o = Math.sin(clock * 1.1 + it.p.x) * 80; it.x = it.p.x + it.p.nx * o; it.y = it.p.y + it.p.ny * o; }
  }
}
/* Una vuelta solo cuenta al completarla entera: volver a cruzar la meta marcha atrás no suma */
function countLaps(car) {
  if (car.done || car.prog < (car.laps + 1) * track.pts.length) return;
  car.laps++;
  if (car.human) { bestLap = Math.min(bestLap, clock - lapStart); lapStart = clock; beep(660, .12); }
  if (car.laps === LAPS && state === 'race') { car.done = clock; if (car.human) onFinish(); }
}
function tick(dt) {
  if (count > 0) {
    const was = Math.ceil(count); count -= dt;
    if (Math.ceil(count) !== was) beep(count > 0 ? 440 : 880, .2);
    return;
  }
  clock += dt; moveItems(dt);
  for (const car of track.cars) moveCar(car, dt);
  bumpCars();
}
const ranking = () => [...track.cars].sort((a, b) => (a.done || Infinity) - (b.done || Infinity) || b.prog - a.prog);
const place = () => 1 + ranking().indexOf(track.me);

/* ---------- Dibujo ---------- */
const view = $('view'), g = view.getContext('2d');
const cam = { x: 0, y: 0 };
let vw = 0, vh = 0, dpr = 1;
const inset = { top: 0, right: 0 };                // hueco de la cámara frontal
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); vw = innerWidth; vh = innerHeight;
  const pad = getComputedStyle($('menu'));
  inset.top = parseFloat(pad.paddingTop) || 0; inset.right = parseFloat(pad.paddingRight) || 0;
  view.width = vw * dpr; view.height = vh * dpr;
}
const carShape = [[-21,-12,42,24,5,null],[-19,-15,10,5,1,'#1b1420'],[9,-15,10,5,1,'#1b1420'],[-19,10,10,5,1,'#1b1420'],[9,10,10,5,1,'#1b1420'],[-21,-3,42,6,0,'#ffffffcc'],[-10,-8,18,16,4,'#1b1420'],[2,-7,5,14,2,'#9fdcf5'],[-23,-13,5,26,1,'#1b1420'],[17,-9,4,5,1,'#fff6d8'],[17,4,4,5,1,'#fff6d8']];
function drawCar(car) {
  const high = car.air > 0 ? Math.sin(Math.PI * (1 - car.air / JUMP.air)) : 0;
  g.save(); g.translate(car.x, car.y);
  const a = car.ang + (car.spin > 0 ? (1 - car.spin / car.tune.spin) * 4 * Math.PI : 0);
  g.save(); g.translate(4 + 22 * high, 6 + 30 * high); g.rotate(a); g.fillStyle = '#0004'; g.fillRect(-21, -13, 42, 26); g.restore();
  g.rotate(a); g.scale(1 + .4 * high, 1 + .4 * high);
  if (car.cone > 0) { g.save(); g.translate(24, 0); drawCone(1); g.restore(); }
  if (car.boost > 0) { g.fillStyle = '#ffc917'; g.beginPath(); g.moveTo(-22, -8); g.lineTo(-36 - Math.random() * 14, 0); g.lineTo(-22, 8); g.fill(); }
  for (const [x, y, w, h, r, col] of carShape) { g.fillStyle = col || car.color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  g.restore();
}
function drawFall(car) {
  const w = car.wreck, k = 1 - w.t / .5; if (k <= 0) return;
  g.save(); g.translate(w.x, w.y); g.scale(k, k); drawCar({ ...car, x: 0, y: 0, ang: w.ang + w.t * 5 }); g.restore();
}
function drawBlast(car) {
  const w = car.wreck, t = w.fall ? w.t - .4 : w.t;
  if (w.fall) drawFall(car);
  if (t < 0 || t > .9) return;
  const k = t / .9; g.save(); g.translate(w.x, w.y); g.rotate(k); g.globalAlpha = 1 - k * k;
  star(g, 30 + 60 * k, 16 + 32 * k, 9, '#e3262e'); star(g, 22 + 40 * k, 12 + 20 * k, 9, '#ffc917'); blob(g, 0, 0, 14 + 12 * k, '#fff6d8');
  g.restore();
}
/* Posición del helicóptero respecto al punto de entrega: llega, suelta y se va */
function heliOffset(t) {
  if (t < CRASH.drop) { const k = Math.max(0, 1 - t / 1.8) ** 2; return { x: -900 * k, y: -420 * k }; }
  const k = ((t - CRASH.drop) / (CRASH.end - CRASH.drop)) ** 2; return { x: 1000 * k, y: -420 * k };
}
function drawHeli(car) {
  const t = car.wreck.t, o = heliOffset(t), x = car.x + o.x, y = car.y + o.y;
  g.fillStyle = '#0003'; g.beginPath(); g.ellipse(x + 34, y + 30, 46, 30, 0, 0, 7); g.fill();
  if (t < CRASH.drop) {
    drawCar({ ...car, x, y });
    g.strokeStyle = '#1b1420'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x, y - 62); g.lineTo(x + 14, y); g.stroke();
  }
  g.save(); g.translate(x, y - 66);
  g.fillStyle = '#1b1420'; g.fillRect(-34, -25, 62, 4); g.fillRect(-34, 21, 62, 4);
  g.fillStyle = '#f07d1a'; g.beginPath(); g.moveTo(-10, -9); g.lineTo(-78, -4); g.lineTo(-78, 4); g.lineTo(-10, 9); g.fill();
  g.fillRect(-84, -15, 9, 30);
  g.beginPath(); g.ellipse(4, 0, 36, 19, 0, 0, 7); g.fill();
  g.fillStyle = '#9fdcf5'; g.beginPath(); g.ellipse(22, 0, 15, 13, 0, 0, 7); g.fill();
  g.fillStyle = '#fff6d8'; g.fillRect(-20, -17, 7, 34);
  g.rotate(clock * 26); g.fillStyle = '#1b1420cc';
  for (let i = 0; i < 2; i++) { g.fillRect(-62, -3.5, 124, 7); g.rotate(Math.PI / 2); }
  blob(g, 0, 0, 7, '#1b1420'); g.restore();
}
function drawCone(alpha) {
  g.globalAlpha = alpha; g.fillStyle = '#1b1420'; g.fillRect(-12, -12, 24, 24); g.fillStyle = '#ff7a1a'; g.fillRect(-10, -10, 20, 20);
  blob(g, 0, 0, 8.5, '#fff'); blob(g, 0, 0, 5.5, '#ff7a1a'); blob(g, 0, 0, 2.2, '#1b1420'); g.globalAlpha = 1;
}
const ITEM_ART = {
  cone() { g.fillStyle = '#0003'; g.fillRect(-8, -6, 24, 24); drawCone(1); },
  wrench() {
    const s = 1.1 + Math.sin(performance.now() / 180) * .1; g.scale(s, s);
    blob(g, 0, 0, 23, '#1b1420'); blob(g, 0, 0, 19, '#35c5f0'); g.rotate(-.8);
    g.fillStyle = '#fff'; g.fillRect(-10, -3.5, 20, 7);
    for (const e of [-1, 1]) { blob(g, 11 * e, 0, 7, '#fff'); g.fillStyle = '#35c5f0'; g.fillRect(e > 0 ? 11 : -19, -2.6, 8, 5.2); }
  },
  oil() { puddle('#17131d', 24); blob(g, -7, -6, 5, '#6c4a9c'); blob(g, 3, 2, 4, '#3c7f9b'); },
  water() { puddle('#3d8fd6', 34); blob(g, -9, -8, 7, '#a9dcff'); },
  mud() { puddle('#6b4423', 36); blob(g, 8, 6, 8, '#855a32'); blob(g, -10, -4, 5, '#855a32'); },
  star() { const s = 1 + Math.sin(performance.now() / 160) * .1; g.scale(s, s); star(g, 25, 12, 5, '#1b1420'); star(g, 20, 9, 5, '#ffc917'); },
  tornado() {
    const t = performance.now() / 90;
    for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? '#fff' : '#8d93a6'; g.lineWidth = 5; g.beginPath(); g.ellipse(Math.sin(t / 3 + i) * 4, 18 - i * 9, 6 + i * 5, 3 + i * 1.6, 0, t + i, t + i + 5); g.stroke(); }
  }
};
function puddle(color, r) { blob(g, 0, 0, r * .8, color); blob(g, r * .5, r * .25, r * .5, color); blob(g, -r * .5, r * .2, r * .52, color); blob(g, r * .15, -r * .5, r * .45, color); }
function drawItem(it) { if (it.wait > 0) return; g.save(); g.translate(it.x, it.y); ITEM_ART[it.type](); g.restore(); }

function follow(dt) {
  const step = 1 - .88 ** (dt * 60);               // según el tiempo, no por fotograma: igual a 60 y a 120 Hz
  const me = track.me, zoom = Math.max(.62, Math.min(1.6, vw / 1000)), portrait = vh > vw;
  const tx = me.x + me.vx * .28, ty = me.y + me.vy * .28;
  cam.x += (tx - cam.x) * step; cam.y += (ty - cam.y) * step;
  const cy = vh * (state === 'menu' ? .2 : portrait ? .42 : .5);
  return { zoom, x: vw / 2 - cam.x * zoom, y: cy - cam.y * zoom };
}
/* Se pinta una vez, la primera que se ve */
function paintOnce() {
  if (track.img) return;
  track.img = paintTrack(track, track.pts, track.jumps);
  document.body.style.background = track.ground;
}
function render(dt) {
  paintOnce();
  const v = follow(dt);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = track.ground; g.fillRect(0, 0, vw, vh);
  g.setTransform(dpr * v.zoom, 0, 0, dpr * v.zoom, dpr * v.x, dpr * v.y);
  g.drawImage(track.img, 0, 0);
  track.items.filter(i => i.type !== 'tornado').forEach(drawItem);
  for (const l of track.loose) { g.save(); g.translate(l.x, l.y); g.rotate(l.ang + l.t); drawCone(Math.min(1, l.t)); g.restore(); }
  track.cars.filter(c => !waiting(c)).sort((a, b) => a.air - b.air).forEach(drawCar);
  track.items.filter(i => i.type === 'tornado').forEach(drawItem);
  const wrecked = track.cars.filter(c => c.wreck);
  wrecked.forEach(drawBlast); wrecked.forEach(drawHeli);
  if (state !== 'menu') { drawMap(); drawHud(); }
}
function drawMap() {
  const s = 124 / W; g.setTransform(dpr, 0, 0, dpr, dpr * (vw - 136 - inset.right), dpr * (68 + inset.top));
  g.fillStyle = '#1b1420cc'; g.fillRect(-6, -6, 136, H * s + 12);
  g.scale(s, s); strokeRoad(g, track.pts, 70, '#fff');
  for (const c of track.cars) blob(g, c.x, c.y, c === track.me ? 100 : 70, c.color);
}
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function setText(id, s) { if ($(id).textContent !== s) $(id).textContent = s; }
function drawHud() {
  const n = track.pts.length;
  setText('pos', place() + 'º');
  setText('lap', `Vuelta ${Math.max(1, Math.min(LAPS, Math.floor(track.me.prog / n) + 1))}/${LAPS}`);
  setText('time', fmt(track.me.done || clock));
  $('keys').hidden = !cup;
  if (cup) setText('keys', `Llaves ${cup.keys + track.keys}`);
  setText('msg', count > 0 ? String(Math.ceil(count)) : clock < .8 && state === 'race' ? '¡Ya!' : '');
}

/* ---------- Sonido ---------- */
let audio = null, engine = null, soundOn = store.get('sound') !== 'no';
function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (audio) { audio.resume(); return; }           // tras una llamada u otra app, el sistema lo deja suspendido
  if (!AC) return;
  audio = new AC(); const o = audio.createOscillator(), f = audio.createBiquadFilter(), v = audio.createGain();
  o.type = 'sawtooth'; f.frequency.value = 500; v.gain.value = 0; o.connect(f).connect(v).connect(audio.destination); o.start();
  engine = { o, v };
}
function beep(freq, len) {
  if (!audio || !soundOn || state === 'menu') return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
  o.type = 'square'; o.frequency.value = freq; v.gain.setValueAtTime(.06, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v).connect(audio.destination); o.start(); o.stop(t + len);
}
function toggleSound() { soundOn = !soundOn; store.set('sound', soundOn ? 'yes' : 'no'); }
function engineSound() {
  if (!engine) return;
  const sp = Math.hypot(track.me.vx, track.me.vy), on = soundOn && state === 'race' && !paused;
  engine.o.frequency.setTargetAtTime(45 + sp * .35, audio.currentTime, .05);
  engine.v.gain.setTargetAtTime(on ? .05 : 0, audio.currentTime, .05);
}

/* ---------- Menú y bucle ---------- */
/* Qué partes del panel se ven en cada pantalla */
const PARTS = ['tracks', 'modes', 'levels', 'table', 'shop', 'prefs', 'restart', 'leave'];
const SCREENS = {
  single: ['tracks', 'modes', 'levels', 'prefs'], cup: ['modes', 'levels', 'prefs'], cupSaved: ['modes', 'restart', 'prefs'],
  table: ['table', 'leave'], shop: ['shop', 'leave'], pauseSingle: ['tracks', 'leave', 'prefs'], pauseCup: ['leave', 'prefs']
};
let onGo = null;
function showMenu(screen, title, info, go, action) {
  $('title').textContent = title; $('info').textContent = info; $('go').textContent = go; onGo = action;
  for (const id of PARTS) $(id).hidden = !SCREENS[screen].includes(id);
  $('menu').hidden = false; $('menu').scrollTop = 0; $('pads').hidden = $('hud').hidden = true; $('msg').textContent = '';
}
function goHome() {
  paused = false; cup = null; state = 'menu'; clearInput(); loadTrack(saved('track', TRACKS.length - 1, 0)); lookAtMe(); markTrack();
  if (mode === 0) { showMenu('single', 'Minibólidos', `${LAPS} vueltas contra tres rivales. Desliza para ver los ${TRACKS.length} circuitos.`, 'Correr', startRace); return; }
  const old = loadCup();
  if (old) showMenu('cupSaved', 'Minibólidos', `Tienes un campeonato a medias en nivel ${LEVELS[old.level].name.toLowerCase()}, con ${old.points[0]} puntos.`, `Seguir: carrera ${old.race + 1} de ${CUP_RACES}`, () => { cup = old; showShop(); });
  else showMenu('cup', 'Minibólidos', `${CUP_RACES} circuitos al azar de los ${TRACKS.length}. Recoge llaves en la pista y mejora el coche entre carreras.`, 'Empezar campeonato', () => { cup = newCup(); saveCup(); startRace(); });
}
function lookAtMe() { cam.x = track.me.x; cam.y = track.me.y; }
function startRace() {
  if (cup) loadTrack(cup.order[cup.race]); else resetRace();
  track.me.human = true; state = 'race'; count = 3; lookAtMe(); openTrack();
}
function resume() { paused = false; openTrack(); }
function openTrack() { $('menu').hidden = true; $('pads').hidden = $('hud').hidden = false; }
function finish() {
  const key = (cup ? 'cuplap' : 'lap') + trackId,   // el coche mejorado del campeonato tiene sus propios récords
     old = Number(store.get(key)) || Infinity, pos = place();
  if (bestLap < old) store.set(key, bestLap);
  if (cup) award(pos, ranking());
  track.me.human = false; clearInput(); state = 'over';
  const record = bestLap < old ? 'Es tu nuevo récord.' : `Tu récord es ${fmt(old)}.`;
  setTimeout(cup ? showCup : showResult, 1200, pos, `Mejor vuelta ${fmt(bestLap)}. ${record}`);
}
const headline = pos => pos === 1 ? '¡Ganaste!' : `Has quedado ${pos}º`;
function showResult(pos, times) { showMenu('single', headline(pos), `Tiempo ${fmt(track.me.done)}. ${times}`, 'Otra carrera', startRace); }

/* ---------- Campeonato ---------- */
function newCup() {
  const ids = TRACKS.map((_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const zeros = COLORS.map(() => 0);
  return { order: ids.slice(0, CUP_RACES).sort((a, b) => a - b), race: 0, level, points: zeros, last: zeros, keys: 0, up: [...NO_UPGRADES] };
}
const saveCup = () => store.set('cup', cup.race < CUP_RACES ? JSON.stringify(cup) : '');
const listOf = (a, len, max) => Array.isArray(a) && a.length === len && a.every(v => Number.isInteger(v) && v >= 0 && v <= max);
function validCup(c) {
  return listOf(c?.order, CUP_RACES, TRACKS.length - 1) && listOf([c.race, c.level], 2, CUP_RACES - 1) && c.level < LEVELS.length
    && listOf(c.points, COLORS.length, 999) && listOf(c.last, COLORS.length, 999) && listOf(c.up, UPGRADES.length, COSTS.length) && listOf([c.keys], 1, 9999);
}
function loadCup() {
  try { const c = JSON.parse(store.get('cup') || 'null'); return validCup(c) ? c : null; } catch { return null; } // guardado dañado: se empieza de cero
}
function award(pos, order) {
  cup.last = COLORS.map(() => 0); cup.points = [...cup.points];
  order.forEach((c, i) => { cup.last[c.who] = POINTS[i]; cup.points[c.who] += POINTS[i]; });
  cup.keys += track.keys + KEYS_BONUS[pos - 1]; cup.race++; saveCup();
}
// A igualdad de puntos va delante quien quedó mejor en la última carrera
const standings = () => cup.points.map((pts, who) => ({ who, pts, last: cup.last[who] })).sort((a, b) => b.pts - a.pts || b.last - a.last);
function showCup(pos, times) {
  const order = standings(), final = 1 + order.findIndex(e => e.who === 0);
  $('table').innerHTML = order.map((e, i) => `<li class="${e.who ? '' : 'me'}" style="--c:${COLORS[e.who]}">${i + 1}º <i></i>${NAMES[e.who]}<b>${e.pts} pt</b><small>+${e.last}</small></li>`).join('');
  if (cup.race === CUP_RACES) { showMenu('table', final === 1 ? '¡Campeón!' : `${final}º en la final`, `Campeonato en nivel ${rules().name.toLowerCase()} terminado. ${times}`, 'Nuevo campeonato', goHome); return; }
  showMenu('table', headline(pos), `Carrera ${cup.race} de ${CUP_RACES}. Llaves: ${track.keys} de la pista y ${KEYS_BONUS[pos - 1]} por tu puesto.`, 'Ir al taller', showShop);
}
function showShop() {
  $('shop').innerHTML = UPGRADES.map(([name, what], i) => {
    const n = cup.up[i], cost = COSTS[n], pips = COSTS.map((_, k) => `<u class="${k < n ? 'on' : ''}"></u>`).join('');
    return `<button data-i="${i}" ${cost <= cup.keys ? '' : 'disabled'}><span>${name}<small>${what}</small></span><em>${pips}</em><b>${cost ? `${cost} llaves` : 'Al máximo'}</b></button>`;
  }).join('');
  showMenu('shop', 'Taller', `Tienes ${cup.keys} llaves. Carrera ${cup.race + 1} de ${CUP_RACES}.`, `Correr en ${TRACKS[cup.order[cup.race]].name}`, startRace);
}
function buy(i) {
  const cost = COSTS[cup.up[i]];
  if (!(cost <= cup.keys)) return;
  cup.keys -= cost; cup.up[i]++; saveCup(); showShop();
}
function pause() {
  if (state !== 'race' || paused) return;
  paused = true; clearInput(); engineSound();
  if (cup) showMenu('pauseCup', 'Pausa', 'Si sales, el campeonato se guarda y esta carrera se repite.', 'Seguir', resume);
  else showMenu('pauseSingle', 'Pausa', 'Si cambias de circuito, empieza una carrera nueva.', 'Seguir', resume);
}
/* Botón Atrás de Android (lo llama MainActivity). false: no hay nada que cerrar y la app puede salir */
function goBack() {
  if (state === 'race' && !paused) { pause(); return true; }
  if ($('menu').hidden) return true;               // la carrera acaba de terminar: el resultado está al salir
  if (state === 'menu' && $('leave').hidden) return false;
  goHome(); return true;
}
window.goBack = goBack;
function clearInput() { Object.assign(input, { x: 0, gas: false, brake: false }); lightPads(); }

function buildTrackButtons() {
  $('tracks').innerHTML = TRACKS.map((t, i) => `<button style="--c:${THEMES[t.theme].ground}" data-i="${i}" aria-pressed="${i === trackId}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><polygon points="${sampleTrack(t.pts).map(p => p.x.toFixed() + ',' + p.y.toFixed()).join(' ')}" fill="none" stroke="#1b1420" stroke-width="110" stroke-linejoin="round"/></svg>${t.name}</button>`).join('');
}
function markTrack() { [...$('tracks').children].forEach((b, i) => b.setAttribute('aria-pressed', i === trackId)); }
$('tracks').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  store.set('track', b.dataset.i); goHome();
});
function segment(id, labels, current, pick) {
  $(id).innerHTML = labels.map((l, i) => `<button class="seg" data-i="${i}" aria-pressed="${i === current}">${l}</button>`).join('');
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $(id).children) x.setAttribute('aria-pressed', x === b);
    pick(Number(b.dataset.i));
  });
}
segment('modes', MODES, mode, i => { mode = i; store.set('mode', i); goHome(); });
segment('levels', LEVELS.map(l => l.name), level, i => { level = i; store.set('level', i); });
$('quit').addEventListener('click', goHome);
$('go').addEventListener('click', () => { startAudio(); onGo(); });
$('shop').addEventListener('click', e => { const b = e.target.closest('button'); if (b) buy(Number(b.dataset.i)); });
$('restart').addEventListener('click', () => { store.set('cup', ''); goHome(); });
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function showOptions() {
  const right = store.get('side') === 'right' || $('pads').classList.contains('swap');
  $('pads').classList.toggle('swap', right);
  $('swap').textContent = `Flechas: ${right ? 'derecha' : 'izquierda'}`;
  $('sound').textContent = `Sonido: ${soundOn ? 'sí' : 'no'}`; $('sound').setAttribute('aria-pressed', soundOn);
}
$('swap').addEventListener('click', () => { store.set('side', $('pads').classList.toggle('swap') ? 'right' : 'left'); showOptions(); });
$('sound').addEventListener('click', () => { toggleSound(); showOptions(); });

/* Flechas de giro: se puede deslizar el pulgar de una a otra sin levantarlo */
function steerAt(e) {
  const r = $('steer').getBoundingClientRect();
  input.x = e.clientX < r.left + r.width / 2 ? -1 : 1; lightPads();
}
function lightPads() {
  $('steer').querySelector('.l').classList.toggle('on', input.x < 0);
  $('steer').querySelector('.r').classList.toggle('on', input.x > 0);
  for (const k of ['gas', 'brake']) $(k).classList.toggle('on', input[k]);
}
function hold(el, down, up) {
  let id = null;
  const end = e => { if (e.pointerId !== id) return; id = null; up(); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); down(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) down(e); });
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
hold($('steer'), steerAt, () => { input.x = 0; lightPads(); });
for (const k of ['gas', 'brake']) {
  const set = on => () => { input[k] = on; lightPads(); };
  hold($(k), set(true), set(false));
}
const KEYS = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['gas', true], ArrowDown: ['brake', true] };
addEventListener('keydown', e => { const k = KEYS[e.key]; if (k && state === 'race') { e.preventDefault(); input[k[0]] = k[1]; lightPads(); } if (e.key === 'Escape') pause(); });
addEventListener('keyup', e => { const k = KEYS[e.key]; if (k && input[k[0]] === k[1]) { input[k[0]] = k[0] === 'x' ? 0 : false; lightPads(); } });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', resize);

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.max(0, now - last) / 1000; last = now;
  acc = Math.min(acc + dt, .1);
  while (acc >= STEP) { if (!paused) tick(STEP); acc -= STEP; }
  render(dt); engineSound(); requestAnimationFrame(frame);
}
control = humanControl; onFinish = finish;
resize(); buildTrackButtons(); showOptions(); goHome();
requestAnimationFrame(frame);
