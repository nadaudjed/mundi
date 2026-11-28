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
