import { describe, expect, it } from "vitest";
import {
  compareForMetric,
  pickRecordHolder,
  rankCatches,
  summarisePersonalStats,
  type RankableCatch,
  type SpeciesProgress,
} from "@/server/services/records";

/**
 * Ranking rules, tested without a database.
 *
 * These functions define the tie-break the SQL `orderBy` clauses mirror, so a
 * change here that is not mirrored in `rankingSpecs` will show up as a mismatch
 * between these tests and the integration tests in tests/integration/records.
 */

function entry(
  id: string,
  lengthMm: number | null,
  weightG: number | null,
  createdAt: string,
): RankableCatch {
  return { id, lengthMm, weightG, createdAt: new Date(createdAt) };
}

describe("rankCatches", () => {
  it("orders by the metric, largest first", () => {
    const catches = [
      entry("a", 900, null, "2026-01-01"),
      entry("b", 1120, null, "2026-01-01"),
      entry("c", 1060, null, "2026-01-01"),
    ];
    expect(rankCatches("length", catches).map((c) => c.id)).toEqual(["b", "c", "a"]);
  });

  it("excludes catches that have no value for the metric", () => {
    const catches = [
      entry("measured", 900, null, "2026-01-01"),
      entry("unmeasured", null, 5000, "2026-01-01"),
    ];
    expect(rankCatches("length", catches).map((c) => c.id)).toEqual(["measured"]);
    expect(rankCatches("weight", catches).map((c) => c.id)).toEqual(["unmeasured"]);
  });

  it("treats a missing value as absent, never as zero", () => {
    const catches = [entry("none", null, null, "2026-01-01"), entry("tiny", 1, null, "2026-01-02")];
    const ranked = rankCatches("length", catches);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.id).toBe("tiny");
  });

  it("breaks ties in favour of the catch documented first", () => {
    const catches = [
      entry("later", 1000, null, "2026-05-02T10:00:00Z"),
      entry("earlier", 1000, null, "2026-05-01T10:00:00Z"),
    ];
    expect(rankCatches("length", catches).map((c) => c.id)).toEqual(["earlier", "later"]);
  });

  it("falls back to id so the order is total and stable", () => {
    const sameInstant = "2026-05-01T10:00:00Z";
    const catches = [
      entry("b", 1000, null, sameInstant),
      entry("a", 1000, null, sameInstant),
    ];
    expect(rankCatches("length", catches).map((c) => c.id)).toEqual(["a", "b"]);
    // Sorting the reversed input must produce the identical ranking.
    expect(rankCatches("length", [...catches].reverse()).map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("ranks weight independently of length", () => {
    const catches = [
      entry("long-and-light", 1200, 4000, "2026-01-01"),
      entry("short-and-heavy", 800, 14000, "2026-01-01"),
    ];
    expect(rankCatches("length", catches)[0]?.id).toBe("long-and-light");
    expect(rankCatches("weight", catches)[0]?.id).toBe("short-and-heavy");
  });

  it("does not mutate its input", () => {
    const catches = [entry("a", 100, null, "2026-01-01"), entry("b", 900, null, "2026-01-01")];
    const before = catches.map((c) => c.id);
    rankCatches("length", catches);
    expect(catches.map((c) => c.id)).toEqual(before);
  });
});

describe("compareForMetric", () => {
  it("sorts catches without the metric to the end", () => {
    const withValue = entry("a", 500, null, "2026-01-01");
    const without = entry("b", null, null, "2026-01-01");
    expect(compareForMetric("length", withValue, without)).toBeLessThan(0);
    expect(compareForMetric("length", without, withValue)).toBeGreaterThan(0);
    expect(compareForMetric("length", without, without)).toBe(0);
  });
});

describe("pickRecordHolder", () => {
  it("returns null when nobody has the metric", () => {
    expect(pickRecordHolder("weight", [entry("a", 900, null, "2026-01-01")])).toBeNull();
    expect(pickRecordHolder("length", [])).toBeNull();
  });

  it("returns the largest catch", () => {
    const catches = [
      entry("a", null, 8400, "2026-01-01"),
      entry("b", null, 14200, "2026-01-01"),
    ];
    expect(pickRecordHolder("weight", catches)?.id).toBe("b");
  });
});

describe("summarisePersonalStats", () => {
  function progress(entries: SpeciesProgress[]): Map<string, SpeciesProgress> {
    return new Map(entries.map((e) => [e.speciesId, e]));
  }

  it("totals catches and counts distinct species", () => {
    const stats = summarisePersonalStats(
      progress([
        { speciesId: "pike", catchCount: 3, bestLengthMm: 1120, bestWeightG: 9000 },
        { speciesId: "trout", catchCount: 2, bestLengthMm: 420, bestWeightG: 1200 },
      ]),
    );
    expect(stats.totalCatches).toBe(5);
    expect(stats.speciesCaught).toBe(2);
    expect(stats.bestLength).toEqual({ mm: 1120, speciesId: "pike" });
    expect(stats.bestWeight).toEqual({ g: 9000, speciesId: "pike" });
  });

  it("reports the overall best across different species", () => {
    const stats = summarisePersonalStats(
      progress([
        { speciesId: "pike", catchCount: 1, bestLengthMm: 1120, bestWeightG: 9000 },
        { speciesId: "carp", catchCount: 1, bestLengthMm: 700, bestWeightG: 18000 },
      ]),
    );
    expect(stats.bestLength?.speciesId).toBe("pike");
    expect(stats.bestWeight?.speciesId).toBe("carp");
  });

  it("returns null bests when nothing has been measured", () => {
    const stats = summarisePersonalStats(
      progress([{ speciesId: "pike", catchCount: 2, bestLengthMm: null, bestWeightG: null }]),
    );
    expect(stats.totalCatches).toBe(2);
    expect(stats.bestLength).toBeNull();
    expect(stats.bestWeight).toBeNull();
  });

  it("is empty for an angler with no catches", () => {
    const stats = summarisePersonalStats(new Map());
    expect(stats).toEqual({
      totalCatches: 0,
      speciesCaught: 0,
      bestLength: null,
      bestWeight: null,
    });
  });
});
