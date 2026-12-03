import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { immersionErrors } from "../lib/immersion-core.ts";

/** Immersion (ticket #142) : chaque étude publiée passe le contrôle de forme. */
const file = JSON.parse(readFileSync("content/immersions.json", "utf8"));
const publications = new Set(JSON.parse(readFileSync("content/publications.json", "utf8")).map((p) => p.slug));
const dossiers = new Set(JSON.parse(readFileSync("content/dossiers.json", "utf8")).map((d) => d.id));
const known = { publications, dossiers };

test("les études publiées sont complètes et sourcées", () => {
  for (const s of file.studies) assert.deepEqual(immersionErrors(s, known), [], s.id);
});

test("une immersion au plus par semaine", () => {
  const weeks = file.studies.filter((s) => s.status === "publiee").map((s) => s.edition);
  assert.equal(new Set(weeks).size, weeks.length);
});

test("le contrôle refuse un fait sans source, un chapitre manquant ou une source unique", () => {
  const s = structuredClone(file.studies[0]);
  s.chapters[0].blocks[0].sources = [];
  assert.ok(immersionErrors(s, known).some((e) => e.startsWith("fait sans source")));
  const short = structuredClone(file.studies[0]);
  short.chapters = short.chapters.slice(0, 5);
  assert.ok(immersionErrors(short, known).some((e) => e.includes("6 à 8")));
  const single = structuredClone(file.studies[0]);
  single.sources = { ecofin: single.sources.ecofin };
  assert.ok(immersionErrors(single, known).some((e) => e.includes("deux sources")));
});
