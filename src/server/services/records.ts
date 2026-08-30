import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Record derivation.
 *
 * Records are never stored. Every personal best, community record and top-10 row
 * is computed from the `Catch` table on read. That is what makes deletion correct
 * for free: remove a record catch and the next-biggest simply becomes the answer,
 * with no reconciliation step that could be missed and no stale row left behind.
 *
 * Two rules apply everywhere:
 *  - A catch without a length can never appear in a length ranking; likewise for
 *    weight. `null` is "not measured", not "zero".
 *  - Ties are broken by the earlier `createdAt`, then by `id`. The first angler to
 *    document a given size keeps the higher rank, and the order is total, so the
 *    same input always produces the same leaderboard.
 */

export type Metric = "length" | "weight";

/**
 * The single source of truth for ranking order.
 *
 * `orderBy` is what the database sorts by; `compare` is the identical rule applied
 * in TypeScript when candidates are picked in memory. Change one and you must
 * change the other — `tests/unit/records.test.ts` pins the behaviour.
 */
interface RankingSpec {
  readonly field: "lengthMm" | "weightG";
  readonly orderBy: Prisma.CatchOrderByWithRelationInput[];
}

export const rankingSpecs: Record<Metric, RankingSpec> = {
  length: {
    field: "lengthMm",
    orderBy: [{ lengthMm: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  },
  weight: {
    field: "weightG",
    orderBy: [{ weightG: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  },
};

/** Minimal shape the pure ranking helpers need. */
export interface RankableCatch {
  id: string;
  createdAt: Date;
  lengthMm: number | null;
  weightG: number | null;
}

/**
 * Pure comparator matching `rankingSpecs[metric].orderBy`. Catches whose metric is
 * null are sorted last and must be filtered out before display.
 */
export function compareForMetric<T extends RankableCatch>(
  metric: Metric,
  a: T,
  b: T,
): number {
  const field = rankingSpecs[metric].field;
  const aValue = a[field];
  const bValue = b[field];

  if (aValue === null && bValue === null) return 0;
  if (aValue === null) return 1;
  if (bValue === null) return -1;
  if (aValue !== bValue) return bValue - aValue; // bigger first

  const byCreated = a.createdAt.getTime() - b.createdAt.getTime();
  if (byCreated !== 0) return byCreated; // earlier submission wins the tie
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Sorts candidates into leaderboard order, dropping ones without the metric. */
export function rankCatches<T extends RankableCatch>(metric: Metric, catches: T[]): T[] {
  const field = rankingSpecs[metric].field;
  return catches
    .filter((entry) => entry[field] !== null)
    .sort((a, b) => compareForMetric(metric, a, b));
}

/** The record holder among candidates, or null when nobody has the metric. */
export function pickRecordHolder<T extends RankableCatch>(
  metric: Metric,
  catches: T[],
): T | null {
  return rankCatches(metric, catches)[0] ?? null;
}

// ---------------------------------------------------------------------------
// Personal records
// ---------------------------------------------------------------------------

export interface SpeciesProgress {
  speciesId: string;
  catchCount: number;
  bestLengthMm: number | null;
  bestWeightG: number | null;
}

/**
 * Per-species progress for one angler, keyed by species id. A single grouped
 * query — the dashboard renders every species from this map plus the species
 * list, so the grid costs two queries regardless of how many species exist.
 */
export async function getSpeciesProgress(
  userId: string,
): Promise<Map<string, SpeciesProgress>> {
  const rows = await prisma.catch.groupBy({
    by: ["speciesId"],
    where: { userId },
    _count: { _all: true },
    _max: { lengthMm: true, weightG: true },
  });

  return new Map(
    rows.map((row) => [
      row.speciesId,
      {
        speciesId: row.speciesId,
        catchCount: row._count._all,
        bestLengthMm: row._max.lengthMm,
        bestWeightG: row._max.weightG,
      },
    ]),
  );
}

export interface PersonalStats {
  totalCatches: number;
  speciesCaught: number;
  bestLength: { mm: number; speciesId: string } | null;
  bestWeight: { g: number; speciesId: string } | null;
}

/** Headline dashboard numbers, derived from the same progress map. */
export function summarisePersonalStats(
  progress: Map<string, SpeciesProgress>,
): PersonalStats {
  let totalCatches = 0;
  let bestLength: PersonalStats["bestLength"] = null;
  let bestWeight: PersonalStats["bestWeight"] = null;

  for (const entry of progress.values()) {
    totalCatches += entry.catchCount;
    if (entry.bestLengthMm !== null && (!bestLength || entry.bestLengthMm > bestLength.mm)) {
      bestLength = { mm: entry.bestLengthMm, speciesId: entry.speciesId };
    }
    if (entry.bestWeightG !== null && (!bestWeight || entry.bestWeightG > bestWeight.g)) {
      bestWeight = { g: entry.bestWeightG, speciesId: entry.speciesId };
    }
  }

  return {
    totalCatches,
    speciesCaught: progress.size,
    bestLength,
    bestWeight,
  };
}

// ---------------------------------------------------------------------------
// Community records
// ---------------------------------------------------------------------------

/**
 * A public leaderboard row. Deliberately narrow: it carries the angler's display
 * name and nothing else about them, and never the private location or note.
 */
export interface RecordEntry {
  catchId: string;
  speciesId: string;
  value: number;
  caughtAt: Date;
  anglerName: string;
}

/** Columns that are safe to read for public views. */
const publicCatchSelect = {
  id: true,
  speciesId: true,
  createdAt: true,
  caughtAt: true,
  lengthMm: true,
  weightG: true,
  user: { select: { displayName: true } },
} satisfies Prisma.CatchSelect;

type PublicCatchRow = Prisma.CatchGetPayload<{ select: typeof publicCatchSelect }>;

function toRecordEntry(metric: Metric, row: PublicCatchRow): RecordEntry {
  const value = row[rankingSpecs[metric].field];
  if (value === null) {
    throw new Error("toRecordEntry called with a catch that has no value for the metric");
  }
  return {
    catchId: row.id,
    speciesId: row.speciesId,
    value,
    caughtAt: row.caughtAt,
    anglerName: row.user.displayName,
  };
}

/**
 * The community record per species for one metric, for every species at once.
 *
 * Two queries regardless of species count: one grouped query for the maximum
 * value per species, one lookup of the catches sitting on those maxima. The
 * in-memory step only resolves ties, using the same rule as the database.
 */
export async function getCommunityRecords(
  metric: Metric,
): Promise<Map<string, RecordEntry>> {
  const field = rankingSpecs[metric].field;

  // Both maxima are requested so the result type stays concrete; asking for one
  // via a computed key would widen `_max` to a union and cost more than the
  // second MAX() ever does.
  const maxima = await prisma.catch.groupBy({
    by: ["speciesId"],
    where: metric === "length" ? { lengthMm: { not: null } } : { weightG: { not: null } },
    _max: { lengthMm: true, weightG: true },
  });

  const candidates = maxima
    .map((row) => ({ speciesId: row.speciesId, value: row._max[field] }))
    .filter((row): row is { speciesId: string; value: number } => row.value !== null);

  if (candidates.length === 0) return new Map();

  const rows = await prisma.catch.findMany({
    where: {
      OR: candidates.map(({ speciesId, value }) =>
        metric === "length"
          ? { speciesId, lengthMm: value }
          : { speciesId, weightG: value },
      ),
    },
    select: publicCatchSelect,
    orderBy: rankingSpecs[metric].orderBy,
  });

  // `rows` is already in ranking order, so the first row seen per species wins.
  const records = new Map<string, RecordEntry>();
  for (const row of rows) {
    if (!records.has(row.speciesId)) {
      records.set(row.speciesId, toRecordEntry(metric, row));
    }
  }
  return records;
}

/** Community records for both metrics, in the two-query-per-metric shape above. */
export async function getAllCommunityRecords(): Promise<{
  length: Map<string, RecordEntry>;
  weight: Map<string, RecordEntry>;
}> {
  const [length, weight] = await Promise.all([
    getCommunityRecords("length"),
    getCommunityRecords("weight"),
  ]);
  return { length, weight };
}

/**
 * The community top N for one species and metric.
 *
 * Every documented catch is a candidate in its own right — an angler holding
 * several of the top slots is a true statement about the biggest fish, which is
 * what this leaderboard reports.
 */
export async function getSpeciesLeaderboard(
  speciesId: string,
  metric: Metric,
  limit = 10,
): Promise<RecordEntry[]> {
  const field = rankingSpecs[metric].field;

  const rows = await prisma.catch.findMany({
    where:
      metric === "length"
        ? { speciesId, lengthMm: { not: null } }
        : { speciesId, weightG: { not: null } },
    select: publicCatchSelect,
    orderBy: rankingSpecs[metric].orderBy,
    take: limit,
  });

  return rows.map((row) => toRecordEntry(metric, row));
}

export interface SpeciesLeaderboards {
  length: RecordEntry[];
  weight: RecordEntry[];
}

export async function getSpeciesLeaderboards(
  speciesId: string,
  limit = 10,
): Promise<SpeciesLeaderboards> {
  const [length, weight] = await Promise.all([
    getSpeciesLeaderboard(speciesId, "length", limit),
    getSpeciesLeaderboard(speciesId, "weight", limit),
  ]);
  return { length, weight };
}

/** Total documented catches and participating anglers, for the landing page. */
export async function getCommunityTotals(): Promise<{
  catches: number;
  anglers: number;
}> {
  const [catches, anglers] = await Promise.all([
    prisma.catch.count(),
    prisma.user.count(),
  ]);
  return { catches, anglers };
}

// ---------------------------------------------------------------------------
// Comparisons shown to a signed-in angler
// ---------------------------------------------------------------------------

/**
 * How many species the angler holds a top-`limit` placement in, counting a
 * species once whether the placement is by length, by weight or both.
 *
 * One pair of indexed `LIMIT 10` queries per species the angler has caught. That
 * is bounded by the size of the catalogue (tens of rows), not by the number of
 * catches, so it stays cheap; a catalogue of thousands would want a single
 * windowed query instead.
 */
export async function countTop10Placements(userId: string, limit = 10): Promise<number> {
  const speciesRows = await prisma.catch.findMany({
    where: { userId },
    select: { speciesId: true },
    distinct: ["speciesId"],
  });

  const results = await Promise.all(
    speciesRows.map(async ({ speciesId }) => {
      const [byLength, byWeight] = await Promise.all([
        prisma.catch.findMany({
          where: { speciesId, lengthMm: { not: null } },
          orderBy: rankingSpecs.length.orderBy,
          take: limit,
          select: { userId: true },
        }),
        prisma.catch.findMany({
          where: { speciesId, weightG: { not: null } },
          orderBy: rankingSpecs.weight.orderBy,
          take: limit,
          select: { userId: true },
        }),
      ]);
      return (
        byLength.some((row) => row.userId === userId) ||
        byWeight.some((row) => row.userId === userId)
      );
    }),
  );

  return results.filter(Boolean).length;
}

export interface CommunityComparison {
  metric: Metric;
  /** The community record for this species and metric. */
  recordValue: number;
  recordHolder: string;
  /** True when the catch being compared *is* the record. */
  holdsRecord: boolean;
  value: number;
  /** 1-based position of this catch in the community ranking. */
  rank: number;
  /** Value as a percentage of the record, rounded. 100 when it is the record. */
  percentOfRecord: number;
}

/**
 * Places one catch against the whole community for a metric: the record, who
 * holds it, and where this catch ranks.
 *
 * The rank counts catches that sort strictly ahead under the same rule the
 * leaderboards use — bigger first, then earlier `createdAt`, then `id` — so a
 * catch's rank here always agrees with its position in the top 10.
 */
export async function compareCatchToCommunity(
  entry: { id: string; speciesId: string; createdAt: Date; lengthMm: number | null; weightG: number | null },
  metric: Metric,
): Promise<CommunityComparison | null> {
  const field = rankingSpecs[metric].field;
  const value = entry[field];
  if (value === null) return null;

  const record = (await getCommunityRecords(metric)).get(entry.speciesId);
  if (!record) return null;

  const ahead = await prisma.catch.count({
    where: {
      speciesId: entry.speciesId,
      OR: [
        metric === "length" ? { lengthMm: { gt: value } } : { weightG: { gt: value } },
        {
          ...(metric === "length" ? { lengthMm: value } : { weightG: value }),
          OR: [
            { createdAt: { lt: entry.createdAt } },
            { createdAt: entry.createdAt, id: { lt: entry.id } },
          ],
        },
      ],
    },
  });

  return {
    metric,
    recordValue: record.value,
    recordHolder: record.anglerName,
    holdsRecord: record.catchId === entry.id,
    value,
    rank: ahead + 1,
    percentOfRecord:
      record.value === 0 ? 0 : Math.round((value / record.value) * 100),
  };
}
