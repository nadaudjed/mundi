import { readFileSync } from "node:fs";
import { expect, expectResults, inNewsWindow, test } from "./fixtures";

/** Carte du monde et filtre pays (#146, PR 2). */
const pays = JSON.parse(readFileSync("content/pays.json", "utf8")) as { publications: Record<string, { principal: string[]; concernes?: string[]; juridiction?: string }> };
// Explorer sans période : actualités des 30 derniers jours, tous les autres formats (#146).
const live = new Set((JSON.parse(readFileSync("content/publications.json", "utf8")) as { slug: string; status: string; kind?: string; publishedAt: string }[]).filter((p) => p.status === "published" && inNewsWindow(p)).map((p) => p.slug));
const countFor = (code: string) => Object.entries(pays.publications).filter(([slug, e]) => live.has(slug) && [...e.principal, ...(e.concernes ?? []), e.juridiction].includes(code)).length;

test("la carte s'ouvre depuis l'accueil et Explorer", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("home-map").click();
  await expect(page).toHaveURL(/\/carte\/$/);
  await expect(page.getByTestId("atlas-map")).toBeVisible();
  await page.goto("/explorer/");
  await page.getByTestId("explore-intro-map").click();
  await expect(page).toHaveURL(/\/carte\/$/);
});

test("RDC : cliquer le pays montre son nom, le nombre de contenus et les dernières actualités", async ({ page }) => {
  await page.goto("/carte/");
  await page.locator('[data-country="CD"]').click();
  await expect(page).toHaveURL(/pays=CD/);
  const panel = page.getByTestId("atlas-panel");
  await expect(panel.getByRole("heading", { name: "République démocratique du Congo" })).toBeVisible();
  await expect(page.getByTestId("atlas-count")).toContainText(/^\d+/);
  expect(await panel.getByRole("link").count()).toBeGreaterThan(1);
  await expect(panel.getByText(/Immersion|Dossier/).first()).toBeVisible();
  await expect(page.getByTestId("atlas-partial")).toBeVisible();
});

test("la liste des pays fonctionne au clavier, avec les accents, et un pays sans article l'indique", async ({ page }) => {
  await page.goto("/carte/");
  await page.getByTestId("atlas-filter").fill("perou");
  const peru = page.getByTestId("atlas-list").getByRole("button", { name: /^Pérou/ });
  await peru.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("atlas-panel").getByRole("heading", { name: "Pérou" })).toBeVisible();
  await expect(page.getByTestId("atlas-empty")).toBeVisible();
  await expect(page.getByTestId("atlas-panel")).toBeFocused();
});

test("France : le panneau mène à Explorer filtré, et le sujet UE reste à part", async ({ page }) => {
  await page.goto("/carte/?pays=FR");
  await expect(page.getByTestId("atlas-panel").getByRole("heading", { name: "France" })).toBeVisible();
  await page.getByTestId("atlas-panel").getByRole("button", { name: /Union européenne/ }).click();
  await expect(page).toHaveURL(/pays=EU/);
  await page.getByTestId("atlas-explorer").click();
  await expect(page).toHaveURL(/\/explorer\/\?pays=EU/);
  await expectResults(page, countFor("EU"));
});

test("zoom, déplacement et retour à la vue du monde", async ({ page }) => {
  await page.goto("/carte/");
  const map = page.getByTestId("atlas-map");
  const before = await map.getAttribute("viewBox");
  await page.getByTestId("atlas-zoom-in").click();
  await expect(map).not.toHaveAttribute("viewBox", before!);
  await page.getByTestId("atlas-reset").click();
  await expect(map).toHaveAttribute("viewBox", before!);
});

test("Explorer : filtre pays partageable, total filtré, effacement par filtre", async ({ page }) => {
  await page.goto("/explorer/?pays=FR");
  await expectResults(page, countFor("FR"));
  await expect(page.getByTestId("explore-country-partial")).toBeVisible();
  await page.getByTestId("genre-actualites").click();
  await expect(page).toHaveURL(/pays=FR/);
  await page.getByTestId("explore-period").selectOption("7j");
  await expect(page).toHaveURL(/periode=7j/);
  const active = page.getByTestId("explore-active");
  await active.getByRole("button", { name: "Retirer le filtre France" }).click();
  await expect(page).not.toHaveURL(/pays=/);
  await expect(page).toHaveURL(/periode=7j/);
});
