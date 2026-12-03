import monde from "@/public/carte/monde.json";
import { dossiers, dossierPath } from "./dossiers";
import { cataloguedCount, dossierCountries, geoStatus, immersionCountries, publicationCountries, regions, type CountryRole } from "./geo";
import { immersions, immersionPath } from "./immersions";
import { publicationKind, type PublicationKind } from "./publication-kind";
import { publicationPath } from "./publication-links";
import { feedPublications } from "./verified";

/**
 * Données serveur de la page Carte du monde (#146, Atlas). Seules les entrées cataloguées sont
 * transmises au navigateur (pas le catalogue complet) ; le fond de carte est un fichier statique
 * à part (public/carte/monde.json), chargé à la demande.
 */
export type AtlasItem = {
  href: string;
  title: string;
  kind: PublicationKind | "dossier" | "immersion";
  date: string;
  role: CountryRole;
};
export type AtlasData = {
  status: string;
  catalogued: number;
  total: number;
  names: Record<string, string>;
  regions: Record<string, { name: string; members: string[] }>;
  byCountry: Record<string, AtlasItem[]>;
};

const NAMES: Record<string, string> = Object.fromEntries((monde.countries as { id: string; name: string }[]).map((c) => [c.id, c.name]));

/** Nom français d'un pays ou d'une région (« EU » → Union européenne). */
export const countryName = (code: string) => regions[code]?.name ?? NAMES[code] ?? code;
export const countryNames = (codes: Iterable<string>) => Object.fromEntries([...new Set(codes)].map((c) => [c, countryName(c)]));

export function atlasData(): AtlasData {
  const byCountry: Record<string, AtlasItem[]> = {};
  const add = (codes: Map<string, CountryRole>, item: Omit<AtlasItem, "role">) => {
    for (const [code, role] of codes) (byCountry[code] ??= []).push({ ...item, role });
  };
  for (const p of feedPublications) {
    add(publicationCountries(p.slug), { href: publicationPath(p.slug), title: p.title, kind: publicationKind(p), date: p.publishedAt });
  }
  for (const d of dossiers) add(dossierCountries(d.id), { href: dossierPath(d.id), title: d.title, kind: "dossier", date: d.updatedAt });
  for (const s of immersions) add(immersionCountries(s.id), { href: immersionPath(s.id), title: s.title, kind: "immersion", date: s.publishedAt });
  for (const list of Object.values(byCountry)) list.sort((a, b) => b.date.localeCompare(a.date));
  return { status: geoStatus, catalogued: cataloguedCount(), total: feedPublications.length, names: NAMES, regions, byCountry };
}
