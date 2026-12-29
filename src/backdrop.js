import { COLORS, rng } from './config.js';
import { CREAM, INK, SHINE, at, cube, rect } from './pen.js';
import { blob, star } from './scenery.js';

/* El circuito visto de frente: cielo, árboles del paisaje, grada, valla, piano y asfalto. En un plano de 390 de ancho;
   box: lo que se ve de él. La grada va de 198 a 328 y el asfalto empieza en 382 */
const ROAD = 382,
  STAND = 198,
  FENCE = 328,
  FANS = [...COLORS, CREAM, '#35c5f0', '#f07d1a'],
  SKINS = ['#f3cfa8', '#c98f62', '#8a5638'];
export const odd = i => Math.abs(i) % 2 === 1;
/* Repite algo de lado a lado de la pantalla, siempre en los mismos sitios */
export function across({ left, right }, step, draw) {
  for (let i = Math.floor(left / step); i * step < right; i++) draw(i * step, i);
}
/* Los mismos árboles de la carrera, de pie. El origen, en el suelo */
const PROPS = {
  tree: g => round(g, ['#2c6b25', '#3f8a31', '#6bb04a']),
  maple: g => round(g, ['#b8491c', '#e07a22', '#ffb84a']),
  pine(g) {
    rect(g, [-5, -16, 10, 18], '#7a4a2a', 2);
    for (const [y, w] of [
      [-14, 54],
      [-34, 42],
      [-54, 28],
    ]) {
      rect(g, [-w / 2, y - 18, w, 20], '#2f6658', 6);
      rect(g, [-w / 2 + 3, y - 18, w - 6, 6], '#e9f3f7', 3);
    }
  },
  palm(g) {
    rect(g, [-4, -58, 8, 60], '#7a4a2a', 3);
    at(g, { y: -62 }, () => {
      star(g, 34, 9, 7, '#2f8f4e');
      star(g, 20, 6, 7, '#6cc067');
    });
  },
  cactus(g) {
    for (const [x, y, w, h] of [
      [-9, -66, 18, 68],
      [-26, -46, 12, 24],
      [-26, -32, 22, 11],
      [14, -56, 12, 26],
      [4, -40, 22, 11],
    ])
      rect(g, [x, y, w, h], '#2f7a4d', 6);
    rect(g, [-5, -60, 4, 42], '#7fc07a', 2);
  },
  rock(g) {
    rect(g, [-34, -44, 58, 46], '#3a2226', 14);
    rect(g, [-6, -28, 40, 30], '#5a383c', 10);
    rect(g, [-26, -38, 20, 7], '#ff6a1a', 3);
  },
};
function round(g, [dark, mid, light]) {
  rect(g, [-5, -18, 10, 20], '#7a4a2a', 2);
  at(g, { y: -40, scale: 1.25 }, () => {
    blob(g, 0, 0, 23, dark);
    blob(g, -5, -6, 14, mid);
    blob(g, -8, -9, 6, light);
  });
}
function drawSky(g, { left, right, top, bottom }, { sky, night }) {
  rect(g, [left, top, right - left, bottom - top], sky);
  if (night) {
    const rand = rng(12);
    for (let i = 0; i < 40; i++) cube(g, [left + rand() * (right - left), top + rand() * (STAND - top)], 2 + rand() * 2, '#fff');
    blob(g, 318, 108, 22, CREAM);
    return;
  }
  across({ left, right }, 210, (x, i) => {
    rect(g, [x + 30, 34 + (odd(i) ? 40 : 0), 74, 14], '#ffffffaa', 7);
    rect(g, [x + 46, 25 + (odd(i) ? 40 : 0), 36, 14], '#ffffffaa', 7);
  });
}
function drawFan(g, x, y, [color, skin, cheers]) {
  if (cheers) for (const dx of [-9, 5]) rect(g, [x + dx, y - 9, 4, 14], color, 1.5);
  rect(g, [x - 7, y + 2, 14, 17], color, 3);
  rect(g, [x - 4.5, y - 7, 9, 9], skin, 2.6);
}
/* seats: color de los asientos si la grada está vacía; si no, público */
function drawStand(g, box, { wall, seats }, t) {
  const wide = box.right - box.left,
    rand = rng(21),
    pick = list => list[Math.floor(rand() * list.length)];
  rect(g, [box.left, STAND, wide, 140], wall);
  for (let row = 0; row < 5; row++) {
    const y = STAND + 20 + row * 25;
    rect(g, [box.left, y, wide, 5], '#0002');
    across(box, 23, x => {
      const X = x + (odd(row) ? 11 : 0);
      if (seats) rect(g, [X, y - 14, 15, 15], seats, 3);
      else drawFan(g, X + rand() * 4, y - 6 - Math.abs(Math.sin(t * 5 + rand() * 7)) * 5, [pick(FANS), pick(SKINS), rand() > 0.5]);
    });
  }
}
function drawEdge(g, box, { ground, kerb, road }) {
  const wide = box.right - box.left;
  across(box, 26, (x, i) => rect(g, [x, FENCE, 26, 28], odd(i) ? CREAM : COLORS[mod4(i / 2)]));
  rect(g, [box.left, FENCE + 26, wide, 5], INK);
  rect(g, [box.left, FENCE + 31, wide, 14], ground);
  across(box, 22, (x, i) => rect(g, [x, ROAD - 9, 22, 9], odd(i) ? '#fff' : kerb));
  rect(g, [box.left, ROAD, wide, box.bottom - ROAD], road);
}
const mod4 = i => ((i % 4) + 4) % 4;
/* De día o de noche, con el público en la grada. land: el paisaje del circuito (THEMES) */
export function drawFull(g, box, land, t) {
  drawSky(g, box, land);
  across(box, 44, x => {
    if (Math.abs(x - 173) > 140) at(g, { x: x + 20, y: STAND + 4 }, () => PROPS[land.prop](g));
  });
  drawStand(g, box, { wall: '#5b6478', seats: null }, t);
  rect(g, [box.left, STAND, box.right - box.left, FENCE - STAND], land.night ? '#10142699' : '#1b142040'); // los pilotos destacan sobre el público
  drawEdge(g, box, { ground: land.ground, kerb: '#e3262e', road: land.road });
}
/* Atardecer con la grada vacía */
export function drawDusk(g, box) {
  const wide = box.right - box.left;
  rect(g, [box.left, box.top, wide, box.bottom - box.top], '#f7a35c');
  rect(g, [box.left, 90, wide, 200], '#f58a55');
  rect(g, [box.left, 150, wide, 100], '#ee7352');
  blob(g, 292, 178, 46, '#ffe08a');
  drawStand(g, box, { wall: '#8a4763', seats: '#a85d78' }, 0);
  drawEdge(g, box, { ground: '#6f7a45', kerb: '#c23a44', road: '#5b5064' });
  rect(g, [box.left, FENCE, wide, 28], '#8a476366');
}
/* Rayas de la calle, cerca de quien mira */
export const drawLane = (g, box) => across(box, 54, x => rect(g, [x + 10, 450, 24, 4], '#ffffff88'));
/* Un escalón del podio, con su sombra y su brillo */
export function block(g, [x, y, w, h], color) {
  rect(g, [x + 6, y + 8, w, h], '#0003', 5);
  rect(g, [x, y, w, h], color, 5);
  rect(g, [x + 5, y + 5, w - 10, 5], SHINE, 2.5);
}
