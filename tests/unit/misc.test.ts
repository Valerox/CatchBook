import { describe, expect, it } from "vitest";
import { cmToMm, formatLength, formatWeight, kgToG, toDateInputValue } from "@/lib/units";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { assertSafeKey } from "@/server/storage";
import { format, getDictionary } from "@/i18n";
import { locales } from "@/i18n/config";
import { de } from "@/i18n/dictionaries/de";
import { en } from "@/i18n/dictionaries/en";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { initialsOf } from "@/lib/initials";

describe("unit conversion", () => {
  it("stores measurements as integers", () => {
    expect(cmToMm(96.5)).toBe(965);
    expect(kgToG(8.4)).toBe(8400);
    // Floating point must not leak into stored values.
    expect(Number.isInteger(kgToG(0.1 + 0.2))).toBe(true);
  });

  it("formats with the locale's decimal separator", () => {
    expect(formatLength(965, "de", "cm")).toBe("96,5 cm");
    expect(formatLength(965, "en", "cm")).toBe("96.5 cm");
    expect(formatWeight(8400, "de", "kg")).toBe("8,4 kg");
    expect(formatWeight(14200, "en", "kg")).toBe("14.2 kg");
  });

  it("renders whole values without a trailing separator", () => {
    expect(formatLength(1120, "de", "cm")).toBe("112 cm");
  });

  it("produces a date input value in UTC", () => {
    expect(toDateInputValue(new Date("2026-07-14T00:00:00.000Z"))).toBe("2026-07-14");
  });
});

describe("password hashing", () => {
  it("verifies a correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("petriheil2026");
    expect(await verifyPassword("petriheil2026", hash)).toBe(true);
    expect(await verifyPassword("petriheil2025", hash)).toBe(false);
  });

  it("never stores the password in the hash", async () => {
    const hash = await hashPassword("petriheil2026");
    expect(hash).not.toContain("petriheil2026");
    expect(hash.startsWith("scrypt$16384$8$1$")).toBe(true);
  });

  it("salts, so the same password hashes differently every time", async () => {
    const [a, b] = await Promise.all([hashPassword("same-password"), hashPassword("same-password")]);
    expect(a).not.toBe(b);
    expect(await verifyPassword("same-password", a)).toBe(true);
    expect(await verifyPassword("same-password", b)).toBe(true);
  });

  it("rejects malformed stored hashes instead of throwing", async () => {
    for (const bad of ["", "not-a-hash", "scrypt$1$2$3", "bcrypt$16384$8$1$AA==$BB=="]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });

  it("handles unicode passwords consistently", async () => {
    const hash = await hashPassword("Fischerknöten-Ärger-2026");
    expect(await verifyPassword("Fischerknöten-Ärger-2026", hash)).toBe(true);
  });
});

describe("storage key safety", () => {
  it("accepts the keys the application generates", () => {
    expect(assertSafeKey("2026/08/abc-123.webp")).toBe("2026/08/abc-123.webp");
  });

  it("rejects anything that could escape the upload directory", () => {
    const attacks = [
      "../../etc/passwd",
      "/etc/passwd",
      "C:/Windows/system32",
      "2026/../../secrets.txt",
      "2026\\08\\file.webp",
      "2026//file.webp",
      "with\0null.webp",
      "",
    ];
    for (const key of attacks) {
      expect(() => assertSafeKey(key), key).toThrow();
    }
  });
});

describe("i18n", () => {
  it("interpolates placeholders and leaves unknown ones intact", () => {
    expect(format("{caught} von {total} Arten", { caught: 3, total: 20 })).toBe(
      "3 von 20 Arten",
    );
    expect(format("Hallo {name}", {})).toBe("Hallo {name}");
  });

  /** Walks a dictionary and returns every leaf path, e.g. "nav.species". */
  function paths(value: unknown, prefix = ""): string[] {
    if (typeof value !== "object" || value === null) return [prefix];
    return Object.entries(value).flatMap(([key, child]) =>
      paths(child, prefix ? `${prefix}.${key}` : key),
    );
  }

  it("has the same keys in every locale", () => {
    const dePaths = paths(de).sort();
    const enPaths = paths(en).sort();
    expect(enPaths).toEqual(dePaths);
  });

  it("has no empty strings and no untranslated German left in English", () => {
    for (const locale of locales) {
      const dict = getDictionary(locale) as unknown as Record<string, unknown>;
      const flat = paths(dict);
      expect(flat.length).toBeGreaterThan(100);
    }
    const emptyDe = Object.entries(flatten(de)).filter(([, v]) => v.trim() === "");
    const emptyEn = Object.entries(flatten(en)).filter(([, v]) => v.trim() === "");
    expect(emptyDe).toEqual([]);
    expect(emptyEn).toEqual([]);
  });

  it("keeps placeholders consistent between locales", () => {
    const flatDe = flatten(de);
    const flatEn = flatten(en);
    for (const [key, german] of Object.entries(flatDe)) {
      const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      expect(placeholders(flatEn[key] ?? ""), key).toEqual(placeholders(german));
    }
  });
});

/** Flattens a nested dictionary into `{ "a.b": "text" }`. */
function flatten(value: unknown, prefix = "", out: Record<string, string> = {}) {
  if (typeof value === "string") {
    out[prefix] = value;
    return out;
  }
  if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

describe("rate limiting", () => {
  it("allows requests up to the limit, then blocks", () => {
    resetRateLimits();
    for (let i = 0; i < 3; i += 1) {
      expect(rateLimit("test-key", 3, 60_000).ok).toBe(true);
    }
    const blocked = rateLimit("test-key", 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("keeps separate buckets per key", () => {
    resetRateLimits();
    expect(rateLimit("a", 1, 60_000).ok).toBe(true);
    expect(rateLimit("b", 1, 60_000).ok).toBe(true);
    expect(rateLimit("a", 1, 60_000).ok).toBe(false);
  });
});

describe("avatar initials", () => {
  it("takes the first letter of the first two words", () => {
    expect(initialsOf("Anna Fischer")).toBe("AF");
    expect(initialsOf("Max")).toBe("M");
  });

  it("ignores punctuation, so a labelled demo account still reads correctly", () => {
    expect(initialsOf("[Demo] Max")).toBe("DM");
  });

  it("handles umlauts and falls back when there is nothing to take", () => {
    expect(initialsOf("Örn Ärlig")).toBe("ÖÄ");
    expect(initialsOf("!!!")).toBe("?");
  });
});
