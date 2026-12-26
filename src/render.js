import { place } from './cars.js';
import { CRASH, H, JUMP, LAPS, W } from './config.js';
import { $ } from './dom.js';
import { waiting } from './physics.js';
import { blob, paintTrack, star, strokeRoad } from './scenery.js';
import { game } from './state.js';

const view = $('view'), g = view.getContext('2d');
export const cam = { x: 0, y: 0 };
let vw = 0, vh = 0, dpr = 1;
const inset = { top: 0, right: 0 };                // hueco de la cámara frontal
export function resize() {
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
  g.rotate(game.clock * 26); g.fillStyle = '#1b1420cc';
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

export function follow(dt) {
  const step = 1 - .88 ** (dt * 60);               // según el tiempo, no por fotograma: igual a 60 y a 120 Hz
  const me = game.track.me, zoom = Math.max(.62, Math.min(1.6, vw / 1000)), portrait = vh > vw;
  const tx = me.x + me.vx * .28, ty = me.y + me.vy * .28;
  cam.x += (tx - cam.x) * step; cam.y += (ty - cam.y) * step;
  const cy = vh * (game.state === 'menu' ? .2 : portrait ? .42 : .5);
  return { zoom, x: vw / 2 - cam.x * zoom, y: cy - cam.y * zoom };
}
/* Se pinta una vez, la primera que se ve */
function paintOnce() {
  if (game.track.img) return;
  game.track.img = paintTrack(game.track, game.track.pts, game.track.jumps);
  document.body.style.background = game.track.ground;
}
export function render(dt) {
  paintOnce();
  const v = follow(dt);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = game.track.ground; g.fillRect(0, 0, vw, vh);
  g.setTransform(dpr * v.zoom, 0, 0, dpr * v.zoom, dpr * v.x, dpr * v.y);
  g.drawImage(game.track.img, 0, 0);
  game.track.items.filter(i => i.type !== 'tornado').forEach(drawItem);
  for (const l of game.track.loose) { g.save(); g.translate(l.x, l.y); g.rotate(l.ang + l.t); drawCone(Math.min(1, l.t)); g.restore(); }
  game.track.cars.filter(c => !waiting(c)).sort((a, b) => a.air - b.air).forEach(drawCar);
  game.track.items.filter(i => i.type === 'tornado').forEach(drawItem);
  const wrecked = game.track.cars.filter(c => c.wreck);
  wrecked.forEach(drawBlast); wrecked.forEach(drawHeli);
  if (game.state !== 'menu') { drawMap(); drawHud(); }
}
function drawMap() {
  const s = 124 / W; g.setTransform(dpr, 0, 0, dpr, dpr * (vw - 136 - inset.right), dpr * (68 + inset.top));
  g.fillStyle = '#1b1420cc'; g.fillRect(-6, -6, 136, H * s + 12);
  g.scale(s, s); strokeRoad(g, game.track.pts, 70, '#fff');
  for (const c of game.track.cars) blob(g, c.x, c.y, c === game.track.me ? 100 : 70, c.color);
}
export const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function setText(id, s) { if ($(id).textContent !== s) $(id).textContent = s; }
function drawHud() {
  const n = game.track.pts.length;
  setText('pos', place() + 'º');
  setText('lap', `Vuelta ${Math.max(1, Math.min(LAPS, Math.floor(game.track.me.prog / n) + 1))}/${LAPS}`);
  setText('time', fmt(game.track.me.done || game.clock));
  $('keys').hidden = !game.cup;
  if (game.cup) setText('keys', `Llaves ${game.cup.keys + game.track.keys}`);
  setText('msg', game.count > 0 ? String(Math.ceil(game.count)) : game.clock < .8 && game.state === 'race' ? '¡Ya!' : '');
}
export function lookAtMe() { cam.x = game.track.me.x; cam.y = game.track.me.y; }
