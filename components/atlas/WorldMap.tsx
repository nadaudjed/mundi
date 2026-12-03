"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AtlasData, AtlasItem } from "@/lib/atlas";
import { normalize } from "@/lib/format";
import { Icon } from "../Icon";

/**
 * Carte du monde (#146, Atlas) : chaque pays ouvre ses publications cataloguées.
 * - fond Natural Earth léger (public/carte/monde.json), chargé seulement ici ;
 * - zoom par boutons (et Ctrl/⌘ + molette), déplacement à la souris ou au doigt une fois zoomé :
 *   sans zoom, la carte laisse défiler la page sur téléphone (pas de piège au défilement) ;
 * - une liste de pays cherchable, utilisable au clavier et au lecteur d'écran, fait la même chose ;
 * - le panneau du pays est sous la carte (à droite sur ordinateur), jamais par-dessus la sélection.
 */
type Country = { id: string; name: string; d?: string; c: [number, number]; small?: boolean };
type MapFile = { width: number; height: number; sphere: string; attribution: string; countries: Country[] };
type View = { x: number; y: number; k: number };

const KIND_LABEL: Record<AtlasItem["kind"], string> = {
  actualite: "Actualité", recit: "Récit", concept: "Concept", dossier: "Dossier", immersion: "Immersion",
};
const ROLE_LABEL = { principal: "", concerne: "Pays concerné", juridiction: "Juridiction" } as const;
const MAX_K = 8;

