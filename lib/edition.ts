/**
 * Édition courte (#146, décision du 3 décembre) : une seule sélection par édition, partagée par
 * l'accueil et le fil. Trois sujets à la une, puis de quoi atteindre six à huit publications au
 * total, jamais plus de huit, même en repli. Les sujets de la une comptent dans ce total.
 * Le reste du catalogue n'est pas supprimé : il reste dans Explorer, l'Atlas et les archives.
 * Fonction pure : le même résultat au build, dans le navigateur et dans les tests.
 */
import type { ResolvedToday, TodayPick } from "./today";
// Sans import à l'exécution : le module reste testable directement par node (même tri que lib/latest.ts).
const latestAfter = <T extends { slug: string; publishedAt: string }>(list: readonly T[], exclude: Iterable<string>): T[] => {
  const skip = new Set(exclude);
  const seen = new Set<string>();
  return [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).filter((p) => !skip.has(p.slug) && !seen.has(p.slug) && seen.add(p.slug));
};

/** Nombre de publications d'une édition, une comprise. */
export const EDITION_MIN = 6;
export const EDITION_MAX = 8;

type Item = { slug: string; publishedAt: string; topic?: string; kind?: string };

export type Edition<T> = {
  /** Les sujets de la une (trois au plus), dans l'ordre de l'édition. */
  une: TodayPick<T>[];
  /** La suite de l'édition, sans doublon avec la une. */
  rest: T[];
  /** Une puis suite : l'ordre de lecture de l'édition, au plus EDITION_MAX publications. */
  all: T[];
  /** Publications de la suite qui datent d'avant l'édition (jour trop calme). */
  earlier: number;
};

/**
 * La suite de l'édition : les publications du jour de l'édition, les plus récentes d'abord, en
 * préférant à chaque place une rubrique pas encore présente dans l'édition. Si le jour en compte
 * moins de EDITION_MIN au total, l'édition est complétée par les publications précédentes les plus
 * récentes. L'ordre ne dépend que du catalogue : stable d'un build et d'un navigateur à l'autre.
 */
export function selectEdition<T extends Item>(publications: readonly T[], resolved: Pick<ResolvedToday<T>, "edition" | "picks">, max = EDITION_MAX, min = EDITION_MIN): Edition<T> {
  const une = resolved.picks.slice(0, max);
  const used = new Set(une.map((p) => p.publication.slug));
  const topics = new Map<string, number>();
  for (const p of une) topics.set(p.publication.topic ?? "", (topics.get(p.publication.topic ?? "") ?? 0) + 1);
  const ordered = latestAfter(publications, used);
  const sameDay = ordered.filter((p) => p.publishedAt.slice(0, 10) === resolved.edition.slice(0, 10));
  const rest: T[] = [];
  const room = () => max - une.length - rest.length;
  // À chaque place, la publication la plus récente de la rubrique la moins représentée.
  const pool = [...sameDay];
  while (room() > 0 && pool.length) {
    const fewest = Math.min(...pool.map((p) => topics.get(p.topic ?? "") ?? 0));
    const i = pool.findIndex((p) => (topics.get(p.topic ?? "") ?? 0) === fewest);
    const [p] = pool.splice(i, 1);
    rest.push(p);
    topics.set(p.topic ?? "", fewest + 1);
  }
  // Jour calme : compléter jusqu'au minimum avec les publications précédentes.
  let earlier = 0;
  const taken = new Set([...used, ...rest.map((p) => p.slug)]);
  for (const p of ordered) {
    if (une.length + rest.length >= Math.min(min, max)) break;
    if (taken.has(p.slug)) continue;
    taken.add(p.slug);
    rest.push(p);
    earlier++;
  }
  return { une, rest, all: [...une.map((p) => p.publication), ...rest], earlier };
}

/** Cartes de données dans le fil de l'édition : deux au plus par publication, six en tout. */
export const FEED_DATA_CARDS_PER_ITEM = 2;
export const FEED_DATA_CARDS_TOTAL = 6;

/**
 * Le fil de l'édition suit chaque publication de ses cartes de données : on les borne pour que
 * huit publications ne deviennent pas une longue suite d'écrans. L'article garde toutes ses cartes.
 */
export function trimFeedDataCards<T extends { dataCards?: readonly unknown[]; dataCardsInFeed?: boolean }>(
  list: readonly T[],
  perItem = FEED_DATA_CARDS_PER_ITEM,
  total = FEED_DATA_CARDS_TOTAL,
): T[] {
  let left = total;
  return list.map((p) => {
    if (!p.dataCards?.length || p.dataCardsInFeed === false) return p;
    const keep = Math.max(0, Math.min(perItem, left, p.dataCards.length));
    left -= keep;
    return keep === p.dataCards.length ? p : { ...p, dataCards: p.dataCards.slice(0, keep) };
  });
}
