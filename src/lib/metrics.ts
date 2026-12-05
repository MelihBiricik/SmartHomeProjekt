/**
 * Available metrics for the application.
 */
export const METRICS = ["temperature", "humidity", "pressure"] as const;

/**
 * Type representing a valid metric from the METRICS array.
 */
export type Metric = (typeof METRICS)[number];

/**
 * Default metric to use when none is specified.
 */
export const DEFAULT_METRIC: Metric = "temperature";

/**
 * Number of decimal digits to use for each metric.
 */
export const METRIC_DIGITS: Record<Metric, number> = {
  temperature: 1,
  humidity: 0,
  pressure: 0,
};
