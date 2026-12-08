import type { Db } from "@/db/client";
import { thresholds, rooms, METRICS, type Threshold } from "@/db/schema";
import { METRIC_RANGES } from "./ingest-schema";
import { idSchema } from "./admin-rooms";
import { eq, and, isNull, desc } from "drizzle-orm";
import { z } from "zod";

type Metric = (typeof METRICS)[number];

export const thresholdSchema = z
  .object({
    metric: z.enum(METRICS),
    roomId: idSchema.nullable().default(null),
    min: z.coerce.number().optional(),
    max: z.coerce.number().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.min === undefined && data.max === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "At least one of min or max must be provided",
      });
    }

    const range = METRIC_RANGES[data.metric];

    if (data.min !== undefined && (data.min < range.min || data.min > range.max)) {
      ctx.addIssue({
        code: "custom",
        message: `Min value ${data.min} is out of range for metric ${data.metric}`,
      });
    }

    if (data.max !== undefined && (data.max < range.min || data.max > range.max)) {
      ctx.addIssue({
        code: "custom",
        message: `Max value ${data.max} is out of range for metric ${data.metric}`,
      });
    }

    if (data.min !== undefined && data.max !== undefined && data.min > data.max) {
      ctx.addIssue({
        code: "custom",
        message: "Min value cannot be greater than max value",
      });
    }
  });

export type ThresholdInput = z.infer<typeof thresholdSchema>;

export class ThresholdNotFoundError extends Error {
  constructor(id: number) {
    super(`Threshold with id ${id} not found`);
    this.name = "ThresholdNotFoundError";
  }
}

export type ThresholdRow = {
  id: number;
  roomId: number | null;
  roomName: string | null;
  metric: Metric;
  min: number | null;
  max: number | null;
};

export function upsertThreshold(db: Db, input: ThresholdInput): Threshold {
  const { metric, roomId, min, max } = input;

  const existing = db
    .select()
    .from(thresholds)
    .where(
      and(
        eq(thresholds.metric, metric),
        roomId === null ? isNull(thresholds.roomId) : eq(thresholds.roomId, roomId),
      ),
    )
    .get();

  if (existing) {
    return db
      .update(thresholds)
      .set({ min: min ?? null, max: max ?? null })
      .where(eq(thresholds.id, existing.id))
      .returning()
      .get();
  }

  const result = db
    .insert(thresholds)
    .values({
      metric,
      roomId,
      min,
      max,
    })
    .returning()
    .get();

  return result;
}

export function deleteThreshold(db: Db, id: number): void {
  const existing = db.select().from(thresholds).where(eq(thresholds.id, id)).get();

  if (!existing) {
    throw new ThresholdNotFoundError(id);
  }

  db.delete(thresholds).where(eq(thresholds.id, id)).run();
}

export function listThresholds(db: Db): ThresholdRow[] {
  return db
    .select({
      id: thresholds.id,
      roomId: thresholds.roomId,
      roomName: rooms.name,
      metric: thresholds.metric,
      min: thresholds.min,
      max: thresholds.max,
    })
    .from(thresholds)
    .leftJoin(rooms, eq(thresholds.roomId, rooms.id))
    .orderBy(desc(isNull(thresholds.roomId)), rooms.name, thresholds.metric)
    .all();
}

export function effectiveThreshold(
  db: Pick<Db, "select">,
  roomId: number | null,
  metric: Metric,
): Threshold | null {
  const roomThreshold =
    roomId === null
      ? undefined
      : db
          .select()
          .from(thresholds)
          .where(and(eq(thresholds.metric, metric), eq(thresholds.roomId, roomId)))
          .get();

  if (roomThreshold) {
    return roomThreshold;
  }

  const globalThreshold = db
    .select()
    .from(thresholds)
    .where(and(eq(thresholds.metric, metric), isNull(thresholds.roomId)))
    .get();

  return globalThreshold ?? null;
}
