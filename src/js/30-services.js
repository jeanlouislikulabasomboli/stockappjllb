/* ============================================================
   StockLine — services : météo, géolocalisation, cloud Telegram, partage
   ============================================================ */
'use strict';

/* ------------------------------------------------------------ météo */
const WMO = {
  0: ['Ciel dégagé', 'Clear sky', 'clear'],
  1: ['Éclaircies', 'Mainly clear', 'clear'],
  2: ['Partiellement nuageux', 'Partly cloudy', 'cloud'],
  3: ['Couvert', 'Overcast', 'cloud'],
  45: ['Brouillard', 'Fog', 'fog'],
  48: ['Brouillard givrant', 'Rime fog', 'fog'],
  51: ['Bruine légère', 'Light drizzle', 'rain'],
  53: ['Bruine', 'Drizzle', 'rain'],
  55: ['Bruine dense', 'Dense drizzle', 'rain'],
  56: ['Bruine verglaçante', 'Freezing drizzle', 'rain'],
  57: ['Bruine verglaçante', 'Freezing drizzle', 'rain'],
  61: ['Pluie légère', 'Light rain', 'rain'],
  63: ['Pluie', 'Rain', 'rain'],
  65: ['Forte pluie', 'Heavy rain', 'rain'],
  66: ['Pluie verglaçante', 'Freezing rain', 'rain'],
  67: ['Pluie verglaçante', 'Freezing rain', 'rain'],
  71: ['Neige légère', 'Light snow', 'snow'],
  73: ['Neige', 'Snow', 'snow'],
  75: ['Forte neige', 'Heavy snow', 'snow'],
  77: ['Grains de neige', 'Snow grains', 'snow'],
  80: ['Averses', 'Rain showers', 'rain'],
  81: ['Averses', 'Rain showers', 'rain'],
  82: ['Fortes averses', 'Violent showers', 'rain'],
  85: ['Averses de neige', 'Snow showers', 'snow'],
  86: ['Averses de neige', 'Snow showers', 'snow'],
  95: ['Orage', 'Thunderstorm', 'storm'],
  96: ['Orage avec grêle', 'Thunderstorm with hail', 'storm'],
  99: ['Orage avec grêle', 'Thunderstorm with hail', 'storm'],
};
const Weather = {
  info(code) {
    const row = WMO[Number(code)];
    const fr = row ? row[0] : '—', en = row ? row[1] : '—', kind = row ? row[2] : 'cloud';
    return { label: LANG === 'fr' ? fr : en, kind: kind };
  },
  /** Phase de lune (0 = nouvelle, .5 = pleine) */
  moon(date) {
    const d = new Date(date || Date.now());
    const known = Date.UTC(2000, 0, 6, 18, 14);
    const days = (d.getTime() - known) / DAY_MS;
    const synodic = 29.530588853;
    let ph = ((days % synodic) + synodic) % synodic / synodic;
    let name, cls;
    if (ph < 0.03 || ph > 0.97) { name = LANG === 'fr' ? 'Nouvelle lune' : 'New moon'; cls = 'ph-new'; }
    else if (ph < 0.22) { name = LANG === 'fr' ? 'Premier croissant' : 'Waxing crescent'; cls = 'ph-c'; }
    else if (ph < 0.28) { name = LANG === 'fr' ? 'Premier quartier' : 'First quarter'; cls = 'ph-q1'; }
    else if (ph < 0.47) { name = LANG === 'fr' ? 'Lune gibbeuse' : 'Waxing gibbous'; cls = 'ph-g'; }
    else if (ph < 0.53) { name = LANG === 'fr' ? 'Pleine lune' : 'Full moon'; cls = 'ph-full'; }
    else if (ph < 0.72) { name = LANG === 'fr' ? 'Lune gibbeuse' : 'Waning gibbous'; cls = 'ph-g'; }
    else if (ph < 0.78) { name = LANG === 'fr' ? 'Dernier quartier' : 'Last quarter'; cls = 'ph-q3'; }
    else { name = LANG === 'fr' ? 'Dernier croissant' : 'Waning crescent'; cls = 'ph-c'; }
    return { phase: ph, name: name, cls: cls, illum: Math.round((1 - Math.cos(2 * Math.PI * ph)) / 2 * 100) };
  },
  async fetch(lat, lon) {
    const r = await fetch('/api/weather?lat=' + lat + '&lon=' + lon);
    const j = await r.json();
    if (!j.ok || !j.data || !j.data.current) throw new Error('weather');
    const c = j.data.current, daily = j.data.daily || {};
    const info = this.info(c.weather_code);
    return {
      tempC: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
      wind: c.wind_speed_10m, precip: c.precipitation, code: c.weather_code,
      isDay: c.is_day !== 0, label: info.label, kind: info.kind,
      tmax: (daily.temperature_2m_max || [])[0], tmin: (daily.temperature_2m_min || [])[0],
      sunrise: (daily.sunrise || [])[0], sunset: (daily.sunset || [])[0],
      at: Date.now(),
    };
  },
  /** Rendu animé (soleil/lune, nuages, pluie, neige, orage, brouillard) */
  anim(w) {
    const m = this.moon(w && w.at ? w.at : Date.now());
    if (!w) {
      return '<div class="wx"><div class="info"><div class="temp">—</div><div class="desc">' + esc(t('home.weather_none')) + '</div></div><div class="stage"></div></div>';
    }
    let st = '';
    if (w.kind === 'clear' && w.isDay) st += '<div class="wx-sun"></div>';
    if (w.kind === 'clear' && !w.isDay) {
      for (let i = 0; i < 16; i++) st += '<i class="wx-star" style="left:' + (5 + (i * 37) % 90) + '%;top:' + (6 + (i * 23) % 62) + '%;animation-delay:' + ((i % 7) * 0.33).toFixed(2) + 's"></i>';
      st += '<div class="wx-moon ' + m.cls + '"></div>';
    }
    if (w.kind === 'cloud' || w.kind === 'rain' || w.kind === 'storm' || w.kind === 'snow') {
      st += '<div class="wx-cloud" style="width:96px;height:44px;right:14px;top:14px"></div>' +
            '<div class="wx-cloud" style="width:64px;height:30px;right:84px;top:36px;opacity:.7;animation-delay:-6s"></div>';
      if (w.kind === 'cloud' && w.isDay) st += '<div class="wx-sun" style="right:52px;top:8px;width:34px;height:34px;opacity:.85"></div>';
    }
    if (w.kind === 'fog') st += '<div class="wx-fog"></div><div class="wx-cloud" style="width:110px;height:36px;right:20px;top:18px;opacity:.6"></div>';
    if (w.kind === 'rain') {
      st += '<div class="wx-rain">';
      for (let i = 0; i < 26; i++) st += '<i style="left:' + (2 + (i * 37) % 96) + '%;animation-duration:' + (0.6 + ((i * 7) % 5) / 10).toFixed(2) + 's;animation-delay:' + ((i * 13) % 10 / 10).toFixed(2) + 's"></i>';
      st += '</div>';
    }
    if (w.kind === 'snow') {
      st += '<div class="wx-snow">';
      for (let i = 0; i < 18; i++) st += '<i style="left:' + (3 + (i * 41) % 94) + '%;animation-duration:' + (3 + (i % 5)) + 's;animation-delay:' + ((i * 17) % 10 / 3).toFixed(2) + 's"></i>';
      st += '</div>';
    }
    if (w.kind === 'storm') {
      st += '<div class="wx-rain">';
      for (let i = 0; i < 20; i++) st += '<i style="left:' + (2 + (i * 41) % 96) + '%;animation-duration:' + (0.5 + (i % 4) / 10).toFixed(2) + 's"></i>';
      st += '</div><div class="wx-bolt"></div>';
    }
    return '<div class="wx"><div class="stage">' + st + '</div><div class="info">' +
      '<div class="temp">' + Math.round(w.tempC) + '°<small style="font-size:.72rem;font-weight:600">C</small></div>' +
      '<div class="desc">' + esc(w.label) + '</div>' +
      '<div class="zone">' + esc(w.zone || '') + (w.isDay ? '' : ' · ' + esc(m.name)) + '</div>' +
      '</div></div>';
  },
};

