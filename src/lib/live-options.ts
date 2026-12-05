/**
 * Application configuration constants
 */

/**
 * Refresh interval in milliseconds for polling data
 */
export const REFRESH_MS = 5_000;

/**
 * Allowed time window options in minutes
 */
export const WINDOW_OPTIONS = [5, 15, 60, 360, 1440] as const;

/**
 * Type for valid window option values
 */
export type WindowOption = (typeof WINDOW_OPTIONS)[number];

/**
 * Default time window in minutes
 */
export const DEFAULT_WINDOW: WindowOption = 60;

/**
 * Maximum number of items to display as "live"
 */
export const LIVE_LIMIT = 2000;

/**
 * Number of rows to display per page in the table
 */
export const TABLE_ROWS = 20;

/**
 * Type guard to check if a value is a valid window option
 */
export function isWindowOption(value: number): value is WindowOption {
  return WINDOW_OPTIONS.includes(value as WindowOption);
}
