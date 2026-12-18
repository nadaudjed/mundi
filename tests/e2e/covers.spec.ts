import { readFileSync } from "node:fs";
import { EDITION_SLUGS, expect, test } from "./fixtures";

/** Couvertures MUNDI pour les contenus sans photo (ticket 136), sur le site normal. */
const HERSTATT = "herstatt-26-juin-1974-la-faillite-qui-a-fait-naitre-le-comite-de-bale";
const FRANCHISE = "comment-fonctionne-une-franchise-marque-savoir-faire-et-redevances";
const GAZ = "sortie-du-gaz-l-etat-publie-son-guide-pour-fermer-des-reseaux-rue-par-rue";
const EURO = "zone-euro-la-carte-depasse-pour-la-premiere-fois-les-especes-dans-les-magasins";
const AMOCO = "amoco-cadiz-1978-la-maree-noire-qui-a-souille-360-km-de-cotes-bretonnes";

const feedCard = (page: import("@playwright/test").Page, slug: string) =>
  page.locator(`[data-publication="${slug}"]:is([data-testid="verified-card"], [data-testid="today-card"])`).getByTestId("card-visual");

test("fil : chaque contenu sans photo reçoit sa couverture, une photo approuvée reste en place", async ({ page }) => {
  await page.goto("/fil/");
  // Édition courte (#146) : le fil ne montre que l'édition. Chaque carte a soit une photo, soit une couverture.
  for (const slug of EDITION_SLUGS) {
    const visual = feedCard(page, slug);
    await expect(visual).toHaveCount(1);
    const photos = await visual.getByTestId("editorial-photo").count() + await visual.locator("img").count();
    const covers = await visual.locator('[data-visual="couverture"]').count();
    const other = ["graphique", "illustration"].includes((await visual.getAttribute("data-visual-kind")) ?? "");
    expect(photos > 0 || covers > 0 || other, `visuel manquant : ${slug}`).toBe(true);
  }
  // Les traitements précis (date, concept, chiffre) sont vérifiés sur l'article et dans tests/covers.test.mjs.
  if (EDITION_SLUGS.includes(HERSTATT)) await expect(feedCard(page, HERSTATT).locator('[data-visual="couverture"]')).toHaveAttribute("data-cover", "date");
  if (EDITION_SLUGS.includes(AMOCO)) await expect(feedCard(page, AMOCO).getByTestId("editorial-photo")).toHaveCount(1);
  // Décor dessiné en ligne : aucune image téléchargée pour les couvertures.
  await expect(page.locator('[data-visual="couverture"] img')).toHaveCount(0);
});

test("article sans photo : couverture en tête ; article avec photo : la photo et son crédit", async ({ page }) => {
  await page.goto(`/actualites/${HERSTATT}/`);
  await expect(page.getByTestId("publication-cover").locator('[data-cover="date"]')).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.goto(`/actualites/${AMOCO}/`);
  await expect(page.getByTestId("publication-cover")).toHaveCount(0);
  await expect(page.getByTestId("publication-photo").getByTestId("editorial-photo-credit")).toBeVisible();
});

test.describe("repli", () => {
  test.use({ allowedErrors: /404|Failed to load resource/ });
  test("photo introuvable : la couverture MUNDI prend sa place, jamais une image cassée", async ({ page }) => {
    await page.route("**/media/editorial/**", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto("/fil/");
    // Le fil ne montre que l'édition (#146) : une de ses cartes dont la photo est approuvée.
    const slugs = await page.getByTestId("verified-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-publication")!));
    const photos = new Set((JSON.parse(readFileSync("content/editorial-images.json", "utf8")) as { slug: string }[]).map((p) => p.slug));
    const withPhoto = slugs.find((s) => photos.has(s));
    test.skip(!withPhoto, "Aucune publication avec photo dans la suite de l'édition du jour");
    const card = page.locator(`[data-testid="verified-card"][data-publication="${withPhoto}"]`);
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByTestId("card-visual").locator('[data-visual="couverture"]')).toBeVisible();
    await expect(card.getByTestId("card-visual").locator("img")).toHaveCount(0);
  });
});
