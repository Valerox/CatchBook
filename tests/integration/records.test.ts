import { beforeEach, describe, expect, it } from "vitest";
import {
  compareCatchToCommunity,
  countTop10Placements,
  getAllCommunityRecords,
  getCommunityRecords,
  getSpeciesLeaderboard,
  getSpeciesProgress,
} from "@/server/services/records";
import { deleteCatch } from "@/server/services/catches";
import { prisma } from "@/lib/db";
import { makeCatch, makeUser, resetData, speciesId } from "../helpers";

/**
 * Record derivation against the real database.
 *
 * The point of these tests is that records are *derived*, never stored: after a
 * delete or an edit the answer has to change on its own, with no reconciliation
 * step to forget.
 */
describe("community records", () => {
  let pike: string;
  let trout: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
    trout = await speciesId("bachforelle");
  });

  it("reports no record for a species nobody has caught", async () => {
    const records = await getCommunityRecords("length");
    expect(records.get(pike)).toBeUndefined();
  });

  it("names the angler holding the biggest catch", async () => {
    const anna = await makeUser("Anna Fischer");
    const max = await makeUser("Max Mustermann");
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });
    await makeCatch({ userId: max.id, speciesId: pike, lengthMm: 1120 });

    const record = (await getCommunityRecords("length")).get(pike);
    expect(record?.value).toBe(1120);
    expect(record?.anglerName).toBe("Max Mustermann");
  });

  it("keeps the length and weight records independent", async () => {
    const anna = await makeUser("Anna Fischer");
    const max = await makeUser("Max Mustermann");
    // Anna's fish is longer; Max's is heavier.
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120, weightG: 9000 });
    await makeCatch({ userId: max.id, speciesId: pike, lengthMm: 1000, weightG: 14200 });

    const { length, weight } = await getAllCommunityRecords();
    expect(length.get(pike)?.anglerName).toBe("Anna Fischer");
    expect(weight.get(pike)?.anglerName).toBe("Max Mustermann");
  });

  it("ignores catches that lack the measured value", async () => {
    const anna = await makeUser();
    // The longest fish has no weight, so it cannot hold the weight record.
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1200, weightG: null });
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: null, weightG: 8000 });

    const { length, weight } = await getAllCommunityRecords();
    expect(length.get(pike)?.value).toBe(1200);
    expect(weight.get(pike)?.value).toBe(8000);
  });

  it("awards a tie to the catch documented first", async () => {
    const first = await makeUser("First Angler");
    const second = await makeUser("Second Angler");
    await makeCatch({
      userId: second.id,
      speciesId: pike,
      lengthMm: 1000,
      createdAt: "2026-06-02T12:00:00.000Z",
    });
    await makeCatch({
      userId: first.id,
      speciesId: pike,
      lengthMm: 1000,
      createdAt: "2026-06-01T12:00:00.000Z",
    });

    const record = (await getCommunityRecords("length")).get(pike);
    expect(record?.anglerName).toBe("First Angler");
  });

  it("keeps records separate per species", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: anna.id, speciesId: trout, lengthMm: 420 });

    const records = await getCommunityRecords("length");
    expect(records.get(pike)?.value).toBe(1120);
    expect(records.get(trout)?.value).toBe(420);
  });

  it("promotes the next-biggest catch when the record holder deletes theirs", async () => {
    const anna = await makeUser("Anna Fischer");
    const max = await makeUser("Max Mustermann");
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });
    const recordCatch = await makeCatch({ userId: max.id, speciesId: pike, lengthMm: 1120 });

    expect((await getCommunityRecords("length")).get(pike)?.value).toBe(1120);

    await deleteCatch(recordCatch, max.id);

    const after = (await getCommunityRecords("length")).get(pike);
    expect(after?.value).toBe(960);
    expect(after?.anglerName).toBe("Anna Fischer");
  });

  it("drops the record entirely when the last measured catch is deleted", async () => {
    const anna = await makeUser();
    const only = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });

    await deleteCatch(only, anna.id);

    expect((await getCommunityRecords("length")).get(pike)).toBeUndefined();
  });

  it("removes a record when its measurement is cleared by an edit", async () => {
    const anna = await makeUser();
    const id = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120, weightG: 9000 });

    await prisma.catch.update({ where: { id }, data: { lengthMm: null } });

    const { length, weight } = await getAllCommunityRecords();
    expect(length.get(pike)).toBeUndefined();
    expect(weight.get(pike)?.value).toBe(9000);
  });

  it("removes a deleted user's catches from the records", async () => {
    const anna = await makeUser("Anna Fischer");
    const leaving = await makeUser("Leaving Angler");
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });
    await makeCatch({ userId: leaving.id, speciesId: pike, lengthMm: 1120 });

    await prisma.user.delete({ where: { id: leaving.id } });

    const record = (await getCommunityRecords("length")).get(pike);
    expect(record?.value).toBe(960);
    expect(record?.anglerName).toBe("Anna Fischer");
  });
});

