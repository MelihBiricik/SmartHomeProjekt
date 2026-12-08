import { z } from "zod";

export const MAX_BODY_BYTES = 4096;
export const TS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const TS_MAX_FUTURE_MS = 5 * 60 * 1000;

export const METRIC_RANGES: Record<
  "temperature" | "humidity" | "pressure",
  { min: number; max: number }
> = {
  temperature: { min: -40, max: 85 },
  humidity: { min: 0, max: 100 },
  pressure: { min: 300, max: 1100 },
};

export function createIngestSchema(now: number = Date.now()) {
  return z
    .object({
      sensorId: z.number().int().positive(),
      temperature: z
        .number()
        .min(METRIC_RANGES.temperature.min)
        .max(METRIC_RANGES.temperature.max)
        .nullish(),
      humidity: z
        .number()
        .min(METRIC_RANGES.humidity.min)
        .max(METRIC_RANGES.humidity.max)
        .nullish(),
      pressure: z
        .number()
        .min(METRIC_RANGES.pressure.min)
        .max(METRIC_RANGES.pressure.max)
        .nullish(),
      ts: z
        .number()
        .int()
        .min(now - TS_MAX_AGE_MS)
        .max(now + TS_MAX_FUTURE_MS)
        .optional(),
    })
    .refine((v) => v.temperature != null || v.humidity != null || v.pressure != null, {
      message: "At least one value is required",
    });
}

export type IngestInput = z.infer<ReturnType<typeof createIngestSchema>>;
