# Édition courte et archives (#146, décision du 3 décembre 2026)

## Ce que voit le lecteur

- **Accueil** : trois sujets à la une, puis « Aussi dans l'édition » (la suite de la même sélection), puis
  une fin explicite : « Fin de l'édition · N publications », « Explorer tous les articles » et « Archives par mois ».
  Six à huit publications au total, une comprise, jamais plus de huit.
- **Fil immersif** (`/fil/`) : exactement la même édition, dans le même ordre (plus de mélange aléatoire ;
  les rubriques choisies dans Mes sujets passent d'abord). Deux cartes de données au plus par publication,
  six en tout. La carte de fin mène à Explorer. « Début du fil » et le retour à la bonne carte sont inchangés.
- **Explorer** et l'**Atlas** (`/explorer/?pays=…`) : sans période choisie ni recherche, les actualités
  s'ouvrent sur les 30 derniers jours (heure de Paris). Récits, concepts, dossiers et immersions restent tous
  visibles. Une ligne indique combien d'actualités plus anciennes sont dans l'archive, avec « Toute période »
  (`?periode=tout`). Une recherche porte toujours sur tout le catalogue. Résultats affichés par lots de 24.
- **Conservation** : rien n'est supprimé. Les URL, sources, médias, favoris et liens partagés des
  publications anciennes restent valables ; « archiver » veut dire « sortir du flux courant ».

## Où c'est

- `lib/edition.ts` : `selectEdition` (fonction pure : la une, puis les publications du jour de l'édition,
  en variant les rubriques ; complétée par les jours précédents si le jour en compte moins de six) et
  `trimFeedDataCards`. Tests : `tests/edition.test.mjs`.
- `lib/current-edition.ts` : l'édition du build, partagée par `/`, `/fil/` et `/edition.json`.
- `/edition.json` : la liste de l'édition (quelques centaines d'octets), relue par le fil quand on tire
  vers le bas ou qu'on revient sur l'onglet. `/fil.json` (catalogue léger) reste servi pour les
  notifications et les contrôles, mais le fil ne le télécharge plus.

## Site de test

Le site construit avec des publications inventées (`MUNDI_TEST_PUBLICATIONS`) garde tout son jeu d'essai
dans le fil : ses scénarios vérifient le composant (scènes, cartes, couvertures), pas la sélection.
