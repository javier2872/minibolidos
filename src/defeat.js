import { LOOKS, TEARS, arm, face, leg } from './drivers.js';
import { INK, SHINE, at, bar, checks, cube, ease, reach, rect } from './pen.js';
import { drawSideCar } from './sidecar.js';
import { squash } from './stamp.js';

/* La derrota: tu piloto (who), de bruces en el capó, llora y lo aporrea. Misma medida que los pilotos: el coche va a escala */
const LOOP = 3.9,
  HITS = [0.62, 1.24, 1.86]; // tres puñetazos y luego sollozos
/* up: altura del puño, de 0 (en el capó) a 1; hit: 1 al golpear y se apaga; sob: sollozo */
export function punch(t) {
  const p = t % LOOP,
    next = HITS.find(h => p < h && p > h - 0.5),
    last = HITS.find(h => p >= h && p < h + 0.35),
    k = next === undefined ? 0 : (p - next + 0.5) / 0.5;
  return {
    up: k < 0.74 ? ease(k / 0.74) : 1 - ((k - 0.74) / 0.26) ** 2,
    hit: last === undefined ? 0 : 1 - (p - last) / 0.35,
    sob: p > 2.1 ? Math.abs(Math.sin(((p - 2.1) * Math.PI) / 0.45)) * Math.min(1, (LOOP - p) * 3) : 0,
  };
}
/* Charco en el capó y goterón por el costado */
function puddle(g, t) {
  const k = ((t / 1.3) % 1) ** 2;
  rect(g, [-122, -91, 62, 5], TEARS, 2.5);
  rect(g, [-108, -89, 6, 26], TEARS, 3);
  cube(g, [-105, -58 + k * 52], 8 - k * 3, TEARS);
}
/* Cara tumbada: la lágrima cruza de un ojo a otro porque cae hacia el capó */
function cry(g, { hit, sob }, t) {
  const open = 7 + sob * 4 + hit * 5;
  for (const x of [-8, 8]) rect(g, [x - 5, -7, 10, 3.4], INK, 1.5);
  rect(g, [-19, -2.5, 30, 6], TEARS, 2.5);
  rect(g, [4 - ((t * 1.6) % 1) * 22, -1, 7, 1.8], '#ffffffaa', 0.8);
  rect(g, [-7, 8, 14, open], INK, 3);
}
/* Espalda, cabeza y brazo que cuelga: lo que se mueve al sollozar */
function upperBody(g, look, mood, t) {
  const sway = Math.sin((t * 2 * Math.PI) / 1.3) * 2 + mood.hit * 4;
  rect(g, [-62, -124, 84, 40], look.suit, 11);
  rect(g, [-50, -118, 40, 5], SHINE, 2.5);
  checks(g, [-52, -104], [6, 2], [8, 6]);
  rect(g, [-4, -124, 10, 40], INK, 2);
  rect(g, [-72, -112, 14, 14], INK, 2);
  at(g, { x: -90, y: -108, turn: -Math.PI / 2 + mood.up * 0.06 }, () => face(g, look, () => cry(g, mood, t)));
  arm(g, look.shade, [[-50, -106], [-40 + sway * 0.4, -78], [-46 + sway, -48]]); // prettier-ignore
  rect(g, [-59, -116, 18, 20], INK, 5);
}
/* Rayitas del golpe y lágrimas que saltan */
function impact(g, hit) {
  if (!hit) return;
  const k = 1 - hit;
  for (const a of [-2.75, -2.15, -1.57, -0.95]) {
    const dot = r => [-146 + Math.cos(a) * r, -98 + Math.sin(a) * r];
    bar(g, [dot(18 + k * 8), dot(24 + k * 22)], 4 * hit + 0.5, '#fff');
  }
  for (const [vx, vy] of [
    [-26, -58],
    [-8, -72],
    [14, -64],
    [-40, -42],
  ])
    cube(g, [-92 + vx * k, -126 + vy * k + 80 * k * k], 7 * hit + 1, TEARS);
}
function helmet(g, color) {
  rect(g, [-16, -16, 32, 30], color, 9);
  rect(g, [0, -8, 18, 12], '#9fdcf5', 4);
  rect(g, [-5, -16, 7, 30], '#fff');
}
/* Cuánto baja la carrocería: por los puñetazos y por el sello */
export function carSink(t, stamped) {
  const { hit } = punch(t);
  return hit * 3.2 * Math.cos((1 - hit) * 9) + (stamped ? squash(t) : 0);
}
/* El origen, en el suelo bajo el morro. El brazo que golpea va por detrás de la cabeza, para no tapar la cara */
export function drawBeaten(g, t, who, stamped) {
  const look = LOOKS[who],
    mood = punch(t),
    { up, hit, sob } = mood,
    sink = carSink(t, stamped),
    lift = sink * 0.5 - sob * 3 - up * 2,
    shoulder = [-50, -112 + lift];
  drawSideCar(g, who, sink);
  leg(g, look.shade, [[10, -98], [42, -10]], { bend: 1, toe: -5 }); // prettier-ignore
  arm(g, look.shade, [shoulder, ...reach(shoulder, [-138 + up * 20, -98 - up * 66 + sink], [46, 44], 1)]);
  at(g, { y: sink }, () => puddle(g, t));
  at(g, { y: lift }, () => upperBody(g, look, mood, t));
  leg(g, look.suit, [[8, -98], [24, -10]], { bend: 1, toe: -5 }); // prettier-ignore
  impact(g, hit);
  at(g, { x: 82, y: -13, turn: 0.5 }, () => helmet(g, look.suit));
}
