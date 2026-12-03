import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { admissibility, applyDecision, decideWeek, isoWeek, overlapWith, weekStatus } from "../scripts/immersion-weekly.mjs";

/** Immersion hebdomadaire (ticket #142) : choix, réserve, relances et changement d'heure. */
const file = JSON.parse(readFileSync("content/immersions.json", "utf8"));
const known = {
  publications: new Set(JSON.parse(readFileSync("content/publications.json", "utf8")).map((p) => p.slug)),
  dossiers: new Set(JSON.parse(readFileSync("content/dossiers.json", "utf8")).map((d) => d.id)),
};
const published = file.studies;
const PARIS = { weekday: 0, hour: 18, timeZone: "Europe/Paris" };
const pass = { verdict: "pass", independentlyChecked: true, claimChecks: [{ statement: "x", supported: true }], missingSources: [], sensitiveFlags: [], humanReviewRequired: false };

/** Une étude inventée pour le test, au bon format (jamais publiée). */
function study(id, title) {
  const src = { a: { label: "Source A", url: "https://a.example.org/x" }, b: { label: "Source B", url: "https://b.example.net/y" } };
  const t = (kind) => ({ type: "text", kind, text: "Texte de test.", sources: kind === "analyse" ? [] : ["a", "b"] });
  const chapters = [["question", "question"], ["genese", "genese"], ["geographie", "geographie"], ["acteurs", "acteurs"], ["leviers", "leviers"], ["issue", "issue"], ["conclusion", "conclusion"]]
    .map(([cid, kind]) => ({ id: cid, kind, title: cid, blocks: [t("fait"), t("analyse")] }));
  return { id, topic: "geopolitique", situation: "close", title, shortTitle: title.slice(0, 20), question: "Pourquoi ?", summary: "Résumé.", byline: "Rédaction MUNDI", verification: "Contrôle IA, sans relecture humaine.", publications: [], chapters, sources: src };
}

test("semaine ISO et échéance du dimanche 18 h, heure de Paris, en hiver et en été", () => {
  assert.equal(isoWeek("2026-11-29"), "2026-W48");
  assert.equal(isoWeek("2027-01-03"), "2026-W53");
  assert.equal(isoWeek("2027-01-04"), "2027-W01");
  // Hiver (UTC+1) : 17 h UTC = 18 h à Paris.
  assert.equal(weekStatus(new Date("2026-12-06T16:30:00Z"), PARIS).due, false);
  assert.equal(weekStatus(new Date("2026-12-06T17:05:00Z"), PARIS).due, true);
  // Été (UTC+2) : 16 h UTC = 18 h à Paris.
  assert.equal(weekStatus(new Date("2027-06-06T16:05:00Z"), PARIS).due, true);
  // Jour du changement d'heure (dimanche 28 mars 2027) : déjà à l'heure d'été à 18 h.
  assert.equal(weekStatus(new Date("2027-03-28T15:59:00Z"), PARIS).due, false);
  assert.equal(weekStatus(new Date("2027-03-28T16:01:00Z"), PARIS).due, true);
  // Le samedi n'est jamais l'échéance.
  assert.equal(weekStatus(new Date("2026-12-05T19:00:00Z"), PARIS).due, false);
});

test("semaine normale : l'étude vérifiée est publiée", () => {
  const draft = { study: study("canal-de-suez-1956", "Suez 1956 : la crise qui a déplacé les puissances"), verification: pass };
  const d = decideWeek({ week: "2026-W49", published, draft, reserve: [], known });
  assert.equal(d.outcome, "publiee");
  assert.equal(d.studyId, "canal-de-suez-1956");
});

test("sujet rejeté par le vérificateur : remplacé par la réserve, sans brouillon en ligne", () => {
  const draft = { study: study("sujet-fragile", "Un sujet aux sources fragiles"), verification: { ...pass, verdict: "needs_review", claimChecks: [{ statement: "x", supported: false }] } };
  const reserve = [{ file: "peche.json", study: study("peche-afrique-ouest", "Pêche en Afrique de l'Ouest : à qui profitent les eaux"), verification: pass }];
  const d = decideWeek({ week: "2026-W49", published, draft, reserve, known });
  assert.equal(d.outcome, "reserve");
  assert.equal(d.studyId, "peche-afrique-ouest");
  assert.equal(d.rejected[0].id, "sujet-fragile");
  assert.ok(d.rejected[0].reasons.some((r) => r.includes("needs_review")));
});

test("allégations sensibles ou relecture humaine : l'étude reste en attente", () => {
  const s = study("sujet-sensible", "Un sujet sensible");
  assert.equal(admissibility({ study: s, verification: { ...pass, sensitiveFlags: ["accusation"] } }, { existing: published, known }).ok, false);
  assert.equal(admissibility({ study: s, verification: { ...pass, humanReviewRequired: true } }, { existing: published, known }).ok, false);
  assert.equal(admissibility({ study: s, verification: null }, { existing: published, known }).ok, false);
});

test("réserve vide : la précédente reste, avec sa vraie date", () => {
  const d = decideWeek({ week: "2026-W49", published, draft: null, reserve: [], known });
  assert.equal(d.outcome, "precedente");
  assert.equal(d.studyId, "cobalt-congolais");
  const { changed } = applyDecision(file, d, "2026-12-06");
  assert.equal(changed, false);
});

test("relance le même dimanche : aucune seconde immersion", () => {
  const draft = { study: study("canal-de-suez-1956", "Suez 1956 : la crise qui a déplacé les puissances"), verification: pass };
  const first = decideWeek({ week: "2026-W49", published, draft, reserve: [], known });
  const { file: after, changed } = applyDecision(file, first, "2026-12-06");
  assert.equal(changed, true);
  assert.equal(after.studies[0].edition, "2026-W49");
  assert.equal(after.studies[0].publishedAt, "2026-12-06");
  // Deuxième passage (relance ou déclenchement concurrent) : déjà publiée.
  const again = decideWeek({ week: "2026-W49", published: after.studies, draft, reserve: [], known });
  assert.equal(again.outcome, "deja-publiee");
  // Rejouer la première décision sur le fichier déjà à jour ne change rien.
  assert.equal(applyDecision(after, first, "2026-12-06").changed, false);
  // Le pilote compte pour sa semaine : dimanche 29 novembre, rien de plus.
  assert.equal(decideWeek({ week: "2026-W48", published, draft, reserve: [], known }).outcome, "deja-publiee");
});

test("recouvrement avec une étude existante : refusé", () => {
  const dup = study("cobalt-bis", "Cobalt congolais : le pouvoir des exportations");
  assert.deepEqual(overlapWith(dup, published), ["cobalt-congolais"]);
  assert.equal(admissibility({ study: dup, verification: pass }, { existing: published, known }).ok, false);
});
