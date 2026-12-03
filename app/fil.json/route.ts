import { feedPublications } from "@/lib/verified";
import { publicationCountryIndex } from "@/lib/geo";

/**
 * Liste légère des publications en ligne, relue :
 * - par le Fil quand on tire vers le bas (nouveaux articles ?) ;
 * - après chaque déploiement, pour la notification d'édition (titres, rubrique et pays, qui servent
 *   aux alertes personnalisées : thèmes et pays choisis par la personne).
 * Générée au moment de la construction : aucune donnée privée, aucun brouillon.
 */
export const dynamic = "force-static";

export function GET() {
  const countries = publicationCountryIndex();
  return Response.json({
    slugs: feedPublications.map((p) => p.slug),
    items: feedPublications.map((p) => ({ slug: p.slug, title: p.title, topic: p.topic, pays: countries[p.slug] ?? [] })),
  });
}
