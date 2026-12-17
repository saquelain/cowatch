// Renders the extension's icons from an inline SVG with the pre-installed Chromium.
// node test/make-icons.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'extension', 'icons');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF5E7E"/><stop offset="1" stop-color="#7B5CFF"/></linearGradient></defs>
  <rect width="128" height="128" rx="28" fill="url(#g)"/>
  <rect x="22" y="34" width="84" height="56" rx="10" fill="none" stroke="#fff" stroke-width="9"/>
  <path d="M54 50 L78 62 L54 74 Z" fill="#fff"/>
  <path d="M48 104 h32" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
</svg>`;
const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: path.join(out, `icon-${size}.png`), omitBackground: true });
}
await browser.close();
console.log('icons written to', out);
