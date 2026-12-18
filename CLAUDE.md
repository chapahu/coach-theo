# Coach Théo

Un coach de course à pied pour **Théo**, un ami de Hugo, sur **iPhone**. C'est la même chose que l'onglet Course de l'appli Win. (projet PYL de Hugo), adaptée à Théo : son plan, son compte Garmin, son coach qui analyse ses séances et programme sa montre.
Propriétaire du projet : Hugo (GitHub `chapahu`). Il écrit en français et attend des réponses en français. Il débute en Kotlin/Android mais connaît HTML/CSS/JS : expliquer simplement, avancer par petites étapes vérifiables, committer et pousser à la fin de chaque étape, choisir l'option la plus fiable.

## Ce qu'on reprend de PYL (lire, ne jamais modifier)

Le projet PYL est dans `C:\Users\hugom\OneDrive\Documents\HOME\03_PERSO\Appli claude\PYL`. **On n'y touche pas** : on y lit seulement le code à reprendre.
- `PYL/CLAUDE.md` : sections « Run » (point 2 de la V1), « Format de `data/sport.json` », « Course » dans Design.
- `PYL/app/src/main/assets/run.js` : plan recopié mot pour mot, calendrier des semaines, allures VDOT de Daniels, `Run.actual` (séance changée par le coach), `Run.fill`, `Run.efBpm`. On en fait un `run.js` pour Théo, avec **son** plan.
- `PYL/app/src/main/assets/index.html` : la page Course (`renderRun`, fonctions `cx…`, pop-ups `runSheetHTML` / `cxPop`), son CSS (classes `cx-…`, tokens du design 2027 « Montagne ») et la police Outfit (`assets/fonts/outfit.woff2`). On n'en garde **que** la page Course.
- `PYL/routine/sport-garmin.md` : les instructions du coach. On en fait `routine/coach-theo.md`.
- `PYL/routine/garmin-semaine.js` : envoi des séances sur la montre. On le reprend pour Théo, **sans Google Agenda**.

## Architecture (décidée le 18 décembre 2026)

