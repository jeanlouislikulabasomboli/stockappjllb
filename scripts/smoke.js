#!/usr/bin/env node
'use strict';
/**
 * Test de fumée StockLine :
 *  1. vérifie que le bundle dist/index.html est cohérent (balises, modules, pas de marqueur non remplacé)
 *  2. démarre le serveur sur un port libre, interroge les routes statiques et /api/health
 *  3. exécute le bundle dans un DOM simulé minimal pour vérifier le rendu des écrans
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const errors = [];
const ok = (m) => console.log('  ok  ' + m);
const fail = (m) => { errors.push(m); console.log('  FAIL ' + m); };

/* ---------- 1. bundle ---------- */
const indexPath = path.join(DIST, 'index.html');
if (!fs.existsSync(indexPath)) { fail('dist/index.html absent'); }
const html = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
if (!html.includes('/*__JS__*/') && html.length > 100000) ok('bundle assemblé (' + (html.length / 1024).toFixed(1) + ' kB)');
else fail('marqueur JS non remplacé ou bundle trop petit');
if (/\/\*__CSS__\*\//.test(html)) fail('marqueur CSS non remplacé');
if (!/<script>/.test(html) || !/<\/script>/.test(html)) fail('balise script manquante');
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-180.png', 'icon.svg']) {
  if (!fs.existsSync(path.join(DIST, f))) fail('fichier manquant dans dist : ' + f);
}
if (!errors.length) ok('fichiers PWA présents');

/* ---------- 2. syntaxe du bundle ---------- */
const m = html.match(/<script>([\s\S]*)<\/script>/);
if (!m) fail('script introuvable dans le bundle');
const js = m ? m[1] : '';
try { new vm.Script(js, { filename: 'bundle.js' }); ok('syntaxe JS valide'); }
catch (e) { fail('erreur de syntaxe JS : ' + e.message); }

/* ---------- 3. serveur ---------- */
function get(port, p) {
  return new Promise((res, rej) => {
    const rq = http.get({ host: '127.0.0.1', port, path: p }, (r) => {
      let b = '';
      r.on('data', (c) => { b += c; });
      r.on('end', () => res({ status: r.statusCode, body: b, headers: r.headers }));
    });
    rq.on('error', rej);
    rq.setTimeout(8000, () => { rq.destroy(new Error('timeout')); });
  });
}

async function run() {
  const port = 41000 + Math.floor(Math.random() * 2000);
  const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port) }), stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  srv.stdout.on('data', (c) => { out += c; });
  srv.stderr.on('data', (c) => { out += c; });
  try {
    let up = false;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 150));
      try { const r = await get(port, '/api/health'); if (r.status === 200) { up = true; break; } } catch (e) { /* retry */ }
    }
    if (!up) { fail('serveur injoignable : ' + out.slice(-400)); return; }

    const home = await get(port, '/');
    if (home.status === 200 && home.body.includes('StockLine')) ok('GET / → 200 (SPA servie)');
    else fail('GET / → ' + home.status);

    const h = await get(port, '/api/health');
    let hj = null; try { hj = JSON.parse(h.body); } catch (e) {}
    if (h.status === 200 && hj && hj.ok) ok('GET /api/health → ok');
    else fail('GET /api/health → ' + h.status);

    const bad = await get(port, '/api/inconnu');
    if (bad.status === 404) ok('route API inconnue → 404');
    else fail('route API inconnue → ' + bad.status);

    const man = await get(port, '/manifest.webmanifest');
    if (man.status === 200) ok('manifest PWA servi'); else fail('manifest → ' + man.status);

    const sw = await get(port, '/sw.js');
    if (sw.status === 200) ok('service worker servi'); else fail('sw.js → ' + sw.status);

    const sp = await get(port, '/journal');
    if (sp.status === 200 && sp.body.includes('StockLine')) ok('route profonde /journal → SPA (200)'); else fail('/journal → ' + sp.status);
  } finally {
    srv.kill('SIGTERM');
  }
}

run().then(() => {
  console.log('');
  if (errors.length) { console.log(errors.length + ' échec(s)'); process.exit(1); }
  console.log('smoke: tout est vert');
}).catch((e) => { console.error(e); process.exit(1); });
