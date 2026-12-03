import type { Metadata } from "next";
import { InterestsClient } from "@/components/InterestsClient";
import { PageIntro } from "@/components/PageIntro";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NotificationsToggle } from "@/components/NotificationsToggle";
import { publicationCountryIndex } from "@/lib/geo";
import { countryName } from "@/lib/atlas";

export const metadata: Metadata = { title: "Mes sujets" };

/** Pays proposés pour les alertes : ceux auxquels au moins une publication est rattachée, les plus présents d'abord. */
function alertCountries() {
  const counts = new Map<string, number>();
  for (const codes of Object.values(publicationCountryIndex())) for (const c of codes) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || countryName(a[0]).localeCompare(countryName(b[0]), "fr"))
    .map(([code]) => ({ code, name: countryName(code) }));
}

export default function MyTopicsPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-8 pb-[calc(var(--nav-h)+3rem)] md:px-8 md:pt-12 md:pb-20">
      <PageIntro title="Mes sujets">
        Choisissez les rubriques qui passent en premier dans votre fil « Pour vous ». Les autres rubriques restent proposées ensuite, et vos choix restent sur cet appareil.
      </PageIntro>
      <InterestsClient />
      <section aria-labelledby="notifications" className="mt-14 border-t border-rule pt-6">
        <h2 id="notifications" className="font-display text-intertitre font-semibold text-ink">Notifications</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          MUNDI peut vous prévenir quand l&apos;édition du matin et celle de l&apos;après-midi sont en ligne, ou seulement quand une publication touche vos thèmes. Rien d&apos;autre : pas de publicité, et vous pouvez arrêter à tout moment.
        </p>
        <NotificationsToggle countries={alertCountries()} />
      </section>
      <section aria-labelledby="affichage" className="mt-14 border-t border-rule pt-6">
        <h2 id="affichage" className="font-display text-intertitre font-semibold text-ink">Affichage</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          MUNDI suit le mode clair ou sombre de votre appareil. Vous pouvez imposer l’un ou l’autre ; ce choix reste sur cet appareil.
        </p>
        <ThemeToggle withLabel className="mt-4" />
      </section>
    </div>
  );
}
