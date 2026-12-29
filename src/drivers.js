import { COLORS } from './config.js';
import { CREAM, INK, SHADOW, SHINE, STEEL, at, bar, checks, cube, ease, label, reach, rect } from './pen.js';
import { blob } from './scenery.js';

/* Los pilotos: cuatro maniquíes de pruebas de choque, con las piezas de los coches. Miden 215 de alto, con el origen entre los pies */
const SKIN = '#e2b673',
  YELLOW = '#ffd21f',
  TAPE = '#c9ced9';
export const TEARS = '#5cc4ff';
/* Oro, plata y cobre, cada uno con su sombra */
export const PRIZES = [
  ['#ffc917', '#c98a06'],
  ['#c9d0dc', '#7f8899'],
  ['#cd7a42', '#86461d'],
];
/* shade: el color del mono en lo que queda detrás; w: lo anchos que son */
export const LOOKS = [
  { suit: COLORS[0], shade: '#a8141f', w: 1, mark: crack }, // Topetazo, el más golpeado
  { suit: COLORS[1], shade: '#17459f', w: 0.86 }, // Pluma, la más ligera
  { suit: COLORS[2], shade: '#cf9a08', w: 1.16 }, // Muelles, el más ancho
  { suit: COLORS[3], shade: '#5f2184', w: 1.02, mark: tape, serious: true }, // Remiendos
];
function crack(g) {
  bar(g, [[6, -21], [10, -14]], 2.2, INK); // prettier-ignore
  bar(g, [[10, -15], [5, -9]], 2.2, INK); // prettier-ignore
}
function tape(g) {
  at(g, { y: -14, turn: -0.14 }, () => rect(g, [-19, -3, 38, 6], TAPE));
}
/* Marca de las pruebas: cuatro cuartos amarillos y negros */
function target(g, x, y, r) {
  rect(g, [x - r, y - r, 2 * r, 2 * r], YELLOW, r * 0.45);
  rect(g, [x, y - r, r, r], INK);
  rect(g, [x - r, y, r, r], INK);
}
function smile(g, serious) {
  rect(g, [-9, 9, 18, serious ? 3 : 7], INK, 2);
  if (!serious) rect(g, [-7, 9, 14, 3], '#fff', 1);
}
/* mood: 'awake', 'shut' (de alegría) o un dibujo propio, como el llanto */
export function face(g, look, mood) {
  const { mark, serious = false } = look;
  rect(g, [-23, -8, 46, 12], INK, 3);
  rect(g, [-19, -21, 38, 42], SKIN, 10);
  rect(g, [-14, -17, 5, 22], '#ffffff66', 2.5);
  for (const x of [-20, 20]) target(g, x, 3, 5);
  mark?.(g);
  if (typeof mood === 'function') {
    mood();
    return;
  }
  const [y, tall] = mood === 'shut' ? [-4, 3] : [-7, 10];
  for (const x of [-8, 8]) rect(g, [x - 3, y, 6, tall], INK, 2);
  smile(g, serious);
}
/* Brazo por hombro, codo y mano */
export function arm(g, color, joints) {
  const [shoulder, elbow, hand] = joints;
  bar(g, [shoulder, elbow], 15, color);
  bar(g, [elbow, hand], 13, color);
  cube(g, elbow, 14, INK);
  cube(g, hand, 17, SKIN);
}
/* Pierna de la cadera al tobillo. bend: hacia dónde dobla la rodilla; toe: hacia dónde asoma la bota */
export function leg(g, color, [hip, ankle], { bend, toe, wide = 1 }) {
  const [knee] = reach(hip, ankle, [46, 45], bend),
    x = ankle[0] - 11 + toe;
  bar(g, [hip, knee], 20 * wide, color);
  bar(g, [knee, ankle], 17 * wide, color);
  rect(g, [knee[0] - 9, knee[1] - 6, 18, 12], INK, 3);
  rect(g, [x, ankle[1] - 5, 22, 13], INK, 4);
  rect(g, [x, ankle[1] + 5, 22, 5], CREAM, 2);
}
function torso(g, { suit, w }) {
  rect(g, [-6, -180, 12, 14], INK, 2);
  for (const m of [-1, 1]) rect(g, [m * 27 * w - 7, -168, 14, 22], INK, 4);
  rect(g, [-24 * w, -170, 48 * w, 58], suit, 8);
  rect(g, [-20 * w, -164, 5, 34], SHINE, 2.5);
  checks(g, [-6, -168], [2, 6], [6, 8]);
  rect(g, [-21 * w, -118, 42 * w, 24], suit, 5);
  rect(g, [-22 * w, -121, 44 * w, 9], INK, 2);
  rect(g, [-6, -122, 12, 11], STEEL, 2);
}

/* El salto de cada puesto: se agacha, se impulsa, vuela en parábola y amortigua la caída. El tercero solo flexiona las rodillas.
   up: altura; down: cuánto baja la cadera con los pies quietos; fly: encogido en el aire; land: segundos de polvo, o -1 */
const BEAT = 1.3,
  CROUCH = 0.34,
  JUMPS = [
    { high: 42, air: 0.4, shift: 0 },
    { high: 26, air: 0.32, shift: 0.5 },
    { high: 0, air: 0, shift: 0.2 },
  ];
