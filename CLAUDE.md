# Bitácora de Minibólidos

## Cómo está hecho

- `src/index.html`: estructura y estilos. El código son módulos de JavaScript sin librerías, en `src/`:
  - Datos: `config` (constantes y precios), `tracks` (los 19 circuitos), `state` (partida en curso y ajustes guardados).
  - Reglas, sin pantalla (se prueban con Node): `track` (geometría y objetos), `cars`, `rivals`, `physics`, `cup` (campeonato y mejoras), `elimination`, `points` (puntos de la eliminación), `songs` (los 20 temas: acordes y melodías), `meter` (el compás, común a toda la música), `score` (los monta por partes) y `cumbia` (cómo se montan las cumbias).
  - Pantalla: `scenery` (decorado), `covers` (puentes y túneles), `night` (faros), `pen` (dibujo por bloques), `drivers` (los pilotos y su celebración), `sidecar` (el coche de perfil), `defeat` (el llanto), `garage` (donde se elige coche), `backdrop` (el circuito de frente), `stamp` (el sello), `signals` (semáforo y banderas de cuadros), `pickups` (lo que se ve al coger el turbo o una llave), `podium` (monta las escenas de detrás del panel), `render`, `menu`, `input`, `demo` (los mandos de muestra del menú), `audio` (cuándo suena cada efecto), `effects` (los efectos: motor, choques, helicóptero, última vuelta), `band` (instrumentos), `carband` (instrumentos hechos con sonidos de coche), `jungle` (instrumentos de la cumbia selvática), `music` (cuándo suena), `dom`. `main` lo une todo.
- Las reglas no importan nada de la pantalla: `main` les pasa los mandos (`game.control`), el aviso de final (`game.onFinish`) y el sonido (`game.onBeep`, pitidos; `game.onSound`, los sonidos de tu coche; `game.onPick`, alguien coge el turbo o una llave; `game.onPoints`, puntos ganados o perdidos). Lo comprueba `tests/unit/rules.test.mjs`.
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

- Eliminación: solo pasa el primero. El primer circuito va limpio (los obstáculos propios se quitan; quedan estrellas, saltos, puentes y túneles) y después hay tantos obstáculos como circuitos superados, mientras quepan: primero agua, barro y aceite; luego conos, tornados y agujeros (`EXTRAS` en `track`). Se guarda entre circuitos; salir en plena carrera es quedar eliminado.
- Puntos de la eliminación (`PRIZES` en `points`): ganar, cada vuelta en cabeza, cada vuelta limpia, las tres limpias y los obstáculos si se gana; todo por la dificultad (`points` en `LEVELS`). Salirse o estrellarse estropea solo esa vuelta; el piano no cuenta. Cada salida resta (`out`) y no vuelve a restar hasta pisar la pista; si te lleva el helicóptero, su resta (`lift`) sustituye a la de esa salida. El total puede ser negativo. Lo que se pierde sale en letras rojas con borde claro, sin cartel: sin el borde no se leen en el desierto. Los puntos no cambian quién pasa: solo el primero.
- Pantalla principal: la carrera de muestra enseña los mandos, que se encienden según conduce tu coche, con un recuadro de «Tutorial» entre las flechas y los pedales que dice la acción, una cada vez (`lessonOf` en `demo`: frenar, girar o acelerar, por ese orden). Ahí tu coche lleva su propio conductor (`teacherControl` en `rivals`), que pisa los pedales de una vez: `aiControl` toca el gas unas diez veces por segundo y casi nunca frena. Si encima del panel quedan menos de 92 px, no salen.
- «Al azar» en carrera suelta (`game.random`, casilla del dado): `startRace` sortea un circuito distinto del último y el marcador dice cuál ha tocado. No cambia el circuito elegido ni los otros modos.
- Puentes: dos cosas solo se tocan si están cerca también a lo largo de la pista (`sameLevel`); así el puente y lo de abajo no se mezclan. Túneles y puentes se transparentan a los 1,5 s de estar debajo.
- Noche: cada paisaje nocturno dice su oscuridad y, si las hay, cada cuánto van las farolas (`THEMES`, campo `night`).
- Los agujeros van en el exterior de las curvas y los rivales deben poder esquivarlos; lo comprueban las pruebas.

