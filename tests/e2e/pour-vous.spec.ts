import { expect, test } from "./fixtures";

// #146, partie 3 : choix des rubriques à la première visite, onglets « Pour vous » / « Toute l'actualité ».
test.describe("Pour vous", () => {
  test("première visite : proposer les rubriques sans demander de notification, puis ne plus insister", async ({ page }) => {
    let asked = false;
    await page.exposeFunction("__askedNotification", () => { asked = true; });
    await page.addInitScript(() => {
      if ("Notification" in window) Notification.requestPermission = async () => { (window as unknown as { __askedNotification: () => void }).__askedNotification(); return "default"; };
    });
    await page.goto("/");
    const card = page.getByTestId("first-visit");
    await expect(card).toBeVisible();
    await expect(page.getByTestId("first-visit-save")).toBeDisabled();
    await card.getByRole("button", { name: "Énergie" }).click();
    await card.getByRole("button", { name: "Finance" }).click();
    await page.getByTestId("first-visit-save").click();
    await expect(page.getByTestId("first-visit-done")).toContainText("2 rubriques enregistrées");
    await expect(page.getByTestId("home-tab-note")).toContainText("Énergie");
    expect(asked).toBe(false);
    await page.reload();
    await expect(page.getByTestId("home-latest-item").first()).toBeVisible();
    await expect(page.getByTestId("first-visit")).toHaveCount(0);
  });

  test("passer : la carte disparaît et ne revient pas", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("first-visit-skip").click();
    await expect(page.getByTestId("first-visit-done")).toContainText("plus tard");
    await page.reload();
    await expect(page.getByTestId("home-latest-item").first()).toBeVisible();
    await expect(page.getByTestId("first-visit")).toHaveCount(0);
  });

  test("onglets : « Pour vous » met les rubriques choisies d'abord, « Toute l'actualité » garde l'ordre chronologique", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("mundi:onboarding:v1", "choisi");
      localStorage.setItem("mundi:topics:v1", JSON.stringify(["finance"]));
    });
    await page.goto("/");
    await expect(page.getByTestId("home-tab-pour-vous")).toHaveAttribute("aria-pressed", "true");
    const topicsOf = () => page.getByTestId("home-latest-item").evaluateAll((els) => els.map((e) => e.getAttribute("data-topic")));
    await page.getByTestId("home-tab-tout").click();
    await expect(page.getByTestId("home-tab-tout")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("home-tab-note")).toHaveCount(0);
    const chrono = await page.getByTestId("home-latest-item").evaluateAll((els) => els.map((e) => e.getAttribute("data-publication")));
    await page.getByTestId("home-tab-pour-vous").click();
    await expect(page.getByTestId("home-tab-note")).toContainText("Finance");
    // S'il existe des publications de finance, la première de la liste en est une.
    await expect.poll(async () => {
      const list = await topicsOf();
      return list.length > 0 && (list[0] === "finance" || !list.includes("finance"));
    }).toBe(true);
    const personal = await page.getByTestId("home-latest-item").evaluateAll((els) => els.map((e) => e.getAttribute("data-publication")));
    expect(personal.length).toBe(chrono.length);
    // Le choix d'onglet est gardé sur cet appareil.
    await page.getByTestId("home-tab-tout").click();
    await page.reload();
    await expect(page.getByTestId("home-tab-tout")).toHaveAttribute("aria-pressed", "true");
  });
});
