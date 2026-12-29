import { CONE, COVER, JUMP, angDiff, gapOf, mod } from './config.js';
import { game } from './state.js';

const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export function sampleTrack(ctrl) {
  const raw = [],
    n = ctrl.length;
  for (let i = 0; i < n; i++)
    for (let s = 0; s < 40; s++) {
      const p = [-1, 0, 1, 2].map(o => ctrl[mod(i + o, n)]);
      raw.push([0, 1].map(k => spline(p[0][k], p[1][k], p[2][k], p[3][k], s / 40)));
    }
  const pts = [raw[0]]; // puntos cada 20 px
  for (const p of raw) if (Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) >= 20) pts.push(p);
  return pts.map((p, i) => {
    const a = pts[mod(i - 1, pts.length)],
      b = pts[(i + 1) % pts.length];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { x: p[0], y: p[1], ang, nx: -Math.sin(ang), ny: Math.cos(ang) };
  });
}

export const pointAt = t => Math.floor(t * game.track.pts.length);
export function itemAt(type, idx, off) {
  const n = game.track.pts.length,
    p = game.track.pts[mod(idx, n)];
  return { type, p, idx: mod(idx, n), off, x: p.x + p.nx * off, y: p.y + p.ny * off, wait: 0 };
}
/* Una fila de conos se cierra en diagonal, sigue recta y se vuelve a abrir */
function coneRow(idx, side) {
  const row = [],
    sides = side === 0 ? [-1, 1] : [side],
    narrow = side === 0 ? 38 : 8;
  for (let k = 0; k < CONE.steps; k += 2) {
    const off = Math.max(narrow, 54 - 16 * Math.min(k / 2, (CONE.steps - 2 - k) / 2));
    for (const sd of sides) row.push(itemAt('cone', idx + k, sd * off));
  }
  return row;
}
const NOT_ITEMS = ['jump', 'tunnel', 'bridge', 'deck'];
export function makeItems([type, t, value]) {
  if (NOT_ITEMS.includes(type)) return [];
  return type === 'cones' ? coneRow(pointAt(t), value) : [itemAt(type, pointAt(t), value)];
}
export function makeJump([, t]) {
  const idx = pointAt(t),
    p = game.track.pts[idx];
  return { idx, x: p.x, y: p.y, ang: p.ang };
}
/* Tramos en los que algo tapa los coches: túneles y el paso por debajo de un puente.
   from y len: lo que se dibuja encima. hide y hideLen: el tramo de pista que queda tapado */
export function makeCover([type, t, len]) {
  const pts = game.track.pts,
    n = pts.length,
    idx = pointAt(t);
  if (type === 'tunnel') return { type, from: idx, len, hide: idx - 1, hideLen: len + 2, time: 0, alpha: 1 };
  const far = pts.map((p, i) => ({ i, d: gapOf(i, idx, n) > 25 ? Math.hypot(p.x - pts[idx].x, p.y - pts[idx].y) : Infinity }));
  const under = far.reduce((a, b) => (b.d < a.d ? b : a)).i,
    half = COVER.bridge;
  return { type, from: idx - half, len: 2 * half, hide: under - half, hideLen: 2 * half, time: 0, alpha: 1 };
}
export const covering = idx => game.track.covers.find(c => mod(idx - c.hide, game.track.pts.length) <= c.hideLen);
/* Dos cosas solo se tocan si están cerca también a lo largo de la pista: así el puente y lo de abajo no se mezclan */
export const sameLevel = (a, b) => !(gapOf(a, b, game.track.pts.length) > 14);

/* ¿Está libre la pista de idx - before a idx + after? Lejos de salida, saltos (con su carrerilla), conos, túneles y otros objetos */
function isFree(idx, before, after, skip) {
  const t = game.track,
    n = t.pts.length,
    hits = (from, len) => mod(from - (idx - before), n) <= before + after || mod(idx - before - from, n) <= len;
  if (hits(n - 14, 26)) return false;
  if (t.jumps.some(j => hits(j.idx - 16, 16 + JUMP.steps + 8))) return false;
  if (t.cones.some(c => hits(c.idx - 2, CONE.steps + 4)) || t.covers.some(c => hits(c.hide - 6, c.hideLen + 8) || hits(c.from, c.len)))
    return false;
  return !t.items.some(it => it !== skip && it.type !== 'cone' && hits(it.idx, 0));
}
function freeIdx(before, after, skip) {
  for (let tries = 0; tries < 200; tries++) {
    const idx = Math.floor(Math.random() * game.track.pts.length);
    if (isFree(idx, before, after, skip)) return idx;
  }
  return null;
}
export function moveKey(key) {
  const idx = freeIdx(3, 3, key);
  if (idx !== null) Object.assign(key, itemAt('wrench', idx, Math.random() * 84 - 42), { wait: key.wait });
}
/* Obstáculos de la eliminación, en el orden en que llegan: primero los suaves. Se separan cuanto se puede; si no caben, se juntan un poco,
   pero siempre en el mismo lado que su vecino para que quede un paso libre */
const EXTRAS = 'water mud oil cones water tornado hole oil cones hole mud tornado hole cones hole oil tornado hole'.split(' ');
export const OBSTACLES = [...new Set(EXTRAS)];
function addConeRow(side) {
  const idx = freeIdx(4, CONE.steps + 6, null);
  if (idx === null) return false;
  game.track.cones.push({ idx, side });
  game.track.items.push(...coneRow(idx, side));
  return true;
}
/* En curva, el lado de fuera: por dentro es por donde se traza, y un agujero ahí no se podría esquivar */
export function outerSide(pts, idx, side) {
  const n = pts.length,
    turn = angDiff(pts[mod(idx + 6, n)].ang, pts[mod(idx - 6, n)].ang);
  return Math.abs(turn) < 0.3 ? side : -Math.sign(turn);
}
function addOne(type, side) {
  const idx = freeIdx(5, 5, null) ?? freeIdx(3, 3, null) ?? freeIdx(2, 2, null);
  if (idx === null) return false;
  const next = game.track.items.find(it => it.off && gapOf(it.idx, idx, game.track.pts.length) < 7);
  game.track.items.push(
    itemAt(type, idx, type === 'tornado' ? 0 : (next ? Math.sign(next.off) : outerSide(game.track.pts, idx, side)) * 24),
  );
  return true;
}
export function addObstacles(count) {
  let added = 0;
  for (let i = 0; i < count; i++) {
    const type = EXTRAS[i % EXTRAS.length],
      side = Math.random() < 0.5 ? -1 : 1;
    if ((type === 'cones' && addConeRow(side)) || addOne(type === 'cones' ? 'hole' : type, side)) added++;
  }
  return added;
}
