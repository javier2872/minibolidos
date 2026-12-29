import { STAMP_HIT, rng } from './config.js';
import { CREAM, at, bar, ease, label, rect } from './pen.js';
import { blob } from './scenery.js';

/* El sello gigante de la derrota. La goma está en la base, así que para marcar la puerta tiene que apoyarla de frente:
   entra enseñando la goma entintada, gira, aprieta contra el coche y se retira hacia quien mira */
const RED = '#b01020',
  W = 640,
  H = 200,
  WIDE = 148, // la marca, en el plano de la escena: cabe entre las ruedas
  TALL = (WIDE * H) / W,
  WORD = 'FAILED';
/** @type {HTMLCanvasElement | null} */
let ink = null;
/* Tinta desigual: motas y arañazos sin pintar */
function wear(c, w, h) {
  const rand = rng(77);
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    c.globalAlpha = 0.5 + rand() * 0.5;
    c.beginPath();
    c.arc(rand() * w, rand() * h, rand() * rand() * 4.6 + 0.4, 0, 7);
    c.fill();
  }
  c.globalAlpha = 0.55;
  c.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = rand() * w,
      y = rand() * h;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 60 + rand() * 90, y - 8 + rand() * 16);
    c.stroke();
  }
}
/* La marca se pinta una vez y se guarda. Lleva fondo claro para leerse en coches de cualquier color, y por lo gastado asoma la pintura */
function mark() {
  if (ink) return ink;
  ink = document.createElement('canvas');
  ink.width = W;
  ink.height = H;
  const c = ink.getContext('2d');
  rect(c, [0, 0, W, H], RED, 26);
  rect(c, [15, 15, W - 30, H - 30], CREAM, 14);
  rect(c, [25, 25, W - 50, H - 50], RED, 8);
  rect(c, [32, 32, W - 64, H - 64], CREAM, 5);
  c.fillStyle = RED;
  c.font = '190px "Jersey 10","Arial Narrow",Arial,sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(W / 2, H / 2 - 4);
  c.scale((W - 110) / c.measureText(WORD).width, 1);
  c.fillText(WORD, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0);
  wear(c, W, H);
  return ink;
}
/* Tinta fresca que escurre por la chapa */
function drips(g, s) {
  for (const [x, long, start] of [
    [-52, 13, 0.3],
    [-14, 8, 0.7],
    [38, 17, 0.45],
  ])
    rect(g, [x, TALL / 2 - 4, 3, 4 + long * ease(Math.max(0, Math.min(1, (s - start) / 1.6)))], RED, 2);
}
const WOOD = ['#a8622f', '#7d4420', '#c98548']; // luz normal, sombra y veta clara
/* Mango torneado: aro de latón, cuello y pomo. Sale del dorso y se acorta según apunta a quien mira.
   side: cuánto se ve de lado (0 a 1); front: cuánto se ve de cara */
function handle(g, side, front) {
  const [wood, dark, light] = WOOD,
    end = 148 * side;
  g.save();
  g.translate(12 * side, 0);
  g.scale(front * 0.95 + 0.12, 1);
  blob(g, 0, 0, 38, '#a87812');
  blob(g, 0, -2, 35, '#d9a427');
  g.restore();
  rect(g, [0, -15, end, 30], dark, 5);
  rect(g, [0, -15, end, 20], wood, 5);
  rect(g, [end * 0.5, -21, 9 * side, 42], dark, 4);
  blob(g, end + 3, 5, 45, '#0003');
  blob(g, end, 0, 43, dark);
  blob(g, end - 2, -3, 39, wood);
  blob(g, end - 7, -9, 25, light);
  blob(g, end - 9, -12, 17, wood);
  rect(g, [end - 26, -28, 17, 8], '#ffffff77', 4);
}
const HALF = 92, // medio taco de madera
  DEEP = 34;
