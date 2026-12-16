/* ============================================================
   StockLine — noyau : constantes, utilitaires, i18n, état, store
   ============================================================ */
'use strict';
const APP = { name: 'StockLine', version: '1.0.0' };
const LS_DB = 'stk.db.v1';
const LS_PREFS = 'stk.prefs.v1';
const DAY_MS = 86400000;

/* ------------------------------------------------------------ utilitaires */
function uid(p) { return (p || '') + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function toNum(v) { const n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function round3(n) { return Math.round(n * 1000) / 1000; }
function fmtNum(n, dec) {
  const v = round3(Number(n) || 0);
  const d = dec == null ? (Math.abs(v % 1) > 0.0005 ? 3 : 0) : dec;
  const s = v.toFixed(d).replace(/\.?0+$/, '');
  const parts = (s || '0').split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, LANG === 'fr' ? '\u202f' : ',');
  return parts.join('.');
}
function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function endOfDay(d) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; }
function mondayOf(d) { const x = startOfDay(d); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; }
function isoWeekNum(d) {
  const t = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const day = new Date(t).getUTCDay() || 7;
  const th = new Date(t); th.setUTCDate(th.getUTCDate() + 4 - day);
  const y0 = Date.UTC(th.getUTCFullYear(), 0, 1);
  return Math.ceil(((th.getTime() - y0) / DAY_MS + 1) / 7);
}
function ymd(d) { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
function parseYmd(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null; return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); }
function fmtDateLong(d) {
  const x = d instanceof Date ? d : new Date(d);
  return x.toLocaleDateString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
function fmtDateShort(d) {
  const x = d instanceof Date ? d : new Date(d);
  return x.toLocaleDateString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
}
function fmtTime(d) {
  const x = d instanceof Date ? d : new Date(d);
  return x.toLocaleTimeString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function fmtDateTime(ts) { const d = new Date(ts); return fmtDateShort(d) + ' ' + fmtTime(d).slice(0, 5); }
function dayName(d) { return new Date(d).toLocaleDateString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); }
function monthName(m, short) { return new Date(2024, m, 1).toLocaleDateString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { month: short ? 'short' : 'long' }); }
function dlFile(name, blobOrUrl) {
  const a = document.createElement('a');
  a.href = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  if (typeof blobOrUrl !== 'string') setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ------------------------------------------------------------ i18n */
const I18N = {
  /* navigation */
  'nav.home': ['Accueil', 'Home'],
  'nav.new': ['Mouvement', 'Movement'],
  'nav.journal': ['Journal', 'Journal'],
  'nav.report': ['Rapports', 'Reports'],
  'nav.stock': ['Stock', 'Stock'],
  'nav.settings': ['Réglages', 'Settings'],
  /* communs */
  'c.save': ['Enregistrer', 'Save'],
  'c.cancel': ['Annuler', 'Cancel'],
  'c.delete': ['Supprimer', 'Delete'],
  'c.edit': ['Modifier', 'Edit'],
  'c.add': ['Ajouter', 'Add'],
  'c.close': ['Fermer', 'Close'],
  'c.ok': ['Valider', 'Confirm'],
  'c.yes': ['Oui', 'Yes'],
  'c.no': ['Non', 'No'],
  'c.all': ['Tous', 'All'],
  'c.none': ['Aucun', 'None'],
  'c.search': ['Rechercher', 'Search'],
  'c.today': ['Aujourd’hui', 'Today'],
  'c.optional': ['facultatif', 'optional'],
  'c.empty': ['Rien pour le moment', 'Nothing yet'],
  'c.name': ['Nom', 'Name'],
  'c.note': ['Note', 'Note'],
  'c.unit': ['Unité', 'Unit'],
  'c.code': ['Code', 'Code'],
  'c.category': ['Catégorie', 'Category'],
  'c.zone': ['Zone', 'Zone'],
  'c.articles': ['Articles', 'Articles'],
  'c.entity': ['Entité', 'Entity'],
  'c.entities': ['Entités', 'Entities'],
  'c.date': ['Date', 'Date'],
  'c.time': ['Heure', 'Time'],
  'c.quantity': ['Quantité', 'Quantity'],
  'c.total': ['Total', 'Total'],
  'c.totals': ['Totaux', 'Totals'],
  'c.qty': ['Qté', 'Qty'],
  'c.new': ['Nouveau', 'New'],
  'c.create': ['Créer', 'Create'],
  'c.none_selected': ['Aucune sélection', 'Nothing selected'],
  'c.choose': ['Choisir', 'Choose'],
  'c.ready': ['Prêt', 'Ready'],
  'c.confirm_delete': ['Supprimer définitivement ?', 'Delete permanently?'],
  'c.deleted': ['Supprimé', 'Deleted'],
  'c.saved': ['Enregistré', 'Saved'],
  'c.copy': ['Copier', 'Copy'],
  'c.copied': ['Copié', 'Copied'],
  'c.retry': ['Réessayer', 'Retry'],
  'c.loading': ['Chargement…', 'Loading…'],
  'c.more': ['Plus', 'More'],
  'c.filter': ['Filtrer', 'Filter'],
  'c.filters': ['Filtres', 'Filters'],
  'c.apply': ['Appliquer', 'Apply'],
  'c.reset': ['Réinitialiser', 'Reset'],
  /* app / topbar */
  'app.tagline': ['Mouvements, photos et rapports', 'Movements, photos and reports'],
  'app.offline': ['Hors ligne', 'Offline'],
  'app.cloud_off': ['Cloud inactif', 'Cloud off'],
  'app.cloud_ok': ['Cloud synchronisé', 'Cloud synced'],
  'app.cloud_err': ['Cloud en erreur', 'Cloud error'],
  'app.cloud_busy': ['Synchronisation…', 'Syncing…'],
  'app.lang': ['Langue', 'Language'],
  'app.theme': ['Thème', 'Theme'],
  'app.theme_auto': ['Système', 'System'],
  'app.theme_light': ['Clair', 'Light'],
  'app.theme_dark': ['Sombre', 'Dark'],
  /* accueil */
  'home.hello': ['Bonjour', 'Hello'],
  'home.today': ['Activité du jour', 'Today’s activity'],
  'home.in': ['Entrées', 'In'],
  'home.out': ['Sorties', 'Out'],
  'home.moves': ['Mouvements', 'Movements'],
  'home.new_in': ['Nouvelle entrée', 'New in'],
  'home.new_out': ['Nouvelle sortie', 'New out'],
  'home.recent': ['Derniers mouvements', 'Latest movements'],
  'home.no_move': ['Aucun mouvement enregistré', 'No movement recorded'],
  'home.no_move_hint': ['Enregistrez une entrée ou une sortie en moins de 30 secondes.', 'Record an in or out movement in under 30 seconds.'],
  'home.start': ['Enregistrer un mouvement', 'Record a movement'],
  'home.install': ['Installer l’application', 'Install the app'],
  'home.setup': ['Configurer le cloud et le partage', 'Set up cloud and sharing'],
  'home.articles': ['Articles suivis', 'Tracked items'],
  'home.weather_hint': ['Météo du jour', 'Today’s weather'],
  'home.weather_none': ['Activez la localisation pour la météo', 'Enable location for weather'],
  /* mouvement */
  'mv.title_new': ['Nouveau mouvement', 'New movement'],
  'mv.title_edit': ['Modifier le mouvement', 'Edit movement'],
  'mv.in': ['Entrée', 'In'],
  'mv.out': ['Sortie', 'Out'],
  'mv.in_hint': ['Ce qui entre dans le stock', 'What enters the stock'],
  'mv.out_hint': ['Ce qui sort du stock', 'What leaves the stock'],
  'mv.from': ['Apporté par', 'Brought by'],
  'mv.from_out': ['Remis par', 'Released by'],
  'mv.to': ['Reçu par', 'Received by'],
  'mv.to_out': ['Remis à', 'Given to'],
  'mv.carrier': ['Moyen / transport', 'Means / transport'],
  'mv.carrier_ph': ['Camion, vélo, main…', 'Truck, bike, hand…'],
  'mv.when': ['Date et heure', 'Date and time'],
  'mv.when_now': ['Maintenant', 'Now'],
  'mv.lines': ['Articles', 'Items'],
  'mv.add_line': ['Ajouter un article', 'Add an item'],
  'mv.no_line': ['Ajoutez au moins un article', 'Add at least one item'],
  'mv.note_ph': ['Observation, motif, référence…', 'Observation, reason, reference…'],
  'mv.photo': ['Photos', 'Photos'],
  'mv.photo_hint': ['Chaque photo porte la date, l’heure, la météo, la zone et votre note.', 'Every photo carries date, time, weather, zone and your note.'],
  'mv.take': ['Prendre la photo', 'Take a photo'],
  'mv.scan': ['Scanner un document', 'Scan a document'],
  'mv.scan_help': ['Bon de livraison, billet, papier… le texte est extrait puis rangé dans la note.', 'Delivery note, ticket, paper… text is extracted into the note.'],
  'mv.collage': ['Créer un collage', 'Build a collage'],
  'mv.collage_hint': ['Plusieurs photos en une seule image à partager.', 'Several photos in a single image to share.'],
  'mv.doc_text': ['Texte du document', 'Document text'],
  'mv.errors': ['Vérifiez les champs obligatoires', 'Check the required fields'],
  'mv.err_from': ['Indiquez qui donne', 'Indicate who gives'],
  'mv.err_to': ['Indiquez qui reçoit', 'Indicate who receives'],
  'mv.err_same': ['Le donneur et le receveur doivent être différents', 'Giver and receiver must differ'],
  'mv.err_qty': ['Chaque ligne doit avoir une quantité positive', 'Each line needs a positive quantity'],
  'mv.created': ['Mouvement enregistré', 'Movement recorded'],
  'mv.updated': ['Mouvement mis à jour', 'Movement updated'],
  'mv.share_title': ['Partager ce mouvement ?', 'Share this movement?'],
  'mv.share_none': ['Aucun contact configuré', 'No contact configured'],
  'mv.share_later': ['Plus tard', 'Later'],
  'mv.share_send': ['Envoyer', 'Send'],
  'mv.share_done': ['Message envoyé', 'Message sent'],
  /* journal */
  'jr.title': ['Journal', 'Journal'],
  'jr.search_ph': ['Article, entité, note…', 'Item, entity, note…'],
  'jr.detail': ['Détail du mouvement', 'Movement detail'],
  'jr.kind': ['Type', 'Type'],
  'jr.photos': ['Photos', 'Photos'],
  'jr.no_photo': ['Aucune photo', 'No photo'],
  'jr.share': ['Partager', 'Share'],
  'jr.duplicate': ['Dupliquer', 'Duplicate'],
  'jr.edit': ['Modifier', 'Edit'],
  'jr.delete': ['Supprimer', 'Delete'],
  'jr.deleted': ['Mouvement supprimé', 'Movement deleted'],
  /* stock */
  'st.title': ['Stock', 'Stock'],
  'st.scope': ['Portée', 'Scope'],
  'st.ledger': ['Registre — toutes entités', 'Ledger — all entities'],
  'st.on_hand': ['En main', 'On hand'],
  'st.moves_count': ['mouvements', 'movements'],
  'st.new_article': ['Nouvel article', 'New item'],
  'st.card': ['Fiche article', 'Item card'],
  'st.initial': ['Stock initial', 'Opening stock'],
  'st.in': ['Entrées', 'In'],
  'st.out': ['Sorties', 'Out'],
  'st.final': ['Stock final', 'Closing stock'],
  'st.balance': ['Solde', 'Balance'],
  'st.balance_help': ['Solde = sorties − entrées : ce que la contrepartie détient encore.', 'Balance = out − in: what the counterparty still holds.'],
  'st.period': ['Période', 'Period'],
  'st.no_move_period': ['Aucun mouvement sur cette période', 'No movement in this period'],
  'st.last': ['Dernier mouvement', 'Last movement'],
  'st.nothing': ['Aucun article', 'No item'],
  'st.nothing_hint': ['Créez votre premier article pour commencer.', 'Create your first item to start.'],
  'st.unit_ph': ['kg, sac, pièce, litre…', 'kg, bag, piece, litre…'],
  'st.article_created': ['Article créé', 'Item created'],
  /* rapports */
  'rp.title': ['Rapport', 'Report'],
  'rp.type': ['Nature du rapport', 'Report kind'],
  'rp.type_synth': ['Synthèse par article', 'Summary per item'],
  'rp.type_chrono': ['Chronologie', 'Timeline'],
  'rp.period': ['Période', 'Period'],
  'rp.p_today': ['Aujourd’hui', 'Today'],
  'rp.p_day': ['Jour', 'Day'],
  'rp.p_week': ['Semaine', 'Week'],
  'rp.p_month': ['Mois', 'Month'],
  'rp.p_year': ['Année', 'Year'],
  'rp.p_range': ['Intervalle', 'Range'],
  'rp.year': ['Année', 'Year'],
  'rp.month': ['Mois', 'Month'],
  'rp.day': ['Jour', 'Day'],
  'rp.week': ['Semaine', 'Week'],
  'rp.from': ['Début', 'Start'],
  'rp.to': ['Fin', 'End'],
  'rp.grain': ['Découpage', 'Breakdown'],
  'rp.g_movement': ['Chaque mouvement', 'Each movement'],
  'rp.g_day': ['Par jour', 'Per day'],
  'rp.g_week': ['Par semaine', 'Per week'],
  'rp.g_month': ['Par mois', 'Per month'],
  'rp.kind': ['Sens', 'Direction'],
  'rp.build': ['Calculer le rapport', 'Run the report'],
  'rp.cols': ['Colonnes', 'Columns'],
  'rp.cols_hint': ['Activez, désactivez et réordonnez chaque colonne.', 'Toggle and reorder every column.'],
  'rp.export_pdf': ['PDF', 'PDF'],
  'rp.export_csv': ['CSV', 'CSV'],
  'rp.print': ['Imprimer', 'Print'],
  'rp.share': ['Partager', 'Share'],
  'rp.title_synth': ['Rapport de stock par article', 'Stock report per item'],
  'rp.title_chrono': ['Relevé chronologique', 'Timeline statement'],
  'rp.scope_all': ['Registre — toutes entités', 'Ledger — all entities'],
  'rp.header_ident': ['Identification', 'Identification'],
  'rp.header_out': ['Sorties', 'Out'],
  'rp.header_in': ['Entrées', 'In'],
  'rp.header_balance': ['Soldes', 'Balances'],
  'rp.header_initial': ['Stock initial', 'Opening'],
  'rp.header_final': ['Stock final', 'Closing'],
  'rp.col_code': ['Code', 'Code'],
  'rp.col_article': ['Article', 'Item'],
  'rp.col_unit': ['Unité', 'Unit'],
  'rp.col_category': ['Catégorie', 'Category'],
  'rp.col_zone': ['Zone', 'Zone'],
  'rp.col_out_total': ['Total sorties', 'Total out'],
  'rp.col_in_total': ['Total entrées', 'Total in'],
  'rp.col_bal_total': ['Total solde', 'Total balance'],
  'rp.col_qty': ['Quantité', 'Quantity'],
  'rp.col_after': ['Stock après', 'Stock after'],
  'rp.col_kind': ['Sens', 'Dir.'],
  'rp.col_when': ['Date / heure', 'Date / time'],
  'rp.col_from': ['De', 'From'],
  'rp.col_to': ['Vers', 'To'],
  'rp.col_carrier': ['Moyen', 'Means'],
  'rp.col_note': ['Observation', 'Observation'],
  'rp.col_ph': ['Photos', 'Photos'],
  'rp.col_bucket': ['Période', 'Period'],
  'rp.col_moves': ['Mouvements', 'Movements'],
  'rp.col_items': ['Articles', 'Items'],
  'rp.col_ent': ['Entrées', 'In'],
  'rp.col_sort': ['Sorties', 'Out'],
  'rp.col_bal': ['Solde', 'Balance'],
  'rp.col_init': ['Stock initial', 'Opening'],
  'rp.col_fin': ['Stock final', 'Closing'],
  'rp.note_balance': ['Solde = sorties − entrées de la période.', 'Balance = out − in for the period.'],
  'rp.note_scope': ['Portée :', 'Scope:'],
  'rp.note_generated': ['Généré le', 'Generated on'],
  'rp.empty': ['Aucune donnée sur ce filtre', 'No data for this filter'],
  'rp.empty_hint': ['Élargissez la période ou retirez un filtre.', 'Widen the period or remove a filter.'],
  'rp.pick_entity': ['Toutes les entités', 'All entities'],
  'rp.filter_article': ['Article', 'Item'],
  'rp.filter_cat': ['Catégorie', 'Category'],
  'rp.filter_zone': ['Zone', 'Zone'],
  /* réglages */
  'set.title': ['Réglages', 'Settings'],
  'set.referentials': ['Référentiels', 'Reference data'],
  'set.entities': ['Entités', 'Entities'],
  'set.entities_hint': ['Qui donne, qui reçoit : fournisseurs, sites, personnes, « Perdu », « Cassé »…', 'Who gives, who receives: suppliers, sites, people, “Lost”, “Broken”…'],
  'set.articles': ['Articles', 'Items'],
  'set.categories': ['Catégories', 'Categories'],
  'set.zones': ['Zones', 'Zones'],
  'set.contacts': ['Contacts de partage', 'Sharing contacts'],
  'set.integrations': ['Intégrations', 'Integrations'],
  'set.guide': ['Guide de connexion', 'Connection guide'],
  'set.data': ['Données et sauvegarde', 'Data and backup'],
  'set.appearance': ['Apparence', 'Appearance'],
  'set.about': ['À propos', 'About'],
  'set.entity_ph': ['Nom de l’entité', 'Entity name'],
  'set.category_ph': ['Nom de la catégorie', 'Category name'],
  'set.zone_ph': ['Nom de la zone', 'Zone name'],
  'set.article_ph': ['Nom de l’article', 'Item name'],
  'set.contact_ph': ['Nom du contact', 'Contact name'],
  'set.contact_target_ph': ['Téléphone, @canal, e-mail…', 'Phone, @channel, e-mail…'],
  'set.contact_friend': ['Ami', 'Friend'],
  'set.contact_group': ['Groupe', 'Group'],
  'set.contact_channel': ['Canal', 'Channel'],
  'set.default_entity': ['Entité par défaut', 'Default entity'],
  'set.default_entity_hint': ['Pré-remplie dans les mouvements.', 'Pre-filled in movements.'],
  'set.used_by': ['Utilisé par', 'Used by'],
  'set.in_use': ['Utilisé', 'In use'],
  'set.export_backup': ['Exporter la sauvegarde', 'Export backup'],
  'set.import_backup': ['Importer une sauvegarde', 'Import a backup'],
  'set.reset_all': ['Tout effacer', 'Erase everything'],
  'set.reset_confirm': ['Effacer toutes les données locales ?', 'Erase all local data?'],
  'set.imported': ['Sauvegarde importée', 'Backup imported'],
  'set.bad_file': ['Fichier illisible', 'Unreadable file'],
  'set.appearance_hint': ['Thème, langue et densité d’affichage.', 'Theme, language and density.'],
  'set.demo': ['Charger un jeu d’essai', 'Load sample data'],
  'set.demo_done': ['Jeu d’essai chargé', 'Sample data loaded'],
  /* intégrations */
  'ig.tg': ['Telegram', 'Telegram'],
  'ig.tg_desc': ['Canal cloud + notifications dans vos groupes et canaux.', 'Cloud channel + notifications in your groups and channels.'],
  'ig.tg_token': ['Jeton du bot', 'Bot token'],
  'ig.tg_chat': ['Identifiant du canal / groupe', 'Channel / group id'],
  'ig.tg_name': ['Nom du canal de stockage', 'Storage channel name'],
  'ig.tg_name_ph': ['Mon entrepôt StockLine', 'My StockLine warehouse'],
  'ig.tg_test': ['Tester la connexion', 'Test connection'],
  'ig.tg_push': ['Envoyer vers le cloud', 'Push to cloud'],
  'ig.tg_pull': ['Récupérer depuis le cloud', 'Pull from cloud'],
  'ig.tg_ok': ['Telegram connecté', 'Telegram connected'],
  'ig.tg_ko': ['Connexion Telegram impossible', 'Telegram connection failed'],
  'ig.tg_pushed': ['Sauvegarde envoyée dans Telegram', 'Backup sent to Telegram'],
  'ig.tg_pulled': ['Données récupérées depuis Telegram', 'Data restored from Telegram'],
  'ig.tg_empty': ['Aucune sauvegarde dans ce canal', 'No backup in this channel'],
  'ig.tg_meta': ['Toute la base (articles, entités, mouvements) est rangée dans votre canal Telegram. Un autre appareil la récupère avec le même jeton.', 'The whole database (items, entities, movements) is stored in your Telegram channel. Another device restores it with the same token.'],
  'ig.wa': ['WhatsApp', 'WhatsApp'],
  'ig.wa_desc': ['Envoi instantané par lien direct, ou passerelle locale WhatsApp Web.', 'Instant sending through a direct link, or a local WhatsApp Web bridge.'],
  'ig.wa_bridge': ['Adresse de la passerelle (WPPConnect)', 'Bridge address (WPPConnect)'],
  'ig.wa_mode': ['Mode d’envoi', 'Sending mode'],
  'ig.wa_mode_link': ['Lien direct (wa.me)', 'Direct link (wa.me)'],
  'ig.wa_mode_bridge': ['Passerelle WhatsApp Web', 'WhatsApp Web bridge'],
  'ig.em': ['E-mail', 'E-mail'],
  'ig.em_desc': ['Envoi réel via Resend, ou brouillon dans votre messagerie.', 'Real sending through Resend, or a draft in your mail client.'],
  'ig.em_key': ['Clé API Resend', 'Resend API key'],
  'ig.em_from': ['Expéditeur', 'Sender'],
  'ig.em_from_ph': ['StockLine <vous@domaine.com>', 'StockLine <you@domain.com>'],
  'ig.em_to': ['Destinataire par défaut', 'Default recipient'],
  'ig.save': ['Enregistrer les réglages', 'Save settings'],
  'ig.test_send': ['Envoyer un test', 'Send a test'],
  'ig.sent': ['Envoyé', 'Sent'],
  'ig.failed': ['Échec de l’envoi', 'Sending failed'],
  'ig.proxied': ['Les appels passent par le petit serveur de l’application (les navigateurs bloquent ces API en direct).', 'Calls go through the app’s small server (browsers block these APIs directly).'],
  'ig.secret_hint': ['Vos identifiants restent sur cet appareil et ne sont jamais écrits dans le code.', 'Your credentials stay on this device and are never written in the code.'],
  'ig.tg_guide_title': ['Telegram en 5 étapes', 'Telegram in 5 steps'],
  'ig.wa_guide_title': ['WhatsApp — deux options', 'WhatsApp — two options'],
  'ig.em_guide_title': ['E-mail en 3 étapes', 'E-mail in 3 steps'],
  'ig.open_guide': ['Ouvrir le guide complet', 'Open the full guide'],
  /* partage */
  'sh.title': ['Partager', 'Share'],
  'sh.channels': ['Canaux', 'Channels'],
  'sh.contacts': ['Contacts', 'Contacts'],
  'sh.send': ['Envoyer', 'Send'],
  'sh.pick': ['Choisissez au moins un canal', 'Pick at least one channel'],
  'sh.no_contact': ['Aucun contact pour ce canal', 'No contact for this channel'],
  'sh.add_contact': ['Ajouter un contact', 'Add a contact'],
  'sh.result': ['Résultat', 'Result'],
  'sh.ok': ['envoyé', 'sent'],
  'sh.ko': ['échec', 'failed'],
  'sh.link_opened': ['Lien ouvert — appuyez sur Envoyer dans WhatsApp', 'Link opened — tap Send in WhatsApp'],
  'sh.mailto': ['Brouillon ouvert dans votre messagerie', 'Draft opened in your mail app'],
  'sh.mailto_opened': ['Courriel prêt à envoyer', 'E-mail ready to send'],
  /* photo */
  'ph.title': ['Prise de vue', 'Capture'],
  'ph.annot': ['Annoter', 'Annotate'],
  'ph.shoot': ['Capturer', 'Capture'],
  'ph.use': ['Utiliser', 'Use'],
  'ph.retake': ['Reprendre', 'Retake'],
  'ph.flip': ['Pivoter la caméra', 'Flip camera'],
  'ph.arrow': ['Flèche', 'Arrow'],
  'ph.box': ['Zone de mesure', 'Measure zone'],
  'ph.text': ['Texte', 'Text'],
  'ph.undo': ['Annuler', 'Undo'],
  'ph.clear': ['Effacer', 'Clear'],
  'ph.import': ['Depuis la galerie', 'From gallery'],
  'ph.no_cam': ['Caméra indisponible : utilisez la galerie ou l’appareil photo du téléphone.', 'Camera unavailable: use the gallery or your phone camera.'],
  'ph.stamp_note': ['Note', 'Note'],
  'ph.measure_ph': ['Mesure / libellé', 'Measure / label'],
  'ph.text_ph': ['Texte à afficher', 'Text to display'],
  'ph.collage_title': ['Collage', 'Collage'],
  'ph.collage_layout': ['Disposition', 'Layout'],
  'ph.collage_pick': ['Touchez un emplacement puis une photo.', 'Tap a slot, then a photo.'],
  'ph.collage_build': ['Assembler', 'Assemble'],
  'ph.ocr': ['Lire le texte (OCR)', 'Read text (OCR)'],
  'ph.ocr_busy': ['Lecture du document…', 'Reading document…'],
  'ph.ocr_fail': ['OCR indisponible (connexion requise)', 'OCR unavailable (connection required)'],
  'ph.ocr_done': ['Texte extrait', 'Text extracted'],
  'ph.zone': ['Zone', 'Location'],
  'ph.zone_ph': ['Nom du lieu', 'Place name'],
  'ph.weather': ['Météo', 'Weather'],
  'ph.loc_ask': ['Localiser', 'Locate'],
  'ph.loc_fail': ['Localisation refusée ou indisponible', 'Location denied or unavailable'],
  'ph.saved': ['Photo ajoutée', 'Photo added'],
  /* guide */
  'gd.title': ['Guide de connexion', 'Connection guide'],
  'gd.intro': ['Tout est déjà prêt pour fonctionner hors ligne. Ce guide branche Telegram, WhatsApp et l’e-mail.', 'Everything works offline out of the box. This guide connects Telegram, WhatsApp and e-mail.'],
  'gd.copy': ['Copier le guide', 'Copy the guide'],
};
let LANG = 'fr';
function t(key, vars) {
  const row = I18N[key];
  let s = row ? (LANG === 'fr' ? row[0] : row[1] || row[0]) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k])));
  return s;
}

