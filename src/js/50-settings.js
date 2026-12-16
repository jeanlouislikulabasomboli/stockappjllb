/* ============================================================
   StockLine — réglages, intégrations (Telegram, WhatsApp, e-mail), données
   ============================================================ */
'use strict';

const GUIDE_STEPS = [
  {
    t: ['StockLine fonctionne sans rien connecter', 'StockLine works with nothing connected'],
    fr: 'Tout est déjà utilisable : mouvements, photos, stock, rapports, export PDF/CSV. Tout est enregistré sur l’appareil. Pour retrouver les données sur un autre appareil, branchez le stockage Telegram (2 minutes, gratuit).',
    en: 'Everything already works: movements, photos, stock, reports, PDF/CSV export. Data is saved on the device. To get the same data on another device, connect Telegram storage (2 minutes, free).',
  },
  {
    t: ['1 · Stockage cloud Telegram (indispensable pour tous vos appareils)', '1 · Telegram cloud storage (required for all your devices)'],
    fr: 'a) Telegram → Réglages → Appareils → Apps… ou écrivez à @BotFather → /newbot → copiez le jeton (token).\nb) Écrivez à votre bot, puis ouvrez https://api.telegram.org/bot<JETON>/getUpdates et copiez le chat.id (ou créez un canal privé, ajoutez-y le bot comme administrateur, et mettez @nomducanal ou -100… dans « Identifiant du canal »).\nc) Collez Jeton + Chat dans les champs ci-dessous, appuyez sur « Tester », puis « Envoyer maintenant ». Sur un autre appareil : mêmes champs, puis « Récupérer ».',
    en: 'a) Telegram → Settings → Devices → Apps… or message @BotFather → /newbot → copy the token.\nb) Message your bot, open https://api.telegram.org/bot<TOKEN>/getUpdates and copy chat.id (or create a private channel, add the bot as admin, and paste @channelname or -100… in “Channel id”).\nc) Paste Token + Chat below, press “Test”, then “Push now”. On another device: same fields, then “Pull”.',
  },
  {
    t: ['2 · WhatsApp (envoi sans quitter votre travail)', '2 · WhatsApp (send without leaving your work)'],
    fr: 'Mode « lien » (par défaut, gratuit, sans installation) : l’application ouvre WhatsApp avec le message et les photos collages / le fiche prêts à envoyer au contact choisi.\nMode « passerelle » : si vous avez un serveur WhatsApp Web (WPPConnect, wa-automate ou équivalent) accessible à une adresse, indiquez-la : l’application envoie alors les messages et images directement, sans ouvrir WhatsApp.',
    en: '“Link” mode (default, free, nothing to install): the app opens WhatsApp with the message and collage/photos ready to send to the chosen contact.\n“Bridge” mode: if you run a WhatsApp Web server (WPPConnect, wa-automate or similar) at a reachable address, enter it: the app then sends messages and images directly without opening WhatsApp.',
  },
  {
    t: ['3 · E-mail', '3 · E-mail'],
    fr: 'Sans clé : l’application ouvre un brouillon dans votre messagerie (expéditeur, texte, photos prêts).\nAvec une clé Resend (gratuite jusqu’à 100 e-mails/jour, resend.com) : les rapports CSV et photos sont envoyés directement. Renseignez la clé et l’expéditeur vérifié.',
    en: 'Without a key: the app opens a draft in your mail app (recipient, text, photos ready).\nWith a Resend key (free up to 100 e-mails/day, resend.com): CSV reports and photos are sent directly. Enter the key and a verified sender.',
  },
  {
    t: ['4 · Photos & lecture de documents (optionnel)', '4 · Photos & document scanning (optional)'],
    fr: 'La caméra et les photos horodatées (date, heure, météo, zone, annotation, flèches, zones de mesure) fonctionnent hors ligne. Pour lire le texte d’un bon de livraison ou d’un billet (OCR), ajoutez une clé OCR.space gratuite (ocr.space/ocrapi) ; sans clé, le serveur d’OCR peut refuser.',
    en: 'Camera and time-stamped photos (date, time, weather, zone, annotation, arrows, measure zones) work offline. To read text from a delivery slip or a ticket (OCR), add a free OCR.space key (ocr.space/ocrapi); without a key the OCR server may refuse.',
  },
  {
    t: ['5 · Contacts', '5 · Contacts'],
    fr: 'Créez vos contacts ici (nom, numéro WhatsApp, identifiant Telegram, e-mail). Ensuite, avant de valider un mouvement ou depuis un rapport, choisissez « Partager » et cochez les contacts et les plateformes : message envoyé sans quitter l’application.',
    en: 'Create your contacts here (name, WhatsApp number, Telegram id, e-mail). Then, before confirming a movement or from a report, choose “Share” and tick contacts and platforms: messages are sent without leaving the app.',
  },
];

