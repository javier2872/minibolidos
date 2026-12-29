/* Dibujo por bloques, para las escenas de detrás del panel: las mismas piezas lisas de esquinas redondeadas que los
   coches de la carrera, sin contorno. Todo recibe el lienzo (g) */
export const INK = '#1b1420',
  CREAM = '#fff6d8',
  STEEL = '#dfe3ec',
  SHINE = '#ffffff40',
  SHADOW = '#0003';

/** @param {number | number[]} r esquinas: una para todas, o las cuatro en el orden de roundRect */
export function rect(g, [x, y, w, h], color, r = 0) {
  g.fillStyle = color;
  if (!r) {
    g.fillRect(x, y, w, h);
    return;
  }
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
/* Cuadrado con el centro en un punto: codos, rodillas, manos */
export const cube = (g, spot, size, color) => rect(g, [spot[0] - size / 2, spot[1] - size / 2, size, size], color, size * 0.28);
/* Dibuja algo movido, girado y a otra escala, sin tocar lo demás */
export function at(g, { x = 0, y = 0, turn = 0, scale = 1 }, draw) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(scale, scale);
  draw();
  g.restore();
}
/* Bloque alargado de un punto a otro: brazos y piernas */
export function bar(g, [from, to], width, color) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    long = Math.hypot(dx, dy);
  at(g, { x: from[0], y: from[1], turn: Math.atan2(dy, dx) }, () => rect(g, [0, -width / 2, long, width], color, width * 0.28));
}
/* Franja de cuadros, la de las pruebas de choque. w y h: tamaño de cada cuadro */
export function checks(g, [x, y], [cols, rows], [w, h]) {
  rect(g, [x, y, cols * w, rows * h], INK);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2) rect(g, [x + i * w, y + j * h, w, h], '#fff');
}
export function inside(g, [x, y, w, h], draw) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  draw();
  g.restore();
}
export function label(g, text, [x, y, size], color = INK) {
  g.fillStyle = color;
  g.font = `${size}px "Jersey 10","Arial Narrow",Arial,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}
export const ease = x => x * x * (3 - 2 * x);
/* Codo o rodilla y punta de un miembro que va de from hacia to: los dos tramos no cambian de largo. bend: hacia dónde dobla y cuánto se ve */
export function reach(from, to, [l1, l2], bend) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    far = Math.hypot(dx, dy) || 1,
    d = Math.min(l1 + l2 - 0.4, far),
    along = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    out = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend,
    [ux, uy] = [dx / far, dy / far];
  return [
    [from[0] + ux * along - uy * out, from[1] + uy * along + ux * out],
    [from[0] + ux * d, from[1] + uy * d],
  ];
}