/* ------------------------------------------------------------ périodes */
const MONTHS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const Period = {
  defaultCfg() {
    const n = new Date();
    return {
      type: 'month', y: n.getFullYear(), m: n.getMonth(), d: n.getDate(),
      w: ymd(mondayOf(n)),
      from: { y: n.getFullYear(), m: n.getMonth(), d: 1 },
      to: { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() },
    };
  },
  weeksOfMonth(y, m) {
    const out = [];
    const first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
    let cur = mondayOf(first);
    const seen = {};
    while (cur <= last) {
      const key = ymd(cur);
      if (!seen[key]) {
        seen[key] = 1;
        const end = new Date(cur.getTime() + 6 * DAY_MS);
        out.push({ key, start: cur, end, n: isoWeekNum(cur) });
      }
      cur = new Date(cur.getTime() + 7 * DAY_MS);
    }
    return out;
  },
  range(cfg) {
    const c = cfg || Period.defaultCfg();
    let from, to;
    if (c.type === 'today') { from = startOfDay(new Date()); to = new Date(from.getTime() + DAY_MS); }
    else if (c.type === 'day') { from = new Date(c.y, c.m, c.d); to = new Date(c.y, c.m, c.d + 1); }
    else if (c.type === 'week') {
      const s = parseYmd(c.w) || mondayOf(new Date(c.y, c.m, c.d || 1));
      from = startOfDay(s); to = new Date(from.getTime() + 7 * DAY_MS);
    } else if (c.type === 'month') { from = new Date(c.y, c.m, 1); to = new Date(c.y, c.m + 1, 1); }
    else if (c.type === 'year') { from = new Date(c.y, 0, 1); to = new Date(c.y + 1, 0, 1); }
    else {
      const a = c.from || {}, b = c.to || {};
      from = new Date(a.y || c.y, a.m || 0, a.d || 1);
      to = new Date((b.y || c.y), (b.m || 0), (b.d || 1) + 1);
    }
    if (to <= from) to = new Date(from.getTime() + DAY_MS);
    return { from, to, label: Period.label(c, from, to) };
  },
  label(cfg, from, to) {
    const fr = LANG === 'fr';
    if (cfg.type === 'today') return fr ? 'Aujourd’hui, ' + fmtDateLong(from) : 'Today, ' + fmtDateLong(from);
    if (cfg.type === 'day') return fmtDateLong(from);
    if (cfg.type === 'week') {
      const s = from, e = new Date(to.getTime() - DAY_MS);
      return (fr ? 'Semaine ' : 'Week ') + isoWeekNum(s) + ' · ' + s.getDate() + ' ' + monthName(s.getMonth(), true) + ' – ' + e.getDate() + ' ' + monthName(e.getMonth(), true) + ' ' + e.getFullYear();
    }
    if (cfg.type === 'month') return monthName(from.getMonth()) + ' ' + from.getFullYear();
    if (cfg.type === 'year') return String(from.getFullYear());
    const e = new Date(to.getTime() - DAY_MS);
    return fmtDateShort(from) + ' → ' + fmtDateShort(e);
  },
};

