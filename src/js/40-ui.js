/* ============================================================
   StockLine — composants d'interface communs
   ============================================================ */
'use strict';

/** Libellé bilingue direct (évite toute clé i18n manquante dans les vues). */
const L = (fr, en) => (LANG === 'fr' ? fr : en);

/* ------------------------------------------------------------ sélecteur de période */
const PeriodUI = {
  types: ['today', 'day', 'week', 'month', 'year', 'range'],
  years() {
    const y = new Date().getFullYear();
    const out = [];
    for (let i = y + 1; i >= y - 6; i--) out.push(i);
    return out;
  },
  norm(cfg) {
    const d = Period.defaultCfg();
    const c = Object.assign({}, d, cfg || {});
    c.from = Object.assign({}, d.from, (cfg && cfg.from) || {});
    c.to = Object.assign({}, d.to, (cfg && cfg.to) || {});
    c.y = +c.y; c.m = +c.m; c.d = +c.d;
    c.from.y = +c.from.y; c.from.m = +c.from.m; c.from.d = +c.from.d;
    c.to.y = +c.to.y; c.to.m = +c.to.m; c.to.d = +c.to.d;
    const clamp = (o) => {
      const n = new Date(o.y, o.m + 1, 0).getDate();
      if (o.d > n) o.d = n;
      if (o.d < 1) o.d = 1;
      return o;
    };
    clamp(c); clamp(c.from); clamp(c.to);
    const ws = Period.weeksOfMonth(c.y, c.m);
    if (!c.w || !ws.some((w) => w.key === c.w)) c.w = ws[0] ? ws[0].key : d.w;
    return c;
  },
  html(cfg, pfx) {
    const c = this.norm(cfg);
    const p = pfx || 'pp';
    const sel = (k, val, opts) => '<select class="select" data-p="' + k + '" data-pfx="' + p + '">' +
      opts.map((o) => '<option value="' + esc(String(o[0])) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    const yOpts = this.years().map((y) => [y, String(y)]);
    const mOpts = MONTHS.map((m) => [m, monthName(m)]);
    const dOpts = (y, m) => {
      const n = new Date(y, m + 1, 0).getDate();
      const a = [];
      for (let i = 1; i <= n; i++) a.push([i, String(i)]);
      return a;
    };
    const wOpts = (y, m) => Period.weeksOfMonth(y, m).map((w) => [w.key, (L('Sem. ', 'Wk ') + w.n + ' · ' + w.start.getDate() + ' ' + monthName(w.start.getMonth(), true))]);

    let h = '<div class="field"><label>' + esc(L('Période', 'Period')) + '</label>' +
      sel('type', c.type, this.types.map((tp) => [tp, L(
        { today: 'Aujourd’hui', day: 'Jour', week: 'Semaine', month: 'Mois', year: 'Année', range: 'Intervalle' }[tp],
        { today: 'Today', day: 'Day', week: 'Week', month: 'Month', year: 'Year', range: 'Range' }[tp]
      )])) + '</div>';
    if (c.type === 'day') {
      h += '<div class="grid grid3 mt10">' + sel('y', c.y, yOpts) + sel('m', c.m, mOpts) + sel('d', c.d, dOpts(c.y, c.m)) + '</div>';
    } else if (c.type === 'week') {
      h += '<div class="grid grid3 mt10">' + sel('y', c.y, yOpts) + sel('m', c.m, mOpts) + sel('w', c.w, wOpts(c.y, c.m)) + '</div>';
    } else if (c.type === 'month') {
      h += '<div class="grid grid2 mt10">' + sel('y', c.y, yOpts) + sel('m', c.m, mOpts) + '</div>';
    } else if (c.type === 'year') {
      h += '<div class="grid mt10">' + sel('y', c.y, yOpts) + '</div>';
    } else if (c.type === 'range') {
      h += '<div class="tiny muted mt10 mb6">' + esc(L('Début', 'From')) + '</div>' +
        '<div class="grid grid3">' + sel('fy', c.from.y, yOpts) + sel('fm', c.from.m, mOpts) + sel('fd', c.from.d, dOpts(c.from.y, c.from.m)) + '</div>' +
        '<div class="tiny muted mt10 mb6">' + esc(L('Fin', 'To')) + '</div>' +
        '<div class="grid grid3">' + sel('ty', c.to.y, yOpts) + sel('tm', c.to.m, mOpts) + sel('td', c.to.d, dOpts(c.to.y, c.to.m)) + '</div>';
    }
    return h;
  },
  /** Utilise la délégation d'événements : root peut être réutilisé après re-rendu. */
  bind(root, cfg, onChange, pfx) {
    const p = pfx || 'pp';
    root.addEventListener('change', (e) => {
      const el = e.target.closest ? e.target.closest('[data-p]') : null;
      if (!el || (el.dataset.pfx || 'pp') !== p) return;
      const k = el.dataset.p, v = el.value;
      if (k === 'type') cfg.type = v;
      else if (k === 'y') cfg.y = +v;
      else if (k === 'm') { cfg.m = +v; cfg.d = 1; }
      else if (k === 'd') cfg.d = +v;
      else if (k === 'w') cfg.w = v;
      else if (k === 'fy') { cfg.from = cfg.from || {}; cfg.from.y = +v; }
      else if (k === 'fm') { cfg.from = cfg.from || {}; cfg.from.m = +v; cfg.from.d = 1; }
      else if (k === 'fd') { cfg.from = cfg.from || {}; cfg.from.d = +v; }
      else if (k === 'ty') { cfg.to = cfg.to || {}; cfg.to.y = +v; }
      else if (k === 'tm') { cfg.to = cfg.to || {}; cfg.to.m = +v; cfg.to.d = 1; }
      else if (k === 'td') { cfg.to = cfg.to || {}; cfg.to.d = +v; }
      const n = this.norm(cfg);
      Object.assign(cfg, n);
      if (typeof onChange === 'function') onChange(cfg);
    });
  },
};

/* ------------------------------------------------------------ export & impression */
function exportCSV(name, rows) {
  const body = rows.map((r) => r.map((c) => {
    const s = c == null ? '' : String(c);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(';')).join('\r\n');
  dlFile(name, new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }));
}

function printHTML(html) {
  const root = $('#print-root');
  if (!root) return;
  root.innerHTML = html;
  document.body.classList.add('printing');
  const clean = () => { root.innerHTML = ''; document.body.classList.remove('printing'); window.removeEventListener('afterprint', clean); };
  window.addEventListener('afterprint', clean);
  setTimeout(() => { window.print(); }, 60);
  setTimeout(clean, 60000);
}

/* ------------------------------------------------------------ petits blocs HTML */
function optEntities(db, selected, opts) {
  const o = opts || {};
  const none = o.none === false ? '' : '<option value="">' + esc(o.noneLabel || L('— Aucune —', '— None —')) + '</option>';
  return none + (db.entities || []).slice().sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => '<option value="' + e.id + '"' + (e.id === selected ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('');
}
function optArticles(db, selected, noneLabel) {
  return '<option value="">' + esc(noneLabel || L('Tous les articles', 'All items')) + '</option>' +
    (db.articles || []).slice().sort((a, b) => a.name.localeCompare(b.name))
      .map((a) => '<option value="' + a.id + '"' + (a.id === selected ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('');
}
function optList(list, selected, noneLabel) {
  return '<option value="">' + esc(noneLabel || L('Tous', 'All')) + '</option>' +
    (list || []).slice().sort((a, b) => a.name.localeCompare(b.name))
      .map((a) => '<option value="' + a.id + '"' + (a.id === selected ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('');
}
function emptyBlock(text) {
  return '<div class="empty">' + esc(text) + '</div>';
}

/* ------------------------------------------------------------ photo miniature */
function photoThumbs(photos, big) {
  if (!photos || !photos.length) return '';
  return '<div class="ph-grid' + (big ? '' : ' mt10') + '">' + photos.map((p, i) =>
    '<div class="ph-item" data-photo="' + esc(p.id) + '"><img alt="" data-photo-src="' + esc(p.id) + '">' +
    (p.kind === 'scan' ? '<div class="tag">' + esc(L('Scan', 'Scan')) + '</div>' : '') +
    '</div>').join('') + '</div>';
}
