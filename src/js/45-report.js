/* ============================================================
   StockLine — rapports : synthèse, chronologie, filtres, colonnes, export
   ============================================================ */
'use strict';

const CHRONO_DEF = {
  order: ['date', 'article', 'unit', 'category', 'zone', 'parties', 'in', 'out', 'after', 'note'],
  hidden: ['unit', 'category', 'zone'],
};
function chronoLabel(k) {
  const m = {
    date: L('Date & heure', 'Date & time'), article: L('Article', 'Item'), unit: L('Unité', 'Unit'),
    category: L('Catégorie', 'Category'), zone: L('Zone', 'Zone'), parties: L('De → à', 'From → to'),
    in: L('Entrée', 'In'), out: L('Sortie', 'Out'), after: L('Stock après', 'Stock after'), note: L('Observation', 'Note'),
  };
  return m[k] || k;
}
function grainLabel(g) {
  return ({ movement: L('Chaque fait', 'Each entry'), day: L('Par jour', 'Per day'), week: L('Par semaine', 'Per week'), month: L('Par mois', 'Per month') }[g]) || g;
}

const ViewReport = {
  ensure(cfg) {
    cfg.period = PeriodUI.norm(cfg.period);
    cfg.type = cfg.type === 'chrono' ? 'chrono' : 'synth';
    cfg.grain = ['movement', 'day', 'week', 'month'].indexOf(cfg.grain) >= 0 ? cfg.grain : 'movement';
    if (!cfg.cols || !Array.isArray(cfg.cols.order)) cfg.cols = { order: Model.COL_DEFAULT.order.slice(), hidden: Model.COL_DEFAULT.hidden.slice() };
    Model.COL_DEFAULT.order.forEach((k) => { if (cfg.cols.order.indexOf(k) < 0) cfg.cols.order.push(k); });
    if (!Array.isArray(cfg.cols.hidden)) cfg.cols.hidden = [];
    if (!cfg.chronoCols || !Array.isArray(cfg.chronoCols.order)) cfg.chronoCols = { order: CHRONO_DEF.order.slice(), hidden: CHRONO_DEF.hidden.slice() };
    CHRONO_DEF.order.forEach((k) => { if (cfg.chronoCols.order.indexOf(k) < 0) cfg.chronoCols.order.push(k); });
    if (!Array.isArray(cfg.chronoCols.hidden)) cfg.chronoCols.hidden = [];
    return cfg;
  },

  compute(cfg) {
    const range = Period.range(cfg.period);
    if (cfg.type === 'chrono') return { range, chrono: Model.chrono(State.db, { cfg, range }) };
    return { range, synth: Model.synth(State.db, { cfg, range, columns: cfg.cols }) };
  },

  title(cfg, out) {
    const res = out.chrono || out.synth;
    const sc = res.scope && res.scope.id ? res.scope.name : L('registre global (toutes entités)', 'global register (all entities)');
    return (cfg.type === 'chrono' ? L('Rapport — relevé chronologique · ', 'Report — timeline statement · ') : L('Rapport pour ', 'Report for ')) + sc;
  },

  /* ---------------- colonnes synthèse ---------------- */
  synthCols(res, cols) {
    const db = State.db;
    const artOf = (r) => Model.art(db, r.id) || {};
    const defs = {
      code: { txt: (r) => r.code || artOf(r).code || '' },
      article: { txt: (r) => r.name || artOf(r).name || '—' },
      unit: { txt: (r) => r.unit || artOf(r).unit || '' },
      category: { txt: (r) => r.categoryName || Model.catName(db, artOf(r).categoryId) || '—' },
      zone: { txt: (r) => r.zoneName || Model.zoneName(db, artOf(r).zoneId) || '—' },
      initial: { num: true, get: (r) => r.initial, tot: res.totals.initial },
      outTotal: { num: true, get: (r) => r.outTotal, tot: res.totals.outTotal },
      inTotal: { num: true, get: (r) => r.inTotal, tot: res.totals.inTotal },
      balTotal: { num: true, get: (r) => r.balTotal, tot: res.totals.balTotal },
      final: { num: true, get: (r) => r.final, tot: res.totals.final },
    };
    const out = [];
    cols.order.forEach((k) => {
      if (cols.hidden.indexOf(k) >= 0) return;
      if (k === 'out' || k === 'in' || k === 'bal') {
        const peers = k === 'out' ? res.colOut : k === 'in' ? res.colIn : res.balPeers;
        const grp = k === 'out' ? L('Sorties', 'Out') : k === 'in' ? L('Entrées', 'In') : L('Soldes (détient)', 'Balances (holds)');
        if (peers.length) {
          peers.forEach((p) => {
            const nm = Model.entName(db, p);
            if (k === 'bal') out.push({ grp, label: nm, key: 'bal:' + p, num: true, peer: true, get: (r) => (r.bal && r.bal[p]) || 0, tot: res.totals.bal[p] || 0 });
            else out.push({ grp, label: nm, key: k + ':' + p, num: true, peer: true, get: (r) => (r.per && r.per[k + ':' + p]) || 0, tot: (res.totals[k] && res.totals[k][p]) || 0 });
          });
        } else {
          const d = k === 'bal' ? defs.balTotal : defs[k + 'Total'];
          out.push({ grp: '', label: grp, key: k + 'Total', num: true, get: d.get, tot: d.tot });
        }
      } else if (defs[k]) {
        const d = defs[k];
        if (d.txt) out.push({ grp: '', label: Model.colLabel(k), key: k, num: false, txt: d.txt, get: d.txt, tot: '' });
        else out.push({ grp: '', label: Model.colLabel(k), key: k, num: true, get: d.get, tot: d.tot });
      }
    });
    return out;
  },

  /* ---------------- colonnes chrono (chaque fait) ---------------- */
  chronoCols(res, cols) {
    const out = [];
    cols.order.forEach((k) => {
      if (cols.hidden.indexOf(k) >= 0) return;
      const c = { grp: '', label: chronoLabel(k), key: k, num: false };
      if (k === 'date') c.get = (r) => fmtDateShort(r.ts) + ' ' + fmtTime(r.ts).slice(0, 5);
      else if (k === 'article') c.get = (r) => r.article;
      else if (k === 'unit') c.get = (r) => r.unit || '';
      else if (k === 'category') c.get = (r) => r.category || '—';
      else if (k === 'zone') c.get = (r) => r.zone || '—';
      else if (k === 'parties') c.get = (r) => r.fromName + ' → ' + r.toName;
      else if (k === 'in') { c.num = true; c.get = (r) => (r.kind === 'in' || r.kind === 'self') ? r.qty : 0; c.tot = res.totals.inQty; }
      else if (k === 'out') { c.num = true; c.get = (r) => (r.kind === 'out' || r.kind === 'self') ? r.qty : 0; c.tot = res.totals.outQty; }
      else if (k === 'after') { c.num = true; c.get = (r) => r.after; }
      else if (k === 'note') c.get = (r) => [r.carrier, r.note].filter(Boolean).join(' · ');
      else c.get = () => '';
      out.push(c);
    });
    return out;
  },

  groupedCols(res) {
    return [
      { grp: '', label: L('Période', 'Period'), key: 'label', get: (r) => r.label, tot: L('Total', 'Total'), num: false },
      { grp: '', label: L('Mouvements', 'Movements'), key: 'moves', get: (r) => r.moves, tot: res.totals.moves, num: true },
      { grp: '', label: L('Articles', 'Items'), key: 'items', get: (r) => r.items, tot: '', num: false },
      { grp: '', label: L('Entrées', 'In'), key: 'inQty', get: (r) => r.inQty, tot: res.totals.inQty, num: true },
      { grp: '', label: L('Sorties', 'Out'), key: 'outQty', get: (r) => r.outQty, tot: res.totals.outQty, num: true },
      { grp: '', label: L('Solde (E − S)', 'Balance (In − Out)'), key: 'bal', get: (r) => r.bal, tot: res.totals.bal, num: true },
      { grp: '', label: L('Stock début', 'Opening stock'), key: 'init', get: (r) => r.init, num: true },
      { grp: '', label: L('Stock fin', 'Closing stock'), key: 'fin', get: (r) => r.fin, num: true },
    ];
  },

  /* ---------------- rendu tableau (écran) ---------------- */
  tableScreen(cols, rows, opts) {
    const o = opts || {};
    const anyGrp = cols.some((c) => c.grp);
    let head = '<thead>';
    if (anyGrp) {
      head += '<tr>';
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.grp) {
          let span = 0;
          while (i + span < cols.length && cols[i + span].grp === c.grp) span++;
          head += '<th class="num grp" colspan="' + span + '" style="text-align:center">' + esc(c.grp) + '</th>';
          i += span - 1;
        } else {
          head += '<th rowspan="2"' + (c.num ? ' class="num"' : '') + (i === 0 ? ' class="ident"' : '') + '>' + esc(c.label) + '</th>';
        }
      }
      head += '</tr><tr>';
      cols.forEach((c, i) => {
        if (c.grp) {
          const prev = i > 0 && cols[i - 1].grp === c.grp;
          head += '<th class="num' + (prev ? '' : ' grp-start') + '">' + esc(c.label) + '</th>';
        }
      });
      head += '</tr>';
    } else {
      head += '<tr>' + cols.map((c, i) => '<th' + (c.num ? ' class="num' : '') + ((i === 0 && !anyGrp) ? ' class="ident"' : '') + '>' + esc(c.label) + '</th>').join('') + '</tr>';
    }
    head += '</thead>';

    const body = rows.map((r) => '<tr' + (o.artClick && r.id ? ' data-art="' + esc(r.id) + '"' : '') + '>' +
      cols.map((c, i) => {
        const v = c.get(r);
        const cls = (c.num ? 'num' : '') + (i === 0 ? ' ident' : '') + (c.grp && i > 0 && cols[i - 1].grp !== c.grp ? ' grp-start' : '');
        const txt = c.num ? (c.peer && !v ? '' : fmtNum(v)) : v;
        return '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(txt == null ? '' : txt) + '</td>';
      }).join('') + '</tr>').join('');

    const tIdx = cols.findIndex((c) => !c.num && c.tot != null);
    const foot = '<tr class="totals">' + cols.map((c, i) => {
      let txt = '';
      if (i === tIdx) txt = c.tot;
      else if (c.num && c.tot != null) txt = fmtNum(c.tot);
      return '<td' + (c.num ? ' class="num"' : '') + '>' + esc(txt) + '</td>';
    }).join('') + '</tr>';

    return '<div class="tbl-wrap"><table class="tbl">' + head + '<tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table>' +
      (o.note ? '<div class="tbl-note">' + esc(o.note) + '</div>' : '') + '</div>';
  },

  /* ---------------- rendu tableau (impression) ---------------- */
  tablePrint(cols, rows, opts) {
    const o = opts || {};
    const anyGrp = cols.some((c) => c.grp);
    let head = '<thead>';
    if (anyGrp) {
      head += '<tr>';
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.grp) {
          let span = 0;
          while (i + span < cols.length && cols[i + span].grp === c.grp) span++;
          head += '<th class="num" colspan="' + span + '">' + esc(c.grp) + '</th>';
          i += span - 1;
        } else head += '<th rowspan="2"' + (c.num ? ' class="num"' : '') + '>' + esc(c.label) + '</th>';
      }
      head += '</tr><tr>';
      cols.forEach((c, i) => { if (c.grp) head += '<th class="num">' + esc(c.label) + '</th>'; });
      head += '</tr>';
    } else {
      head += '<tr>' + cols.map((c) => '<th' + (c.num ? ' class="num"' : '') + '>' + esc(c.label) + '</th>').join('') + '</tr>';
    }
    head += '</thead>';
    const body = rows.map((r) => '<tr>' + cols.map((c) => {
      const v = c.get(r);
      const txt = c.num ? (c.peer && !v ? '' : fmtNum(v)) : (v == null ? '' : v);
      return '<td' + (c.num ? ' class="num"' : '') + '>' + esc(txt) + '</td>';
    }).join('') + '</tr>').join('');
    const tIdx = cols.findIndex((c) => !c.num && c.tot != null);
    const foot = '<tr class="totals">' + cols.map((c, i) => {
      let txt = '';
      if (i === tIdx) txt = c.tot;
      else if (c.num && c.tot != null) txt = fmtNum(c.tot);
      return '<td' + (c.num ? ' class="num"' : '') + '>' + esc(txt) + '</td>';
    }).join('') + '</tr>';
    return '<table>' + head + '<tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table>' +
      (o.note ? '<div class="note">' + esc(o.note) + '</div>' : '');
  },

  /* ---------------- filtres actifs ---------------- */
  activeFilters(cfg) {
    const db = State.db;
    const ch = [];
    if (cfg.scope) ch.push(Model.entName(db, cfg.scope));
    else ch.push(L('Toutes entités', 'All entities'));
    if (cfg.kind) ch.push(cfg.kind === 'in' ? L('Entrées seulement', 'In only') : L('Sorties seulement', 'Out only'));
    if (cfg.categoryId) ch.push(L('Catégorie : ', 'Category: ') + Model.catName(db, cfg.categoryId));
    if (cfg.zoneId) ch.push(L('Zone : ', 'Zone: ') + Model.zoneName(db, cfg.zoneId));
    if (cfg.articleId) { const a = Model.art(db, cfg.articleId); ch.push(L('Article : ', 'Item: ') + (a ? a.name : '—')); }
    if (cfg.text) ch.push('« ' + cfg.text + ' »');
    if (cfg.type === 'chrono') ch.push(grainLabel(cfg.grain));
    return ch;
  },

  render() {
    const db = State.db, v = $('#view');
    const cfg = this.ensure(State.prefs.filters.report);
    const out = this.compute(cfg);
    State.report = { cfg: cfg, out: out };

    const notReady = cfg.scope && cfg.scope !== '' ? false : false;
    let cols, rows, tableHtml, res;
    if (cfg.type === 'chrono') {
      res = out.chrono;
      if (res.grain === 'movement') {
        cols = this.chronoCols(res, cfg.chronoCols);
        rows = res.rows;
        tableHtml = rows.length ? this.tableScreen(cols, rows, { note: L('Chaque ligne décrit un article d’un mouvement, dans l’ordre du temps. « Stock après » est le stock de l’article dans l’entité ciblée après ce fait.', 'Each row is one item of a movement, in time order. “Stock after” is that item’s stock in the targeted entity after this entry.') }) : '';
      } else {
        cols = this.groupedCols(res);
        rows = res.grouped;
        tableHtml = rows.length ? this.tableScreen(cols, rows, { note: L('Regroupement par ' + (res.grain === 'day' ? 'jour' : res.grain === 'week' ? 'semaine' : 'mois') + '. Stocks exprimés toutes unités confondues.', 'Grouped by ' + res.grain + '. Stocks summed across all units.') }) : '';
      }
    } else {
      res = out.synth;
      cols = this.synthCols(res, cfg.cols);
      rows = res.rows;
      tableHtml = rows.length ? this.tableScreen(cols, rows, {
        note: L('Soldes : quantités que chaque entité détient au nom de l’entité ciblée (sorties − entrées de la période). Stock final = stock initial − sorties + entrées.', 'Balances: quantities each entity holds for the targeted entity (out − in over the period). Closing stock = opening − out + in.'),
        artClick: true,
      }) : '';
    }

    const hasData = (db.movements || []).length || (db.articles || []).length;
    const chips = this.activeFilters(cfg).map((c) => '<span class="chip">' + esc(c) + '</span>').join('');
    const nr = res.rows.length;

    v.innerHTML =
      '<div class="card mb10" id="rf-top">' +
        '<div class="seg mb10" role="tablist">' +
          '<button data-h="type" data-t="synth" aria-pressed="' + (cfg.type === 'synth') + '">' + esc(L('Synthèse par article', 'Summary per item')) + '</button>' +
          '<button data-h="type" data-t="chrono" aria-pressed="' + (cfg.type === 'chrono') + '">' + esc(L('Chronologie', 'Timeline')) + '</button>' +
        '</div>' +
        PeriodUI.html(cfg.period, 'r') +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(L('Entité (portée du rapport)', 'Entity (report scope)')) + '</label>' +
            '<select class="select" id="rf-scope">' + optEntities(db, cfg.scope, { noneLabel: L('Registre global — toutes entités', 'Global register — all entities') }) + '</select></div>' +
          (cfg.type === 'chrono'
            ? '<div class="field"><label>' + esc(L('Regroupement', 'Grouping')) + '</label><select class="select" id="rf-grain">' +
              ['movement', 'day', 'week', 'month'].map((g) => '<option value="' + g + '"' + (cfg.grain === g ? ' selected' : '') + '>' + esc(grainLabel(g)) + '</option>').join('') + '</select></div>'
            : '<div class="field"><label>&nbsp;</label><button class="btn btn-ghost" data-h="cols">' + ico('sliders') + ' ' + esc(L('Colonnes & ordre', 'Columns & order')) + '</button></div>') +
        '</div>' +
        '<div class="row wrap gap4 mt10">' +
          '<button class="btn btn-ghost btn-sm" data-h="filt">' + ico('sliders') + ' ' + esc(L('Filtres avancés', 'Advanced filters')) + '</button>' +
          (cfg.type === 'chrono' ? '<button class="btn btn-ghost btn-sm" data-h="cols">' + ico('sliders') + ' ' + esc(L('Colonnes & ordre', 'Columns & order')) + '</button>' : '') +
          '<button class="btn btn-ghost btn-sm" data-h="reset-filt">' + ico('refresh') + ' ' + esc(L('Tout effacer', 'Clear all')) + '</button>' +
          '<button class="btn btn-ghost btn-sm" data-h="params">' + ico('book') + ' ' + esc(L('Repère de paramètres', 'Parameter note')) + '</button>' +
        '</div>' +
        '<div class="row wrap gap4 mt10">' + chips + '</div>' +
      '</div>' +

      (!hasData ? emptyBlock(L('Aucune donnée. Ajoutez un mouvement ou chargez le jeu de démonstration depuis Réglages.', 'No data. Add a movement or load the demo set from Settings.')) :
        '<div class="card mb10" id="rf-res">' +
          '<div class="row-between wrap gap14 mb10">' +
            '<div class="tt" style="min-width:0"><h2 style="font-size:1rem;font-weight:750">' + esc(this.title(cfg, out)) + '</h2>' +
            '<div class="tiny muted">' + esc(L('Période : ', 'Period: ')) + esc(out.range.label) + '</div></div>' +
            '<div class="row gap4">' +
              '<button class="btn btn-icon btn-ghost" data-h="pdf" title="' + esc(L('Imprimer / PDF', 'Print / PDF')) + '" aria-label="' + esc(L('Imprimer / PDF', 'Print / PDF')) + '">' + ico('pdf') + '</button>' +
              '<button class="btn btn-icon btn-ghost" data-h="csv" title="CSV" aria-label="CSV">' + ico('download') + '</button>' +
              '<button class="btn btn-icon btn-ghost" data-h="share" title="' + esc(L('Partager', 'Share')) + '" aria-label="' + esc(L('Partager', 'Share')) + '">' + ico('share') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="row wrap gap14 mb10">' +
            '<div class="kpi" style="flex:1;min-width:110px"><div class="k">' + esc(L('Lignes', 'Rows')) + '</div><div class="v">' + nr + '</div></div>' +
            (cfg.type === 'chrono'
              ? '<div class="kpi" style="flex:1;min-width:110px"><div class="k">' + esc(L('Entrées', 'In')) + '</div><div class="v" style="color:var(--in)">' + esc(fmtNum(res.totals.inQty)) + '</div></div>' +
                '<div class="kpi" style="flex:1;min-width:110px"><div class="k">' + esc(L('Sorties', 'Out')) + '</div><div class="v" style="color:var(--out)">' + esc(fmtNum(res.totals.outQty)) + '</div></div>'
              : '<div class="kpi" style="flex:1;min-width:110px"><div class="k">' + esc(L('Sorties', 'Out')) + '</div><div class="v" style="color:var(--out)">' + esc(fmtNum(res.totals.outTotal)) + '</div></div>' +
                '<div class="kpi" style="flex:1;min-width:110px"><div class="k">' + esc(L('Entrées', 'In')) + '</div><div class="v" style="color:var(--in)">' + esc(fmtNum(res.totals.inTotal)) + '</div></div>' +
                '<div class="kpi" style="flex:1;min-width:110px"><div class="k">' + esc(L('Stock final', 'Closing')) + '</div><div class="v">' + esc(fmtNum(res.totals.final)) + '</div></div>') +
          '</div>' +
          (tableHtml || emptyBlock(L('Aucune ligne pour ces filtres.', 'No row for these filters.'))) +
          '<button class="btn btn-primary btn-block mt10" data-h="share">' + ico('share') + ' ' + esc(L('Partager ce rapport', 'Share this report')) + '</button>' +
        '</div>') +
      '<div class="tiny faint center mt10 mb10">' + esc(L('Les réglages du rapport (période, filtres, colonnes) sont mémorisés pour vos prochaines visites.', 'Report settings (period, filters, columns) are remembered for your next visits.')) + '</div>';

    hydratePhotos(v);
  },

  /* ---------------- filtres avancés ---------------- */
  openFilters() {
    const db = State.db, cfg = State.prefs.filters.report;
    const h = sheet({
      title: L('Filtres avancés', 'Advanced filters'), size: 'tall',
      body:
        '<div class="field"><label>' + esc(L('Entité / portée', 'Entity / scope')) + '</label><select class="select" id="af-scope">' + optEntities(db, cfg.scope, { noneLabel: L('Registre global — toutes entités', 'Global register — all entities') }) + '</select></div>' +
        '<div class="field mt10"><label>' + esc(L('Sens', 'Direction')) + '</label><select class="select" id="af-kind">' +
          '<option value="">' + esc(L('Entrées & sorties', 'In & out')) + '</option>' +
          '<option value="in"' + (cfg.kind === 'in' ? ' selected' : '') + '>' + esc(L('Entrées seulement', 'In only')) + '</option>' +
          '<option value="out"' + (cfg.kind === 'out' ? ' selected' : '') + '>' + esc(L('Sorties seulement', 'Out only')) + '</option></select></div>' +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(L('Catégorie', 'Category')) + '</label><select class="select" id="af-cat">' + optList(db.categories, cfg.categoryId, L('Toutes', 'All')) + '</select></div>' +
          '<div class="field"><label>' + esc(L('Zone / localisation', 'Zone / location')) + '</label><select class="select" id="af-zone">' + optList(db.zones, cfg.zoneId, L('Toutes', 'All')) + '</select></div>' +
        '</div>' +
        '<div class="field mt10"><label>' + esc(L('Article', 'Item')) + '</label><select class="select" id="af-art">' + optArticles(db, cfg.articleId, L('Tous les articles', 'All items')) + '</select></div>' +
        '<div class="field mt10"><label>' + esc(L('Recherche (article, personne, note)', 'Search (item, person, note)')) + '</label><input class="input" id="af-text" value="' + esc(cfg.text || '') + '" inputmode="search"></div>' +
        '<p class="tiny faint mt10">' + esc(L('Les filtres s’appliquent immédiatement au rapport affiché.', 'Filters apply immediately to the displayed report.')) + '</p>',
      foot: '<button class="btn btn-ghost grow" data-x="clear">' + esc(L('Effacer les filtres', 'Clear filters')) + '</button>' +
            '<button class="btn btn-primary grow" data-sheet-close>' + esc(L('Voir le rapport', 'View report')) + '</button>',
    });
    const upd = () => {
      const g = (id) => { const el = $('#' + id, h.el); return el ? el.value : ''; };
      cfg.scope = g('af-scope'); cfg.kind = g('af-kind');
      cfg.categoryId = g('af-cat'); cfg.zoneId = g('af-zone'); cfg.articleId = g('af-art'); cfg.text = g('af-text').trim();
      savePrefs(); this.render();
    };
    $$('select,input', h.el).forEach((el) => {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', upd);
    });
    h.el.addEventListener('click', (e) => {
      if (!e.target.closest('[data-x="clear"]')) return;
      cfg.kind = ''; cfg.categoryId = ''; cfg.zoneId = ''; cfg.articleId = ''; cfg.text = '';
      savePrefs(); h.close(); this.render();
    });
  },

  /* ---------------- éditeur de colonnes ---------------- */
  openCols() {
    const cfg = State.prefs.filters.report;
    const isChrono = cfg.type === 'chrono' && cfg.grain === 'movement';
    const box = isChrono ? cfg.chronoCols : cfg.cols;
    const labelOf = (k) => isChrono ? chronoLabel(k) : Model.colLabel(k);
    const h = sheet({ title: L('Colonnes du rapport', 'Report columns'), size: 'tall', body: '', foot: '<button class="btn btn-ghost grow" data-x="reset">' + esc(L('Ordre par défaut', 'Default order')) + '</button><button class="btn btn-primary grow" data-sheet-close>' + esc(t('c.ok')) + '</button>' });

    const draw = () => {
      const rowsHtml = box.order.map((k, i) => {
        const on = box.hidden.indexOf(k) < 0;
        return '<div class="list-item" style="cursor:default">' +
          '<label class="row" style="gap:10px;flex:1;min-width:0;cursor:pointer"><input type="checkbox" data-tg="' + esc(k) + '"' + (on ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--accent)">' +
          '<span class="truncate">' + esc(labelOf(k)) + '</span></label>' +
          '<div class="right row gap4">' +
            '<button class="btn btn-icon btn-ghost" data-mv="up" data-k="' + esc(k) + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + esc(L('Monter', 'Move up')) + '">' + ico('arrowUp') + '</button>' +
            '<button class="btn btn-icon btn-ghost" data-mv="down" data-k="' + esc(k) + '"' + (i === box.order.length - 1 ? ' disabled' : '') + ' aria-label="' + esc(L('Descendre', 'Move down')) + '">' + ico('arrowDown') + '</button>' +
          '</div></div>';
      }).join('');
      h.body('<p class="tiny faint mb6">' + esc(L('Cochez les colonnes à afficher et placez-les dans l’ordre que vous voulez. Les colonnes Sorties, Entrées et Soldes portent une sous-colonne par entité.', 'Tick columns to show and place them in the order you want. Out, In and Balance columns carry one sub-column per entity.')) + '</p><div class="list card-flat">' + rowsHtml + '</div>');
    };
    draw();

    h.el.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-tg]');
      if (!cb) return;
      const k = cb.dataset.tg;
      const idx = box.hidden.indexOf(k);
      if (cb.checked && idx >= 0) box.hidden.splice(idx, 1);
      else if (!cb.checked && idx < 0) box.hidden.push(k);
      savePrefs(); draw(); this.render();
    });
    h.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mv]');
      if (b) {
        const k = b.dataset.k, i = box.order.indexOf(k);
        const j = b.dataset.mv === 'up' ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= box.order.length) return;
        box.order[i] = box.order[j]; box.order[j] = k;
        savePrefs(); draw(); this.render();
        return;
      }
      if (e.target.closest('[data-x="reset"]')) {
        const def = isChrono ? CHRONO_DEF : Model.COL_DEFAULT;
        box.order = def.order.slice(); box.hidden = def.hidden.slice();
        savePrefs(); draw(); this.render();
      }
    });
  },

  /* ---------------- note de paramètres ---------------- */
  openParams() {
    const lines = [
      ['Stock initial', 'Quantité de l’article dans l’entité ciblée juste avant le début de la période.'],
      ['Sorties', 'Quantités qui ont quitté l’entité ciblée pendant la période (avec le détail par destinataire).'],
      ['Entrées', 'Quantités entrées dans l’entité ciblée pendant la période (avec le détail par fournisseur).'],
      ['Solde', 'Ce que chaque entité détient encore au nom de l’entité ciblée : sorties de la période moins entrées de la période.'],
      ['Stock final', 'Stock initial moins total des sorties plus total des entrées.'],
      ['Registre global', 'Sans entité ciblée, le rapport montre tous les mouvements ; un mouvement interne (même entité des deux côtés) compte + et −.'],
    ];
    sheet({
      title: L('Repère de paramètres', 'Parameter note'), size: 'tall',
      body: '<div class="list card-flat">' + lines.map((l) => '<div class="list-item" style="cursor:default"><div class="nm"><div class="bold">' + esc(l[0]) + '</div><div class="sub tiny">' + esc(l[1]) + '</div></div></div>').join('') + '</div>',
      foot: '<button class="btn btn-primary btn-block" data-sheet-close>' + esc(t('c.close')) + '</button>',
    });
  },

  /* ---------------- export / partage ---------------- */
  _package() {
    const cfg = this.ensure(State.prefs.filters.report);
    const out = this.compute(cfg);
    const title = this.title(cfg, out);
    const sub = L('Période : ', 'Period: ') + out.range.label;
    let cols, rows, note = '', res;
    if (cfg.type === 'chrono') {
      res = out.chrono;
      if (res.grain === 'movement') { cols = this.chronoCols(res, cfg.chronoCols); rows = res.rows; }
      else { cols = this.groupedCols(res); rows = res.grouped; }
    } else {
      res = out.synth; cols = this.synthCols(res, cfg.cols); rows = res.rows;
      note = L('Soldes = sorties − entrées de la période par entité.', 'Balances = out − in over the period, per entity.');
    }
    return { cfg: cfg, out: out, title: title, sub: sub, cols: cols, rows: rows, note: note, res: res };
  },

  csv() {
    const p = this._package();
    const head = p.cols.map((c) => c.grp ? c.grp + ' · ' + c.label : c.label);
    const body = p.rows.map((r) => p.cols.map((c) => {
      const v = c.get(r);
      return c.num ? round3(v || 0) : (v == null ? '' : String(v));
    }));
    const tIdx = p.cols.findIndex((c) => !c.num && c.tot != null);
    const tot = p.cols.map((c, i) => {
      if (i === tIdx) return L('Total', 'Total');
      return c.num && c.tot != null ? round3(c.tot) : '';
    });
    exportCSV('stockline-rapport-' + ymd(new Date()) + '.csv', [head].concat(body, [tot]));
    toast(L('Fichier CSV exporté', 'CSV file exported'), 'ok');
  },

  pdf() {
    const p = this._package();
    const table = this.tablePrint(p.cols, p.rows, { note: p.note });
    const sc = p.res.scope && p.res.scope.id ? p.res.scope.name : L('Registre global', 'Global register');
    const filt = this.activeFilters(p.cfg).join(' · ');
    const html =
      '<h1>' + esc(p.title) + '</h1>' +
      '<div class="sub">' + esc(p.sub) + ' · ' + esc(filt) + '</div>' +
      (p.rows.length ? table : '<p>' + esc(L('Aucune ligne pour ces filtres.', 'No row for these filters.')) + '</p>') +
      '<div class="note">' + esc(APP.name) + ' · ' + esc(L('Portée : ', 'Scope: ')) + esc(sc) + ' · ' + esc(L('Édité le ', 'Generated on ')) + esc(fmtDateLong(new Date()) + ' ' + fmtTime(new Date()).slice(0, 5)) + '</div>';
    printHTML(html);
  },

  async share() {
    const p = this._package();
    if (!p.rows.length) { toast(L('Rien à partager pour ces filtres.', 'Nothing to share for these filters.'), 'warn'); return; }
    const head = p.cols.map((c) => c.label).join(' ; ');
    let text = p.title + '\n' + p.sub + '\n';
    if (p.cfg.type === 'synth') {
      text += L('Sorties : ', 'Out: ') + fmtNum(p.res.totals.outTotal) + ' · ' + L('Entrées : ', 'In: ') + fmtNum(p.res.totals.inTotal) + ' · ' + L('Stock final : ', 'Closing: ') + fmtNum(p.res.totals.final) + '\n';
    } else {
      text += L('Entrées : ', 'In: ') + fmtNum(p.res.totals.inQty) + ' · ' + L('Sorties : ', 'Out: ') + fmtNum(p.res.totals.outQty) + ' · ' + L('Solde : ', 'Balance: ') + fmtNum(p.res.totals.bal) + '\n';
    }
    text += L('Lignes : ', 'Rows: ') + p.rows.length + '\n' + head + '\n';
    const csvRows = [p.cols.map((c) => c.grp ? c.grp + ' · ' + c.label : c.label)].concat(p.rows.map((r) => p.cols.map((c) => {
      const v = c.get(r);
      return c.num ? round3(v || 0) : (v == null ? '' : String(v));
    })));
    const csv = csvRows.map((r) => r.map((c) => {
      const s = c == null ? '' : String(c);
      return /[;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\r\n');
    Share.open({
      text: text,
      subject: p.title + ' — ' + p.sub,
      csv: csv,
      csvName: 'stockline-rapport-' + ymd(new Date()) + '.csv',
      photos: [],
    });
  },

  /* ---------------- événements ---------------- */
  onClick(e) {
    const b = e.target.closest('[data-h]');
    if (b) {
      const a = b.dataset.h;
      const cfg = State.prefs.filters.report;
      if (a === 'type') { cfg.type = b.dataset.t === 'chrono' ? 'chrono' : 'synth'; savePrefs(); this.render(); return; }
      if (a === 'filt') { this.openFilters(); return; }
      if (a === 'cols') { this.openCols(); return; }
      if (a === 'params') { this.openParams(); return; }
      if (a === 'pdf') { this.pdf(); return; }
      if (a === 'csv') { this.csv(); return; }
      if (a === 'share') { this.share(); return; }
      if (a === 'reset-filt') {
        const d = Object.assign({}, defaultPrefs().filters.report);
        State.prefs.filters.report = d;
        savePrefs(); this.render();
        return;
      }
    }
    if (e.target.closest('[data-h="reset-filt"]')) return;
    const row = e.target.closest('tr[data-art]');
    if (row && !e.target.closest('[data-h]')) ViewStock.openCard(row.dataset.art);
  },

  onChange(e) {
    const cfg = State.prefs.filters.report;
    if (PeriodUI.apply(e.target, cfg.period)) { savePrefs(); this.render(); return; }
    if (e.target.id === 'rf-scope') { cfg.scope = e.target.value; savePrefs(); this.render(); }
    else if (e.target.id === 'rf-grain') { cfg.grain = e.target.value; savePrefs(); this.render(); }
  },
};

/* ------------------------------------------------------------ branchement global */
const __viewReportProxy = Object.create(ViewReport);
void __viewReportProxy;
