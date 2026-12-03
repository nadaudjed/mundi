import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ExploreClient } from "@/components/ExploreClient";
import { PageIntro } from "@/components/PageIntro";
import { toExploreItem } from "@/lib/light-publications";
import { dossierIndex } from "@/lib/dossiers";
import { feedPublications } from "@/lib/verified";
import { currentImmersion, immersionPath } from "@/lib/immersions";
import { countryNames } from "@/lib/atlas";
import { cataloguedCount, dossierCountryIndex, publicationCountryIndex } from "@/lib/geo";
import { frenchSpacing } from "@/lib/typo";

export const metadata: Metadata = { title: "Explorer les sujets et les publications" };

export default function ExplorerPage() {
  const immersion = currentImmersion();
  const countryIndex = publicationCountryIndex();
  const dossierCountries = dossierCountryIndex();
  // Seuls les pays qui ont au moins un contenu catalogué sont proposés dans le filtre.
  const names = countryNames([...Object.values(countryIndex), ...Object.values(dossierCountries)].flat());
  return (
    <div className="mx-auto max-w-5xl px-5 pb-[calc(var(--nav-h)+3rem)] pt-8 md:px-8 md:pb-20 md:pt-12">
      <PageIntro title="Explorer">
        Cherchez dans tous les formats à la fois, puis filtrez si besoin : les actualités pour savoir ce qui vient de changer, les récits pour les histoires vraies qui l’éclairent, les concepts pour comprendre les notions qui reviennent, les dossiers pour suivre un sujet dans la durée. Tous les articles sont sourcés.
      </PageIntro>
      <p className="mt-4 text-sm text-muted">
        <Link href="/actualites/" className="font-semibold text-accent underline-offset-4 hover:underline">
          Toutes les publications
        </Link>{" "}
        <span className="font-mono">({feedPublications.length})</span>, de la plus récente à la plus ancienne.
        {" "}·{" "}
        <Link href="/carte/" className="font-semibold text-accent underline-offset-4 hover:underline" data-testid="explore-intro-map">
          Carte du monde
        </Link>{" "}
        : l&apos;actualité pays par pays.
      </p>
      {immersion && (
        <p className="mt-4 border-l-[3px] border-accent bg-surface px-4 py-3 text-sm text-ink" data-testid="explore-immersion">
          <span className="font-semibold tracking-[0.08em] text-accent uppercase">Immersion</span>
          <span className="text-muted"> · l&apos;étude de la semaine : </span>
          <Link href={immersionPath(immersion.id)} className="font-semibold underline underline-offset-4 hover:text-accent">{frenchSpacing(immersion.title)}</Link>
          <span className="text-muted"> · </span>
          <Link href="/immersion/" className="whitespace-nowrap underline underline-offset-4 hover:text-accent">Toutes les immersions</Link>
        </p>
      )}
      <Suspense fallback={<div className="mt-8 h-12 border-b border-rule" />}>
        <ExploreClient publications={feedPublications.map(toExploreItem)} dossiers={dossierIndex()}
          countryIndex={countryIndex} dossierCountries={dossierCountries} countryNames={names} catalogued={cataloguedCount()} />
      </Suspense>
    </div>
  );
}
