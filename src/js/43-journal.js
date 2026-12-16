/* ============================================================
   StockLine — journal des mouvements, détail, visionneuse photo
   ============================================================ */
'use strict';

/* ------------------------------------------------------------ ligne de mouvement */
function mvRow(mv) {
  const db = State.db;
  const lines = Model.lines(db, mv);
  const qty = lines.reduce((s, l) => s + l.qty, 0);
  const unit = lines.length ? lines[0].unit : '';
  const names = lines.map((l) => l.name);
  const summary = names.length > 2 ? names.slice(0, 2).join(', ') + ' +' + (names.length - 2) : names.join(', ');
  const isIn = mv.kind === 'in';
  return '<div class="list-item" data-mv="' + esc(mv.id) + '">' +
    '<div class="nm"><div class="truncate">' + esc(summary || '—') + '</div>' +
    '<div class="sub tiny">' + esc(fmtDateShort(mv.ts) + ' ' + fmtTime(mv.ts)) + ' · ' + esc(Model.entName(db, mv.from)) + ' → ' + esc(Model.entName(db, mv.to)) + (mv.carrier ? ' · ' + esc(mv.carrier) : '') + '</div></div>' +
    '<div class="right"><div class="chip ' + (isIn ? 'chip-in' : 'chip-out') + '">' + esc((isIn ? '+' : '−') + ' ' + fmtNum(qty)) + (unit ? ' ' + esc(unit) : '') + '</div>' +
    ((mv.photos || []).length ? '<div class="tiny faint">' + ico('camera') + ' ' + (mv.photos || []).length + '</div>' : '') + '</div></div>';
}

