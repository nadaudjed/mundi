import { readFileSync } from "node:fs";
import { expect, expectResults, inNewsWindow, test } from "./fixtures";

/**
 * Recherche fiable (#146, PR 1) : loupe, Entrée, bouton Rechercher, total filtré, retour navigateur.
 */
type P = { slug: string; title: string; status: string; topic: string; publishedAt: string; kind?: "actualite" | "concept" | "recit" };
const live = (JSON.parse(readFileSync("content/publications.json", "utf8")) as P[]).filter((p) => p.status === "published");
const kindOf = (p: P) => p.kind ?? "actualite";
/** Sans recherche ni période : actualités des 30 derniers jours (#146). */
const byDefault = live.filter(inNewsWindow);

test("la loupe de l'accueil ouvre Explorer avec le champ en évidence et le curseur dedans", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("header-search").click();
  await expect(page).toHaveURL(/\/explorer\/$/);
  await expect(page.getByRole("searchbox")).toBeFocused();
});

test("la loupe donne le curseur au champ même quand Explorer est déjà ouvert", async ({ page }) => {
  await page.goto("/explorer/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.getByRole("searchbox").evaluate((el) => (el as HTMLInputElement).blur());
  await page.getByTestId("header-search").click();
  await expect(page.getByRole("searchbox")).toBeFocused();
  await expect(page.getByRole("searchbox")).toBeInViewport();
  await expect(page).toHaveURL(/\/explorer\/$/);
});

test("Entrée et le bouton Rechercher appliquent la recherche (cobalt, accents), l'effacement remet tout", async ({ page }) => {
  await page.goto("/explorer/");
  const box = page.getByRole("searchbox");
  await box.click();
  await box.pressSequentially("cobalt");
  await box.press("Enter");
  // L'adresse est à jour tout de suite et le clavier est refermé (le champ perd le curseur).
  await expect(page).toHaveURL(/q=cobalt/);
  await expect(box).not.toBeFocused();
  const n = await page.getByTestId("publication-tile").count();
  expect(n).toBeGreaterThan(0);
  await expect(page.getByTestId("explore-announce")).toContainText("cobalt");

  await box.fill("énergie");
  await page.getByTestId("explore-submit").click();
  await expect(page).toHaveURL(/q=%C3%A9nergie|q=énergie/);
  expect(await page.getByTestId("publication-tile").count()).toBeGreaterThan(0);

  await page.getByTestId("explore-clear-query").click();
  await expect(box).toHaveValue("");
  await expect(page).toHaveURL(/\/explorer\/$/);
  await expectResults(page, byDefault.length);
});

test("le total affiché suit tous les filtres, et changer de format garde une rubrique compatible", async ({ page }) => {
  // Une rubrique présente à la fois dans les actualités et dans un autre format.
  const topic = [...new Set(live.map((p) => p.topic))].find((t) =>
    live.some((p) => p.topic === t && kindOf(p) === "actualite") && live.some((p) => p.topic === t && kindOf(p) !== "actualite"));
  test.skip(!topic, "Aucune rubrique commune à deux formats");
  await page.goto("/explorer/?genre=actualites&sujet=" + topic);
  const expected = byDefault.filter((p) => p.topic === topic && kindOf(p) === "actualite").length;
  await expectResults(page, expected);
  await expect(page.getByTestId("explore-results-count")).toHaveText(new RegExp(`^${expected} article`));

  await page.getByTestId("genre-tous").click();
  await expect(page).toHaveURL(new RegExp("sujet=" + topic));
  const all = byDefault.filter((p) => p.topic === topic).length;
  await expectResults(page, all);
});

test("une recherche sans résultat propose d'élargir", async ({ page }) => {
  const topic = live[0]?.topic;
  test.skip(!topic, "Aucune publication");
  await page.goto("/explorer/?sujet=" + topic + "&q=termequinexistepas123");
  await expect(page.getByTestId("explore-empty")).toBeVisible();
  await expect(page.getByTestId("explore-results-count")).toHaveText(/^0 /);
  await page.getByRole("button", { name: "Tout afficher" }).click();
  await expectResults(page, byDefault.length);
});

test("le retour navigateur rétablit la recherche précédente sans être écrasé", async ({ page }) => {
  await page.goto("/explorer/?q=cobalt");
  await expect(page.getByRole("searchbox")).toHaveValue("cobalt");
  const tile = page.getByTestId("publication-tile").first();
  const href = await tile.getByRole("link").first().getAttribute("href");
  test.skip(!href, "Aucun résultat cobalt");
  await tile.getByRole("link").first().click();
  await expect(page).not.toHaveURL(/explorer/);
  await page.goBack();
  await expect(page).toHaveURL(/q=cobalt/);
  await expect(page.getByRole("searchbox")).toHaveValue("cobalt");
  // Et un lien filtré ouvert depuis Explorer remplace bien l'état affiché.
  await page.evaluate(() => history.pushState(null, "", "/explorer/?q=inflation"));
  await page.goBack();
  await expect(page).toHaveURL(/q=cobalt/);
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/q=cobalt/);
  await expect(page.getByRole("searchbox")).toHaveValue("cobalt");
});
