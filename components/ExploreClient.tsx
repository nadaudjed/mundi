"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { publicationKind, type PublicationKind } from "@/lib/publication-kind";
import type { DossierIndexItem } from "@/lib/dossiers";
import { searchDossiers, searchPublications } from "@/lib/search";
import { getTopic, topics } from "@/lib/topics";
import type { TopicSlug } from "@/lib/types";
import type { FeedPublication } from "@/lib/verified";
import { Icon } from "./Icon";
import { consumeSearchFocus, focusSearchField } from "./SearchShortcut";
import { PublicationTile } from "./PublicationTile";
import { DossierTile } from "./dossier/DossierTile";

const plural = (n: number, one: string, many = one + "s") => (n > 1 ? many : one);

/**
 * Formats (refonte #113) : « Tous » par défaut, puis des filtres explicites.
 * Les anciennes adresses (?genre=actualites…) restent valables ; ?genre=dossiers s'ajoute.
 * Les dossiers ne sont pas des publications : ils ont leur propre carte et leur propre index léger.
 */
type Genre = { kind: PublicationKind | "tous" | "dossier"; param: string; name: string; hint: string; heading: string };
const GENRES: Genre[] = [
  { kind: "tous", param: "tous", name: "Tous", hint: "Tous les formats", heading: "Toutes les publications" },
  { kind: "actualite", param: "actualites", name: "Actualités", hint: "Ce qui vient de se passer", heading: "Les dernières actualités" },
  { kind: "recit", param: "recits", name: "Récits", hint: "Histoires vraies, épisodes, idées", heading: "Les récits" },
  { kind: "concept", param: "concepts", name: "Concepts", hint: "Les notions pour comprendre", heading: "Les concepts à connaître" },
  { kind: "dossier", param: "dossiers", name: "Dossiers", hint: "Un sujet suivi dans la durée", heading: "Les dossiers" },
];
const DOSSIERS = GENRES[4];
const ALL = GENRES[0];
const genreOf = (param: string | null) => GENRES.find((g) => g.param === param) ?? GENRES[0];

