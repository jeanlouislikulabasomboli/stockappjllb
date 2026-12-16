#!/usr/bin/env node
'use strict';
/**
 * Build StockLine : concatène src/styles.css + src/js/*.js dans src/template.html
 * et produit dist/index.html — UNE SEULE PAGE HTML autonome (aucune dépendance externe).
 * Copie aussi sw.js / manifest.webmanifest et génère les icônes PNG.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

fs.mkdirSync(DIST, { recursive: true });

const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');
const jsDir = path.join(SRC, 'js');
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
const js = jsFiles.map((f) => '/* ==== ' + f + ' ==== */\n' + fs.readFileSync(path.join(jsDir, f), 'utf8')).join('\n');

let template = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8');
template = template.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);

fs.writeFileSync(path.join(DIST, 'index.html'), template, 'utf8');
fs.copyFileSync(path.join(SRC, 'sw.js'), path.join(DIST, 'sw.js'));
fs.copyFileSync(path.join(SRC, 'manifest.webmanifest'), path.join(DIST, 'manifest.webmanifest'));

// icônes PWA (générées sans dépendance)
try { require('./make-icons.js')(DIST); } catch (e) { console.error('icônes:', e.message); }

const kb = (Buffer.byteLength(template, 'utf8') / 1024).toFixed(1);
console.log('dist/index.html ' + kb + ' kB (' + jsFiles.length + ' modules js)');
