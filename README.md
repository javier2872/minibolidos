# Minibólidos

Juego de carreras arcade para móvil, visto desde arriba, al estilo de los juegos de PC de los 90. Código, circuitos y gráficos propios.

- 15 circuitos en seis paisajes, tres rivales y tres niveles de dificultad
- Carrera suelta o campeonato de 9 circuitos al azar, con llaves para mejorar el coche en el taller
- Saltos, conos, aceite, charcos, barro, tornados, turbos y un helicóptero que repone el coche tras un choque

## Instalar en el móvil

En **Releases → Latest**, descarga `minibolidos.apk` y ábrelo.

## Desarrollo

Necesita Node 24 y Python 3.

```bash
npm ci
npm run build      # monta www/
npm run lint
npm run test:unit  # reglas del juego, sin navegador
pip install -r tests/requirements.txt && python3 -m playwright install chromium
npm test
```
