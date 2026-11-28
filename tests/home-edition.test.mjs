import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { autoPicks, resolveToday } from "../lib/today.ts";
import { latestAfter } from "../lib/latest.ts";
import { coverOf, editionLooks, validateCoverHint } from "../lib/covers.ts";

/** Accueil (ticket 139) : sélection automatique, tri des dernières publications, couvertures de la une. */
const p = (slug, publishedAt, kind, topic, eventDate) => ({ slug, publishedAt, kind, topic, ...(eventDate ? { eventDate } : {}) });

// Catalogue dans l'ordre du fichier : le plus récemment ajouté d'abord.
const catalogue = [
  p("n28-finance", "2026-11-28", "actualite", "finance", "2026-11-27"),
  p("n28-industrie", "2026-11-28", "actualite", "industrie", "2026-11-26"),
  p("r28-finance", "2026-11-28", "recit", "finance"),
  p("r28-energie", "2026-11-28", "recit", "energie"),
  p("c24-afrique", "2026-11-24", "concept", "afrique"),
  p("n24-geopolitique", "2026-11-24", "actualite", "geopolitique", "2026-11-24"),
  p("n23-finance", "2026-11-23", "actualite", "finance", "2026-11-23"),
];

test("sélection automatique : une actualité récente, un récit de sa rubrique, puis une autre rubrique", () => {
  const picks = autoPicks(catalogue);
  assert.deepEqual(picks.map((x) => [x.publication.slug, x.reason]), [["n28-finance", "actualite"], ["r28-finance", "recit"], ["n28-industrie", "decouverte"]]);
});

test("sélection automatique : sans récit de la même rubrique, le récit ou concept le plus récent", () => {
  const picks = autoPicks(catalogue.filter((x) => x.slug !== "r28-finance"));
  assert.deepEqual(picks.map((x) => x.publication.slug), ["n28-finance", "r28-energie", "n28-industrie"]);
});

test("sélection automatique : catégories insuffisantes, complément par les plus récentes, ordre stable", () => {
  const onlyNews = catalogue.filter((x) => x.kind === "actualite" && x.topic === "finance");
  assert.deepEqual(autoPicks(onlyNews).map((x) => [x.publication.slug, x.reason]), [["n28-finance", "actualite"], ["n23-finance", "secours"]]);
  assert.deepEqual(autoPicks(catalogue), autoPicks([...catalogue]), "même résultat à chaque calcul");
});

test("une sélection de la rédaction du jour garde ses choix et son ordre", () => {
  const r = resolveToday(catalogue, { edition: "2026-11-28", selection: ["c24-afrique", "n23-finance"] }, new Date("2026-11-28T10:00:00Z"));
  assert.equal(r.state, "a-jour");
  assert.deepEqual(r.picks.map((x) => [x.publication.slug, x.reason]).slice(0, 2), [["c24-afrique", "selection"], ["n23-finance", "selection"]]);
});

test("sélection périmée : repli automatique daté", () => {
  const r = resolveToday(catalogue, { edition: "2026-11-25", selection: ["c24-afrique"] }, new Date("2026-11-28T10:00:00Z"));
  assert.equal(r.state, "perimee");
  assert.equal(r.selectionDate, "2026-11-25");
  assert.equal(r.picks[0].publication.slug, "n28-finance");
});

test("dernières publications : date de publication décroissante (28, 24, 23), jamais la date du fait", () => {
  const list = latestAfter(catalogue, []);
  assert.deepEqual(list.map((x) => x.publishedAt), ["2026-11-28", "2026-11-28", "2026-11-28", "2026-11-28", "2026-11-24", "2026-11-24", "2026-11-23"]);
  // À date égale, l'ordre du catalogue départage (n28-industrie, fait du 26, reste après n28-finance, fait du 27,
  // et avant les récits du même jour sans date de fait : la date du fait ne compte pas).
  assert.deepEqual(list.slice(0, 4).map((x) => x.slug), ["n28-finance", "n28-industrie", "r28-finance", "r28-energie"]);
});

