/* ============================================================
   StockLine — formulaire de mouvement (entrée / sortie)
   ============================================================ */
'use strict';

function toLocalInput(ts) {
  const d = new Date(ts || Date.now());
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function fmtQty(q) { return String(round3(q)); }

const ViewMove = {
  /** Démarre un mouvement : start('in'|'out') ou start(null, id) pour modifier. */
  start(kind, id) {
    const db = State.db;
    if (id) {
      const src = (db.movements || []).find((m) => m.id === id);
      if (src) {
        State.mv = JSON.parse(JSON.stringify(src));
        go('move');
        return;
      }
    }
    const self = (db.entities || []).find((e) => e.self);
    const me = State.prefs.defaultEntityId || (self ? self.id : '');
    const k = kind === 'in' ? 'in' : 'out';
    State.mv = {
      id: null, kind: k, from: '', to: '', ts: Date.now(),
      lines: [], photos: [], note: '', carrier: '',
    };
    if (k === 'in') State.mv.to = me; else State.mv.from = me;
    go('move');
  },

  render() {
    const db = State.db, mv = State.mv, v = $('#view');
    if (!mv) { State.route = 'home'; return render(); }
    const isIn = mv.kind === 'in';
    const ents = (db.entities || []).slice().sort((a, b) => {
      const sa = a.self ? 0 : 1, sb = b.self ? 0 : 1;
      return sa - sb || a.name.localeCompare(b.name);
    });
    const entOpts = (sel) => '<option value="">' + esc(L('— Choisir —', '— Choose —')) + '</option>' +
      ents.map((e) => '<option value="' + e.id + '"' + (e.id === sel ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('') +
      '<option value="__new">+ ' + esc(L('Nouvelle entité', 'New entity')) + '</option>';

    const lines = mv.lines || [];
    const linesHtml = lines.length ? lines.map((l, i) => {
      const a = l.articleId ? Model.art(db, l.articleId) : null;
      const name = a ? a.name : (l.name || L('Article', 'Item'));
      const unit = a ? a.unit : l.unit;
      return '<div class="list-item">' +
        '<div class="nm"><div class="truncate">' + esc(name) + '</div>' +
        '<div class="sub tiny">' + esc([unit, a ? '' : L('nouveau', 'new')].filter(Boolean).join(' · ')) + '</div></div>' +
        '<div class="right row gap4">' +
          '<input class="input num" style="width:92px" type="number" step="any" inputmode="decimal" min="0" data-qty="' + i + '" value="' + esc(fmtQty(l.qty)) + '" aria-label="' + esc(L('Quantité', 'Quantity')) + '">' +
          '<button class="btn btn-icon btn-ghost" data-h="del-line" data-i="' + i + '" aria-label="' + esc(L('Retirer', 'Remove')) + '">' + ico('trash') + '</button>' +
        '</div></div>';
    }).join('') : emptyBlock(L('Aucun article. Ajoutez-en un.', 'No item. Add one.'));

    const photos = mv.photos || [];
    const phHtml = photos.length ? '<div class="ph-grid">' + photos.map((p) =>
      '<div class="ph-item" data-photo="' + esc(p.id) + '"><img alt="" data-photo-src="' + esc(p.id) + '">' +
      '<button class="btn btn-icon btn-ghost" style="position:absolute;top:2px;right:2px" data-h="del-photo" data-id="' + esc(p.id) + '" aria-label="' + esc(L('Supprimer la photo', 'Delete photo')) + '">' + ico('x') + '</button></div>').join('') + '</div>'
      : '';

    v.innerHTML =
      '<div class="card mb10">' +
        '<div class="row-between">' +
          (mv.id ? '<span class="chip ' + (isIn ? 'chip-in' : 'chip-out') + '">' + esc(isIn ? L('Entrée', 'In') : L('Sortie', 'Out')) + '</span>'
                 : '<div class="seg" role="tablist">' +
                    '<button class="btn btn-sm ' + (isIn ? 'btn-primary' : 'btn-ghost') + '" data-h="kind" data-k="in" role="tab">' + esc(L('Entrée', 'In')) + '</button>' +
                    '<button class="btn btn-sm ' + (!isIn ? 'btn-primary' : 'btn-ghost') + '" data-h="kind" data-k="out" role="tab">' + esc(L('Sortie', 'Out')) + '</button>' +
                   '</div>') +
          '<span class="tiny muted">' + esc(fmtDateShort(mv.ts) + ' ' + fmtTime(mv.ts)) + '</span>' +
        '</div>' +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(isIn ? L('Provenance (donneur)', 'From (giver)') : L('Provenance', 'From')) + '</label>' +
            '<select class="select" id="mv-from">' + entOpts(mv.from) + '</select></div>' +
          '<div class="field"><label>' + esc(isIn ? L('Destination', 'To') : L('Destination (receveur)', 'To (receiver)')) + '</label>' +
            '<select class="select" id="mv-to">' + entOpts(mv.to) + '</select></div>' +
        '</div>' +
        '<button class="btn btn-icon btn-ghost btn-block mt6" data-h="swap" aria-label="' + esc(L('Inverser', 'Swap')) + '">' + ico('arrowLeft') + ' ' + ico('arrowRight') + '</button>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="row-between mb6"><div class="section-title">' + esc(L('Articles', 'Items')) + '</div>' +
        '<button class="btn btn-sm btn-ghost" data-h="add-line">' + ico('plus') + ' ' + esc(L('Ajouter', 'Add')) + '</button></div>' +
        (lines.length ? '<div class="list">' + linesHtml + '</div>' : linesHtml) +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="grid grid2">' +
          '<div class="field"><label>' + esc(L('Date & heure', 'Date & time')) + '</label>' +
            '<input class="input" type="datetime-local" id="mv-ts" value="' + esc(toLocalInput(mv.ts)) + '"></div>' +
          '<div class="field"><label>' + esc(isIn ? L('Remis par', 'Handed over by') : L('Remis à', 'Handed to')) + '</label>' +
            '<input class="input" id="mv-carrier" value="' + esc(mv.carrier || '') + '" placeholder="' + esc(L('Nom de la personne', 'Person name')) + '"></div>' +
        '</div>' +
        '<div class="field mt10"><label>' + esc(L('Observation', 'Note')) + '</label>' +
          '<textarea class="input" id="mv-note" rows="2" placeholder="' + esc(L('Motif, bon de livraison, précision…', 'Reason, delivery slip, detail…')) + '">' + esc(mv.note || '') + '</textarea></div>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="row-between mb6"><div class="section-title">' + esc(L('Photos', 'Photos')) + '</div>' +
          '<span class="tiny muted">' + esc(L('horodatées · météo · zone', 'time-stamped · weather · zone')) + '</span></div>' +
        phHtml +
        '<div class="row gap4 mt10">' +
          '<button class="btn btn-ghost grow" data-h="cam">' + ico('camera') + ' ' + esc(L('Photo', 'Photo')) + '</button>' +
          '<button class="btn btn-ghost grow" data-h="scan">' + ico('scan') + ' ' + esc(L('Scanner', 'Scan')) + '</button>' +
          (photos.length > 1 ? '<button class="btn btn-ghost grow" data-h="collage">' + ico('layers') + ' ' + esc(L('Collage', 'Collage')) + '</button>' : '') +
        '</div>' +
      '</div>' +

      '<div class="row gap14">' +
        '<button class="btn btn-primary btn-lg grow" data-h="save">' + ico('check') + ' ' + esc(mv.id ? L('Enregistrer', 'Save') : L('Valider', 'Confirm')) + '</button>' +
        '<button class="btn btn-icon btn-ghost" data-h="share" aria-label="' + esc(L('Partager', 'Share')) + '">' + ico('share') + '</button>' +
        (mv.id ? '<button class="btn btn-icon btn-danger" data-h="del" aria-label="' + esc(L('Supprimer', 'Delete')) + '">' + ico('trash') + '</button>' : '') +
      '</div>';

    hydratePhotos(v);
  },

  async onClick(e) {
    if (commonClick(e)) return;
    const b = e.target.closest('[data-h]');
    if (!b) return;
    const mv = State.mv, db = State.db;
    if (!mv) return;
    const a = b.dataset.h;
    if (a === 'kind') { mv.kind = b.dataset.k; this.render(); }
    else if (a === 'swap') { const f = mv.from; mv.from = mv.to; mv.to = f; this.render(); }
    else if (a === 'add-line') this.openPicker();
    else if (a === 'del-line') { mv.lines.splice(+b.dataset.i, 1); this.render(); }
    else if (a === 'del-photo') {
      const id = b.dataset.id;
      mv.photos = (mv.photos || []).filter((p) => p.id !== id);
      Photos.del(id).catch(() => {});
      this.render();
    }
    else if (a === 'cam') this._openStudio({});
    else if (a === 'scan') this._openStudio({ scan: true });
    else if (a === 'collage') {
      Collage.open(mv.photos, (ref) => {
        if (ref) { mv.photos = [ref]; this.render(); toast(L('Collage créé', 'Collage created'), 'ok'); }
      });
    }
    else if (a === 'save') await this.save();
    else if (a === 'del') await this.remove();
    else if (a === 'share') this.shareDraft();
  },

  onChange(e) {
    const mv = State.mv; if (!mv) return;
    const id = e.target.id;
    if (id === 'mv-from') { if (e.target.value === '__new') { e.target.value = mv.from || ''; this.editEntity('', (id2) => { mv.from = id2; this.render(); }); } else mv.from = e.target.value; }
    else if (id === 'mv-to') { if (e.target.value === '__new') { e.target.value = mv.to || ''; this.editEntity('', (id2) => { mv.to = id2; this.render(); }); } else mv.to = e.target.value; }
    else if (id === 'mv-ts') { const ts = new Date(e.target.value).getTime(); if (!isNaN(ts)) mv.ts = ts; }
    else if (id === 'mv-carrier') mv.carrier = e.target.value;
    else if (id === 'mv-note') mv.note = e.target.value;
  },

  onInput(e) {
    const mv = State.mv; if (!mv) return;
    if (e.target.dataset.qty != null) {
      const i = +e.target.dataset.qty;
      if (mv.lines[i]) mv.lines[i].qty = toNum(e.target.value);
    } else if (e.target.id === 'mv-note') mv.note = e.target.value;
    else if (e.target.id === 'mv-carrier') mv.carrier = e.target.value;
  },

  /* ---------------- articles ---------------- */
  openPicker() {
    const db = State.db;
    const h = sheet({
      title: L('Ajouter un article', 'Add an item'),
      size: 'tall',
      body: '<div class="field"><input class="input" id="pk-q" placeholder="' + esc(L('Rechercher un article…', 'Search an item…')) + '" autocomplete="off" inputmode="search"></div>' +
        '<div id="pk-list" class="list mt10"></div>' +
        '<button class="btn btn-ghost btn-block mt10" data-x="new">' + ico('plus') + ' ' + esc(L('Nouvel article', 'New item')) + '</button>',
    });
    const listEl = $('#pk-list', h.el);
    const draw = (q) => {
      const s = String(q || '').toLowerCase();
      const list = (db.articles || []).filter((a) => !s || (a.name + ' ' + (a.code || '') + ' ' + (a.unit || '')).toLowerCase().indexOf(s) >= 0)
        .sort((a, b) => a.name.localeCompare(b.name)).slice(0, 80);
      if (!list.length) { listEl.innerHTML = emptyBlock(L('Aucun article trouvé.', 'No item found.')); return; }
      listEl.innerHTML = list.map((a) => {
        const st = round3(Array.from(Model.stock(db, '', null).get(a.id) ? [Model.stock(db, '', null).get(a.id)] : [0])[0] || 0);
        return '<div class="list-item" data-pick="' + a.id + '"><div class="nm"><div class="truncate">' + esc(a.name) + '</div>' +
          '<div class="sub tiny">' + esc([a.unit, Model.catName(db, a.categoryId), Model.zoneName(db, a.zoneId)].filter(Boolean).join(' · ')) + '</div></div>' +
          '<div class="right tiny muted nowrap">' + esc(fmtNum(st)) + '</div></div>';
      }).join('');
    };
    draw('');
    $('#pk-q', h.el).addEventListener('input', (e) => draw(e.target.value));
    h.el.addEventListener('click', (e) => {
      const it = e.target.closest('[data-pick]');
      if (it) {
        const mv = State.mv;
        const id = it.dataset.pick;
        const ex = mv.lines.find((l) => l.articleId === id);
        if (ex) ex.qty = round3(ex.qty + 1); else mv.lines.push({ articleId: id, qty: 1 });
        h.close(); this.render();
        setTimeout(() => { const el = $$('[data-qty]', $('#view')).pop(); if (el) { el.focus(); el.select(); } }, 60);
        return;
      }
      if (e.target.closest('[data-x="new"]')) { h.close(); this.newArticle(); }
    });
  },

  newArticle() {
    const db = State.db;
    const catOpts = (db.categories || []).slice().sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') +
      '<option value="__new">+ ' + esc(L('Créer une catégorie', 'Create a category')) + '</option>' +
      '<option value="">' + esc(L('— Aucune —', '— None —')) + '</option>';
    const zoneOpts = (db.zones || []).slice().sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') +
      '<option value="__new">+ ' + esc(L('Créer une zone', 'Create a zone')) + '</option>' +
      '<option value="">' + esc(L('— Aucune —', '— None —')) + '</option>';
    const h = sheet({
      title: L('Nouvel article', 'New item'),
      body: '<div class="field"><label>' + esc(L('Nom', 'Name')) + '</label><input class="input" id="na-name" placeholder="' + esc(L('Ex. Ciment, Eau, Carburant', 'e.g. Cement, Water, Fuel')) + '"></div>' +
        '<div class="grid grid2 mt10"><div class="field"><label>' + esc(L('Unité', 'Unit')) + '</label>' +
          '<input class="input" id="na-unit" placeholder="kg, L, pcs…" list="na-units"></div>' +
          '<div class="field"><label>' + esc(L('Code', 'Code')) + '</label><input class="input" id="na-code" placeholder="' + esc(L('facultatif', 'optional')) + '"></div></div>' +
        '<datalist id="na-units"><option value="kg"></option><option value="g"></option><option value="T"></option><option value="L"></option><option value="m³"></option><option value="m"></option><option value="pcs"></option><option value="sac"></option><option value="carton"></option><option value="palette"></option></datalist>' +
        '<div class="grid grid2 mt10"><div class="field"><label>' + esc(L('Catégorie', 'Category')) + '</label><select class="select" id="na-cat">' + catOpts + '</select></div>' +
          '<div class="field"><label>' + esc(L('Zone', 'Zone')) + '</label><select class="select" id="na-zone">' + zoneOpts + '</select></div></div>' +
        '<div class="inline-note mt10">' + esc(L('Catégories et zones sont les vôtres : créez-les librement.', 'Categories and zones are yours: create them freely.')) + '</div>',
      foot: '<button class="btn btn-ghost" data-x="cancel">' + esc(t('c.cancel')) + '</button>' +
        '<button class="btn btn-primary" data-x="ok">' + esc(L('Créer & ajouter', 'Create & add')) + '</button>',
    });
    const q = (s) => $(s, h.el);
    q('#na-cat').addEventListener('change', async (e) => {
      if (e.target.value !== '__new') return;
      const name = await promptDlg(L('Nouvelle catégorie', 'New category'), L('Nom de la catégorie', 'Category name'), '', L('Ex. Matériaux', 'e.g. Materials'));
      if (name && name.trim()) {
        let id = ''; commit(() => { id = Model.ensureCategory(db, name); });
        e.target.insertAdjacentHTML('afterbegin', '<option value="' + id + '" selected>' + esc(name.trim()) + '</option>');
        e.target.value = id;
      } else e.target.value = '';
    });
    q('#na-zone').addEventListener('change', async (e) => {
      if (e.target.value !== '__new') return;
      const name = await promptDlg(L('Nouvelle zone', 'New zone'), L('Nom de la zone', 'Zone name'), '', L('Ex. Magasin A', 'e.g. Store A'));
      if (name && name.trim()) {
        let id = ''; commit(() => { id = Model.ensureZone(db, name); });
        e.target.insertAdjacentHTML('afterbegin', '<option value="' + id + '" selected>' + esc(name.trim()) + '</option>');
        e.target.value = id;
      } else e.target.value = '';
    });
    h.el.addEventListener('click', (e) => {
      const x = e.target.closest('[data-x]');
      if (!x) return;
      if (x.dataset.x === 'cancel') { h.close(); return; }
      const name = q('#na-name').value.trim();
      if (!name) { toast(L('Le nom est obligatoire.', 'Name is required.'), 'err'); return; }
      let id = '';
      commit(() => { id = Model.ensureArticle(db, name, q('#na-unit').value.trim(), q('#na-cat').value, q('#na-zone').value, q('#na-code').value.trim()); });
      State.mv.lines.push({ articleId: id, qty: 1 });
      h.close(); this.render();
      setTimeout(() => { const el = $$('[data-qty]', $('#view')).pop(); if (el) { el.focus(); el.select(); } }, 60);
    });
    setTimeout(() => q('#na-name').focus(), 60);
  },

  editEntity(id, onSaved) {
    const db = State.db;
    const e = id ? Model.ent(db, id) : null;
    let isSelf = e ? !!e.self : false;
    const h = sheet({
      title: e ? L('Modifier l’entité', 'Edit entity') : L('Nouvelle entité', 'New entity'),
      body: '<div class="field"><label>' + esc(L('Nom', 'Name')) + '</label><input class="input" id="ent-name" value="' + esc(e ? e.name : '') + '" placeholder="' + esc(L('Ex. Jean SARL, Perte, Casse, Dépôt A', 'e.g. Jean SARL, Loss, Breakage, Depot A')) + '"></div>' +
        '<div class="field mt10"><label>' + esc(L('Nature', 'Kind')) + '</label><select class="select" id="ent-self">' +
        '<option value="0"' + (!isSelf ? ' selected' : '') + '>' + esc(L('Partenaire / personne / cause', 'Partner / person / cause')) + '</option>' +
        '<option value="1"' + (isSelf ? ' selected' : '') + '>' + esc(L('Mon site / mon dépôt', 'My site / my depot')) + '</option></select></div>' +
        '<div class="inline-note mt10">' + esc(L('Tout est une entité : site, dépôt, fournisseur, client, personne, « Perte », « Casse », « Inconnu »…', 'Everything is an entity: site, depot, supplier, customer, person, "Loss", "Breakage", "Unknown"…')) + '</div>' +
        (e ? '<button class="btn btn-danger btn-block mt16" data-x="del">' + ico('trash') + ' ' + esc(L('Supprimer l’entité', 'Delete entity')) + '</button>' : ''),
      foot: '<button class="btn btn-ghost" data-x="cancel">' + esc(t('c.cancel')) + '</button><button class="btn btn-primary" data-x="ok">' + esc(t('c.save')) + '</button>',
    });
    h.el.addEventListener('click', (e2) => {
      const x = e2.target.closest('[data-x]');
      if (!x) return;
      const act = x.dataset.x;
      if (act === 'cancel') { h.close(); return; }
      if (act === 'del') {
        if (!confirm(L('Supprimer cette entité ?', 'Delete this entity?'))) return;
        commit(() => { db.entities = db.entities.filter((z) => z.id !== id); });
        h.close(); this.render(); return;
      }
      const name = $('#ent-name', h.el).value.trim();
      if (!name) { toast(L('Le nom est obligatoire.', 'Name is required.'), 'err'); return; }
      const self = $('#ent-self', h.el).value === '1';
      let newId = id;
      commit(() => {
        if (id) { const t0 = Model.ent(db, id); if (t0) { t0.name = name; t0.self = self; } }
        else { newId = Model.ensureEntity(db, name); const t1 = Model.ent(db, newId); if (t1) t1.self = self; }
      });
      h.close();
      if (typeof onSaved === 'function') onSaved(newId); else this.render();
    });
    setTimeout(() => { const el = $('#ent-name', h.el); if (el) el.focus(); }, 60);
  },

  /* ---------------- studio photo ---------------- */
  async _openStudio(ctxExtra) {
    const mv = State.mv;
    if (!State.prefs.photo.weather) { try { await Geo.snapshot({}); } catch (err) { /* la photo reste valable sans météo */ } }
    const ctx = Object.assign({
      note: mv.note || '', zone: State.prefs.photo.zone || '', weather: State.prefs.photo.weather || null,
    }, ctxExtra || {});
    Studio.open({
      photos: mv.photos,
      ctx: ctx,
      onText: (txt) => {
        if (!txt) return;
        mv.note = (mv.note ? mv.note.replace(/\s+$/, '') + '\n' : '') + txt;
        const ta = $('#mv-note'); if (ta) ta.value = mv.note;
      },
      onUse: () => this.render(),
      onClose: () => this.render(),
    }).catch((err) => toast(String((err && err.message) || err), 'err'));
  },

  /* ---------------- enregistrement ---------------- */
  buildRecord() {
    const mv = State.mv, db = State.db;
    const lines = (mv.lines || []).filter((l) => (l.articleId || l.name) && toNum(l.qty) > 0);
    const rec = {
      id: mv.id || uid('mv'), kind: mv.kind, from: mv.from, to: mv.to,
      carrier: (mv.carrier || '').trim(), note: (mv.note || '').trim(), ts: mv.ts || Date.now(),
      photos: (mv.photos || []).map((p) => ({ id: p.id, w: p.w, h: p.h, ts: p.ts, meta: p.meta })),
      lines: lines.map((l) => {
        const a = l.articleId ? Model.art(db, l.articleId) : null;
        return {
          articleId: l.articleId, qty: round3(toNum(l.qty)),
          snap: a ? { name: a.name, unit: a.unit, code: a.code, categoryId: a.categoryId, zoneId: a.zoneId } : { name: l.name, unit: l.unit, code: l.code || '', categoryId: l.categoryId || '', zoneId: l.zoneId || '' },
        };
      }),
      rev: (mv.rev || 0) + 1,
    };
    return rec;
  },

  async save() {
    const db = State.db, mv = State.mv;
    if (!mv) return;
    if (!mv.from || !mv.to) { toast(L('Choisissez la provenance et la destination.', 'Choose from and to.'), 'err'); return; }
    if (mv.from === mv.to) { toast(L('Provenance et destination identiques : choisissez deux entités.', 'From and to are identical: choose two entities.'), 'err'); return; }
    const rec = this.buildRecord();
    if (!rec.lines.length) { toast(L('Ajoutez au moins un article avec une quantité.', 'Add at least one item with a quantity.'), 'err'); return; }
    commit(() => {
      rec.lines.forEach((l) => {
        if (!l.articleId) {
          const cid = l.snap.categoryId || '', zid = l.snap.zoneId || '';
          l.articleId = Model.ensureArticle(db, l.snap.name, l.snap.unit, cid, zid, l.snap.code);
          l.snap = {};
        }
      });
      const i = db.movements.findIndex((m) => m.id === rec.id);
      if (i >= 0) db.movements[i] = rec; else db.movements.push(rec);
    });
    State.mv = null;
    State.lastMvId = rec.id;
    toast(L('Mouvement enregistré', 'Movement saved'), 'ok');
    go('journal');
    setTimeout(() => {
      if (State.prefs.shareAfterSave !== false) ViewJournal.share(rec.id);
    }, 220);
  },

  async remove() {
    const mv = State.mv; if (!mv || !mv.id) return;
    const ok = await confirmDlg(L('Supprimer ce mouvement ?', 'Delete this movement?'), L('Cette action est définitive.', 'This action is permanent.'), L('Supprimer', 'Delete'), true);
    if (!ok) return;
    commit(() => { State.db.movements = State.db.movements.filter((m) => m.id !== mv.id); });
    State.mv = null;
    toast(t('c.deleted'), 'ok');
    go('journal');
  },

  shareDraft() {
    const mv = State.mv, db = State.db;
    const rec = this.buildRecord();
    const preview = Object.assign({}, rec, { lines: rec.lines });
    const text = Share.movementText ? Share.movementText(preview, db) : '';
    Share.open({ title: L('Mouvement', 'Movement'), text: text, photos: rec.photos, draft: true });
  },
};
