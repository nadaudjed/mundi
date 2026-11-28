import type { DataCard, Measure } from "./data-cards";

/**
 * Chiffre clé d'une publication : uniquement une donnée déjà structurée et
 * approuvée dans son contenu (première carte « stat »). Rien n'est extrait
 * du texte ni calculé : sans carte de données, pas de chiffre clé.
 */
export type KeyFigure = { measure: Measure; source: { label: string; url: string }; asOf: string };

export function keyFigureOf(p: { dataCards?: DataCard[] }): KeyFigure | undefined {
  const card = p.dataCards?.find((c) => c.kind === "stat");
  if (!card || card.kind !== "stat") return undefined;
  return { measure: card.measure, source: card.source, asOf: card.asOf };
}

/**
 * Couverture MUNDI pour une publication sans photo pertinente (ticket 136).
 * Quatre traitements, par ordre de pertinence :
 * - « chiffre » : la valeur structurée et sourcée de keyFigureOf (jamais extraite du texte) ;
 * - « date » : récit dont l'année est fournie (cover.date) ou inscrite dans le titre approuvé ;
 * - « concept » : notion durable, motif abstrait de la rubrique ;
 * - « actualite » : composition typographique avec le motif et la couleur de la rubrique.
 * Les motifs sont décoratifs : aucune information factuelle n'y est portée.
 */
export type CoverTreatment = "chiffre" | "date" | "concept" | "actualite" | "repere" | "comparaison";

/**
 * Repère éditorial (#139) : une valeur courte (ex. une note « A+ ») écrite telle quelle dans le titre,
 * le résumé ou les points clés approuvés, avec une légende et l'attribution (`source` : rang dans les sources).
 */
export type CoverMark = { value: string; caption: string; note?: string; source: number };
/**
 * Comparaison datée (#139) : deux valeurs et leurs années, écrites telles quelles dans le texte approuvé,
 * avec l'unité, le périmètre et la source (rang dans les sources). Sans tout cela, pas de comparaison.
 */
export type CoverCompare = { items: { value: string; year: string }[]; unit: string; scope: string; source: number };

/** Choix explicite facultatif dans les données (ex. un titre à la une). */
export type CoverHint = { treatment?: CoverTreatment; date?: string; word?: string; mark?: CoverMark; compare?: CoverCompare };
export type Cover = {
  treatment: CoverTreatment;
  figure?: KeyFigure;
  mark?: CoverMark;
  compare?: CoverCompare;
  /** Source de la valeur d'un repère ou d'une comparaison. */
  source?: { label: string; url: string };
  /** Année ou période du fait (récit daté). */
  date?: string;
  /** Mot-clé éditorial court fourni dans les données (jamais deviné). */
  word?: string;
  /** Variation stable de composition (0, 1 ou 2), tirée de l'identifiant. */
  variant: 0 | 1 | 2;
};

type Coverable = {
  slug: string; title: string; kind?: "actualite" | "concept" | "recit"; dataCards?: DataCard[]; cover?: CoverHint;
  sources?: { label: string; url: string }[];
};

/** Texte approuvé d'une publication, où une valeur de couverture doit figurer telle quelle. */
function approvedText(p: { title: string; summary?: string; keyPoints?: string[] }): string {
  return [p.title, p.summary ?? "", ...(p.keyPoints ?? [])].join(" \n ").replace(/\u00a0|\u202f/g, " ");
}

/** La valeur figure telle quelle, sans être collée à d'autres chiffres (« 8,8 » ne valide pas « 18,8 »). */
function cited(text: string, value: string): boolean {
  const v = value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return v.length > 0 && new RegExp(`(?<![\\d,.])${v}(?![\\d]|[,.]\\d)`).test(text);
}

/**
 * Contrôle d'un repère ou d'une comparaison (#139) : chaque valeur et chaque année doivent être écrites
 * dans le titre, le résumé ou les points clés approuvés, et la source doit exister. Rien n'est extrait
 * ni calculé : la valeur est fournie par la rédaction et seulement vérifiée ici.
 */
