import type { Db } from "@/db/client";
import { sensors, rooms } from "@/db/schema";
import { eq } from "drizzle-orm";
import { recordReading } from "@/lib/readings";
import { simulateValues } from "@/lib/reading-model";
import { getSettings } from "@/lib/settings";
import { READING_PROFILES, DEFAULT_PROFILE } from "@/db/seed-data";

const DEFAULT_RETRY_DELAY_MS = 15000;

export const SIMULATOR_GUARD_KEY = "__smartHomeSimulatorStarted";

export type SimulatorDeps = {
  getDb: () => Db;
  setTimer: (callback: () => void, delayMs: number) => unknown;
  now?: () => number;
};

export function simulateTick(db: Db, now: number): number {
  // Select all sensors left-joined with rooms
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

export function startSimulator(deps: SimulatorDeps): boolean {
  // Check if simulator is already running
  const guard = (globalThis as typeof globalThis & Record<string, boolean | undefined>)[
    SIMULATOR_GUARD_KEY
  ];
  if (guard === true) {
    return false;
  }

  // Mark as running
  (globalThis as typeof globalThis & Record<string, boolean | undefined>)[SIMULATOR_GUARD_KEY] =
    true;

  // Run a round immediately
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

    const delay = settings.simulatorIntervalSeconds * 1000;
    deps.setTimer(() => runRound(deps), delay);
  } catch (err) {
    console.error("Simulator tick failed", err);
    deps.setTimer(() => runRound(deps), DEFAULT_RETRY_DELAY_MS);
  }
}
