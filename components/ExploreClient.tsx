"use client";

import Link from "next/link";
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

/**
 * Périodes de publication (#146). Sans période choisie, les actualités s'ouvrent sur les
 * 30 derniers jours (édition courte) ; récits, concepts et dossiers restent tous visibles,
 * et une recherche porte toujours sur tout le catalogue. « Toute période » lève la fenêtre.
 */
const NEWS_WINDOW_DAYS = 30;
const PERIODS = [
  { param: "7j", name: "7 derniers jours", days: 7 },
  { param: "30j", name: "30 derniers jours", days: 30 },
  { param: "12m", name: "12 derniers mois", days: 365 },
  { param: "tout", name: "Toute période", days: null },
] as const;
const ALL_TIME = PERIODS[3];
/** Résultats affichés par lot. */
const RESULTS_BATCH = 24;
type Period = (typeof PERIODS)[number] | null;
const periodOf = (param: string | null): Period => PERIODS.find((p) => p.param === param) ?? null;
const countryOf = (param: string | null) => {
  const c = String(param ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : null;
};
/** Jour de Paris (AAAA-MM-JJ) il y a n jours. */
const parisDayAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

type Props = {
  publications: FeedPublication[];
  dossiers?: DossierIndexItem[];
  /** Pays rattachés (catalogue éditorial, content/pays.json) : slug → codes ; id de dossier → codes. */
  countryIndex?: Record<string, string[]>;
  dossierCountries?: Record<string, string[]>;
  countryNames?: Record<string, string>;
  /** Publications rattachées à un pays (le catalogage est en cours : résultats partiels). */
  catalogued?: number;
};

export function ExploreClient({ publications: allPublications, dossiers: allDossiers = [], countryIndex = {}, dossierCountries = {}, countryNames = {}, catalogued = 0 }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [topic, setTopic] = useState<TopicSlug | null>(getTopic(params.get("sujet") ?? "")?.slug ?? null);
  const [genre, setGenre] = useState(() => genreOf(params.get("genre")));
  const [country, setCountry] = useState(() => countryOf(params.get("pays")));
  const [period, setPeriod] = useState<Period>(() => periodOf(params.get("periode")));
  const [recent, setRecent] = useState(params.get("tri") === "recent");
  // Pays et période s'appliquent avant tout le reste : compteurs, formats et rubriques en tiennent compte.
  const searchingNow = query.trim().length > 0;
  /** Fenêtre par défaut des actualités : seulement sans période choisie et hors recherche. */
  const newsWindow = period === null && !searchingNow;
  const { publications, olderNews } = useMemo(() => {
    const since = period?.days ? parisDayAgo(period.days) : null;
    const newsSince = newsWindow ? parisDayAgo(NEWS_WINDOW_DAYS) : null;
    let older = 0;
    const list = allPublications.filter((p) => {
      if (country && !countryIndex[p.slug]?.includes(country)) return false;
      const day = p.publishedAt.slice(0, 10);
      if (since && day < since) return false;
      if (newsSince && day < newsSince && publicationKind(p) === "actualite") {
        older++;
        return false;
      }
      return true;
    });
    return { publications: list, olderNews: older };
  }, [allPublications, country, countryIndex, period, newsWindow]);
  const dossiers = useMemo(
    () => (country ? allDossiers.filter((d) => dossierCountries[d.id]?.includes(country)) : allDossiers),
    [allDossiers, country, dossierCountries],
  );
  const input = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const urlOfParams = params.size ? "/explorer/?" + params.toString() : "/explorer/";
  /** Dernière adresse écrite par cette page : tout autre changement vient de l'historique (retour, lien). */
  const written = useRef(urlOfParams);
  const [announce, setAnnounce] = useState("");

  const hrefOf = (q: string, g: Genre, t: TopicSlug | null, c = country, pe = period, r = recent) => {
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (g !== GENRES[0]) next.set("genre", g.param);
    if (t) next.set("sujet", t);
    if (c) next.set("pays", c);
    if (pe) next.set("periode", pe.param);
    if (r && q.trim()) next.set("tri", "recent");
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
    setCountry(countryOf(params.get("pays")));
    setPeriod(periodOf(params.get("periode")));
    setRecent(params.get("tri") === "recent");
  }, [urlOfParams, params]);

  // Page → URL : adresse partageable (recherche, format, rubrique), sans naviguer à chaque frappe.
  useEffect(() => {
    const href = hrefOf(query, genre, topic);
    if (href === written.current) return;
    const timer = window.setTimeout(() => writeUrl(href), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, topic, genre, country, period, recent]);


  /** Résultats de la recherche, par espace (avant le filtre de rubrique). */
  const found = useMemo(() => {
    const hits = searchPublications(publications, query);
    // Tri : pertinence pendant une recherche (par défaut), ou les plus récentes d'abord.
    const all = recent ? [...hits].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)) : hits;
    return Object.fromEntries(GENRES.filter((g) => g !== DOSSIERS).map((g) => [g.kind, g === ALL ? all : all.filter((p) => publicationKind(p) === g.kind)])) as Record<Genre["kind"], FeedPublication[]>;
  }, [publications, query, recent]);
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
  const filtered = searching || genre !== ALL || topic !== null || country !== null || period !== null;
  /** Lots de résultats : le premier dans la page, la suite à la demande ; repart au premier lot à chaque filtre. */
  const filterKey = `${query}|${genre.param}|${topic ?? ""}|${country ?? ""}|${period?.param ?? ""}|${recent}`;
  const [batch, setBatch] = useState({ key: filterKey, count: RESULTS_BATCH });
  const visibleCount = batch.key === filterKey ? batch.count : RESULTS_BATCH;
  const selectedTopic = topic ? getTopic(topic) : null;
  const [lead, ...others] = results.slice(0, visibleCount);
  const moreResults = results.length - Math.min(results.length, visibleCount);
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
  function clearFilters() { setQuery(""); setTopic(null); setGenre(ALL); setCountry(null); setPeriod(null); setRecent(false); }
  const countryName = (c: string) => countryNames[c] ?? c;
  /** Filtres actifs, chacun avec son effacement (#146). */
  const active: { key: string; label: string; clear: () => void }[] = [
    ...(searching ? [{ key: "q", label: `« ${query.trim()} »`, clear: () => setQuery("") }] : []),
    ...(genre !== ALL ? [{ key: "genre", label: genre.name, clear: () => chooseGenre(ALL) }] : []),
    ...(selectedTopic ? [{ key: "sujet", label: selectedTopic.name, clear: () => setTopic(null) }] : []),
    ...(country ? [{ key: "pays", label: countryName(country), clear: () => setCountry(null) }] : []),
    ...(period ? [{ key: "periode", label: period.name, clear: () => setPeriod(null) }] : []),
  ];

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

      {/* Pays, période et tri (#146) : à côté des formats et rubriques, sans les remplacer. */}
      <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-3 text-sm" data-testid="explore-more-filters">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-muted">Pays ou région</span>
          <select value={country ?? ""} onChange={(e) => setCountry(e.target.value || null)} className="h-10 min-w-40 rounded-sm border border-rule bg-page px-2 text-ink" data-testid="explore-country">
            <option value="">Tous les pays</option>
            {Object.entries(countryNames).sort((a, b) => a[1].localeCompare(b[1], "fr")).map(([c, n]) => (
              <option key={c} value={c}>{n}</option>
            ))}
            {country && !(country in countryNames) && <option value={country}>{country}</option>}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-muted">Publication</span>
          <select value={period?.param ?? ""} onChange={(e) => setPeriod(periodOf(e.target.value))} className="h-10 rounded-sm border border-rule bg-page px-2 text-ink" data-testid="explore-period">
            <option value="">Actualités récentes (30 jours)</option>
            {PERIODS.map((p) => <option key={p.param} value={p.param}>{p.name}</option>)}
          </select>
        </label>
        {searching && (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">Trier</span>
            <select value={recent ? "recent" : ""} onChange={(e) => setRecent(e.target.value === "recent")} className="h-10 rounded-sm border border-rule bg-page px-2 text-ink" data-testid="explore-sort">
              <option value="">Pertinence</option>
              <option value="recent">Plus récentes</option>
            </select>
          </label>
        )}
        <Link href={country ? `/carte/?pays=${country}` : "/carte/"} className="flex min-h-10 items-center gap-1.5 font-semibold text-accent underline-offset-4 hover:underline" data-testid="explore-map-link">
          Carte du monde
        </Link>
      </div>
      {active.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Filtres actifs" data-testid="explore-active">
          {active.map((f) => (
            <li key={f.key}>
              <button type="button" onClick={f.clear} className="press inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-sm font-semibold text-on-ink" aria-label={`Retirer le filtre ${f.label}`}>
                {f.label} <Icon name="close" className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {country && (
        <p className="mt-3 text-xs leading-relaxed text-muted" data-testid="explore-country-partial">
          Résultats partiels : {catalogued} publications sont rattachées à un pays pour l&apos;instant (catalogage par lots relus, en cours).
        </p>
      )}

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

      <section ref={resultsRef} aria-labelledby="publications" className="mt-8 scroll-mt-24" data-results={results.length} data-older-news={newsWindow ? olderNews : 0}>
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
        {newsWindow && olderNews > 0 && genre !== DOSSIERS && (
          <p className="mt-3 text-sm leading-relaxed text-muted" data-testid="explore-news-window">
            Actualités des {NEWS_WINDOW_DAYS} derniers jours : {olderNews} plus ancienne{olderNews > 1 ? "s" : ""} dans l&apos;archive.{" "}
            <button type="button" onClick={() => setPeriod(ALL_TIME)} className="font-semibold text-accent underline-offset-4 hover:underline" data-testid="explore-all-time">
              Toute période
            </button>
          </p>
        )}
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
            {moreResults > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-6 lg:col-span-2" aria-live="polite">
                <button type="button" onClick={() => setBatch({ key: filterKey, count: visibleCount + RESULTS_BATCH })} className="btn btn-secondary min-h-11" data-testid="explore-more">
                  Afficher {Math.min(moreResults, RESULTS_BATCH)} de plus
                </button>
                <p className="text-meta text-muted" data-testid="explore-shown">{visibleCount} sur {results.length}</p>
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
              {period !== ALL_TIME && (period !== null || olderNews > 0) && (
                <button type="button" onClick={() => setPeriod(ALL_TIME)} className="btn btn-secondary" data-testid="explore-widen-period">Toute période</button>
              )}
              {country && (
                <button type="button" onClick={() => setCountry(null)} className="btn btn-secondary" data-testid="explore-widen-country">Tous les pays</button>
              )}
              {genre !== ALL && total > 0 && (
                <button type="button" onClick={() => chooseGenre(ALL)} className="btn btn-secondary" data-testid="explore-widen-genre">Tous les formats</button>
              )}
              {searching && (
                <button type="button" onClick={() => setQuery("")} className="btn btn-secondary">Effacer la recherche</button>
              )}
              {filtered && (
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
