import { $ } from './dom.js';
import { lightPads } from './input.js';
import { waiting } from './physics.js';
import { game } from './state.js';

/* En la pantalla principal corre una carrera de muestra: debajo se ven los mandos que pulsa tu coche y qué hace cada uno */
const ROOM = 92, // alto libre que hace falta, en px
  TURN = 0.3, // segundos que una flecha sigue encendida como mínimo, para que no parpadee
  READ = 0.7; // segundos que se lee cada mensaje como mínimo
let side = 0,
  since = -9,
  saidAt = -9;
/* Hacia dónde gira: cambia de flecha al momento, pero no la suelta hasta pasado un rato */
function arrowOf(steer, now) {
  const wants = Math.abs(steer) > 0.35 ? Math.sign(steer) : 0;
  if (wants) since = now;
  if (wants || now - since > TURN) side = wants;
  return side;
}
/* Un solo mensaje cada vez: frenar es lo que más urge; después, girar; y si no, acelerar */
function lessonOf(x, brake) {
  if (brake) return 'Frena';
  return x ? `Giro ${x < 0 ? 'izquierda' : 'derecha'}` : 'Acelera';
}
function teach({ steer }, pedal) {
  const now = performance.now() / 1000,
    x = arrowOf(steer, now),
    brake = pedal === 'brake',
    text = lessonOf(x, brake);
  lightPads({ x, gas: !brake, brake });
  if (text === $('say').textContent || now - saidAt < READ) return;
  $('say').textContent = text;
  saidAt = now;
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
