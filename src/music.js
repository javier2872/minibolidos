import { makeBand } from './band.js';
import { BAR, STEP_TIME, notesAt } from './score.js';
import { game, store } from './state.js';

const AHEAD = 0.3,
  VOLUME = 0.5; // segundos que se dejan preparados y volumen
export let musicOn = store.get('music') !== 'no';
let band = null,
  level = null,
  tone = null,
  step = 0,
  next = 0,
  mode = 'calm';
export const heard = { notes: 0 }; // notas mandadas a sonar; lo miran las pruebas

export function toggleMusic() {
  musicOn = !musicOn;
  store.set('music', musicOn ? 'yes' : 'no');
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
/* La carrera arranca siempre desde el principio de la pieza; los menús, con la versión tranquila */
function pickMode() {
  const wanted = game.state === 'race' ? 'race' : 'calm';
  if (wanted === mode || (wanted === 'calm' && step % BAR !== 0)) return;
  mode = wanted;
  step = 0;
}
/* Se llama en cada fotograma: prepara lo que suena en los próximos instantes. En pausa suena apagada */
export function playMusic(ctx) {
  if (!ctx || ctx.state !== 'running') return;
  if (!band) start(ctx);
  const now = ctx.currentTime;
  level.gain.setTargetAtTime(musicOn ? VOLUME : 0, now, 0.08);
  tone.frequency.setTargetAtTime(game.paused ? 420 : 18000, now, 0.12);
  if (!musicOn) return;
  if (next < now) next = now + 0.05; // primera vez, o vuelta de otra app
  while (next < now + AHEAD) {
    pickMode();
    for (const e of notesAt(step, mode)) {
      band[e.on](e, next);
      heard.notes++;
    }
    step++;
    next += STEP_TIME;
  }
}
