import { STAMP_HIT } from './config.js';
import { game, store } from './state.js';

export let audio = null,
  engine = null,
  soundOn = store.get('sound') !== 'no';
export function startAudio() {
  const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext; // Safari antiguo
  if (audio) {
    audio.resume();
    return;
  } // tras una llamada u otra app, el sistema lo deja suspendido
  if (!AC) return;
  audio = new AC();
  const o = audio.createOscillator(),
    f = audio.createBiquadFilter(),
    v = audio.createGain();
  o.type = 'sawtooth';
  f.frequency.value = 500;
  v.gain.value = 0;
  o.connect(f).connect(v).connect(audio.destination);
  o.start();
  engine = { o, v };
}
export function beep(freq, len, delay = 0) {
  if (!audio || !soundOn || game.state === 'menu') return;
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime + delay;
  o.type = 'square';
  o.frequency.value = freq;
  v.gain.setValueAtTime(0.06, t);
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
/* Fanfarria en el podio, más larga si se gana; si se pierde, el golpe del sello y un lamento */
export function jingle({ pos, lost }) {
  if (lost) {
    thud(STAMP_HIT);
    [392, 370, 349, 330].forEach((f, i) => beep(f, 0.4, STAMP_HIT + 0.45 + i * 0.32));
    return;
  }
  (pos === 1 ? [523, 659, 784, 1047, 784, 1047] : [523, 659, 784]).forEach((f, i) => beep(f, 0.18, i * 0.14));
}
export function toggleSound() {
  soundOn = !soundOn;
  store.set('sound', soundOn ? 'yes' : 'no');
}
export function engineSound() {
  if (!engine) return;
  const sp = Math.hypot(game.track.me.vx, game.track.me.vy),
    on = soundOn && game.state === 'race' && !game.paused;
  engine.o.frequency.setTargetAtTime(45 + sp * 0.35, audio.currentTime, 0.05);
  engine.v.gain.setTargetAtTime(on ? 0.05 : 0, audio.currentTime, 0.05);
}
