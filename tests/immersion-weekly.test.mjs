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

test("déclenchement retardé par GitHub : la semaine de l'échéance est quand même décidée", () => {
  // Cas réel : les déclenchements du dimanche 13 décembre 2026 ont tourné le lundi 14 entre 6 h 20 et 8 h 33 UTC.
  const monday = weekStatus(new Date("2026-12-14T06:20:00Z"), PARIS);
  assert.equal(monday.week, "2026-W51");
  assert.equal(monday.editionWeek, "2026-W50");
  assert.equal(monday.due, true);
  assert.equal(monday.late, true);
  // À l'heure : la semaine en cours est la semaine de l'échéance.
  const sunday = weekStatus(new Date("2026-12-13T17:07:00Z"), PARIS);
  assert.equal(sunday.editionWeek, "2026-W50");
  assert.equal(sunday.late, false);
  // Fenêtre de rattrapage de 72 h : fermée le mercredi 18 h (Paris).
  assert.equal(weekStatus(new Date("2026-12-16T16:30:00Z"), PARIS).due, true);
  assert.equal(weekStatus(new Date("2026-12-16T17:05:00Z"), PARIS).due, false);
  // Le dimanche suivant avant 18 h, la semaine précédente n'est pas rouverte : pas deux décisions le même jour.
  assert.equal(weekStatus(new Date("2026-12-20T16:07:00Z"), PARIS).due, false);
  assert.equal(weekStatus(new Date("2026-12-20T17:07:00Z"), PARIS).editionWeek, "2026-W51");
  // Rattrapage au passage de l'année : échéance du dimanche 3 janvier 2027 (2026-W53), décidée le lundi.
  assert.equal(weekStatus(new Date("2027-01-04T07:00:00Z"), PARIS).editionWeek, "2026-W53");
});

test("rattrapage : la réserve validée est publiée sous la semaine manquée", () => {
  const late = weekStatus(new Date("2026-12-14T07:10:00Z"), PARIS);
  const reserve = [{ file: "gaz.json", study: study("test-gaz-2009", "Coupure du gaz en Europe"), verification: pass }];
  const d = decideWeek({ week: late.editionWeek, published, draft: null, reserve, known });
  assert.equal(d.outcome, "reserve");
  assert.equal(d.week, "2026-W50");
  const { file: next, changed } = applyDecision(file, d, late.date);
  assert.equal(changed, true);
  assert.equal(next.studies[0].edition, "2026-W50");
  // Le dimanche suivant, la semaine 2026-W51 reste libre pour sa propre étude.
  const d2 = decideWeek({ week: "2026-W51", published: next.studies, draft: null, reserve: [], known });
  assert.notEqual(d2.outcome, "deja-publiee");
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
