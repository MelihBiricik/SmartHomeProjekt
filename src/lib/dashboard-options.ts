/**
 * Dashboard configuration constants and types
 */

export const REFRESH_MS = 30_000;

export const HOUR_OPTIONS = [6, 24, 168, 720] as const;
export type HourOption = (typeof HOUR_OPTIONS)[number];
export const DEFAULT_HOURS_OPTION: HourOption = 168;

export function isHourOption(value: number): value is HourOption {
  return (HOUR_OPTIONS as readonly number[]).includes(value);
}
