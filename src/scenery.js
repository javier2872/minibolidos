import { EDGE, H, HALF, JUMP, W, rng } from './config.js';

const PROPS = {
  tree(c) {
    blob(c, 4, 6, 24, '#0003');
    blob(c, 0, 0, 23, '#2c6b25');
    blob(c, -5, -6, 14, '#3f8a31');
    blob(c, -8, -9, 6, '#6bb04a');
  },
  pine(c) {
    blob(c, 4, 6, 22, '#0002');
    star(c, 24, 13, 9, '#2f6658');
    star(c, 16, 9, 9, '#4b8a78');
    blob(c, 0, 0, 6, '#fff');
  },
  maple(c) {
    blob(c, 4, 6, 24, '#0003');
    blob(c, 0, 0, 23, '#b8491c');
    blob(c, -5, -6, 14, '#e07a22');
    blob(c, -8, -9, 6, '#ffb84a');
  },
  palm(c) {
    blob(c, 5, 8, 20, '#0002');
    star(c, 28, 7, 7, '#2f8f4e');
    star(c, 17, 5, 7, '#6cc067');
    blob(c, 0, 0, 5, '#7a4a2a');
  },
  rock(c, r) {
    blob(c, 4, 6, 21, '#0003');
    star(c, 24, 17, 7, '#3a2226');
    star(c, 14, 10, 6, r > 0.6 ? '#ff6a1a' : '#5a383c');
  },
  cactus(c, r) {
    if (r > 0.5) {
      blob(c, 4, 6, 21, '#0003');
      blob(c, 0, 0, 20, '#9d4a22');
      blob(c, -4, -5, 13, '#c06a35');
      return;
    }
    blob(c, 3, 5, 14, '#0003');
    star(c, 17, 11, 8, '#2f7a4d');
    star(c, 9, 5, 8, '#7fc07a');
  },
};
export function blob(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}
export function star(c, R, r, n, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n - Math.PI / 2,
      q = i % 2 ? r : R;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.fill();
}
/* Un trazo a lo largo de unos puntos; strokeRoad lo cierra para dar la vuelta entera */
export function strokeLine(c, pts, width, color, { dash = [], closed = false } = {}) {
  c.beginPath();
  pts.forEach(p => c.lineTo(p.x, p.y));
  if (closed) c.closePath();
  c.lineWidth = width;
  c.strokeStyle = color;
  c.setLineDash(dash);
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  c.stroke();
  c.setLineDash([]);
}
export const strokeRoad = (c, pts, width, color, dash) => strokeLine(c, pts, width, color, { dash, closed: true });
/* Río que cruza el mapa de arriba abajo */
const RIVER = Array.from({ length: 36 }, (_, i) => ({ x: 585 + 26 * Math.sin(i * 0.55), y: -40 + i * 46 }));
function drawRiver(c, color) {
  strokeLine(c, RIVER, 150, '#e8d9a0');
  strokeLine(c, RIVER, 126, color);
  strokeLine(c, RIVER, 60, '#ffffff22', { dash: [40, 60] });
  strokeLine(c, RIVER, 4, '#ffffff77', { dash: [26, 74] });
}
function drawStartLine(c, p) {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.ang);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 12; j++) {
      c.fillStyle = (i + j) % 2 ? '#fff' : '#1b1420';
      c.fillRect(i * 11 - 11, (j * 2 * HALF) / 12 - HALF, 11, (2 * HALF) / 12);
    }
  c.restore();
}
/* Rampa y foso, dibujados sobre la pista */
function drawJump(c, j, pit) {
  const w = HALF + EDGE + 6,
    dark = '#1b1420';
  c.save();
  c.translate(j.x, j.y);
  c.rotate(j.ang);
  c.fillStyle = dark;
  c.fillRect(-4, -w, JUMP.gap + 8, 2 * w);
  c.fillStyle = pit;
  c.fillRect(8, -w, JUMP.gap - 12, 2 * w);
  c.fillStyle = '#ffffff30';
  for (let i = 0; i < 9; i++) c.fillRect(18 + ((i * 37) % 62), -w + 8 + i * 24, 16, 4);
  c.fillStyle = '#ffc917';
  c.fillRect(-JUMP.ramp, -HALF, JUMP.ramp, 2 * HALF);
  c.fillStyle = dark;
  for (let y = -HALF; y < HALF; y += 31) {
    c.beginPath();
    c.moveTo(-JUMP.ramp + 6, y + 3);
    c.lineTo(-12, y + 15.5);
    c.lineTo(-JUMP.ramp + 6, y + 28);
    c.lineTo(-JUMP.ramp + 18, y + 15.5);
    c.fill();
  }
  c.fillStyle = '#fff';
  c.fillRect(-6, -HALF, 6, 2 * HALF);
  c.fillRect(JUMP.gap, -HALF, 8, 2 * HALF);
  c.restore();
}
function drawScenery(c, t, pts) {
  const rand = rng(t.name.length * 991 + 7);
  for (let i = 0; i < 420; i++) {
    const x = rand() * W,
      y = rand() * H,
      r = rand();
    if (pts.some(p => Math.hypot(p.x - x, p.y - y) < HALF + EDGE + 32) || (t.river && Math.abs(x - 585) < 130)) continue;
    c.save();
    c.translate(x, y);
    PROPS[t.prop](c, r);
    c.restore();
  }
}
/** @type {HTMLCanvasElement | null} */
let ground = null; // uno solo para todos los circuitos: ocupa 13 MB
function groundCanvas() {
  if (ground) return ground;
  ground = document.createElement('canvas');
  ground.width = W;
  ground.height = H;
  return ground;
}
export function paintTrack(t, pts, jumps) {
  const image = groundCanvas(),
    c = image.getContext('2d'),
    rand = rng(77);
  c.fillStyle = t.ground;
  c.fillRect(0, 0, W, H);
  c.fillStyle = t.dark;
  for (let i = 0; i < 1500; i++) c.fillRect(rand() * W, rand() * H, 4 + rand() * 12, 4);
  if (t.river) drawRiver(c, t.river);
  strokeRoad(c, pts, 2 * (HALF + EDGE) + 12, '#1b1420');
  strokeRoad(c, pts, 2 * (HALF + EDGE) + 12, '#fff', [26, 26]);
  strokeRoad(c, pts, 2 * (HALF + EDGE), t.dark);
  strokeRoad(c, pts, 2 * HALF + 14, '#fff');
  strokeRoad(c, pts, 2 * HALF + 14, '#e3262e', [22, 22]);
  strokeRoad(c, pts, 2 * HALF, t.road);
  strokeRoad(c, pts, 3, '#ffffff88', [24, 30]);
  jumps.forEach(j => drawJump(c, j, t.pit));
  drawStartLine(c, pts[0]);
  drawScenery(c, t, pts);
  return image;
}