describe("species leaderboards", () => {
  let pike: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
  });

  it("returns at most ten entries, largest first", async () => {
    const anna = await makeUser();
    for (let i = 1; i <= 14; i += 1) {
      await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 500 + i * 10 });
    }

    const top = await getSpeciesLeaderboard(pike, "length");
    expect(top).toHaveLength(10);
    expect(top[0]?.value).toBe(640);
    expect(top[9]?.value).toBe(550);
    // Strictly descending.
    expect(top.map((e) => e.value)).toEqual([...top.map((e) => e.value)].sort((a, b) => b - a));
  });

  it("omits catches without the measured value", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 900, weightG: null });
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 800, weightG: 5000 });

    const byWeight = await getSpeciesLeaderboard(pike, "weight");
    expect(byWeight).toHaveLength(1);
    expect(byWeight[0]?.value).toBe(5000);
  });

  it("lists several catches by the same angler", async () => {
    const anna = await makeUser("Anna Fischer");
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1000 });

    const top = await getSpeciesLeaderboard(pike, "length");
    expect(top.map((e) => e.anglerName)).toEqual(["Anna Fischer", "Anna Fischer"]);
  });

  it("re-ranks automatically after a deletion", async () => {
    const anna = await makeUser();
    const top1 = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1000 });

    await deleteCatch(top1, anna.id);

    const top = await getSpeciesLeaderboard(pike, "length");
    expect(top.map((e) => e.value)).toEqual([1000]);
  });

  it("never exposes private fields", async () => {
    const anna = await makeUser();
    await makeCatch({
      userId: anna.id,
      speciesId: pike,
      lengthMm: 1120,
      location: "Chiemsee Nordufer",
      privateNote: "Secret spot",
    });

    const [entry] = await getSpeciesLeaderboard(pike, "length");
    const serialised = JSON.stringify(entry);
    expect(serialised).not.toContain("Chiemsee");
    expect(serialised).not.toContain("Secret spot");
    expect(serialised).not.toContain("@example.com");
  });
});

describe("personal progress", () => {
  let pike: string;
  let trout: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
    trout = await speciesId("bachforelle");
  });

  it("is empty for a new angler", async () => {
    const anna = await makeUser();
    expect((await getSpeciesProgress(anna.id)).size).toBe(0);
  });

  it("counts catches and keeps the best of each measurement", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960, weightG: 8400 });
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120, weightG: 7000 });

    const entry = (await getSpeciesProgress(anna.id)).get(pike);
    expect(entry).toMatchObject({ catchCount: 2, bestLengthMm: 1120, bestWeightG: 8400 });
  });

  it("counts a catch with no measurements towards the species total", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: trout, lengthMm: null, weightG: null });

    const entry = (await getSpeciesProgress(anna.id)).get(trout);
    expect(entry).toMatchObject({ catchCount: 1, bestLengthMm: null, bestWeightG: null });
  });

  it("never mixes one angler's progress into another's", async () => {
    const anna = await makeUser();
    const max = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: max.id, speciesId: pike, lengthMm: 800 });

    expect((await getSpeciesProgress(anna.id)).get(pike)?.bestLengthMm).toBe(1120);
    expect((await getSpeciesProgress(max.id)).get(pike)?.bestLengthMm).toBe(800);
  });

  it("recalculates after the personal best is deleted", async () => {
    const anna = await makeUser();
    const best = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });

    await deleteCatch(best, anna.id);

    const entry = (await getSpeciesProgress(anna.id)).get(pike);
    expect(entry).toMatchObject({ catchCount: 1, bestLengthMm: 960 });
  });
});

