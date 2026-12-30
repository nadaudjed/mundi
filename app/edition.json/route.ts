import { currentEdition } from "@/lib/current-edition";

/**
 * L'édition en ligne (#146), relue par le fil quand on tire vers le bas ou qu'on revient sur
 * l'onglet : quelques centaines d'octets au lieu de la liste complète (/fil.json, gardée pour
 * les notifications et les contrôles). Générée au build : aucune donnée privée, aucun brouillon.
 */
export const dynamic = "force-static";

export function GET() {
  const { resolved, selection } = currentEdition();
  return Response.json({ edition: resolved.edition, slugs: selection.all.map((p) => p.slug) });
}
