/* ============================================================
   StockLine — modèle métier : référentiels, mouvements, soldes, rapports
   ============================================================ */
'use strict';

const Model = {
  /* ---------------- référentiels ---------------- */
  ent(db, id) { return (db.entities || []).find((e) => e.id === id) || null; },
  entName(db, id) {
    if (!id) return '—';
    const e = this.ent(db, id);
    return e ? e.name : '?';
  },
  art(db, id) { return (db.articles || []).find((a) => a.id === id) || null; },
  cat(db, id) { return (db.categories || []).find((c) => c.id === id) || null; },
  zone(db, id) { return (db.zones || []).find((z) => z.id === id) || null; },
  catName(db, id) { const c = this.cat(db, id); return c ? c.name : ''; },
  zoneName(db, id) { const z = this.zone(db, id); return z ? z.name : ''; },

  findByName(list, name) {
    const n = String(name || '').trim().toLowerCase();
    if (!n) return null;
    return (list || []).find((x) => String(x.name || '').trim().toLowerCase() === n) || null;
  },
  ensureEntity(db, name) {
    const n = String(name || '').trim();
    if (!n) return '';
    const ex = this.findByName(db.entities, n);
    if (ex) return ex.id;
    const id = uid('e');
    db.entities.push({ id, name: n, type: 'site', createdAt: Date.now() });
    return id;
  },
  ensureArticle(db, name, unit, categoryId, zoneId, code) {
    const n = String(name || '').trim();
    if (!n) return '';
    const ex = this.findByName(db.articles, n);
    if (ex) {
      if (unit && !ex.unit) ex.unit = unit;
      return ex.id;
    }
    const id = uid('a');
    db.articles.push({ id, name: n, unit: String(unit || '').trim(), code: String(code || '').trim(), categoryId: categoryId || '', zoneId: zoneId || '', createdAt: Date.now() });
    return id;
  },
  ensureCategory(db, name) {
    const n = String(name || '').trim();
    if (!n) return '';
    const ex = this.findByName(db.categories, n);
    if (ex) return ex.id;
    const id = uid('c');
    db.categories.push({ id, name: n });
    return id;
  },
  ensureZone(db, name) {
    const n = String(name || '').trim();
    if (!n) return '';
    const ex = this.findByName(db.zones, n);
    if (ex) return ex.id;
    const id = uid('z');
    db.zones.push({ id, name: n });
    return id;
  },

  /* ---------------- lignes de mouvement ---------------- */
  lines(db, mv) {
    return (mv.lines || []).map((l) => {
      const a = this.art(db, l.articleId);
      const snap = l.snap || {};
      return {
        articleId: l.articleId,
        qty: toNum(l.qty),
        name: (a && a.name) || snap.name || '?',
        unit: (a && a.unit) || snap.unit || '',
        code: (a && a.code) || snap.code || '',
        categoryId: (a && a.categoryId) || snap.categoryId || '',
        zoneId: (a && a.zoneId) || snap.zoneId || '',
        categoryName: this.catName(db, (a && a.categoryId) || snap.categoryId || ''),
        zoneName: this.zoneName(db, (a && a.zoneId) || snap.zoneId || ''),
      };
    });
  },
  mvTotal(db, mv) {
    return this.lines(db, mv).reduce((s, l) => s + l.qty, 0);
  },

  /* ---------------- stock par entité ---------------- */
  /** Quantité de chaque article détenue par `scopeId` ('' = toutes entités cumulées). */
  stock(db, scopeId, before) {
    const lim = before == null ? Infinity : +before;
    const out = new Map();
    for (const mv of db.movements || []) {
      if (mv.ts >= lim) continue;
      for (const l of mv.lines || []) {
        const q = toNum(l.qty);
        let d = 0;
        if (mv.to === scopeId) d += q;
        if (mv.from === scopeId) d -= q;
        if (!d) continue;
        out.set(l.articleId, round3((out.get(l.articleId) || 0) + d));
      }
    }
    return out;
  },
  stockTotal(db, scopeId, before) {
    let s = 0;
    this.stock(db, scopeId, before).forEach((v) => { s += v; });
    return round3(s);
  },
  /** Soldes : ce que chaque contrepartie détient de `scopeId` (sorties − entrées). */
  balances(db, scopeId, before) {
    const lim = before == null ? Infinity : +before;
    const out = new Map(); // entityId -> Map(articleId -> qty)
    for (const mv of db.movements || []) {
      if (mv.ts >= lim) continue;
      if (mv.from !== scopeId && mv.to !== scopeId) continue;
      for (const l of mv.lines || []) {
        const q = toNum(l.qty);
        let peer = '';
        let d = 0;
        if (mv.from === scopeId && mv.to !== scopeId) { peer = mv.to; d = q; }
        else if (mv.to === scopeId && mv.from !== scopeId) { peer = mv.from; d = -q; }
        if (!peer || !d) continue;
        if (!out.has(peer)) out.set(peer, new Map());
        const m = out.get(peer);
        m.set(l.articleId, round3((m.get(l.articleId) || 0) + d));
      }
    }
    return out;
  },

  /* ---------------- activité d'un article sur une période ---------------- */
  activity(db, articleId, scopeId, from, to) {
    const res = { initial: 0, inQty: 0, outQty: 0, final: 0, ins: [], outs: [], peers: [] };
    const peerMap = new Map();
    for (const mv of db.movements || []) {
      const line = (mv.lines || []).find((l) => l.articleId === articleId);
      if (!line) continue;
      const q = toNum(line.qty);
      const inScope = scopeId ? mv.to === scopeId : true;
      const outScope = scopeId ? mv.from === scopeId : true;
      if (mv.ts < +from) {
        if (mv.to === scopeId) res.initial += q;
        if (mv.from === scopeId) res.initial -= q;
        continue;
      }
      if (mv.ts >= +to) continue;
      if (mv.to === scopeId) { res.inQty += q; res.ins.push({ ts: mv.ts, mvId: mv.id, qty: q, peer: mv.from, note: mv.note || '' }); }
      if (mv.from === scopeId) { res.outQty += q; res.outs.push({ ts: mv.ts, mvId: mv.id, qty: q, peer: mv.to, note: mv.note || '' }); }
      if (mv.from === scopeId && mv.to !== scopeId) peerMap.set(mv.to, round3((peerMap.get(mv.to) || 0) + q));
      if (mv.to === scopeId && mv.from !== scopeId) peerMap.set(mv.from, round3((peerMap.get(mv.from) || 0) - q));
      void inScope; void outScope;
    }
    res.initial = round3(res.initial);
    res.inQty = round3(res.inQty);
    res.outQty = round3(res.outQty);
    res.final = round3(res.initial + res.inQty - res.outQty);
    res.peers = Array.from(peerMap.entries()).map(([id, qty]) => ({ id, qty })).filter((p) => Math.abs(p.qty) > 0.0005);
    return res;
  },

  /* ---------------- colonnes du rapport de synthèse ---------------- */
  COL_DEFAULT: {
    order: ['code', 'article', 'unit', 'category', 'zone', 'initial', 'out', 'outTotal', 'in', 'inTotal', 'bal', 'balTotal', 'final'],
    hidden: ['code', 'category', 'zone'],
  },
  colLabel(key) {
    const map = {
      code: 'rp.col_code', article: 'rp.col_article', unit: 'rp.col_unit', category: 'rp.col_category', zone: 'rp.col_zone',
      initial: 'rp.col_init', out: 'rp.col_sort', outTotal: 'rp.col_out_total', in: 'rp.col_ent', inTotal: 'rp.col_in_total',
      bal: 'rp.col_bal', balTotal: 'rp.col_bal_total', final: 'rp.col_fin',
    };
    return t(map[key] || key);
  },

  /* ---------------- moteur de rapport : synthèse ---------------- */
  synth(db, opts) {
    const o = opts || {};
    const cfg = o.cfg || {};
    const range = o.range;
    const scopeId = cfg.scope || '';
    const opt = o.columns || this.COL_DEFAULT;
    const T0 = +range.from, T1 = +range.to;
    const rows = new Map();
    const peersOut = new Set(), peersIn = new Set();
    const selfTouch = new Set();

    const touch = (aid) => {
      if (!rows.has(aid)) rows.set(aid, { id: aid, initial: 0, out: new Map(), in: new Map(), outTotal: 0, inTotal: 0 });
      return rows.get(aid);
    };

    // période : balayage
    for (const mv of db.movements || []) {
      const fromScope = scopeId ? mv.from === scopeId : false;
      const toScope = scopeId ? mv.to === scopeId : false;
      if (!fromScope && !toScope) continue;
      if (cfg.kind === 'in' && !toScope) continue;
      if (cfg.kind === 'out' && !fromScope) continue;
      for (const l of mv.lines || []) {
        const art = this.art(db, l.articleId);
        const snap = l.snap || {};
        if (cfg.articleId && l.articleId !== cfg.articleId) continue;
        if (cfg.categoryId && ((art && art.categoryId) || snap.categoryId || '') !== cfg.categoryId) continue;
        if (cfg.zoneId && ((art && art.zoneId) || snap.zoneId || '') !== cfg.zoneId) continue;
        if (cfg.text) {
          const q = String(cfg.text).toLowerCase();
          const hay = [art && art.name, snap.name, mv.note, mv.carrier, this.entName(db, mv.from), this.entName(db, mv.to)].join(' ').toLowerCase();
          if (hay.indexOf(q) < 0) continue;
        }
        const qty = toNum(l.qty);
        const r = touch(l.articleId);
        if (mv.ts < T0) {
          if (toScope) r.initial += qty;
          if (fromScope) r.initial -= qty;
          continue;
        }
        if (mv.ts >= T1) continue;
        if (toScope) {
          r.in.set(mv.from, round3((r.in.get(mv.from) || 0) + qty));
          r.inTotal += qty;
          if (!fromScope) peersIn.add(mv.from);
        }
        if (fromScope) {
          r.out.set(mv.to, round3((r.out.get(mv.to) || 0) + qty));
          r.outTotal += qty;
          if (!toScope) peersOut.add(mv.to);
        }
        if (fromScope && toScope) selfTouch.add(mv.from);
      }
    }

    const peerOrder = (set) => Array.from(set).filter(Boolean).sort((a, b) => this.entName(db, a).localeCompare(this.entName(db, b)));
    const colOut = peerOrder(peersOut);
    const colIn = peerOrder(peersIn);
    const balPeers = Array.from(new Set([].concat(colOut, colIn))).filter(Boolean)
      .sort((a, b) => this.entName(db, a).localeCompare(this.entName(db, b)));

    const list = [];
    for (const [aid, r] of rows) {
      const art = this.art(db, aid) || {};
      const anyLine = (db.movements || []).flatMap((m) => m.lines || []).find((l) => l.articleId === aid) || {};
      const snap = anyLine.snap || {};
      const initial = round3(r.initial);
      const outTotal = round3(r.outTotal), inTotal = round3(r.inTotal);
      const per = {};
      const bal = {};
      let balTotal = 0;
      for (const p of balPeers) {
        const v = round3((r.out.get(p) || 0) - (r.in.get(p) || 0));
        bal[p] = v;
        balTotal += v;
      }
      balTotal = round3(balTotal);
      for (const p of colOut) per['out:' + p] = r.out.get(p) || 0;
      for (const p of colIn) per['in:' + p] = r.in.get(p) || 0;
      const row = {
        id: aid,
        code: art.code || snap.code || '',
        article: art.name || snap.name || '?',
        unit: art.unit || snap.unit || '',
        category: this.catName(db, art.categoryId || snap.categoryId || '') || '—',
        zone: this.zoneName(db, art.zoneId || snap.zoneId || '') || '—',
        initial, out: r.out, in: r.in, outTotal, inTotal, bal, balTotal,
        final: round3(initial + inTotal - outTotal),
        per,
      };
      // filtre de sortie : ne garder que les lignes ayant une activité ou un stock
      const active = Math.abs(initial) > 0.0005 || Math.abs(outTotal) > 0.0005 || Math.abs(inTotal) > 0.0005 || Math.abs(row.final) > 0.0005;
      if (!active && !cfg.showEmpty) continue;
      // filtre de colonnes (préserve la cohérence du filtre)
      if ((cfg.onlyOut && outTotal === 0) || (cfg.onlyIn && inTotal === 0) || (cfg.onlyBal && Math.abs(balTotal) < 0.0005)) continue;
      list.push(row);
    }
    list.sort((a, b) => a.article.localeCompare(b.article));

    const totals = { initial: 0, outTotal: 0, inTotal: 0, balTotal: 0, final: 0, out: {}, in: {}, bal: {} };
    for (const p of colOut) totals.out[p] = 0;
    for (const p of colIn) totals.in[p] = 0;
    for (const p of balPeers) totals.bal[p] = 0;
    for (const r of list) {
      totals.initial += r.initial; totals.outTotal += r.outTotal; totals.inTotal += r.inTotal; totals.balTotal += r.balTotal; totals.final += r.final;
      for (const p of colOut) totals.out[p] = round3(totals.out[p] + (r.per['out:' + p] || 0));
      for (const p of colIn) totals.in[p] = round3(totals.in[p] + (r.per['in:' + p] || 0));
      for (const p of balPeers) totals.bal[p] = round3(totals.bal[p] + (r.bal[p] || 0));
    }
    ['initial', 'outTotal', 'inTotal', 'balTotal', 'final'].forEach((k) => { totals[k] = round3(totals[k]); });

    return {
      cols: { order: (opt.order || this.COL_DEFAULT.order).slice(), hidden: (opt.hidden || []).slice() },
      colOut, colIn, balPeers, rows: list, totals,
      scope: { id: scopeId, name: scopeId ? this.entName(db, scopeId) : t('rp.pick_entity') },
      range,
    };
  },

  /* ---------------- moteur de rapport : chronologie ---------------- */
  chrono(db, opts) {
    const cfg = (opts && opts.cfg) || {};
    const range = opts.range;
    const scopeId = cfg.scope || '';
    const grain = cfg.grain || 'movement';
    const T0 = +range.from, T1 = +range.to;
    const rows = [];

    const stockBefore = this.stock(db, scopeId, T0); // Map articleId -> qty
    const running = new Map(stockBefore);
    const mvs = (db.movements || []).filter((mv) => mv.ts >= T0 && mv.ts < T1).sort((a, b) => a.ts - b.ts);

    for (const mv of mvs) {
      const fromScope = scopeId ? mv.from === scopeId : false;
      const toScope = scopeId ? mv.to === scopeId : false;
      if (!fromScope && !toScope) continue;
      if (cfg.kind === 'in' && !toScope) continue;
      if (cfg.kind === 'out' && !fromScope) continue;
      for (const l of this.lines(db, mv)) {
        const art = this.art(db, l.articleId);
        if (cfg.articleId && l.articleId !== cfg.articleId) continue;
        if (cfg.categoryId && l.categoryId !== cfg.categoryId) continue;
        if (cfg.zoneId && l.zoneId !== cfg.zoneId) continue;
        if (cfg.text) {
          const q = String(cfg.text).toLowerCase();
          const hay = [l.name, mv.note, mv.carrier, this.entName(db, mv.from), this.entName(db, mv.to)].join(' ').toLowerCase();
          if (hay.indexOf(q) < 0) continue;
        }
        const delta = (toScope ? l.qty : 0) - (fromScope ? l.qty : 0);
        const after = round3((running.get(l.articleId) || 0) + delta);
        running.set(l.articleId, after);
        rows.push({
          ts: mv.ts, mvId: mv.id, kind: delta > 0 ? 'in' : (delta < 0 ? 'out' : 'self'),
          fromName: this.entName(db, mv.from), toName: this.entName(db, mv.to),
          fromId: mv.from, toId: mv.to,
          articleId: l.articleId, article: l.name, unit: l.unit, code: l.code || '',
          category: l.categoryName || '—', zone: l.zoneName || '—',
          qty: l.qty, after, carrier: mv.carrier || '', note: mv.note || '',
          photos: (mv.photos || []).length, art: art ? 1 : 0,
        });
      }
    }

    if (grain === 'movement') {
      return { grain, rows, totals: this._totalsFromRows(rows), scope: { id: scopeId, name: scopeId ? this.entName(db, scopeId) : t('rp.pick_entity') }, range };
    }

    /* regroupement par seau : jour / semaine / mois */
    const buckets = new Map();
    const keyOf = (d) => {
      if (grain === 'day') return ymd(d);
      if (grain === 'week') return ymd(mondayOf(d));
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    };
    const bStockStart = new Map();
    const runningAll = new Map(stockBefore);
    for (const r of rows) {
      const d = new Date(r.ts);
      const k = keyOf(d);
      if (!buckets.has(k)) {
        // stock total au début de ce seau = somme des stocks courants au moment où le seau commence
        buckets.set(k, { key: k, tsStart: d, mvIds: new Set(), items: new Set(), inQty: 0, outQty: 0, bal: 0, rowsCount: 0, initTotal: 0, finalTotal: 0, notes: [] });
        let s = 0; runningAll.forEach((v) => { s += v; });
        bStockStart.set(k, round3(s));
      }
      const b = buckets.get(k);
      const delta = (r.kind === 'in' ? r.qty : 0) - (r.kind === 'out' ? r.qty : 0);
      b.mvIds.add(r.mvId); b.items.add(r.article); b.rowsCount++;
      if (r.kind === 'in') b.inQty += r.qty; else if (r.kind === 'out') b.outQty += r.qty;
      b.bal = round3(b.inQty - b.outQty);
      b.initTotal = bStockStart.get(k);
      b.finalTotal = round3(b.initTotal + b.bal);
      const cur = runningAll.get(r.articleId) || 0;
      runningAll.set(r.articleId, round3(cur + delta));
    }
    const list = Array.from(buckets.values()).sort((a, b) => a.tsStart - b.tsStart).map((b) => ({
      key: b.key, ts: b.tsStart.getTime(), label: grain === 'day' ? dayName(b.tsStart) : (grain === 'week' ? ((LANG === 'fr' ? 'Semaine ' : 'Week ') + isoWeekNum(b.tsStart) + ' · ' + ymd(mondayOf(b.tsStart))) : (monthName(b.tsStart.getMonth()) + ' ' + b.tsStart.getFullYear())),
      moves: b.mvIds.size, items: Array.from(b.items).join(', '), inQty: round3(b.inQty), outQty: round3(b.outQty), bal: round3(b.bal),
      init: b.initTotal, fin: b.finalTotal,
    }));
    const totals = {
      moves: rows.reduce((s, r) => s + 0, 0) || list.reduce((s, r) => s + r.moves, 0),
      inQty: round3(list.reduce((s, r) => s + r.inQty, 0)),
      outQty: round3(list.reduce((s, r) => s + r.outQty, 0)),
      bal: round3(list.reduce((s, r) => s + r.bal, 0)),
    };
    return { grain, grouped: list, rows, totals, scope: { id: scopeId, name: scopeId ? this.entName(db, scopeId) : t('rp.pick_entity') }, range };
  },
  _totalsFromRows(rows) {
    let inQty = 0, outQty = 0;
    for (const r of rows) { if (r.kind === 'in') inQty += r.qty; else if (r.kind === 'out') outQty += r.qty; }
    return { inQty: round3(inQty), outQty: round3(outQty), bal: round3(outQty - inQty), moves: new Set(rows.map((r) => r.mvId)).size };
  },

  /* ---------------- filtre du journal ---------------- */
  journal(db, f) {
    const q = String((f && f.text) || '').toLowerCase();
    const range = f && f.period ? Period.range(f.period) : null;
    const list = (db.movements || []).filter((mv) => {
      if (range && (mv.ts < +range.from || mv.ts >= +range.to)) return false;
      if (f && f.kind && mv.kind !== f.kind) return false;
      if (f && f.entity && mv.from !== f.entity && mv.to !== f.entity) return false;
      if (q) {
        const hay = [this.entName(db, mv.from), this.entName(db, mv.to), mv.note, mv.carrier]
          .concat(this.lines(db, mv).map((l) => l.name + ' ' + l.unit)).join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (f && f.articleId) if (!(mv.lines || []).some((l) => l.articleId === f.articleId)) return false;
      return true;
    }).sort((a, b) => b.ts - a.ts);
    return list;
  },

  monthActivity(db, from, to) {
    // petites séries pour la tuile d'accueil
    const days = new Array(7).fill(0);
    for (const mv of db.movements || []) {
      if (mv.ts >= +from && mv.ts < +to) {
        const idx = (new Date(mv.ts).getDay() + 6) % 7;
        days[idx] += 1;
      }
    }
    void days;
    return {};
  },
};

if (typeof module !== 'undefined' && module.exports) module.exports = { Model };
