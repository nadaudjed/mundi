import paysData from "@/content/pays.json";

/**
 * Index géographique éditorial (#146, Atlas) : à quels pays se rattache une publication.
 * - principal : le pays dont parle le sujet ; concernés : directement touchés par le fait ;
 * - juridiction : l'autorité dont le texte ou la décision s'applique (UE, FR…), distincte du pays ;
 * - « EU » est une région (Union européenne), jamais déduite des pays membres.
 * Le rattachement est fait à la main, par lots audités (content/pays.json) : jamais déduit de la
 * langue, de l'adresse de la source ni d'une simple mention. Tant que le catalogue est incomplet,
 * les résultats par pays sont partiels et l'interface le dit.
 */
export type CountryLink = { principal: string[]; concernes?: string[]; juridiction?: string; lot?: number };
export type CountryRole = "principal" | "concerne" | "juridiction";

type PaysFile = {
  statut: string;
  regions: Record<string, { name: string; members: string[] }>;
  publications: Record<string, CountryLink>;
  dossiers?: Record<string, CountryLink>;
  immersions?: Record<string, CountryLink>;
};
const file = paysData as PaysFile;

export const geoStatus = file.statut;
export const regions = file.regions;
export const isRegion = (code: string) => code in regions;

const CODE = /^[A-Z]{2}$/;
/** Code de pays ou de région accepté dans une adresse (?pays=CD), sinon null. */
export function normalizeCountryCode(raw: string | null | undefined): string | null {
  const c = String(raw ?? "").trim().toUpperCase();
  return CODE.test(c) ? c : null;
}

/** Tous les codes d'une entrée, avec le rôle le plus fort pour chacun. */
export function codesOf(link: CountryLink | undefined): Map<string, CountryRole> {
  const out = new Map<string, CountryRole>();
  if (!link) return out;
  for (const c of link.principal) out.set(c, "principal");
  for (const c of link.concernes ?? []) if (!out.has(c)) out.set(c, "concerne");
  if (link.juridiction && !out.has(link.juridiction)) out.set(link.juridiction, "juridiction");
  return out;
}

export const publicationCountries = (slug: string) => codesOf(file.publications[slug]);
export const dossierCountries = (id: string) => codesOf(file.dossiers?.[id]);
export const immersionCountries = (id: string) => codesOf(file.immersions?.[id]);

/** Index compact pour Explorer : slug → codes (pays, régions, juridiction). */
export function publicationCountryIndex(): Record<string, string[]> {
  return Object.fromEntries(Object.entries(file.publications).map(([slug, link]) => [slug, [...codesOf(link).keys()]]));
}
export function dossierCountryIndex(): Record<string, string[]> {
  return Object.fromEntries(Object.entries(file.dossiers ?? {}).map(([id, link]) => [id, [...codesOf(link).keys()]]));
}
/** Nombre de publications cataloguées (pour signaler un catalogue partiel). */
export const cataloguedCount = () => Object.keys(file.publications).length;
