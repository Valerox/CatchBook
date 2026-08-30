import { de } from "@/i18n/dictionaries/de";
import { en } from "@/i18n/dictionaries/en";
import type { Dictionary } from "@/i18n/types";
import type { Locale } from "@/i18n/config";

const dictionaries: Record<Locale, Dictionary> = { de, en };

/**
 * Dictionaries are plain modules rather than dynamic imports: the whole set is a
 * few kilobytes, and this keeps `getDictionary` synchronous so server components
 * and client components can share it.
 */
export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/**
 * Fills `{placeholder}` slots in a translated string.
 *
 *   format("{caught} von {total} Arten", { caught: 3, total: 18 })
 */
export function format(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

export type { Dictionary } from "@/i18n/types";
