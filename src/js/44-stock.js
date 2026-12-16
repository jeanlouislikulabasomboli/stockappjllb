/* ============================================================
   StockLine — stock par entité & fiche article
   ============================================================ */
'use strict';

const ViewStock = {
  render() {
    const db = State.db, v = $('#view');
    const f = State.prefs.filters.stock;
    if (f.entity === '' && State.prefs.defaultEntityId) f.entity = State.prefs.defaultEntityId;
    const scopeId = f.entity || '';
    const stockMap = Model.stock(db, scopeId, null);
    const q = String(f.text || '').toLowerCase();
    const arts = (db.articles || []).filter((a) => {
      if (q && (a.name + ' ' + (a.code || '') + ' ' + (a.unit || '')).toLowerCase().indexOf(q) < 0) return false;
      if (f.categoryId && (a.categoryId || '') !== f.categoryId) return false;
      if (f.zoneId && (a.zoneId || '') !== f.zoneId) return false;
      return true;
    }).sort((a, b) => a.name.localeCompare(b.name));
    const rows = arts.map((a) => ({ a: a, qty: round3(stockMap.get(a.id) || 0) }));
    if (f.nonzero) rows_filter: {
      const keep = rows.filter((r) => Math.abs(r.qty) > 0.0005);
      rows.length = 0; keep.forEach((r) => rows.push(r));
    }
    const totalQty = rows.reduce((s, r) => s + r.qty, 0);

    v.innerHTML =
      '<div class="card mb10">' +
        '<div class="field"><label>' + esc(L('Stock de l’entité', 'Entity stock')) + '</label>' +
          '<select class="select" id="sf-ent">' + optEntities(db, scopeId, { none: false }) +
          '<option value="">' + esc(L('Toutes les entités (registre)', 'All entities (register)')) + '</option></select></div>' +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(L('Catégorie', 'Category')) + '</label><select class="select" id="sf-cat">' + optList(db.categories, f.categoryId, L('Toutes', 'All')) + '</select></div>' +
          '<div class="field"><label>' + esc(L('Zone', 'Zone')) + '</label><select class="select" id="sf-zone">' + optList(db.zones, f.zoneId, L('Toutes', 'All')) + '</select></div>' +
        '</div>' +
        '<div class="field mt10"><input class="input" id="sf-text" value="' + esc(f.text || '') + '" placeholder="' + esc(L('Rechercher un article…', 'Search an item…')) + '" inputmode="search"></div>' +
        '<label class="row gap4 mt10 small"><input type="checkbox" id="sf-nz"' + (f.nonzero ? ' checked' : '') + '> ' + esc(L('Masquer les soldes nuls', 'Hide zero balances')) + '</label>' +
      '</div>' +

      '<div class="card">' +
        '<div class="row-between mb6"><div class="section-title">' + esc(scopeId ? Model.entName(db, scopeId) : L('Registre global', 'Global register')) + '</div>' +
        '<span class="tiny muted">' + rows.length + ' ' + esc(L('articles', 'items')) + ' · ' + esc(fmtNum(totalQty)) + '</span></div>' +
        (rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
          '<th>' + esc(L('Article', 'Item')) + '</th><th>' + esc(L('Zone', 'Zone')) + '</th><th class="right">' + esc(L('Stock', 'Stock')) + '</th><th>' + esc(L('Unité', 'Unit')) + '</th>' +
          '</tr></thead><tbody>' +
          rows.map((r) => '<tr data-art="' + esc(r.a.id) + '" style="cursor:pointer">' +
            '<td><div class="truncate">' + esc(r.a.name) + '</div><div class="tiny faint">' + esc(Model.catName(db, r.a.categoryId) || '—') + '</div></td>' +
            '<td>' + esc(Model.zoneName(db, r.a.zoneId) || '—') + '</td>' +
            '<td class="num bold" style="color:' + (r.qty < 0 ? 'var(--danger)' : 'var(--text)') + '">' + esc(fmtNum(r.qty)) + '</td>' +
            '<td>' + esc(r.a.unit) + '</td></tr>').join('') +
          '</tbody></table></div>'
          : emptyBlock(L('Aucun article. Créez vos articles depuis un mouvement.', 'No item yet. Create items from a movement.'))) +
      '</div>' +
      '<div class="tiny faint center mt10">' + esc(L('Touchez un article pour sa fiche complète (ouverture, entrées, sorties, clôture, détenteurs).', 'Tap an item for its full card (opening, in, out, closing, holders).')) + '</div>';

    this._rows = rows;
  },

  onClick(e) {
    if (commonClick(e)) return;
    const tr = e.target.closest('[data-art]');
    if (tr) this.openCard(tr.dataset.art);
  },

  onChange(e) {
    const f = State.prefs.filters.stock;
    if (e.target.id === 'sf-ent') { f.entity = e.target.value; savePrefs(); this.render(); }
    else if (e.target.id === 'sf-cat') { f.categoryId = e.target.value; savePrefs(); this.render(); }
    else if (e.target.id === 'sf-zone') { f.zoneId = e.target.value; savePrefs(); this.render(); }
    else if (e.target.id === 'sf-nz') { f.nonzero = e.target.checked; savePrefs(); this.render(); }
  },

  onInput(e) {
    if (e.target.id === 'sf-text') {
      State.prefs.filters.stock.text = e.target.value;
      clearTimeout(this._tt);
      this._tt = setTimeout(() => {
        const pos = e.target.selectionStart;
        this.render();
        const el = $('#sf-text'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (err) {} }
      }, 280);
    }
  },

  /* ---------------- fiche article ---------------- */
  openCard(artId) {
    const db = State.db;
    const art = Model.art(db, artId);
    if (!art) return;
    const pc = State.prefs.filters.cardPeriod;
    const scope = State.prefs.filters.stock.entity || State.prefs.defaultEntityId || '';

    const h = sheet({
      title: art.name,
      size: 'tall',
      body: '<div id="card-body"></div>',
      foot: '<button class="btn btn-ghost" data-h="card-edit">' + ico('edit') + ' ' + esc(t('c.edit')) + '</button>' +
        '<button class="btn btn-ghost" data-h="card-full">' + ico('chart') + ' ' + esc(L('Rapport', 'Report')) + '</button>' +
        '<button class="btn btn-primary" data-h="card-close">' + esc(t('c.close')) + '</button>',
    });

    const draw = () => {
      const range = Period.range(pc);
      const chrono = Model.chrono(db, { cfg: { scope: scope, articleId: artId, grain: 'movement' }, range: range });
      const init = round3(Model.stock(db, scope, +range.from).get(artId) || 0);
      const inQ = chrono.totals.inQty, outQ = chrono.totals.outQty;
      const fin = round3(init + inQ - outQ);
      const a2 = Model.art(db, artId) || art;
      // détenteurs : soldes des autres entités vis-à-vis du périmètre
      const holders = [];
      if (scope) {
        const bal = new Map();
        for (const mv of db.movements || []) {
          if (mv.ts >= +range.to) continue;
          for (const l of mv.lines || []) {
            if (l.articleId !== artId) continue;
            if (mv.from === scope && mv.to !== scope) bal.set(mv.to, round3((bal.get(mv.to) || 0) + l.qty));
            if (mv.to === scope && mv.from !== scope) bal.set(mv.from, round3((bal.get(mv.from) || 0) - l.qty));
          }
        }
        const allStock = Model.stock(db, '', null);
        const perEnt = (eid) => {
          let s = 0;
          for (const mv of db.movements || []) {
            if (mv.ts >= Date.now() + DAY_MS) continue;
            void s;
          }
          return allStock;
        };
        void perEnt;
        bal.forEach((v, eid) => { if (Math.abs(v) > 0.0005) holders.push({ id: eid, qty: v }); });
        holders.sort((x, y) => Math.abs(y.qty) - Math.abs(x.qty));
      }
      const body = $('#card-body', h.el);
      if (!body) return;
      body.innerHTML =
        '<div class="tiny muted mb6">' + esc([Model.catName(db, a2.categoryId), Model.zoneName(db, a2.zoneId), a2.code].filter(Boolean).join(' · ') || L('Sans catégorie', 'No category')) + '</div>' +
        '<div class="card card-flat mb10">' + PeriodUI.html(pc, 'cp') +
        (scope ? '<div class="tiny muted mt6">' + esc(L('Périmètre', 'Scope')) + ' : ' + esc(Model.entName(db, scope)) + '</div>' : '<div class="tiny muted mt6">' + esc(L('Périmètre : toutes les entités', 'Scope: all entities')) + '</div>') +
        '</div>' +
        '<div class="row wrap gap14 mb10">' +
          '<div class="kpi"><div class="lbl">' + esc(L('Ouverture', 'Opening')) + '</div><div class="v">' + esc(fmtNum(init)) + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Entrées', 'In')) + '</div><div class="v" style="color:var(--in)">' + esc(fmtNum(inQ)) + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Sorties', 'Out')) + '</div><div class="v" style="color:var(--out)">' + esc(fmtNum(outQ)) + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Clôture', 'Closing')) + '</div><div class="v">' + esc(fmtNum(fin)) + ' <small class="tiny muted">' + esc(a2.unit || '') + '</small></div></div>' +
        '</div>' +
        (chrono.rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + esc(L('Date', 'Date')) + '</th><th>' + esc(L('Mouvement', 'Movement')) + '</th><th class="right">' + esc(L('Entrée', 'In')) + '</th><th class="right">' + esc(L('Sortie', 'Out')) + '</th><th class="right">' + esc(L('Reste', 'Left')) + '</th></tr></thead><tbody>' +
          chrono.rows.map((r) => '<tr><td class="nowrap tiny">' + esc(fmtDateShort(r.ts) + ' ' + fmtTime(r.ts)) + '</td>' +
            '<td class="truncate"><span class="tiny muted">' + esc(r.fromName + ' → ' + r.toName) + '</span>' + (r.note ? '<div class="tiny faint truncate">' + esc(r.note) + '</div>' : '') + '</td>' +
            '<td class="num" style="color:var(--in)">' + (r.kind === 'in' ? esc(fmtNum(r.qty)) : '') + '</td>' +
            '<td class="num" style="color:var(--out)">' + (r.kind === 'out' ? esc(fmtNum(r.qty)) : '') + '</td>' +
            '<td class="num bold">' + esc(fmtNum(r.after)) + '</td></tr>').join('') +
          '</tbody></table></div>' : emptyBlock(L('Aucun mouvement sur cette période.', 'No movement for this period.'))) +
        (holders.length ? '<div class="section-title mt16">' + esc(L('Qui en détient', 'Who holds some')) + '</div>' +
          '<div class="tbl-wrap mt6"><table class="tbl"><thead><tr><th>' + esc(L('Entité', 'Entity')) + '</th><th class="right">' + esc(L('Solde', 'Balance')) + '</th></tr></thead><tbody>' +
          holders.map((x) => '<tr><td>' + esc(Model.entName(db, x.id)) + '</td><td class="num bold">' + esc(fmtNum(x.qty)) + '</td></tr>').join('') +
          '</tbody></table></div>' : '') +
        (function () {
          const ph = [];
          (db.movements || []).forEach((mv) => {
            if ((mv.lines || []).some((l) => l.articleId === artId)) (mv.photos || []).forEach((p) => ph.push(p));
          });
          return ph.length ? '<div class="section-title mt16">' + esc(L('Photos liées', 'Related photos')) + '</div>' + photoThumbs(ph.slice(0, 12), true) : '';
        })();
      hydratePhotos(body);
    };
    draw();

    h.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-h]');
      if (b) {
        if (b.dataset.h === 'card-close') h.close();
        else if (b.dataset.h === 'card-full') {
          h.close();
          State.prefs.filters.report.articleId = artId;
          if (scope) State.prefs.filters.report.scope = scope;
          savePrefs(); go('report');
        } else if (b.dataset.h === 'card-edit') { h.close(); this.editArticle(artId); }
        return;
      }
      const p = e.target.closest('[data-photo]');
      if (p) PhotoView.open(p.dataset.photo);
    });
    h.el.addEventListener('change', (e) => {
      if (PeriodUI.apply(e.target, pc)) { savePrefs(); draw(); }
    });
  },

  editArticle(artId) {
    const db = State.db;
    const a = Model.art(db, artId);
    if (!a) return;
    const catOpts = (db.categories || []).slice().sort((x, y) => x.name.localeCompare(y.name)).map((c) => '<option value="' + c.id + '"' + (c.id === a.categoryId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') +
      '<option value="__new">+ ' + esc(L('Créer une catégorie', 'Create a category')) + '</option><option value="">' + esc(L('— Aucune —', '— None —')) + '</option>';
    const zoneOpts = (db.zones || []).slice().sort((x, y) => x.name.localeCompare(y.name)).map((c) => '<option value="' + c.id + '"' + (c.id === a.zoneId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') +
      '<option value="__new">+ ' + esc(L('Créer une zone', 'Create a zone')) + '</option><option value="">' + esc(L('— Aucune —', '— None —')) + '</option>';
    const h = sheet({
      title: L('Modifier l’article', 'Edit item'),
      body: '<div class="field"><label>' + esc(L('Nom', 'Name')) + '</label><input class="input" id="ea-name" value="' + esc(a.name) + '"></div>' +
        '<div class="grid grid2 mt10"><div class="field"><label>' + esc(L('Unité', 'Unit')) + '</label><input class="input" id="ea-unit" value="' + esc(a.unit || '') + '"></div>' +
        '<div class="field"><label>' + esc(L('Code', 'Code')) + '</label><input class="input" id="ea-code" value="' + esc(a.code || '') + '"></div></div>' +
        '<div class="grid grid2 mt10"><div class="field"><label>' + esc(L('Catégorie', 'Category')) + '</label><select class="select" id="ea-cat">' + catOpts + '</select></div>' +
        '<div class="field"><label>' + esc(L('Zone', 'Zone')) + '</label><select class="select" id="ea-zone">' + zoneOpts + '</select></div></div>',
      foot: '<button class="btn btn-ghost" data-e="cancel">' + esc(t('c.cancel')) + '</button><button class="btn btn-primary" data-e="ok">' + esc(t('c.save')) + '</button>',
    });
    const q = (s) => $(s, h.el);
    const newRef = (sel, label, ph, fn) => q(sel).addEventListener('change', async (e) => {
      if (e.target.value !== '__new') return;
      const name = await promptDlg(label, label, '', ph);
      if (name && name.trim()) { let id = ''; commit(() => { id = fn(db, name); }); e.target.insertAdjacentHTML('afterbegin', '<option value="' + id + '" selected>' + esc(name.trim()) + '</option>'); e.target.value = id; }
      else e.target.value = '';
    });
    newRef('#ea-cat', L('Nouvelle catégorie', 'New category'), L('Ex. Matériaux', 'e.g. Materials'), Model.ensureCategory);
    newRef('#ea-zone', L('Nouvelle zone', 'New zone'), L('Ex. Magasin A', 'e.g. Store A'), Model.ensureZone);
    h.el.addEventListener('click', (e) => {
      const x = e.target.closest('[data-e]');
      if (!x) return;
      if (x.dataset.e === 'cancel') { h.close(); return; }
      const name = q('#ea-name').value.trim();
      if (!name) return;
      commit(() => { a.name = name; a.unit = q('#ea-unit').value.trim(); a.code = q('#ea-code').value.trim(); a.categoryId = q('#ea-cat').value; a.zoneId = q('#ea-zone').value; });
      h.close();
      this.render();
      toast(t('c.saved'), 'ok');
    });
  },
};
