import { $ } from './dom.js';
import { lightPads } from './input.js';
import { waiting } from './physics.js';
import { game } from './state.js';

/* En la pantalla principal corre una carrera de muestra: debajo se ven los mandos que pulsa tu coche y qué hace cada uno */
const ROOM = 92, // alto libre que hace falta, en px
  TURN = 0.3, // segundos que una flecha sigue encendida como mínimo, para que no parpadee
  SAY = { '-1': 'Giro izquierda', 0: '', 1: 'Giro derecha' };
let side = 0,
  since = -9;
/* Hacia dónde gira: cambia de flecha al momento, pero no la suelta hasta pasado un rato */
function arrowOf(steer, now) {
  const wants = Math.abs(steer) > 0.35 ? Math.sign(steer) : 0;
  if (wants) since = now;
  if (wants || now - since > TURN) side = wants;
  return side;
}
function teach({ steer }, pedal) {
  const x = arrowOf(steer, performance.now() / 1000),
    brake = pedal === 'brake';
  lightPads({ x, gas: !brake, brake });
  $('steer').dataset.say = SAY[x];
  $('pedals').dataset.say = brake ? 'Frena' : 'Acelera';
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
  if (me.shown && !waiting(me)) teach(me.shown, me.pedal.name);
}