test("dernières publications : un sujet de la une est exclu ; même ordre en page et par lots", () => {
  const exclude = ["n28-industrie"];
  const page = latestAfter(catalogue, exclude);
  assert.ok(!page.some((x) => x.slug === "n28-industrie"));
  // /accueil.json : la liste complète, filtrée ensuite dans le navigateur avec les mêmes exclusions.
  const json = latestAfter(catalogue, []).filter((x) => !exclude.includes(x.slug));
  assert.deepEqual(json.map((x) => x.slug), page.map((x) => x.slug));
  const shuffled = [...catalogue].reverse();
  assert.notDeepEqual(latestAfter(shuffled, []).map((x) => x.slug), latestAfter(catalogue, []).map((x) => x.slug), "l'ordre du catalogue départage bien les égalités");
});

test("rythme de la une : trois fonds et trois cadrages différents", () => {
  const looks = editionLooks(["a", "a-bis", "a-ter"]);
  assert.deepEqual(looks.map((l) => l.tone), ["paper", "night", "page"]);
  assert.equal(new Set(looks.map((l) => l.variant)).size, 3);
  assert.deepEqual(editionLooks(["a", "a-bis", "a-ter"]), looks, "stable");
});

const sp = {
  slug: "sp", title: "Dette : S&P garde la note A+ de la France mais passe sa perspective à négative",
  summary: "S&P a confirmé le 27 novembre 2026 la note A+.", keyPoints: [], kind: "actualite",
  sources: [{ label: "FranceTransactions — Dette française", url: "https://www.francetransactions.com/" }],
};
const velos = {
  slug: "velos", title: "Vélos sans moteur : l'UE en a produit 8,8 millions en 2025, contre 13,7 millions en 2015",
  summary: "Selon Eurostat.", keyPoints: [], kind: "actualite",
  sources: [{ label: "Eurostat — EU bicycle production", url: "https://ec.europa.eu/eurostat/" }],
};
const compare = { items: [{ value: "13,7", year: "2015" }, { value: "8,8", year: "2025" }], unit: "millions de vélos sans moteur", scope: "Production de l'UE", source: 0 };

test("repère et comparaison : seulement des valeurs écrites dans le texte approuvé, avec une source", () => {
  assert.deepEqual(validateCoverHint(sp, { mark: { value: "A+", caption: "Perspective négative", source: 0 } }), []);
  assert.equal(validateCoverHint(sp, { mark: { value: "A", caption: "Note abaissée", source: 0 } }).length, 0, "« A » est écrit : la légende reste à relire");
  assert.ok(validateCoverHint(sp, { mark: { value: "AA", caption: "x", source: 0 } }).length > 0, "valeur absente du texte");
  assert.ok(validateCoverHint(sp, { mark: { value: "A+", caption: "x", source: 3 } }).length > 0, "source inexistante");
  assert.deepEqual(validateCoverHint(velos, { compare }), []);
  assert.ok(validateCoverHint(velos, { compare: { ...compare, items: [{ value: "18,8", year: "2015" }, compare.items[1]] } }).length > 0);
  assert.ok(validateCoverHint(velos, { compare: { ...compare, items: [compare.items[0], { value: "8,8", year: "2024" }] } }).length > 0, "année non écrite");
  assert.ok(validateCoverHint(velos, { compare: { ...compare, unit: "" } }).length > 0, "unité obligatoire");
  assert.equal(coverOf({ ...velos, cover: { compare } }).treatment, "comparaison");
  assert.equal(coverOf({ ...velos, sources: [], cover: { compare } }).treatment, "actualite", "sans source, pas de comparaison");
});

test("les repères et comparaisons du catalogue sont valides", () => {
  const pubs = JSON.parse(readFileSync("content/publications.json", "utf8"));
  const hints = JSON.parse(readFileSync("content/cover-hints.json", "utf8"));
  for (const [slug, hint] of Object.entries(hints)) {
    const pub = pubs.find((x) => x.slug === slug);
    assert.ok(pub, `publication introuvable : ${slug}`);
    assert.deepEqual(validateCoverHint(pub, hint), [], slug);
  }
});
