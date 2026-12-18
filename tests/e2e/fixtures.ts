import { readFileSync } from "node:fs";
import { resolveToday } from "../../lib/today";
import { selectEdition, trimFeedDataCards } from "../../lib/edition";
import { test as base, expect, type Page } from "@playwright/test";

/**
 * Chaque test échoue si la page produit une erreur JavaScript ou une erreur
 * dans la console. La synthèse vocale est simulée pour rendre l'audio testable.
 */
export const test = base.extend<{ consoleErrors: string[]; allowedErrors: RegExp }>({
  /** Erreurs attendues dans un test donné (ex. : média volontairement bloqué). */
  allowedErrors: [/(?!)/, { option: true }],
  consoleErrors: [
    async ({ page, allowedErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));
      await page.addInitScript(() => {
        const spoken: string[] = [];
        (window as unknown as { __spoken: string[] }).__spoken = spoken;
        class FakeUtterance {
          text: string;
          lang = "";
          rate = 1;
          voice: unknown = null;
          onstart: (() => void) | null = null;
          onend: (() => void) | null = null;
          onerror: (() => void) | null = null;
          constructor(text: string) {
            this.text = text;
          }
        }
        let current: FakeUtterance | null = null;
        Object.defineProperty(window, "SpeechSynthesisUtterance", { value: FakeUtterance, configurable: true });
        Object.defineProperty(window, "speechSynthesis", {
          configurable: true,
          value: {
            speaking: false,
            getVoices: () => [],
            speak(u: FakeUtterance) {
              current = u;
              spoken.push(u.text);
              this.speaking = true;
              queueMicrotask(() => { if (current === u) u.onstart?.(); });
            },
            cancel() {
              this.speaking = false;
              current = null;
            },
            /** Utilisé par les tests pour simuler la fin de la lecture. */
            finish() {
              this.speaking = false;
              current?.onend?.();
            },
          },
        });
      });
      await use(errors);
      const unexpected = errors.filter((e) => !allowedErrors.test(e));
      expect(unexpected, "aucune erreur dans la console").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Édition « Aujourd'hui » du site normal (pilote, ticket 109) : ses sujets sont en tête du Fil
 * et ne réapparaissent pas plus bas (ni leurs cartes de données).
 */
const livePublications = (JSON.parse(readFileSync("content/publications.json", "utf8")) as { slug: string; status: string; publishedAt: string; kind?: string; topic?: string; dataCards?: unknown[]; dataCardsInFeed?: boolean }[]).filter((p) => p.status === "published");
const todayConfig = JSON.parse(readFileSync("content/aujourdhui.json", "utf8"));
/** Le site normal des tests est construit le jour de son édition (scripts/build-e2e-sites.mjs). */
const EDITION_NOW = new Date(process.env.MUNDI_TEST_NOW ?? `${todayConfig.edition}T12:00:00+01:00`);
/** Édition courte (#146) : la une puis la suite, huit publications au plus, la même qu'au build. */
const liveEdition = selectEdition(livePublications, resolveToday(livePublications, todayConfig, EDITION_NOW));
export const TODAY_SLUGS: string[] = liveEdition.une.map((p) => p.publication.slug);
/** Toutes les publications de l'édition, dans l'ordre (une comprise). */
export const EDITION_SLUGS: string[] = liveEdition.all.map((p) => p.slug);
/** Premier écran « ordinaire » du Fil sur le site normal, après l'édition du jour. */
export const FIRST_FEED_INDEX = TODAY_SLUGS.length;
/** Cartes de données visibles dans le Fil du site normal (suite de l'édition, bornées). */
export const LIVE_FEED_DATA_CARDS = trimFeedDataCards(liveEdition.rest)
  .filter((p) => p.dataCardsInFeed !== false)
  .reduce((n, p) => n + (p.dataCards?.length ?? 0), 0);

/** Explorer (#146) : sans période choisie ni recherche, les actualités de plus de 30 jours sont dans l'archive. */
const parisDayAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
export const inNewsWindow = (p: { kind?: string; publishedAt: string }) => (p.kind ?? "actualite") !== "actualite" || p.publishedAt.slice(0, 10) >= parisDayAgo(30);
/** Nombre de publications trouvées par Explorer (les tuiles s'affichent par lots de 24). */
export const expectResults = (page: Page, n: number) => expect(page.locator("section[data-results]")).toHaveAttribute("data-results", String(n));

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1024) < 768;

/** Fait défiler le fil jusqu'à l'écran n (0 = premier). */
export async function scrollFeedTo(page: Page, index: number) {
  await page.locator(`[data-index="${index}"]`).scrollIntoViewIfNeeded();
  await expect(page.locator(`[data-index="${index}"]`)).toBeInViewport({ ratio: 0.9 });
}
