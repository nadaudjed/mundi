"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { HOME_BATCH, type HomeItem } from "@/lib/home";
import { personalized, useInterests } from "@/lib/preferences";
import { topics } from "@/lib/topics";
import { HomeRow } from "./HomeRow";

/** Onglet choisi (#146) : « Pour vous » ou « Toute l'actualité », gardé sur cet appareil. */
const TAB_KEY = "mundi:home-tab";
type Tab = "pour-vous" | "tout";

type Saved = { count: number; y: number };
/** Repère posé sur l'entrée d'historique de l'accueil : présent seulement quand on y revient. */
const STATE_KEY = "mundiHome";

/**
 * « Dernières publications » : un premier lot dans la page (HTML léger), puis
 * les lots suivants lus dans /accueil.json à la demande.
 * Retour arrière : l'accueil retrouve le nombre de lots ouverts et la position.
 */
export function LatestPublications({ initial, total, exclude }: { initial: HomeItem[]; total: number; exclude: string[] }) {
  const { interests } = useInterests();
  const [tab, setTab] = useState<Tab | null>(null);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(TAB_KEY); } catch { /* navigation privée */ }
    const frame = requestAnimationFrame(() => setTab(saved === "tout" || saved === "pour-vous" ? saved : null));
    return () => cancelAnimationFrame(frame);
  }, []);
  /** Sans rubrique choisie, « Pour vous » montre l'édition générale (rien ne disparaît). */
  const personal = interests.length > 0 && (tab ?? "pour-vous") === "pour-vous";
  const [count, setCount] = useState(initial.length);
  /** Édition courte (#146) : la liste reçue est complète, rien à télécharger, même pour « Pour vous ». */
  const complete = initial.length >= total;
  const [allItems, setAllItems] = useState<HomeItem[] | null>(complete ? initial : null);
  const ordered = useMemo(() => {
    const base = allItems ?? initial;
    return personal ? personalized(base, interests) : base;
  }, [allItems, initial, personal, interests]);
  const items = ordered.slice(0, count);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  /** Début du dernier lot ajouté par le bouton : seules ces lignes apparaissent en fondu (#139). */
  const [freshFrom, setFreshFrom] = useState<number | null>(null);
  const [added, setAdded] = useState(0);
  const all = useRef<HomeItem[] | null>(complete ? initial : null);
  const list = useRef<HTMLUListElement>(null);

  async function load(next: number) {
    if (!all.current) {
      const res = await fetch("/accueil.json");
      if (!res.ok) throw new Error(String(res.status));
      const skip = new Set(exclude);
      all.current = ((await res.json()) as { items: HomeItem[] }).items.filter((i) => !skip.has(i.slug));
      setAllItems(all.current);
    }
    setCount(next);
  }
  // « Pour vous » remonte vos rubriques dans tout le catalogue : il faut la liste complète.
  useEffect(() => {
    if (!personal || all.current) return;
    load(count).catch(() => setStatus("error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personal]);
  function chooseTab(next: Tab) {
    setTab(next);
    setFreshFrom(null);
    setAdded(0);
    try { localStorage.setItem(TAB_KEY, next); } catch { /* navigation privée */ }
  }
  const chosenNames = topics.filter((t) => interests.includes(t.slug)).map((t) => t.name);

  async function more() {
    setStatus("loading");
    const before = items.length;
    try {
      await load(before + HOME_BATCH);
      setFreshFrom(before);
      setAdded(Math.min(HOME_BATCH, (all.current?.length ?? before) - before));
      setStatus("idle");
      // Le focus passe à la première nouvelle publication, sans faire défiler la page (#139).
      requestAnimationFrame(() => list.current?.children[before]?.querySelector<HTMLAnchorElement>("a[href]")?.focus({ preventScroll: true }));
    } catch {
      setStatus("error");
    }
  }

  // Avant d'ouvrir une publication : mémoriser la position sur cette entrée d'historique.
  useEffect(() => {
    const root = list.current?.closest("[data-home]");
    if (!root) return;
    const onClick = (e: Event) => {
      if (!(e.target as HTMLElement).closest("a[href]")) return;
      try {
        const saved: Saved = { count: list.current?.children.length ?? HOME_BATCH, y: window.scrollY };
        window.history.replaceState({ ...window.history.state, [STATE_KEY]: saved }, "");
      } catch {
        /* historique indisponible : on repartira du haut */
      }
    };
    root.addEventListener("click", onClick, true);
    return () => root.removeEventListener("click", onClick, true);
  }, []);

  // Retour sur l'accueil : rouvrir les lots déjà affichés, puis revenir à la position.
  useEffect(() => {
    const saved = (window.history.state?.[STATE_KEY] ?? null) as Saved | null;
    if (!saved) return;
    let cancelled = false;
    const restore = () => !cancelled && window.scrollTo({ top: saved.y, behavior: "instant" as ScrollBehavior });
    (saved.count > initial.length ? load(saved.count) : Promise.resolve())
      .then(() => requestAnimationFrame(() => requestAnimationFrame(restore)))
      .catch(restore);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = total - items.length;
  const current: Tab = tab ?? "pour-vous";
  return (
    <>
      <div role="group" aria-label="Choisir la sélection" className="mt-3 flex gap-1 border-b border-rule" data-testid="home-tabs">
        {([["pour-vous", "Pour vous"], ["tout", "Toute l'édition"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={current === id} onClick={() => chooseTab(id)} data-testid={`home-tab-${id}`}
            className={"-mb-px min-h-11 border-b-[3px] px-2 pb-2 text-base font-semibold transition-colors " + (current === id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}>
            {label}
          </button>
        ))}
      </div>
      {current === "pour-vous" && (
        <p className="mt-2 text-sm leading-relaxed text-muted" data-testid="home-tab-note">
          {interests.length ? (
            <>Vos rubriques d&apos;abord ({chosenNames.join(", ")}), avec une autre rubrique sur trois. <Link href="/mes-sujets/" className="font-semibold text-accent underline-offset-4 hover:underline">Modifier</Link></>
          ) : (
            <>Aucune rubrique choisie : voici toute l&apos;édition. <Link href="/mes-sujets/" className="font-semibold text-accent underline-offset-4 hover:underline">Choisir mes rubriques</Link></>
          )}
        </p>
      )}
      <ul ref={list} data-testid="home-latest" className="mt-2">
        {items.map((item, i) => (
          <HomeRow key={item.slug} item={item} fresh={freshFrom !== null && i >= freshFrom} />
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        {left > 0 && (
          <button type="button" onClick={more} disabled={status === "loading"} className="btn btn-secondary min-h-11" data-testid="home-more">
            {status === "loading" ? "Chargement…" : `Afficher ${Math.min(left, HOME_BATCH)} de plus`}
          </button>
        )}
        {!complete && <p className="text-meta text-muted" data-testid="home-latest-count">
          {added > 0 && (
            <span key={items.length} className="motion-pop mr-1 inline-block font-semibold text-ink" data-testid="home-latest-added">
              {added} publication{added > 1 ? "s" : ""} ajoutée{added > 1 ? "s" : ""} ·
            </span>
          )}
          {items.length} sur {total} publication{total > 1 ? "s" : ""}
        </p>}
        {status === "error" && <p className="w-full text-sm text-ink">Impossible de charger la suite. Vérifiez la connexion, puis réessayez.</p>}
      </div>
    </>
  );
}