/* ------------------------------------------------------------ état */
function emptyDb() {
  return {
    schema: 1, rev: 0, updatedAt: new Date().toISOString(), deviceId: uid('dev'),
    entities: [], articles: [], categories: [], zones: [], movements: [], contacts: [],
    reportCfg: {},
    integrations: {
      telegram: { token: '', chatId: '', channelName: '', autoPush: false, enabled: false },
      whatsapp: { mode: 'link', bridge: '' },
      email: { apiKey: '', from: '', defaultTo: '' },
    },
    meta: { cloudRev: 0, cloudAt: null, lastPushAt: null, lastPullAt: null },
  };
}
function defaultPrefs() {
  return {
    lang: null, theme: 'auto', defaultEntityId: '',
    filters: {
      journal: { period: { type: 'month' }, entity: '', kind: '', text: '' },
      stock: { entity: '', text: '', categoryId: '', zoneId: '' },
      report: { type: 'synth', scope: '', articleId: '', categoryId: '', zoneId: '', kind: '', grain: 'movement', text: '' },
      cardPeriod: { type: 'month' },
    },
    photo: { stamp: true, zone: '', autoLoc: false },
  };
}
const State = {
  db: emptyDb(), prefs: defaultPrefs(), route: 'home',
  mv: null, report: null, tab: null, ui: {},
};
function loadStore() {
  try {
    const raw = localStorage.getItem(LS_DB);
    if (raw) State.db = Object.assign(emptyDb(), JSON.parse(raw));
  } catch (e) { console.warn('db illisible', e); }
  try {
    const raw = localStorage.getItem(LS_PREFS);
    if (raw) {
      const p = JSON.parse(raw);
      State.prefs = Object.assign(defaultPrefs(), p);
      State.prefs.filters = Object.assign(defaultPrefs().filters, p.filters || {});
      State.prefs.filters.report = Object.assign(defaultPrefs().filters.report, (p.filters || {}).report || {});
      State.prefs.filters.journal = Object.assign(defaultPrefs().filters.journal, (p.filters || {}).journal || {});
      State.prefs.filters.stock = Object.assign(defaultPrefs().filters.stock, (p.filters || {}).stock || {});
      State.prefs.photo = Object.assign(defaultPrefs().photo, p.photo || {});
    }
  } catch (e) { console.warn('prefs illisibles', e); }
  if (!State.db.deviceId) State.db.deviceId = uid('dev');
  LANG = State.prefs.lang || (String(navigator.language || '').slice(0, 2) === 'fr' ? 'fr' : 'en');
  if (!State.prefs.lang) State.prefs.lang = LANG;
}
function savePrefs() {
  try { localStorage.setItem(LS_PREFS, JSON.stringify(State.prefs)); } catch (e) { /* quota */ }
}
function saveDb(opts) {
  State.db.updatedAt = new Date().toISOString();
  State.db.rev = (State.db.rev || 0) + 1;
  try {
    localStorage.setItem(LS_DB, JSON.stringify(State.db));
  } catch (e) {
    toast(LANG === 'fr' ? 'Stockage local saturé : exportez une sauvegarde.' : 'Local storage full: export a backup.', 'err');
  }
  if (typeof Cloud !== 'undefined' && Cloud.schedule && !(opts && opts.noSync)) Cloud.schedule();
}
/** Mutation + persistance. */
function commit(fn, opts) {
  fn(State.db);
  saveDb(opts);
}

