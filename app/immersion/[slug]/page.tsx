import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chart } from "@/components/Chart";
import { ShareButton } from "@/components/StoryActions";
import { FollowButton } from "@/components/dossier/FollowButton";
import { ChapterProgress } from "@/components/immersion/ChapterProgress";
import { dossierPath, getDossier } from "@/lib/dossiers";
import { formatDate } from "@/lib/format";
import { chapterAnchor, getImmersion, immersionPath, immersionSources, immersionUpdates, immersions, type BlockKind, type Immersion, type ImmersionBlock } from "@/lib/immersions";
import { publicationPath } from "@/lib/publication-links";
import { shareDefaults } from "@/lib/site";
import { getTopic } from "@/lib/topics";
import { frenchSpacing } from "@/lib/typo";
import { verifiedPublications } from "@/lib/verified";

type Params = { slug: string };
export const dynamicParams = false;
export function generateStaticParams(): Params[] {
  return immersions.map((s) => ({ slug: s.id }));
}
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const s = getImmersion((await params).slug);
  if (!s) return {};
  const images = s.share ? [{ url: s.share.image, width: 1200, height: 630, alt: s.share.alt }] : shareDefaults.images;
  return {
    title: `${s.shortTitle} · Immersion`,
    description: s.question,
    alternates: { canonical: immersionPath(s.id) },
    openGraph: { ...shareDefaults, images, type: "article", title: `Immersion · ${s.title}`, description: s.question, url: immersionPath(s.id), publishedTime: s.publishedAt, modifiedTime: s.updatedAt },
    twitter: { card: "summary_large_image", images: images.map((i) => i.url) },
  };
}

const KIND_LABEL: Record<BlockKind, string> = { fait: "Fait", analyse: "Analyse", incertitude: "Incertitude", scenario: "Scénario conditionnel" };