/* ------------------------------------------------------------ géolocalisation */
const Geo = {
  current() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('no geoloc'));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }),
        (e) => reject(new Error(e && e.message ? e.message : 'geoloc denied')),
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
      );
    });
  },
  async label(lat, lon) {
    const r = await fetch('/api/geocode?lat=' + lat + '&lon=' + lon + '&lang=' + encodeURIComponent(LANG));
    const j = await r.json();
    return (j && j.ok && j.label) ? j.label : '';
  },
  /** Position + météo + nom du lieu, mis en cache dans prefs.photo */
  async snapshot(opts) {
    const force = opts && opts.force;
    const cached = State.prefs.photo.weather;
    if (!force && cached && Date.now() - cached.at < 20 * 60 * 1000) return cached;
    const pos = await this.current();
    const [wx, lab] = await Promise.all([
      Weather.fetch(pos.lat, pos.lon).catch(() => null),
      this.label(pos.lat, pos.lon).catch(() => ''),
    ]);
    if (!wx) throw new Error('weather');
    wx.zone = State.prefs.photo.zone || lab || '';
    wx.autoZone = lab || '';
    wx.lat = pos.lat; wx.lon = pos.lon;
    State.prefs.photo.weather = wx;
    if (!State.prefs.photo.zone && lab) State.prefs.photo.zone = lab;
    savePrefs();
    return wx;
  },
};

