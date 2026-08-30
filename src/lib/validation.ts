import { z } from "zod";
import type { Dictionary } from "@/i18n/types";
import { MAX_LENGTH_CM, MAX_WEIGHT_KG, cmToMm, kgToG } from "@/lib/units";

/**
 * Validation runs on the server for every mutating request — the client-side
 * checks are only there to make the form pleasant.
 *
 * Schemas emit *message codes* rather than sentences. A code is a key of
 * `Dictionary["validation"]`, so the API stays language-agnostic and the UI
 * renders the message in whichever locale the user is browsing in.
 */
export type ValidationCode = keyof Dictionary["validation"];

/**
 * Field name -> list of message codes.
 *
 * The values are plain strings rather than `ValidationCode[]` because a field can
 * also carry a code from another dictionary section — `emailTaken` lives under
 * `auth`, for instance. The client resolves a code against `validation`, `auth`
 * and `errors` in turn.
 */
export type FieldErrors = Record<string, string[]>;

const code = (c: ValidationCode) => c;

/** Accepts German ("8,4") and English ("8.4") decimal input; "" means "not given". */
function optionalMeasurement(
  invalid: ValidationCode,
  negative: ValidationCode,
  tooLarge: ValidationCode,
  max: number,
) {
  // `.optional()` has to come before `.transform()`: Zod treats a transformed
  // schema as a required key otherwise, and an omitted measurement is normal.
  return z
    .union([z.string(), z.number(), z.null()])
    .optional()
    .transform((value) => {
      if (value === null || value === undefined) return null;
      if (typeof value === "number") return value;
      const trimmed = value.trim();
      if (trimmed === "") return null;
      return Number(trimmed.replace(",", "."));
    })
    .superRefine((value, ctx) => {
      if (value === null) return;
      if (!Number.isFinite(value)) {
        ctx.addIssue({ code: "custom", message: code(invalid) });
        return;
      }
      if (value < 0) {
        ctx.addIssue({ code: "custom", message: code(negative) });
        return;
      }
      if (value === 0) {
        ctx.addIssue({ code: "custom", message: code(invalid) });
        return;
      }
      if (value > max) {
        ctx.addIssue({ code: "custom", message: code(tooLarge) });
      }
    });
}

const EARLIEST_CATCH_DATE = new Date("1900-01-01T00:00:00.000Z");

/** `yyyy-mm-dd` parsed as UTC midnight so a catch date never shifts by timezone. */
const catchDateSchema = z
  // The `error` option covers the missing-key case; without it Zod would emit its
  // own "expected string" text, which is not a key any dictionary can translate.
  .string({ error: () => code("dateRequired") })
  .trim()
  .min(1, code("dateRequired"))
  .regex(/^\d{4}-\d{2}-\d{2}$/, code("dateInvalid"))
  .transform((value) => new Date(`${value}T00:00:00.000Z`))
  .superRefine((date, ctx) => {
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({ code: "custom", message: code("dateInvalid") });
      return;
    }
    // Compare against end-of-today in UTC so "today" is always allowed.
    const endOfToday = new Date();
    endOfToday.setUTCHours(23, 59, 59, 999);
    if (date.getTime() > endOfToday.getTime()) {
      ctx.addIssue({ code: "custom", message: code("dateInFuture") });
    }
    if (date.getTime() < EARLIEST_CATCH_DATE.getTime()) {
      ctx.addIssue({ code: "custom", message: code("dateTooOld") });
    }
  });

const optionalText = (maxLength: number, tooLong: ValidationCode) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (value === null || value === undefined) return null;
      const trimmed = value.trim();
      return trimmed === "" ? null : trimmed;
    })
    .superRefine((value, ctx) => {
      if (value !== null && value.length > maxLength) {
        ctx.addIssue({ code: "custom", message: code(tooLong) });
      }
    });

export const catchInputSchema = z
  .object({
    speciesId: z
      .string({ error: () => code("speciesRequired") })
      .trim()
      .min(1, code("speciesRequired")),
    date: catchDateSchema,
    lengthCm: optionalMeasurement(
      "lengthInvalid",
      "lengthNegative",
      "lengthTooLarge",
      MAX_LENGTH_CM,
    ),
    weightKg: optionalMeasurement(
      "weightInvalid",
      "weightNegative",
      "weightTooLarge",
      MAX_WEIGHT_KG,
    ),
    location: optionalText(200, "locationTooLong"),
    privateNote: optionalText(2000, "noteTooLong"),
  })
  .transform((input) => ({
    speciesId: input.speciesId,
    caughtAt: input.date,
    lengthMm: input.lengthCm === null ? null : cmToMm(input.lengthCm),
    weightG: input.weightKg === null ? null : kgToG(input.weightKg),
    location: input.location,
    privateNote: input.privateNote,
  }));

export type CatchInput = z.output<typeof catchInputSchema>;

/**
 * Display names are the only public identity, so they are kept plain: letters
 * (including umlauts), digits, spaces and a few separators.
 */
const displayNameSchema = z
  .string()
  .trim()
  .min(3, code("displayNameTooShort"))
  .max(32, code("displayNameTooLong"))
  .regex(/^[\p{L}\p{N} ._-]+$/u, code("displayNameInvalid"));

const emailSchema = z
  .string()
  .trim()
  .min(1, code("required"))
  .max(254, code("emailInvalid"))
  .email(code("emailInvalid"))
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(10, code("passwordTooShort"))
  .max(200, code("passwordTooLong"));

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  // Never apply strength rules on login: that would leak the password policy and
  // reject legacy passwords for no benefit.
  password: z.string().min(1, code("required")),
});

export const photoOrderSchema = z.object({
  photoIds: z.array(z.string().min(1)).min(1),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;

/**
 * Flattens a Zod error into `{ field: [code, ...] }`. Codes that are not known
 * validation keys (which would mean a schema bug) fall back to `required`.
 */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path.length > 0 ? String(issue.path[0]) : "_form";
    const list = errors[field] ?? (errors[field] = []);
    list.push(issue.message as ValidationCode);
  }
  return errors;
}