/* ------------------------------------------------------------ photos (IndexedDB) */
const Photos = {
  _db: null, _mem: new Map(),
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no idb'));
      const rq = indexedDB.open('stockline-photos', 1);
      rq.onupgradeneeded = () => {
        const db = rq.result;
        if (!db.objectStoreNames.contains('p')) db.createObjectStore('p');
      };
      rq.onsuccess = () => { this._db = rq.result; resolve(this._db); };
      rq.onerror = () => reject(rq.error);
    });
  },
  async put(id, dataUrl) {
    this._mem.set(id, dataUrl);
    try {
      const db = await this.open();
      await new Promise((res, rej) => {
        const tx = db.transaction('p', 'readwrite');
        tx.objectStore('p').put(dataUrl, id);
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    } catch (e) { /* mémoire seule */ }
  },
  async get(id) {
    if (this._mem.has(id)) return this._mem.get(id);
    try {
      const db = await this.open();
      const v = await new Promise((res, rej) => {
        const rq = db.transaction('p', 'readonly').objectStore('p').get(id);
        rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
      });
      if (v) this._mem.set(id, v);
      return v || null;
    } catch (e) { return null; }
  },
  async del(id) {
    this._mem.delete(id);
    try {
      const db = await this.open();
      await new Promise((res) => {
        const tx = db.transaction('p', 'readwrite');
        tx.objectStore('p').delete(id); tx.oncomplete = res; tx.onerror = res;
      });
    } catch (e) { /* ignore */ }
  },
};
function hydratePhotos(root) {
  $$('img[data-phid]', root || document).forEach((img) => {
    if (img.dataset.loaded) return;
    img.dataset.loaded = '1';
    Photos.get(img.dataset.phid).then((src) => { if (src) img.src = src; });
  });
}

/* ------------------------------------------------------------ UI : toasts, feuilles */
function toast(msg, kind) {
  const host = $('#toast-host');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' ' + kind : '');
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 2600);
}
const SheetStack = [];
function sheet(opts) {
  const o = opts || {};
  const bd = document.createElement('div');
  bd.className = 'backdrop';
  const sh = document.createElement('div');
  sh.className = 'sheet' + (o.size ? ' ' + o.size : '');
  sh.setAttribute('role', 'dialog');
  sh.innerHTML =
    '<div class="sheet-head"><h2>' + esc(o.title || '') + '</h2>' +
    (o.noClose ? '' : '<button class="btn btn-ghost btn-icon" data-sheet-close aria-label="' + esc(t('c.close')) + '">' + ico('x') + '</button>') +
    '</div><div class="sheet-body">' + (o.body || '') + '</div>' +
    (o.foot ? '<div class="sheet-foot">' + o.foot + '</div>' : '');
  bd.appendChild(sh);
  $('#layers').appendChild(bd);
  const handle = {
    el: sh, backdrop: bd,
    close() {
      const i = SheetStack.indexOf(handle);
      if (i >= 0) SheetStack.splice(i, 1);
      bd.remove();
      if (typeof o.onClose === 'function') o.onClose();
    },
    body(html) { $('.sheet-body', sh).innerHTML = html; if (typeof o.onMount === 'function') o.onMount(handle, sh); hydratePhotos(sh); },
  };
  bd.addEventListener('click', (e) => {
    if (e.target === bd && !o.noClose) handle.close();
  });
  bd.addEventListener('click', (e) => {
    if (e.target.closest('[data-sheet-close]')) handle.close();
  });
  SheetStack.push(handle);
  hydratePhotos(sh);
  if (typeof o.onMount === 'function') o.onMount(handle, sh);
  return handle;
}
function closeSheet() {
  const h = SheetStack[SheetStack.length - 1];
  if (h) h.close();
}
function closeAllSheets() { while (SheetStack.length) SheetStack[SheetStack.length - 1].close(); }
function confirmDlg(title, message, okLabel, danger) {
  return new Promise((resolve) => {
    const h = sheet({
      title: title || t('c.confirm_delete'),
      body: '<p class="muted" style="font-size:.88rem">' + esc(message || '') + '</p>',
      foot: '<button class="btn grow" data-x="no">' + esc(t('c.cancel')) + '</button>' +
            '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + ' grow" data-x="yes">' + esc(okLabel || t('c.ok')) + '</button>',
      onClose: () => resolve(false),
    });
    h.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      const yes = b.dataset.x === 'yes';
      h.close();
      resolve(yes);
    });
  });
}
function promptDlg(title, label, value, placeholder) {
  return new Promise((resolve) => {
    const h = sheet({
      title: title,
      body: '<div class="field"><label>' + esc(label || '') + '</label><input class="input" id="pd-in" value="' + esc(value || '') + '" placeholder="' + esc(placeholder || '') + '"></div>',
      foot: '<button class="btn grow" data-x="no">' + esc(t('c.cancel')) + '</button>' +
            '<button class="btn btn-primary grow" data-x="yes">' + esc(t('c.ok')) + '</button>',
      onMount: (hh, el) => { const i = $('#pd-in', el); if (i) setTimeout(() => i.focus(), 60); },
      onClose: () => resolve(null),
    });
    h.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      whenSave(b.dataset.x);
    });
    h.el.addEventListener('keydown', (e) => { if (e.key === 'Enter') whenSave('yes'); });
    function whenSave(x) {
      const v = $('#pd-in', h.el) ? $('#pd-in', h.el).value.trim() : '';
      h.close();
      resolve(x === 'yes' ? v : null);
    }
  });
}

