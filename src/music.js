import { makeBand } from './band.js';
import { STEP_TIME } from './meter.js';
import { makeSequencer } from './score.js';
import { game, store } from './state.js';

const AHEAD = 0.3,
  VOLUME = { menu: 0.5, race: 0.34 }; // segundos que se dejan preparados y volumen; en carrera deja sitio al motor
export let musicOn = store.get('music') !== 'no';
let band = null,
  level = null,
  tone = null,
  next = 0,
  quietUntil = 0;
const play = makeSequencer();
export const heard = { notes: 0, song: null }; // notas mandadas a sonar y tema; lo miran las pruebas

export function toggleMusic() {
  musicOn = !musicOn;
  store.set('music', musicOn ? 'yes' : 'no');
}
/* La música se aparta unos segundos para que se oiga un choque o el aviso de última vuelta */
export function duck(now, seconds) {
  quietUntil = Math.max(quietUntil, now + seconds);
}
function volumeAt(now) {
  if (!musicOn) return 0;
  return VOLUME[game.state === 'race' ? 'race' : 'menu'] * (now < quietUntil ? 0.4 : 1);
}
function start(ctx) {
  level = ctx.createGain();
  level.gain.value = 0;
  tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 18000;
  tone.connect(level).connect(ctx.destination);
  band = makeBand(ctx, tone);
}
function playStep() {
  const { id, changed, events } = play(game.state === 'race' ? game.trackId : 'menu');
  if (changed) band.cut(next);
  heard.song = id;
  for (const e of events) {
    band[e.on](e, next);
    heard.notes++;
  }
  next += STEP_TIME;
}
/* Se llama en cada fotograma: prepara lo que suena en los próximos instantes. En pausa suena apagada */
export function playMusic(ctx) {
  if (!ctx || ctx.state !== 'running') return;
  if (!band) start(ctx);
  const now = ctx.currentTime;
  level.gain.setTargetAtTime(volumeAt(now), now, 0.08);
  tone.frequency.setTargetAtTime(game.paused ? 420 : 18000, now, 0.12);
  if (!musicOn) return;
  if (next < now) next = now + 0.05; // primera vez, o vuelta de otra app
  while (next < now + AHEAD) playStep();
}