describe("community comparison", () => {
  let pike: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
  });

  /** Loads the stored catch and compares it, the way the detail page does. */
  async function compare(catchId: string, metric: "length" | "weight") {
    const row = await prisma.catch.findUniqueOrThrow({
      where: { id: catchId },
      select: { id: true, speciesId: true, createdAt: true, lengthMm: true, weightG: true },
    });
    return compareCatchToCommunity(row, metric);
  }

  it("returns nothing when the catch has no value for the metric", async () => {
    const anna = await makeUser();
    const id = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 900, weightG: null });
    expect(await compare(id, "weight")).toBeNull();
  });

  it("reports the record holder and marks the record itself", async () => {
    const anna = await makeUser("Anna Fischer");
    const best = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });

    const result = await compare(best, "length");
    expect(result).toMatchObject({
      recordValue: 1120,
      recordHolder: "Anna Fischer",
      holdsRecord: true,
      rank: 1,
      percentOfRecord: 100,
    });
  });

  it("ranks a catch behind the bigger ones", async () => {
    const anna = await makeUser("Anna Fischer");
    const max = await makeUser("Max Mustermann");
    await makeCatch({ userId: max.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: max.id, speciesId: pike, lengthMm: 1050 });
    const mine = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });

    const result = await compare(mine, "length");
    expect(result).toMatchObject({
      rank: 3,
      recordValue: 1120,
      recordHolder: "Max Mustermann",
      holdsRecord: false,
    });
    // 960 / 1120 = 85.7%
    expect(result?.percentOfRecord).toBe(86);
  });

  it("uses the same tie-break as the leaderboard", async () => {
    const first = await makeUser("First Angler");
    const second = await makeUser("Second Angler");
    await makeCatch({
      userId: first.id,
      speciesId: pike,
      lengthMm: 1000,
      createdAt: "2026-06-01T10:00:00.000Z",
    });
    const later = await makeCatch({
      userId: second.id,
      speciesId: pike,
      lengthMm: 1000,
      createdAt: "2026-06-02T10:00:00.000Z",
    });

    // Equal size, documented later: second place, and not the record holder.
    const result = await compare(later, "length");
    expect(result).toMatchObject({ rank: 2, holdsRecord: false, percentOfRecord: 100 });

    // And the rank agrees with the actual leaderboard position.
    const board = await getSpeciesLeaderboard(pike, "length");
    expect(board[1]?.catchId).toBe(later);
  });

  it("ignores catches of other species when ranking", async () => {
    const trout = await speciesId("bachforelle");
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: trout, lengthMm: 2000 });
    const mine = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 900 });

    expect(await compare(mine, "length")).toMatchObject({ rank: 1, holdsRecord: true });
  });
});

describe("top-10 placements", () => {
  let pike: string;
  let trout: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
    trout = await speciesId("bachforelle");
  });

  it("is zero for an angler with no catches", async () => {
    const anna = await makeUser();
    expect(await countTop10Placements(anna.id)).toBe(0);
  });

  it("counts a species once even when the angler places by both metrics", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120, weightG: 9000 });
    expect(await countTop10Placements(anna.id)).toBe(1);
  });

  it("counts each species the angler places in", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 1120 });
    await makeCatch({ userId: anna.id, speciesId: trout, weightG: 1200 });
    expect(await countTop10Placements(anna.id)).toBe(2);
  });

  it("excludes a species where the angler is pushed out of the top 10", async () => {
    const anna = await makeUser();
    const rivals = await Promise.all(Array.from({ length: 10 }, () => makeUser()));
    // Ten bigger catches by other anglers fill every slot.
    for (const [index, rival] of rivals.entries()) {
      await makeCatch({ userId: rival.id, speciesId: pike, lengthMm: 1200 + index });
    }
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 500 });

    expect(await countTop10Placements(anna.id)).toBe(0);
  });

  it("counts a catch with no measurements out of the rankings", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: null, weightG: null });
    expect(await countTop10Placements(anna.id)).toBe(0);
  });
});
