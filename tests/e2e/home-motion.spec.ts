import { expect, test } from "@playwright/test";

/** Accueil (ticket 139) : une lisible tôt, ordre des dernières publications, effets visibles et mouvement réduit. */
test.describe("Accueil — une et effets", () => {
  test("390 px : le titre et l'action du premier sujet apparaissent avant sa couverture", async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, baseURL: test.info().project.use.baseURL });
    await page.goto("/");
    const lead = page.getByTestId("home-topic").first();
    const title = await lead.getByRole("heading", { level: 2 }).boundingBox();
    const action = await lead.getByTestId("home-action").boundingBox();
    const cover = await lead.getByTestId("home-cover").boundingBox();
    expect(title!.y).toBeLessThan(320);
    expect(action!.y + action!.height).toBeLessThan(844 - 80);
    expect(cover!.y).toBeGreaterThan(action!.y);
    await page.close();
  });

  test("ordinateur : la couverture reste au-dessus du texte du sujet principal", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const lead = page.getByTestId("home-topic").first();
    const cover = await lead.getByTestId("home-cover").boundingBox();
    const title = await lead.getByRole("heading", { level: 2 }).boundingBox();
    expect(cover!.y).toBeLessThan(title!.y);
  });

  test("dernières publications : date de publication décroissante, même ordre après deux chargements", async ({ page, request }) => {
    await page.goto("/");
    const top = await page.getByTestId("home-topic").evaluateAll((els) => els.map((e) => e.getAttribute("data-publication")));
    const { items } = (await (await request.get("/accueil.json")).json()) as { items: { slug: string; publishedAt: string }[] };
    const expected = items.filter((i) => !top.includes(i.slug));
    for (let i = 1; i < items.length; i++) expect(items[i - 1].publishedAt >= items[i].publishedAt).toBe(true);
    const rows = page.getByTestId("home-latest-item");
    await page.getByTestId("home-more").click();
    await expect(page.getByTestId("home-latest-added")).toContainText("ajoutée");
    await page.getByTestId("home-more").click();
    await expect(rows).toHaveCount(Math.min(36, expected.length));
    const shown = await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-publication")));
    expect(shown).toEqual(expected.slice(0, shown.length).map((i) => i.slug));
    // Seules les lignes du dernier lot sont marquées comme nouvelles (fondu) ; le focus va à la première.
    await expect(page.locator("[data-testid=home-latest-item][data-fresh]")).toHaveCount(Math.min(12, expected.length - 24));
    await expect(rows.nth(24).getByRole("link")).toBeFocused();
  });

  test("arrivée : les décors des couvertures entrent avec un décalage, le titre ne bouge pas", async ({ page }) => {
    await page.goto("/");
    const anims = await page.evaluate(() =>
      [...document.querySelectorAll("[data-arrive] .cover-rule, [data-arrive] .cover-arrive [data-motif]")].map((el) => {
        const s = getComputedStyle(el);
        return { name: s.animationName, delay: s.animationDelay, dur: s.animationDuration };
      }),
    );
    expect(anims.length).toBeGreaterThanOrEqual(3);
    expect(anims.every((a) => a.name !== "none")).toBe(true);
    expect(new Set(anims.map((a) => a.delay)).size, "décalage entre cartes").toBeGreaterThan(1);
    const titleAnim = await page.getByTestId("home-topic").first().getByRole("heading", { level: 2 }).evaluate((el) => getComputedStyle(el).animationName);
    expect(titleAnim).toBe("none");
    // Intensité réduite pour comparaison : le motif ne bouge plus, le filet reste.
    await page.goto("/?effet=accent");
    await expect(page.locator("html")).toHaveAttribute("data-effet", "accent");
    const motifs = await page.locator("[data-arrive] .cover-arrive [data-motif]").evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
    expect(motifs.every((n) => n === "none")).toBe(true);
    const rule = await page.locator("[data-arrive] .cover-rule").first().evaluate((el) => getComputedStyle(el).animationName);
    expect(rule).not.toBe("none");
  });

  test("mouvement réduit : aucun déplacement, mêmes contenus", async ({ browser }) => {
    const page = await browser.newPage({ reducedMotion: "reduce", baseURL: test.info().project.use.baseURL });
    await page.goto("/");
    const names = await page.evaluate(() =>
      [...document.querySelectorAll("[data-arrive] .cover-rule, [data-arrive] .cover-filet, [data-arrive] [data-motif]")].map((el) => getComputedStyle(el).animationName),
    );
    expect(names.every((n) => n === "none")).toBe(true);
    await page.getByTestId("home-topic").first().hover();
    const arrow = await page.locator(".home-arrow").first().evaluate((el) => getComputedStyle(el).transform);
    expect(arrow === "none" || arrow === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
    await expect(page.getByTestId("home-topic")).toHaveCount(3);
    await page.close();
  });

  test("immersion de la semaine (qui mène au dossier cobalt) et fil immersif restent accessibles", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("home-immersion")).toBeVisible();
    await expect(page.getByTestId("home-immersive")).toBeVisible();
  });
});
