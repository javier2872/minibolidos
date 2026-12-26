import { CONE, JUMP, mod } from './config.js';
import { game } from './state.js';

const spline = (a, b, c, d, t) => .5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t*t*t);

export function sampleTrack(ctrl) {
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

export const pointAt = t => Math.floor(t * game.track.pts.length);
export function itemAt(type, idx, off) {
  const p = game.track.pts[mod(idx, game.track.pts.length)], x = p.x + p.nx * off, y = p.y + p.ny * off;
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
export function makeItems([type, t, value]) {
  if (type === 'jump') return [];
  return type === 'cones' ? coneRow(pointAt(t), value) : [itemAt(type, pointAt(t), value)];
}
export function makeJump([, t]) {
  const idx = pointAt(t), p = game.track.pts[idx];
  return { idx, x: p.x, y: p.y, ang: p.ang };
}
/* Sitio libre para una llave: lejos de la salida, de los saltos, de los conos y de los demás objetos */
export function moveKey(key) {
  const n = game.track.pts.length;
  for (let tries = 0; tries < 40; tries++) {
    const spot = itemAt('wrench', 14 + Math.floor(Math.random() * (n - 30)), Math.random() * 84 - 42);
    if (game.track.jumps.some(j => mod(spot.idx - j.idx + 6, n) < 6 + JUMP.steps + 8)) continue;
    if (game.track.cones.some(c => mod(spot.idx - c.idx + 2, n) < CONE.steps + 4)) continue;
    if (game.track.items.some(it => it !== key && Math.hypot(it.x - spot.x, it.y - spot.y) < 60)) continue;
    Object.assign(key, { x: spot.x, y: spot.y }); return;
  }
}
