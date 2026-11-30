// Baut die geschützte Fassung von Heatpilot für GitHub Pages.
//
// 1. Fügt index.html, CSS, JavaScript und Schriften zu einer einzigen HTML-Seite zusammen.
// 2. Verschlüsselt diese Seite mit AES-256-GCM. Der Schlüssel wird mit PBKDF2-SHA-256
//    (310.000 Runden, zufälliges Salz) aus dem Zugangs-Token abgeleitet.
// 3. Schreibt dist/index.html: eine kleine Entsperrseite, die nur den verschlüsselten Inhalt
//    enthält. Ohne Token ist die Rechenseite darin nicht lesbar.
//
// Aufruf: HEATPILOT_TOKEN=... node tools/encrypt.mjs
// Das Token steht nie im Repository; im Workflow kommt es aus dem GitHub-Secret HEATPILOT_TOKEN.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const token = (process.env.HEATPILOT_TOKEN || '').trim();
if (token.length < 16) {
  console.error('HEATPILOT_TOKEN fehlt oder ist kürzer als 16 Zeichen. Abbruch, es wird nichts veröffentlicht.');
  process.exit(1);
}

const ITERATIONS = 310000;
const read = (p) => readFileSync(join(root, p), 'utf8');

// Seite zusammenfügen
let css = read('assets/heatpilot.css').replace(/url\("(fonts\/[^"]+)"\)/g, (_, f) =>
  `url("data:font/woff2;base64,${readFileSync(join(root, 'assets', f)).toString('base64')}")`);
const js = read('assets/heatpilot.js');
let html = read('index.html');
const cssTag = '<link rel="stylesheet" href="assets/heatpilot.css">';
const jsTag = '<script src="assets/heatpilot.js"></script>';
if (!html.includes(cssTag) || !html.includes(jsTag)) {
  console.error('index.html: Verweis auf CSS oder JavaScript nicht gefunden.');
  process.exit(1);
}
html = html.replace(cssTag, () => `<style>\n${css}\n</style>`)
           .replace(jsTag, () => `<script>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`);

// Verschlüsseln
const enc = new TextEncoder();
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', enc.encode(token), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
  base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(html)));
const b64 = (u8) => Buffer.from(u8).toString('base64');
const payload = JSON.stringify({ v: 1, it: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(cipher) });

const loader = read('tools/loader.html').replace('__PAYLOAD__', () => payload);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), loader);
writeFileSync(join(root, 'dist/.nojekyll'), '');
writeFileSync(join(root, 'dist/robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`dist/index.html geschrieben (${Math.round(loader.length / 1024)} KB, verschlüsselt).`);
