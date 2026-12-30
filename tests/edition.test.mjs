import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveToday } from "../lib/today.ts";
import { EDITION_MAX, EDITION_MIN, selectEdition, trimFeedDataCards } from "../lib/edition.ts";

/** Édition courte (#146, décision du 3 décembre) : une seule sélection, six à huit publications. */
const p = (slug, publishedAt, kind, topic, extra = {}) => ({ slug, publishedAt, kind, topic, ...extra });
const NOW = new Date("2026-12-18T09:00:00Z");
const day = (d, n, topics = ["energie", "finance", "geopolitique", "industrie"]) =>
  Array.from({ length: n }, (_, i) => p(`${d}-${i}`, d, i % 3 === 0 ? "concept" : "actualite", topics[i % topics.length]));

test("édition pleine : huit publications au plus, la une d'abord, sans doublon", () => {
  const catalogue = [...day("2026-12-18", 40), ...day("2026-12-17", 40)];
  const resolved = resolveToday(catalogue, { edition: "2026-12-18", selection: ["2026-12-18-5", "2026-12-18-5", "2026-12-18-9"] }, NOW);
  const e = selectEdition(catalogue, resolved);
  assert.equal(e.all.length, EDITION_MAX);
  assert.deepEqual(e.all.slice(0, e.une.length).map((x) => x.slug), resolved.picks.map((x) => x.publication.slug));
  assert.equal(new Set(e.all.map((x) => x.slug)).size, e.all.length);
  // Toute la suite vient du jour de l'édition.
  assert.ok(e.rest.every((x) => x.publishedAt === "2026-12-18"));
  assert.equal(e.earlier, 0);
  // Les rubriques sont variées : les quatre rubriques du jour sont présentes.
  assert.equal(new Set(e.all.map((x) => x.topic)).size, 4);
});

test("jour avec moins de six sujets : complété par les jours précédents, jusqu'à six", () => {
  const catalogue = [...day("2026-12-18", 4), ...day("2026-12-17", 10)];
  const e = selectEdition(catalogue, resolveToday(catalogue, { edition: "2026-12-18", selection: [] }, NOW));
  assert.equal(e.all.length, EDITION_MIN);
  assert.equal(e.earlier, 2);
  assert.ok(e.all.slice(0, 4).every((x) => x.publishedAt === "2026-12-18"));
});

test("jour sans nouvelle publication et sélection périmée : jamais plus de huit", () => {
  const catalogue = [...day("2026-12-16", 30), ...day("2026-12-15", 30)];
  const calm = resolveToday(catalogue, { edition: "2026-12-16", selection: ["2026-12-16-1"] }, NOW);
  assert.equal(calm.state, "sans-nouveaute");
  const a = selectEdition(catalogue, calm);
  assert.ok(a.all.length >= EDITION_MIN && a.all.length <= EDITION_MAX);
  const stale = resolveToday(catalogue, { edition: "2026-12-10", selection: ["x"] }, NOW);
  assert.equal(stale.state, "perimee");
  const b = selectEdition(catalogue, stale);
  assert.equal(b.all.length, EDITION_MAX);
  assert.ok(b.rest.every((x) => x.publishedAt === stale.edition));
});

test("petit catalogue : tout est montré, sans invention", () => {
  const catalogue = day("2026-12-18", 3);
  const e = selectEdition(catalogue, resolveToday(catalogue, null, NOW));
  assert.equal(e.all.length, 3);
});

test("l'édition du catalogue réel tient en huit publications", () => {
  const catalogue = JSON.parse(readFileSync("content/publications.json", "utf8"));
  const today = JSON.parse(readFileSync("content/aujourdhui.json", "utf8"));
  const e = selectEdition(catalogue, resolveToday(catalogue, today, NOW));
  assert.ok(e.all.length >= EDITION_MIN && e.all.length <= EDITION_MAX, String(e.all.length));
});

test("cartes de données du fil : deux par publication, six en tout, l'article garde les siennes", () => {
  const cards = (n) => Array.from({ length: n }, (_, i) => ({ id: `c${i}` }));
  const list = [p("a", "d", "actualite", "x", { dataCards: cards(4) }), p("b", "d", "actualite", "x", { dataCards: cards(3) }), p("c", "d", "actualite", "x", { dataCards: cards(3) }), p("d", "d", "actualite", "x", { dataCards: cards(2) }), p("e", "d", "actualite", "x", { dataCards: cards(2), dataCardsInFeed: false })];
  const out = trimFeedDataCards(list);
  assert.deepEqual(out.map((x) => x.dataCards.length), [2, 2, 2, 0, 2]);
  assert.equal(list[0].dataCards.length, 4);
});