- Llaves: las coge cualquiera (`car.keys`); los rivales se desvían a por la que tengan delante y cobran por puesto como tú. Compran solos al acabar cada carrera (`spend` en `cup`): lo menos mejorado y, a igualdad, el punto flojo de su coche. Esas compras sustituyen a la mejora automática por carrera; `CUP_PACE` está ajustado para que su ritmo sea como antes. A los campeonatos guardados sin `rivals` se les calcula lo que habrían ganado.
- «Deshacer mejoras» del taller: devuelve solo lo comprado desde la última carrera (`bought` en el campeonato, que se guarda y se vacía en `award`). Solo sale si hay algo que deshacer, para no alargar la pantalla.
- Música: un tema de trance progresivo por circuito (`SONGS`, en el orden de `TRACKS`) y otro para el menú, sintetizados en directo; sin archivos de audio. 14 son propios y 5 adaptan clásicos de dominio público (Pachelbel, Vivaldi, Beethoven, Bach y Grieg); no se usan canciones con derechos. Todos van a 132 pulsos por minuto y el cambio espera al final del compás (`makeSequencer`), así que el ritmo no salta. En pausa suena apagada. Tiene su propio botón.
- Cumbia selvática y psicocumbia con trance en cinco circuitos: El Nudo, Cala Coral, Medianoche, La Vaguada y Bahía Larga; en los de campo, agua o noche, para que sorprenda y no canse. Sus instrumentos no se montan hasta que suena la primera, porque cuestan el doble de procesador que los demás.
- Efectos: sintetizados, sin archivos; solo suena lo que le pasa a tu coche. El motor lleva cuatro marchas (`pitchOf`) y necesita agudos: uno grave no se oye en el altavoz de un móvil. El motor va unos 10 dB por debajo de la música: tiene las mismas frecuencias y la tapaba. En carrera la música va algo más baja que en el menú y se aparta en los choques y en el aviso de última vuelta (`duck`).
- Los efectos pasan por un limitador (`makeLimiter`): con la música y el motor, un golpe se pasaba del máximo y crujía.
- Salida: baja un semáforo y enciende una roja por segundo; con las tres verdes se sale (`START` y `lampsAt`). Va entre el mapa y los coches en vertical, y arriba en horizontal, para no tapar la parrilla.
- Meta: en tu última vuelta hay una bandera de cuadros a cada lado de la línea; al cruzarla ondea una grande y el resultado espera 1,9 s para que se vea.
- Turbo y llave: la onda sale para cualquiera; el letrero («¡Turbo!», «+1») y el sonido, solo para ti, para no llenar la pantalla. Mientras dura el turbo, llama, rayas y estela; al acabarse suelta la presión (`vent`).
- El sonido se enciende al abrir (la app lo permite) y, si el navegador no deja, en el primer toque.
- La vista se queda desde arriba: se descarta la de dentro del coche.

- Seguridad: `tools/build.mjs` pone una política de seguridad de contenido (CSP) en `www/index.html`: solo se ejecutan los módulos de la app, así que en `src/` no valen `onclick="…"` ni código dentro de la página. Va dentro de `<head>` para no bloquear el puente de Capacitor.
- «Empezar uno nuevo» (campeonato o eliminación a medias) pide un segundo toque antes de 3 s (`askRestart` en `menu`), porque borra lo guardado.
- Tipos: TypeScript 7 activa el modo estricto si no se dice nada; `jsconfig.json` lo deja en `"strict": false`, el nivel de siempre. Activarlo pide anotar todas las funciones (829 avisos).