/* ------------------------------------------------------------ Telegram (proxy) */
async function tgCall(method, params, file) {
  const token = State.db.integrations.telegram.token;
  const r = await fetch('/api/telegram', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token, method: method, params: params || {}, file: file || null }),
  });
  const j = await r.json().catch(() => ({ ok: false, description: 'reponse illisible' }));
  return j;
}

const Cloud = {
  cfg() { return State.db.integrations.telegram || {}; },
  enabled() { const c = this.cfg(); return !!(c.token && c.chatId); },
  _timer: null,
  status: 'off', // off | ok | err | busy
  setStatus(s) {
    this.status = s;
    const el = $('#sync-dot');
    if (el) {
      el.className = 'sync-dot ' + (s === 'ok' ? 'ok' : s === 'err' ? 'err' : s === 'busy' ? 'busy' : '');
      el.title = s === 'ok' ? t('app.cloud_ok') : s === 'err' ? t('app.cloud_err') : s === 'busy' ? t('app.cloud_busy') : t('app.cloud_off');
    }
  },
  schedule() {
    const c = this.cfg();
    if (!c.enabled && !c.autoPush) return;
    if (!this.enabled()) return;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => { this.push({ silent: true }).catch(() => {}); }, 6000);
  },
  async test() {
    const me = await tgCall('getMe', {});
    if (!me || !me.ok) throw new Error((me && me.description) || t('ig.tg_ko'));
    const c = this.cfg();
    if (c.chatId) {
      const ch = await tgCall('getChat', { chat_id: c.chatId });
      if (!ch || !ch.ok) throw new Error((ch && ch.description) || t('ig.tg_ko'));
      return { bot: me.result.username || me.result.first_name, chat: (ch.result && (ch.result.title || ch.result.username || ch.result.first_name)) || c.chatId };
    }
    return { bot: me.result.username || me.result.first_name, chat: null };
  },
  async allPhotoData() {
    const out = {};
    try {
      const db = await Photos.open();
      const pairs = await new Promise((res) => {
        const rq = db.transaction('p', 'readonly').objectStore('p').openCursor();
        const acc = [];
        rq.onsuccess = () => {
          const c = rq.result;
          if (c) { acc.push([c.key, c.value]); c.continue(); } else res(acc);
        };
        rq.onerror = () => res([]);
      });
      pairs.forEach(([k, v]) => { out[k] = v; });
    } catch (e) { /* ignore */ }
    Photos._mem.forEach((v, k) => { out[k] = v; });
    return out;
  },
  payload() {
    const db = JSON.parse(JSON.stringify(State.db));
    db.integrations = { telegram: { channelName: db.integrations.telegram.channelName || '' } };
    return { app: 'stockline', v: 1, ts: Date.now(), rev: db.rev, db: db };
  },
  async push(opts) {
    if (!this.enabled()) throw new Error(t('app.cloud_off'));
    this.setStatus('busy');
    try {
      const body = this.payload();
      const photos = await this.allPhotoData();
      const json = JSON.stringify({ meta: body, photos: photos });
      const cap = 'STOCKLINE-BACKUP v1 · ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' · rev ' + body.rev +
        ' · ' + Object.keys(photos).length + ' photos';
      const blob = new Blob([json], { type: 'application/json' });
      const dataUrl = await blobToDataUrl(blob);
      const res = await tgCall('sendDocument', {
        chat_id: this.cfg().chatId,
        caption: cap,
        disable_notification: true,
        message_thread_id: undefined,
      }, { name: 'stockline-backup.json', dataUrl: dataUrl, mime: 'application/json' });
      if (!res || !res.ok) throw new Error((res && res.description) || t('ig.tg_ko'));
      const msgId = res.result && res.result.message_id;
      if (msgId) await tgCall('pinChatMessage', { chat_id: this.cfg().chatId, message_id: msgId, disable_notification: true });
      State.db.meta.lastPushAt = new Date().toISOString();
      State.db.meta.cloudRev = body.rev;
      State.db.meta.cloudMsgId = msgId || null;
      saveDb({ noSync: true });
      this.setStatus('ok');
      if (!(opts && opts.silent)) toast(t('ig.tg_pushed'), 'ok');
      return { ok: true, rev: body.rev, photos: Object.keys(photos).length, size: json.length };
    } catch (e) {
      this.setStatus('err');
      throw e;
    }
  },
  /** Récupère la dernière sauvegarde reçue par le bot (message transféré ou envoyé au bot). */
  async pull() {
    this.setStatus('busy');
    try {
      const up = await tgCall('getUpdates', { limit: 100, allowed_updates: ['message', 'channel_post'] });
      if (!up || !up.ok) throw new Error((up && up.description) || t('ig.tg_ko'));
      let found = null;
      for (const u of up.result || []) {
        const m = u.message || u.channel_post;
        if (!m) continue;
        const doc = m.document || (m.photo && m.photo[m.photo.length - 1]);
        const cap = (m.caption || m.text || '');
        if (doc && /STOCKLINE-BACKUP/.test(cap)) {
          if (!found || m.message_id > found.message_id) found = { message_id: m.message_id, file_id: doc.file_id, caption: cap };
        }
      }
      if (!found) throw new Error(t('ig.tg_empty'));
      const f = await tgCall('getFile', { file_id: found.file_id });
      if (!f || !f.ok) throw new Error((f && f.description) || t('ig.tg_empty'));
      const url = '/api/telegram-file?token=' + encodeURIComponent(this.cfg().token) + '&path=' + encodeURIComponent(f.result.file_path);
      const r = await fetch(url);
      if (!r.ok) throw new Error(t('set.bad_file'));
      const data = await r.json();
      await this.importPayload(data);
      this.setStatus('ok');
      return { ok: true, rev: (data.meta && data.meta.db && data.meta.db.rev) || 0, photos: Object.keys(data.photos || {}).length };
    } catch (e) {
      this.setStatus('err');
      throw e;
    }
  },
  async importPayload(data) {
    if (!data || data.app !== 'stockline' || !data.meta || !data.meta.db) throw new Error(t('set.bad_file'));
    const incoming = data.meta.db;
    const merged = Object.assign(emptyDb(), incoming);
    // on conserve les réglages d'intégration locaux (secrets) mais on reprend le nom du canal
    merged.integrations = State.db.integrations;
    if (incoming.integrations && incoming.integrations.telegram && incoming.integrations.telegram.channelName) {
      merged.integrations.telegram.channelName = incoming.integrations.telegram.channelName;
    }
    merged.meta = Object.assign({}, incoming.meta || {}, { lastPullAt: new Date().toISOString() });
    State.db = merged;
    saveDb({ noSync: true });
    const ph = data.photos || {};
    for (const k of Object.keys(ph)) await Photos.put(k, ph[k]);
    if (typeof this._afterImport === 'function') this._afterImport();
    return merged;
  },
};
function blobToDataUrl(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error('blob'));
    r.readAsDataURL(blob);
  });
}

