import { COLORS, rng } from './config.js';
import { blob } from './scenery.js';

/* Los cuatro pilotos. Tú eres el 0 */
const LOOKS = [
  { skin: '#e8ae84', hair: '#4a2c20', style: 'short' },
  { skin: '#f6cda6', hair: '#e9b74a', style: 'tail' },
  { skin: '#8a5638', hair: '#1f1620', style: 'curly' },
  { skin: '#dba27a', hair: '#c4502a', style: 'spiky' },
];
const INK = '#1b1420';
/* joints: hombro, codo y mano (o cadera, rodilla y pie), seguidos: x, y, x, y, x, y */
function limb(g, joints, color, w = 13) {
  const [x1, y1, x2, y2, x3, y3] = joints;
  g.lineCap = g.lineJoin = 'round';
  for (const [c, k] of [
    [INK, w + 5],
    [color, w],
  ]) {
    g.strokeStyle = c;
    g.lineWidth = k;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineTo(x3, y3);
    g.stroke();
  }
}
function box(g, [x, y, w, h], r, color) {
  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, r + 2);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
const HAIR = {
  short(g) {
    g.beginPath();
    g.arc(0, -4, 25, Math.PI * 0.98, Math.PI * 2.02);
    g.quadraticCurveTo(12, -16, -2, -14);
    g.quadraticCurveTo(-16, -13, -25, -2);
    g.fill();
  },
  tail(g) {
    g.beginPath();
    g.ellipse(-27, 2, 8, 17, 0.4, 0, 7);
    g.fill();
    HAIR.short(g);
  },
  curly(g) {
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (1 + i / 7);
      g.beginPath();
      g.arc(Math.cos(a) * 20, -6 + Math.sin(a) * 18, 10, 0, 7);
      g.fill();
    }
  },
  spiky(g) {
    g.beginPath();
    g.moveTo(-25, -2);
    for (let i = 0; i <= 6; i++) {
      g.lineTo(-24 + i * 8, i % 2 ? -18 : -36);
    }
    g.lineTo(25, -2);
    g.quadraticCurveTo(0, -20, -25, -2);
    g.fill();
  },
};
function eyes(g, sad) {
  g.strokeStyle = INK;
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    if (sad) g.arc(9 * s, -1, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    else g.arc(9 * s, 3, 5, 1.12 * Math.PI, 1.88 * Math.PI);
    g.stroke();
    if (sad) {
      g.beginPath();
      g.moveTo(4 * s, -13);
      g.lineTo(14 * s, -8);
      g.stroke();
    }
  }
}
function mouth(g, sad, t) {
  g.fillStyle = '#7a1f28';
  g.beginPath();
  if (sad) g.ellipse(0, 15, 8, 5 + 2 * Math.sin(t * 9), 0, Math.PI, 0);
  else g.arc(0, 9, 9, 0, Math.PI);
  g.closePath();
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = INK;
  g.stroke();
  if (!sad) {
    g.fillStyle = '#ff8a8a';
    g.beginPath();
    g.arc(0, 16, 4, Math.PI, 0);
    g.fill();
  }
}
function drawHead(g, look, sad, t) {
  blob(g, 0, 0, 27, INK);
  blob(g, -24, 3, 6, look.skin);
  blob(g, 24, 3, 6, look.skin);
  blob(g, 0, 0, 24.5, look.skin);
  g.fillStyle = look.hair;
  HAIR[look.style](g);
  blob(g, -15, 9, 4, '#ff6a5a55');
  blob(g, 15, 9, 4, '#ff6a5a55');
  eyes(g, sad);
  mouth(g, sad, t);
}
/* Piloto de pie, con los pies en el origen. up: brazos en alto; bottle: botella en la mano */
function drawDriver(g, who, t, bottle) {
  const color = COLORS[who],
    look = LOOKS[who],
    hop = Math.abs(Math.sin(t * 5 + who * 1.7)) * 10,
    swing = Math.sin(t * 10 + who) * 6;
  g.save();
  g.translate(0, -hop);
  limb(g, [-9, -34, -11, -18, -12, -5], color);
  limb(g, [9, -34, 11, -18, 12, -5], color);
  box(g, [-20, -8, 16, 8], 3, '#fff6d8');
  box(g, [4, -8, 16, 8], 3, '#fff6d8');
  if (bottle) limb(g, [-16, -64, -34, -72, -30 + swing, -98], color);
  else limb(g, [-16, -64, -36, -78, -34 + swing, -106], color);
  box(g, [-20, -72, 40, 42], 11, color);
  g.fillStyle = '#fff6d8';
  g.fillRect(-3.5, -72, 7, 42);
  g.fillStyle = INK;
  g.fillRect(-20, -42, 40, 5);
  const hand = bottle ? [30, -84] : [34 - swing, -106];
  limb(g, [16, -64, 36, -72, hand[0], hand[1]], color);
  blob(g, (bottle ? -30 : -34) + swing, bottle ? -101 : -109, 8, '#fff');
  blob(g, hand[0], hand[1] - 3, 8, '#fff');
  g.save();
  g.translate(0, -94);
  g.rotate(Math.sin(t * 5 + who) * 0.1);
  drawHead(g, look, false, t);
  g.restore();
  if (bottle) drawBottle(g, hand[0], hand[1] - 4, t);
  g.restore();
}
/* Botella y chorro de espuma: cada gota sigue su parábola y vuelve a salir */
function drawBottle(g, x, y, t) {
  g.save();
  g.translate(x, y);
  g.rotate(0.5 + Math.sin(t * 14) * 0.12);
  box(g, [-8, -26, 16, 34], 5, '#1f7a45');
  box(g, [-4, -44, 8, 20], 2, '#ffc917');
  g.fillStyle = '#fff6d8';
  g.fillRect(-8, -16, 16, 12);
  g.restore();
  const rand = rng(5);
  for (let i = 0; i < 70; i++) {
    const k = (t * 0.9 + rand()) % 1,
      vx = 40 + rand() * 120,
      vy = -150 - rand() * 90;
    if (t < 0.4) continue;
    blob(g, x + 20 + vx * k, y - 38 + vy * k + 260 * k * k, (1 - k) * (2.5 + rand() * 4) + 1.2, i % 3 ? '#fff' : '#ffeeb0');
  }
}
const BLOCKS = [
  { x: 0, h: 92, w: 104 },
  { x: -100, h: 62, w: 96 },
  { x: 100, h: 42, w: 96 },
];
function drawPodiumBlocks(g) {
  for (const [i, b] of [...BLOCKS.entries()].reverse()) {
    box(g, [b.x - b.w / 2, -b.h, b.w, b.h], 3, i ? '#fff6d8' : '#ffc917');
    g.fillStyle = INK;
    g.font = '52px "Jersey 10","Arial Narrow",Arial,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(i + 1), b.x, -b.h / 2 + 3);
  }
}
function drawConfetti(g, w, h, t) {
  const rand = rng(9);
  for (let i = 0; i < 90; i++) {
    const x = rand() * w,
      y = ((rand() + t * (0.12 + rand() * 0.16)) % 1) * (h + 20) - 10;
    g.save();
    g.translate(x + Math.sin(t * 2 + i) * 12, y);
    g.rotate(t * 3 + i);
    g.fillStyle = [...COLORS, '#35c5f0', '#fff'][i % 6];
    g.fillRect(-4, -2.5, 8, 5);
    g.restore();
  }
}
/* Grada con público y focos */
function drawStands(g, w, h, happy) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, happy ? '#1c49b8' : '#39405a');
  sky.addColorStop(1, happy ? '#49b6f2' : '#7f8ba6');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (happy)
    for (const s of [-1, 1]) {
      g.fillStyle = '#ffffff1c';
      g.beginPath();
      g.moveTo(w / 2 + s * w * 0.55, 0);
      g.lineTo(w / 2 - s * w * 0.3, h);
      g.lineTo(w / 2 + s * w * 0.22, h);
      g.fill();
    }
  const rand = rng(21),
    top = h * 0.56;
  g.fillStyle = happy ? '#1a2f78' : '#343a50';
  g.fillRect(0, top, w, h - top);
  for (let y = top + 8; y < h - 26; y += 13)
    for (let x = -4; x < w; x += 14)
      blob(
        g,
        x + rand() * 7,
        y + rand() * 5,
        5,
        happy
          ? ['#ffd9b0', '#ff9a6a', '#ffe27a', '#9fdcf5', '#e88ab0'][Math.floor(rand() * 5)]
          : ['#59617c', '#4a516b', '#6a7290'][Math.floor(rand() * 3)],
      );
  g.fillStyle = happy ? '#55515c' : '#4a4854';
  g.fillRect(0, h - 30, w, 30);
  g.fillStyle = '#fff';
  g.fillRect(0, h - 30, w, 4);
}
/* Coche de perfil, con el morro a la derecha y las ruedas en el suelo */
function drawSideCar(g, color) {
  g.fillStyle = '#0004';
  g.beginPath();
  g.ellipse(0, 0, 122, 9, 0, 0, 7);
  g.fill();
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(-117, -18);
  g.lineTo(-114, -57);
  g.lineTo(-76, -62);
  g.lineTo(-52, -97);
  g.lineTo(2, -97);
  g.lineTo(28, -59);
  g.lineTo(102, -51);
  g.lineTo(118, -36);
  g.lineTo(118, -14);
  g.lineTo(-117, -14);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-112, -20);
  g.lineTo(-109, -53);
  g.lineTo(-73, -57);
  g.lineTo(-49, -92);
  g.lineTo(-1, -92);
  g.lineTo(25, -55);
  g.lineTo(100, -47);
  g.lineTo(113, -34);
  g.lineTo(113, -18);
  g.fill();
  g.fillStyle = '#9fdcf5';
  g.beginPath();
  g.moveTo(-64, -58);
  g.lineTo(-45, -86);
  g.lineTo(-27, -86);
  g.lineTo(-27, -58);
  g.fill();
  g.beginPath();
  g.moveTo(-20, -58);
  g.lineTo(-20, -86);
  g.lineTo(-4, -86);
  g.lineTo(15, -58);
  g.fill();
  g.fillStyle = '#fff6d8';
  g.fillRect(-110, -36, 222, 6);
  box(g, [-122, -76, 34, 7], 2, color);
  box(g, [-104, -70, 6, 14], 1, INK);
  blob(g, 106, -38, 6, '#ffc917');
  for (const x of [-70, 70]) {
    blob(g, x, -17, 21, INK);
    blob(g, x, -17, 11, '#c9c2cf');
    blob(g, x, -17, 4, INK);
  }
}
/* Sentado en el capó, con las manos en la cara y las lágrimas cayendo */
function drawCrying(g, t) {
  const color = COLORS[0],
    sob = Math.abs(Math.sin(t * 6)) * 3;
  g.save();
  g.translate(56, -54);
  limb(g, [-6, -8, 18, -10, 22, 16], color);
  limb(g, [6, -8, 32, -6, 36, 18], color);
  box(g, [14, 16, 18, 8], 3, '#fff6d8');
  box(g, [29, 18, 18, 8], 3, '#fff6d8');
  g.translate(0, sob);
  box(g, [-19, -46, 38, 42], 11, color);
  g.fillStyle = '#fff6d8';
  g.fillRect(-3, -46, 6, 42);
  g.save();
  g.translate(4, -66);
  g.rotate(0.14 + Math.sin(t * 6) * 0.03);
  drawHead(g, LOOKS[0], true, t);
  g.restore();
  for (const s of [-1, 1]) limb(g, [14 * s, -38, 27 * s + 3, -34, 21 * s + 4, -56], color, 11);
  blob(g, -17, -59, 7.5, '#fff');
  blob(g, 25, -59, 7.5, '#fff');
  const rand = rng(3);
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1,
      k = (t * 1.1 + rand()) % 1,
      x = 4 + s * (12 + 34 * k * (0.6 + rand() * 0.7)),
      y = -62 - 26 * k + 118 * k * k;
    g.fillStyle = i % 3 ? '#5cc4ff' : '#d8f3ff';
    g.beginPath();
    g.ellipse(x, y, 3.2, 4.8, -s * 0.4, 0, 7);
    g.fill();
  }
  g.restore();
}
/* La nube que solo le llueve a él */
function drawCloud(g, t) {
  g.save();
  g.translate(58 + Math.sin(t) * 4, -212);
  g.strokeStyle = '#8fd0ff';
  g.lineWidth = 2.5;
  const rand = rng(8);
  for (let i = 0; i < 16; i++) {
    const x = rand() * 84 - 42,
      y = 14 + ((rand() + t * 1.6) % 1) * 62;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 2, y + 9);
    g.stroke();
  }
  const puffs = [
    [-32, 4, 16],
    [-10, -8, 22],
    [16, -4, 20],
    [38, 6, 14],
  ];
  for (const [x, y, r] of puffs) blob(g, x, y, r + 3, INK);
  for (const [x, y, r] of puffs) blob(g, x, y, r, '#aab2c8');
  g.restore();
}
/* w y h: la zona libre encima del panel. order: los pilotos por orden de llegada */
export function drawPodium(g, w, h, { pos, order, t }) {
  const happy = pos <= 3,
    scale = Math.min(w / 340, h / (happy ? 262 : 268), 1.7);
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  drawStands(g, w, h, happy);
  g.translate(w / 2, h - 14);
  g.scale(scale, scale);
  if (happy) {
    drawPodiumBlocks(g);
    for (const i of [2, 1, 0]) {
      g.save();
      g.translate(BLOCKS[i].x, -BLOCKS[i].h);
      drawDriver(g, order[i], t, i === 0 && pos === 1);
      g.restore();
    }
  } else {
    drawCloud(g, t);
    drawSideCar(g, COLORS[0]);
    drawCrying(g, t);
  }
  g.restore();
  if (happy) {
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    drawConfetti(g, w, h, t);
    g.restore();
  }
}
