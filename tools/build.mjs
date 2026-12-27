// Monta www/: la página con la letra dentro y los módulos de src/ tal cual, para jugar sin conexión.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const FONT = 'node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';

function swap(html, pattern, text) {
  if (!pattern.test(html)) throw new Error(`No se encuentra en src/index.html: ${pattern}`);
  return html.replace(pattern, () => text);
}

const font = readFileSync(FONT).toString('base64');
// la letra no trae un «º» de verdad (pinta una «o»): ese signo se deja a la letra del sistema
const face = `<style>@font-face{unicode-range:U+20-B9,U+BB-FF;font-family:"Jersey 10";src:url(data:font/woff2;base64,${font}) format("woff2")}</style>`;
let html = readFileSync('src/index.html', 'utf8');
// solo se ejecuta y se carga lo que trae la app. Dentro de <head> y no en una cabecera: el puente de
// Capacitor en un WebView antiguo se escribe justo antes, y así no le afecta
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'";
html = swap(html, /<meta charset="utf-8">/, `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
html = swap(html, /<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, face);
const modules = readdirSync('src').filter(f => f.endsWith('.js'));
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const file of modules) copyFileSync(`src/${file}`, `www/${file}`);
writeFileSync('www/index.html', html);
console.log(`www/: index.html y ${modules.length} módulos`);
