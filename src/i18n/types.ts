import type { de } from "@/i18n/dictionaries/de";

/**
 * The translation contract, derived from the German dictionary. Adding a key
 * there makes every other locale fail to compile until it is translated.
 */
export type Dictionary = typeof de;
