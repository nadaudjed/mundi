import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/PageIntro";
import { ImmersionCard } from "@/components/immersion/ImmersionCard";
import { formatDate } from "@/lib/format";
import { currentImmersion, immersionPath, immersions } from "@/lib/immersions";
import { shareDefaults } from "@/lib/site";
import { frenchSpacing } from "@/lib/typo";

const DESCRIPTION = "Une étude géopolitique par semaine, au plus : une question, son histoire, sa géographie, ses acteurs et ses leviers, en 6 à 8 chapitres sourcés.";
export const metadata: Metadata = {
  title: "Immersion",
  description: DESCRIPTION,
  alternates: { canonical: "/immersion/" },
  openGraph: { ...shareDefaults, title: "Immersion · MUNDI", description: DESCRIPTION, url: "/immersion/" },
};

/** Index « Immersion » (ticket #142) : l'étude de la semaine, puis les précédentes. */
export default function ImmersionIndex() {
  const current = currentImmersion();
  const previous = immersions.filter((s) => s.id !== current?.id);
  return (
    <div className="mx-auto max-w-4xl px-5 pt-8 pb-[calc(var(--nav-h)+3rem)] md:px-8 md:pt-12 md:pb-20" data-testid="immersion-index">
      <PageIntro title="Immersion">
        {DESCRIPTION} Une nouvelle étude paraît le dimanche, seulement quand elle est prête ; sinon la précédente reste en tête, avec sa vraie date.
      </PageIntro>
      {current ? (
        <div className="mt-8">
          <ImmersionCard study={current} label="L'immersion de la semaine" />
        </div>
      ) : (
        <p className="mt-8 text-base text-muted">La première immersion arrive bientôt.</p>
      )}
      <section aria-labelledby="immersions-precedentes" className="mt-12">
        <h2 id="immersions-precedentes" className="border-b border-ink pb-2 font-display text-intertitre font-semibold text-ink">Études précédentes</h2>
        {previous.length ? (
          <ul data-testid="immersion-previous">
            {previous.map((s) => (
              <li key={s.id} className="border-b border-rule py-4">
                <h3 className="text-lg leading-snug font-semibold text-ink text-balance"><Link href={immersionPath(s.id)} className="title-link">{frenchSpacing(s.title)}</Link></h3>
                <p className="mt-1 text-meta text-muted">Publiée le <time dateTime={s.publishedAt}>{formatDate(s.publishedAt)}</time> · {s.chapters.length} chapitres</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted" data-testid="immersion-previous-empty">Cette première étude ouvre la rubrique. Les suivantes s&apos;ajouteront ici, une par semaine au plus.</p>
        )}
      </section>
    </div>
  );
}