/* ------------------------------------------------------------ visionneuse photo */
const PhotoView = {
  async open(id) {
    const url = await Photos.get(id);
    if (!url) { toast(L('Photo introuvable', 'Photo not found'), 'err'); return; }
    const root = document.createElement('div');
    root.className = 'ps';
    root.style.background = '#000';
    root.innerHTML = '<div class="ps-top"><button class="ps-btn" data-v="close" aria-label="' + esc(t('c.close')) + '">' + ico('x') + '</button>' +
      '<div class="t">' + esc(L('Photo', 'Photo')) + '</div>' +
      '<a class="ps-btn" download="stockline-' + esc(id) + '.jpg" href="' + url + '" aria-label="' + esc(L('Télécharger', 'Download')) + '">' + ico('download') + '</a></div>' +
      '<div class="ps-stage" style="display:flex;align-items:center;justify-content:center;background:#000">' +
      '<img src="' + url + '" alt="" style="max-width:100%;max-height:100%;object-fit:contain"></div>';
    document.body.appendChild(root);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { root.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    root.addEventListener('click', (e) => { if (e.target.closest('[data-v="close"]')) close(); });
  },
};

/* ------------------------------------------------------------ clics communs */
function commonClick(e) {
  const p = e.target.closest('[data-photo]');
  if (p && !e.target.closest('[data-h="del-photo"]')) { PhotoView.open(p.dataset.photo); return true; }
  const m = e.target.closest('[data-mv]');
  if (m) { ViewJournal.openDetail(m.dataset.mv); return true; }
  return false;
}

/* ------------------------------------------------------------ journal */
const ViewJournal = {
  render() {
    const db = State.db, v = $('#view');
    const f = State.prefs.filters.journal;
    f.period = PeriodUI.norm(f.period);
    const rng = Period.range(f.period);
    const list = Model.journal(db, { from: rng.from, to: rng.to, entity: f.entity, kind: f.kind, text: f.text });
    let qIn = 0, qOut = 0;
    list.forEach((m) => Model.lines(db, m).forEach((l) => { if (m.kind === 'in') qIn += l.qty; else qOut += l.qty; }));
    const hl = (State.lastMvId) ? State.lastMvId : '';
    State.lastMvId = null;

    v.innerHTML =
      '<div class="card mb10" id="jf">' +
        PeriodUI.html(f.period, 'j') +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(L('Entité', 'Entity')) + '</label><select class="select" id="jf-ent">' + optEntities(db, f.entity, { noneLabel: L('Toutes', 'All') }) + '</select></div>' +
          '<div class="field"><label>' + esc(L('Sens', 'Direction')) + '</label><select class="select" id="jf-kind">' +
            '<option value="">' + esc(L('Entrées & sorties', 'In & out')) + '</option>' +
            '<option value="in"' + (f.kind === 'in' ? ' selected' : '') + '>' + esc(L('Entrées', 'In')) + '</option>' +
            '<option value="out"' + (f.kind === 'out' ? ' selected' : '') + '>' + esc(L('Sorties', 'Out')) + '</option></select></div>' +
        '</div>' +
        '<div class="field mt10"><input class="input" id="jf-text" value="' + esc(f.text || '') + '" placeholder="' + esc(L('Article, personne, note…', 'Item, person, note…')) + '" inputmode="search"></div>' +
        '<button class="btn btn-ghost btn-block mt10" data-h="new">' + ico('plus') + ' ' + esc(L('Nouveau mouvement', 'New movement')) + '</button>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="row wrap gap14">' +
          '<div class="kpi"><div class="lbl">' + esc(L('Mouvements', 'Movements')) + '</div><div class="v">' + list.length + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Entrées', 'In')) + '</div><div class="v" style="color:var(--in)">' + esc(fmtNum(qIn)) + '</div></div>' +
          '<div class="kpi"><div class="lbl">' + esc(L('Sorties', 'Out')) + '</div><div class="v" style="color:var(--out)">' + esc(fmtNum(qOut)) + '</div></div>' +
        '</div>' +
        '<div class="tiny faint mt6">' + esc(Period.label(f.period, LANG)) + '</div>' +
      '</div>' +

      '<div class="card" id="j-list">' +
        (list.length ? '<div class="list">' + list.map((mv) => mvRow(mv)).join('') + '</div>'
          : emptyBlock(L('Aucun mouvement sur cette période.', 'No movement for this period.'))) +
      '</div>';

    if (hl) {
      const el = $('[data-mv="' + hl + '"]', v);
      if (el) el.classList.add('filled');
    }
  },

  onClick(e) {
    if (commonClick(e)) return;
    const b = e.target.closest('[data-h]');
    if (b && b.dataset.h === 'new') {
      sheet({
        title: L('Nouveau mouvement', 'New movement'),
        body: '<div class="row gap14"><button class="btn btn-primary btn-lg grow" data-k="in">' + ico('in') + ' ' + esc(L('Entrée', 'In')) + '</button>' +
          '<button class="btn btn-ghost btn-lg grow" data-k="out">' + ico('out') + ' ' + esc(L('Sortie', 'Out')) + '</button></div>',
      });
      return;
    }
    if (b && b.dataset.h === 'share') { this.share(b.dataset.id); }
    if (b && b.dataset.h === 'edit') { const h = b.closest('.sheet'); if (h && h._close) h._close(); ViewMove.start(null, b.dataset.id); }
    if (b && b.dataset.h === 'del') this.remove(b.dataset.id);
  },

  onChange(e) {
    const f = State.prefs.filters.journal;
    if (PeriodUI.apply(e.target, f.period)) { savePrefs(); this.render(); return; }
    if (e.target.id === 'jf-ent') { f.entity = e.target.value; savePrefs(); this.render(); }
    else if (e.target.id === 'jf-kind') { f.kind = e.target.value; savePrefs(); this.render(); }
  },

  onInput(e) {
    if (e.target.id === 'jf-text') {
      const f = State.prefs.filters.journal;
      f.text = e.target.value;
      clearTimeout(this._tt);
      this._tt = setTimeout(() => {
        const pos = e.target.selectionStart;
        this.render();
        const el = $('#jf-text'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (err) {} }
      }, 320);
    }
  },

  /* ---------------- détail ---------------- */
  openDetail(id) {
    const db = State.db;
    const mv = (db.movements || []).find((m) => m.id === id);
    if (!mv) return;
    const lines = Model.lines(db, mv);
    const isIn = mv.kind === 'in';
    const total = lines.reduce((s, l) => s + l.qty, 0);
    const h = sheet({
      title: (isIn ? L('Entrée', 'In') : L('Sortie', 'Out')) + ' · ' + fmtLong(mv.ts),
      size: 'tall',
      body:
        '<div class="row-between mb10"><span class="chip ' + (isIn ? 'chip-in' : 'chip-out') + '">' + esc((isIn ? L('Entrée', 'In') : L('Sortie', 'Out'))) + '</span>' +
        '<span class="tiny muted">' + esc(fmtDateShort(mv.ts) + ' ' + fmtTime(mv.ts)) + '</span></div>' +
        '<div class="card card-flat">' +
          '<div class="row-between"><span class="tiny muted">' + esc(isIn ? L('Provenance', 'From') : L('Sortie de', 'Out of')) + '</span><span class="bold">' + esc(Model.entName(db, mv.from)) + '</span></div>' +
          '<div class="row-between mt6"><span class="tiny muted">' + esc(isIn ? L('Reçu par', 'Received by') : L('Destination', 'To')) + '</span><span class="bold">' + esc(Model.entName(db, mv.to)) + '</span></div>' +
          (mv.carrier ? '<div class="row-between mt6"><span class="tiny muted">' + esc(L('Remis par / à', 'Handled by')) + '</span><span>' + esc(mv.carrier) + '</span></div>' : '') +
        '</div>' +
        '<div class="tbl-wrap mt10"><table class="tbl"><thead><tr><th>' + esc(L('Article', 'Item')) + '</th><th class="right">' + esc(L('Quantité', 'Qty')) + '</th><th>' + esc(L('Unité', 'Unit')) + '</th></tr></thead><tbody>' +
          lines.map((l) => '<tr><td>' + esc(l.name) + '</td><td class="num">' + esc(fmtNum(l.qty)) + '</td><td>' + esc(l.unit) + '</td></tr>').join('') +
          '<tr><td class="bold">' + esc(L('Total', 'Total')) + '</td><td class="num bold">' + esc(fmtNum(total)) + '</td><td></td></tr>' +
        '</tbody></table></div>' +
        (mv.note ? '<div class="inline-note mt10">' + esc(mv.note) + '</div>' : '') +
        ((mv.photos || []).length ? '<div class="section-title mt16">' + esc(L('Photos', 'Photos')) + '</div>' + photoThumbs(mv.photos, true) : ''),
      foot: '<button class="btn btn-ghost" data-h="edit" data-id="' + esc(mv.id) + '">' + ico('edit') + ' ' + esc(t('c.edit')) + '</button>' +
        '<button class="btn btn-ghost" data-h="share" data-id="' + esc(mv.id) + '">' + ico('share') + ' ' + esc(L('Partager', 'Share')) + '</button>' +
        '<button class="btn btn-danger" data-h="del" data-id="' + esc(mv.id) + '">' + ico('trash') + '</button>',
    });
    h.el._close = h.close;
    hydratePhotos(h.el);
  },

  /* ---------------- partage / suppression ---------------- */
  share(id) {
    const db = State.db;
    const mv = (db.movements || []).find((m) => m.id === id);
    if (!mv) return;
    const text = Share.movementText(mv, db);
    Share.open({ title: mv.kind === 'in' ? L('Entrée', 'In') : L('Sortie', 'Out'), text: text, photos: mv.photos || [], mv: mv });
  },

  async remove(id) {
    const ok = await confirmDlg(L('Supprimer ce mouvement ?', 'Delete this movement?'), L('Cette action est définitive.', 'This action is permanent.'), L('Supprimer', 'Delete'), true);
    if (!ok) return;
    commit(() => { State.db.movements = State.db.movements.filter((m) => m.id !== id); });
    toast(t('c.deleted'), 'ok');
    const s = $('.sheet');
    if (s && s._close) s._close();
    this.render();
  },
};
