import type { Db } from "@/db/client";
import { sensors, rooms } from "@/db/schema";
import { eq } from "drizzle-orm";
import { recordReading } from "@/lib/readings";
import { simulateValues } from "@/lib/reading-model";
import { getSettings } from "@/lib/settings";
import { READING_PROFILES, DEFAULT_PROFILE } from "@/db/seed-data";
import { MS_PER_SECOND } from "@/lib/time";

const DEFAULT_RETRY_DELAY_MS = 15 * MS_PER_SECOND;

export const SIMULATOR_GUARD_KEY = "__smartHomeSimulatorStarted";

export type SimulatorDeps = {
  getDb: () => Db;
  setTimer: (callback: () => void, delayMs: number) => unknown;
  now?: () => number;
};

export function simulateTick(db: Db, now: number): number {
  const sensorRoomPairs = db
    .select({
      id: sensors.id,
      roomName: rooms.name,
    })
    .from(sensors)
    .leftJoin(rooms, eq(sensors.roomId, rooms.id))
    .all();

  let count = 0;
  for (const { id, roomName } of sensorRoomPairs) {
    const reading = simulateValues(
      now,
      Math.random,
      READING_PROFILES[roomName ?? ""] ?? DEFAULT_PROFILE,
    );
    recordReading(db, {
      sensorId: id,
      ts: now,
      ...reading,
    });
    count++;
  }

  return count;
}

function guardStore(): Record<string, boolean | undefined> {
  return globalThis as typeof globalThis & Record<string, boolean | undefined>;
}

export function startSimulator(deps: SimulatorDeps): boolean {
  const store = guardStore();
  if (store[SIMULATOR_GUARD_KEY] === true) {
    return false;
  }
  store[SIMULATOR_GUARD_KEY] = true;
  runRound(deps);

  return true;
}

function runRound(deps: SimulatorDeps): void {
  try {
    const db = deps.getDb();
    const settings = getSettings(db);

    if (settings.dataSource === "simulator" || settings.dataSource === "both") {
      simulateTick(db, (deps.now ?? Date.now)());
    }

    const delay = settings.simulatorIntervalSeconds * MS_PER_SECOND;
    deps.setTimer(() => runRound(deps), delay);
  } catch (err) {
    console.error("Simulator tick failed", err);
    deps.setTimer(() => runRound(deps), DEFAULT_RETRY_DELAY_MS);
  }
}