export function WorldMap({ data }: { data: AtlasData }) {
  const params = useSearchParams();
  const router = useRouter();
  const [map, setMap] = useState<MapFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => code(params.get("pays")));
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [filter, setFilter] = useState("");
  const svg = useRef<SVGSVGElement>(null);
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/carte/monde.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((m: MapFile) => live && setMap(m))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);

  // Adresse partageable (/carte/?pays=CD) ; un retour navigateur met la sélection à jour.
  const fromUrl = code(params.get("pays"));
  const lastUrl = useRef(fromUrl);
  useEffect(() => {
    if (fromUrl === lastUrl.current) return;
    lastUrl.current = fromUrl;
    setSelected(fromUrl);
  }, [fromUrl]);
  function choose(id: string | null, { focusPanel = false, center = false } = {}) {
    setSelected(id);
    lastUrl.current = id;
    router.replace(id ? `/carte/?pays=${id}` : "/carte/", { scroll: false });
    if (id && center && map) {
      const c = map.countries.find((x) => x.id === id);
      if (c) centerOn(c.c, Math.max(view.k, c.small ? 4 : 2));
    }
    if (focusPanel) window.setTimeout(() => panel.current?.focus({ preventScroll: false }), 0);
  }

  const W = map?.width ?? 1000, H = map?.height ?? 520;
  const clampView = (v: View): View => {
    const k = Math.min(MAX_K, Math.max(1, v.k));
    const maxX = W - W / k, maxY = H - H / k;
    return { k, x: Math.min(maxX, Math.max(0, v.x)), y: Math.min(maxY, Math.max(0, v.y)) };
  };
  function zoomAt(factor: number, cx = view.x + W / view.k / 2, cy = view.y + H / view.k / 2) {
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(1, v.k * factor));
      return clampView({ k, x: cx - (cx - v.x) * (v.k / k), y: cy - (cy - v.y) * (v.k / k) });
    });
  }
  function centerOn([cx, cy]: [number, number], k: number) {
    setView(clampView({ k, x: cx - W / k / 2, y: cy - H / k / 2 }));
  }
  /** Point de l'écran → coordonnées de la carte. */
  function toMap(clientX: number, clientY: number) {
    const r = svg.current!.getBoundingClientRect();
    return [view.x + ((clientX - r.left) / r.width) * (W / view.k), view.y + ((clientY - r.top) / r.height) * (H / view.k)] as const;
  }

  // Ctrl/⌘ + molette : zoom (la molette seule fait défiler la page, comme ailleurs).
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const [mx, my] = toMap(e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.25 : 0.8, mx, my);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [c, items] of Object.entries(data.byCountry)) out[c] = items.length;
    return out;
  }, [data.byCountry]);
  const countries = useMemo(() => map?.countries ?? [], [map]);
  const listed = useMemo(() => {
    const q = normalize(filter.trim());
    const all = [...Object.entries(data.regions).map(([id, r]) => ({ id, name: r.name })), ...countries.map((c) => ({ id: c.id, name: c.name }))];
    return q ? all.filter((c) => normalize(c.name).includes(q) || c.id.toLowerCase() === q) : all.filter((c) => counts[c.id]);
  }, [filter, countries, data.regions, counts]);

  const zoomed = view.k > 1.01;
  const name = (id: string) => data.regions[id]?.name ?? data.names[id] ?? id;
  const items = selected ? data.byCountry[selected] ?? [] : [];
  const memberOf = selected ? Object.entries(data.regions).filter(([, r]) => r.members.includes(selected)) : [];

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <div className="relative overflow-hidden rounded-sm border border-rule bg-surface">
          {!map && !failed && <div className="aspect-[1000/520] animate-pulse" aria-hidden="true" />}
          {failed && <p className="p-6 text-sm text-muted" role="status">La carte n&apos;a pas pu être chargée. La liste des pays ci-dessous fonctionne sans elle.</p>}
          {map && (
            <svg
              ref={svg}
              viewBox={`${view.x} ${view.y} ${W / view.k} ${H / view.k}`}
              className={"block h-auto w-full select-none " + (zoomed ? "cursor-grab touch-none active:cursor-grabbing" : "touch-pan-y")}
              role="img"
              aria-label={`Carte du monde${selected ? ", " + name(selected) + " sélectionné" : ""}. Les pays foncés ont des publications. Utilisez la liste des pays pour la même chose au clavier.`}
              data-testid="atlas-map"
              onPointerDown={(e) => {
                if (!zoomed && e.pointerType !== "mouse") return;
                drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || d.id !== e.pointerId || !zoomed) return;
                const r = svg.current!.getBoundingClientRect();
                const dx = ((e.clientX - d.x) / r.width) * (W / view.k), dy = ((e.clientY - d.y) / r.height) * (H / view.k);
                if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true;
                if (d.moved) setView(clampView({ k: view.k, x: d.vx - dx, y: d.vy - dy }));
              }}
              onPointerUp={() => { window.setTimeout(() => { drag.current = null; }, 0); }}
              onPointerCancel={() => { drag.current = null; }}
              onDoubleClick={(e) => { const [mx, my] = toMap(e.clientX, e.clientY); zoomAt(2, mx, my); }}
            >
              <path d={map.sphere} className="fill-page" />
              {countries.filter((c) => c.d).map((c) => (
                <path
                  key={c.id}
                  d={c.d}
                  data-country={c.id}
                  vectorEffect="non-scaling-stroke"
                  className={"cursor-pointer stroke-page stroke-[0.6] transition-colors " + (c.id === selected ? "fill-accent" : counts[c.id] ? "fill-ink/70 hover:fill-accent/80" : "fill-rule hover:fill-muted")}
                  onClick={() => { if (!drag.current?.moved) choose(c.id === selected ? null : c.id); }}
                >
                  <title>{`${c.name}${counts[c.id] ? ` · ${counts[c.id]} contenu${counts[c.id] > 1 ? "s" : ""}` : ""}`}</title>
                </path>
              ))}
              {countries.filter((c) => c.small).map((c) => (
                <circle
                  key={c.id}
                  cx={c.c[0]}
                  cy={c.c[1]}
                  r={(counts[c.id] ? 3.2 : 2) / Math.sqrt(view.k)}
                  data-country={c.id}
                  className={"cursor-pointer stroke-page stroke-[0.5] " + (c.id === selected ? "fill-accent" : counts[c.id] ? "fill-ink/70" : "fill-muted/60")}
                  onClick={() => { if (!drag.current?.moved) choose(c.id === selected ? null : c.id); }}
                >
                  <title>{c.name}</title>
                </circle>
              ))}
            </svg>
          )}
          {map && (
            <div className="absolute right-2 top-2 flex flex-col gap-1" role="group" aria-label="Zoom de la carte">
              <button type="button" onClick={() => zoomAt(1.6)} disabled={view.k >= MAX_K} aria-label="Zoomer" className={mapBtn} data-testid="atlas-zoom-in">
                <span aria-hidden="true">+</span>
              </button>
              <button type="button" onClick={() => zoomAt(1 / 1.6)} disabled={!zoomed} aria-label="Dézoomer" className={mapBtn} data-testid="atlas-zoom-out">
                <span aria-hidden="true">−</span>
              </button>
              <button type="button" onClick={() => setView({ x: 0, y: 0, k: 1 })} disabled={!zoomed} aria-label="Revenir à la vue du monde" className={mapBtn} data-testid="atlas-reset">
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" />
                </svg>
              </button>
            </div>
          )}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {zoomed ? "Faites glisser pour vous déplacer. " : "Touchez un pays, ou zoomez avec + (Ctrl ou ⌘ + molette sur ordinateur). "}
          {map?.attribution ?? "Fond de carte : Natural Earth (domaine public)."}
        </p>

        <div className="mt-6">
          <label htmlFor="atlas-filter" className="text-sm font-semibold text-ink">Chercher un pays</label>
          <input
            id="atlas-filter"
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Côte d'Ivoire, Pérou, Union européenne…"
            autoComplete="off"
            className="mt-2 h-11 w-full border-0 border-b-2 border-ink bg-transparent text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none"
            data-testid="atlas-filter"
          />
          <p className="mt-2 text-xs text-muted">{filter.trim() ? `${listed.length} pays ou région` : "Pays et régions qui ont déjà des contenus catalogués :"}</p>
          <ul className="mt-2 flex flex-wrap gap-2" data-testid="atlas-list">
            {listed.slice(0, 60).map((c) => (
              <li key={c.id}>
                <button type="button" aria-pressed={c.id === selected} onClick={() => choose(c.id, { focusPanel: true, center: true })}
                  className={"press min-h-9 rounded-full border px-3 py-1 text-sm " + (c.id === selected ? "border-ink bg-ink text-on-ink" : "border-rule text-ink hover:border-ink")}>
                  {c.name} <span className="font-mono text-[0.8em] opacity-70">{counts[c.id] ?? 0}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <aside ref={panel} tabIndex={-1} aria-live="polite" aria-labelledby="atlas-panel-title" className="scroll-mt-24 border-t-2 border-ink pt-4 outline-none lg:sticky lg:top-24 lg:self-start" data-testid="atlas-panel">
        {!selected ? (
          <>
            <h2 id="atlas-panel-title" className="font-display text-intertitre font-semibold text-ink">Choisissez un pays</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Ses dernières actualités et les récits, concepts, dossiers et immersions qui le concernent apparaîtront ici.</p>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <h2 id="atlas-panel-title" className="font-display text-intertitre font-semibold text-ink">{name(selected)}</h2>
              <button type="button" onClick={() => choose(null)} aria-label="Fermer la sélection" className="flex size-9 shrink-0 items-center justify-center rounded-sm text-muted hover:text-ink">
                <Icon name="close" className="size-4" />
              </button>
            </div>
            <p className="mt-1 text-meta text-muted" data-testid="atlas-count">
              <span className="font-mono">{items.length}</span> {items.length > 1 ? "contenus catalogués" : "contenu catalogué"}
            </p>
            {items.length > 0 ? (
              <ul className="mt-4 divide-y divide-rule border-y border-rule">
                {items.slice(0, 8).map((it) => (
                  <li key={it.href} className="py-3">
                    <p className="text-xs font-semibold tracking-[0.06em] text-accent uppercase">
                      {KIND_LABEL[it.kind]}{ROLE_LABEL[it.role] ? <span className="font-normal text-muted normal-case tracking-normal"> · {ROLE_LABEL[it.role]}</span> : null}
                    </p>
                    <Link href={it.href} className="mt-1 block font-semibold leading-snug text-ink hover:text-accent">{it.title}</Link>
                    <p className="mt-0.5 font-mono text-xs text-muted">{formatDay(it.date)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm leading-relaxed text-ink" data-testid="atlas-empty">
                Aucun contenu catalogué pour ce pays pour l&apos;instant.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/explorer/?pays=${selected}`} className="btn btn-secondary" data-testid="atlas-explorer">
                {items.length > 8 ? `Voir les ${items.length} dans Explorer` : "Ouvrir dans Explorer"}
              </Link>
              {memberOf.map(([id, r]) => (
                <button key={id} type="button" onClick={() => choose(id, { focusPanel: true })} className="btn btn-secondary">
                  {r.name} <span className="font-mono text-[0.8em] opacity-70">{counts[id] ?? 0}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <p className="mt-6 text-xs leading-relaxed text-muted" data-testid="atlas-partial">
          Résultats partiels : {data.catalogued} publications sur {data.total} sont rattachées à un pays pour l&apos;instant. Le catalogue est complété par lots relus ; un pays n&apos;est jamais déduit de la langue ou de la source.
        </p>
      </aside>
    </div>
  );
}

const mapBtn = "flex size-9 items-center justify-center rounded-sm border border-rule bg-page text-lg font-semibold text-ink shadow-sm hover:border-ink disabled:opacity-40";

function code(raw: string | null) {
  const c = String(raw ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : null;
}

function formatDay(iso: string) {
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}
