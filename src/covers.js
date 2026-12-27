import { COVER, EDGE, HALF, mod, rng } from './config.js';
import { game } from './state.js';
import { blob, strokeLine } from './scenery.js';

const FULL = 2 * (HALF + EDGE);
const piece = (from, len) => Array.from({ length: len + 1 }, (_, i) => game.track.pts[mod(from + i, game.track.pts.length)]);

/* Si te quedas un rato debajo, la cubierta se vuelve transparente; al salir, se cierra otra vez */
export function fadeCovers(dt) {
  const n = game.track.pts.length;
  for (const c of game.track.covers) {
    const inside = mod(game.track.me.idx - c.hide, n) <= c.hideLen;
    c.time = inside ? c.time + dt : 0;
    const goal = c.time > COVER.wait ? COVER.see : 1;
    c.alpha += (goal - c.alpha) * Math.min(1, 6 * dt);
  }
}
/* Una boca del túnel: arco de hormigón con franjas y la sombra de la entrada */
function drawMouth(g, p, out) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.ang + (out > 0 ? 0 : Math.PI));
  const w = HALF + EDGE + 14;
  g.fillStyle = '#0006';
  g.fillRect(0, -w + 10, 22, 2 * w - 20);
  g.fillStyle = '#1b1420';
  g.fillRect(-20, -w, 24, 2 * w);
  g.fillStyle = '#c9c2cf';
  g.fillRect(-17, -w + 3, 18, 2 * w - 6);
  g.fillStyle = '#ffc917';
  for (let y = -w + 8; y < w - 14; y += 28) g.fillRect(-12, y, 8, 14);
  g.restore();
}
function drawTunnel(g, c) {
  const pts = piece(c.from, c.len),
    rand = rng(c.from + 3);
  strokeLine(g, pts, FULL + 26, '#1b1420');
  strokeLine(g, pts, FULL + 18, game.track.dark);
  strokeLine(g, pts, FULL - 40, game.track.ground);
  for (const p of pts)
    for (let k = 0; k < 2; k++) {
      const o = (rand() * 2 - 1) * (HALF + 20);
      blob(g, p.x + p.nx * o + 3, p.y + p.ny * o + 5, 13, '#0002');
      blob(g, p.x + p.nx * o, p.y + p.ny * o, 12, '#4d7a35');
      blob(g, p.x + p.nx * o - 3, p.y + p.ny * o - 4, 6, '#79aa52');
    }
  drawMouth(g, pts[0], -1);
  drawMouth(g, pts.at(-1), 1);
}
function drawBridge(g, c) {
  const pts = piece(c.from, c.len);
  g.save();
  g.translate(12, 18);
  strokeLine(g, pts, FULL + 12, '#0005');
  g.restore();
  drawDeck(g, pts);
}
/* Tablero de puente: sirve para el paso elevado y para los que cruzan el río */
export function drawDeck(g, pts) {
  strokeLine(g, pts, FULL + 18, '#1b1420');
  strokeLine(g, pts, FULL + 10, '#c9c2cf');
  strokeLine(g, pts, FULL - 8, '#8d8698');
  strokeLine(g, pts, 2 * HALF + 14, '#fff');
  strokeLine(g, pts, 2 * HALF + 14, '#e3262e', { dash: [22, 22] });
  strokeLine(g, pts, 2 * HALF, game.track.road);
  strokeLine(g, pts, 3, '#ffffff88', { dash: [24, 30] });
  for (let i = 0; i < pts.length; i += 2)
    for (const s of [-1, 1]) {
      const o = s * (HALF + EDGE);
      blob(g, pts[i].x + pts[i].nx * o, pts[i].y + pts[i].ny * o, 7, '#1b1420');
      blob(g, pts[i].x + pts[i].nx * o, pts[i].y + pts[i].ny * o, 4.5, '#fff6d8');
    }
}
export function drawCover(g, c) {
  g.save();
  g.globalAlpha = c.alpha;
  if (c.type === 'tunnel') drawTunnel(g, c);
  else drawBridge(g, c);
  g.restore();
}
export const deckPoints = d => piece(d.from, d.len);
