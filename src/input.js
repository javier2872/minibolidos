import { $ } from './dom.js';

export const input = { x: 0, gas: false, brake: false };

export function humanControl() {
  return { steer: input.x, gas: input.gas, brake: input.brake };
}
export function clearInput() {
  Object.assign(input, { x: 0, gas: false, brake: false });
  lightPads();
}

/* Flechas de giro: se puede deslizar el pulgar de una a otra sin levantarlo */
function steerAt(e) {
  const r = $('steer').getBoundingClientRect();
  input.x = e.clientX < r.left + r.width / 2 ? -1 : 1;
  lightPads();
}
/* Enciende los botones pulsados; en la demostración, los que pulsaría el coche */
export function lightPads(from = input) {
  $('steer')
    .querySelector('.l')
    .classList.toggle('on', from.x < 0);
  $('steer')
    .querySelector('.r')
    .classList.toggle('on', from.x > 0);
  for (const k of ['gas', 'brake']) $(k).classList.toggle('on', from[k]);
}
function hold(el, down, up) {
  let id = null;
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    up();
  };
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    id = e.pointerId;
    el.setPointerCapture(id);
    down(e);
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId === id) down(e);
  });
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
hold($('steer'), steerAt, () => {
  input.x = 0;
  lightPads();
});
for (const k of ['gas', 'brake']) {
  const set = on => () => {
    input[k] = on;
    lightPads();
  };
  hold($(k), set(true), set(false));
}
