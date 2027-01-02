import { across, block, drawDusk, drawFull, drawLane, odd } from './backdrop.js';
import { COLORS, rng } from './config.js';
import { carSink, drawBeaten } from './defeat.js';
import { PRIZES, celebrate } from './drivers.js';
import { garageScene } from './garage.js';
import { INK, at, label, rect } from './pen.js';
import { blob } from './scenery.js';
import { drawStamp, shake } from './stamp.js';
import { game } from './state.js';

/* Las escenas de detrás del panel: el garaje y las tres del final. Se dibujan en un plano de 390 de ancho con el centro
   en x = 195; box: lo que se ve de él, porque el hueco cambia con el móvil y con el panel */
const MID = 195;
const PAPER = [...COLORS, '#35c5f0', '#fff'];
function drawConfetti(g, { left, right, top, bottom }, t) {
  const rand = rng(9);
  for (let i = 0; i < 80; i++) {
    const x = left + rand() * (right - left),
      y = top - 10 + ((rand() + t * (0.12 + rand() * 0.16)) % 1) * (bottom - top + 20);
    at(g, { x: x + Math.sin(t * 2 + i) * 9, y, turn: t * 3 + i }, () => {
      const h = 5 * (0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i)));
      rect(g, [-4.5, -h / 2, 9, h], PAPER[i % 6]);
    });
  }
}
function drawLitter(g, { left, right }) {
  const rand = rng(4);
  for (let i = 0; i < 30; i++) rect(g, [left + rand() * (right - left), 388 + rand() * 70, 7, 4], PAPER[i % 6]);
}
/* steps: centro, borde de arriba y ancho de cada escalón, del primero al tercero; scale: la de los pilotos; digits: alto de los números */
const STEPS = ['#fffaf0', '#ebe7db', '#dad6c9']; // claros: ningún piloto ni coche es de ese color
function drawWinners(g, { steps, scale, floor, digits }, order, t) {
  for (const i of [1, 2, 0]) {
    const [x, y, w] = steps[i],
      middle = y + 11 + digits * 0.55;
    block(g, [x - w / 2, y, w, floor - y], STEPS[i]);
    blob(g, x, middle, digits * 0.55, PRIZES[i][0]);
    label(g, String(i + 1), [x, middle, digits * 0.85]);
  }
  for (const i of [1, 2, 0]) at(g, { x: steps[i][0], y: steps[i][1], scale }, () => celebrate(g, order[i], { place: i, prize: true }, t));
}
const FRONT_STAGE = {
  steps: [
    [195, 292, 116],
    [75, 322, 112],
    [315, 338, 112],
  ],
  scale: 0.78,
  floor: 394,
  digits: 38,
};
/* Justo detrás del que llora: algo menores que él (0,78), no en miniatura */
const BACK_STAGE = {
  steps: [
    [192, 312, 106],
    [84, 328, 104],
    [300, 340, 104],
  ],
  scale: 0.7,
  floor: 398,
  digits: 24,
};
/* Entre los tres primeros: el podio */
function podiumScene(g, box, { order, t }) {
  drawFull(g, box, game.track, t);
  for (const row of [0, 1]) across(box, 15, (x, i) => rect(g, [x, 424 + row * 15, 15, 15], odd(i + row) ? '#fff' : INK));
  drawWinners(g, FRONT_STAGE, order, t);
  drawConfetti(g, box, t);
}
/* Tu piloto y tu coche; si te han eliminado, también el sello, que cae sobre la carrocería y se mueve con ella */
const NEAR = 0.78;
function beaten(g, { t, car, stamped }) {
  at(g, { x: 302, y: 440, scale: NEAR }, () => drawBeaten(g, t, car, stamped));
  if (stamped) drawStamp(g, { x: 130, y: 385 + carSink(t, stamped) * NEAR, turn: -0.07 }, t);
}
/* El último: llora mientras los otros tres lo celebran detrás */
function lastScene(g, box, scene) {
  const { order, t } = scene;
  drawFull(g, box, game.track, t);
  drawWinners(g, BACK_STAGE, order, t);
  drawLane(g, box);
  drawLitter(g, box);
  drawConfetti(g, { ...box, bottom: 330 }, t);
  beaten(g, scene);
}
/* Eliminado siendo segundo o tercero: no puede estar en el podio y llorando, así que llora solo, al atardecer */
function aloneScene(g, box, scene) {
  drawDusk(g, box);
  drawLane(g, box);
  drawLitter(g, box);
  beaten(g, scene);
}
/* Lo que tiene que caber de cada escena */
const SCENES = {
  podium: { draw: podiumScene, width: 384, top: 14, bottom: 460 },
  last: { draw: lastScene, width: 390, top: 58, bottom: 460 },
  garage: { draw: garageScene, width: 390, top: 4, bottom: 300 },
  alone: { draw: aloneScene, width: 390, top: 110, bottom: 460 },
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
    push = scene.stamped ? shake(scene.t) : { x: 0, y: 0 };
  // 10 de más por cada lado: el temblor no enseña el borde
  const box = { left: MID - w / 2 / scale - 10, right: MID + w / 2 / scale + 10, top: bottom - h / scale - 10, bottom: bottom + 10 };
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
