import { LOOKS, METAL, RUBBER } from './drivers.js';
import { INK, at, fill, inside, line, oval, rect } from './pen.js';

/* El coche de cada piloto, de perfil y a su escala: un cupé clásico de su color, con la franja de las pruebas de choque.
   El morro, en el origen; el capó, a la altura de un piloto doblado sobre él */
export const GLASS = '#a9dcf2';
const CHROME = '#eef1f6',
  FRONT = -86,
  REAR = -346,
  R = 30;
const SHELL = `M-16,-26 C-7,-32 -4,-54 -9,-68 C-14,-80 -34,-87 -62,-90 C-92,-94 -122,-96 -156,-98
  C-176,-116 -196,-132 -214,-139 C-232,-146 -264,-147 -286,-141 C-320,-131 -350,-114 -384,-106 L-420,-113
  C-428,-114 -430,-109 -427,-102 C-431,-86 -432,-60 -426,-40 L-418,-26 Z`;
function wheel(g, x) {
  oval(g, [x, -R, R], '#2a2733', 4);
  g.setLineDash([9, 14]);
  g.strokeStyle = '#f4f0e6';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, -R, R * 0.8, 0, 7);
  g.stroke();
  g.setLineDash([]);
  oval(g, [x, -R, R * 0.62], CHROME, 3);
  oval(g, [x, -R, R * 0.48], RUBBER);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 - 0.3,
      tip = `${x + Math.cos(a) * 15},${-R + Math.sin(a) * 15}`;
    line(g, `M${x},${-R} L${tip}`, INK, 7.5);
    line(g, `M${x},${-R} L${tip}`, CHROME, 4.6);
  }
  oval(g, [x, -R, 4.6], CHROME, 2);
}
/* La franja de cuadros de las pruebas de choque, igual en todos los coches, y los bajos */
function paint(g) {
  rect(g, [-440, -76, 440, 20], INK);
  for (let i = 0; i < 44; i++) rect(g, [-440 + i * 10, i % 2 ? -76 : -66, 10, 10], '#fff');
  rect(g, [-440, -34, 440, 12], RUBBER);
}
function windows(g) {
  const side = 'M-172,-99 C-188,-114 -204,-126 -218,-131 C-228,-135 -244,-136 -254,-136 L-254,-99 Z',
    back = 'M-262,-99 L-262,-136 C-286,-134 -314,-122 -344,-105 C-338,-101 -334,-99 -328,-99 Z';
  for (const pane of [side, back]) {
    fill(g, pane, GLASS, 6);
    line(g, pane, CHROME, 2.4);
  }
  inside(g, side, () => line(g, 'M-236,-96 L-212,-140 M-222,-96 L-198,-140', '#e6f7ff', 5));
  inside(g, back, () => line(g, 'M-300,-96 L-280,-140', '#e6f7ff', 5));
}
/* Puerta, tirador, retrovisor, luces, tapón de gasolina y escape */
function trimmings(g) {
  line(g, 'M-258,-98 C-259,-76 -257,-56 -252,-36 M-164,-96 C-156,-80 -156,-58 -160,-36', INK, 2.4);
  line(g, 'M-250,-88 L-236,-88', INK, 5);
  line(g, 'M-250,-88 L-236,-88', CHROME, 2.4);
  fill(g, 'M-186,-104 C-186,-113 -174,-114 -171,-106 L-172,-101 Z', METAL, 2.6);
  oval(g, [-376, -92, 6], CHROME, 2.4);
  oval(g, [-17, -62, 6, 10], '#fff3b0', 3);
  line(g, 'M-16,-68 L-16,-60', '#fff', 2);
  fill(g, 'M-430,-92 L-420,-92 L-420,-72 L-430,-72 Z', '#ff5a3c', 2.6);
  fill(g, 'M-2,-28 L-44,-28 L-50,-18 L2,-18 Z', RUBBER, 3);
  fill(g, 'M-440,-28 L-418,-28 L-418,-21 L-440,-21 Z', METAL, 2.6);
}
/* sink: cuánto se hunde con un golpe */
export function drawSideCar(g, who, sink = 0) {
  const color = LOOKS[who].suit;
  rect(g, [-424, -3, 414, 9], '#1f162655');
  at(g, { y: sink }, () => {
    fill(g, 'M-400,-108 L-396,-130 L-384,-130 L-376,-108 Z', RUBBER, 3.4);
    fill(g, 'M-442,-142 C-420,-134 -396,-133 -370,-136 L-370,-128 C-396,-124 -420,-125 -442,-132 Z', color, 3.6);
    fill(g, SHELL, color);
    inside(g, SHELL, () => paint(g));
    windows(g);
    trimmings(g);
    for (const x of [FRONT, REAR]) {
      fill(g, `M${x - 41},-28 C${x - 40},-80 ${x + 40},-80 ${x + 41},-28 Z`, color, 3.6);
      fill(g, `M${x - 34},-20 A34,34 0 0 1 ${x + 34},-20 Z`, '#1c1824', 0);
    }
  });
  for (const x of [FRONT, REAR]) wheel(g, x);
}
