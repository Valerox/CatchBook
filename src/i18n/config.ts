export const locales = ["de", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "de";

export const localeNames: Record<Locale, string> = {
  de: "Deutsch",
  en: "English",
};

/** Full BCP-47 tags for <html lang> and Intl formatters. */
export const localeTags: Record<Locale, string> = {
  de: "de-DE",
  en: "en-GB",
};

export function isLocale(value: string | undefined): value is Locale {
  return value !== undefined && (locales as readonly string[]).includes(value);
}
