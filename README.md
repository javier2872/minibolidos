# Minibólidos

Juego de carreras arcade para móvil, visto desde arriba, al estilo de los juegos de PC de los 90. Código, circuitos y gráficos propios.

- 19 circuitos, uno con puentes y túneles y tres de noche (a oscuras, con luna llena y con farolas), tres rivales y tres niveles de dificultad
- Carrera suelta, campeonato de 9 circuitos al azar con taller de mejoras, o eliminación: solo pasa el primero
- Música original de trance progresivo
- Podio al terminar, y lágrimas si quedas cuarto
- Saltos, agujeros, conos, aceite, charcos, barro, tornados, turbos y un helicóptero que repone el coche tras un choque

## Instalar en el móvil

En **Releases → Latest**, descarga `minibolidos.apk` y ábrelo.

## Desarrollo

Necesita Node 24 y Python 3.

```bash
npm ci
npm run build      # monta www/
npm run lint
npm run format     # formato automático (Prettier); npm run format:check solo lo mira
npm run typecheck  # tipos (TypeScript, sin cambiar el código)
npm run test:unit  # reglas del juego, sin navegador
pip install -r tests/requirements.txt && python3 -m playwright install chromium
npm test
```