1. **La page web** (au lieu d'une appli iPhone : pas de Mac ni de compte Apple à 99 €/an).
   - Une PWA : `index.html`, `run.js` (plan de Théo), `manifest.webmanifest`, une icône et un service worker pour la lecture **hors connexion** de la dernière version reçue.
   - Théo l'ajoute à son écran d'accueil (Safari → Partager → « Sur l'écran d'accueil ») et elle s'ouvre en plein écran comme une appli.
   - Hébergée **gratuitement** sur GitHub Pages, dans le dépôt **public** `chapahu/coach-theo`. Ce dépôt ne contient **aucune donnée personnelle**, seulement le code et le plan.
2. **Les données** sont dans un dépôt **privé** séparé, `chapahu/coach-theo-data` : `data/sport.json` (même format que celui de Hugo) et `data/coach-note.json` (la note de Théo pour son coach).
   - La page les lit avec l'API GitHub (`GET /repos/chapahu/coach-theo-data/contents/data/sport.json`, `Accept: application/vnd.github.raw+json`).
   - Elle utilise un jeton *fine-grained* limité à **ce seul dépôt**, en Contents: Read and write (l'écriture sert seulement à envoyer la note). Théo colle ce jeton une fois dans la page, qui le garde dans `localStorage`, **jamais dans le code**.
   - **Jamais d'accès au dépôt `chapahu/PYL`** : il contient le brief de Hugo, avec ses mails.
3. **Garmin** : un deuxième serveur MCP Garmin sur le PC de Hugo, nommé **`Garmin_Theo`**, qui garde ses jetons dans `C:\Users\hugom\.garminconnect-theo`. Celui de Hugo (`Garmin_Connect`, jetons dans `C:\Users\hugom\.garminconnect`) reste tel quel.
   - **Théo tape lui-même** son e-mail, son mot de passe et son code Garmin à la première connexion. Claude ne les saisit jamais.
   - Le coach de Théo n'utilise **que** les outils `mcp__Garmin_Theo__*`, et celui de Hugo jamais ceux-là : les deux comptes ne se croisent pas.
4. **Le coach** : une tâche planifiée locale « Coach Théo » dans l'appli Claude du PC de Hugo, aux mêmes heures que celle de Hugo, décalées de 5 minutes (7h05, 10h05, 13h05, 16h05, 19h05, 22h05). Elle suit les instructions de `routine/coach-theo.md` et travaille dans un clone local de `chapahu/coach-theo-data`.
   - Comme pour Hugo, elle s'arrête tout de suite s'il n'y a rien de nouveau.
   - Elle programme les séances sur la montre de Théo : le dimanche à 22h pour la semaine suivante, puis tout de suite toute séance changée.
   - Le PC de Hugo doit être allumé.
5. **Pas de Google Agenda ni de notification** dans un premier temps. Les notifications web sur iPhone demandent un serveur d'envoi, on verra plus tard. La page se met à jour à chaque ouverture.

## Le plan de Théo : exactement celui de Hugo (choix du 18 décembre 2026)

- **Même course** : HOKA Semi de Paris, dimanche 7 mars 2027.
- **Même plan** : « Plan course — Semi de Paris 2027 », 15 semaines, du 23 novembre 2026 au 7 mars 2027. Il est repris **mot pour mot** de `PYL/app/src/main/assets/run.js`, avec le même calendrier et les mêmes réglages : EF au cœur, allures VDOT, tests du plan, mêmes règles pour le coach.
- Théo arrive **en cours de plan**, pendant la semaine 4. Les semaines passées s'affichent comme le plan, sans « fait ».
- **Ce qui change, c'est seulement ce qui vient de ses données Garmin**, et c'est le coach qui le fixe :
  - **son objectif** : estimé dès le premier passage d'après ses données. Le coach utilise ses prédictions Garmin (`get_race_predictions`), sa VO2 max, ses meilleurs temps récents et son volume des 4 dernières semaines. Il l'écrit dans `run.objectif`, avec `pourquoi` en une phrase, puis le revoit après le test 10 km de S10, comme pour Hugo.
  - **ses allures** : à partir d'un test du plan ou, au départ, d'une estimation (`run.test` avec `source: "estimation"`). Les valeurs de départ de Hugo (5 km en 19:18, 1:25:00) **ne s'appliquent pas** à Théo.
  - **son EF en bpm** (`run.ef_bpm`) : d'après **sa** fréquence cardiaque (seuil lactique, FC max, zones Garmin), jamais celle de Hugo.
  - **ses séances** : le coach les adapte à sa forme, son sommeil, sa charge et ses notes, avec les mêmes règles que pour Hugo (`Run.actual`, « ↻ Changée » et sa raison).
  - **ses chaussures** : les siennes, celles de son matériel Garmin. Pas les paires de Hugo.
  - **son planning** (18 décembre 2026) : ce qui dure (sorties par semaine, jours où il ne court jamais, éventuellement pour une période) va dans `run.planning`, appliqué par `run.js` (`setPlanning`, `planWeek`) partout pareil (page, montre, renfo), **sans « ↻ Changée »** ; seuls les changements ponctuels (un jour, fatigue, ressenti, séance manquée) passent par `run.seances` avec « ↻ Changée ». Règles : `routine/coach-theo.md`, « 5 » et « 5 quater ».
- **Renfo** (ajouté le 18 décembre 2026, à la demande de Hugo) : le même onglet que dans PYL, tel quel (bascule Course / Renfo dans le ciel) : programme, 12 exercices animés, lecteur de séance, routine cheville au chrono. Ses séances faites restent dans son téléphone (`localStorage` `ct-renfo`) ; le coach ne les voit pas.
- Les questions du coach (niveau, chronos, objectif, blessures, planning, lieux, chaussures, ton) sont **dans sa page** (carte « Bienvenue Théo » la première fois, liste dans `docs/questionnaire-theo.md`). Ses réponses partent comme une note ; le coach les garde dans le dépôt privé (`data/profil.md`, `run.profil.recu_le` cache la carte) et lui répond dans son mot. Toute demande de modif passe aussi par « Écrire au coach » (ou « Répondre au coach » sous son mot).

## Code (où trouver quoi)

Ce dossier = le dépôt **public** `chapahu/coach-theo` : jamais de donnée personnelle (`docs/reponses-theo.md` est ignoré par Git).
- `web/` : la page, publiée telle quelle sur GitHub Pages par `.github/workflows/pages.yml` à chaque push sur `main`.
  - `run.js` : le plan de PYL, séances mot pour mot ; ce qui change pour Théo est listé en tête du fichier (pas de valeurs de départ de Hugo : sans `run.test`, les allures affichent « …/km » ; chaussures = rôles `B` footing, `N` qualité, `C` carbones, nommés par le coach dans `sport.json` → `run.chaussures`).
  - `app.js` : la page Course de PYL (`renderRun`, `cx…`, `runSheetHTML` / `cxPop`), plus le jeton (`localStorage` `ct-token`), la lecture de `sport.json` par l'API GitHub (dernière version gardée dans `ct-sport` pour le hors connexion) et l'envoi de la note (`PUT` sur `data/coach-note.json`). `?demo` lit `web/exemple/sport.json` (données inventées) sans jeton.
  - `renfo.js`, `renfo-fig.js`, `fonts/figtree.woff2` : repris tels quels de PYL ; l’onglet Renfo (fonctions `rf…`, `rp…`, `rt…`) est dans `app.js`, copié de `PYL/…/index.html`, avec une pile de navigation (`navTo` / `goBack` / `show`, `trainPart` gardé dans `ct-train`).
  - `style.css` : le CSS de la page Course de PYL, repris tel quel ; `coach-theo.css` : ce qui s'ajoute (encoches de l'iPhone, écran du jeton).
  - `sw.js` (hors connexion : réseau d'abord, cache sinon ; changer `CACHE` n'est pas nécessaire), `manifest.webmanifest`, icônes `icon-*.png` (dessinées par `node tools/icones.js`), police Outfit.
- `routine/` : le coach. `coach-theo.md` (ses instructions, d'après `PYL/routine/sport-garmin.md`), `plan-jours.js` et `garmin-semaine.js` (repris de PYL, sans Google Agenda, séances `COACH S4 Sam - …`, état local `garmin-etat-theo.json` hors Git). Ils lisent `sport.json` dans le clone local du dépôt privé, dossier voisin `..\coach-theo-data` (ou `COACH_THEO_DATA`). Sans `run.test`, `garmin-semaine.js` n'envoie rien (`attente`).
- `tools/garmin-theo/manifest.json` → `tools/garmin-theo.dxt` : l'extension « Garmin Theo » (copie de celle de Hugo, chemins de jetons de Théo écrits en dur). Installation et première connexion : `docs/garmin-theo.md`.
- Tester en local : `node tools/serve.js` puis http://localhost:8080/?demo (configuration `coach-theo` de `.claude/launch.json`), au format iPhone (390 × 844).
- Sur iPhone, Safari et l'icône de l'écran d'accueil ne partagent pas leur mémoire : Théo ajoute d'abord la page à l'écran d'accueil, **puis** colle le jeton dans l'appli ouverte depuis l'icône.

## Étapes (dans l'ordre, une par session si besoin)

1. **Réponses de Théo** : remplir `docs/reponses-theo.md`. Ça peut se faire en parallèle des étapes suivantes.
2. **Garmin_Theo** : installer le deuxième serveur Garmin (même serveur que celui de Hugo, autre nom, `GARMINTOKENS` pointé vers `.garminconnect-theo`), puis faire la première connexion avec Théo. Vérifier avec un seul appel de lecture (`get_activities_by_date` sur les 7 derniers jours) que ce sont bien **ses** activités.
3. **Son plan** : copier `PYL/app/src/main/assets/run.js` tel quel. Seuls changent les noms (Théo au lieu de Hugo) et les chaussures, qui seront lues dans son matériel Garmin. Pas de valeurs de départ propres à Hugo.
4. **Dépôts** : créer `chapahu/coach-theo` (public) et `chapahu/coach-theo-data` (privé), activer GitHub Pages sur le premier.
5. **La page** : reprendre la page Course de PYL, sans le reste de Win. (brief, habitudes, renfo…), en lisant `sport.json` par l'API GitHub. Tester dans un navigateur au format iPhone avec un `sport.json` d'exemple.
6. **Le coach** : écrire `routine/coach-theo.md` d'après `PYL/routine/sport-garmin.md` (Théo à la place de Hugo, outils `Garmin_Theo`, dépôt `coach-theo-data`, son ton préféré), adapter `garmin-semaine.js` (sans Google Agenda, séances nommées `COACH S1 Mar - …`), puis créer la tâche planifiée. Faire un premier passage à la main et le vérifier.
7. **Mise en route chez Théo** : lui envoyer le lien et le jeton (par un moyen privé), puis l'aider à ajouter la page à son écran d'accueil.
