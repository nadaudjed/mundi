import { test } from "node:test";
import assert from "node:assert/strict";
import { editionName, planEdition, validSubscription } from "../lib/push-edition.mjs";

const items = [{ slug: "b", title: "Deuxième" }, { slug: "a", title: "Premier" }];

test("premier passage : mémorise sans notifier", () => {
  const r = planEdition(null, items, new Date("2026-11-24T09:40:00Z"));
  assert.equal(r.message, null);
  assert.deepEqual(r.state.slugs, ["b", "a"]);
});

test("nouvelles publications le matin : « L'édition du matin est en ligne »", () => {
  const r = planEdition({ slugs: ["a"] }, items, new Date("2026-11-24T09:40:00Z"));
  assert.equal(r.message.title, "MUNDI · L'édition du matin est en ligne");
  assert.equal(r.message.body, "Deuxième");
  assert.equal(r.state.lastNotifiedAt, "2026-11-24T09:40:00.000Z");
});

test("plusieurs articles l'après-midi : nombre et premier titre", () => {
  const r = planEdition({ slugs: [] , lastNotifiedAt: "2026-11-24T09:40:00Z" }, items, new Date("2026-11-24T14:05:00Z"));
  assert.equal(r.message.title, "MUNDI · L'édition de l'après-midi est en ligne");
  assert.equal(r.message.body, "2 nouveaux articles, dont : Deuxième");
});

test("rien de nouveau (photo, audio) ou moins d'une heure après : aucune notification", () => {
  assert.equal(planEdition({ slugs: ["a", "b"] }, items, new Date()).message, null);
  const r = planEdition({ slugs: ["a"], lastNotifiedAt: "2026-11-24T09:40:00Z" }, items, new Date("2026-11-24T10:10:00Z"));
  assert.equal(r.message, null);
  assert.deepEqual(r.state.slugs, ["b", "a"]);
  assert.equal(r.state.lastNotifiedAt, "2026-11-24T09:40:00Z");
});

test("heure de Paris (hiver UTC+1)", () => {
  assert.equal(editionName(new Date("2026-11-24T10:59:00Z")), "du matin");
  assert.equal(editionName(new Date("2026-11-24T11:00:00Z")), "de l'après-midi");
  assert.equal(editionName(new Date("2026-11-24T17:30:00Z")), "du soir");
});

test("abonnement : HTTPS et clés obligatoires", () => {
  assert.ok(validSubscription({ endpoint: "https://push.example/abc", keys: { p256dh: "x", auth: "y" } }));
  assert.ok(!validSubscription({ endpoint: "http://push.example/abc", keys: { p256dh: "x", auth: "y" } }));
  assert.ok(!validSubscription({ endpoint: "https://push.example/abc" }));
  assert.ok(!validSubscription(null));
});

test("validPrefs : édition par défaut, thèmes obligatoires en mode « cibles », pays facultatifs", async () => {
  const { validPrefs, matchingItems } = await import("../lib/push-edition.mjs");
  assert.deepEqual(validPrefs(undefined), { mode: "edition" });
  assert.deepEqual(validPrefs({ mode: "edition", topics: ["energie"] }), { mode: "edition" });
  assert.equal(validPrefs({ mode: "cibles", topics: [] }), null);
  assert.equal(validPrefs({ mode: "cibles" }), null);
  assert.equal(validPrefs({ mode: "cibles", topics: ["energie", "inconnu"] }), null);
  assert.equal(validPrefs({ mode: "autre" }), null);
  assert.equal(validPrefs({ mode: "cibles", topics: ["energie"], pays: ["F R"] }), null);
  assert.deepEqual(validPrefs({ mode: "cibles", topics: ["energie", "energie"], pays: ["fr", "FR"] }), { mode: "cibles", topics: ["energie"], pays: ["FR"] });
  const items = [{ slug: "a", topic: "energie", pays: ["FR"] }, { slug: "b", topic: "energie", pays: [] }, { slug: "c", topic: "finance", pays: ["FR"] }];
  assert.deepEqual(matchingItems({ mode: "cibles", topics: ["energie"] }, items).map((i) => i.slug), ["a", "b"]);
  assert.deepEqual(matchingItems({ mode: "cibles", topics: ["energie"], pays: ["FR"] }, items).map((i) => i.slug), ["a"]);
});

test("TOPIC_SLUGS des alertes = rubriques du site (lib/topics.ts)", async () => {
  const { TOPIC_SLUGS } = await import("../lib/push-edition.mjs");
  const { readFileSync } = await import("node:fs");
  const site = [...readFileSync(new URL("../lib/topics.ts", import.meta.url), "utf8").split("export const formats")[0].matchAll(/\{ slug: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...TOPIC_SLUGS].sort(), site.sort());
});
