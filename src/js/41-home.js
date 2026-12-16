/* ============================================================
   StockLine — accueil
   ============================================================ */
'use strict';

const ViewHome = {
  render() {
    const db = State.db, v = $('#view');
    const rng = Period.range({ type: 'today' });
    const mvToday = (db.movements || []).filter((m) => m.ts >= +rng.from && m.ts < +rng.to);
    let qIn = 0, qOut = 0;
    mvToday.forEach((m) => Model.lines(db, m).forEach((l) => { if (m.kind === 'in') qIn += l.qty; else qOut += l.qty; }));
    const wx = State.prefs.photo.weather || null;
    const recent = (db.movements || []).slice().sort((a, b) => b.ts - a.ts).slice(0, 5);
    const fresh = (db.entities || []).length < 2 || !(db.articles || []).length;
    const nbEnt = (db.entities || []).length, nbArt = (db.articles || []).length;
    const nbMv = (db.movements || []).length;

    let h =
      '<div class="card mb10">' +
        '<div class="row-between">' +
          '<div><div class="tiny muted">' + esc(fmtDateLong(Date.now())) + '</div>' +
          '<div class="bold" style="font-size:1.05rem">' + esc(L('Aujourd’hui', 'Today')) + '</div></div>' +
          '<button class="btn btn-icon btn-ghost" data-h="wx" aria-label="' + esc(L('Actualiser la météo', 'Refresh weather')) + '">' + ico('refresh') + '</button>' +
        '</div>' +
        '<div class="row wrap gap14 mt10">' +
          '<div class="kpi"><div class="lbl">' + esc(L('Entrées', 'In')) + '</div><div class="v" style="color:var(--in)">' + esc(fmtNum(qIn)) + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Sorties', 'Out')) + '</div><div class="v" style="color:var(--out)">' + esc(fmtNum(qOut)) + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Mouvements', 'Movements')) + '</div><div class="v">' + esc(String(mvToday.length)) + '</div></div>' +
        '</div>' +
      '</div>' +

      '<div class="card mb10" id="home-wx">' + Weather.anim(wx) +
        '<button class="btn btn-ghost btn-sm btn-block mt10" data-h="wzone">' + ico('pin') + ' ' + esc(L('Définir ma zone & météo', 'Set my zone & weather')) + '</button>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="section-title">' + esc(L('Nouveau mouvement', 'New movement')) + '</div>' +
        '<div class="row gap14">' +
          '<button class="btn btn-primary btn-lg grow" data-h="kind" data-k="in">' + ico('in') + ' ' + esc(L('Entrée', 'In')) + '</button>' +
          '<button class="btn btn-ghost btn-lg grow" data-h="kind" data-k="out">' + ico('out') + ' ' + esc(L('Sortie', 'Out')) + '</button>' +
        '</div>' +
        '<div class="tiny muted mt6">' + esc(L('Un mouvement = un donneur, un receveur, autant d’articles que nécessaire.', 'One movement = one giver, one receiver, as many items as needed.')) + '</div>' +
      '</div>';

    if (fresh) {
      h += '<div class="card mb10">' +
        '<div class="section-title">' + esc(L('Pour commencer', 'Getting started')) + '</div>' +
        '<p class="small muted">' + esc(L('Créez vos entités (sites, dépôts, fournisseurs, « Perte »…) puis vos articles. Ou chargez un jeu d’essai pour voir l’application vivre.', 'Create your entities (sites, depots, suppliers, "Loss"…) then your items. Or load sample data to see the app in action.')) + '</p>' +
        '<button class="btn btn-primary btn-block mt10" data-h="demo">' + esc(L('Charger un jeu d’essai', 'Load sample data')) + '</button>' +
        '<button class="btn btn-ghost btn-block mt6" data-h="settings">' + ico('gear') + ' ' + esc(L('Configurer Telegram, WhatsApp, e-mail', 'Set up Telegram, WhatsApp, e-mail')) + '</button>' +
      '</div>';
    }

    h += '<div class="card">' +
      '<div class="row-between"><div class="section-title">' + esc(L('Derniers mouvements', 'Latest movements')) + '</div>' +
      '<button class="btn btn-sm btn-ghost" data-h="journal">' + esc(L('Tout voir', 'See all')) + '</button></div>' +
      (recent.length ? '<div class="list">' + recent.map(mvRow).join('') + '</div>' : emptyBlock(L('Aucun mouvement enregistré pour l’instant.', 'No movement recorded yet.'))) +
      '</div>' +
      '<div class="tiny faint center mt10">' + esc(L('Entités', 'Entities')) + ' ' + nbEnt + ' · ' + esc(L('Articles', 'Items')) + ' ' + nbArt + ' · ' + esc(L('Mouvements', 'Movements')) + ' ' + nbMv + '</div>';

    v.innerHTML = h;
    hydratePhotos(v);
  },

  async onClick(e) {
    if (commonClick(e)) return;
    const b = e.target.closest('[data-h]');
    if (!b) return;
    const a = b.dataset.h;
    if (a === 'kind') ViewMove.start(b.dataset.k);
    else if (a === 'journal') go('journal');
    else if (a === 'settings') go('settings');
    else if (a === 'demo') { loadDemoData(); go('home'); }
    else if (a === 'wx') { await ViewHome.refreshWeather(true); }
    else if (a === 'wzone') { await ViewHome.refreshWeather(false); }
  },

  async refreshWeather(force) {
    toast(L('Localisation et météo…', 'Locating and fetching weather…'));
    try {
      await Geo.snapshot({ force: force !== false });
      render();
      toast(L('Météo mise à jour', 'Weather updated'), 'ok');
    } catch (err) {
      // l'utilisateur peut nommer sa zone à la main
      const z = await promptDlg(L('Ma zone', 'My zone'), L('Nom du lieu (la position GPS est indisponible)', 'Place name (GPS is unavailable)'), State.prefs.photo.zone || '', L('Ex. Dépôt Kinshasa', 'e.g. Main depot'));
      if (z != null) {
        State.prefs.photo.zone = z.trim();
        if (State.prefs.photo.weather) State.prefs.photo.weather.zone = z.trim();
        savePrefs(); render();
      }
    }
  },
};
