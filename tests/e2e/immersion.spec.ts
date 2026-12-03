import { expect, test } from "./fixtures";

/** Immersion (ticket #142) : une étude par semaine, pilote sur le cobalt. */
const STUDY = "/immersion/cobalt-congolais/";
const NEWS = "/actualites/cobalt-la-rdc-suspend-de-nouveau-toutes-ses-exportations-a-partir-du-30-novembre/";
const KEY = "mundi:follows:v1";

test.describe("Immersion", () => {
  test("index : l'étude de la semaine, avec sa vraie date, et la liste des précédentes", async ({ page }) => {
    await page.goto("/immersion/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Immersion");
    const card = page.getByTestId("immersion-card");
    await expect(card).toContainText("L'immersion de la semaine");
    await expect(card).toContainText("publiée le 28 novembre 2026");
    await expect(card.getByRole("link")).toHaveAttribute("href", STUDY);
    await expect(page.getByTestId("immersion-previous-empty")).toBeVisible();
  });

  test("étude : titre, question, 6 à 8 chapitres, sources et distinction fait / analyse / scénario", async ({ page }) => {
    await page.goto(STUDY);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Cobalt congolais");
    await expect(page.getByTestId("immersion-question")).toContainText("?");
    await expect(page.getByTestId("immersion-verification")).toContainText("Contrôle IA");
    const chapters = page.getByTestId("immersion-chapter");
    const n = await chapters.count();
    expect(n).toBeGreaterThanOrEqual(6);
    expect(n).toBeLessThanOrEqual(8);
    await expect(chapters.first()).toHaveAttribute("data-chapter", "question");
    await expect(chapters.last()).toHaveAttribute("data-chapter", "conclusion");
    // Chaque fait cite au moins une source cliquable.
    for (const fact of await page.locator('[data-testid=immersion-text][data-kind=fait]').all()) {
      await expect(fact.getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
    }
    await expect(page.locator('[data-kind=scenario]')).toContainText("Scénario conditionnel");
    await expect(page.locator('[data-kind=incertitude]')).toContainText("Incertitude");
    await expect(page.getByTestId("immersion-signals").locator("li")).not.toHaveCount(0);
    // Visuels issus des données validées : carte créditée, chronologie, chiffres, graphique sourcé.
    await expect(page.getByTestId("immersion-map")).toContainText("Natural Earth");
    expect(await page.getByTestId("immersion-timeline").locator("li").count()).toBeGreaterThanOrEqual(5);
    await expect(page.getByTestId("immersion-chart")).toContainText("Ecofin");
    expect(await page.getByTestId("immersion-sources").locator("li").count()).toBeGreaterThanOrEqual(5);
    // Aucun élément manquant du dossier n'apparaît.
    await expect(page.getByText("à fournir")).toHaveCount(0);
    await expect(page.getByText("Entretien")).toHaveCount(0);
  });

  test("sommaire au clavier et progression par chapitre", async ({ page }) => {
    await page.goto(STUDY);
    const link = page.getByRole("navigation", { name: "Sommaire de l'étude" }).getByRole("link", { name: "Les leviers" });
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#chapitre-leviers$/);
    await expect(page.getByRole("heading", { name: "Les leviers" })).toBeInViewport();
    await expect(page.getByTestId("immersion-progress")).toHaveAttribute("data-current", "5");
    await expect(page.getByTestId("immersion-progress-count")).toHaveText("Chapitre 5/7");
    // Les segments de la progression sont aussi des liens vers chaque chapitre.
    await page.getByRole("navigation", { name: "Progression dans l'étude" }).getByRole("link", { name: /Chapitre 7/ }).click();
    await expect(page).toHaveURL(/#chapitre-conclusion$/);
    await expect(page.getByTestId("immersion-progress")).toHaveAttribute("data-current", "7");
  });

  test("accès direct à un chapitre par son adresse", async ({ page }) => {
    await page.goto(`${STUDY}#chapitre-geographie`);
    await expect(page.getByRole("heading", { name: "Géographie" })).toBeInViewport();
    await expect(page.getByTestId("immersion-progress")).toHaveAttribute("data-current", "3");
    // Le titre n'est pas masqué par la barre de progression collante.
    const heading = await page.getByRole("heading", { name: "Géographie" }).boundingBox();
    const bar = await page.getByTestId("immersion-progress").boundingBox();
    expect(heading!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
  });

  test("partage : aperçu dédié et lien de chapitre sur l'adresse officielle", async ({ page, context }) => {
    await page.goto(STUDY);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/og\/immersion-cobalt-congolais\.png$/);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /workers\.dev\/immersion\/cobalt-congolais\/$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/immersion\/cobalt-congolais\/$/);
    const image = await page.request.get("/og/immersion-cobalt-congolais.png");
    expect(image.status()).toBe(200);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); (window as unknown as { __copied: string[] }).__copied = []; navigator.clipboard.writeText = async (t: string) => { (window as unknown as { __copied: string[] }).__copied.push(t); }; });
    await page.getByRole("button", { name: /Partager « Cobalt congolais, chapitre 5 : Les leviers »/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __copied: string[] }).__copied[0])).toBe("https://mundi.nadaudjacques004.workers.dev/immersion/cobalt-congolais/#chapitre-leviers");
  });

  test("suivi : suivre depuis l'étude, retrouver le dossier et l'étude dans Bibliothèque", async ({ page }) => {
    await page.goto(STUDY);
    await page.getByTestId("dossier-follow").getByRole("button").click();
    await expect(page.getByTestId("dossier-follow")).toHaveAttribute("data-state", "on");
    expect(await page.evaluate((k) => Object.keys(JSON.parse(localStorage.getItem(k)!)), KEY)).toEqual(["cobalt-congolais"]);
    await page.goto("/enregistres/");
    await expect(page.getByTestId("followed-dossier")).toHaveCount(1);
    await page.getByTestId("followed-immersion").getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`${STUDY}$`));
    await expect(page.getByTestId("dossier-follow")).toHaveAttribute("data-state", "on");
  });

  test("l'actualité mène au chapitre qui l'approfondit", async ({ page }) => {
    await page.goto(NEWS);
    const link = page.getByTestId("immersion-link").getByRole("link");
    await expect(link).toHaveAttribute("href", `${STUDY}#chapitre-leviers`);
    await link.click();
    await expect(page.getByRole("heading", { name: "Les leviers" })).toBeInViewport();
  });

  test("Explorer : une entrée visible vers l'immersion", async ({ page }) => {
    await page.goto("/explorer/");
    await expect(page.getByTestId("explore-immersion").getByRole("link").first()).toHaveAttribute("href", STUDY);
  });

  test("320 px : aucun débordement horizontal, progression lisible", async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
    await page.goto(`http://localhost:${Number(process.env.E2E_PORT ?? 4173)}${STUDY}#chapitre-consequences`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByTestId("immersion-progress-count")).toBeVisible();
    await page.goto(`http://localhost:${Number(process.env.E2E_PORT ?? 4173)}/immersion/`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });
});
