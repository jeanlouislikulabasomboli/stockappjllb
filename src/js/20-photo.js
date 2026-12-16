/* ============================================================
   StockLine — studio photo : caméra, estampille, annotations, collage, OCR
   ============================================================ */
'use strict';

const MAXSIDE = 1600;

function fitCanvas(src, maxSide) {
  const w0 = src.videoWidth || src.naturalWidth || src.width;
  const h0 = src.videoHeight || src.naturalHeight || src.height;
  const k = Math.min(1, (maxSide || MAXSIDE) / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w0 * k));
  c.height = Math.max(1, Math.round(h0 * k));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image illisible'));
    im.src = src;
  });
}
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function wrapLines(ctx, text, maxW) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Dessine l'estampille (date, heure, météo, zone, note) sur un canvas. */
function drawStamp(ctx, W, H, meta) {
  const m = meta || {};
  const pad = Math.round(W * 0.022);
  const base = Math.max(11, Math.round(W * 0.0195));
  const lines = [];
  const d = new Date(m.ts || Date.now());
  lines.push({ t: fmtDateShort(d) + '  ' + fmtTime(d), bold: true, size: base * 1.12 });
  const wm = m.weather;
  const wxTxt = wm ? (wm.label || '') + (wm.tempC != null ? ' · ' + Math.round(wm.tempC) + '°C' : '') : '';
  lines.push({ t: [wxTxt, m.zone || ''].filter(Boolean).join('   ·   '), size: base });
  if (m.note) lines.push({ t: m.note, size: base, wrap: true });
  if (m.kind === 'collage') lines.unshift({ t: 'COLLAGE · ' + (m.count || '') + ' photos', bold: true, size: base * 1.05 });
  if (m.kind === 'scan') lines.unshift({ t: 'SCAN DOCUMENT', bold: true, size: base * 1.05 });

  ctx.save();
  const maxW = W - pad * 2;
  const measure = (l) => { ctx.font = (l.bold ? '700 ' : '500 ') + Math.round(l.size) + 'px ' + 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; return l.wrap ? wrapLines(ctx, l.t, maxW - base * 1.9) : [l.t]; };
  let blocks = lines.map((l) => ({ l, rows: measure(l) }));
  // limite à 4 lignes de note
  blocks = blocks.map((b) => (b.rows.length > 4 ? Object.assign(b, { rows: b.rows.slice(0, 4) }) : b));
  let blockH = 0;
  blocks.forEach((b) => { blockH += b.rows.length * Math.round(b.l.size * 1.36) + 2; });
  const boxH = blockH + base * 1.3;
  const y0 = H - pad - boxH;
  ctx.fillStyle = 'rgba(6,14,10,0.62)';
  rr(ctx, pad, y0, maxW, boxH, base * 0.9); ctx.fill();
  ctx.fillStyle = '#1ea672';
  rr(ctx, pad, y0, Math.max(3, base * 0.34), boxH, base * 0.3); ctx.fill();
  let y = y0 + base * 0.95;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  blocks.forEach((b) => {
    ctx.font = (b.l.bold ? '700 ' : '500 ') + Math.round(b.l.size) + 'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
    b.rows.forEach((row) => { ctx.fillText(row, pad + base * 1.15, y); y += Math.round(b.l.size * 1.36); });
    y += 2;
  });
  ctx.restore();
}

/** Applique les annotations (flèches, zones de mesure, textes). */
function drawAnnots(ctx, W, H, annots) {
  const s = Math.max(2, W / 520);
  for (const a of annots || []) {
    const x1 = a.x1 * W, y1 = a.y1 * H, x2 = a.x2 * W, y2 = a.y2 * H;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (a.type === 'arrow') {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const head = Math.max(10 * s, 16 * s);
      ctx.strokeStyle = '#ffd23f'; ctx.fillStyle = '#ffd23f';
      ctx.lineWidth = 3.6 * s;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(ang) * head * 0.7, y2 - Math.sin(ang) * head * 0.7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
      ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
      ctx.closePath(); ctx.fill();
    } else if (a.type === 'box') {
      const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      ctx.strokeStyle = '#39d98a'; ctx.lineWidth = 3 * s;
      ctx.setLineDash([11 * s, 7 * s]);
      ctx.strokeRect(x, y, Math.max(4, w), Math.max(4, h));
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(57,217,138,0.16)'; ctx.fillRect(x, y, Math.max(4, w), Math.max(4, h));
      if (a.label) {
        ctx.font = '700 ' + Math.round(15 * s) + 'px system-ui,sans-serif';
        const tw = ctx.measureText(a.label).width + 14 * s;
        ctx.fillStyle = 'rgba(8,18,13,0.86)';
        rr(ctx, x, Math.max(0, y - 22 * s), tw, 22 * s, 6 * s); ctx.fill();
        ctx.fillStyle = '#39d98a'; ctx.textBaseline = 'top';
        ctx.fillText(a.label, x + 7 * s, Math.max(0, y - 18 * s));
      }
    } else if (a.type === 'text') {
      ctx.font = '700 ' + Math.round(17 * s) + 'px system-ui,sans-serif';
      const tw = ctx.measureText(a.label || '').width + 18 * s;
      ctx.fillStyle = 'rgba(8,18,13,0.86)';
      rr(ctx, x1, y1 - 24 * s, tw, 26 * s, 7 * s); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.textBaseline = 'top';
      ctx.fillText(a.label || '', x1 + 9 * s, y1 - 19 * s);
    }
    ctx.restore();
  }
}

