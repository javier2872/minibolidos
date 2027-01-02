import { CARS, MODES } from './config.js';
import { TRACKS } from './tracks.js';

export const store = {
  get(k) {
    try {
      return localStorage.getItem('minibolidos-' + k);
    } catch {
      return null; // almacenamiento bloqueado: se juega sin guardar
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('minibolidos-' + k, v);
    } catch {
      /* igual: no es imprescindible */
    }
  },
};
export const saved = (k, max, def) => {
  const v = store.get(k);
  return v === null ? def : Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
};
export const game = {
  random: store.get('random') === '1', // carrera suelta en un circuito al azar
  trackId: saved('track', TRACKS.length - 1, 0),
  mode: saved('mode', MODES.length - 1, 0),
  level: saved('level', 2, 1),
  car: saved('car', CARS.length - 1, 0), // el último elegido
  cup: null, // campeonato en curso
  run: null, // eliminación en curso
  scene: null, // podio o llanto tras la carrera
  control: null,
  onFinish: null,
  /** @type {(freq: number, len: number) => void} */
  onBeep: () => {}, // pitidos de la carrera: tono, duración
  /** @type {(name: string) => void} */
  onSound: () => {}, // sonidos de tu coche: crash, fall, drop, bump, skid, lastLap, lamp, go o vent (los hace effects)
  /** @type {(type: string, car: any) => void} */
  onPick: () => {}, // alguien coge el turbo (star) o una llave (wrench)
  /** @type {(what: string, points: number, instead: boolean) => void} */
  onPoints: () => {}, // puntos de la eliminación, ganados o perdidos; instead: en lugar del último que restaba
  tally: null, // puntos de esta carrera (points)
  track: null,
  state: 'menu',
  clock: 0,
  count: 0,
  lapStart: 0,
  bestLap: Infinity,
  paused: false,
};
