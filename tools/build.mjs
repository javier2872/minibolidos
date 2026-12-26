// Monta www/index.html: un solo archivo con el código y la letra dentro, para jugar sin conexión.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const FONT = 'node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';

function swap(html, pattern, text) {
  if (!pattern.test(html)) throw new Error(`No se encuentra en src/index.html: ${pattern}`);
  return html.replace(pattern, () => text);
}

const font = readFileSync(FONT).toString('base64');
// la letra no trae un «º» de verdad (pinta una «o»): ese signo se deja a la letra del sistema
const face = `<style>@font-face{unicode-range:U+20-B9,U+BB-FF;font-family:"Jersey 10";src:url(data:font/woff2;base64,${font}) format("woff2")}</style>`;
let html = readFileSync('src/index.html', 'utf8');
html = swap(html, /<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, face);
for (const file of ['tracks.js', 'game.js']) {
  html = swap(html, new RegExp(`<script src="${file}"></script>`), `<script>\n${readFileSync(`src/${file}`, 'utf8')}</script>`);
}
mkdirSync('www', { recursive: true });
writeFileSync('www/index.html', html);
console.log(`www/index.html: ${(html.length / 1024).toFixed(0)} KB`);
