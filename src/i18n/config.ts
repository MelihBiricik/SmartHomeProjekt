/**
 * Supported locales for the application.
 */
export const LOCALES = ["de", "en"] as const;

/**
 * Type representing a valid locale string.
 */
export type Locale = (typeof LOCALES)[number];

/**
 * Default locale to use when no locale is explicitly specified.
 */
export const DEFAULT_LOCALE: Locale = "de";

/**
 * Cookie name used to store the user's locale preference.
 */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/**
 * Type guard to check if a given value is a valid locale.
 * @param value - The value to check.
 * @returns True if the value is a valid locale, false otherwise.
 */
export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}
