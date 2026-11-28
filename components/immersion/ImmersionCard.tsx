import Link from "next/link";
import { formatDate } from "@/lib/format";
import { immersionPath, type Immersion } from "@/lib/immersions";
import { getTopic } from "@/lib/topics";
import { frenchSpacing } from "@/lib/typo";
import { Icon } from "../Icon";

/**
 * Carte d'une immersion (accueil, Explorer, index). Toute la carte mène à l'étude.
 * `week` : « L'immersion de la semaine », distincte de la une quotidienne.
 */
export function ImmersionCard({ study: s, label, headingLevel = 2, testId = "immersion-card" }: { study: Immersion; label: string; headingLevel?: 2 | 3; testId?: string }) {
  const topic = getTopic(s.topic);
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div data-testid={testId} data-immersion={s.id} className="immersion-card press relative overflow-hidden bg-night px-5 py-6 text-ivory md:px-8 md:py-8">
      <span aria-hidden="true" className="immersion-card-motif pointer-events-none absolute -top-10 -right-10 size-48 rounded-full border-[18px] border-ivory/10 md:size-64" />
      <p className="relative text-[0.75rem] font-semibold tracking-[0.12em] text-brick-light uppercase">
        {label}
        {topic && <span className="font-normal tracking-normal text-ivory/70 normal-case"> · {topic.name}</span>}
      </p>
      <H className="relative mt-2 max-w-2xl font-serif text-[1.7rem] leading-[1.08] text-balance md:text-[2.2rem]">
        <Link href={immersionPath(s.id)} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">{frenchSpacing(s.title)}</Link>
      </H>
      <p className="relative mt-3 max-w-2xl text-[0.98rem] leading-relaxed text-ivory/85">{frenchSpacing(s.question)}</p>
      <p className="relative mt-4 text-[0.75rem] text-ivory/70">
        Étude en {s.chapters.length} chapitres · publiée le <time dateTime={s.publishedAt}>{formatDate(s.publishedAt)}</time>
      </p>
      <p className="relative mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold" aria-hidden="true">
        Entrer dans l&apos;étude <Icon name="chevron-right" className="size-4" />
      </p>
    </div>
  );
}