const Studio = {
  /** Ouvre le studio. opts = { photos:[], ctx:{note, zone, weather}, onText(text) } */
  async open(opts) {
    const o = opts || {};
    const st = {
      photos: o.photos || [],
      ctx: o.ctx || {},
      facing: 'environment',
      stream: null, raw: null, annots: [], tool: null, draft: null,
      stamp: State.prefs.photo.stamp !== false,
      meta: {}, phase: 'camera', ocrBusy: false,
    };
    const root = document.createElement('div');
    root.className = 'ps';
    document.body.appendChild(root);
    this._st = st;
    this._root = root;
    this._onText = typeof o.onText === 'function' ? o.onText : null;
    this._onUse = typeof o.onUse === 'function' ? o.onUse : null;
    this._opts = o;

    const cleanup = () => {
      if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; }
      root.remove();
      document.removeEventListener('keydown', onKey);
      if (typeof o.onClose === 'function') o.onClose();
    };
    const onKey = (e) => { if (e.key === 'Escape') cleanup(); };
    document.addEventListener('keydown', onKey);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'close') cleanup();
      else if (a === 'shoot') Studio._shoot();
      else if (a === 'retake') return Studio._toCamera();
      else if (a === 'use') Studio._use();
      else if (a === 'flip') { st.facing = st.facing === 'environment' ? 'user' : 'environment'; Studio._startCam(); }
      else if (a === 'gallery') $('#ps-file', root).click();
      else if (a === 'tool') Studio._setTool(b.dataset.tool);
      else if (a === 'undo') { st.annots.pop(); Studio._render(); }
      else if (a === 'clear') { st.annots = []; Studio._render(); }
      else if (a === 'stamp') { st.stamp = !st.stamp; Studio._render(); }
      else if (a === 'ocr') Studio._ocr();
    });
    root.addEventListener('change', async (e) => {
      if (e.target.id !== 'ps-file') return;
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const url = await fileToDataUrl(f);
      const im = await loadImage(url);
      st.raw = fitCanvas(im, MAXSIDE);
      st.meta.kind = 'photo';
      Studio._toPreview();
    });

    const zone = st.ctx.zone || State.prefs.photo.zone || '';
    st.meta = { ts: Date.now(), zone: zone, note: (st.ctx.note || '').slice(0, 180), weather: st.ctx.weather || null, kind: 'photo' };
    if (!st.meta.weather && State.prefs.photo.weather) st.meta.weather = State.prefs.photo.weather;

    root.innerHTML =
      '<div class="ps-top"><button class="ps-btn" data-act="close" aria-label="' + esc(t('c.close')) + '">' + ico('x') + '</button>' +
      '<div class="t">' + esc(t('ph.title')) + '</div>' +
      '<button class="ps-btn" data-act="flip" aria-label="' + esc(t('ph.flip')) + '">' + ico('refresh') + '</button></div>' +
      '<div class="ps-stage" id="ps-stage"><video id="ps-video" autoplay playsinline muted></video>' +
      '<canvas id="ps-canvas" class="hide"></canvas>' +
      '<div id="ps-hint" class="stamp" style="text-align:center"></div></div>' +
      '<div class="ps-tools" id="ps-tools"></div>' +
      '<div class="ps-bar" id="ps-bar"></div>' +
      '<input type="file" id="ps-file" accept="image/*" capture="environment" class="hide">';
    await this._startCam();
    return { cleanup };
  },
  _st: null, _root: null,

  async _startCam() {
    const st = this._st, root = this._root;
    const v = $('#ps-video', root);
    if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; }
    $('#ps-canvas', root).classList.add('hide');
    v.classList.remove('hide');
    this._layout('camera');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      st.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: st.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      v.srcObject = st.stream;
      await v.play().catch(() => {});
      $('#ps-hint', root).textContent = '';
    } catch (e) {
      $('#ps-hint', root).textContent = t('ph.no_cam');
    }
  },
  _layout(phase) {
    const st = this._st, root = this._root;
    const tools = $('#ps-tools', root), bar = $('#ps-bar', root);
    if (phase === 'camera') {
      tools.innerHTML = '';
      bar.innerHTML =
        '<button class="ps-btn" data-act="gallery" aria-label="' + esc(t('ph.import')) + '">' + ico('layers') + '</button>' +
        '<button class="ps-btn main" data-act="shoot" aria-label="' + esc(t('ph.shoot')) + '">' + ico('camera') + '</button>' +
        '<button class="ps-btn" data-act="close" aria-label="' + esc(t('c.close')) + '">' + ico('x') + '</button>';
      return;
    }
    tools.innerHTML =
      '<button data-tool="arrow" data-act="tool">' + ico('arrowUp') + ' ' + esc(t('ph.arrow')) + '</button>' +
      '<button data-tool="box" data-act="tool">' + ico('grid') + ' ' + esc(t('ph.box')) + '</button>' +
      '<button data-tool="text" data-act="tool">' + ico('edit') + ' ' + esc(t('ph.text')) + '</button>' +
      '<button data-act="undo">' + ico('arrowLeft') + ' ' + esc(t('ph.undo')) + '</button>' +
      '<button data-act="clear">' + ico('trash') + ' ' + esc(t('ph.clear')) + '</button>' +
      '<button data-act="stamp">' + ico('sun') + ' ' + esc(t('ph.stamp_note')) + '</button>' +
      '<button data-act="ocr">' + ico('scan') + ' ' + esc(t('ph.ocr')) + '</button>';
    bar.innerHTML =
      '<button class="ps-btn" data-act="retake" aria-label="' + esc(t('ph.retake')) + '">' + ico('refresh') + '</button>' +
      '<button class="btn btn-primary btn-lg" data-act="use" style="flex:1;max-width:220px">' + ico('check') + ' ' + esc(t('ph.use')) + '</button>';
    this._syncTools();
  },
  _syncTools() {
    const st = this._st, root = this._root;
    $$('[data-tool]', root).forEach((b) => b.classList.toggle('on', st.tool === b.dataset.tool));
    const stb = $('[data-act="stamp"]', root);
    if (stb) stb.classList.toggle('on', !!st.stamp);
  },

  async _shoot() {
    const st = this._st, root = this._root;
    const v = $('#ps-video', root);
    if (!v || !v.videoWidth) { toast(t('ph.no_cam'), 'err'); return; }
    st.raw = fitCanvas(v, MAXSIDE);
    st.meta = Object.assign({}, st.meta, { ts: Date.now() });
    this._toPreview();
  },
  _toPreview() {
    const st = this._st, root = this._root;
    $('#ps-video', root).classList.add('hide');
    const cv = $('#ps-canvas', root);
    cv.classList.remove('hide');
    st.phase = 'preview';
    st.annots = [];
    st.tool = null;
    this._layout('preview');
    const cv2 = this._render();
    cv2.onpointerdown = (e) => {
      if (!st.tool) return;
      e.preventDefault();
      const r = cv2.getBoundingClientRect();
      const p = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      cv2.setPointerCapture(e.pointerId);
      if (st.tool === 'text') { this._askLabel(p); return; }
      st.draft = { type: st.tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, label: '' };
      st.annots.push(st.draft);
    };
    cv2.onpointermove = (e) => {
      if (!st.draft) return;
      const r = cv2.getBoundingClientRect();
      st.draft.x2 = (e.clientX - r.left) / r.width;
      st.draft.y2 = (e.clientY - r.top) / r.height;
      this._render();
    };
    cv2.onpointerup = async () => {
      if (!st.draft) return;
      const d = st.draft;
      st.draft = null;
      if (Math.abs(d.x2 - d.x1) < 0.012 && Math.abs(d.y2 - d.y1) < 0.012) {
        st.annots = st.annots.filter((a) => a !== d);
        this._render();
        return;
      }
      if (d.type === 'box') await this._askLabel({}, d);
    };
    this._syncTools();
  },
  async _askLabel(pos, target) {
    const st = this._st;
    const label = await promptDlg(t('ph.box'), t('ph.measure_ph'), '', '25 kg');
    if (target) { target.label = label || ''; this._render(); return; }
    if (!label) return;
    st.annots.push({ type: 'text', x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y, label: label });
    this._render();
  },
  _setTool(tool) {
    const st = this._st;
    st.tool = st.tool === tool ? null : tool;
    this._syncTools();
  },
  _render() {
    const st = this._st, root = this._root;
    const out = $('#ps-canvas', root);
    const W = st.raw.width, H = st.raw.height;
    if (out.width !== W) out.width = W;
    if (out.height !== H) out.height = H;
    const ctx = out.getContext('2d');
    ctx.drawImage(st.raw, 0, 0);
    drawAnnots(ctx, W, H, st.annots);
    if (st.stamp) drawStamp(ctx, W, H, st.meta);
    return out;
  },
  async _ocr() {
    const st = this._st, root = this._root;
    if (st.ocrBusy) return;
    st.ocrBusy = true;
    const btn = $('[data-act="ocr"]', root);
    if (btn) { btn.disabled = true; btn.textContent = t('ph.ocr_busy'); }
    toast(t('ph.ocr_busy'));
    try {
      const c = fitCanvas(st.raw, 1400);
      const dataUrl = c.toDataURL('image/jpeg', 0.86);
      const r = await fetch('/api/ocr', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: dataUrl, lang: LANG === 'fr' ? 'fre' : 'eng', key: State.prefs.ocrKey || '' }),
      });
      const j = await r.json().catch(() => ({}));
      const text = (j && j.text ? String(j.text) : '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      if (!j.ok || !text) throw new Error(j.error || 'ocr');
      st.meta.ocr = text.slice(0, 2000);
      st.meta.kind = 'scan';
      if (typeof this._onText === 'function') this._onText(text);
      toast(t('ph.ocr_done'), 'ok');
      this._render();
    } catch (e) {
      toast(t('ph.ocr_fail') + (e && e.message ? ' (' + e.message + ')' : ''), 'err');
    } finally {
      st.ocrBusy = false;
      if (btn) { btn.disabled = false; }
      this._syncTools();
    }
  },
  async _use() {
    const st = this._st, root = this._root;
    const cv = this._render();
    const dataUrl = cv.toDataURL('image/jpeg', 0.86);
    const id = uid('ph');
    await Photos.put(id, dataUrl);
    const ref = {
      id: id, w: cv.width, h: cv.height, ts: st.meta.ts,
      meta: {
        ts: st.meta.ts, zone: st.meta.zone || '', note: st.meta.note || '', weather: st.meta.weather || null,
        kind: st.meta.kind || 'photo', ocr: st.meta.ocr || '',
      },
    };
    st.photos.push(ref);
    toast(t('ph.saved'), 'ok');
    if (typeof this._onUse === 'function') this._onUse(ref);
    // retour à la caméra pour enchaîner les prises
    st.annots = []; st.raw = null;
    st.meta = { ts: Date.now(), zone: st.meta.zone, note: st.ctx.note || '', weather: st.ctx.weather || st.meta.weather, kind: 'photo' };
    await this._startCam();
  },
  _toCamera() {
    const st = this._st;
    st.annots = []; st.draft = null; st.raw = null; st.phase = 'camera';
    this._startCam();
  },
};

