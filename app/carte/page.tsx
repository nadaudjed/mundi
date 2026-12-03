import type { Metadata } from "next";
import { Suspense } from "react";
import { WorldMap } from "@/components/atlas/WorldMap";
import { PageIntro } from "@/components/PageIntro";
import { atlasData } from "@/lib/atlas";

export const metadata: Metadata = { title: "Carte du monde : l'actualité pays par pays" };

/** Atlas (#146) : la carte comme entrée par pays. Page légère : le fond de carte est chargé à la demande. */
export default function CartePage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-[calc(var(--nav-h)+3rem)] pt-8 md:px-8 md:pb-20 md:pt-12">
      <PageIntro title="Carte du monde">
        Choisissez un pays sur la carte ou dans la liste : ses dernières actualités, et les récits, concepts, dossiers et immersions qui le concernent.
      </PageIntro>
      <Suspense fallback={<div className="mt-6 aspect-[1000/520] border border-rule" />}>
        <WorldMap data={atlasData()} />
      </Suspense>
    </div>
  );
}
