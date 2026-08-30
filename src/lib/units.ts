import { localeTags, type Locale } from "@/i18n/config";

/**
 * Catchbook stores lengths in whole millimetres and weights in whole grams.
 * Integers keep record comparisons and tie-breaks exact — floats would make
 * "who is bigger" depend on binary rounding. Users always work in cm and kg,
 * so every conversion lives here.
 */

export const MAX_LENGTH_CM = 500;
export const MAX_WEIGHT_KG = 500;

export function cmToMm(cm: number): number {
  return Math.round(cm * 10);
}

export function mmToCm(mm: number): number {
  return mm / 10;
}

export function kgToG(kg: number): number {
  return Math.round(kg * 1000);
}

export function gToKg(g: number): number {
  return g / 1000;
}

function numberFormat(locale: Locale, maximumFractionDigits: number): Intl.NumberFormat {
  return new Intl.NumberFormat(localeTags[locale], { maximumFractionDigits });
}

/** e.g. 965 -> "96,5 cm" (de) / "96.5 cm" (en) */
export function formatLength(mm: number, locale: Locale, unit = "cm"): string {
  return `${numberFormat(locale, 1).format(mmToCm(mm))} ${unit}`;
}

/** e.g. 8400 -> "8,4 kg" (de) / "8.4 kg" (en) */
export function formatWeight(g: number, locale: Locale, unit = "kg"): string {
  return `${numberFormat(locale, 3).format(gToKg(g))} ${unit}`;
}

/** Value for a number input, without any locale grouping. */
export function lengthInputValue(mm: number | null): string {
  return mm === null ? "" : String(mmToCm(mm));
}

export function weightInputValue(g: number | null): string {
  return g === null ? "" : String(gToKg(g));
}

export function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTags[locale], {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateShort(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(localeTags[locale], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** `yyyy-mm-dd` in UTC — the value shape of `<input type="date">`. */
export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatBytes(bytes: number, locale: Locale, megabyteUnit = "MB"): string {
  const mb = bytes / (1024 * 1024);
  return `${new Intl.NumberFormat(localeTags[locale], { maximumFractionDigits: 0 }).format(mb)} ${megabyteUnit}`;
}
