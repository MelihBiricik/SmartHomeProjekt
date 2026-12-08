import type { Db } from "@/db/client";
import { alerts, METRICS, type Alert } from "@/db/schema";
import { effectiveThreshold } from "./thresholds";
import { and, eq, isNull } from "drizzle-orm";

type Metric = (typeof METRICS)[number];

export type AlertWriter = Pick<Db, "select" | "insert">;

export type EvaluateReadingInput = {
  sensorId: number;
  roomId: number | null;
  values: Partial<Record<Metric, number | null | undefined>>;
  ts: number;
};

export function evaluateReading(tx: AlertWriter, input: EvaluateReadingInput): Alert[] {
  const { sensorId, roomId, values, ts } = input;
  const createdAlerts: Alert[] = [];

  for (const metric of METRICS) {
    const value = values[metric];

    // Skip if value is null or undefined
    if (value == null) {
      continue;
    }

    const threshold = effectiveThreshold(tx, roomId, metric);

    // Skip if threshold is null
    if (threshold == null) {
      continue;
    }

    // Check bounds (bounds themselves are OK)
    const isViolation =
      (threshold.min !== null && value < threshold.min) ||
      (threshold.max !== null && value > threshold.max);

    if (!isViolation) {
      continue;
    }

    // Check for existing open alert (acknowledgedAt IS NULL)
    const existingOpenAlert = tx
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.sensorId, sensorId),
          eq(alerts.metric, metric),
          isNull(alerts.acknowledgedAt),
        ),
      )
      .get();

    if (existingOpenAlert) {
      continue;
    }

    // Insert new alert and collect result
    const newAlert = tx
      .insert(alerts)
      .values({
        sensorId,
        metric,
        value,
        min: threshold.min,
        max: threshold.max,
        ts,
      })
      .returning()
      .get();

    createdAlerts.push(newAlert);
  }

  return createdAlerts;
}
