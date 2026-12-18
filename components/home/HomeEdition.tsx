import Link from "next/link";
import { dossierIndex, dossierPath, dossiers } from "@/lib/dossiers";
import { formatOf, stakeOf, toHomeItem } from "@/lib/home";
import { selectEdition } from "@/lib/edition";
import { publicationPath } from "@/lib/publication-links";
import { resolveToday, type ResolvedToday, type TodayConfig } from "@/lib/today";
import { editionNow } from "@/lib/edition-clock";
import { formatDate } from "@/lib/format";
import { getTopic } from "@/lib/topics";
import { frenchSpacing } from "@/lib/typo";
import type { FeedPublication } from "@/lib/verified";
import { EditorialPhotoCredit } from "../EditorialPhotoLayer";
import type { CSSProperties } from "react";
import { MundiCover, type CoverTone } from "../MundiCover";
import { coverOf, editionLooks, shortSource } from "@/lib/covers";
import { Icon } from "../Icon";
import { FirstVisitTopics } from "./FirstVisitTopics";
import { LatestPublications } from "./LatestPublications";
import { ImmersionCard } from "../immersion/ImmersionCard";
import { currentImmersion } from "@/lib/immersions";
import { EditionHeading } from "./EditionHeading";

const editionDate = (d: string) => {
  const t = Date.parse(d);
  return Number.isNaN(t) ? "" : new Date(t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
};

/**
 * Accueil (ticket #113) : une édition lisible en défilement naturel.
 * 1 sujet principal, 2 secondaires, puis « Dernières publications » par lots.
 * Pour chaque sujet : format, titre, enjeu en une phrase et une action principale.
 * Le fil plein écran reste disponible à /fil/, en accès explicite.
 */
export function HomeEdition({ publications, today, now = editionNow() }: { publications: FeedPublication[]; today: TodayConfig | null; now?: Date }) {
  // Édition datée (#125) : la sélection de la rédaction le jour même (heure de Paris) ; sinon un repli
  // explicite sur les publications les plus récentes, une actualité en tête.
  const edition = resolveToday(publications, today, now);
  // Édition courte (#146) : la une puis la suite de la même sélection, huit publications au plus.
  const selection = selectEdition(publications, edition);
  const picks = selection.une.map((p) => p.publication);
  const [main, ...secondary] = picks;
  const rest = selection.rest.map(toHomeItem);
  const date = editionDate(edition.edition);
  const looks = editionLooks(picks.map((p) => p.slug));

  return (
    <div data-home className="magazine mx-auto max-w-5xl px-4 pt-6 pb-[calc(var(--nav-h)+3rem)] min-[360px]:px-5 md:px-8 md:pt-10 md:pb-20">
      <header className="border-b border-rule pb-4">
        {/* Libellé daté ; il change dans le navigateur si minuit passe à Paris (site statique, #125). */}
        <EditionHeading state={edition.state} title={today?.title} date={date} builtFor={edition.today} selectionDate={edition.selectionDate} />
        {/* Titre de la page pour les lecteurs d'écran (et repère du contrôle de production). */}
        <h1 className="sr-only">MUNDI — fil des publications sourcées</h1>
        {/* Sur téléphone, l'en-tête reste court pour que le titre du premier sujet apparaisse tôt (#139). */}
        {edition.state === "a-jour" && today?.intro && <p className="mt-1.5 max-w-2xl text-[0.95rem] leading-relaxed text-muted">{today.intro}</p>}
        <EditionNotice edition={edition} />
      </header>
      {/* Intensité de l'effet d'arrivée, pour comparer sur l'aperçu : ?effet=accent (filet seul) ou mouvement (défaut). */}
      <script dangerouslySetInnerHTML={{ __html: EFFECT_SCRIPT }} />

      {main ? (
        <section aria-label="Sujets du jour" data-testid="home-edition" data-arrive className="mt-4 grid gap-8 md:mt-6 md:grid-cols-[3fr_2fr] md:gap-10">
          <Topic publication={main} rank={1} size={picks.length} look={looks[0]} lead />
          {secondary.length > 0 && (
            <div className="grid content-start gap-8 border-t border-rule pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-10">
              {secondary.map((p, i) => (
                <Topic key={p.slug} publication={p} rank={i + 2} size={picks.length} look={looks[i + 1]} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <p className="mt-8 text-base text-muted">Les premières publications arrivent bientôt.</p>
      )}

      <WeeklyImmersion />

      {main && (
        <p className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-rule py-4 text-sm text-muted">
          <span>Envie de faire défiler en plein écran, une publication à la fois ?</span>
          <Link href="/fil/" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink underline underline-offset-4 hover:text-accent" data-testid="home-immersive">
            Ouvrir le fil immersif <Icon name="chevron-right" className="size-4" />
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/carte/" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink underline underline-offset-4 hover:text-accent" data-testid="home-map">
            Carte du monde <Icon name="chevron-right" className="size-4" />
          </Link>
        </p>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="home-latest-title" className="mt-10">
          <h2 id="home-latest-title" className="font-serif text-[1.75rem] leading-tight text-ink md:text-[2.1rem]">Aussi dans l&apos;édition</h2>
          {/* Après la une : le sujet principal reste visible sans défiler à l'arrivée. */}
          <FirstVisitTopics />
          <LatestPublications initial={rest} total={rest.length} exclude={picks.map((p) => p.slug)} />
        </section>
      )}

      {main && <EditionEnd count={selection.all.length} earlier={selection.earlier} />}
    </div>
  );
}

/**
 * Un sujet de l'édition. `lead` : le sujet principal, en grand, avec la première image prioritaire.
 * Sur téléphone, le titre, l'enjeu et l'action viennent d'abord, la couverture ensuite (#139) ;
 * sur ordinateur, la couverture reste au-dessus du texte.
 */
function Topic({ publication: p, rank, size, lead = false, look }: { publication: FeedPublication; rank: number; size: number; lead?: boolean; look?: { tone: CoverTone; variant: 0 | 1 | 2 } }) {
  const topic = getTopic(p.topic);
  const href = publicationPath(p.slug);
  const title = frenchSpacing(p.decryptage?.shortTitle ?? p.title);
  const action = p.decryptage ? { href: `${href}#comprendre`, label: "Comprendre" } : { href, label: "Lire" };
  const H = lead ? "h2" : "h3";
  return (
    <article
      data-testid="home-topic"
      data-publication={p.slug}
      data-rank={rank}
      aria-label={`Sujet ${rank} sur ${size} : ${title}`}
      className="home-topic flex min-w-0 flex-col"
      style={{ "--i": rank - 1 } as CSSProperties}
    >
      <div className="order-last mt-5 md:order-none md:mt-0">
        <Link href={href} tabIndex={-1} aria-hidden="true" className={`press relative block overflow-hidden bg-ivory-2 ${lead ? "aspect-[16/9] md:aspect-[3/2]" : "aspect-[2/1] md:aspect-[16/9]"}`} data-testid="home-cover">
          {p.photo ? (
            // Photo d'illustration de Commons : la première est chargée en priorité, les suivantes à l'approche.
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photo.src} alt="" decoding="async" loading={lead ? "eager" : "lazy"} fetchPriority={lead ? "high" : "low"} className="photo absolute inset-0 h-full w-full object-cover" data-testid="home-photo" />
              <span className="cover-rule pointer-events-none absolute bottom-0 left-0 h-[3px] w-[38%] bg-brick" aria-hidden="true" />
            </>
          ) : (
            <MundiCover publication={p} tone={look?.tone ?? "paper"} variant={look?.variant} size={lead ? "lg" : "compact"} className="absolute inset-0" accent />
          )}
        </Link>
        {p.photo ? (
          <p className="mt-1.5 text-[0.7rem] leading-snug text-muted">
            <EditorialPhotoCredit photo={p.photo} />
          </p>
        ) : (
          <CoverSource publication={p} />
        )}
      </div>
      <p className="text-[0.75rem] font-semibold text-accent md:mt-3" data-testid="home-format">
        {formatOf(p)}
        {topic && <span className="font-normal text-muted"> · {topic.name}</span>}
      </p>
      {/* Date du fait (actualité) et date de publication, distinctes de la date de l'édition (#125). */}
      <p className="mt-0.5 text-[0.72rem] text-muted" data-testid="home-dates">
        {p.kind === "actualite" && p.eventDate && p.eventDate !== p.publishedAt && <>Fait du {formatDate(p.eventDate)} · </>}
        Publié le {formatDate(p.publishedAt)}
      </p>
      <H className={`font-serif mt-1 text-ink text-balance ${lead ? "text-[1.85rem] leading-[1.05] min-[390px]:text-[2rem] md:text-[2.5rem]" : "text-[1.45rem] leading-[1.1] md:text-[1.5rem]"}`}>
        <Link href={href} className="title-link">{title}</Link>
      </H>
      <p className={`mt-2 leading-relaxed text-muted ${lead ? "line-clamp-3 text-[1rem] md:line-clamp-none" : "line-clamp-2 text-[0.92rem] md:line-clamp-none"}`} data-testid="home-stake">{stakeOf(p)}</p>
      <Link href={action.href} aria-label={`${action.label} : ${title}`} className={`home-action press btn mt-4 min-h-11 self-start ${lead ? "btn-primary" : "btn-secondary"}`} data-testid="home-action">
        {action.label}
        <Icon name="chevron-right" className="home-arrow size-4" />
      </Link>
    </article>
  );
}

/**
 * Fin explicite de l'édition (#146) : le reste du catalogue est dans Explorer et dans l'archive,
 * jamais supprimé.
 */
function EditionEnd({ count, earlier }: { count: number; earlier: number }) {
  return (
    <section aria-labelledby="edition-end-title" className="mt-10 border-t-[3px] border-ink pt-5" data-testid="edition-end">
      <p className="text-[0.75rem] font-semibold tracking-[0.12em] text-accent uppercase" data-testid="edition-count">
        Fin de l&apos;édition · {count} publication{count > 1 ? "s" : ""}
      </p>
      <h2 id="edition-end-title" className="mt-1.5 font-serif text-[1.5rem] leading-[1.1] text-ink md:text-[1.75rem]">Vous avez fait le tour de l&apos;édition</h2>
      <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-muted">
        {earlier > 0
          ? `Journée calme : ${earlier > 1 ? `les ${earlier} dernières publications viennent` : "la dernière publication vient"} des jours précédents. `
          : ""}
        Toutes les publications restent consultables dans Explorer, la carte du monde et l&apos;archive.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/explorer/" className="btn btn-primary min-h-11" data-testid="edition-explore">
          Explorer tous les articles <Icon name="chevron-right" className="size-4" />
        </Link>
        <Link href="/actualites/" className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4 hover:text-accent" data-testid="edition-archive">
          Archives par mois
        </Link>
      </div>
    </section>
  );
}

/** Choix de l'intensité de l'effet d'arrivée, lu dans l'adresse avant l'affichage des couvertures. */
const EFFECT_SCRIPT = `try{var e=new URLSearchParams(location.search).get("effet");if(e==="accent"||e==="mouvement")document.documentElement.setAttribute("data-effet",e)}catch(x){}`;

/**
 * « L'immersion de la semaine » (ticket #142) : distincte de la une quotidienne, avec sa vraie date.
 * Sans immersion, l'encadré du dossier pilote reprend sa place.
 */
function WeeklyImmersion() {
  const s = currentImmersion();
  if (!s) return <PilotDossier />;
  return (
    <section aria-label="L'immersion de la semaine" className="mt-10" data-testid="home-immersion">
      <ImmersionCard study={s} label="L'immersion de la semaine" />
    </section>
  );
}

/**
 * Pendant le pilote (ticket #120) : un lien visible vers le dossier suivi,
 * pour qu'un lecteur le trouve sans passer par un article ou par Explorer.
 */
function PilotDossier() {
  const pilot = dossierIndex().find((d) => dossiers.find((x) => x.id === d.id)?.status === "pilote");
  if (!pilot) return null;
  // L'immersion qui s'appuie sur ce dossier le présente déjà : un seul encadré sur l'accueil.
  if (currentImmersion()?.dossier === pilot.id) return null;
  return (
    <section aria-labelledby="home-dossier-title" data-testid="home-dossier" className="relative mt-10 border-l-[3px] border-accent bg-surface px-4 py-4 md:px-6 md:py-5">
      <p className="text-[0.75rem] font-semibold tracking-[0.12em] text-accent uppercase">Nouveau · Dossier à suivre</p>
      <h2 id="home-dossier-title" className="mt-1.5 font-serif text-[1.5rem] leading-[1.1] text-ink text-balance md:text-[1.75rem]">
        <Link href={dossierPath(pilot.id)} className="title-link after:absolute after:inset-0">{pilot.title}</Link>
      </h2>
      <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-muted">
        L&apos;actualité, le récit et les chiffres réunis sur une page. Suivez le dossier pour retrouver ses mises à jour dans Bibliothèque.
      </p>
      <p className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink" aria-hidden="true">
        Ouvrir le dossier <Icon name="chevron-right" className="size-4" />
      </p>
    </section>
  );
}

/**
 * Repli visible (#125) : quand la sélection de la rédaction n'est pas celle du jour, l'accueil le dit
 * au lieu de présenter une ancienne sélection comme l'édition d'aujourd'hui.
 */
function EditionNotice({ edition }: { edition: ResolvedToday<FeedPublication> }) {
  if (edition.state === "a-jour" || !edition.selectionDate) return null;
  // Mention discrète (#139) : une ligne, avec la date explicite de la dernière sélection.
  const text =
    edition.state === "perimee"
      ? `Sélection automatique · dernière sélection de la rédaction le ${formatDate(edition.selectionDate)}`
      : `Édition de la rédaction du ${formatDate(edition.selectionDate)} · rien de nouveau depuis`;
  return (
    <p className="mt-1 text-[0.75rem] leading-snug text-muted" data-testid="home-edition-notice" data-state={edition.state}>
      {text}
    </p>
  );
}

/** Couverture « chiffre clé » : la source de la valeur reste accessible sous l'image. */
function CoverSource({ publication: p }: { publication: FeedPublication }) {
  const cover = coverOf(p);
  const source = cover.figure?.source ?? cover.source;
  if (!source) return null;
  const label = cover.figure ? "Chiffre clé" : cover.treatment === "comparaison" ? "Chiffres" : "Repère";
  return (
    <p className="mt-1.5 text-[0.7rem] leading-snug text-muted" data-testid="cover-source">
      {label} :{" "}
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{cover.figure ? source.label : shortSource(source.label)}</a>
    </p>
  );
}
