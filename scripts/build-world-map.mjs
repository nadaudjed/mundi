#!/usr/bin/env node
/**
 * Fond de carte du monde de MUNDI (#146, Atlas) : fichier statique léger, chargé seulement sur /carte/.
 *
 * Source : Natural Earth via le paquet world-atlas (domaine public), projection Equal Earth.
 * - pays de l'échelle 1:110 M en tracés SVG simplifiés ;
 * - pays et territoires absents à cette échelle (Singapour, Malte, îles…) : un point à leur centroïde
 *   au 1:50 M, pour qu'ils restent sélectionnables.
 * Frontières : celles de Natural Earth (convention de fait, sans prise de position de MUNDI).
 * Noms français et codes ISO 3166-1 alpha-2 : i18n-iso-countries.
 *
 * Génération ponctuelle (dépendances non installées par défaut) :
 *   npm i --no-save world-atlas@2 topojson-client d3-geo i18n-iso-countries && node scripts/build-world-map.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoEqualEarth, geoPath, geoCentroid, geoArea } from "d3-geo";
import { feature } from "topojson-client";
import countries from "i18n-iso-countries";

const require = createRequire(import.meta.url);
const fr = require("i18n-iso-countries/langs/fr.json");
countries.registerLocale(fr);
const topo = (n) => JSON.parse(readFileSync(require.resolve(`world-atlas/countries-${n}.json`), "utf8"));

const W = 1000, H = 520;
const projection = geoEqualEarth().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" });
const path = geoPath(projection).digits(1);

// Noms courts usuels en français (la norme ISO donne parfois une forme longue).
const SHORT = {
  CD: "République démocratique du Congo", CG: "Congo", US: "États-Unis", GB: "Royaume-Uni", RU: "Russie",
  KR: "Corée du Sud", KP: "Corée du Nord", IR: "Iran", SY: "Syrie", VN: "Viêt Nam", LA: "Laos", BO: "Bolivie",
  VE: "Venezuela", TZ: "Tanzanie", MD: "Moldavie", MK: "Macédoine du Nord", CZ: "Tchéquie", TW: "Taïwan",
  PS: "Palestine", FM: "Micronésie", VA: "Vatican", BN: "Brunei", CI: "Côte d'Ivoire", XK: "Kosovo",
};
const nameOf = (a2) => SHORT[a2] ?? countries.getName(a2, "fr", { select: "official" }) ?? a2;
const alpha2 = (id) => (id === "-99" ? null : countries.numericToAlpha2(String(id).padStart(3, "0")));

const out = new Map();
const small = feature(topo("110m"), topo("110m").objects.countries).features;
for (const f of small) {
  // Natural Earth sans code numérique : Kosovo, Chypre du Nord, Somaliland… On garde le Kosovo (XK).
  const a2 = alpha2(f.id) ?? (f.properties.name === "Kosovo" ? "XK" : null);
  if (!a2) continue;
  const d = path(f);
  if (!d) continue;
  const prev = out.get(a2);
  out.set(a2, { id: a2, name: nameOf(a2), d: prev ? prev.d + d : d, c: projection(geoCentroid(f)).map((v) => Math.round(v * 10) / 10) });
}
const mid = feature(topo("50m"), topo("50m").objects.countries).features;
for (const f of mid) {
  const a2 = alpha2(f.id);
  if (!a2 || out.has(a2)) continue;
  const c = projection(geoCentroid(f));
  if (!c) continue;
  out.set(a2, { id: a2, name: nameOf(a2), c: c.map((v) => Math.round(v * 10) / 10), small: true, area: geoArea(f) });
}
const list = [...out.values()].map(({ area: _a, ...x }) => x).sort((a, b) => a.name.localeCompare(b.name, "fr"));
const data = {
  width: W, height: H,
  sphere: path({ type: "Sphere" }),
  attribution: "Fond de carte : Natural Earth (domaine public), via world-atlas. Frontières selon la convention de la source.",
  countries: list,
};
writeFileSync("public/carte/monde.json", JSON.stringify(data));
console.log(`public/carte/monde.json : ${list.length} pays (${list.filter((x) => x.small).length} en point), ${JSON.stringify(data).length} octets`);
