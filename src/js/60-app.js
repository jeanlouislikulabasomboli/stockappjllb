/* ============================================================
   StockLine — coquille (rail, barre d'onglets, en-tête), thème, langue,
   routeur, jeu de démonstration, démarrage
   ============================================================ */
'use strict';

/* ------------------------------------------------------------ petites aides utilisées par les vues */
function fmtLong(ts) { return fmtDateShort(ts) + ' ' + fmtTime(ts).slice(0, 5); }

const ROUTES = {
  home: { icon: 'home', label: () => L('Accueil', 'Home'), sub: () => '' },
  journal: { icon: 'journal', label: () => L('Journal', 'Journal'), sub: () => L('Tous les mouvements', 'All movements') },
  stock: { icon: 'box', label: () => L('Stock', 'Stock'), sub: () => L('Par entité, par article', 'Per entity, per item') },
  report: { icon: 'chart', label: () => L('Rapports', 'Reports'), sub: () => L('Synthèse, chronologie, PDF', 'Summary, timeline, PDF') },
  settings: { icon: 'gear', label: () => L('Réglages', 'Settings'), sub: () => L('Langue, cloud, partage, contacts', 'Language, cloud, sharing, contacts') },
};
const TAB_ROUTES = ['home', 'journal', 'stock', 'report', 'settings'];

/* ------------------------------------------------------------ thème */
function applyTheme() {
  const pref = State.prefs.theme || 'auto';
  const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0e1512' : '#12905f');
}

/* ------------------------------------------------------------ langue */
function setLang(lang) {
  LANG = lang === 'en' ? 'en' : 'fr';
  State.prefs.lang = LANG;
  savePrefs();
  document.documentElement.setAttribute('lang', LANG);
  render();
}

