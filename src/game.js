'use strict';
const $ = id => document.getElementById(id);
const W = 2200, H = 1500, HALF = 62, EDGE = 45, LAPS = 3, STEP = 1 / 120;
const PHYS = { gas: 430, drag: 1.12, brake: 640, reverse: -90, steer: 2.9, grip: 7 };

// Cada peligro o bonus: [tipo, fracción de vuelta, desplazamiento lateral]
const TRACKS = [
  { name: 'La Dehesa', ground: '#4f9a3a', dark: '#43872f', road: '#55515c', prop: 'tree',
    pts: [[600,1290],[1200,1310],[1800,1260],[2010,1000],[1760,760],[1960,460],[1720,210],[1290,240],[1130,580],[800,680],[680,330],[370,210],[190,560],[330,880],[220,1160]],
    items: [['oil',.17,-22],['star',.24,25],['water',.36,20],['tornado',.45,0],['star',.55,-20],['mud',.66,24],['oil',.78,20],['star',.88,0]] },
  { name: 'Cañón Rojo', ground: '#d9793a', dark: '#c4652b', road: '#5e4a50', prop: 'cactus',
    pts: [[500,230],[1000,200],[1550,240],[1980,330],[1960,680],[1520,690],[1180,860],[1500,1070],[1960,1100],[1850,1340],[1200,1310],[620,1320],[560,960],[240,740],[230,380]],
    items: [['star',.13,-25],['oil',.22,20],['tornado',.33,0],['mud',.42,-20],['star',.5,20],['oil',.61,-24],['tornado',.7,0],['star',.8,0],['mud',.9,22]] },
  { name: 'Puerto Blanco', ground: '#dfeaf2', dark: '#c6d8e6', road: '#5b6478', prop: 'pine',
    pts: [[220,1000],[260,640],[230,320],[560,190],[800,470],[1120,700],[1340,370],[1760,200],[2000,500],[1760,820],[1970,1160],[1600,1330],[1180,1130],[740,1310],[340,1290]],
    items: [['water',.14,15],['star',.22,-20],['water',.33,-22],['oil',.43,18],['star',.52,22],['tornado',.6,0],['water',.7,0],['oil',.8,-20],['star',.9,20]] }
];
const CRASH = { speed: 150, drop: 2.3, end: 3.6 };   // golpe mínimo, segundo en que suelta el coche y fin del vuelo
const COLORS = ['#e3262e', '#2462d8', '#ffc917', '#8a35b8'];
const NAMES = ['Tú', 'Azul', 'Amarillo', 'Morado'];
const POINTS = [10, 6, 4, 2];
const MODES = ['Carrera suelta', 'Campeonato'];
// pace: velocidad de los rivales; slips: despistes por segundo
const LEVELS = [{ name: 'Fácil', pace: .86, slips: .06 }, { name: 'Normal', pace: 1, slips: .018 }, { name: 'Difícil', pace: 1.08, slips: .008 }];
const RADIUS = { oil: 24, water: 34, mud: 36, star: 24, tornado: 26 };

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
function drawScenery(c, t, pts) {
  const rand = rng(t.name.length * 991 + 7);
  for (let i = 0; i < 420; i++) {
    const x = rand() * W, y = rand() * H, r = rand();
    if (pts.some(p => Math.hypot(p.x - x, p.y - y) < HALF + EDGE + 32)) continue;
    c.save(); c.translate(x, y); PROPS[t.prop](c, r); c.restore();
  }
}
function paintTrack(t, pts) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), rand = rng(77);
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
  drawStartLine(c, pts[0]); drawScenery(c, t, pts);
  return cv;
}

/* ---------- Estado ---------- */
const input = { x: 0, y: 0, gas: false, brake: false };
const saved = (k, max, def) => { const v = store.get(k); return v === null ? def : Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)); };
let trackId = saved('track', 2, 0), mode = saved('mode', 1, 0), level = saved('level', 2, 1), cup = null, track, state = 'menu', clock = 0, count = 0, lapStart = 0, bestLap = Infinity, paused = false;