export function validateCoverHint(p: { slug: string; title: string; summary?: string; keyPoints?: string[]; sources: unknown[] }, hint: CoverHint): string[] {
  const errors: string[] = [];
  const text = approvedText(p);
  const okSource = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < p.sources.length;
  const short = (v: unknown, max: number) => typeof v === "string" && v.trim().length >= 1 && v.trim().length <= max;
  if (hint.mark) {
    const m = hint.mark;
    if (!short(m.value, 8)) errors.push(`${p.slug} : repère de 1 à 8 caractères`);
    else if (!cited(text, m.value)) errors.push(`${p.slug} : la valeur « ${m.value} » n'est pas écrite dans le texte approuvé`);
    if (!short(m.caption, 32)) errors.push(`${p.slug} : légende du repère de 1 à 32 caractères`);
    if (m.note !== undefined && !short(m.note, 64)) errors.push(`${p.slug} : note du repère de 64 caractères au plus`);
    if (!okSource(m.source)) errors.push(`${p.slug} : source du repère introuvable`);
  }
  if (hint.compare) {
    const c = hint.compare;
    if (!Array.isArray(c.items) || c.items.length !== 2) errors.push(`${p.slug} : une comparaison porte sur deux valeurs`);
    else
      for (const it of c.items) {
        if (!short(it.value, 8) || !cited(text, it.value)) errors.push(`${p.slug} : la valeur « ${it.value} » n'est pas écrite dans le texte approuvé`);
        if (!/^\d{4}$/.test(it.year ?? "") || !cited(text, it.year)) errors.push(`${p.slug} : l'année « ${it.year} » n'est pas écrite dans le texte approuvé`);
      }
    if (!short(c.unit, 40)) errors.push(`${p.slug} : unité de la comparaison de 1 à 40 caractères`);
    if (!short(c.scope, 40)) errors.push(`${p.slug} : périmètre de la comparaison de 1 à 40 caractères`);
    if (!okSource(c.source)) errors.push(`${p.slug} : source de la comparaison introuvable`);
  }
  return errors;
}

/** Nom court d'une source (avant le tiret) : « Eurostat — EU bicycle… » devient « Eurostat ». */
export function shortSource(label: string): string {
  return label.split(/\s[—–-]\s/)[0].trim();
}

/**
 * Année (1000–2099) ou période « 1977-1978 » écrite dans le titre approuvé : une seule,
 * sinon rien. Les nombres à virgule (« 13,3 ») et les montants ne sont pas pris.
 */
export function yearInTitle(title: string): string | undefined {
  const found = new Set<string>();
  const re = /(?<!\d|\d[,.])(1\d{3}|20\d{2})(?:\s?[-–]\s?(1\d{3}|20\d{2}))?(?!\d|[,.]\d)/g;
  for (const m of title.matchAll(re)) found.add(m[2] ? `${m[1]}–${m[2]}` : m[1]);
  return found.size === 1 ? [...found][0] : undefined;
}

/** Petite empreinte stable d'un identifiant, pour varier les compositions sans hasard. */
export function stableVariant(id: string): 0 | 1 | 2 {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 3) as 0 | 1 | 2;
}

export function coverOf(p: Coverable): Cover {
  const variant = stableVariant(p.slug);
  const hint = p.cover ?? {};
  // Repère ou comparaison de la rédaction (#139), seulement avec leur source.
  const sourceAt = (i: number) => p.sources?.[i];
  if (hint.compare && hint.compare.items?.length === 2 && sourceAt(hint.compare.source))
    return { treatment: "comparaison", compare: hint.compare, source: sourceAt(hint.compare.source), variant };
  if (hint.mark && sourceAt(hint.mark.source)) return { treatment: "repere", mark: hint.mark, source: sourceAt(hint.mark.source), variant };
  const word = hint.word?.trim() || undefined;
  const figure = keyFigureOf(p);
  const date = hint.date?.trim() || (p.kind === "recit" ? yearInTitle(p.title) : undefined);
  const explicit = hint.treatment;
  if (explicit === "chiffre" && figure) return { treatment: "chiffre", figure, variant };
  if (explicit === "date" && date) return { treatment: "date", date, variant };
  if (explicit === "concept" || explicit === "actualite") return { treatment: explicit, word, variant };
  if (figure) return { treatment: "chiffre", figure, variant };
  if (p.kind === "recit" && date) return { treatment: "date", date, variant };
  if (p.kind === "concept" || p.kind === "recit") return { treatment: "concept", word, variant };
  return { treatment: "actualite", word, variant };
}

/**
 * Rythme de l'édition (#139) : trois couvertures voisines ne doivent pas se ressembler.
 * Chaque emplacement reçoit un fond différent (papier, nuit, page) et un cadrage du motif
 * différent du précédent. Stable : le même résultat pour la même édition.
 */
export const EDITION_TONES = ["paper", "night", "page"] as const;
export function editionLooks(slugs: readonly string[]): { tone: (typeof EDITION_TONES)[number]; variant: 0 | 1 | 2 }[] {
  const looks: { tone: (typeof EDITION_TONES)[number]; variant: 0 | 1 | 2 }[] = [];
  slugs.forEach((slug, i) => {
    let v = stableVariant(slug);
    while (looks.some((l) => l.variant === v) && looks.length < 3) v = ((v + 1) % 3) as 0 | 1 | 2;
    looks.push({ tone: EDITION_TONES[i % EDITION_TONES.length], variant: v });
  });
  return looks;
}
