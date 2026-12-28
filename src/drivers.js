import { INK, at, ease, fill, inside, label, limb, line, mix, oval, reach } from './pen.js';

/* Los pilotos: cuatro maniquíes de pruebas de choque. Miden 215 de alto, con el origen entre los pies */
const SKIN = '#e2b673',
  SEAM = '#a0733a',
  YELLOW = '#ffd21f';
export const METAL = '#a7adb8',
  RUBBER = '#34313c';
export const LOOKS = [
  { suit: '#e3262e', trim: '#fff', w: 1, head: 1, jaw: 10.5, smile: true, extra: crack }, // Topetazo, el tuyo: el más golpeado
  { suit: '#2462d8', trim: '#bfe6ff', w: 0.86, head: 0.95, jaw: 8.5, smile: true, slim: true }, // Pluma, la más ligera
  { suit: '#ffc917', trim: INK, w: 1.14, head: 1.05, jaw: 12.5, smile: true }, // Muelles, el más ancho
  { suit: '#8a35b8', trim: '#ffb84a', w: 1.02, head: 1, jaw: 10.5, smile: false, extra: tape }, // Remiendos, siempre serio
];
export function crack(g) {
  line(g, 'M4,-20 L6,-14 L3,-11 L6,-7', INK, 1.3);
  at(g, { x: -8, y: -11.5, turn: -0.35 }, () => fill(g, 'M-5,-1.8 L5,-1.8 L5,1.8 L-5,1.8 Z', '#f7e3cf', 1.4));
}
function tape(g, skull) {
  inside(g, skull, () => at(g, { turn: -0.42 }, () => fill(g, 'M-26,-14 L26,-14 L26,-9 L-26,-9 Z', '#c3c7d0', 1.6)));
  line(g, skull, INK, 1.7);
}
/* Diana de medición: cuartos amarillos y negros */
export function target(g, x, y, r) {
  oval(g, [x, y, r], YELLOW, 2);
  g.fillStyle = INK;
  for (const a of [0, Math.PI]) {
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, r, a, a + Math.PI / 2);
    g.fill();
  }
}
function joint(g, spot, r) {
  const [x, y] = spot;
  oval(g, [x, y, r], METAL, 2.6);
  oval(g, [x, y, r * 0.36], RUBBER);
}
/* Mano abierta, puño o pulgar arriba */
const FINGERS = [
  [-0.36, 15],
  [-0.12, 18],
  [0.12, 17.5],
  [0.36, 14.5],
];
function openHand(g) {
  const finger = ([a, l]) => `M${a * 11},-5 L${a * 11 + Math.sin(a) * l},${-6 - Math.cos(a) * l}`,
    all = FINGERS.map(finger).join(' ');
  line(g, all + ' M-5,-1 L-12,-8', INK, 6.4);
  fill(g, 'M-6,2 C-7,-4 -6,-9 -4,-10 L4,-10 C6,-9 7,-4 5,2 Z', SKIN, 3);
  line(g, all + ' M-4,-1 L-12,-8', SKIN, 3.8);
}
function fist(g, thumb) {
  if (thumb) line(g, 'M-3,-9 L-3.5,-19', INK, 7.6);
  fill(g, 'M-6,2 C-8,-3 -8,-10 -5,-12 L5,-12 C8,-10 8,-3 5,2 Z', SKIN, 3);
  line(g, 'M-2.6,-11.5 L-2.6,-6 M.8,-11.5 L.8,-6 M4,-11 L4,-6', SEAM, 1.2);
  if (thumb) line(g, 'M-3,-8 L-3.4,-18', SKIN, 4.8);
  else line(g, 'M-6,-4 C-3,-2.5 0,-3 2,-4.5', INK, 1.6);
}
const HANDS = { open: openHand, fist: g => fist(g, false), thumb: g => fist(g, true) };
/* Brazo por hombro, codo y muñeca. holds: lo que lleva en la mano */
export function arm(g, look, [shoulder, elbow, wrist], { hand = 'fist', flip = 1, holds = null } = {}) {
  const r = Math.sqrt(look.w),
    turn = Math.atan2(wrist[0] - elbow[0], elbow[1] - wrist[1]),
    cuff = mix(elbow, wrist, 0.86),
    [cx, cy] = [Math.cos(turn) * 10, Math.sin(turn) * 10];
  limb(
    g,
    [
      [...elbow, 5 * r],
      [...mix(elbow, wrist, 0.35), 5.6 * r],
      [...mix(elbow, wrist, 0.9), 4.6 * r],
    ],
    look.suit,
    () => line(g, `M${cuff[0] - cx},${cuff[1] - cy} L${cuff[0] + cx},${cuff[1] + cy}`, look.trim, 6),
  );
  limb(
    g,
    [
      [...shoulder, 8.6 * r],
      [...mix(shoulder, elbow, 0.5), 7 * r],
      [...elbow, 5.4 * r],
    ],
    look.suit,
  );
  joint(g, elbow, 5.6 * r);
  target(g, shoulder[0], shoulder[1] + 1, 4.4 * r);
  if (holds) holds(wrist[0] + Math.sin(turn) * 6, wrist[1] - Math.cos(turn) * 6);
  at(g, { x: wrist[0], y: wrist[1], turn, scale: 0.92, flip }, () => HANDS[hand](g));
}
function shoe(g) {
  fill(g, 'M-6,-7 L6,-7 L7,0 C13,1 16,4 16,9 L-7,9 Z', '#2f2b38', 3.2);
  fill(g, 'M-7.5,8 L17,8 L17,12 L-7.5,12 Z', '#fff', 2.6);
  line(g, 'M-1,-2 L5,-3 M1,1.5 L8,.5', '#fff', 1.6);
}
/* Pierna de la cadera al tobillo. bend: hacia dónde dobla la rodilla; flip: hacia dónde mira el pie */
export function leg(g, { suit, trim, w }, [hip, ankle], { bend, flip, turn = 0 }) {
  const [knee] = reach(hip, ankle, [47, 45], bend),
    [x, y] = ankle;
  limb(
    g,
    [
      [...knee, 6.6 * w],
      [...mix(knee, ankle, 0.3), 7.4 * w],
      [x, y, 5.6 * w],
    ],
    suit,
    () => line(g, `M${x - 12},${y - 9} L${x + 12},${y - 9}`, trim, 4.5),
  );
  at(g, { x, y, turn, flip }, () => shoe(g));
  limb(
    g,
    [
      [...hip, 12.3 * w],
      [...mix(hip, knee, 0.5), 10.4 * w],
      [...knee, 7.4 * w],
    ],
    suit,
  );
  joint(g, knee, 6.4 * w);
}
function torso(g, look, number) {
  const { w, suit, trim, slim } = look,
    a = 26 * w,
    b = (slim ? 14.5 : 18) * w,
    c = 20 * w + 1,
    chest = slim ? -155 : -148;
  fill(
    g,
    `M${4 - a},-171 C-12,-176 12,-176 ${a - 4},-171 C${a + 3},-160 ${a - 3},-148 ${b + 2},-126 C${b + 1},-116 ${c},-110 ${c},-100
     C10,-94 -10,-94 ${-c},-100 C${-c},-110 ${-b - 1},-116 ${-b - 2},-126 C${3 - a},-148 ${-a - 3},-160 ${4 - a},-171 Z`,
    suit,
    3.6,
  );
  for (const m of [-1, 1]) line(g, `M${m * (a - 7)},-170 C${m * (a - 6)},-150 ${m * (b - 3)},-135 ${m * (b - 4)},-122`, trim, 3.4);
  fill(g, `M${-b - 1.5},-121 L${b + 1.5},-121 L${b + 3},-113 L${-b - 3},-113 Z`, RUBBER, 2.6);
  fill(g, 'M-5,-122.5 L5,-122.5 L5,-111.5 L-5,-111.5 Z', METAL, 2);
  if (slim) line(g, 'M-12,-147 C-9,-142 -3,-142 0,-146 C3,-142 9,-142 12,-147', '#153f95', 1.8);
  oval(g, [0, chest, 8], '#fff', 2.4);
  label(g, String(number), [0, chest + 4.4, 12]);
  fill(g, 'M-10,-174 C-6,-166 6,-166 10,-174 L13,-171 C7,-160 -7,-160 -13,-171 Z', trim, 2.4);
}
/* Cuello de anillos, hacia arriba desde el origen */
export function neck(g) {
  for (let i = 0; i < 4; i++) {
    const y = -i * 3.7;
    fill(g, `M-7,${y - 1.9} L7,${y - 1.9} L7,${y + 1.3} L-7,${y + 1.3} Z`, i % 2 ? METAL : RUBBER, 1.8);
  }
}
/* Cabeza sin cara: orejas, contorno, junta de la frente y tornillos. Devuelve el contorno */
export function skull(g, jaw) {
  for (const m of [-1, 1]) fill(g, `M${m * 15},-3 C${m * 20},-6 ${m * 19.5},5 ${m * 14.5},6 Z`, SKIN, 2.6);
  const shape = new Path2D(
    `M0,-22 C11,-22 16.5,-14 16,-3 C15.7,5 14.5,9 ${jaw + 1.5},14 C${jaw - 2},19 5,21 0,21
     C-5,21 ${2 - jaw},19 ${-jaw - 1.5},14 C-14.5,9 -15.7,5 -16,-3 C-16.5,-14 -11,-22 0,-22 Z`,
  );
  fill(g, shape, SKIN, 3.4);
  line(g, 'M-15.4,-9.5 C-7,-13.5 7,-13.5 15.4,-9.5', SEAM, 1.4);
  for (const m of [-1, 1]) oval(g, [m * 11.5, -14.2, 1.3], METAL, 1);
  return shape;
}
export const nose = g => line(g, 'M-.6,-2 C-1,2 -3,5 -2.2,6.2 C-1.2,7.2 1.4,7.2 2.6,6.2', SEAM, 1.7);
/* Ceja: una curva por tres alturas (dentro, centro y fuera), a cada lado */
export function brows(g, [inner, mid, outer], width) {
  for (const m of [-1, 1]) line(g, `M${m * 3},${inner} Q${m * 7},${mid} ${m * 10.8},${outer}`, SEAM, width);
}
function eyes(g, slim, shut) {
  for (const x of [-6.6, 6.6]) {
    if (shut) {
      line(g, `M${x - 3.2},-1.2 C${x - 1.5},-4 ${x + 1.5},-4 ${x + 3.2},-1.2`, INK, 2);
      continue;
    }
    oval(g, [x, -2, 2.5, 2.9], INK);
    oval(g, [x + 0.9, -3, 0.8, 0.9], '#fff');
    line(g, `M${x - 3.5},-3.6 C${x - 1.6},-6 ${x + 1.6},-6 ${x + 3.5},-3.6`, INK, slim ? 2.2 : 1.4);
  }
}
function face(g, { slim, smile }, shut) {
  eyes(g, slim, shut);
  brows(g, smile ? [-8.2, -10.6, -7.4] : [-6.6, -7.8, -9], slim ? 1.7 : 2.6);
  nose(g);
  if (!smile) {
    line(g, 'M-5.6,12.6 C-2,14.4 3,14.2 6.2,11.4');
    return;
  }
  fill(g, 'M-6.6,10 C-3,11 3,11 6.6,10 C5.5,16.5 -5.5,16.5 -6.6,10 Z', '#fff', 1.8);
  line(g, 'M-8,9.2 L-6.4,10.2 M8,9.2 L6.4,10.2', INK, 1.5);
}
function head(g, look, turn, shut) {
  at(g, { y: -184, turn, scale: 1.12 * look.head }, () => {
    g.translate(0, -17);
    const shape = skull(g, look.jaw);
    face(g, look, shut);
    look.extra?.(g, shape);
    for (const x of [-12.6, 12.6]) target(g, x, 6.6, 3);
  });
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
/* Ángulos de hombro y antebrazo (0: hacia arriba) y manos, según el puesto. front: los brazos van por delante del cuerpo */
const POSES = [
  (t, { down, fly }) => ({
    right: [0.95 + down * 0.02 - fly * 0.2, 0.12 + Math.sin(t * 14.5) * 0.05],
    left: [0.95 + down * 0.03 - fly * 0.3, 0.05 + down * 0.02],
    hand: 'fist',
  }),
  (t, { down, fly }) => ({
    right: [1.05 - fly * 0.25, 0.1 + Math.sin(t * 9.67) * 0.28],
    left: [1.1 + down * 0.03 - fly * 0.3, 0.15],
    hand: 'open',
  }),
  t => ({ right: [2.5, 0.42 + Math.sin(t * 4.83) * 0.05], left: [2.45, -2], hand: 'thumb', front: true }),
];
function frontArm(g, look, side, { angles, hand, holds }) {
  const go = (from, a, l) => [from[0] + side * Math.sin(a) * l, from[1] - Math.cos(a) * l],
    shoulder = [side * 24 * look.w, -164],
    elbow = go(shoulder, angles[0], 31);
  arm(g, look, [shoulder, elbow, go(elbow, angles[1], 27)], { hand, flip: side, holds });
}
function bottle(g, x, y, t) {
  at(g, { x, y, turn: 0.42 + Math.sin(t * 13) * 0.1, scale: 0.72 }, () => {
    fill(g, 'M-9,12 L-9,-16 C-9,-26 -4,-28 -4,-38 L-4,-48 L4,-48 L4,-38 C4,-28 9,-26 9,-16 L9,12 Z', '#1f7a45', 4);
    fill(g, 'M-9,-8 L9,-8 L9,5 L-9,5 Z', '#fff6d8', 2.6);
    fill(g, 'M-4.6,-48 L4.6,-48 L4.6,-34 L-4.6,-34 Z', '#ffc917', 2.6);
  });
}
/* Sombra, que encoge al subir, y polvo de la caída */
function feetMarks(g, { up, land }) {
  const half = 36 - up * 0.35,
    k = land / 0.7;
  g.fillStyle = '#1f162655';
  g.fillRect(-half, 2, half * 2, 4.5);
  if (land < 0 || k >= 1) return;
  for (const m of [-1, 1])
    for (let i = 0; i < 2; i++) oval(g, [m * (36 + i * 8 + k * 16), -2 - i * 3 - k * 6, (4.5 - i) * (1 - k)], '#fff', 1.6);
}
/* Un piloto celebrando su puesto (0, 1 o 2), con las suelas en el origen */
export function celebrate(g, who, place, t) {
  const look = LOOKS[who],
    j = jump(place, t),
    pose = POSES[place](t, j),
    arms = () => {
      frontArm(g, look, -1, { angles: pose.left, hand: 'fist', holds: null });
      frontArm(g, look, 1, { angles: pose.right, hand: pose.hand, holds: place ? null : (x, y) => bottle(g, x, y, t) });
    };
  feetMarks(g, j);
  at(g, { y: j.down - j.up }, () => {
    if (!pose.front) arms();
    for (const m of [-1, 1]) {
      const ankle = [m * (13 * look.w + j.fly * 3), -12.5 - j.down - j.fly * 15];
      leg(g, look, [[m * 9.5 * look.w, -103], ankle], { bend: -0.62 * m, flip: m, turn: m * j.fly * 0.35 });
    }
    torso(g, look, who + 1);
    at(g, { y: -170 }, () => neck(g));
    head(g, look, Math.sin((t * 2 * Math.PI) / BEAT + place) * 0.05, look.smile && j.fly > 0.45);
    if (pose.front) arms();
  });
}
