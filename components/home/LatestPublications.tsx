"use client";

import { useEffect, useRef, useState } from "react";
import { HOME_BATCH, type HomeItem } from "@/lib/home";
import { HomeRow } from "./HomeRow";

type Saved = { count: number; y: number };
/** Repère posé sur l'entrée d'historique de l'accueil : présent seulement quand on y revient. */
const STATE_KEY = "mundiHome";

/**
 * « Dernières publications » : un premier lot dans la page (HTML léger), puis
 * les lots suivants lus dans /accueil.json à la demande.
 * Retour arrière : l'accueil retrouve le nombre de lots ouverts et la position.
 */
export function LatestPublications({ initial, total, exclude }: { initial: HomeItem[]; total: number; exclude: string[] }) {
  const [items, setItems] = useState(initial);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  /** Début du dernier lot ajouté par le bouton : seules ces lignes apparaissent en fondu (#139). */
  const [freshFrom, setFreshFrom] = useState<number | null>(null);
  const [added, setAdded] = useState(0);
  const all = useRef<HomeItem[] | null>(null);
  const list = useRef<HTMLUListElement>(null);

  async function load(count: number) {
    if (!all.current) {
      const res = await fetch("/accueil.json");
      if (!res.ok) throw new Error(String(res.status));
      const skip = new Set(exclude);
      all.current = ((await res.json()) as { items: HomeItem[] }).items.filter((i) => !skip.has(i.slug));
    }
    setItems(all.current.slice(0, count));
  }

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
  return (
    <>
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
        <p className="text-meta text-muted" data-testid="home-latest-count">
          {added > 0 && (
            <span key={items.length} className="motion-pop mr-1 inline-block font-semibold text-ink" data-testid="home-latest-added">
              {added} publication{added > 1 ? "s" : ""} ajoutée{added > 1 ? "s" : ""} ·
            </span>
          )}
          {items.length} sur {total} publication{total > 1 ? "s" : ""}
        </p>
        {status === "error" && <p className="w-full text-sm text-ink">Impossible de charger la suite. Vérifiez la connexion, puis réessayez.</p>}
      </div>
    </>
  );
}