/* ------------------------------------------------------------ navigation */
function go(route, opts) {
  const o = opts || {};
  if (!ROUTES[route] && route !== 'move') route = 'home';
  State.route = route;
  if (o.replace) history.replaceState(null, '', '#' + route);
  else if (location.hash !== '#' + route) history.replaceState(null, '', '#' + route);
  render();
  try { $('#view').scrollTop = 0; window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' }); } catch (e) { /* ignore */ }
}

/* ------------------------------------------------------------ coquille */
const Shell = {
  railHtml(active) {
    const item = (k, r) => '<a href="#' + k + '" data-go="' + k + '"' + (active === k ? ' aria-current="page"' : '') + '>' + ico(r.icon) + '<span>' + esc(r.label()) + '</span></a>';
    return '<div class="brand" aria-hidden="true">SL</div>' +
      TAB_ROUTES.slice(0, 4).map((k) => item(k, ROUTES[k])).join('') +
      '<div class="spacer"></div>' +
      item('settings', ROUTES.settings);
  },
  tabbarHtml(active) {
    return TAB_ROUTES.map((k) => {
      const r = ROUTES[k];
      return '<a href="#' + k + '" data-go="' + k + '"' + (active === k ? ' aria-current="page"' : '') + '>' + ico(r.icon) + '<span class="lbl">' + esc(r.label()) + '</span></a>';
    }).join('');
  },
  topbarHtml() {
    const route = State.route;
    const r = ROUTES[route];
    const title = route === 'move' ? (State.mv && State.mv.id ? L('Modifier le mouvement', 'Edit movement') : (State.mv && State.mv.kind === 'out' ? L('Nouvelle sortie', 'New out movement') : L('Nouvelle entrée', 'New in movement'))) : (r ? r.label() : APP.name);
    const sub = route === 'home' ? dateLine() : (r ? r.sub() : '');
    const status = (typeof Cloud !== 'undefined' && Cloud.enabled()) ? (Cloud.status || 'ok') : 'off';
    const cloudTip = status === 'ok' ? L('Cloud Telegram synchronisé', 'Telegram cloud in sync') : status === 'err' ? L('Cloud Telegram : en attente / erreur', 'Telegram cloud: pending / error') : status === 'busy' ? L('Envoi vers Telegram…', 'Pushing to Telegram…') : L('Stockage local (cloud non branché)', 'Local storage (cloud not linked)');
    return '<div class="tt"><h1>' + esc(title) + '</h1>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' +
      '<div class="acts">' +
        '<span class="sync-dot ' + esc(status === 'belt' ? '' : status) + '" id="sync-dot" title="' + esc(cloudTip) + '" role="img" aria-label="' + esc(cloudTip) + '"></span>' +
        (route !== 'settings' ? '<button class="btn btn-icon btn-ghost" data-h="lang" title="' + esc(L('Changer de langue', 'Switch language')) + '" aria-label="' + esc(L('Changer de langue', 'Switch language')) + '">' + ico('globe') + '</button>' : '') +
        '<button class="btn btn-icon btn-ghost" data-h="theme" title="' + esc(t('app.theme')) + '" aria-label="' + esc(t('app.theme')) + '">' + ico(State.prefs.theme === 'dark' ? 'moon' : 'sun') + '</button>' +
      '</div>';
  },
  paint() {
    const active = State.route === 'move' ? 'journal' : State.route;
    $('#rail').innerHTML = this.railHtml(active);
    $('#tabbar').innerHTML = this.tabbarHtml(active);
    $('#topbar').innerHTML = this.topbarHtml();
    const dot = $('#sync-dot');
    if (dot && typeof Cloud !== 'undefined') {
      const st = Cloud.enabled() ? (Cloud.status || 'ok') : 'off';
      dot.className = 'sync-dot ' + (st === 'off' ? '' : st);
    }
  },
};

function dateLine() {
  return dayName(new Date()) + ' ' + new Date().getFullYear();
}

/* ------------------------------------------------------------ rendu courant */
function render() {
  const route = State.route;
  Shell.paint();
  try {
    if (route === 'move') ViewMove.render();
    else if (route === 'journal') ViewJournal.render();
    else if (route === 'stock') ViewStock.render();
    else if (route === 'report') ViewReport.render();
    else if (route === 'settings') ViewSettings.render();
    else ViewHome.render();
  } catch (err) {
    console.error(err);
    $('#view').innerHTML = '<div class="card"><h2>' + esc(L('Une erreur est survenue', 'Something went wrong')) + '</h2>' +
      '<p class="tiny muted mt6">' + esc(String((err && err.message) || err)) + '</p>' +
      '<button class="btn btn-primary mt10" data-global="reload">' + esc(L('Recharger l’application', 'Reload the app')) + '</button></div>';
  }
  const v = $('#view');
  if (v) v.focus({ preventScroll: true });
}

/* ------------------------------------------------------------ jeu de démonstration */
function loadDemoData() {
  const db = State.db;
  const hasDemo = (db.entities || []).some((e) => e.demo);
  if (hasDemo) { toast(L('Le jeu de démonstration est déjà chargé.', 'The demo dataset is already loaded.'), 'warn'); return; }
  const now = Date.now();
  const H = 3600000, D = 86400000;
  commit((d) => {
    const ent = (name, self) => { const e = { id: uid('en'), name: name, self: !!self, demo: true }; d.entities.push(e); return e; };
    const depot = ent('Dépôt Central', true);
    const atelier = ent(L('Atelier A', 'Workshop A'), false);
    const chantier = ent(L('Chantier B', 'Site B'), false);
    const perte = ent(L('Pertes & casses', 'Losses & breakages'), false);
    const fournisseur = ent(L('Fournisseur Béton SARL', 'Concrete Supplier Ltd'), false);

    const cat = (name) => { const c = { id: uid('ca'), name: name, demo: true }; d.categories.push(c); return c; };
    const cMat = cat(L('Matériaux', 'Materials'));
    const cOut = cat(L('Outillage', 'Tools'));

    const zone = (name) => { const z = { id: uid('zo'), name: name, demo: true }; d.zones.push(z); return z; };
    const zA = zone('Zone A — étagère 1');
    const zB = zone('Zone B — cour');
    const zC = zone('Zone C — atelier');

    const art = (name, unit, cId, zId, code) => {
      const a = { id: uid('ar'), name: name, unit: unit, categoryId: cId, zoneId: zId, code: code, demo: true };
      d.articles.push(a); return a;
    };
    const ciment = art(L('Ciment CPJ 45', 'Cement CPJ 45'), 'sac', cMat.id, zA.id, 'CIM-045');
    const fer = art(L('Fer à béton 12 mm', 'Rebar 12 mm'), 'barre', cMat.id, zB.id, 'FER-012');
    const sable = art(L('Sable de rivière', 'River sand'), 'm³', cMat.id, zB.id, 'SAB-001');
    const pelle = art('Pelle', 'pcs', cOut.id, zC.id, 'OUT-010');
    const casque = art('Casque de chantier', 'pcs', cOut.id, zC.id, 'EPI-002');

    const mv = (kind, from, to, ts, lines, note, carrier) => {
      const rec = {
        id: uid('mv'), kind: kind, from: from.id || from, to: to.id || to, ts: ts,
        lines: lines, note: note || '', carrier: carrier || '', photos: [], demo: true,
      };
      d.movements.push(rec);
      return rec;
    };

    // approvisionnements
    mv('in', fournisseur, depot, now - 22 * D + 3 * H, [
      { articleId: ciment.id, qty: 400, unit: 'sac' },
      { articleId: fer.id, qty: 250, unit: 'barre' },
    ], L('Livraison n° 4021 — bon signé', 'Delivery #4021 — signed slip'), L('Chauffeur Kabila', 'Driver Kabila'));

    mv('in', fournisseur, depot, now - 20 * D + 2 * H, [
      { articleId: sable.id, qty: 60, unit: 'm³' },
      { articleId: pelle.id, qty: 12, unit: 'pcs' },
      { articleId: casque.id, qty: 40, unit: 'pcs' },
    ], L('Bon de livraison 4022', 'Delivery slip 4022'));

    // sorties vers les sites
    mv('out', depot, atelier, now - 15 * D + 5 * H, [
      { articleId: ciment.id, qty: 120, unit: 'sac' },
      { articleId: fer.id, qty: 80, unit: 'barre' },
    ], L('Pour la dalle du hall', 'For the hall slab'), L('Chef Atelier A', 'Head Workshop A'));

    mv('out', depot, chantier, now - 12 * D + 4 * H, [
      { articleId: ciment.id, qty: 90, unit: 'sac' },
      { articleId: sable.id, qty: 18, unit: 'm³' },
      { articleId: pelle.id, qty: 4, unit: 'pcs' },
    ], L('Commande chantier B', 'Site B order'), L('Chef Chantier B', 'Head Site B'));

    mv('out', depot, chantier, now - 6 * D + 3 * H, [
      { articleId: ciment.id, qty: 60, unit: 'sac' },
      { articleId: casque.id, qty: 15, unit: 'pcs' },
    ], L('Réassort chantier B', 'Site B restock'));

    // mouvement interne (entité vers elle-même)
    mv('out', depot, depot, now - 5 * D + 1 * H, [
      { articleId: fer.id, qty: 30, unit: 'barre' },
    ], L('Reclassement interne (même entité)', 'Internal reclassification (same entity)'));

    // retours (entrée vers le dépôt depuis une entité)
    mv('in', atelier, depot, now - 3 * D + 2 * H, [
      { articleId: casque.id, qty: 5, unit: 'pcs' },
    ], L('Retour de 5 casques neufs', 'Return of 5 new helmets'));

    // pertes (entité « Pertes & casses »)
    mv('out', chantier, perte, now - 2 * D + 5 * H, [
      { articleId: ciment.id, qty: 8, unit: 'sac' },
      { articleId: pelle.id, qty: 1, unit: 'pcs' },
    ], L('Sacs éventrés par la pluie', 'Bags torn by rain'), L('Gardien chantier', 'Site guard'));

    mv('out', atelier, chantier, now - 1 * D + 3 * H, [
      { articleId: fer.id, qty: 25, unit: 'barre' },
    ], L('Besoin urgent de fer', 'Urgent rebar need'));

    // aujourd'hui
    mv('out', depot, atelier, now - 3 * H, [
      { articleId: ciment.id, qty: 15, unit: 'sac' },
    ], L('Petit dépannage', 'Small fix job'));

    d.contacts.push(
      { id: uid('ct'), name: L('Jean Dubois (responsable dépôt)', 'Jean Dubois (warehouse lead)'), wa: '+243900000001', tg: '', email: 'jean@exemple.com' },
      { id: uid('ct'), name: L('Canal Équipe Chantier', 'Site Team Channel'), wa: '', tg: '@equipe_chantier', email: 'chantier@exemple.com' }
    );

    if (d.integrations && d.integrations.telegram) d.integrations.telegram.channelName = d.integrations.telegram.channelName || L('StockLine — dépôt', 'StockLine — warehouse');
    d.meta = d.meta || {};
    d.meta.demoLoadedAt = new Date().toISOString();
  });
  toast(L('Jeu de démonstration chargé', 'Demo dataset loaded'), 'ok');
}

/* ------------------------------------------------------------ événements globaux */
function globalClick(e) {
  // changement de langue dans la barre du haut
  const top = e.target.closest('#topbar [data-h]');
  if (top) {
    const a = top.dataset.h;
    if (a === 'lang') { setLang(LANG === 'fr' ? 'en' : 'fr'); return; }
    if (a === 'theme') {
      const order = ['auto', 'light', 'dark'];
      State.prefs.theme = order[(order.indexOf(State.prefs.theme || 'auto') + 1) % 3];
      savePrefs(); applyTheme(); Shell.paint();
      toast(t('app.theme') + ' : ' + (State.prefs.theme === 'auto' ? t('app.theme_auto') : State.prefs.theme === 'dark' ? t('app.theme_dark') : t('app.theme_light')), 'ok');
      return;
    }
  }
  const nav = e.target.closest('[data-go]');
  if (nav) { e.preventDefault(); go(nav.dataset.go); return; }
  if (e.target.closest('[data-global="reload"]')) { location.reload(); return; }
}

function globalChange(e) {
  // le routeur écoute le hash pour rester compatible Android (bouton retour)
}

function onHash() {
  const h = String(location.hash || '').replace(/^#\/?/, '');
  if (!h) return;
  const route = h.split('/')[0];
  if (route === 'move') return; // route transitoire, non persistée
  if (ROUTES[route] && route !== State.route) { State.route = route; render(); }
}

/* ------------------------------------------------------------ délégation d'événements */
function dispatchClick(e) {
  globalClick(e);
  if (e.defaultPrevented) return;
  const route = State.route;
  if (route === 'move') { ViewMove.onClick(e); return; }
  if (route === 'journal') { if (typeof ViewJournal.onClick === 'function') ViewJournal.onClick(e); return; }
  if (route === 'stock') { if (typeof ViewStock.onClick === 'function') ViewStock.onClick(e); return; }
  if (route === 'report') { if (typeof ViewReport.onClick === 'function') ViewReport.onClick(e); return; }
  if (route === 'settings') { if (typeof ViewSettings.onClick === 'function') ViewSettings.onClick(e); return; }
  if (typeof ViewHome.onClick === 'function') ViewHome.onClick(e);
}
function dispatchChange(e) {
  const route = State.route;
  if (route === 'move') { if (ViewMove.onChange) ViewMove.onChange(e); return; }
  if (route === 'journal') { if (ViewJournal.onChange) ViewJournal.onChange(e); return; }
  if (route === 'stock') { if (ViewStock.onChange) ViewStock.onChange(e); return; }
  if (route === 'report') { if (ViewReport.onChange) ViewReport.onChange(e); return; }
  if (route === 'settings') { if (ViewSettings.onChange) ViewSettings.onChange(e); return; }
  if (ViewHome.onChange) ViewHome.onChange(e);
}
function dispatchInput(e) {
  const route = State.route;
  if (route === 'move') { if (ViewMove.onInput) ViewMove.onInput(e); return; }
  if (route === 'journal') { if (ViewJournal.onInput) ViewJournal.onInput(e); return; }
  if (route === 'stock') { if (ViewStock.onInput) ViewStock.onInput(e); return; }
  if (route === 'report') { if (ViewReport.onInput) ViewReport.onInput(e); return; }
  if (ViewHome.onInput) ViewHome.onInput(e);
}

/* ------------------------------------------------------------ démarrage */
async function boot() {
  loadStore();
  applyTheme();
  document.documentElement.setAttribute('lang', LANG);
  try { await Photos.open(); } catch (e) { /* mode sans IndexedDB : photos en mémoire */ }

  const hashRoute = String(location.hash || '').replace(/^#\/?/, '').split('/')[0];
  State.route = ROUTES[hashRoute] ? hashRoute : 'home';

  // thème système
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = () => { if ((State.prefs.theme || 'auto') === 'auto') applyTheme(); };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
  }

  document.addEventListener('click', dispatchClick);
  document.addEventListener('change', dispatchChange);
  document.addEventListener('input', dispatchInput);
  window.addEventListener('hashchange', onHash);
  const tb = $('#topbar');
  window.addEventListener('scroll', () => {
    if (tb) tb.classList.toggle('scrolled', window.scrollY > 6);
  }, { passive: true });

  // service worker (PWA)
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  render();

  // cloud : récupération au démarrage si un autre appareil a poussé des données
  if (Cloud.enabled()) {
    try {
      Cloud.setStatus('ok');
      await Cloud.pull({ silent: true });
      render();
    } catch (e) { Cloud.setStatus('err'); }
    if (State.db.integrations.telegram.autoPush) Cloud.schedule();
  }
}

/* ------------------------------------------------------------ garde-fous de compatibilité */
function fmtLongSafe(ts) { return fmtDateTime(ts); }

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    boot().catch((err) => {
      console.error(err);
      const v = document.getElementById('view');
      if (v) v.innerHTML = '<div class="card"><h2>StockLine</h2><p class="tiny muted mt6">' + esc(String((err && err.message) || err)) + '</p></div>';
    });
  });
}
