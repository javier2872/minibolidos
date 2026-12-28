import { LOOKS, METAL, RUBBER, arm, brows, crack, leg, neck, nose, skull, target } from './drivers.js';
import { INK, at, ease, fill, inside, label, line, oval, reach } from './pen.js';

/* La derrota: tu piloto, de bruces en el capó, llora y lo aporrea. Misma medida que los pilotos: el coche va a escala */
const WATER = '#6fd0ff',
  GLASS = '#a9dcf2',
  LOOP = 3.9,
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
function wheel(g, x) {
  oval(g, [x, -27, 27], '#2a2733', 4);
  oval(g, [x, -27, 16.2], '#d9dce4', 3);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 - 0.3;
    line(g, `M${x},-27 L${x + Math.cos(a) * 13.5},${-27 + Math.sin(a) * 13.5}`, INK, 3.4);
  }
  oval(g, [x, -27, 4.4], '#ffd21f', 2);
}
const SHELL = `M-14,-30 C-6,-34 -5,-62 -12,-76 C-18,-85 -40,-89 -70,-91 L-152,-97 L-202,-143 C-210,-149 -290,-150 -304,-145
  C-326,-136 -346,-112 -366,-104 L-420,-101 C-430,-98 -431,-60 -425,-34 Z`;
function paintwork(g) {
  g.fillStyle = '#fff';
  g.fillRect(-440, -66, 440, 9);
  g.fillStyle = RUBBER;
  g.fillRect(-440, -36, 440, 14);
  g.fillStyle = '#fff';
  g.fill(new Path2D('M-153,-110 L0,-110 L0,-72 C-20,-80 -40,-82 -70,-84 L-155,-89 Z'));
  line(g, 'M-8,-74 C-22,-80 -40,-82 -70,-84 L-155,-89', INK, 2.4);
}
/* De perfil, con el morro en el origen. sink: cuánto se hunde con el golpe */
function car(g, color, sink) {
  g.fillStyle = '#1f162655';
  g.fillRect(-424, -3, 410, 9);
  at(g, { y: sink }, () => {
    fill(g, 'M-404,-104 L-398,-128 L-384,-128 L-378,-102 Z', RUBBER, 3.4);
    fill(g, 'M-436,-136 L-372,-136 L-372,-127 L-436,-127 Z', color, 3.6);
    fill(g, SHELL, color);
    inside(g, SHELL, () => paintwork(g));
    fill(g, 'M-164,-98 L-206,-136 C-212,-139 -240,-140 -248,-140 L-248,-98 Z', GLASS, 3.4);
    fill(g, 'M-256,-98 L-256,-140 C-280,-140 -292,-139 -299,-135 C-312,-128 -326,-112 -334,-100 Z', GLASS, 3.4);
    line(g, 'M-252,-98 L-252,-40 M-160,-96 C-154,-80 -154,-60 -150,-40', INK, 2.4);
    line(g, 'M-244,-84 L-232,-84', INK, 3.6);
    oval(g, [-204, -64, 21], '#fff', 3.4);
    label(g, '1', [-204, -53, 30]);
    oval(g, [-15, -70, 5, 8], '#fff3b0', 3);
    fill(g, 'M-430,-90 L-422,-90 L-422,-74 L-430,-74 Z', '#ff8a5c', 2.6);
    for (const x of [-84, -346]) fill(g, `M${x - 32},-22 A32,32 0 0 1 ${x + 32},-22 Z`, '#1c1824', 0);
  });
  for (const x of [-84, -346]) wheel(g, x);
}
/* Charco en el capó y goterón por el costado */
function puddle(g, t) {
  const k = ((t / 1.3) % 1) ** 2;
  oval(g, [-92, -92.5, 21, 2.6], WATER, 2.2);
  line(g, 'M-104,-91 L-104,-72', INK, 5.4);
  line(g, 'M-104,-91 L-104,-72', WATER, 3.2);
  oval(g, [-104, -72 + k * 66, 2.4 - k, 3.4 - k], WATER, 1.8);
}
function cryingFace(g, { hit, sob }, t) {
  const k = (t * 1.6) % 1,
    open = 3.2 + sob * 2.2 + hit * 2.5;
  inside(g, 'M-16,-5 L16,-5 L16,9 L-16,9 Z', () => {
    line(g, 'M7,-1 C3,1 -3,1.5 -8,3 C-12,4 -15,4 -18,4', '#4fbcf7', 4);
    line(g, 'M-7,-1 C-11,-2 -14,-2 -18,-2', '#4fbcf7', 3.6);
    line(g, `M${5 - k * 18},${0.5 + k * 3} L${2 - k * 18},${1 + k * 3}`, '#fff', 1.8);
  });
  for (const m of [-1, 1]) line(g, `M${m * 3},-1 C${m * 5.5},-3.6 ${m * 8.5},-3.4 ${m * 11},-.6`, INK, 2.4);
  brows(g, [-8, -7, -5], 2.6);
  nose(g);
  fill(g, `M-6,15 C-6,${11.5 - open * 0.3} 6,${11.5 - open * 0.3} 6,15 C5,${15 + open * 0.6} -5,${15 + open * 0.6} -6,15 Z`, '#7a1f28', 2);
}
/* La mejilla en el capó: la cabeza va tumbada, mirando a quien juega */
function cryingHead(g, look, [x, y], mood, t) {
  at(g, { x, y, turn: -1.6 + mood.up * 0.07 + mood.sob * 0.05, scale: 1.12 }, () => {
    at(g, { y: 3 }, () => neck(g));
    g.translate(0, -23);
    skull(g, look.jaw);
    cryingFace(g, mood, t);
    at(g, { y: -4 }, () => crack(g));
    target(g, 12.6, 6.6, 3);
  });
  fill(
    g,
    `M${x + 5},${y - 11} C${x - 3},${y - 8} ${x - 3},${y + 8} ${x + 5},${y + 11} L${x + 10},${y + 10} C${x + 4},${y + 4} ${x + 4},${y - 4} ${x + 10},${y - 10} Z`,
    look.trim,
    2.4,
  );
}
function back(g, look, y, sob) {
  const shape = `M20,-108 C18,-119 4,-122 -10,${-121 - sob * 1.5} C-28,${-125 - sob * 3} -46,${-124 - sob * 3.4} -58,${y - 10}
    C-66,${y - 4} -65,${y + 8} -56,${y + 13} C-40,-90 -20,-91 -4,-89 C8,-86 20,-92 20,-108 Z`;
  fill(g, shape, look.suit, 3.6);
  inside(g, shape, () => {
    line(g, `M-62,${y + 4} C-40,-103 -20,-103 -8,-104`, look.trim, 3.6);
    line(g, 'M-1,-126 L-3,-82', INK, 14);
    line(g, 'M-1,-126 L-3,-82', RUBBER, 10);
  });
}
/* Rayitas del golpe y lágrimas que saltan */
function impact(g, hit) {
  if (!hit) return;
  const k = 1 - hit;
  for (const a of [-2.75, -2.2, -1.57, -0.95]) {
    const dot = r => `${-141 + Math.cos(a) * r},${-97 + Math.sin(a) * r}`;
    line(g, `M${dot(15 + k * 8)} L${dot(19 + k * 20)}`, '#fff', 3.4 * hit + 0.6);
  }
  for (const [vx, vy] of [
    [-26, -52],
    [-12, -66],
    [8, -60],
    [-38, -38],
  ])
    oval(g, [-94 + vx * k, -112 + vy * k + 70 * k * k, 2.4, 3.2], WATER, 1.8);
}
function helmet(g, color) {
  const shape = 'M-16,10 C-20,-10 -8,-18 3,-17 C15,-16 19,-6 17,6 L13,12 C4,15 -8,15 -16,10 Z';
  fill(g, shape, color, 3.4);
  inside(g, shape, () => line(g, 'M-2,-20 L-6,18', '#fff', 5));
  fill(g, 'M3,-7 C10,-9 16,-6 18,-2 L17,5 C10,7 5,6 2,3 C0,0 1,-5 3,-7 Z', GLASS, 2.8);
  oval(g, [-9, 4, 1.6], METAL, 1);
}
/* El origen, en el suelo bajo el morro. El brazo que golpea va por detrás de la cabeza, para no tapar la cara */
export function drawBeaten(g, t) {
  const look = LOOKS[0],
    mood = punch(t),
    { up, hit, sob } = mood,
    sink = hit * 3.2,
    y = -109 - sob * 3.2 - up * 2.5 + sink * 0.5,
    sway = Math.sin((t * 2 * Math.PI) / 1.3) * 1.6 + hit * 3;
  car(g, look.suit, sink * Math.cos((1 - hit) * 9));
  leg(g, look, [[8, -101], [33, -12.5]], { bend: 1, flip: -1 }); // prettier-ignore
  const far = [-54, y - 3],
    [elbow, wrist] = reach(far, [-131 + up * 22, -103 - up * 58 + sink], [41, 38], 1);
  arm(g, look, [far, elbow, wrist], { flip: -1 });
  at(g, { y: sink }, () => puddle(g, t));
  back(g, look, y, sob);
  leg(g, look, [[7, -101], [17, -12.5]], { bend: 1, flip: -1 }); // prettier-ignore
  cryingHead(g, look, [-60, y + 2], mood, t);
  arm(g, look, [[-49, y + 3], [-44 + sway * 0.4, y + 33], [-49 + sway * 1.4, y + 59]]); // prettier-ignore
  impact(g, hit);
  at(g, { x: 61, y: -13, turn: 0.5, scale: 0.85 }, () => helmet(g, look.suit));
}
