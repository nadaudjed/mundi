/**
 * L'édition servie au moment du build (#146) : la même sélection pour l'accueil, le fil
 * et /edition.json. Le reste du catalogue n'est jamais transmis au fil.
 */
import { editionNow } from "./edition-clock";
import { selectEdition } from "./edition";
import { resolveToday } from "./today";
import { feedPublications, todayConfig } from "./verified";

export function currentEdition(now: Date = editionNow()) {
  const resolved = resolveToday(feedPublications, todayConfig, now);
  return { resolved, selection: selectEdition(feedPublications, resolved) };
}
