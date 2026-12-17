import type { Locale } from "@/i18n/config";
import { METRIC_DIGITS, type Metric } from "./metrics";

export const TIME_ZONE = "Europe/Berlin";

// Map supported locales to BCP47 language tags
const INTL_LOCALES: Record<Locale, string> = {
  de: "de-DE",
  en: "en-US",
};

/**
 * Formats a price in cents to a currency string using the specified locale.
 */
export function formatPrice(cents: number, locale: Locale): string {
  const tag = INTL_LOCALES[locale];
  return new Intl.NumberFormat(tag, { style: "currency", currency: "EUR" }).format(cents / 100);
}

/**
 * Formats a number with a specific number of decimal places.
 */
export function formatNumber(value: number, locale: Locale, fractionDigits = 1): string {
  const tag = INTL_LOCALES[locale];
  return new Intl.NumberFormat(tag, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/**
 * Formats a metric value using the appropriate number of decimal places.
 */
export function formatMetricValue(value: number, metric: Metric, locale: Locale): string {
  return formatNumber(value, locale, METRIC_DIGITS[metric]);
}

/**
 * Formats a Unix timestamp (epoch milliseconds) to a date-time string.
 * Hour format varies by locale (numeric for 'en', 2-digit for 'de').
 */
export function formatDateTime(epochMs: number, locale: Locale): string {
  const tag = INTL_LOCALES[locale];
  const hourStyle = locale === "en" ? "numeric" : "2-digit";
  return new Intl.DateTimeFormat(tag, {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: hourStyle,
    minute: "2-digit",
    hour12: locale === "en",
  }).format(epochMs);
}
