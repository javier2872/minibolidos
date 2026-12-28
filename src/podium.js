import { COLORS, rng } from './config.js';
import { drawBeaten } from './defeat.js';
import { garageScene } from './garage.js';
import { celebrate, jump } from './drivers.js';
import { INK, at, fill, label, line, oval, rect } from './pen.js';
import { drawStamp, shake } from './stamp.js';

/* Las escenas de detrás del panel: el garaje y las tres del final. Se dibujan en un plano de 780 de ancho con el centro en x = 390;
   box: lo que se ve de él, porque el hueco cambia con el móvil y con el panel */
const MID = 390;
const PAPER = [...COLORS, '#35c5f0', '#fff'];
function drawConfetti(g, { left, right, top, bottom }, t) {
  const rand = rng(9);
  for (let i = 0; i < 110; i++) {
    const x = left + rand() * (right - left),
      y = top - 20 + ((rand() + t * (0.12 + rand() * 0.16)) % 1) * (bottom - top + 40);
    g.save();
    g.translate(x + Math.sin(t * 2 + i) * 18, y);
    g.rotate(t * 3 + i);
    g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i)));
    rect(g, [-9, -5, 18, 10], PAPER[i % 6]);
    g.restore();
  }
}
function drawLitter(g, { left, right }, colors) {
  const rand = rng(4);
  for (let i = 0; i < 34; i++) rect(g, [left + rand() * (right - left), 980 + rand() * 105, 13, 6], colors[i % colors.length]);
}
/* Una cuerda de banderines que cuelga. sag: cuánto cae por el centro */
function drawBunting(g, { left, right }, { y, sag, colors, outline }, t) {
  const drop = x => y + sag * Math.sin((Math.PI * (x - left)) / (right - left)),
    count = Math.round((right - left) / 88);
  let rope = `M${left},${y}`;
  for (let x = left; x <= right; x += 20) rope += ` L${x},${drop(x)}`;
  line(g, rope, outline ? INK : '#7a3b56', 4);
  for (let i = 0; i < count; i++) {
    const x = left + ((i + 0.5) * (right - left)) / count,
      sway = Math.sin(t * 4 + i) * 5;
    fill(g, `M${x - 25},${drop(x - 25)} L${x + 25},${drop(x + 25)} L${x + sway},${drop(x) + 54} Z`, colors[i % 4], outline);
  }
}
const FANS = ['#8fb4e6', '#7da4dc', '#a3c4ee', '#93a8e0'];
function drawFan(g, x, y, color, cheers) {
  rect(g, [x - 17, y + 16, 34, 46], color);
  if (cheers) line(g, `M${x - 14},${y + 22} L${x - 20},${y - 8} M${x + 14},${y + 22} L${x + 20},${y - 8}`, color, 8);
  oval(g, [x, y + 3, 13], color);
}
function drawCrowd(g, { left, right }, t) {
  const rand = rng(21);
  rect(g, [left, 600, right - left, 340], '#4d79c4');
  for (let row = 0; row < 7; row++)
    for (let x = left - 10 + (row % 2) * 26; x < right + 30; x += 52) {
      const hop = Math.abs(Math.sin(t * 5 + rand() * 7)) * 8;
      drawFan(g, x + rand() * 8, 606 + row * 48 - hop, FANS[Math.floor(rand() * 4)], rand() > 0.55);
    }
}
function drawBarrier(g, { left, right }, y, [a, b]) {
  for (let i = Math.floor(left / 78); i * 78 < right; i++) rect(g, [i * 78, y, 78, 34], mod2(i) ? a : b);
  line(g, `M${left},${y} L${right},${y} M${left},${y + 34} L${right},${y + 34}`, INK, 6);
}
const mod2 = i => Math.abs(i) % 2;
/* Asfalto con las rayas de la calle */
function drawRoad(g, { left, right, bottom }, y, [road, dash]) {
  rect(g, [left, y, right - left, bottom - y + 40], road);
  for (let i = Math.floor(left / 165); i * 165 < right; i++) rect(g, [30 + i * 165, 1040, 95, 9], dash);
}
function drawParty(g, box, t) {
  rect(g, [box.left, box.top, box.right - box.left, box.bottom - box.top], '#5cc3f2');
  drawCrowd(g, box, t);
  drawBarrier(g, box, 930, ['#fff', '#e3262e']);
}
const STEP_COLORS = ['#ffc917', '#dfe3ee', '#e0a06a'];
/* Chorro de champán: cada gota sale de donde estaba la botella en su momento */
function drawFoam(g, [x, y], scale, t) {
  const rand = rng(5);
  for (let i = 0; i < 120; i++) {
    const age = (t * 0.75 + rand()) % 1,
      vx = 70 + rand() * 190,
      vy = -330 - rand() * 170,
      r = (1 - age) * (5 + rand() * 8) + 2,
      j = jump(0, t - age / 0.75);
    oval(g, [x + scale * (61 + 0.62 * vx * age), y + scale * (-250 + 0.62 * (vy * age + 520 * age * age) + j.down - j.up), r * 0.62 * scale], i % 4 ? '#fff' : '#fff0c0'); // prettier-ignore
  }
}
/* steps: centro, borde de arriba y ancho de cada escalón, del primero al tercero; scale: la de los pilotos; digits: alto de los números */
function drawWinners(g, { steps, scale, floor, digits }, order, t) {
  for (const i of [1, 2, 0]) {
    const [x, y, w] = steps[i];
    fill(g, `M${x - w / 2},${y} L${x + w / 2},${y} L${x + w / 2},${floor} L${x - w / 2},${floor} Z`, STEP_COLORS[i], 7);
    label(g, String(i + 1), [x, y + digits * 1.12, digits]);
  }
  for (const i of [1, 2, 0]) at(g, { x: steps[i][0], y: steps[i][1] - 2, scale }, () => celebrate(g, order[i], i, t));
  drawFoam(g, steps[0], scale, t);
}
const FRONT_STAGE = {
  steps: [
    [390, 806, 250],
    [145, 870, 240],
    [635, 906, 240],
  ],
  scale: 1.5,
  floor: 1018,
  digits: 84,
};
/* Justo detrás del que llora: algo menores que él (1,6), no en miniatura */
const BACK_STAGE = {
  steps: [
    [383, 690, 214],
    [178, 726, 196],
    [588, 748, 196],
  ],
  scale: 1.3,
  floor: 967,
  digits: 38,
};
/* Entre los tres primeros: el podio */
function podiumScene(g, box, { order, t }) {
  drawParty(g, box, t);
  drawBunting(g, box, { y: 70, sag: 46, colors: COLORS, outline: 4 }, t);
  drawBunting(g, box, { y: 150, sag: 46, colors: [...COLORS].reverse(), outline: 4 }, t);
  rect(g, [box.left, 967, box.right - box.left, 170], '#6b6676');
  for (let row = 0; row < 2; row++)
    for (let i = Math.floor(box.left / 39); i * 39 < box.right; i++)
      rect(g, [i * 39, 1018 + row * 39, 39, 39], mod2(row + i) ? '#fff' : INK);
  drawWinners(g, FRONT_STAGE, order, t);
  drawConfetti(g, box, t);
}
const beaten = (g, { t, car }) => at(g, { x: 640, y: 1010, scale: 1.6 }, () => drawBeaten(g, t, car));
/* El último: llora mientras los otros tres lo celebran detrás */
function lastScene(g, box, scene) {
  const { order, t } = scene;
  drawParty(g, box, t);
  drawWinners(g, BACK_STAGE, order, t);
  drawConfetti(g, box, t);
  drawRoad(g, box, 967, ['#6b6676', '#9a94a6']);
  drawLitter(g, box, PAPER);
  beaten(g, scene);
  drawStamp(g, { x: MID, y: 160, turn: -0.1 }, t);
}
const DUSK = ['#b8434f', '#5b4d97', '#d99a45', '#7d3f86'];
function drawEmptyStands(g, { left, right }) {
  rect(g, [left, 600, right - left, 330], '#8a4763');
  for (let row = 0; row < 6; row++) {
    const y = 616 + row * 52;
    rect(g, [left, y + 30, right - left, 10], '#74395a');
    for (let x = left + 12 + (row % 2) * 20; x < right; x += 52) rect(g, [x, y, 32, 30], '#9d5670');
  }
}
/* Eliminado siendo segundo o tercero: no puede estar en el podio y llorando, así que llora solo, al atardecer */
function aloneScene(g, box, scene) {
  const { t } = scene,
    wide = box.right - box.left;
  rect(g, [box.left, box.top, wide, box.bottom - box.top], '#f7a35c');
  rect(g, [box.left, 330, wide, 300], '#f58a55');
  rect(g, [box.left, 480, wide, 150], '#ee7352');
  oval(g, [560, 560, 92], '#ffe08a');
  drawBunting(g, box, { y: 70, sag: 120, colors: DUSK, outline: 0 }, t);
  drawEmptyStands(g, box);
  drawBarrier(g, box, 870, ['#f6dcc8', '#c23a44']);
  drawRoad(g, box, 907, ['#5b5064', '#8d8196']);
  drawLitter(g, box, DUSK);
  beaten(g, scene);
  drawStamp(g, { x: MID, y: 372, turn: -0.16 }, t);
}
/* Lo que tiene que caber de cada escena */
const SCENES = {
  podium: { draw: podiumScene, width: 760, top: 290, bottom: 1080 },
  last: { draw: lastScene, width: 800, top: 26, bottom: 1066 },
  garage: { draw: garageScene, width: 780, top: 570, bottom: 1090 },
  alone: { draw: aloneScene, width: 800, top: 205, bottom: 1066 },
};
export function sceneFor({ garage, pos, lost }) {
  if (garage) return 'garage';
  if (!lost) return 'podium';
  return pos > 3 ? 'last' : 'alone';
}
/* w y h: la zona libre encima del panel; notch: lo que tapa arriba la cámara. scene.order: los pilotos por orden de llegada */
export function drawPodium(g, { w, h, notch }, scene) {
  const { draw, width, top, bottom } = SCENES[sceneFor(scene)],
    scale = Math.max(0.05, Math.min(w / width, (h - notch) / (bottom - top))),
    push = scene.lost ? shake(scene.t) : { x: 0, y: 0 };
  // 20 de más por cada lado: el temblor no enseña el borde
  const box = { left: MID - w / 2 / scale - 20, right: MID + w / 2 / scale + 20, top: bottom - h / scale - 20, bottom: bottom + 20 };
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.translate(w / 2 + push.x * scale, h + push.y * scale);
  g.scale(scale, scale);
  g.translate(-MID, -bottom);
  draw(g, box, scene);
  g.restore();
}
