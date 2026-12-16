# StockLine

SPA / PWA en un seul fichier (`dist/index.html`) pour gérer les **mouvements de stock par transferts entre entités** (deux mouvements seulement : **entrée** et **sortie**), avec photos horodatées, journal filtrable, écran stock, fiches articles, rapports sérieux (synthèse par article et relevé chronologique) exportables en PDF/CSV, et partage vers **Telegram**, **WhatsApp** et **e-mail**.

- 100 % français / anglais (bascule dans l'en-tête ou dans Réglages)
- Thèmes clair / sombre / système, interface pensée pour mobile, tablette et PC
- Fonctionne hors-ligne une fois chargée (service worker) et sur n'importe quel navigateur
- Aucun paquet npm tiers : zéro dépendance à installer, zéro secret stocké sur le serveur

## Lancer en local

```bash
npm run build   # assemble src/ → dist/index.html (un seul fichier HTML)
npm start       # serveur Node sur 0.0.0.0:$PORT (défaut 3000)
npm run check   # build + test de fumée (bundle, serveur, routes, PWA)
```

`npm run dev` fait le build puis démarre le serveur.

## Ce que le serveur expose (proxys sans secret)

Le navigateur ne peut pas appeler directement Telegram / Resend (CORS) : `server.js` relaie les requêtes, **les identifiants sont saisis dans l'application (Réglages) et restent dans votre navigateur**, ils ne sont jamais stockés côté serveur.

| Route | Rôle |
| --- | --- |
| `POST /api/telegram` | Bot API Telegram (messages + photos) |
| `GET /api/telegram-file` | Relit un fichier envoyé au bot (synchronisation cloud) |
| `POST /api/email` | Envoi d'e-mail via Resend |
| `GET /api/weather` | Météo actuelle (Open-Meteo, gratuit, sans clé) |
| `GET /api/geocode` | Nom de zone à partir de coordonnées (BigDataCloud, gratuit, sans clé) |
| `POST /api/ocr` | Lecture de texte sur photo (optionnel, clé si vous en avez une) |
| `GET /api/health` | Santé du service |

## Brancher les 3 plateformes (dans l’application : Réglages)

### 1 · Telegram — partage **et** stockage cloud (indispensable)

1. Dans Telegram, écrivez à **@BotFather** → `/newbot` → copiez le **jeton** (token).
2. Écrivez à votre bot, puis ouvrez `https://api.telegram.org/bot<JETON>/getUpdates` et copiez le `chat.id`.
   Pour un **canal privé** : créez-le, ajoutez-y le bot comme administrateur, et mettez `@nomducanal` ou `-100…` dans « Identifiant du canal ». Vous pouvez aussi créer votre propre canal de sauvegarde et le nommer comme vous voulez.
3. Réglages → **Stockage cloud Telegram** : collez **Jeton** + **Chat / canal**, appuyez sur **Tester**, puis **Envoyer maintenant** (envoi de la sauvegarde complète + photos).
4. Sur un autre appareil / navigateur : mêmes champs, puis **Récupérer** → vos articles, entités, mouvements, contacts et photos reviennent. Les modifications suivantes sont poussées automatiquement.

Sans cela, l'app fonctionne mais reste locale à l'appareil.

### 2 · WhatsApp

- **Mode « lien » (par défaut, gratuit, rien à installer)** : l'application ouvre WhatsApp avec le message et le collage de photos déjà prêts pour le contact choisi.
- **Mode « passerelle » (envoi direct)** : si vous faites tourner un serveur WhatsApp Web (WPPConnect, wa-automate ou équivalent) accessible à une adresse, renseignez cette adresse dans Réglages → WhatsApp : l'application envoie alors messages et images directement, sans ouvrir WhatsApp. Renseignez la clé d'API de la passerelle si elle en demande une.
- Dans Réglages → **Contacts**, créez vos contacts (nom, numéro WhatsApp, identifiant Telegram, e-mail). Ensuite, avant de confirmer un mouvement (bouton **Partager**) ou depuis un rapport, cochez contacts + plateformes : tout part en un geste.

### 3 · E-mail

- **Sans clé** : l'application ouvre un brouillon dans votre messagerie (destinataire, texte, photos prêts).
- **Avec une clé Resend** (gratuite jusqu'à 100 e-mails/jour sur resend.com) : Réglages → E-mail, collez la clé et un expéditeur vérifié → rapports et photos envoyés directement.

### 4 · Optionnel

- **OCR** (lire le texte d'un papier, bon de livraison, billet) : Réglages → Lecteur de texte. Sans clé, un service public limité peut être utilisé ; avec votre clé, quotas plus larges.
- **Météo / zone** : la météo (Open-Meteo) et le nom de zone (BigDataCloud) sont gratuits et sans clé, mais nécessitent votre autorisation de localisation. Vous pouvez aussi **nommer votre zone** vous-même.

## Concepts de l’application

- **Entités** : tout est entité (site, dépôt, fournisseur, client, personne, « Perte », « Casse », « Inconnu »…). Une entité peut être marquée « mon site » — ce que vous êtes (il n'y a pas de « nous » global).
- **Mouvement** : un seul mouvement = **un donneur, un receveur, autant d'articles que nécessaire** (entrée ou sortie). Jamais un mouvement par article.
- **Stock / solde** : stock final = stock initial − sorties + entrées sur la période filtrée. Le **solde** indique ce que chaque entité détient pour une autre (système de prêt / remboursement).
- **Catégories et zones** : entièrement les vôtres, créables à la volée, filtrables partout.
- **Photos** : caméra intégrée (ou import), avec date/heure, météo animée, zone, observation, outils (flèche, zone de mesure, texte), collage automatique dès 3 photos, et scan de documents.
- **Rapports** : filtres de période (aujourd'hui, jour, semaine, mois, année, intervalle personnalisé), portée par entité, type de vue (synthèse par article / chronologie regroupée par fait, jour, semaine ou mois), colonnes activables et réordonnables, totaux partout, export PDF (impression) et CSV, partage.
- **Réglages conservés** : vos filtres, colonnes et préférences sont mémorisés pour la prochaine utilisation.

## Structure

```
src/index.html (template) + styles.css + js/00-core … 60-app  →  scripts/build.js  →  dist/index.html
server.js        serveur statique + proxys API
scripts/smoke.js test de fumée
Dockerfile       image node alpine (non-root)
```

## Limites connues

- La synchronisation cloud repose sur l'API Bot Telegram (canal privé) : respectez les limites de taille de fichier de Telegram (~50 Mo par fichier).
- Le mode passerelle WhatsApp nécessite votre propre serveur WhatsApp Web ; le mode lien ne demande rien.
- L'envoi direct d'e-mails nécessite un domaine expéditeur vérifié dans Resend.
