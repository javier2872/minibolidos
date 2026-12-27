import { HALF, JUMP, mod } from './config.js';
import { waiting } from './physics.js';
import { game } from './state.js';
import { covering } from './track.js';

const shade = document.createElement('canvas'),
  d = shade.getContext('2d'),
  SCALE = 0.5;
const REACH = 300;

/* El haz de los faros se dibuja una sola vez */
const beam = document.createElement('canvas');
beam.width = REACH;
beam.height = REACH;
{
  const b = beam.getContext('2d'),
    light = b.createRadialGradient(0, REACH / 2, 10, 0, REACH / 2, REACH);
  light.addColorStop(0, '#000');
  light.addColorStop(0.55, '#000b');
  light.addColorStop(1, '#0000');
  b.fillStyle = light;
  b.filter = 'blur(6px)';
  b.beginPath();
  b.moveTo(0, REACH / 2 - 9);
  b.lineTo(REACH, 14);
  b.lineTo(REACH, REACH - 14);
  b.lineTo(0, REACH / 2 + 9);
  b.fill();
}
function hole(x, y, r, a) {
  const light = d.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `rgba(0,0,0,${a})`);
  light.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = light;
  d.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function lightCar(car) {
  hole(car.x, car.y, 62, 0.75);
  d.save();
  d.translate(car.x, car.y);
  d.rotate(car.ang);
  d.drawImage(beam, 16, -REACH / 2);
  d.restore();
}
/* Farolas alternas a los dos lados, cada `lamps` puntos de pista, salvo sobre los fosos */
function lampPosts() {
  const t = game.track,
    n = t.pts.length,
    posts = [];
  for (let i = 0; t.night.lamps && i < n; i += t.night.lamps) {
    if (t.jumps.some(j => mod(i - j.idx + 2, n) < JUMP.steps + 4)) continue;
    posts.push({ ...t.pts[i], side: posts.length % 2 ? 1 : -1 });
  }
  return posts;
}
const beside = (p, off) => ({ x: p.x + p.nx * off * p.side, y: p.y + p.ny * off * p.side });
function drawPost(g, p) {
  const foot = beside(p, HALF + 32),
    lamp = beside(p, HALF + 8);
  g.save();
  g.strokeStyle = '#8d8698';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(foot.x, foot.y);
  g.lineTo(lamp.x, lamp.y);
  g.stroke();
  g.shadowBlur = 22;
  g.shadowColor = '#ffd978';
  g.fillStyle = '#fff2c0';
  g.beginPath();
  g.arc(lamp.x, lamp.y, 7, 0, 7);
  g.fill();
  g.restore();
}
const SHINES = { star: 48, wrench: 44, tornado: 40 };
/* Todo lo que alumbra además de los faros: objetos que brillan, explosiones y farolas */
function lightThings(posts) {
  for (const p of posts) {
    const c = beside(p, HALF * 0.6);
    hole(c.x, c.y, 125, 0.82);
  }
  for (const it of game.track.items) if (SHINES[it.type] && it.wait <= 0) hole(it.x, it.y, SHINES[it.type], 0.7);
  for (const c of game.track.cars) if (c.wreck) hole(c.wreck.x, c.wreck.y, 170, Math.max(0, 0.95 - c.wreck.t * 0.5));
}
/* Oscuridad sobre toda la pista, con huecos donde hay luz */
export function drawNight(g, view, w, h, dpr) {
  const sw = Math.ceil(w * SCALE),
    sh = Math.ceil(h * SCALE);
  if (shade.width !== sw || shade.height !== sh) {
    shade.width = sw;
    shade.height = sh;
  }
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'copy';
  d.fillStyle = `rgba(8,10,34,${game.track.night.dark})`;
  d.fillRect(0, 0, sw, sh);
  d.globalCompositeOperation = 'destination-out';
  d.setTransform(view.zoom * SCALE, 0, 0, view.zoom * SCALE, view.x * SCALE, view.y * SCALE);
  const posts = lampPosts(),
    cars = game.track.cars.filter(c => !waiting(c) && !covering(c.idx));
  cars.forEach(lightCar);
  lightThings(posts);
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.drawImage(shade, 0, 0, w, h);
  g.restore();
  for (const p of posts) drawPost(g, p);
  for (const c of cars) drawLamps(g, c);
}
function drawLamps(g, car) {
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.ang);
  g.shadowBlur = 14;
  g.shadowColor = '#ffe9a0';
  g.fillStyle = '#fffbe0';
  g.fillRect(18, -9, 4, 5);
  g.fillRect(18, 4, 4, 5);
  g.shadowColor = '#ff3020';
  g.fillStyle = '#ff5a48';
  g.fillRect(-23, -10, 3, 5);
  g.fillRect(-23, 5, 3, 5);
  g.restore();
}