function makeItem([type, t, off]) {
  const p = track.pts[Math.floor(t * track.pts.length)];
  return { type, p, off, x: p.x + p.nx * off, y: p.y + p.ny * off, wait: 0 };
}
function makeCar(i) {
  const n = track.pts.length, back = 4 + Math.floor(i / 2) * 4, p = track.pts[n - back], off = i % 2 ? 26 : -26;
  return { human: false, x: p.x + p.nx * off, y: p.y + p.ny * off, ang: p.ang, vx: 0, vy: 0, idx: n - back, prog: -back, dist: 0, spin: 0, boost: 0, safe: 0, lane: [10, -24, 24, -5][i], top: -1, wreck: null, slip: 0, slipDir: 1, skill: [.95, .97, .93, .9][i], done: 0 };
}
function loadTrack(id) {
  trackId = id; const t = TRACKS[id], pts = sampleTrack(t.pts);
  track = { ...t, pts, img: paintTrack(t, pts) };
  track.items = t.items.map(makeItem);
  document.body.style.background = t.ground;
  resetRace();
}
function resetRace() {
  track.cars = [3, 2, 1, 0].map((c, slot) => ({ ...makeCar(slot), who: c, color: COLORS[c] }));
  track.me = track.cars[3];
  clock = 0; lapStart = 0; bestLap = Infinity;
}

