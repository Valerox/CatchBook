import { prisma } from "@/lib/db";
import type { Locale } from "@/i18n/config";

/**
 * Fish species are reference data: seeded, read constantly, and small enough that
 * a region's whole catalogue fits comfortably in memory. Adding a region means
 * inserting rows, not changing code.
 */

export interface SpeciesView {
  id: string;
  slug: string;
  name: string;
  nameDe: string;
  nameEn: string;
  scientificName: string;
  description: string;
  image: string;
  regionId: string;
  regionName: string;
  regionCode: string;
}

export interface RegionView {
  id: string;
  code: string;
  name: string;
}

const speciesSelect = {
  id: true,
  slug: true,
  nameDe: true,
  nameEn: true,
  scientificName: true,
  descriptionDe: true,
  descriptionEn: true,
  image: true,
  regionId: true,
  region: { select: { id: true, code: true, nameDe: true, nameEn: true } },
} as const;

type SpeciesRow = {
  id: string;
  slug: string;
  nameDe: string;
  nameEn: string;
  scientificName: string;
  descriptionDe: string;
  descriptionEn: string;
  image: string;
  regionId: string;
  region: { id: string; code: string; nameDe: string; nameEn: string };
};

/** Projects the per-language columns down to the locale being rendered. */
function toView(row: SpeciesRow, locale: Locale): SpeciesView {
  return {
    id: row.id,
    slug: row.slug,
    name: locale === "de" ? row.nameDe : row.nameEn,
    nameDe: row.nameDe,
    nameEn: row.nameEn,
    scientificName: row.scientificName,
    description: locale === "de" ? row.descriptionDe : row.descriptionEn,
    image: row.image,
    regionId: row.regionId,
    regionName: locale === "de" ? row.region.nameDe : row.region.nameEn,
    regionCode: row.region.code,
  };
}

/**
 * Normalised forms of a string for searching.
 *
 * German names can be typed three ways on a phone: with the umlaut ("Döbel"),
 * without it ("Dobel"), or transliterated ("Doebel"). Both spellings-without-
 * umlauts are produced, and a match against either counts — otherwise an angler
 * on a keyboard with no umlaut key cannot find half the catalogue.
 */
function searchKeys(value: string): [string, string] {
  const lower = value.toLowerCase();

  const transliterated = lower
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");

  // Strip combining marks so "asche" also matches "Äsche".
  const stripped = lower.normalize("NFD").replace(/\p{Diacritic}/gu, "");

  return [stripped, transliterated];
}

/** True when any normalised form of `haystack` contains any form of `needle`. */
function matches(haystack: string, needle: string): boolean {
  const candidates = searchKeys(haystack);
  return searchKeys(needle).some((term) =>
    candidates.some((candidate) => candidate.includes(term)),
  );
}

export interface SpeciesFilter {
  search?: string | undefined;
  regionCode?: string | undefined;
}

/**
 * All active species for a locale, optionally filtered.
 *
 * The region filter runs in the database; the text search runs in memory. That is
 * deliberate: matching across German, English and scientific names while ignoring
 * case and umlauts is not something SQLite's `LIKE` does correctly, and the
 * catalogue is bounded (tens of rows per region) rather than user-generated.
 */
export async function listSpecies(
  locale: Locale,
  filter: SpeciesFilter = {},
): Promise<SpeciesView[]> {
  const rows = await prisma.fishSpecies.findMany({
    where: {
      active: true,
      ...(filter.regionCode ? { region: { code: filter.regionCode } } : {}),
    },
    select: speciesSelect,
    orderBy: locale === "de" ? { nameDe: "asc" } : { nameEn: "asc" },
  });

  const views = rows.map((row) => toView(row, locale));
  const term = filter.search?.trim();
  if (!term) return views;

  return views.filter((species) =>
    [species.nameDe, species.nameEn, species.scientificName].some((candidate) =>
      matches(candidate, term),
    ),
  );
}

export async function getSpeciesBySlug(
  slug: string,
  locale: Locale,
): Promise<SpeciesView | null> {
  const row = await prisma.fishSpecies.findUnique({
    where: { slug },
    select: speciesSelect,
  });
  if (!row) return null;
  return toView(row, locale);
}

/** Every species slug, for `generateStaticParams` and the sitemap. */
export async function listSpeciesSlugs(): Promise<string[]> {
  const rows = await prisma.fishSpecies.findMany({
    where: { active: true },
    select: { slug: true },
  });
  return rows.map((row) => row.slug);
}

export async function listRegions(locale: Locale): Promise<RegionView[]> {
  const rows = await prisma.region.findMany({ orderBy: { code: "asc" } });
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: locale === "de" ? row.nameDe : row.nameEn,
  }));
}

export async function countActiveSpecies(): Promise<number> {
  return prisma.fishSpecies.count({ where: { active: true } });
}
