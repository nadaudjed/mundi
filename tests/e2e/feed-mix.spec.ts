import { expect, test } from "./fixtures";

/** Ordre du Fil « Pour vous » : la suite des publications (cartes de données comprises). */
async function feedOrder(page: import("@playwright/test").Page) {
  await page.goto("/fil/");
  await expect(page.locator('[data-index="0"]')).toBeVisible();
  // Ordre stable : attendre seulement que les préférences de lecture soient appliquées.
  const read = () => page.locator("[data-index]").evaluateAll((els) =>
    els.map((e) => `${(e as HTMLElement).dataset.testid}:${(e as HTMLElement).dataset.publication}:${(e as HTMLElement).dataset.topic ?? ""}`),
  );
  let last = await read();
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(400);
    const now = await read();
    if (now.join("|") === last.join("|")) return now;
    last = now;
  }
  return last;
}

// Édition courte (#146) : le fil ne contient que l'édition et garde son ordre (plus de mélange aléatoire).
test.describe("Fil de l'édition", () => {
  test("le même ordre d'une visite à l'autre, la une en tête, les cartes de données à leur place", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    const orderA = await feedOrder(await a.newPage());
    const orderB = await feedOrder(await b.newPage());
    await a.close();
    await b.close();

    expect(orderA).toEqual(orderB);
    const cards = orderA.filter((e) => e.startsWith("verified-card") || e.startsWith("today-card"));
    // Huit publications au plus dans l'édition, sans doublon.
    expect(cards.length).toBeLessThanOrEqual(8);
    expect(new Set(cards.map((e) => e.split(":")[1])).size).toBe(cards.length);
    // Chaque carte de données suit sa publication (ou une autre carte de la même publication), deux au plus.
    orderA.forEach((e, i) => {
      if (!e.startsWith("data-card")) return;
      expect(orderA[i - 1].split(":")[1]).toBe(e.split(":")[1]);
    });
    expect(orderA.filter((e) => e.startsWith("data-card")).length).toBeLessThanOrEqual(6);
  });

  test("le même onglet garde le même ordre après un rechargement", async ({ page }) => {
    const before = await feedOrder(page);
    await page.evaluate(() => sessionStorage.removeItem("mundi:feed-position"));
    const after = await feedOrder(page);
    expect(after).toEqual(before);
  });
});
