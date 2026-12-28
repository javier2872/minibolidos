# Bitácora de Minibólidos

## Cómo está hecho

- `src/index.html`: estructura y estilos. El código son módulos de JavaScript sin librerías, en `src/`:
  - Datos: `config` (constantes y precios), `tracks` (los 19 circuitos), `state` (partida en curso y ajustes guardados).
  - Reglas, sin pantalla (se prueban con Node): `track` (geometría y objetos), `cars`, `rivals`, `physics`, `cup` (campeonato y mejoras), `elimination`, `score` (partitura).
  - Pantalla: `scenery` (decorado), `covers` (puentes y túneles), `night` (faros), `pen` (dibujo con contorno), `drivers` (los pilotos y su celebración), `defeat` (el llanto), `stamp` (el sello), `podium` (monta las tres escenas del final), `render`, `menu`, `input`, `audio` (efectos), `band` (instrumentos), `music` (cuándo suena), `dom`. `main` lo une todo.
- Las reglas no importan nada de la pantalla: `main` les pasa los mandos (`game.control`), el aviso de final (`game.onFinish`) y el sonido (`game.onBeep`). Lo comprueba `tests/unit/rules.test.mjs`.
- `tools/build.mjs`: copia los módulos a `www/` y mete la letra en la página, para jugar sin conexión.
- `tools/android.sh`: genera `android/` con Capacitor (no se guarda en git) y copia lo de `mobile/`.
- `mobile/res/`: icono de la app (adaptable: fondo con la pista y, delante, coche y tornado).
- `tests/unit/`: reglas, con Node. `tests/test_game.py`: el juego en el navegador, con azar de semilla fija.
- `.github/workflows/android.yml`: pruebas y, si pasan, APK en Releases.

## Normas

- Un cambio está hecho si pasan `npm run build`, `npm run lint`, `npm run format:check`, `npm run typecheck` y `npm test`. Antes de subir, `npm run format`.
- Cada fallo corregido lleva una prueba que antes fallaba. Complejidad máxima por función: 10.
- Los cambios visuales se enseñan en imagen antes de subirlos.
- Cada commit lleva una descripción de lo hecho y, si hace falta, se actualiza esta bitácora.

## Decisiones

- El juego es propio: no usa código, gráficos ni circuitos de Super Speed (MS-DOS), que solo es la inspiración.
- La física va a pasos fijos de 1/120 s, igual en cualquier móvil.
- `mobile/debug.keystore` es una clave de pruebas, no un secreto. Google Play necesitará otra, guardada en los secretos.
- Campeonato: 9 circuitos al azar de los 19, ordenados de menos a más difícil. Se guarda tras cada carrera y cada compra; si se sale a media carrera, esa carrera se repite.
- Saltos: el vuelo dura siempre 0,42 s, así que para pasar el foso (100 px) hay que llegar a 238 px/s. El helicóptero deja el coche pasado el foso para que nadie se quede sin carrerilla.
- Los saltos van en recta y con al menos 14 puntos libres tras los conos; lo comprueba `test_tracks`.
- Los récords de carrera suelta, campeonato y eliminación van aparte, porque en el campeonato el coche está mejorado.
- Botón Atrás: `MainActivity` llama a `window.goBack()`; si devuelve false, la app pasa a segundo plano.
- Cada compilación publica su propia versión `v0.1.N`; nunca se borra la anterior.

- Eliminación: solo pasa el primero. Se suman tantos obstáculos como circuitos superados, mientras quepan. Se guarda entre circuitos; salir en plena carrera es quedar eliminado.
- Puentes: dos cosas solo se tocan si están cerca también a lo largo de la pista (`sameLevel`); así el puente y lo de abajo no se mezclan. Túneles y puentes se transparentan a los 1,5 s de estar debajo.
- Noche: cada paisaje nocturno dice su oscuridad y, si las hay, cada cuánto van las farolas (`THEMES`, campo `night`).
- Los agujeros van en el exterior de las curvas y los rivales deben poder esquivarlos; lo comprueban las pruebas.

- Música: trance progresivo original, sintetizado en directo; sin archivos de audio. Menús, versión tranquila; en pausa suena apagada. Tiene su propio botón.
- La vista se queda desde arriba: se descarta la de dentro del coche.

- Seguridad: `tools/build.mjs` pone una política de seguridad de contenido (CSP) en `www/index.html`: solo se ejecutan los módulos de la app, así que en `src/` no valen `onclick="…"` ni código dentro de la página. Va dentro de `<head>` para no bloquear el puente de Capacitor.
- «Empezar uno nuevo» (campeonato o eliminación a medias) pide un segundo toque antes de 3 s (`askRestart` en `menu`), porque borra lo guardado.
- Tipos: TypeScript 7 activa el modo estricto si no se dice nada; `jsconfig.json` lo deja en `"strict": false`, el nivel de siempre. Activarlo pide anotar todas las funciones (829 avisos).

- Pilotos: cuatro maniquíes de pruebas de choque, siempre en 2D plano (el 3D y las sombras se descartaron). Topetazo (rojo, el jugador), Pluma (azul), Muelles (amarillo) y Remiendos (morado). En la derrota, piloto y coche van a escala.
- Escenas del final (`sceneFor` en `podium`): podio si se queda entre los tres primeros; el último llora con los otros tres celebrando detrás; el eliminado segundo o tercero llora solo, porque no puede estar a la vez en el podio.
- El sello de FAILED golpea en `STAMP_HIT` (`config`), que usan el dibujo y el sonido. Con «reducir movimiento» se ve una imagen fija con la marca puesta.
- Brazos y piernas son un único contorno (`limb` en `pen`): con tramos solapados, la escena más cargada tardaba el doble en dibujarse.

## Pendiente

- Ajustar giro, choques y dificultad después de probarlo en un móvil real.
- Ajustar precios de las mejoras y ritmo de los rivales jugando campeonatos enteros.

## Historial

- 2026-12-26: primera versión: tres circuitos, choques con helicóptero, campeonato, dificultad y compilación del APK.
- 2026-12-26: icono propio en 3D: el tornado levanta el coche sobre la pista.
- 2026-12-26: la cruceta pasa a ser dos flechas de giro; gas y freno ya tienen sus botones.
- 2026-12-26: 15 circuitos con saltos y conos; campeonato de 9 carreras con llaves, taller de mejoras y guardado.
- 2026-12-26: revisión de código: récords falsos, cámara, signo º, llaves, sonido, botón Atrás y publicación; `game.js` dividido en módulos y pruebas unitarias.
- 2026-12-26: podio y llanto al terminar, modo eliminación, agujeros, circuito con puentes y túneles (El Nudo) y circuito de noche (Medianoche).
- 2026-12-26: dos circuitos nocturnos más: Luna Llena y Las Farolas.
- 2026-12-26: música de trance progresivo en menús y carreras.
- 2026-12-27: revisión de código: tiempos de 60 segundos, llaves y circuito del marcador al llegar, teclas en pausa; la física no conoce el sonido; CSP, Dependabot y APK sin depuración; formato automático (Prettier) y tipos (TypeScript, `jsconfig.json`).
- 2026-12-27: «Empezar uno nuevo» pregunta antes de borrar el campeonato o la eliminación a medias.
- 2026-12-28: TypeScript 7 (pull request 1 de Dependabot).
- 2026-12-28: los pilotos son maniquíes de pruebas; podio con saltos y champán, derrota llorando sobre el capó con el podio detrás, sello gigante de FAILED con su golpe.
