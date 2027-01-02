import { INK, at, label, rect } from './pen.js';
import { blob } from './scenery.js';
import { signed } from './points.js';
import { game } from './state.js';

/* Lo que se ve al coger el turbo o una llave: una onda, bloques que saltan y, en tu coche, qué has cogido */
const SUN = '#ffc917',
  ORANGE = '#ff7a1a',
  SKY = '#35c5f0',
  LONG = 0.95, // segundos que dura
  LONGER = 1.7, // los puntos, algo más: hay que leerlos
  COLORS = { star: [SUN, ORANGE, '#fff'], wrench: [SKY, '#fff', SUN] },
  BITS = 12;
let shown = [];
export function addPickup(type, car) {
  const bits = Array.from({ length: BITS }, (_, i) => ({
    turn: (2 * Math.PI * (i + Math.random() * 0.6)) / BITS,
    far: 42 + Math.random() * 38,
    size: 7 + Math.random() * 6,
    color: COLORS[type][i % 3],
  }));
  shown.push({ type, car, x: car.x, y: car.y, t: 0, bits, loop: game.track });
}
/* La llave inglesa sobre su ficha azul; también es la que hay en la pista */
export function drawWrench(g) {
  blob(g, 0, 0, 23, INK);
  blob(g, 0, 0, 19, SKY);
  at(g, { turn: -0.8 }, () => {
    rect(g, [-10, -3.5, 20, 7], '#fff');
    for (const e of [-1, 1]) {
      blob(g, 11 * e, 0, 7, '#fff');
      rect(g, [e > 0 ? 11 : -19, -2.6, 8, 5.2], SKY);
    }
  });
}
function drawBurst(g, { x, y, t, bits, type }) {
  const k = Math.min(1, t / 0.55),
    out = 1 - (1 - k) ** 3;
  if (k >= 1) return;
  g.globalAlpha = 1 - k;
  g.lineWidth = 9 * (1 - k) + 1;
  g.strokeStyle = COLORS[type][0];
  g.beginPath();
  g.arc(x, y, 16 + 52 * out, 0, 7);
  g.stroke();
  g.globalAlpha = 1;
  for (const b of bits) {
    const s = b.size * (1 - k * k);
    at(g, { x: x + Math.cos(b.turn) * b.far * out, y: y + Math.sin(b.turn) * b.far * out, turn: b.turn + 5 * k }, () =>
      rect(g, [-s / 2, -s / 2, s, s], b.color, 2),
    );
  }
}
function sign(g, text, spot, color) {
  label(g, text, [spot[0] + 2.5, spot[1] + 2.5, spot[2]], INK);
  label(g, text, spot, color);
}
/* Lo que se pierde, en rojo. El borde claro hace que se lea también en los suelos naranjas, en la lava y de noche */
function loss(g, text, spot) {
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#fff6dc';
  g.font = `${spot[2]}px "Jersey 10","Arial Narrow",Arial,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeText(text, spot[0], spot[1]);
  label(g, text, spot, '#e3262e');
}
/* Puntos de la eliminación, uno debajo de otro si llegan a la vez */
export function addPoints(what, points, instead) {
  if (instead) shown = shown.filter(p => p.type !== 'points' || p.good);
  const row = shown.filter(p => p.type === 'points' && p.t < 0.4).length;
  shown.push({
    type: 'points',
    car: game.track.me,
    x: 0,
    y: 0,
    t: 0,
    bits: null,
    loop: game.track,
    text: `${what} ${signed(points)}`,
    row,
    good: points > 0,
  });
}
function drawPoints(g, { car, t, text, row, good }) {
  const scale = Math.min(1, t / 0.12) * Math.min(1, (LONGER - t) / 0.2);
  at(g, { x: car.x, y: car.y + 62 + 38 * row, scale }, () => {
    if (good) sign(g, text, [0, 0, 38], '#fff');
    else loss(g, text, [0, 0, 38]);
  });
}
/* Sube desde tu coche, se queda un momento y se encoge */
function drawPrize(g, { type, car, t }) {
  const up = 1 - (1 - Math.min(1, t / 0.3)) ** 3,
    scale = 1.25 * Math.min(1, t / 0.12) * Math.min(1, (LONG - t) / 0.2);
  at(g, { x: car.x, y: car.y - 34 - 34 * up, scale }, () => {
    if (type === 'star') {
      sign(g, '¡Turbo!', [0, 0, 44], SUN);
      return;
    }
    at(g, { x: -18, turn: 2 * Math.PI * up }, () => drawWrench(g));
    sign(g, '+1', [24, 0, 44], '#fff');
  });
}
/* calm: sin ondas ni bloques, para quien pide menos movimiento */
export function drawPickups(g, dt, calm) {
  shown = shown.filter(p => p.t < (p.type === 'points' ? LONGER : LONG) && p.loop === game.track);
  for (const p of shown) {
    p.t += game.paused ? 0 : dt;
    if (p.type === 'points') drawPoints(g, p);
    else drawPick(g, p, calm);
  }
}
function drawPick(g, p, calm) {
  if (!calm) drawBurst(g, p);
  if (p.car.human && p.t < LONG) drawPrize(g, p);
}
/* El turbo en marcha, en el sitio del coche y antes que él: estela del color del coche, rayas de velocidad y llama */
export function drawBoost(g, color) {
  const now = performance.now() / 1000;
  for (const [i, alpha] of [0.12, 0.2, 0.3].entries()) {
    g.globalAlpha = alpha;
    rect(g, [-21 - 16 * (3 - i), -12, 42, 24], color, 5);
  }
  for (const [i, side] of [-19, 19, -6, 6].entries()) {
    const k = (now * 3 + i * 0.37) % 1;
    g.globalAlpha = 0.75 * (1 - k);
    rect(g, [-34 - 60 * k, side - 1.5, 24, 3], '#fff', 1.5);
  }
  g.globalAlpha = 1;
  const beat = Math.floor(now * 24) % 3;
  rect(g, [-40 - 5 * beat, -8, 20 + 5 * beat, 16], ORANGE, 4);
  rect(g, [-34 - 4 * beat, -5, 14 + 4 * beat, 10], SUN, 3);
  rect(g, [-28, -2.5, 8, 5], '#fff', 2);
}