- Estilo único: las escenas de detrás del panel (garaje, podio y derrotas) se ven de frente, pero con las piezas de la carrera: bloques lisos de esquinas redondeadas, sin contorno, sombra suave y los colores de `config`. Se descartaron el dibujo con contorno negro, el 3D y la vista desde arriba para estas escenas.
- Pilotos: cuatro maniquíes de pruebas de choque: Topetazo (rojo), Pluma (azul), Muelles (amarillo) y Remiendos (morado). Piloto (1,75 m), coche y objetos van siempre a la misma escala dentro de cada escena; los del podio de detrás, solo un poco menores.
- El podio lleva el paisaje del circuito que se acaba de correr: cielo (`sky` en `THEMES`), árboles, arcén y asfalto. El primero levanta una copa de oro; el segundo y el tercero llevan medalla de plata y de cobre (`PRIZES` en `drivers`), y no hay champán. Los escalones son claros porque ningún piloto ni coche es de ese color.
- Coches (`CARS` en `config`): se elige antes de empezar en cualquier modo; los rivales llevan los otros tres (`carOf` en `cup`). `who` es el participante (0, tú) y `car`, el coche que lleva. Campeonato y eliminación guardan el suyo.
- Todos los coches suman 12 puntos y ninguno pasa de 3 en nada: los 4 niveles del taller se suman encima. Una prueba exige menos de un 3 % de diferencia entre ellos en los 19 circuitos.
- El coche de perfil (`sidecar`) es un prototipo de carreras de color liso, igual para todos. La franja de cuadros va en los bajos: en la puerta parecía un taxi. Su capó no puede cambiar de altura sin mover la derrota, porque el piloto se apoya en él.
- La dificultad solo cambia a los rivales: tu coche corre siempre a su ritmo.
- Escenas del final (`sceneFor` en `podium`): podio si se queda entre los tres primeros; el último llora con los otros tres celebrando detrás; el eliminado segundo o tercero llora solo, porque no puede estar a la vez en el podio.
- El sello de FAILED es solo para el eliminado (`scene.stamped`); en carrera suelta y campeonato, el último llora sin sello, sin golpe y sin temblor. Marca la puerta del coche. La goma está en la base, así que la apoya de frente: entra enseñándola (letras al revés), gira y aprieta. La marca va con fondo claro para leerse en los cuatro colores. Golpea en `STAMP_HIT` (`config`), que usan el dibujo y el sonido. Con «reducir movimiento» se ve una imagen fija con la marca puesta.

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
- 2026-12-28: se elige coche antes de empezar, en un garaje con su piloto, sus fotos y las herramientas; cada coche con sus puntos y margen para mejorar en el taller. Corregido: en carrera suelta y eliminación, tu coche iba un 10 % por debajo y la dificultad también te frenaba a ti.
- 2026-12-28: garaje, podio y derrotas redibujados con las piezas de la carrera, para que todo parezca el mismo juego; coche de perfil de competición y paisaje de cada circuito en el podio. Copa de oro y medallas de plata y cobre en lugar del champán; el sello de FAILED marca la puerta del coche que pierde.
- 2026-12-29: los rivales cogen llaves y mejoran su coche; la eliminación empieza con la pista limpia; un tema de música por circuito y otro para el menú, con sonidos de coche.
- 2026-12-29: sonidos de motor, derrape, golpe, choque, caída, helicóptero y última vuelta. Corregido: en la app no sonaba nada hasta tocar la pantalla.
- 2026-12-29: semáforo y sonidos en la salida, y banderas de cuadros en la meta. Corregido: los golpes crujían al coincidir con la música.
- 2026-12-29: cinco temas de cumbia selvática con guitarra, órgano, theremin y percusión; la gruta de Grieg pasa a El Cráter.
- 2026-12-29: efectos y sonidos al coger el turbo y las llaves.
- 2027-01-01: puntos en la eliminación, mandos de muestra en la pantalla principal y motor más bajo para que se oiga la música.
- 2027-01-01: botón en el taller para deshacer las mejoras recién compradas.
- 2027-01-01: la eliminación resta puntos por salirse y por el helicóptero; el tutorial del menú pisa el gas de una vez, enseña el freno y dice cada acción.
- 2027-01-01: recuadro de «Tutorial» entre los mandos del menú y circuito al azar en carrera suelta.
- 2027-01-01: el sello de FAILED sale solo en la eliminación.
