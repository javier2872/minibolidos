import { $ } from './dom.js';
import { lightPads } from './input.js';
import { waiting } from './physics.js';
import { aiControl } from './rivals.js';
import { game } from './state.js';

/* En la pantalla principal corre una carrera de muestra: debajo se ven los mandos, encendiéndose según conduce tu coche */
const ROOM = 92, // alto libre que hace falta, en px
  HOLD = 0.14; // segundos que un botón sigue encendido como mínimo, para que no parpadee
const since = { l: -9, r: -9, brake: -9 };
const lit = (name, on, now) => {
  if (on) since[name] = now;
  return now - since[name] < HOLD;
};
function lights({ steer, gas, brake }, now) {
  const left = lit('l', steer < -0.35, now),
    right = lit('r', steer > 0.35, now) && steer > -0.35;
  return { x: right ? 1 : left ? -1 : 0, gas, brake: lit('brake', brake, now) };
}
/* Al quitarse, los botones quedan sueltos: si no, la carrera empezaría con alguno encendido */
function hideDemo(pads) {
  if (!pads.classList.contains('demo')) return;
  pads.classList.remove('demo');
  pads.hidden = game.state === 'menu';
  lightPads();
}
export function playDemo() {
  const pads = $('pads'),
    free = $('panel').getBoundingClientRect().top;
  if (game.state !== 'menu' || game.scene || free < ROOM) {
    hideDemo(pads);
    return;
  }
  pads.classList.add('demo');
  pads.hidden = false;
  pads.style.setProperty('--free', `${Math.round(free)}px`);
  const { me } = game.track;
  lightPads(waiting(me) ? { x: 0, gas: false, brake: false } : lights(aiControl(me), performance.now() / 1000));
}