/* ------------------------------------------------------------ partage */
const Share = {
  channels: ['whatsapp', 'telegram', 'email'],

  /** Construit le message texte d'un mouvement. */
  movementText(mv) {
    const L = Model.lines(State.db, mv);
    const kindLbl = mv.kind === 'in' ? t('mv.in') : t('mv.out');
    const head = '[' + APP.name + '] ' + kindLbl + ' · ' + fmtDateShort(new Date(mv.ts)) + ' ' + fmtTime(new Date(mv.ts)).slice(0, 5);
    const lines = [];
    lines.push(head);
    lines.push((mv.kind === 'in' ? t('mv.from') : '•') + ' ' + Model.entName(State.db, mv.from));
    lines.push('→ ' + Model.entName(State.db, mv.to));
    if (mv.carrier) lines.push(t('mv.carrier') + ' : ' + mv.carrier);
    lines.push('');
    L.forEach((l) => lines.push('• ' + l.name + ' — ' + fmtNum(l.qty) + (l.unit ? ' ' + l.unit : '') + (l.zoneName ? ' (' + l.zoneName + ')' : '')));
    if (mv.note) { lines.push(''); lines.push(t('c.note') + ' : ' + mv.note); }
    return lines.join('\n');
  },
  reportText(title, subtitle) {
    return '[' + APP.name + '] ' + title + '\n' + subtitle;
  },

  /** Feuille de partage : canaux + contacts + envoi. payload = {text, photos:[refs], html, subject, csv} */
  open(payload) {
    const p = payload || { text: '' };
    const st = { ch: { whatsapp: false, telegram: false, email: false }, picked: {} };
    const contacts = State.db.contacts || [];
    const h = sheet({
      title: t('sh.title'),
      body: '<div id="sh-body"></div>',
      foot: '<button class="btn grow" data-sheet-close>' + esc(t('c.cancel')) + '</button>' +
            '<button class="btn btn-primary grow" data-sh="send">' + ico('send') + ' ' + esc(t('sh.send')) + '</button>',
    });
    const draw = () => {
      const rows = this.channels.map((c) => {
        const cfg = State.db.integrations[c === 'email' ? 'email' : c] || {};
        const ready = this.ready(c);
        const icon = c === 'whatsapp' ? 'whatsapp' : c === 'telegram' ? 'send' : 'mail';
        const name = c === 'whatsapp' ? 'WhatsApp' : c === 'telegram' ? 'Telegram' : 'E-mail';
        const list = contacts.filter((k) => this.contactSupports(k, c));
        return '<div class="card card-flat mb10" style="padding:11px">' +
          '<label class="row" style="cursor:pointer"><input type="checkbox" data-sh-ch="' + c + '" ' + (st.ch[c] ? 'checked' : '') + ' style="width:18px;height:18px">' +
          '<span class="bold grow">' + ico(icon) + ' ' + name + '</span>' +
          '<span class="chip ' + (ready ? 'chip-in' : '') + '">' + esc(ready ? t('c.ready') : (c === 'whatsapp' ? (cfg.mode === 'bridge' ? '' : 'wa.me') : (c === 'email' ? (State.db.integrations.email.apiKey ? '' : t('sh.mailto')) : ''))) + '</span></label>' +
          (st.ch[c] ? '<div style="margin-top:9px">' + (list.length
            ? list.map((k) => '<label class="row" style="padding:4px 0;cursor:pointer"><input type="checkbox" data-sh-ct="' + k.id + ':' + c + '" ' + (st.picked[c + k.id] ? 'checked' : '') + ' style="width:17px;height:17px">' +
                '<span class="grow" style="font-size:.84rem">' + esc(k.name) + '</span><span class="chip">' + esc(this.contactTarget(k, c)) + '</span></label>').join('')
            : '<div class="inline-note">' + esc(t('sh.no_contact')) + '</div>') +
            '<button class="btn btn-sm mt6" data-sh="addc:' + c + '">' + ico('plus') + ' ' + esc(t('sh.add_contact')) + '</button></div>' : '') +
          '</div>';
      }).join('');
      $('#sh-body', h.el).innerHTML = rows +
        '<div class="inline-note">' + esc(t('ig.secret_hint')) + '</div>' +
        '<div id="sh-res" class="mt10"></div>';
      void cfg;
    };
    draw();
    h.el.addEventListener('change', (e) => {
      const ch = e.target.dataset.shCh, ct = e.target.dataset.shCt;
      if (ch) { st.ch[ch] = e.target.checked; draw(); }
      if (ct) {
        const [id, c] = ct.split(':');
        st.picked[c + id] = e.target.checked;
      }
    });
    h.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-sh]');
      if (!b) return;
      if (b.dataset.sh === 'send') {
        const anyCh = this.channels.some((c) => st.ch[c]);
        if (!anyCh) { toast(t('sh.pick')); return; }
        const res = $('#sh-res', h.el);
        res.innerHTML = '<div class="muted small">' + esc(t('c.loading')) + '</div>';
        const jobs = [];
        this.channels.filter((c) => st.ch[c]).forEach((c) => {
          const targets = contacts.filter((k) => st.picked[c + k.id] && this.contactSupports(k, c));
          if (!targets.length) { jobs.push(Promise.resolve({ ch: c, ok: false, msg: t('sh.no_contact') })); return; }
          targets.forEach((k) => jobs.push(this.sendOne(c, k, p).then((r) => Object.assign({ ch: c, contact: k.name }, r))));
        });
        const out = await Promise.all(jobs);
        res.innerHTML = out.map((r) => '<div class="row-between" style="padding:4px 0;border-bottom:1px solid var(--line)">' +
          '<span class="small">' + esc(r.ch) + ' · ' + esc(r.contact || '') + '</span>' +
          '<span class="chip ' + (r.ok ? 'chip-in' : '') + '">' + esc(r.ok ? (r.note || t('sh.ok')) : (r.msg || t('sh.ko'))) + '</span></div>').join('');
      }
      if (b.dataset.sh && b.dataset.sh.indexOf('addc:') === 0) {
        const c = b.dataset.sh.slice(5);
        this.addContact(c).then((k) => { if (k) draw(); });
      }
    });
  },
  addContact(channel) {
    return new Promise((resolve) => {
      const h = sheet({
        title: t('sh.add_contact'),
        body: '<div class="col">' +
          '<div class="field"><label>' + esc(t('c.name')) + '</label><input class="input" id="ac-name" placeholder="' + esc(t('set.contact_ph')) + '"></div>' +
          '<div class="field"><label>' + esc(t('set.contact_target_ph')) + '</label><input class="input" id="ac-target" placeholder="' + esc(channel === 'email' ? 'nom@exemple.com' : channel === 'telegram' ? '@moncanal ou -1001234567890' : '+243812345678') + '"></div>' +
          '<div class="field"><label>' + esc(t('c.category')) + '</label><select class="select" id="ac-kind">' +
          '<option value="friend">' + esc(t('set.contact_friend')) + '</option><option value="group">' + esc(t('set.contact_group')) + '</option><option value="channel">' + esc(t('set.contact_channel')) + '</option></select></div>' +
          '</div>',
        foot: '<button class="btn grow" data-sheet-close>' + esc(t('c.cancel')) + '</button><button class="btn btn-primary grow" data-ac="save">' + esc(t('c.save')) + '</button>',
        onClose: () => resolve(null),
      });
      h.el.addEventListener('click', (e) => {
        if (!e.target.closest('[data-ac="save"]')) return;
        const name = $('#ac-name', h.el).value.trim();
        const target = $('#ac-target', h.el).value.trim();
        const kind = $('#ac-kind', h.el).value;
        if (!name || !target) { toast(t('mv.errors'), 'err'); return; }
        const k = { id: uid('k'), name: name, kind: kind, wa: '', tg: '', email: '', platforms: [] };
        this.setTarget(k, channel, target);
        commit((db) => { db.contacts.push(k); });
        h.close(); resolve(k);
      });
    });
  },
  setTarget(k, channel, target) {
    if (channel === 'whatsapp') { k.wa = target; if (k.platforms.indexOf('whatsapp') < 0) k.platforms.push('whatsapp'); }
    if (channel === 'telegram') { k.tg = target; if (k.platforms.indexOf('telegram') < 0) k.platforms.push('telegram'); }
    if (channel === 'email') { k.email = target; if (k.platforms.indexOf('email') < 0) k.platforms.push('email'); }
  },
  contactSupports(k, channel) {
    if (channel === 'whatsapp') return !!k.wa;
    if (channel === 'telegram') return !!k.tg;
    if (channel === 'email') return !!k.email;
    return false;
  },
  contactTarget(k, channel) {
    return channel === 'whatsapp' ? (k.wa || '') : channel === 'telegram' ? (k.tg || '') : (k.email || '');
  },
  ready(channel) {
    if (channel === 'email') return !!(State.db.integrations.email.apiKey || true);
    if (channel === 'whatsapp') return true;
    return !!(State.db.integrations.telegram.token);
  },

  /** Envoie un message sur un canal à un contact. */
  async sendOne(channel, contact, payload) {
    const photos = payload.photos || [];
    const text = payload.text || '';
    try {
      if (channel === 'whatsapp') return await this.sendWhatsapp(contact, text, photos, payload);
      if (channel === 'telegram') return await this.sendTelegram(contact, text, photos, payload);
      if (channel === 'email') return await this.sendEmail(contact, text, payload);
    } catch (e) {
      return { ok: false, msg: e && e.message ? e.message : t('sh.ko') };
    }
    return { ok: false, msg: t('sh.ko') };
  },

  async sendTelegram(contact, text, photos, payload) {
    const token = State.db.integrations.telegram.token;
    if (!token) return { ok: false, msg: t('ig.tg_ko') };
    const chat = String(contact.tg || '').trim();
    if (!chat) return { ok: false, msg: t('sh.ko') };
    if (photos.length) {
      let first = true;
      for (const ref of photos.slice(0, 10)) {
        const src = await Photos.get(ref.id);
        if (!src) continue;
        const r = await tgCall('sendPhoto', { chat_id: chat, caption: first ? text.slice(0, 1024) : '', parse_mode: 'HTML' }, { name: 'photo.jpg', dataUrl: src, mime: 'image/jpeg' });
        if (!r || !r.ok) return { ok: false, msg: (r && r.description) || t('sh.ko') };
        first = false;
      }
      if (!first) return { ok: true, note: t('sh.ok') };
    }
    if (payload.csv) {
      const r = await tgCall('sendDocument', { chat_id: chat, caption: text.slice(0, 1024) }, { name: payload.csvName || 'rapport.csv', dataUrl: 'data:text/csv;base64,' + btoa(unescape(encodeURIComponent(payload.csv))), mime: 'text/csv' });
      if (!r || !r.ok) return { ok: false, msg: (r && r.description) || t('sh.ko') };
      return { ok: true };
    }
    const r = await tgCall('sendMessage', { chat_id: chat, text: text.slice(0, 4000) });
    if (!r || !r.ok) return { ok: false, msg: (r && r.description) || t('sh.ko') };
    return { ok: true };
  },

  async sendWhatsapp(contact, text, photos, payload) {
    const phone = String(contact.wa || '').replace(/[^0-9]/g, '');
    const cfg = State.db.integrations.whatsapp || {};
    if (cfg.mode === 'bridge' && cfg.bridge) {
      const body = { bridge: cfg.bridge, phone: phone, message: text, images: [] };
      for (const ref of photos.slice(0, 10)) {
        const src = await Photos.get(ref.id);
        if (src) body.images.push(src);
      }
      const r = await fetch('/api/wa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({ ok: false }));
      if (!j.ok) return { ok: false, msg: j.error || t('ig.failed') };
      return { ok: true };
    }
    // 1) partage natif avec fichiers (mobile) 
    const files = [];
    for (const ref of photos.slice(0, 6)) {
      const src = await Photos.get(ref.id);
      if (!src) continue;
      try {
        const blob = await (await fetch(src)).blob();
        files.push(new File([blob], 'stockline-' + ref.id + '.jpg', { type: blob.type || 'image/jpeg' }));
      } catch (e) { /* ignore */ }
    }
    if (files.length && navigator.canShare && navigator.canShare({ files: files }) && navigator.share) {
      try {
        await navigator.share({ text: text, files: files });
        return { ok: true, note: t('sh.ok') };
      } catch (e) { /* l'utilisateur a annulé ou non supporté : repli */ }
    }
    if (!phone) return { ok: false, msg: t('sh.ko') };
    const url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text.slice(0, 1500));
    window.open(url, '_blank', 'noopener');
    return { ok: true, note: t('sh.link_opened') };
  },

  async sendEmail(contact, text, payload) {
    const em = State.db.integrations.email || {};
    const to = contact.email;
    if (!to) return { ok: false, msg: t('sh.ko') };
    if (!em.apiKey) {
      const subject = payload.subject || (APP.name + ' — ' + t('sh.title'));
      const url = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text.slice(0, 1800));
      window.location.href = url;
      return { ok: true, note: t('sh.mailto') };
    }
    const attachments = [];
    for (const ref of (payload.photos || []).slice(0, 8)) {
      const src = await Photos.get(ref.id);
      if (src) attachments.push({ filename: 'photo-' + ref.id + '.jpg', content: String(src).split(',')[1] });
    }
    if (payload.csv) attachments.push({ filename: payload.csvName || 'rapport.csv', content: btoa(unescape(encodeURIComponent(payload.csv))) });
    const html = '<div style="font-family:system-ui,Arial,sans-serif;font-size:14px">' +
      String(text).split('\n').map((l) => '<div>' + esc(l || ' ') + '</div>').join('') + '</div>';
    const r = await fetch('/api/email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: em.apiKey, from: em.from || undefined, to: to, subject: payload.subject || (APP.name + ' — ' + t('sh.title')), text: text, html: html, attachments: attachments }),
    });
    const j = await r.json().catch(() => ({ ok: false }));
    if (!j.ok) return { ok: false, msg: j.error || t('ig.failed') };
    return { ok: true };
  },
};
