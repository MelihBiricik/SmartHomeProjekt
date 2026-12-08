import type { Db } from "@/db/client";
import { getLatestReadings, listSensors, type LatestReading } from "./queries";
import { getSettings } from "./settings";
import { MS_PER_MINUTE } from "./time";

export const SENSOR_STATUSES = ["online", "offline", "never"] as const;

export type SensorStatus = (typeof SENSOR_STATUSES)[number];

export function sensorStatus(
  lastSeenAt: number | null,
  now: number,
  timeoutMs: number,
): SensorStatus {
  if (lastSeenAt === null) {
    return "never";
  }

  if (now - lastSeenAt > timeoutMs) {
    return "offline";
  }

  return "online";
}

export type LatestReadingWithStatus = LatestReading & { sensorStatus: SensorStatus | null };

export function getLatestWithStatus(db: Db, now: number): LatestReadingWithStatus[] {
  const rows = getLatestReadings(db);
  const sensors = listSensors(db);
  const settings = getSettings(db);
  const timeoutMs = settings.offlineTimeoutMinutes * MS_PER_MINUTE;

  const lastSeenMap = new Map(sensors.map((s) => [s.id, s.lastSeenAt]));

  return rows.map((row) => ({
    ...row,
    sensorStatus:
      row.sensorId === null
        ? null
        : sensorStatus(lastSeenMap.get(row.sensorId) ?? null, now, timeoutMs),
  }));
}
