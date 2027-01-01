import { audio, beep, carSounds, playSound, startAudio } from './audio.js';
import { STEP } from './config.js';
import { playDemo } from './demo.js';
import { humanControl, input, lightPads } from './input.js';
import { buildCarButtons, buildTrackButtons, finish, goBack, goHome, pause, showOptions } from './menu.js';
import { playMusic } from './music.js';
import { tick } from './physics.js';
import { addPickup, addPoints } from './pickups.js';
import { render, resize } from './render.js';
import { game } from './state.js';

/** @type {any} */ (window).goBack = goBack; // lo llama MainActivity
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
const KEYS = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['gas', true], ArrowDown: ['brake', true] };
addEventListener('keydown', e => {
  const k = KEYS[e.key];
  if (k && game.state === 'race' && !game.paused) {
    e.preventDefault();
    input[k[0]] = k[1];
    lightPads();
  }
  if (e.key === 'Escape') pause();
});
addEventListener('keyup', e => {
  const k = KEYS[e.key];
  if (k && input[k[0]] === k[1]) {
    input[k[0]] = k[0] === 'x' ? 0 : false;
    lightPads();
  }
});
startAudio();
for (const touch of ['pointerup', 'keydown']) addEventListener(touch, startAudio);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', resize);

let last = performance.now(),
  acc = 0;
function frame(now) {
  const dt = Math.max(0, now - last) / 1000;
  last = now;
  acc = Math.min(acc + dt, 0.1);
  while (acc >= STEP) {
    if (!game.paused) tick(STEP);
    acc -= STEP;
  }
  render(dt);
  playDemo();
  carSounds();
  playMusic(audio);
  requestAnimationFrame(frame);
}
game.control = humanControl;
game.onFinish = finish;
game.onBeep = beep;
game.onSound = playSound;
game.onPoints = addPoints;
game.onPick = (type, car) => {
  addPickup(type, car);
  if (car.human) playSound(type);
};
resize();
buildTrackButtons();
buildCarButtons();
showOptions();
goHome();
requestAnimationFrame(frame);
