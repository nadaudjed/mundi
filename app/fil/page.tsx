import type { Metadata } from "next";
import { Feed } from "@/components/Feed";
import { feedPublications, todayConfig } from "@/lib/verified";
import { currentEdition } from "@/lib/current-edition";
import { trimFeedDataCards } from "@/lib/edition";

export const metadata: Metadata = { title: "Fil immersif" };

/**
 * Fil immersif : une publication par écran, en accès explicite depuis l'accueil.
 * Édition courte (#146) : seules les publications de l'édition (huit au plus) sont rendues et
 * transmises au navigateur, jamais le catalogue complet. La fin du fil mène à Explorer.
 */
export default function FeedPage() {
  // Les cartes de données ne suivent que la suite : les sujets de la une ont leur propre carte.
  // Édition datée (#125) : sélection de la rédaction le jour même (heure de Paris), sinon repli explicite.
  const { resolved, selection } = currentEdition();
  const today = todayConfig
    ? { edition: resolved.edition, state: resolved.state, today: resolved.today, picks: selection.une.map((p) => ({ slug: p.publication.slug, fallback: p.reason !== "selection" })) }
    : undefined;
  // Site de test (publications inventées) : tout le jeu d'essai reste dans le fil, dans un ordre fixe,
  // pour que les scénarios du composant (scènes, cartes, couvertures) gardent leurs publications.
  if (process.env.MUNDI_TEST_PUBLICATIONS) {
    return (
      <>
        <h1 className="sr-only">MUNDI — fil immersif des publications sourcées</h1>
        <Feed verified={feedPublications} mix={false} today={today} />
      </>
    );
  }
  return (
    <>
      <h1 className="sr-only">MUNDI — fil immersif des publications sourcées</h1>
      {/* L'édition garde son ordre (plus de mélange aléatoire) ; vos rubriques passent d'abord. */}
      <Feed verified={[...selection.une.map((p) => p.publication), ...trimFeedDataCards(selection.rest)]} mix={false} today={today} edition />
    </>
  );
}