/* ---------- Física ---------- */
function humanControl() {
  return { steer: input.x, gas: input.gas || input.y < 0, brake: input.brake || input.y > 0 };
}
function slipUp(car, dt) {
  car.slip -= dt;
  if (car.slip <= 0 && clock > 4 && Math.random() < LEVELS[level].slips * dt) { car.slip = .75; car.slipDir = Math.random() < .5 ? -1 : 1; }
}
function aiControl(car) {
  if (car.slip > 0) return { steer: car.slipDir * .55, gas: true, brake: false };
  const n = track.pts.length, a = track.pts[(car.idx + 7) % n], far = track.pts[(car.idx + 13) % n];
  const want = Math.atan2(a.y + a.ny * car.lane - car.y, a.x + a.nx * car.lane - car.x), d = angDiff(want, car.ang);
  const bend = Math.abs(angDiff(far.ang, car.ang)), speed = Math.hypot(car.vx, car.vy);
  return { steer: Math.max(-1, Math.min(1, d * 4)), gas: bend < .75 || speed < 230, brake: bend > 1.15 && speed > 280 };
}
function surface(car) {
  let drag = car.dist > HALF ? 2.4 : 0, grip = PHYS.grip;
  for (const it of track.items) {
    if (it.type !== 'water' && it.type !== 'mud' || Math.hypot(it.x - car.x, it.y - car.y) > RADIUS[it.type]) continue;
    if (it.type === 'water') { grip = 1; drag += .3; } else drag += 2;
  }
  return { drag, grip };
}
function driveCar(car, ctl, dt) {
  const s = surface(car), c = Math.cos(car.ang), n = Math.sin(car.ang), free = car.spin <= 0;
  let f = car.vx * c + car.vy * n, l = -car.vx * n + car.vy * c;
  const push = PHYS.gas * (car.human ? 1 : car.skill * LEVELS[level].pace) * (car.boost > 0 ? 1.55 : 1);
  if (free && ctl.gas) f += push * dt;
  if (free && ctl.brake) f = Math.max(Math.min(f, PHYS.reverse), f - PHYS.brake * dt);
  f -= f * (PHYS.drag + s.drag + (free ? 0 : 1.2)) * dt;
  l *= Math.exp(-s.grip * dt);
  if (free) car.ang += ctl.steer * PHYS.steer * Math.min(1, Math.abs(f) / 120) * Math.sign(f) * dt;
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
  if (out > CRASH.speed) { crash(car, p); return; }
  car.x = p.x + ux * max; car.y = p.y + uy * max;
  if (out > 0) { car.vx -= 1.4 * out * ux; car.vy -= 1.4 * out * uy; }
}
/* Choque fuerte: explosión y un helicóptero trae un coche nuevo al centro de la pista */
const waiting = car => car.wreck !== null && car.wreck.t < CRASH.drop;
function crash(car, p) {
  car.wreck = { t: 0, x: car.x, y: car.y };
  Object.assign(car, { x: p.x, y: p.y, ang: p.ang, vx: 0, vy: 0, spin: 0, boost: 0, dist: 0, safe: CRASH.drop + 1.5 });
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
  const before = car.prog;
  driveCar(car, car.human ? humanControl() : aiControl(car), dt);
  locate(car); countLaps(car, before);
  if (!waiting(car)) touchItems(car);
}
function touchItems(car) {
  for (const it of track.items) {
    if (it.wait > 0 || Math.hypot(it.x - car.x, it.y - car.y) > RADIUS[it.type]) continue;
    if (it.type === 'star') { car.boost = 1.5; it.wait = 5; if (car.human) beep(880, .15); }
    else if ((it.type === 'oil' || it.type === 'tornado') && car.safe <= 0) { car.spin = .9; car.safe = 2.4; if (car.human) beep(160, .4); }
  }
}
function bumpCars() {
  const cs = track.cars.filter(c => !waiting(c));
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    if (d >= 30) continue;
    const ux = dx / d, uy = dy / d, gap = (30 - d) / 2, rel = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
    a.x -= ux * gap; a.y -= uy * gap; b.x += ux * gap; b.y += uy * gap;
    if (rel > 0) { const k = rel * .7; a.vx -= k * ux; a.vy -= k * uy; b.vx += k * ux; b.vy += k * uy; }
  }
}
function moveItems(dt) {
  for (const it of track.items) {
    it.wait -= dt;
    if (it.type === 'tornado') { const o = Math.sin(clock * 1.1 + it.p.x) * 80; it.x = it.p.x + it.p.nx * o; it.y = it.p.y + it.p.ny * o; }
  }
}
function countLaps(car, before) {
  const n = track.pts.length;
  if (car.done || Math.floor(car.prog / n) <= Math.floor(before / n) || car.prog < car.top) return;
  car.top = car.prog;
  if (car.human && car.prog >= n) { bestLap = Math.min(bestLap, clock - lapStart); lapStart = clock; beep(660, .12); }
  if (car.prog >= LAPS * n && state === 'race') { car.done = clock; if (car.human) finish(); }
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
  g.save(); g.translate(car.x, car.y);
  const a = car.ang + (car.spin > 0 ? (1 - car.spin / .9) * 4 * Math.PI : 0);
  g.save(); g.translate(4, 6); g.rotate(a); g.fillStyle = '#0004'; g.fillRect(-21, -13, 42, 26); g.restore();
  g.rotate(a);
  if (car.boost > 0) { g.fillStyle = '#ffc917'; g.beginPath(); g.moveTo(-22, -8); g.lineTo(-36 - Math.random() * 14, 0); g.lineTo(-22, 8); g.fill(); }
  for (const [x, y, w, h, r, col] of carShape) { g.fillStyle = col || car.color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  g.restore();
}
function drawBlast(w) {
  if (w.t > .9) return;
  const k = w.t / .9; g.save(); g.translate(w.x, w.y); g.rotate(k); g.globalAlpha = 1 - k * k;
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
const ITEM_ART = {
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

function follow() {
  const me = track.me, zoom = Math.max(.62, Math.min(1.6, vw / 1000)), portrait = vh > vw;
  const tx = me.x + me.vx * .28, ty = me.y + me.vy * .28;
  cam.x += (tx - cam.x) * .12; cam.y += (ty - cam.y) * .12;
  const cy = vh * (state === 'menu' ? .2 : portrait ? .42 : .5);
  return { zoom, x: vw / 2 - cam.x * zoom, y: cy - cam.y * zoom };
}
function render() {
  const v = follow();
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = track.ground; g.fillRect(0, 0, vw, vh);
  g.setTransform(dpr * v.zoom, 0, 0, dpr * v.zoom, dpr * v.x, dpr * v.y);
  g.drawImage(track.img, 0, 0);
  track.items.filter(i => i.type !== 'tornado').forEach(drawItem);
  track.cars.filter(c => !waiting(c)).forEach(drawCar);
  track.items.filter(i => i.type === 'tornado').forEach(drawItem);
  const wrecked = track.cars.filter(c => c.wreck);
  wrecked.forEach(c => drawBlast(c.wreck)); wrecked.forEach(drawHeli);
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
  setText('msg', count > 0 ? String(Math.ceil(count)) : clock < .8 && state === 'race' ? '¡Ya!' : '');
}

/* ---------- Sonido ---------- */
let audio = null, engine = null, soundOn = store.get('sound') !== 'no';
function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || audio) return;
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
function engineSound() {
  if (!engine) return;
  const sp = Math.hypot(track.me.vx, track.me.vy), on = soundOn && state === 'race' && !paused;
  engine.o.frequency.setTargetAtTime(45 + sp * .35, audio.currentTime, .05);
  engine.v.gain.setTargetAtTime(on ? .05 : 0, audio.currentTime, .05);
}

/* ---------- Menú y bucle ---------- */
/* kind: 'home' (inicio), 'pause' o 'result' */
function showMenu(kind, title, info, go) {
  const free = cup === null || cup.over;
  $('title').textContent = title; $('info').textContent = info; $('go').textContent = go;
  $('tracks').hidden = mode === 1;
  $('modes').hidden = $('levels').hidden = kind === 'pause' || !free;
  $('prefs').hidden = kind === 'result' && mode === 1;
  $('leave').hidden = kind === 'home' || (kind === 'result' && mode === 0);
  $('table').hidden = kind !== 'result' || mode === 0;
  $('menu').hidden = false; $('pads').hidden = $('hud').hidden = true; $('msg').textContent = '';
}
function goHome() {
  paused = false; cup = null; state = 'menu'; loadTrack(mode === 1 ? 0 : trackId); lookAtMe(); markTrack();
  const info = mode === 1 ? `Los ${TRACKS.length} circuitos seguidos. Puntos por carrera: ${POINTS.join(', ')}. Gana quien más sume.`
    : 'Tres vueltas contra tres rivales. Esquiva el aceite y los tornados, y pisa las estrellas para el turbo.';
  showMenu('home', 'Minibólidos', info, mode === 1 ? 'Empezar campeonato' : 'Correr');
}
function lookAtMe() { cam.x = track.me.x; cam.y = track.me.y; }
function newRace() {
  if (mode === 1) {
    if (cup === null || cup.over) cup = { race: 0, points: COLORS.map(() => 0), last: [], over: false };
    loadTrack(cup.race);
  } else resetRace();
  track.me.human = true; state = 'race'; count = 3; lookAtMe();
}
function startRace() {
  startAudio();
  if (paused) paused = false; else newRace();
  $('menu').hidden = true; $('pads').hidden = $('hud').hidden = false;
}
function finish() {
  const key = 'best' + trackId, old = Number(store.get(key)) || Infinity, pos = place();
  if (bestLap < old) store.set(key, bestLap);
  if (mode === 1) award();
  track.me.human = false; clearInput(); state = 'over';
  const record = bestLap < old ? 'Es tu nuevo récord.' : `Tu récord es ${fmt(old)}.`;
  const times = `Tiempo ${fmt(track.me.done)}. Mejor vuelta ${fmt(bestLap)}. ${record}`;
  setTimeout(mode === 1 ? showCup : showResult, 1200, pos, times);
}
const headline = pos => pos === 1 ? '¡Ganaste!' : `Has quedado ${pos}º`;
function showResult(pos, times) { showMenu('result', headline(pos), times, 'Otra carrera'); }

/* ---------- Campeonato ---------- */
function award() {
  cup.last = COLORS.map(() => 0);
  ranking().forEach((c, i) => { cup.last[c.who] = POINTS[i]; cup.points[c.who] += POINTS[i]; });
  cup.race++; cup.over = cup.race === TRACKS.length;
}
// A igualdad de puntos va delante quien quedó mejor en la última carrera
const standings = () => cup.points.map((pts, who) => ({ who, pts, last: cup.last[who] })).sort((a, b) => b.pts - a.pts || b.last - a.last);
function showCup(pos, times) {
  const order = standings(), final = 1 + order.findIndex(e => e.who === 0);
  $('table').innerHTML = order.map((e, i) => `<li class="${e.who ? '' : 'me'}" style="--c:${COLORS[e.who]}">${i + 1}º <i></i>${NAMES[e.who]}<b>${e.pts} pt</b><small>+${e.last}</small></li>`).join('');
  if (cup.over) showMenu('result', final === 1 ? '¡Campeón!' : `${final}º en la final`, `Campeonato en nivel ${LEVELS[level].name.toLowerCase()} terminado. ${times}`, 'Nuevo campeonato');
  else showMenu('result', headline(pos), `Carrera ${cup.race} de ${TRACKS.length}. ${times}`, `Siguiente: ${TRACKS[cup.race].name}`);
}
function pause() {
  if (state !== 'race' || paused) return;
  paused = true; clearInput(); engineSound();
  showMenu('pause', 'Pausa', mode === 1 ? 'Si sales al menú, pierdes el campeonato.' : 'Si cambias de circuito, empieza una carrera nueva.', 'Seguir');
}
function clearInput() { Object.assign(input, { x: 0, y: 0, gas: false, brake: false }); }

function buildTrackButtons() {
  $('tracks').innerHTML = TRACKS.map((t, i) => `<button style="--c:${t.ground}" data-i="${i}" aria-pressed="${i === trackId}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><polygon points="${sampleTrack(t.pts).map(p => p.x.toFixed() + ',' + p.y.toFixed()).join(' ')}" fill="none" stroke="#1b1420" stroke-width="110" stroke-linejoin="round"/></svg>${t.name}</button>`).join('');
}
function markTrack() { [...$('tracks').children].forEach((b, i) => b.setAttribute('aria-pressed', i === trackId)); }
$('tracks').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  trackId = Number(b.dataset.i); store.set('track', trackId); goHome();
});
function segment(id, labels, current, pick) {
  $(id).innerHTML = labels.map((l, i) => `<button class="seg" data-i="${i}" aria-pressed="${i === current}">${l}</button>`).join('');
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $(id).children) x.setAttribute('aria-pressed', x === b);
    pick(Number(b.dataset.i));
  });
}
segment('modes', MODES, mode, i => { mode = i; store.set('mode', i); trackId = saved('track', 2, 0); goHome(); });
segment('levels', LEVELS.map(l => l.name), level, i => { level = i; store.set('level', i); });
$('quit').addEventListener('click', () => { trackId = saved('track', 2, 0); goHome(); });
$('go').addEventListener('click', startRace);
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function showOptions() {
  const right = store.get('side') === 'right' || $('pads').classList.contains('swap');
  $('pads').classList.toggle('swap', right);
  $('swap').textContent = `Cruceta: ${right ? 'derecha' : 'izquierda'}`;
  $('sound').textContent = `Sonido: ${soundOn ? 'sí' : 'no'}`; $('sound').setAttribute('aria-pressed', soundOn);
}
$('swap').addEventListener('click', () => { store.set('side', $('pads').classList.toggle('swap') ? 'right' : 'left'); showOptions(); });
$('sound').addEventListener('click', () => { soundOn = !soundOn; store.set('sound', soundOn ? 'yes' : 'no'); showOptions(); });