/* ------------------------------------------------------------ icônes */
const ICONS = {
  home: '<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  journal: '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  chart: '<path d="M4 20h16M7 16V9M12 16V5M17 16v-7"/>',
  box: '<path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z"/><path d="M3 8.5 12 13l9-4.5M12 13v7"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.2M12 18.8V21M4.6 7.8l1.9 1.1M17.5 15.1l1.9 1.1M4.6 16.2l1.9-1.1M17.5 8.9l1.9-1.1"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7.5 7.5 0 1 0 10.5 10.5z"/>',
  in: '<path d="M12 4v10m0 0 4-4m-4 4-4-4"/><path d="M4 18h16"/>',
  out: '<path d="M12 20V10m0 0 4 4m-4-4-4 4"/><path d="M4 6h16"/>',
  cloud: '<path d="M7 18h9.5a3.5 3.5 0 0 0 .5-6.96A5.5 5.5 0 0 0 6.5 9.5 4.25 4.25 0 0 0 7 18z"/>',
  share: '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>',
  trash: '<path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12"/>',
  edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/>',
  arrowUp: '<path d="M12 19V6m0 0-5 5m5-5 5 5"/>',
  arrowDown: '<path d="M12 5v13m0 0 5-5m-5 5-5-5"/>',
  arrowLeft: '<path d="M19 12H6m0 0 5-5m-5 5 5 5"/>',
  arrowRight: '<path d="M5 12h13m0 0-5-5m5 5-5 5"/>',
  scan: '<path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><path d="M4 12h16"/>',
  pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h4"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  check: '<path d="M5 12.5 10 17l9-10"/>',
  download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4"/><path d="M5 19h14"/>',
  upload: '<path d="M12 19V8m0 0 4 4m-4-4-4 4"/><path d="M5 5h14"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v4h-4"/>',
  whatsapp: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1a5 5 0 0 1-1.6-1.6l1-1-1-2z"/>',
  send: '<path d="M4 12l16-8-6 16-3-6z"/><path d="M11 14l9-10"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7 12 13l8.5-6"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.4 2.5 14.1 0 17M12 3.5c-2.5 2.4-2.5 14.1 0 17"/>',
  book: '<path d="M5 5h6a3 3 0 0 1 3 3v12a3 3 0 0 0-3-2H5z"/><path d="M19 5h-5a3 3 0 0 0-3 3v12"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
};
function ico(name, cls) {
  return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}
