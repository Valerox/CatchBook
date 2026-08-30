import { describe, expect, it } from "vitest";
import { listRegions, listSpecies, listSpeciesSlugs } from "@/server/services/species";
import { prisma } from "@/lib/db";

/** Names, for terse assertions. */
async function search(term: string): Promise<string[]> {
  const results = await listSpecies("de", { search: term });
  return results.map((s) => s.slug);
}

describe("species catalogue", () => {
  it("returns the seeded Bavarian species", async () => {
    const species = await listSpecies("de");
    expect(species.length).toBeGreaterThanOrEqual(15);
    expect(species.map((s) => s.slug)).toEqual(
      expect.arrayContaining([
        "hecht", "zander", "wels", "flussbarsch", "karpfen", "schleie", "aal",
        "bachforelle", "regenbogenforelle", "aesche", "huchen", "barbe", "nase",
        "doebel", "rapfen",
      ]),
    );
  });

  it("projects names and descriptions into the requested locale", async () => {
    const [de] = await listSpecies("de", { search: "hecht" });
    const [en] = await listSpecies("en", { search: "pike" });

    expect(de?.name).toBe("Hecht");
    expect(en?.name).toBe("Northern pike");
    expect(de?.regionName).toBe("Bayern");
    expect(en?.regionName).toBe("Bavaria");
    // Both keep the other language available for the subtitle.
    expect(de?.nameEn).toBe("Northern pike");
    expect(de?.description).not.toBe(en?.description);
  });

  it("hides inactive species", async () => {
    const id = (await prisma.fishSpecies.findUniqueOrThrow({ where: { slug: "nase" } })).id;
    await prisma.fishSpecies.update({ where: { id }, data: { active: false } });
    try {
      expect((await listSpecies("de")).map((s) => s.slug)).not.toContain("nase");
      expect(await listSpeciesSlugs()).not.toContain("nase");
    } finally {
      await prisma.fishSpecies.update({ where: { id }, data: { active: true } });
    }
  });

  describe("search", () => {
    it("matches the German, English and scientific name", async () => {
      expect(await search("Hecht")).toContain("hecht");
      expect(await search("pike")).toContain("hecht");
      expect(await search("Esox")).toContain("hecht");
    });

    it("ignores case", async () => {
      expect(await search("HECHT")).toContain("hecht");
      expect(await search("hEcHt")).toContain("hecht");
    });

    /**
     * German names can be typed with the umlaut, without it, or transliterated.
     * All three have to find the fish — an angler on a phone keyboard without an
     * umlaut key would otherwise lose half the catalogue.
     */
    it.each([
      ["Äsche", "aesche"],
      ["Asche", "aesche"],
      ["Aesche", "aesche"],
      ["Döbel", "doebel"],
      ["Dobel", "doebel"],
      ["Doebel", "doebel"],
    ])("finds %s", async (term, expected) => {
      expect(await search(term)).toContain(expected);
    });

    it("matches partial words", async () => {
      const forellen = await search("forelle");
      expect(forellen).toEqual(
        expect.arrayContaining(["bachforelle", "regenbogenforelle", "seeforelle"]),
      );
    });

    it("returns nothing for a term that matches no species", async () => {
      expect(await search("zzzznotafish")).toEqual([]);
    });

    it("ignores surrounding whitespace and an empty term", async () => {
      expect(await search("  hecht  ")).toContain("hecht");
      expect((await search("   ")).length).toBeGreaterThan(15);
    });
  });

  describe("region filter", () => {
    it("returns the region's species", async () => {
      const species = await listSpecies("de", { regionCode: "bavaria" });
      expect(species.length).toBeGreaterThanOrEqual(15);
    });

    it("returns nothing for an unknown region", async () => {
      expect(await listSpecies("de", { regionCode: "atlantis" })).toEqual([]);
    });

    it("combines with the search term", async () => {
      expect(
        (await listSpecies("de", { regionCode: "bavaria", search: "hecht" })).map((s) => s.slug),
      ).toEqual(["hecht"]);
      expect(await listSpecies("de", { regionCode: "atlantis", search: "hecht" })).toEqual([]);
    });
  });

  it("lists regions in the requested locale", async () => {
    expect((await listRegions("de")).map((r) => r.name)).toContain("Bayern");
    expect((await listRegions("en")).map((r) => r.name)).toContain("Bavaria");
  });
});
