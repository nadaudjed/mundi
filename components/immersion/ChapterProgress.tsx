"use client";

import { useEffect, useState } from "react";

/**
 * Progression par chapitre (ticket #142) : une barre fine sous l'en-tête, découpée en segments,
 * et le numéro du chapitre en cours. Les segments sont des liens : on saute directement à un chapitre.
 * Aucun contenu n'est masqué en attendant une animation ; sans JavaScript, la barre indique le chapitre 1.
 */
export function ChapterProgress({ chapters }: { chapters: { anchor: string; title: string }[] }) {
  const [current, setCurrent] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sections = chapters.map((c) => document.getElementById(c.anchor)).filter((el): el is HTMLElement => !!el);
    if (!sections.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      // Le chapitre en cours est le dernier dont le titre a passé le tiers haut de l'écran.
      const line = window.innerHeight * 0.33;
      let index = 0;
      sections.forEach((el, i) => { if (el.getBoundingClientRect().top <= line) index = i; });
      setCurrent(index);
      setVisible(sections[0].getBoundingClientRect().top <= line);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [chapters]);

  const chapter = chapters[current];
  return (
    <nav
      aria-label="Progression dans l'étude"
      data-testid="immersion-progress"
      data-current={current + 1}
      data-visible={visible ? "true" : "false"}
      className={`immersion-progress sticky top-[var(--header-h)] z-30 -mx-5 border-b border-rule bg-page/95 px-5 py-2 backdrop-blur md:-mx-8 md:px-8`}
    >
      <p className="flex min-w-0 items-baseline gap-2 text-[0.78rem] text-muted">
        <span className="shrink-0 font-mono font-semibold text-accent" data-testid="immersion-progress-count">
          Chapitre {current + 1}/{chapters.length}
        </span>
        <span className="truncate font-medium text-ink">{chapter?.title}</span>
      </p>
      <ol className="mt-1.5 flex gap-1" role="list">
        {chapters.map((c, i) => (
          <li key={c.anchor} className="flex-1">
            <a
              href={`#${c.anchor}`}
              aria-label={`Chapitre ${i + 1} : ${c.title}`}
              aria-current={i === current ? "step" : undefined}
              className="group block py-1.5"
            >
              <span className={`immersion-step block h-[3px] rounded-full ${i <= current ? "bg-accent" : "bg-rule-strong/50 group-hover:bg-rule-strong"}`} />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
