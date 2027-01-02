import { carSounds, jingle, soundOn, toggleSound } from './audio.js';
import { loadTrack, place, ranking, resetRace } from './cars.js';
import { CARS, COLORS, COSTS, CUP_RACES, H, KEYS_BONUS, LAPS, LEVELS, MODES, START, THEMES, UPGRADES, W } from './config.js';
import { award, carOf, loadCup, newCup, refund, saveCup, standings, undoUpgrades, upgrade } from './cup.js';
import { $ } from './dom.js';
import { bestRun, loadRun, newRun, passRound, saveRun } from './elimination.js';
import { clearInput } from './input.js';
import { musicOn, toggleMusic } from './music.js';
import { addPoints, bestPoints, signed, written } from './points.js';
import { carShape, fmt, lookAtMe } from './render.js';
import { game, saved, store } from './state.js';
import { sampleTrack } from './track.js';
import { TRACKS } from './tracks.js';

/* Qué partes del panel se ven en cada pantalla */
const PARTS = ['tracks', 'cars', 'stats', 'modes', 'levels', 'table', 'points', 'shop', 'undo', 'shopNews', 'prefs', 'restart', 'leave'];
const SCREENS = {
  home: ['modes', 'levels', 'prefs'],
  saved: ['modes', 'restart', 'prefs'],
  result: ['leave'],
  points: ['points', 'leave'],
  single: ['tracks', 'modes', 'levels', 'prefs'],
  pick: ['cars', 'stats', 'leave'],
  table: ['table', 'leave'],
  shop: ['shop', 'undo', 'shopNews', 'leave'],
  pauseSingle: ['tracks', 'leave', 'prefs'],
  pause: ['leave', 'prefs'],
};
let onGo = null;
/* El podio que se dibuja detrás del panel tras una carrera; null, la pista */
function setScene(scene) {
  game.scene = scene;
  $('menu').classList.toggle('scene', scene !== null);
}
function showMenu(screen, title, info, go, action) {
  setScene(null);
  askRestart(false);
  $('title').textContent = title;
  $('info').textContent = info;
  $('go').textContent = go;
  $('quit').textContent = screen === 'pick' ? 'Volver' : 'Salir al menú';
  onGo = action;
  for (const id of PARTS) $(id).hidden = !SCREENS[screen].includes(id);
  $('menu').hidden = false;
  $('menu').scrollTop = 0;
  $('pads').hidden = $('hud').hidden = true;
  $('msg').textContent = '';
}
export function goHome() {
  if (game.run && game.state === 'race') saveRun(null); // salir en plena carrera de eliminación es perder
  Object.assign(game, { paused: false, cup: null, run: null, state: 'menu' });
  clearInput();
  loadTrack(saved('track', TRACKS.length - 1, 0));
  lookAtMe();
  markTrack();
  [homeSingle, homeCup, homeRun][game.mode]();
}
const levelName = l => LEVELS[l].name.toLowerCase();
function homeSingle() {
  showMenu(
    'single',
    'Minibólidos',
    game.random
      ? `${LAPS} vueltas contra tres rivales, en un circuito por sorpresa.`
      : `${LAPS} vueltas contra tres rivales. Desliza para ver los ${TRACKS.length} circuitos.`,
    'Correr',
    () => pickCar('Correr', startRace),
  );
}
function homeCup() {
  const old = loadCup();
  if (old)
    showMenu(
      'saved',
      'Minibólidos',
      `Tienes un campeonato a medias en nivel ${levelName(old.level)}, con ${old.points[0]} puntos.`,
      `Seguir: carrera ${old.race + 1} de ${CUP_RACES}`,
      () => {
        game.cup = old;
        showShop();
      },
    );
  else
    showMenu(
      'home',
      'Minibólidos',
      `${CUP_RACES} circuitos al azar de los ${TRACKS.length}. Recoge llaves en la pista y mejora el coche entre carreras.`,
      'Empezar campeonato',
      () => pickCar('Empezar campeonato', beginCup),
    );
}
const beginCup = () => {
  game.cup = newCup();
  saveCup();
  startRace();
};
const beginRun = () => {
  game.run = newRun();
  startRace();
};
function homeRun() {
  const old = loadRun(),
    best = bestRun(),
    record = best ? ` Tu récord: ${best} de ${TRACKS.length} y ${written(bestPoints())} puntos.` : '';
  if (old)
    showMenu(
      'saved',
      'Minibólidos',
      `Tienes una eliminación a medias en nivel ${levelName(old.level)}, con ${written(old.points)} puntos.${record}`,
      `Seguir: circuito ${old.round + 1} de ${TRACKS.length}`,
      () => {
        game.run = old;
        startRace();
      },
    );
  else
    showMenu(
      'home',
      'Minibólidos',
      `Solo pasa el primero, y cada circuito trae un obstáculo más. Ganas puntos por ir en cabeza y sin salirte; salirte y el helicóptero restan.${record}`,
      'Empezar eliminación',
      () => pickCar('Empezar eliminación', beginRun),
    );
}
/* Elegir coche, antes de empezar en cualquier modo */
function pickCar(go, start) {
  showMenu('pick', 'Elige tu coche', '', go, start);
  setScene({ garage: true, t: 0 });
  showCar();
}
/* Barra de una mejora: puntos del coche, niveles comprados y huecos que aún se pueden llenar en el taller */
function pips(base, bought = 0) {
  const kinds = [...Array(base).fill('base'), ...COSTS.map((_, i) => (i < bought ? 'on' : ''))];
  return `<span class="pips" role="img" aria-label="${base + bought} de ${kinds.length}">${kinds.map(k => `<u class="${k}"></u>`).join('')}</span>`;
}
function showCar() {
  const { name, about, tone, base } = CARS[game.car];
  $('info').innerHTML = `<span style="color:${tone}">${name}.</span> ${about}`;
  $('stats').innerHTML = UPGRADES.map(([what], i) => `<dt>${what}</dt><dd>${pips(base[i])}</dd>`).join('');
  [...$('cars').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === game.car)));
}
/* Un circuito al azar que no sea el que se acaba de correr */
function anyTrack() {
  const other = Math.floor(Math.random() * (TRACKS.length - 1));
  return other < game.trackId ? other : other + 1;
}
export function startRace() {
  if (game.cup) loadTrack(game.cup.order[game.cup.race]);
  else if (game.run) loadTrack(game.run.order[game.run.round]);
  else if (game.random) loadTrack(anyTrack());
  else resetRace();
  game.track.me.human = true;
  game.state = 'race';
  game.count = START;
  lookAtMe();
  openTrack();
}
function resume() {
  game.paused = false;
  openTrack();
}
function openTrack() {
  setScene(null);
  $('menu').hidden = true;
  $('pads').hidden = $('hud').hidden = false;
}
// el coche mejorado del campeonato y los obstáculos de la eliminación tienen sus propios récords
const lapKey = () => (game.cup ? 'cuplap' : game.run ? 'runlap' : 'lap') + game.trackId;
export function finish() {
  const old = Number(store.get(lapKey())) || Infinity,
    pos = place(),
    order = ranking();
  if (game.bestLap < old) store.set(lapKey(), game.bestLap);
  if (game.cup) award(order);
  const points = game.run && addPoints(pos === 1),
    passed = game.run !== null && passRound(pos);
  game.track.me.human = false;
  clearInput();
  game.state = 'over';
  const record = game.bestLap < old ? 'Es tu nuevo récord.' : `Tu récord es ${fmt(old)}.`,
    times = `Mejor vuelta ${fmt(game.bestLap)}. ${record}`;
  const stamped = game.run !== null && !passed, // el sello de FAILED es solo para el eliminado
    lost = pos > 3 || stamped,
    scene = { pos, lost, stamped, car: game.track.me.car, order: order.map(c => c.car), t: 0 };
  setTimeout(() => {
    jingle(scene);
    if (game.cup) showCup(pos, times);
    else if (game.run) showRun(pos, passed, points);
    else showResult(pos, times);
    setScene(scene);
  }, 1900); // lo que se ve la bandera de cuadros
}
const headline = pos => (pos === 1 ? '¡Ganaste!' : `Has quedado ${pos}º`);
function showResult(pos, times) {
  showMenu('result', headline(pos), `Tiempo ${fmt(game.track.me.done)}. ${times}`, 'Otra carrera', startRace);
}
/* Puntos de la carrera, uno a uno, y el total de la eliminación */
function listPoints({ list, record }) {
  const rows = list.map(([what, points]) => `<li>${what}<b${points < 0 ? ' class="minus"' : ''}>${signed(points)}</b></li>`);
  rows.push(`<li>Total${record ? ': ¡récord!' : ''}<b>${written(game.run.points)} pt</b></li>`);
  $('points').innerHTML = rows.join('');
}
function showRun(pos, passed, points) {
  const done = game.run.round,
    total = TRACKS.length,
    level = `Dificultad ${levelName(game.run.level)}: puntos\u00a0×${String(LEVELS[game.run.level].points).replace('.', ',')}.`;
  listPoints(points);
  if (!passed)
    showMenu(
      'points',
      'Eliminado',
      `Has quedado ${pos}º y solo pasa el primero. Superados: ${done} de ${total}. ${level}`,
      'Empezar de nuevo',
      beginRun,
    );
  else if (done === total) showMenu('points', '¡Invicto!', `Has ganado en los ${total} circuitos. ${level}`, 'Empezar otra', beginRun);
  else
    showMenu(
      'points',
      '¡Pasas!',
      `Llevas ${done} de ${total}. ${TRACKS[game.run.order[done]].name} trae ${done === 1 ? 'un obstáculo' : `${done} obstáculos`}. ${level}`,
      'Siguiente circuito',
      startRace,
    );
}
function showCup(pos, times) {
  const order = standings(),
    final = 1 + order.findIndex(e => e.who === 0);
  $('table').innerHTML = order
    .map(
      (e, i) =>
        `<li class="${e.who ? '' : 'me'}" style="--c:${COLORS[carOf(e.who)]}">${i + 1}º <i></i>${e.who ? CARS[carOf(e.who)].name : 'Tú'}<b>${e.pts} pt</b><small>+${e.last}</small></li>`,
    )
    .join('');
  if (game.cup.race === CUP_RACES) {
    showMenu(
      'table',
      final === 1 ? '¡Campeón!' : `${final}º en la final`,
      `Campeonato en nivel ${levelName(game.cup.level)} terminado. ${times}`,
      'Nuevo campeonato',
      goHome,
    );
    return;
  }
  showMenu(
    'table',
    headline(pos),
    `Carrera ${game.cup.race} de ${CUP_RACES}. Llaves: ${game.track.me.keys} de la pista y ${KEYS_BONUS[pos - 1]} por tu puesto.`,
    'Ir al taller',
    showShop,
  );
}
/* Qué ha comprado un rival desde la última carrera */
function rivalNews({ keys, bought }, i) {
  const car = carOf(i + 1),
    list = bought.map(b => UPGRADES[b][0]).join(', '),
    saving = keys ? `Nada, ahorra ${keys} ${keys === 1 ? 'llave' : 'llaves'}` : 'Nada';
  return `<li style="--c:${COLORS[car]}"><i></i>${CARS[car].name}<span>${list || saving}</span></li>`;
}
export function showShop() {
  $('shop').innerHTML = UPGRADES.map(([name, what], i) => {
    const n = game.cup.up[i],
      cost = COSTS[n];
    return `<button data-i="${i}" ${cost <= game.cup.keys ? '' : 'disabled'}><span>${name}<small>${what}</small></span>${pips(CARS[carOf(0)].base[i], n)}<b>${cost ? `${cost} llaves` : 'Al máximo'}</b></button>`;
  }).join('');
  $('shopNews').innerHTML = '<li>Compras de los rivales:</li>' + game.cup.rivals.map(rivalNews).join('');
  showMenu(
    'shop',
    'Taller',
    `Tienes ${game.cup.keys} llaves. Carrera ${game.cup.race + 1} de ${CUP_RACES}.`,
    `Correr en ${TRACKS[game.cup.order[game.cup.race]].name}`,
    startRace,
  );
  const back = refund(game.cup);
  $('undo').hidden = back === 0;
  $('undo').querySelector('button').textContent = `Deshacer mejoras: +${back} llaves`;
}
function buy(i) {
  if (upgrade(i)) showShop();
}
export function pause() {
  if (game.state !== 'race' || game.paused) return;
  game.paused = true;
  clearInput();
  carSounds();
  if (game.cup) showMenu('pause', 'Pausa', 'Si sales, el campeonato se guarda y esta carrera se repite.', 'Seguir', resume);
  else if (game.run) showMenu('pause', 'Pausa', 'Si sales ahora, quedas eliminado.', 'Seguir', resume);
  else showMenu('pauseSingle', 'Pausa', 'Si cambias de circuito, empieza una carrera nueva.', 'Seguir', resume);
}
/* Botón Atrás de Android (lo llama MainActivity). false: no hay nada que cerrar y la app puede salir */
export function goBack() {
  if (game.state === 'race' && !game.paused) {
    pause();
    return true;
  }
  if ($('menu').hidden) return true; // la carrera acaba de terminar: el resultado está al salir
  if (game.state === 'menu' && $('leave').hidden) return false;
  goHome();
  return true;
}

