import { CRASH, STAMP_HIT } from './config.js';
import { makeEffects } from './effects.js';
import { duck } from './music.js';
import { game, store } from './state.js';

const LEVEL = 0.9, // volumen de los efectos
  SLIDE = 75, // px/s de lado a partir de los que chirrían las ruedas; en una curva normal no se llega
  REST = { skid: 0.7, bump: 0.25 }, // segundos sin repetir el mismo sonido
  DUCK = { crash: 2, fall: 2, lastLap: 1.6 }; // segundos que se aparta la música
export let audio = null,
  effects = null,
  soundOn = store.get('sound') !== 'no';
const last = {};
/* La app puede sonar desde que se abre. El navegador no deja hasta el primer toque: entonces se llama otra vez.
   También despierta el sonido tras una llamada u otra app, que lo dejan suspendido */
export function startAudio() {
  const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext; // Safari antiguo
  if (audio) {
    if (audio.state !== 'running') audio.resume();
    return;
  }
  if (!AC) return;
  audio = new AC();
  effects = makeEffects(audio, louder(LEVEL));
}
function louder(value) {
  const g = audio.createGain();
  g.gain.value = value;
  g.connect(audio.destination);
  return g;
}
/* Un sonido de tu coche; lo pide la física */
export function playSound(name) {
  if (!audio || !soundOn || audio.state !== 'running') return;
  const t = audio.currentTime;
  if (t - (last[name] ?? -9) < (REST[name] ?? 0)) return;
  last[name] = t;
  effects.play[name](t);
  if (name === 'go' && game.control().gas) effects.play.skid(t + 0.05); // sales quemando rueda
  if (DUCK[name]) duck(t, DUCK[name]);
}
export function beep(freq, len, delay = 0) {
  if (!audio || !soundOn || game.state === 'menu') return;
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime + delay;
  o.type = 'square';
  o.frequency.value = freq;
  v.gain.setValueAtTime(0.08, t);
  v.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(v).connect(audio.destination);
  o.start(t);
  o.stop(t + len);
}
/* Golpe seco del sello: un tono grave que cae en picado */
function thud(delay) {
  if (!audio || !soundOn) return;
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime + delay;
  o.type = 'triangle';
  o.frequency.setValueAtTime(190, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
  v.gain.setValueAtTime(0.7, t);
  v.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(v).connect(audio.destination);
  o.start(t);
  o.stop(t + 0.35);
}
/* Fanfarria en el podio, más larga si se gana; si se pierde, un lamento; si te eliminan, antes cae el sello */
export function jingle({ pos, lost, stamped }) {
  if (lost) {
    const from = stamped ? STAMP_HIT + 0.45 : 0.45;
    if (stamped) thud(STAMP_HIT);
    [392, 370, 349, 330].forEach((f, i) => beep(f, 0.4, from + i * 0.32));
    return;
  }
  (pos === 1 ? [523, 659, 784, 1047, 784, 1047] : [523, 659, 784]).forEach((f, i) => beep(f, 0.18, i * 0.14));
}
export function toggleSound() {
  soundOn = !soundOn;
  store.set('sound', soundOn ? 'yes' : 'no');
}
const sideSpeed = car => Math.abs(car.vy * Math.cos(car.ang) - car.vx * Math.sin(car.ang));
/* En cada fotograma: motor, helicóptero y ruedas de tu coche. Fuera de la carrera o en pausa se callan */
export function carSounds() {
  if (!effects) return;
  const { me } = game.track,
    on = soundOn && game.state === 'race' && !game.paused;
  if (!on) {
    effects.motor({ speed: 0, gas: false, on });
    effects.heli(null);
    return;
  }
  const away = me.wreck !== null && me.wreck.t < CRASH.drop;
  effects.motor({ speed: Math.hypot(me.vx, me.vy), gas: game.control().gas, on: !away });
  effects.heli(me.wreck && me.wreck.t);
  if (me.air <= 0 && sideSpeed(me) > SLIDE) playSound('skid');
}
