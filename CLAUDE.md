# Bitácora de Minibólidos

## Cómo está hecho

- `src/index.html`: estructura y estilos. `src/game.js`: todo el juego (canvas, sin librerías).
- `tools/build.mjs`: une todo en `www/index.html`, con la letra dentro, para jugar sin conexión.
- `tools/android.sh`: genera `android/` con Capacitor (no se guarda en git) y copia lo de `mobile/`.
- `mobile/res/`: icono de la app (adaptable: fondo con la pista y, delante, coche y tornado).
- `tests/test_game.py`: pruebas en el navegador sobre `www/index.html`.
- `.github/workflows/android.yml`: pruebas y, si pasan, APK en Releases.

## Normas

- Un cambio está hecho si pasan `npm run build`, `npm run lint` y `npm test`.
- Cada fallo corregido lleva una prueba que antes fallaba. Complejidad máxima por función: 10.
- Los cambios visuales se enseñan en imagen antes de subirlos.
- Cada commit lleva una descripción de lo hecho y, si hace falta, se actualiza esta bitácora.

## Decisiones

- El juego es propio: no usa código, gráficos ni circuitos de Super Speed (MS-DOS), que solo es la inspiración.
- La física va a pasos fijos de 1/120 s, igual en cualquier móvil.
- `mobile/debug.keystore` es una clave de pruebas, no un secreto. Google Play necesitará otra, guardada en los secretos.

## Pendiente

- Ajustar giro, choques y dificultad después de probarlo en un móvil real.
- Guardar el campeonato al cerrar el juego.
- Más circuitos, mejoras del coche, música, y la vista desde dentro del coche.

## Historial

- 2026-12-26: primera versión: tres circuitos, choques con helicóptero, campeonato, dificultad y compilación del APK.
- 2026-12-26: icono propio en 3D: el tornado levanta el coche sobre la pista.
- 2026-12-26: la cruceta pasa a ser dos flechas de giro; gas y freno ya tienen sus botones.
