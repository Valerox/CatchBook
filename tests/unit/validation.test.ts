import { describe, expect, it } from "vitest";
import {
  catchInputSchema,
  loginSchema,
  registerSchema,
  toFieldErrors,
} from "@/lib/validation";

/** Codes emitted for a field, for terse assertions. */
function codes(input: unknown, field: string): string[] {
  const result = catchInputSchema.safeParse(input);
  if (result.success) return [];
  return toFieldErrors(result.error)[field] ?? [];
}

const validCatch = { speciesId: "species-1", date: "2026-07-14" };

describe("catchInputSchema", () => {
  it("accepts a catch with only species and date", () => {
    const result = catchInputSchema.safeParse(validCatch);
    expect(result.success).toBe(true);
    expect(result.success && result.data).toMatchObject({
      speciesId: "species-1",
      lengthMm: null,
      weightG: null,
      location: null,
      privateNote: null,
    });
  });

  it("converts centimetres and kilograms into integer millimetres and grams", () => {
    const result = catchInputSchema.safeParse({
      ...validCatch,
      lengthCm: "96.5",
      weightKg: "8.4",
    });
    expect(result.success && result.data.lengthMm).toBe(965);
    expect(result.success && result.data.weightG).toBe(8400);
  });

  it("accepts a German decimal comma", () => {
    const result = catchInputSchema.safeParse({ ...validCatch, weightKg: "14,2" });
    expect(result.success && result.data.weightG).toBe(14200);
  });

  it("treats empty strings as 'not measured'", () => {
    const result = catchInputSchema.safeParse({
      ...validCatch,
      lengthCm: "",
      weightKg: "",
      location: "   ",
      privateNote: "",
    });
    expect(result.success && result.data).toMatchObject({
      lengthMm: null,
      weightG: null,
      location: null,
      privateNote: null,
    });
  });

  it("rejects negative measurements", () => {
    expect(codes({ ...validCatch, lengthCm: "-5" }, "lengthCm")).toContain("lengthNegative");
    expect(codes({ ...validCatch, weightKg: "-0.5" }, "weightKg")).toContain("weightNegative");
  });

  it("rejects zero and non-numeric measurements", () => {
    expect(codes({ ...validCatch, lengthCm: "0" }, "lengthCm")).toContain("lengthInvalid");
    expect(codes({ ...validCatch, lengthCm: "abc" }, "lengthCm")).toContain("lengthInvalid");
  });

  it("rejects implausibly large measurements", () => {
    expect(codes({ ...validCatch, lengthCm: "900" }, "lengthCm")).toContain("lengthTooLarge");
    expect(codes({ ...validCatch, weightKg: "900" }, "weightKg")).toContain("weightTooLarge");
  });

  it("requires a species and a date", () => {
    expect(codes({ date: "2026-07-14" }, "speciesId")).toContain("speciesRequired");
    expect(codes({ speciesId: "s" }, "date")).toContain("dateRequired");
  });

  it("rejects a future catch date but allows today", () => {
    expect(codes({ ...validCatch, date: "2099-01-01" }, "date")).toContain("dateInFuture");
    const today = new Date().toISOString().slice(0, 10);
    expect(catchInputSchema.safeParse({ speciesId: "s", date: today }).success).toBe(true);
  });

  it("rejects malformed and prehistoric dates", () => {
    expect(codes({ ...validCatch, date: "14.07.2026" }, "date")).toContain("dateInvalid");
    expect(codes({ ...validCatch, date: "1800-01-01" }, "date")).toContain("dateTooOld");
  });

  it("parses the date as UTC midnight so it cannot shift by timezone", () => {
    const result = catchInputSchema.safeParse(validCatch);
    expect(result.success && result.data.caughtAt.toISOString()).toBe(
      "2026-07-14T00:00:00.000Z",
    );
  });

  it("enforces length limits on the private text fields", () => {
    expect(codes({ ...validCatch, location: "x".repeat(201) }, "location")).toContain(
      "locationTooLong",
    );
    expect(codes({ ...validCatch, privateNote: "x".repeat(2001) }, "privateNote")).toContain(
      "noteTooLong",
    );
  });

  it("trims surrounding whitespace from text fields", () => {
    const result = catchInputSchema.safeParse({
      ...validCatch,
      location: "  Chiemsee  ",
    });
    expect(result.success && result.data.location).toBe("Chiemsee");
  });
});

describe("registerSchema", () => {
  const valid = {
    email: "Anna@Example.COM",
    password: "petriheil2026",
    displayName: "Anna Fischer",
  };

  it("lowercases the email so addresses cannot be duplicated by case", () => {
    const result = registerSchema.safeParse(valid);
    expect(result.success && result.data.email).toBe("anna@example.com");
  });

  it("rejects a malformed email", () => {
    const result = registerSchema.safeParse({ ...valid, email: "not-an-email" });
    expect(result.success).toBe(false);
    expect(result.success === false && toFieldErrors(result.error).email).toContain(
      "emailInvalid",
    );
  });

  it("requires a password of at least 10 characters", () => {
    const result = registerSchema.safeParse({ ...valid, password: "short" });
    expect(result.success === false && toFieldErrors(result.error).password).toContain(
      "passwordTooShort",
    );
  });

  it("accepts umlauts in a display name but rejects markup", () => {
    expect(registerSchema.safeParse({ ...valid, displayName: "Jörg Müller" }).success).toBe(
      true,
    );
    const result = registerSchema.safeParse({ ...valid, displayName: "<script>x</script>" });
    expect(result.success === false && toFieldErrors(result.error).displayName).toContain(
      "displayNameInvalid",
    );
  });

  it("enforces display name length bounds", () => {
    expect(registerSchema.safeParse({ ...valid, displayName: "ab" }).success).toBe(false);
    expect(
      registerSchema.safeParse({ ...valid, displayName: "x".repeat(33) }).success,
    ).toBe(false);
  });
});

describe("loginSchema", () => {
  it("does not apply the password policy on login", () => {
    // An old, short password must still be accepted for verification.
    const result = loginSchema.safeParse({ email: "a@b.de", password: "short" });
    expect(result.success).toBe(true);
  });

  it("still requires a password to be present", () => {
    expect(loginSchema.safeParse({ email: "a@b.de", password: "" }).success).toBe(false);
  });
});
