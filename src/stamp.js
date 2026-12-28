import { STAMP_HIT, rng } from './config.js';
import { METAL } from './drivers.js';
import { FONT, at, fill, label, line } from './pen.js';

/* El sello gigante de la derrota: cae, golpea, tiembla todo y deja la marca */
const RED = '#b01020',
  W = 640,
  H = 200,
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
/* La marca se pinta una vez y se guarda */
function mark() {
  if (ink) return ink;
  ink = document.createElement('canvas');
  ink.width = W;
  ink.height = H;
  const c = ink.getContext('2d');
  c.strokeStyle = c.fillStyle = RED;
  c.lineJoin = 'round';
  c.lineWidth = 15;
  c.strokeRect(8, 8, W - 16, H - 16);
  c.lineWidth = 5;
  c.strokeRect(26, 26, W - 52, H - 52);
  c.font = `900 142px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(W / 2, H / 2 + 8);
  c.scale((W - 92) / c.measureText(WORD).width, 1.08);
  c.fillText(WORD, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0);
  wear(c, W, H);
  return ink;
}
function tool(g) {
  const x = W / 2 + 14,
    y = H / 2;
  fill(
    g,
    `M-46,${-y - 60} C-40,${-y - 150} -84,${-y - 170} -84,${-y - 226} C-84,${-y - 290} 84,${-y - 290} 84,${-y - 226} C84,${-y - 170} 40,${-y - 150} 46,${-y - 60} Z`,
    '#8a4b2a',
    9,
  );
  fill(g, `M-150,${-y - 66} L150,${-y - 66} L176,${-y - 8} L-176,${-y - 8} Z`, METAL, 9);
  fill(g, `M${-x},${-y - 14} L${x},${-y - 14} L${x},${y - 22} L${-x},${y - 22} Z`, '#a55a33', 9);
  fill(g, `M${-x},${y - 26} L${x},${y - 26} L${x},${y + 14} L${-x},${y + 14} Z`, RED, 9);
  fill(g, 'M-190,-66 L190,-66 L190,44 L-190,44 Z', '#fff6d8', 7);
  label(g, WORD, [0, 16, 74]);
}
function rays(g, k) {
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9,
      dot = r => `${Math.cos(a) * (370 + r)},${Math.sin(a) * (160 + r)}`;
    line(g, `M${dot(k * 40)} L${dot(15 + k * 110)}`, '#fff', 9 * (1 - k) + 1);
  }
}
const FALL = 0.4,
  STAY = 0.32,
  RISE = 0.5;
/* Dónde está el sello: y, altura sobre la marca; press, cuánto se aplasta; seen, si se ve */
export function stampAt(t) {
  const s = t - STAMP_HIT;
  if (s < 0) return { seen: s > -FALL, y: -900 * (1 - Math.max(0, 1 + s / FALL) ** 2.6), press: 0 };
  const up = Math.max(0, (s - STAY) / RISE);
  return { seen: up < 1, y: -980 * up * up, press: s < 0.3 ? Math.cos(s * 16) * (1 - s / 0.3) : 0 };
}
/* Temblor del golpe: cuánto se mueve toda la escena */
export function shake(t) {
  const s = t - STAMP_HIT,
    k = s > 0 && s < 0.4 ? (1 - s / 0.4) * 16 : 0;
  return { x: Math.sin(s * 70) * k * 0.6, y: Math.cos(s * 58) * k };
}
export function drawStamp(g, { x, y, turn }, t) {
  const s = t - STAMP_HIT,
    tick = stampAt(t);
  at(g, { x, y, turn }, () => {
    if (s >= 0) g.drawImage(mark(), -W / 2, -H / 2);
    if (s >= 0 && s < 0.35) rays(g, s / 0.35);
    if (!tick.seen) return;
    g.translate(0, tick.y);
    g.scale(1 + tick.press * 0.05, 1 - tick.press * 0.07);
    tool(g);
  });
}