function fileToDataUrl(f) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error('lecture impossible'));
    r.readAsDataURL(f);
  });
}

/* ------------------------------------------------------------ collage */
const Collage = {
  LAYOUTS: [
    { id: 'g2', n: 2, cols: 1, rows: 2 },
    { id: 'g3', n: 3, cols: 1, rows: 3 },
    { id: 'g4', n: 4, cols: 2, rows: 2 },
    { id: 'g6', n: 6, cols: 3, rows: 2 },
  ],
  open(photos, onDone) {
    const list = (photos || []).slice(0, 6);
    if (list.length < 2) { toast(t('mv.collage_hint')); return; }
    let layout = this.LAYOUTS.find((l) => l.n >= list.length) || this.LAYOUTS[this.LAYOUTS.length - 1];
    /* ordre des images dans les cases */
    let order = list.map((_, i) => i).slice(0, layout.n);
    while (order.length < layout.n) order.push(-1);

    const h = sheet({
      title: t('ph.collage_title'),
      size: 'wide',
      body: '<div class="seg" id="cg-layout"></div><div class="ph-grid" id="cg-grid" style="grid-template-columns:repeat(3,1fr);margin:12px 0"></div>' +
            '<div class="inline-note mb10">' + esc(t('ph.collage_pick')) + '</div>' +
            '<canvas id="cg-canvas" style="max-width:100%;border-radius:12px;border:1px solid var(--line);display:block;margin:0 auto"></canvas>',
      foot: '<button class="btn grow" data-cg="cancel">' + esc(t('c.cancel')) + '</button>' +
            '<button class="btn btn-primary grow" data-cg="build">' + ico('check') + ' ' + esc(t('ph.collage_build')) + '</button>',
    });
    const el = h.el;
    const drawLayouts = () => {
      $('#cg-layout', el).innerHTML = this.LAYOUTS.map((l) =>
        '<button data-cg-layout="' + l.id + '" aria-pressed="' + (l.id === layout.id) + '">' + l.cols + '×' + l.rows + '</button>').join('');
    };
    const drawGrid = () => {
      const g = $('#cg-grid', el);
      g.innerHTML = order.map((idx, slot) => {
        const p = idx >= 0 && list[idx] ? list[idx] : null;
        return '<div class="ps-slot' + (p ? ' filled' : '') + '" data-cg-slot="' + slot + '" style="background:#dfe7e2">' +
          (p ? '<img data-phid="' + p.id + '" alt="">' : '<span style="color:#7f9c8d">+</span>') + '</div>';
      }).join('');
      hydratePhotos(g);
      $$('[data-phid]', g).forEach((im) => Photos.get(im.dataset.phid).then((s) => { if (s) im.src = s; }));
    };
    drawLayouts(); drawGrid();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cg-layout],[data-cg],[data-cg-slot]');
      if (!b) return;
      if (b.dataset.cgLayout) {
        layout = this.LAYOUTS.find((l) => l.id === b.dataset.cgLayout);
        const next = [];
        for (let i = 0; i < layout.n; i++) next.push(order[i] != null ? order[i] : (list[i] ? i : -1));
        order = next; drawLayouts(); drawGrid(); return;
      }
      if (b.dataset.cgSlot != null) {
        const slot = Number(b.dataset.cgSlot);
        this._pick(slot, order, list).then((res) => { if (res) { order = res; drawGrid(); } });
        return;
      }
      if (b.dataset.cg === 'cancel') { h.close(); return; }
      if (b.dataset.cg === 'build') {
        const picked = order.filter((i) => i >= 0 && list[i]);
        if (picked.length < 2) { toast(t('mv.collage_hint')); return; }
        this.build(picked.map((i) => list[i]), layout).then((ref) => { h.close(); if (onDone) onDone(ref); });
      }
    });
  },
  _pick(slot, order, list) {
    return new Promise((resolve) => {
      const h = sheet({
        title: t('ph.collage_pick'),
        body: '<div class="ph-grid" id="pk">' + list.map((p, i) => '<div class="ph-item" data-pick="' + i + '"><img data-phid="' + p.id + '" alt=""></div>').join('') +
              '<div class="mt10"><button class="btn btn-block btn-sm" data-pick="-1">' + esc(t('c.none')) + '</button></div>',
        onClose: () => resolve(null),
      });
      h.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pick]');
        if (!b) return;
        const v = Number(b.dataset.pick);
        const next = order.slice();
        if (v >= 0) {
          const prev = next.indexOf(v);
          if (prev >= 0) next[prev] = next[slot];
        }
        next[slot] = v;
        h.close(); resolve(next);
      });
    });
  },
  async build(photos, layout) {
    const W = 1500, gap = 14;
    const cw = Math.floor((W - gap * (layout.cols + 1)) / layout.cols);
    const ch = Math.floor(cw * 0.78);
    const ch2 = Math.floor(cw * 0.78);
    const H = gap + (ch2 + gap) * layout.rows;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0b120e'; ctx.fillRect(0, 0, W, H);
    let k = 0;
    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const x = gap + c * (cw + gap), y = gap + r * (ch2 + gap);
        const ref = photos[k++];
        if (!ref) continue;
        const src = await Photos.get(ref.id);
        if (!src) continue;
        const im = await loadImage(src);
        // cover
        const sc = Math.max(cw / im.width, ch2 / im.height);
        const sw = cw / sc, sh = ch2 / sc;
        const sx = (im.width - sw) / 2, sy = (im.height - sh) / 2;
        ctx.save();
        rr(ctx, x, y, cw, ch2, 12); ctx.clip();
        ctx.drawImage(im, sx, sy, sw, sh, x, y, cw, ch2);
        ctx.restore();
      }
    }
    const now = Date.now();
    const meta = { ts: now, zone: (photos[0] && photos[0].meta.zone) || '', note: (photos[0] && photos[0].meta.note) || '', weather: (photos[0] && photos[0].meta.weather) || null, kind: 'collage', count: photos.length };
    drawStamp(ctx, W, H, meta);
    const dataUrl = cv.toDataURL('image/jpeg', 0.86);
    const id = uid('ph');
    await Photos.put(id, dataUrl);
    return { id: id, w: W, h: H, ts: now, meta: Object.assign({}, meta) };
  },
};
