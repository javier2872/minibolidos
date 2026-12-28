/* Dibujo plano con contorno, para las escenas del final. Todo recibe el lienzo (g) */
export const INK = '#1f1626';
export const FONT = 'Arial,"Helvetica Neue",Roboto,sans-serif';
const toPath = d => (d instanceof Path2D ? d : new Path2D(d));

/* Forma rellena con su contorno (0: sin él). d: un Path2D o su texto */
export function fill(g, d, color, outline = 4.4) {
  const p = toPath(d);
  g.lineJoin = g.lineCap = 'round';
  if (outline) {
    g.strokeStyle = INK;
    g.lineWidth = outline;
    g.stroke(p);
  }
  g.fillStyle = color;
  g.fill(p);
}
export function rect(g, [x, y, w, h], color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
export function line(g, d, color = INK, width = 2) {
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(toPath(d));
}
export function oval(g, [x, y, rx, ry = rx], color, outline = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, 7);
  fill(g, p, color, outline);
}
/* Dibuja algo movido, girado y a otra escala, sin tocar lo demás */
export function at(g, { x = 0, y = 0, turn = 0, scale = 1, flip = 1 }, draw) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(scale * flip, scale);
  draw();
  g.restore();
}
export function inside(g, d, draw) {
  g.save();
  g.clip(toPath(d));
  draw();
  g.restore();
}
export function label(g, text, [x, y, size]) {
  g.fillStyle = INK;
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText(text, x, y);
}
export const ease = x => x * x * (3 - 2 * x);
export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/* Punto k (0 a 1) de la curva suave que va de b a c */
const curve = ([a, b, c, d], k) =>
  [0, 1, 2].map(
    q =>
      0.5 *
      (2 * b[q] + (c[q] - a[q]) * k + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * k ** 2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * k ** 3),
  );
/* Trozo de brazo o pierna: una curva por puntos [x, y, radio], con puntas redondas. details: lo que va encima, sin salirse */
export function limb(g, pts, color, details) {
  const near = i => pts[Math.max(0, Math.min(pts.length - 1, i))],
    steps = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < 4; k++) steps.push(curve([near(i - 1), near(i), near(i + 1), near(i + 2)], k / 4));
  steps.push(near(pts.length - 1));
  const angles = steps.map((_, i) => {
      const a = steps[Math.max(0, i - 1)],
        b = steps[Math.min(steps.length - 1, i + 1)];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    }),
    last = steps.length - 1,
    path = new Path2D(),
    edge = (i, side) =>
      path.lineTo(steps[i][0] + side * Math.sin(angles[i]) * steps[i][2], steps[i][1] - side * Math.cos(angles[i]) * steps[i][2]);
  for (let i = 0; i <= last; i++) edge(i, 1);
  path.arc(steps[last][0], steps[last][1], steps[last][2], angles[last] - Math.PI / 2, angles[last] + Math.PI / 2);
  for (let i = last; i >= 0; i--) edge(i, -1);
  path.arc(steps[0][0], steps[0][1], steps[0][2], angles[0] + Math.PI / 2, angles[0] + Math.PI * 1.5);
  path.closePath();
  fill(g, path, color, 3.4);
  if (details) inside(g, path, details);
}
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