/* Un dado: el circuito lo elige el juego */
const DICE =
  '<rect x="9" y="9" width="44" height="44" rx="9" fill="#fff6dc"/>' +
  [21, 31, 41].map(p => `<circle cx="${p}" cy="${p}" r="4.6" fill="#e3262e"/>`).join('') +
  [21, 41].map(p => `<circle cx="${p}" cy="${62 - p}" r="4.6" fill="#e3262e"/>`).join('');
export function buildTrackButtons() {
  const dice = `<button id="random" data-i="-1" aria-pressed="${game.random}"><svg viewBox="0 0 62 62" aria-hidden="true">${DICE}</svg>Al azar</button>`;
  $('tracks').innerHTML =
    dice +
    TRACKS.map(
      (t, i) =>
        `<button style="--c:${THEMES[t.theme].ground}" data-i="${i}" aria-pressed="${i === game.trackId}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><polygon points="${sampleTrack(
          t.pts,
        )
          .map(p => p.x.toFixed() + ',' + p.y.toFixed())
          .join(' ')}" fill="none" stroke="#1b1420" stroke-width="110" stroke-linejoin="round"/></svg>${t.name}</button>`,
    ).join('');
}
export function buildCarButtons() {
  $('cars').innerHTML = CARS.map(({ name }, i) => {
    const parts = carShape
      .map(([x, y, w, h, r, color]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color || COLORS[i]}"/>`)
      .join('');
    return `<button data-i="${i}"><svg viewBox="-24 -16 48 32" aria-hidden="true">${parts}</svg>${name}</button>`;
  }).join('');
}
/* El botón que se ha tocado dentro de un grupo, o null */
const buttonOf = e => /** @type {Element} */ (e.target).closest('button');
function markTrack() {
  const on = game.random ? '-1' : String(game.trackId);
  for (const b of $('tracks').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.i === on));
}
$('tracks').addEventListener('click', e => {
  const b = buttonOf(e);
  if (!b) return;
  game.random = b.dataset.i === '-1';
  store.set('random', game.random ? '1' : '');
  if (!game.random) store.set('track', b.dataset.i);
  goHome();
});
$('cars').addEventListener('click', e => {
  const b = buttonOf(e);
  if (!b) return;
  game.car = Number(b.dataset.i);
  store.set('car', game.car);
  showCar();
});
function segment(id, labels, current, pick) {
  $(id).innerHTML = labels.map((l, i) => `<button class="seg" data-i="${i}" aria-pressed="${i === current}">${l}</button>`).join('');
  $(id).addEventListener('click', e => {
    const b = buttonOf(e);
    if (!b) return;
    for (const x of $(id).children) x.setAttribute('aria-pressed', String(x === b));
    pick(Number(b.dataset.i));
  });
}
segment('modes', MODES, game.mode, i => {
  game.mode = i;
  store.set('mode', i);
  goHome();
});
segment(
  'levels',
  LEVELS.map(l => l.name),
  game.level,
  i => {
    game.level = i;
    store.set('level', i);
  },
);
$('quit').addEventListener('click', goHome);
$('go').addEventListener('click', () => onGo());
$('undo').addEventListener('click', e => {
  if (!buttonOf(e)) return;
  undoUpgrades();
  showShop();
});
$('shop').addEventListener('click', e => {
  const b = buttonOf(e);
  if (b) buy(Number(b.dataset.i));
});
/* «Empezar uno nuevo» borra lo guardado: el primer toque pregunta y el segundo, antes de 3 s, borra */
const SURE_MS = 3000;
let sureTimer = 0;
function askRestart(sure) {
  clearTimeout(sureTimer);
  const b = $('restart').querySelector('button');
  b.textContent = sure ? '¿Seguro? Toca otra vez' : 'Empezar uno nuevo';
  b.classList.toggle('sure', sure);
  if (sure) sureTimer = window.setTimeout(() => askRestart(false), SURE_MS);
}
$('restart').addEventListener('click', e => {
  if (!buttonOf(e)?.classList.contains('sure')) {
    if (buttonOf(e)) askRestart(true);
    return;
  }
  store.set(game.mode === 1 ? 'cup' : 'run', '');
  goHome();
});
$('pause').addEventListener('click', pause);

export function showOptions() {
  const right = store.get('side') === 'right' || $('pads').classList.contains('swap');
  $('pads').classList.toggle('swap', right);
  $('swap').textContent = `Flechas: ${right ? 'derecha' : 'izquierda'}`;
  $('sound').textContent = `Sonido: ${soundOn ? 'sí' : 'no'}`;
  $('sound').setAttribute('aria-pressed', String(soundOn));
  $('music').textContent = `Música: ${musicOn ? 'sí' : 'no'}`;
  $('music').setAttribute('aria-pressed', String(musicOn));
}
$('swap').addEventListener('click', () => {
  store.set('side', $('pads').classList.toggle('swap') ? 'right' : 'left');
  showOptions();
});
$('sound').addEventListener('click', () => {
  toggleSound();
  showOptions();
});
$('music').addEventListener('click', () => {
  toggleMusic();
  showOptions();
});
