import { prisma } from "@/lib/db";
import type { Locale } from "@/i18n/config";
import { getCommunityRecords, getCommunityTotals } from "@/server/services/records";
import { countActiveSpecies } from "@/server/services/species";

/**
 * The handful of live numbers shown on the landing and auth screens.
 *
 * They are real values, not decoration: a brand-new installation honestly shows
 * zero catches rather than an invented figure.
 */
export interface Highlights {
  speciesCount: number;
  catchCount: number;
  anglerCount: number;
  /** The single biggest documented length across all species, if there is one. */
  topLength: { mm: number; speciesName: string } | null;
}

export async function getHighlights(locale: Locale): Promise<Highlights> {
  const [speciesCount, totals, lengthRecords] = await Promise.all([
    countActiveSpecies(),
    getCommunityTotals(),
    getCommunityRecords("length"),
  ]);

  let best: { mm: number; speciesId: string } | null = null;
  for (const [speciesId, entry] of lengthRecords) {
    if (!best || entry.value > best.mm) best = { mm: entry.value, speciesId };
  }

  let topLength: Highlights["topLength"] = null;
  if (best) {
    const species = await prisma.fishSpecies.findUnique({
      where: { id: best.speciesId },
      select: { nameDe: true, nameEn: true },
    });
    if (species) {
      topLength = {
        mm: best.mm,
        speciesName: locale === "de" ? species.nameDe : species.nameEn,
      };
    }
  }

  return {
    speciesCount,
    catchCount: totals.catches,
    anglerCount: totals.anglers,
    topLength,
  };
}
