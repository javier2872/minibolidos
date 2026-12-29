import { LOOKS } from './drivers.js';
import { CREAM, INK, SHADOW, SHINE, STEEL, at, bar, checks, rect } from './pen.js';
import { blob } from './scenery.js';

/* El coche de carreras, de perfil: un prototipo bajo, de ruedas grandes y alerón, por bloques como el que se ve desde arriba
   (carShape en render). A la escala de los pilotos y con el morro en el origen; el capó, a la altura de uno doblado sobre él.
   Las esquinas van en el orden de roundRect: arriba izquierda, arriba derecha, abajo derecha y abajo izquierda */
const AXLES = [-86, -350],
  GLASS = '#9fdcf5';
export function wheel(g, x, r = 33) {
  blob(g, x, -r, r, INK);
  blob(g, x, -r, r * 0.68, STEEL);
  blob(g, x, -r, r * 0.58, '#3a3242');
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 - 0.3;
    bar(g, [[x, -r], [x + Math.cos(a) * r * 0.62, -r + Math.sin(a) * r * 0.62]], r * 0.18, STEEL); // prettier-ignore
  }
  blob(g, x, -r, r * 0.17, '#ffc917');
}
function wing(g, shade) {
  rect(g, [-416, -128, 11, 40], INK, 2);
  rect(g, [-388, -128, 11, 36], INK, 2);
  rect(g, [-448, -138, 100, 11], INK, 4);
  rect(g, [-452, -150, 18, 40], shade, 4);
}
/* Cabina en burbuja, muy tumbada, con toma de aire en el techo */
function cabin(g, shade) {
  rect(g, [-312, -132, 46, 20], shade, [14, 4, 0, 0]);
  rect(g, [-330, -122, 192, 60], INK, [46, 78, 0, 0]);
  rect(g, [-214, -112, 56, 34], GLASS, [6, 44, 4, 4]);
  rect(g, [-206, -106, 7, 24], '#ffffff99', 3);
  rect(g, [-300, -112, 76, 32], '#3a3242', [26, 6, 6, 6]);
  rect(g, [-288, -104, 7, 18], '#ffffff30', 3);
}
function body(g, { suit, shade }) {
  rect(g, [-436, -76, 430, 46], suit, [12, 44, 10, 10]);
  rect(g, [-434, -100, 178, 60], suit, [22, 64, 0, 0]);
  rect(g, [-160, -90, 140, 50], suit, [54, 58, 0, 0]);
  rect(g, [-414, -93, 104, 6], SHINE, 3);
  rect(g, [-112, -84, 56, 6], SHINE, 3);
  rect(g, [-262, -70, 86, 6], shade, 3);
  for (const x of [-160, -148, -136]) rect(g, [x, -68, 6, 22], shade, 3);
  for (const x of [-330, -318, -306]) rect(g, [x, -92, 6, 12], shade, 3);
}
function trimmings(g) {
  rect(g, [-420, -36, 402, 12], INK, 4);
  rect(g, [-52, -32, 64, 9], INK, [2, 5, 5, 2]);
  checks(g, [-303, -40], [17, 1], [10, 10]); // la franja de las pruebas, en los bajos
  rect(g, [-262, -50, 96, 7], STEEL, 3);
  rect(g, [-448, -46, 26, 10], '#9aa0ac', 4);
  rect(g, [-42, -74, 26, 12], CREAM, [4, 12, 4, 4]);
  rect(g, [-436, -84, 9, 18], '#ff7a1a', 3);
}
/* sink: cuánto se hunde con un golpe */
export function drawSideCar(g, who, sink = 0) {
  const look = LOOKS[who];
  rect(g, [-430, -5, 432, 12], SHADOW, 5);
  at(g, { y: sink }, () => {
    wing(g, look.shade);
    cabin(g, look.shade);
    body(g, look);
    trimmings(g);
    for (const x of AXLES) rect(g, [x - 39, -72, 78, 50], INK, [39, 39, 4, 4]);
  });
  for (const x of AXLES) wheel(g, x);
}
