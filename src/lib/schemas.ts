import { z } from "zod";

// Default and minimum/maximum values for query parameters
export const DEFAULT_HOURS = 24;
export const MIN_HOURS = 1;
export const MAX_HISTORY_HOURS = 720;
export const MAX_STATS_HOURS = 2160;
export const DEFAULT_MINUTES = 60;
export const MIN_MINUTES = 5;
export const MAX_MINUTES = 1440;
export const DEFAULT_LIMIT = 1000;
export const MIN_LIMIT = 1;
export const MAX_LIMIT = 10000;

/**
 * Helper schema for optional query-string integer values.
 * Returns the default value if undefined, validates and clamps the string value.
 */
function clampedInt(def: number, min: number, max: number) {
  return z
    .string()
    .optional()
    .transform((val, ctx) => {
      if (val === undefined) return def;
      if (!/^-?\d+$/.test(val)) {
        ctx.issues.push({ code: "custom", message: "Invalid integer format", input: val });
        return z.NEVER;
      }
      const num = Number(val);
      return Math.min(Math.max(num, min), max);
    });
}

/**
 * Schema for optional room ID.
 * Validates that a string consists only of positive digits and transforms to a number.
 */
const roomIdSchema = z
  .string()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (!/^[1-9]\d*$/.test(val)) {
      ctx.issues.push({ code: "custom", message: "Invalid room ID format", input: val });
      return z.NEVER;
    }
    return Number(val);
  });

// Query schemas for different endpoints
export const historyQuerySchema = z.object({
  hours: clampedInt(DEFAULT_HOURS, MIN_HOURS, MAX_HISTORY_HOURS),
  roomId: roomIdSchema,
});

export const liveQuerySchema = z.object({
  minutes: clampedInt(DEFAULT_MINUTES, MIN_MINUTES, MAX_MINUTES),
  limit: clampedInt(DEFAULT_LIMIT, MIN_LIMIT, MAX_LIMIT),
  roomId: roomIdSchema,
});

export const statsQuerySchema = z.object({
  hours: clampedInt(DEFAULT_HOURS, MIN_HOURS, MAX_STATS_HOURS),
  roomId: roomIdSchema,
});

// Export inferred types from the schemas
export type HistoryQuery = z.output<typeof historyQuerySchema>;
export type LiveQuery = z.output<typeof liveQuerySchema>;
export type StatsQuery = z.output<typeof statsQuerySchema>;

/**
 * Converts URLSearchParams into a plain object with the first value per key.
 */
export function searchParamsToObject(params: URLSearchParams): Record<string, string> {
  const obj: Record<string, string> = {};
  params.forEach((value, key) => {
    if (obj[key] === undefined) {
      obj[key] = value;
    }
  });
  return obj;
}
