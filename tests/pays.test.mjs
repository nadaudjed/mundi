import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Index géographique éditorial (#146, Atlas) : content/pays.json reste cohérent avec le catalogue. */
const pays = JSON.parse(readFileSync("content/pays.json", "utf8"));
const monde = JSON.parse(readFileSync("public/carte/monde.json", "utf8"));
const pubs = JSON.parse(readFileSync("content/publications.json", "utf8"));
const known = new Set([...monde.countries.map((c) => c.id), ...Object.keys(pays.regions)]);
const live = new Map(pubs.filter((p) => p.status === "published").map((p) => [p.slug, p]));

const entries = () => [
  ...Object.entries(pays.publications).map(([k, v]) => ["publication", k, v]),
  ...Object.entries(pays.dossiers ?? {}).map(([k, v]) => ["dossier", k, v]),
  ...Object.entries(pays.immersions ?? {}).map(([k, v]) => ["immersion", k, v]),
];

test("chaque code est un pays du fond de carte ou une région déclarée", () => {
  for (const [, key, e] of entries()) {
    assert.ok(Array.isArray(e.principal) && e.principal.length > 0, key + " : pays principal requis");
    for (const c of [...e.principal, ...(e.concernes ?? []), ...(e.juridiction ? [e.juridiction] : [])]) assert.ok(known.has(c), `${key} : code inconnu ${c}`);
    assert.equal(new Set([...e.principal, ...(e.concernes ?? [])]).size, e.principal.length + (e.concernes ?? []).length, key + " : un pays à la fois principal et concerné");
    assert.ok(Number.isInteger(e.lot), key + " : lot d'audit requis");
  }
});

test("chaque publication cataloguée existe et est en ligne", () => {
  for (const slug of Object.keys(pays.publications)) assert.ok(live.has(slug), "publication absente ou retirée : " + slug);
});

test("cas de recette : RDC, France, multi-pays, sujet UE, pays sans article", () => {
  const has = (code) => Object.values(pays.publications).some((e) => [...e.principal, ...(e.concernes ?? []), e.juridiction].includes(code));
  assert.ok(has("CD"), "RDC");
  assert.ok(has("FR"), "France");
  assert.ok(Object.values(pays.publications).some((e) => e.principal.length + (e.concernes ?? []).length >= 2), "multi-pays");
  assert.ok(has("EU"), "sujet UE");
  assert.ok(!has("PE"), "un pays sans article (Pérou) reste sans résultat");
  assert.equal(pays.regions.EU.members.length, 27);
});

test("fond de carte : léger, attribué, petits territoires sélectionnables", () => {
  assert.ok(readFileSync("public/carte/monde.json").length < 200_000);
  assert.match(monde.attribution, /Natural Earth/);
  for (const c of ["FR", "CD", "SG", "MT"]) assert.ok(monde.countries.some((x) => x.id === c), c);
  assert.ok(monde.countries.find((x) => x.id === "SG").small, "Singapour en point");
  assert.equal(monde.countries.find((x) => x.id === "CD").name, "République démocratique du Congo");
});
