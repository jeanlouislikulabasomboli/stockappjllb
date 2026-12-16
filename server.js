#!/usr/bin/env node
'use strict';
/**
 * StockLine server
 * - sert la SPA/PWA (dist/index.html, un seul fichier)
 * - expose des proxys pour les services qui refusent les appels navigateur (CORS) :
 *   Telegram Bot API, fichiers Telegram, Resend (email)
 * - relaie la meteo (Open-Meteo) et le geocodage inverse (BigDataCloud), gratuits et sans cle
 *
 * Aucun secret n'est stocke sur le serveur : chaque requete porte les identifiants
 * saisis par l'utilisateur dans l'application.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DIST = path.join(__dirname, 'dist');
const HOST = '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const TG_TOKEN_RE = /^[0-9]{3,}:[A-Za-z0-9_-]{20,}$/;
const TG_METHODS = new Set([
  'getMe', 'getChat', 'getChatMember', 'getChatAdministrators', 'getFile', 'getUpdates',
  'sendMessage', 'sendPhoto', 'sendDocument', 'pinChatMessage', 'unpinChatMessage',
  'setMyCommands', 'deleteMessage', 'editMessageText',
]);

function send(res, status, body, headers) {
  const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {});
  res.writeHead(status, h);
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 40 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('payload too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) { reject(new Error('invalid json')); }
    });
    req.on('error', reject);
  });
}

function dataUrlToBlob(dataUrl, fallbackMime) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(String(dataUrl || ''));
  if (!m) return null;
  const mime = m[1] || fallbackMime || 'application/octet-stream';
  const buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
  return new Blob([buf], { type: mime });
}

async function relayJson(url, options) {
  const r = await fetch(url, options);
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* non json */ }
  return { status: r.status, json, text };
}

/* ------------------------------------------------------------------ handlers */

async function apiHealth(res) {
  const built = fs.existsSync(path.join(DIST, 'index.html'));
  send(res, 200, { ok: true, app: 'stockline', built, time: new Date().toISOString() });
}

async function apiWeather(res, url) {
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  if (!isFinite(lat) || !isFinite(lon)) return send(res, 400, { ok: false, error: 'lat/lon requis' });
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(4) + '&longitude=' + lon.toFixed(4) +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,precipitation' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=1';
  const r = await relayJson(u);
  if (r.status !== 200 || !r.json) return send(res, 502, { ok: false, error: 'open-meteo indisponible' });
  send(res, 200, { ok: true, source: 'open-meteo', data: r.json });
}

async function apiGeocode(res, url) {
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const lang = (url.searchParams.get('lang') || 'fr').slice(0, 5);
  if (!isFinite(lat) || !isFinite(lon)) return send(res, 400, { ok: false, error: 'lat/lon requis' });
  const u = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat.toFixed(6) +
    '&longitude=' + lon.toFixed(6) + '&localityLanguage=' + encodeURIComponent(lang);
  const r = await relayJson(u);
  if (r.status !== 200 || !r.json) return send(res, 502, { ok: false, error: 'geocodage indisponible' });
  const d = r.json;
  const label = [d.locality || d.city || d.town || d.village, d.principalSubdivision, d.countryName]
    .filter(Boolean).join(', ');
  send(res, 200, { ok: true, source: 'bigdatacloud', label, raw: d });
}

async function apiTelegram(res, body) {
  const { token, method, params, file } = body || {};
  if (!TG_TOKEN_RE.test(String(token || ''))) return send(res, 400, { ok: false, error: 'Jeton de bot invalide.' });
  if (!TG_METHODS.has(method)) return send(res, 400, { ok: false, error: 'Methode non autorisee.' });
  const base = 'https://api.telegram.org/bot' + token + '/' + method;
  try {
    let r;
    if (file && (method === 'sendPhoto' || method === 'sendDocument')) {
      const blob = dataUrlToBlob(file.dataUrl, file.mime);
      if (!blob) return send(res, 400, { ok: false, error: 'Fichier illisible.' });
      const fd = new FormData();
      for (const [k, v] of Object.entries(params || {})) {
        if (v === undefined || v === null || v === '') continue;
        fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
      fd.append(method === 'sendPhoto' ? 'photo' : 'document', blob, file.name || 'fichier');
      r = await relayJson(base, { method: 'POST', body: fd });
    } else {
      r = await relayJson(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params || {}),
      });
    }
    const j = r.json || { ok: false, description: 'reponse illisible (' + r.status + ')' };
    send(res, r.status === 200 ? 200 : 200, j);
  } catch (e) {
    send(res, 502, { ok: false, description: 'Telegram injoignable: ' + e.message });
  }
}

