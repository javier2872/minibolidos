export const W = 2200,
  H = 1500,
  HALF = 62,
  EDGE = 45,
  LAPS = 3,
  STEP = 1 / 120;
export const PHYS = { gas: 430, drag: 1.12, brake: 640, reverse: -90, steer: 2.9, grip: 7 };

export const THEMES = {
  dehesa: { sky: '#9fdcf5', ground: '#4f9a3a', dark: '#43872f', road: '#55515c', pit: '#2b6fb5', prop: 'tree' },
  desierto: { sky: '#ffe0ae', ground: '#d9793a', dark: '#c4652b', road: '#5e4a50', pit: '#3a1a14', prop: 'cactus' },
  nieve: { sky: '#cfe6f5', ground: '#dfeaf2', dark: '#c6d8e6', road: '#5b6478', pit: '#1d4f80', prop: 'pine' },
  playa: { sky: '#8fdcf7', ground: '#f0d48f', dark: '#e0c074', road: '#6a6470', pit: '#1f9ec4', prop: 'palm' },
  otono: { sky: '#ffd9a0', ground: '#b98f35', dark: '#a67d28', road: '#57505a', pit: '#2b2118', prop: 'maple' },
  volcan: { sky: '#e09a78', ground: '#7a4038', dark: '#64312c', road: '#4a4650', pit: '#ff6a1a', prop: 'rock' },
  valle: { sky: '#9fdcf5', ground: '#7fa04e', dark: '#6f8f42', road: '#5a5560', pit: '#2b6fb5', prop: 'tree', river: '#3d8fd6' },
  noche: { sky: '#1c2547', ground: '#3d5a48', dark: '#34503f', road: '#55515c', pit: '#101426', prop: 'pine', night: { dark: 0.87 } },
  luna: { sky: '#2c4a8a', ground: '#8fb0e6', dark: '#7a9ad2', road: '#6a6470', pit: '#1f6ec4', prop: 'palm', night: { dark: 0.62 } },
  farolas: {
    sky: '#232a4d',
    ground: '#5d7a4a',
    dark: '#516c40',
    road: '#55515c',
    pit: '#101426',
    prop: 'maple',
    night: { dark: 0.85, lamps: 11 },
  },
};
export const CRASH = { drop: 2.3, end: 3.6 }; // segundo en que el helicóptero suelta el coche y fin del vuelo
export const JUMP = { gap: 100, steps: 5, air: 0.42, ramp: 46 }; // ancho del foso (px y puntos de pista) y segundos de vuelo: hay que ir a gap / air = 238 px/s
export const CONE = { steps: 20, drag: 1.75, wait: 10 }; // largo de la fila, freno de llevar uno debajo y segundos hasta reponerlo
export const COVER = { wait: 1.5, see: 0.3, bridge: 8 }; // segundos parado debajo hasta ver a través, opacidad entonces y medio largo del puente (puntos)
export const STAMP_HIT = 1.55; // segundo de la escena de derrota en que golpea el sello: a la vez que su sonido
export const COLORS = ['#e3262e', '#2462d8', '#ffc917', '#8a35b8'];
export const POINTS = [10, 6, 4, 2];
export const CUP_RACES = 9,
  KEYS_ON_TRACK = 4,
  KEYS_BONUS = [3, 2, 1, 0],
  KEYS_USUAL = 4; // las que suele sacar un rival en una carrera, para los campeonatos guardados de antes
export const COSTS = [3, 5, 8, 12]; // llaves para subir cada mejora a los niveles 1 a 4
export const UPGRADES = [
  ['Motor', 'Más velocidad punta'],
  ['Transmisión', 'Acelera antes'],
  ['Neumáticos', 'Más agarre, también fuera'],
  ['Dirección', 'Gira más rápido'],
  ['Chasis', 'Aguanta golpes y suelta antes los conos'],
  ['Turbo', 'Las estrellas duran más'],
];
export const MODES = ['Carrera suelta', 'Campeonato', 'Eliminación'];
// pace: velocidad de los rivales; slips: despistes por segundo
export const LEVELS = [
  { name: 'Fácil', points: 1, pace: 0.86, slips: 0.06 },
  { name: 'Normal', points: 1.5, pace: 1, slips: 0.018 },
  { name: 'Difícil', points: 2, pace: 1.08, slips: 0.008 },
];
export const START = 3.6; // segundos de cuenta atrás: baja el semáforo y se enciende una luz por segundo
export const RADIUS = { oil: 24, water: 34, mud: 36, star: 24, tornado: 26, cone: 19, wrench: 26, hole: 21 };

export const mod = (a, n) => ((a % n) + n) % n;
export const angDiff = (a, b) => mod(a - b + Math.PI, 2 * Math.PI) - Math.PI;
/* Distancia en puntos de pista entre dos sitios, por el camino más corto */
export const gapOf = (a, b, n) => Math.min(mod(a - b, n), mod(b - a, n));
export function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export const NO_UPGRADES = UPGRADES.map(() => 0);
/* Los coches, en el orden de COLORS. base: puntos de salida en el orden de UPGRADES, 12 en total. Nadie pasa de 3:
   los 4 niveles del taller se suman encima. Cada punto vale lo mismo que un nivel; EVEN es el coche normal */
export const EVEN = 2;
export const CARS = [
  { name: 'Topetazo', tone: '#e3262e', about: 'Equilibrado: no destaca en nada, pero no falla.', base: [2, 2, 2, 2, 2, 2] },
  { name: 'Pluma', tone: '#2462d8', about: 'Sale disparada y gira muy bien, pero aguanta poco.', base: [2, 3, 2, 3, 1, 1] },
  { name: 'Muelles', tone: '#a87400', about: 'Encaja los golpes y agarra bien, pero le cuesta arrancar.', base: [2, 1, 3, 1, 3, 2] },
  { name: 'Remiendos', tone: '#8a35b8', about: 'El más rápido en recta, pero se va en las curvas.', base: [3, 2, 1, 1, 2, 3] },
];
