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
html = swap(html, /<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, face);
const modules = readdirSync('src').filter(f => f.endsWith('.js'));
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const file of modules) copyFileSync(`src/${file}`, `www/${file}`);
writeFileSync('www/index.html', html);
console.log(`www/: index.html y ${modules.length} módulos`);
