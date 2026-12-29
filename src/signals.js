import { HALF, LAPS } from './config.js';
import { INK, STEEL, at, rect } from './pen.js';
import { blob } from './scenery.js';
import { game } from './state.js';

/* Las señales de la carrera: el semáforo de la salida y la bandera de cuadros de la meta */
const RED = '#e3262e',
  GREEN = '#4fd04a',
  OFF = '#3b3344',
  LAMPS = [-62, 0, 62];
const clamp = x => Math.max(0, Math.min(1, x));
/* Entra pasándose un poco y volviendo a su sitio */
const pop = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/* Luces encendidas con lo que queda de cuenta atrás: una por segundo, y las tres verdes en la salida */
export const lampsAt = count => (count > 0 ? Math.max(0, 4 - Math.ceil(count)) : 3);
/* Un foco: visera, aro y luz con su brillo */
function drawLamp(g, x, color) {
  const lit = color !== OFF;
  if (lit) {
    g.globalAlpha = 0.28;
    blob(g, x, 0, 38, color);
    g.globalAlpha = 1;
  }
  blob(g, x, 0, 27, '#0d0911');
  blob(g, x, 0, 23, color);
  if (lit) blob(g, x - 7, -8, 6, '#ffffffb0');
  g.strokeStyle = '#0d0911';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(x, 0, 25, Math.PI * 1.05, Math.PI * 1.95); // la visera
  g.stroke();
}
export function drawLights(g, { x, y, size }, { count, clock }, wait) {
  const go = count <= 0,
    drop = go ? -(clamp((clock - 0.75) / 0.35) ** 2) : pop(clamp((wait - count) / 0.4)) - 1;
  if (clock > 1.1) return;
  at(g, { x, y: y + drop * (y + 70 * size), scale: size }, () => {
    for (const side of [-58, 48]) rect(g, [side, -900, 10, 862], STEEL);
    rect(g, [-104, -34, 214, 84], '#0003', 16);
    rect(g, [-108, -42, 216, 84], INK, 16);
    rect(g, [-108, -42, 216, 7], '#453b50', [16, 16, 0, 0]);
    LAMPS.forEach((spot, i) => drawLamp(g, spot, go ? GREEN : i < lampsAt(count) ? RED : OFF));
  });
}

/* Paño de cuadros que ondea por columnas, sujeto por la izquierda. cell: lado del cuadro */
function drawCloth(g, [cols, rows], cell, t) {
  for (let i = 0; i < cols; i++) {
    const swing = Math.sin(t * 9 - i * 0.75),
      y = swing * cell * 0.42 * Math.min(1, (i + 1) / 3);
    for (let j = 0; j < rows; j++) rect(g, [i * cell, y + j * cell, cell + 0.6, cell + 0.6], (i + j) % 2 ? '#fff' : INK);
    g.globalAlpha = 0.09 * (1 + Math.cos(t * 9 - i * 0.75));
    rect(g, [i * cell, y, cell + 0.6, rows * cell], INK);
    g.globalAlpha = 1;
  }
}
/* La bandera de la meta, agitada delante de la carrera. t: segundos desde que has llegado */
export function drawFlag(g, { x, y, size }, t) {
  const k = pop(clamp(t / 0.35));
  at(g, { x: x - 92 * size, y: y + 86 * size, scale: size * k, turn: -0.1 + 0.13 * Math.sin(t * 6) }, () => {
    at(g, { x: 6, y: -158 }, () => {
      g.globalAlpha = 0.2;
      rect(g, [6, 10, 192, 120], INK, 4);
      g.globalAlpha = 1;
      drawCloth(g, [8, 5], 24, t);
    });
    rect(g, [-4, -170, 10, 190], STEEL, 4);
    rect(g, [-4, -170, 4, 190], '#fff', 4);
    blob(g, 1, -172, 9, '#ffc917');
  });
}
/* En tu última vuelta, una bandera a cada lado de la línea de meta */
export function drawLineFlags(g, now) {
  const { me, pts } = game.track;
  if (game.state === 'menu' || me.laps < LAPS - 1) return;
  for (const side of [-1, 1]) {
    const off = side * (HALF + 24),
      x = pts[0].x + pts[0].nx * off,
      y = pts[0].y + pts[0].ny * off;
    at(g, { x, y, turn: 0.12 * Math.sin(now * 5 + side) }, () => {
      rect(g, [3, -34, 62, 40], '#0003', 3);
      at(g, { x: 2, y: -46 }, () => drawCloth(g, [6, 4], 10, now + side));
      rect(g, [-2, -52, 5, 60], STEEL, 2);
      blob(g, 0.5, -53, 5, '#ffc917');
      blob(g, 0.5, 8, 6, INK);
    });
  }
}
