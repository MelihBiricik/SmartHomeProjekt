/**
 * Dashboard configuration constants and types
 */

export const REFRESH_MS = 30_000;

export const METRICS = ["temperature", "humidity", "pressure"] as const;
export type Metric = (typeof METRICS)[number];
export const DEFAULT_METRIC: Metric = "temperature";

export const HOUR_OPTIONS = [6, 24, 168, 720] as const;
export type HourOption = (typeof HOUR_OPTIONS)[number];
export const DEFAULT_HOURS_OPTION: HourOption = 168;

export const METRIC_UNITS: Record<Metric, string> = {
  temperature: "°C",
  humidity: "%",
  pressure: "hPa",
};

export const METRIC_DIGITS: Record<Metric, number> = {
  temperature: 1,
  humidity: 0,
  pressure: 0,
};

export function isHourOption(value: number): value is HourOption {
  return (HOUR_OPTIONS as readonly number[]).includes(value);
}