export default async function ImmersionPage({ params }: { params: Promise<Params> }) {
  const s = getImmersion((await params).slug);
  if (!s) notFound();
  const topic = getTopic(s.topic);
  const dossier = s.dossier ? getDossier(s.dossier) : undefined;
  const updates = immersionUpdates(s);
  const sources = immersionSources(s);
  const linked = s.publications.flatMap((slug) => verifiedPublications.filter((p) => p.slug === slug));
  const chapters = s.chapters.map((c) => ({ anchor: chapterAnchor(c.id), title: c.title }));

  return (
    <article className="immersion mx-auto max-w-3xl px-5 pt-8 pb-[calc(var(--nav-h)+3rem)] md:px-8 md:pt-12 md:pb-20" data-testid="immersion" data-immersion={s.id}>
      <p className="text-meta font-semibold tracking-[0.12em] text-accent uppercase">
        Immersion{topic && <span className="font-normal tracking-normal text-muted normal-case"> · {topic.name}</span>}
      </p>
      <h1 className="mt-2 font-serif text-[2.1rem] leading-[1.05] text-ink text-balance min-[390px]:text-[2.35rem] md:text-[3.1rem]">{frenchSpacing(s.title)}</h1>
      <p className="mt-5 border-l-[3px] border-accent pl-4 font-serif text-[1.3rem] leading-snug text-ink md:text-[1.5rem]" data-testid="immersion-question">
        {frenchSpacing(s.question)}
      </p>
      <p className="mt-5 text-lg leading-relaxed text-muted">{frenchSpacing(s.summary)}</p>
      <p className="mt-6 border-y border-rule py-3 text-meta text-muted" data-testid="immersion-meta">
        <span className="font-semibold text-ink">{s.byline}</span> · publiée le <time dateTime={s.publishedAt}>{formatDate(s.publishedAt)}</time>
        {s.updatedAt !== s.publishedAt && <> · mise à jour le <time dateTime={s.updatedAt}>{formatDate(s.updatedAt)}</time></>}
        {" "}· {s.chapters.length} chapitres
        <br />
        <span data-testid="immersion-verification">{s.verification}</span>
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ShareButton slug={s.id} title={s.title} path={immersionPath(s.id)} />
      </div>
      {dossier && <FollowButton id={dossier.id} title={dossier.shortTitle} updateIds={updates.map((u) => u.id)} />}

      <nav aria-label="Sommaire de l'étude" className="mt-8 border-l-2 border-rule pl-4" data-testid="immersion-toc">
        <p className="text-meta font-semibold text-muted">Sommaire</p>
        <ol className="mt-2 space-y-1.5 text-sm">
          {s.chapters.map((c, i) => (
            <li key={c.id} className="flex gap-3">
              <span className="font-mono text-accent">{String(i + 1).padStart(2, "0")}</span>
              <a href={`#${chapterAnchor(c.id)}`} className="text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-accent">{c.title}</a>
            </li>
          ))}
          <li className="flex gap-3">
            <span className="font-mono text-muted">··</span>
            <a href="#sources" className="text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-accent">Sources et mises à jour</a>
          </li>
        </ol>
      </nav>

      <div className="mt-10">
        <ChapterProgress chapters={chapters} />
        {s.chapters.map((c, i) => (
          <section key={c.id} id={chapterAnchor(c.id)} aria-labelledby={`${chapterAnchor(c.id)}-titre`} className="immersion-chapter mt-12 scroll-mt-28 first:mt-8" data-testid="immersion-chapter" data-chapter={c.id}>
            <p className="font-mono text-sm text-accent">Chapitre {i + 1}</p>
            <div className="flex items-start justify-between gap-3 border-b border-ink pb-2">
              <h2 id={`${chapterAnchor(c.id)}-titre`} tabIndex={-1} className="font-serif text-[1.75rem] leading-tight text-ink text-balance md:text-[2.1rem]">{c.title}</h2>
              <ShareButton slug={s.id} title={`${s.shortTitle}, chapitre ${i + 1} : ${c.title}`} path={immersionPath(s.id, c.id)} variant="icon" />
            </div>
            <div className="mt-4 space-y-5">
              {c.blocks.map((b, j) => <Block key={j} block={b} study={s} />)}
            </div>
          </section>
        ))}
      </div>

      {linked.length > 0 && (
        <section aria-labelledby="pour-aller-plus-loin" className="mt-14">
          <h2 id="pour-aller-plus-loin" className="border-b border-ink pb-2 font-display text-intertitre font-semibold text-ink">Les publications reprises</h2>
          <ul>
            {linked.map((p) => (
              <li key={p.slug} className="border-b border-rule py-4" data-testid="immersion-publication">
                <h3 className="text-lg leading-snug font-semibold text-ink text-balance"><Link href={publicationPath(p.slug)} className="title-link">{frenchSpacing(p.title)}</Link></h3>
                <p className="mt-1 text-meta text-muted">Publié le {formatDate(p.publishedAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="sources" aria-labelledby="sources-titre" className="mt-14 scroll-mt-28">
        <h2 id="sources-titre" className="border-b border-ink pb-2 font-display text-intertitre font-semibold text-ink">Sources et mises à jour</h2>
        {updates.length > 0 && (
          <ul className="mt-3" data-testid="immersion-updates">
            {updates.map((u) => (
              <li key={u.id} className="border-b border-rule py-3 text-sm text-ink">
                <span className={`mr-2 text-[0.7rem] font-semibold uppercase ${u.kind === "correction" ? "text-brick" : "text-accent"}`}>{u.kind === "correction" ? "Correction" : "Mise à jour"}</span>
                <time dateTime={u.date} className="font-semibold">{formatDate(u.date)}</time> : {u.text}
              </li>
            ))}
          </ul>
        )}
        {dossier && (
          <p className="mt-3 text-sm text-muted">
            Les mises à jour de cette étude sont celles du dossier{" "}
            <Link href={dossierPath(dossier.id)} className="font-semibold text-accent underline underline-offset-4">« {dossier.shortTitle} »</Link>
            . Suivez-le pour les retrouver dans <Link href="/enregistres/" className="font-semibold text-ink underline underline-offset-4">Bibliothèque</Link>.
          </p>
        )}
        <ol className="mt-4" data-testid="immersion-sources">
          {sources.map((src, i) => (
            <li key={src.url} className="flex gap-4 border-b border-rule py-3 text-sm" data-testid="source-item">
              <span className="font-mono text-accent">{String(i + 1).padStart(2, "0")}</span>
              <a href={src.url} target="_blank" rel="noopener noreferrer" className="min-w-0 font-medium break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-accent">
                {src.label}<span className="sr-only"> (nouvel onglet)</span>
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm">
          <Link href="/immersion/" className="font-semibold text-ink underline underline-offset-4 hover:text-accent">Toutes les immersions</Link>
        </p>
      </section>
    </article>
  );
}

function SourceLinks({ keys, study }: { keys: string[]; study: Immersion }) {
  const list = keys.map((k) => study.sources[k]).filter(Boolean);
  if (!list.length) return null;
  return (
    <span className="mt-1 block text-meta text-muted">
      Source{list.length > 1 ? "s" : ""} :{" "}
      {list.map((src, i) => (
        <span key={src.url}>
          {i > 0 && " · "}
          <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">{src.label.split(/\s[—–-]\s/)[0]}<span className="sr-only"> (nouvel onglet)</span></a>
        </span>
      ))}
    </span>
  );
}

function Block({ block: b, study }: { block: ImmersionBlock; study: Immersion }) {
  const dossier = study.dossier ? getDossier(study.dossier) : undefined;
  if (b.type === "text") {
    const marked = b.kind !== "fait";
    return (
      <div className={marked ? `border-l-2 pl-4 ${b.kind === "scenario" ? "border-brick" : b.kind === "incertitude" ? "border-rule-strong" : "border-accent"}` : ""} data-testid="immersion-text" data-kind={b.kind}>
        {marked && <p className="text-[0.72rem] font-semibold tracking-[0.08em] text-muted uppercase">{KIND_LABEL[b.kind]}</p>}
        <p className="text-[1.06rem] leading-relaxed text-ink">{frenchSpacing(b.text)}</p>
        <SourceLinks keys={b.sources} study={study} />
      </div>
    );
  }
  if (b.type === "signals") {
    return (
      <div className="bg-surface px-4 py-4" data-testid="immersion-signals">
        <p className="text-[0.72rem] font-semibold tracking-[0.08em] text-accent uppercase">Les signaux à suivre</p>
        <ul className="mt-2 space-y-2">
          {b.items.map((item) => (
            <li key={item} className="flex gap-3 text-base leading-relaxed text-ink">
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
              <span>{frenchSpacing(item)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (b.type === "chart") {
    const src = study.sources[b.source];
    return (
      <div data-testid="immersion-chart">
        <Chart title={b.title} unit={b.unit} period={b.period} source={src} points={b.points} type="barres" note={b.note} />
      </div>
    );
  }
  if (!dossier) return null;
  if (b.type === "timeline") {
    return (
      <ol className="border-l-2 border-rule" data-testid="immersion-timeline">
        {dossier.timeline.map((t) => (
          <li key={t.date} className="relative py-3 pl-5">
            <span aria-hidden="true" className="absolute top-[1.15rem] -left-[0.35rem] size-2.5 rounded-full bg-accent" />
            <p className="text-meta font-semibold text-ink"><time dateTime={t.date}>{t.label}</time></p>
            <p className="mt-0.5 text-base leading-relaxed text-ink">{t.text}</p>
            <p className="mt-0.5 text-meta text-muted">
              <a href={t.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">Source : {t.source.label}<span className="sr-only"> (nouvel onglet)</span></a>
            </p>
          </li>
        ))}
      </ol>
    );
  }
  if (b.type === "map" && dossier.map) {
    const m = dossier.map;
    return (
      <figure data-testid="immersion-map">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.src} alt={m.alt} width={580} height={560} className="h-auto w-full rounded-sm border border-rule bg-surface" loading="lazy" />
        <figcaption className="mt-2 text-meta leading-relaxed text-muted">{m.caption} {m.credit}</figcaption>
      </figure>
    );
  }
  if (b.type === "figures") {
    return (
      <ul className="grid gap-4 sm:grid-cols-3" data-testid="immersion-figures">
        {dossier.figures.map((f) => (
          <li key={f.value} className="border-t-2 border-accent pt-3">
            <p className="font-display text-3xl font-semibold text-ink">{f.value}</p>
            <p className="mt-1 text-sm leading-snug text-ink">{f.label}</p>
            <p className="mt-2 text-meta text-muted">
              {f.scope} · année : {f.year} ·{" "}
              <a href={f.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">Source : {f.source.label}<span className="sr-only"> (nouvel onglet)</span></a>
            </p>
          </li>
        ))}
      </ul>
    );
  }
  return null;
}