async function apiTelegramFile(res, url) {
  const token = url.searchParams.get('token');
  const filePath = url.searchParams.get('path') || '';
  if (!TG_TOKEN_RE.test(String(token || ''))) return send(res, 400, { ok: false, error: 'jeton invalide' });
  if (!/^[A-Za-z0-9_\-./]{4,200}$/.test(filePath) || filePath.includes('..')) {
    return send(res, 400, { ok: false, error: 'chemin refuse' });
  }
  try {
    const r = await fetch('https://api.telegram.org/file/bot' + token + '/' + filePath);
    if (!r.ok) return send(res, 404, { ok: false, error: 'fichier introuvable' });
    const buf = Buffer.from(await r.arrayBuffer());
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'private, max-age=600' });
    res.end(buf);
  } catch (e) {
    send(res, 502, { ok: false, error: 'Telegram injoignable' });
  }
}

async function apiEmail(res, body) {
  const { apiKey, from, to, subject, text, html, attachments } = body || {};
  if (!apiKey || !/^re_[A-Za-z0-9_]+$/.test(apiKey)) {
    return send(res, 400, { ok: false, error: 'Cle API Resend manquante ou invalide.' });
  }
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!recipients.length) return send(res, 400, { ok: false, error: 'Aucun destinataire.' });
  const payload = {
    from: from || 'StockLine <onboarding@resend.dev>',
    to: recipients,
    subject: subject || 'StockLine',
    text: text || '',
    html: html || undefined,
  };
  if (Array.isArray(attachments) && attachments.length) payload.attachments = attachments;
  try {
    const r = await relayJson('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify(payload),
    });
    const j = r.json || {};
    send(res, 200, { ok: r.status === 200 || r.status === 201, id: j.id || null, error: j.message || (r.status >= 400 ? 'Envoi refuse (' + r.status + ')' : null) });
  } catch (e) {
    send(res, 502, { ok: false, error: 'Service email injoignable: ' + e.message });
  }
}

/* ------------------------------------------------------------ static assets */

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  if (rel === '' || rel === 'index.html') rel = 'index.html';
  const target = path.join(DIST, rel);
  if (!target.startsWith(DIST)) return send(res, 403, { ok: false, error: 'forbidden' });
  fs.stat(target, (err, st) => {
    if (err || !st.isFile()) {
      if (rel !== 'index.html' && !path.extname(rel)) {
        const shell = path.join(DIST, 'index.html');
        if (fs.existsSync(shell)) {
          res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
          return fs.createReadStream(shell).pipe(res);
        }
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404');
    }
    const ext = path.extname(target).toLowerCase();
    const isShell = ext === '.html';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isShell ? 'no-cache' : (ext === '.png' ? 'public, max-age=86400' : 'no-cache'),
    });
    fs.createReadStream(target).pipe(res);
  });
}

/* --------------------------------------------------------------- http server */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;

  if (p === '/api/health') return apiHealth(res);
  if (p === '/api/weather' && req.method === 'GET') return apiWeather(res, url).catch(() => send(res, 502, { ok: false }));
  if (p === '/api/geocode' && req.method === 'GET') return apiGeocode(res, url).catch(() => send(res, 502, { ok: false }));
  if (p === '/api/telegram-file' && req.method === 'GET') return apiTelegramFile(res, url).catch(() => send(res, 502, { ok: false }));
  if (req.method === 'POST' && (p === '/api/telegram' || p === '/api/email')) {
    let body;
    try { body = await readBody(req); } catch (e) { return send(res, 400, { ok: false, error: e.message }); }
    if (p === '/api/telegram') return apiTelegram(res, body);
    return apiEmail(res, body);
  }
  if (p === '/api' || p.startsWith('/api/')) return send(res, 404, { ok: false, error: 'route inconnue' });

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { ok: false, error: 'methode non supportee' });
  serveStatic(req, res, p);
});

server.listen(PORT, HOST, () => {
  console.log('StockLine pret sur http://' + HOST + ':' + PORT);
});
