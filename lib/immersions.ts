/**
 * Immersion (ticket #142) : une étude géopolitique au plus par semaine, à adresse stable,
 * découpée en 6 à 8 chapitres. Une étude s'appuie sur un dossier (suivi, mises à jour, Bibliothèque)
 * quand il existe. Fonctions pures, utilisées au build, dans les tests et par l'automatisation.
 */
import data from "@/content/immersions.json";
import { dossiers, getDossier, sortedUpdates, type Source } from "./dossiers";
import type { Immersion, ImmersionChapter } from "./immersion-core";
export * from "./immersion-core";


const file = data as { schedule: import("./immersion-core").ImmersionSchedule; studies: Immersion[] };
export const immersionSchedule = file.schedule;

/** Études publiées, la plus récente d'abord. */
export const immersions = file.studies
  .filter((s) => s.status === "publiee")
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.edition.localeCompare(a.edition));
export const getImmersion = (id: string) => immersions.find((s) => s.id === id);
export const immersionPath = (id: string, chapter?: string) => `/immersion/${id}/${chapter ? `#${chapterAnchor(chapter)}` : ""}`;
export const chapterAnchor = (chapter: string) => `chapitre-${chapter}`;
/** L'immersion de la semaine : la dernière parue, avec sa vraie date (jamais rajeunie). */
export const currentImmersion = (): Immersion | undefined => immersions[0];
/** L'étude reliée à un dossier, pour le lien depuis la page du dossier et Bibliothèque. */
export const immersionOfDossier = (dossierId: string) => immersions.find((s) => s.dossier === dossierId);
/** Le chapitre d'une immersion qui approfondit une publication, pour le lien depuis l'article. */
export function immersionLinkOf(slug: string): { study: Immersion; chapter: ImmersionChapter } | undefined {
  for (const study of immersions) {
    const link = study.news?.find((n) => n.slug === slug);
    const chapter = link && study.chapters.find((c) => c.id === link.chapter);
    if (chapter) return { study, chapter };
  }
  return undefined;
}

/** Les mises à jour d'une étude : celles de son dossier, à la même adresse. */
export function immersionUpdates(s: Immersion) {
  const d = s.dossier ? getDossier(s.dossier) : undefined;
  return d ? sortedUpdates(d.updates) : [];
}

/** Sources de l'étude dans l'ordre de leur première citation, puis celles du dossier relié. */
export function immersionSources(s: Immersion): Source[] {
  const cited = s.chapters.flatMap((c) => c.blocks.flatMap((b) => (b.type === "text" ? b.sources : b.type === "chart" ? [b.source] : [])));
  const own = [...new Set([...cited, ...Object.keys(s.sources)])].map((k) => s.sources[k]).filter(Boolean);
  const d = s.dossier ? dossiers.find((x) => x.id === s.dossier) : undefined;
  const fromDossier = d ? [...d.figures.map((f) => f.source), ...d.timeline.map((t) => t.source)] : [];
  return [...own, ...fromDossier].filter((x, i, all) => all.findIndex((y) => y.url === x.url) === i);
}

