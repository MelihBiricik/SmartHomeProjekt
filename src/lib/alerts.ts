import type { Db } from "@/db/client";
import { alerts, rooms, sensors, METRICS, type Alert } from "@/db/schema";
import { effectiveThreshold } from "./thresholds";
import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";

type Metric = (typeof METRICS)[number];

export type AlertWriter = Pick<Db, "select" | "insert">;

export type EvaluateReadingInput = {
  sensorId: number;
  roomId: number | null;
  values: Partial<Record<Metric, number | null | undefined>>;
  ts: number;
};

export const ALERT_STATUSES = ["open", "acknowledged", "all"] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const DEFAULT_ALERT_LIMIT = 50;
export const MIN_ALERT_LIMIT = 1;
export const MAX_ALERT_LIMIT = 200;

export const alertsQuerySchema = z.object({
  status: z.enum(ALERT_STATUSES).default("open"),
  limit: z
    .string()
    .regex(/^-?\d+$/)
    .optional()
    .transform((v) =>
      v === undefined
        ? DEFAULT_ALERT_LIMIT
        : Math.min(Math.max(Number(v), MIN_ALERT_LIMIT), MAX_ALERT_LIMIT),
    ),
});

export type AlertsFilter = z.infer<typeof alertsQuerySchema>;

export type AlertRow = {
  id: number;
  sensorId: number;
  sensorName: string;
  roomId: number | null;
  roomName: string | null;
  metric: Alert["metric"];
  value: number;
  min: number | null;
  max: number | null;
  ts: number;
  acknowledgedAt: number | null;
};

export class AlertNotFoundError extends Error {
  constructor() {
    super("Alert not found");
    this.name = "AlertNotFoundError";
  }
}

export function evaluateReading(tx: AlertWriter, input: EvaluateReadingInput): Alert[] {
  const { sensorId, roomId, values, ts } = input;
  const createdAlerts: Alert[] = [];

  for (const metric of METRICS) {
    const value = values[metric];

    if (value == null) {
      continue;
    }

    const threshold = effectiveThreshold(tx, roomId, metric);

    if (threshold == null) {
      continue;
    }

    const isViolation =
      (threshold.min !== null && value < threshold.min) ||
      (threshold.max !== null && value > threshold.max);

    if (!isViolation) {
      continue;
    }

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

export function listAlerts(db: Db, filter: AlertsFilter): AlertRow[] {
  const { status, limit } = filter;

  const query = db
    .select({
      id: alerts.id,
      sensorId: alerts.sensorId,
      sensorName: sensors.name,
      roomId: sensors.roomId,
      roomName: rooms.name,
      metric: alerts.metric,
      value: alerts.value,
      min: alerts.min,
      max: alerts.max,
      ts: alerts.ts,
      acknowledgedAt: alerts.acknowledgedAt,
    })
    .from(alerts)
    .innerJoin(sensors, eq(alerts.sensorId, sensors.id))
    .leftJoin(rooms, eq(sensors.roomId, rooms.id));

  const filtered =
    status === "all"
      ? query
      : query.where(
          status === "open" ? isNull(alerts.acknowledgedAt) : isNotNull(alerts.acknowledgedAt),
        );

  return filtered.orderBy(desc(alerts.ts), desc(alerts.id)).limit(limit).all();
}

export function countOpenAlerts(db: Db): number {
  const row = db.select({ total: count() }).from(alerts).where(isNull(alerts.acknowledgedAt)).get();
  return row?.total ?? 0;
}

export function acknowledgeAlert(db: Db, id: number, now: number): void {
  const existing = db.select({ id: alerts.id }).from(alerts).where(eq(alerts.id, id)).get();
  if (!existing) {
    throw new AlertNotFoundError();
  }

  db.update(alerts)
    .set({ acknowledgedAt: now })
    .where(and(eq(alerts.id, id), isNull(alerts.acknowledgedAt)))
    .run();
}
