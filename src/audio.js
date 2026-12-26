import { game, store } from './state.js';

export let audio = null, engine = null, soundOn = store.get('sound') !== 'no';
export function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (audio) { audio.resume(); return; }           // tras una llamada u otra app, el sistema lo deja suspendido
  if (!AC) return;
  audio = new AC(); const o = audio.createOscillator(), f = audio.createBiquadFilter(), v = audio.createGain();
  o.type = 'sawtooth'; f.frequency.value = 500; v.gain.value = 0; o.connect(f).connect(v).connect(audio.destination); o.start();
  engine = { o, v };
}
export function beep(freq, len) {
  if (!audio || !soundOn || game.state === 'menu') return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
  o.type = 'square'; o.frequency.value = freq; v.gain.setValueAtTime(.06, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v).connect(audio.destination); o.start(); o.stop(t + len);
}
export function toggleSound() { soundOn = !soundOn; store.set('sound', soundOn ? 'yes' : 'no'); }
export function engineSound() {
  if (!engine) return;
  const sp = Math.hypot(game.track.me.vx, game.track.me.vy), on = soundOn && game.state === 'race' && !game.paused;
  engine.o.frequency.setTargetAtTime(45 + sp * .35, audio.currentTime, .05);
  engine.v.gain.setTargetAtTime(on ? .05 : 0, audio.currentTime, .05);
}
