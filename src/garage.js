import { across, odd } from './backdrop.js';
import { COLORS } from './config.js';
import { celebrate } from './drivers.js';
import { CREAM, INK, SHADOW, SHINE, STEEL, at, cube, inside, rect } from './pen.js';
import { blob } from './scenery.js';
import { drawSideCar, wheel } from './sidecar.js';
import { game } from './state.js';

/* El taller donde se elige coche: estantería, panel de herramientas, fotos y, delante, el piloto elegido junto a su coche.
   Todo a la misma escala: el piloto mide 1,75 m. Suelo en y = 242 */
const SCALE = 0.665,
  FLOOR = 242,
  [RED, BLUE, SUN, PURPLE] = COLORS,
  GREEN = '#2f9b57',
  ORANGE = '#f07d1a',
  WOOD = '#d9a566';

function can(g, x, y, color) {
  rect(g, [x, y - 19, 14, 19], color, 3);
  rect(g, [x, y - 13, 14, 6], CREAM);
  rect(g, [x + 2, y - 22, 10, 4], '#c9ced9', 1);
}
function crate(g, [x, y, w, h], color) {
  rect(g, [x, y - h, w, h], color, 3);
  rect(g, [x + w / 2 - 8, y - h + 6, 16, 4], INK, 2);
}
/* Estantería con las ruedas de recambio arriba */
function drawShelves(g) {
  rect(g, [12, 58, 122, FLOOR - 58], '#0002', 3);
  for (const x of [8, 122]) rect(g, [x, 50, 7, FLOOR - 50], '#4a5266', 2);
  for (const y of [66, 116, 166]) {
    rect(g, [4, y, 129, 7], '#6b768d', 2);
    rect(g, [4, y, 129, 2], SHINE, 1);
  }
  for (const x of [28, 69, 110]) at(g, { x, y: 66, scale: SCALE }, () => wheel(g, 0, 31));
  can(g, 18, 116, RED);
  can(g, 35, 116, BLUE);
  can(g, 26.5, 94, SUN);
  rect(g, [56, 90, 36, 26], '#b07a45', 3);
  rect(g, [71, 90, 6, 26], WOOD);
  rect(g, [100, 94, 17, 22], GREEN, 4);
  rect(g, [107, 89, 7, 6], SUN, 2);
  rect(g, [104, 103, 9, 7], CREAM, 2);
  crate(g, [18, 166, 46, 28], PURPLE);
  crate(g, [24, 138, 32, 16], SUN);
  can(g, 74, 166, ORANGE);
  can(g, 91, 166, GREEN);
  can(g, 107, 166, BLUE);
}
function spanner(g, x, long) {
  rect(g, [x - 2, 100, 4, long], STEEL, 1.5);
  for (const dx of [-5, 1.6]) rect(g, [x + dx, 95, 3.4, 8], STEEL, 1);
  rect(g, [x - 5, 101, 10, 4], STEEL, 1);
  cube(g, [x, 100 + long], 7, STEEL);
  cube(g, [x, 100 + long], 2.6, INK);
}
/* Panel agujereado con las herramientas colgadas */
function drawPegboard(g) {
  rect(g, [152, 92, 104, 68], '#0002', 4);
  rect(g, [148, 87, 104, 68], WOOD, 4);
  for (let y = 95; y < 152; y += 9) for (let x = 155; x < 250; x += 9) rect(g, [x, y, 1.6, 1.6], '#b07f42');
  [34, 29, 24, 19].forEach((long, i) => spanner(g, 160 + i * 11, long));
  rect(g, [207, 97, 5, 32], '#8a5a2e', 2);
  rect(g, [200, 94, 19, 9], INK, 2);
  [RED, SUN, BLUE].forEach((color, i) => {
    rect(g, [225 + i * 8.5, 95, 6, 14], color, 2);
    rect(g, [227 + i * 8.5, 109, 2, 16], STEEL);
  });
  rect(g, [158, 143, 42, 6], STEEL, 2);
  for (let x = 162; x < 198; x += 5) rect(g, [x, 143, 1, 3], INK);
}
/* Foto pegada en la pared, algo torcida. art la dibuja en un plano de 0 a w y 0 a h */
function photo(g, { x, y, w, h, turn }, art) {
  at(g, { x, y, turn }, () => {
    rect(g, [-2, 0, w + 10, h + 10], SHADOW, 3);
    rect(g, [-5, -5, w + 10, h + 10], CREAM, 3);
    inside(g, [0, 0, w, h], art);
    rect(g, [w / 2 - 3, -8, 6, 6], RED, 2);
  });
}
function drawPhotos(g, who) {
  // el piloto elegido, el día que ganó
  photo(g, { x: 152, y: 16, w: 42, h: 54, turn: -0.05 }, () => {
    rect(g, [0, 0, 42, 54], '#9fdcf5');
    rect(g, [0, 28, 42, 26], '#5b6478');
    rect(g, [8, 47, 26, 10], SUN, 2);
    at(g, { x: 21, y: 47, scale: 0.18 }, () => celebrate(g, who, { place: 0, prize: true }, 0));
  });
  photo(g, { x: 207, y: 22, w: 62, h: 42, turn: 0.05 }, () => {
    rect(g, [0, 0, 62, 42], '#ffb066');
    blob(g, 44, 22, 11, '#fff0a0');
    rect(g, [0, 27, 62, 15], '#55515c');
    at(g, { x: 57, y: 38, scale: 0.12 }, () => drawSideCar(g, who));
  });
  photo(g, { x: 302, y: 18, w: 64, h: 44, turn: -0.04 }, () => helicopter(g));
}
function helicopter(g) {
  rect(g, [0, 0, 64, 44], '#9fdcf5');
  rect(g, [0, 34, 64, 10], '#4f9a3a');
  rect(g, [8, 8, 46, 2.6], INK);
  rect(g, [30, 9, 2.4, 5], INK);
  rect(g, [6, 16, 26, 5], ORANGE, 2);
  rect(g, [4, 11, 4, 10], ORANGE, 1);
  rect(g, [22, 13, 26, 15], ORANGE, 6);
  rect(g, [37, 15, 9, 7], '#e9f8ff', 3);
  rect(g, [24, 30, 24, 2], INK);
}
function drawClock(g) {
  rect(g, [320, 78, 30, 30], '#0002', 9);
  rect(g, [316, 74, 30, 30], CREAM, 9);
  rect(g, [319, 77, 24, 24], '#fff', 7);
  rect(g, [330, 81, 2.6, 9], INK, 1);
  rect(g, [330, 88, 8, 2.6], INK, 1);
}
function drawToolChest(g) {
  rect(g, [258, FLOOR - 82, 58, 84], '#0002', 4);
  rect(g, [252, FLOOR - 88, 58, 88], RED, 4);
  rect(g, [249, FLOOR - 93, 64, 8], INK, 3);
  for (let i = 0; i < 4; i++) {
    rect(g, [257, FLOOR - 81 + i * 20, 48, 16], '#b81820', 3);
    rect(g, [272, FLOOR - 76 + i * 20, 18, 3.4], STEEL, 1.5);
  }
}
/* Pared de ladrillo pintado, zócalo y suelo con la plaza marcada */
function drawRoom(g, box) {
  const { left, right, top, bottom } = box,
    wide = right - left;
  rect(g, [left, top, wide, bottom - top], '#8ea3bf');
  for (let y = FLOOR - 48, row = 0; y > top - 17; y -= 17, row++) {
    rect(g, [left, y, wide, 1.6], '#8197b5');
    across(box, 44, x => rect(g, [x + (odd(row) ? 22 : 0), y - 17, 1.6, 17], '#8197b5'));
  }
  rect(g, [left, FLOOR - 48, wide, 48], '#4d6388');
  rect(g, [left, FLOOR - 50, wide, 5], INK);
  rect(g, [left, FLOOR, wide, bottom - FLOOR], '#77727f');
  across(box, 20, (x, i) => rect(g, [x, FLOOR, 20, 8], odd(i) ? SUN : INK));
  rect(g, [50, 289, 74, 7], '#0002', 3);
}
/* Lámparas que cuelgan del techo, si la pantalla es alta */
function drawLamps(g, top) {
  for (const x of [96, 292]) {
    rect(g, [x - 1.5, top, 3, Math.max(0, -44 - top)], INK);
    rect(g, [x - 20, -48, 40, 16], RED, 7);
    rect(g, [x - 8, -34, 16, 6], '#fff3b0', 3);
  }
}
export function garageScene(g, box, { t }) {
  drawRoom(g, box);
  drawLamps(g, box.top);
  drawShelves(g);
  drawPegboard(g);
  drawPhotos(g, game.car);
  drawClock(g);
  drawToolChest(g);
  at(g, { x: 305, y: 274, scale: SCALE }, () => drawSideCar(g, game.car));
  at(g, { x: 345, y: 280, scale: SCALE }, () => celebrate(g, game.car, { place: 2, prize: false }, t));
}