export function ExploreClient({ publications, dossiers = [] }: { publications: FeedPublication[]; dossiers?: DossierIndexItem[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [topic, setTopic] = useState<TopicSlug | null>(getTopic(params.get("sujet") ?? "")?.slug ?? null);
  const [genre, setGenre] = useState(() => genreOf(params.get("genre")));
  const input = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const urlOfParams = params.size ? "/explorer/?" + params.toString() : "/explorer/";
  /** Dernière adresse écrite par cette page : tout autre changement vient de l'historique (retour, lien). */
  const written = useRef(urlOfParams);
  const [announce, setAnnounce] = useState("");

  const hrefOf = (q: string, g: Genre, t: TopicSlug | null) => {
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (g !== GENRES[0]) next.set("genre", g.param);
    if (t) next.set("sujet", t);
    return next.size ? "/explorer/?" + next.toString() : "/explorer/";
  };
  const writeUrl = (href: string) => {
    if (href === urlOfParams) return;
    written.current = href;
    router.replace(href, { scroll: false });
  };

  // URL → page (#146) : un retour navigateur ou un lien filtré ouvert depuis la page met à jour
  // la recherche et les filtres au lieu d'être aussitôt écrasé par l'état précédent.
  useEffect(() => {
    if (urlOfParams === written.current) return;
    written.current = urlOfParams;
    setQuery(params.get("q") ?? "");
    setTopic(getTopic(params.get("sujet") ?? "")?.slug ?? null);
    setGenre(genreOf(params.get("genre")));
  }, [urlOfParams, params]);

  // Page → URL : adresse partageable (recherche, format, rubrique), sans naviguer à chaque frappe.
  useEffect(() => {
    const href = hrefOf(query, genre, topic);
    if (href === written.current) return;
    const timer = window.setTimeout(() => writeUrl(href), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, topic, genre]);


  /** Résultats de la recherche, par espace (avant le filtre de rubrique). */
  const found = useMemo(() => {
    const all = searchPublications(publications, query);
    return Object.fromEntries(GENRES.filter((g) => g !== DOSSIERS).map((g) => [g.kind, g === ALL ? all : all.filter((p) => publicationKind(p) === g.kind)])) as Record<Genre["kind"], FeedPublication[]>;
  }, [publications, query]);
  const foundDossiers = useMemo(() => searchDossiers(dossiers, query), [dossiers, query]);
  /** Nombre de contenus trouvés par format : « Tous » compte aussi les dossiers. */
  const countOf = (g: Genre) => (g === DOSSIERS ? foundDossiers.length : g === ALL ? found.tous.length + foundDossiers.length : found[g.kind].length);
  const results = useMemo(() => {
    const inGenre = genre === DOSSIERS ? [] : found[genre.kind];
    return topic ? inGenre.filter((p) => p.topic === topic) : inGenre;
  }, [found, genre, topic]);
  /** Dossiers affichés : dans « Tous » et « Dossiers », jamais dans les autres formats. */
  const dossierResults = useMemo(() => {
    if (genre !== ALL && genre !== DOSSIERS) return [];
    return topic ? foundDossiers.filter((d) => d.topic === topic) : foundDossiers;
  }, [foundDossiers, genre, topic]);
  /** Rubriques présentes dans l'espace choisi, pour ne jamais proposer un filtre vide. */
  const genreTopics = useMemo(() => {
    const inThisGenre: { topic: string }[] = genre === ALL ? [...publications, ...dossiers] : genre === DOSSIERS ? dossiers : publications.filter((p) => publicationKind(p) === genre.kind);
    return topics
      .map((t) => ({ topic: t, count: inThisGenre.filter((p) => p.topic === t.slug).length }))
      .filter((t) => t.count > 0 || t.topic.slug === topic);
  }, [publications, dossiers, genre, topic]);

  const searching = query.trim().length > 0;
  const total = countOf(ALL);
  /** Total affiché : après TOUS les filtres (format, rubrique, recherche), dossiers compris (#146). */
  const shown = genre === DOSSIERS ? dossierResults.length : results.length + (genre === ALL ? dossierResults.length : 0);
  /** Entrée ou « Rechercher » : adresse à jour tout de suite, clavier refermé, résultats à l'écran. */
  function submit(e: React.FormEvent) {
    e.preventDefault();
    writeUrl(hrefOf(query, genre, topic));
    input.current?.blur();
    setAnnounce(`${shown} ${plural(shown, "résultat")}${query.trim() ? ` pour « ${query.trim()} »` : ""}`);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    resultsRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }
  /** Un format n'apparaît que s'il contient au moins un contenu. */
  const genres = GENRES.filter((g) => g === ALL || g === genre || (g === DOSSIERS ? dossiers.length > 0 : publications.some((p) => publicationKind(p) === g.kind)));
  const filtered = searching || genre !== ALL || topic !== null;
  const selectedTopic = topic ? getTopic(topic) : null;
  const [lead, ...others] = results;
  useEffect(() => {
    if (consumeSearchFocus()) focusSearchField();
  }, []);
  /** Changer de format garde la rubrique choisie si ce format en contient (pas de remise à zéro implicite). */
  function chooseGenre(g: Genre) {
    setGenre(g);
    if (!topic) return;
    const pool: { topic: string }[] = g === ALL ? [...publications, ...dossiers] : g === DOSSIERS ? dossiers : publications.filter((p) => publicationKind(p) === g.kind);
    if (!pool.some((p) => p.topic === topic)) setTopic(null);
  }
  function clearFilters() { setQuery(""); setTopic(null); setGenre(ALL); }

  return (
    <div className="mt-8">
      <form role="search" onSubmit={submit} action="/explorer/" className="search-box relative flex items-center gap-2" data-search-box>
        <label htmlFor="search" className="sr-only">Rechercher une actualité, un récit, un concept ou un dossier</label>
        <Icon name="search" className="pointer-events-none absolute left-0 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <span className="relative min-w-0 flex-1">
          <input id="search" name="q" ref={input} type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Matières critiques, inflation, énergie…" autoComplete="off" enterKeyHint="search" aria-keyshortcuts="/ Control+K Meta+K"
            className="h-14 w-full border-0 border-b-2 border-ink bg-transparent pl-8 pr-11 font-display text-xl text-ink placeholder:text-muted focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
          {query && (
            <button type="button" onClick={() => { setQuery(""); input.current?.focus(); }} aria-label="Effacer la recherche"
              data-testid="explore-clear-query"
              className="absolute right-0 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-sm text-muted hover:text-ink">
              <Icon name="close" className="size-4" />
            </button>
          )}
        </span>
        <button type="submit" className="btn btn-primary h-11 shrink-0 px-4" data-testid="explore-submit">Rechercher</button>
      </form>
      <p className="sr-only" aria-live="polite" data-testid="explore-announce">{announce}</p>
      <p className="mt-2 text-meta text-muted" data-testid="explore-count">
        <span className="font-mono">{total}</span> {searching ? plural(total, "résultat") : plural(total, "contenu")}
        {genres.filter((g) => g !== ALL).map((g) => (
          <span key={g.kind}>
            {" "}· <span className="font-mono">{countOf(g)}</span> {g.name.toLowerCase().replace(/s$/, countOf(g) > 1 ? "s" : "")}
          </span>
        ))}
      </p>

      {/* Formats : Tous, puis Actualités, Récits, Concepts, Dossiers. Sur petit écran, la ligne
          passe à la ligne au lieu de défiler : chaque filtre reste visible (320 px compris). */}
      <div role="group" aria-label="Filtrer par format" className="mt-8 flex flex-wrap gap-x-5 gap-y-1 border-b border-ink" data-testid="explore-genres">
        {genres.map((g) => {
          const selected = g === genre;
          return (
            <button key={g.kind} type="button" aria-pressed={selected} onClick={() => chooseGenre(g)}
              data-testid={`genre-${g.param}`}
              className={"-mb-px min-h-11 shrink-0 border-b-[3px] pb-3 pt-1 text-left transition-colors " + (selected ? "border-accent" : "border-transparent hover:border-rule")}>
              <span className={"flex items-baseline gap-2 whitespace-nowrap font-display text-xl font-semibold leading-tight md:text-2xl " + (selected ? "text-ink" : "text-muted")}>
                {g.name}
                <span className="font-mono text-meta font-normal text-muted">{countOf(g)}</span>
              </span>
              <span className="mt-0.5 hidden text-sm leading-snug text-muted sm:block">{g.hint}</span>
            </button>
          );
        })}
      </div>

      {/* Rubriques de l'espace choisi, sur une ligne qui défile horizontalement. */}
      <div role="group" aria-label="Filtrer par rubrique" className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0" data-testid="explore-topics">
        <button type="button" aria-pressed={!topic} onClick={() => setTopic(null)} className={chip(!topic)}>Toutes</button>
        {genreTopics.map(({ topic: t, count }) => (
          <button key={t.slug} type="button" aria-pressed={topic === t.slug} onClick={() => setTopic(topic === t.slug ? null : t.slug)} className={chip(topic === t.slug)}>
            {t.name} <span className="font-mono text-[0.8em] opacity-70">{count}</span>
          </button>
        ))}
      </div>

      {genre === ALL && dossierResults.length > 0 && (
        <section aria-labelledby="dossiers" className="mt-8" data-testid="explore-dossiers">
          <h2 id="dossiers" className="border-b border-rule pb-2 font-display text-intertitre font-semibold text-ink">
            {searching ? "Dossiers correspondant à votre recherche" : "Dossiers"}
          </h2>
          <div className="mt-4 grid gap-4">
            {dossierResults.map((d) => <DossierTile key={d.id} dossier={d} />)}
          </div>
        </section>
      )}

      <section ref={resultsRef} aria-labelledby="publications" className="mt-8 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2">
          <h2 id="publications" className="font-display text-intertitre font-semibold text-ink">
            {searching ? (genre === ALL ? "Résultats de votre recherche" : `${genre.name} correspondant à votre recherche`) : selectedTopic ? `${genre === ALL ? "Publications" : genre.name} · ${selectedTopic.name}` : genre.heading}
          </h2>
          <span className="flex items-baseline gap-3">
            <span key={`${genre.param}:${topic ?? ""}:${results.length}`} className="motion-pop font-mono text-meta text-muted" data-testid="explore-results-count">
              {genre === DOSSIERS ? `${shown} ${plural(shown, "dossier")}` : genre === ALL && dossierResults.length ? `${shown} ${plural(shown, "résultat")}` : `${shown} ${plural(shown, "article")}`}
            </span>
            {filtered && (
              <button type="button" onClick={clearFilters} className="min-h-11 text-sm font-semibold text-accent underline-offset-4 hover:underline" data-testid="explore-clear">
                Effacer les filtres
              </button>
            )}
          </span>
        </div>
        {genre === DOSSIERS && dossierResults.length > 0 ? (
          <div className="mt-6 grid gap-4" data-testid="explore-dossiers">
            {dossierResults.map((d) => <DossierTile key={d.id} dossier={d} />)}
          </div>
        ) : lead ? (
          <div key={`${genre.param}:${topic ?? ""}`} className="motion-rise mt-6 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-0">
            <div className="lg:border-r lg:border-rule lg:pr-8">
              <PublicationTile publication={lead} featured />
            </div>
            {others.length > 0 && (
              <div className="border-t border-rule lg:border-t-0 lg:pl-8">
                {others.map((p) => <PublicationTile key={p.slug} publication={p} />)}
              </div>
            )}
          </div>
        ) : genre === ALL && dossierResults.length > 0 ? null : (
          <div role="status" className="mt-6" data-testid="explore-empty">
            <p className="font-display text-xl font-semibold text-ink">Aucun résultat{searching ? ` pour « ${query.trim()} »` : ""}</p>
            <p className="mt-1 text-sm text-muted">
              {total === 0 ? "Essayez un autre mot, ou un mot plus court." : `Rien ${genre === ALL ? "" : "dans les " + genre.name.toLowerCase() + " "}${selectedTopic ? "en " + selectedTopic.name + " " : ""}pour ces filtres. Élargissez la recherche :`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {topic && (
                <button type="button" onClick={() => setTopic(null)} className="btn btn-secondary" data-testid="explore-widen-topic">Toutes les rubriques</button>
              )}
              {genre !== ALL && total > 0 && (
                <button type="button" onClick={() => chooseGenre(ALL)} className="btn btn-secondary" data-testid="explore-widen-genre">Tous les formats</button>
              )}
              {searching && (
                <button type="button" onClick={() => setQuery("")} className="btn btn-secondary">Effacer la recherche</button>
              )}
              {(topic || genre !== ALL || searching) && (
                <button type="button" onClick={clearFilters} className="btn btn-secondary">Tout afficher</button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function chip(selected: boolean) {
  return "press shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors " +
    (selected ? "border-ink bg-ink text-on-ink" : "border-rule text-ink hover:border-ink");
}
