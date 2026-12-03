"use client";

import { useEffect, useRef, useState } from "react";
import { useInterests } from "@/lib/preferences";
import { topics } from "@/lib/topics";
import type { TopicSlug } from "@/lib/types";

/** Accueil personnalisé déjà proposé sur cet appareil (choisi ou passé) : on ne le repropose pas. */
const SEEN_KEY = "mundi:onboarding:v1";

/**
 * Première visite (#146) : « Choisis ce qui t'intéresse », en haut de l'accueil, sans bloquer la page.
 * - plusieurs rubriques possibles, « Passer » toujours disponible, modifiable ensuite dans Mes sujets ;
 * - jamais reproposé une fois choisi ou passé, ni si des rubriques sont déjà enregistrées ;
 * - aucune demande de notification ici : les alertes se règlent dans Mes sujets, après un geste explicite.
 */
export function FirstVisitTopics() {
  const { interests, toggle } = useInterests();
  const [show, setShow] = useState(false);
  const [picked, setPicked] = useState<TopicSlug[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(SEEN_KEY) !== null; } catch { /* sans stockage, on ne propose rien */ }
    const frame = requestAnimationFrame(() => setShow(!seen && interests.length === 0));
    return () => cancelAnimationFrame(frame);
    // Lu une seule fois, à l'arrivée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close(choice: "choisi" | "passe") {
    try { localStorage.setItem(SEEN_KEY, choice); } catch { /* navigation privée */ }
    if (choice === "choisi") for (const t of picked) if (!interests.includes(t)) toggle(t);
    setDone(choice === "choisi" ? `${picked.length} rubrique${picked.length > 1 ? "s" : ""} enregistrée${picked.length > 1 ? "s" : ""}. « Pour vous » les fait passer en premier.` : "C'est noté. Vous pourrez choisir plus tard dans Mes sujets.");
    setShow(false);
  }

  if (done) {
    return <p role="status" className="mt-4 border-l-[3px] border-accent bg-surface px-4 py-3 text-sm text-ink" data-testid="first-visit-done">{done}</p>;
  }
  if (!show) return null;
  return (
    <section aria-labelledby="first-visit-title" className="mt-4 border border-rule bg-surface px-4 py-4 md:px-6 md:py-5" data-testid="first-visit">
      <h2 id="first-visit-title" ref={heading} className="font-display text-xl font-semibold text-ink">Choisissez ce qui vous intéresse</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">Vos rubriques passeront en premier dans « Pour vous », sans faire disparaître le reste de l&apos;actualité. Modifiable à tout moment dans Mes sujets.</p>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Rubriques">
        {topics.map((t) => {
          const on = picked.includes(t.slug);
          return (
            <li key={t.slug}>
              <button type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== t.slug) : [...picked, t.slug])}
                className={"press min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors " + (on ? "border-ink bg-ink text-on-ink" : "border-rule bg-page text-ink hover:border-ink")}>
                {t.name}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => close("choisi")} disabled={!picked.length} className="btn btn-primary disabled:opacity-50" data-testid="first-visit-save">
          {picked.length ? `Valider ${picked.length} rubrique${picked.length > 1 ? "s" : ""}` : "Choisissez au moins une rubrique"}
        </button>
        <button type="button" onClick={() => close("passe")} className="min-h-11 text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline" data-testid="first-visit-skip">
          Passer
        </button>
      </div>
    </section>
  );
}