export function jump(place, t) {
  const { high, air, shift } = JUMPS[place],
    p = (((t / BEAT + shift) % 1) + 1) % 1,
    ground = { up: 0, down: 0, fly: 0, land: -1 };
  if (!high) return { ...ground, down: 2.5 + 2.5 * Math.cos(p * 2 * Math.PI) };
  if (p < CROUCH) {
    const k = p / CROUCH;
    return { ...ground, down: 15 * (k < 0.7 ? ease(k / 0.7) : 1 - ease((k - 0.7) / 0.3)) };
  }
  if (p < CROUCH + air) {
    const k = (p - CROUCH) / air;
    return { ...ground, up: 4 * high * k * (1 - k), fly: Math.sin(Math.PI * k) };
  }
  const k = (p - CROUCH - air) / (1 - CROUCH - air);
  return { ...ground, down: 14 * Math.sin(Math.PI * Math.min(1, k * 1.2)), land: k };
}
/* Ángulos de hombro y antebrazo (0: hacia arriba) y cuánto se estira el brazo, según el puesto */
const POSES = [
  (t, { down }) => {
    const lift = [0.3 + down * 0.02, -0.34 - down * 0.02, 1.24]; // estirados del todo
    return { right: lift, left: lift };
  },
  (t, { down, fly }) => ({
    right: [1.6 - fly * 0.25, 0.28 + Math.sin(t * 9.67) * 0.28],
    left: [1.65 + down * 0.02 - fly * 0.25, 0.2],
  }),
  t => ({ right: [2.28, 0.17 + Math.sin(t * 4.83) * 0.06], left: [2.23, -2.28], thumb: true }),
];
/* Devuelve la mano, para lo que lleve en ella */
function frontArm(g, look, side, angles) {
  const [upper, fore, long = 1] = angles,
    go = (from, a, l) => [from[0] + side * Math.sin(a) * l, from[1] - Math.cos(a) * l],
    shoulder = [side * 27 * look.w, -156],
    elbow = go(shoulder, upper, 26 * look.w * long),
    hand = go(elbow, fore, 34 * long);
  arm(g, look.suit, [shoulder, elbow, hand]);
  return hand;
}
/* La copa del ganador, por encima de la cabeza y entre las dos manos */
function cup(g, [left, right], t) {
  const [gold, shade] = PRIZES[0],
    spot = { x: (left[0] + right[0]) / 2, y: (left[1] + right[1]) / 2 + 5, turn: Math.sin(t * 9) * 0.05 };
  at(g, spot, () => {
    for (const m of [-1, 1]) {
      bar(g, [[m * 20, -54], [m * 36, -54]], 7, shade); // prettier-ignore
      bar(g, [[m * 34, -56], [m * 32, -36]], 7, shade); // prettier-ignore
      bar(g, [[m * 34, -36], [m * 14, -28]], 7, shade); // prettier-ignore
    }
    rect(g, [-5, -28, 10, 20], shade, 2);
    rect(g, [-18, -11, 36, 12], INK, 3);
    rect(g, [-25, -66, 50, 44], gold, [4, 4, 22, 22]);
    rect(g, [-28, -69, 56, 9], gold, 4);
    rect(g, [-18, -57, 7, 22], '#ffffffaa', 3);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.5,
        size = Math.max(0, Math.sin(t * 6 + i * 2.1)) * 9;
      at(g, { x: Math.cos(a) * 52, y: -44 + Math.sin(a) * 40, turn: Math.PI / 4 }, () => cube(g, [0, 0], size, '#fff3b0'));
    }
  });
}
/* Medalla de plata o de cobre, colgada del cuello */
function medal(g, place) {
  const [metal, shade] = PRIZES[place];
  for (const m of [-1, 1]) bar(g, [[m * 13, -169], [m * 2, -143]], 7, '#35c5f0'); // prettier-ignore
  blob(g, 0, -134, 15, shade);
  blob(g, 0, -134, 12, metal);
  label(g, String(place + 1), [0, -133, 19]);
}
/* Sombra, que encoge al subir, y polvo de la caída */
function feetMarks(g, { up, land }) {
  const half = 36 - up * 0.35,
    k = land / 0.7;
  rect(g, [-half, 1, half * 2, 5], SHADOW, 2.5);
  if (land < 0 || k >= 1) return;
  for (const m of [-1, 1])
    for (let i = 0; i < 2; i++) cube(g, [m * (38 + i * 9 + k * 16), -3 - i * 4 - k * 6], (10 - i * 3) * (1 - k), '#fff');
}
/* Un piloto celebrando su puesto (0, 1 o 2), con las suelas en el origen. prize: con su copa o su medalla */
export function celebrate(g, who, { place, prize }, t) {
  const look = LOOKS[who],
    j = jump(place, t),
    pose = POSES[place](t, j);
  feetMarks(g, j);
  at(g, { y: j.down - j.up }, () => {
    for (const m of [-1, 1]) {
      const ankle = [m * (14 * look.w + j.fly * 3), -10 - j.down - j.fly * 14];
      leg(g, look.suit, [[m * 11 * look.w, -100], ankle], { bend: -0.62 * m, toe: m * 3, wide: look.w });
    }
    const left = frontArm(g, look, -1, pose.left),
      hand = frontArm(g, look, 1, pose.right);
    if (pose.thumb) rect(g, [hand[0] - 7, hand[1] - 17, 7, 14], SKIN, 3);
    if (prize && place === 0) cup(g, [left, hand], t);
    torso(g, look);
    if (prize && place > 0) medal(g, place);
    at(g, { y: -198, turn: Math.sin((t * 2 * Math.PI) / BEAT + place) * 0.05 }, () =>
      face(g, look, place < 2 && j.fly > 0.45 ? 'shut' : 'awake'),
    );
  });
}
