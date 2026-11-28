/** Sans dépendance : utilisable au build, dans le navigateur et dans les tests node (#139). */
/**
 * Dernières publications, de la plus récente à la plus ancienne d'après la date de publication
 * (jamais la date du fait), sans les sujets déjà en tête. À date égale, l'ordre du catalogue
 * (le plus récemment ajouté d'abord) départage : le tri est stable, le même dans la page et
 * dans /accueil.json, donc le même avant et après « Afficher 12 de plus » (#139).
 */
export function latestAfter<T extends { slug: string; publishedAt: string }>(publications: readonly T[], exclude: Iterable<string>): T[] {
  const skip = new Set(exclude);
  const seen = new Set<string>();
  return [...publications]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((p) => !skip.has(p.slug) && !seen.has(p.slug) && seen.add(p.slug));
}
