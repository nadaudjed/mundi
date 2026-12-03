/**
 * Immersion (ticket #142) : types et contrôles purs, sans dépendance, partagés par le site,
 * les tests et l'automatisation hebdomadaire (scripts/immersion-weekly.mjs).
 */
type TopicSlug = import("./types").TopicSlug;
export type Source = { label: string; url: string };

export type BlockKind = "fait" | "analyse" | "incertitude" | "scenario";
export type ImmersionBlock =
  | { type: "text"; kind: BlockKind; text: string; sources: string[] }
  | { type: "timeline" }
  | { type: "map" }
  | { type: "figures" }
  | { type: "signals"; items: string[] }
  | { type: "chart"; title: string; unit: string; period: string; source: string; points: { label: string; value: number }[]; note?: string };
export type ChapterKind = "question" | "genese" | "geographie" | "acteurs" | "leviers" | "consequences" | "issue" | "conclusion";
export type ImmersionChapter = { id: string; kind: ChapterKind; title: string; blocks: ImmersionBlock[] };
export type Immersion = {
  id: string;
  status: "publiee" | "retiree";
  /** Semaine ISO (heure de Paris) de la parution : une immersion au plus par semaine. */
  edition: string;
  publishedAt: string;
  updatedAt: string;
  dossier?: string;
  topic: TopicSlug;
  /** « en-cours » : faits, incertitudes et scénarios ; « close » : l'issue et ses conséquences. */
  situation: "en-cours" | "close";
  title: string;
  shortTitle: string;
  question: string;
  summary: string;
  byline: string;
  verification: string;
  publications: string[];
  chapters: ImmersionChapter[];
  sources: Record<string, Source>;
  share?: { image: string; alt: string };
  /** Liens d'une publication vers le chapitre qui l'approfondit. */
  news?: { slug: string; chapter: string }[];
};
export type ImmersionSchedule = { weekday: number; hour: number; timeZone: string };

/**
 * Contrôle de forme d'une étude (build, tests et automatisation hebdomadaire) : renvoie la liste des problèmes.
 * Une étude qui en a un seul n'est jamais publiée.
 */
export function immersionErrors(s: Immersion, known: { publications: Set<string>; dossiers: Set<string> }): string[] {
  const errors: string[] = [];
  if (!/^[a-z0-9-]+$/.test(s.id)) errors.push("identifiant invalide");
  if (!/^\d{4}-W\d{2}$/.test(s.edition)) errors.push("semaine invalide");
  if (s.chapters.length < 6 || s.chapters.length > 8) errors.push(`${s.chapters.length} chapitres (6 à 8 attendus)`);
  const ids = s.chapters.map((c) => c.id);
  if (new Set(ids).size !== ids.length) errors.push("chapitres en double");
  if (s.chapters[0]?.kind !== "question") errors.push("le premier chapitre doit poser la question de départ");
  if (s.chapters.at(-1)?.kind !== "conclusion") errors.push("le dernier chapitre doit conclure");
  if (s.situation === "en-cours" && !s.chapters.some((c) => c.blocks.some((b) => b.type === "signals"))) errors.push("situation en cours sans signaux à suivre");
  if (s.situation === "close" && !s.chapters.some((c) => c.kind === "issue")) errors.push("récit clos sans chapitre sur l'issue");
  const hosts = new Set(Object.values(s.sources).map((x) => { try { return new URL(x.url).hostname.replace(/^www\./, ""); } catch { return ""; } }));
  if (hosts.size < 2) errors.push("moins de deux sources indépendantes");
  for (const [k, src] of Object.entries(s.sources)) if (!/^https:\/\//.test(src.url) || !src.label) errors.push(`source ${k} incomplète`);
  const needsDossier = s.chapters.some((c) => c.blocks.some((b) => b.type === "timeline" || b.type === "map" || b.type === "figures"));
  if (needsDossier && (!s.dossier || !known.dossiers.has(s.dossier))) errors.push("chronologie, carte ou chiffres sans dossier relié");
  for (const c of s.chapters) {
    if (!c.blocks.length) errors.push(`chapitre ${c.id} vide`);
    for (const b of c.blocks) {
      if (b.type === "text") {
        if (!b.text.trim()) errors.push(`texte vide (${c.id})`);
        // Un fait sans source n'est jamais publié ; l'analyse peut s'appuyer sur les faits sourcés du chapitre.
        if ((b.kind === "fait" || b.kind === "incertitude") && !b.sources.length) errors.push(`fait sans source (${c.id})`);
        for (const k of b.sources) if (!s.sources[k]) errors.push(`source inconnue « ${k} » (${c.id})`);
      }
      if (b.type === "chart") {
        if (!s.sources[b.source]) errors.push(`graphique sans source (${c.id})`);
        if (b.points.length < 2 || b.points.some((p) => !Number.isFinite(p.value))) errors.push(`graphique incomplet (${c.id})`);
      }
    }
  }
  for (const slug of s.publications) if (!known.publications.has(slug)) errors.push(`publication inconnue ${slug}`);
  for (const n of s.news ?? []) if (!ids.includes(n.chapter)) errors.push(`lien vers un chapitre absent (${n.chapter})`);
  return errors;
}
