import { celebrate } from './drivers.js';
import { INK, at, fill, inside, line, oval, rect } from './pen.js';
import { drawSideCar } from './sidecar.js';
import { game } from './state.js';

/* El taller donde se elige coche: estantería, panel de herramientas, fotos y, delante, el piloto elegido junto a su coche.
   Todo a la misma escala: el piloto mide 1,75 m, así que un metro son 167 puntos */
const SCALE = 1.36;
const STEEL = '#c9ced9',
  DARK = '#34313c',
  WOOD = '#b07a45',
  RED = '#e3262e',
  SUN = '#ffc917';
const boxed = (x, y, w, h) => `M${x},${y} L${x + w},${y} L${x + w},${y + h} L${x},${y + h} Z`;

function can(g, x, y, color) {
  fill(g, boxed(x, y - 34, 26, 34), color, 3);
  rect(g, [x + 1, y - 24, 24, 11], '#fff6d8');
  fill(g, boxed(x + 4, y - 39, 18, 5), STEEL, 2.4);
}
function crate(g, [x, y, w, h], color) {
  fill(g, boxed(x, y - h, w, h), color, 3);
  line(g, `M${x + w / 2 - 9},${y - h + 9} L${x + w / 2 + 9},${y - h + 9}`, INK, 4);
}
function tyre(g, x, y, r) {
  oval(g, [x, y - r, r], '#2a2733', 3.4);
  oval(g, [x, y - r, r * 0.5], STEEL, 3);
  oval(g, [x, y - r, r * 0.18], DARK);
}
function oilJug(g, x, y) {
  fill(g, `M${x},${y} L${x},${y - 28} L${x + 12},${y - 40} L${x + 30},${y - 40} L${x + 30},${y} Z`, '#2f9b57', 3);
  fill(g, boxed(x + 14, y - 47, 12, 7), SUN, 2.4);
  oval(g, [x + 15, y - 15, 6, 8], '#fff6d8');
}
/* Estantería metálica con todo a mano */
function drawShelves(g) {
  at(g, { y: 70 }, () => fillShelves(g));
}
function fillShelves(g) {
  for (const x of [22, 252]) fill(g, boxed(x, 548, 11, 354), '#5b6478', 3.4);
  for (const y of [566, 668, 770]) fill(g, boxed(16, y, 253, 11), '#7d879c', 3.4);
  for (const x of [62, 144, 226]) tyre(g, x, 564, 30 * SCALE);
  can(g, 44, 666, RED);
  can(g, 78, 666, '#2462d8');
  can(g, 61, 627, SUN);
  crate(g, [118, 666, 66, 44], WOOD);
  oilJug(g, 200, 666);
  crate(g, [44, 768, 88, 50], '#8a35b8');
  crate(g, [54, 718, 62, 30], SUN);
  oilJug(g, 148, 768);
  can(g, 188, 768, '#f07d1a');
  can(g, 219, 768, '#2f9b57');
}
function wrench(g, x, y, l) {
  const shape = `M${x},${y + 8} L${x},${y + l}`;
  line(g, shape, INK, 10);
  oval(g, [x, y + 6, 9], STEEL, 3);
  oval(g, [x, y + l, 7.5], STEEL, 3);
  line(g, shape, STEEL, 5);
  rect(g, [x - 3.5, y - 5, 7, 9], '#d9a566');
  oval(g, [x, y + l, 2.6], INK);
}
function screwdriver(g, x, y, color) {
  line(g, `M${x},${y + 24} L${x},${y + 56}`, INK, 6.5);
  line(g, `M${x},${y + 24} L${x},${y + 56}`, STEEL, 3);
  fill(g, `M${x - 6},${y} L${x + 6},${y} L${x + 5},${y + 26} L${x - 5},${y + 26} Z`, color, 3);
}
function hammer(g, x, y) {
  fill(g, boxed(x - 4, y + 8, 8, 56), WOOD, 3);
  fill(g, `M${x - 17},${y} L${x + 13},${y} L${x + 19},${y + 8} L${x + 13},${y + 15} L${x - 17},${y + 15} Z`, DARK, 3);
}
/* Panel agujereado con las herramientas colgadas de mayor a menor */
function drawPegboard(g) {
  at(g, { x: 70, y: 172, scale: 0.78 }, () => hangTools(g));
}
function hangTools(g) {
  fill(g, boxed(290, 636, 244, 150), '#d9a566', 5);
  for (let y = 652; y < 784; y += 18) for (let x = 304; x < 530; x += 18) rect(g, [x, y, 3, 3], '#a97a40');
  [72, 60, 50, 42].forEach((l, i) => wrench(g, 312 + i * 24, 654, l));
  hammer(g, 418, 654);
  [RED, SUN, '#2462d8'].forEach((c, i) => screwdriver(g, 454 + i * 19, 652, c));
  oval(g, [512, 676, 10], '#d9a566', 7);
  oval(g, [512, 676, 10], '#f07d1a', 3);
  line(g, 'M304,764 L404,764', INK, 9);
  line(g, 'M304,764 L404,764', STEEL, 5);
  for (let x = 312; x < 402; x += 9) line(g, `M${x},762 L${x},766`, INK, 1.6);
  line(g, 'M424,752 L436,774 M448,752 L436,774 L432,784 M436,774 L440,784', INK, 8);
  line(g, 'M424,752 L436,774 M448,752 L436,774', STEEL, 4);
}
/* Foto enmarcada, algo torcida. art la dibuja en un plano de 0 a w y 0 a h */
function photo(g, { x, y, w, h, turn }, art) {
  at(g, { x, y, turn }, () => {
    fill(g, boxed(-7, -7, w + 14, h + 14), '#fffaf0', 4);
    inside(g, boxed(0, 0, w, h), art);
    line(g, boxed(0, 0, w, h), INK, 2.4);
    oval(g, [w / 2, -6, 4.5], RED, 2);
  });
}
/* En la foto grande, el piloto elegido el día que ganó */
function winnerPhoto(g, who) {
  rect(g, [0, 0, 92, 116], '#5cc3f2');
  rect(g, [0, 60, 92, 56], '#4d79c4');
  for (let i = 0; i < 16; i++) rect(g, [(i * 37) % 90, (i * 23) % 58, 5, 3], [RED, SUN, '#fff', '#8a35b8'][i % 4]);
  fill(g, boxed(16, 104, 60, 20), SUN, 2.4);
  at(g, { x: 46, y: 104, scale: 0.4 }, () => celebrate(g, who, 0, 0));
}
function sunsetPhoto(g, who) {
  rect(g, [0, 0, 122, 80], '#ffb066');
  oval(g, [88, 46, 20], '#ffe08a');
  rect(g, [0, 50, 122, 30], '#5b5064');
  rect(g, [0, 48, 122, 4], '#fff');
  at(g, { x: 112, y: 73, scale: 0.24 }, () => drawSideCar(g, who));
}
/* El helicóptero de los rescates */
function helicopterPhoto(g) {
  rect(g, [0, 0, 130, 88], '#bfe6ff');
  fill(g, 'M0,88 L0,70 L36,54 L70,68 L104,50 L130,62 L130,88 Z', '#4f9a3a', 0);
  line(g, 'M18,16 L108,16', INK, 4);
  line(g, 'M63,16 L63,24', INK, 4);
  fill(g, 'M58,34 L16,31 L12,22 L8,22 L10,38 L58,42 Z', '#f07d1a', 3);
  oval(g, [70, 36, 23, 14], '#f07d1a', 3);
  fill(g, 'M74,25 C88,26 92,34 91,38 L74,38 Z', '#a9dcf2', 2.4);
  line(g, 'M52,55 L90,55 M60,49 L58,55 M80,49 L82,55', INK, 3);
}
function drawPhotos(g, who) {
  photo(g, { x: 300, y: 520, w: 92, h: 116, turn: -0.04 }, () => winnerPhoto(g, who));
  photo(g, { x: 414, y: 536, w: 122, h: 80, turn: 0.05 }, () => sunsetPhoto(g, who));
  photo(g, { x: 604, y: 512, w: 130, h: 88, turn: -0.03 }, () => helicopterPhoto(g));
}
function drawClock(g) {
  oval(g, [668, 676, 25], '#fffaf0', 5);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    oval(g, [668 + Math.cos(a) * 19, 676 + Math.sin(a) * 19, 1.8], INK);
  }
  line(g, 'M668,676 L668,661 M668,676 L678,682', INK, 3.4);
}
/* Lámparas que cuelgan del techo, si la pantalla es alta */
function drawLamps(g) {
  for (const x of [200, 580]) {
    line(g, `M${x},-2000 L${x},372`, INK, 4);
    fill(g, `M${x - 40},404 C${x - 34},380 ${x - 16},372 ${x},372 C${x + 16},372 ${x + 34},380 ${x + 40},404 Z`, RED, 4);
    oval(g, [x, 408, 13, 8], '#fff3b0', 3);
  }
}
/* Pared de ladrillo pintado con zócalo, y suelo con la plaza marcada */
function drawRoom(g, { left, right, top, bottom }) {
  const wide = right - left;
  rect(g, [left, top, wide, bottom - top], '#8ea3bf');
  for (let row = 0, y = 840; y > top - 30; y -= 30, row++) {
    rect(g, [left, y, wide, 3], '#7f95b2');
    for (let x = Math.floor(left / 78) * 78 + (row % 2) * 39; x < right; x += 78) rect(g, [x, y - 27, 3, 27], '#7f95b2');
  }
  rect(g, [left, 870, wide, 102], '#4d6388');
  rect(g, [left, 864, wide, 10], INK);
  rect(g, [left, 972, wide, bottom - 972], '#77727f');
  for (let i = Math.floor(left / 40); i * 40 < right; i++) rect(g, [i * 40, 972, 40, 14], i % 2 ? SUN : INK);
  oval(g, [150, 1070, 74, 10], '#625d6b');
  oval(g, [196, 1064, 30, 6], '#625d6b');
}
/* Carro rojo de cajones, detrás del coche */
function drawToolChest(g) {
  fill(g, boxed(506, 812, 112, 170), RED, 5);
  for (let i = 0; i < 4; i++) {
    fill(g, boxed(515, 824 + i * 37, 94, 30), '#c01822', 3);
    line(g, `M546,${834 + i * 37} L578,${834 + i * 37}`, STEEL, 5);
  }
  for (const x of [524, 600]) oval(g, [x, 992, 9], DARK, 3);
  fill(g, boxed(500, 800, 124, 13), DARK, 3);
}
export function garageScene(g, box, { t }) {
  drawRoom(g, box);
  drawLamps(g);
  drawShelves(g);
  drawPegboard(g);
  drawPhotos(g, game.car);
  drawClock(g);
  drawToolChest(g);
  at(g, { x: 610, y: 1036, scale: SCALE }, () => drawSideCar(g, game.car));
  at(g, { x: 688, y: 1050, scale: SCALE }, () => celebrate(g, game.car, 2, t));
}