function block(g, half) {
  const [wood, dark] = WOOD;
  rect(g, [-half, -DEEP, half * 2, DEEP * 2], dark, 8);
  rect(g, [-half, -DEEP, half * 2, DEEP * 2 - 7], wood, 8);
}
/* La base: goma negra con las letras en relieve, entintadas y al revés, para que en el coche salgan al derecho */
function rubber(g) {
  const w = WIDE + 8,
    h = TALL + 8;
  block(g, HALF);
  rect(g, [-w / 2, -h / 2, w, h], '#2a2530', 6);
  rect(g, [-w / 2 + 4, -h / 2 + 4, w - 8, h - 8], RED, 5);
  rect(g, [-w / 2 + 8, -h / 2 + 8, w - 16, h - 16], '#2a2530', 3);
  g.save();
  g.scale(-1.36, 1); // al revés y tan anchas como la marca
  label(g, WORD, [0, -1, 46], RED);
  g.restore();
  rect(g, [-w / 2 + 14, -h / 2 + 5, 46, 2], '#ff8a8a', 1);
}
/* El dorso del taco, con su veta */
function back(g) {
  block(g, HALF);
  rect(g, [-HALF + 8, -DEEP + 4, HALF * 2 - 16, 4], '#ffffff55', 2);
  for (const [x, y, w] of [
    [56, -17, 28],
    [52, -5, 20],
    [55, 8, 30],
    [60, 19, 18],
  ])
    for (const left of [x, -x - w]) rect(g, [left, y, w, 3], WOOD[2], 1.5);
}
/* angle: 0 enseña la goma, media vuelta enseña el dorso; el mango queda siempre por el lado contrario a la goma */
function tool(g, angle) {
  const side = Math.sin(angle),
    front = Math.abs(Math.cos(angle)),
    facing = Math.cos(angle) > 0;
  if (facing) handle(g, side, front);
  block(g, Math.max(14 * side, HALF * front));
  g.save();
  g.scale(Math.max(0.02, front), 1);
  if (facing) rubber(g);
  else back(g);
  g.restore();
  if (!facing) handle(g, side, front);
}
function rays(g, k) {
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      dot = r => [Math.cos(a) * (WIDE * 0.58 + r), Math.sin(a) * (TALL * 0.75 + r)];
    bar(g, [dot(k * 14), dot(6 + k * 38)], 5 * (1 - k) + 0.5, '#fff');
  }
}
/* Momentos, en segundos desde el golpe */
const ENTER = -1.2,
  SHOWN = -0.85, // ya parado, para leer la goma
  TURN = -0.6,
  PUSH = -0.25,
  LIFT = 0.32,
  GONE = 0.85;
const span = (s, from, to) => Math.max(0, Math.min(1, (s - from) / (to - from)));
/* El sello en cada momento. near: lo cerca que está de quien mira (1, tocando el coche); angle: cuánto ha girado;
   x e y: lo lejos que está de la marca; press: cuánto se aplasta la goma */
export function stampAt(t) {
  const s = t - STAMP_HIT,
    inn = ease(span(s, ENTER, SHOWN)),
    push = span(s, PUSH, 0) ** 2,
    out = span(s, LIFT, GONE) ** 2,
    far = 1 - push;
  return {
    seen: s > ENTER && s < GONE,
    near: 1 + 0.65 * far + 0.9 * out,
    angle: Math.PI * ease(span(s, TURN, PUSH)),
    x: 42 * far + 30 * out,
    y: -420 * (1 - inn) - 118 * far - 480 * out,
    press: s >= 0 && s < 0.3 ? Math.cos(s * 16) * (1 - s / 0.3) : 0,
  };
}
/* Temblor del golpe: cuánto se mueve toda la escena */
export function shake(t) {
  const s = t - STAMP_HIT,
    k = s > 0 && s < 0.4 ? (1 - s / 0.4) * 8 : 0;
  return { x: Math.sin(s * 70) * k * 0.6, y: Math.cos(s * 58) * k };
}
/* Cuánto se hunde el coche bajo el golpe: baja de golpe y rebota */
export function squash(t) {
  const s = t - STAMP_HIT;
  return s > 0 && s < 0.6 ? 13 * (1 - s / 0.6) * Math.cos(s * 17) : 0;
}
/* x, y y turn: dónde queda la marca */
export function drawStamp(g, { x, y, turn }, t) {
  const s = t - STAMP_HIT,
    tick = stampAt(t);
  at(g, { x, y, turn }, () => {
    if (s >= 0) {
      drips(g, s);
      g.drawImage(mark(), -WIDE / 2, -TALL / 2, WIDE, TALL);
    }
    if (s >= 0 && s < 0.35) rays(g, s / 0.35);
    if (!tick.seen) return;
    const far = tick.near - 1;
    if (s < 0) rect(g, [-HALF + far * 30, -DEEP + far * 50, HALF * 2, DEEP * 2], '#0003', 8); // su sombra, que se junta al acercarse
    at(g, { x: tick.x, y: tick.y, turn: far * 0.12, scale: tick.near * (1 - tick.press * 0.04) }, () => tool(g, tick.angle));
  });
}