/* Cruceta: se puede deslizar el pulgar sin levantarlo */
function crossAt(e) {
  const r = $('cross').getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
  input.x = Math.abs(dx) > .1 ? Math.sign(dx) : 0; input.y = Math.abs(dy) > .22 ? Math.sign(dy) : 0; lightCross();
}
function lightCross() {
  for (const [k, on] of [['l', input.x < 0], ['r', input.x > 0], ['u', input.y < 0], ['d', input.y > 0]]) $('cross').querySelector('.' + k).classList.toggle('on', on);
}
function hold(el, down, up) {
  let id = null;
  const end = e => { if (e.pointerId !== id) return; id = null; up(); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); down(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) down(e); });
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
hold($('cross'), crossAt, () => { input.x = input.y = 0; lightCross(); });
for (const k of ['gas', 'brake']) {
  const set = on => () => { input[k] = on; $(k).classList.toggle('on', on); };
  hold($(k), set(true), set(false));
}
const KEYS = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] };
addEventListener('keydown', e => { const k = KEYS[e.key]; if (k && state === 'race') { e.preventDefault(); input[k[0]] = k[1]; lightCross(); } if (e.key === 'Escape') pause(); });
addEventListener('keyup', e => { const k = KEYS[e.key]; if (k && input[k[0]] === k[1]) { input[k[0]] = 0; lightCross(); } });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', resize);

let last = performance.now(), acc = 0;
function frame(now) {
  acc = Math.min(acc + (now - last) / 1000, .1); last = now;
  while (acc >= STEP) { if (!paused) tick(STEP); acc -= STEP; }
  render(); engineSound(); requestAnimationFrame(frame);
}
resize(); buildTrackButtons(); showOptions(); goHome();
requestAnimationFrame(frame);
