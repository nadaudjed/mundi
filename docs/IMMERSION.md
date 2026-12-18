# Immersion : une étude géopolitique par semaine (ticket #142)

## Ce que voit le lecteur

- **`/immersion/`** : l'immersion de la semaine en tête, puis les études précédentes. La date affichée est
  toujours la vraie date de parution : une semaine sans nouvelle étude garde la précédente, sans la rajeunir.
- **`/immersion/<id>/`** : l'étude, à adresse stable. Titre, question de départ, sommaire cliquable, puis 6 à 8
  chapitres en défilement naturel. Une barre collante indique « Chapitre n/N » et chaque segment mène au chapitre.
- **Accès direct à un chapitre** : `/immersion/<id>/#chapitre-<id du chapitre>` (exemple :
  `/immersion/cobalt-congolais/#chapitre-leviers`). Chaque chapitre a son bouton Partager, qui copie ou partage
  ce lien sur l'adresse officielle.
- **Accueil** : la carte « L'immersion de la semaine », sous la une quotidienne et distincte d'elle. Elle remplace
  l'encadré du dossier pilote quand l'étude s'appuie sur ce dossier (un seul encadré cobalt).
- **Explorer** : une ligne « Immersion · l'étude de la semaine » au-dessus de la recherche.
- **Article** : une publication reprise dans l'étude affiche « Approfondir dans l'immersion… chapitre n ».
- **Suivi et Bibliothèque** : l'étude réutilise le dossier qu'elle approfondit. « Suivre ce dossier » est proposé
  sur l'étude ; Bibliothèque montre le dossier suivi et un lien « Lire l'immersion ». Les mises à jour du dossier
  apparaissent aussi à la fin de l'étude, à la même adresse : une mise à jour ne compte pas comme une nouvelle immersion.
- **Partage** : chaque étude a une image de partage statique 1200 × 630 (`public/og/immersion-<id>.png`),
  produite une fois par `node scripts/immersion-share-image.mjs <id>`.

### Navigation principale

La barre du bas garde ses quatre onglets. Un cinquième onglet ramènerait chaque colonne à 64 px à 320 px de large :
« Bibliothèque » ne tiendrait plus entier à la taille actuelle. L'immersion est donc proposée sur l'accueil, dans
Explorer et depuis les articles reliés, sans toucher à l'accès aux fonctions existantes.

## Le modèle d'une étude (`content/immersions.json`)

Chapitres, dans l'ordre : question de départ, genèse et chronologie, géographie, acteurs et intérêts, leviers,
conséquences (situation en cours : faits, incertitudes, scénarios conditionnels et signaux à suivre ; récit clos :
chapitre `issue`), conclusion. 6 à 8 chapitres.

Blocs d'un chapitre :

- `text` : `kind` = `fait`, `analyse`, `incertitude` ou `scenario`, et `sources` (clés de `sources`). Un fait ou une
  incertitude sans source est refusé. L'analyse et le scénario sont signalés comme tels à l'écran.
- `timeline`, `map`, `figures` : repris du dossier relié (données déjà validées). Sans dossier, ils sont refusés.
- `chart` : graphique en barres, seulement avec des valeurs écrites telles quelles dans une source citée.
- `signals` : les signaux à suivre.

Un élément absent (entretien, visuel propre, données de valeur) n'apparaît pas : il n'y a pas d'emplacement vide.
Le contrôle de forme `immersionErrors()` (`lib/immersion-core.ts`) est lancé par `tests/immersions.test.mjs`.

## Le pilote : cobalt congolais

`/immersion/cobalt-congolais/` réutilise le dossier `/dossiers/cobalt-congolais/` (inchangé, mêmes liens, même
suivi) et les deux publications vérifiées qu'il réunit. Toutes les affirmations reprennent ces publications et leurs
sources ; aucun chiffre ni aucune attribution n'a été ajouté.

## Sélection et publication chaque semaine, sans Jacques

1. **Vendredi** : une tâche propose jusqu'à trois angles et leurs sources ; une autre, distincte, les classe
   (pertinence, originalité, solidité et indépendance des sources, rapport de force, visuel sourçable), vérifie le
   recouvrement avec les études existantes et journalise son choix, ses raisons, les rejets et les points à vérifier.
2. **Samedi** : une tâche rédige l'angle retenu ; une vérification distincte confronte les affirmations clés aux
   sources (dates, périmètres, droits, visuels, fait / analyse / scénario).
3. **Dimanche 18 h (Paris)** : `immersion-weekly.yml` décide, dans cet ordre :
   - l'étude de la semaine, si elle est validée sans réserve et passe le contrôle de forme ;
   - sinon la première étude de réserve validée ;
   - sinon rien : la précédente reste en tête, avec sa vraie date.
   Il écrit `content/immersions.json` sur `main`, produit l'image de partage, puis attend que l'accueil, l'index et
   l'étude soient visibles sur l'adresse officielle. L'étude n'est notée « publiée » qu'à ce moment.
4. **Mercredi et jeudi** : deux tâches gardent au moins deux études pérennes prêtes en réserve (Suez, sécurité
   énergétique européenne, pêche en Afrique de l'Ouest, selon la qualité des sources).

Garde-fous : une immersion au plus par semaine ISO (heure de Paris). Les quatre déclenchements du dimanche couvrent
l'heure d'hiver et l'heure d'été ; un déclenchement avant 18 h ne fait rien ; une relance ou un déclenchement
concurrent le même dimanche ne republie pas (contrôle sur le `main` le plus récent, file d'attente unique).
Rattrapage : GitHub retarde parfois les tâches planifiées de plusieurs heures (le 13 décembre 2026, les quatre
déclenchements ont tourné le lundi matin et la semaine 2026-W50 n'a pas été décidée). Pendant 72 h après l'échéance,
un déclenchement tardif ou un lancement manuel décide encore pour la semaine de l'échéance (`editionWeek`), sous
cette semaine-là. La fenêtre se ferme le mercredi 18 h : le dimanche suivant ne rouvre jamais la semaine précédente.
L'interrupteur `MUNDI_AUTOPUBLISH=off` bloque aussi l'immersion. Le pilote cobalt compte pour la semaine du
28 novembre 2026 : la première parution automatique possible est le dimanche 6 décembre.

Réglages facultatifs (GitHub → Settings → Secrets and variables → Actions → Variables) :
`MUNDI_IMMERSION_DAY` (0 = dimanche … 6 = samedi), `MUNDI_IMMERSION_HOUR` (0 à 23), `MUNDI_IMMERSION_TZ`
(défaut `Europe/Paris`). Si le jour change, déplacer aussi les déclenchements du workflow.

### Consulter le bilan

- Chaque dimanche : onglet **Actions** du dépôt → « MUNDI — immersion de la semaine » → le dernier passage. Le
  résumé indique « Étude de la semaine publiée », « Étude de réserve publiée » ou « Aucune étude prête : la
  précédente reste en tête », l'étude, la confirmation sur le site officiel, les raisons et les études écartées.
- Historique complet : `editorial/immersion/journal.json` dans le stock privé (`mundi-stock`, branche
  `editorial-stock`), avec le classement, les rejets et les points à vérifier ; les études écartées restent dans
  `attente/`.
- Le contrôle de production quotidien vérifie aussi `/immersion/` sur l'adresse officielle.