const ViewSettings = {
  render() {
    const db = State.db, v = $('#view');
    const tg = db.integrations.telegram || {}, wa = db.integrations.whatsapp || {}, em = db.integrations.email || {};
    const p = State.prefs;
    const ents = (db.entities || []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const contacts = db.contacts || [];
    const meta = db.meta || {};
    const lastPull = meta.lastPullAt ? fmtDateTime(+new Date(meta.lastPullAt)) : '—';
    const lastPush = meta.lastPushAt ? fmtDateTime(+new Date(meta.lastPushAt)) : '—';

    v.innerHTML =
      '<div class="card mb10">' +
        '<div class="section-title mt6">' + esc(L('Apparence & langue', 'Appearance & language')) + '</div>' +
        '<div class="grid grid2">' +
          '<div class="field"><label>' + esc(L('Langue', 'Language')) + '</label><div class="seg">' +
            '<button data-h="lang" data-v="fr" aria-pressed="' + (LANG === 'fr') + '">Français</button>' +
            '<button data-h="lang" data-v="en" aria-pressed="' + (LANG === 'en') + '">English</button></div></div>' +
          '<div class="field"><label>' + esc(L('Thème', 'Theme')) + '</label><div class="seg">' +
            '<button data-h="theme" data-v="auto" aria-pressed="' + (p.theme === 'auto') + '">' + esc(t('app.theme_auto')) + '</button>' +
            '<button data-h="theme" data-v="light" aria-pressed="' + (p.theme === 'light') + '">' + esc(t('app.theme_light')) + '</button>' +
            '<button data-h="theme" data-v="dark" aria-pressed="' + (p.theme === 'dark') + '">' + esc(t('app.theme_dark')) + '</button></div></div>' +
        '</div>' +
        '<div class="field mt10"><label>' + esc(L('Entité proposée par défaut pour un nouveau mouvement', 'Default entity suggested for a new movement')) + '</label>' +
          '<select class="select" id="st-def-ent"><option value="">' + esc(L('— Aucune —', '— None —')) + '</option>' +
          ents.map((e) => '<option value="' + e.id + '"' + (e.id === p.defaultEntityId ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('') + '</select></div>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="row-between"><div class="section-title mt6" style="margin-bottom:0">' + esc(L('Stockage cloud Telegram', 'Telegram cloud storage')) + '</div>' +
          '<span class="chip ' + (Cloud.enabled() ? 'chip-in' : '') + '">' + ico('cloud') + ' ' + esc(Cloud.enabled() ? L('connecté', 'connected') : L('non branché', 'not linked')) + '</span></div>' +
        '<p class="tiny faint mt6 mb10">' + esc(L('Vos données (articles, mouvements, photos) sont copiées dans votre canal Telegram privé, puis récupérées sur n’importe quel appareil. Le jeton reste sur cet appareil et n’est jamais envoyé dans le cloud.', 'Your data (items, movements, photos) is copied to your private Telegram channel, then pulled on any device. The token stays on this device and is never sent to the cloud.')) + '</p>' +
        '<div class="field"><label>' + esc(L('Jeton du bot (BotFather)', 'Bot token (BotFather)')) + '</label><input class="input" id="st-tg-token" type="password" autocomplete="off" value="' + esc(tg.token || '') + '" placeholder="123456:ABC…"></div>' +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(L('Identifiant du chat / canal', 'Chat / channel id')) + '</label><input class="input" id="st-tg-chat" value="' + esc(tg.chatId || '') + '" placeholder="-100… ou @moncanal"></div>' +
          '<div class="field"><label>' + esc(L('Nom du canal (pour vous)', 'Channel name (for you)')) + '</label><input class="input" id="st-tg-name" value="' + esc(tg.channelName || '') + '" placeholder="StockLine — ' + esc(L('dépôt', 'warehouse')) + '"></div>' +
        '</div>' +
        '<label class="row gap10 mt10" style="cursor:pointer"><input type="checkbox" id="st-tg-auto"' + (tg.autoPush ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--accent)"><span class="tiny">' + esc(L('Envoyer automatiquement au cloud après chaque modification', 'Automatically push to the cloud after every change')) + '</span></label>' +
        '<div class="row wrap gap4 mt10">' +
          '<button class="btn btn-ghost btn-sm" data-h="tg-test">' + ico('check') + ' ' + esc(L('Tester', 'Test')) + '</button>' +
          '<button class="btn btn-primary btn-sm" data-h="tg-push">' + ico('upload') + ' ' + esc(L('Envoyer maintenant', 'Push now')) + '</button>' +
          '<button class="btn btn-ghost btn-sm" data-h="tg-pull">' + ico('download') + ' ' + esc(L('Récupérer', 'Pull')) + '</button>' +
        '</div>' +
        '<div class="tiny faint mt10">' + esc(L('Dernier envoi : ', 'Last push: ')) + esc(lastPush) + ' · ' + esc(L('Dernière réception : ', 'Last pull: ')) + esc(lastPull) + '</div>' +
        '<button class="btn btn-ghost btn-block mt10" data-h="guide-tg">' + ico('book') + ' ' + esc(L('Comment créer le bot et le canal', 'How to create the bot and channel')) + '</button>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="section-title mt6">' + esc(L('WhatsApp', 'WhatsApp')) + '</div>' +
        '<div class="seg mb10" role="tablist">' +
          '<button data-h="wa-mode" data-v="link" aria-pressed="' + (wa.mode !== 'bridge') + '">' + esc(L('Lien wa.me (gratuit, sans installation)', 'wa.me link (free, no install)')) + '</button>' +
          '<button data-h="wa-mode" data-v="bridge" aria-pressed="' + (wa.mode === 'bridge') + '">' + esc(L('Passerelle WhatsApp Web', 'WhatsApp Web bridge')) + '</button>' +
        '</div>' +
        (wa.mode === 'bridge'
          ? '<div class="field"><label>' + esc(L('Adresse de la passerelle (ex. http://localhost:21465)', 'Bridge address (e.g. http://localhost:21465)')) + '</label><input class="input" id="st-wa-bridge" value="' + esc(wa.bridge || '') + '" placeholder="http://localhost:21465"></div>' +
            '<p class="tiny faint mt6">' + esc(L('La passerelle est un petit serveur qui pilote votre WhatsApp Web (WPPConnect, wa-automate…). Le serveur de cette application relaie l’envoi. Sans passerelle valide, l’application retombe sur le lien wa.me.', 'The bridge is a small server driving your WhatsApp Web (WPPConnect, wa-automate…). This app’s server relays the send. Without a valid bridge, the app falls back to the wa.me link.')) + '</p>'
          : '<p class="tiny faint">' + esc(L('Le message et les photos (collage) sont préparés, puis WhatsApp s’ouvre sur le contact choisi. Aucune clé, aucun compte professionnel requis.', 'The message and photos (collage) are prepared, then WhatsApp opens on the chosen contact. No key, no business account needed.')) + '</p>') +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="section-title mt6">' + esc(L('E-mail', 'E-mail')) + '</div>' +
        '<div class="field"><label>' + esc(L('Clé API Resend (optionnel)', 'Resend API key (optional)')) + '</label><input class="input" id="st-em-key" type="password" autocomplete="off" value="' + esc(em.apiKey || '') + '" placeholder="re_…"></div>' +
        '<div class="grid grid2 mt10">' +
          '<div class="field"><label>' + esc(L('Expéditeur vérifié', 'Verified sender')) + '</label><input class="input" id="st-em-from" value="' + esc(em.from || '') + '" placeholder="StockLine <stock@mondomaine.com>"></div>' +
          '<div class="field"><label>' + esc(L('Destinataire par défaut', 'Default recipient')) + '</label><input class="input" id="st-em-to" value="' + esc(em.defaultTo || '') + '" placeholder="chef@entreprise.com"></div>' +
        '</div>' +
        '<p class="tiny faint mt6">' + esc(L('Sans clé, un brouillon s’ouvre dans votre messagerie avec le message, les photos et la pièce jointe prête à envoyer. Avec une clé Resend (gratuite jusqu’à 100 e-mails/jour), l’envoi est direct.', 'Without a key, a draft opens in your mail app with the message, photos and attachment ready to send. With a Resend key (free up to 100 e-mails/day), sending is direct.')) + '</p>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="section-title mt6">' + esc(L('Lecteur de texte (OCR) — optionnel', 'Text reader (OCR) — optional')) + '</div>' +
        '<div class="field"><label>' + esc(L('Clé OCR.space', 'OCR.space key')) + '</label><input class="input" id="st-ocr-key" value="' + esc(p.ocrKey || '') + '" placeholder="helloworld / votre clé gratuite"></div>' +
        '<p class="tiny faint mt6">' + esc(L('Gratuit sur ocr.space/ocrapi. La photo reste envoyée uniquement pour la reconnaissance de texte.', 'Free at ocr.space/ocrapi. The photo is sent only for text recognition.')) + '</p>' +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="row-between"><div class="section-title mt6" style="margin-bottom:0">' + esc(L('Contacts', 'Contacts')) + '</div>' +
          '<button class="btn btn-sm btn-primary" data-h="contact-add">' + ico('plus') + ' ' + esc(L('Ajouter', 'Add')) + '</button></div>' +
        '<p class="tiny faint mt6 mb6">' + esc(L('Un contact = un nom + ses canaux. Ils apparaissent dans « Partager » pour les mouvements et les rapports.', 'A contact = a name + its channels. They appear in “Share” for movements and reports.')) + '</p>' +
        (contacts.length ? '<div class="list card-flat">' + contacts.map((c) =>
          '<div class="list-item" style="cursor:default"><div class="nm"><div class="truncate bold">' + esc(c.name) + '</div>' +
          '<div class="sub tiny">' + esc([c.wa ? 'WhatsApp : ' + c.wa : '', c.tg ? 'Telegram : ' + c.tg : '', c.email ? 'E-mail : ' + c.email : ''].filter(Boolean).join(' · ') || L('Aucun canal', 'No channel')) + '</div></div>' +
          '<button class="btn btn-icon btn-ghost" data-h="contact-del" data-id="' + esc(c.id) + '" aria-label="' + esc(t('c.delete')) + '">' + ico('trash') + '</button></div>').join('') + '</div>'
          : emptyBlock(L('Aucun contact pour l’instant.', 'No contact yet.'))) +
      '</div>' +

      '<div class="card mb10">' +
        '<div class="section-title mt6">' + esc(L('Données & sauvegarde', 'Data & backup')) + '</div>' +
        '<div class="row wrap gap4">' +
          '<button class="btn btn-ghost btn-sm" data-h="backup">' + ico('download') + ' ' + esc(L('Exporter une sauvegarde', 'Export a backup')) + '</button>' +
          '<label class="btn btn-ghost btn-sm" style="cursor:pointer">' + ico('upload') + ' ' + esc(L('Restaurer une sauvegarde', 'Restore a backup')) + '<input type="file" id="st-import" accept="application/json" hidden></label>' +
          '<button class="btn btn-ghost btn-sm" data-h="demo">' + ico('grid') + ' ' + esc(L('Jeu de démonstration', 'Demo dataset')) + '</button>' +
          '<button class="btn btn-danger btn-sm" data-h="reset">' + ico('trash') + ' ' + esc(L('Tout effacer', 'Erase all')) + '</button>' +
        '</div>' +
        '<div class="tiny faint mt10">' + esc(L('La sauvegarde contient vos données et vos photos (hors jetons et clés).', 'The backup contains your data and photos (no tokens or keys).')) + '</div>' +
      '</div>' +

      '<div class="card mb10" id="guide">' +
        '<div class="section-title mt6">' + esc(L('Guide : brancher WhatsApp, Telegram et l’e-mail', 'Guide: connect WhatsApp, Telegram and e-mail')) + '</div>' +
        GUIDE_STEPS.map((g, i) => '<div class="list-item" style="cursor:default;padding-left:0;padding-right:0"><div class="nm"><div class="bold">' + esc(L(g.t[0], g.t[1])) + '</div>' +
          '<div class="sub tiny" style="white-space:pre-line">' + esc(L(g.fr, g.en)) + '</div></div></div>' + (i < GUIDE_STEPS.length - 1 ? '' : '')).join('') +
      '</div>' +
      '<div class="tiny faint center mt10 mb10">' + esc(APP.name) + ' v' + esc(APP.version) + ' · ' + esc(L('fonctionne hors ligne, installable depuis le navigateur', 'works offline, installable from the browser')) + '</div>';

    hydratePhotos(v);
  },

  openAddContact() {
    const h = sheet({
      title: L('Nouveau contact', 'New contact'),
      body:
        '<div class="field"><label>' + esc(L('Nom', 'Name')) + '</label><input class="input" id="ct-name" placeholder="' + esc(L('Ex. Jean Dubois', 'e.g. Jean Dubois')) + '"></div>' +
        '<div class="field mt10"><label>' + esc(L('Numéro WhatsApp (avec indicatif)', 'WhatsApp number (with country code)')) + '</label><input class="input" id="ct-wa" inputmode="tel" placeholder="+243 9…"></div>' +
        '<div class="field mt10"><label>' + esc(L('Identifiant Telegram (chat id)', 'Telegram id (chat id)')) + '</label><input class="input" id="ct-tg" placeholder="123456789"></div>' +
        '<div class="field mt10"><label>E-mail</label><input class="input" id="ct-em" type="email" inputmode="email" placeholder="nom@exemple.com"></div>',
      foot: '<button class="btn grow" data-sheet-close>' + esc(t('c.cancel')) + '</button><button class="btn btn-primary grow" data-x="save">' + esc(t('c.add')) + '</button>',
    });
    h.el.addEventListener('click', (e) => {
      if (!e.target.closest('[data-x="save"]')) return;
      const name = ($('#ct-name', h.el).value || '').trim();
      if (!name) { toast(L('Donnez un nom au contact.', 'Give the contact a name.'), 'warn'); return; }
      const c = { id: uid('ct'), name: name, wa: $('#ct-wa', h.el).value.trim(), tg: $('#ct-tg', h.el).value.trim(), email: $('#ct-em', h.el).value.trim() };
      if (!c.wa && !c.tg && !c.email) { toast(L('Ajoutez au moins un canal.', 'Add at least one channel.'), 'warn'); return; }
      commit((db) => { db.contacts.push(c); });
      h.close();
      toast(L('Contact ajouté', 'Contact added'), 'ok');
    });
  },

  openGuideTg() {
    sheet({
      title: L('Telegram : créer le bot et le canal', 'Telegram: create the bot and channel'),
      size: 'tall',
      body: '<div class="tiny" style="white-space:pre-line;line-height:1.6">' +
        esc([
          L('1) Ouvrez Telegram, cherchez @BotFather, envoyez /newbot, donnez un nom puis un identifiant.', '1) Open Telegram, find @BotFather, send /newbot, give a name then a username.'),
          L('2) BotFather renvoie un jeton (token) du type 123456789:AAE…. Copiez-le et collez-le dans « Jeton du bot ».', '2) BotFather returns a token like 123456789:AAE…. Copy it into “Bot token”.'),
          L('3) Envoyez « /start » à votre bot depuis votre compte, ou ajoutez-le à un canal privé que vous créez (Créer un canal → Ajouter un membre → votre bot → administrateur).', '3) Send “/start” to your bot from your account, or add it to a private channel you create (New channel → Add member → your bot → admin).'),
          L('4) Identifiant du chat :\n  • pour un canal : @nomducanal ou -100… (visible via https://api.telegram.org/bot<JETON>/getUpdates ou dans le lien du canal) ;\n  • pour vous-même : le « chat.id » que renvoie getUpdates.', '4) Chat id:\n  • for a channel: @channelname or -100… (see https://api.telegram.org/bot<TOKEN>/getUpdates or the channel link);\n  • for yourself: the “chat.id” returned by getUpdates.'),
          L('5) Collez Jeton + Chat, appuyez sur « Tester » : le bot doit envoyer un petit message. Puis « Envoyer maintenant » pour copier vos données.', '5) Paste Token + Chat, press “Test”: the bot must send a small message. Then “Push now” to copy your data.'),
          L('6) Sur l’autre appareil (téléphone, autre navigateur) : installez l’application, saisissez les mêmes Jeton + Chat, appuyez sur « Récupérer » : articles, mouvements, photos et réglages reviennent.', '6) On the other device (phone, other browser): install the app, enter the same Token + Chat, press “Pull”: items, movements, photos and settings come back.'),
          L('Astuce : un canal privé avec un seul abonné (vous) est un espace cloud gratuit et illimité. L’application supprime les anciens instantanés pour ne garder que le plus récent.', 'Tip: a private channel with a single subscriber (you) is free unlimited cloud space. The app deletes older snapshots and keeps the latest one.'),
        ].join('\n\n')) +
        '</div>',
      foot: '<button class="btn btn-primary btn-block" data-sheet-close>' + esc(t('c.ok')) + '</button>',
    });
  },

  async run(fn) {
    try { await fn(); } catch (e) { toast((e && e.message) || t('ig.failed'), 'err'); }
  },

  async backup() {
    const payload = Cloud.payload();
    try {
      const photos = await Cloud.allPhotoData();
      payload.photos = photos || {};
    } catch (e) { payload.photos = {}; }
    payload.prefs = State.prefs;
    payload.kind = 'backup';
    dlFile('stockline-sauvegarde-' + ymd(new Date()) + '.json', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    toast(L('Sauvegarde exportée', 'Backup exported'), 'ok');
  },

  async importFile(file) {
    if (!file) return;
    try {
      const txt = await file.text();
      const data = JSON.parse(txt);
      const ok = await Cloud.importPayload(data);
      if (!ok) { toast(L('Fichier de sauvegarde illisible.', 'Unreadable backup file.'), 'err'); return; }
      if (data.prefs) {
        State.prefs = Object.assign(defaultPrefs(), data.prefs);
        LANG = State.prefs.lang || LANG;
        savePrefs();
      }
      toast(L('Sauvegarde restaurée', 'Backup restored'), 'ok');
      render();
    } catch (e) {
      toast(L('Fichier de sauvegarde illisible.', 'Unreadable backup file.'), 'err');
    }
  },

  async onClick(e) {
    const b = e.target.closest('[data-h]');
    if (!b) return;
    const a = b.dataset.h;
    const db = State.db;
    if (a === 'lang') { setLang(b.dataset.v); return; }
    if (a === 'theme') { State.prefs.theme = b.dataset.v; savePrefs(); applyTheme(); this.render(); return; }
    if (a === 'wa-mode') { db.integrations.whatsapp.mode = b.dataset.v; saveDb({ noSync: true }); this.render(); return; }
    if (a === 'guide-tg') { this.openGuideTg(); return; }
    if (a === 'contact-add') { this.openAddContact(); return; }
    if (a === 'contact-del') {
      const id = b.dataset.id;
      const c = (db.contacts || []).find((x) => x.id === id);
      const ok = await confirmDlg(L('Supprimer ce contact ?', 'Delete this contact?'), c ? c.name : '', L('Supprimer', 'Delete'), true);
      if (!ok) return;
      commit((d) => { d.contacts = (d.contacts || []).filter((x) => x.id !== id); });
      return;
    }
    if (a === 'tg-test') {
      toast(L('Test en cours…', 'Testing…'));
      const r = await Cloud.test();
      toast(r && r.ok ? L('Telegram répond : tout est bon.', 'Telegram answers: all good.') : ((r && (r.msg || r.description)) || L('Échec de la connexion Telegram.', 'Telegram connection failed.')), r && r.ok ? 'ok' : 'err');
      this.render();
      return;
    }
    if (a === 'tg-push') {
      if (!Cloud.enabled()) { toast(L('Renseignez le jeton ET l’identifiant du chat d’abord.', 'Enter the token AND chat id first.'), 'warn'); return; }
      toast(L('Envoi vers Telegram…', 'Pushing to Telegram…'));
      await this.run(async () => {
        const r = await Cloud.push({ manual: true });
        toast(r && r.ok ? L('Données envoyées dans votre canal Telegram.', 'Data sent to your Telegram channel.') : ((r && r.msg) || L('Envoi impossible.', 'Push failed.')), r && r.ok ? 'ok' : 'err');
        this.render();
      });
      return;
    }
    if (a === 'tg-pull') {
      if (!Cloud.enabled()) { toast(L('Renseignez le jeton ET l’identifiant du chat d’abord.', 'Enter the token AND chat id first.'), 'warn'); return; }
      toast(L('Récupération depuis Telegram…', 'Pulling from Telegram…'));
      await this.run(async () => {
        const r = await Cloud.pull();
        toast(r && r.ok ? L('Données récupérées depuis Telegram.', 'Data pulled from Telegram.') : ((r && r.msg) || L('Rien à récupérer.', 'Nothing to pull.')), r && r.ok ? 'ok' : 'err');
        render();
      });
      return;
    }
    if (a === 'backup') { await this.backup(); return; }
    if (a === 'demo') {
      const ok = await confirmDlg(L('Charger le jeu de démonstration ?', 'Load the demo dataset?'),
        L('Des entités, articles et mouvements d’exemple seront ajoutés (vos données restent).', 'Sample entities, items and movements will be added (your data stays).'),
        L('Charger', 'Load'));
      if (!ok) return;
      loadDemoData();
      go('home');
      return;
    }
    if (a === 'reset') {
      const ok = await confirmDlg(L('Tout effacer sur cet appareil ?', 'Erase everything on this device?'),
        L('Articles, mouvements, contacts et réglages seront supprimés définitivement sur cet appareil. Le cloud Telegram n’est pas touché.', 'Items, movements, contacts and settings will be permanently removed from this device. Telegram cloud is untouched.'),
        L('Effacer', 'Erase'), true);
      if (!ok) return;
      try { localStorage.removeItem(LS_DB); localStorage.removeItem(LS_PREFS); } catch (err) { /* ignore */ }
      State.db = emptyDb();
      State.prefs = defaultPrefs();
      saveDb({ noSync: true }); savePrefs();
      applyTheme();
      go('home');
      toast(L('Données effacées', 'Data erased'), 'ok');
    }
  },

  onChange(e) {
    const db = State.db, tg = db.integrations.telegram, wa = db.integrations.whatsapp, em = db.integrations.email;
    const id = e.target.id;
    if (id === 'st-def-ent') { State.prefs.defaultEntityId = e.target.value; savePrefs(); return; }
    if (id === 'st-tg-token') { tg.token = e.target.value.trim(); saveDb({ noSync: true }); Cloud.setStatus(Cloud.enabled() ? 'ok' : 'off'); this.render(); return; }
    if (id === 'st-tg-chat') { tg.chatId = e.target.value.trim(); saveDb({ noSync: true }); Cloud.setStatus(Cloud.enabled() ? 'ok' : 'off'); this.render(); return; }
    if (id === 'st-tg-name') { tg.channelName = e.target.value.trim(); saveDb({ noSync: true }); return; }
    if (id === 'st-tg-auto') { tg.autoPush = !!e.target.checked; saveDb({ noSync: true }); return; }
    if (id === 'st-wa-bridge') { wa.bridge = e.target.value.trim(); saveDb({ noSync: true }); return; }
    if (id === 'st-em-key') { em.apiKey = e.target.value.trim(); saveDb({ noSync: true }); return; }
    if (id === 'st-em-from') { em.from = e.target.value.trim(); saveDb({ noSync: true }); return; }
    if (id === 'st-em-to') { em.defaultTo = e.target.value.trim(); saveDb({ noSync: true }); return; }
    if (id === 'st-ocr-key') { State.prefs.ocrKey = e.target.value.trim(); savePrefs(); return; }
    if (id === 'st-import' && e.target.files && e.target.files[0]) { this.importFile(e.target.files[0]); }
  },
};
