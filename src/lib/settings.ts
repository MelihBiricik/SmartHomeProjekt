import { z } from "zod";
import type { Db } from "@/db/client";
import { settings } from "@/db/schema";
import { inArray, sql } from "drizzle-orm";

export const DATA_SOURCES = ["ingest", "simulator", "both"] as const;
export type DataSource = (typeof DATA_SOURCES)[number];

export const SIMULATOR_MIN_SECONDS = 5;
export const SIMULATOR_MAX_SECONDS = 300;
export const DEFAULT_DATA_SOURCE: DataSource = "ingest";
export const DEFAULT_SIMULATOR_INTERVAL_SECONDS = 15;

export const OFFLINE_TIMEOUT_MIN_MINUTES = 1;
export const OFFLINE_TIMEOUT_MAX_MINUTES = 1440;
export const DEFAULT_OFFLINE_TIMEOUT_MINUTES = 30;

export const settingsSchema = z.object({
  dataSource: z.enum(DATA_SOURCES),
  simulatorIntervalSeconds: z.coerce
    .number()
    .int()
    .min(SIMULATOR_MIN_SECONDS)
    .max(SIMULATOR_MAX_SECONDS),
  offlineTimeoutMinutes: z.coerce
    .number()
    .int()
    .min(OFFLINE_TIMEOUT_MIN_MINUTES)
    .max(OFFLINE_TIMEOUT_MAX_MINUTES)
    .default(DEFAULT_OFFLINE_TIMEOUT_MINUTES),
});

export type Settings = z.infer<typeof settingsSchema>;

export function getSettings(db: Db): Settings {
  const result = db
    .select({ key: settings.key, value: settings.value })
    .from(settings)
    .where(
      inArray(settings.key, ["dataSource", "simulatorIntervalSeconds", "offlineTimeoutMinutes"]),
    )
    .all();

  const map = new Map(result.map((row) => [row.key, row.value]));

  const dataSource = settingsSchema.shape.dataSource.safeParse(
    map.get("dataSource") ?? DEFAULT_DATA_SOURCE,
  );
  const simulatorInterval = settingsSchema.shape.simulatorIntervalSeconds.safeParse(
    map.get("simulatorIntervalSeconds") ?? DEFAULT_SIMULATOR_INTERVAL_SECONDS.toString(),
  );
  const offlineTimeout = settingsSchema.shape.offlineTimeoutMinutes.safeParse(
    map.get("offlineTimeoutMinutes") ?? DEFAULT_OFFLINE_TIMEOUT_MINUTES.toString(),
  );

  return {
    dataSource: dataSource.success ? dataSource.data : DEFAULT_DATA_SOURCE,
    simulatorIntervalSeconds: simulatorInterval.success
      ? simulatorInterval.data
      : DEFAULT_SIMULATOR_INTERVAL_SECONDS,
    offlineTimeoutMinutes: offlineTimeout.success
      ? offlineTimeout.data
      : DEFAULT_OFFLINE_TIMEOUT_MINUTES,
  };
}

export function updateSettings(db: Db, input: unknown): Settings {
  const parsed = settingsSchema.parse(input);

  db.transaction((tx) => {
    tx.insert(settings)
      .values([
        { key: "dataSource", value: parsed.dataSource },
        { key: "simulatorIntervalSeconds", value: parsed.simulatorIntervalSeconds.toString() },
        { key: "offlineTimeoutMinutes", value: parsed.offlineTimeoutMinutes.toString() },
      ])
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: sql`excluded.value` },
      })
      .run();
  });

  return parsed;
}
